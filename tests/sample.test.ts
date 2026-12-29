import { describe, expect, it } from 'vitest';
import { buildSample } from '~/sample/build';
import { local } from '~/core/time';
import { newWorld, NOON } from './world';

describe('the sample company', () => {
  const s = buildSample(NOON);

  it('has the people the brief describes', () => {
    expect(s.jobs.filter((j) => j.status === 'open')).toHaveLength(4);
    expect(s.jobs.filter((j) => j.status === 'filled')).toHaveLength(1);
    expect(s.candidates).toHaveLength(46);
    expect(s.members).toHaveLength(6);
    expect(s.scorecards).toHaveLength(60);
    expect(s.interviews).toHaveLength(14);
  });

  it('puts interviews on working days, whatever day the visitor comes', () => {
    for (let day = 0; day < 7; day++)
      for (const i of buildSample(NOON + day * 86_400_000).interviews)
        for (const at of i.options) {
          const { weekday } = local(at, 'America/Chicago');
          expect([1, 2, 3, 4, 5]).toContain(weekday);
        }
  });

  it('never dates anything but interviews in the future', () => {
    for (const row of [...s.changes, ...s.messages, ...s.notes])
      expect(row.createdAt).toBeLessThanOrEqual(NOON);
    for (const card of s.scorecards) expect(card.sentAt).toBeLessThanOrEqual(NOON);
  });

  it('loads into the database and answers every read', async () => {
    const world = await newWorld();
    const home = await world.call('ruth', 'home.get');
    expect(home.jobs).toHaveLength(5);
    const board = await world.call('ruth', 'board.get', { jobId: 'shop-carpenter' });
    expect(board.people.length).toBe(15);
    for (const c of s.candidates) await world.call('ruth', 'person.get', { candidateId: c.id! });
    const numbers = await world.call('ruth', 'numbers.get', { jobId: null });
    expect(numbers.people).toBe(48);
  });
});
