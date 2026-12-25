// The lessons page inside Telegram.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { config } from '../tgcloud/lib/config.js';
import { CARDS } from '../tgcloud/lib/cards.js';
import { buildSite } from '../tools/make_site.mjs';
import { world, admin, dara, GROUP, REPORTS } from './support/world.mjs';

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
