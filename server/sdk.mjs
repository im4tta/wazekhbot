// 'sdk' for a server of your own: the same db, kv, cache, tasks and api as
// Telegram Serverless, on one SQLite file and the ordinary Bot API.
// Nothing to install: it needs only Node 22.13 or newer.
import { DatabaseSync } from 'node:sqlite';

const TOKEN = process.env.BOT_TOKEN || '';
const API = process.env.TELEGRAM_API || 'https://api.telegram.org';
const seconds = () => Math.floor(Date.now() / 1000);

export const file = new DatabaseSync(process.env.DATA_FILE || 'data.db');
file.exec(`PRAGMA journal_mode = WAL; PRAGMA busy_timeout = 5000;
  CREATE TABLE IF NOT EXISTS _kv (key TEXT PRIMARY KEY, value TEXT NOT NULL, until INTEGER);
  CREATE TABLE IF NOT EXISTS _jobs (id INTEGER PRIMARY KEY, task TEXT NOT NULL, input TEXT NOT NULL, at INTEGER NOT NULL)`);

// SQLite here refuses parameters that a statement doesn't use.
const only = (sql, p) => Object.fromEntries((sql.match(/:\w+/g) || []).map((k) => [k, p?.[k] === undefined ? null : typeof p[k] === 'boolean' ? Number(p[k]) : p[k]]));
const copy = (r) => ({ ...r });
export const db = {
  async all(sql, p) { return file.prepare(sql).all(only(sql, p)).map(copy); },
  async get(sql, p) { const r = file.prepare(sql).get(only(sql, p)); return r ? copy(r) : null; },
  async run(sql, p) {
    if (/\bRETURNING\b/i.test(sql)) { const rows = file.prepare(sql).all(only(sql, p)).map(copy); return { rowsAffected: rows.length, rows }; }
    const r = file.prepare(sql).run(only(sql, p));
    return { rowsAffected: Number(r.changes), lastInsertRowid: Number(r.lastInsertRowid), rows: [] };
  },
};

function store(space) {
  const key = (k) => { if (!/^[\w.:/-]{1,128}$/.test(k)) throw new Error('bad key'); return `${space}/${k}`; };
  const raw = (k) => file.prepare('SELECT value, until FROM _kv WHERE key = ? AND (until IS NULL OR until > ?)').get(key(k), seconds()) || null;
  const write = (k, v, until) => {
    if (v === null || v === undefined) throw new TypeError('nothing to store');
    file.prepare('INSERT INTO _kv (key, value, until) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, until = excluded.until').run(key(k), JSON.stringify(v), until);
  };
  const until = (o) => (o?.ttl ? seconds() + o.ttl : null);
  // No await between reading and writing, so nothing can come in between.
  return {
    async get(k) { const r = raw(k); return r ? JSON.parse(r.value) : null; },
    async getMany(ks) { return ks.map((k) => { const r = raw(k); return r ? JSON.parse(r.value) : null; }); },
    async set(k, v, o) { write(k, v, until(o)); return true; },
    async delete(k) { return file.prepare('DELETE FROM _kv WHERE key = ?').run(key(k)).changes > 0; },
    async incr(k, d = 1, o) { const r = raw(k); const n = (r ? JSON.parse(r.value) : 0) + d; write(k, n, r ? r.until : until(o)); return n; },
    async compareAndSwap(k, was, v, o) {
      const r = raw(k);
      if ((r ? r.value : null) !== (was === null ? null : JSON.stringify(was))) return { ok: false, value: r ? JSON.parse(r.value) : null };
      write(k, v, until(o));
      return { ok: true, value: v };
    },
  };
}
export const kv = store('kv');
export const cache = store('cache');
export const sweep = () => file.prepare('DELETE FROM _kv WHERE until <= ?').run(seconds());

export const tasks = {
  async enqueue(task, input = {}, { delay = 0 } = {}) { file.prepare('INSERT INTO _jobs (task, input, at) VALUES (?, ?, ?)').run(task, JSON.stringify(input), seconds() + delay); },
};
/** Takes the tasks whose time has come. */
export function dueTasks() {
  const list = file.prepare('SELECT * FROM _jobs WHERE at <= ? ORDER BY at, id LIMIT 20').all(seconds());
  for (const j of list) file.prepare('DELETE FROM _jobs WHERE id = ?').run(j.id);
  return list.map((j) => [j.task, JSON.parse(j.input)]);
}

// ---- Telegram
export class InputFile { constructor(data, name, { type = 'application/octet-stream' } = {}) { Object.assign(this, { data, name, type }); } }
export class BotApiError extends Error {
  constructor(code, description, parameters) { super(description); Object.assign(this, { code, description, parameters }); }
}
const hide = (text) => (TOKEN ? String(text).replaceAll(TOKEN, '***') : String(text)); // the token never goes into a log

/** Files inside the parameters become parts of a form, at any depth. */
function body(params) {
  const files = [];
  const json = (x) => JSON.stringify(x, (_, v) => {
    if (!(v instanceof InputFile)) return v;
    files.push(v);
    return `attach://file${files.length - 1}`;
  });
  const flat = Object.entries(params).filter(([, v]) => v !== undefined).map(([k, v]) => [k, v instanceof InputFile ? JSON.parse(json(v)) : typeof v === 'object' ? json(v) : String(v)]);
  if (!files.length) return { headers: { 'content-type': 'application/json' }, body: JSON.stringify(params) };
  const form = new FormData();
  for (const [k, v] of flat) form.append(k, v);
  files.forEach((f, i) => form.append(`file${i}`, new Blob([f.data], { type: f.type }), f.name));
  return { body: form };
}

async function go(url, options, wait = 60) {
  try { return await fetch(url, { ...options, signal: AbortSignal.timeout(wait * 1000) }); } catch (e) {
    throw new BotApiError(0, hide(`no connection to Telegram: ${e.cause?.code || e.name}`));
  }
}
export async function call(method, params = {}, wait) {
  const r = await go(`${API}/bot${TOKEN}/${method}`, { method: 'POST', ...body(params) }, wait);
  const j = await r.json().catch(() => null);
  if (!j?.ok) throw new BotApiError(j?.error_code || r.status, hide(j?.description || `HTTP ${r.status}`), j?.parameters);
  return j.result;
}
async function download(id) {
  const f = await call('getFile', { file_id: typeof id === 'string' ? id : id.file_id });
  const r = await go(`${API}/file/bot${TOKEN}/${f.file_path}`);
  if (!r.ok) throw new BotApiError(r.status, 'the file could not be downloaded');
  return r;
}
const own = {
  getFileContent: async (id) => new Uint8Array(await (await download(id)).arrayBuffer()),
  getFileStream: async (id) => ({ body: (await download(id)).body }),
};
export const api = new Proxy(own, { get: (o, name) => o[name] || ((params) => call(name, params)) });
