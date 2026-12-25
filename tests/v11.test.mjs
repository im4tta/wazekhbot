// What version 1.1 fixed and added.
import test from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../tgcloud/lib/config.js';
import { CARDS } from '../tgcloud/lib/cards.js';
import { T, ADMIN, GROUP as POST } from '../tgcloud/lib/texts.js';
import { rank, cut, GOOD } from '../tgcloud/lib/match.js';
import { placeFromMessage, cleanNote } from '../tgcloud/lib/link.js';
import { plain } from './support/telegram.mjs';
import { world, report, user, admin, dara, sophea, stranger, LINK, GROUP, REPORTS, HELP } from './support/world.mjs';

const at = (lat) => LINK.replace('13.36330', lat);
const posts = (w) => [...w.tg.chats.get(GROUP).messages.values()].filter((m) => m.from.id === w.tg.me.id);
const count = async (w) => (await w.db.get('SELECT count(*) AS n FROM requests', {})).n;
const anonymous = (w, text) => w.bot.onMessage(w.tg.message(GROUP, { id: 1087968824, is_bot: true, first_name: 'Group' }, { text, sender_chat: { id: GROUP } }));

test('Google Maps links and typed coordinates work, short links are explained', async () => {
  assert.deepEqual([placeFromMessage({ text: 'https://www.google.com/maps/@11.5564,104.9282,17z' }).place].map((p) => [p.lat, p.lon]), [[11.5564, 104.9282]]);
  const w = await world();
  await w.dm(dara, 'https://maps.app.goo.gl/AbCdEf123');
  assert.equal(w.last(dara.id).text, plain(T.km.linkShort));
  assert.equal(cleanNote('St 271'), 'St 271');
});

test('new cards answer the questions members ask', () => {
  const cards = CARDS.map((c) => ({ key: c.key, phrases: [...c.phrases, c.title.km, c.title.en] }));
  const cases = {
    'តើគូសផ្លូវថ្មីម៉េច': 'draw', 'how do I draw a new road': 'draw',
    'when will my edit show in the app': 'when', 'កែហើយ នៅតែមិនឃើញក្នុង waze': 'when',
    'how to delete a road': 'remove', 'street name in khmer or english': 'names',
    'ផ្លូវអត់ឈ្មោះដាក់ម៉េចបង': 'none', 'show kmph instead of mph': 'units',
  };
  for (const [q, want] of Object.entries(cases)) {
    const [top] = rank(q, cards);
    assert.ok(top.key === want && top.score >= GOOD, `${q}: ${JSON.stringify(top)}`);
  }
  assert.equal(new Set(CARDS.map((c) => c.key)).size, CARDS.length);
  for (const c of CARDS.filter((x) => x.quiz)) for (const L of ['km', 'en']) {
    assert.ok(c.quiz.q[L].length <= 300 && c.quiz.why[L].length <= 200 && c.quiz.options[L].every((o) => o.length <= 100) && c.quiz.options[L][c.quiz.answer]);
  }
  assert.deepEqual(CARDS.filter((c) => c.pending).map((c) => c.key).sort(), ['alley', 'levels', 'names']);
});

test('cutting text never splits an emoji or a Khmer letter group', () => {
  assert.equal(cut('ab😀cd', 3), 'ab');
  assert.ok(!/\u17d2$/.test(cut('ខ្មែរ'.repeat(10), 12)));
  assert.equal(cut('short', 10), 'short');
});

test('the daily limit and the nearby check hold when several places are opened first', async () => {
  const w = await world();
  const asks = [];
  for (let i = 0; i < 7; i++) { await w.dm(dara, at(`13.4${i}`)); asks.push(w.last(dara.id)); }
  for (const m of asks) await w.press(m, dara, '^f:\\d+:missing$');
  assert.equal(await count(w), config.requestsPerDay);
  assert.equal(w.last(dara.id).text, plain(T.km.limit(config.requestsPerDay)));

  const v = await world();
  await v.dm(dara, LINK); const a = v.last(dara.id);
  await v.dm(sophea, LINK); const b = v.last(sophea.id);
  await v.press(a, dara, '^f:\\d+:missing$');
  await v.press(b, sophea, '^f:\\d+:missing$');
  assert.equal(await count(v), 1);
  // "A different place" is remembered, so the next tap goes through.
  await v.press(v.last(sophea.id), sophea, '^x:');
  await v.press(v.last(sophea.id), sophea, '^f:\\d+:speed$');
  assert.equal(await count(v), 2);
});

