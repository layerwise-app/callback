import { createFileRoute, Outlet, redirect } from '@tanstack/react-router';
import { teamStatus } from '~/lib/team.functions';
import { NoCompany } from '~/auth/NoCompany';
import { serverClient, TeamClient } from '~/team/client';
import { Shell } from '~/team/Shell';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/dashboard')({
  // This only picks the page. Every read and write checks again on the server.
  loader: async ({ location }) => {
    const status = await teamStatus();
    if (status.state === 'signed_out')
      throw redirect({ to: '/sign-in', search: { next: location.href } });
    return status;
  },
  staleTime: 60_000,
  head: () => seo({ title: 'Your jobs', noindex: true }),
  component: function Dashboard() {
    const status = Route.useLoaderData();
    if (status.state !== 'ready') return <NoCompany />;
    return (
      <TeamClient client={serverClient}>
        <Shell>
          <Outlet />
        </Shell>
      </TeamClient>
    );
  }
});
