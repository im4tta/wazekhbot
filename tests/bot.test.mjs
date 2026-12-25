import test from 'node:test';
import assert from 'node:assert/strict';
import { config } from '../tgcloud/lib/config.js';
import { CARDS } from '../tgcloud/lib/cards.js';
import { T, ADMIN, TYPES } from '../tgcloud/lib/texts.js';
import { rank, normalise, isSmallTalk, GOOD, MAYBE } from '../tgcloud/lib/match.js';
import { parseUrl, placeFromMessage, editorUrl, cleanNote, groupMessageUrl } from '../tgcloud/lib/link.js';
import { provinceAt } from '../tgcloud/lib/provinces.js';
import { plain } from './support/telegram.mjs';
import { world, report, user, admin, dara, sophea, stranger, LINK, GROUP, REPORTS, HELP, TIPS } from './support/world.mjs';

test('every text and card is valid Telegram HTML in both languages', () => {
  const sample = { made: 1, done: 1, share: '1%', median: '1', asked: 1, hit: 1, joined: 1, steps: 1 };
  for (const L of ['km', 'en']) {
    for (const v of Object.values(T[L]).filter((x) => !Array.isArray(x))) plain(typeof v === 'function' ? v(1, 'a', 'b', 'c') : v);
    for (const [k, v] of Object.entries(ADMIN[L])) if (typeof v !== 'object') plain(typeof v === 'function' ? v(k === 'stats' ? sample : k === 'setupHelp' ? [['a', 'b']] : 1, 2) : v);
  }
  for (const c of CARDS) for (const L of ['km', 'en']) { plain(c.body[L]); assert.ok(c.title[L].length <= 60); }
  assert.deepEqual(Object.keys(T.km), Object.keys(T.en));
  assert.deepEqual(Object.keys(ADMIN.km), Object.keys(ADMIN.en));
});

test('links in every form become a place', () => {
  const p = parseUrl(LINK);
  assert.deepEqual([p.lat, p.lon, p.zoom, p.objects], [13.3633, 103.8564, 18, { segments: '123456' }]);
  assert.equal(editorUrl(p), 'https://www.waze.com/editor?env=row&lat=13.3633&lon=103.8564&zoomLevel=18&segments=123456');
  assert.equal(parseUrl('https://waze.com/ul?ll=11.5564%2C104.9282&navigate=yes').lon, 104.9282);
  assert.equal(parseUrl('https://www.waze.com/live-map/directions?to=ll.11.5564%2C104.9282').lat, 11.5564);
  const h = parseUrl('https://waze.com/ul/hw64w2x3x2'); // a geohash in Southeast Asia
  assert.ok(h.lat > 10 && h.lat < 15 && h.lon > 100 && h.lon < 110, JSON.stringify(h));
  assert.equal(parseUrl('https://waze.com.evil.example/editor?lat=11&lon=104'), null);
  assert.equal(parseUrl('https://waze.com@evil.example/editor?lat=11&lon=104'), null);
  assert.equal(parseUrl('https://evil.example\\\\@waze.com/editor?lat=11&lon=104'), null);
  assert.equal(parseUrl('https://example.com/?u=waze.com/editor?lat=11&lon=104'), null);
  assert.deepEqual(parseUrl('https://www.waze.com/editor?env=row&segments=1'), { bad: 'no_place' });
  assert.equal(placeFromMessage({ text: `សូមជួយមើល ${LINK}។` }).place.lat, 13.3633);
  assert.equal(placeFromMessage({ text: 'here', entities: [{ type: 'text_link', url: LINK }] }).place.lat, 13.3633);
  assert.equal(placeFromMessage({ text: '11.5564, 104.9282 ផ្លូវដាច់' }).note, 'ផ្លូវដាច់');
  assert.equal(groupMessageUrl(GROUP, 5, 11), 'https://t.me/c/1234567890/11/5');
});

test('phone numbers, names and links never reach a note', () => {
  assert.equal(cleanNote('/fix@map_bot ល្បឿន 50 call 012 345 678 @someone https://a.b/c'), 'ល្បឿន 50 call');
  assert.equal(cleanNote('ទូរសព្ទ ០១២ ៣៤៥ ៦៧៨ ផ្លូវ ២៧១'), 'ទូរសព្ទ ផ្លូវ ២៧១');
});

