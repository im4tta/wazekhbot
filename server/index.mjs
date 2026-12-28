// Runs the bot on a server of your own, such as a Node.js plan at Anajak Cloud.
// The settings are in the file .env beside this one: BOT_TOKEN=...
import { readFileSync, existsSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

const say = (...x) => console.log(new Date().toISOString().slice(0, 19), ...x);
const stop = (text) => { console.error(`\n${text}\n`); process.exit(1); };

const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13)) stop(`This bot needs Node.js 22.13 or newer. This server has ${process.versions.node}. Choose Node.js 22 or 24 in the Startup tab.`);
process.chdir(import.meta.dirname);
if (existsSync('.env')) for (const line of readFileSync('.env', 'utf8').replace(/^\ufeff/, '').split(/\r?\n/)) {
  const m = /^\s*([A-Z_]+)\s*=\s*["']?(.*?)["']?\s*$/.exec(line);
  if (m && !process.env[m[1]]) process.env[m[1]] = m[2];
}
if (!/^\d+:[\w-]{30,}$/.test(process.env.BOT_TOKEN || '')) stop('No bot token. Make a file named .env beside index.mjs with one line:\nBOT_TOKEN=the token from BotFather');

const { file, kv, sweep, dueTasks, call } = await import('./sdk.mjs');
const schema = await import('./bot/schema.js');
for (const t of Object.values(schema)) for (const q of t.ddl) file.exec(q);
(await import('./bot/lib/config.js')).config.ownServer = true;
const { bot } = await import('./bot/lib/app.js');
const { default: schedules } = await import('./schedules.mjs');

const run = async (what, fn) => { try { await fn(); } catch (e) { say(`${what} failed:`, e?.description || e?.stack || e); } };
const task = (name, input = {}) => run(`task ${name}`, async () => {
  if (!/^[a-z]+$/.test(name)) return;
  await (await import(`./bot/tasks/${name}.js`)).default(input);
});

// ---- the owner: a new database doesn't know yet who may use My Waze
const setting = (key) => file.prepare('SELECT value FROM settings WHERE key = ?').get(key)?.value;
const code = setting('preview') ? null : randomBytes(5).toString('hex');
async function owner(m) {
  if (!code || setting('preview') || m?.chat?.type !== 'private' || m.text?.trim() !== `/owner ${code}`) return false;
  file.prepare("INSERT INTO settings (key, value) VALUES ('preview', ?)").run(String(m.from.id));
  await call('sendMessage', { chat_id: m.chat.id, text: '✅ My Waze is on for you. / Waze របស់ខ្ញុំ បានបើកសម្រាប់អ្នក។\n\n/menu' });
  return true;
}

// ---- times: minute, hour and day of the week, in UTC, as in tgcloud.jsonc
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];
const fits = (cron, d) => {
  const [min, hour, , , day] = cron.split(' ');
  return Number(min) === d.getUTCMinutes() && Number(hour) === d.getUTCHours() && (day === '*' || DAYS[d.getUTCDay()] === day);
};
async function clock() {
  const now = Math.floor(Date.now() / 60000);
  // After a stop, what was missed in the last 6 hours still runs, once.
  const last = Math.max((await kv.get('server:minute')) ?? now - 1, now - 360);
  if (now > last) await kv.set('server:minute', now);
  for (const { task: name, cron } of schedules) {
    for (let t = last + 1; t <= now; t++) if (fits(cron, new Date(t * 60000))) { await task(name); break; }
  }
  for (const [name, input] of dueTasks()) await task(name, input);
  if (now % 60 === 0) sweep();
}
let busy = false;
const tick = async () => { if (busy) return; busy = true; await run('clock', clock); busy = false; };

// ---- messages
let on = true;
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => { if (!on) process.exit(0); on = false; say('stopping'); setTimeout(() => process.exit(0), 3000).unref(); });

const pause = (s) => new Promise((done) => { setTimeout(done, s * 1000); });
let me;
for (let wait = 5; !me; wait = Math.min(wait * 2, 120)) {
  try { me = await call('getMe'); } catch (e) {
    if (e.code === 401 || e.code === 404) stop('Telegram refuses this bot token. Copy it again from BotFather into .env.');
    say(e.description, `- trying again in ${wait} s`);
    await pause(wait);
  }
}
await call('deleteWebhook'); // from now on the messages come here, not to Telegram Serverless
if (!setting('server_ready')) {
  await task('install');
  file.prepare("INSERT INTO settings (key, value) VALUES ('server_ready', '1') ON CONFLICT(key) DO NOTHING").run();
}
say(`@${me.username} is running`);
if (code) say(`To turn on My Waze for yourself, send this to the bot in Telegram:  /owner ${code}`);
setInterval(tick, Number(process.env.TICK_MS) || 10000);
tick();

let offset = (await kv.get('server:offset')) || 0;
while (on) {
  let list;
  try { list = await call('getUpdates', { offset, timeout: 25, allowed_updates: ['message', 'callback_query'] }, 40); } catch (e) {
    if (e.code === 409) say('Another copy of this bot is running, or "tgcloud push" took the messages back. Stop that one, then restart here.');
    else say(e.description);
    await pause(e.parameters?.retry_after || 10);
    continue;
  }
  for (const u of list) {
    offset = u.update_id + 1;
    await kv.set('server:offset', offset); // first, so that a message which stops the bot isn't read again and again
    await run('message', async () => {
      if (u.message && !(await owner(u.message))) await bot.onMessage(u.message);
      if (u.callback_query) await bot.onCallback(u.callback_query);
    });
  }
}
process.exit(0);
