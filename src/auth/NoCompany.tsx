import { useState } from 'react';
import { useRouter } from '@tanstack/react-router';
import { Button } from '~/components/ui/button';
import { Field, Input, Problem } from '~/components/ui/form';
import { authClient } from '~/lib/auth-client';
import { startCompany } from '~/lib/team.functions';
import { AuthPage } from './AuthPage';

/** Signed in, but on no team: someone who was removed, or never finished. */
export function NoCompany() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  return (
    <AuthPage
      title='You’re not on a team right now.'
      about='If you expected to be, ask an owner to invite you again. You can also start a company of your own.'
    >
      <form
        className='flex flex-col gap-5'
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const out = await startCompany({
              data: { name, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone }
            });
            if (out.ok) await router.invalidate();
            else setProblem(out.message);
          } catch {
            setProblem('That didn’t go through. Please check your connection and try again.');
          }
          setBusy(false);
        }}
      >
        <Field label='Company name'>
          {(p) => (
            <Input {...p} required maxLength={80} autoComplete='organization' value={name} onChange={(e) => setName(e.target.value)} />
          )}
        </Field>
        <Problem>{problem}</Problem>
        <div className='flex items-center gap-5'>
          <Button type='submit' disabled={busy}>
            Start this company
          </Button>
          <Button
            look='text'
            onClick={async () => {
              await authClient.signOut();
              location.href = '/sign-in';
            }}
          >
            Sign out
          </Button>
        </div>
      </form>
    </AuthPage>
  );
}
