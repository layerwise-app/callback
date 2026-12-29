import { useState } from 'react';
import { Button } from '~/components/ui/button';
import type { Row } from '~/core/rows';
import { count } from '~/core/text';
import { showDate, showDay, showTime } from '~/core/time';
import { TeamLink, useMe, useOp } from './client';
import { NextStep } from './NextStep';
import { Broken, Empty, Loading, Page, Section } from './parts';

export function HomePage() {
  const { me } = useMe();
  const home = useOp('home.get', undefined);
  const interviews = useOp('interview.list', undefined);
  const [answering, setAnswering] = useState<Row | null>(null);
  if (!home.data)
    return <Page>{home.error ? <Broken error={home.error} retry={() => void home.refetch()} /> : <Loading what='your jobs' />}</Page>;
  const { jobs, waiting, waitingTotal, cards, answerDays } = home.data;
  const now = Date.now();
  const next = (interviews.data?.interviews ?? [])
    .filter((i) => i.endsAt !== null && i.endsAt > now && (me.role !== 'interviewer' || i.mine))
    .slice(0, 5);
  const boss = me.role !== 'interviewer';

  return (
    <Page>
      <h1 className='max-w-[14em] text-[clamp(3rem,6.4vw,6rem)]'>
        {boss
          ? waitingTotal
            ? `${count(waitingTotal, 'person has', 'people have')} waited too long.`
            : waiting.length
              ? 'Everyone will hear in time.'
              : jobs.length
                ? 'Nobody is waiting for you.'
                : 'Your wall is empty.'
          : cards.length
            ? `${count(cards.length, 'scorecard is', 'scorecards are')} yours to write.`
            : 'No scorecards to write.'}
      </h1>
      {boss && waitingTotal ? (
        <p className='mt-3 text-lg text-pencil'>
          You promised an answer within {count(answerDays, 'day')}.
        </p>
      ) : null}

      <div className='mt-10 grid gap-x-14 lg:grid-cols-[minmax(0,8fr)_minmax(0,5fr)]'>
        {boss ? (
          <Section
            title='Jobs'
            side={
              <Button asChild size='sm' look={jobs.length ? 'line' : 'solid'}>
                <TeamLink to='/jobs/new'>Write a job</TeamLink>
              </Button>
            }
          >
            {jobs.length ? (
              <ul>
                {jobs.map((job) => (
                  <li key={job.id} className='border-t border-line first:border-t-0'>
                    <TeamLink
                      to={job.status === 'draft' ? `/jobs/${job.id}/edit` : `/jobs/${job.id}`}
                      className='group block py-4 no-underline'
                    >
                      <span className='flex flex-wrap items-baseline justify-between gap-x-6'>
                        <span className='poster text-[2.6rem] text-green group-hover:underline sm:text-5xl'>
                          {job.title}
                        </span>
                        <span className='text-pencil'>
                          {job.status === 'draft' ? (
                            'Draft'
                          ) : job.status === 'open' ? (
                            <>
                              {count(job.active, 'person', 'people')}
                              {job.over ? (
                                <>, <b className='text-red'>{job.over} waiting too long</b></>
                              ) : null}
                            </>
                          ) : (
                            `${job.status === 'filled' ? 'Filled' : 'Closed'}${job.closedAt ? ` ${showDate(job.closedAt, me.timezone)}` : ''}`
                          )}
                        </span>
                      </span>
                      {job.status === 'open' ? (
                        <span className='mt-1 block text-pencil'>
                          {job.stages.map((s) => `${s.name} ${s.people}`).join(' · ')}
                          {job.manager && job.manager !== me.name ? ` · run by ${job.manager}` : ''}
                        </span>
                      ) : null}
                    </TeamLink>
                  </li>
                ))}
              </ul>
            ) : (
              <Empty title='Write your first job'>
                <p>
                  It takes about 10 minutes. The steps and the things to judge are already filled in,
                  and you change what doesn’t fit.
                </p>
              </Empty>
            )}
          </Section>
        ) : null}

        <div>
          {cards.length ? (
            <Section title='Scorecards you owe'>
              <ul>
                {cards.map((c) => (
                  <li key={c.id} className='border-t border-line py-3 first:border-t-0'>
                    <TeamLink to={`/people/${c.candidateId}`} className='group no-underline'>
                      <span className='poster block text-3xl group-hover:underline'>{c.name}</span>
                      <span className='text-pencil'>
                        {c.stageName}, {c.jobTitle}
                        {c.cardsIn ? `. ${count(c.cardsIn, 'other has', 'others have')} finished.` : ''}
                      </span>
                    </TeamLink>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
          {boss && waiting.length ? (
            <Section title='Longest without an answer'>
              <ul>
                {waiting.map((p) => (
                  <li
                    key={p.id}
                    className='flex items-center gap-4 border-t border-line py-2.5 first:border-t-0'
                  >
                    <span
                      className={`poster w-9 text-right text-3xl tabular-nums ${p.over ? 'text-red' : ''}`}
                      title='days'
                    >
                      {p.days}
                      <span className='sr-only'> days</span>
                    </span>
                    <TeamLink to={`/people/${p.candidateId}`} className='min-w-0 flex-1 no-underline hover:underline'>
                      <b>{p.name}</b>
                      <span className='block truncate text-[0.9375rem] text-pencil'>
                        {p.stageName}, {p.jobTitle}
                      </span>
                    </TeamLink>
                    <Button size='sm' look={p.over ? 'red' : 'line'} onClick={() => setAnswering(p)}>
                      Answer<span className='sr-only'> {p.name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </Section>
          ) : null}
          <Section
            title='Next interviews'
            side={
              <TeamLink to='/interviews' className='underline'>
                All interviews
              </TeamLink>
            }
          >
            {next.length ? (
              <ul>
                {next.map((i) => (
                  <li key={i.id} className='border-t border-line py-2.5 first:border-t-0'>
                    <TeamLink to={`/people/${i.candidateId}`} className='no-underline hover:underline'>
                      <b>{i.name}</b>, {i.stageName}
                    </TeamLink>
                    <span className='block text-[0.9375rem] text-pencil'>
                      {showDay(i.startsAt!, me.timezone)}, {showTime(i.startsAt!, me.timezone)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className='text-pencil'>Nothing on the calendar.</p>
            )}
          </Section>
        </div>
      </div>
      <NextStep person={answering} onClose={() => setAnswering(null)} />
    </Page>
  );
}
