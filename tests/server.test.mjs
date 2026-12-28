// The package for a server of your own, run as a real process against a small stand-in for Telegram.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn, execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, cpSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { PLAIN } from './support/pictures.mjs';
import { readGps } from '../tgcloud/lib/exif.js';

const TOKEN = `123456:${'A'.repeat(35)}`;
const me = { id: 7, first_name: 'Dara', is_bot: false }, chat = { id: 7, type: 'private' };

async function telegram() {
  const t = { calls: [], updates: [], id: 1, refuse: false };
  const server = createServer(async (req, res) => {
    const parts = [];
    for await (const p of req) parts.push(p);
    const raw = Buffer.concat(parts);
    const send = (status, x) => { res.writeHead(status, { 'content-type': 'application/json' }); res.end(JSON.stringify(x)); };
    if (req.url.startsWith(`/file/bot${TOKEN}/`)) return res.end(PLAIN);
    const method = req.url.replace(`/bot${TOKEN}/`, '');
    if (t.refuse || method.includes('/')) return send(401, { ok: false, error_code: 401, description: 'Unauthorized' });
    const type = req.headers['content-type'] || '';
    let params;
    if (type.includes('json')) params = JSON.parse(raw);
    else {
      params = {};
      for (const [k, v] of await new Response(raw, { headers: { 'content-type': type } }).formData()) params[k] = typeof v === 'string' ? v : { name: v.name, type: v.type, bytes: new Uint8Array(await v.arrayBuffer()) };
    }
    if (method === 'getUpdates') {
      for (let i = 0; i < 20; i++) {
        const list = t.updates.filter((u) => u.update_id >= params.offset);
        if (list.length) return send(200, { ok: true, result: list });
        await new Promise((r) => { setTimeout(r, 25); });
      }
      return send(200, { ok: true, result: [] });
    }
    t.calls.push([method, params]);
    if (method === 'getMe') return send(200, { ok: true, result: { id: 1, is_bot: true, username: 'try_bot' } });
    if (method === 'getFile') return send(200, { ok: true, result: { file_id: params.file_id, file_path: 'photos/1.jpg' } });
    return send(200, { ok: true, result: /^send/.test(method) ? { message_id: 100 + t.calls.length, chat, from: { id: 1 }, date: 1 } : true });
  });
  await new Promise((r) => { server.listen(0, '127.0.0.1', r); });
  return Object.assign(t, {
    url: `http://127.0.0.1:${server.address().port}`, close: () => { server.closeAllConnections(); server.close(); },
    say: (extra) => t.updates.push({ update_id: t.id++, message: { message_id: t.id, from: me, chat, date: 1, ...(typeof extra === 'string' ? { text: extra } : extra) } }),
    tap: (data) => t.updates.push({ update_id: t.id++, callback_query: { id: String(t.id), from: me, message: { message_id: 5, chat, text: 'x' }, data } }),
    async until(what, ok) {
      for (let i = 0; i < 200; i++) {
        const hit = t.calls.findLast(([m, p]) => m === what && ok(p));
        if (hit) return hit[1];
        await new Promise((r) => { setTimeout(r, 25); });
      }
      throw new Error(`no ${what}: ${JSON.stringify(t.calls.slice(-4)).slice(0, 900)}`);
    },
  });
}

const dir = mkdtempSync(join(tmpdir(), 'bot-'));
const built = join(dir, 'built');
execFileSync(process.execPath, [join(import.meta.dirname, '../tools/make_server.mjs'), built]);
const running = [];
test.after(() => { running.forEach((p) => p.kill('SIGKILL')); rmSync(dir, { recursive: true, force: true }); });

function start(at, t, env = {}) {
  const { BOT_TOKEN, NODE_OPTIONS, ...clean } = process.env;
  const p = spawn(process.execPath, ['--no-warnings', join(at, 'index.js')], { cwd: tmpdir(), env: { ...clean, NODE_USE_ENV_PROXY: '', TELEGRAM_API: t?.url || 'http://127.0.0.1:1', TICK_MS: '50', ...env } });
  running.push(p);
  p.text = '';
  for (const s of [p.stdout, p.stderr]) s.on('data', (d) => { p.text += d; });
  p.done = new Promise((r) => { p.on('close', r); });
  p.says = async (rx) => { for (let i = 0; i < 200; i++) { const m = rx.exec(p.text); if (m) return m; await new Promise((r) => { setTimeout(r, 25); }); } throw new Error(`never said ${rx}: ${p.text}`); };
  return p;
}
const fresh = (name) => { const at = join(dir, name); cpSync(built, at, { recursive: true }); return at; };