test('words or a photo sent after the place are added to it', async () => {
  const w = await world();
  await w.dm(dara, LINK);
  await w.dm(dara, 'ផ្លាកសញ្ញា 40');
  assert.ok(w.last(dara.id).text.startsWith(plain(T.km.noteAdded('ផ្លាកសញ្ញា 40'))));
  await w.dm(dara, { photo: [{ file_id: 'pic' }] });
  assert.ok(w.last(dara.id).text.startsWith(plain(T.km.photoAdded)));
  await w.press(w.last(dara.id), dara, '^f:\\d+:speed$');
  const r = await w.req(1);
  assert.deepEqual([r.note, r.photo, r.has_photo], ['ផ្លាកសញ្ញា 40', 'pic', 1]);
});

test('a question sent after a place is still answered', async () => {
  const w = await world();
  await w.dm(dara, LINK);
  await w.dm(dara, 'mph to kmh ធ្វើម៉េច');
  assert.match(w.last(dara.id).text, /Metric/);
  await w.dm(dara, 'mph');
  const asked = w.last(dara.id);
  assert.ok(asked.text.startsWith(plain(T.km.noteAdded('mph'))));
  await w.press(asked, dara, '^q:');
  assert.match(w.last(dara.id).text, /Metric/);
  assert.equal(asked.text, plain(T.km.what('ខេត្តសៀមរាប')), 'the place is still there, without the words');
  await w.press(asked, dara, '^f:\\d+:speed$');
  assert.equal((await w.req(1)).note, null);
});

test('an album counts once, and a picture sent as a file, voice and video get an explanation', async () => {
  const w = await world();
  await w.dm(dara, { photo: [{ file_id: 'a' }], media_group_id: '7', caption: LINK });
  await w.dm(dara, { photo: [{ file_id: 'b' }], media_group_id: '7' });
  assert.equal([...w.tg.chats.get(dara.id).messages.values()].filter((m) => m.from.id === w.tg.me.id).length, 1);
  await w.press(w.last(dara.id), dara, '^f:\\d+:missing$');
  await w.dm(dara, { document: { file_id: 'd', mime_type: 'image/png' } });
  assert.equal(w.last(dara.id).text, plain(T.km.photoAsFile));
  await w.dm(dara, { voice: { file_id: 'v' } });
  assert.equal(w.last(dara.id).text, plain(T.km.cantRead));
});

test('the person who asked can take a request back, and see their own with /mine', async () => {
  const w = await world();
  await w.dm(dara, '/mine');
  assert.equal(w.last(dara.id).text, plain(T.km.mineNone));
  await report(w);
  const made = w.last(dara.id);
  await w.press(await w.cardOf(1), sophea, 'r:1:t');
  assert.equal((await w.press({ ...made, chat: w.tg.chats.get(sophea.id).chat }, sophea, 'k:1')).text, T.km.notYours);
  assert.equal((await w.req(1)).status, 'taken');
  await w.press(made, dara, 'k:1');
  assert.equal((await w.req(1)).status, 'closed');
  assert.equal(w.last(sophea.id).text, plain(T.km.tellStop(1)), 'the helper stops looking');
  await report(w, dara, at('13.5'));
  await report(w, sophea, at('13.6'));
  await w.dm(dara, '/mine');
  const list = w.last(dara.id);
  assert.match(list.text, /🟡 2 [\s\S]*⚪ 1 /);
  assert.ok(!/[🟡🔵🟠🟢⚪] 3 /u.test(list.text));
  await w.press(list, dara, 'k:2');
  assert.equal((await w.req(2)).status, 'closed');
  await w.press(w.last(dara.id), dara, 'r:2:o');
  assert.equal((await w.req(2)).status, 'open');
});

test('"not right yet" opens a finished request again and tells the helper', async () => {
  const w = await world();
  await report(w);
  const card = await w.cardOf(1);
  await w.press(card, sophea, 'r:1:t');
  await w.press(card, sophea, 'r:1:d');
  assert.equal(w.last(dara.id).text, plain(T.km.tellDone(1)));
  await w.press(w.last(dara.id), dara, 'r:1:o');
  assert.equal((await w.req(1)).status, 'open');
  assert.equal(w.last(sophea.id).text, plain(T.km.tellAgain(1)));
  assert.ok(!/Sophea/.test((await w.cardOf(1)).text));
});

