import type { ReactNode } from 'react';
import { config } from '~/config';
import { Footer } from '~/public-site/Footer';

/** The way in: a large line on the wall and 1 short form under it. */
export const AuthPage = ({ title, about, children }: { title: string; about?: ReactNode; children: ReactNode }) => (
  <>
    <main className='mx-auto min-h-[78svh] max-w-[76rem] px-5 pt-6 pb-16 sm:px-10'>
      <a href='/' className='poster text-3xl no-underline'>
        {config.name}
      </a>
      <div className='mt-[8vh] grid items-start gap-x-20 gap-y-8 lg:grid-cols-[minmax(0,1fr)_26rem]'>
        <div>
          <h1 className='text-[clamp(4rem,9vw,8.5rem)] leading-[0.93]'>{title}</h1>
          {about ? <div className='mt-5 max-w-md text-lg'>{about}</div> : null}
        </div>
        <div className='border-t-[6px] border-ink pt-6'>{children}</div>
      </div>
    </main>
    <Footer />
  </>
);

/** Only places inside the team side, never another site. */
export const safeNext = (value: unknown) =>
  typeof value === 'string' && /^\/(dashboard|join)(\/|\?|$)/.test(value) ? value : undefined;

/** The errors people really meet, in words that say what to do. */
export const authWords = (error: { code?: string | undefined; message?: string | undefined; status?: number }) =>
  ({
    INVALID_EMAIL_OR_PASSWORD: 'The email address and the password don’t match. Please check both.',
    USER_ALREADY_EXISTS: 'There’s already an account with this address. Sign in instead.',
    USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: 'There’s already an account with this address. Sign in instead.',
    PASSWORD_TOO_SHORT: 'The password needs at least 8 characters.',
    PASSWORD_TOO_LONG: 'The password is too long. Use at most 128 characters.',
    INVALID_EMAIL: 'This email address doesn’t look complete.',
    INVALID_OTP: 'This code isn’t right. Please check the newest email.',
    OTP_EXPIRED: 'This code is older than 5 minutes. Please get a new one.',
    TOO_MANY_ATTEMPTS: 'That was 3 wrong tries. Please get a new code.'
  })[error.code ?? ''] ??
  (error.status === 429
    ? 'That was a lot of tries. Please wait a minute.'
    : error.message || 'That didn’t go through. Please check your connection and try again.');
