import { useState } from 'react';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { Field, Input, Problem, Textarea } from '~/components/ui/form';
import { Menu, MenuItem, MenuLine } from '~/components/ui/menu';
import { deliveryNote } from '~/core/delivery';
import type { Output } from '~/core/team';
import { count, money } from '~/core/text';
import { showDate, showDay, showTime, showWhen } from '~/core/time';
import { cn } from '~/lib/utils';
import { Words } from '~/public-site/Words';
import { TeamLink, useAddress, useClient, useGo, useMe, useOp, useRun } from './client';
import { statusWords } from './filters';
import { Steps } from './NextStep';
import { Broken, Loading, Page, Section } from './parts';
import { OwedCards, SealNote } from './SealNote';
import { PdfView } from './PdfView';

type Person = Output<'person.get'>;
type App = Person['applications'][number];

function saidBy(h: Person['history'][number]): string {
  const d = h.detail;
  const words: Record<string, string> = {
    applied: 'applied',
    'applied.again': 'sent a new version of the application',
    moved: `moved them from ${d['fromName']} to ${d['toName']}`,
    noted: 'wrote a note',
    wrote: 'sent an update',
    declined: 'said no, kindly',
    hired: 'said yes',
    withdrew: 'withdrew',
    revealed: 'looked at the name',
    offered: `offered ${d['times']} ${d['times'] === 1 ? 'time' : 'times'} for ${d['stage']}`,
    chose: `chose a time for ${d['stage']}`,
    booked: `chose a time for ${d['stage']}`,
    asked: h.actor === 'Candidate' ? 'asked for other times' : `asked for scorecards at ${d['stage']}`,
    'asked.times': 'asked for other times',
    cancelled: `cancelled ${d['stage']}`,
    carded: `sent a scorecard for ${d['stage']}`,
    excused: `let ${d['person']} skip the card for ${d['stage']}`,
    'link.replaced': 'replaced the private link'
  };
  return words[h.kind] ?? h.kind.replace('.', ' ');
}

const messageKinds: Record<string, string> = {
  received: 'Application received',
  times: 'Choose a time',
  booked: 'Interview confirmed',
  changed: 'Interview changed',
  update: 'Update',
  decline: 'A no',
  hire: 'A yes',
  link: 'New link'
};

function Notes({ person, app }: { person: Person; app: App }) {
  const { me } = useMe();
  const { run, busy, problem } = useRun();
  const [body, setBody] = useState('');
  return (
    <Section title='Notes'>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          if (await run('note.add', { applicationId: app.id, body }, { quiet: true, done: 'Your note is saved.' }))
            setBody('');
        }}
      >
        <Field label='Add a note' hint='Your team reads this. The candidate never does.'>
          {(p) => (
            <Textarea {...p} value={body} rows={3} className='min-h-20' onChange={(e) => setBody(e.target.value)} />
          )}
        </Field>
        <div className='mt-2 flex items-center gap-4'>
          <Button type='submit' size='sm' disabled={busy || !body.trim()}>
            Save the note
          </Button>
          <Problem>{problem}</Problem>
        </div>
      </form>
      {person.notesWaiting ? (
        <p className='mt-5 border-l-[6px] border-green py-1 pl-4'>
          {count(person.notesWaiting, 'note')} from others {person.notesWaiting === 1 ? 'opens' : 'open'} when you
          send <OwedCards person={person} />, so nobody’s opinion gets there before yours.
        </p>
      ) : null}
      <ul className='mt-5'>
        {person.notes.map((n) => (
          <li key={n.id} className='border-t border-line py-3.5'>
            <Words>{n.body}</Words>
            <p className='mt-1 text-[0.9375rem] text-pencil'>
              {n.name}, {showWhen(n.createdAt, me.timezone)}
            </p>
          </li>
        ))}
      </ul>
      {!person.notes.length && !person.notesWaiting ? <p className='text-pencil'>No notes yet.</p> : null}
    </Section>
  );
}

