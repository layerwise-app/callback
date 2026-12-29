import { and, eq } from 'drizzle-orm';
import {
  interviewers,
  members,
  scorecards,
  stages,
  type Criterion,
  type Mark,
  type Step
} from '~/db/schema';
import type { Level } from './access';
import type { TeamCtx } from './context';
import type { Waits } from './seal';

export type Card = {
  memberId: string;
  name: string;
  title: string;
  marks: Record<string, Mark>;
  recommendation: Step | null;
  summary: string;
  sentAt: number | null;
};

export type Round = {
  stageId: string;
  stageName: string;
  position: number;
  criteria: Criterion[];
  people: { memberId: string; name: string; title: string; sent: boolean }[];
  asked: number;
  sent: number;
  /** This person's own card, sent or not. Empty when they don't judge here. */
  mine: Card | null;
  open: boolean;
  /** What keeps it sealed for this reader. seal.ts puts it into words. */
  waits: Waits;
  /** Everyone's sent cards. Empty for as long as the round is sealed. */
  cards: Card[];
};

/**
 * The seal. This is the only place that reads other people's cards, and it
 * decides from the database, not from anything the browser says:
 *
 * 1. Someone who still owes a card on this application sees no other card.
 * 2. After sending, they see every sent card of the rounds they judged.
 * 3. Everyone else who may see the application sees a round only when all of
 *    its cards are in, so nobody can carry half of it to a colleague.
 */
export async function loadRounds(
  ctx: TeamCtx,
  application: { id: string; jobId: string },
  _level: Level
): Promise<Round[]> {
  const [steps, seats, sentCards] = await Promise.all([
    ctx.db
      .select()
      .from(stages)
      .where(eq(stages.jobId, application.jobId))
      .orderBy(stages.position),
    ctx.db
      .select({
        stageId: interviewers.stageId,
        memberId: interviewers.memberId,
        name: members.name,
        title: members.title,
        removedAt: members.removedAt
      })
      .from(interviewers)
      .innerJoin(members, eq(members.id, interviewers.memberId))
      .where(
        and(
          eq(interviewers.applicationId, application.id),
          eq(interviewers.companyId, ctx.company.id)
        )
      )
      .orderBy(interviewers.createdAt, members.name),
    ctx.db
      .select()
      .from(scorecards)
      .where(
        and(
          eq(scorecards.applicationId, application.id),
          eq(scorecards.companyId, ctx.company.id)
        )
      )
  ]);
  const cardOf = (stageId: string, memberId: string) =>
    sentCards.find((c) => c.stageId === stageId && c.memberId === memberId);
  const owed = steps
    .filter((stage) =>
      seats.some(
        (s) =>
          s.stageId === stage.id &&
          s.memberId === ctx.me.id &&
          !cardOf(stage.id, s.memberId)?.sentAt
      )
    )
    .map((stage) => ({ stageId: stage.id, stageName: stage.name }));

  return steps.flatMap((stage) => {
    // Someone who left the team no longer holds a round up.
    const round = seats.filter(
      (s) =>
        s.stageId === stage.id &&
        (s.removedAt === null || cardOf(stage.id, s.memberId)?.sentAt)
    );
    if (!round.length) return [];
    const people = round.map((s) => ({
      memberId: s.memberId,
      name: s.name,
      title: s.title,
      sent: Boolean(cardOf(stage.id, s.memberId)?.sentAt)
    }));
    const sent = people.filter((p) => p.sent).length;
    const judge = people.find((p) => p.memberId === ctx.me.id);
    const complete = sent === people.length;
    const open = !owed.length && (judge ? judge.sent : complete);
    const show = (p: (typeof people)[number]): Card => {
      const card = cardOf(stage.id, p.memberId);
      return {
        memberId: p.memberId,
        name: p.name,
        title: p.title,
        marks: card?.marks ?? {},
        recommendation: card?.recommendation ?? null,
        summary: card?.summary ?? '',
        sentAt: card?.sentAt ?? null
      };
    };
    return [
      {
        stageId: stage.id,
        stageName: stage.name,
        position: stage.position,
        criteria: stage.criteria,
        people,
        asked: people.length,
        sent,
        mine: judge ? show(judge) : null,
        open,
        waits: {
          mine: owed,
          // Someone who judged here doesn't have to wait for the rest.
          others: judge ? [] : people.filter((p) => !p.sent).map((p) => p.name)
        },
        cards: open ? people.filter((p) => p.sent).map(show) : []
      }
    ];
  });
}