test('without a token, or with a refused one, it says what to do and stops', async () => {
  const at = fresh('a');
  const p = start(at);
  assert.equal(await p.done, 1);
  assert.match(p.text, /Make a file named \.env/);
  const t = await telegram();
  t.refuse = true;
  writeFileSync(join(at, '.env'), `BOT_TOKEN=${TOKEN}\r\n`);
  const q = start(at, t);
  assert.equal(await q.done, 1);
  assert.match(q.text, /refuses this bot token/);
  assert.ok(!q.text.includes(TOKEN));
  t.close();
});

test('it answers, knows its owner, keeps notes, makes files, and remembers after a restart', async () => {
  const t = await telegram();
  const at = fresh('b');
  writeFileSync(join(at, '.env'), `\ufeffBOT_TOKEN="${TOKEN}"\n`);
  let p = start(at, t);
  const [, code] = await p.says(/\/owner (\w{10})/);
  assert.ok(t.calls.some(([m]) => m === 'deleteWebhook'));
  assert.ok(t.calls.some(([m]) => m === 'setMyCommands'), 'the commands are set at the first start');
  t.say('/owner 0000000000');
  t.say(`/owner ${code}`);
  await t.until('sendMessage', (x) => /My Waze is on/.test(x.text));
  t.say({ location: { latitude: 11.55, longitude: 104.92 } });
  await t.until('sendMessage', (x) => /11\.55000, 104\.92000/.test(x.text));
  t.say({ photo: [{ file_id: 'P' }] });
  await t.until('sendMessage', (x) => /1\/6/.test(x.text));
  t.tap('n:f:1');
  const sent = await t.until('sendDocument', () => true);
  assert.match(sent.document.startsWith?.('attach://') ? sent[sent.document.slice(9)].name : '', /^N001-note-1_11\.55000_104\.92000\.jpg$/);
  assert.equal(readGps(sent.file0.bytes).lat, 11.55);
  t.say('/privacy');
  const privacy = await t.until('sendRichMessage', (x) => /ម៉ាស៊ីនមេជួល/.test(JSON.stringify(x)));
  assert.ok(privacy);
  p.kill('SIGTERM');
  assert.equal(await p.done, 0);
  t.calls.length = 0;
  p = start(at, t);
  await p.says(/is running/);
  assert.doesNotMatch(p.text, /\/owner/);
  assert.ok(!t.calls.some(([m]) => m === 'setMyCommands'));
  t.say('/notes');
  const list = await t.until('sendMessage', (x) => /កំណត់ត្រាទីវាល/.test(x.text));
  assert.match(JSON.stringify(list.reply_markup), /n:o:1/);
  assert.ok(!t.calls.some(([m, x]) => m === 'sendMessage' && /11\.55000/.test(x.text)), 'old messages are not answered again');
  assert.doesNotMatch(p.text, /failed|A{35}/);
  p.kill('SIGTERM');
  await p.done;
  t.close();
});

test('timed tasks run once, also a few hours late, and an error does not stop the bot', async () => {
  const t = await telegram();
  const at = fresh('c');
  writeFileSync(join(at, '.env'), `BOT_TOKEN=${TOKEN}`);
  const now = new Date();
  const ago = new Date(now - 3 * 3600000);
  writeFileSync(join(at, 'schedules.mjs'), `export default ${JSON.stringify([{ task: 'nightly', cron: `${ago.getUTCMinutes()} ${ago.getUTCHours()} * * *` }, { task: 'tip', cron: `${ago.getUTCMinutes()} ${ago.getUTCHours()} * * ${['MON', 'TUE'].find((d) => d !== ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'][ago.getUTCDay()])}` }])}`);
  let p = start(at, t);
  await p.says(/is running/);
  await new Promise((r) => { setTimeout(r, 200); });
  assert.doesNotMatch(p.text, /nightly/, 'a first start has missed nothing');
  p.kill('SIGTERM'); await p.done;
  const { DatabaseSync } = await import('node:sqlite');
  const d = new DatabaseSync(join(at, 'data.db'));
  d.prepare("UPDATE _kv SET value = ? WHERE key = 'kv/server:minute'").run(String(Math.floor(now / 60000) - 240));
  d.close();
  p = start(at, t);
  await p.says(/nightly/);
  t.say({ text: '/menu', chat: undefined }); // broken on purpose
  await p.says(/message failed/);
  t.say('/notes');
  await t.until('sendMessage', (x) => /កំណត់ត្រា/.test(x.text));
  await new Promise((r) => { setTimeout(r, 300); });
  assert.equal(p.text.split('nightly finished').length - 1 <= 2, true);
  assert.doesNotMatch(p.text, /^tip/m);
  p.kill('SIGTERM'); await p.done;
  t.close();
});

test('the package holds no token and no data', () => {
  assert.match(readFileSync(join(built, 'package.json'), 'utf8'), /"main": "index.mjs"/);
  assert.throws(() => readFileSync(join(built, '.env')));
  assert.throws(() => readFileSync(join(built, 'data.db')));
});
