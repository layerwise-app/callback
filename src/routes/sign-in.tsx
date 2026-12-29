import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { AuthPage, authWords, safeNext } from '~/auth/AuthPage';
import { Button } from '~/components/ui/button';
import { Field, Input, Problem } from '~/components/ui/form';
import { track } from '~/lib/analytics';
import { authClient } from '~/lib/auth-client';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/sign-in')({
  validateSearch: (search: Record<string, unknown>): { next?: string } => {
    const next = safeNext(search['next']);
    return next ? { next } : {};
  },
  head: () => seo({ title: 'Sign in', noindex: true }),
  component: function SignIn() {
    const { next } = Route.useSearch();
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    return (
      <AuthPage title='Come on in.' about='The board is where you left it.'>
        <form
          method='post'
          className='flex flex-col gap-5'
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            setProblem('');
            const { error } = await authClient.signIn.email({ email, password }).catch(() => ({ error: {} }));
            if (error) {
              setBusy(false);
              return setProblem(authWords(error));
            }
            track('login_completed', { method: 'password' });
            location.assign(next ?? '/dashboard');
          }}
        >
          <Field label='Email'>
            {(p) => <Input {...p} type='email' name='email' autoComplete='email' required value={email} onChange={(e) => setEmail(e.target.value)} />}
          </Field>
          <Field label='Password'>
            {(p) => <Input {...p} type='password' name='password' autoComplete='current-password' required value={password} onChange={(e) => setPassword(e.target.value)} />}
          </Field>
          <Problem>{problem}</Problem>
          <div className='flex flex-wrap items-center gap-5'>
            <Button type='submit' disabled={busy}>
              {busy ? 'Signing in…' : 'Sign in'}
            </Button>
            <Link to='/forgot-password' className='underline'>
              I forgot my password
            </Link>
          </div>
          <p className='border-t border-line pt-4'>
            New here?{' '}
            <Link to='/sign-up' search={next?.startsWith('/join/') ? { invite: next.slice(6) } : {}} className='font-bold underline'>
              Set up your company
            </Link>
          </p>
        </form>
      </AuthPage>
    );
  }
});
