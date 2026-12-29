import { readdirSync, readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { and, eq, isNull } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import type { Ctx, Files, Mail, TeamCtx } from '~/core/context';
import { asD1 } from '~/core/sqlite';
import { runTeamOp, type Input, type OpName } from '~/core/team';
import * as schema from '~/db/schema';
import { seedSample } from '~/sample/build';

/** Tuesday, May 12, 2026, 10:00 in Duluth. */
export const NOON = Date.UTC(2026, 4, 12, 15);

const migrations = readdirSync('drizzle')
  .sort()
  .map((name) => readFileSync(`drizzle/${name}/migration.sql`, 'utf8'));

export function newDb() {
  const sqlite = new DatabaseSync(':memory:');
  sqlite.exec('pragma foreign_keys = on');
  for (const sql of migrations) sqlite.exec(sql);
  const db = drizzle(
    asD1({
      query(sql, params) {
        const s = sqlite.prepare(sql);
        const columns = s.columns().map((c) => c.name!);
        s.setReturnArrays(true);
        const rows = columns.length
          ? (s.all(...(params as never[])) as unknown as unknown[][])
          : (s.run(...(params as never[])), []);
        return { columns, rows };
      }
    })
  );
  return { db, sqlite };
}

export type World = Awaited<ReturnType<typeof newWorld>>;

/** A real database with the migrations, kept files, and caught email. */
export async function newWorld(options: { sample?: boolean; now?: number } = {}) {
  const { db, sqlite } = newDb();
  const mails: Mail[] = [];
  const stored = new Map<string, Uint8Array>();
  let now = options.now ?? NOON;
  const state = { mailWorks: true };
  const files: Files = {
    async put(key, bytes) {
      stored.set(key, bytes);
    },
    async get(key) {
      return stored.get(key) ?? null;
    },
    async delete(keys) {
      for (const key of keys) stored.delete(key);
    }
  };
  const ctx: Ctx = {
    db,
    files,
    post: async (mail) => {
      if (state.mailWorks) mails.push(mail);
      return state.mailWorks;
    },
    now: () => now,
    origin: 'https://callback.test',
    demo: false
  };
  if (options.sample !== false) {
    const s = await seedSample(db, schema, now);
    for (const f of s.files) stored.set(f.key, pdf());
  }

  const as = async (memberId: string): Promise<TeamCtx> => {
    const [me] = await db.select().from(schema.members).where(eq(schema.members.id, memberId));
    const [company] = await db
      .select()
      .from(schema.companies)
      .where(eq(schema.companies.id, me!.companyId));
    return { ...ctx, me: me!, company: company!, confirmed: true };
  };
  return {
    db,
    sqlite,
    ctx,
    mails,
    stored,
    state,
    as,
    tick: (ms: number) => (now += ms),
    call: async <K extends OpName>(who: string, name: K, input?: Input<K>) =>
      runTeamOp(await as(who), name, input)
  };
}

export const activeMember = (world: World, userId: string) =>
  world.db
    .select()
    .from(schema.members)
    .where(and(eq(schema.members.userId, userId), isNull(schema.members.removedAt)));

/** The smallest file that passes as a PDF. */
export function pdf(extra = '') {
  return new TextEncoder().encode(
    `%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n${extra}\ntrailer<</Root 1 0 R>>\nstartxref\n9\n%%EOF\n`
  );
}
