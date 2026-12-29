import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/d1';
import initSqlJs, { type Database } from 'sql.js';
import wasm from 'sql.js/dist/sql-wasm-browser.wasm?url';
import type { Ctx, TeamCtx } from '~/core/context';
import { AppError } from '~/core/context';
import {
  apply,
  askForOtherTimes,
  candidateCalendar,
  candidatePage,
  chooseTime,
  withdraw,
  type ApplyInput
} from '~/core/public';
import { asD1 } from '~/core/sqlite';
import { runTeamOp, type Input, type OpName, type Output } from '~/core/team';
import { readResume, teamCalendar } from '~/core/team-files';
import * as schema from '~/db/schema';
import type { CandidateAction } from '~/lib/public.functions';
import { buildSample, seedSample } from '~/sample/build';
import { drop, load, save, wipe } from './store';

/**
 * The whole team side in 1 browser. It runs the same actions as the server on
 * a SQLite database in memory and keeps a copy in this browser. Nothing is
 * sent anywhere: the only requests are for the app's own files.
 */
const migrations = Object.entries(
  import.meta.glob<string>('/drizzle/*/migration.sql', {
    query: '?raw',
    import: 'default',
    eager: true
  })
)
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, sql]) => sql);

/** Changes when the sample files or the tables do, so an old copy is dropped. */
const edition = (() => {
  let h = 5381;
  for (const char of migrations.join() + JSON.stringify(buildSample(0)))
    h = (Math.imul(h, 33) ^ char.charCodeAt(0)) >>> 0;
  return h;
})();
const KEEP = 7 * 86_400_000;

type Saved = { edition: number; revision: number; startedAt: number; bytes: Uint8Array };

let sqlite: Database;
let revision = -1;
let startedAt = 0;
let written = 0;

const db = drizzle(
  asD1({
    query(sql, params) {
      const statement = sqlite.prepare(sql);
      try {
        statement.bind(params as never[]);
        const rows: unknown[][] = [];
        while (statement.step()) rows.push(statement.get());
        return { columns: statement.getColumnNames(), rows };
      } finally {
        statement.free();
      }
    }
  })
);

const ctx: Ctx = {
  db,
  files: {
    put: (key, bytes) => save(`file:${key}`, bytes),
    async get(key) {
      if (key.startsWith('/sample/')) {
        const response = await fetch(key);
        return response.ok ? new Uint8Array(await response.arrayBuffer()) : null;
      }
      return (await load<Uint8Array>(`file:${key}`)) ?? null;
    },
    delete: (keys) => drop(keys.map((key) => `file:${key}`))
  },
  post: async () => true,
  now: () => Date.now(),
  origin: typeof location === 'undefined' ? '' : location.origin,
  demo: true
};

const engine = () => initSqlJs({ locateFile: () => wasm });
let loading: Promise<void> | undefined;

const open = async (bytes?: Uint8Array) => {
  const SQL = await engine();
  sqlite?.close();
  sqlite = new SQL.Database(bytes);
  sqlite.run('pragma foreign_keys = on');
};

const total = () => Number(sqlite.exec('select total_changes()')[0]!.values[0]![0]);

async function keep() {
  revision++;
  // Exporting resets the connection, so the foreign keys go back on.
  const bytes = sqlite.export();
  sqlite.run('pragma foreign_keys = on');
  written = total();
  await save('demo', { edition, revision, startedAt, bytes } satisfies Saved);
  await save('revision', revision);
}

async function start() {
  const saved = await load<Saved>('demo');
  if (saved && saved.edition === edition && Date.now() - saved.startedAt < KEEP) {
    await open(saved.bytes);
    revision = saved.revision;
    startedAt = saved.startedAt;
    written = total();
    return;
  }
  await fill();
}

async function fill() {
  await open();
  for (const sql of migrations) sqlite.exec(sql);
  startedAt = Date.now();
  await seedSample(db, schema, startedAt);
  revision = Math.max(revision, (await load<number>('revision')) ?? 0);
  await keep();
}

let line: Promise<unknown> = Promise.resolve();
/** 1 thing at a time, and always on the newest copy, also with 2 tabs open. */
function run<T>(work: () => Promise<T>): Promise<T> {
  const next = line.then(async () => {
    loading ??= start();
    await loading.catch((error) => {
      loading = undefined;
      throw error;
    });
    if ((await load<number>('revision')) !== revision) await start();
    try {
      return await work();
    } finally {
      if (total() !== written) await keep();
    }
  });
  line = next.catch(() => undefined);
  return next;
}

async function as(memberId: string): Promise<TeamCtx> {
  const [me] = await db.select().from(schema.members).where(eq(schema.members.id, memberId));
  const [company] = await db.select().from(schema.companies);
  if (!me || !company || me.removedAt !== null)
    throw new AppError('forbidden', 'This person is no longer on the team.');
  return { ...ctx, me, company, confirmed: true };
}

export const demo = {
  call: <K extends OpName>(who: string, op: K, input: Input<K>): Promise<Output<K>> =>
    run<Output<K>>(async () => (await runTeamOp(await as(who), op, input)) as Output<K>),
  resume: (who: string, fileId: string) => run(async () => readResume(await as(who), fileId)),
  calendar: (who: string, interviewId: string) =>
    run(async () => teamCalendar(await as(who), interviewId)),
  apply: (input: Omit<ApplyInput, 'visitor' | 'trap'>) =>
    run(() => apply(ctx, { ...input, trap: '', visitor: crypto.randomUUID() })),
  candidate: (token: string) => run(() => candidatePage(ctx, token)),
  candidateCalendar: (token: string, interviewId: string) =>
    run(() => candidateCalendar(ctx, token, interviewId)),
  act: (token: string, action: CandidateAction) =>
    run(async () => {
      if (action.do === 'choose')
        await chooseTime(ctx, token, action.interviewId, action.startsAt);
      else if (action.do === 'other') await askForOtherTimes(ctx, token, action.interviewId);
      else await withdraw(ctx, token, action.applicationId);
    }),
  startOver: () =>
    run(async () => {
      const next = revision;
      await wipe();
      revision = next;
      await fill();
    })
};
export type Demo = typeof demo;
