import type { Criterion, Step } from '~/db/schema';
import type { Card } from './rounds';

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
