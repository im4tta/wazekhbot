// "My Waze", the private helper for one editor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TASKS, STEPS, CHECKS, AIMS, COACH_TEXTS } from '../tgcloud/lib/coach.js';
import { SCHOOLS } from '../tgcloud/lib/schools.js';
import { ROAD_SCHOOLS, SCHOOL_PROVINCES } from '../tgcloud/lib/roadschools.js';
import { PHNOM_PENH } from '../tgcloud/lib/phnompenh.js';
import { inCambodia } from '../tgcloud/lib/link.js';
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

test('edits, task and steps, in both languages', async () => {
  const w = await mine();
  const tap = async (d) => { await w.press(w.last(dara.id), dara, `^${d}$`); return w.last(dara.id); };
  await w.dm(dara, '/lang en');
  await tap('y');
  await tap('y:count');
  await w.dm(dara, '2,900');
  assert.match(w.last(dara.id).text, /To level 3?2/);
  assert.match(w.last(dara.id).text, /100 to go/);
  await w.dm(dara, '៣០២០');
  assert.match(w.last(dara.id).text, /enough edits for level 2/);
  const first = (await tap('y:task')).text;
  assert.notEqual((await tap('y:other')).text, first);
  assert.match((await tap('y:done')).text, /Well done/);
  assert.ok(!datas(w.last(dara.id)).includes('y:done'));
  await tap('y'); await tap('y:steps'); await tap('y:steps:hello'); await tap('y');
  assert.match(w.last(dara.id).text, /1 \/ 6/);
  await w.dm(dara, '/lang km');
  for (const d of ['y', 'y:count', 'y', 'y:aim', 'y', 'y:check', 'y', 'y:steps', 'y', 'y:task']) await tap(d);
  // A link is still a report.
  await w.dm(dara, LINK);
  assert.ok(datas(w.last(dara.id)).some((d) => /^f:/.test(d)));
});

