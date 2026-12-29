import { and, eq } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import { byDisagreement, spread } from '~/core/compare';
import type { OpName } from '~/core/team';
import { candidates, scorecards } from '~/db/schema';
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