test('province lookup', () => {
  for (const [k, a, b] of [['pnh', 11.5564, 104.9282], ['srp', 13.3633, 103.8564], ['shv', 10.6253, 103.5234], ['shv', 10.72, 103.25], ['bmc', 13.6569, 102.5633], ['kep', 10.4829, 104.3167]]) assert.equal(provinceAt(a, b), k);
  assert.equal(provinceAt(13.75, 100.5), null);
});

test('questions written the way members write them find the right card', () => {
  const cards = CARDS.map((c) => ({ key: c.key, phrases: [...c.phrases, c.title.km, c.title.en] }));
  const cases = {
    'ផ្លូវដែលយើងមិនស្គាល់ឈ្មោះ ត្រូវដាក់អី': 'none',
    'ផ្លូវអត់ឈ្មោះដាក់ម៉េចបង': 'none',
    'street name អត់ដឹងដាក់អី': 'none',
    'ធ្វើម៉េចឱ្យចេញ km/h មិនមែន mph': 'units',
    'បងៗ ចង់ប្តូរ mph ទៅ kmh ធ្វើម៉េច': 'units',
    'ម៉េចបានផ្លូវចេះតែដាច់មួយកំណាត់ៗ': 'connect',
    'ផ្លូវពីរនេះមិនជាប់គ្នាទេ': 'connect',
    'road is not connected': 'connect',
    'តើផ្លូវតូចៗទាំងនេះ គួរប្ដូរទៅ routable pedestrian path ដែរទេ?': 'alley',
    'ផ្លូវលំចូលភូមិ ដាក់ប្រភេទអី': 'alley',
    'រូបភាពផ្កាយរណបមិនច្បាស់': 'imagery',
    'additional imagery មានអ្វីខ្លះ': 'imagery',
    'ផ្លូវនេះកំណត់ល្បឿនប៉ុន្មាន': 'speed',
    'speed limit ខុស': 'speed',
    'ផ្លូវនេះឯកទិស តែផែនទីដាក់ទ្វេទិស': 'direction',
    'បត់ឆ្វេងមិនបាន': 'direction',
    'ធ្វើម៉េចឡើង level 2': 'levels',
    'ម៉េចបានខ្ញុំកែមិនបាន': 'levels',
    'how do I copy the permalink': 'link',
    'ធ្វើម៉េចចម្លងតំណ': 'link',
    'សុំបងជួយ review edits ផង': 'review',
    'ជួយពិនិត្យការកែឱ្យផង': 'review',
    'ខ្ញុំទើបចូលថ្មី ចាប់ផ្តើមម៉េច': 'start',
    'មានវីដេអូបង្រៀនទេ': 'learn',
    'how to install road check': 'roadcheck',
    'tampermonkey ដំឡើងម៉េច': 'roadcheck',
  };
  const wrong = [];
  for (const [q, want] of Object.entries(cases)) {
    const [top] = rank(q, cards);
    if (top.key !== want || top.score < GOOD) wrong.push([q, want, top]);
  }
  assert.deepEqual(wrong, []);
  for (const q of ['ចុងសប្ដាហ៍ទៅណា', 'ហាហា', 'តម្លៃសាំងថ្ងៃនេះ', 'what time is the meetup', 'blinking screen']) {
    assert.ok(rank(q, cards)[0].score < GOOD, `${q} ${JSON.stringify(rank(q, cards)[0])}`);
  }
  assert.equal(normalise('សប្ដាហ៍ ៥០'), normalise('សប្តាហ៍ 50'));
  assert.ok(isSmallTalk('សួស្តីបង') && isSmallTalk('អរគុណច្រើន!') && !isSmallTalk('សួស្ដី ផ្លូវដាច់ធ្វើម៉េច'));
});

test('setup: only admins, one group, one topic at a time', async () => {
  const w = await world({ connect: false });
  await w.inTopic(dara, REPORTS, { text: '/setup reports' });
  assert.equal((await w.bot.store.home()).chat, null);
  await w.dm(dara, LINK);
  assert.equal(w.last(dara.id).text, plain(T.km.noGroup));
  await w.inTopic(admin, REPORTS, { text: '/setup@map_help_test_bot reports' });
  assert.deepEqual(await w.bot.store.home(), { chat: GROUP, reports: REPORTS, help: null, tips: null });
  await w.inTopic(admin, null, { text: '/setup@other_bot help' });
  assert.equal((await w.bot.store.home()).help, null);
  const other = -1009;
  w.tg.addChat({ id: other, type: 'supergroup' }, { admins: [stranger.id] });
  await w.bot.onMessage(w.tg.message(other, stranger, { text: '/setup reports' }));
  assert.equal((await w.bot.store.home()).chat, GROUP);
  // An admin who posts as the group itself can set up too.
  await w.bot.onMessage(w.tg.message(GROUP, { id: 1087968824, is_bot: true, first_name: 'Group' }, { text: '/setup help', sender_chat: { id: GROUP }, message_thread_id: HELP, is_topic_message: true }));
  assert.equal((await w.bot.store.home()).help, HELP);
  await w.bot.onMessage({ chat: { id: GROUP, type: 'group' }, migrate_to_chat_id: -100777 });
  assert.equal((await w.bot.store.home()).chat, -100777);
});

