// The test group beside the real one.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createBots, testSql } from '../tgcloud/lib/groups.js';
import { makeDb, ddl } from './support/db.mjs';
import { makeTelegram, makeCache } from './support/telegram.mjs';
import { admin, dara, sophea, GROUP, LINK } from './support/world.mjs';

const REAL = -1009876543210;

async function setup() {
  let t = 1798000000;
  const now = () => t;
  const db = makeDb(), tg = makeTelegram({ now }), queue = [];
  const bots = createBots({ db, api: tg.api, now, cache: makeCache(now), makeFile: (data, name) => ({ data, name }), later: (...a) => { queue.push(a); }, log: () => {} });
  tg.addChat({ id: GROUP, type: 'supergroup', title: 'Test', is_forum: true }, { members: [admin, dara], admins: [admin.id] });
  tg.addChat({ id: REAL, type: 'supergroup', title: 'Real', is_forum: true }, { members: [admin, dara, sophea], admins: [admin.id, sophea.id] });
  for (const u of [admin, dara, sophea]) tg.addChat({ id: u.id, type: 'private', first_name: u.first_name });
  const last = (chat) => [...tg.chats.get(chat).messages.values()].filter((m) => m.from.id === tg.me.id).at(-1);
  const w = {
    db, tg, bots, queue, last, later: (s) => { t += s; },
    say: (chat, topic, from, text) => bots.onMessage(tg.message(chat, from, { text, message_thread_id: topic, is_topic_message: true })),
    dm: (from, text) => bots.onMessage(tg.message(from.id, from, { text })),
    datas: (m) => (m.reply_markup?.inline_keyboard || []).flat().map((b) => b.callback_data).filter(Boolean),
    tap: async (m, from, rx) => {
      const d = w.datas(m).find((x) => new RegExp(rx).test(x));
      assert.ok(d, `no ${rx} in ${w.datas(m)}`);
      await bots.onCallback(tg.press(m, from, d));
    },
    n: async (table) => (await db.get(`SELECT count(*) AS n FROM ${table}`, {})).n,
    size: (chat) => tg.chats.get(chat).messages.size,
  };
  return w;
}

/** The old group with one request, turned into the test group; then the real group is set up. */
async function both() {
  const w = await setup();
  await w.say(GROUP, 11, admin, '/setup reports');
  await w.say(GROUP, 12, admin, '/setup help');
  await w.dm(dara, LINK);
  await w.tap(w.last(dara.id), dara, '^f:');
  assert.equal(await w.n('requests'), 1);
  await w.say(GROUP, 11, admin, '/setup');
  await w.tap(w.last(GROUP), dara, '^su:test$');
  assert.equal(await w.bots.groups.test(), null, 'members cannot do it');
  await w.tap(w.last(GROUP), admin, '^su:test$');
  assert.equal(await w.bots.groups.test(), GROUP);
  for (const topic of ['reports', 'help', 'tips']) await w.say(REAL, { reports: 21, help: 22, tips: 23 }[topic], sophea, `/setup ${topic}`);
  return w;
}

