import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { AuthPage } from '~/auth/AuthPage';
import { Button } from '~/components/ui/button';
import { Problem } from '~/components/ui/form';
import { authClient } from '~/lib/auth-client';
import { joinTeam, lookAtInvitation } from '~/lib/team.functions';
import { seo } from '~/utils/seo';

const as = { owner: 'an owner', manager: 'a hiring manager', interviewer: 'an interviewer' };

export const Route = createFileRoute('/join/$token')({
  loader: ({ params }) => lookAtInvitation({ data: { token: params.token } }),
  head: () => {
    const base = seo({ title: 'Your invitation', noindex: true });
    return { ...base, meta: [...base.meta, { name: 'referrer', content: 'no-referrer' }] };
  },
  component: function Join() {
    const { invitation, user } = Route.useLoaderData();
    const { token } = Route.useParams();
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    if (!invitation.ok)
      return (
        <AuthPage title='This invitation is over.' about={invitation.message}>
          <Button asChild look='line'>
            <Link to='/sign-in'>Sign in</Link>
          </Button>
        </AuthPage>
      );
    const { company, role, email } = invitation.data;
    const same = user?.email.toLowerCase() === email.toLowerCase();
    return (
      <AuthPage title={`Join ${company}.`} about={`You were invited as ${as[role]}, with ${email}.`}>
        {!user ? (
          <div className='flex flex-wrap items-center gap-5'>
            <Button asChild size='lg'>
              <Link to='/sign-up' search={{ invite: token }}>
                Make an account
              </Link>
            </Button>
            <Link to='/sign-in' search={{ next: `/join/${token}` }} className='underline'>
              I have an account
            </Link>
          </div>
        ) : same ? (
          <div className='flex flex-col gap-4'>
            <Button
              size='lg'
              className='self-start'
              disabled={busy}
              onClick={async () => {
                setBusy(true);
                const out = await joinTeam({ data: { token } }).catch(() => null);
                if (out?.ok) return location.assign('/dashboard');
                setProblem(out?.message ?? 'That didn’t go through. Please try again.');
                setBusy(false);
              }}
            >
              Join the team
            </Button>
            <Problem>{problem}</Problem>
          </div>
        ) : (
          <div className='flex flex-col gap-4'>
            <p>
              You’re signed in as <b>{user.email}</b>, but this invitation is for {email}.
            </p>
            <Button
              className='self-start'
              onClick={async () => {
                await authClient.signOut();
                location.reload();
              }}
            >
              Sign out
            </Button>
          </div>
        )}
      </AuthPage>
    );
  }
});