test('help in the group is private; in a private chat plain text is enough', async () => {
  const w = await world();
  const before = w.tg.chats.get(GROUP).messages.size;
  await w.hidden(dara, '/help mph');
  assert.match(w.lastHidden().text, /Metric/);
  assert.equal(w.tg.chats.get(GROUP).messages.size, before, 'nothing is posted for everyone');
  await w.press(w.lastHidden(), dara, 'm');
  assert.equal(w.lastHidden().text, T.km.menu);
  await w.press(w.lastHidden(), dara, 'ma');
  assert.equal(w.lastHidden().reply_markup.inline_keyboard.length, CARDS.length + 1, 'every card, and the way back');
  await w.dm(dara, 'ផ្លូវអត់ឈ្មោះដាក់ម៉េច');
  assert.match(w.last(dara.id).text, /None/);
  await w.dm(dara, 'សួស្ដីបង');
  assert.equal(w.last(dara.id).text, T.km.small);
});

test('a hidden command answered late falls back to a private message', async () => {
  const w = await world();
  const m = w.tg.hiddenCommand(GROUP, dara, { text: '/help mph' });
  w.later(16);
  await w.bot.onMessage(m);
  assert.match(w.last(dara.id).text, /Metric/);
});

test('an unanswered question can be posted once, and is listed for admins without a name', async () => {
  const w = await world();
  await w.dm(dara, 'តើអាចដាក់ចំណតឡានក្រុងលើផែនទីបានទេ 012 345 678');
  if (w.last(dara.id).text === T.km.maybe) await w.press(w.last(dara.id), dara, '^n:');
  assert.equal(w.last(dara.id).text, plain(T.km.noAnswer));
  const m = w.last(dara.id);
  await w.press(m, dara, '^p:');
  const post = w.last(GROUP);
  assert.equal(post.message_thread_id, HELP);
  assert.match(post.text, /Dara/);
  assert.doesNotMatch(post.text, /012/);
  await w.bot.onCallback(w.tg.press(m, dara, 'p:1'));
  assert.equal(w.last(GROUP), post);
  await w.dm(admin, '/missed');
  assert.match(w.last(admin.id).text, /ចំណតឡានក្រុង/);
  assert.doesNotMatch(w.last(admin.id).text, /Dara/);
  await w.dm(dara, '/missed');
  assert.equal(w.last(dara.id).text, T.km.adminsOnly);
});

test('"not what I asked" records the miss and offers to post', async () => {
  const w = await world();
  await w.dm(dara, 'speed នៅលើទូរសព្ទខ្ញុំយឺត');
  await w.press(w.last(dara.id), dara, '^n:');
  assert.equal(w.last(dara.id).text, plain(T.km.noAnswer));
  assert.equal((await w.db.get('SELECT state FROM questions', {})).state, 'miss');
});

test('the whole life of a request', async () => {
  const w = await world();
  await w.hidden(dara, `/fix ${LINK} ផ្លូវថ្មីក្បែរផ្សារ`);
  await w.press(w.lastHidden(), dara, '^f:\\d+:missing$');
  assert.match(w.lastHidden().text, /សំណើលេខ 1/);
  let card = await w.cardOf(1);
  assert.equal(card.message_thread_id, REPORTS);
  assert.match(card.text, /សំណើលេខ 1៖ ខ្វះផ្លូវ/);
  assert.match(card.text, /ខេត្តសៀមរាប/);
  assert.match(card.text, /ផ្លូវថ្មីក្បែរផ្សារ/);
  assert.match(card.text, /Siem Reap/);
  assert.ok(!JSON.stringify(card.reply_markup).includes('s=20489175039'), 'layer settings are gone');

  await w.press(card, sophea, 'r:1:t');
  assert.equal((await w.req(1)).helper_name, 'Sophea');
  assert.match(card.text, /Sophea/);
  assert.match((await w.press(card, dara, 'r:1:g')).text, /បើក/); // the asker may give it back
  await w.press(card, sophea, 'r:1:t');
  await w.press(card, sophea, 'r:1:d');
  assert.equal((await w.req(1)).status, 'done');
  assert.match(w.last(dara.id).text, /សំណើលេខ 1 រួចរាល់ហើយ/);
  await w.press(card, dara, 'r:1:o');
  assert.equal((await w.req(1)).status, 'open');
});

