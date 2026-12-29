import { useState } from 'react';
import { Button } from '~/components/ui/button';
import { count } from '~/core/text';
import { cn } from '~/lib/utils';
import { TeamLink, useGo, useOp, useRun } from './client';
import { Letter } from './NextStep';
import { Broken, Loading, Page } from './parts';

/** A job closes when nobody is left without an answer. Not before. */
export function ClosePage({ jobId }: { jobId: string }) {
  const go = useGo();
  const closing = useOp('job.closing', { jobId });
  const { run, busy } = useRun();
  const [at, setAt] = useState<string | null>(null);
  const [kind, setKind] = useState<'decline' | 'hire'>('decline');
  const data = closing.data?.job.id === jobId ? closing.data : undefined;
  if (!data)
    return (
      <Page>
        {closing.error ? (
          <Broken error={closing.error} retry={() => void closing.refetch()} />
        ) : (
          <Loading what='the people who still wait' />
        )}
      </Page>
    );
  const { job, people, answered, hired } = data;
  const person = people.find((p) => p.applicationId === at) ?? people[0];
  const total = answered + people.length;
  return (
    <Page>
      <p>
        <TeamLink to={`/jobs/${job.id}`} className='inline-flex min-h-9 items-center underline'>
          {job.title}
        </TeamLink>
      </p>
      <h1 className='mt-2 max-w-[15em] text-[clamp(3rem,6.4vw,6rem)]'>
        {job.status !== 'open'
          ? `This job is ${job.status === 'draft' ? 'a draft' : job.status}.`
          : people.length
            ? `${count(people.length, 'person', 'people')} still ${people.length === 1 ? 'needs' : 'need'} an answer.`
            : 'Everyone has an answer.'}
      </h1>
      <p className='mt-3 max-w-2xl text-lg text-pencil'>
        {job.status !== 'open'
          ? 'There’s nothing left to close.'
          : people.length
            ? 'Read each draft, make it true for this person, and send it. The job closes after the last one.'
            : `${total ? `All ${total} who applied heard from you. ` : ''}${hired ? 'The page will say the job is filled.' : 'Nobody was hired, so the page will say the job is closed.'}`}
      </p>
      {total ? (
        <div className='mt-6 max-w-3xl'>
          <div
            role='progressbar'
            aria-label='People with an answer'
            aria-valuemin={0}
            aria-valuemax={total}
            aria-valuenow={answered}
            className='h-3 bg-board'
          >
            <div className='h-full bg-green transition-[width] duration-500' style={{ width: `${(answered / total) * 100}%` }} />
          </div>
          <p className='mt-1.5 text-[0.9375rem]'>
            {answered} of {total} have an answer
          </p>
        </div>
      ) : null}
      {job.status === 'open' && !people.length ? (
        <Button
          size='lg'
          className='mt-8'
          disabled={busy}
          onClick={async () => {
            const out = await run('job.close', { jobId }, { done: 'The job is closed. Its page stays up and says so.' });
            if (out) go(`/jobs/${jobId}`);
          }}
        >
          Close the job
        </Button>
      ) : null}
      {person && job.status === 'open' ? (
        <div className='mt-10 grid gap-x-14 gap-y-8 lg:grid-cols-[20rem_minmax(0,44rem)]'>
          <nav aria-label='People who wait' className='max-lg:order-2'>
            <ul className='bg-board p-1.5 lg:max-h-[70vh] lg:overflow-y-auto'>
              {people.map((p) => (
                <li key={p.applicationId} className='mb-1.5 last:mb-0'>
                  <button
                    aria-current={p === person ? 'true' : undefined}
                    onClick={() => {
                      setAt(p.applicationId);
                      setKind('decline');
                      scrollTo({ top: 0 });
                    }}
                    className={cn(
                      'block w-full px-3 py-2 text-left shadow-[0_0_0_1px_rgb(21_22_19/0.1)]',
                      p === person ? 'bg-green text-wall' : 'bg-paper hover:shadow-[0_0_0_1.5px_var(--cb-ink)]'
                    )}
                  >
                    <span className='poster block text-2xl'>{p.name}</span>
                    <span className='text-[0.875rem]'>
                      {p.stageName}
                      {p.days !== null ? `, ${count(p.days, 'day')}` : ''}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          </nav>
          <section key={`${person.applicationId}${kind}`}>
            <h2 className='text-6xl [overflow-wrap:anywhere]'>{person.name}</h2>
            <p className='mt-2 mb-5 text-pencil'>
              {person.line ? `${person.line}. ` : ''}Got to {person.stageName}.{' '}
              <TeamLink to={`/people/${person.candidateId}`} className='text-ink underline'>
                Open their page
              </TeamLink>
              {'. '}
              <button className='text-ink underline' onClick={() => setKind(kind === 'hire' ? 'decline' : 'hire')}>
                {kind === 'hire' ? 'Say no instead' : 'Say yes instead'}
              </button>
            </p>
            <Letter
              applicationId={person.applicationId}
              name={person.name}
              kind={kind}
              start={kind === 'decline' ? person.draft : undefined}
              onSent={() => {
                setAt(null);
                setKind('decline');
              }}
            />
          </section>
        </div>
      ) : null}
    </Page>
  );
}
