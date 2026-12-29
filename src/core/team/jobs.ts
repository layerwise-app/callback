import { and, asc, count as rows, eq, notExists, sql } from 'drizzle-orm';
import { z } from 'zod';
import { config } from '~/config';
import {
  applications,
  candidates,
  interviewers,
  jobs,
  members,
  questions,
  stages
} from '~/db/schema';
import { getJob, isHidden, record, runsJob, teamMembers } from '../access';
import { AppError, forbidden } from '../context';
import { draftAnswer } from '../drafts';
import { hiddenName } from '../rows';
import { cleanLine, cleanText, count, slugify } from '../text';
import { daysWaited } from '../time';
import { op, uid } from './op';

const { limits } = config;
const line = (max: number) => z.string().max(max * 4).transform((v) => cleanLine(v, max));
const block = (max: number) => z.string().max(max * 2).transform((v) => cleanText(v, max));
const pay = z.number().int().min(1).max(10_000_000).nullable();

export const jobInput = z.object({
  id: uid.nullable(),
  title: line(90).refine((v) => v.length > 1, 'Give the job a title.'),
  summary: block(400),
  work: block(6000),
  firstMonth: block(4000),
  looking: block(4000),
  city: line(80),
  region: line(80),
  country: line(2),
  workplace: z.enum(['site', 'hybrid', 'remote']),
  hours: line(120),
  employment: z.enum(['FULL_TIME', 'PART_TIME', 'CONTRACTOR', 'TEMPORARY']),
  payFrom: pay,
  payTo: pay,
  payUnit: z.enum(['HOUR', 'YEAR']),
  noPayReason: line(300),
  managerId: uid.nullable(),
  firstLook: z.boolean(),
  stages: z
    .array(
      z.object({
        id: uid.nullable(),
        name: line(40).refine((v) => v.length > 0, 'Give every step a name.'),
        kind: z.enum(['new', 'review', 'interview', 'offer']),
        length: line(40),
        blurb: line(300),
        criteria: z
          .array(z.object({ id: uid, label: line(60), hint: line(200) }))
          .max(limits.criteriaMax, `Judge at most ${limits.criteriaMax} things per step.`)
      })
    )
    .min(2, 'A job needs at least 2 steps.')
    .max(8, 'A job can have at most 8 steps.'),
  questions: z
    .array(
      z.object({
        id: uid.nullable(),
        label: line(200).refine((v) => v.length > 0, 'Write the question, or remove it.'),
        kind: z.enum(['short', 'long', 'yesno']),
        required: z.boolean(),
        aboutPay: z.boolean()
      })
    )
    .max(limits.questionsPerJob, `Ask at most ${limits.questionsPerJob} questions.`)
});
export type JobInput = z.input<typeof jobInput>;

type Ready = Omit<z.output<typeof jobInput>, 'id'>;

/** What still stands between a draft and the careers page, in words. */
export function missing(job: Ready): string[] {
  const out: string[] = [];
  if (!job.summary) out.push('Write 1 or 2 sentences that sum up the job.');
  if (!job.work) out.push('Describe the work.');
  if (!job.firstMonth) out.push('Say what the first month looks like.');
  if (!job.hours) out.push('Say which hours the job has.');
  if (job.workplace !== 'remote' && !job.city) out.push('Say where the work happens.');
  if (job.payFrom === null && !job.noPayReason)
    out.push('Add a pay range, or write why there isn’t one. Candidates will read it.');
  if (job.payFrom !== null && job.payTo !== null && job.payTo < job.payFrom)
    out.push('The pay range ends below where it starts.');
  for (const stage of job.stages)
    if (
      (stage.kind === 'review' || stage.kind === 'interview') &&
      stage.criteria.filter((c) => c.label).length < limits.criteriaMin
    )
      out.push(
        `List ${limits.criteriaMin} to ${limits.criteriaMax} things to judge at “${stage.name}”.`
      );
  for (const stage of job.stages)
    if (stage.kind !== 'new' && !stage.length)
      out.push(`Say how long “${stage.name}” takes.`);
  return out;
}

