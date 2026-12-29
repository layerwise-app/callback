import { eq } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { acceptInvitation, createCompany, readInvitation } from '~/core/public';
import { readResume, teamCalendar } from '~/core/team-files';
import { teamOps, type OpName } from '~/core/team';
import { applications, invitations, jobs, members, user } from '~/db/schema';
import { personId } from '~/sample/build';
import { ida, inputs, outcome } from './every-op';
import { newWorld, type World } from './world';

const names = Object.keys(teamOps) as OpName[];

/** Bram has no seat for Joanne, and his job belongs to Maren. */
const bram = {
  ...ida,
  applicationId: 'bram-veldkamp--shop-carpenter',
  candidateId: 'bram-veldkamp',
  interviewId: 'interview-bram-veldkamp'
};

const snapshot = (world: World) =>
  JSON.stringify(
    ['companies', 'members', 'invitations', 'jobs', 'stages', 'questions', 'candidates', 'applications', 'files', 'interviews', 'interviewers', 'scorecards', 'notes', 'messages', 'changes'].map(
      (t) => world.sqlite.prepare(`select * from ${t}`).all()
    )
  );

const addUser = async (world: World, id: string, email = `${id}@example.com`) => {
  await world.db.insert(user).values({ id, name: id, email, createdAt: new Date(), updatedAt: new Date() });
  return { id, name: id, email };
};

describe('every action checks the role on the server', () => {
  it('interviewers can’t run anything that belongs to owners or managers', async () => {
    const world = await newWorld();
    const before = snapshot(world);
    const all = inputs(bram);
    for (const name of names.filter((n) => teamOps[n].needs !== 'any')) {
      const r = await outcome(world, 'joanne', name, all[name] as never);
      expect(r.code, name).toBe('forbidden');
    }
    expect(snapshot(world)).toBe(before);
  });

  it('interviewers don’t reach candidates they don’t interview', async () => {
    const world = await newWorld();
    const before = snapshot(world);
    const all = inputs(bram);
    for (const name of ['person.get', 'note.add', 'card.save'] as const)
      expect((await outcome(world, 'joanne', name, all[name] as never)).code, name).toBe('not_found');
    for (const name of ['people.search', 'home.get', 'interview.list'] as const)
      expect((await outcome(world, 'joanne', name, all[name] as never)).text, name).not.toMatch(/Bram|Veldkamp|carpenter/i);
    await expect(readResume(await world.as('joanne'), 'resume-bram-veldkamp')).rejects.toThrow();
    await expect(teamCalendar(await world.as('joanne'), bram.interviewId)).rejects.toThrow();
    expect(snapshot(world)).toBe(before);
  });

  it('interviewers see no pay, no email address, no messages, and no pay answers', async () => {
    const world = await newWorld();
    const seen = await world.call('joanne', 'person.get', { candidateId: 'loretta-yazzie' });
    expect(seen).toMatchObject({ full: false, email: null, link: null, messages: [] });
    expect(seen.applications[0]!.pay).toBeNull();
    const text = JSON.stringify(seen);
    expect(text).not.toContain('$32');
    expect(text).not.toMatch(/hourly pay/i);
    expect(JSON.stringify(await world.call('ruth', 'person.get', { candidateId: 'loretta-yazzie' }))).toContain('$32');
    expect((await readResume(await world.as('joanne'), 'resume-loretta-yazzie')).bytes.length).toBeGreaterThan(0);
  });

  it('hiring managers reach only their own jobs', async () => {
    const world = await newWorld();
    const before = snapshot(world);
    const all = inputs(bram); // Maren's job; Samir runs another one.
    for (const name of names) {
      if (['me.get', 'home.get', 'company.get', 'interview.list', 'people.search'].includes(name)) {
        if (name !== 'company.get' && name !== 'me.get')
          expect((await outcome(world, 'samir', name, all[name] as never)).text, name).not.toMatch(/Veldkamp/);
        continue;
      }
      const r = await outcome(world, 'samir', name, all[name] as never);
      expect(r.ok, name).toBe(false);
      expect(['forbidden', 'not_found'], `${name}: ${r.text}`).toContain(r.code);
    }
    await expect(readResume(await world.as('samir'), 'resume-bram-veldkamp')).rejects.toThrow();
    expect(snapshot(world)).toBe(before);
  });

  it('a hiring manager can’t take over a job or give out roles', async () => {
    const world = await newWorld();
    const { job, stages, questions } = await world.call('maren', 'job.get', { jobId: 'shop-carpenter' });
    await world.call('maren', 'job.save', { ...job, stages, questions, managerId: 'samir' });
    const [after] = await world.db.select().from(jobs).where(eq(jobs.id, job.id));
    expect(after!.managerId).toBe('maren');
    await world.call('maren', 'member.save', { memberId: 'maren', name: 'Maren Osgood', title: '', role: 'owner', timezone: 'America/Chicago', workFrom: 540, workTo: 1020 });
    const [me] = await world.db.select().from(members).where(eq(members.id, 'maren'));
    expect(me!.role).toBe('manager');
  });

  it('removed members reach nothing at all', async () => {
    for (const who of ['maren', 'joanne']) {
      const world = await newWorld();
      await world.call('ruth', 'member.remove', { memberId: who });
      const before = snapshot(world);
      const all = inputs(ida);
      for (const name of names)
        expect((await outcome(world, who, name, all[name] as never)).code, name).toBe('forbidden');
      await expect(readResume(await world.as(who), 'resume-loretta-yazzie')).rejects.toThrow();
      await expect(teamCalendar(await world.as(who), 'interview-ida-kowalski')).rejects.toThrow();
      expect(snapshot(world)).toBe(before);
    }
  });

  it('keeps at least 1 owner', async () => {
    const world = await newWorld();
    expect((await outcome(world, 'ruth', 'member.remove', { memberId: 'ruth' })).code).toBe('invalid');
    expect((await outcome(world, 'ruth', 'member.save', { memberId: 'ruth', name: 'Ruth', title: '', role: 'interviewer', timezone: 'America/Chicago', workFrom: 540, workTo: 1020 })).code).toBe('invalid');
  });
});

