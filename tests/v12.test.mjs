// The lessons page inside Telegram.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { config } from '../tgcloud/lib/config.js';
import { CARDS } from '../tgcloud/lib/cards.js';
import { buildSite } from '../tools/make_site.mjs';
import { world, admin, dara, sophea, GROUP, REPORTS } from './support/world.mjs';

const root = new URL('../', import.meta.url);
const URL_ = 'https://app123.tgcloud.ai/';
config.learnUrl = ''; // the tests don't depend on the address in config.js
const withPage = async (fn) => { config.learnUrl = URL_; try { return await fn(); } finally { config.learnUrl = ''; } };
const buttons = (m) => (m.reply_markup?.inline_keyboard || []).flat();
const lessonOf = (m) => buttons(m).find((b) => b.web_app || /start(app)?=(lesson_)?[a-z]+_(km|en)$/.test(b.url || ''));

test('site/index.html is up to date with lessons/', () => {
  assert.equal(readFileSync(new URL('site/index.html', root), 'utf8'), buildSite(), 'run: npm run site');
  assert.match(readFileSync(new URL('tgcloud.jsonc', root), 'utf8'), /"static": \{ "source": "site" \}/);
});

test('every lesson a card points to is on the page', () => {
  const page = readFileSync(new URL('lessons/lessons.html', root), 'utf8');
  for (const c of CARDS.filter((x) => x.lesson && !['home', 'tools'].includes(x.lesson))) assert.ok(new RegExp(`id:\\s*['"]${c.lesson}['"]`).test(page), `${c.key} → ${c.lesson}`);
});

test('without an address there are no lesson buttons', async () => {
  const w = await world();
  await w.dm(dara, '/start card_connect');
  assert.equal(lessonOf(w.last(dara.id)), undefined);
  await w.bot.install();
  assert.deepEqual(w.tg.calls.findLast(([n]) => n === 'setChatMenuButton')[1], { menu_button: { type: 'commands' } });
});

test('in a private chat a card opens its lesson at once', () => withPage(async () => {
  const w = await world();
  await w.dm(dara, '/start card_connect');
  assert.equal(lessonOf(w.last(dara.id)).web_app.url, `${URL_}?open=join_km`);
  await w.dm(dara, '/lang en');
  await w.dm(dara, '/start card_direction');
  assert.equal(lessonOf(w.last(dara.id)).web_app.url, `${URL_}?open=turns_en`);
  await w.dm(dara, '/start');
  assert.equal(lessonOf(w.last(dara.id)).web_app.url, `${URL_}?open=home_en`);
  await w.bot.install();
  assert.equal(w.tg.calls.findLast(([n]) => n === 'setChatMenuButton')[1].menu_button.web_app.url, URL_);
}));

test('in the group the button goes through the private chat, or straight in when BotFather allows it', () => withPage(async () => {
  const w = await world();
  await w.hidden(dara, '/help mph');
  assert.equal(lessonOf(w.lastHidden()).url, 'https://t.me/map_help_test_bot?start=lesson_setup_km');
  await w.dm(dara, '/start lesson_setup_km');
  assert.equal(lessonOf(w.last(dara.id)).web_app.url, `${URL_}?open=setup_km`);
  w.tg.me.has_main_web_app = true;
  w.later(601);
  await w.hidden(dara, '/help mph');
  assert.equal(lessonOf(w.lastHidden()).url, 'https://t.me/map_help_test_bot?startapp=setup_km');
  delete w.tg.me.has_main_web_app;
  assert.ok(w.tg.calls.every(([, p]) => !(p.chat_id === GROUP && JSON.stringify(p).includes('web_app'))), 'Telegram refuses that button in groups');
}));

