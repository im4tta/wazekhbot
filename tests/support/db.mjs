import { DatabaseSync } from 'node:sqlite';
import * as schema from '../../tgcloud/schema.js';

export const ddl = Object.values(schema).flatMap((t) => t.ddl);

export function makeDb() {
  const d = new DatabaseSync(':memory:');
  for (const q of ddl) d.exec(q);
  const clean = (sql, p) => {
    // node:sqlite refuses parameters the statement doesn't use, and undefined.
    const used = Object.fromEntries(Object.entries(p || {}).filter(([k]) => new RegExp(`${k}\\b`).test(sql)));
    for (const [k, v] of Object.entries(used)) if (v === undefined) throw new Error(`${k} is undefined in ${sql}`);
    for (const k of sql.match(/:\w+/g) || []) if (!(k in used)) throw new Error(`${k} is missing in ${sql}`);
    return used;
  };
  return {
    raw: d,
    async all(sql, p) { return d.prepare(sql).all(clean(sql, p)).map((r) => ({ ...r })); },
    async get(sql, p) { const r = d.prepare(sql).get(clean(sql, p)); return r ? { ...r } : null; },
    async run(sql, p) { if (/ RETURNING /.test(sql)) { const rows = d.prepare(sql).all(clean(sql, p)).map((r) => ({ ...r })); return { rowsAffected: rows.length, rows }; } const r = d.prepare(sql).run(clean(sql, p)); return { rowsAffected: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid), rows: [] }; },
  };
}