describe('1 company never reaches another', () => {
  it('in any action, file, or calendar', async () => {
    const world = await newWorld();
    const them = await addUser(world, 'stranger');
    const { companyId } = await createCompany(world.ctx, them, { name: 'Other Co', timezone: 'America/Denver' });
    const [stranger] = await world.db.select().from(members).where(eq(members.companyId, companyId));
    const before = JSON.parse(snapshot(world)) as unknown[][];
    const all = { ...inputs(ida), 'company.save': inputs(ida)['company.save'] };
    const open: OpName[] = ['me.get', 'home.get', 'company.get', 'company.save', 'invite.send', 'people.search', 'interview.list', 'person.old'];
    for (const name of names) {
      const r = await outcome(world, stranger!.id, name, all[name] as never);
      expect(r.text, name).not.toMatch(/Kowalski|Osgood|Halvorsen|example\.com\/|Lindqvist/);
      if (!open.includes(name)) {
        expect(r.ok, name).toBe(false);
        expect(['not_found', 'invalid'], `${name}: ${r.text}`).toContain(r.code);
      }
    }
    const rows = (all: unknown[][]) => all.map((t) => t.filter((r) => JSON.stringify(r).includes('"company_id":"sample"') || JSON.stringify(r).includes('"id":"sample"')));
    expect(rows(JSON.parse(snapshot(world)))).toEqual(rows(before));
    const ctx = await world.as(stranger!.id);
    await expect(readResume(ctx, 'resume-ida-kowalski')).rejects.toThrow('couldn’t find');
    await expect(teamCalendar(ctx, 'interview-ida-kowalski')).rejects.toThrow('couldn’t find');
  });

  it('not even with a role and company mixed by hand', async () => {
    const world = await newWorld();
    const them = await addUser(world, 'stranger');
    const { companyId } = await createCompany(world.ctx, them, { name: 'Other Co', timezone: 'America/Denver' });
    const [stranger] = await world.db.select().from(members).where(eq(members.companyId, companyId));
    const forged = { ...(await world.as('ruth')), me: stranger! };
    await expect(readResume(forged, 'resume-ida-kowalski')).rejects.toThrow();
  });

  it('can’t revoke, read, or reuse the other’s invitations', async () => {
    const world = await newWorld();
    const sent = await world.call('ruth', 'invite.send', { email: 'pat@example.com', role: 'manager' });
    const token = sent.link.split('/').at(-1)!;
    const them = await addUser(world, 'stranger');
    const { companyId } = await createCompany(world.ctx, them, { name: 'Other Co', timezone: 'America/Denver' });
    const [stranger] = await world.db.select().from(members).where(eq(members.companyId, companyId));
    const [invitation] = await world.db.select().from(invitations);
    expect((await outcome(world, stranger!.id, 'invite.revoke', { invitationId: invitation!.id })).code).toBe('not_found');
    expect((await world.call(stranger!.id, 'company.get')).invites).toHaveLength(0);
    await expect(acceptInvitation(world.ctx, token, them)).rejects.toThrow('pat@example.com');
    expect(JSON.stringify(await world.call('ruth', 'company.get'))).not.toContain(token);
    expect(invitation!.tokenHash).not.toContain(token);
  });
});

