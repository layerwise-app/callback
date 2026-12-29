import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { Field, Input, Problem, Select, Textarea } from '~/components/ui/form';
import { deliveryNote } from '~/core/delivery';
import type { Row } from '~/core/rows';
import type { Output } from '~/core/team';
import { count, firstName } from '~/core/text';
import { showDay, showTime } from '~/core/time';
import { TeamLink, useMe, useOp, useRun } from './client';
import { waitingWords } from './Strip';

export type PersonApp = Output<'person.get'>['applications'][number];
type Kind = 'update' | 'decline' | 'hire';
type Mode = 'choose' | 'times' | 'move' | Kind;

/** Reads "90 minutes" or "6 hours, $200" the way a person would. */
export const minutesIn = (length: string) => {
  const n = Number(/\d+/.exec(length)?.[0] ?? 30);
  return Math.min(480, Math.max(15, /hour/i.test(length) ? n * 60 : n));
};

/** 1 answer to 1 person. The draft is a start; someone reads it before it goes. */
export function Letter({
  applicationId,
  name,
  kind,
  start,
  onSent,
  onBack
}: {
  applicationId: string;
  name: string;
  kind: Kind;
  /** A draft that is already here. Without it, the draft is asked for. */
  start?: string;
  onSent: () => void;
  onBack?: () => void;
}) {
  const draft = useOp('answer.draft', { applicationId, kind }, { enabled: start === undefined });
  // A hidden name stays a placeholder; the server fills it in when it's sent.
  const known = (text: string) =>
    /^Applicant \d+$/.test(name) ? text : text.replaceAll('{first name}', firstName(name));
  const [body, setBody] = useState(known(start ?? ''));
  const [touched, setTouched] = useState(false);
  const { run, busy, problem } = useRun();
  useEffect(() => {
    if (!touched && start === undefined && draft.data) setBody(known(draft.data.body));
  }, [draft.data, touched, start]);
  const verb = { update: 'Send update', decline: 'Send this answer', hire: 'Send the offer' }[kind];
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        const out = await run('answer.send', { applicationId, kind, body }, { quiet: true });
        if (out) {
          toast(`${name} has your answer. ${deliveryNote[out.email]}`);
          onSent();
        }
      }}
    >
      <Field
        label={`Your words to ${name}`}
        hint={`This is a draft. Read it, and change whatever isn’t true.${body.includes('{first name}') ? ' {first name} is filled in when you send.' : ''}`}
      >
        {(p) => (
          <Textarea
            {...p}
            rows={12}
            value={body}
            disabled={start === undefined && !draft.data && !touched}
            onChange={(e) => {
              setTouched(true);
              setBody(e.target.value);
            }}
          />
        )}
      </Field>
      {problem ? (
        <div className='mt-3'>
          <Problem>{problem}</Problem>
        </div>
      ) : null}
      <div className='mt-4 flex flex-wrap items-center gap-x-5 gap-y-2'>
        <Button type='submit' disabled={busy || !body}>
          {busy ? 'Sending…' : verb}
        </Button>
        {onBack ? (
          <Button look='text' onClick={onBack}>
            Back
          </Button>
        ) : null}
        <p className='text-[0.9375rem] text-pencil'>
          {kind === 'decline'
            ? 'It takes them off the board for good.'
            : kind === 'hire'
              ? 'It marks them as hired.'
              : 'Their wait starts again from 0.'}
        </p>
      </div>
    </form>
  );
}

/** The step to invite someone to: this one, or the next when this one is done. */
const nextMeeting = (app: PersonApp) => {
  const at = app.stages.findIndex((s) => s.id === app.stageId);
  const over = (stageId: string) =>
    app.interviews.some((i) => i.stageId === stageId && i.endsAt !== null && i.endsAt < Date.now()) ||
    app.rounds.some((r) => r.stageId === stageId && r.sent === r.asked);
  return app.stages.find((s) => s.judged && s.position >= at && !over(s.id));
};

