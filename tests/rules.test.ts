import { readFileSync } from 'node:fs';
import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { config } from '~/config';
import { sha256, visitorKey } from '~/core/limits';
import { isPdf } from '~/core/pdf';
import {
  apply,
  askForOtherTimes,
  candidateCalendar,
  candidatePage,
  chooseTime,
  jobPage,
  withdraw,
  type ApplyInput
} from '~/core/public';
import { cleanText, csvCell, redact, toCsv } from '~/core/text';
import { fromLocal, isFree, local, suggestTimes } from '~/core/time';
import { applications, candidates, changes, counters, files, interviews, jobs, messages, notes, scorecards } from '~/db/schema';
import { ida, outcome } from './every-op';
import { personId } from '~/sample/build';
import { newWorld, NOON, pdf, type World } from './world';

const DAY = 86_400_000;
const HOUR = 3_600_000;
const answers = { 'shop-carpenter-q0': 'A cedar chest for my mother.', 'shop-carpenter-q1': 'May' };
const application = (more: Partial<ApplyInput> = {}): ApplyInput => ({
  companySlug: 'osgood-and-pine',
  jobSlug: 'shop-carpenter',
  name: 'Ada Example',
  email: 'ada@example.com',
  lines: '',
  answers,
  resume: { bytes: pdf(), name: 'Ada.pdf' },
  source: '',
  trap: '',
  visitor: 'visitor-1',
  ...more
});
const person = async (world: World, id: string) =>
  (await world.db.select().from(candidates).where(eq(candidates.id, id)))[0]!;
const byEmail = async (world: World, email: string) =>
  (await world.db.select().from(candidates).where(eq(candidates.email, email)))[0];

describe('candidate links', () => {
  it('stop working when the team replaces them, everywhere', async () => {
    const world = await newWorld();
    const before = await person(world, ida.candidateId);
    expect((await candidatePage(world.ctx, before.token)).name).toBe('Ida Kowalski');
    const { link } = await world.call('ruth', 'person.newLink', { candidateId: ida.candidateId });
    const old = before.token;
    for (const attempt of [
      () => candidatePage(world.ctx, old),
      () => candidateCalendar(world.ctx, old, ida.interviewId),
      () => chooseTime(world.ctx, old, ida.interviewId, NOON),
      () => askForOtherTimes(world.ctx, old, ida.interviewId),
      () => withdraw(world.ctx, old, ida.applicationId)
    ])
      await expect(attempt()).rejects.toMatchObject({ code: 'not_found' });
    const token = link.split('/').at(-1)!;
    expect(token).toMatch(/^[0-9a-f]{32}$/);
    expect((await candidatePage(world.ctx, token)).name).toBe('Ida Kowalski');
  });

  it('open only their own interviews and applications', async () => {
    const world = await newWorld();
    const amos = await person(world, 'amos-feld');
    await expect(candidateCalendar(world.ctx, amos.token, ida.interviewId)).rejects.toMatchObject({ code: 'not_found' });
    await expect(withdraw(world.ctx, amos.token, ida.applicationId)).rejects.toMatchObject({ code: 'conflict' });
    await expect(candidatePage(world.ctx, "' or 1=1 --")).rejects.toMatchObject({ code: 'not_found' });
  });
});

