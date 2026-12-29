import { useEffect, useMemo, useRef, useState } from 'react';
import { useBlocker } from '@tanstack/react-router';
import { Button } from '~/components/ui/button';
import { Dialog } from '~/components/ui/dialog';
import { Check, Field, Input, Problem, Select, Textarea } from '~/components/ui/form';
import { config } from '~/config';
import { missing } from '~/core/job-ready';
import type { JobInput } from '~/core/team/jobs';
import type { Output } from '~/core/team';
import { newJob } from './job-draft';
import { TeamLink, useGo, useMe, useOp, usePublicLink, useRun } from './client';
import { Broken, Loading, Page } from './parts';

type Loaded = Output<'job.get'>;
const { criteriaMin, criteriaMax, questionsPerJob } = config.limits;

const fromLoaded = ({ job, stages, questions }: Loaded): JobInput => ({
  id: job.id,
  title: job.title,
  summary: job.summary,
  work: job.work,
  firstMonth: job.firstMonth,
  looking: job.looking,
  city: job.city,
  region: job.region,
  country: job.country,
  workplace: job.workplace,
  hours: job.hours,
  employment: job.employment,
  payFrom: job.payFrom,
  payTo: job.payTo,
  payUnit: job.payUnit,
  noPayReason: job.noPayReason,
  managerId: job.managerId,
  firstLook: job.firstLook,
  stages: stages.map(({ id, name, kind, length, blurb, criteria }) => ({ id, name, kind, length, blurb, criteria })),
  questions: questions.map(({ id, label, kind, required, aboutPay }) => ({ id, label, kind, required, aboutPay }))
});

const swap = <T,>(items: T[], a: number, b: number) => {
  const next = [...items];
  [next[a], next[b]] = [next[b]!, next[a]!];
  return next;
};

const Part = ({ title, about, children }: { title: string; about?: string; children: React.ReactNode }) => (
  <section className='border-t-[1.5px] border-ink pt-5 pb-10'>
    <h2 className='text-4xl'>{title}</h2>
    {about ? <p className='mt-1 text-pencil'>{about}</p> : null}
    <div className='mt-5 flex flex-col gap-5'>{children}</div>
  </section>
);

