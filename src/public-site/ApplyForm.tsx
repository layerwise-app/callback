import { useEffect, useRef, useState } from 'react';
import { Button } from '~/components/ui/button';
import { Field, Input, Problem, Textarea } from '~/components/ui/form';
import { config } from '~/config';
import type { ApplyErrors, ApplyResult, PublicJob } from '~/core/public';
import { count } from '~/core/text';
import { getDemo } from '~/demo';
import { drop, load, save } from '~/demo/store';

type Draft = {
  name: string;
  email: string;
  lines: string;
  answers: Record<string, string>;
  file: File | null;
};
const empty: Draft = { name: '', email: '', lines: '', answers: {}, file: null };

/**
 * A plain HTML form that also works without JavaScript. With it, the form
 * keeps a copy in this browser while someone types, and shows what's missing
 * next to the field.
 */
export function ApplyForm({ job, sample, from }: { job: PublicJob; sample: boolean; from: string }) {
  const key = `apply:${job.companySlug}/${job.slug}`;
  const [draft, setDraft] = useState<Draft>(empty);
  const [restored, setRestored] = useState(false);
  const [errors, setErrors] = useState<ApplyErrors>({});
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<Extract<ApplyResult, { ok: true }> | null>(null);
  const form = useRef<HTMLFormElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const ready = useRef(false);

  useEffect(() => {
    load<Draft>(key)
      .then((kept) => {
        if (!kept) return;
        // Anything typed before the page woke up wins over the older copy.
        setDraft((now) => ({
          name: now.name || kept.name,
          email: now.email || kept.email,
          lines: now.lines || kept.lines,
          answers: { ...kept.answers, ...now.answers },
          file: now.file ?? kept.file
        }));
        setRestored(true);
      })
      .catch(() => undefined)
      .finally(() => (ready.current = true));
    // Typed before the page was ready: the fields know it, React doesn't.
    const data = form.current ? new FormData(form.current) : null;
    if (data) {
      const text = (name: string) => String(data.get(name) ?? '');
      const answers = Object.fromEntries(
        job.questions.map((q) => [q.id, text(`q-${q.id}`)]).filter(([, v]) => v)
      );
      const file = data.get('resume');
      setDraft((now) => ({
        name: text('name') || now.name,
        email: text('email') || now.email,
        lines: text('lines') || now.lines,
        answers: { ...now.answers, ...answers },
        file: file instanceof File && file.size ? file : now.file
      }));
    }
  }, [key, job.questions]);

  useEffect(() => {
    if (!ready.current || done) return;
    const timer = setTimeout(() => void save(key, draft).catch(() => undefined), 400);
    return () => clearTimeout(timer);
  }, [draft, key, done]);

  const set = (change: Partial<Draft>) => setDraft((now) => ({ ...now, ...change }));

  async function send() {
    setBusy(true);
    setProblem('');
    try {
      let result: ApplyResult | { ok: false; errors: ApplyErrors; message: string };
      if (sample) {
        const demo = await getDemo();
        result = await demo.apply({
          companySlug: job.companySlug,
          jobSlug: job.slug,
          name: draft.name,
          email: draft.email,
          lines: draft.lines,
          answers: draft.answers,
          source: from,
          resume: draft.file
            ? { bytes: new Uint8Array(await draft.file.arrayBuffer()), name: draft.file.name }
            : null
        });
      } else {
        const body = new FormData(form.current!);
        body.delete('resume');
        if (draft.file) body.set('resume', draft.file);
        const response = await fetch(form.current!.action, {
          method: 'POST',
          body,
          headers: { accept: 'application/json' }
        });
        result = await response.json();
      }
      if (result.ok) {
        await drop([key]).catch(() => undefined);
        setDone(result);
        window.scrollTo({ top: 0 });
        return;
      }
      setErrors(result.errors ?? {});
      setProblem(result.message);
      const first = Object.keys(result.errors ?? {})[0];
      if (first)
        setTimeout(() => form.current?.querySelector<HTMLElement>('[aria-invalid]')?.focus());
    } catch (error) {
      setProblem(
        error instanceof Error && error.name === 'AppError'
          ? error.message
          : 'This didn’t go through. What you wrote is saved in this browser, so you can send it again.'
      );
    } finally {
      setBusy(false);
    }
  }

  if (done) return <Sent result={done} job={job} email={draft.email} sample={sample} />;

  return (
    <form
      ref={form}
      method='post'
      encType='multipart/form-data'
      action={`/careers/${job.companySlug}/${job.slug}/apply`}
      className='flex flex-col gap-7'
      onSubmit={(event) => {
        event.preventDefault();
        void send();
      }}
    >
      {restored && (draft.name || draft.lines || draft.file) ? (
        <p className='bg-board px-4 py-3'>
          We kept what you wrote here last time. Only this browser has it.
        </p>
      ) : null}
      <input type='hidden' name='from' value={from} />
      <div aria-hidden='true' className='absolute -left-[999rem]'>
        <label>
          Leave this empty
          <input name='website' tabIndex={-1} autoComplete='off' />
        </label>
      </div>
      <Field label='Your name' error={errors.name}>
        {(p) => (
          <Input
            {...p}
            name='name'
            autoComplete='name'
            required
            minLength={2}
            maxLength={120}
            value={draft.name}
            onChange={(e) => set({ name: e.target.value })}
          />
        )}
      </Field>
      <Field label='Email' hint='Your answer goes here.' error={errors.email}>
        {(p) => (
          <Input
            {...p}
            name='email'
            type='email'
            autoComplete='email'
            inputMode='email'
            required
            maxLength={200}
            value={draft.email}
            onChange={(e) => set({ email: e.target.value })}
          />
        )}
      </Field>

      <fieldset className='flex flex-col gap-5 border-y-[1.5px] border-ink py-6'>
        <legend className='float-left mb-1 w-full'>
          <span className='font-bold'>Your work so far</span>
          <span className='block text-[0.9375rem] text-pencil'>
            A resume, or a few lines. 1 of the 2 is enough.
          </span>
        </legend>
        <Field
          label='Resume'
          hint={`A PDF, up to ${config.limits.resumeMegabytes} MB. We won’t ask you to type it again.`}
          error={errors.resume}
          className='clear-both'
        >
          {(p) => (
            <>
              <input
                {...p}
                ref={picker}
                name='resume'
                type='file'
                accept='application/pdf,.pdf'
                className='field file:mr-4 file:border-0 file:bg-green file:px-3 file:py-1.5 file:font-bold file:text-wall'
                onChange={(e) => {
                  const file = e.target.files?.[0] ?? null;
                  if (file && file.size > config.limits.resumeMegabytes * 1024 * 1024)
                    setErrors((now) => ({
                      ...now,
                      resume: `This file is larger than ${config.limits.resumeMegabytes} MB. Try a smaller PDF, or write a few lines.`
                    }));
                  else setErrors((now) => ({ ...now, resume: '' }));
                  set({ file });
                }}
              />
              {draft.file ? (
                <p className='text-[0.9375rem]'>
                  Ready to send: <b className='[overflow-wrap:anywhere]'>{draft.file.name}</b>{' '}
                  <button
                    type='button'
                    className='underline'
                    onClick={() => {
                      set({ file: null });
                      if (picker.current) picker.current.value = '';
                    }}
                  >
                    Remove it
                  </button>
                </p>
              ) : null}
            </>
          )}
        </Field>
        <Field label='Or a few lines' hint='What have you done, and what are you good at?'>
          {(p) => (
            <Textarea
              {...p}
              name='lines'
              maxLength={5000}
              value={draft.lines}
              onChange={(e) => set({ lines: e.target.value })}
            />
          )}
        </Field>
      </fieldset>

      {job.questions.map((q) => {
        const name = `q-${q.id}`;
        const value = draft.answers[q.id] ?? '';
        const answer = (next: string) => set({ answers: { ...draft.answers, [q.id]: next } });
        if (q.kind === 'yesno')
          return (
            <fieldset key={q.id}>
              <legend className='font-bold'>
                {q.label}
                {q.required ? '' : ' (optional)'}
              </legend>
              <div className='mt-2 flex gap-8'>
                {['Yes', 'No'].map((option) => (
                  <label key={option} className='flex min-h-11 items-center gap-2.5'>
                    <input
                      type='radio'
                      name={name}
                      value={option}
                      required={q.required}
                      checked={value === option}
                      onChange={() => answer(option)}
                      aria-invalid={errors[name] ? true : undefined}
                    />
                    {option}
                  </label>
                ))}
              </div>
              {errors[name] ? <p className='font-bold text-red'>{errors[name]}</p> : null}
            </fieldset>
          );
        const Control = q.kind === 'long' ? Textarea : Input;
        return (
          <Field
            key={q.id}
            label={q.required ? q.label : `${q.label} (optional)`}
            error={errors[name]}
          >
            {(p) => (
              <Control
                {...p}
                name={name}
                required={q.required}
                maxLength={3000}
                value={value}
                onChange={(e: { target: { value: string } }) => answer(e.target.value)}
              />
            )}
          </Field>
        );
      })}

      <Problem>{problem}</Problem>
      <div>
        <Button type='submit' size='lg' disabled={busy} className='w-full sm:w-auto'>
          {busy ? 'Sending…' : 'Send application'}
        </Button>
        <p className='mt-3 text-[0.9375rem] text-pencil'>
          {sample
            ? 'This is a sample job. Your application stays in this browser and shows up on the demo board.'
            : `Only the people who hire at ${job.companyName} read this. You can withdraw at any time, and they can delete everything about you.`}
        </p>
      </div>
    </form>
  );
}

