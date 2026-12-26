// "My Waze", the private helper for one editor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TASKS, STEPS, COACH_TEXTS } from '../tgcloud/lib/coach.js';
import { SCHOOLS } from '../tgcloud/lib/schools.js';
import { CARDS } from '../tgcloud/lib/cards.js';
import { T } from '../tgcloud/lib/texts.js';
import { plain } from './support/telegram.mjs';
import { world, admin, dara, sophea, GROUP, LINK } from './support/world.mjs';

const datas = (m) => (m.reply_markup?.inline_keyboard || []).flat().map((b) => b.callback_data).filter(Boolean);
async function mine() {
  const w = await world();
  await w.bot.store.setSetting('preview', String(dara.id));
  return w;
}

test('both languages say the same things, tasks point to real cards, links are official', () => {
  assert.deepEqual(Object.keys(COACH_TEXTS.km), Object.keys(COACH_TEXTS.en));
  for (const t of TASKS) {
    assert.ok(t.km && t.en && (t.card || t.url || t.open || t.zones));
    if (t.card) assert.ok(CARDS.some((c) => c.key === t.card), t.card);
  }
  for (const x of [...TASKS, ...STEPS]) if (x.url) assert.match(x.url, /^https:\/\/(www\.waze\.com|support\.google\.com\/waze|skillshop\.exceedlms\.com)\//);
});

test('only chosen people see it', async () => {
  const w = await mine();
  await w.dm(sophea, '/menu');
  assert.ok(!datas(w.last(sophea.id)).includes('y'));
  const before = w.tg.chats.get(sophea.id).messages.size;
  await w.bot.onCallback(w.tg.press(w.last(sophea.id), sophea, 'y'));
  assert.equal(w.tg.chats.get(sophea.id).messages.size, before);
  await w.dm(sophea, '1250');
  assert.equal(await w.bot.store.getSetting(`me:${sophea.id}`), null);
  await w.hidden(dara, '/menu');
  assert.ok(!datas(w.lastHidden()).includes('y'), 'not in the group');
});

test('edits, goal, task and steps, in both languages', async () => {
  const w = await mine();
  const tap = async (d) => { await w.press(w.last(dara.id), dara, `^${d}$`); return w.last(dara.id); };
  await w.dm(dara, '/lang en');
  await tap('y');
  await tap('y:count');
  await w.dm(dara, '2,900');
  assert.match(w.last(dara.id).text, /To level 3?2/);
  assert.match(w.last(dara.id).text, /100 to go/);
  await tap('y:goal'); await tap('y:goal:50');
  await w.dm(dara, '៣០២០');
  assert.match(w.last(dara.id).text, /enough edits for level 2/);
  assert.match(w.last(dara.id).text, /120 \/ 50/);
  const first = (await tap('y:task')).text;
  assert.notEqual((await tap('y:other')).text, first);
  assert.match((await tap('y:done')).text, /Well done/);
  assert.ok(!datas(w.last(dara.id)).includes('y:done'));
  await tap('y'); await tap('y:steps'); await tap('y:steps:hello'); await tap('y');
  assert.match(w.last(dara.id).text, /1 \/ 6/);
  await w.dm(dara, '/lang km');
  for (const d of ['y', 'y:count', 'y', 'y:goal', 'y', 'y:steps', 'y', 'y:task']) await tap(d);
  w.later(7 * 86400);
  await tap('y');
  assert.match(w.last(dara.id).text, /0 \/ 50/, 'a new week starts at zero');
  // A link is still a report.
  await w.dm(dara, LINK);
  assert.ok(datas(w.last(dara.id)).some((d) => /^f:/.test(d)));
});

test('the reminder comes only when asked for and not after the task is done; /forget removes it all', async () => {
  const w = await mine();
  const size = () => w.tg.chats.get(dara.id).messages.size;
  await w.dm(dara, '/menu');
  await w.press(w.last(dara.id), dara, '^y$');
  let n = size();
  await w.bot.remind();
  assert.equal(size(), n);
  await w.press(w.last(dara.id), dara, '^y:remind$');
  await w.bot.remind();
  assert.equal(size(), n + 1);
  await w.press(w.last(dara.id), dara, '^y:done$');
  await w.bot.remind();
  assert.equal(size(), n + 1);
  w.later(86400);
  await w.bot.remind();
  assert.equal(size(), n + 2);
  await w.bot.store.forget(dara.id);
  assert.equal(await w.bot.store.getSetting(`me:${dara.id}`), null);
  await w.bot.remind();
  assert.equal(size(), n + 2);
});

async function alone() {
  const w = await mine();
  await w.inTopic(admin, 11, { text: '/setup' });
  await w.press(w.last(GROUP), dara, '^su:pause$');
  assert.equal((await w.bot.store.home()).chat, GROUP, 'members cannot pause');
  await w.press(w.last(GROUP), admin, '^su:pause$');
  return w;
}

test('a paused group gets nothing, and one tap brings it back', async () => {
  const w = await alone();
  const n = w.tg.chats.get(GROUP).messages.size;
  await w.bot.tip(); await w.bot.weekly();
  await w.inTopic(sophea, 11, { text: LINK });
  assert.equal(w.tg.chats.get(GROUP).messages.size, n + 1, 'only the member’s own message');
  await w.hidden(sophea, `/fix ${LINK}`);
  assert.equal(w.lastHidden().text, plain(T.km.groupPaused));
  assert.equal((await w.db.get('SELECT count(*) AS n FROM requests', {})).n, 0);
  await w.inTopic(admin, 11, { text: '/setup' });
  await w.press(w.last(GROUP), dara, '^su:resume$');
  assert.equal((await w.bot.store.home()).chat, null);
  await w.press(w.last(GROUP), admin, '^su:resume$');
  assert.deepEqual(await w.bot.store.home(), { chat: GROUP, reports: 11, help: 12, tips: 13 });
});

test('without a group, places go on a private list', async () => {
  const w = await alone();
  const n = w.tg.chats.get(GROUP).messages.size;
  const tap = async (d) => { await w.press(w.last(dara.id), dara, `^${d}$`); return w.last(dara.id); };
  await w.dm(dara, '/start');
  assert.ok(!datas(w.last(dara.id)).includes('o') && !datas(w.last(dara.id)).includes('h:mine'));
  await tap('y:add');
  await w.dm(dara, `${LINK} missing alley`);
  assert.match(w.last(dara.id).text, /missing alley/);
  const urls = w.last(dara.id).reply_markup.inline_keyboard.flat().map((b) => b.url).filter(Boolean);
  assert.match(urls[0], /waze\.com\/editor\?env=row&lat=13\.3633&lon=103\.8564.*segments=123456/);
  await w.dm(dara, { location: { latitude: 11.55, longitude: 104.91 } });
  await w.dm(dara, { photo: [{ file_id: 'PIC', width: 900, height: 900 }] });
  await tap('y:photo:2');
  await w.dm(dara, '/menu'); await tap('y:places'); await tap('y:place:2'); await tap('y:note:2');
  await w.dm(dara, '<b>one way</b> 50');
  assert.match(w.last(dara.id).text, /<b>one way<\/b> 50|one way/);
  assert.equal(JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`)).places[1].note, '<b>one way</b> 50');
  await tap('y:fixed:2');
  await tap('y:place:1'); await tap('y:drop:1');
  assert.deepEqual(JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`)).places, []);
  await tap('y');
  for (let i = 0; i < 10; i++) await w.dm(dara, `${LINK} n${i}`);
  await tap('y:places'); await tap('y:places:1'); await tap('y:places:0');
  w.later(60);
  // Every task can be shown without a group.
  await tap('y'); await tap('y:task');
  for (let i = 0; i < TASKS.length; i++) assert.ok(!datas(await tap('y:other')).includes('o'));
  assert.equal(w.tg.chats.get(GROUP).messages.size, n, 'the group sees none of it');
});

