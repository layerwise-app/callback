import { and, asc, eq, inArray, isNull, ne, sql } from 'drizzle-orm';
import { z } from 'zod';
import {
  applications,
  candidates,
  interviewers,
  interviews,
  jobs,
  members,
  scorecards,
  stages
} from '~/db/schema';
import { getApplication, getManaged, isHidden, record, visible } from '../access';
import { AppError, DAY, MINUTE, notFound, type TeamCtx } from '../context';
import { tellInterviewers, writeTo } from '../letters';
import { hiddenName } from '../rows';
import { loadRounds } from '../rounds';
import { cleanLine, count, firstName, list } from '../text';
import { isFree, suggestTimes, type Person } from '../time';
import { none, op, uid } from './op';

const activeMembers = async (ctx: TeamCtx, ids: string[]) => {
  const unique = [...new Set(ids)];
  const found = await ctx.db
    .select()
    .from(members)
    .where(
      and(
        eq(members.companyId, ctx.company.id),
        isNull(members.removedAt),
        inArray(members.id, unique)
      )
    );
  if (found.length !== unique.length) throw notFound('team member');
  return found;
};

/** Everything already on these people's calendars, held times included. */
export async function calendars(
  ctx: Pick<TeamCtx, 'db' | 'now'>,
  people: { id: string; timezone: string; workFrom: number; workTo: number }[],
  exceptInterview: string | null
): Promise<Person[]> {
  const rows = await ctx.db
    .select({ memberId: interviewers.memberId, interview: interviews })
    .from(interviewers)
    .innerJoin(interviews, eq(interviews.id, interviewers.interviewId))
    .where(
      and(
        inArray(
          interviewers.memberId,
          people.map((p) => p.id)
        ),
        ne(interviews.status, 'cancelled')
      )
    );
  return people.map((p) => ({
    id: p.id,
    timezone: p.timezone,
    workFrom: p.workFrom,
    workTo: p.workTo,
    busy: rows
      .filter((r) => r.memberId === p.id && r.interview.id !== exceptInterview)
      .flatMap(({ interview: i }) =>
        (i.status === 'booked' ? [i.startsAt!] : i.options)
          .filter((at) => at > ctx.now() - DAY)
          .map((from) => ({ from, to: from + i.minutes * MINUTE }))
      )
  }));
}

/** Seats at a round. Refuses someone who could already read its cards. */
async function seat(
  ctx: TeamCtx,
  input: { app: { id: string; jobId: string }; stageId: string; memberIds: string[]; interviewId: string | null }
) {
  const rounds = await ctx.db
    .select({ memberId: interviewers.memberId, sentAt: scorecards.sentAt })
    .from(interviewers)
    .leftJoin(
      scorecards,
      and(
        eq(scorecards.applicationId, interviewers.applicationId),
        eq(scorecards.stageId, interviewers.stageId),
        eq(scorecards.memberId, interviewers.memberId)
      )
    )
    .where(
      and(eq(interviewers.applicationId, input.app.id), eq(interviewers.stageId, input.stageId))
    );
  const complete = rounds.length > 0 && rounds.every((r) => r.sentAt !== null);
  const added = input.memberIds.filter((id) => !rounds.some((r) => r.memberId === id));
  if (complete && added.length)
    throw new AppError(
      'invalid',
      'The cards of this step are already open, so nobody can be added to it now.'
    );
  const dropped = rounds.filter((r) => !input.memberIds.includes(r.memberId) && r.sentAt === null);
  // Leaving your own seat would open cards you still owe an answer to.
  if (dropped.some((d) => d.memberId === ctx.me.id) && rounds.some((r) => r.sentAt !== null))
    throw new AppError(
      'sealed',
      'Others already sent their cards for this step, so you stay on it until yours is in.'
    );
  if (dropped.length)
    await ctx.db.delete(interviewers).where(
      and(
        eq(interviewers.applicationId, input.app.id),
        eq(interviewers.stageId, input.stageId),
        inArray(
          interviewers.memberId,
          dropped.map((d) => d.memberId)
        )
      )
    );
  for (const memberId of input.memberIds)
    await ctx.db
      .insert(interviewers)
      .values({
        companyId: ctx.company.id,
        applicationId: input.app.id,
        stageId: input.stageId,
        memberId,
        interviewId: input.interviewId,
        createdAt: ctx.now()
      })
      .onConflictDoUpdate({
        target: [interviewers.applicationId, interviewers.stageId, interviewers.memberId],
        set: { interviewId: input.interviewId }
      });
}