test('/close takes several numbers, Khmer digits and a reason, and tells the people', async () => {
  const w = await world();
  await report(w); await report(w, sophea, at('13.5')); await report(w, dara, at('13.6'));
  await w.press(await w.cardOf(1), sophea, 'r:1:t');
  await w.dm(admin, '/close ១ 2 ផ្លូវ <ឯកជន>');
  assert.deepEqual([(await w.req(1)).status, (await w.req(2)).status, (await w.req(3)).status], ['closed', 'closed', 'open']);
  assert.equal(w.last(dara.id).text, plain(T.km.tellClosed(1, 'ផ្លូវ &lt;ឯកជន&gt;')));
  assert.equal(w.last(sophea.id).text, plain(T.km.tellClosed(2, 'ផ្លូវ &lt;ឯកជន&gt;')));
  await w.dm(admin, '/close 1');
  assert.equal(w.last(admin.id).text, plain(ADMIN.km.notLive(1)));
  await w.dm(admin, '/close 99');
  assert.equal(w.last(admin.id).text, plain(ADMIN.km.noRequest(99)));
  for (const [cmd, how] of [['/close', 'closeHow'], ['/delete', 'deleteHow'], ['/merge 3', 'mergeHow'], ['/merge 3 3', 'mergeHow']]) {
    await w.dm(admin, cmd);
    assert.equal(w.last(admin.id).text, plain(ADMIN.km[how]));
  }
  assert.equal((await w.req(3)).status, 'open');
});

test('merged requests: never into a closed one, chains follow, and everyone hears the end', async () => {
  const w = await world();
  await report(w); await report(w, sophea, at('13.5')); await report(w, admin, at('13.6')); await report(w, dara, at('13.7'));
  await w.dm(admin, '/close 4');
  await w.dm(admin, '/merge 1 4');
  assert.equal(w.last(admin.id).text, plain(ADMIN.km.notLive(4)));
  assert.equal((await w.req(1)).status, 'open');
  await w.dm(admin, '/merge 1 2');
  assert.equal(w.last(dara.id).text, plain(T.km.tellMerged(1, 2)));
  await w.dm(admin, '/merge 2 3');
  assert.equal((await w.req(1)).merged_into, 3);
  assert.match((await w.cardOf(1)).text, /លេខ 3/);
  const c = await w.cardOf(3);
  await w.press(c, admin, 'r:3:t'); await w.press(c, admin, 'r:3:d');
  assert.equal(w.last(dara.id).text, plain(T.km.tellMergedDone(1, 3)));
  assert.equal(w.last(sophea.id).text, plain(T.km.tellMergedDone(2, 3)));
});

test('/open and the list near a place are for members only', async () => {
  const w = await world();
  await report(w);
  await w.dm(stranger, '/open');
  assert.equal(w.last(stranger.id).text, plain(T.km.membersOnly));
  await w.dm(stranger, { location: { latitude: 13.36, longitude: 103.85 } });
  const m = w.last(stranger.id);
  if (m.reply_markup?.inline_keyboard.flat().some((b) => b.callback_data?.startsWith('a:'))) await w.press(m, stranger, '^a:');
  assert.equal(w.last(stranger.id).text, plain(T.km.membersOnly));
  const v = await world({ connect: false });
  await v.dm(dara, '/start open');
  assert.equal(v.last(dara.id).text, plain(T.km.noGroup));
});

test('/forget reaches every post that names the person, also when there are many', async () => {
  const w = await world();
  w.tg.strangerPrivate.add(dara.id); // so the "done" notice goes under the card
  for (let i = 0; i < 30; i++) {
    await w.bot.store.addRequest({ lat: 12 + i / 50, lon: 104, type: 'missing', province: 'pnh', askerId: dara.id, askerName: 'Dara' });
  }
  for (let i = 1; i <= 30; i++) {
    const m = w.tg.message(GROUP, w.tg.me, { text: `card ${i} Dara`, html: 'x' });
    await w.bot.store.setPosted(i, GROUP, REPORTS, m.message_id, false);
  }
  await w.press({ ...(await w.cardOf(1)), reply_markup: { inline_keyboard: [[{ text: 'x', callback_data: 'r:1:t' }]] } }, sophea, 'r:1:t');
  await w.press(await w.cardOf(1), sophea, 'r:1:d');
  assert.match(posts(w).at(-1).text, /Dara/);
  w.tg.strangerPrivate.delete(dara.id);
  await w.dm(dara, 'តម្លៃសាំងថ្ងៃនេះ');
  await w.press(w.last(dara.id), dara, '^p:');
  assert.match(w.last(GROUP).text, /Dara/);
  await w.inTopic(admin, null, { new_chat_members: [dara, sophea] });
  await w.press(w.last(GROUP), dara, '^s$');

  await w.dm(dara, '/forget');
  await w.press(w.last(dara.id), dara, '^g$');
  assert.equal(w.last(dara.id).text, plain(T.km.forgetDone));
  for (const table of ['requests', 'posts', 'members', 'drafts']) {
    assert.ok(!JSON.stringify(await w.db.all(`SELECT * FROM ${table}`, {})).includes('Dara'), `${table} is clean at once`);
  }
  let rounds = 0;
  while (w.queue.length && ++rounds < 10) {
    const [task, input, seconds] = w.queue.shift();
    assert.ok(task === 'cleanup' && seconds >= 20 && input.round === rounds);
    await w.bot.cleanup(input);
  }
  assert.ok(rounds >= 1 && rounds < 10);
  assert.deepEqual(posts(w).filter((m) => /Dara/.test(`${m.text}${m.html}`)).map((m) => m.text), []);
  assert.ok(posts(w).some((m) => m.text.includes(POST.someone)), 'the question itself stays');
});

