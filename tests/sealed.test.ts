import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { byDisagreement, spread } from '~/core/compare';
import { afterSending, lastCardAt, sealWords } from '~/core/seal';
import type { OpName } from '~/core/team';
import { candidates, interviewers, scorecards } from '~/db/schema';
import { ida, inputs, outcome, publicView } from './every-op';
import { newWorld, type World } from './world';

const SECRET = 'SEALED-SECRET';
let world: World;

/** Makes other people's cards on Ida's shop visit easy to spot. */
beforeEach(async () => {
  world = await newWorld();
  for (const memberId of ['maren', 'tove'])
    await world.db
      .update(scorecards)
      .set({
        marks: Object.fromEntries(
          ['c1', 'c2', 'c3', 'c4'].map((c) => [c, { step: 1, reason: `${SECRET}-${memberId}` }])
        ),
        recommendation: 1,
        summary: `${SECRET}-${memberId}`
      })
      .where(and(eq(scorecards.applicationId, ida.applicationId), eq(scorecards.stageId, ida.stageId), eq(scorecards.memberId, memberId)));
});

const card = (send: boolean) => ({
  applicationId: ida.applicationId,
  stageId: ida.stageId,
  marks: Object.fromEntries(
    ['c1', 'c2', 'c3', 'c4'].map((c) => [c, { step: 4 as const, reason: 'Good reason' }])
  ),
  recommendation: 4 as const,
  summary: 'Yes, please',
  send
});

describe('sealed cards', () => {
  it('leave no trace in any action or error for an owner who still owes a card', async () => {
    const all = inputs(ida);
    for (const name of Object.keys(all) as OpName[]) {
      const fresh = await outcome(world, 'ruth', name, all[name] as never);
      expect(fresh.code, name).not.toBe('crash');
      expect(fresh.text, name).not.toContain(SECRET);
    }
  });

  it('say only how many are in, not who thought what', async () => {
    const person = await world.call('ruth', 'person.get', { candidateId: ida.candidateId });
    const round = person.applications[0]!.rounds.find((r) => r.stageId === ida.stageId)!;
    expect(round).toMatchObject({ open: false, sent: 2, asked: 3, cards: [] });
    expect(Object.keys(round.people[0]!)).toEqual(['memberId', 'name', 'title', 'sent']);
  });

  it('stay sealed while a card is only a draft, and in the answer to saving it', async () => {
    const saved = await world.call('ruth', 'card.save', card(false));
    expect(JSON.stringify(saved)).not.toContain(SECRET);
    expect(saved.round.open).toBe(false);
  });

  it('stay sealed for a card with a missing reason', async () => {
    const input = card(true);
    input.marks.c2 = { step: 4, reason: '' };
    const result = await outcome(world, 'ruth', 'card.save', input);
    expect(result.code).toBe('invalid');
    expect(result.text).not.toContain(SECRET);
  });

  it('open together the moment the own card is sent, and then never change', async () => {
    const { round } = await world.call('ruth', 'card.save', card(true));
    expect(round.open).toBe(true);
    expect(round.cards).toHaveLength(3);
    expect(JSON.stringify(round.cards)).toContain(SECRET);
    expect((await outcome(world, 'ruth', 'card.save', card(true))).code).toBe('conflict');
  });

  it('are sealed for colleagues without a seat until the round is complete', async () => {
    await world.db.delete(scorecards).where(eq(scorecards.memberId, 'ruth'));
    // Calvin judged the phone call, so he sees Ida, but not this round.
    const seen = await outcome(world, 'calvin', 'person.get', { candidateId: ida.candidateId });
    expect(seen.ok).toBe(true);
    expect(seen.text).not.toContain(`${SECRET}`);
    await world.call('ruth', 'card.save', card(true));
    expect((await outcome(world, 'calvin', 'person.get', { candidateId: ida.candidateId })).text).toContain(SECRET);
  });

  it('can’t be opened by leaving the round, excusing yourself, or a late seat', async () => {
    expect(
      (await outcome(world, 'ruth', 'cards.excuse', { applicationId: ida.applicationId, stageId: ida.stageId, memberId: 'ruth' })).code
    ).toBe('sealed');
    const times = await world.call('ruth', 'interview.suggest', { applicationId: ida.applicationId, stageId: ida.stageId, memberIds: ['maren'], minutes: 90 });
    expect(
      (await outcome(world, 'ruth', 'interview.offer', { applicationId: ida.applicationId, stageId: ida.stageId, memberIds: ['maren'], minutes: 90, place: '', options: [times.times[0]!] })).code
    ).toBe('sealed');
    await world.call('ruth', 'card.save', card(true));
    expect(
      (await outcome(world, 'ruth', 'cards.ask', { applicationId: ida.applicationId, stageId: ida.stageId, memberIds: ['samir'] })).code
    ).toBe('invalid');
  });

  it('hold back notes too, because a note can carry an opinion', async () => {
    await world.call('maren', 'note.add', { applicationId: ida.applicationId, body: `${SECRET} in a note` });
    const before = await world.call('ruth', 'person.get', { candidateId: ida.candidateId });
    expect(JSON.stringify(before)).not.toContain(SECRET);
    expect(before.notesWaiting).toBeGreaterThan(0);
  });

  it('never reach the candidate, the CSV, or an email', async () => {
    await world.call('ruth', 'card.save', card(true));
    const [person] = await world.db.select().from(candidates).where(eq(candidates.id, 'ida-kowalski'));
    expect(await publicView(world, person!.token)).not.toContain(SECRET);
    expect((await world.call('ruth', 'export.csv', { jobId: null })).csv).not.toContain(SECRET);
    expect(JSON.stringify(world.mails)).not.toContain(SECRET);
  });
});