test('two people tapping at once: one gets it', async () => {
  const w = await world();
  await report(w);
  const card = await w.cardOf(1);
  await Promise.all([w.bot.onCallback(w.tg.press(card, sophea, 'r:1:t')), w.bot.onCallback(w.tg.press(card, admin, 'r:1:t'))]);
  const r = await w.req(1);
  assert.equal(r.status, 'taken');
  assert.ok([1, 3].includes(r.helper_id));
  assert.equal(w.tg.toasts.length >= 2, true);
});

test('others cannot finish or give back a request that is not theirs', async () => {
  const w = await world();
  const lee = user(4, 'Lee');
  w.tg.chats.get(GROUP).members.set(4, lee);
  await report(w);
  const card = await w.cardOf(1);
  await w.press(card, sophea, 'r:1:t');
  assert.equal((await w.press(card, lee, 'r:1:d')).text, T.km.notYours);
  assert.equal((await w.press(card, lee, 'r:1:g')).text, T.km.notYours);
  assert.equal((await w.req(1)).status, 'taken');
  await w.press(card, admin, 'r:1:d');
  assert.equal((await w.req(1)).status, 'done');
});

test('needs a higher level: the asker hears, and a higher editor can take it', async () => {
  const w = await world();
  await report(w);
  const card = await w.cardOf(1);
  await w.press(card, sophea, 'r:1:h');
  assert.match(w.last(dara.id).text, /កម្រិតខ្ពស់/);
  await w.press(card, admin, 'r:1:t');
  await w.press(card, admin, 'r:1:d');
  assert.equal((await w.req(1)).status, 'done');
});

test('someone who never opened a private chat is told under the card', async () => {
  const w = await world();
  w.tg.strangerPrivate.add(dara.id);
  await w.hidden(dara, `/fix ${LINK}`);
  await w.press(w.lastHidden(), dara, '^f:\\d+:speed$');
  const card = await w.cardOf(1);
  await w.press(card, sophea, 'r:1:t');
  await w.press(card, sophea, 'r:1:d');
  const note = w.last(GROUP);
  assert.equal(note.reply_to, card.message_id);
  assert.match(note.html, /tg:\/\/user\?id=2/);
});

test('/fix as a reply uses the link and photo of that message, and works when shown to all', async () => {
  const w = await world();
  const src = w.tg.message(GROUP, sophea, { caption: `មើលនេះ ${LINK}`, photo: [{ file_id: 'small' }, { file_id: 'big' }] });
  await w.inTopic(dara, REPORTS, { text: '/fix ល្បឿន 40', reply_to_message: src });
  const ask = w.last(GROUP);
  assert.match(JSON.stringify(ask.reply_markup), /f:1:speed/);
  // Someone else's tap changes nothing.
  assert.equal((await w.press(ask, sophea, '^f:1:speed$')).text, T.km.gone);
  await w.press(ask, dara, '^f:1:speed$');
  assert.ok(!w.tg.chats.get(GROUP).messages.has(ask.message_id), 'the open question is taken away');
  const r = await w.req(1);
  assert.deepEqual([r.note, r.photo, r.has_photo], ['ល្បឿន 40', 'big', 1]);
  const card = await w.cardOf(1);
  assert.match(card.caption, /ល្បឿន 40/);
  await w.press(card, sophea, 'r:1:t');
  assert.match(card.caption, /Sophea/);
});

test('a missing link is asked for, and the photo sent first is kept', async () => {
  const w = await world();
  await w.dm(dara, { photo: [{ file_id: 'p1' }], caption: 'ផ្លូវដាច់' });
  assert.equal(w.last(dara.id).text, plain(T.km.needLinkPrivate));
  await w.dm(dara, LINK);
  await w.press(w.last(dara.id), dara, '^f:\\d+:connect$');
  const r = await w.req(1);
  assert.deepEqual([r.photo, r.note], ['p1', 'ផ្លូវដាច់']);
  await w.hidden(sophea, '/fix');
  assert.equal(w.lastHidden().text, plain(T.km.needLink));
  await w.dm(sophea, 'https://www.waze.com/editor?env=row');
  assert.equal(w.last(sophea.id).text, T.km.linkNoPlace);
});

