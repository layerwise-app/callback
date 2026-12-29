import { useEffect, useRef, useState } from 'react';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { Field, Problem, Textarea } from '~/components/ui/form';
import type { Card, Round } from '~/core/rounds';
import { afterSending, lastCardAt } from '~/core/seal';
import { list } from '~/core/text';
import { showWhen } from '~/core/time';
import type { Criterion, Mark, Step } from '~/db/schema';
import { cn } from '~/lib/utils';
import { TeamLink, useMe, useOp, useRun } from './client';
import { Compare, stepNames } from './Compare';
import { Broken, Loading, Page } from './parts';
import { SealNote } from './SealNote';

/** The recommendation is compared like any other line. */
const LAST: Criterion = { id: 'recommendation', label: 'Would you work with this person?', hint: '' };
const withLast = (card: Card): Card => ({
  ...card,
  marks: { ...card.marks, [LAST.id]: { step: card.recommendation, reason: card.summary } }
});

function StepChoice({
  name,
  value,
  onChange
}: {
  name: string;
  value: Step | null;
  onChange: (step: Step) => void;
}) {
  return (
    <div className='grid grid-cols-2 gap-1.5 sm:grid-cols-4'>
      {([1, 2, 3, 4] as const).map((step) => (
        <label
          key={step}
          className={cn(
            'flex min-h-11 items-center justify-center border-[1.5px] px-2 text-center font-bold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-green',
            value === step
              ? step <= 2
                ? 'border-red bg-red text-wall'
                : 'border-green bg-green text-wall'
              : 'border-pencil hover:border-ink hover:bg-board'
          )}
        >
          <input
            type='radio'
            name={name}
            className='sr-only'
            checked={value === step}
            onChange={() => onChange(step)}
          />
          {stepNames[step]}
        </label>
      ))}
    </div>
  );
}

type Draft = { marks: Record<string, Mark>; recommendation: Step | null; summary: string };

