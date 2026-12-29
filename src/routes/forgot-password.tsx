import { useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { AuthPage, authWords } from '~/auth/AuthPage';
import { Button } from '~/components/ui/button';
import { Field, Input, Problem } from '~/components/ui/form';
import { track } from '~/lib/analytics';
import { authClient } from '~/lib/auth-client';
import { seo } from '~/utils/seo';

export const Route = createFileRoute('/forgot-password')({
  head: () => seo({ title: 'Reset your password', noindex: true }),
  component: function ForgotPassword() {
    const [step, setStep] = useState<'ask' | 'code' | 'done'>('ask');
    const [email, setEmail] = useState('');
    const [otp, setOtp] = useState('');
    const [password, setPassword] = useState('');
    const [busy, setBusy] = useState(false);
    const [problem, setProblem] = useState('');
    const send = async () => {
      setBusy(true);
      setProblem('');
      const { error } = await authClient.emailOtp.requestPasswordReset({ email }).catch(() => ({ error: {} }));
      setBusy(false);
      if (error) setProblem(authWords(error));
      else setStep('code');
    };
    if (step === 'done')
      return (
        <AuthPage title='That’s your new password.' about='You can sign in with it now.'>
          <Button asChild>
            <Link to='/sign-in'>Sign in</Link>
          </Button>
        </AuthPage>
      );
    return (
      <AuthPage
        title='A new password.'
        about={
          step === 'ask'
            ? 'We’ll send you a code with 6 digits.'
            : `If ${email} has an account, a code is on its way. It works for 5 minutes.`
        }
      >
        {step === 'ask' ? (
          <form
            className='flex flex-col gap-5'
            onSubmit={(e) => {
              e.preventDefault();
              void send();
            }}
          >
            <Field label='Email'>
              {(p) => <Input {...p} type='email' autoComplete='email' required value={email} onChange={(e) => setEmail(e.target.value)} />}
            </Field>
            <Problem>{problem}</Problem>
            <div className='flex items-center gap-5'>
              <Button type='submit' disabled={busy}>
                {busy ? 'Sending…' : 'Send the code'}
              </Button>
              <Link to='/sign-in' className='underline'>
                Back to sign in
              </Link>
            </div>
          </form>
        ) : (
          <form
            className='flex flex-col gap-5'
            onSubmit={async (e) => {
              e.preventDefault();
              setBusy(true);
              setProblem('');
              const { error } = await authClient.emailOtp
                .resetPassword({ email, otp: otp.trim(), password })
                .catch(() => ({ error: {} }));
              setBusy(false);
              if (error) return setProblem(authWords(error));
              track('password_reset_completed');
              setStep('done');
            }}
          >
            <Field label='The code'>
              {(p) => (
                <Input {...p} inputMode='numeric' autoComplete='one-time-code' maxLength={6} required className='w-36!' value={otp} onChange={(e) => setOtp(e.target.value)} />
              )}
            </Field>
            <Field label='New password' hint='At least 8 characters.'>
              {(p) => (
                <Input {...p} type='password' autoComplete='new-password' required minLength={8} maxLength={128} value={password} onChange={(e) => setPassword(e.target.value)} />
              )}
            </Field>
            <Problem>{problem}</Problem>
            <div className='flex items-center gap-5'>
              <Button type='submit' disabled={busy}>
                Save the new password
              </Button>
              <Button look='text' disabled={busy} onClick={() => void send()}>
                Send a new code
              </Button>
            </div>
          </form>
        )}
      </AuthPage>
    );
  }
});