/** Finds times that suit everybody, and offers a few to the candidate. */
export function OfferTimes({
  app,
  name,
  onDone,
  onBack
}: {
  app: PersonApp;
  name: string;
  onDone: () => void;
  onBack?: () => void;
}) {
  const { me, team } = useMe();
  const judged = app.stages.filter((s) => s.judged);
  const [stageId, setStageId] = useState(() => (nextMeeting(app) ?? judged.at(-1))?.id ?? '');
  const stage = app.stages.find((s) => s.id === stageId);
  const planned = app.interviews.find((i) => i.stageId === stageId && i.status !== 'cancelled');
  const [people, setPeople] = useState<string[]>(
    () => planned?.people.map((p) => p.memberId) ?? [me.id]
  );
  const [minutes, setMinutes] = useState(() => planned?.minutes ?? minutesIn(stage?.length ?? ''));
  const [place, setPlace] = useState(planned?.place ?? '');
  const [picked, setPicked] = useState<number[] | null>(null);
  const ask = useMemo(
    () => ({ applicationId: app.id, stageId, memberIds: [...people].sort(), minutes }),
    [app.id, stageId, people, minutes]
  );
  const ready = Boolean(stageId) && people.length > 0 && minutes >= 15 && minutes <= 480;
  const found = useOp('interview.suggest', ask, { enabled: ready });
  const { run, busy, problem } = useRun();
  const times = ready ? (found.data?.times ?? []) : [];
  const days = useMemo(() => {
    const out = new Map<string, number[]>();
    for (const t of times) {
      const day = showDay(t, me.timezone);
      out.set(day, [...(out.get(day) ?? []), t]);
    }
    return [...out];
  }, [times, me.timezone]);
  // Unless someone chose for themselves, offer 1 time on each of the first 3 days.
  const chosen = (picked ?? days.slice(0, 3).map(([, list], i) => list[i % list.length]!)).filter(
    (t) => times.includes(t)
  );
  const others = team.filter((m) => people.includes(m.id) && m.timezone !== me.timezone);

  if (!judged.length)
    return (
      <p>
        This job has no step with things to judge yet.{' '}
        <TeamLink to={`/jobs/${app.jobId}/edit`} className='font-bold underline'>
          Add them to the job
        </TeamLink>
        , and come back.
      </p>
    );
  return (
    <form
      className='flex flex-col gap-5'
      onSubmit={async (e) => {
        e.preventDefault();
        const out = await run(
          'interview.offer',
          { applicationId: app.id, stageId, memberIds: people, minutes, place, options: chosen },
          { quiet: true }
        );
        if (out) {
          toast(`${name} can choose a time now. ${deliveryNote[out.email]}`);
          onDone();
        }
      }}
    >
      {planned?.status === 'booked' ? (
        <p className='border-l-4 border-red pl-3'>
          {planned.startsAt! > Date.now()
            ? `There is a confirmed time on ${showDay(planned.startsAt!, me.timezone)}. Offering new times cancels it and tells everyone.`
            : `This step had its time on ${showDay(planned.startsAt!, me.timezone)}. New times replace it.`}
        </p>
      ) : null}
      <div className='grid gap-5 sm:grid-cols-[1fr_8rem]'>
        <Field label='For which step?'>
          {(p) => (
            <Select
              {...p}
              value={stageId}
              onChange={(e) => {
                setStageId(e.target.value);
                setMinutes(minutesIn(app.stages.find((s) => s.id === e.target.value)?.length ?? ''));
                setPicked(null);
              }}
            >
              {judged.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </Select>
          )}
        </Field>
        <Field label='Minutes'>
          {(p) => (
            <Input
              {...p}
              type='number'
              min={15}
              max={480}
              step={5}
              value={minutes}
              onChange={(e) => setMinutes(Number(e.target.value))}
            />
          )}
        </Field>
      </div>
      <fieldset>
        <legend className='font-bold'>Who will be there?</legend>
        <div className='mt-1.5 grid gap-x-6 sm:grid-cols-2'>
          {team.map((m) => (
            <label key={m.id} className='flex min-h-10 items-center gap-2.5'>
              <input
                type='checkbox'
                checked={people.includes(m.id)}
                onChange={(e) =>
                  setPeople((now) =>
                    e.target.checked ? [...now, m.id].slice(-5) : now.filter((id) => id !== m.id)
                  )
                }
              />
              <span className='min-w-0'>
                {m.name}
                {m.timezone !== me.timezone ? (
                  <span className='text-[0.9375rem] text-pencil'> · other time zone</span>
                ) : null}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <Field label='Where?' hint='An address, a video link, or who calls whom.'>
        {(p) => <Input {...p} value={place} maxLength={200} onChange={(e) => setPlace(e.target.value)} />}
      </Field>
      <fieldset>
        <legend className='font-bold'>Times that suit everyone</legend>
        <p className='text-[0.9375rem] text-pencil'>
          On your clock. {name} sees them on theirs and chooses 1.
        </p>
        {!ready ? (
          <p className='mt-2'>Choose at least 1 person.</p>
        ) : found.isFetching && !times.length ? (
          <p className='mt-2 text-pencil'>Comparing calendars…</p>
        ) : !times.length ? (
          <p className='mt-2'>
            No time in the next 30 days suits all of them. Try fewer people or a shorter meeting.
          </p>
        ) : (
          <div className='mt-3 max-h-80 overflow-y-auto border-y border-line'>
            {days.map(([day, list]) => (
              <div
                key={day}
                className='grid gap-x-4 border-t border-line py-2 first:border-t-0 sm:grid-cols-[13.5rem_1fr]'
              >
                <span className='py-1.5'>{day}</span>
                <span className='flex flex-wrap gap-2'>
                  {list.map((t) => (
                    <label
                      key={t}
                      title={others
                        .map((o) => `${o.name}: ${showTime(t, o.timezone)}`)
                        .join(', ')}
                      className='flex min-h-9 cursor-pointer items-center border-[1.5px] border-line px-2.5 text-[0.9375rem] tabular-nums has-checked:border-green has-checked:bg-green has-checked:text-wall has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-green hover:border-ink'
                    >
                      <input
                        type='checkbox'
                        className='sr-only'
                        checked={chosen.includes(t)}
                        onChange={(e) =>
                          setPicked(
                            e.target.checked ? [...chosen, t].slice(-8) : chosen.filter((c) => c !== t)
                          )
                        }
                      />
                      {showTime(t, me.timezone)}
                    </label>
                  ))}
                </span>
              </div>
            ))}
          </div>
        )}
        {others.length && chosen.length ? (
          <p className='mt-2 text-[0.9375rem] text-pencil'>
            {others
              .map((o) => `For ${o.name}, that’s ${chosen.map((t) => showTime(t, o.timezone)).join(', ')}.`)
              .join(' ')}
          </p>
        ) : null}
      </fieldset>
      <Problem>{problem}</Problem>
      <div className='flex flex-wrap items-center gap-5'>
        <Button type='submit' disabled={busy || !chosen.length}>
          {busy ? 'Sending…' : `Offer ${count(chosen.length, 'time')}`}
        </Button>
        {onBack ? (
          <Button look='text' onClick={onBack}>
            Back
          </Button>
        ) : null}
      </div>
    </form>
  );
}

const Choice = ({
  title,
  children,
  onClick
}: {
  title: string;
  children: string;
  onClick: () => void;
}) => (
  <li className='border-t-[1.5px] border-ink'>
    <button
      onClick={onClick}
      className='block w-full px-3 py-3 text-left hover:bg-green hover:text-wall focus-visible:bg-green focus-visible:text-wall'
    >
      <span className='poster block text-3xl'>{title}</span>
      <span>{children}</span>
    </button>
  </li>
);

/** The choices for 1 application, and the form for the one that was taken. */
export function Steps({
  app,
  name,
  onDone
}: {
  app: PersonApp;
  name: string;
  onDone: () => void;
}) {
  const [mode, setMode] = useState<Mode>('choose');
  const { run, busy, problem } = useRun();
  const back = () => setMode('choose');
  const at = app.stages.findIndex((s) => s.id === app.stageId);
  const next = nextMeeting(app);
  if (mode === 'times') return <OfferTimes app={app} name={name} onDone={onDone} onBack={back} />;
  if (mode === 'move')
    return (
      <div>
        <p>Moving someone doesn’t tell them anything, and their days keep counting.</p>
        <ul className='mt-3'>
          {app.stages.map((s) => (
            <li key={s.id} className='border-t border-line'>
              <button
                disabled={busy || s.id === app.stageId}
                className='poster flex min-h-12 w-full items-center justify-between px-3 text-2xl enabled:hover:bg-green enabled:hover:text-wall disabled:text-pencil'
                onClick={async () => {
                  const out = await run(
                    'people.move',
                    { items: [{ id: app.id, version: app.version }], stageId: s.id },
                    { quiet: true }
                  );
                  if (out?.moved.length) {
                    toast(`${name} is at ${s.name} now. They haven’t heard about it yet.`);
                    onDone();
                  } else if (out?.conflicts[0])
                    toast(`${out.conflicts[0].by} was faster: ${name} is at ${out.conflicts[0].stageName}.`);
                }}
              >
                {s.name}
                {s.id === app.stageId ? <span className='font-sans text-base'>is here</span> : null}
              </button>
            </li>
          ))}
        </ul>
        <Problem>{problem}</Problem>
        <Button look='text' className='mt-3' onClick={back}>
          Back
        </Button>
      </div>
    );
  if (mode !== 'choose')
    return <Letter applicationId={app.id} name={name} kind={mode} onSent={onDone} onBack={back} />;
  return (
    <ul className='border-b-[1.5px] border-ink'>
      {next ? (
        <Choice title='Offer times' onClick={() => setMode('times')}>
          {`Invite them to ${next.name}. They choose 1 time.`}
        </Choice>
      ) : null}
      <Choice title='Write an update' onClick={() => setMode('update')}>
        Say where things are, even if nothing is decided.
      </Choice>
      <Choice title='Move to another step' onClick={() => setMode('move')}>
        Only your team sees this.
      </Choice>
      {at === app.stages.length - 1 || at >= app.stages.length - 2 ? (
        <Choice title='Say yes' onClick={() => setMode('hire')}>
          Send the good news and mark them as hired.
        </Choice>
      ) : null}
      <Choice title='Say no, kindly' onClick={() => setMode('decline')}>
        There’s a draft. You read it and send it.
      </Choice>
    </ul>
  );
}

/** What 1 click on a strip that hangs off the board opens. */
export function NextStep({ person, onClose }: { person: Row | null; onClose: () => void }) {
  const full = useOp('person.get', { candidateId: person?.candidateId ?? '' }, { enabled: Boolean(person) });
  const app = full.data?.id === person?.candidateId ? full.data?.applications.find((a) => a.id === person?.id) : undefined;
  return (
    <Dialog
      open={Boolean(person)}
      onClose={onClose}
      className='max-w-2xl'
      title={person?.name ?? ''}
      about={
        person ? (
          <>
            {waitingWords(person)}, at {person.stageName}, {person.jobTitle}.{' '}
            <TeamLink to={`/people/${person.candidateId}`} className='text-ink underline'>
              Open their page
            </TeamLink>
          </>
        ) : null
      }
    >
      {app && person ? (
        <Steps key={app.id} app={app} name={person.name} onDone={onClose} />
      ) : full.error ? (
        <Problem>{full.error.message}</Problem>
      ) : (
        <p className='text-pencil'>Loading what comes next…</p>
      )}
    </Dialog>
  );
}