test('same place, outside Cambodia, daily limit, strangers', async () => {
  const w = await world();
  await report(w);
  await w.dm(sophea, LINK.replace('13.36330', '13.36340'));
  assert.match(w.last(sophea.id).text, /សំណើលេខ 1/);
  await w.press(w.last(sophea.id), sophea, '^x:');
  await w.press(w.last(sophea.id), sophea, '^f:\\d+:speed$');
  assert.equal((await w.req(2)).type, 'speed');

  await w.dm(dara, LINK.replace('13.36330', '51.5'));
  assert.equal(w.last(dara.id).text, T.km.outside);

  for (let i = 1; i < config.requestsPerDay; i++) await report(w, dara, LINK.replace('13.36330', `13.${40 + i}`));
  await w.dm(dara, LINK.replace('13.36330', '13.9'));
  assert.equal(w.last(dara.id).text, plain(T.km.limit(config.requestsPerDay)));
  w.later(86401);
  await report(w, dara, LINK.replace('13.36330', '13.9'));

  await w.dm(stranger, LINK.replace('13.36330', '12.5'));
  assert.equal(w.last(stranger.id).text, T.km.membersOnly);
});

test('one tap makes one request, even when Telegram sends it twice', async () => {
  const w = await world();
  await w.dm(dara, LINK);
  const m = w.last(dara.id);
  await Promise.all([1, 2].map(() => w.bot.onCallback(w.tg.press(m, dara, 'f:1:missing'))));
  assert.equal((await w.db.get('SELECT count(*) AS n FROM requests', {})).n, 1);
});

test('if the group post fails, no number is used and the member is told', async () => {
  const w = await world();
  await w.dm(dara, LINK);
  const m = w.last(dara.id);
  const send = w.tg.chats.get(GROUP);
  w.tg.chats.delete(GROUP);
  await w.bot.onCallback(w.tg.press(m, dara, 'f:1:missing'));
  assert.equal(w.last(dara.id).text, T.km.postFailed);
  w.tg.chats.set(GROUP, send);
  await report(w);
  assert.equal((await w.db.get('SELECT max(id) AS n FROM requests', {})).n, 1);
});

test('a location offers a report or the list near it', async () => {
  const w = await world();
  await report(w);
  await w.dm(sophea, { location: { latitude: 13.40, longitude: 103.86 } });
  await w.press(w.last(sophea.id), sophea, '^a:');
  assert.match(w.last(sophea.id).text, /4\.\d km/);
  await w.press(w.last(sophea.id), sophea, '^d:');
  await w.press(w.last(sophea.id), sophea, '^f:\\d+:other$');
  assert.equal((await w.req(2)).type, 'other');
});

test('/open: provinces, pages and links', async () => {
  const w = await world();
  await w.hidden(dara, '/open');
  assert.equal(w.lastHidden().text, T.km.openNone);
  for (let i = 0; i < 12; i++) {
    await w.bot.store.addRequest({ lat: i < 10 ? 13.3 + i / 100 : 11.55, lon: i < 10 ? 103.85 : 104.92, type: 'missing', province: i < 10 ? 'srp' : 'pnh', askerId: 2, askerName: 'Dara' });
    await w.bot.store.setPosted(i + 1, GROUP, REPORTS, 100 + i, false);
  }
  await w.hidden(dara, '/open');
  await w.press(w.lastHidden(), dara, 'o:srp:0');
  assert.match(w.lastHidden().html, /t\.me\/c\/1234567890\/11\/100/);
  await w.press(w.lastHidden(), dara, 'o:srp:1');
  assert.match(w.lastHidden().text, /\n🟡 9 /);
  await w.press(w.lastHidden(), dara, '^o$');
  await w.press(w.lastHidden(), dara, 'o:pnh:0');
  assert.match(w.lastHidden().text, /ភ្នំពេញ/);
});

test('welcome: one at a time, and first steps shown only to the person who taps', async () => {
  const w = await world();
  await w.inTopic(sophea, null, { new_chat_members: [user(20, 'Vann <b>')] });
  const first = w.last(GROUP);
  assert.match(first.text, /Vann <b>/);
  await w.inTopic(sophea, null, { new_chat_members: [user(21, 'Rith'), { id: 22, is_bot: true, first_name: 'Bot' }] });
  assert.ok(!w.tg.chats.get(GROUP).messages.has(first.message_id));
  assert.doesNotMatch(w.last(GROUP).text, /Bot/);
  await w.press(w.last(GROUP), user(21, 'Rith'), 's');
  assert.match(w.lastHidden().text, /3 ជំហាន/);
  await w.dm(admin, '/lang');
  await w.press(w.last(admin.id), admin, 'l:en');
  await w.dm(admin, '/stats');
  assert.match(w.last(admin.id).text, /New members 2 .*\nFirst steps opened 1/);
});

