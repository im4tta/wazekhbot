// Field notes: places with an issue and pictures, kept outside the database.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBots } from '../tgcloud/lib/groups.js';
import { tellWhenDown } from '../tgcloud/lib/down.js';
import { makeNotes, NOTE_TEXTS, TYPES } from '../tgcloud/lib/notes.js';
import { readGps, addGps } from '../tgcloud/lib/exif.js';
import { makeDb } from './support/db.mjs';
import { makeTelegram, makeCache, makeKv } from './support/telegram.mjs';
import { dara, sophea, admin, GROUP } from './support/world.mjs';
import { PLAIN, WITH_GPS } from './support/pictures.mjs';

const HERE = { location: { latitude: 11.55, longitude: 104.92, horizontal_accuracy: 7.6 } };
const doc = (id, extra) => ({ document: { file_id: id, file_name: 'IMG 1.JPG', mime_type: 'image/jpeg', file_size: 900 }, ...extra });
const photo = (id, extra) => ({ photo: [{ file_id: 'small' }, { file_id: id }], ...extra });

async function setup({ down = true } = {}) {
  let t = 1798000000;
  const now = () => t;
  const real = makeDb(), tg = makeTelegram({ now }), cache = makeCache(now), kv = makeKv();
  const s = { tg, kv, down: false, logs: [], later: (n) => { t += n; } };
  const db = Object.fromEntries(['run', 'all', 'get'].map((k) => [k, async (...a) => { if (s.down) throw new Error('Sqlite error'); return real[k](...a); }]));
  const log = (x) => s.logs.push(x);
  const makeFile = (data, name, type) => ({ data, name, type });
  const notes = makeNotes({ kv, api: tg.api, makeFile, now, log });
  s.bots = createBots({ db, api: tg.api, cache, now, makeFile, notes, later: () => {}, log });
  s.bot = tellWhenDown(s.bots, { db, api: tg.api, cache, notes, log });
  tg.addChat({ id: GROUP, type: 'supergroup', title: 'G', is_forum: true }, { members: [dara, admin], admins: [admin.id] });
  for (const u of [dara, sophea]) tg.addChat({ id: u.id, type: 'private', first_name: u.first_name });
  await s.bots.live.store.setSetting('preview', String(dara.id));
  await s.bots.live.store.setLang(dara.id, 'en');
  s.down = down;
  for (const [id, b] of [['PLAIN', PLAIN], ['GPS', WITH_GPS], ['PH', PLAIN]]) tg.files.set(id, b);
  s.sent = (u = dara) => [...tg.chats.get(u.id).messages.values()].filter((m) => m.from.id === tg.me.id);
  s.last = (u = dara) => s.sent(u).at(-1);
  s.dm = (extra, u = dara) => s.bot.onMessage(tg.message(u.id, u, typeof extra === 'string' ? { text: extra } : extra));
  s.buttons = (m) => (m.reply_markup?.inline_keyboard || []).flat();
  s.tap = async (rx, u = dara, m = s.last(u)) => {
    const b = s.buttons(m).find((x) => new RegExp(`^(?:${rx})$`).test(x.callback_data || ''));
    assert.ok(b, `no ${rx} in ${JSON.stringify(s.buttons(m).map((x) => x.callback_data))}`);
    const n = tg.toasts.length;
    await s.bot.onCallback(tg.press(m, u, b.callback_data));
    assert.equal(tg.toasts.length, n + 1);
  };
  s.english = async (u = dara) => { await s.dm('/notes', u); await s.tap('n:g', u); };
  s.note = (n, u = dara) => kv.get(`notes:${u.id}:${n}`);
  s.files = (u = dara) => s.sent(u).filter((m) => m.document).map((m) => m.document);
  return s;
}

test('both languages have the same texts, and every callback fits', () => {
  assert.deepEqual(Object.keys(NOTE_TEXTS.km), Object.keys(NOTE_TEXTS.en));
  for (const x of Object.values(TYPES)) assert.equal(x.length, 3);
});

