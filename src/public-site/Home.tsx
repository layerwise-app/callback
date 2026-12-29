import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '~/components/ui/button';
import { srcSet } from '~/components/Photo';
import { config } from '~/config';
import { company as sample } from '~/sample/company';
import { slideOf, StripBody } from '~/team/Strip';
import { Compare } from '~/team/Compare';
import { cn } from '~/lib/utils';
import { Footer } from './Footer';

const LIMIT = 7;
const people = [
  { name: 'Dale Rutherford', line: 'Retired shop teacher, wants 3 more years', since: 5 },
  { name: 'Hana Kobayashi', line: 'Makes guitars, 4 a year', since: 3 },
  { name: 'Gil Arsenault', line: 'Repairs church pews and staircases', since: 2 },
  { name: 'Priscilla Nwosu', line: 'Built sets for a repertory theater', since: 1 },
  { name: 'Wes Tormala', line: 'Framed houses for 11 years, built 1 sauna', since: 0 }
];

/** A small working board: days go by, strips slide out, and an answer pins them back. */
function TryBoard() {
  const [today, setToday] = useState(3);
  const [answered, setAnswered] = useState<Record<string, number>>({});
  const rows = people.map((p) => {
    const from = answered[p.name];
    const days = from !== undefined && from <= today ? today - from : p.since + today;
    return { ...p, days, over: days >= LIMIT, state: 'waiting' as const, interviewAt: null };
  });
  const over = rows.filter((r) => r.over).length;
  return (
    <div>
      <div className='[container-type:inline-size]'>
        <div className='wall-board min-h-0!'>
          <p className='poster px-3 pb-3 text-3xl'>New</p>
          <ul>
            {rows.map((p) => (
              <li key={p.name} className='strip-slot'>
                <div
                  className='strip'
                  data-over={p.over}
                  style={{ '--slide': slideOf(p.days, LIMIT) } as React.CSSProperties}
                >
                  <StripBody person={p} timezone='UTC' />
                </div>
                {p.over ? (
                  <button
                    className='strip-answer'
                    onClick={() => setAnswered((a) => ({ ...a, [p.name]: today }))}
                    aria-label={`Answer ${p.name}, waiting ${p.days} days`}
                  >
                    Answer
                  </button>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <label className='mt-6 block max-w-sm'>
        <span className='flex items-baseline justify-between font-bold'>
          Let days go by <span className='tabular-nums'>Day {today}</span>
        </span>
        <input
          type='range'
          min={0}
          max={10}
          value={today}
          onChange={(e) => setToday(Number(e.target.value))}
          className='mt-1 h-8 w-full accent-green'
        />
      </label>
      <p className='text-pencil' aria-live='polite'>
        {over
          ? `${over} of 5 ${over === 1 ? 'has' : 'have'} waited ${LIMIT} days or more.`
          : 'Everyone heard from you in time.'}
      </p>
    </div>
  );
}

const criteria = [
  { id: 'c1', label: 'Hands', hint: 'Holds and moves tools like they’ve done it before.' },
  { id: 'c2', label: 'Safety', hint: 'Looks before reaching.' },
  { id: 'c3', label: 'Takes advice', hint: 'Changes something after being shown.' }
];
const card = (name: string, rows: [1 | 2 | 3 | 4, string][]) => ({
  memberId: name,
  name,
  title: '',
  marks: Object.fromEntries(rows.map(([step, reason], i) => [`c${i + 1}`, { step, reason }])),
  recommendation: null,
  summary: '',
  sentAt: 1
});
const cards = [
  card('Maren', [
    [4, 'The best hands we’ve had in here in years.'],
    [3, 'Careful. Wore his own glasses.'],
    [1, 'Told me our way is wrong, and didn’t try it.']
  ]),
  card('Tove', [
    [4, 'Fitted a plank by eye. It closed.'],
    [4, 'Put the guard back that we’d left off.'],
    [3, 'Pushed back, then did it my way.']
  ]),
  card('You', [
    [4, 'Even I could see it.'],
    [3, 'Fine.'],
    [2, 'More teaching than asking.']
  ])
];

function TrySeal() {
  const [open, setOpen] = useState(false);
  return (
    <div>
      <Compare
        criteria={criteria}
        cards={cards}
        open={open}
        sealedNote='Finished. Sealed until yours is sent.'
        own='You'
      />
      <div className='mt-6 flex flex-wrap items-center gap-5'>
        <Button onClick={() => setOpen((o) => !o)} look={open ? 'line' : 'solid'}>
          {open ? 'Seal them again' : 'Send your card'}
        </Button>
        <p className='text-pencil' aria-live='polite'>
          {open ? 'The line they disagree on moved to the top. Talk about that one.' : 'Yours is written, but not sent.'}
        </p>
      </div>
    </div>
  );
}

/**
 * The top of the sample careers page, cropped. The link beside it has the
 * words, so this 1 is only for the mouse and the eye.
 */
const CareersPage = () => (
  <Link
    to='/careers/$company'
    params={{ company: sample.slug }}
    tabIndex={-1}
    aria-hidden='true'
    className='@container relative block aspect-[7/8] overflow-hidden bg-[#eef0ec] text-ink no-underline sm:aspect-[6/5] lg:aspect-auto lg:min-h-[48.6vw]'
  >
    <img
      src='/photos/canoe-in-mist-tall-780.webp'
      srcSet={srcSet('canoe-in-mist-tall')}
      sizes='(min-width: 1024px) 58vw, 100vw'
      width={1170}
      height={1342}
      alt=''
      loading='lazy'
      decoding='async'
      className='absolute inset-0 size-full object-cover object-top'
    />
    <span className='absolute inset-x-0 top-0 block p-5 sm:p-10'>
      <span className='poster block text-3xl'>{sample.name}</span>
      <span className='poster mt-[3cqw] block max-w-[6.7em] text-[12cqw] leading-[0.93]'>
        {sample.headline}
      </span>
    </span>
  </Link>
);

const section = 'mx-auto max-w-[90rem] px-5 sm:px-10';

export function Home() {
  return (
    <>
      <main>
        <div className={section}>
          <header className='flex items-center justify-between gap-4 pt-4 sm:pt-6'>
            <p className='poster text-3xl'>{config.name}</p>
            <nav className='flex items-center gap-5 sm:gap-8' aria-label='Account'>
              <Link to='/sign-in' className='flex min-h-11 items-center font-bold underline'>
                Sign in
              </Link>
            </nav>
          </header>
          <div className='grid gap-x-16 gap-y-10 pt-7 pb-16 sm:pt-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:pt-[7vh] lg:pb-28'>
            <div>
              <h1 className='max-w-[6.6em] text-[clamp(4.1rem,11.6vw,12.5rem)] leading-[0.93]'>
                Nobody is left without an answer.
              </h1>
              <p className='mt-5 max-w-[33rem] text-lg leading-normal sm:mt-8 sm:text-xl'>
                Callback is hiring for small teams. Write a job, share the link, and see every
                candidate on 1 board. The longer someone waits, the further their name slides off
                it.
              </p>
              <div className='mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 sm:mt-8'>
                {config.parts.demo ? (
                  <Button asChild size='lg'>
                    <Link to='/demo'>Open the demo</Link>
                  </Button>
                ) : null}
                <Link to='/sign-up' className='flex min-h-11 items-center font-bold underline'>
                  Start with your company
                </Link>
              </div>
            </div>
            <div className='lg:pt-4'>
              <TryBoard />
            </div>
          </div>
        </div>

        <section className='bg-green text-wall'>
          <div className={cn(section, 'grid gap-x-16 gap-y-10 py-16 lg:grid-cols-[minmax(0,5fr)_minmax(0,8fr)] lg:py-28')}>
            <div>
              <h2 className='text-[clamp(3.5rem,6.4vw,6.5rem)]'>Think first. Then read theirs.</h2>
              <p className='mt-6 max-w-md text-lg'>
                Interviewers see that the others have finished, but not what they wrote. When your
                own card is sent, all of them open side by side. There is no average and no score,
                because people decide.
              </p>
            </div>
            <div className='bg-wall p-4 text-ink sm:p-7'>
              <TrySeal />
            </div>
          </div>
        </section>

        <section className={cn(section, 'grid gap-x-16 gap-y-12 py-16 md:grid-cols-12 lg:pt-20 lg:pb-16')}>
          <div className='md:col-span-7'>
            <h2 className='text-[clamp(3.5rem,6.4vw,6.5rem)]'>
              A job closes when the last person has heard.
            </h2>
            <p className='mt-6 max-w-xl text-lg'>
              Found someone? Callback lines up everybody who is still waiting, with a kind draft for
              each. You read it, change what isn’t true, and send it. 1 person at a time, because
              they wrote to you 1 at a time.
            </p>
          </div>
          <div className='md:col-span-5 md:pt-4'>
            <h3 className='text-4xl'>Candidates get a page of their own</h3>
            <p className='mt-4 text-lg'>
              1 private link shows where they are, what comes next, who they’ll meet, and when
              they’ll hear. They choose an interview time there, on their own clock. No account, and
              no “we’ll be in touch.”
            </p>
          </div>
        </section>

        <section className='border-t-[1.5px] border-ink lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]'>
          <div className='px-5 pt-14 pb-10 sm:px-10 lg:py-16 lg:pr-14 lg:pl-[max(2.5rem,calc(50vw-42.5rem))]'>
            <h2 className='max-w-[9em] text-[clamp(3.5rem,6.4vw,6.5rem)]'>
              A careers page people read to the end
            </h2>
            <p className='mt-6 max-w-xl text-lg'>
              The pay range, the first month, and every step with its length. A job without a pay
              range can’t go online until someone writes down why. Osgood & Pine builds canoes in
              Duluth. They’re made up, and their page isn’t shy.
            </p>
            <p className='mt-6'>
              <Link
                to='/careers/$company'
                params={{ company: sample.slug }}
                className='poster text-4xl text-green underline sm:text-5xl'
              >
                Read the Osgood & Pine page
              </Link>
            </p>
          </div>
          <CareersPage />
        </section>
      </main>
      <Footer note='Hiring for small teams. Resumes stay private, and nothing here scores a person.' />
    </>
  );
}
