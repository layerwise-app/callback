import { env } from 'cloudflare:workers';
import { betterAuth } from 'better-auth';
import { APIError } from 'better-auth/api';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { admin } from 'better-auth/plugins';
import { emailOTP } from 'better-auth/plugins/email-otp';
import { tanstackStartCookies } from 'better-auth/tanstack-start';
import { db } from '~/db';
import * as schema from '~/db/schema';
import { config } from '~/config';
import { mayEmail } from '~/core/limits';
import { sendAuthEmail } from '~/lib/auth-email';
import { verifyImportedPassword } from '~/lib/imported-password';

export const auth = betterAuth({
  baseURL: env.BETTER_AUTH_URL || undefined,
  secret: env.BETTER_AUTH_SECRET || undefined,
  advanced: {
    defaultCookieAttributes: {
      sameSite: 'none',
      secure: true,
      partitioned: true
    }
  },
  database: drizzleAdapter(db, { provider: 'sqlite', schema }),
  // Callback signs people in with email and password only.
  disabledPaths: ['/sign-in/email-otp'],
  databaseHooks: {
    // Sessions work without the visitor's address, so it is never stored.
    session: {
      create: { before: async (session) => ({ data: { ...session, ipAddress: null } }) }
    }
  },
  emailAndPassword: {
    enabled: true,
    password: { verify: verifyImportedPassword }
  },
  plugins: [
    emailOTP({
      otpLength: 6,
      expiresIn: 300,
      allowedAttempts: 3,
      sendVerificationOnSignUp: true,
      async sendVerificationOTP({ email, otp, type }, request) {
        // The account is already saved when the first code goes out, so a
        // failed email must not look like a failed sign-up.
        const signingUp = request?.path === '/sign-up/email';
        const mayGoOut = await mayEmail({ db, now: () => Date.now() });
        try {
          if (!mayGoOut)
            throw new APIError('TOO_MANY_REQUESTS', {
              message: `Today’s ${config.limits.emailsPerDay} emails are used up. Please try again tomorrow.`
            });
          await sendAuthEmail({
            email,
            otp,
            type: type === 'change-email' ? 'email-verification' : type
          });
        } catch (error) {
          if (!signingUp) {
            if (error instanceof APIError) throw error;
            throw new APIError('SERVICE_UNAVAILABLE', {
              message: 'The email didn’t go out. Please try again in a few minutes.'
            });
          }
          console.warn('[auth] the first code was not sent');
        }
      }
    }),
    admin(),
    // Must be the last plugin so it can attach Set-Cookie to responses.
    tanstackStartCookies()
  ]
});
