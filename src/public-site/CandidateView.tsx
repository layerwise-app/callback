import { useEffect, useState } from 'react';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { Problem } from '~/components/ui/form';
import type { CandidatePage } from '~/core/public';
import { count, firstName } from '~/core/text';
import { showDate, showDay, showTime, showZone } from '~/core/time';
import type { CandidateAction } from '~/lib/public.functions';
import { cn } from '~/lib/utils';
import { Footer } from './Footer';
import { Words } from './Words';

type App = CandidatePage['applications'][number];
type Act = (action: CandidateAction) => Promise<string | null>;

/** The company's clock on the server, the reader's own clock once it's known. */
function useZone(fallback: string) {
  const [zone, setZone] = useState(fallback);
  useEffect(() => setZone(Intl.DateTimeFormat().resolvedOptions().timeZone || fallback), [fallback]);
  return zone;
}

function Times({
  app,
  act,
  zone,
  calendar
}: {
  app: App;
  act: Act;
  zone: string;
  calendar: (interviewId: string) => { href: string } | { onClick: () => void };
}) {
  const i = app.interview!;
  const [chosen, setChosen] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const run = async (action: CandidateAction) => {
    setBusy(true);
    setProblem((await act(action)) ?? '');
    setBusy(false);
  };
  const who = i.people.length ? (
    <ul className='mt-1'>
      {i.people.map((p) => (
        <li key={p.name}>
          <b>{p.name}</b>
          {p.title ? <span className='text-pencil'>, {p.title}</span> : null}
        </li>
      ))}
    </ul>
  ) : null;

  if (i.status === 'booked') {
    const file = calendar(i.id);
    return (
      <div>
        <h3 className='text-5xl sm:text-6xl'>{i.stageName} is confirmed</h3>
        <p className='mt-3 text-xl'>
          <b>{showDay(i.startsAt!, zone)}</b>, {showTime(i.startsAt!, zone)}
          <span className='text-pencil'> ({showZone(i.startsAt!, zone)})</span>
        </p>
        <p>
          {count(i.minutes, 'minute')}
          {i.place ? `. ${i.place}` : ''}
        </p>
        <h4 className='mt-5 font-bold'>Who you’ll meet</h4>
        {who}
        <div className='mt-6 flex flex-wrap gap-x-6 gap-y-3'>
          {'href' in file ? (
            <Button asChild>
              <a href={file.href}>Add to your calendar</a>
            </Button>
          ) : (
            <Button onClick={file.onClick}>Add to your calendar</Button>
          )}
          <Button look='text' disabled={busy} onClick={() => void run({ do: 'other', interviewId: i.id })}>
            I can’t make it, please suggest other times
          </Button>
        </div>
        <Problem>{problem}</Problem>
      </div>
    );
  }
  if (app.asked || !i.options.length)
    return (
      <div>
        <h3 className='text-5xl sm:text-6xl'>New times are on their way</h3>
        <p className='mt-3 text-lg'>
          {app.asked
            ? 'We know that you need other times. Someone will suggest new ones here, and we’ll email you.'
            : 'The times we offered are gone.'}
        </p>
        {app.asked ? null : (
          <Button className='mt-4' disabled={busy} onClick={() => void run({ do: 'other', interviewId: i.id })}>
            Ask for new times
          </Button>
        )}
        <Problem>{problem}</Problem>
      </div>
    );
  return (
    <form
      method='post'
      onSubmit={(e) => {
        e.preventDefault();
        if (chosen) void run({ do: 'choose', interviewId: i.id, startsAt: chosen });
      }}
    >
      <h3 className='text-5xl sm:text-6xl'>Choose a time for {i.stageName}</h3>
      <p className='mt-3'>
        {count(i.minutes, 'minute')}
        {i.place ? `. ${i.place}` : ''}. Times are in {showZone(i.options[0]!, zone)}.
      </p>
      {who}
      <input type='hidden' name='do' value='choose' />
      <input type='hidden' name='interviewId' value={i.id} />
      <fieldset className='mt-5'>
        <legend className='sr-only'>Times</legend>
        <div className='grid gap-2 sm:grid-cols-2'>
          {i.options.map((at) => (
            <label
              key={at}
              className={cn(
                'flex min-h-14 items-center gap-3 border-[1.5px] px-4 py-2 has-focus-visible:outline-3 has-focus-visible:outline-green',
                chosen === at ? 'border-green bg-green text-wall' : 'border-ink bg-wall hover:bg-board'
              )}
            >
              <input
                type='radio'
                name='startsAt'
                value={at}
                required
                checked={chosen === at}
                onChange={() => setChosen(at)}
                className='accent-wall outline-none'
              />
              <span>
                <b>{showTime(at, zone)}</b>
                <br />
                {showDay(at, zone)}
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className='mt-5 flex flex-wrap items-center gap-x-6 gap-y-3'>
        <Button type='submit' size='lg' disabled={busy}>
          {busy ? 'Confirming…' : 'Confirm this time'}
        </Button>
        <Button look='text' disabled={busy} onClick={() => void run({ do: 'other', interviewId: i.id })}>
          None of these work
        </Button>
      </div>
      <Problem>{problem}</Problem>
    </form>
  );
}

function Application(props: {
  app: App;
  page: CandidatePage;
  act: Act;
  zone: string;
  calendar: (interviewId: string) => { href: string } | { onClick: () => void };
}) {
  const { app, page, act } = props;
  const [leaving, setLeaving] = useState(false);
  const [problem, setProblem] = useState('');
  const active = app.status === 'active';
  const ended = {
    hired: ['You got the job.', 'Welcome. The message below has the details, and someone will call you.'],
    declined: ['This one ended here.', 'You have our answer below. Thank you for the time you put into it.'],
    withdrawn: ['You withdrew.', 'We’ve told everyone, and nobody will contact you about this job. You can apply again while it’s open.'],
    active: ['', '']
  }[app.status];
  const next = app.steps[app.current + 1];

  return (
    <article className='border-t-[6px] border-ink pt-5'>
      <p className='poster text-3xl text-green'>{app.jobTitle}</p>
      <div className='mt-6 grid gap-x-16 gap-y-12 lg:grid-cols-[minmax(0,1fr)_21rem]'>
        <div>
          {!active ? (
            <>
              <h2 className='text-6xl sm:text-7xl'>{ended[0]}</h2>
              <p className='mt-3 text-lg'>{ended[1]}</p>
            </>
          ) : app.interview ? (
            <Times {...props} />
          ) : (
            <>
              <h2 className='text-5xl sm:text-6xl'>
                {app.current === 0
                  ? 'A person is reading your application'
                  : `You’re at this step: ${app.steps[app.current]?.name}`}
              </h2>
              {app.steps[app.current]?.blurb && app.current > 0 ? (
                <p className='mt-3 text-lg'>{app.steps[app.current]!.blurb}</p>
              ) : null}
            </>
          )}
          {active && app.hearBy ? (
            <p className={cn('mt-6 border-l-[6px] py-1 pl-4 text-lg', app.late ? 'border-red' : 'border-green')}>
              {app.late ? (
                <>
                  We said you’d hear by <b>{showDate(app.hearBy, props.zone)}</b>. We’re late, and
                  that’s on us. Your name hangs half off our board, where everyone here sees it.
                </>
              ) : (
                <>
                  You’ll hear from {app.contact ? <b>{app.contact.name}</b> : page.company.name} by{' '}
                  <b>{showDate(app.hearBy, props.zone)}</b>.
                </>
              )}
            </p>
          ) : null}
        </div>

        <aside>
          <h3 className='text-3xl'>Where you are</h3>
          <ol className='mt-3'>
            {app.steps.map((step, n) => {
              const here = active && n === app.current;
              return (
                <li
                  key={step.name}
                  aria-current={here ? 'step' : undefined}
                  className={cn(
                    'border-t border-line px-3 py-2.5',
                    here ? 'bg-green text-wall' : n < app.current ? '' : 'text-pencil'
                  )}
                >
                  <span className='flex justify-between gap-3'>
                    <b className={cn(!here && n > app.current && 'font-normal')}>
                      {n === 0 ? 'Application' : step.name}
                    </b>
                    <span className='text-[0.9375rem]'>
                      {here ? 'You’re here' : n < app.current ? 'Done' : step.length}
                    </span>
                  </span>
                </li>
              );
            })}
          </ol>
          {active && next && !app.interview ? (
            <p className='mt-4 text-[0.9375rem]'>
              <b>Next: {next.name}</b>
              {next.length ? `, ${next.length}` : ''}. {next.blurb}
            </p>
          ) : null}
          {active && app.contact ? (
            <p className='mt-4 text-[0.9375rem]'>
              Your contact is <b>{app.contact.name}</b>
              {app.contact.title ? `, ${app.contact.title}` : ''}.
            </p>
          ) : null}
          {active ? (
            <button className='mt-5 min-h-11 underline' onClick={() => setLeaving(true)}>
              Withdraw this application
            </button>
          ) : null}
        </aside>
      </div>

      <Dialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title='Withdraw this application?'
        about={`We’ll take you off the board for ${app.jobTitle} and cancel any interview. You don’t have to say why.`}
      >
        <div className='flex flex-wrap gap-3'>
          <Button
            look='red'
            onClick={async () => {
              const error = await act({ do: 'withdraw', applicationId: app.id });
              if (error) setProblem(error);
              else setLeaving(false);
            }}
          >
            Yes, withdraw
          </Button>
          <Button look='line' onClick={() => setLeaving(false)}>
            Stay on the board
          </Button>
        </div>
        <Problem>{problem}</Problem>
      </Dialog>
    </article>
  );
}

export function CandidateView({
  page,
  act,
  calendar,
  demo = false
}: {
  page: CandidatePage;
  act: Act;
  calendar: (interviewId: string) => { href: string } | { onClick: () => void };
  demo?: boolean;
}) {
  const zone = useZone(page.company.timezone);
  return (
    <>
      <main className='mx-auto max-w-[76rem] px-5 pt-6 pb-20 sm:px-10'>
        <div className='flex items-baseline justify-between gap-6'>
          <p className='poster text-3xl'>{page.company.name}</p>
          <p className='text-right text-[0.9375rem] text-pencil'>This page is only for you.</p>
        </div>
        <h1 className='mt-[7vh] mb-10 text-[clamp(4.5rem,12vw,10rem)] leading-[0.93] [overflow-wrap:anywhere]'>
          Hello, {firstName(page.name)}.
        </h1>
        <div className='space-y-16'>
          {page.applications.map((app) => (
            <Application key={app.id} app={app} page={page} act={act} zone={zone} calendar={calendar} />
          ))}
        </div>
        <section className='mt-16'>
          <h2 className='text-4xl'>What we’ve told you</h2>
          <ul className='mt-4 max-w-3xl border-b-[1.5px] border-ink'>
            {page.messages.map((m, n) => (
              <li key={m.id} className='border-t-[1.5px] border-ink'>
                <details open={n === 0} className='group'>
                  <summary className='flex min-h-13 list-none items-baseline justify-between gap-4 py-3 [&::-webkit-details-marker]:hidden'>
                    <b className='group-open:underline'>{m.subject}</b>
                    <span className='shrink-0 text-[0.9375rem] text-pencil'>
                      {showDate(m.createdAt, zone)}
                    </span>
                  </summary>
                  <Words className='pb-6'>{m.body}</Words>
                </details>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <Footer
        company={page.company.name}
        note={
          demo
            ? 'This is what a candidate sees. In the demo, it lives in this browser only.'
            : 'Please don’t share the address of this page. Whoever has it can act for you.'
        }
      />
    </>
  );
}