test('nightly: stale requests open again, old names, photos and notes go', async () => {
  const w = await world();
  await w.dm(dara, { photo: [{ file_id: 'face' }], caption: `${LINK} note` });
  await w.press(w.last(dara.id), dara, '^f:\\d+:missing$');
  const card = await w.cardOf(1);
  await w.press(card, sophea, 'r:1:t');
  w.later(3 * 86400 - 10); await w.bot.nightly();
  assert.equal((await w.req(1)).status, 'taken');
  w.later(20); await w.bot.nightly();
  assert.equal((await w.req(1)).status, 'open');
  assert.match(w.last(sophea.id).text, /សំណើលេខ 1/);
  await w.press(card, sophea, 'r:1:t');
  await w.press(card, sophea, 'r:1:d');
  w.later(91 * 86400); await w.bot.nightly();
  const r = await w.req(1);
  assert.deepEqual([r.asker_id, r.asker_name, r.helper_id, r.helper_name, r.photo, r.note], [null, null, null, null, null, null]);
  assert.equal(card.photo[0].file_id.name, 'removed.png');
  assert.doesNotMatch(card.caption, /Dara|Sophea/);
  assert.match(card.caption, /សំណើលេខ 1/);
});

test('/forget removes the person everywhere at once', async () => {
  const w = await world();
  await report(w, dara, `${LINK} secret note`);
  await report(w, sophea, LINK.replace('13.36330', '13.5'));
  await w.press(await w.cardOf(2), dara, 'r:2:t');
  await w.dm(dara, '/lang'); await w.press(w.last(dara.id), dara, 'l:en');
  await w.dm(dara, '/forget');
  await w.press(w.last(dara.id), dara, '^g$');
  assert.equal(w.last(dara.id).text, T.en.forgetDone);
  assert.doesNotMatch(JSON.stringify(await w.db.all('SELECT * FROM requests', {})), /Dara|secret/);
  assert.equal((await w.db.get('SELECT count(*) AS n FROM requests WHERE asker_id = 2 OR helper_id = 2', {})).n, 0);
  assert.equal(await w.bot.store.lang(2), null);
  assert.doesNotMatch((await w.cardOf(1)).text, /Dara|secret/);
  assert.equal((await w.req(2)).status, 'open');
});

test('Friday list and weekly tip', async () => {
  const w = await world();
  const before = w.tg.chats.get(GROUP).messages.size;
  await w.bot.weekly();
  assert.equal(w.tg.chats.get(GROUP).messages.size, before, 'silent when there is nothing');
  await report(w); await report(w, sophea, LINK.replace('13.36330', '13.5'));
  await w.press(await w.cardOf(1), admin, 'r:1:t'); await w.press(await w.cardOf(1), admin, 'r:1:d');
  await w.bot.weekly();
  const m = w.last(GROUP);
  assert.match(m.text, /រួចរាល់ 1 \n🟡 នៅសល់ 1 /); assert.match(m.text, /អរគុណចំពោះអ្នកជួយសប្ដាហ៍នេះ៖ Admin/); assert.match(m.text, /កុំប្រើទូរសព្ទ/);
  await w.bot.tip();
  assert.equal(w.last(GROUP).message_thread_id, TIPS);
  assert.equal(w.last(GROUP).poll.type, 'quiz');
  const q1 = w.last(GROUP).poll.question;
  await w.bot.tip();
  assert.notEqual(w.last(GROUP).poll.question, q1);
  await w.inTopic(admin, TIPS, { text: '/setup tips off' });
  const n = w.tg.chats.get(GROUP).messages.size;
  await w.bot.tip();
  assert.equal(w.tg.chats.get(GROUP).messages.size, n);
});

test('quiz runs in private from first to last question', async () => {
  const w = await world();
  await w.hidden(dara, '/quiz');
  assert.match(JSON.stringify(w.lastHidden().reply_markup), /start=quiz/);
  await w.dm(dara, '/start quiz');
  let n = 0;
  while (w.last(dara.id).poll) { n++; assert.ok(n < 20); w.later(10); await w.press(w.last(dara.id), dara, '^u:'); }
  assert.equal(n, CARDS.filter((c) => c.quiz && !c.pending).length);
  assert.equal(w.last(dara.id).text, T.km.quizEnd);
});

