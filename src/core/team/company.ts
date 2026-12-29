import { and, asc, desc, eq, gt, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { config } from '~/config';
import {
  applications,
  changes,
  companies,
  invitations,
  jobs,
  members,
  stages
} from '~/db/schema';
import { getJob, managed, record, runsJob, teamMembers, visible } from '../access';
import { AppError, DAY, notFound } from '../context';
import { randomToken, sha256 } from '../limits';
import { links } from '../links';
import { send } from '../mail';
import { loadRows } from '../rows';
import { cleanLine, cleanText, count, toCsv } from '../text';
import { isTimezone, showDate } from '../time';
import { none, op, uid } from './op';

const line = (max: number) => z.string().max(max * 4).transform((v) => cleanLine(v, max));
const timezone = z.string().max(64).refine(isTimezone, 'Choose a time zone from the list.');
const role = z.enum(['owner', 'manager', 'interviewer']);

const roleNames = {
  owner: 'an owner',
  manager: 'a hiring manager',
  interviewer: 'an interviewer'
} as const;

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = sorted.length >> 1;
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

export const companyOps = {
  'me.get': op('any', none, async (ctx) => ({
    me: {
      id: ctx.me.id,
      name: ctx.me.name,
      email: ctx.me.email,
      title: ctx.me.title,
      role: ctx.me.role,
      timezone: ctx.me.timezone,
      workFrom: ctx.me.workFrom,
      workTo: ctx.me.workTo
    },
    confirmed: ctx.confirmed,
    company: {
      id: ctx.company.id,
      name: ctx.company.name,
      slug: ctx.company.slug,
      timezone: ctx.company.timezone,
      answerDays: ctx.company.answerDays
    },
    team: (await teamMembers(ctx)).map(({ id, name, title, role: r, timezone: tz }) => ({
      id,
      name,
      title,
      role: r,
      timezone: tz
    }))
  })),

  'home.get': op('any', none, async (ctx) => {
    const [people, openJobs] = await Promise.all([
      loadRows(ctx, and(visible(ctx), eq(applications.status, 'active'))!),
      ctx.me.role === 'interviewer'
        ? Promise.resolve([])
        : ctx.db
            .select({
              id: jobs.id,
              title: jobs.title,
              slug: jobs.slug,
              status: jobs.status,
              managerId: jobs.managerId,
              manager: members.name,
              closedAt: jobs.closedAt,
              answered: sql<number>`(select count(*) from ${applications} where ${applications.jobId} = ${jobs.id} and ${applications.status} <> 'active')`
            })
            .from(jobs)
            .leftJoin(members, eq(members.id, jobs.managerId))
            .where(eq(jobs.companyId, ctx.company.id))
            .orderBy(
              sql`case ${jobs.status} when 'open' then 0 when 'draft' then 1 else 2 end`,
              desc(jobs.createdAt)
            )
    ]);
    const steps = await ctx.db
      .select({
        id: stages.id,
        jobId: stages.jobId,
        name: stages.name,
        position: stages.position
      })
      .from(stages)
      .innerJoin(jobs, eq(jobs.id, stages.jobId))
      .where(eq(jobs.companyId, ctx.company.id))
      .orderBy(asc(stages.position));
    return {
      answerDays: ctx.company.answerDays,
      jobs: openJobs
        .filter((job) => runsJob(ctx.me, job))
        .map(({ managerId: _, ...job }) => {
          const here = people.filter((p) => p.jobId === job.id);
          return {
            ...job,
            active: here.length,
            over: here.filter((p) => p.over).length,
            stages: steps
              .filter((s) => s.jobId === job.id)
              .map((s) => ({
                name: s.name,
                people: here.filter((p) => p.stageId === s.id).length
              }))
          };
        }),
      waiting: people
        .filter((p) => p.runs && p.days !== null)
        .sort((a, b) => b.days! - a.days!)
        .slice(0, 8),
      waitingTotal: people.filter((p) => p.runs && p.over).length,
      cards: people.filter((p) => p.myCard)
    };
  }),

  'company.get': op('any', none, async (ctx) => {
    const team = await teamMembers(ctx);
    const owner = ctx.me.role === 'owner';
    const invites = owner
      ? await ctx.db
          .select({
            id: invitations.id,
            email: invitations.email,
            role: invitations.role,
            expiresAt: invitations.expiresAt
          })
          .from(invitations)
          .where(
            and(
              eq(invitations.companyId, ctx.company.id),
              isNull(invitations.acceptedAt),
              isNull(invitations.revokedAt),
              gt(invitations.expiresAt, ctx.now())
            )
          )
          .orderBy(desc(invitations.createdAt))
      : [];
    return {
      company: ctx.company,
      team: team.map((m) => ({
        id: m.id,
        name: m.name,
        email: m.email,
        title: m.title,
        role: m.role,
        timezone: m.timezone,
        workFrom: m.workFrom,
        workTo: m.workTo
      })),
      invites
    };
  }),

  'company.save': op(
    'owner',
    z.object({
      name: line(80).refine((v) => v.length > 1, 'Give the company a name.'),
      headline: line(120),
      intro: z.string().max(12_000).transform((v) => cleanText(v, 6000)),
      city: line(80),
      region: line(80),
      country: line(2),
      timezone,
      answerDays: z
        .number()
        .int()
        .min(1, 'Choose between 1 and 60 days.')
        .max(60, 'Choose between 1 and 60 days.'),
      keepMonths: z
        .number()
        .int()
        .min(1, 'Choose between 1 and 60 months.')
        .max(60, 'Choose between 1 and 60 months.')
    }),
    async (ctx, input) => {
      await ctx.db.batch([
        ctx.db
          .update(companies)
          .set({ ...input, country: input.country.toUpperCase() || 'US' })
          .where(eq(companies.id, ctx.company.id)),
        record(ctx, ctx.me, { kind: 'settings.changed' })
      ]);
      return { saved: true };
    }
  ),

  'member.save': op(
    'any',
    z.object({
      memberId: uid,
      name: line(80).refine((v) => v.length > 0, 'Write a name.'),
      title: line(80),
      role: role.optional(),
      timezone,
      workFrom: z.number().int().min(0).max(1439),
      workTo: z.number().int().min(1).max(1440)
    }),
    async (ctx, input) => {
      const own = input.memberId === ctx.me.id;
      if (!own && ctx.me.role !== 'owner')
        throw new AppError('forbidden', 'Only an owner can change someone else.');
      if (input.workTo - input.workFrom < 60)
        throw new AppError('invalid', 'Working hours need at least 1 hour between start and end.');
      const [member] = await ctx.db
        .select()
        .from(members)
        .where(
          and(
            eq(members.id, input.memberId),
            eq(members.companyId, ctx.company.id),
            isNull(members.removedAt)
          )
        );
      if (!member) throw notFound('team member');
      const nextRole = ctx.me.role === 'owner' ? (input.role ?? member.role) : member.role;
      const changed = await ctx.db
        .update(members)
        .set({
          name: input.name,
          title: input.title,
          role: nextRole,
          timezone: input.timezone,
          workFrom: input.workFrom,
          workTo: input.workTo
        })
        .where(
          and(
            eq(members.id, member.id),
            // The company always keeps 1 owner, also when 2 step down at once.
            member.role === 'owner' && nextRole !== 'owner'
              ? sql`(select count(*) from ${members} where ${members.companyId} = ${ctx.company.id} and ${members.role} = 'owner' and ${members.removedAt} is null) > 1`
              : undefined
          )
        )
        .returning({ id: members.id });
      if (!changed.length)
        throw new AppError('invalid', 'Make someone else an owner first. A company needs 1.');
      if (nextRole === 'interviewer')
        await ctx.db
          .update(jobs)
          .set({ managerId: null })
          .where(and(eq(jobs.companyId, ctx.company.id), eq(jobs.managerId, member.id)));
      return { saved: true };
    }
  ),

  'member.remove': op('owner', z.object({ memberId: uid }), async (ctx, { memberId }) => {
    const gone = await ctx.db
      .update(members)
      .set({ removedAt: ctx.now(), userId: null })
      .where(
        and(
          eq(members.id, memberId),
          eq(members.companyId, ctx.company.id),
          isNull(members.removedAt),
          sql`(${members.role} <> 'owner' or (select count(*) from ${members} as others where others.company_id = ${ctx.company.id} and others.role = 'owner' and others.removed_at is null) > 1)`
        )
      )
      .returning({ name: members.name });
    if (!gone.length)
      throw new AppError('invalid', 'This person is the only owner, or was already removed.');
    await ctx.db.batch([
      ctx.db
        .update(jobs)
        .set({ managerId: null })
        .where(and(eq(jobs.companyId, ctx.company.id), eq(jobs.managerId, memberId))),
      record(ctx, ctx.me, { kind: 'member.removed', detail: { person: gone[0]!.name } })
    ]);
    return { removed: true };
  }),

  'invite.send': op(
    'owner',
    z.object({
      email: z.email('Write a full email address.').max(200).transform((v) => v.toLowerCase()),
      role
    }),
    async (ctx, { email, role: as }) => {
      if (!ctx.confirmed)
        throw new AppError('unconfirmed', 'Confirm your email address before you invite people.');
      const team = await teamMembers(ctx);
      if (team.some((m) => m.email.toLowerCase() === email))
        throw new AppError('conflict', 'This person is already on the team.');
      const token = randomToken();
      const now = ctx.now();
      const expiresAt = now + config.limits.invitationDays * DAY;
      // 1 open invitation per address: a new one replaces the old one.
      await ctx.db.batch([
        ctx.db
          .update(invitations)
          .set({ revokedAt: now })
          .where(
            and(
              eq(invitations.companyId, ctx.company.id),
              eq(invitations.email, email),
              isNull(invitations.acceptedAt),
              isNull(invitations.revokedAt)
            )
          ),
        ctx.db.insert(invitations).values({
          companyId: ctx.company.id,
          email,
          role: as,
          tokenHash: await sha256(token),
          invitedBy: ctx.me.id,
          expiresAt,
          createdAt: now
        }),
        record(ctx, ctx.me, { kind: 'invited' })
      ]);
      const url = links.invitation(ctx, token);
      const delivery = await send(ctx, {
        to: email,
        subject: `${ctx.me.name} invited you to ${ctx.company.name} on ${config.name}`,
        body: `Hi,\n\n${ctx.me.name} would like you to join ${ctx.company.name} as ${roleNames[as]}.\n\nThe link works 1 time, until ${showDate(expiresAt, ctx.company.timezone)}.`,
        button: { label: 'Join the team', url },
        from: ctx.company.name,
        why: `You get this because ${ctx.me.name} typed in your address. If you don’t know them, you can ignore it.`
      });
      return { email: delivery, link: url };
    }
  ),

  'invite.revoke': op('owner', z.object({ invitationId: uid }), async (ctx, input) => {
    const done = await ctx.db
      .update(invitations)
      .set({ revokedAt: ctx.now() })
      .where(
        and(
          eq(invitations.id, input.invitationId),
          eq(invitations.companyId, ctx.company.id),
          isNull(invitations.acceptedAt)
        )
      )
      .returning({ id: invitations.id });
    if (!done.length) throw notFound('invitation');
    return { revoked: true };
  }),

  'numbers.get': op(
    'manage',
    z.object({ jobId: uid.nullable() }),
    async (ctx, { jobId }) => {
      if (!config.parts.numbers) throw notFound();
      if (jobId) await getJob(ctx, jobId);
      const where = and(managed(ctx), jobId ? eq(applications.jobId, jobId) : undefined)!;
      const [rows, moves, mine] = await Promise.all([
        loadRows(ctx, where, 5000),
        ctx.db
          .select({
            applicationId: changes.applicationId,
            jobId: applications.jobId,
            detail: changes.detail,
            at: changes.createdAt,
            started: applications.createdAt
          })
          .from(changes)
          .innerJoin(applications, eq(applications.id, changes.applicationId))
          .innerJoin(jobs, eq(jobs.id, applications.jobId))
          .where(and(where, eq(changes.kind, 'moved')))
          .orderBy(asc(changes.seq)),
        ctx.db
          .select({ id: jobs.id, title: jobs.title, managerId: jobs.managerId })
          .from(jobs)
          .where(eq(jobs.companyId, ctx.company.id))
          .orderBy(asc(jobs.createdAt))
      ]);
      const stays = new Map<string, number[]>();
      const since = new Map<string, number>();
      for (const move of moves) {
        const start = since.get(move.applicationId!) ?? move.started;
        const key = `${move.jobId}:${move.detail.from}`;
        stays.set(key, [...(stays.get(key) ?? []), (move.at - start) / DAY]);
        since.set(move.applicationId!, move.at);
      }
      const steps = await ctx.db
        .select({
          id: stages.id,
          jobId: stages.jobId,
          name: stages.name,
          position: stages.position
        })
        .from(stages)
        .innerJoin(jobs, eq(jobs.id, stages.jobId))
        .where(eq(jobs.companyId, ctx.company.id))
        .orderBy(asc(stages.position));
      const sources = new Map<string, { people: number; further: number; hired: number }>();
      for (const row of rows) {
        const s = sources.get(row.source) ?? { people: 0, further: 0, hired: 0 };
        s.people++;
        if (since.has(row.id)) s.further++;
        if (row.status === 'hired') s.hired++;
        sources.set(row.source, s);
      }
      const active = rows.filter((r) => r.status === 'active');
      const waiting = active.filter((r) => r.days !== null);
      const visibleJobs = mine.filter((j) => runsJob(ctx.me, j));
      return {
        jobs: visibleJobs.map(({ id, title }) => ({ id, title })),
        people: rows.length,
        active: active.length,
        waiting: waiting.length,
        over: active.filter((r) => r.over).length,
        longest: waiting.reduce((a, r) => Math.max(a, r.days!), 0),
        answerDays: ctx.company.answerDays,
        stages: visibleJobs
          .filter((j) => !jobId || j.id === jobId)
          .map((job) => ({
            jobId: job.id,
            title: job.title,
            steps: steps
              .filter((s) => s.jobId === job.id)
              .map((s) => {
                const days = stays.get(`${job.id}:${s.id}`) ?? [];
                return {
                  name: s.name,
                  days: days.length ? Math.round(median(days) * 10) / 10 : null,
                  people: days.length,
                  now: active.filter((r) => r.stageId === s.id).length
                };
              })
          })),
        sources: [...sources.entries()]
          .map(([name, s]) => ({ name, ...s }))
          .sort((a, b) => b.people - a.people || a.name.localeCompare(b.name))
      };
    }
  ),

  'export.csv': op('manage', z.object({ jobId: uid.nullable() }), async (ctx, { jobId }) => {
    if (!config.parts.csvExport) throw notFound();
    if (jobId) await getJob(ctx, jobId);
    const where = and(managed(ctx), jobId ? eq(applications.jobId, jobId) : undefined)!;
    const rows = await loadRows(ctx, where, 5000);
    const emails = await ctx.db.all<{ id: string; email: string }>(
      sql`select id, email from candidates where company_id = ${ctx.company.id}`
    );
    const email = new Map(emails.map((e) => [e.id, e.email]));
    const day = (at: number) => showDate(at, ctx.company.timezone);
    const status = {
      active: 'In progress',
      hired: 'Hired',
      declined: 'Declined',
      withdrawn: 'Withdrew'
    };
    await record(ctx, ctx.me, { kind: 'exported', jobId, detail: { people: rows.length } });
    return {
      name: `candidates-${new Date(ctx.now()).toISOString().slice(0, 10)}.csv`,
      people: count(rows.length, 'person', 'people'),
      csv: toCsv([
        ['Name', 'Email', 'About', 'Job', 'Step', 'Status', 'Came from', 'Applied', 'Days waiting'],
        ...rows.map((r) => [
          r.name,
          r.hidden ? '' : email.get(r.candidateId),
          r.line,
          r.jobTitle,
          r.stageName,
          status[r.status],
          r.source,
          day(r.appliedAt),
          r.days
        ])
      ])
    };
  })
};

