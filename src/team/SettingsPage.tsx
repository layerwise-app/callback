import { useState } from 'react';
import { toast } from 'sonner';
import { layerwise } from '~/components/Badge';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { Field, Input, Problem, Select, Textarea } from '~/components/ui/form';
import { config } from '~/config';
import type { Input as OpInput, Output } from '~/core/team';
import { count } from '~/core/text';
import { showDate } from '~/core/time';
import type { Role } from '~/db/schema';
import { useClient, useMe, useOp, useRun, TeamLink } from './client';
import { Broken, Loading, Page, Section } from './parts';

type Settings = Output<'company.get'>;
type Member = Settings['team'][number];

export const roleNames: Record<Role, string> = {
  owner: 'Owner',
  manager: 'Hiring manager',
  interviewer: 'Interviewer'
};
const roleNotes: Record<Role, string> = {
  owner: 'Sees and changes everything.',
  manager: 'Runs their own jobs, from the text to the answers.',
  interviewer: 'Sees only the people they interview, without pay or sealed cards.'
};

export const timezones = () => {
  const own = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return [...new Set([own, ...Intl.supportedValuesOf('timeZone')])];
};
const zoneName = (z: string) => z.replaceAll('_', ' ').replaceAll('/', ', ');

export const ZoneSelect = ({ value, ...props }: { value: string; id?: string; disabled?: boolean; onChange: (e: React.ChangeEvent<HTMLSelectElement>) => void }) => (
  <Select value={value} {...props}>
    {[...new Set([value, ...timezones()])].map((z) => (
      <option key={z} value={z}>
        {zoneName(z)}
      </option>
    ))}
  </Select>
);