export function Sent({
  result,
  job,
  email,
  sample
}: {
  result: { emailed: boolean; link: string | null; again: boolean };
  job: PublicJob;
  email?: string;
  sample: boolean;
}) {
  return (
    <div role='status'>
      <h2 className='text-6xl sm:text-7xl'>
        {result.again ? 'We updated your application.' : 'It’s on the board.'}
      </h2>
      <div className='mt-5 space-y-4 text-lg'>
        <p>
          {result.again
            ? 'You applied for this job before, so we added what you just sent to it.'
            : `A person at ${job.companyName} will read what you wrote. You’ll hear within ${count(job.answerDays, 'day')}.`}
        </p>
        {result.link ? (
          <>
            {sample ? null : (
              <p>
                Your application is saved, but our email to you didn’t go out. This is your private
                link. Please copy it now, because it’s the only way back.
              </p>
            )}
            <p>
              <Button asChild size='lg'>
                <a href={result.link}>Open your private page</a>
              </Button>
            </p>
          </>
        ) : result.emailed ? (
          <p>
            We sent the link to your private page to {email ? <b>{email}</b> : 'your email address'}.
            It shows where you are, what comes next, and who you’ll meet.
          </p>
        ) : (
          <p>
            {sample
              ? 'Your private page has the change.'
              : 'It’s saved. The email to you didn’t go out, so please use the link from an earlier email.'}
          </p>
        )}
        {sample ? (
          <p>
            <a href={`/demo/jobs/${job.id}`} className='font-bold underline'>
              See it on the demo board
            </a>
          </p>
        ) : null}
      </div>
    </div>
  );
}