function WriteCard({
  applicationId,
  round,
  name,
  onSent
}: {
  applicationId: string;
  round: Round;
  name: string;
  onSent: (round: Round) => void;
}) {
  const mine = round.mine!;
  const kept = useRun();
  const { run, busy, problem } = useRun();
  const [draft, setDraft] = useState<Draft>({
    marks: mine.marks,
    recommendation: mine.recommendation,
    summary: mine.summary
  });
  const [saved, setSaved] = useState('');
  const [sure, setSure] = useState(false);
  const touched = useRef(false);
  const sending = useRef(false);
  const input = (send: boolean) => ({
    applicationId,
    stageId: round.stageId,
    marks: Object.fromEntries(
      round.criteria.map((c) => [
        c.id,
        { step: draft.marks[c.id]?.step ?? null, reason: draft.marks[c.id]?.reason ?? '' }
      ])
    ),
    recommendation: draft.recommendation,
    summary: draft.summary,
    send
  });
  useEffect(() => {
    if (!touched.current) return;
    setSaved('');
    const timer = setTimeout(async () => {
      if (sending.current) return;
      const out = await kept.run('card.save', input(false), { quiet: true });
      setSaved(out ? 'Your draft is saved. Only you can see it.' : 'Your draft isn’t saved yet.');
    }, 900);
    return () => clearTimeout(timer);
    // Only a change to the card itself starts the clock again.
  }, [draft]);
  const change = (next: Partial<Draft>) => {
    touched.current = true;
    setDraft((d) => ({ ...d, ...next }));
  };
  const mark = (id: string, next: Partial<Mark>) =>
    change({
      marks: { ...draft.marks, [id]: { ...(draft.marks[id] ?? { step: null, reason: '' }), ...next } }
    });
  const done =
    round.criteria.filter((c) => draft.marks[c.id]?.step && draft.marks[c.id]!.reason.trim().length > 2).length +
    (draft.recommendation && draft.summary.trim().length > 2 ? 1 : 0);
  const total = round.criteria.length + 1;
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        setSure(true);
      }}
    >
      {round.criteria.map((c) => (
        <fieldset key={c.id} className='border-t-[1.5px] border-ink pt-4 pb-7'>
          <legend className='sr-only'>{c.label}</legend>
          <h2 className='text-3xl' aria-hidden='true'>
            {c.label}
          </h2>
          {c.hint ? <p className='mt-1 mb-3 text-pencil'>{c.hint}</p> : <div className='mb-3' />}
          <StepChoice name={c.id} value={draft.marks[c.id]?.step ?? null} onChange={(step) => mark(c.id, { step })} />
          <Field label='What did you see or hear?' className='mt-3'>
            {(p) => (
              <Textarea
                {...p}
                rows={2}
                className='min-h-18'
                maxLength={1500}
                value={draft.marks[c.id]?.reason ?? ''}
                onChange={(e) => mark(c.id, { reason: e.target.value })}
              />
            )}
          </Field>
        </fieldset>
      ))}
      <fieldset className='border-t-[1.5px] border-ink pt-4 pb-7'>
        <legend className='sr-only'>{LAST.label}</legend>
        <h2 className='mb-3 text-3xl' aria-hidden='true'>
          {LAST.label}
        </h2>
        <StepChoice name={LAST.id} value={draft.recommendation} onChange={(recommendation) => change({ recommendation })} />
        <Field label='Why?' className='mt-3'>
          {(p) => (
            <Textarea
              {...p}
              rows={3}
              maxLength={1500}
              value={draft.summary}
              onChange={(e) => change({ summary: e.target.value })}
            />
          )}
        </Field>
      </fieldset>
      <div className='sticky bottom-0 -mx-1 flex flex-wrap items-center gap-x-5 gap-y-1 border-t-[1.5px] border-ink bg-wall px-1 py-3'>
        <Button type='submit' disabled={done < total}>
          Send my card
        </Button>
        <p className='text-[0.9375rem] text-pencil' role='status'>
          {done < total ? `${done} of ${total} lines are complete. ` : ''}
          {saved}
        </p>
      </div>
      <Dialog
        open={sure}
        onClose={() => setSure(false)}
        title='Send your card?'
        about={`It can’t be changed after this. ${afterSending(round, name)}`}
      >
        <Problem>{problem}</Problem>
        <div className='mt-2 flex flex-wrap gap-3'>
          <Button
            disabled={busy}
            onClick={async () => {
              sending.current = true;
              const out = await run('card.save', input(true), { quiet: true });
              sending.current = false;
              if (out) {
                setSure(false);
                onSent(out.round);
              }
            }}
          >
            {busy ? 'Sending…' : 'Send it'}
          </Button>
          <Button look='line' onClick={() => setSure(false)}>
            Keep writing
          </Button>
        </div>
      </Dialog>
    </form>
  );
}

function WhoElse({ round, applicationId, full }: { round: Round; applicationId: string; full: boolean }) {
  const { me } = useMe();
  const { run, busy } = useRun();
  return (
    <ul>
      {round.people.map((p) => (
        <li key={p.memberId} className='flex min-h-12 items-center justify-between gap-4 border-t border-line py-2'>
          <span>
            <b>{p.memberId === me.id ? 'You' : p.name}</b>
            <span className='block text-[0.9375rem] text-pencil'>{p.sent ? 'Finished' : 'Not yet'}</span>
          </span>
          {p.sent && p.memberId === me.id && !round.open ? null : p.sent ? (
            <span className='grid h-9 w-14 place-items-center bg-green text-xs font-bold text-wall'>
              {round.open ? 'Open' : 'Sealed'}
            </span>
          ) : full && p.memberId !== me.id ? (
            <Button
              look='text'
              size='sm'
              disabled={busy}
              onClick={() =>
                void run('cards.excuse', { applicationId, stageId: round.stageId, memberId: p.memberId }, { done: `${p.name} doesn’t have to write a card for this step.` })
              }
            >
              Go on without them
            </Button>
          ) : null}
        </li>
      ))}
    </ul>
  );
}

