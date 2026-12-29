import { createFileRoute, notFound, useRouter } from '@tanstack/react-router';
import { NotFound } from '~/components/NotFound';
import {
  candidateAction,
  getCandidatePage,
  type CandidateAction
} from '~/lib/public.functions';
import { CandidateView } from '~/public-site/CandidateView';
import { reply, statusOf } from '~/server/context';
import { runCandidateAction } from '~/server/public';
import { fromHere, plainPage } from '~/server/plain-page';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/candidate/$token/')({
  server: {
    handlers: {
      // Choosing a time works without JavaScript too.
      POST: async ({ request, params }) => {
        const back = { href: `/candidate/${params.token}`, label: 'Back to your page' };
        if (!fromHere(request))
          return plainPage({ title: 'This didn’t go through.', lines: ['Please send the form from this site.'], status: 403 });
        const data = await request.formData();
        const result = await reply(() =>
          runCandidateAction(params.token, {
            do: 'choose',
            interviewId: String(data.get('interviewId') ?? ''),
            startsAt: Number(data.get('startsAt'))
          })
        );
        return result.ok
          ? plainPage({ title: 'Your time is confirmed.', lines: ['We emailed you the details.'], link: back })
          : plainPage({ title: 'This didn’t go through.', lines: [result.message], link: back, status: statusOf(result.code) });
      }
    }
  },
  loader: async ({ params }) => {
    const found = await getCandidatePage({ data: { token: params.token } });
    if (!found.ok) {
      if (found.code === 'not_found') throw notFound();
      throw new Error(found.message);
    }
    return found.data;
  },
  head: () => {
    const base = seo({ title: 'Your application', noindex: true });
    return { ...base, meta: [...base.meta, { name: 'referrer', content: 'no-referrer' }] };
  },
  notFoundComponent: () => (
    <NotFound title='This link no longer works.'>
      The team replaced it, or your data was deleted. The newest email from them has the link that
      works.
    </NotFound>
  ),
  component: function Page() {
    const page = Route.useLoaderData();
    const { token } = Route.useParams();
    const router = useRouter();
    return (
      <CandidateView
        page={page}
        calendar={(id) => ({ href: `/candidate/${token}/calendar/${id}` })}
        act={async (action: CandidateAction) => {
          try {
            const result = await candidateAction({ data: { token, action } });
            await router.invalidate();
            return result.ok ? null : result.message;
          } catch {
            return 'That didn’t go through. Please check your connection and try again.';
          }
        }}
      />
    );
  }
});
