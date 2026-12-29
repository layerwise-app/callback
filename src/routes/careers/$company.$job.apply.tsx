import { createFileRoute, Link, notFound } from '@tanstack/react-router';
import { NotFound } from '~/components/NotFound';
import { config } from '~/config';
import { apply, type ApplyResult } from '~/core/public';
import { visitorKey } from '~/core/limits';
import { maxResumeBytes } from '~/core/pdf';
import { getJobPage } from '~/lib/public.functions';
import { ApplyForm } from '~/public-site/ApplyForm';
import { Footer } from '~/public-site/Footer';
import { company as sample } from '~/sample/company';
import { reply, serverCtx, statusOf, visitorAddress, visitorSecret } from '~/server/context';
import { fromHere, plainPage } from '~/server/plain-page';
import { seo } from '~/utils/seo';

/** The same form post answers a script with JSON and a plain browser with a page. */
async function receive(request: Request, params: { company: string; job: string }) {
  const script = request.headers.get('accept')?.includes('application/json') ?? false;
  const say = (
    status: number,
    body: ApplyResult,
    page: { title: string; lines: string[]; link?: { href: string; label: string } }
  ) => (script ? Response.json(body, { status }) : plainPage({ ...page, status }));
  const refuse = (status: number, message: string) =>
    say(status, { ok: false, errors: {}, message }, {
      title: 'This didn’t go through.',
      lines: [message, 'Your browser’s Back button brings you to the form, with what you typed.']
    });

  if (!fromHere(request)) return refuse(403, 'Please send the form from this site.');
  if (Number(request.headers.get('content-length') ?? 0) > maxResumeBytes + 200_000)
    return refuse(413, `This file is larger than ${config.limits.resumeMegabytes} MB. Try a smaller PDF, or write a few lines.`);
  if (params.company === sample.slug)
    return refuse(409, 'This is a made-up company, so nothing was sent. With JavaScript on, the demo keeps your application in your own browser.');

  let data: FormData;
  try {
    data = await request.formData();
  } catch {
    return refuse(422, 'The form arrived incomplete. Please try again.');
  }
  const text = (name: string) => {
    const value = data.get(name);
    return typeof value === 'string' ? value : '';
  };
  const file = data.get('resume');
  const found = await reply(async () => {
    const ctx = serverCtx();
    return apply(ctx, {
      companySlug: params.company,
      jobSlug: params.job,
      name: text('name'),
      email: text('email'),
      lines: text('lines'),
      answers: Object.fromEntries(
        [...data.keys()].filter((k) => k.startsWith('q-')).map((k) => [k.slice(2), text(k)])
      ),
      resume:
        file instanceof File && file.size > 0
          ? { bytes: new Uint8Array(await file.arrayBuffer()), name: file.name || 'resume.pdf' }
          : null,
      source: text('from'),
      trap: text('website'),
      visitor: await visitorKey(ctx, await visitorAddress(request), visitorSecret())
    });
  });
  if (!found.ok) return refuse(statusOf(found.code), found.message);
  const result = found.data;
  if (!result.ok)
    return say(422, result, {
      title: 'Almost there.',
      lines: [
        ...Object.values(result.errors).filter((e): e is string => Boolean(e)),
        'Your browser’s Back button brings you to the form, with what you typed.'
      ]
    });
  return say(200, result, {
    title: result.again ? 'We updated your application.' : 'It’s on the board.',
    lines: [
      'A person will read what you wrote.',
      result.link
        ? 'Our email to you didn’t go out. Please save the address of your private page. It’s the only way back.'
        : result.emailed
          ? 'We emailed you the link to your private page. It shows where you are and what comes next.'
          : 'It’s saved. The email to you didn’t go out, so please use the link from an earlier email.'
    ],
    link: result.link ? { href: result.link, label: 'Open your private page' } : undefined
  });
}

export const Route = createFileRoute('/careers/$company/$job/apply')({
  validateSearch: (search): { from?: string } =>
    typeof search.from === 'string' && search.from ? { from: search.from.slice(0, 60) } : {},
  server: {
    handlers: { POST: ({ request, params }) => receive(request, params) }
  },
  loader: async ({ params }) => {
    const found = await getJobPage({ data: params });
    if (!found.ok) {
      if (found.code === 'not_found') throw notFound();
      throw new Error(found.message);
    }
    return found.data;
  },
  head: ({ loaderData: job }) =>
    seo({
      title: job ? `Apply: ${job.title} at ${job.companyName}` : 'Apply',
      noindex: true
    }),
  notFoundComponent: () => <NotFound title='This job isn’t here.' />,
  component: function Page() {
    const job = Route.useLoaderData();
    const { from } = Route.useSearch();
    const params = Route.useParams();
    return (
      <>
        <main className='mx-auto max-w-[40rem] px-5 pt-5 pb-20 sm:pt-7'>
          <Link
            to='/careers/$company/$job'
            params={params}
            className='poster text-2xl no-underline hover:underline'
          >
            {job.companyName}
          </Link>
          <h1 className='mt-8 mb-8 text-[clamp(3.5rem,9vw,6rem)] leading-[0.88] text-green'>
            {job.title}
          </h1>
          {job.status === 'open' ? (
            <ApplyForm job={job} from={from ?? ''} sample={job.companySlug === sample.slug} />
          ) : (
            <div className='text-lg'>
              <p>This job isn’t open anymore, so you can’t apply for it.</p>
              <p className='mt-4'>
                <Link to='/careers/$company' params={{ company: params.company }} className='font-bold underline'>
                  See the jobs that are open
                </Link>
              </p>
            </div>
          )}
        </main>
        <Footer company={job.companyName} />
      </>
    );
  }
});