test('admins edit cards from Telegram', async () => {
  const w = await world();
  await w.dm(admin, '/card none km អត្ថបទថ្មី <ok>');
  await w.dm(admin, '/card none add ផ្លូវគ្មានស្លាក, nameless');
  await w.dm(dara, 'nameless');
  assert.match(w.last(dara.id).text, /អត្ថបទថ្មី <ok>/);
  await w.dm(admin, '/card none reset');
  await w.dm(dara, '/help មិនស្គាល់ឈ្មោះ');
  assert.match(w.last(dara.id).text, /None/);
  await w.dm(dara, '/help alley');
  assert.match(w.last(dara.id).text, /ចំណាំ៖ វិធានសម្រាប់កម្ពុជា/);
  await w.dm(admin, '/card alley approve');
  await w.dm(dara, '/help alley');
  assert.doesNotMatch(w.last(dara.id).text, /ចំណាំ៖ វិធានសម្រាប់កម្ពុជា/);
  await w.dm(admin, '/card alley hide');
  await w.dm(dara, '/help alley');
  assert.doesNotMatch(w.last(dara.id).text, /Passageway/);
  await w.dm(admin, '/card');
  assert.match(w.last(admin.id).text, /hidden/);
  await w.dm(dara, '/card none km hacked');
  assert.equal(w.last(dara.id).text, T.km.adminsOnly);
});

test('a voice note becomes a card members can listen to, and the speaker can take it back', async () => {
  const w = await world();
  const voice = w.tg.message(GROUP, sophea, { voice: { file_id: 'V1' } });
  await w.inTopic(admin, HELP, { text: '/save parking ចំណតរថយន្ត', reply_to_message: voice });
  await w.hidden(dara, '/help ចំណតរថយន្ត');
  await w.press(w.lastHidden(), dara, 'v:parking');
  assert.equal(w.lastHidden().voice.file_id, 'V1');
  await w.dm(sophea, '/forget'); await w.press(w.last(sophea.id), sophea, '^g$');
  await w.hidden(dara, '/help ចំណតរថយន្ត');
  assert.doesNotMatch(JSON.stringify(w.lastHidden().reply_markup), /v:parking/);
  await w.inTopic(admin, HELP, { text: '/save parking ចំណតរថយន្ត\nដាក់ជា Parking lot' });
  await w.hidden(dara, '/help ចំណតរថយន្ត');
  assert.match(w.lastHidden().text, /Parking lot/);
});

