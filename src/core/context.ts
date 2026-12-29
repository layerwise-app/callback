import type { DrizzleD1Database } from 'drizzle-orm/d1';
import type { InferSelectModel } from 'drizzle-orm';
import type { companies, members } from '~/db/schema';

export type Db = DrizzleD1Database;
export type Company = InferSelectModel<typeof companies>;
export type Member = InferSelectModel<typeof members>;

/** Private files. The server uses Layerwise Storage; /demo uses the browser. */
export type Files = {
  put(key: string, bytes: Uint8Array, name: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  delete(keys: string[]): Promise<void>;
};

export type Mail = { to: string; subject: string; text: string; html: string };
/** Hands 1 email over. Returns false when it could not be delivered. */
export type Post = (mail: Mail) => Promise<boolean>;

/**
 * What every action needs. Nothing in src/core imports the server or the
 * browser, so the same rules run on D1, in the tests, and in /demo.
 */
export type Ctx = {
  db: Db;
  files: Files;
  post: Post;
  now: () => number;
  /** Address of the site, for links in emails. */
  origin: string;
  /** /demo: no email leaves, and links stay under /demo. */
  demo: boolean;
};

export type TeamCtx = Ctx & {
  company: Company;
  me: Member;
  /** Whether the signed-in person confirmed their email address. */
  confirmed: boolean;
};

export type ErrorCode =
  | 'signed_out'
  | 'no_company'
  | 'forbidden'
  | 'not_found'
  | 'invalid'
  | 'conflict'
  | 'sealed'
  | 'limit'
  | 'people_waiting'
  | 'unconfirmed';

/** An error whose message is written for the person who reads it. */
export class AppError extends Error {
  code: ErrorCode;
  constructor(code: ErrorCode, message: string) {
    super(message);
    this.name = 'AppError';
    this.code = code;
  }
}

export const notFound = (what = 'page') =>
  new AppError('not_found', `We couldn’t find that ${what}.`);
export const forbidden = () =>
  new AppError('forbidden', 'Your role doesn’t include this.');

export const DAY = 86_400_000;
export const HOUR = 3_600_000;
export const MINUTE = 60_000;
