/**
 * Lets drizzle's D1 driver talk to any SQLite: node:sqlite in the tests and
 * sql.js in the visitor's browser. Queries are the exact ones D1 gets.
 */
export type Engine = {
  /** Runs 1 statement and returns its columns and rows. */
  query(sql: string, params: unknown[]): { columns: string[]; rows: unknown[][] };
};

export function asD1(engine: Engine): D1Database {
  const objects = (r: { columns: string[]; rows: unknown[][] }) =>
    r.rows.map((row) => Object.fromEntries(r.columns.map((c, i) => [c, row[i]])));
  const statement = (sql: string, params: unknown[] = []) => ({
    run_: () => engine.query(sql, params),
    bind: (...next: unknown[]) => statement(sql, next),
    async all() {
      return { results: objects(engine.query(sql, params)), success: true, meta: {} };
    },
    async run() {
      return { results: objects(engine.query(sql, params)), success: true, meta: {} };
    },
    async raw() {
      return engine.query(sql, params).rows;
    },
    async first() {
      return objects(engine.query(sql, params))[0] ?? null;
    }
  });
  return {
    prepare: (sql: string) => statement(sql),
    // Synchronous from begin to commit, so a batch is 1 transaction.
    async batch(statements: ReturnType<typeof statement>[]) {
      engine.query('begin', []);
      try {
        const out = statements.map((s) => ({
          results: objects(s.run_()),
          success: true,
          meta: {}
        }));
        engine.query('commit', []);
        return out;
      } catch (error) {
        engine.query('rollback', []);
        throw error;
      }
    }
  } as unknown as D1Database;
}