test('cleaning stops when Telegram says too many requests, and goes on later', async () => {
  const w = await world();
  await report(w);
  w.tg.fail.set('editMessageText', { code: 429, description: 'Too Many Requests: retry after 40', parameters: { retry_after: 40 } });
  await w.bot.store.forget(dara.id);
  await w.bot.cleanup();
  assert.match((await w.cardOf(1)).text, /Dara/);
  assert.deepEqual(w.queue, [['cleanup', { round: 1 }, 41]]);
  w.tg.fail.clear();
  await w.bot.cleanup(w.queue[0][1]);
  assert.ok(!/Dara/.test((await w.cardOf(1)).text));
  assert.equal(w.queue.length, 1);
});

test('the photo goes too, on /forget and when a deleted request is older than 48 hours', async () => {
  const w = await world();
  for (const lat of ['13.3', '13.4']) {
    await w.dm(dara, { photo: [{ file_id: 'secret' }], caption: at(lat) });
    await w.press(w.last(dara.id), dara, '^f:\\d+:missing$');
  }
  w.later(3 * 86400);
  const [one, two] = [await w.cardOf(1), await w.cardOf(2)];
  await w.dm(admin, '/delete 1');
  assert.notEqual(one.photo[0].file_id, 'secret');
  assert.equal(one.caption, plain(ADMIN.km.deleted(1)));
  await w.dm(dara, '/forget');
  await w.press(w.last(dara.id), dara, '^g$');
  assert.notEqual(two.photo[0].file_id, 'secret');
  assert.ok(two.caption && !/Dara/.test(two.caption) && two.reply_markup);
});

test('nightly works through long lists in short runs', async () => {
  const w = await world();
  for (let i = 0; i < 45; i++) {
    const r = await w.bot.store.addRequest({ lat: 12, lon: 104, type: 'missing', province: 'pnh', askerId: dara.id, askerName: 'Dara' });
    await w.bot.store.take(r.id, sophea.id, 'Sophea');
  }
  w.later((config.staleDays + 1) * 86400);
  await w.bot.nightly();
  for (let i = 0; w.queue.length && i < 10; i++) await w.bot.nightly(w.queue.shift()[1]);
  assert.equal((await w.db.get("SELECT count(*) AS n FROM requests WHERE status = 'taken'", {})).n, 0);
  assert.equal(w.queue.length, 0);
});

test('names in posts go after the same time as names in requests', async () => {
  const w = await world();
  await w.dm(dara, 'តម្លៃសាំងថ្ងៃនេះ');
  await w.press(w.last(dara.id), dara, '^p:');
  const q = w.last(GROUP);
  w.later((config.keepPeopleDays - 1) * 86400);
  await w.bot.nightly();
  assert.match(q.text, /Dara/);
  w.later(2 * 86400);
  await w.bot.nightly();
  assert.ok(!/Dara/.test(q.text));
  assert.equal((await w.db.get('SELECT count(*) AS n FROM posts', {})).n, 0);
});

test('answers for admins only are never posted for the whole group', async () => {
  const w = await world();
  await w.dm(dara, 'តម្លៃសាំងថ្ងៃនេះ');
  for (const cmd of ['/missed', '/export']) {
    await anonymous(w, cmd);
    assert.equal(w.last(GROUP).text, plain(ADMIN.km.ownAccount));
  }
  await w.inTopic(admin, HELP, { text: '/missed' });
  assert.equal(w.last(GROUP).text, plain(ADMIN.km.ownAccount));
  await w.hidden(admin, '/missed');
  assert.match(w.lastHidden().text, /តម្លៃសាំង/);
});