function Editor({ loaded }: { loaded: Loaded | null }) {
  const { me, team, company } = useMe();
  const settings = useOp('company.get', undefined);
  const go = useGo();
  const publicLink = usePublicLink();
  const { run, busy, problem, setProblem } = useRun();
  const [job, setJob] = useState<JobInput>(() => (loaded ? fromLoaded(loaded) : newJob(me.id, '', '', 'US')));
  const [clean, setClean] = useState(() => JSON.stringify(job));
  const [removing, setRemoving] = useState(false);
  const placed = useRef(Boolean(loaded));
  useEffect(() => {
    const home = settings.data?.company;
    if (placed.current || !home) return;
    placed.current = true;
    const place = { city: home.city, region: home.region, country: home.country };
    setJob((j) => ({ ...j, ...place }));
    setClean((c) => JSON.stringify({ ...JSON.parse(c), ...place }));
  }, [settings.data]);
  const dirty = JSON.stringify(job) !== clean;
  const leaving = useRef(false);
  const blocker = useBlocker({
    shouldBlockFn: () => dirty && !leaving.current,
    enableBeforeUnload: () => dirty && !leaving.current,
    withResolver: true
  });
  const set = <K extends keyof JobInput>(key: K, value: JobInput[K]) => {
    setProblem('');
    setJob((j) => ({ ...j, [key]: value }));
  };
  const stage = (n: number, change: Partial<JobInput['stages'][number]>) =>
    set('stages', job.stages.map((s, i) => (i === n ? { ...s, ...change } : s)));
  const question = (n: number, change: Partial<JobInput['questions'][number]>) =>
    set('questions', job.questions.map((q, i) => (i === n ? { ...q, ...change } : q)));
  const todo = useMemo(() => {
    const list = missing({ ...job, title: job.title.trim(), noPayReason: job.noPayReason.trim() });
    return job.title.trim().length > 1 ? list : ['Give the job a title.', ...list];
  }, [job]);
  const status = loaded?.job.status ?? 'draft';
  const link = loaded && status !== 'draft' ? publicLink(loaded.job) : null;

  const save = async () => {
    const out = await run('job.save', job, { quiet: true, done: status === 'open' ? 'Saved. The page shows it now.' : 'Saved.' });
    if (!out) return null;
    leaving.current = true;
    setClean(JSON.stringify(job));
    return out;
  };
  const publish = async () => {
    const saved = await save();
    if (!saved) return;
    const out = await run('job.publish', { jobId: saved.jobId }, { quiet: true, done: 'The job is online. Copy its link and share it.' });
    if (out) go(`/jobs/${saved.jobId}`);
    else if (!loaded) go(`/jobs/${saved.jobId}/edit`);
  };
  const money = (value: string) => {
    const n = Math.round(Number(value.replace(/[^\d.]/g, '')));
    return n > 0 ? n : null;
  };

  return (
    <Page>
      <p>
        <TeamLink to={loaded ? `/jobs/${loaded.job.id}` : ''} className='inline-flex min-h-9 items-center underline'>
          {loaded ? 'Back to the board' : 'All jobs'}
        </TeamLink>
      </p>
      <h1 className='mt-2 text-[clamp(3rem,6.4vw,6rem)] [overflow-wrap:anywhere]'>{job.title || 'A new job'}</h1>
      <form
        className='mt-8 grid gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,46rem)_minmax(0,20rem)]'
        onSubmit={async (e) => {
          e.preventDefault();
          const out = await save();
          if (out && !loaded) go(`/jobs/${out.jobId}/edit`);
          leaving.current = false;
        }}
      >
        <div>
          <Part title='The job'>
            <Field label='Title' hint='What people would type into a search. No ninjas.'>
              {(p) => <Input {...p} value={job.title} maxLength={90} required onChange={(e) => set('title', e.target.value)} />}
            </Field>
            <Field label='In 1 or 2 sentences' hint='This is what people read first on your careers page.'>
              {(p) => <Textarea {...p} rows={2} className='min-h-18' value={job.summary} maxLength={400} onChange={(e) => set('summary', e.target.value)} />}
            </Field>
            <Field label='The work' hint='A normal day, in your own words. An empty line starts a new paragraph.'>
              {(p) => <Textarea {...p} rows={7} value={job.work} onChange={(e) => set('work', e.target.value)} />}
            </Field>
            <Field label='The first month' hint='Who shows them around, and what they’ll have done by the end of it.'>
              {(p) => <Textarea {...p} rows={5} value={job.firstMonth} onChange={(e) => set('firstMonth', e.target.value)} />}
            </Field>
            <Field label='Who would like it here' hint='Only what the work really needs.'>
              {(p) => <Textarea {...p} rows={5} value={job.looking} onChange={(e) => set('looking', e.target.value)} />}
            </Field>
          </Part>

          <Part title='Place, hours, and pay'>
            <div className='grid gap-5 sm:grid-cols-2'>
              <Field label='Where'>
                {(p) => (
                  <Select {...p} value={job.workplace} onChange={(e) => set('workplace', e.target.value as JobInput['workplace'])}>
                    <option value='site'>At our place</option>
                    <option value='hybrid'>Some days at home</option>
                    <option value='remote'>From home</option>
                  </Select>
                )}
              </Field>
              <Field label='Kind of job'>
                {(p) => (
                  <Select {...p} value={job.employment} onChange={(e) => set('employment', e.target.value as JobInput['employment'])}>
                    <option value='FULL_TIME'>Full time</option>
                    <option value='PART_TIME'>Part time</option>
                    <option value='TEMPORARY'>For a while</option>
                    <option value='CONTRACTOR'>Contract</option>
                  </Select>
                )}
              </Field>
              <Field label='City'>
                {(p) => <Input {...p} value={job.city} maxLength={80} onChange={(e) => set('city', e.target.value)} />}
              </Field>
              <div className='grid grid-cols-[1fr_6rem] gap-4'>
                <Field label='State or region'>
                  {(p) => <Input {...p} value={job.region} maxLength={80} onChange={(e) => set('region', e.target.value)} />}
                </Field>
                <Field label='Country'>
                  {(p) => <Input {...p} value={job.country} maxLength={2} className='uppercase' onChange={(e) => set('country', e.target.value)} />}
                </Field>
              </div>
            </div>
            <Field label='Hours' hint='For example: Monday to Thursday, 7 AM to 5 PM'>
              {(p) => <Input {...p} value={job.hours} maxLength={120} onChange={(e) => set('hours', e.target.value)} />}
            </Field>
            <div className='grid grid-cols-2 gap-5 sm:grid-cols-3'>
              <Field label='Pay from ($)'>
                {(p) => <Input {...p} inputMode='numeric' value={job.payFrom ?? ''} onChange={(e) => set('payFrom', money(e.target.value))} />}
              </Field>
              <Field label='Pay to ($)'>
                {(p) => <Input {...p} inputMode='numeric' value={job.payTo ?? ''} onChange={(e) => set('payTo', money(e.target.value))} />}
              </Field>
              <Field label='Per' className='max-sm:col-span-2'>
                {(p) => (
                  <Select {...p} value={job.payUnit} onChange={(e) => set('payUnit', e.target.value as JobInput['payUnit'])}>
                    <option value='HOUR'>Hour</option>
                    <option value='YEAR'>Year</option>
                  </Select>
                )}
              </Field>
            </div>
            {job.payFrom === null ? (
              <Field label='Why is there no pay range?' hint='Without one, the job can’t go online until you write this. Candidates read it word for word.'>
                {(p) => <Input {...p} value={job.noPayReason} maxLength={300} onChange={(e) => set('noPayReason', e.target.value)} />}
              </Field>
            ) : null}
          </Part>

          <Part title='The steps' about='Candidates see the steps, how long each one takes, and what happens. Only your team sees what you judge.'>
            <ol className='flex flex-col gap-6'>
              {job.stages.map((s, n) => {
                const locked = loaded?.stages.find((x) => x.id === s.id)?.locked ?? false;
                const judged = s.kind === 'review' || s.kind === 'interview';
                return (
                  <li key={s.id ?? `new-${n}`} className='bg-board p-4 sm:p-5'>
                    <div className='mb-4 flex items-baseline justify-between gap-4'>
                      <h3 className='text-3xl'>
                        {n + 1}. {s.name || 'New step'}
                      </h3>
                      <span className='flex flex-wrap justify-end gap-x-4 text-[0.9375rem]'>
                        {n > 1 ? (
                          <button type='button' className='min-h-9 underline' onClick={() => set('stages', swap(job.stages, n, n - 1))}>
                            Earlier
                          </button>
                        ) : null}
                        {n > 0 && n < job.stages.length - 1 ? (
                          <button type='button' className='min-h-9 underline' onClick={() => set('stages', swap(job.stages, n, n + 1))}>
                            Later
                          </button>
                        ) : null}
                        {n > 0 && job.stages.length > 2 && !locked ? (
                          <button type='button' className='min-h-9 text-red underline' onClick={() => set('stages', job.stages.filter((_, i) => i !== n))}>
                            Remove
                          </button>
                        ) : null}
                      </span>
                    </div>
                    <div className='grid gap-4 sm:grid-cols-2'>
                      <Field label='Name'>
                        {(p) => <Input {...p} value={s.name} maxLength={40} onChange={(e) => stage(n, { name: e.target.value })} />}
                      </Field>
                      {n > 0 ? (
                        <>
                          <Field label='How long it takes'>
                            {(p) => <Input {...p} value={s.length} maxLength={40} placeholder='45 minutes' onChange={(e) => stage(n, { length: e.target.value })} />}
                          </Field>
                          <Field label='Kind'>
                            {(p) => (
                              <Select {...p} value={s.kind} disabled={locked} onChange={(e) => stage(n, { kind: e.target.value as 'review' })}>
                                <option value='interview'>We meet</option>
                                <option value='review'>We look at their work</option>
                                <option value='offer'>The offer</option>
                              </Select>
                            )}
                          </Field>
                        </>
                      ) : null}
                      <Field label='What happens, for the candidate' className='sm:col-span-2'>
                        {(p) => <Input {...p} value={s.blurb} maxLength={300} onChange={(e) => stage(n, { blurb: e.target.value })} />}
                      </Field>
                    </div>
                    {judged ? (
                      <fieldset className='mt-5' disabled={locked}>
                        <legend className='font-bold'>
                          What you judge, {criteriaMin} to {criteriaMax} things
                        </legend>
                        {locked ? (
                          <p className='text-[0.9375rem] text-pencil'>Someone was already asked to judge this step, so these stay as they are.</p>
                        ) : null}
                        <ul className='mt-2 flex flex-col gap-2.5'>
                          {s.criteria.map((c, i) => {
                            const change = (next: Partial<typeof c>) =>
                              stage(n, { criteria: s.criteria.map((x, k) => (k === i ? { ...x, ...next } : x)) });
                            return (
                              <li key={c.id} className='grid gap-2 sm:grid-cols-[13rem_1fr_auto]'>
                                <Input aria-label={`Thing ${i + 1}`} placeholder='Name it' maxLength={60} value={c.label} onChange={(e) => change({ label: e.target.value })} />
                                <Input aria-label={`What to look for in thing ${i + 1}`} placeholder='What to look for' maxLength={200} value={c.hint} onChange={(e) => change({ hint: e.target.value })} />
                                {locked ? null : (
                                  <button type='button' className='min-h-11 px-1 text-left text-[0.9375rem] underline' onClick={() => stage(n, { criteria: s.criteria.filter((_, k) => k !== i) })}>
                                    Remove<span className='sr-only'> {c.label}</span>
                                  </button>
                                )}
                              </li>
                            );
                          })}
                        </ul>
                        {!locked && s.criteria.length < criteriaMax ? (
                          <Button look='text' size='sm' className='mt-1' onClick={() => stage(n, { criteria: [...s.criteria, { id: crypto.randomUUID(), label: '', hint: '' }] })}>
                            Add a thing to judge
                          </Button>
                        ) : null}
                      </fieldset>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            {job.stages.length < 8 ? (
              <Button
                look='line'
                className='self-start'
                onClick={() => {
                  const step = { id: null, name: '', kind: 'interview' as const, length: '', blurb: '', criteria: Array.from({ length: criteriaMin }, () => ({ id: crypto.randomUUID(), label: '', hint: '' })) };
                  const last = job.stages.at(-1);
                  set('stages', last?.kind === 'offer' ? [...job.stages.slice(0, -1), step, last] : [...job.stages, step]);
                }}
              >
                Add a step
              </Button>
            ) : null}
          </Part>

          <Part title='Questions' about={`Up to ${questionsPerJob}. The form already asks for a name, an email address, and a resume or a few lines.`}>
            {job.questions.map((q, n) => (
              <div key={q.id ?? `new-${n}`} className='bg-board p-4 sm:p-5'>
                <Field label={`Question ${n + 1}`}>
                  {(p) => <Input {...p} value={q.label} maxLength={200} onChange={(e) => question(n, { label: e.target.value })} />}
                </Field>
                <div className='mt-3 flex flex-wrap items-center gap-x-6 gap-y-2'>
                  <Select aria-label='Kind of answer' value={q.kind} className='w-auto' onChange={(e) => question(n, { kind: e.target.value as 'long' })}>
                    <option value='long'>A few sentences</option>
                    <option value='short'>A few words</option>
                    <option value='yesno'>Yes or no</option>
                  </Select>
                  <Check checked={q.required} onChange={(e) => question(n, { required: e.target.checked })}>
                    Has to be answered
                  </Check>
                  <Check checked={q.aboutPay} onChange={(e) => question(n, { aboutPay: e.target.checked })}>
                    About pay, so interviewers don’t see it
                  </Check>
                  <button type='button' className='min-h-9 underline' onClick={() => set('questions', job.questions.filter((_, i) => i !== n))}>
                    Remove
                  </button>
                </div>
              </div>
            ))}
            {job.questions.length < questionsPerJob ? (
              <Button look='line' className='self-start' onClick={() => set('questions', [...job.questions, { id: null, label: '', kind: 'long', required: false, aboutPay: false }])}>
                Add a question
              </Button>
            ) : null}
          </Part>

          <Part title='Inside your team'>
            <Field label='Who runs this job' hint='This person reads every application and is the candidates’ contact.'>
              {(p) => (
                <Select {...p} value={job.managerId ?? ''} disabled={me.role !== 'owner'} onChange={(e) => set('managerId', e.target.value || null)}>
                  <option value=''>Nobody yet</option>
                  {team
                    .filter((m) => m.role !== 'interviewer')
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.name}
                      </option>
                    ))}
                </Select>
              )}
            </Field>
            {config.parts.firstLook ? (
              <Check checked={job.firstLook} onChange={(e) => set('firstLook', e.target.checked)}>
                <b>First look without a name.</b> Names, schools, and addresses stay hidden in the first step, until you
                show them or move the person on.
              </Check>
            ) : null}
          </Part>
        </div>

        <aside className='lg:sticky lg:top-6 lg:self-start'>
          <h2 className='text-3xl'>
            {status === 'open' ? 'Online now' : todo.length ? 'Before it can go online' : 'Ready to go online'}
          </h2>
          {todo.length ? (
            <ul className='mt-2'>
              {todo.map((t) => (
                <li key={t} className='border-t border-line py-2 text-[0.9375rem]'>
                  {t}
                </li>
              ))}
            </ul>
          ) : (
            <p className='mt-2 text-pencil'>
              {status === 'open'
                ? 'People can read it and apply.'
                : status === 'draft'
                  ? 'It has everything candidates want to know.'
                  : 'It would take applications again.'}
            </p>
          )}
          <div className='mt-4 flex flex-wrap items-center gap-3'>
            {status !== 'open' ? (
              <Button disabled={busy || todo.length > 0} onClick={() => void publish()}>
                {status === 'draft' ? 'Put it online' : 'Open it again'}
              </Button>
            ) : null}
            <Button type='submit' look={status === 'open' ? 'solid' : 'line'} disabled={busy || (!dirty && Boolean(loaded))}>
              {status === 'open' ? 'Save changes' : 'Save the draft'}
            </Button>
          </div>
          <div className='mt-3'>
            <Problem>{problem}</Problem>
          </div>
          {link ? (
            <p className='mt-4'>
              <a href={link} className='underline'>
                See the job page
              </a>
            </p>
          ) : null}
          {loaded && status === 'draft' ? (
            <Button look='text' className='mt-3 text-red' onClick={() => setRemoving(true)}>
              Delete this draft
            </Button>
          ) : null}
          <p className='mt-4 text-[0.9375rem] text-pencil'>For {company.name}</p>
        </aside>
      </form>

      <Dialog open={removing} onClose={() => setRemoving(false)} title='Delete this draft?' about='Nobody applied to it, so nobody will miss it.'>
        <div className='flex gap-3'>
          <Button
            look='red'
            disabled={busy}
            onClick={async () => {
              if (await run('job.delete', { jobId: loaded!.job.id }, { done: 'The draft is deleted.' })) {
                leaving.current = true;
                go('');
              }
            }}
          >
            Delete it
          </Button>
          <Button look='line' onClick={() => setRemoving(false)}>
            Keep it
          </Button>
        </div>
      </Dialog>
      <Dialog
        open={blocker.status === 'blocked'}
        onClose={() => blocker.reset?.()}
        title='Leave without saving?'
        about='Your changes to this job aren’t saved yet.'
      >
        <div className='flex flex-wrap gap-3'>
          <Button onClick={() => blocker.reset?.()}>Stay here</Button>
          <Button look='line' onClick={() => blocker.proceed?.()}>
            Leave and lose them
          </Button>
        </div>
      </Dialog>
    </Page>
  );
}

export function JobPage({ jobId }: { jobId: string | null }) {
  const { me } = useMe();
  const found = useOp('job.get', { jobId: jobId ?? '' }, { enabled: jobId !== null });
  if (me.role === 'interviewer')
    return (
      <Page>
        <Broken error={Object.assign(new Error('Owners and hiring managers write jobs. Ask one of them if you need to change something here.'), { code: 'forbidden' })} retry={() => history.back()} />
      </Page>
    );
  if (jobId === null) return <Editor key='new' loaded={null} />;
  const data = found.data?.job.id === jobId ? found.data : undefined;
  if (!data)
    return (
      <Page>
        {found.error ? <Broken error={found.error} retry={() => void found.refetch()} /> : <Loading what='the job' />}
      </Page>
    );
  // A saved job gets new step ids, so the form starts over from what was saved.
  return <Editor key={`${jobId}${data.job.status}${data.stages.map((s) => s.id).join()}${data.questions.map((q) => q.id).join()}`} loaded={data} />;
}
