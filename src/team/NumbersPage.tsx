import { Select } from '~/components/ui/form';
import { count } from '~/core/text';
import { useAddress, useOp } from './client';
import { Broken, Empty, Loading, Page, Section } from './parts';

const Bar = ({ part }: { part: number }) => (
  <span className='block h-3 w-full bg-board' aria-hidden='true'>
    <span className='block h-full bg-green' style={{ width: `${Math.max(part * 100, part ? 2 : 0)}%` }} />
  </span>
);

export function NumbersPage() {
  const { get, set } = useAddress();
  const found = useOp('numbers.get', { jobId: get('job') || null });
  const n = found.data;
  if (!n)
    return (
      <Page>
        {found.error ? <Broken error={found.error} retry={() => void found.refetch()} /> : <Loading what='the numbers' />}
      </Page>
    );
  const longest = Math.max(1, ...n.stages.flatMap((j) => j.steps.map((s) => s.days ?? 0)));
  const most = Math.max(1, ...n.sources.map((s) => s.people));
  const jobs = n.stages.filter((j) => j.steps.some((s) => s.people || s.now));
  return (
    <Page>
      <div className='flex flex-wrap items-end justify-between gap-4'>
        <h1 className='max-w-[15em] text-[clamp(3rem,5.4vw,5rem)]'>
          {n.waiting
            ? `${count(n.waiting, 'person is', 'people are')} waiting${n.over ? `, ${n.over} of them too long` : ''}.`
            : 'Nobody is waiting.'}
        </h1>
        <Select aria-label='Job' value={get('job')} onChange={(e) => set({ job: e.target.value })} className='w-auto max-w-full py-2!'>
          <option value=''>All jobs</option>
          {n.jobs.map((j) => (
            <option key={j.id} value={j.id}>
              {j.title}
            </option>
          ))}
        </Select>
      </div>
      <p className='mt-3 mb-10 text-lg text-pencil'>
        {count(n.people, 'person', 'people')} applied, {n.active} still in progress.
        {n.waiting ? ` The longest wait is ${count(n.longest, 'day')}. You promised ${n.answerDays}.` : ''}
      </p>
      {!n.people ? (
        <Empty title='There’s nothing to count yet.'>
          <p>The numbers start with the first application.</p>
        </Empty>
      ) : (
        <div className='grid gap-x-16 lg:grid-cols-2'>
          <Section title='How long each step takes'>
            <p className='mb-5 text-pencil'>
              Half the people moved on faster than this, half slower. Only counts people who moved on.
            </p>
            {jobs.map((job) => (
              <table key={job.jobId} className='mb-8 w-full table-fixed text-left'>
                <caption className='poster mb-1 text-left text-2xl'>{job.title}</caption>
                <thead className='sr-only'>
                  <tr>
                    <th scope='col'>Step</th>
                    <th scope='col'>Length</th>
                    <th scope='col'>Days</th>
                  </tr>
                </thead>
                <tbody>
                  {job.steps.map((s) => (
                    <tr key={s.name} className='border-t border-line'>
                      <th scope='row' className='w-[34%] py-2 pr-3 font-normal'>
                        {s.name}
                      </th>
                      <td className='w-[26%] pr-4'>
                        <Bar part={(s.days ?? 0) / longest} />
                      </td>
                      <td className='py-2'>
                        {s.days === null ? (
                          <span className='text-pencil'>{s.now ? `${s.now} there now` : 'Nobody yet'}</span>
                        ) : (
                          <>
                            <b>{count(s.days, 'day')}</b>
                            <span className='text-pencil'>, from {count(s.people, 'person', 'people')}</span>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ))}
          </Section>
          <Section title='Where people come from'>
            <p className='mb-5 text-pencil'>What they told you when they applied. Based on {count(n.people, 'person', 'people')}.</p>
            <table className='w-full table-fixed text-left'>
              <thead className='sr-only'>
                <tr>
                  <th scope='col'>Source</th>
                  <th scope='col'>Share</th>
                  <th scope='col'>People</th>
                </tr>
              </thead>
              <tbody>
                {n.sources.map((s) => (
                  <tr key={s.name} className='border-t border-line'>
                    <th scope='row' className='w-[34%] py-2 pr-3 font-normal'>
                      {s.name || 'Didn’t say'}
                    </th>
                    <td className='w-[26%] pr-4'>
                      <Bar part={s.people / most} />
                    </td>
                    <td className='py-2'>
                      <b>{s.people}</b>
                      <span className='text-pencil'>
                        , {s.further} got further{s.hired ? `, ${s.hired} hired` : ''}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Section>
        </div>
      )}
    </Page>
  );
}