describe('interview times', () => {
  const chicago = { id: 'a', timezone: 'America/Chicago', workFrom: 540, workTo: 1020, busy: [] };
  const denver = { id: 'b', timezone: 'America/Denver', workFrom: 480, workTo: 960, busy: [] };
  const berlin = { id: 'c', timezone: 'Europe/Berlin', workFrom: 540, workTo: 1080, busy: [] };

  it('suit everyone on their own clock', () => {
    const times = suggestTimes({ people: [chicago, denver, berlin], minutes: 60, after: NOON, timezone: 'America/Chicago' });
    expect(times.length).toBeGreaterThan(3);
    for (const at of times) {
      expect(local(at, 'America/Chicago').minutes).toBeGreaterThanOrEqual(540);
      expect(local(at, 'America/Denver').minutes).toBeGreaterThanOrEqual(480);
      expect(local(at + HOUR, 'Europe/Berlin').minutes).toBeLessThanOrEqual(1080);
    }
  });

  it('avoid what is already on a calendar, touching times allowed', () => {
    const at = fromLocal(2026, 5, 13, 600, 'America/Chicago')!;
    const busy = { ...chicago, busy: [{ from: at, to: at + HOUR }] };
    expect(isFree(busy, { from: at + HOUR / 2, to: at + 1.5 * HOUR })).toBe(false);
    expect(isFree(busy, { from: at - HOUR / 2, to: at + 1 })).toBe(false);
    expect(isFree(busy, { from: at + HOUR, to: at + 2 * HOUR })).toBe(true);
  });

  it('keep 9 AM at 9 AM when the clocks change, also when only 1 country changed', () => {
    // US clocks go forward on March 14, 2027. Europe follows on March 28.
    const before = fromLocal(2027, 3, 12, 540, 'America/Chicago')!;
    const after = fromLocal(2027, 3, 15, 540, 'America/Chicago')!;
    expect(after - before).toBe(3 * DAY - HOUR);
    expect(fromLocal(2027, 3, 14, 150, 'America/Chicago')).toBeNull();
    // 11 AM in Chicago is 6 PM in Berlin before the change, and 5 PM after it.
    const slot = (day: number) => {
      const from = fromLocal(2027, 3, day, 11 * 60, 'America/Chicago')!;
      return { from, to: from + HOUR / 2 };
    };
    expect(isFree(berlin, slot(12))).toBe(false);
    expect(isFree(berlin, slot(15))).toBe(true);
    const fall = fromLocal(2026, 11, 2, 540, 'America/Chicago')! - fromLocal(2026, 10, 30, 540, 'America/Chicago')!;
    expect(fall).toBe(3 * DAY + HOUR);
  });

  it('are refused by the server when they collide or were never free', async () => {
    const world = await newWorld();
    const bram = 'bram-veldkamp--shop-carpenter';
    const renee = await world.db.select().from(interviews).where(eq(interviews.id, 'interview-renee-thibodeaux'));
    const offer = (options: number[]) =>
      outcome(world, 'ruth', 'interview.offer', { applicationId: bram, stageId: 'shop-carpenter-3', memberIds: ['maren'], minutes: 60, place: '', options });
    expect((await offer([renee[0]!.startsAt! + HOUR / 2])).code).toBe('conflict');
    expect((await offer([fromLocal(2026, 5, 16, 600, 'America/Chicago')!])).code).toBe('conflict'); // Saturday
    expect((await offer([NOON - HOUR])).code).toBe('invalid');
    const { times } = await world.call('ruth', 'interview.suggest', { applicationId: bram, stageId: 'shop-carpenter-3', memberIds: ['maren'], minutes: 360 });
    expect(times.length).toBeGreaterThan(0);
    expect((await world.call('ruth', 'interview.offer', { applicationId: bram, stageId: 'shop-carpenter-3', memberIds: ['maren'], minutes: 360, place: '', options: [times[0]!] })).email).toBe('sent');
  });

  it('go to 1 candidate when 2 choose the same hour, across time zones', async () => {
    const world = await newWorld();
    // Samir sits in Denver. Both offers are made before anyone chooses.
    const at = fromLocal(2026, 5, 19, 600, 'America/Denver')!;
    expect(at).toBe(fromLocal(2026, 5, 19, 660, 'America/Chicago'));
    const make = (id: string, applicationId: string, from: number) =>
      world.db.batch([
        world.db.insert(interviews).values({ id, companyId: 'sample', applicationId, stageId: 'web-developer-1', status: 'offered', options: [from], minutes: 60, createdAt: NOON }),
        world.db.run(`insert into interviewers (id, company_id, application_id, stage_id, member_id, interview_id, created_at) values ('${id}-s', 'sample', '${applicationId}', 'web-developer-1', 'samir', '${id}', 1)` as never)
      ]);
    await make('i1', `${personId('linh-tran')}--web-developer`, at);
    await make('i2', `${personId('rafael-costa')}--web-developer`, at + HOUR / 2);
    const [linh, rafael] = [await person(world, personId('linh-tran')), await person(world, personId('rafael-costa'))];
    const both = await Promise.allSettled([
      chooseTime(world.ctx, linh.token, 'i1', at),
      chooseTime(world.ctx, rafael.token, 'i2', at + HOUR / 2)
    ]);
    expect(both.map((r) => r.status).sort()).toEqual(['fulfilled', 'rejected']);
    const loser = both[0]!.status === 'rejected' ? linh : rafael;
    const page = await candidatePage(world.ctx, loser.token);
    expect(page.applications[0]!.interview!.options).toEqual([]);
  });

  it('put a calendar file in UTC in everyone’s hands', async () => {
    const world = await newWorld();
    const lucia = await person(world, 'lucia-barrientos');
    const file = await candidateCalendar(world.ctx, lucia.token, 'interview-lucia-barrientos');
    expect(file).toContain('DTSTART:20260513T150000Z');
    expect(file).toContain('DTEND:20260513T152000Z');
    for (const line of file.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});

describe('2 people moving 1 candidate', () => {
  it('tells the second who was faster, and lets them decide', async () => {
    const world = await newWorld();
    const board = await world.call('ruth', 'board.get', { jobId: 'shop-carpenter' });
    const wes = board.people.find((p) => p.candidateId === 'wes-tormala')!;
    const move = (who: string, stageId: string, version: number) =>
      world.call(who, 'people.move', { items: [{ id: wes.id, version }], stageId });
    const results = await Promise.all([move('maren', 'shop-carpenter-1', wes.version), move('ruth', 'shop-carpenter-2', wes.version)]);
    const lost = results.find((r) => r.conflicts.length)!;
    expect(results.filter((r) => r.moved.length)).toHaveLength(1);
    expect(lost.conflicts[0]).toMatchObject({ name: 'Wes Tormala', ended: false });
    expect(['Maren Osgood', 'Ruth Halvorsen']).toContain(lost.conflicts[0]!.by);
    const again = await move('ruth', 'shop-carpenter-2', lost.conflicts[0]!.version);
    expect(again.moved).toHaveLength(1);
  });

  it('shows up when another board asks for changes', async () => {
    const world = await newWorld();
    const board = await world.call('ruth', 'board.get', { jobId: 'shop-carpenter' });
    const wes = board.people.find((p) => p.candidateId === 'wes-tormala')!;
    expect(await world.call('ruth', 'board.changed', { jobId: 'shop-carpenter', since: board.cursor })).toEqual({ cursor: board.cursor, by: null });
    await world.call('maren', 'people.move', { items: [{ id: wes.id, version: wes.version }], stageId: 'shop-carpenter-1' });
    const changed = await world.call('ruth', 'board.changed', { jobId: 'shop-carpenter', since: board.cursor });
    expect(changed.cursor).toBeGreaterThan(board.cursor);
    expect(changed.by).toBe('Maren Osgood');
  });

  it('can’t move anyone into another job', async () => {
    const world = await newWorld();
    expect((await outcome(world, 'ruth', 'people.move', { items: [{ id: ida.applicationId, version: 3 }], stageId: 'bookkeeper-1' })).code).toBe('not_found');
  });
});

describe('applying', () => {
  it('twice for 1 job updates the first application', async () => {
    const world = await newWorld();
    const first = await apply(world.ctx, application());
    expect(first).toMatchObject({ ok: true, again: false, emailed: true, link: null });
    const second = await apply(world.ctx, application({ email: ' ADA@example.com ', answers: { ...answers, 'shop-carpenter-q1': 'June' }, resume: { bytes: pdf('v2'), name: 'New.pdf' } }));
    expect(second).toMatchObject({ ok: true, again: true });
    const ada = (await byEmail(world, 'ada@example.com'))!;
    const apps = await world.db.select().from(applications).where(eq(applications.candidateId, ada.id));
    expect(apps).toHaveLength(1);
    expect(apps[0]!.answers['shop-carpenter-q1']).toBe('June');
    // The first resume is kept, so nobody can wipe it by typing the address.
    expect(await world.db.select().from(files).where(eq(files.candidateId, ada.id))).toHaveLength(2);
  });

  it('at the same moment still makes 1 candidate and 1 application', async () => {
    const world = await newWorld();
    await Promise.all([apply(world.ctx, application()), apply(world.ctx, application())]);
    expect(await world.db.select().from(candidates).where(eq(candidates.email, 'ada@example.com'))).toHaveLength(1);
    const ada = (await byEmail(world, 'ada@example.com'))!;
    expect(await world.db.select().from(applications).where(eq(applications.candidateId, ada.id))).toHaveLength(1);
  });

  it('for 2 jobs is 1 candidate with 2 applications', async () => {
    const world = await newWorld();
    await apply(world.ctx, application());
    await apply(world.ctx, application({ jobSlug: 'web-developer', answers: { 'web-developer-q0': 'A page' } }));
    const ada = (await byEmail(world, 'ada@example.com'))!;
    expect(await world.db.select().from(applications).where(eq(applications.candidateId, ada.id))).toHaveLength(2);
    expect((await candidatePage(world.ctx, ada.token)).applications).toHaveLength(2);
  });

  it('never hands the private link of an existing candidate to whoever types the address', async () => {
    const world = await newWorld();
    world.state.mailWorks = false;
    const fresh = await apply(world.ctx, application());
    expect(fresh.ok && fresh.link).toContain('/candidate/');
    const again = await apply(world.ctx, application());
    expect(again.ok && again.link).toBeNull();
  });

  it('says what is missing, and takes a few lines instead of a resume', async () => {
    const world = await newWorld();
    const bad = await apply(world.ctx, application({ name: '', email: 'nope', resume: null, answers: {} }));
    expect(bad.ok ? [] : Object.keys(bad.errors).sort()).toEqual(['email', 'name', 'q-shop-carpenter-q0', 'resume']);
    const good = await apply(world.ctx, application({ resume: null, lines: 'I have built 3 boats and 1 shed with my own hands.' }));
    expect(good.ok).toBe(true);
  });

  it('does nothing when the hidden field is filled in', async () => {
    const world = await newWorld();
    expect((await apply(world.ctx, application({ trap: 'http://spam' }))).ok).toBe(true);
    expect(await byEmail(world, 'ada@example.com')).toBeUndefined();
  });

  it('to a job that isn’t open is refused', async () => {
    const world = await newWorld();
    await expect(apply(world.ctx, application({ jobSlug: 'varnish-finisher' }))).rejects.toMatchObject({ code: 'conflict' });
  });

  it('is saved even when the email fails', async () => {
    const world = await newWorld();
    world.state.mailWorks = false;
    const r = await apply(world.ctx, application());
    expect(r).toMatchObject({ ok: true, emailed: false });
    const [letter] = await world.db.select().from(messages).where(eq(messages.candidateId, (await byEmail(world, 'ada@example.com'))!.id));
    expect(letter!.email).toBe('failed');
  });

  it('accepts only real PDFs', async () => {
    const text = (s: string) => new TextEncoder().encode(s.padEnd(200, ' '));
    expect(isPdf(pdf())).toBe(true);
    expect(isPdf(text('<html><script>alert(1)</script>'))).toBe(false);
    expect(isPdf(text('MZ %PDF-1.4'))).toBe(false);
    expect(isPdf(text('<script></script>%PDF-1.4 startxref\n9\n%%EOF'))).toBe(false);
    expect(isPdf(text('%PDF-1.4 but nothing after it'))).toBe(false);
    for (const name of ['ida-kowalski', 'renee-thibodeaux'])
      expect(isPdf(readFileSync(`public/sample/resumes/${name}.pdf`))).toBe(true);
    const world = await newWorld();
    const r = await apply(world.ctx, application({ resume: { bytes: text('<html>'), name: 'resume.pdf' } }));
    expect(r.ok ? '' : r.errors.resume).toContain('isn’t a PDF');
  });
});

describe('limits', () => {
  it('stop a flood of applications, and forget it after an hour', async () => {
    const world = await newWorld();
    for (let i = 0; i < config.limits.applicationsPerHour; i++)
      expect((await apply(world.ctx, application({ email: `p${i}@example.com` }))).ok).toBe(true);
    await expect(apply(world.ctx, application({ email: 'last@example.com' }))).rejects.toMatchObject({ code: 'limit' });
    expect((await apply(world.ctx, application({ email: 'other@example.com', visitor: 'visitor-2' }))).ok).toBe(true);
    world.tick(HOUR);
    expect((await apply(world.ctx, application({ email: 'last@example.com' }))).ok).toBe(true);
  });

  it('count 1 email address across jobs and visitors', async () => {
    const world = await newWorld();
    for (let i = 0; i < config.limits.applicationsPerEmailPerDay; i++)
      await apply(world.ctx, application({ visitor: `v${i}` }));
    await expect(apply(world.ctx, application({ visitor: 'new' }))).rejects.toMatchObject({ code: 'limit' });
  });

  it('never store an address, and the key changes every day', async () => {
    const world = await newWorld();
    const visitor = await visitorKey(world.ctx, '203.0.113.7', 'secret');
    await apply(world.ctx, application({ visitor }));
    const stored = JSON.stringify(await world.db.select().from(counters));
    expect(stored).not.toContain('203.0.113.7');
    expect(stored).not.toContain('ada@example.com');
    expect(visitor).not.toBe((await sha256('203.0.113.7')).slice(0, 32));
    world.tick(DAY);
    expect(await visitorKey(world.ctx, '203.0.113.7', 'secret')).not.toBe(visitor);
  });

  it('send at most 100 emails a day, and still save everything', async () => {
    const world = await newWorld();
    await world.db.insert(counters).values({ key: `email:${Math.floor(NOON / DAY)}`, count: config.limits.emailsPerDay - 1, expiresAt: NOON + DAY });
    const send = () => world.call('ruth', 'answer.send', { applicationId: ida.applicationId, kind: 'update', body: 'Hi {first name}, we’re still talking about it.' });
    expect((await send()).email).toBe('sent');
    expect((await send()).email).toBe('limit');
    expect(world.mails).toHaveLength(1);
    const page = await candidatePage(world.ctx, (await person(world, ida.candidateId)).token);
    expect(page.messages.filter((m) => m.body.startsWith('Hi Ida, we’re still'))).toHaveLength(2);
    world.tick(DAY);
    expect((await send()).email).toBe('sent');
  });
});

describe('closing a job', () => {
  it('waits until every candidate has an answer', async () => {
    const world = await newWorld();
    const first = await outcome(world, 'ruth', 'job.close', { jobId: 'bookkeeper' });
    expect(first.code).toBe('people_waiting');
    expect(first.text).toContain('7 people still need an answer');
    const { people } = await world.call('ruth', 'job.closing', { jobId: 'bookkeeper' });
    expect(people).toHaveLength(7);
    expect(new Set(people.map((p) => p.draft)).size).toBeGreaterThan(1);
    for (const [i, p] of people.entries())
      await world.call('ruth', 'answer.send', { applicationId: p.applicationId, kind: i ? 'decline' : 'hire', body: p.draft });
    expect(await world.call('ruth', 'job.close', { jobId: 'bookkeeper' })).toEqual({ status: 'filled' });
    const letters = world.mails.filter((m) => m.to === 'paulette.simms@example.com');
    expect(letters).toHaveLength(1);
    expect(letters[0]!.text).toContain('Hi Paulette,');
    const page = await jobPage(world.ctx, 'osgood-and-pine', 'bookkeeper-20-hours');
    expect(page.status).toBe('filled');
  });

  it('has no way to answer everyone at once', async () => {
    const world = await newWorld();
    expect((await outcome(world, 'ruth', 'answer.send', { applicationId: ['a', 'b'], kind: 'decline', body: 'x'.repeat(30) } as never)).code).toBe('invalid');
  });

  it('needs pay, or a reason why there is none, before a job goes online', async () => {
    const world = await newWorld();
    const { job, stages, questions } = await world.call('ruth', 'job.get', { jobId: 'bookkeeper' });
    const draft = { ...job, id: null, title: 'Second bookkeeper', payFrom: null, payTo: null, stages: stages.map((s) => ({ ...s, id: null })), questions: questions.map((q) => ({ ...q, id: null })) };
    const { jobId } = await world.call('ruth', 'job.save', draft);
    expect((await outcome(world, 'ruth', 'job.publish', { jobId })).text).toContain('pay range');
    await expect(jobPage(world.ctx, 'osgood-and-pine', 'second-bookkeeper')).rejects.toThrow();
    const saved = await world.call('ruth', 'job.get', { jobId });
    await world.call('ruth', 'job.save', { ...saved.job, stages: saved.stages, questions: saved.questions, noPayReason: 'We set the pay together with you, from $25 an hour.' });
    await world.call('ruth', 'job.publish', { jobId });
    expect((await jobPage(world.ctx, 'osgood-and-pine', 'second-bookkeeper')).noPayReason).toContain('together');
  });

  it('keeps what is judged fixed after the first interview', async () => {
    const world = await newWorld();
    const { job, stages, questions } = await world.call('ruth', 'job.get', { jobId: 'shop-carpenter' });
    const changed = stages.map((s, i) => (i === 1 ? { ...s, criteria: s.criteria.map((c) => ({ ...c, label: `${c.label}!` })) } : s));
    expect((await outcome(world, 'ruth', 'job.save', { ...job, stages: changed, questions })).text).toContain('set before the first interview');
  });
});

describe('deleting a candidate', () => {
  it('removes every file, note, message, card, and line of history', async () => {
    const world = await newWorld();
    await apply(world.ctx, application());
    await apply(world.ctx, application({ jobSlug: 'web-developer', answers: { 'web-developer-q0': 'A page' } }));
    const ada = (await byEmail(world, 'ada@example.com'))!;
    const keys = (await world.db.select().from(files).where(eq(files.candidateId, ada.id))).map((f) => f.key);
    expect(keys).toHaveLength(2);
    await world.call('ruth', 'person.delete', { candidateId: ada.id });
    await world.call('ruth', 'person.delete', { candidateId: ida.candidateId });
    for (const key of [...keys, '/sample/resumes/ida-kowalski.pdf']) expect(world.stored.has(key)).toBe(false);
    const tables = ['candidates', 'applications', 'files', 'interviews', 'interviewers', 'scorecards', 'notes', 'messages', 'changes'];
    for (const table of tables) {
      const text = JSON.stringify(world.sqlite.prepare(`select * from ${table}`).all());
      expect(text, table).not.toMatch(/ida-kowalski|Kowalski|ada@example/);
      expect(text, table).not.toContain(ada.id);
    }
  });

  it('keeps the person when a file can’t be deleted, so it can be tried again', async () => {
    const world = await newWorld();
    world.ctx.files.delete = async () => { throw new Error('storage is down'); };
    expect((await outcome(world, 'ruth', 'person.delete', { candidateId: ida.candidateId })).ok).toBe(false);
    expect(await person(world, ida.candidateId)).toBeDefined();
  });

  it('lists people for deletion only after the time in the settings', async () => {
    const world = await newWorld();
    expect((await world.call('ruth', 'person.old')).people).toHaveLength(0);
    world.tick(12.5 * 30.44 * DAY);
    const old = (await world.call('ruth', 'person.old')).people.map((p) => p.id);
    expect(old).toContain('roy-pellman');
    expect(old).not.toContain('ida-kowalski'); // still waiting for an answer
    expect(old).not.toContain('agnes-tikkanen'); // works here now
  });
});

describe('CSV', () => {
  it('can’t start a formula in a spreadsheet', async () => {
    for (const evil of ['=1+1', '+1', '-1', '@SUM(A1)', '\t=1', '\r=1', ' =1', '＝1', '|calc'])
      expect(csvCell(evil).startsWith(`"'`), JSON.stringify(evil)).toBe(true);
    expect(csvCell('Ada "The Plane" Lee')).toBe('"Ada ""The Plane"" Lee"');
    expect(csvCell(-3)).toBe('"-3"');
    expect(toCsv([['a', 'b']])).toBe('\ufeff"a","b"\r\n');
    const world = await newWorld();
    await apply(world.ctx, application({ name: '=HYPERLINK("http://x","Ada")', source: '+cmd' }));
    const { csv } = await world.call('ruth', 'export.csv', { jobId: 'shop-carpenter' });
    expect(csv).toContain(`"'=HYPERLINK(""http://x"",""Ada"")"`);
    for (const cell of csv.split(/,|\r\n/)) expect(cell).not.toMatch(/^\ufeff?"[=+@]/);
  });
});

describe('scripts', () => {
  it('are taken out of everything people type', async () => {
    expect(cleanText('Hi<script>alert(1)</script> there')).toBe('Hi there');
    expect(cleanText('<scr<script></script>ipt>alert(1)</script>')).not.toMatch(/<script/i);
    expect(cleanText('<img src=x onerror=alert(1)>Hello')).toBe('Hello');
    expect(cleanText('javascript:alert(1)')).not.toContain('javascript:');
    expect(cleanText('I <3 boats, 5 < 6 and 7 > 2')).toBe('I <3 boats, 5 < 6 and 7 > 2');
    expect(cleanText('a\u202eb\u0000c')).toBe('abc');
    const world = await newWorld();
    const evil = '<script>alert(1)</script><img src=x onerror=alert(2)>I built 3 boats with my own hands.';
    await apply(world.ctx, application({ name: 'Ada <b onclick=x>Lee</b>', lines: evil, answers: { 'shop-carpenter-q0': evil } }));
    const ada = (await byEmail(world, 'ada@example.com'))!;
    const seen = JSON.stringify(await world.call('ruth', 'person.get', { candidateId: ada.id })) + JSON.stringify(await candidatePage(world.ctx, ada.token)) + world.mails.map((m) => m.html).join();
    expect(seen).not.toMatch(/<script|onerror|onclick/);
    await world.call('ruth', 'note.add', { applicationId: ida.applicationId, body: `Good ${evil}` });
    expect(JSON.stringify(await world.db.select().from(notes))).not.toContain('<script');
  });
});

describe('hiding a name', () => {
  it('covers schools, streets, phones, and links too', () => {
    const text = 'I’m Linh Tran, from 14 North Pine Street. I studied at Northfield College. Call (507) 555-0102 or see https://linh.dev. Linh’s site.';
    const out = redact(text, 'Linh Tran');
    expect(out).not.toMatch(/Linh|Tran|Northfield|Pine Street|555|linh\.dev/);
    expect(out).toContain('I studied at');
  });
});

describe('the history', () => {
  it('says who did what, without what a card says', async () => {
    const world = await newWorld();
    const rows = await world.db.select().from(changes).where(eq(changes.kind, 'carded'));
    expect(rows).toHaveLength(60);
    for (const r of rows) expect(Object.keys(r.detail)).toEqual(['stage']);
    expect((await world.db.select().from(scorecards)).length).toBe(60);
    expect((await world.db.select().from(jobs)).length).toBe(5);
  });
});