test('the page opens at the right place and tidies its address', () => {
  const open = ({ search = '', hash = '', param = '', saved = null, initData = 'x', version = 8 } = {}) => {
    const seen = { route: undefined, back: null, opened: [] }, store = saved ? { wkh1: saved } : {}, on = {};
    const location = { search, hash, pathname: '/' };
    const back = { show: () => { seen.back = true; }, hide: () => { seen.back = false; }, onClick: (f) => { on.back = f; } };
    const app = { initData, initDataUnsafe: { start_param: param }, isVersionAtLeast: (v) => version >= Number(v), ready() {}, expand() {}, setHeaderColor() {}, disableVerticalSwipes() {}, BackButton: back, openLink: (u) => seen.opened.push(['out', u]), openTelegramLink: (u) => seen.opened.push(['telegram', u]) };
    const box = { window: { Telegram: { WebApp: app } }, location, URLSearchParams, console, history: { replaceState: (_, __, u) => { seen.route = u; location.hash = u.includes('#') ? u.slice(u.indexOf('#')) : ''; } }, localStorage: { getItem: (k) => store[k] ?? null, setItem: (k, v) => { store[k] = v; } }, document: { addEventListener: (n, f) => { on[n] = f; } }, addEventListener: (n, f) => { on[n] = f; } };
    runInNewContext(readFileSync(new URL('lessons/telegram.js', root), 'utf8'), box);
    return { ...seen, seen, store, on, location };
  };
  assert.equal(open({ search: '?open=join_en', hash: '#tgWebAppData=abc' }).route, '/#lesson-join');
  assert.equal(open({ param: 'setup_km', hash: '#tgWebAppData=abc' }).route, '/#lesson-setup');
  assert.equal(open({ hash: '#tgWebAppData=abc' }).route, '/');
  assert.equal(open({ search: '?open=tools_km' }).route, '/#tools');
  assert.equal(open({ search: '?open=<b>', initData: '' }).route, '/');
  assert.equal(open({ hash: '#lesson-join', initData: '' }).route, undefined);
  assert.deepEqual(open({ search: '?open=join_en' }).store, { wkh1: '{"lang":"en"}' });
  assert.deepEqual(open({ search: '?open=join_en', saved: '{"lang":"km"}' }).store, { wkh1: '{"lang":"km"}' });
  const p = open({ search: '?open=join_km' });
  assert.equal(p.back, true);
  p.on.back(); assert.equal(p.location.hash, 'home');
  const press = (href) => p.on.click({ target: { closest: () => ({ href }) }, preventDefault() {} });
  press('https://t.me/example'); press('https://www.waze.com/editor');
  assert.deepEqual(p.seen.opened, [['telegram', 'https://t.me/example'], ['out', 'https://www.waze.com/editor']]);
  assert.equal(open({ search: '?open=join_km', version: 6 }).back, null);
});

test('pop-ups never show HTML tags, and every other text is valid HTML', async () => {
  const { T, ADMIN, GROUP } = await import('../tgcloud/lib/texts.js');
  const { plain } = await import('./support/telegram.mjs');
  for (const L of ['km', 'en']) {
    const t = T[L];
    for (const x of [t.tooFast, t.changed, t.gaveBack, t.gone, t.markedDone, t.markedHigh, t.membersOnly, t.notYours, t.oops, t.reopened, t.tookIt(1), t.takenBy('A')]) assert.doesNotMatch(x, /[<>&]/);
  }
  for (const set of [T.km, T.en, ADMIN.km, ADMIN.en, GROUP]) {
    for (const v of Object.values(set)) if (typeof v !== 'object') plain(String(typeof v === 'function' ? v(v === set.setupHelp ? [['1', '2']] : '1', '2', '3', '4') : v));
  }
});

