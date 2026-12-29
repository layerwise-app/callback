import { lt, sql } from 'drizzle-orm';
import { config } from '~/config';
import { counters } from '~/db/schema';
import { DAY, HOUR, type Ctx } from './context';

export async function sha256(value: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value));
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** 128 random bits as 32 letters and digits. */
export function randomToken(): string {
  return [...crypto.getRandomValues(new Uint8Array(16))]
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

/** Counts 1 more in a window. False when the limit was already reached. */
async function take(ctx: Pick<Ctx, 'db' | 'now'>, key: string, max: number, windowMs: number) {
  const now = ctx.now();
  const bucket = `${key}:${Math.floor(now / windowMs)}`;
  const [row] = await ctx.db
    .insert(counters)
    .values({ key: bucket, count: 1, expiresAt: now + 2 * windowMs })
    .onConflictDoUpdate({
      target: counters.key,
      set: { count: sql`${counters.count} + 1` }
    })
    .returning({ count: counters.count });
  if (row!.count === 1) await ctx.db.delete(counters).where(lt(counters.expiresAt, now));
  return row!.count <= max;
}

/**
 * A key for "the same visitor" that can't be turned back into an address: it
 * is hashed with a secret and the day, so it also means nothing tomorrow.
 */
export async function visitorKey(ctx: Ctx, address: string, secret: string) {
  return (await sha256(`${secret}:${Math.floor(ctx.now() / DAY)}:${address}`)).slice(0, 32);
}

export const mayApply = (ctx: Ctx, visitor: string) =>
  take(ctx, `apply:${visitor}`, config.limits.applicationsPerHour, HOUR);

export const mayApplyAs = async (ctx: Ctx, companyId: string, email: string) =>
  take(
    ctx,
    `apply-as:${(await sha256(`${companyId}:${email}`)).slice(0, 32)}`,
    config.limits.applicationsPerEmailPerDay,
    DAY
  );

export const mayActAsCandidate = async (ctx: Ctx, token: string) =>
  take(
    ctx,
    `candidate:${(await sha256(token)).slice(0, 32)}`,
    config.limits.candidateActionsPerHour,
    HOUR
  );

/** Every email the app sends, sign-in codes included, passes this counter. */
export const mayEmail = (ctx: Pick<Ctx, 'db' | 'now'>) => take(ctx, 'email', config.limits.emailsPerDay, DAY);
