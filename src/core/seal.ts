import type { Round } from './rounds';
import { count, firstName, list } from './text';

/** What still keeps a round sealed for 1 reader. Both lists are empty when it is open. */
export type Waits = {
  /** Cards this reader still owes on the application, in this step or another. */
  mine: { stageId: string; stageName: string }[];
  /** Names of the people whose cards for this step are missing, when that matters. */
  others: string[];
};

/** A piece of a sentence. With a stageId, it links to the reader's card for that step. */
export type Piece = { text: string; stageId?: string };

/** "Ida", but "Applicant 14" in full while the name is hidden. */
const called = (name: string) => (/^Applicant \d+$/.test(name) ? name : firstName(name));

/** "your Shop visit card on Ida", or 2 of them, each with its own link. */
export function owedCards(mine: Waits['mine'], person: string): Piece[] {
  return mine.flatMap((stage, at) => {
    const last = at === mine.length - 1;
    const card = {
      text: `your ${stage.stageName} card${last ? ` on ${called(person)}` : ''}`,
      stageId: stage.stageId
    };
    if (at === 0) return [card];
    return [{ text: !last ? ', ' : mine.length > 2 ? ', and ' : ' and ' }, card];
  });
}

/** Says exactly what is missing before the cards of a sealed round open. */
export function sealWords(round: Pick<Round, 'stageName' | 'waits'>, person: string): Piece[] {
  const { mine, others } = round.waits;
  if (!mine.length && !others.length) return [];
  const theirs = others.length
    ? `${list(others)} ${others.length === 1 ? 'sends' : 'send'} their ${round.stageName} ${others.length === 1 ? 'card' : 'cards'}`
    : '';
  if (!mine.length) return [{ text: `These open when ${theirs} on ${called(person)}.` }];
  return [
    { text: 'These open when you send ' },
    ...owedCards(mine, person),
    { text: theirs ? `, and ${theirs}.` : '.' }
  ];
}

/** When the last card came in. Null while the round is sealed, or without any card. */
export function lastCardAt(round: Pick<Round, 'open' | 'cards'>): number | null {
  const times = round.open ? round.cards.flatMap((c) => c.sentAt ?? []) : [];
  return times.length ? Math.max(...times) : null;
}

/** What sending the card of this round does, for the question before it is sent. */
export function afterSending(round: Pick<Round, 'stageId' | 'sent' | 'waits'>, person: string): string {
  if (!round.sent) return 'You’re the first one.';
  const left = round.waits.mine.filter((m) => m.stageId !== round.stageId);
  if (!left.length)
    return `Then ${count(round.sent, 'other card')} on ${called(person)} ${round.sent === 1 ? 'opens' : 'open'}.`;
  const cards = owedCards(left, person).map((p) => p.text).join('');
  return `The other cards stay sealed until you also send ${cards}.`;
}
