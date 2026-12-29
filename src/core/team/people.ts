import { and, desc, eq, inArray, not, or, sql } from 'drizzle-orm';
import { z } from 'zod';
import { config } from '~/config';
import {
  applications,
  candidates,
  changes,
  files,
  interviewers,
  interviews,
  jobs,
  messages,
  members,
  notes,
  questions,
  stages
} from '~/db/schema';
import {
  getApplication,
  getJob,
  getManaged,
  isHidden,
  managed,
  record,
  visible
} from '../access';
import { AppError, DAY, notFound, type TeamCtx } from '../context';
import { draftAnswer, subjects } from '../drafts';
import { writeTo } from '../letters';
import { randomToken } from '../limits';
import { links } from '../links';
import { byIds, hiddenName, loadRows } from '../rows';
import { loadRounds } from '../rounds';
import { cleanLine, cleanText, firstName, redact } from '../text';
import { daysWaited } from '../time';
import { none, op, uid } from './op';

/** Hidden people can't be found by the name that is hidden. */
const hiddenSql = config.parts.firstLook
  ? and(
      eq(jobs.firstLook, true),
      eq(stages.position, 0),
      eq(applications.status, 'active'),
      sql`${applications.revealedAt} is null`
    )!
  : sql`0`;

const personFor = async (ctx: TeamCtx, candidateId: string) => {
  const [person] = await ctx.db
    .select()
    .from(candidates)
    .where(and(eq(candidates.id, candidateId), eq(candidates.companyId, ctx.company.id)));
  if (!person) throw notFound('candidate');
  return person;
};

/** Deleting and new links touch every application, so all jobs must be yours. */
const ownsPerson = async (ctx: TeamCtx, candidateId: string) => {
  const person = await personFor(ctx, candidateId);
  const all = await ctx.db
    .select({ managerId: jobs.managerId })
    .from(applications)
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .where(eq(applications.candidateId, person.id));
  const mine = all.filter((j) => ctx.me.role === 'owner' || j.managerId === ctx.me.id);
  if (!mine.length && ctx.me.role !== 'owner') throw notFound('candidate');
  return { person, all: mine.length === all.length };
};

export async function deletePerson(ctx: TeamCtx, candidateId: string) {
  const stored = await ctx.db
    .select({ key: files.key })
    .from(files)
    .where(and(eq(files.candidateId, candidateId), eq(files.companyId, ctx.company.id)));
  // Files first: if that fails, the person is still there to try again.
  if (stored.length) await ctx.files.delete(stored.map((f) => f.key));
  // Notes, messages, interviews, and scorecards go with the candidate.
  await ctx.db.batch([
    ctx.db.delete(changes).where(eq(changes.candidateId, candidateId)),
    ctx.db
      .delete(candidates)
      .where(and(eq(candidates.id, candidateId), eq(candidates.companyId, ctx.company.id))),
    record(ctx, ctx.me, { kind: 'candidate.deleted' })
  ]);
  return stored.length;
}

const oldPeople = (ctx: TeamCtx) => {
  const before = ctx.now() - ctx.company.keepMonths * 30.44 * DAY;
  return ctx.db
    .select({
      id: candidates.id,
      name: candidates.name,
      line: candidates.line,
      lastActiveAt: candidates.lastActiveAt
    })
    .from(candidates)
    .where(
      and(
        eq(candidates.companyId, ctx.company.id),
        sql`${candidates.lastActiveAt} < ${before}`,
        sql`not exists (select 1 from ${applications} where ${applications.candidateId} = ${candidates.id} and ${applications.status} in ('active', 'hired'))`
      )
    )
    .orderBy(candidates.lastActiveAt);
};

