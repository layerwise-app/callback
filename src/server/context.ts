import { and, desc, eq, isNull } from 'drizzle-orm';
import { env } from 'cloudflare:workers';
import { getRequest, getRequestHeaders } from '@tanstack/react-start/server';
import { AppError, type Ctx, type Files, type TeamCtx } from '~/core/context';
import { db } from '~/db';
import { companies, members } from '~/db/schema';
import { auth } from '~/lib/auth';
import { site } from '~/lib/site';

const files: Files = {
  async put(key, bytes, name) {
    await env.STORAGE.put(key, bytes.slice().buffer, {
      contentType: 'application/pdf',
      customMetadata: { name }
    });
  },
  async get(key) {
    const object = await env.STORAGE.get(key);
    return object ? new Uint8Array(await new Response(object.body).arrayBuffer()) : null;
  },
  async delete(keys) {
    await env.STORAGE.delete(keys);
  }
};

export function serverCtx(): Ctx {
  return {
    db,
    files,
    async post(mail) {
      const { error } = await env.EMAIL.send(mail);
      // The code is enough to look into it; addresses stay out of the logs.
      if (error) console.warn(`[email] ${error.code}`);
      return !error;
    },
    now: () => Date.now(),
    origin: site.url || new URL(getRequest().url).origin,
    demo: false
  };
}

export const signedIn = async () => {
  const session = await auth.api.getSession({ headers: getRequestHeaders() });
  return session?.user ?? null;
};

/** The newest team wins when someone is on 2. Who is asking is looked up fresh every time, so a removed member is out at once. */
export async function teamCtx(): Promise<TeamCtx> {
  const user = await signedIn();
  if (!user) throw new AppError('signed_out', 'Please sign in again.');
  const [row] = await db
    .select({ me: members, company: companies })
    .from(members)
    .innerJoin(companies, eq(companies.id, members.companyId))
    .where(and(eq(members.userId, user.id), isNull(members.removedAt)))
    .orderBy(desc(members.createdAt))
    .limit(1);
  if (!row) throw new AppError('no_company', 'You’re not on a team right now.');
  return { ...serverCtx(), ...row, confirmed: user.emailVerified };
}

export type Reply<T> = { ok: true; data: T } | { ok: false; code: string; message: string };

/** Turns errors into words. Anything unexpected is logged by name only. */
export async function reply<T>(work: () => Promise<T>): Promise<Reply<T>> {
  try {
    return { ok: true, data: await work() };
  } catch (error) {
    if (error instanceof AppError)
      return { ok: false, code: error.code, message: error.message };
    console.error('[callback]', error instanceof Error ? `${error.name} ${error.stack?.split('\n')[1]?.trim()}` : 'unknown');
    return {
      ok: false,
      code: 'crash',
      message: 'Something broke on our side. Nothing was lost. Please try again.'
    };
  }
}

export const statusOf = (code: string) =>
  ({ signed_out: 401, no_company: 403, forbidden: 403, sealed: 403, not_found: 404, limit: 429, conflict: 409, invalid: 422 })[code] ?? 500;

export async function visitorAddress(request: Request) {
  return request.headers.get('cf-connecting-ip') ?? 'unknown';
}

export const visitorSecret = () => env.BETTER_AUTH_SECRET || 'local-preview';