test('every table but members has a twin with the same columns, and no SQL misses it', () => {
  const names = ddl.map((q) => /CREATE TABLE (?:IF NOT EXISTS )?["`]?(\w+)/i.exec(q)?.[1]).filter(Boolean);
  assert.deepEqual(names.filter((n) => !n.startsWith('test_') && n !== 'members').map((n) => `test_${n}`).sort(), names.filter((n) => n.startsWith('test_')).sort());
  assert.equal(testSql('INSERT INTO cards (key) VALUES (:k) ON CONFLICT(key) DO UPDATE SET key = 1'), 'INSERT INTO test_cards (key) VALUES (:k) ON CONFLICT(key) DO UPDATE SET key = 1');
  assert.equal(testSql('DELETE FROM members'), 'DELETE FROM members');
});

test('the old group becomes the test group and takes its data along', async () => {
  const w = await both();
  assert.equal(await w.n('requests'), 0);
  assert.equal(await w.n('test_requests'), 1);
  assert.deepEqual(await w.bots.test.store.home(), { chat: GROUP, reports: 11, help: 12, tips: null });
  assert.deepEqual(await w.bots.live.store.home(), { chat: REAL, reports: 21, help: 22, tips: 23 });
  // The card posted before the change still works.
  const card = [...w.tg.chats.get(GROUP).messages.values()].find((m) => w.datas(m).some((d) => /^r:1:/.test(d)));
  await w.tap(card, admin, '^r:1:');
  assert.notEqual((await w.db.get('SELECT status FROM test_requests', {})).status, 'open');
});

test('a report in test mode stays in the test group, and leaving test mode goes back', async () => {
  const w = await both();
  const real = w.size(REAL);
  await w.dm(dara, '/start test_fix');
  assert.match(w.last(dara.id).text, /🧪/);
  await w.dm(dara, LINK.replace('13.3633', '13.1'));
  assert.ok(w.datas(w.last(dara.id)).every((d) => d.startsWith('~')));
  await w.tap(w.last(dara.id), dara, '^~f:');
  assert.equal(await w.n('test_requests'), 2);
  assert.equal(await w.n('requests'), 0);
  assert.equal(w.size(REAL), real, 'the real group sees nothing');
  await w.dm(dara, '/menu');
  await w.tap(w.last(dara.id), dara, '^h$');
  assert.doesNotMatch(w.last(dara.id).text, /🧪/);
  const quiet = w.size(GROUP);
  await w.dm(dara, LINK.replace('13.3633', '13.2'));
  await w.tap(w.last(dara.id), dara, '^f:');
  assert.equal(await w.n('requests'), 1);
  assert.equal(w.size(GROUP), quiet);
});

test('test mode: only members of the test group see it, plain /start and a day end it', async () => {
  const w = await both();
  await w.dm(sophea, '/menu');
  await w.tap(w.last(sophea.id), sophea, '^h:set$');
  assert.ok(!w.datas(w.last(sophea.id)).includes('~h'));
  await w.dm(dara, '/menu');
  await w.tap(w.last(dara.id), dara, '^h:set$');
  await w.tap(w.last(dara.id), dara, '^~h$');
  assert.match(w.last(dara.id).text, /🧪/);
  await w.dm(dara, '/menu');
  assert.match(w.last(dara.id).text, /🧪/);
  await w.dm(dara, '/start');
  assert.doesNotMatch(w.last(dara.id).text, /🧪/);
  await w.dm(dara, '/start test_menu');
  w.later(25 * 3600);
  await w.dm(dara, '/menu');
  assert.doesNotMatch(w.last(dara.id).text, /🧪/);
});

test('timed posts go to the real group only, cleaning covers both, and /forget too', async () => {
  const w = await both();
  const quiet = w.size(GROUP);
  await w.bots.tip();
  await w.bots.weekly();
  assert.equal(w.size(GROUP), quiet);
  await w.bots.nightly({});
  assert.deepEqual(w.queue.find((q) => q[0] === 'nightly')[1], { test: true });
  await w.bots.nightly({ test: true });
  await w.dm(dara, '/forget');
  await w.tap(w.last(dara.id), dara, '^g$');
  assert.equal((await w.db.get('SELECT asker_id FROM test_requests', {})).asker_id, null);
});

test('stopping the test group leaves the real group alone', async () => {
  const w = await both();
  await w.say(GROUP, 11, admin, '/setup');
  await w.tap(w.last(GROUP), admin, '^~su:reset$');
  await w.tap(w.last(GROUP), admin, '^~su:resetyes$');
  assert.equal(await w.bots.groups.test(), null);
  assert.equal((await w.bots.live.store.home()).chat, REAL);
  await w.say(GROUP, 11, admin, '/setup');
  await w.tap(w.last(GROUP), admin, '^su:test$');
  assert.equal(await w.bots.groups.test(), GROUP);
  assert.equal((await w.bots.live.store.home()).chat, REAL);
});

test('the Tips and Tricks topic is made once and gets the weekly tip', async () => {
  const w = await both();
  await w.say(REAL, 21, sophea, '/setup');
  const m = w.last(REAL);
  await w.tap(m, dara, '^su:newtips$');
  assert.equal((await w.bots.live.store.home()).tips, 23, 'members cannot');
  await w.tap(m, sophea, '^su:newtips$');
  const id = (await w.bots.live.store.home()).tips;
  assert.ok(id > 900);
  assert.match(w.last(REAL).text, /Tips and Tricks/);
  const view = w.tg.chats.get(REAL).messages.get(m.message_id);
  assert.ok(!w.datas(view).includes('su:newtips'));
  await w.tap(view, sophea, '^su:tipsoff$');
  await w.tap(w.tg.chats.get(REAL).messages.get(m.message_id), sophea, '^su:newtips$');
  assert.equal((await w.bots.live.store.home()).tips, id, 'the same topic again');
  await w.bots.tip();
  assert.equal(w.last(REAL).message_thread_id, id);
});

test('a group that is not connected yet is remembered by its ID, a connected one is not', async () => {
  const w = await setup();
  await w.say(REAL, 21, dara, 'hello');
  assert.equal(await w.bots.live.store.getSetting('seen_group'), String(REAL));
  assert.equal(w.last(REAL), undefined, 'and the bot stays silent');
  const b = await both();
  assert.equal((await b.bots.live.store.home()).chat, REAL);
  await b.db.run("DELETE FROM settings WHERE key = 'seen_group'", {});
  await b.say(REAL, 21, dara, 'hello');
  assert.equal(await b.bots.live.store.getSetting('seen_group'), null);
});
