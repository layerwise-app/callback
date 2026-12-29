import { createFileRoute, notFound } from '@tanstack/react-router';
import { NotFound } from '~/components/NotFound';
import { config } from '~/config';
import { count } from '~/core/text';
import { getCareers } from '~/lib/public.functions';
import { Careers } from '~/public-site/Careers';
import { company as sample } from '~/sample/company';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/careers/$company/')({
  loader: async ({ params }) => {
    const found = await getCareers({ data: { company: params.company } });
    if (!found.ok) {
      if (found.code === 'not_found') throw notFound();
      throw new Error(found.message);
    }
    return found.data;
  },
  head: ({ loaderData, params }) => {
    if (!loaderData) return seo({ title: 'Careers', noindex: true });
    const open = loaderData.jobs.filter((j) => j.status === 'open');
    return seo({
      title: `Jobs at ${loaderData.name}`,
      description: `${open.length ? `${count(open.length, 'open job')}: ${open.map((j) => j.title).join('; ')}.` : 'No open jobs right now.'} ${loaderData.headline}`.slice(0, 158),
      path: `/careers/${params.company}`,
      noindex: params.company === sample.slug && !config.parts.sampleInSearch
    });
  },
  notFoundComponent: () => (
    <NotFound title='No company by that name.'>
      The link may be old. The person who sent it can give you the new one.
    </NotFound>
  ),
  component: function Page() {
    const company = Route.useLoaderData();
    return <Careers company={company} sample={company.slug === sample.slug} />;
  }
});
