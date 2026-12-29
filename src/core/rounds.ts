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
  /** Why it is sealed, in words. Empty when it is open. */
  sealed: string;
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
  const owes = seats.some(
    (s) => s.memberId === ctx.me.id && !cardOf(s.stageId, s.memberId)?.sentAt
  );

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
    const open = !owes && (judge ? judge.sent : complete);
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
        sealed: open
          ? ''
          : owes
            ? 'The other cards open when you send yours.'
            : 'These cards open when all of them are in.',
        cards: open ? people.filter((p) => p.sent).map(show) : []
      }
    ];
  });
}

/** How far apart people are on 1 line: 0 is agreement, 3 is opposite ends. */
export function spread(steps: (Step | null | undefined)[]): number {
  const given = steps.filter((s): s is Step => typeof s === 'number');
  return given.length < 2 ? 0 : Math.max(...given) - Math.min(...given);
}

/** Lines with the widest disagreement first; agreement keeps its own order. */
export function byDisagreement(criteria: Criterion[], cards: Card[]) {
  return criteria
    .map((criterion, index) => ({
      criterion,
      index,
      spread: spread(cards.map((card) => card.marks[criterion.id]?.step))
    }))
    .sort((a, b) => b.spread - a.spread || a.index - b.index);
}
