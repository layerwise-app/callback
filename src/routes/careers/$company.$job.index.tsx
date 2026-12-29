import { createFileRoute, notFound } from '@tanstack/react-router';
import { NotFound } from '~/components/NotFound';
import { config } from '~/config';
import { getJobPage } from '~/lib/public.functions';
import { jobPosting } from '~/lib/job-posting';
import { JobPage } from '~/public-site/JobPage';
import { company as sample } from '~/sample/company';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/careers/$company/$job/')({
  validateSearch: (search): { from?: string } =>
    typeof search.from === 'string' && search.from ? { from: search.from.slice(0, 60) } : {},
  loader: async ({ params }) => {
    const found = await getJobPage({ data: params });
    if (!found.ok) {
      if (found.code === 'not_found') throw notFound();
      throw new Error(found.message);
    }
    return found.data;
  },
  head: ({ loaderData: job, params }) => {
    if (!job) return seo({ title: 'Job', noindex: true });
    const path = `/careers/${params.company}/${params.job}`;
    return seo({
      title: `${job.title}${job.status === 'open' ? '' : ' (filled)'} at ${job.companyName}`,
      description: `${job.summary} ${job.pay ?? ''}`.trim().slice(0, 158),
      path,
      image: `${path}/share.png`,
      imageAlt: `${job.title} at ${job.companyName}, in white letters on ${job.status === 'open' ? 'green' : 'black'}.`,
      noindex: params.company === sample.slug && !config.parts.sampleInSearch,
      // Only a job that is open says so to search engines.
      jsonLd: job.status === 'open' ? jobPosting(job, path) : undefined
    });
  },
  notFoundComponent: () => (
    <NotFound title='This job isn’t here.'>
      It may have a new address, or it was never published.
    </NotFound>
  ),
  component: function Page() {
    const job = Route.useLoaderData();
    const { from } = Route.useSearch();
    return <JobPage job={job} from={from} sample={job.companySlug === sample.slug} />;
  }
});