export const peopleOps = {
  'board.get': op('manage', z.object({ jobId: uid }), async (ctx, { jobId }) => {
    const job = await getJob(ctx, jobId);
    const [steps, people, [cursor]] = await Promise.all([
      ctx.db.select().from(stages).where(eq(stages.jobId, job.id)).orderBy(stages.position),
      loadRows(ctx, eq(applications.jobId, job.id)),
      ctx.db
        .select({ seq: sql<number>`coalesce(max(${changes.seq}), 0)` })
        .from(changes)
        .where(eq(changes.jobId, job.id))
    ]);
    return {
      job: {
        id: job.id,
        title: job.title,
        slug: job.slug,
        status: job.status,
        firstLook: job.firstLook
      },
      stages: steps.map(({ id, name, kind, position }) => ({ id, name, kind, position })),
      people,
      cursor: cursor!.seq,
      answerDays: ctx.company.answerDays
    };
  }),

  /** What a visible board asks every few seconds. Small on purpose. */
  'board.changed': op(
    'manage',
    z.object({ jobId: uid, since: z.number().int() }),
    async (ctx, { jobId, since }) => {
      const job = await getJob(ctx, jobId);
      const [row] = await ctx.db
        .select({ seq: changes.seq, actor: changes.actor, memberId: changes.memberId })
        .from(changes)
        .where(and(eq(changes.jobId, job.id), sql`${changes.seq} > ${since}`))
        .orderBy(desc(changes.seq))
        .limit(1);
      return {
        cursor: row?.seq ?? since,
        by: row && row.memberId !== ctx.me.id ? row.actor : null
      };
    }
  ),

  'people.move': op(
    'manage',
    z.object({
      items: z
        .array(z.object({ id: uid, version: z.number().int() }))
        .min(1)
        .max(config.limits.bulkMove, `Move at most ${config.limits.bulkMove} people at once.`),
      stageId: uid
    }),
    async (ctx, { items, stageId }) => {
      const [stage] = await ctx.db.select().from(stages).where(eq(stages.id, stageId));
      if (!stage) throw notFound('step');
      const job = await getJob(ctx, stage.jobId);
      const now = ctx.now();
      const found = await ctx.db
        .select({ app: applications, person: candidates, from: stages })
        .from(applications)
        .innerJoin(candidates, eq(candidates.id, applications.candidateId))
        .innerJoin(stages, eq(stages.id, applications.stageId))
        .where(and(eq(applications.jobId, job.id), byIds(items.map((i) => i.id))));
      const moved: { id: string; version: number }[] = [];
      const conflicts: {
        id: string;
        name: string;
        by: string;
        at: number | null;
        stageName: string;
        version: number;
        ended: boolean;
      }[] = [];
      for (const item of items) {
        const row = found.find((f) => f.app.id === item.id);
        if (!row) throw notFound('candidate');
        const fresh = row.app.version === item.version && row.app.status === 'active';
        if (fresh && row.app.stageId === stage.id) continue;
        const done = fresh
          ? await ctx.db
              .update(applications)
              .set({ stageId: stage.id, stageSince: now, version: item.version + 1 })
              .where(
                and(
                  eq(applications.id, item.id),
                  eq(applications.version, item.version),
                  eq(applications.status, 'active')
                )
              )
              .returning({ version: applications.version })
          : [];
        if (done.length) {
          moved.push({ id: item.id, version: done[0]!.version });
          await record(ctx, ctx.me, {
            kind: 'moved',
            jobId: job.id,
            candidateId: row.person.id,
            applicationId: item.id,
            detail: {
              from: row.from.id,
              to: stage.id,
              fromName: row.from.name,
              toName: stage.name
            }
          });
          continue;
        }
        const [current] = await ctx.db
          .select({ app: applications, stage: stages })
          .from(applications)
          .innerJoin(stages, eq(stages.id, applications.stageId))
          .where(eq(applications.id, item.id));
        const [last] = await ctx.db
          .select()
          .from(changes)
          .where(
            and(
              eq(changes.applicationId, item.id),
              inArray(changes.kind, ['moved', 'declined', 'hired', 'withdrew'])
            )
          )
          .orderBy(desc(changes.seq))
          .limit(1);
        conflicts.push({
          id: item.id,
          name: isHidden({ app: current!.app, job, stage: current!.stage })
            ? hiddenName(current!.app.number)
            : row.person.name,
          by: last?.actor ?? 'Someone',
          at: last?.createdAt ?? null,
          stageName: current!.stage.name,
          version: current!.app.version,
          ended: current!.app.status !== 'active'
        });
      }
      return { moved, conflicts, stageName: stage.name };
    }
  ),

  'people.reveal': op('manage', z.object({ applicationId: uid }), async (ctx, input) => {
    const { app, job } = await getManaged(ctx, input.applicationId);
    await ctx.db
      .update(applications)
      .set({ revealedAt: ctx.now() })
      .where(eq(applications.id, app.id));
    await record(ctx, ctx.me, {
      kind: 'revealed',
      jobId: job.id,
      candidateId: app.candidateId,
      applicationId: app.id
    });
    return { shown: true };
  }),

  'people.search': op(
    'any',
    z.object({ q: z.string().max(100).transform((v) => cleanLine(v, 100)) }),
    async (ctx, { q }) => {
      const text = q.toLowerCase();
      const has = (column: Parameters<typeof sql>[1]) =>
        sql`instr(lower(${column}), ${text}) > 0`;
      const applicant = /^applicant\s+(\d+)$/.exec(text)?.[1];
      const where = text
        ? and(
            visible(ctx),
            or(
              has(jobs.title),
              and(
                not(hiddenSql),
                or(has(candidates.name), has(candidates.email), has(candidates.line))
              ),
              applicant
                ? and(hiddenSql, eq(applications.number, Number(applicant)))
                : undefined
            )
          )!
        : visible(ctx);
      return { people: await loadRows(ctx, where, 500), answerDays: ctx.company.answerDays };
    }
  ),

  'person.get': op('any', z.object({ candidateId: uid }), async (ctx, { candidateId }) => {
    const person = await personFor(ctx, candidateId);
    const apps = await ctx.db
      .select({ app: applications, job: jobs, stage: stages })
      .from(applications)
      .innerJoin(jobs, eq(jobs.id, applications.jobId))
      .innerJoin(stages, eq(stages.id, applications.stageId))
      .where(and(eq(applications.candidateId, person.id), visible(ctx)))
      .orderBy(sql`${applications.status} <> 'active'`, desc(applications.createdAt));
    if (!apps.length) throw notFound('candidate');

    const runs = (job: { managerId: string | null }) =>
      ctx.me.role === 'owner' || (ctx.me.role === 'manager' && job.managerId === ctx.me.id);
    const full = apps.some(({ job }) => runs(job));
    const hidden = apps
      .filter(({ app }) => app.status === 'active')
      .some((row) => isHidden(row)) && !apps.some((row) => row.app.status === 'active' && !isHidden(row));
    const veil = (text: string) => (hidden ? redact(text, person.name) : text);
    const seen = new Set(apps.map(({ app }) => app.id));
    const managedIds = new Set(apps.filter(({ job }) => runs(job)).map(({ app }) => app.id));

    const detail = await Promise.all(
      apps.map(async ({ app, job, stage }) => {
        const level = runs(job) ? ('full' as const) : ('interview' as const);
        const [steps, asks, rounds, times] = await Promise.all([
          ctx.db.select().from(stages).where(eq(stages.jobId, job.id)).orderBy(stages.position),
          ctx.db
            .select()
            .from(questions)
            .where(eq(questions.jobId, job.id))
            .orderBy(questions.position),
          loadRounds(ctx, app, level),
          ctx.db
            .select()
            .from(interviews)
            .where(eq(interviews.applicationId, app.id))
            .orderBy(desc(interviews.createdAt))
        ]);
        const seats = times.length
          ? await ctx.db
              .select({
                interviewId: interviewers.interviewId,
                memberId: members.id,
                name: members.name
              })
              .from(interviewers)
              .innerJoin(members, eq(members.id, interviewers.memberId))
              .where(eq(interviewers.applicationId, app.id))
          : [];
        const days = app.status === 'active' ? daysWaited(app.waitingSince, ctx.now()) : null;
        return {
          id: app.id,
          number: app.number,
          jobId: job.id,
          jobTitle: job.title,
          jobSlug: job.slug,
          level,
          stageId: stage.id,
          stageName: stage.name,
          status: app.status,
          version: app.version,
          source: app.source,
          appliedAt: app.createdAt,
          days,
          over: days !== null && days >= ctx.company.answerDays,
          waitingSince: app.waitingSince,
          lines: veil(app.lines),
          // Pay stays with the people who run the job.
          pay:
            level === 'full' && job.payFrom !== null
              ? { from: job.payFrom, to: job.payTo, unit: job.payUnit }
              : null,
          answers: asks
            .filter((q) => level === 'full' || !q.aboutPay)
            .map((q) => ({ id: q.id, label: q.label, answer: veil(app.answers[q.id] ?? '') })),
          stages: steps.map(({ id, name, kind, position, length, criteria }) => ({
            id,
            name,
            kind,
            position,
            length,
            judged: criteria.length > 0
          })),
          rounds,
          interviews: times.map((t) => ({
            id: t.id,
            stageId: t.stageId,
            stageName: steps.find((s) => s.id === t.stageId)?.name ?? '',
            status: t.status,
            options: t.options,
            minutes: t.minutes,
            startsAt: t.startsAt,
            endsAt: t.endsAt,
            place: t.place,
            people: seats
              .filter((s) => s.interviewId === t.id)
              .map(({ memberId, name }) => ({ memberId, name }))
          })),
          fileId: hidden ? null : app.fileId,
          hasFile: app.fileId !== null
        };
      })
    );

    // Someone who still owes a card reads no notes: an opinion in a note
    // would undo the seal.
    const owes = detail.some((d) => d.rounds.some((r) => r.mine && !r.mine.sentAt));
    const [allNotes, letters, history, stored] = await Promise.all([
      ctx.db
        .select({
          id: notes.id,
          body: notes.body,
          createdAt: notes.createdAt,
          applicationId: notes.applicationId,
          memberId: notes.memberId,
          name: members.name
        })
        .from(notes)
        .innerJoin(members, eq(members.id, notes.memberId))
        .where(eq(notes.candidateId, person.id))
        .orderBy(desc(notes.createdAt)),
      full
        ? ctx.db
            .select()
            .from(messages)
            .where(eq(messages.candidateId, person.id))
            .orderBy(desc(messages.createdAt))
        : Promise.resolve([]),
      ctx.db
        .select()
        .from(changes)
        .where(eq(changes.candidateId, person.id))
        .orderBy(desc(changes.seq))
        .limit(200),
      hidden
        ? Promise.resolve([])
        : ctx.db
            .select({
              id: files.id,
              name: files.name,
              size: files.size,
              createdAt: files.createdAt,
              applicationId: files.applicationId
            })
            .from(files)
            .where(eq(files.candidateId, person.id))
            .orderBy(desc(files.createdAt))
    ]);
    const mayRead = allNotes.filter((n) => seen.has(n.applicationId));
    const shownNotes = mayRead.filter((n) => !owes || n.memberId === ctx.me.id);
    return {
      id: person.id,
      name: hidden ? hiddenName(apps[0]!.app.number) : person.name,
      hidden,
      line: hidden ? '' : person.line,
      email: full && !hidden ? person.email : null,
      link: full ? links.candidate(ctx, person.token) : null,
      full,
      createdAt: person.createdAt,
      applications: detail,
      notes: shownNotes.map((n) => ({ ...n, body: veil(n.body) })),
      notesWaiting: mayRead.length - shownNotes.length,
      messages: letters
        .filter((m) => managedIds.has(m.applicationId))
        .map((m) => ({
          id: m.id,
          kind: m.kind,
          subject: veil(m.subject),
          body: veil(m.body),
          email: m.email,
          by: m.memberId,
          createdAt: m.createdAt
        })),
      history: history
        .filter((h) =>
          h.applicationId ? (full ? managedIds : seen).has(h.applicationId) : full
        )
        .map(({ seq, actor, kind, detail: d, createdAt }) => ({
          seq,
          actor,
          kind,
          detail: d,
          createdAt
        })),
      files: stored.filter((f) => seen.has(f.applicationId))
    };
  }),

  'person.line': op(
    'manage',
    z.object({ candidateId: uid, line: z.string().max(400).transform((v) => cleanLine(v, 80)) }),
    async (ctx, { candidateId, line }) => {
      const { person } = await ownsPerson(ctx, candidateId);
      await ctx.db.update(candidates).set({ line }).where(eq(candidates.id, person.id));
      return { line };
    }
  ),

  'note.add': op(
    'any',
    z.object({
      applicationId: uid,
      body: z
        .string()
        .max(10_000)
        .transform((v) => cleanText(v, 5000))
        .refine((v) => v.length > 0, 'Write something first.')
    }),
    async (ctx, { applicationId, body }) => {
      const { app, job } = await getApplication(ctx, applicationId);
      await ctx.db.insert(notes).values({
        companyId: ctx.company.id,
        candidateId: app.candidateId,
        applicationId: app.id,
        memberId: ctx.me.id,
        body,
        createdAt: ctx.now()
      });
      await record(ctx, ctx.me, {
        kind: 'noted',
        jobId: job.id,
        candidateId: app.candidateId,
        applicationId: app.id
      });
      return { saved: true };
    }
  ),

  'answer.draft': op(
    'manage',
    z.object({ applicationId: uid, kind: z.enum(['decline', 'update', 'hire']) }),
    async (ctx, { applicationId, kind }) => {
      const { app, job, stage } = await getManaged(ctx, applicationId);
      const [met] = await ctx.db
        .select({ id: interviews.id })
        .from(interviews)
        .where(
          and(
            eq(interviews.applicationId, app.id),
            eq(interviews.status, 'booked'),
            sql`${interviews.endsAt} < ${ctx.now()}`
          )
        )
        .limit(1);
      return {
        body: draftAnswer({
          kind,
          jobTitle: job.title,
          company: ctx.company.name,
          sender: ctx.me.name,
          stageName: stage.name,
          stagePosition: stage.position,
          hadInterview: Boolean(met),
          days: daysWaited(app.waitingSince, ctx.now()),
          answerDays: ctx.company.answerDays,
          closing: false
        })
      };
    }
  ),

  /** 1 answer to 1 person, read and sent by a person. There is no bulk send. */
  'answer.send': op(
    'manage',
    z.object({
      applicationId: uid,
      kind: z.enum(['decline', 'update', 'hire']),
      body: z
        .string()
        .max(12_000)
        .transform((v) => cleanText(v, 6000))
        .refine((v) => v.length >= 20, 'Write at least a sentence. They waited for it.')
    }),
    async (ctx, { applicationId, kind, body }) => {
      const { app, job } = await getManaged(ctx, applicationId);
      if (!ctx.confirmed)
        throw new AppError('unconfirmed', 'Confirm your email address before you write to candidates.');
      const person = await personFor(ctx, app.candidateId);
      const now = ctx.now();
      const status =
        kind === 'decline' ? 'declined' : kind === 'hire' ? 'hired' : ('active' as const);
      const done = await ctx.db
        .update(applications)
        .set({
          status,
          waitingSince: kind === 'update' ? now : null,
          closedAt: kind === 'update' ? null : now,
          version: sql`${applications.version} + 1`
        })
        .where(and(eq(applications.id, app.id), eq(applications.status, 'active')))
        .returning({ id: applications.id });
      if (!done.length)
        throw new AppError('conflict', 'This person already has a final answer. Reload to see it.');
      if (kind !== 'update')
        await ctx.db
          .update(interviews)
          .set({ status: 'cancelled', sequence: sql`${interviews.sequence} + 1` })
          .where(
            and(
              eq(interviews.applicationId, app.id),
              or(eq(interviews.status, 'offered'), sql`${interviews.startsAt} > ${now}`)
            )
          );
      await ctx.db
        .update(candidates)
        .set({ lastActiveAt: now })
        .where(eq(candidates.id, person.id));
      await record(ctx, ctx.me, {
        kind: kind === 'decline' ? 'declined' : kind === 'hire' ? 'hired' : 'wrote',
        jobId: job.id,
        candidateId: person.id,
        applicationId: app.id
      });
      const email = await writeTo(ctx, {
        person,
        applicationId: app.id,
        memberId: ctx.me.id,
        kind,
        subject: subjects[kind](job.title, ctx.company.name),
        body: body.replace(/\{first name\}/gi, firstName(person.name))
      });
      return { email };
    }
  ),

  'person.newLink': op('manage', z.object({ candidateId: uid }), async (ctx, { candidateId }) => {
    const { person } = await ownsPerson(ctx, candidateId);
    const token = randomToken();
    await ctx.db.update(candidates).set({ token }).where(eq(candidates.id, person.id));
    const [app] = await ctx.db
      .select({ id: applications.id, jobId: applications.jobId })
      .from(applications)
      .innerJoin(jobs, eq(jobs.id, applications.jobId))
      .where(and(eq(applications.candidateId, person.id), managed(ctx)))
      .orderBy(desc(applications.createdAt))
      .limit(1);
    await record(ctx, ctx.me, {
      kind: 'link.replaced',
      jobId: app!.jobId,
      candidateId: person.id,
      applicationId: app!.id
    });
    const email = await writeTo(ctx, {
      person: { ...person, token },
      applicationId: app!.id,
      memberId: ctx.me.id,
      kind: 'link',
      subject: `Your new private link at ${ctx.company.name}`,
      body: `Hi ${firstName(person.name)},\n\nWe replaced the link to your private page. The old link no longer works. Everything on the page is the same as before.\n\n${ctx.me.name}\n${ctx.company.name}`
    });
    return { link: links.candidate(ctx, token), email };
  }),

  'person.delete': op('manage', z.object({ candidateId: uid }), async (ctx, { candidateId }) => {
    const { person, all } = await ownsPerson(ctx, candidateId);
    if (!all)
      throw new AppError(
        'forbidden',
        'This person also applied for a job someone else runs. Ask an owner to delete them.'
      );
    return { files: await deletePerson(ctx, person.id) };
  }),

  'person.old': op('owner', none, async (ctx) => ({
    people: await oldPeople(ctx),
    keepMonths: ctx.company.keepMonths
  }))
};

export { oldPeople };
