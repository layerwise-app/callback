import { and, eq, exists, isNull, or, sql, type SQL } from 'drizzle-orm';
import { config } from '~/config';
import { applications, changes, interviewers, jobs, members, stages } from '~/db/schema';
import { forbidden, notFound, type Ctx, type Member, type TeamCtx } from './context';

export type Level = 'full' | 'interview';

/** Owners run every job, hiring managers run their own. */
export const runsJob = (me: Member, job: { managerId: string | null }) =>
  me.role === 'owner' || (me.role === 'manager' && job.managerId === me.id);

export async function getJob(ctx: TeamCtx, jobId: string) {
  const [job] = await ctx.db
    .select()
    .from(jobs)
    .where(and(eq(jobs.id, jobId), eq(jobs.companyId, ctx.company.id)));
  if (!job) throw notFound('job');
  if (!runsJob(ctx.me, job)) throw forbidden();
  return job;
}

const judges = (ctx: TeamCtx) =>
  exists(
    ctx.db
      .select({ one: sql`1` })
      .from(interviewers)
      .where(
        and(
          eq(interviewers.applicationId, applications.id),
          eq(interviewers.memberId, ctx.me.id)
        )
      )
  );

/** Which applications this person may see. Needs `jobs` in the query. */
export function visible(ctx: TeamCtx): SQL {
  const mine = eq(applications.companyId, ctx.company.id);
  if (ctx.me.role === 'owner') return mine;
  if (ctx.me.role === 'manager')
    return and(mine, or(eq(jobs.managerId, ctx.me.id), judges(ctx)))!;
  return and(mine, judges(ctx))!;
}

/** Applications of jobs this person runs. */
export function managed(ctx: TeamCtx): SQL {
  const mine = eq(applications.companyId, ctx.company.id);
  if (ctx.me.role === 'owner') return mine;
  if (ctx.me.role === 'manager') return and(mine, eq(jobs.managerId, ctx.me.id))!;
  return sql`0`;
}

export async function getApplication(ctx: TeamCtx, applicationId: string) {
  const [row] = await ctx.db
    .select({ app: applications, job: jobs, stage: stages })
    .from(applications)
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(stages, eq(stages.id, applications.stageId))
    .where(and(eq(applications.id, applicationId), visible(ctx)));
  if (!row) throw notFound('application');
  const level: Level = runsJob(ctx.me, row.job) ? 'full' : 'interview';
  return { ...row, level };
}

export async function getManaged(ctx: TeamCtx, applicationId: string) {
  const row = await getApplication(ctx, applicationId);
  if (row.level !== 'full') throw forbidden();
  return row;
}

type Look = {
  job: { firstLook: boolean };
  stage: { position: number };
  app: { status: string; revealedAt: number | null };
};
/** First look: the name stays hidden until someone shows or moves the person. */
export const isHidden = ({ job, stage, app }: Look) =>
  config.parts.firstLook &&
  job.firstLook &&
  stage.position === 0 &&
  app.status === 'active' &&
  app.revealedAt === null;

export const teamMembers = (ctx: TeamCtx) =>
  ctx.db
    .select()
    .from(members)
    .where(and(eq(members.companyId, ctx.company.id), isNull(members.removedAt)))
    .orderBy(members.createdAt);

export type ChangeInput = {
  kind: string;
  jobId?: string | null;
  candidateId?: string | null;
  applicationId?: string | null;
  detail?: Record<string, string | number | null>;
};

/** A line in the history. Returned as a query, so it can join a batch. */
export const record = (
  ctx: Ctx & { company: { id: string } },
  who: { id: string; name: string } | null,
  change: ChangeInput
) =>
  ctx.db.insert(changes).values({
    companyId: ctx.company.id,
    jobId: change.jobId ?? null,
    candidateId: change.candidateId ?? null,
    applicationId: change.applicationId ?? null,
    memberId: who?.id ?? null,
    actor: who?.name ?? 'Candidate',
    kind: change.kind,
    detail: change.detail ?? {},
    createdAt: ctx.now()
  });