test('long lists are cut between lines and shown in pages', async () => {
  const w = await world();
  for (let i = 0; i < 20; i++) await w.bot.store.addQuestion('&<'.repeat(150), 'miss');
  await w.dm(admin, '/missed');
  assert.match(w.last(admin.id).text, /&</);
  for (let i = 0; i < 110; i++) await w.bot.store.saveCard(`k${i}`, { titleKm: `កាត ${i}`, km: 'x', hidden: 0 });
  await w.dm(admin, '/card');
  assert.ok(w.last(admin.id).text.includes(ADMIN.km.cardPage(1, Math.ceil((CARDS.length + 110) / config.cardsPerPage))));
  await w.dm(admin, '/card ២');
  assert.match(w.last(admin.id).text, /k20/);
  await w.dm(dara, '/help');
  await w.press(w.last(dara.id), dara, '^ma$');
  const seen = new Set();
  for (;;) {
    const rows = w.last(dara.id).reply_markup.inline_keyboard.flat();
    rows.filter((b) => b.callback_data.startsWith('c:')).forEach((b) => seen.add(b.callback_data));
    if (!rows.some((b) => b.text === T.km.next)) break;
    await w.press(w.last(dara.id), dara, `^${rows.find((b) => b.text === T.km.next).callback_data}$`);
  }
  assert.equal(seen.size, CARDS.length + 110);
});

test('/save works with only a Khmer title', async () => {
  const w = await world();
  await w.dm(admin, '/save ចំណតរថយន្ត\nដាក់ជា Parking Lot');
  assert.equal(w.last(admin.id).text, plain(ADMIN.km.cardSaved('ចំណតរថយន្ត', 'card1')));
  await w.dm(admin, '/save ផ្លូវថ្នល់\nអត្ថបទ');
  assert.equal(w.last(admin.id).text, plain(ADMIN.km.cardSaved('ផ្លូវថ្នល់', 'card2')));
  await w.dm(dara, 'ចំណតរថយន្ត');
  assert.match(w.last(dara.id).text, /Parking Lot/);
});

test('replies to other bots are left alone', async () => {
  const w = await world();
  const before = w.tg.chats.get(GROUP).messages.size;
  await w.inTopic(dara, HELP, { text: LINK, reply_to_message: { from: { id: 555, is_bot: true, username: 'other_bot' } } });
  assert.equal(w.tg.chats.get(GROUP).messages.size, before + 1);
  await w.inTopic(dara, HELP, { text: LINK, reply_to_message: { from: w.tg.me } });
  assert.match(w.last(GROUP).text, /ខេត្តសៀមរាប/);
});

test('/lang takes the language with it', async () => {
  const w = await world();
  await w.dm(dara, '/lang en');
  assert.equal(w.last(dara.id).text, plain(T.en.mainMenu));
  await w.dm(dara, '/lang ខ្មែរ');
  assert.equal(w.last(dara.id).text, plain(T.km.mainMenu));
});

test('a tip that could not be sent comes again', async () => {
  const w = await world();
  w.tg.fail.set('sendMessage', 'chat not found');
  await assert.rejects(() => w.bot.tip());
  w.tg.fail.clear();
  assert.equal(await w.bot.store.getSetting('tip_index'), null);
  await w.bot.tip();
  assert.equal(await w.bot.store.getSetting('tip_index'), '1');
});

test('old, foreign and broken buttons never crash the bot', async () => {
  const w = await world();
  await w.dm(dara, '/help');
  const m = w.last(dara.id);
  for (const d of ['r', 'r:x:t', 'r:1', 'r:1:z', 'f', 'f:1', 'f:9:__proto__', 'f:1:constructor', 'c:__proto__', 'l:__proto__', 'l:constructor', 'o:zz:9', 'o::-4', 'u:-1', 'u:x', 'u:999', 'n:x', 'p:', 'v:none', 'd:1', 'x:1', 'a:1', 'z:1', 'q:1', 'k:x', 'ma:99', 'ma:-3', 'unknown']) {
    const before = w.tg.toasts.length;
    await w.bot.onCallback(w.tg.press(m, dara, d));
    assert.equal(w.tg.toasts.length, before + 1, d);
  }
});

test('names with emoji and long notes stay whole', async () => {
  const w = await world();
  const u = user(7, '😀'.repeat(25));
  w.tg.chats.get(GROUP).members.set(7, u);
  w.tg.addChat({ id: 7, type: 'private' });
  await report(w, u, `${LINK} ${'ក'.repeat(199)}😀x`);
  assert.ok(!/[\ud800-\udbff](?![\udc00-\udfff])/.test((await w.cardOf(1)).text));
});