export const jobOps = {
  'job.get': op('manage', z.object({ jobId: uid }), async (ctx, { jobId }) => {
    const job = await getJob(ctx, jobId);
    const [steps, asks, used, people] = await Promise.all([
      ctx.db.select().from(stages).where(eq(stages.jobId, job.id)).orderBy(asc(stages.position)),
      ctx.db
        .select()
        .from(questions)
        .where(eq(questions.jobId, job.id))
        .orderBy(asc(questions.position)),
      ctx.db
        .selectDistinct({ stageId: interviewers.stageId })
        .from(interviewers)
        .innerJoin(applications, eq(applications.id, interviewers.applicationId))
        .where(eq(applications.jobId, job.id)),
      teamMembers(ctx)
    ]);
    return {
      job,
      stages: steps.map((s) => ({ ...s, locked: used.some((u) => u.stageId === s.id) })),
      questions: asks,
      managers: people
        .filter((m) => m.role !== 'interviewer')
        .map((m) => ({ id: m.id, name: m.name }))
    };
  }),

  'job.save': op('manage', jobInput, async (ctx, input) => {
    const before = input.id ? await getJob(ctx, input.id) : null;
    const { db } = ctx;
    // A hiring manager can't hand a job to someone else or take one over.
    let managerId = ctx.me.role === 'owner' ? input.managerId : ctx.me.id;
    if (managerId) {
      const [manager] = await db
        .select({ role: members.role, removedAt: members.removedAt })
        .from(members)
        .where(and(eq(members.id, managerId), eq(members.companyId, ctx.company.id)));
      if (!manager || manager.removedAt || manager.role === 'interviewer') managerId = null;
    }
    if (before?.status === 'open') {
      const [first] = missing(input);
      if (first) throw new AppError('invalid', `This job is public. ${first}`);
    }
    const fields = {
      title: input.title,
      summary: input.summary,
      work: input.work,
      firstMonth: input.firstMonth,
      looking: input.looking,
      city: input.city,
      region: input.region,
      country: input.country.toUpperCase() || 'US',
      workplace: input.workplace,
      hours: input.hours,
      employment: input.employment,
      payFrom: input.payFrom,
      payTo: input.payFrom === null ? null : input.payTo,
      payUnit: input.payUnit,
      noPayReason: input.payFrom === null ? input.noPayReason : '',
      managerId,
      firstLook: input.firstLook
    };
    let jobId = before?.id;
    if (jobId) await db.update(jobs).set(fields).where(eq(jobs.id, jobId));
    else {
      const wanted = slugify(input.title);
      const taken = new Set(
        (
          await db
            .select({ slug: jobs.slug })
            .from(jobs)
            .where(eq(jobs.companyId, ctx.company.id))
        ).map((j) => j.slug)
      );
      let slug = wanted;
      for (let n = 2; taken.has(slug); n++) slug = `${wanted}-${n}`;
      jobId = crypto.randomUUID();
      await db
        .insert(jobs)
        .values({ id: jobId, companyId: ctx.company.id, slug, createdAt: ctx.now(), ...fields });
    }

    const [old, used, judged, oldQuestions] = await Promise.all([
      db.select().from(stages).where(eq(stages.jobId, jobId)),
      db
        .select({ stageId: applications.stageId, n: rows() })
        .from(applications)
        .where(eq(applications.jobId, jobId))
        .groupBy(applications.stageId),
      db
        .selectDistinct({ stageId: interviewers.stageId })
        .from(interviewers)
        .innerJoin(applications, eq(applications.id, interviewers.applicationId))
        .where(eq(applications.jobId, jobId)),
      db.select({ id: questions.id }).from(questions).where(eq(questions.jobId, jobId))
    ]);
    const kept = new Set(input.stages.map((s) => s.id));
    for (const stage of old.filter((s) => !kept.has(s.id))) {
      if (used.some((u) => u.stageId === stage.id) || judged.some((j) => j.stageId === stage.id))
        throw new AppError(
          'invalid',
          `“${stage.name}” can’t be removed while people or scorecards are in it.`
        );
      await db.delete(stages).where(eq(stages.id, stage.id));
    }
    for (const [position, stage] of input.stages.entries()) {
      const existing = old.find((s) => s.id === stage.id);
      const criteria = stage.criteria.filter((c) => c.label);
      const locked = existing && judged.some((j) => j.stageId === existing.id);
      if (locked && JSON.stringify(existing.criteria) !== JSON.stringify(criteria))
        throw new AppError(
          'invalid',
          `The things to judge at “${existing.name}” were set before the first interview and stay as they are.`
        );
      const values = {
        position,
        name: stage.name,
        kind: position === 0 ? ('new' as const) : stage.kind,
        length: stage.length,
        blurb: stage.blurb,
        criteria
      };
      if (existing) await db.update(stages).set(values).where(eq(stages.id, existing.id));
      else await db.insert(stages).values({ jobId, ...values });
    }
    const keptQuestions = new Set(input.questions.map((q) => q.id));
    for (const q of oldQuestions)
      if (!keptQuestions.has(q.id)) await db.delete(questions).where(eq(questions.id, q.id));
    for (const [position, q] of input.questions.entries()) {
      const values = {
        position,
        label: q.label,
        kind: q.kind,
        required: q.required,
        aboutPay: q.aboutPay
      };
      if (q.id && oldQuestions.some((o) => o.id === q.id))
        await db.update(questions).set(values).where(eq(questions.id, q.id));
      else await db.insert(questions).values({ jobId, ...values });
    }
    await record(ctx, ctx.me, {
      kind: before ? 'job.changed' : 'job.written',
      jobId,
      detail: { title: input.title }
    });
    return { jobId, missing: missing(input) };
  }),

  'job.publish': op('manage', z.object({ jobId: uid }), async (ctx, { jobId }) => {
    const job = await getJob(ctx, jobId);
    if (!ctx.confirmed)
      throw new AppError(
        'unconfirmed',
        'Confirm your email address first. Candidates will get mail in your company’s name.'
      );
    const [steps, asks] = await Promise.all([
      ctx.db.select().from(stages).where(eq(stages.jobId, job.id)).orderBy(asc(stages.position)),
      ctx.db.select().from(questions).where(eq(questions.jobId, job.id))
    ]);
    const [first] = missing({ ...job, stages: steps, questions: asks });
    if (first) throw new AppError('invalid', first);
    await ctx.db
      .update(jobs)
      .set({ status: 'open', publishedAt: job.publishedAt ?? ctx.now(), closedAt: null })
      .where(eq(jobs.id, job.id));
    await record(ctx, ctx.me, {
      kind: job.publishedAt ? 'job.reopened' : 'job.published',
      jobId,
      detail: { title: job.title }
    });
    return { slug: job.slug };
  }),

  /** The people a job still owes an answer, each with a draft to read. */
  'job.closing': op('manage', z.object({ jobId: uid }), async (ctx, { jobId }) => {
    const job = await getJob(ctx, jobId);
    const people = await ctx.db
      .select({ app: applications, stage: stages, person: candidates })
      .from(applications)
      .innerJoin(stages, eq(stages.id, applications.stageId))
      .innerJoin(candidates, eq(candidates.id, applications.candidateId))
      .where(and(eq(applications.jobId, job.id), eq(applications.status, 'active')))
      .orderBy(sql`${stages.position} desc`, asc(applications.createdAt));
    const met = new Set(
      (
        await ctx.db
          .selectDistinct({ id: interviewers.applicationId })
          .from(interviewers)
          .innerJoin(applications, eq(applications.id, interviewers.applicationId))
          .where(
            and(eq(applications.jobId, job.id), sql`${interviewers.interviewId} is not null`)
          )
      ).map((r) => r.id)
    );
    const totals = await ctx.db
      .select({ status: applications.status, n: rows() })
      .from(applications)
      .where(eq(applications.jobId, job.id))
      .groupBy(applications.status);
    return {
      job: { id: job.id, title: job.title, status: job.status, slug: job.slug },
      answered: totals.filter((t) => t.status !== 'active').reduce((a, t) => a + t.n, 0),
      hired: totals.find((t) => t.status === 'hired')?.n ?? 0,
      people: people.map(({ app, stage, person }) => {
        const days = daysWaited(app.waitingSince, ctx.now());
        const hidden = isHidden({ app, job, stage });
        return {
          applicationId: app.id,
          candidateId: person.id,
          name: hidden ? hiddenName(app.number) : person.name,
          line: hidden ? '' : person.line,
          stageName: stage.name,
          days,
          draft: draftAnswer({
            kind: 'decline',
            jobTitle: job.title,
            company: ctx.company.name,
            sender: ctx.me.name,
            stageName: stage.name,
            stagePosition: stage.position,
            hadInterview: met.has(app.id),
            days,
            answerDays: ctx.company.answerDays,
            closing: true
          })
        };
      })
    };
  }),

  'job.close': op('manage', z.object({ jobId: uid }), async (ctx, { jobId }) => {
    const job = await getJob(ctx, jobId);
    if (job.status !== 'open') throw new AppError('conflict', 'This job isn’t open.');
    const [hired] = await ctx.db
      .select({ id: applications.id })
      .from(applications)
      .where(and(eq(applications.jobId, job.id), eq(applications.status, 'hired')))
      .limit(1);
    // The check and the change are 1 statement, so nobody can slip in between.
    const closed = await ctx.db
      .update(jobs)
      .set({ status: hired ? 'filled' : 'closed', closedAt: ctx.now() })
      .where(
        and(
          eq(jobs.id, job.id),
          eq(jobs.status, 'open'),
          notExists(
            ctx.db
              .select({ one: sql`1` })
              .from(applications)
              .where(and(eq(applications.jobId, job.id), eq(applications.status, 'active')))
          )
        )
      )
      .returning({ status: jobs.status });
    if (!closed.length) {
      const [left] = await ctx.db
        .select({ n: rows() })
        .from(applications)
        .where(and(eq(applications.jobId, job.id), eq(applications.status, 'active')));
      throw new AppError(
        'people_waiting',
        `${count(left!.n, 'person', 'people')} still ${left!.n === 1 ? 'needs' : 'need'} an answer before this job can close.`
      );
    }
    await record(ctx, ctx.me, { kind: 'job.closed', jobId, detail: { title: job.title } });
    return { status: closed[0]!.status };
  }),

  'job.delete': op('manage', z.object({ jobId: uid }), async (ctx, { jobId }) => {
    const job = await getJob(ctx, jobId);
    if (!runsJob(ctx.me, job)) throw forbidden();
    const gone = await ctx.db
      .delete(jobs)
      .where(
        and(
          eq(jobs.id, job.id),
          eq(jobs.status, 'draft'),
          notExists(
            ctx.db
              .select({ one: sql`1` })
              .from(applications)
              .where(eq(applications.jobId, job.id))
          )
        )
      )
      .returning({ id: jobs.id });
    if (!gone.length)
      throw new AppError('invalid', 'Only a draft that nobody applied to can be deleted.');
    return { deleted: true };
  })
};
