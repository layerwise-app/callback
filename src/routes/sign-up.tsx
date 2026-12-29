import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { AuthPage, authWords } from '~/auth/AuthPage';
import { Button } from '~/components/ui/button';
import { Field, Input, Problem } from '~/components/ui/form';
import { track } from '~/lib/analytics';
import { authClient } from '~/lib/auth-client';
import { joinTeam, lookAtInvitation, startCompany } from '~/lib/team.functions';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/sign-up')({
  validateSearch: (search: Record<string, unknown>): { invite?: string } =>
    typeof search['invite'] === 'string' && /^[0-9a-f]{32}$/.test(search['invite'])
      ? { invite: search['invite'] }
      : {},
  loaderDeps: ({ search }) => search,
  loader: async ({ deps }) => {
    if (!deps.invite) return null;
    const { invitation } = await lookAtInvitation({ data: { token: deps.invite } });
    return invitation.ok ? invitation.data : null;
  },
  head: () => seo({ title: 'Set up your company', noindex: true }),
  component: function SignUp() {
    const { invite } = Route.useSearch();
    const invitation = Route.useLoaderData();
    const [form, setForm] = useState({ company: '', name: '', email: invitation?.email ?? '', password: '' });
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    const field = (key: keyof typeof form) => ({
      value: form[key],
      onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm((f) => ({ ...f, [key]: e.target.value }))
    });
    return (
      <AuthPage
        title={invitation ? `Join ${invitation.company}.` : 'Put up your board.'}
        about={
          invitation
            ? 'Make an account with the address your invitation went to.'
            : 'Your first job can be online in 10 minutes. You can invite the others after that.'
        }
      >
        <form
          method='post'
          className='flex flex-col gap-5'
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setProblem('');
            const { error } = await authClient.signUp
              .email({ name: form.name, email: form.email, password: form.password })
              .catch(() => ({ error: {} }));
            if (error) {
              setBusy(false);
              return setProblem(authWords(error));
            }
            track('sign_up_completed', { method: 'password' });
            try {
              if (invitation && invite) await joinTeam({ data: { token: invite } });
              else
                await startCompany({
                  data: { name: form.company, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }
                });
            } catch {
              // The account exists. The next page offers the step that's missing.
            }
            location.assign('/dashboard');
          }}
        >
          {invitation ? null : (
            <Field label='Company'>
              {(p) => <Input {...p} required minLength={2} maxLength={80} autoComplete='organization' {...field('company')} />}
            </Field>
          )}
          <Field label='Your name'>
            {(p) => <Input {...p} required maxLength={80} autoComplete='name' {...field('name')} />}
          </Field>
          <Field label='Email' hint={invitation ? 'The invitation only works for this address.' : undefined}>
            {(p) => <Input {...p} type='email' required readOnly={Boolean(invitation)} autoComplete='email' {...field('email')} />}
          </Field>
          <Field label='Password' hint='At least 8 characters.'>
            {(p) => <Input {...p} type='password' required minLength={8} maxLength={128} autoComplete='new-password' {...field('password')} />}
          </Field>
          <Problem>{problem}</Problem>
          <Button type='submit' size='lg' disabled={busy} className='self-start'>
            {busy ? 'Setting up…' : invitation ? 'Join the team' : 'Set up the company'}
          </Button>
          <p className='border-t border-line pt-4'>
            Already have an account?{' '}
            <Link to='/sign-in' search={invite ? { next: `/join/${invite}` } : {}} className='font-bold underline'>
              Sign in
            </Link>
          </p>
        </form>
      </AuthPage>
    );
  }
});
