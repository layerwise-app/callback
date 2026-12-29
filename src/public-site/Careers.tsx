import { Link } from '@tanstack/react-router';
import { Photo, srcSet } from '~/components/Photo';
import type { PublicCompany } from '~/core/public';
import { count } from '~/core/text';
import { Footer } from './Footer';
import { Words } from './Words';

type Job = PublicCompany['jobs'][number];

/** 1 job is 1 line on the wall: the name large, the facts beside it. */
const JobLine = ({ company, job }: { company: string; job: Job }) => (
  <li className='border-t-[1.5px] border-ink'>
    <Link
      to='/careers/$company/$job'
      params={{ company, job: job.slug }}
      className='group grid gap-x-10 gap-y-3 py-7 no-underline lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:py-9'
    >
      <h3 className='text-[clamp(3rem,6.4vw,6.25rem)] text-green decoration-[0.05em] underline-offset-[0.08em] group-hover:underline'>
        {job.title}
      </h3>
      <div className='max-w-lg self-end'>
        <p>{job.summary}</p>
        <p className='mt-2 text-pencil'>
          {job.place}. {job.hours}. {job.pay ? `${job.pay}.` : 'The page explains the pay.'}
        </p>
      </div>
    </Link>
  </li>
);

export function Careers({ company, sample }: { company: PublicCompany; sample: boolean }) {
  const open = company.jobs.filter((j) => j.status === 'open');
  const done = company.jobs.filter((j) => j.status !== 'open');
  const intro = company.intro.split(/\n{2,}/).filter(Boolean);
  const headline = company.headline || `Work at ${company.name}`;
  const jump = (
    <a href='#jobs' className='font-bold underline'>
      {open.length ? `${count(open.length, 'open job')}` : 'Jobs'}
    </a>
  );

  return (
    <>
      <main>
        {sample ? (
          <header className='relative overflow-hidden bg-[#eef0ec]'>
            <picture>
              <source media='(max-width: 767px)' srcSet={srcSet('canoe-in-mist-tall')} sizes='100vw' />
              <img
                src='/photos/canoe-in-mist-1600.webp'
                srcSet={srcSet('canoe-in-mist')}
                sizes='100vw'
                width={2400}
                height={1152}
                alt='A person in a plaid shirt paddles a dark wooden canoe across a misty lake, with a black dog sitting in the bow.'
                fetchPriority='high'
                className='mt-56 aspect-[1170/1342] w-full object-cover md:mt-0 md:aspect-auto md:h-[min(92svh,56rem)] md:min-h-[38rem] md:object-[100%_70%]'
              />
            </picture>
            <div className='absolute inset-x-0 top-0 mx-auto max-w-[90rem] px-5 pt-5 sm:px-10 sm:pt-7'>
              <div className='flex items-baseline justify-between gap-6'>
                <p className='poster text-3xl'>{company.name}</p>
                {jump}
              </div>
              <h1 className='mt-8 max-w-[7.2em] text-[clamp(4.25rem,10.4vw,10.5rem)] leading-[0.93] md:mt-[6vh]'>
                {headline}
              </h1>
            </div>
          </header>
        ) : (
          <header className='bg-green px-5 pt-5 pb-16 text-wall sm:px-10 sm:pt-7 sm:pb-24'>
            <div className='mx-auto max-w-[86rem]'>
              <div className='flex items-baseline justify-between gap-6'>
                <p className='poster text-3xl'>{company.name}</p>
                {jump}
              </div>
              <h1 className='mt-[14vh] max-w-[9em] text-[clamp(4.25rem,11vw,11rem)] leading-[0.93]'>
                {headline}
              </h1>
            </div>
          </header>
        )}

        {intro.length ? (
          <section className='mx-auto grid max-w-[90rem] gap-y-10 px-5 py-16 sm:px-10 md:grid-cols-12 md:gap-x-10 md:py-28'>
            <p className='text-[clamp(1.5rem,2.5vw,2.25rem)] leading-[1.28] md:col-span-8'>{intro[0]}</p>
            {sample ? (
              <Photo
                name='hands-on-plane'
                alt='Two hands push a steel jointer plane along the edge of a board, with fine shavings on the bench.'
                sizes='(min-width: 768px) 64vw, 100vw'
                className='-mx-5 w-[calc(100%+2.5rem)] max-w-none sm:-mx-10 sm:w-[calc(100%+5rem)] md:col-span-8 md:col-start-5 md:mr-[calc(50%-50vw)] md:ml-0 md:w-auto md:max-w-[calc(100%+4rem)]'
              />
            ) : null}
            {intro.length > 1 ? (
              <Words className='text-xl leading-relaxed md:col-span-6 md:col-start-2'>
                {intro.slice(1, 3).join('\n\n')}
              </Words>
            ) : null}
            {sample ? (
              <Photo
                name='block-plane'
                alt='A small black block plane rests on a workbench next to 3 curls of pale wood.'
                sizes='(min-width: 768px) 36vw, 100vw'
                className='md:col-span-5 md:col-start-8 md:-mt-16'
              />
            ) : null}
          </section>
        ) : null}

        <section id='jobs' className='mx-auto max-w-[90rem] scroll-mt-6 px-5 pb-10 sm:px-10'>
          <h2 className='mb-6 text-4xl'>
            {open.length ? `${count(open.length, 'open job')}` : 'No open jobs right now'}
          </h2>
          {open.length ? (
            <ul className='border-b-[1.5px] border-ink'>
              {open.map((job) => (
                <JobLine key={job.slug} company={company.slug} job={job} />
              ))}
            </ul>
          ) : (
            <p className='max-w-xl border-t-[1.5px] border-ink py-6 text-lg'>
              We only list a job when there is one. Please look in again in a few weeks.
            </p>
          )}
        </section>

        {sample ? (
          <section className='mx-auto grid max-w-[90rem] gap-x-10 gap-y-8 px-5 py-14 sm:px-10 md:grid-cols-12 md:py-24'>
            <Photo
              name='shavings-in-window-light'
              alt='A carpenter in an apron planes a block at a bench. A heap of shavings glows in the window light.'
              sizes='(min-width: 768px) 58vw, 100vw'
              className='md:col-span-7'
            />
            <Photo
              name='sanding-a-plank'
              alt='Seen from above, a person steadies a walnut plank on a low machine, with sawdust all over the floor.'
              sizes='(min-width: 768px) 38vw, 100vw'
              className='self-end md:col-span-5'
            />
          </section>
        ) : null}

        {intro.length > 3 ? (
          <section className='mx-auto grid max-w-[90rem] gap-x-10 px-5 pb-16 sm:px-10 md:grid-cols-12 md:pb-28'>
            <Words className='text-[clamp(1.35rem,2vw,1.75rem)] leading-[1.4] md:col-span-8 md:col-start-3'>
              {intro.slice(3).join('\n\n')}
            </Words>
          </section>
        ) : null}

        <section className={sample ? 'bg-[#383a36] text-wall' : 'border-t-[1.5px] border-ink'}>
          <div className={sample ? 'grid items-stretch md:grid-cols-2' : 'mx-auto max-w-[90rem]'}>
            <div className='px-5 py-14 sm:px-10 md:py-24 xl:pl-[max(2.5rem,calc(50vw-42.5rem))]'>
              <h2 className='text-[clamp(3rem,5.4vw,5.25rem)]'>What happens after you write to us</h2>
              <ol className='mt-8 max-w-xl space-y-5 text-lg'>
                <li>A person reads it. No software sorts, scores, or rejects you.</li>
                <li>
                  You get a private page that shows where you are, what comes next, and who you’ll
                  meet.
                </li>
                <li>
                  You hear from us within {count(company.answerDays, 'day')} at every step, also when
                  the answer is no.
                </li>
              </ol>
            </div>
            {sample ? (
              <Photo
                name='bow-over-dark-water'
                alt='The white wooden bow of a small boat, seen from above, over smooth dark water.'
                sizes='(min-width: 768px) 50vw, 100vw'
                className='h-full w-full object-cover'
              />
            ) : null}
          </div>
        </section>

        {done.length ? (
          <section className='mx-auto max-w-[90rem] px-5 py-14 sm:px-10 md:py-20'>
            <h2 className='text-4xl'>Not open anymore</h2>
            <ul className='mt-4'>
              {done.map((job) => (
                <li key={job.slug} className='py-1 text-lg'>
                  <Link
                    to='/careers/$company/$job'
                    params={{ company: company.slug, job: job.slug }}
                    className='underline'
                  >
                    {job.title}
                  </Link>{' '}
                  <span className='text-pencil'>
                    {job.status === 'filled' ? 'We found someone.' : 'Closed.'}
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {sample ? (
          <Photo
            name='boats-at-rest'
            alt='A row of small wooden boats lies still on a gray lake, with faint hills behind the mist.'
            sizes='100vw'
            className='max-h-[34rem] w-full object-cover object-[20%_78%]'
          />
        ) : null}
      </main>
      <Footer
        company={company.name}
        note={
          sample
            ? 'A fictional company. Everything on this page is sample data, and nobody here is really hiring.'
            : undefined
        }
      />
    </>
  );
}
