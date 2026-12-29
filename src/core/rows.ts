import { and, desc, eq, inArray, ne, sql, type SQL } from 'drizzle-orm';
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
import { isHidden, runsJob } from './access';
import type { TeamCtx } from './context';
import { daysWaited } from './time';

export type State = 'waiting' | 'choosing' | 'booked' | 'done';
export type Row = {
  id: string;
  candidateId: string;
  jobId: string;
  jobTitle: string;
  stageId: string;
  stageName: string;
  stagePosition: number;
  name: string;
  hidden: boolean;
  line: string;
  source: string;
  status: 'active' | 'hired' | 'declined' | 'withdrawn';
  version: number;
  /** Whole days without an answer. Empty while nothing is owed. */
  days: number | null;
  over: boolean;
  state: State;
  interviewAt: number | null;
  cardsAsked: number;
  cardsIn: number;
  /** This person still has to write a card. */
  myCard: boolean;
  appliedAt: number;
  runs: boolean;
};

export const hiddenName = (number: number) => `Applicant ${number}`;

/** The strips: everything a board, a table, or a list shows about people. */
export async function loadRows(ctx: TeamCtx, where: SQL, limit = 2000): Promise<Row[]> {
  const base = ctx.db
    .select({ app: applications, job: jobs, stage: stages, person: candidates })
    .from(applications)
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(stages, eq(stages.id, applications.stageId))
    .innerJoin(candidates, eq(candidates.id, applications.candidateId))
    .where(where)
    .orderBy(sql`${applications.waitingSince} is null`, applications.waitingSince)
    .limit(limit);
  const meetings = ctx.db
    .select({
      applicationId: interviews.applicationId,
      status: interviews.status,
      startsAt: interviews.startsAt,
      endsAt: interviews.endsAt
    })
    .from(interviews)
    .innerJoin(applications, eq(applications.id, interviews.applicationId))
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(stages, eq(stages.id, applications.stageId))
    .innerJoin(candidates, eq(candidates.id, applications.candidateId))
    .where(and(where, ne(interviews.status, 'cancelled')))
    .orderBy(desc(interviews.startsAt));
  const cards = ctx.db
    .select({
      applicationId: interviewers.applicationId,
      stageId: interviewers.stageId,
      memberId: interviewers.memberId,
      sentAt: scorecards.sentAt,
      removedAt: members.removedAt
    })
    .from(interviewers)
    .innerJoin(applications, eq(applications.id, interviewers.applicationId))
    .innerJoin(jobs, eq(jobs.id, applications.jobId))
    .innerJoin(stages, eq(stages.id, applications.stageId))
    .innerJoin(candidates, eq(candidates.id, applications.candidateId))
    .innerJoin(members, eq(members.id, interviewers.memberId))
    .leftJoin(
      scorecards,
      and(
        eq(scorecards.applicationId, interviewers.applicationId),
        eq(scorecards.stageId, interviewers.stageId),
        eq(scorecards.memberId, interviewers.memberId)
      )
    )
    .where(where);
  const [rows, times, judged] = await Promise.all([base, meetings, cards]);
  const now = ctx.now();

  return rows.map(({ app, job, stage, person }) => {
    const hidden = isHidden({ app, job, stage });
    const own = times.filter((t) => t.applicationId === app.id);
    const booked = own.filter((t) => t.status === 'booked' && t.endsAt! > now).at(-1);
    const offered = own.some((t) => t.status === 'offered');
    const round = judged.filter(
      (c) => c.applicationId === app.id && (c.sentAt !== null || c.removedAt === null)
    );
    const here = round.filter((c) => c.stageId === app.stageId);
    const days = app.status === 'active' ? daysWaited(app.waitingSince, now) : null;
    return {
      id: app.id,
      candidateId: person.id,
      jobId: job.id,
      jobTitle: job.title,
      stageId: stage.id,
      stageName: stage.name,
      stagePosition: stage.position,
      name: hidden ? hiddenName(app.number) : person.name,
      hidden,
      line: hidden ? '' : person.line,
      source: app.source,
      status: app.status,
      version: app.version,
      days,
      over: days !== null && days >= ctx.company.answerDays,
      state:
        app.status !== 'active'
          ? 'done'
          : booked
            ? 'booked'
            : offered && app.waitingSince === null
              ? 'choosing'
              : 'waiting',
      interviewAt: booked?.startsAt ?? null,
      cardsAsked: here.length,
      cardsIn: here.filter((c) => c.sentAt !== null).length,
      myCard: round.some((c) => c.memberId === ctx.me.id && c.sentAt === null),
      appliedAt: app.createdAt,
      runs: runsJob(ctx.me, job)
    };
  });
}

export const byIds = (ids: string[]) => inArray(applications.id, ids);
