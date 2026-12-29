import { createFileRoute } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { NotFound } from '~/components/NotFound';
import { getDemo } from '~/demo';
import { CandidateView } from '~/public-site/CandidateView';
import { download } from '~/team/client';
import { Loading, Page } from '~/team/parts';

export const Route = createFileRoute('/demo/candidate/$token')({
  component: function DemoCandidate() {
    const { token } = Route.useParams();
    const cache = useQueryClient();
    const key = ['demo-candidate', token];
    const found = useQuery({
      queryKey: key,
      queryFn: async () => (await getDemo()).candidate(token),
      retry: false
    });
    if (found.error)
      return (
        <NotFound title='This link no longer works.'>
          The team replaced it, or the person was deleted from the demo in this browser.
        </NotFound>
      );
    if (!found.data)
      return (
        <Page>
          <Loading what='this page' />
        </Page>
      );
    return (
      <CandidateView
        demo
        page={found.data}
        calendar={(id) => ({
          onClick: async () =>
            download('interview.ics', 'text/calendar', await (await getDemo()).candidateCalendar(token, id))
        })}
        act={async (action) => {
          try {
            await (await getDemo()).act(token, action);
            return null;
          } catch (error) {
            return error instanceof Error ? error.message : 'That didn’t go through.';
          } finally {
            await cache.invalidateQueries({ queryKey: key });
          }
        }}
      />
    );
  }
});