test('the week counts days of checking one’s own work, never edits', async () => {
  const w = await mine();
  const record = async () => JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`));
  const tap = async (d) => { await w.press(w.last(dara.id), dara, `^${d}$`); return w.last(dara.id); };
  for (const L of ['km', 'en']) assert.ok(CHECKS.every((c) => c[L]) && COACH_TEXTS[L].askAim);
  await w.dm(dara, '/lang en');
  assert.match((await tap('y')).text, /checked my work this week.{0,20}0 \/ 2/);
  await w.dm(dara, '1000');
  await w.dm(dara, '9000');
  assert.match(w.last(dara.id).text, /checked my work this week.{0,20}0 \/ 2/, 'more edits change nothing here');
  await tap('y:aim');
  assert.deepEqual(datas(w.last(dara.id)).filter((d) => /^y:aim:/.test(d)), AIMS.map((n) => `y:aim:${n}`));
  await tap('y:aim:1');

  // It counts only when every line is ticked, and a tick can be taken back.
  await tap('y:check');
  const lines = CHECKS.map((c, i) => 1 << i);
  assert.ok(!datas(w.last(dara.id)).includes('y:check:ok'));
  let ticks = 0;
  for (const one of lines) {
    assert.ok(!datas(w.last(dara.id)).includes('y:check:ok'), 'not before the last line');
    ticks += one;
    await tap(`y:check:${ticks}`);
  }
  assert.ok(datas(w.last(dara.id)).includes('y:check:ok'));
  await tap(`y:check:${ticks - 1}`);
  assert.ok(!datas(w.last(dara.id)).includes('y:check:ok'), 'a tick taken back');
  await tap(`y:check:${ticks}`);
  assert.equal((await record()).checks, 0, 'nothing is stored before the end');
  assert.match((await tap('y:check:ok')).text, /1 \/ 1 🎉/);
  await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, 'y:check:ok'));
  assert.equal((await record()).checks, 1, 'once a day');
  await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, 'y:check:zzz'));
  assert.doesNotMatch(w.last(dara.id).text, /✅|NaN|undefined/, 'an unknown button ticks nothing');

  // A mistake: put it right, or tell the team.
  await tap('y:slip');
  assert.match(w.last(dara.id).text, /tell the team soon/);
  assert.match(w.last(dara.id).text, /paste the Map Editor link/);
  assert.equal((await record()).told, 0);
  await tap('y:slip:ok');
  assert.match(w.last(dara.id).text, /told the team about.{0,20}1/);
  w.later(86400);
  await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, 'y:check:ok'));
  assert.equal((await record()).checks, 2);
  w.later(7 * 86400);
  await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, 'y'));
  assert.match(w.last(dara.id).text, /0 \/ 1/, 'a new week starts at zero');
  assert.equal((await record()).edits, 9000);
});

test('a record and a button from when the goal was a number of edits still work', async () => {
  const w = await mine();
  await w.dm(dara, '/lang en');
  const old = { edits: 1200, base: 1100, goal: 250, remind: true, steps: ['hello'], week: 1, done: 3, doneDay: 9, fixed: 2, places: [{ i: 1, lat: 11.55, lon: 104.92, zoom: 17, t: 5, objects: {} }], schools: {}, last: 1 };
  await w.bot.store.setSetting(`me:${dara.id}`, JSON.stringify(old));
  await w.dm(dara, '/menu');
  await w.press(w.last(dara.id), dara, '^y$');
  assert.match(w.last(dara.id).text, /0 \/ 2/);
  assert.match(w.last(dara.id).text, /1,200/);
  assert.match(w.last(dara.id).text, /1 \/ 6/);
  assert.doesNotMatch(w.last(dara.id).text, /250|NaN|undefined/);
  for (const d of ['y:goal', 'y:goal:50', 'y:goal:2']) {
    await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, d));
    assert.match(w.last(dara.id).text, /How many|how many days/i, d);
  }
  await w.press(w.last(dara.id), dara, '^y:aim:3$');
  const me = JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`));
  assert.deepEqual([me.aim, me.edits, me.remind, me.steps, me.places.length], [3, 1200, true, ['hello'], 1]);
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
  for (let i = 0; i < 10; i++) await w.dm(dara, `${LINK.replace('13.36330', `13.3${40 + i}`)} n${i}`);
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
  const every = [...SCHOOLS.map((s) => s.key).filter((k) => !PHNOM_PENH.some((g) => g.key === k)), ...ROAD_SCHOOLS.map(([k]) => k)];
  const all = Object.fromEntries(every.map((k) => [k, { lat: 12.12345, lon: 104.12345, sign: 'y', speed: 0, t: 1800000000 }]));
  await w.bot.store.setSetting(`me:${dara.id}`, JSON.stringify({ schools: all }));
  for (const k of every) {
    w.later(60);
    await w.dm(dara, `/start sc_${k}`);
    const said = /School Zone request:.*?zoomLevel=17/s.exec(w.last(dara.id).text)[0];
    assert.ok(said.length <= 256, `${k} ${said.length}`);
  }
});

test('the list of schools beside national roads is whole', () => {
  assert.equal(ROAD_SCHOOLS.length, 242);
  const keys = [...ROAD_SCHOOLS.map(([k]) => k), ...SCHOOLS.map((s) => s.key)];
  assert.equal(new Set(keys).size, keys.length, 'no key is used twice');
  for (const [key, road, km, en, levels, province, district, lat, lon, unsure] of ROAD_SCHOOLS) {
    assert.match(key, /^\d{11}$/);
    assert.match(road, /^\d{1,2}[A-Z]?$/);
    assert.match(km, /[\u1780-\u17ff]/);
    assert.match(en, /^[\x20-\x7e]+$/, en);
    assert.match(levels, /^[PSH]+$/);
    assert.ok(SCHOOL_PROVINCES[province] && district && inCambodia(lat, lon) && [0, 1].includes(unsure), key);
  }
});