test('cards, lists and tables are rich messages, and ordinary ones when Telegram refuses them', async () => {
  const { classic, blocks, isRich } = await import('../tgcloud/lib/rich.js');
  const { plain } = await import('./support/telegram.mjs');
  for (const c of CARDS) for (const L of ['km', 'en']) {
    const html = `<h3>x</h3>${blocks(c.body[L])}`;
    assert.ok(isRich(html)); plain(html); plain(classic(html));
    const letters = (s) => s.replace(/📋|[^\p{L}\p{N}]/gu, '');
    assert.equal(letters(plain(classic(html))).replace(/\d/g, ''), letters(plain(html)).replace(/\d/g, ''), `${c.key}: no word is lost`);
  }
  const run = async (refuse) => {
    const w = await world();
    if (refuse) w.tg.fail.set('sendRichMessage', "Bad Request: can't parse rich message");
    await w.dm(dara, '/start');
    const hello = w.last(dara.id);
    await w.dm(dara, 'https://www.waze.com/editor?env=row&lat=13.3633&lon=103.8564');
    await w.dm(dara, 'ផ្លាក 40 <x>');
    await w.press(w.last(dara.id), dara, '^f:\\d+:speed$');
    await w.dm(dara, '/mine'); await w.dm(dara, '/open'); await w.dm(dara, '/privacy'); await w.dm(admin, '/card'); await w.dm(admin, '/stats');
    return { hello, card: await w.cardOf(1), list: w.last(dara.id) };
  };
  const a = await run(false), b = await run(true);
  assert.ok(a.hello.rich && a.card.rich);
  assert.match(a.card.html, /<table.*<blockquote>ផ្លាក 40 &lt;x&gt;<cite>.*<tg-map lat="13\.3633" long="103\.8564"/s);
  assert.deepEqual(a.card.reply_markup.inline_keyboard.at(-1).map((x) => x.copy_text.text), ['13.3633, 103.8564', 'https://www.waze.com/editor?env=row&lat=13.3633&lon=103.8564&zoomLevel=17']);
  assert.ok(!b.hello.rich && !b.card.rich);
  assert.match(b.card.text, /ផ្លាក 40 <x>/);
  assert.match(b.card.text, /13\.3633, 103\.8564/);
  assert.equal(b.card.reply_markup.inline_keyboard.length, a.card.reply_markup.inline_keyboard.length);
});

test('a place or an answer can be read from a rich message', async () => {
  const { messageText } = await import('../tgcloud/lib/rich.js');
  // As Telegram returned it from the live bot.
  const m = { rich_message: { blocks: [{ type: 'heading', text: 'T', size: 3 }, { type: 'table', cells: [[{ text: 'x', is_header: true }, { text: [{ type: 'code', text: '13.3633, 103.8564' }, ' ', { type: 'button', button: { text: 'Copy' } }] }]] }, { type: 'blockquote', blocks: [{ type: 'paragraph', text: 'q' }], credit: 'Dara' }] } };
  assert.match(messageText(m), /T.*x.*13\.3633, 103\.8564.*q Dara/);
  assert.equal(messageText(undefined), '');
});

const ED = 'https://www.waze.com/editor?env=row&lat=13.3633&lon=103.8564';
const GM = 'https://www.google.com/maps/@11.5564,104.9282,17z';
const cardsIn = (w, topic) => [...w.tg.chats.get(GROUP).messages.values()].filter((m) => m.from.id === w.tg.me.id && m.message_thread_id === topic);
const count = async (w) => (await w.db.get('SELECT count(*) AS n FROM requests', {})).n;