test('close, merge, delete, export, erase', async () => {
  const w = await world();
  await report(w); await report(w, dara, LINK.replace('13.36330', '13.5')); await report(w, dara, LINK.replace('13.36330', '13.6'));
  await w.dm(admin, '/merge 2 1');
  assert.match((await w.cardOf(2)).text, /លេខ 1/);
  const gone = await w.cardOf(3);
  await w.dm(admin, '/delete 3');
  assert.ok(!w.tg.chats.get(GROUP).messages.has(gone.message_id));
  assert.equal((await report(w, dara, LINK.replace('13.36330', '13.7'))).id, 4, 'a deleted number is not used again');
  const old = await w.cardOf(1);
  w.later(3 * 86400);
  await w.dm(admin, '/delete 1');
  assert.doesNotMatch(old.text, /Dara/);
  await w.dm(admin, '/close 4');
  assert.equal((await w.req(4)).status, 'closed');
  await w.dm(admin, '/export');
  const file = [...w.tg.chats.get(1).messages.values()].find((m) => m.document).document.data;
  assert.equal(JSON.parse(file).requests.length, 2);
  assert.doesNotMatch(file, /Dara|"asker/);
  await w.inTopic(admin, REPORTS, { text: '/setup erase yes' });
  assert.ok(await w.req(4), 'nothing is erased while connected');
  await w.inTopic(admin, REPORTS, { text: '/setup reset' });
  await w.inTopic(admin, REPORTS, { text: '/setup erase yes' });
  assert.equal((await w.db.get('SELECT count(*) AS n FROM requests', {})).n, 0);
});

test('the bot leaves ordinary group talk and other bots alone', async () => {
  const w = await world();
  const n = w.tg.calls.length;
  await w.inTopic(dara, HELP, { text: 'អរគុណបង', reply_to_message: { from: w.tg.me } });
  await w.bot.onMessage(w.tg.message(GROUP, { id: 77, is_bot: true, first_name: 'X' }, { text: '/help' }));
  await w.inTopic(dara, HELP, { text: '/help@another_bot' });
  await w.inTopic(dara, HELP, { text: '/unknowncommand' });
  assert.equal(w.tg.calls.slice(n).filter(([m]) => m.startsWith('send')).length, 0);
});

test('a flood of messages is slowed down', async () => {
  const w = await world();
  for (let i = 0; i < config.actionsPerMinute; i++) await w.dm(dara, 'mph');
  await w.dm(dara, 'mph');
  assert.equal(w.last(dara.id).text, T.km.tooFast);
  w.later(61);
  await w.dm(dara, 'mph');
  assert.match(w.last(dara.id).text, /Metric/);
});

test('names from Telegram cannot break a card', async () => {
  const w = await world();
  const odd = user(5, '<a href="x">&\n'.repeat(5));
  w.tg.chats.get(GROUP).members.set(5, odd);
  w.tg.addChat({ id: 5, type: 'private' });
  await report(w, odd, `${LINK} <script> & "x"`);
  assert.match((await w.cardOf(1)).text, /<script> & "x"/);
  assert.deepEqual(w.logs, []);
});

test('the longest card with a photo fits a caption', async () => {
  const w = await world();
  const long = user(6, 'ឈ្មោះ'.repeat(12));
  w.tg.chats.get(GROUP).members.set(6, long); w.tg.addChat({ id: 6, type: 'private' });
  await w.dm(long, { photo: [{ file_id: 'p' }], caption: `${LINK} ${'ក'.repeat(500)}` });
  await w.press(w.last(6), long, '^f:\\d+:direction$');
  assert.ok((await w.cardOf(1)).photo);
});

test('install sets commands Telegram accepts, in both languages', async () => {
  const w = await world();
  assert.equal(await w.bot.install(), '@map_help_test_bot');
  const cmds = w.tg.calls.filter(([m]) => m === 'setMyCommands').map(([, p]) => p);
  assert.equal(cmds.length, 9);
  assert.ok(cmds.find((c) => c.scope.type === 'all_group_chats').commands.find((c) => c.command === 'menu').is_ephemeral);
  assert.deepEqual(cmds.find((c) => c.scope.type === 'all_private_chats').commands.map((c) => c.command), ['menu']);
  assert.ok(!cmds.find((c) => c.scope.type === 'all_private_chats').commands.some((c) => c.is_ephemeral));
  assert.deepEqual(Object.keys(TYPES).length, 7);
});

test('the bot needs nothing beyond plain JavaScript, because the platform documents no web classes', async () => {
  const { bundle } = await import('../tools/make_practice.mjs');
  const { createContext, runInContext } = await import('node:vm');
  const w = await world({ connect: false });
  const box = createContext({ out: {} });
  assert.equal(runInContext('typeof URL + typeof setTimeout + typeof TextEncoder', box), 'undefinedundefinedundefined');
  runInContext(`${bundle().replace(/^M\.telegram = [\s\S]*$/m, '')}\nout.createBot = M.bot.createBot;`, box);
  const bot = box.out.createBot({ db: w.db, api: w.tg.api, now: w.now });
  await bot.onMessage(w.tg.message(GROUP, admin, { text: '/setup reports', message_thread_id: REPORTS, is_topic_message: true }));
  await bot.onMessage(w.tg.message(dara.id, dara, { text: LINK }));
  await bot.onCallback(w.tg.press(w.last(dara.id), dara, 'f:1:missing'));
  assert.match((await w.cardOf(1)).text, /សំណើលេខ 1/);
  await bot.onMessage(w.tg.message(dara.id, dara, { text: 'ផ្លូវអត់ឈ្មោះដាក់ម៉េច' }));
  assert.match(w.last(dara.id).text, /None/);
});

test('handlers and tasks load on the platform’s own imports', async () => {
  const { telegram } = await import('sdk');
  telegram.addChat({ id: 2, type: 'private' });
  await (await import('../tgcloud/handlers/message.js')).default(telegram.message(2, dara, { text: '/start' }));
  assert.match([...telegram.chats.get(2).messages.values()].at(-2).text, /Waze KH Help Bot/);
  await (await import('../tgcloud/handlers/callback_query.js')).default(telegram.press([...telegram.chats.get(2).messages.values()].at(-1), dara, 'm'));
  for (const t of ['weekly', 'tip', 'remind', 'nightly', 'cleanup', 'install']) await (await import(`../tgcloud/tasks/${t}.js`)).default({});
});