test('schools beside national roads: by road, near me, my own list, and only what was seen is sent on', async () => {
  const w = await alone();
  const tap = async (d) => { w.later(5); await w.press(w.last(dara.id), dara, `^${d.replace('.', '\\.')}$`); return w.last(dara.id); };
  const saved = async () => JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`));
  const zones = (m) => datas(m).filter((d) => d.startsWith('y:zone:')).map((d) => d.slice(7));
  await w.dm(dara, '/lang en');
  assert.deepEqual(zones(await tap('y:zones')), SCHOOLS.map((s) => s.key), 'the project schools are still there');
  // By road: every school of every road can be reached.
  const roads = datas(await tap('y:zroads')).filter((d) => d.startsWith('y:zroad:'));
  const seen = new Set();
  for (const road of roads) {
    let m = await tap(road);
    for (let page = 1; ; page++) {
      zones(m).forEach((k) => seen.add(k));
      if (!datas(m).includes(`${road}.${page}`)) break;
      m = await tap(`${road}.${page}`);
    }
    await tap('y:zroads');
  }
  assert.equal(seen.size, 242);
  // A school from the list: no claim, no request before someone looked, and never the list's own point.
  await tap('y:zroad:6');
  let m = await tap('y:zone:17071002901');
  assert.match(m.text, /doesn’t say there is a school zone/);
  assert.match(m.text, /OpenStreetMap/);
  assert.equal((await w.bot.store.getSetting(`me:${dara.id}`) || '').includes('17071002901'), false);
  await tap('y:here:17071002901');
  await w.dm(dara, { location: { latitude: 13.43999, longitude: 103.73999 } });
  await tap('y:zset:17071002901.y');
  m = await tap('y:zset:17071002901.30');
  assert.match(m.text, /School Zone request: Puok High School, Puok, Siem Reap.*lat=13\.43999&lon=103\.73999/s);
  m = await tap('y:zset:17071002901.d');
  assert.doesNotMatch(m.text, /School Zone request/);
  assert.equal((await saved()).schools['17071002901'].done, true);
  await tap('y:zroad:6'); await tap('y:zroads'); await tap('y:zones');
  assert.deepEqual(zones(await tap('y:zmine')), ['17071002901']);
  await tap('y:zones');
  // Near me: nearest first, and the location is used once and not kept.
  await tap('y:znear');
  await w.dm(dara, { location: { latitude: 13.4356, longitude: 103.7398 } });
  m = w.last(dara.id);
  assert.equal(zones(m)[0], '17071002901');
  assert.equal(zones(m).length, 8);
  assert.equal((await saved()).near, 0);
  assert.equal((await saved()).places.length, 0);
  assert.ok(!JSON.stringify(await saved()).includes('103.7398'), 'not kept');
  await w.dm(dara, { location: { latitude: 11.55, longitude: 104.91 } });
  assert.equal((await saved()).places.length, 1, 'the next location is an ordinary place');
  // Asking for schools near me and then leaving it: ten minutes later a location is a place again.
  await w.dm(dara, '/menu'); await tap('y:zones'); await tap('y:znear');
  w.later(601);
  await w.dm(dara, { location: { latitude: 11.56, longitude: 104.92 } });
  assert.equal((await saved()).places.length, 2);
  // The same screens in Khmer.
  await w.dm(dara, '/lang km'); await w.dm(dara, '/menu');
  for (const d of ['y:zones', 'y:zroads', 'y:zroad:21A']) assert.doesNotMatch((await tap(d)).text, /undefined|NaN/);
});

test('Road Check opens a school in the private chat', async () => {
  const w = await alone();
  await w.dm(dara, '/lang en');
  await w.dm(dara, '/start sc_12010816901');
  assert.match(w.last(dara.id).text, /Boeung Trabek High School/);
  await w.dm(dara, '/start sc_stueng');
  assert.match(w.last(dara.id).text, /Stueng Sen High School/);
  await w.dm(dara, '/start sc_nosuchschool');
  assert.ok(datas(w.last(dara.id)).includes('y:znear'), 'an unknown school shows the list');
});

test('Phnom Penh: every claim has a kind, a page and both languages, and the points are marked as rough', () => {
  assert.deepEqual(PHNOM_PENH.map((g) => g.key), ['angre', 'thmey', 'prekleap', 'viet', 'pochen']);
  for (const g of PHNOM_PENH) {
    assert.ok(SCHOOLS.some((s) => s.key === g.key));
    assert.ok(inCambodia(g.near.lat, g.near.lon) && g.near.page && g.dirs.length === 2);
    for (const [kind, page, km, en] of g.claims) {
      assert.ok(['says', 'photo', 'gap'].includes(kind) && page >= 1 && page <= 36);
      assert.match(km, /[\u1780-\u17ff]/);
      assert.ok(en.length > 10);
    }
    assert.ok(g.claims.some(([kind]) => kind === 'gap'));
  }
  assert.equal(PHNOM_PENH.find((g) => g.key === 'pochen').source, false);
});

test('Phnom Penh: each direction needs its own evidence, and only site visits reach the request', async () => {
  const w = await alone();
  const last = () => w.last(dara.id);
  const tap = async (d) => { w.later(5); await w.press(last(), dara, `^${d.replaceAll('.', '\\.')}$`); return last(); };
  const at = async (latitude, longitude) => { await w.dm(dara, { location: { latitude, longitude } }); return last(); };
  const rec = async () => JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`)).schools?.angre;
  await w.dm(dara, '/lang en');
  await w.dm(dara, '/start sc_angre');
  let m = last();
  assert.match(m.text, /You haven’t checked it/);
  assert.match(m.text, /What sources say \(not verified\).*Seen in a photo.*p\. 20.*6:00-8:00/s);
  assert.match(m.text, /only for finding the school/);
  assert.ok(!datas(m).includes('y:zreq:angre'));
  // From a picture: kept, but it never becomes a request.
  await tap('y:zleg:angre.a'); await tap('y:zl:angre.a.ep'); await tap('y:zl:angre.a.n');
  assert.match(last().text, /Go and look before asking/);
  await tap('y:zl:angre.a.es');
  assert.deepEqual(Object.keys((await rec()).d.a), ['ev', 't'], 'a visit starts from nothing');
  await tap('y:zl:angre.a.y'); await tap('y:zl:angre.a.30'); await tap('y:zl:angre.a.ht');
  await w.dm(dara, '6:00-8:00, 11:00-13:00, 16:30-18:00 school days');
  assert.match(last().text, /Where is the start sign/);
  await tap('y:zl:angre.a.ps');
  assert.match((await at(11.5128, 104.9359)).text, /rough point, not the place of a sign/);
  assert.match((await at(11.60, 104.93)).text, /more than 1\.5 km/);
  assert.equal((await rec()).d.a.start, undefined);
  await at(11.51101, 104.93651);
  await w.dm(dara, { photo: [{ file_id: 'SIGN', width: 100, height: 100 }] });
  assert.equal((await rec()).d.a.photo, 'SIGN');
  await tap('y:zl:angre.a.pe');
  assert.match((await at(11.51101, 104.93651)).text, /same place/);
  m = await at(11.51402, 104.93553);
  assert.match(m.text, /This direction is complete/);
  await tap('y:zone:angre');
  assert.ok(!datas(last()).includes('y:zset:angre.d'), 'the other direction is still open');
  m = await tap('y:zreq:angre');
  assert.match(m.text, /Going north: seen on site \(recorded \d{4}-\d\d-\d\d\)\..*30 km\/h.*Hours on the sign: 6:00-8:00, 11:00-13:00, 16:30-18:00 school days.*lat=11\.51101.*lat=11\.51402.*Photo: yes.*Going south: not checked on site yet/s);
  assert.doesNotMatch(m.text, /11\.5128/);
  await tap('y:zone:angre'); await tap('y:zleg:angre.b'); await tap('y:zl:angre.b.es'); await tap('y:zl:angre.b.n'); await tap('y:zone:angre');
  assert.match((await tap('y:zreq:angre')).text, /Going south: seen on site \(recorded \S+\), no school zone sign/);
  await tap('y:zone:angre'); await tap('y:zset:angre.d');
  assert.equal((await rec()).done, true);
  await tap('y:zset:angre.x');
  assert.equal(await rec(), undefined);
});