test('without the database: a location, its issue, its speed, a note and pictures', async () => {
  const s = await setup();
  await s.english();
  await s.dm(HERE);
  assert.match(s.last().text, /Saved[\s\S]*11\.55000, 104\.92000 \(±8 m\)[\s\S]*What is the issue/);
  await s.tap('n:t:1:speed');
  assert.match(s.last().text, /What speed/);
  await s.tap('n:d:1:40');
  assert.match(s.last().text, /Speed limit · 40 km\/h[\s\S]*as a file/);
  await s.tap('n:w:1');
  await s.dm('Sign by the <gate> & bridge');
  assert.match(s.last().text, /Sign by the <gate> & bridge/);
  await s.dm(doc('GPS'));
  assert.match(s.last().text, /1\/6[\s\S]*GPS from the file: 11\.56000, 104\.92014 \(taken 1112 m/);
  await s.dm(photo('PH'));
  assert.match(s.last().text, /2\/6[\s\S]*position of the note/);
  const r = await s.note(1);
  assert.deepEqual([r.type, r.detail, r.acc, r.photos.map((p) => [p.id, p.lat, p.keep])], ['speed', 40, 8, [['GPS', 11.56, true], ['PH', undefined, undefined]]]);
  await s.tap('n:o:1');
  const copy = s.buttons(s.last()).find((b) => b.copy_text).copy_text.text;
  assert.match(copy, /^Waze map issue in Cambodia: Speed limit \(40 km\/h\)\. Noted 2026-12-23\. Sign by .*lat=11\.55000&lon=104\.92000/);
  assert.ok(!s.sent().some((m) => /database is down/.test(m.text || '')));
});

test('pictures come back as files that know their position, and the list as GeoJSON', async () => {
  const s = await setup();
  await s.english();
  await s.dm(HERE);
  await s.tap('n:t:1:school'); await s.tap('n:d:1:0');
  await s.dm(doc('GPS')); await s.dm(photo('PH')); await s.dm(doc('PLAIN'));
  await s.tap('n:o:1');
  await s.tap('n:f:1');
  const [own, made, made2] = s.files();
  assert.equal(own, 'GPS', 'the original is sent back untouched');
  assert.equal(made.name, 'N001-school-0-2_11.55000_104.92000.jpg');
  assert.deepEqual(readGps(made.data), { jpeg: true, exif: true, lat: 11.55, lon: 104.92 });
  assert.equal(made2.name, 'N001-school-0-3_11.55000_104.92000.jpg');
  await s.dm('/notes');
  await s.tap('n:e');
  const file = s.files().at(-1);
  assert.match(file.name, /\.geojson$/);
  const j = JSON.parse(file.data);
  assert.deepEqual([j.type, j.source, j.features.length], ['FeatureCollection', 'waze-kh-help', 1]);
  assert.deepEqual(j.features[0].geometry, { type: 'Point', coordinates: [104.92, 11.55] });
  assert.equal(j.features[0].properties.title, 'School zone sign: No speed');
  assert.deepEqual(j.features[0].properties.photos.map((p) => [p.name, p.lat, p.position]), [['IMG_1.JPG', 11.56, 'photo'], [made.name, 11.55, 'note'], [made2.name, 11.55, 'note']]);
});

test('a picture file with a position makes its own note; one without asks for a location', async () => {
  const s = await setup();
  await s.english();
  await s.dm(doc('PLAIN'));
  assert.match(s.last().text, /no GPS position/);
  await s.dm(doc('GPS', { caption: 'Hump' }));
  const r = await s.note(1);
  assert.deepEqual([r.lat, r.lon, r.note, r.photos.length], [11.56, 104.920139, 'Hump', 1]);
});

test('an album loses no picture, and a note holds six', async () => {
  const s = await setup();
  await s.english();
  await s.dm(HERE);
  await Promise.all(Array.from({ length: 8 }, (_, i) => s.dm(photo(`A${i}`, { media_group_id: 'x' }))));
  assert.equal((await s.note(1)).photos.length, 6);
  assert.equal(s.sent().filter((m) => /can have 6/.test(m.text)).length, 2);
});

test('list, done, change, another issue here, delete one and delete all', async () => {
  const s = await setup();
  await s.english();
  for (let i = 0; i < 10; i++) await s.dm({ location: { latitude: 11.5 + i / 100, longitude: 104.9 } });
  await s.tap('n:t:10:hazard'); await s.tap('n:d:10:bump');
  await s.tap('n:n:10');
  assert.deepEqual([(await s.note(11)).lat, (await s.note(11)).type], [11.59, undefined]);
  await s.tap('n:t:11:noroad');
  await s.tap('n:s:11');
  await s.tap('n');
  assert.match(s.last().text, /To do: 10 · ✅ Done: 1/);
  assert.equal(s.buttons(s.last())[0].callback_data, 'n:o:10');
  await s.tap('n:l:1');
  await s.tap('n:o:11');
  await s.tap('n:x:11'); await s.tap('n:xx:11');
  assert.equal(await s.note(11), null);
  await s.dm(HERE);
  assert.ok(await s.note(12), 'a number is not used twice');
  await s.dm('/notes');
  await s.tap('n:a'); await s.tap('n:aa');
  assert.deepEqual(s.kv.keys(), [`notes:${dara.id}`]);
  await s.bot.onCallback(s.tg.press(s.last(), dara, 'n:o:12'));
  assert.match(s.last().text, /no longer exists/);
});

test('people see only their own notes, and odd buttons do no harm', async () => {
  const s = await setup();
  await s.english(); await s.english(sophea);
  await s.dm(HERE);
  for (const d of ['n:o:1', 'n:f:1', 'n:xx:1', 'n:t:1:speed']) await s.bot.onCallback(s.tg.press(s.last(sophea), sophea, d));
  assert.match(s.last(sophea).text, /no longer exists/);
  assert.equal((await s.note(1)).type, undefined);
  for (const d of ['n:t:1:__proto__', 'n:t:1:zz', 'n:t:1:speed', 'n:d:1:999', 'n:d:1:bump', 'n:o:-1', 'n:zz:1', 'n:o', 'n:l:x']) await s.bot.onCallback(s.tg.press(s.last(), dara, d));
  const r = await s.note(1);
  assert.deepEqual([r.type, r.detail], ['speed', undefined]);
});

test('places outside Cambodia are refused, and other text still gets the message about the database', async () => {
  const s = await setup();
  await s.dm({ location: { latitude: 48.8, longitude: 2.3 } });
  assert.match(s.last().text, /ក្រៅកម្ពុជា/);
  await s.dm('/start');
  assert.match(s.last().text, /database is down[\s\S]*Field notes still work/);
  assert.ok(s.buttons(s.last()).some((b) => b.callback_data === 'n'));
  await s.dm(HERE);
  await s.dm('hello');
  assert.equal((await s.note(1)).note, undefined, 'text goes to a note only when it was asked for');
  s.kv.down = true;
  s.later(700);
  await s.dm(HERE);
  assert.match(s.last().text, /was not saved/, 'never says saved when it is not');
});

test('with the database: the same notes for someone with My Waze, and /start or another screen ends a note', async () => {
  const s = await setup({ down: false });
  await s.dm('https://www.waze.com/en-US/editor?env=row&lat=13.36330&lon=103.85640&zoomLevel=18&segments=123456');
  assert.match(s.last().text, /What is the issue here/);
  assert.equal((await s.note(1)).objects.segments, '123456');
  await s.dm(photo('PH'));
  assert.equal((await s.note(1)).photos.length, 1);
  await s.dm('/menu');
  await s.dm(photo('P2'));
  assert.equal((await s.note(1)).photos.length, 1);
  await s.dm('/menu');
  await s.tap('y');
  assert.ok(s.buttons(s.last()).some((b) => b.callback_data === 'n'));
  await s.dm(doc('GPS'));
  assert.ok(await s.note(2));
  // the schools still get the location they asked for
  await s.dm('/start sc_17071002901');
  await s.tap('y:here:17071002901');
  await s.dm({ location: { latitude: 13.4356, longitude: 103.7398 } });
  assert.equal(await s.note(3), null);
  // "Delete my data" takes the notes too
  await s.dm('/forget');
  await s.tap('g');
  assert.deepEqual(s.kv.keys(), []);
});

test('when the store for notes fails, the rest of the bot works as before', async () => {
  const s = await setup({ down: false });
  s.kv.down = true;
  await s.dm('/menu');
  assert.ok(s.buttons(s.last()).length > 2);
  await s.dm(HERE);
  assert.match(s.last().text || '', /11\.55|Saved|Phnom Penh/);
  assert.equal(JSON.parse(await s.bots.live.store.getSetting(`me:${dara.id}`)).places.length, 1);
});

test('nothing in a group goes to notes', async () => {
  const s = await setup();
  await s.bot.onMessage(s.tg.message(GROUP, dara, HERE));
  await s.bot.onMessage(s.tg.message(GROUP, dara, { text: '/notes' }));
  assert.equal(s.kv.size(), 0);
});

test('positions in pictures: read, written, and damaged files are harmless', () => {
  assert.deepEqual(readGps(WITH_GPS), { jpeg: true, exif: true, lat: 11.56, lon: 104.920139 });
  assert.deepEqual(readGps(PLAIN), { jpeg: true, exif: false });
  for (const [a, b] of [[11.5512345, 104.9], [-33.123456, -70.5], [0.5, 179.9999]]) {
    const r = readGps(addGps(PLAIN, a, b));
    assert.ok(Math.abs(r.lat - a) < 1e-6 && Math.abs(r.lon - b) < 1e-6);
  }
  assert.equal(addGps(WITH_GPS, 1, 1), null);
  assert.equal(addGps(new Uint8Array([1, 2, 3, 4, 5]), 1, 1), null);
  for (let i = 0; i < WITH_GPS.length; i++) {
    readGps(WITH_GPS.slice(0, i));
    const x = WITH_GPS.slice(); x[i] ^= 255; const r = readGps(x);
    assert.ok(r.lat === undefined || (Math.abs(r.lat) <= 90 && Math.abs(r.lon) <= 180));
  }
});

test('a Map Editor link with the position of an open note asks first, and saves once', async () => {
  const s = await setup();
  await s.english();
  const link = (id) => `https://www.waze.com/en-US/editor/?env=row&lat=12.31595&lon=105.61123&zoomLevel=16&editSuggestions=${id}`;
  await s.dm(link('aaa'));
  await s.dm(`${link('bbb')} no road here`);
  assert.match(s.last().text, /same position[\s\S]*Permalink/);
  assert.equal(await s.note(2), null);
  const asked = s.last(), again = s.buttons(asked).find((b) => /^n:k:/.test(b.callback_data)).callback_data;
  await s.tap('n:k:\\d+');
  assert.deepEqual([(await s.note(2)).objects.editSuggestions, (await s.note(2)).note], ['bbb', 'no road here']);
  await s.bot.onCallback(s.tg.press(asked, dara, again));
  assert.equal(await s.note(3), null, 'a second press saves nothing');
  await s.dm(link('ccc'));
  await s.tap('n:o:2');
  await s.tap('n:t:2:noroad');
  await s.tap('n:n:2');
  assert.ok(await s.note(3), 'one more issue at the same place is still one tap');
});