describe('a sealed round', () => {
  const PHONE = 'shop-carpenter-1';
  const see = async (who: string, stageId: string) => {
    const person = await world.call(who, 'person.get', { candidateId: ida.candidateId });
    const round = person.applications[0]!.rounds.find((r) => r.stageId === stageId)!;
    const pieces = sealWords(round, person.name);
    return { round, pieces, words: pieces.map((p) => p.text).join('') };
  };
  const unsend = (stageId: string, memberId: string) =>
    world.db.delete(scorecards).where(
      and(eq(scorecards.applicationId, ida.applicationId), eq(scorecards.stageId, stageId), eq(scorecards.memberId, memberId))
    );
  const unseat = (stageId: string, memberId: string) =>
    world.db.delete(interviewers).where(
      and(eq(interviewers.applicationId, ida.applicationId), eq(interviewers.stageId, stageId), eq(interviewers.memberId, memberId))
    );

  it('has no date for the last card until it opens', async () => {
    const before = await see('ruth', PHONE);
    expect(before.round).toMatchObject({ open: false, sent: 2, asked: 2, mine: null });
    expect(lastCardAt(before.round)).toBeNull();
    await world.call('ruth', 'card.save', card(true));
    const { round } = await see('ruth', PHONE);
    expect(round.open).toBe(true);
    expect(lastCardAt(round)).toBe(Math.max(...round.cards.map((c) => c.sentAt!)));
    expect(lastCardAt({ open: true, cards: [] })).toBeNull();
  });

  it('names and links the card the reader owes, in this round or another', async () => {
    for (const stageId of [PHONE, ida.stageId]) {
      const { words, pieces } = await see('ruth', stageId);
      expect(words).toBe('These open when you send your Shop visit card on Ida.');
      expect(pieces.filter((p) => p.stageId).map((p) => p.stageId)).toEqual([ida.stageId]);
    }
  });

  it('names each card when the reader owes 2, even after judging this round', async () => {
    // Maren judged both rounds. With only the visit missing, the call is sealed too.
    await unsend(ida.stageId, 'maren');
    const sent = await see('maren', PHONE);
    expect(sent.round.mine?.sentAt).toBeTruthy();
    expect(sent.words).toBe('These open when you send your Shop visit card on Ida.');
    await unsend(PHONE, 'maren');
    const both = await see('maren', PHONE);
    expect(both.words).toBe('These open when you send your Phone call card and your Shop visit card on Ida.');
    expect(both.pieces.filter((p) => p.stageId).map((p) => p.stageId)).toEqual([PHONE, ida.stageId]);
    expect(afterSending(both.round, 'Ida Kowalski')).toBe(
      'The other cards stay sealed until you also send your Shop visit card on Ida.'
    );
    expect(afterSending(sent.round, 'Ida Kowalski')).not.toContain('Then');
    expect(afterSending((await see('ruth', ida.stageId)).round, 'Ida Kowalski')).toBe('Then 1 other card on Ida opens.');
  });

  it('names the people an owner who owes nothing is waiting for', async () => {
    await unseat(ida.stageId, 'ruth');
    await unsend(ida.stageId, 'tove');
    const one = await see('ruth', ida.stageId);
    const tove = one.round.people.find((p) => p.memberId === 'tove')!.name;
    const maren = one.round.people.find((p) => p.memberId === 'maren')!.name;
    expect(one.words).toBe(`These open when ${tove} sends their Shop visit card on Ida.`);
    expect(one.pieces.some((p) => p.stageId)).toBe(false);
    await unsend(ida.stageId, 'maren');
    const two = await see('ruth', ida.stageId);
    expect([`${tove} and ${maren}`, `${maren} and ${tove}`].map((who) => `These open when ${who} send their Shop visit cards on Ida.`)).toContain(two.words);
  });

  it('says both when the reader’s card and other people’s are missing', async () => {
    await unsend(PHONE, 'calvin');
    const { round, words } = await see('ruth', PHONE);
    const calvin = round.people.find((p) => p.memberId === 'calvin')!.name;
    expect(words).toBe(`These open when you send your Shop visit card on Ida, and ${calvin} sends their Phone call card.`);
  });

  it('says nothing once it is open, and never shortens a hidden name', async () => {
    expect((await see('maren', PHONE)).words).toBe('');
    const waits = { mine: [{ stageId: 's', stageName: 'Phone call' }], others: [] };
    expect(sealWords({ stageName: 'Phone call', waits }, 'Applicant 14').map((p) => p.text).join('')).toBe(
      'These open when you send your Phone call card on Applicant 14.'
    );
  });
});

describe('disagreement', () => {
  it('moves the lines where people disagree to the top', () => {
    expect(spread([4, 4, 4])).toBe(0);
    expect(spread([1, 4])).toBe(3);
    expect(spread([4])).toBe(0);
    const make = (steps: number[]) => ({
      memberId: 'x', name: '', title: '', recommendation: null, summary: '', sentAt: 1,
      marks: Object.fromEntries(steps.map((step, i) => [`c${i}`, { step: step as 1, reason: '' }]))
    });
    const criteria = ['a', 'b', 'c'].map((label, i) => ({ id: `c${i}`, label, hint: '' }));
    const order = byDisagreement(criteria, [make([4, 1, 3]), make([4, 4, 2])]);
    expect(order.map((o) => o.criterion.label)).toEqual(['b', 'c', 'a']);
  });
});