test('watching the chat: problems at a place become requests, other talk is left alone', async () => {
  const yes = [
    [`ផ្លូវនេះដាច់ ${ED}`, 'connect'], [`ជួយមើលផង ល្បឿនខុស ${ED}`, 'speed'], [`this road is missing ${GM}`, 'missing'],
    ['13.3633, 103.8564 ផ្លូវបត់ឆ្វេងមិនបាន ខុស', 'direction'], [`សូមជួយពិនិត្យការកែផង ${ED}`, 'review'], [`តើកន្លែងនេះត្រូវធ្វើម៉េច ${ED}`, 'other'], [`ខ្វះផ្លូវ ${GM}`, 'missing'],
  ];
  for (const [text, type] of yes) {
    const w = await world();
    await w.inTopic(dara, null, { text });
    const r = await w.req(1);
    assert.equal(r?.type, type, text);
    assert.equal(r.asker_id, dara.id);
    assert.equal((await w.cardOf(1)).message_thread_id, 11);
    const reply = w.last(GROUP);
    assert.ok(!reply.message_thread_id && reply.reply_markup.inline_keyboard.flat().some((b) => /\/c\//.test(b.url || '')));
    await assert.doesNotReject(w.press(reply, dara, 'k:1'));
    assert.equal((await w.req(1)).status, 'closed');
  }
  const w = await world();
  const before = w.tg.chats.get(GROUP).messages.size;
  const no = [`ជួបគ្នានៅហាងកាហ្វេ ${GM}`, `turn left at the shop ${GM}`, `ឈ្មោះហាង ABC ${GM}`, ED, `កែរួចហើយ ${ED}`, `fixed the speed here ${ED}`, 'អរគុណបង', 'តោះញ៉ាំបាយ', 'ញ៉ាំបាយនៅឯណា?', 'how are you?', 'ផ្លូវស្ទះណាស់ថ្ងៃនេះ', 'Where are you going tonight?', `wrong https://www.waze.com/editor?env=row&lat=48.85&lon=2.35`];
  for (const text of no) await w.inTopic(dara, null, { text });
  assert.equal(await count(w), 0);
  assert.equal(w.tg.chats.get(GROUP).messages.size, before + no.length, 'the bot said nothing');
  assert.equal((await w.db.get('SELECT count(*) AS n FROM questions', {})).n, 0, 'nothing is stored');
  assert.equal((await w.db.get('SELECT count(*) AS n FROM drafts', {})).n, 0);
});

test('watching the chat: in the topic for requests, duplicates, limits and the switch', async () => {
  const w = await world();
  await w.inTopic(dara, 11, { text: `សូមមើលកន្លែងនេះ ${ED}` });
  assert.equal((await w.req(1)).type, 'other');
  assert.equal(cardsIn(w, 11).at(-1).message_id, (await w.req(1)).message_id, 'the card is enough in its own topic');
  await w.inTopic(sophea, null, { text: `ផ្លូវដាច់ ${ED}` });
  assert.equal(await count(w), 1);
  assert.match(w.last(GROUP).text, /1/);
  for (let i = 1; i < 9; i++) await w.inTopic(dara, null, { text: `ផ្លូវដាច់ ${ED.replace('13.3633', `13.${400 + i}`)}` });
  assert.equal(await count(w), 5, 'the daily limit holds');
  await w.dm(admin, '/start');
  await w.inTopic(dara, null, { text: '/setup watch off' });
  await w.inTopic(sophea, null, { text: `ផ្លូវដាច់ ${ED.replace('13.3633', '12.1')}` });
  assert.equal(await count(w), 6, 'only admins can switch it off');
  await w.inTopic(admin, null, { text: '/setup watch off' });
  await w.inTopic(sophea, null, { text: `ផ្លូវដាច់ ${ED.replace('13.3633', '12.2')}` });
  assert.equal(await count(w), 6);
  await w.inTopic(admin, null, { text: '/setup watch on' });
  await w.inTopic(sophea, null, { text: `ផ្លូវដាច់ ${ED.replace('13.3633', '12.2')}` });
  assert.equal(await count(w), 7);
});

test('watching the chat: questions about editing go to the topic for questions', async () => {
  const w = await world();
  for (const [text, extra] of [['ធ្វើម៉េចប្ដូរពី mph ទៅ km/h?', {}], ['How do I add a new place in waze editor?', { }]]) {
    const n = cardsIn(w, 12).length;
    await w.inTopic(dara, null, { text, ...extra });
    assert.equal(cardsIn(w, 12).length, n + 1, text);
    assert.ok(cardsIn(w, 12).at(-1).text.includes(text));
  }
  const n = cardsIn(w, 12).length;
  await w.inTopic(dara, 12, { text: 'ធ្វើម៉េចប្ដូរពី mph ទៅ km/h?' });
  const said = w.last(GROUP);
  await w.inTopic(dara, null, { text: 'ធ្វើម៉េចប្ដូរពី mph ទៅ km/h?', reply_to_message: { message_id: 5, from: sophea, text: 'x' } });
  assert.equal(cardsIn(w, 12).length, n, 'not from the topic itself, and not from a conversation');
  assert.equal(w.last(GROUP).message_id, said.message_id);
  await w.dm(dara, '/forget'); await w.press(w.last(dara.id), dara, '^g$');
  assert.ok(!cardsIn(w, 12).some((m) => /Dara/.test(m.text)), '/forget takes the name off');
});

const datas = (m) => buttons(m).map((b) => b.callback_data).filter(Boolean);

test('the menu: every member screen can be reached with buttons, and leads back', async () => {
  const w = await world();
  await w.dm(dara, '/start');
  const [hello, menu] = [...w.tg.chats.get(dara.id).messages.values()].filter((m) => m.from.id === w.tg.me.id).slice(-2);
  assert.ok(hello.reply_markup.keyboard[0][1].request_location);
  assert.ok(!datas(menu).includes('ad'), 'no admin button for members');
  for (const L of ['km', 'en']) {
    w.later(60);
    for (const data of ['h:fix', 'h:ask', 'o', 'h:mine', 'm', 'c:roadcheck', 'h:set']) {
      await w.press(w.last(dara.id), dara, `^${data}$`);
      assert.ok(datas(w.last(dara.id)).includes('h'), data);
      await w.press(w.last(dara.id), dara, '^h$');
      assert.equal(w.last(dara.id).message_id, menu.message_id || w.last(dara.id).message_id);
    }
    await w.press(w.last(dara.id), dara, '^h:set$');
    for (const data of ['h:privacy', 'h:forget']) {
      await w.press(w.last(dara.id), dara, `^${data}$`);
      await w.press(w.last(dara.id), dara, '^h:set$');
    }
    await w.press(w.last(dara.id), dara, L === 'km' ? '^l:en$' : '^l:km$');
    assert.match(w.last(dara.id).text, L === 'km' ? /What would you like/ : /ម៉ឺនុយ/);
    menu.message_id = 0;
  }
  await w.dm(dara, '🏠 Menu');
  assert.ok(datas(w.last(dara.id)).includes('h:fix'));
  await w.press(w.last(dara.id), dara, '^h:fix$');
  await w.dm(dara, { location: { latitude: 13.4, longitude: 103.86 } });
  await w.press(w.last(dara.id), dara, '^d:');
  await w.press(w.last(dara.id), dara, ':missing$');
  assert.equal((await w.req(1)).status, 'open');
});

test('the menu in the group: posted by an admin, answered only to the person who taps', async () => {
  const w = await world({ connect: false });
  const topic = async (id) => { await w.inTopic(admin, id, { text: '/setup' }); return w.last(GROUP); };
  const m = await topic(11);
  await w.press(m, dara, '^su:reports$');
  assert.equal((await w.bot.store.home()).chat, null, 'members cannot set it up');
  await w.press(m, admin, '^su:reports$');
  await w.press(await topic(12), admin, '^su:help$');
  await w.press(await topic(13), admin, '^su:tips$');
  assert.deepEqual(await w.bot.store.home(), { chat: GROUP, reports: 11, help: 12, tips: 13 });
  await w.press(w.last(GROUP), admin, '^su:watch:off$');
  assert.equal(await w.bot.store.getSetting('watch'), 'off');
  await w.press(w.last(GROUP), admin, '^su:watch:on$');
  await w.press(w.last(GROUP), dara, '^su:reset$');
  assert.ok(datas(w.last(GROUP)).includes('su:reset'), 'a member changes nothing');
  await w.press(await topic(12), admin, '^su:post$');
  const post = w.last(GROUP);
  assert.ok(post.pinned && post.message_thread_id === 12);
  const size = w.tg.chats.get(GROUP).messages.size, html = post.html;
  for (const data of ['o', 'h:mine', 'm', 'u:0', 'c:roadcheck', 'h:set', 'l:en']) await w.press(post, dara, `^${data}$`);
  assert.equal(w.tg.chats.get(GROUP).messages.size, size);
  assert.equal(w.tg.chats.get(GROUP).messages.get(post.message_id).html, html);
  await w.hidden(admin, '/menu');
  await w.press(w.lastHidden(), admin, '^ad$');
  await w.press(w.lastHidden(), admin, '^ad:setup$');
  assert.ok(!datas(w.lastHidden()).includes('su:reports'), 'no topic buttons where the topic is not sure');
  await w.press(w.last(GROUP), admin, '^c:roadcheck$');
});

test('moving to another group takes an admin of both', async () => {
  const w = await world();
  const other = -1009876543210;
  w.tg.addChat({ id: other, type: 'supergroup', title: 'New', is_forum: true }, { members: [admin, sophea], admins: [admin.id, sophea.id] });
  const setup = async (who) => { await w.bot.onMessage(w.tg.message(other, who, { text: '/setup', message_thread_id: 5, is_topic_message: true })); return w.last(other); };
  const m = await setup(sophea);
  await w.press(m, sophea, '^su:move$');
  assert.equal((await w.bot.store.home()).chat, GROUP);
  await w.press(m, admin, '^su:move$');
  assert.deepEqual(await w.bot.store.home(), { chat: other, reports: null, help: null, tips: null });
  await w.press(w.last(other), sophea, '^su:reports$');
  assert.equal((await w.bot.store.home()).reports, 5);
});

test('admins manage requests and cards with buttons, members cannot', async () => {
  const w = await world();
  for (const lat of ['13.1', '13.2', '13.3', '13.4']) {
    await w.dm(dara, ED.replace('13.3633', lat));
    await w.press(w.last(dara.id), dara, ':missing$');
  }
  await w.dm(admin, '/menu');
  const tap = async (data) => { await w.press(w.last(admin.id), admin, `^${data}$`); return w.last(admin.id); };
  await tap('ad'); await tap('ad:reqs'); await tap('ad:req:1'); await tap('ad:close:1');
  assert.equal((await w.req(1)).status, 'closed');
  await tap('ad:reqs'); await tap('ad:req:2'); await tap('ad:merge:2'); await tap('ad:merge:2:3');
  assert.equal((await w.req(2)).status, 'merged');
  await tap('ad:reqs'); await tap('ad:req:4'); await tap('ad:del:4');
  assert.equal((await w.req(4)).status, 'open', 'asked first');
  await tap('ad:delyes:4'); await tap('ad:reqs');
  assert.notEqual((await w.req(4))?.status, 'open');
  await tap('ad'); await tap('ad:cards'); await tap('ad:cards:1'); await tap('ad:card:alley'); await tap('ad:card:alley:approve');
  w.later(60);
  await tap('ad:cards'); await tap('h');
  await tap('ad'); await tap('ad:stats'); await tap('ad'); await tap('ad:missed'); await tap('ad'); await tap('ad:setup'); await tap('su:watch:off'); await tap('ad'); await tap('ad:export');
  await w.dm(dara, '/menu');
  for (const data of ['ad', 'ad:reqs', 'ad:delyes:3', 'ad:missed', 'su:resetyes', 'su:watch:on']) await w.bot.onCallback(w.tg.press(w.last(dara.id), dara, data));
  assert.equal((await w.req(3)).status, 'open');
  assert.equal(await w.bot.store.getSetting('watch'), 'off');
  assert.equal((await w.bot.store.home()).chat, GROUP);
});
