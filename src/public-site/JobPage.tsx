import { Link } from '@tanstack/react-router';
import { Button } from '~/components/ui/button';
import type { PublicJob } from '~/core/public';
import { count } from '~/core/text';
import { showDate } from '~/core/time';
import { Footer } from './Footer';
import { Words } from './Words';

const kinds = {
  FULL_TIME: 'Full time',
  PART_TIME: 'Part time',
  CONTRACTOR: 'Contract',
  TEMPORARY: 'For a limited time'
};

export function JobPage({ job, sample, from }: { job: PublicJob; sample: boolean; from?: string }) {
  const open = job.status === 'open';
  const params = { company: job.companySlug, job: job.slug };
  const applyLink = (
    <Button asChild size='lg'>
      <Link to='/careers/$company/$job/apply' params={params} search={from ? { from } : {}}>
        Apply for this job
      </Link>
    </Button>
  );
  const facts = [
    ['Where', job.place],
    ['Hours', job.hours],
    ['Kind', kinds[job.employment]],
    ['Online since', showDate(job.publishedAt, job.timezone)]
  ];
  return (
    <>
      <main className='pb-20'>
        <header className={open ? 'bg-green text-wall' : 'bg-ink text-wall'}>
          <div className='mx-auto max-w-[90rem] px-5 pt-5 pb-10 sm:px-10 sm:pt-7 sm:pb-14'>
            <Link
              to='/careers/$company'
              params={{ company: job.companySlug }}
              className='poster text-3xl no-underline hover:underline'
            >
              {job.companyName}
            </Link>
            <h1 className='mt-[9vh] max-w-[10em] text-[clamp(4.5rem,13vw,12.5rem)] leading-[0.93] [overflow-wrap:anywhere]'>
              {job.title}
            </h1>
            <p className='mt-6 max-w-3xl text-[clamp(1.2rem,1.9vw,1.6rem)] leading-snug'>
              {open
                ? job.summary
                : job.status === 'filled'
                  ? 'This job is filled. We found someone, and everyone who applied has had an answer. The page stays up so you can see how we work.'
                  : 'This job is closed, and everyone who applied has had an answer.'}
            </p>
          </div>
        </header>

        <div className='mx-auto grid max-w-[90rem] gap-x-14 px-5 sm:px-10 lg:grid-cols-[minmax(0,1fr)_23rem]'>
          <div className='order-2 max-w-[44rem] pt-12 text-lg leading-relaxed lg:order-1 lg:pt-16'>
            <h2 className='text-5xl'>The work</h2>
            <Words className='mt-4'>{job.work}</Words>
            <h2 className='mt-14 text-5xl'>Your first month</h2>
            <Words className='mt-4'>{job.firstMonth}</Words>
            {job.looking ? (
              <>
                <h2 className='mt-14 text-5xl'>Who we’re looking for</h2>
                <Words className='mt-4'>{job.looking}</Words>
              </>
            ) : null}
            <h2 className='mt-14 text-5xl'>How it goes, step by step</h2>
            <ol className='mt-5 border-b-[1.5px] border-ink'>
              {job.steps.map((step, i) => (
                <li
                  key={step.name}
                  className='grid gap-x-6 border-t-[1.5px] border-ink py-4 sm:grid-cols-[14rem_1fr]'
                >
                  <div>
                    <h3 className='text-3xl'>{i === 0 ? 'You write to us' : step.name}</h3>
                    {step.length ? <p className='text-base text-pencil'>{step.length}</p> : null}
                  </div>
                  <p className='text-[1.0625rem]'>{step.blurb}</p>
                </li>
              ))}
            </ol>
            <p className='mt-5'>
              At every step, you hear from us within {count(job.answerDays, 'day')}.
            </p>
            {open ? <div className='mt-10'>{applyLink}</div> : null}
          </div>

          <aside className='order-1 pt-8 lg:order-2 lg:pt-16'>
            <div className='lg:sticky lg:top-8'>
              <p className='poster text-[2.75rem]'>{job.pay ?? 'About the pay'}</p>
              {job.pay ? null : <p className='mt-2'>{job.noPayReason}</p>}
              <dl className='mt-5 border-t-[1.5px] border-ink'>
                {facts.map(([name, value]) => (
                  <div key={name} className='border-b border-line py-2.5'>
                    <dt className='text-[0.9375rem] text-pencil'>{name}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
              {open ? (
                <div className='mt-6'>
                  {applyLink}
                  <p className='mt-3 text-[0.9375rem] text-pencil'>
                    Takes about 3 minutes. No account, and you don’t have to retype your resume.
                  </p>
                </div>
              ) : (
                <p className='mt-6'>
                  <Link
                    to='/careers/$company'
                    params={{ company: job.companySlug }}
                    className='font-bold underline'
                  >
                    See the jobs that are open
                  </Link>
                </p>
              )}
            </div>
          </aside>
        </div>
      </main>
      <Footer
        company={job.companyName}
        note={sample ? 'A fictional company. This job is sample data.' : undefined}
      />
    </>
  );
}