test('school zones: only what the person saw becomes a request', async () => {
  const w = await alone();
  const tap = async (d) => { await w.press(w.last(dara.id), dara, `^${d}$`); return w.last(dara.id); };
  const saved = async () => JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`));
  await w.dm(dara, '/lang en');
  await tap('y:zones'); await tap('y:zone:stueng');
  assert.ok(!('schools' in ((await w.bot.store.getSetting(`me:${dara.id}`)) ? await saved() : {})) || !(await saved()).schools.stueng, 'looking records nothing');
  await tap('y:here:stueng');
  await w.dm(dara, 'https://www.google.com/maps?q=12.7111,104.8887');
  assert.match(w.last(dara.id).text, /don’t use a Google Maps link/);
  assert.equal((await saved()).schools.stueng, undefined);
  await w.dm(dara, { location: { latitude: 12.7111, longitude: 104.8887 } });
  await w.dm(dara, { photo: [{ file_id: 'SIGN', width: 900, height: 900 }] });
  assert.equal((await saved()).schools.stueng.photo, 'SIGN');
  assert.doesNotMatch(w.last(dara.id).text, /School Zone request/);
  await tap('y:zset:stueng.y');
  assert.doesNotMatch(w.last(dara.id).text, /School Zone request/);
  await tap('y:zset:stueng.30');
  assert.match(w.last(dara.id).text, /School Zone request: Stueng Sen High School.*30 km\/h.*lat=12\.7111&lon=104\.8887/s);
  await tap('y:zphoto:stueng');
  // The next location is an ordinary place again.
  await w.dm(dara, { location: { latitude: 11.55, longitude: 104.91 } });
  assert.equal((await saved()).places.length, 1);
  await w.dm(dara, '/menu'); await tap('y:zones'); await tap('y:zone:tompor'); await tap('y:zset:tompor.n');
  assert.match(w.last(dara.id).text, /A school alone isn’t enough/);
  await w.dm(dara, '/lang km');
  await tap('y:zones'); await tap('y:zone:stueng'); await tap('y:zset:stueng.x');
  assert.equal((await saved()).schools.stueng, undefined);
  await tap('y:zones');
  for (const s of SCHOOLS) { assert.ok(!('lat' in s)); if (s.url) assert.match(s.url, /^https:/); else assert.ok(!s.by && !s.speed); await tap(`y:zone:${s.key}`); await tap('y:zones'); }
});

test('a planned school zone is shown as not confirmed', async () => {
  const w = await alone();
  await w.dm(dara, '/lang en'); await w.dm(dara, '/menu');
  for (const d of ['y:zones', 'y:zone:teabanh']) await w.press(w.last(dara.id), dara, `^${d}$`);
  assert.match(w.last(dara.id).text, /30 km\/h \(planned, not confirmed as finished\)/);
  assert.equal(new Set(SCHOOLS.map((s) => s.key)).size, SCHOOLS.length);
});

test('every request fits in a copy button', async () => {
  const w = await alone();
  await w.dm(dara, '/lang en');
  const all = Object.fromEntries(SCHOOLS.map((s) => [s.key, { lat: 12.12345, lon: 104.12345, sign: 'y', speed: 0, t: 1800000000 }]));
  await w.bot.store.setSetting(`me:${dara.id}`, JSON.stringify({ schools: all }));
  for (const s of SCHOOLS) {
    await w.dm(dara, '/menu');
    await w.press(w.last(dara.id), dara, '^y:zones$');
    await w.press(w.last(dara.id), dara, `^y:zone:${s.key}$`);
    const said = /School Zone request:.*?zoomLevel=17/s.exec(w.last(dara.id).text)[0];
    assert.ok(said.length <= 256, `${s.key} ${said.length}`);
  }
});