function Rounds({ person, app }: { person: Person; app: App }) {
  const { team, me } = useMe();
  const { run, busy, problem } = useRun();
  const [asking, setAsking] = useState(false);
  const judged = app.stages.filter((s) => s.judged);
  const [stageId, setStageId] = useState(
    judged.find((s) => s.id === app.stageId)?.id ?? judged[0]?.id ?? ''
  );
  const round = app.rounds.find((r) => r.stageId === stageId);
  const [who, setWho] = useState<string[]>([]);
  const may = app.level === 'full' && app.status === 'active' && judged.length > 0;
  return (
    <Section
      title='Scorecards'
      side={
        may ? (
          <Button look='text' size='sm' onClick={() => setAsking(true)}>
            Ask for a scorecard
          </Button>
        ) : null
      }
    >
      {app.rounds.length ? (
        <ul>
          {app.rounds.map((r) => {
            const due = r.mine && !r.mine.sentAt;
            const label = due
              ? 'Write my card'
              : r.open
                ? 'Read side by side'
                : r.mine
                  ? 'Read my card'
                  : app.level === 'full' && !r.waits.mine.length
                    ? 'See who’s missing'
                    : null;
            return (
              <li
                key={r.stageId}
                className='flex flex-wrap items-center justify-between gap-x-5 gap-y-2 border-t border-line py-3 first:border-t-0'
              >
                <span className='min-w-0'>
                  <b>{r.stageName}</b>
                  <span className='block text-[0.9375rem] text-pencil'>
                    {r.sent} of {r.asked} in.{' '}
                    {r.people.map((p) => `${p.name.split(' ')[0]} ${p.sent ? 'finished' : 'not yet'}`).join(', ')}.
                  </span>
                  {!r.open && !due ? (
                    <span className='mt-1 block text-[0.9375rem]'>
                      <SealNote round={r} person={person} applicationId={app.id} />
                    </span>
                  ) : null}
                </span>
                {label ? (
                  <Button asChild size='sm' look={due ? 'solid' : 'line'}>
                    <TeamLink to={`/people/${person.id}/cards/${app.id}/${r.stageId}`}>{label}</TeamLink>
                  </Button>
                ) : (
                  <span className='grid h-9 w-14 place-items-center bg-green text-xs font-bold text-wall'>
                    Sealed
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className='text-pencil'>
          {judged.length
            ? 'Nobody was asked yet. Offering interview times asks the interviewers.'
            : 'This job has no step with things to judge.'}
        </p>
      )}
      <Dialog
        open={asking}
        onClose={() => setAsking(false)}
        title='Ask for a scorecard'
        about='For steps without a meeting, such as a work sample. Each person writes on their own.'
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            const out = await run('cards.ask', { applicationId: app.id, stageId, memberIds: who }, { quiet: true, done: (o) => `${count(o.asked, 'person', 'people')} asked. It’s on their first page.` });
            if (out) {
              setAsking(false);
              setWho([]);
            }
          }}
        >
          <fieldset>
            <legend className='font-bold'>At which step?</legend>
            <div className='mt-1 flex flex-wrap gap-x-6'>
              {judged.map((s) => (
                <label key={s.id} className='flex min-h-10 items-center gap-2'>
                  <input type='radio' name='step' checked={stageId === s.id} onChange={() => setStageId(s.id)} />
                  {s.name}
                </label>
              ))}
            </div>
          </fieldset>
          <fieldset className='mt-4'>
            <legend className='font-bold'>Who?</legend>
            {team.map((m) => {
              const already = round?.people.some((p) => p.memberId === m.id) ?? false;
              return (
                <label key={m.id} className='flex min-h-10 items-center gap-2.5'>
                  <input
                    type='checkbox'
                    disabled={already}
                    checked={already || who.includes(m.id)}
                    onChange={(e) =>
                      setWho((now) => (e.target.checked ? [...now, m.id] : now.filter((x) => x !== m.id)))
                    }
                  />
                  {m.name}
                  {already ? <span className='text-[0.9375rem] text-pencil'>already asked</span> : null}
                  {m.id === me.id ? <span className='text-[0.9375rem] text-pencil'>you</span> : null}
                </label>
              );
            })}
          </fieldset>
          <Problem>{problem}</Problem>
          <Button type='submit' className='mt-4' disabled={busy || !who.length}>
            Ask {who.length ? count(who.length, 'person', 'people') : ''}
          </Button>
        </form>
      </Dialog>
    </Section>
  );
}

function Interviews({ app }: { app: App }) {
  const { me } = useMe();
  const client = useClient();
  const { run, busy } = useRun();
  const list = app.interviews.filter((i) => i.status !== 'cancelled');
  if (!list.length) return null;
  return (
    <Section title='Interviews'>
      <ul>
        {list.map((i) => {
          const past = i.endsAt !== null && i.endsAt < Date.now();
          return (
            <li key={i.id} className='border-t border-line py-3 first:border-t-0'>
              <b>{i.stageName}</b>
              {i.status === 'booked' ? (
                <>
                  , {showDay(i.startsAt!, me.timezone)}, {showTime(i.startsAt!, me.timezone)}
                </>
              ) : (
                `, choosing from ${count(i.options.length, 'time')}`
              )}
              <span className='block text-[0.9375rem] text-pencil'>
                {count(i.minutes, 'minute')} with {i.people.map((p) => p.name).join(', ')}
                {i.place ? `. ${i.place}` : ''}
              </span>
              <span className='flex gap-5'>
                {i.status === 'booked' && !past ? (
                  <Button look='text' size='sm' onClick={() => void client.calendar(i.id).catch((e: Error) => toast(e.message))}>
                    Calendar file
                  </Button>
                ) : null}
                {app.level === 'full' && !past && app.status === 'active' ? (
                  <Button
                    look='text'
                    size='sm'
                    disabled={busy}
                    onClick={() =>
                      void run('interview.cancel', { interviewId: i.id }, { done: (o) => `It’s cancelled and everyone knows. ${deliveryNote[o.email]}` })
                    }
                  >
                    Cancel it
                  </Button>
                ) : null}
              </span>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}

export function PersonPage({ candidateId }: { candidateId: string }) {
  const { me, team } = useMe();
  const go = useGo();
  const { get, set } = useAddress();
  const found = useOp('person.get', { candidateId });
  const { run, busy, problem } = useRun();
  const [step, setStep] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const person = found.data?.id === candidateId ? found.data : undefined;
  if (!person)
    return (
      <Page>
        {found.error ? (
          <Broken error={found.error} retry={() => void found.refetch()} />
        ) : (
          <Loading what='this person' />
        )}
      </Page>
    );
  const app = person.applications.find((a) => a.id === get('application')) ?? person.applications[0]!;
  const active = app.status === 'active';
  const file = person.files.find((f) => f.id === app.fileId);
  const booked = app.interviews.find((i) => i.status === 'booked' && i.endsAt! > Date.now());
  const choosing = active && app.days === null && app.interviews.some((i) => i.status === 'offered');
  const due = app.rounds.find((r) => r.mine && !r.mine.sentAt);
  const copyLink = async (link: string) => {
    try {
      await navigator.clipboard.writeText(link);
      toast('Their private link is copied. Only send it to them.');
    } catch {
      toast(link);
    }
  };

  return (
    <Page>
      <p>
        <TeamLink
          to={app.level === 'full' ? `/jobs/${app.jobId}` : ''}
          className='inline-flex min-h-9 items-center underline'
        >
          {app.level === 'full' ? app.jobTitle : 'All my scorecards'}
        </TeamLink>
      </p>
      <header className='mt-2 grid gap-x-14 gap-y-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]'>
        <div>
          <h1 className='text-[clamp(3.25rem,7.4vw,7.5rem)] leading-[0.93] [overflow-wrap:anywhere]'>{person.name}</h1>
          {editing !== null ? (
            <form
              className='mt-3 flex max-w-xl gap-3'
              onSubmit={async (e) => {
                e.preventDefault();
                if (await run('person.line', { candidateId, line: editing })) setEditing(null);
              }}
            >
              <Input aria-label='1 line about them' value={editing} maxLength={80} autoFocus onChange={(e) => setEditing(e.target.value)} />
              <Button type='submit' disabled={busy}>
                Save
              </Button>
            </form>
          ) : (
            <p className='mt-3 text-lg'>
              {person.line || (person.hidden ? 'Name, school, and address stay hidden on the first look.' : '')}{' '}
              {person.full && !person.hidden ? (
                <button className='text-base text-pencil underline' onClick={() => setEditing(person.line)}>
                  {person.line ? 'Change' : 'Add 1 line about them'}
                </button>
              ) : null}
            </p>
          )}
          <p className='mt-1 text-pencil'>
            {person.email ? (
              <>
                <a href={`mailto:${person.email}`} className='text-ink [overflow-wrap:anywhere]'>
                  {person.email}
                </a>
                {'. '}
              </>
            ) : null}
            Applied {showDate(app.appliedAt, me.timezone)}
            {app.source ? `, came from ${app.source}` : ''}.
          </p>
          {person.applications.length > 1 ? (
            <div role='group' aria-label='Applications' className='mt-5 flex flex-wrap gap-2'>
              {person.applications.map((a) => (
                <button
                  key={a.id}
                  aria-pressed={a.id === app.id}
                  onClick={() => set({ application: a.id })}
                  className={cn(
                    'min-h-11 border-[1.5px] border-ink px-3.5 text-left',
                    a.id === app.id ? 'bg-ink text-wall' : 'hover:bg-board'
                  )}
                >
                  <b>{a.jobTitle}</b>, {a.status === 'active' ? a.stageName : statusWords[a.status]}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        <div className={cn('self-end border-l-[6px] py-1 pl-5', app.over ? 'border-red' : 'border-green')}>
          <h2 className='text-4xl'>
            {!active
              ? app.status === 'hired'
                ? 'Hired'
                : app.status === 'declined'
                  ? 'Has your answer'
                  : 'Withdrew'
              : booked
                ? `${booked.stageName} on ${showDate(booked.startsAt!, me.timezone)}`
                : choosing
                  ? 'Choosing a time'
                  : app.over
                    ? `Waiting ${count(app.days ?? 0, 'day')}, too long`
                    : app.days
                      ? `Waiting ${count(app.days, 'day')}`
                      : 'Heard from you today'}
          </h2>
          <p className='mt-1 text-pencil'>
            {active
              ? `At ${app.stageName}, step ${app.stages.findIndex((s) => s.id === app.stageId) + 1} of ${app.stages.length}.`
              : app.jobTitle}
            {app.pay ? ` This job pays ${money(app.pay.from, app.pay.to, app.pay.unit)}.` : ''}
          </p>
          <div className='mt-4 flex flex-wrap items-center gap-x-4 gap-y-2'>
            {due ? (
              <Button asChild>
                <TeamLink to={`/people/${person.id}/cards/${app.id}/${due.stageId}`}>Write my scorecard</TeamLink>
              </Button>
            ) : null}
            {active && app.level === 'full' ? (
              <Button look={due ? 'line' : app.over ? 'red' : 'solid'} onClick={() => setStep(true)}>
                Next step
              </Button>
            ) : null}
            {person.hidden && app.level === 'full' ? (
              <Button look='line' disabled={busy} onClick={() => void run('people.reveal', { applicationId: app.id })}>
                Show the name
              </Button>
            ) : null}
            {person.full ? (
              <Menu label='More' trigger={<Button look='text'>More</Button>}>
                <MenuItem asChild>
                  <a
                    href={person.link!}
                    target='_blank'
                    rel='noopener noreferrer'
                  >
                    See the page they see
                  </a>
                </MenuItem>
                <MenuItem onSelect={() => void copyLink(person.link!)}>Copy their private link</MenuItem>
                <MenuItem
                  onSelect={() =>
                    void run('person.newLink', { candidateId }, { done: (o) => `The old link stopped working. ${deliveryNote[o.email]}` })
                  }
                >
                  Replace their link
                </MenuItem>
                <MenuLine />
                <MenuItem onSelect={() => setRemoving(true)}>Delete this person</MenuItem>
              </Menu>
            ) : null}
          </div>
        </div>
      </header>

      <div className='mt-12 grid gap-x-14 gap-y-10 lg:grid-cols-[minmax(0,7fr)_minmax(0,6fr)]'>
        <div className='max-lg:order-2'>
          <h2 className='mb-3 border-t-[1.5px] border-ink pt-4 text-3xl'>Resume</h2>
          {app.fileId ? (
            <PdfView key={app.fileId} fileId={app.fileId} name={file?.name ?? 'resume.pdf'} />
          ) : app.hasFile ? (
            <div className='bg-board p-8'>
              <p className='text-lg'>The resume stays shut while the name is hidden, because it says who this is.</p>
              <p className='mt-1 text-pencil'>Read the answers first. It opens when you show the name or move them on.</p>
            </div>
          ) : (
            <p className='text-pencil'>No PDF. They wrote about themselves instead.</p>
          )}
          {app.lines ? (
            <div className='mt-6 bg-paper p-6 shadow-[0_0_0_1px_rgb(21_22_19/0.1)]'>
              <h3 className='text-2xl'>In their words</h3>
              <Words className='mt-2'>{app.lines}</Words>
            </div>
          ) : null}
        </div>
        <div>
          {app.answers.some((a) => a.answer) ? (
            <Section title='Answers'>
              <dl>
                {app.answers.map((a) => (
                  <div key={a.id} className='border-t border-line py-3 first:border-t-0 first:pt-0'>
                    <dt className='text-[0.9375rem] text-pencil'>{a.label}</dt>
                    <dd className='mt-0.5'>
                      <Words>{a.answer || 'No answer'}</Words>
                    </dd>
                  </div>
                ))}
              </dl>
            </Section>
          ) : null}
          <Rounds key={`r${app.id}`} person={person} app={app} />
          <Interviews app={app} />
          <Notes key={`n${app.id}`} person={person} app={app} />
          {person.full ? (
            <Section title='Messages'>
              {person.messages.length ? (
                <ul>
                  {person.messages.map((m) => (
                    <li key={m.id} className='border-t border-line first:border-t-0'>
                      <details>
                        <summary className='min-h-11 py-2.5'>
                          <b>{m.subject}</b>
                          <span className='block text-[0.9375rem] text-pencil'>
                            {messageKinds[m.kind] ?? m.kind},{' '}
                            {team.find((t) => t.id === m.by)?.name ?? 'sent by itself'},{' '}
                            {showWhen(m.createdAt, me.timezone)}
                            {m.email === 'failed' || m.email === 'limit' ? (
                              <b className='text-red'>. The email didn’t go out. They see it on their page.</b>
                            ) : null}
                          </span>
                        </summary>
                        <Words className='pb-5'>{m.body}</Words>
                      </details>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className='text-pencil'>Nothing was sent yet.</p>
              )}
            </Section>
          ) : null}
          <Section title='History'>
            <ul className='text-[0.9375rem]'>
              {person.history.slice(0, get('all') ? undefined : 8).map((h) => (
                <li key={h.seq} className='flex justify-between gap-5 border-t border-line py-2 first:border-t-0'>
                  <span>
                    <b>{h.actor === 'Candidate' ? person.name : h.actor}</b> {saidBy(h)}
                  </span>
                  <span className='shrink-0 text-pencil'>{showDate(h.createdAt, me.timezone)}</span>
                </li>
              ))}
            </ul>
            {person.history.length > 8 && !get('all') ? (
              <Button look='text' size='sm' onClick={() => set({ all: '1' })}>
                Show all {person.history.length}
              </Button>
            ) : null}
          </Section>
        </div>
      </div>

      <Dialog open={step} className='max-w-2xl' onClose={() => setStep(false)} title={person.name} about={`${app.stageName}, ${app.jobTitle}`}>
        <Steps app={app} name={person.name} onDone={() => setStep(false)} />
      </Dialog>
      <Dialog
        open={removing}
        onClose={() => setRemoving(false)}
        title={`Delete ${person.name}?`}
        about='This removes every application, file, note, scorecard, interview, and message. It can’t be undone, and their private page stops working.'
      >
        {person.applications.some((a) => a.status === 'active') ? (
          <p className='mb-4 border-l-4 border-red pl-3'>They’re still waiting for an answer. Consider sending one first.</p>
        ) : null}
        <Problem>{problem}</Problem>
        <div className='mt-2 flex flex-wrap gap-3'>
          <Button
            look='red'
            disabled={busy}
            onClick={async () => {
              const out = await run('person.delete', { candidateId }, { quiet: true, done: (o) => `Deleted, with ${count(o.files, 'file')}.` });
              if (out) go(app.level === 'full' ? `/jobs/${app.jobId}` : '');
            }}
          >
            Delete everything
          </Button>
          <Button look='line' onClick={() => setRemoving(false)}>
            Keep them
          </Button>
        </div>
      </Dialog>
    </Page>
  );
}