export function CardPage({
  candidateId,
  applicationId,
  stageId
}: {
  candidateId: string;
  applicationId: string;
  stageId: string;
}) {
  const { me } = useMe();
  const found = useOp('person.get', { candidateId });
  // The moment after sending: the flaps are still down, and then they lift.
  const [opening, setOpening] = useState<Round | null>(null);
  const [lifted, setLifted] = useState(false);
  useEffect(() => {
    if (!opening) return;
    window.scrollTo({ top: 0 });
    const timer = setTimeout(() => setLifted(true), 450);
    return () => clearTimeout(timer);
  }, [opening]);

  const person = found.data?.id === candidateId ? found.data : undefined;
  const app = person?.applications.find((a) => a.id === applicationId);
  const fresh = app?.rounds.find((r) => r.stageId === stageId);
  const round = opening && !fresh?.open ? opening : (fresh ?? opening);
  if (!person || !app || !round)
    return (
      <Page>
        {found.error || (person && !found.isFetching) ? (
          <Broken
            error={found.error ?? Object.assign(new Error('Nobody was asked for a scorecard here.'), { code: 'not_found' })}
            retry={() => void found.refetch()}
          />
        ) : (
          <Loading what='the scorecards' />
        )}
      </Page>
    );
  const full = app.level === 'full';
  const writing = Boolean(round.mine && !round.mine.sentAt && !opening);
  const criteria = [...round.criteria, LAST];
  const open = round.open && (!opening || lifted);
  const cards = round.cards.map(withLast);
  const lastAt = lastCardAt(round);
  const owed = round.waits.mine[0];
  const late = round.people.filter((p) => !p.sent);

  return (
    <Page>
      <p>
        <TeamLink to={`/people/${person.id}`} className='inline-flex min-h-9 items-center underline'>
          {person.name}
        </TeamLink>
      </p>
      <h1 className='mt-2 text-[clamp(3rem,6.4vw,6rem)] [overflow-wrap:anywhere]'>
        {writing ? `Your card on ${person.name}` : `${person.name}, side by side`}
      </h1>
      <p className='mt-2 mb-8 text-lg text-pencil'>
        {round.stageName}, {app.jobTitle}
      </p>
      {writing ? (
        <div className='grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem]'>
          <WriteCard
            applicationId={app.id}
            round={round}
            name={person.name}
            onSent={setOpening}
          />
          <aside className='max-lg:order-first lg:sticky lg:top-6 lg:self-start'>
            <h2 className='mb-2 text-3xl'>Who else</h2>
            <WhoElse round={round} applicationId={app.id} full={full} />
            <p className='mt-3 border-l-[6px] border-green py-1 pl-4 text-[0.9375rem]'>
              You can see who finished, not what they wrote.{' '}
              <SealNote round={round} person={person} applicationId={app.id} here={round.stageId} />
            </p>
          </aside>
        </div>
      ) : !round.open ? (
        <>
          <p className='max-w-2xl border-l-[6px] border-green py-1 pl-4 text-lg'>
            <SealNote round={round} person={person} applicationId={app.id} />
          </p>
          {owed ? (
            <Button asChild className='mt-5'>
              <TeamLink to={`/people/${person.id}/cards/${app.id}/${owed.stageId}`}>
                Write my {owed.stageName} card
              </TeamLink>
            </Button>
          ) : null}
          <div className='mt-10 max-w-2xl'>
            <h2 className='mb-2 text-3xl'>Who finished</h2>
            <WhoElse round={round} applicationId={app.id} full={full} />
          </div>
          {round.mine?.sentAt ? (
            <div className='mt-10 max-w-2xl'>
              <h2 className='mb-2 text-3xl'>What you wrote</h2>
              <Compare criteria={criteria} cards={[withLast(round.mine)]} open={false} sealedNote='' own={me.id} />
            </div>
          ) : null}
        </>
      ) : (
        <>
          {cards.length ? (
            <Compare criteria={criteria} cards={cards} open={open} sealedNote='Finished.' own={me.id} />
          ) : (
            <p className='text-lg'>No card is in yet.</p>
          )}
          {late.length ? (
            <div className='mt-10 max-w-lg'>
              <h2 className='mb-2 text-3xl'>
                {list(late.map((p) => p.name))} {late.length === 1 ? 'hasn’t' : 'haven’t'} sent a card
              </h2>
              <WhoElse round={round} applicationId={app.id} full={full} />
            </div>
          ) : lastAt !== null ? (
            <p className='mt-8 text-[0.9375rem] text-pencil'>
              The last card came in {showWhen(lastAt, me.timezone)}.
              There’s no total on purpose. Talk about the lines at the top.
            </p>
          ) : null}
        </>
      )}
    </Page>
  );
}
