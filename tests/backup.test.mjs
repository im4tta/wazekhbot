// The backup of one person's records, and what the bot says without its database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBots } from '../tgcloud/lib/groups.js';
import { tellWhenDown, DOWN } from '../tgcloud/lib/down.js';
import { fromUtf8, readBackup } from '../tgcloud/lib/backup.js';
import { makeDb } from './support/db.mjs';
import { makeTelegram, makeCache, plain } from './support/telegram.mjs';
import { world, admin, dara, sophea, GROUP } from './support/world.mjs';

const DAY = 86400;
const bytes = (s) => new TextEncoder().encode(s);
const datas = (m) => (m.reply_markup?.inline_keyboard || []).flat().map((b) => b.callback_data).filter(Boolean);
const all = (w, id) => [...w.tg.chats.get(id).messages.values()].filter((m) => m.from.id === w.tg.me.id);
const files = (w, id) => all(w, id).filter((m) => m.document);

async function person() {
  const w = await world({ connect: false });
  await w.bot.store.setSetting('preview', `${dara.id},${sophea.id}`);
  for (const u of [dara, sophea]) await w.dm(u, '/lang en');
  w.me = async (u = dara) => JSON.parse(await w.bot.store.getSetting(`me:${u.id}`) || 'null');
  w.send = (u, content, name = 'my-waze.json', id = `F${w.tg.files.size}`) => {
    w.tg.files.set(id, bytes(content));
    return w.dm(u, { document: { file_id: id, file_name: name, file_size: bytes(content).length } });
  };
  w.tap = async (u, d) => { w.later(3); return w.press(w.last(u.id), u, `^${d}$`); };
  return w;
}
async function filled(w) {
  await w.dm(dara, '1200');
  await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, 'y:check:ok'));
  await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, 'y:slip:ok'));
  await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, 'y:aim:5'));
  await w.dm(dara, { location: { latitude: 11.55, longitude: 104.92 } });
  await w.tap(dara, 'y:note:1');
  await w.dm(dara, 'ផ្លូវបិទ <b>"x" & y');
  await w.dm(dara, { photo: [{ file_id: 'PIC', width: 9, height: 9 }] });
  await w.dm(dara, '/start sc_angre');
  for (const d of ['y:zleg:angre.a', 'y:zl:angre.a.es', 'y:zl:angre.a.y', 'y:zl:angre.a.30', 'y:zl:angre.a.h0']) await w.tap(dara, d);
}
const open = async (w, u = dara) => { await w.dm(u, '/menu'); await w.tap(u, 'y'); await w.tap(u, 'y:backup'); };

test('a backup sent back restores everything, after a question', async () => {
  const w = await person();
  await filled(w);
  const before = await w.me();
  await open(w);
  await w.tap(dara, 'y:backup:now');
  const doc = files(w, dara.id).at(-1);
  assert.match(doc.document.name, /^my-waze-\d{4}-\d\d-\d\d\.json$/);
  assert.match(doc.caption, /send this file back/);
  assert.ok(!doc.document.data.includes(`"${dara.id}"`) && !doc.document.data.includes(dara.first_name), 'no name in the file');
  await w.bot.store.setSetting(`me:${dara.id}`, null); // the data is lost
  await w.send(dara, doc.document.data);
  assert.match(w.last(dara.id).text, /Restore this file\?.*1 places · 1 schools.*0 places · 0 schools/s);
  assert.equal((await w.me()).places.length, 0, 'nothing changes before the tap');
  await w.tap(dara, 'y:restore:yes');
  assert.match(w.last(dara.id).text, /records are restored/);
  const after = await w.me();
  for (const k of ['edits', 'aim', 'checks', 'checkDay', 'told', 'steps', 'places', 'schools', 'last']) assert.deepEqual(after[k], before[k], k);
  assert.equal(after.places[0].note, 'ផ្លូវបិទ <b>"x" & y');
  await w.tap(dara, 'y:places');
  await w.tap(dara, 'y:place:1');
  assert.match(w.last(dara.id).text, /ផ្លូវបិទ/);
  await w.dm(dara, { location: { latitude: 11.56, longitude: 104.93 } });
  assert.deepEqual((await w.me()).places.map((p) => p.i), [1, 2]);
});