describe('invitations', () => {
  it('work once', async () => {
    const world = await newWorld();
    const { link } = await world.call('ruth', 'invite.send', { email: 'pat@example.com', role: 'interviewer' });
    const token = link.split('/').at(-1)!;
    expect(await readInvitation(world.ctx, token)).toEqual({ company: 'Osgood & Pine', role: 'interviewer', email: 'pat@example.com' });
    const pat = await addUser(world, 'pat');
    const both = await Promise.allSettled([acceptInvitation(world.ctx, token, pat), acceptInvitation(world.ctx, token, pat)]);
    expect(both.filter((r) => r.status === 'fulfilled')).toHaveLength(1);
    await expect(acceptInvitation(world.ctx, token, pat)).rejects.toThrow('already used');
  });

  it('expire after 7 days, and a new one replaces the old one', async () => {
    const world = await newWorld();
    const token = async () => (await world.call('ruth', 'invite.send', { email: 'pat@example.com', role: 'interviewer' })).link.split('/').at(-1)!;
    const first = await token();
    const second = await token();
    await expect(readInvitation(world.ctx, first)).rejects.toThrow();
    await readInvitation(world.ctx, second);
    world.tick(7 * 86_400_000);
    await expect(readInvitation(world.ctx, second)).rejects.toThrow();
  });
});

describe('the first look', () => {
  it('hides names, schools, and addresses, and keeps the resume shut', async () => {
    const world = await newWorld();
    const [linh] = await world.db.select().from(applications).where(eq(applications.candidateId, personId('linh-tran')));
    const all = inputs({ ...ida, jobId: 'web-developer', applicationId: linh!.id, candidateId: personId('linh-tran') });
    for (const name of ['board.get', 'person.get', 'people.search', 'home.get', 'job.closing', 'answer.draft', 'export.csv', 'interview.list'] as const)
      expect((await outcome(world, 'samir', name, all[name] as never)).text, name).not.toMatch(/linh|Tran\b|Northfield/i);
    const found = await world.call('samir', 'people.search', { q: 'linh' });
    expect(found.people).toHaveLength(0);
    await expect(readResume(await world.as('samir'), 'resume-linh-tran')).rejects.toThrow('opens when the name does');
    await world.call('samir', 'people.reveal', { applicationId: linh!.id });
    expect((await world.call('samir', 'person.get', { candidateId: personId('linh-tran') })).name).toBe('Linh Tran');
    expect((await readResume(await world.as('samir'), 'resume-linh-tran')).bytes.length).toBeGreaterThan(0);
  });
});