const memberIds = z
  .array(uid)
  .min(1, 'Choose at least 1 interviewer.')
  .max(5, 'Choose at most 5 interviewers.');
const minutes = z.number().int().min(15).max(480);

const stageOf = async (ctx: TeamCtx, jobId: string, stageId: string) => {
  const [stage] = await ctx.db
    .select()
    .from(stages)
    .where(and(eq(stages.id, stageId), eq(stages.jobId, jobId)));
  if (!stage) throw notFound('step');
  if (!stage.criteria.length)
    throw new AppError(
      'invalid',
      `Say what to judge at “${stage.name}” first. You’ll find it in the job.`
    );
  return stage;
};

export const interviewOps = {
  'interview.suggest': op(
    'manage',
    z.object({ applicationId: uid, stageId: uid, memberIds, minutes }),
    async (ctx, input) => {
      const { app } = await getManaged(ctx, input.applicationId);
      const people = await activeMembers(ctx, input.memberIds);
      const [current] = await ctx.db
        .select({ id: interviews.id })
        .from(interviews)
        .where(
          and(
            eq(interviews.applicationId, app.id),
            eq(interviews.stageId, input.stageId),
            ne(interviews.status, 'cancelled')
          )
        );
      const times = suggestTimes({
        people: await calendars(ctx, people, current?.id ?? null),
        minutes: input.minutes,
        after: ctx.now(),
        timezone: ctx.company.timezone
      });
      return {
        times,
        people: people.map(({ id, name, timezone }) => ({ id, name, timezone }))
      };
    }
  ),

  'interview.offer': op(
    'manage',
    z.object({
      applicationId: uid,
      stageId: uid,
      memberIds,
      minutes,
      place: z.string().max(400).transform((v) => cleanLine(v, 200)),
      options: z
        .array(z.number().int())
        .min(1, 'Offer at least 1 time.')
        .max(8, 'Offer at most 8 times.')
    }),
    async (ctx, input) => {
      const { app, job, stage: at } = await getManaged(ctx, input.applicationId);
      if (app.status !== 'active')
        throw new AppError('conflict', 'This person already has a final answer.');
      if (!ctx.confirmed)
        throw new AppError('unconfirmed', 'Confirm your email address before you write to candidates.');
      const stage = await stageOf(ctx, job.id, input.stageId);
      const people = await activeMembers(ctx, input.memberIds);
      const [current] = await ctx.db
        .select()
        .from(interviews)
        .where(
          and(
            eq(interviews.applicationId, app.id),
            eq(interviews.stageId, stage.id),
            ne(interviews.status, 'cancelled')
          )
        );
      const options = [...new Set(input.options)].sort((a, b) => a - b);
      const calendar = await calendars(ctx, people, current?.id ?? null);
      for (const from of options) {
        if (from <= ctx.now()) throw new AppError('invalid', 'A time you chose has already passed.');
        const slot = { from, to: from + input.minutes * MINUTE };
        const busy = people.filter((p) => !isFree(calendar.find((c) => c.id === p.id)!, slot));
        if (busy.length)
          throw new AppError(
            'conflict',
            `1 of these times no longer suits ${list(busy.map((b) => b.name))}. Please suggest times again.`
          );
      }
      const [person] = await ctx.db
        .select()
        .from(candidates)
        .where(eq(candidates.id, app.candidateId));
      const wasBooked = current?.status === 'booked' && current.startsAt! > ctx.now();
      const hidden = isHidden({ app, job, stage: at }) && at.id === stage.id;
      const change = {
        interviewId: current?.id ?? '',
        kind: 'changed' as const,
        name: hidden ? hiddenName(app.number) : person!.name,
        candidateId: person!.id,
        jobTitle: job.title,
        stageName: stage.name,
        startsAt: null,
        place: ''
      };
      if (wasBooked) await tellInterviewers(ctx, change);

      let interviewId = current?.id;
      if (interviewId)
        await ctx.db
          .update(interviews)
          .set({
            status: 'offered',
            options,
            minutes: input.minutes,
            place: input.place,
            startsAt: null,
            endsAt: null,
            sequence: current!.sequence + 1
          })
          .where(eq(interviews.id, interviewId));
      else {
        interviewId = crypto.randomUUID();
        await ctx.db.insert(interviews).values({
          id: interviewId,
          companyId: ctx.company.id,
          applicationId: app.id,
          stageId: stage.id,
          status: 'offered',
          options,
          minutes: input.minutes,
          place: input.place,
          createdAt: ctx.now()
        });
      }
      await seat(ctx, { app, stageId: stage.id, memberIds: input.memberIds, interviewId });
      if (at.id !== stage.id)
        await record(ctx, ctx.me, {
          kind: 'moved',
          jobId: job.id,
          candidateId: app.candidateId,
          applicationId: app.id,
          detail: { from: at.id, to: stage.id, fromName: at.name, toName: stage.name }
        });
      await ctx.db
        .update(applications)
        .set({
          waitingSince: null,
          stageId: stage.id,
          stageSince: at.id === stage.id ? app.stageSince : ctx.now(),
          version: sql`${applications.version} + 1`
        })
        .where(eq(applications.id, app.id));
      await record(ctx, ctx.me, {
        kind: 'offered',
        jobId: job.id,
        candidateId: app.candidateId,
        applicationId: app.id,
        detail: { stage: stage.name, times: options.length }
      });
      const email = await writeTo(ctx, {
        person: person!,
        applicationId: app.id,
        memberId: ctx.me.id,
        kind: wasBooked ? 'changed' : 'times',
        subject: wasBooked
          ? `We need a new time for ${stage.name}`
          : `Choose a time: ${stage.name} at ${ctx.company.name}`,
        body: `Hi ${firstName(person!.name)},\n\n${
          wasBooked
            ? `The time we had for ${stage.name} no longer works on our side. I’m sorry about that.`
            : `We’d like to meet you. The next step for the ${job.title} job is ${stage.name}.`
        }\n\nIt takes ${count(input.minutes, 'minute')}, and you’ll meet ${list(people.map((p) => p.name))}. There ${
          options.length === 1 ? 'is 1 time' : `are ${options.length} times`
        } to choose from on your private page, shown on your own clock.\n\n${ctx.me.name}\n${ctx.company.name}`,
        button: undefined
      });
      return { email, interviewId };
    }
  ),

  'interview.cancel': op('manage', z.object({ interviewId: uid }), async (ctx, input) => {
    const [interview] = await ctx.db
      .select()
      .from(interviews)
      .where(
        and(eq(interviews.id, input.interviewId), eq(interviews.companyId, ctx.company.id))
      );
    if (!interview) throw notFound('interview');
    const { app, job } = await getManaged(ctx, interview.applicationId);
    if (interview.status === 'booked' && interview.endsAt! <= ctx.now())
      throw new AppError('invalid', 'This interview already took place.');
    const round = (await loadRounds(ctx, app, 'full')).find(
      (r) => r.stageId === interview.stageId
    );
    if (round?.mine && !round.mine.sentAt && round.sent > 0)
      throw new AppError(
        'sealed',
        'Others already sent their cards for this step. Send yours before you cancel it.'
      );
    const gone = await ctx.db
      .update(interviews)
      .set({ status: 'cancelled', sequence: interview.sequence + 1 })
      .where(and(eq(interviews.id, interview.id), ne(interviews.status, 'cancelled')))
      .returning({ id: interviews.id });
    if (!gone.length) throw new AppError('conflict', 'This interview was already cancelled.');
    const [[person], [stage]] = await Promise.all([
      ctx.db.select().from(candidates).where(eq(candidates.id, app.candidateId)),
      ctx.db.select().from(stages).where(eq(stages.id, interview.stageId))
    ]);
    if (interview.status === 'booked')
      await tellInterviewers(ctx, {
        interviewId: interview.id,
        kind: 'changed',
        name: person!.name,
        candidateId: person!.id,
        jobTitle: job.title,
        stageName: stage!.name,
        startsAt: null,
        place: ''
      });
    await ctx.db
      .delete(interviewers)
      .where(
        and(
          eq(interviewers.interviewId, interview.id),
          sql`not exists (select 1 from ${scorecards} where ${scorecards.applicationId} = ${interviewers.applicationId} and ${scorecards.stageId} = ${interviewers.stageId} and ${scorecards.memberId} = ${interviewers.memberId} and ${scorecards.sentAt} is not null)`
        )
      );
    if (app.status === 'active')
      await ctx.db
        .update(applications)
        .set({ waitingSince: ctx.now(), version: sql`${applications.version} + 1` })
        .where(eq(applications.id, app.id));
    await record(ctx, ctx.me, {
      kind: 'cancelled',
      jobId: job.id,
      candidateId: app.candidateId,
      applicationId: app.id,
      detail: { stage: stage!.name }
    });
    const email = await writeTo(ctx, {
      person: person!,
      applicationId: app.id,
      memberId: ctx.me.id,
      kind: 'changed',
      subject: `${stage!.name} at ${ctx.company.name} is off for now`,
      body: `Hi ${firstName(person!.name)},\n\nWe had to take back the time for ${stage!.name}. You don’t need to do anything. You’ll hear from us within ${count(ctx.company.answerDays, 'day')} about what comes next.\n\n${ctx.me.name}\n${ctx.company.name}`
    });
    return { email };
  }),

  'interview.list': op('any', none, async (ctx) => {
    const since = ctx.now() - 21 * DAY;
    const rows = await ctx.db
      .select({
        interview: interviews,
        app: applications,
        job: jobs,
        at: stages,
        person: candidates
      })
      .from(interviews)
      .innerJoin(applications, eq(applications.id, interviews.applicationId))
      .innerJoin(jobs, eq(jobs.id, applications.jobId))
      .innerJoin(stages, eq(stages.id, applications.stageId))
      .innerJoin(candidates, eq(candidates.id, applications.candidateId))
      .where(
        and(
          visible(ctx),
          ne(interviews.status, 'cancelled'),
          sql`(${interviews.startsAt} is null or ${interviews.startsAt} > ${since})`
        )
      )
      .orderBy(asc(interviews.startsAt));
    const [seats, names] = await Promise.all([
      ctx.db
        .select({
          interviewId: interviewers.interviewId,
          memberId: members.id,
          name: members.name,
          sentAt: scorecards.sentAt
        })
        .from(interviewers)
        .innerJoin(members, eq(members.id, interviewers.memberId))
        .leftJoin(
          scorecards,
          and(
            eq(scorecards.applicationId, interviewers.applicationId),
            eq(scorecards.stageId, interviewers.stageId),
            eq(scorecards.memberId, interviewers.memberId)
          )
        )
        .where(eq(interviewers.companyId, ctx.company.id)),
      ctx.db
        .select({ id: stages.id, name: stages.name })
        .from(stages)
        .innerJoin(jobs, eq(jobs.id, stages.jobId))
        .where(eq(jobs.companyId, ctx.company.id))
    ]);
    return {
      interviews: rows.map(({ interview: i, app, job, at, person }) => {
        const people = seats.filter((s) => s.interviewId === i.id);
        return {
          id: i.id,
          applicationId: app.id,
          candidateId: person.id,
          name: isHidden({ app, job, stage: at }) ? hiddenName(app.number) : person.name,
          jobTitle: job.title,
          stageId: i.stageId,
          stageName: names.find((n) => n.id === i.stageId)?.name ?? '',
          status: i.status as 'offered' | 'booked',
          startsAt: i.startsAt,
          endsAt: i.endsAt,
          options: i.options.length,
          place: i.place,
          people: people.map(({ memberId, name, sentAt }) => ({
            memberId,
            name,
            sent: sentAt !== null
          })),
          mine: people.some((p) => p.memberId === ctx.me.id),
          myCard: people.some((p) => p.memberId === ctx.me.id && p.sentAt === null)
        };
      })
    };
  }),

  /** Asks people to judge a step without a meeting, such as a work sample. */
  'cards.ask': op(
    'manage',
    z.object({ applicationId: uid, stageId: uid, memberIds }),
    async (ctx, input) => {
      const { app, job } = await getManaged(ctx, input.applicationId);
      const stage = await stageOf(ctx, job.id, input.stageId);
      await activeMembers(ctx, input.memberIds);
      const rounds = await loadRounds(ctx, app, 'full');
      const existing = rounds.find((r) => r.stageId === stage.id);
      const [meeting] = await ctx.db
        .select({ id: interviews.id })
        .from(interviews)
        .where(
          and(
            eq(interviews.applicationId, app.id),
            eq(interviews.stageId, stage.id),
            ne(interviews.status, 'cancelled')
          )
        );
      await seat(ctx, {
        app,
        stageId: stage.id,
        memberIds: [
          ...new Set([...(existing?.people.map((p) => p.memberId) ?? []), ...input.memberIds])
        ],
        interviewId: meeting?.id ?? null
      });
      await record(ctx, ctx.me, {
        kind: 'asked',
        jobId: job.id,
        candidateId: app.candidateId,
        applicationId: app.id,
        detail: { stage: stage.name, people: input.memberIds.length }
      });
      return { asked: input.memberIds.length };
    }
  ),

  /** Lets a round open without someone who can't write their card. */
  'cards.excuse': op(
    'manage',
    z.object({ applicationId: uid, stageId: uid, memberId: uid }),
    async (ctx, input) => {
      const { app, job, stage } = await getManaged(ctx, input.applicationId);
      const rounds = await loadRounds(ctx, app, 'full');
      const seatOf = rounds
        .find((r) => r.stageId === input.stageId)
        ?.people.find((p) => p.memberId === input.memberId);
      if (!seatOf) throw notFound('interviewer');
      if (seatOf.sent) throw new AppError('conflict', `${seatOf.name} already sent a card.`);
      if (input.memberId === ctx.me.id)
        throw new AppError(
          'sealed',
          'You can’t excuse yourself: your own missing card is what keeps the others sealed. Another person who runs this job can.'
        );
      await ctx.db.batch([
        ctx.db
          .delete(interviewers)
          .where(
            and(
              eq(interviewers.applicationId, app.id),
              eq(interviewers.stageId, input.stageId),
              eq(interviewers.memberId, input.memberId)
            )
          ),
        ctx.db
          .delete(scorecards)
          .where(
            and(
              eq(scorecards.applicationId, app.id),
              eq(scorecards.stageId, input.stageId),
              eq(scorecards.memberId, input.memberId),
              isNull(scorecards.sentAt)
            )
          ),
        record(ctx, ctx.me, {
          kind: 'excused',
          jobId: job.id,
          candidateId: app.candidateId,
          applicationId: app.id,
          detail: { person: seatOf.name, stage: stage.name }
        })
      ]);
      return { excused: true };
    }
  ),

  'card.save': op(
    'any',
    z.object({
      applicationId: uid,
      stageId: uid,
      marks: z.record(
        uid,
        z.object({
          step: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable(),
          reason: z.string().max(4000).transform((v) => cleanLine(v, 1500))
        })
      ),
      recommendation: z
        .union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)])
        .nullable(),
      summary: z.string().max(4000).transform((v) => cleanLine(v, 1500)),
      send: z.boolean()
    }),
    async (ctx, input) => {
      const { app, job } = await getApplication(ctx, input.applicationId);
      const rounds = await loadRounds(ctx, app, 'interview');
      const round = rounds.find((r) => r.stageId === input.stageId);
      if (!round?.mine) throw notFound('scorecard');
      if (round.mine.sentAt)
        throw new AppError('conflict', 'Your card is already sent, and sent cards don’t change.');
      const marks = Object.fromEntries(
        round.criteria.map((c) => [c.id, input.marks[c.id] ?? { step: null, reason: '' }])
      );
      if (input.send) {
        for (const c of round.criteria) {
          if (!marks[c.id]!.step)
            throw new AppError('invalid', `Choose a step for “${c.label}”.`);
          if (marks[c.id]!.reason.length < 3)
            throw new AppError('invalid', `Write a reason for “${c.label}”.`);
        }
        if (!input.recommendation)
          throw new AppError('invalid', 'Say whether you would work with this person.');
        if (input.summary.length < 3)
          throw new AppError('invalid', 'Write a sentence for your recommendation.');
      }
      const now = ctx.now();
      const values = {
        marks,
        recommendation: input.recommendation,
        summary: input.summary,
        sentAt: input.send ? now : null,
        updatedAt: now
      };
      const saved = await ctx.db
        .insert(scorecards)
        .values({
          companyId: ctx.company.id,
          applicationId: app.id,
          stageId: input.stageId,
          memberId: ctx.me.id,
          ...values
        })
        .onConflictDoUpdate({
          target: [scorecards.applicationId, scorecards.stageId, scorecards.memberId],
          set: values,
          setWhere: isNull(scorecards.sentAt)
        })
        .returning({ id: scorecards.id });
      if (!saved.length)
        throw new AppError('conflict', 'Your card is already sent, and sent cards don’t change.');
      if (input.send)
        await record(ctx, ctx.me, {
          kind: 'carded',
          jobId: job.id,
          candidateId: app.candidateId,
          applicationId: app.id,
          detail: { stage: round.stageName }
        });
      const after = await loadRounds(ctx, app, 'interview');
      return { sent: input.send, round: after.find((r) => r.stageId === input.stageId)! };
    }
  )
};