test('a file from before the self-check is still read', async () => {
  const w = await person();
  await w.send(dara, JSON.stringify({ bot: 'waze-kh-help', version: 1, made_at: '2026-12-27T12:00:00.000Z', me: { edits: 1200, base: 1100, goal: 500, remind: true, backup: true, steps: ['hello'], week: 2900, done: 2, doneDay: 20300, fixed: 4, last: 1, places: [{ i: 1, lat: 11.55, lon: 104.92, zoom: 17, note: 'x', t: 5, objects: {} }], schools: { angre: { t: 5, sign: 'n' } } } }));
  assert.match(w.last(dara.id).text, /Restore this file\?.*1 places · 1 schools/s);
  await w.tap(dara, 'y:restore:yes');
  const me = await w.me();
  assert.deepEqual([me.edits, me.aim, me.checks, me.told, me.remind, me.steps, me.places[0].note, me.schools.angre.sign], [1200, 2, 0, 0, true, ['hello'], 'x', 'n']);
  assert.equal(me.goal, undefined);
});

test('cancel, an old question and a file that is gone change nothing', async () => {
  const w = await person();
  await filled(w);
  await open(w);
  await w.tap(dara, 'y:backup:now');
  const data = files(w, dara.id).at(-1).document.data;
  await w.dm(dara, '1300');
  await w.send(dara, data, 'a.json', 'ONE');
  await w.tap(dara, 'y:restore:no');
  assert.equal((await w.me()).edits, 1300);
  await w.send(dara, data, 'a.json', 'TWO');
  const asked = w.last(dara.id);
  w.later(2 * 3600);
  await w.press(asked, dara, '^y:restore:yes$');
  assert.match(w.last(dara.id).text, /too old/);
  await w.send(dara, data, 'a.json', 'THREE');
  w.tg.files.delete('THREE');
  await w.tap(dara, 'y:restore:yes');
  assert.match(w.last(dara.id).text, /Nothing was changed/);
  assert.equal((await w.me()).edits, 1300);
});