const clock = (minutes: number) => `${String(Math.floor(minutes / 60) % 24).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
const fromClock = (value: string) => {
  const [h = 0, m = 0] = value.split(':').map(Number);
  return h * 60 + m;
};

function MemberForm({ member, withRole, onDone }: { member: Member; withRole: boolean; onDone?: () => void }) {
  const { run, busy, problem } = useRun();
  const [form, setForm] = useState(member);
  const set = (change: Partial<Member>) => setForm((f) => ({ ...f, ...change }));
  return (
    <form
      className='grid max-w-3xl gap-5 sm:grid-cols-2'
      onSubmit={async (e) => {
        e.preventDefault();
        const { id, name, title, role, timezone, workFrom, workTo } = form;
        const out = await run('member.save', { memberId: id, name, title, timezone, workFrom, workTo, ...(withRole ? { role } : {}) }, { quiet: true, done: 'Saved.' });
        if (out) onDone?.();
      }}
    >
      <Field label='Name'>{(p) => <Input {...p} value={form.name} maxLength={80} required onChange={(e) => set({ name: e.target.value })} />}</Field>
      <Field label='What you do'>
        {(p) => <Input {...p} value={form.title} maxLength={80} placeholder='Office manager' onChange={(e) => set({ title: e.target.value })} />}
      </Field>
      <Field label='Time zone'>{(p) => <ZoneSelect {...p} value={form.timezone} onChange={(e) => set({ timezone: e.target.value })} />}</Field>
      <div className='grid grid-cols-2 gap-4'>
        <Field label='Works from'>{(p) => <Input {...p} type='time' required value={clock(form.workFrom)} onChange={(e) => set({ workFrom: fromClock(e.target.value) })} />}</Field>
        <Field label='Until'>{(p) => <Input {...p} type='time' required value={clock(form.workTo)} onChange={(e) => set({ workTo: fromClock(e.target.value) || 1440 })} />}</Field>
      </div>
      {withRole ? (
        <Field label='Role' hint={roleNotes[form.role]} className='sm:col-span-2'>
          {(p) => (
            <Select {...p} value={form.role} onChange={(e) => set({ role: e.target.value as Role })}>
              {(Object.keys(roleNames) as Role[]).map((r) => (
                <option key={r} value={r}>
                  {roleNames[r]}
                </option>
              ))}
            </Select>
          )}
        </Field>
      ) : null}
      <div className='flex flex-wrap items-center gap-4 sm:col-span-2'>
        <Button type='submit' disabled={busy}>
          Save
        </Button>
        <Problem>{problem}</Problem>
      </div>
    </form>
  );
}

function CompanyForm({ company }: { company: Settings['company'] }) {
  const { run, busy, problem } = useRun();
  const [form, setForm] = useState<OpInput<'company.save'>>(() => {
    const { name, headline, intro, city, region, country, timezone, answerDays, keepMonths } = company;
    return { name, headline, intro, city, region, country, timezone, answerDays, keepMonths };
  });
  const set = (change: Partial<typeof form>) => setForm((f) => ({ ...f, ...change }));
  return (
    <form
      className='grid max-w-3xl gap-5 sm:grid-cols-2'
      onSubmit={async (e) => {
        e.preventDefault();
        await run('company.save', form, { quiet: true, done: 'Saved.' });
      }}
    >
      <Field label='Name'>{(p) => <Input {...p} value={form.name} maxLength={80} required onChange={(e) => set({ name: e.target.value })} />}</Field>
      <Field label='Time zone'>{(p) => <ZoneSelect {...p} value={form.timezone} onChange={(e) => set({ timezone: e.target.value })} />}</Field>
      <Field label='The first line of your careers page' className='sm:col-span-2'>
        {(p) => <Input {...p} value={form.headline} maxLength={120} placeholder='We fix bicycles, and we like the people who ride them.' onChange={(e) => set({ headline: e.target.value })} />}
      </Field>
      <Field label='About you' hint='What you make, for whom, and how a week goes. An empty line starts a new paragraph.' className='sm:col-span-2'>
        {(p) => <Textarea {...p} rows={8} value={form.intro} onChange={(e) => set({ intro: e.target.value })} />}
      </Field>
      <Field label='City'>{(p) => <Input {...p} value={form.city} maxLength={80} onChange={(e) => set({ city: e.target.value })} />}</Field>
      <div className='grid grid-cols-[1fr_6rem] gap-4'>
        <Field label='State or region'>{(p) => <Input {...p} value={form.region} maxLength={80} onChange={(e) => set({ region: e.target.value })} />}</Field>
        <Field label='Country'>{(p) => <Input {...p} value={form.country} maxLength={2} className='uppercase' onChange={(e) => set({ country: e.target.value })} />}</Field>
      </div>
      <Field label='Days until everyone hears from you' hint='Candidates read this promise. After it, their strip hangs half off the board.'>
        {(p) => <Input {...p} type='number' min={1} max={60} required value={form.answerDays} onChange={(e) => set({ answerDays: Number(e.target.value) })} />}
      </Field>
      <Field label='Months to keep someone after their last answer' hint='Then they’re listed below, for you to delete.'>
        {(p) => <Input {...p} type='number' min={1} max={60} required value={form.keepMonths} onChange={(e) => set({ keepMonths: Number(e.target.value) })} />}
      </Field>
      <div className='flex flex-wrap items-center gap-4 sm:col-span-2'>
        <Button type='submit' disabled={busy}>
          Save
        </Button>
        <Problem>{problem}</Problem>
      </div>
    </form>
  );
}

function Team({ data }: { data: Settings }) {
  const { me } = useMe();
  const owner = me.role === 'owner';
  const { run, busy, problem } = useRun();
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('interviewer');
  const [invite, setInvite] = useState<{ email: string; link: string } | null>(null);
  const [editing, setEditing] = useState<Member | null>(null);
  const [removing, setRemoving] = useState<Member | null>(null);
  return (
    <Section id='team' title='Team'>
      <ul>
        {data.team.map((m) => (
          <li key={m.id} className='flex flex-wrap items-center justify-between gap-x-6 gap-y-1 border-t border-line py-3 first:border-t-0'>
            <span className='min-w-0'>
              <span className='poster block text-3xl'>{m.name}</span>
              <span className='text-pencil [overflow-wrap:anywhere]'>
                {[m.title, m.email].filter(Boolean).join(', ')}
              </span>
            </span>
            <span className='flex items-center gap-5'>
              <span>{roleNames[m.role]}</span>
              {owner && m.id !== me.id ? (
                <>
                  <Button look='text' size='sm' onClick={() => setEditing(m)}>
                    Change<span className='sr-only'> {m.name}</span>
                  </Button>
                  <Button look='text' size='sm' onClick={() => setRemoving(m)}>
                    Remove<span className='sr-only'> {m.name}</span>
                  </Button>
                </>
              ) : null}
            </span>
          </li>
        ))}
        {data.invites.map((i) => (
          <li key={i.id} className='flex flex-wrap items-center justify-between gap-x-6 border-t border-line py-3'>
            <span className='[overflow-wrap:anywhere]'>
              <b>{i.email}</b>
              <span className='block text-[0.9375rem] text-pencil'>
                Invited as {roleNames[i.role].toLowerCase()}, until {showDate(i.expiresAt, me.timezone)}
              </span>
            </span>
            <Button look='text' size='sm' disabled={busy} onClick={() => void run('invite.revoke', { invitationId: i.id }, { done: 'The invitation no longer works.' })}>
              Take it back
            </Button>
          </li>
        ))}
      </ul>
      {owner ? (
        <form
          className='mt-5 grid max-w-3xl items-end gap-4 border-t border-line pt-5 sm:grid-cols-[1fr_12rem_auto]'
          onSubmit={async (e) => {
            e.preventDefault();
            const out = await run('invite.send', { email, role }, { quiet: true });
            if (out) {
              setInvite({ email, link: out.link });
              setEmail('');
              toast(out.email === 'sent' ? `${email} has an invitation.` : 'The invitation is ready. The email didn’t go out, so send the link yourself.');
            }
          }}
        >
          <Field label='Invite someone'>
            {(p) => <Input {...p} type='email' required placeholder='name@example.com' value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <Field label='As'>
            {(p) => (
              <Select {...p} value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {(Object.keys(roleNames) as Role[]).map((r) => (
                  <option key={r} value={r}>
                    {roleNames[r]}
                  </option>
                ))}
              </Select>
            )}
          </Field>
          <Button type='submit' className='min-h-12' disabled={busy}>
            Invite
          </Button>
          <p className='text-[0.9375rem] text-pencil sm:col-span-3'>
            {roleNotes[role]} The link works 1 time, for {config.limits.invitationDays} days.
          </p>
          <div className='sm:col-span-3'>
            <Problem>{problem}</Problem>
          </div>
          {invite ? (
            <p className='border-l-[6px] border-green py-1 pl-4 [overflow-wrap:anywhere] sm:col-span-3' role='status'>
              The link for {invite.email}: <b className='select-all'>{invite.link}</b>
            </p>
          ) : null}
        </form>
      ) : null}
      <Dialog open={Boolean(editing)} onClose={() => setEditing(null)} title={editing?.name ?? ''} className='max-w-2xl'>
        {editing ? <MemberForm member={editing} withRole onDone={() => setEditing(null)} /> : null}
      </Dialog>
      <Dialog
        open={Boolean(removing)}
        onClose={() => setRemoving(null)}
        title={`Remove ${removing?.name ?? ''}?`}
        about='They’re out at once, on every device. Their notes and sent scorecards stay. Their jobs need someone else to run them.'
      >
        <Button
          look='red'
          disabled={busy}
          onClick={async () => {
            if (await run('member.remove', { memberId: removing!.id }, { done: `${removing!.name} is off the team.` })) setRemoving(null);
          }}
        >
          Remove from the team
        </Button>
      </Dialog>
    </Section>
  );
}

function OldPeople() {
  const { me } = useMe();
  const old = useOp('person.old', undefined);
  const { run, busy } = useRun();
  if (!old.data) return null;
  const { people, keepMonths } = old.data;
  return (
    <Section id='old' title='Time to delete'>
      {people.length ? (
        <>
          <p className='mb-3'>
            {count(people.length, 'person', 'people')} last heard from you more than {count(keepMonths, 'month')} ago. Deleting
            removes every file, note, and message.
          </p>
          <ul>
            {people.map((p) => (
              <li key={p.id} className='flex flex-wrap items-center justify-between gap-x-6 border-t border-line py-3'>
                <span>
                  <TeamLink to={`/people/${p.id}`} className='font-bold no-underline hover:underline'>
                    {p.name}
                  </TeamLink>
                  <span className='block text-[0.9375rem] text-pencil'>Last contact {showDate(p.lastActiveAt, me.timezone)}</span>
                </span>
                <Button size='sm' look='red' disabled={busy} onClick={() => void run('person.delete', { candidateId: p.id }, { done: `${p.name} is deleted.` })}>
                  Delete<span className='sr-only'> {p.name}</span>
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className='text-pencil'>
          Nobody. People show up here {count(keepMonths, 'month')} after their last answer, and you decide.
        </p>
      )}
    </Section>
  );
}

export function SettingsPage() {
  const { me, company } = useMe();
  const { demo } = useClient();
  const found = useOp('company.get', undefined);
  const data = found.data;
  if (!data)
    return (
      <Page>
        {found.error ? <Broken error={found.error} retry={() => void found.refetch()} /> : <Loading what='the settings' />}
      </Page>
    );
  const own = data.team.find((m) => m.id === me.id)!;
  return (
    <Page>
      <h1 className='mb-8 text-[clamp(3rem,5.4vw,5rem)]'>Settings</h1>
      <div className='max-w-5xl'>
        <Section title='You'>
          <p className='mb-5 text-pencil'>Interview times are only suggested inside your hours, on your clock.</p>
          <MemberForm key={own.id} member={own} withRole={false} />
        </Section>
        {me.role === 'owner' ? (
          <Section
            title='Company'
            side={
              <a href={`/careers/${company.slug}`} className='underline'>
                See your careers page
              </a>
            }
          >
            <CompanyForm key={data.company.id} company={data.company} />
          </Section>
        ) : null}
        <Team data={data} />
        {me.role === 'owner' ? <OldPeople /> : null}
        <p className='border-t-[1.5px] border-ink pt-4 text-[0.9375rem]'>
          <a href={layerwise} target='_blank' rel='noopener'>
            Powered by Layerwise
          </a>
          {demo ? <span className='text-pencil'>. The demo keeps your changes in this browser for 7 days.</span> : null}
        </p>
      </div>
    </Page>
  );
}