test('Phnom Penh: an earlier record is kept and shown, old buttons do nothing, and no source stays uncertain', async () => {
  const w = await alone();
  const old = { lat: 11.5101, lon: 104.8911, sign: 'y', speed: 30, t: 1 };
  await w.bot.store.setSetting(`me:${dara.id}`, JSON.stringify({ schools: { viet: old } }));
  await w.dm(dara, '/lang en');
  await w.dm(dara, '/start sc_viet');
  assert.match(w.last(dara.id).text, /Earlier record.*without a direction/s);
  assert.match(w.last(dara.id).text, /No 30 sign and no hours were seen/);
  assert.doesNotMatch(w.last(dara.id).text, /School Zone request/);
  await w.press(w.last(dara.id), dara, '^y:zleg:viet.a$');
  assert.deepEqual(JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`)).schools.viet, old);
  await w.dm(dara, '/start sc_pochen');
  assert.match(w.last(dara.id).text, /Uncertain: no source was found/);
  await w.dm(dara, '/lang km');
  for (const g of PHNOM_PENH) { w.later(60); await w.dm(dara, `/start sc_${g.key}`); assert.doesNotMatch(w.last(dara.id).text, /undefined|NaN|\[object/); }
});

test('a Map Editor link with the position of a saved place is not saved again without a yes', async () => {
  const w = await world({ connect: false });
  await w.bot.store.setSetting('preview', String(dara.id));
  await w.bot.store.setLang(dara.id, 'en');
  const link = (lat, id) => `https://www.waze.com/en-US/editor/?env=row&lat=${lat}&lon=105.61123&zoomLevel=16&editSuggestions=${id}`;
  const places = async () => JSON.parse(await w.bot.store.getSetting(`me:${dara.id}`)).places;
  const press = async (rx) => {
    const m = w.last(dara.id), data = datas(m).find((d) => rx.test(d));
    assert.ok(data, `no ${rx} in ${datas(m)}`);
    await w.bot.onCallback(w.tg.press(m, dara, data));
    return [m, data];
  };
  await w.dm(dara, link('12.31595', 'aaa'));
  assert.equal((await places()).length, 1);
  await w.dm(dara, `${link('12.31595', 'bbb')} no road here`);
  assert.equal((await places()).length, 1);
  assert.match(w.last(dara.id).text, /same position[\s\S]*Permalink/);
  const [m, data] = await press(/^y:same:/);
  assert.deepEqual((await places()).map((r) => [r.i, r.objects.editSuggestions, r.note]), [[1, 'aaa', undefined], [2, 'bbb', 'no road here']]);
  await w.bot.onCallback(w.tg.press(m, dara, data));
  assert.equal((await places()).length, 2, 'a second press saves nothing');
  await w.dm(dara, link('12.31700', 'ccc'));
  assert.equal((await places()).length, 3, 'a new position is saved at once');
  await w.dm(dara, link('12.31700', 'ddd'));
  await press(/^y:place:3$/);
  assert.equal((await places()).length, 3);
  await w.dm(dara, { location: { latitude: 12.317, longitude: 105.61123 } });
  assert.equal((await places()).length, 4, 'a location someone sends is never an old link');
});