test('a wrong or changed file is refused or cleaned', async () => {
  const w = await person();
  for (const bad of ['', '{', '[]', '{"bot":"other","version":1,"me":{}}', '{"bot":"waze-kh-help","version":2,"me":{}}', '{"bot":"waze-kh-help","version":1,"me":[]}']) {
    await w.send(dara, bad);
    assert.match(w.last(dara.id).text, /isn’t a backup file/, bad);
  }
  w.later(60);
  await w.dm(dara, { document: { file_id: 'BIG', file_name: 'x.json', file_size: 5e7 } });
  assert.match(w.last(dara.id).text, /isn’t a backup file/);
  assert.ok(!w.tg.calls.some(([n, id]) => n === 'getFileContent' && id === 'BIG'), 'a big file is not fetched');
  const nasty = { bot: 'waze-kh-help', version: 1, made_at: '<b>x', me: {
    edits: 'x', goal: 7, aim: 99, checks: 500, told: 'many', checkDay: -4, remind: 'yes', steps: ['hello', 'zzz'], done: -1, at: { k: 'angre' }, group: true, last: 99,
    places: [{ i: 5, lat: 11.5, lon: 104.9, zoom: 99, note: 'n'.repeat(999), photo: 'a b', objects: { segments: '1,2', '<x>': '1', venues: '1&x=2' } }, { lat: 'a', lon: 1 }, null],
    schools: { angre: { d: { a: { ev: 's', t: 5, sign: 'y', speed: 99, hours: 5, start: { lat: 999, lon: 1 }, end: 'x' }, c: { ev: 's' } } }, nosuch: { sign: 'y' }, viet: 'x', __proto__: { sign: 'y' } } } };
  await w.send(dara, JSON.stringify(nasty));
  await w.tap(dara, 'y:restore:yes');
  const me = await w.me();
  assert.deepEqual([me.edits, me.aim, me.checks, me.told, me.checkDay, me.remind, me.steps, me.done, me.at, me.last], [null, 2, 0, 0, 0, false, ['hello'], 0, null, 1]);
  assert.deepEqual(me.places, [{ i: 1, lat: 11.5, lon: 104.9, zoom: 17, note: 'n'.repeat(200), t: 0, objects: { segments: '1,2' } }]);
  assert.deepEqual(me.schools, { angre: { t: 0, d: { a: { ev: 's', t: 5, sign: 'y', end: 'x' } } } });
  for (const d of ['y:places', 'y:place:1']) await w.tap(dara, d);
  await w.dm(dara, '/start sc_angre');
  assert.doesNotMatch(w.last(dara.id).text, /undefined|NaN|\[object/);
  assert.equal(readBackup('{"bot":"waze-kh-help","version":1,"me":{"places":7,"schools":[1]}}', { steps: [], aims: [], isSchool: () => true, maxPlaces: 9 }).me.places.length, 0);
});

test('the weekly file goes only to people who asked, once every seven days', async () => {
  const w = await person();
  await w.dm(sophea, '10');
  await open(w);
  await w.tap(dara, 'y:backup:week');
  assert.match(w.last(dara.id).text, /Turned on/);
  await w.bot.remind();
  assert.equal(files(w, dara.id).length, 1);
  for (let i = 0; i < 6; i++) { w.later(DAY); await w.bot.remind(); }
  assert.equal(files(w, dara.id).length, 1);
  w.tg.fail.set('sendDocument', 'Internal error');
  w.later(DAY); await w.bot.remind();
  w.tg.fail.clear();
  assert.equal(files(w, dara.id).length, 1);
  w.later(DAY); await w.bot.remind();
  assert.equal(files(w, dara.id).length, 2, 'a file that failed is tried again the next day');
  assert.equal(files(w, sophea.id).length, 0);
  await open(w);
  await w.tap(dara, 'y:backup:week');
  w.later(30 * DAY); await w.bot.remind();
  assert.equal(files(w, dara.id).length, 2);
});

test('people without My Waze and other files are treated as before', async () => {
  const w = await person();
  await w.dm(admin, '/lang en');
  await w.send(admin, '{"bot":"waze-kh-help","version":1,"me":{}}');
  assert.doesNotMatch(w.last(admin.id).text, /Restore|backup/i);
  await w.send(dara, 'hello', 'notes.pdf');
  assert.doesNotMatch(w.last(dara.id).text, /backup file/);
  assert.equal(fromUtf8(bytes('ខ្មែរ 😀 "a"')), 'ខ្មែរ 😀 "a"');
  assert.equal(fromUtf8(new Uint8Array([255, 254])), '');
});

function guarded() {
  let t = 1798000000;
  const now = () => t;
  const real = makeDb(), tg = makeTelegram({ now }), cache = makeCache(now);
  const s = { tg, down: true, logs: [], later: (n) => { t += n; } };
  const db = Object.fromEntries(['run', 'all', 'get'].map((k) => [k, async (...a) => { if (s.down) throw new Error('Sqlite error'); return real[k](...a); }]));
  const rest = { db, api: tg.api, cache, log: (x) => s.logs.push(x) };
  s.bots = createBots({ ...rest, now, makeFile: (data, name) => ({ data, name }), later: () => {} });
  s.bot = tellWhenDown(s.bots, rest);
  tg.addChat({ id: GROUP, type: 'supergroup', title: 'G', is_forum: true }, { members: [dara], admins: [] });
  tg.addChat({ id: dara.id, type: 'private', first_name: 'Dara' });
  s.sent = (id) => [...tg.chats.get(id).messages.values()].filter((m) => m.from.id === tg.me.id);
  s.dm = (extra) => s.bot.onMessage(tg.message(dara.id, dara, extra));
  return s;
}

test('without the database the person is told, in both languages, and not over and over', async () => {
  const s = guarded();
  await s.dm({ text: '/start' });
  assert.equal(s.sent(dara.id).length, 1);
  assert.match(s.sent(dara.id)[0].text, /មិនដំណើរការ.*database is down.*not saved/s);
  assert.equal(s.sent(dara.id)[0].reply_markup.inline_keyboard[0][0].web_app.url.slice(0, 8), 'https://');
  await s.dm({ text: 'hello' });
  await s.dm({ location: { latitude: 11.5, longitude: 104.9 } });
  assert.equal(s.sent(dara.id).length, 1);
  s.later(601);
  await s.dm({ text: 'hello' });
  assert.equal(s.sent(dara.id).length, 2);
  await s.bot.onCallback(s.tg.press(s.sent(dara.id)[0], dara, 'm'));
  assert.deepEqual([s.tg.toasts.length, s.tg.toasts[0].show_alert, s.tg.toasts[0].text], [1, true, DOWN.tap]);
  await s.bot.onMessage(s.tg.message(GROUP, dara, { text: '/menu' }));
  assert.equal(s.sent(GROUP).length, 0, 'nothing in a group');
  assert.ok(s.logs.some((x) => /database down: Sqlite error/.test(x)));
  s.down = false;
  await s.dm({ text: '/start' });
  assert.doesNotMatch(s.sent(dara.id).at(-1).text, /database is down/);
  assert.ok(plain(DOWN.text) && DOWN.tap.length <= 200);
});

test('another mistake is not called a database fault, and a failed notice does no harm', async () => {
  const s = guarded();
  s.down = false;
  const broken = tellWhenDown({ onMessage: async () => { throw new Error('a bug'); }, onCallback: async () => {}, install: () => 'ok' }, { db: { get: async () => ({ ok: 1 }) }, api: s.tg.api });
  await assert.rejects(broken.onMessage({ chat: { type: 'private', id: dara.id }, from: dara }), /a bug/);
  assert.equal(broken.install(), 'ok');
  s.down = true;
  s.tg.fail.set('sendMessage', 'blocked');
  await s.dm({ text: '/start' });
  assert.equal(s.sent(dara.id).length, 0);
});
