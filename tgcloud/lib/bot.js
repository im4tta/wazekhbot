// What the bot does with each update. This file knows Telegram's message
// format but not the hosting: the database, the Bot API and the clock are
// passed in, so the same code runs on Telegram Serverless, in the tests and in
// the practice page.

import { config } from './config.js';
import { CARDS } from './cards.js';
import { T, ADMIN, GROUP, TYPES, CARD_TYPES, STATUS, COMMANDS, PROFILE } from './texts.js';
import { rank, isSmallTalk, cut, issueType, aboutEditing, GOOD, MAYBE } from './match.js';
import { placeFromMessage, inCambodia, metresBetween, editorUrl, appUrl, groupMessageUrl, cleanNote, latinDigits } from './link.js';
import { provinceAt, provinceName } from './provinces.js';
import { makeStore } from './store.js';
import { makeCoach } from './coach.js';
import { fromUtf8 } from './backup.js';
import { isRich, classic, messageText, blocks, h, foot, quote, fold, facts, table, map } from './rich.js';

const DAY = 86400;
const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const nameOf = (u) => cut((u?.first_name || 'Member').replace(/[\s\u0000-\u001f]+/g, ' ').trim(), 40) || 'Member';
const spot = (i) => `\u0001${i}\u0001`; // where a name goes in a stored post
const btn = (text, data) => ({ text, callback_data: data });
const link = (text, url) => ({ text, url });
const page = (text, url) => ({ text, web_app: { url } }); // opens inside Telegram; private chats only
const copyBtn = (text, value) => (value.length <= 256 ? { text, copy_text: { text: value } } : null); // Telegram's limit
const coordsOf = (r) => `${r.lat}, ${r.lon}`;
const LIVE = ['open', 'taken', 'high'];

// A plain grey 640 x 360 picture. It takes the place of a member's photo.
const BLANK_PNG = new Uint8Array([137,80,78,71,13,10,26,10,0,0,0,13,73,72,68,82,0,0,2,128,0,0,1,104,1,3,0,0,0,253,252,216,18,0,0,0,3,80,76,84,69,233,237,241,32,35,153,222,0,0,0,50,73,68,65,84,120,218,237,193,1,13,0,0,0,194,160,247,79,237,236,1,20,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,55,113,232,0,1,48,206,84,187,0,0,0,0,73,69,78,68,174,66,96,130]);

export function createBot({ db, api, now = () => Math.floor(Date.now() / 1000), cache = null, makeFile = null, later = null, log = () => {}, groups = null, notes = null, testing = false }) {
  const store = makeStore(db, now);
  const day = (t = now()) => new Date((t + config.utcOffsetHours * 3600) * 1000).toISOString().slice(0, 10);

  // ---------------------------------------------------------------- helpers

  let slowDown = { times: 0, wait: 0 }; // how often Telegram said "too many requests"

  async function quietly(fn) {
    try { return await fn(); } catch (e) {
      if (e?.code === 429) slowDown = { times: slowDown.times + 1, wait: e.parameters?.retry_after || 0 };
      log(e?.description || e?.message || String(e));
      return null;
    }
  }

  async function remember(key, ttl, make) {
    const hit = cache && (await quietly(() => cache.get(key)));
    if (hit) return hit.v;
    const v = await make();
    if (cache) await quietly(() => cache.set(key, { v }, { ttl }));
    return v;
  }

  async function username() {
    const saved = await store.getSetting('username');
    if (saved) return saved;
    const me = await quietly(() => api.getMe({}));
    if (me?.username) await store.setSetting('username', me.username);
    return me?.username || '';
  }

  const privateUrl = async (start) => {
    const u = await username();
    return u ? `https://t.me/${u}?start=${testing ? 'test_' : ''}${start}` : null;
  };

  /** True when this person may still act. Counts per minute in the volatile store. */
  async function notTooFast(userId) {
    if (!cache) return true;
    const key = `rate:${userId}:${Math.floor(now() / 60)}`;
    const n = await quietly(() => cache.incr(key, 1, { ttl: 120 }));
    return n === null || n <= config.actionsPerMinute;
  }

  async function admins(chatId) {
    return remember(`admins:${chatId}`, 300, async () => (await api.getChatAdministrators({ chat_id: chatId })).map((m) => m.user.id));
  }

  /** Is this person an admin of the connected group? */
  async function isAdmin(ctx, chatId) {
    if (ctx.anonymousAdmin) return ctx.chatId === chatId;
    if (!chatId) return false;
    return ((await quietly(() => admins(chatId))) || []).includes(ctx.userId);
  }

  async function isMember(ctx, chatId) {
    if (ctx.chatId === chatId) return true;
    return remember(`member:${chatId}:${ctx.userId}`, 600, async () => {
      const m = await quietly(() => api.getChatMember({ chat_id: chatId, user_id: ctx.userId }));
      // Telegram promises this answer only to admin bots, so no answer isn't a no.
      if (!m) return true;
      return !(m.status === 'left' || m.status === 'kicked' || (m.status === 'restricted' && m.is_member === false));
    });
  }

  // ------------------------------------------------------- sending messages

  // Buttons of the test copy start with "~"; lib/groups.js reads it. 'as' sends a tap to the other copy.
  const tagged = ({ as, ...b }) => (b.callback_data && (as ? as === 'test' : testing) ? { ...b, callback_data: `~${b.callback_data}` } : b);
  const markup = (rows) => (rows?.length ? { inline_keyboard: rows.map((r) => r.filter(Boolean).map(tagged)).filter((r) => r.length) } : undefined);

  function base(text, rows) {
    const p = isRich(text) ? { rich_message: { html: text } } : { text, parse_mode: 'HTML', link_preview_options: { is_disabled: true } };
    const m = markup(rows);
    if (m) p.reply_markup = m;
    return p;
  }

  /** The same message without the rich blocks, for when Telegram refuses them. */
  function plainer({ rich_message, ...p }, e) {
    if (e?.code !== 400 && e?.code !== 404) throw e;
    if (/chat not found|not modified|expired|too old/i.test(e.description || '')) throw e;
    log(`rich message refused: ${e.description || e.message}`);
    return { ...p, ...base(classic(rich_message.html)), ...(p.reply_markup ? { reply_markup: p.reply_markup } : {}) };
  }

  async function send(p) {
    if (!p.rich_message) return api.sendMessage(p);
    try { return await api.sendRichMessage(p); } catch (e) { return api.sendMessage(plainer(p, e)); }
  }

  async function edit(method, p) {
    if (!p.rich_message) return api[method](p);
    try { return await api[method](p); } catch (e) { return api[method](plainer(p, e)); }
  }

  /** An edit that changes nothing is refused by Telegram, but it isn't a failure. */
  async function editOr(fn) {
    try { return (await fn()) || true; } catch (e) {
      if (/not modified/i.test(e?.description || e?.message || '')) return true;
      log(e?.description || e?.message || String(e));
      return null;
    }
  }

  /**
   * Answers the person. In the group the answer is shown only to them when
   * Telegram allows it (a hidden command or a button tap in the last 15
   * seconds); otherwise it is a quiet reply.
   */
  async function say(ctx, text, rows, { edit: inPlace = true } = {}) {
    if (testing && ctx.isPrivate) text += isRich(text) ? foot(T[ctx.L].testMark) : `\n\n<i>${T[ctx.L].testMark}</i>`;
    const p = base(text, withHome(ctx, rows));
    if (ctx.isPrivate) {
      if (ctx.cb && inPlace && ctx.message?.message_id && (ctx.message.text || ctx.message.rich_message)) {
        const ok = await editOr(() => edit('editMessageText', { chat_id: ctx.chatId, message_id: ctx.message.message_id, ...p }));
        if (ok) return ok;
      }
      return send({ chat_id: ctx.chatId, ...p });
    }
    if (ctx.cb) {
      const eph = ctx.message?.ephemeral_message_id;
      if (eph && inPlace) {
        const ok = await editOr(() => edit('editEphemeralMessageText', { chat_id: ctx.chatId, receiver_user_id: ctx.userId, ephemeral_message_id: eph, ...p }));
        if (ok) return ok;
      }
      const sent = await quietly(() => send({ chat_id: ctx.chatId, ...p, ephemeral_message_parameters: { callback_query_id: ctx.cb.id } }));
      if (sent) return sent;
      return quietly(() => send({ chat_id: ctx.userId, ...p }));
    }
    if (ctx.message.ephemeral_message_id) {
      const hidden = { chat_id: ctx.chatId, ...p, ephemeral_message_parameters: { receiver_user_id: ctx.userId }, reply_parameters: { ephemeral_message_id: ctx.message.ephemeral_message_id } };
      const sent = await quietly(() => send(hidden));
      if (sent) return sent;
      const direct = await quietly(() => send({ chat_id: ctx.userId, ...p }));
      if (direct) return direct;
    }
    return send({
      chat_id: ctx.chatId,
      ...(ctx.threadId ? { message_thread_id: ctx.threadId } : {}),
      ...p,
      disable_notification: true,
      ...(ctx.message.message_id ? { reply_parameters: { message_id: ctx.message.message_id, allow_sending_without_reply: true } } : {}),
    });
  }

  /** Every screen that one person sees leads back to the menu. */
  function withHome(ctx, rows = []) {
    if (!ctx.isPrivate && !ctx.cb && !ctx.message?.ephemeral_message_id) return rows;
    const t = T[ctx.L];
    const has = (data) => rows.flat().some((b) => b?.callback_data === data);
    const nav = [ctx.back && !has(ctx.back) ? btn(t.back, ctx.back) : null, ctx.atHome || has('h') ? null : btn(t.home, 'h')];
    return [...rows, nav];
  }

  /** Short pop-up after a button tap. Every tap gets exactly one. */
  async function toast(ctx, text, alert = false) {
    if (!ctx.cb || ctx.answered) return;
    ctx.answered = true;
    await quietly(() => api.answerCallbackQuery({ callback_query_id: ctx.cb.id, ...(text ? { text: cut(text, 190), show_alert: alert } : {}) }));
  }

  // ------------------------------------------------------------------- menu

  const coach = makeCoach({ notes, store, now, utcOffsetHours: config.utcOffsetHours, say, toast, btn, link, latinDigits, cut, esc,
    provinceOf: (r, L) => provinceName(provinceAt(r.lat, r.lon), L),
    sendPhoto: (ctx, photo) => quietly(() => api.sendPhoto({ chat_id: ctx.chatId, photo })),
    sendFile: async (chat_id, text, name, caption) => makeFile && quietly(() => api.sendDocument({ chat_id, document: makeFile(text, name), caption })),
    readFile: async (id) => { const bytes = await quietly(() => api.getFileContent(id)); return bytes && fromUtf8(bytes); } });

  /** The two buttons under the message box in a private chat. */
  const keyboard = (L) => ({ keyboard: [[{ text: T[L].kbMenu }, { text: T[L].kbPlace, request_location: true }]], resize_keyboard: true, is_persistent: true });

  async function menuButtons(ctx) {
    const t = T[ctx.L];
    // In the group, typing would be seen by everyone, so those two go on in private.
    const [fix, ask] = ctx.isPrivate ? [] : [await privateUrl('fix'), await privateUrl('ask')];
    const go = (text, data, url) => (url ? link(text, url) : btn(text, data));
    const lessons = await lessonButton(ctx, 'home');
    // Without a group the bot is a personal helper.
    if (ctx.isPrivate && !(await store.home()).chat && (await coach.allowed(ctx.userId))) {
      return [
        coach.placeButtons(ctx.L),
        [btn(t.mAsk, 'h:ask'), btn(t.mTopics, 'm')],
        [btn(t.mQuiz, 'u:0'), lessons && { ...lessons, text: t.mLessons }],
        [coach.zonesButton(ctx.L), btn(t.mScript, 'c:roadcheck')],
      ];
    }
    return [
      [go(t.mReport, 'h:fix', fix), go(t.mAsk, 'h:ask', ask)],
      [btn(t.mOpen, 'o'), btn(t.mMine, 'h:mine')],
      [btn(t.mTopics, 'm'), btn(t.mQuiz, 'u:0')],
      [lessons && { ...lessons, text: t.mLessons }, btn(t.mScript, 'c:roadcheck')],
    ];
  }

  async function mainMenu(ctx, opt) {
    const t = T[ctx.L];
    const home = await store.home();
    const admin = (await isAdmin(ctx, home.chat)) || (!ctx.isPrivate && (await isAdmin(ctx, ctx.chatId)));
    const mine = ctx.isPrivate && (await coach.allowed(ctx.userId));
    return say({ ...ctx, atHome: true }, t.mainMenu, [[mine ? coach.button(ctx.L) : null], ...(await menuButtons(ctx)), [btn(t.mSettings, 'h:set'), admin ? btn(t.mAdmin, 'ad') : null], [testing && ctx.isPrivate ? { ...btn(t.leaveTest, 'h'), as: 'live' } : null]], opt);
  }

  async function menuTap(ctx, what) {
    const t = T[ctx.L];
    switch (what) {
      case undefined: return mainMenu(ctx);
      case 'fix':
      case 'ask': {
        const url = ctx.isPrivate ? null : await privateUrl(what);
        if (what === 'fix' && !url && !(await store.home()).chat && (await coach.allowed(ctx.userId))) return coach.tap(ctx, 'add');
        return say(ctx, what === 'fix' ? t.reportNow : t.askNow, [url ? [link(what === 'fix' ? t.mReport : t.mAsk, url)] : what === 'fix' ? [btn(t.howLink, 'c:link')] : [btn(t.mTopics, 'm')]]);
      }
      case 'mine': return mine(ctx);
      case 'set': {
        const testChat = !testing && ctx.isPrivate && groups ? await groups.test() : null;
        const tester = testChat && (await isMember(ctx, testChat));
        return say(ctx, t.langPick, [[btn('ខ្មែរ', 'l:km'), btn('English', 'l:en')], [btn(t.mPrivacy, 'h:privacy'), btn(t.mForget, 'h:forget')], [tester ? { ...btn(t.enterTest, 'h'), as: 'test' } : null]]);
      }
      case 'privacy':
      case 'forget': return command({ ...ctx, back: 'h:set' }, what, '');
      default: return null;
    }
  }

  // ------------------------------------------------------------------ cards

  async function allCards() {
    const rows = new Map((await store.cardRows()).map((r) => [r.key, r]));
    const list = CARDS.map((c) => {
      const r = rows.get(c.key);
      rows.delete(c.key);
      return {
        ...c,
        title: { km: r?.title_km || c.title.km, en: r?.title_en || c.title.en },
        body: { km: r?.km || c.body.km, en: r?.en || c.body.en },
        phrases: [...c.phrases, ...(r?.phrases ? JSON.parse(r.phrases) : []), c.title.km, c.title.en],
        pending: Boolean(c.pending) && !r?.approved,
        hidden: Boolean(r?.hidden),
        voice: r?.voice || null,
        changed: Boolean(r),
      };
    });
    for (const r of rows.values()) {
      const title = { km: r.title_km || r.key, en: r.title_en || r.title_km || r.key };
      const text = r.km || r.en || '';
      list.push({
        key: r.key, title, body: { km: text, en: r.en || text },
        phrases: [...(r.phrases ? JSON.parse(r.phrases) : []), title.km, title.en],
        pending: false, hidden: Boolean(r.hidden), voice: r.voice || null, changed: true, own: true, quiz: null,
      });
    }
    return list;
  }

  const visible = async () => (await allCards()).filter((c) => !c.hidden);

  const pageUrl = (what) => `${config.learnUrl}${config.learnUrl.includes('?') ? '&' : '?'}open=${what}`;

  /**
   * A button that opens the lessons page at one lesson. In a private chat it
   * opens at once. Telegram doesn't allow that button in groups, so there it is
   * a link: straight to the page when BotFather has it as the bot's main Mini
   * App, and otherwise by way of the private chat.
   */
  async function lessonButton(ctx, lesson) {
    if (!config.learnUrl || !lesson) return null;
    const what = `${lesson}_${ctx.L}`;
    const text = lesson === 'home' ? T[ctx.L].lessons : T[ctx.L].lesson;
    if (ctx.isPrivate) return page(text, pageUrl(what));
    const main = await quietly(() => remember('mainapp', 600, async () => Boolean((await api.getMe({})).has_main_web_app)));
    const url = main ? `https://t.me/${await username()}?startapp=${what}` : await privateUrl(`lesson_${what}`);
    return url && link(text, url);
  }

  async function cardView(ctx, card, { question = null, cards = null } = {}) {
    const L = ctx.L;
    const t = T[L];
    const text = `${h(esc(card.title[L]))}${blocks(card.body[L])}${card.pending ? foot(t.pending) : ''}`;
    const rows = [];
    if (card.voice) rows.push([btn(t.listen, `v:${card.key}`)]);
    for (const l of card.links || []) rows.push([link(l[L], l.url)]);
    rows.unshift([await lessonButton(ctx, card.lesson)]);
    for (const c of cards || []) rows.push([btn(c.title[L], `c:${c.key}`)]);
    rows.push([btn(t.more, 'm'), question ? btn(t.notThis, `n:${question}`) : null]);
    return [text, rows];
  }

  function menuRows(cards, L, all, page = 0) {
    const size = config.topicsPerPage;
    const p = Math.max(0, Math.min(page, Math.ceil(cards.length / size) - 1));
    const list = all ? cards.slice(p * size, p * size + size) : cards.filter((c) => c.topic);
    const rows = list.map((c) => [btn(c.title[L], `c:${c.key}`)]);
    if (all && cards.length > size) rows.push([p > 0 ? btn(T[L].prev, `ma:${p - 1}`) : null, (p + 1) * size < cards.length ? btn(T[L].next, `ma:${p + 1}`) : null]);
    if (!all && list.length < cards.length) rows.push([btn(T[L].allTopics, 'ma')]);
    return rows;
  }

  async function answer(ctx, question) {
    const t = T[ctx.L];
    const cards = await visible();
    const text = cut(cleanNote(question), 300);
    if (!text) return say(ctx, ctx.isPrivate ? t.menuPrivate : t.menu, menuRows(cards, ctx.L));
    if (isSmallTalk(text)) return say(ctx, t.small, menuRows(cards, ctx.L));
    await store.count('asked', day());
    const byKey = new Map(cards.map((c) => [c.key, c]));
    const found = rank(text, cards).filter((r) => r.score >= MAYBE).slice(0, 3).map((r) => ({ ...r, card: byKey.get(r.key) }));
    if (found[0]?.score >= GOOD) {
      await store.count('hit', day());
      const id = await store.addQuestion(text, 'hit');
      const others = found.slice(1).filter((r) => r.score >= GOOD).map((r) => r.card);
      const [body, rows] = await cardView(ctx, found[0].card, { question: id, cards: others });
      return say(ctx, body, rows);
    }
    const id = await store.addQuestion(text, 'miss');
    if (found.length) {
      return say(ctx, t.maybe, [...found.map((r) => [btn(r.card.title[ctx.L], `c:${r.card.key}`)]), [btn(t.notThis, `n:${id}`)]]);
    }
    return offerPost(ctx, id);
  }

  async function offerPost(ctx, questionId) {
    const t = T[ctx.L];
    const home = await store.home();
    if (!home.chat || home.help === null) return say(ctx, t.noAnswerNoTopic, [[btn(t.more, 'm')]]);
    return say(ctx, t.noAnswer, [[btn(t.postIt, `p:${questionId}`), btn(t.noThanks, 'pn')]]);
  }

  /** Posts a message that names members, and remembers where the names are. */
  async function postNamed(kind, where, html, people, { rows, request = null, ...more } = {}) {
    const sent = await quietly(() => send({ ...where, ...base(withNames(html, people), rows), ...more }));
    if (sent && people.length) await store.addPost({ chatId: where.chat_id, messageId: sent.message_id, kind, request, html, people });
    return sent;
  }

  const withNames = (html, people) => html.replace(/\u0001(\d+)\u0001/g, (_, i) => (people[i] ? esc(people[i][1]) : GROUP.someone));

  /** Takes one of the bot's own messages away. After 48 hours Telegram allows only an edit. */
  async function takeAway(chatId, messageId) {
    const gone = await quietly(() => api.deleteMessage({ chat_id: chatId, message_id: messageId }));
    if (!gone) await quietly(() => edit('editMessageText', { chat_id: chatId, message_id: messageId, ...base(GROUP.removed) }));
  }

  async function postQuestion(ctx, id) {
    const t = T[ctx.L];
    const q = await store.question(id);
    if (!q) return say(ctx, t.gone);
    const home = await store.home();
    if (!home.chat || home.help === null) return say(ctx, t.noAnswerNoTopic);
    if (!(await isMember(ctx, home.chat))) return say(ctx, t.membersOnly);
    if (!(await store.setQuestion(id, 'miss', 'posted'))) return say(ctx, t.postedAlready);
    const sent = await postNamed('question', { chat_id: home.chat, ...thread(home.help) }, GROUP.question(spot(0), esc(q.text)), [[ctx.userId, nameOf(ctx.user)]]);
    if (!sent) {
      await store.setQuestion(id, 'posted', 'miss');
      return say(ctx, t.postFailed);
    }
    const url = groupMessageUrl(home.chat, sent.message_id, home.help);
    return say(ctx, t.posted, url ? [[link(t.seePost, url)]] : []);
  }

  const thread = (id) => (id ? { message_thread_id: id } : {});

  // --------------------------------------------------------------- requests

  function requestCard(r) {
    const k = T.km;
    const type = CARD_TYPES[r.type] || CARD_TYPES.other;
    const st = STATUS[r.status];
    const merged = r.status === 'merged';
    const text = [
      h(k.cardTitle(r.id, type.km)),
      facts([
        [k.status, `${st.mark} ${st.km}${merged ? ` (លេខ ${r.merged_into})` : ''}`],
        [k.place, provinceName(r.province, 'km')],
        [k.coords, `<code>${coordsOf(r)}</code>`],
        r.asker_name && [k.from, esc(r.asker_name)],
        r.helper_name && ['taken', 'done'].includes(r.status) && [k.helper, esc(r.helper_name)],
      ]),
      r.note ? quote(esc(r.note), k.note) : '',
      map(r),
      foot(`Request ${r.id}: ${type.en}, ${provinceName(r.province, 'en')}. Status: ${st.en}${merged ? ` (${r.merged_into})` : ''}.`),
    ].join('');
    const rows = [];
    if (r.status === 'open') rows.push([btn(k.take, `r:${r.id}:t`), btn(k.high, `r:${r.id}:h`)]);
    if (r.status === 'taken') rows.push([btn(k.done, `r:${r.id}:d`), btn(k.high, `r:${r.id}:h`)], [btn(k.giveBack, `r:${r.id}:g`)]);
    if (r.status === 'high') rows.push([btn(k.take, `r:${r.id}:t`), btn(k.done, `r:${r.id}:d`)]);
    if (['done', 'closed', 'merged'].includes(r.status)) rows.push([btn(k.reopen, `r:${r.id}:o`)]);
    rows.push([link(k.openEditor, editorUrl(r)), link(k.openWaze, appUrl(r))]);
    rows.push([copyBtn(k.copyCoords, coordsOf(r)), copyBtn(k.copyLink, editorUrl(r))]);
    return [text, rows];
  }

  /** Brings the card in the group in line with the database. */
  async function refreshCard(id) {
    const r = await store.request(id);
    if (!r?.message_id) return;
    const [text, rows] = requestCard(r);
    const at = { chat_id: r.chat_id, message_id: r.message_id };
    if (r.has_photo) await quietly(() => api.editMessageCaption({ ...at, caption: classic(text), parse_mode: 'HTML', reply_markup: markup(rows) }));
    else await quietly(() => edit('editMessageText', { ...at, ...base(text, rows) }));
  }

  /**
   * Brings cards and posts in the group in line after /forget and the nightly
   * cleaning, a few at a time. Returns true when there is more to do.
   */
  async function catchUp() {
    const before = slowDown.times;
    const cards = await store.staleCards(config.batch);
    for (const r of cards) {
      if (r.stale === 2) await blankPhoto(r);
      await refreshCard(r.id);
      if (slowDown.times > before) return true; // this one again, later
      await store.markStale(r.id, 0);
    }
    const posts = await store.stalePosts(config.batch);
    for (const x of posts) {
      const people = JSON.parse(x.people);
      const keep = people.some(Boolean);
      if (x.kind === 'notice' || x.kind === 'welcome') await takeAway(x.chat_id, x.message_id);
      else {
        const rows = x.kind === 'weekly' ? await weeklyRows() : [];
        await quietly(() => edit('editMessageText', { chat_id: x.chat_id, message_id: x.message_id, ...base(withNames(x.html, people), rows) }));
      }
      if (slowDown.times > before) return true;
      await store.postDone(x.id, keep && x.kind !== 'notice' && x.kind !== 'welcome');
    }
    return cards.length === config.batch || posts.length === config.batch;
  }

  /** Leaves the rest for a moment later, where the hosting can do that. The night run catches what is left. */
  const goOn = (task, round) => (later && round < 100 ? quietly(() => later(task, { round: round + 1 }, Math.min(3600, Math.max(20, slowDown.wait + 1)))) : null);

  async function cleanup({ round = 0 } = {}) {
    if (await catchUp()) await goOn('cleanup', round);
  }

  /** Takes a member's photo off the card in the group. */
  async function blankPhoto(r) {
    if (!r?.has_photo || !r.message_id || !makeFile) return;
    await quietly(() => api.editMessageMedia({ chat_id: r.chat_id, message_id: r.message_id, media: { type: 'photo', media: makeFile(BLANK_PNG, 'removed.png', 'image/png') } }));
  }

  function photoOf(m) {
    return m?.photo?.length ? m.photo[m.photo.length - 1].file_id : null;
  }

  /** /fix, a pasted link or a location. */
  /** There is no group to work with, or it is paused. */
  async function notConnected(ctx, home) {
    const t = T[ctx.L];
    if (!home.paused) return say(ctx, t.noGroup);
    const url = ctx.isPrivate ? null : await privateUrl('menu');
    return say(ctx, t.groupPaused, url ? [[link(t.openPrivate, url)]] : []);
  }

  async function startReport(ctx, args, { quietIfNoLink = false } = {}) {
    const t = T[ctx.L];
    const home = await store.home();
    const m = ctx.message;
    let found = placeFromMessage(m, args);
    let photo = photoOf(m);
    const src = m.reply_to_message;
    if (!found.place && src && !src.from?.is_bot) {
      const there = placeFromMessage(src);
      found = { place: there.place, bad: there.bad || found.bad, note: found.note };
      photo = photo || photoOf(src);
    } else if (!found.place && src) {
      const there = placeFromMessage(src);
      if (there.place) found = { place: there.place, note: found.note };
    }
    const asFile = !photo && /^image\//.test(m.document?.mime_type || '');
    const note = cut(found.note, config.noteMaxLength);
    if (!found.place) {
      if (quietIfNoLink) return null;
      if (photo || note) await store.addDraft({ userId: ctx.userId, note, photo });
      const text = found.bad === 'short' ? t.linkShort : found.bad ? t.linkNoPlace : ctx.isPrivate ? t.needLinkPrivate : t.needLink;
      return say(ctx, asFile ? `${text}\n\n${t.photoAsFile}` : text, [[btn(t.howLink, 'c:link')]]);
    }
    const personal = !home.chat && ctx.isPrivate && (await coach.allowed(ctx.userId));
    if (!personal && (!home.chat || home.reports === null)) return notConnected(ctx, home);
    if (!inCambodia(found.place.lat, found.place.lon)) return say(ctx, t.outside, [[btn(t.howLink, 'c:link')]]);
    const school = ctx.isPrivate && (await coach.schoolPlace(ctx, found.place, photo));
    if (school) return school;
    const waiting = await store.takeWaitingDraft(ctx.userId, now() - 1800);
    const kept = personal && notes && (await quietly(() => notes.create({ chat: ctx.chatId }, ctx.userId, { place: { ...found.place, acc: Math.round(m.location?.horizontal_accuracy || 0) || undefined }, note: note || waiting?.note, photo: (photo || waiting?.photo) && { id: photo || waiting.photo } }, ctx.L)));
    if (kept) return kept;
    if (personal) return coach.savePlace(ctx, found.place, note || waiting?.note, photo || waiting?.photo);
    const draft = await store.addDraft({ userId: ctx.userId, ...found.place, note: note || waiting?.note, photo: photo || waiting?.photo });
    // A bare location can also mean "what is open around me?".
    if (found.place.kind === 'location' && args === undefined && !waiting) {
      return say(ctx, t.placeChoice(placeName(draft, ctx.L)), [[btn(t.reportHere, `d:${draft.id}`)], [btn(t.nearHere, `a:${draft.id}`)]]);
    }
    return askType(ctx, draft, { intro: asFile ? t.photoAsFile : '' });
  }

  const placeName = (r, L) => provinceName(r.province || provinceAt(r.lat, r.lon), L);

  /** Says why this draft can't become a request now, or returns null. */
  async function refuse(ctx, draft, home) {
    const t = T[ctx.L];
    if (!(await isMember(ctx, home.chat))) return say(ctx, t.membersOnly);
    if ((await store.countToday(ctx.userId, now() - DAY)) >= config.requestsPerDay && !(await isAdmin(ctx, home.chat))) {
      return say(ctx, t.limit(config.requestsPerDay));
    }
    if (!draft.apart) {
      const same = (await store.live())
        .map((r) => ({ r, m: metresBetween(draft.lat, draft.lon, r.lat, r.lon) }))
        .filter((x) => x.m <= config.nearMetres)
        .sort((a, b) => a.m - b.m)[0]?.r;
      if (same) {
        const url = groupMessageUrl(same.chat_id, same.message_id, same.thread_id);
        return say(ctx, t.near(same.id, CARD_TYPES[same.type][ctx.L], STATUS[same.status][ctx.L]), [
          url ? [link(t.seeRequest, url)] : [],
          [btn(t.different, `x:${draft.id}`), btn(t.cancel, `z:${draft.id}`)],
        ]);
      }
    }
    return null;
  }

  async function askType(ctx, draft, { intro = '', isNote = false } = {}) {
    const t = T[ctx.L];
    const no = await refuse(ctx, draft, await store.home());
    if (no) return no;
    const b = (k) => btn(TYPES[k][ctx.L], `f:${draft.id}:${k}`);
    return say(ctx, `${intro ? `${intro}\n\n` : ''}${t.what(placeName(draft, ctx.L))}`, [
      [b('missing')], [b('connect')], [b('speed'), b('direction')], [b('name'), b('other')], [b('review')],
      isNote ? [btn(t.asQuestion, `q:${draft.id}`)] : [], [btn(t.cancel, `z:${draft.id}`)],
    ]);
  }

  /** In a private chat: words or a photo sent right after a place belong to that place. */
  async function addToDraft(ctx) {
    const t = T[ctx.L];
    const m = ctx.message;
    const draft = await store.openDraft(ctx.userId, now() - 900);
    if (!draft) return null;
    const photo = photoOf(m);
    const text = cut(cleanNote(m.text || m.caption || ''), config.noteMaxLength);
    if (photo && !draft.photo) {
      await store.setDraft(draft.id, { ...draft, photo, note: draft.note || text });
      return askType(ctx, draft, { intro: t.photoAdded });
    }
    if (photo || !text || draft.note || isSmallTalk(text) || looksLikeQuestion(text)) return null;
    await store.setDraft(draft.id, { ...draft, note: text });
    return askType(ctx, draft, { intro: t.noteAdded(esc(text)), isNote: true });
  }

  const looksLikeQuestion = (s) => /[?？]\s*$|ម៉េច|យ៉ាងណា|យ៉ាងម៉េច|ដូចម្ដេច|ដូចម្តេច|ហេតុអ្វី|ធ្វើអី|ធ្វើអ្វី|^(how|what|why|when|where|who|which|can|could|do|does|is|are|should)\b/i.test(s);

  async function createRequest(ctx, draftId, type) {
    const t = T[ctx.L];
    const draft = await store.draft(draftId, ctx.userId);
    if (!draft || draft.lat == null || !Object.keys(TYPES).includes(type)) { await toast(ctx, t.gone); return null; }
    const home = await store.home();
    if (!home.chat || home.reports === null) return notConnected(ctx, home);
    // Asked again here, because several places can be waiting for their type at once.
    const no = await refuse(ctx, draft, home);
    if (no) return no;
    if (!(await store.claimDraft(draftId, ctx.userId))) return null;
    const { r, url } = await postRequest(ctx, home, draft, type);
    if (!r) return say(ctx, t.postFailed);
    return say(ctx, t.created(r.id, TYPES[type][ctx.L], placeName(r, ctx.L), coordsOf(r)), [url ? [link(t.seePost, url)] : [], [btn(t.cancelMine, `k:${r.id}`)]]);
  }

  /** Stores a request and puts its card in the topic for requests. */
  async function postRequest(ctx, home, draft, type) {
    const r = await store.addRequest({
      ...draft, type, province: provinceAt(draft.lat, draft.lon), askerId: ctx.userId, askerName: nameOf(ctx.user),
    });
    const [text, rows] = requestCard(r);
    const where = { chat_id: home.chat, ...thread(home.reports) };
    let sent = null;
    if (r.photo) sent = await quietly(() => api.sendPhoto({ ...where, photo: r.photo, caption: classic(text), parse_mode: 'HTML', reply_markup: markup(rows) }));
    const withPhoto = Boolean(sent);
    if (!sent) sent = await quietly(() => send({ ...where, ...base(text, rows) }));
    if (!sent) {
      await store.dropRequest(r.id);
      return {};
    }
    await store.setPosted(r.id, home.chat, home.reports, sent.message_id, withPhoto);
    return { r, url: groupMessageUrl(home.chat, sent.message_id, home.reports) };
  }

  /**
   * Ordinary talk in the group, which Telegram shows the bot once it is an
   * admin. A place with a problem becomes a request, and a question about
   * editing goes to the topic for questions. Everything else is left alone and
   * nothing of it is stored.
   */
  async function watch(ctx) {
    const m = ctx.message;
    if (m.sender_chat || m.is_automatic_forward || !messageText(m)) return null;
    const { place, bad, note } = placeFromMessage(m);
    // In a topic, Telegram marks every message as a reply to the topic itself.
    const isReply = m.reply_to_message && !m.reply_to_message.forum_topic_created && m.reply_to_message.message_id !== m.message_thread_id;
    const asks = looksLikeQuestion(note);
    if (!place && (bad || isReply || !asks || note.length < 8)) return null;
    const home = await store.home();
    if (home.chat !== ctx.chatId || (await store.getSetting('watch')) === 'off') return null;
    return place ? watchPlace(ctx, home, place, note, asks) : watchQuestion(ctx, home, note);
  }

  async function watchPlace(ctx, home, place, note, asks) {
    const t = T[ctx.L];
    if (home.reports === null || !inCambodia(place.lat, place.lon)) return null;
    const photo = photoOf(ctx.message);
    const here = (ctx.threadId || 0) === home.reports;
    // In the topic for requests, any place with a few words or a photo is one.
    const strict = !here && place.kind !== 'editor';
    const type = issueType(note, { strict }) || ((asks && !strict) || (here && (note || photo)) ? 'other' : null);
    if (!type || type === 'done') return null;
    if ((await store.countToday(ctx.userId, now() - DAY)) >= config.requestsPerDay && !(await isAdmin(ctx, home.chat))) return null;
    const same = (await store.live()).find((r) => metresBetween(place.lat, place.lon, r.lat, r.lon) <= config.nearMetres);
    if (same) {
      const url = groupMessageUrl(same.chat_id, same.message_id, same.thread_id);
      return say(ctx, t.near(same.id, CARD_TYPES[same.type][ctx.L], STATUS[same.status][ctx.L]), url ? [[link(t.seeRequest, url)]] : []);
    }
    const { r, url } = await postRequest(ctx, home, { ...place, note: cut(note, config.noteMaxLength), photo }, type);
    if (!r || here) return null;
    return say(ctx, t.watchedPlace(r.id, TYPES[type][ctx.L]), [url ? [link(t.seePost, url)] : [], [btn(t.cancelMine, `k:${r.id}`)]]);
  }

  async function watchQuestion(ctx, home, note) {
    const t = T[ctx.L];
    if (home.help === null || (ctx.threadId || 0) === home.help) return null;
    const cards = await visible();
    const ranked = rank(note, cards);
    if (!aboutEditing(note, ranked)) return null;
    const n = cache && (await quietly(() => cache.incr(`watched:${ctx.userId}:${day()}`, 1, { ttl: DAY })));
    if (n > config.requestsPerDay) return null;
    const card = ranked[0]?.score >= GOOD ? cards.find((c) => c.key === ranked[0].key) : null;
    const text = cut(note, 300);
    const sent = await postNamed('question', { chat_id: home.chat, ...thread(home.help) }, GROUP.question(spot(0), esc(text)), [[ctx.userId, nameOf(ctx.user)]],
      { rows: card ? [[btn(`💡 ${card.title.km}`, `c:${card.key}`)]] : [] });
    if (!sent) return null;
    await store.count('asked', day());
    if (card) await store.count('hit', day());
    await store.addQuestion(text, card ? 'hit' : 'posted');
    const url = groupMessageUrl(home.chat, sent.message_id, home.help);
    return say(ctx, t.watchedQuestion, [url ? [link(t.seePost, url)] : [], card ? [btn(card.title[ctx.L], `c:${card.key}`)] : []]);
  }

  /** The person who asked takes their own request back. */
  async function takeBack(ctx, id) {
    const t = T[ctx.L];
    const r = await store.request(id);
    if (!r || r.asker_id !== ctx.userId) return toast(ctx, t.notYours, true);
    if (!(await store.close(id))) return toast(ctx, t.changed);
    await refreshCard(id);
    if (r.status === 'taken' && r.helper_id !== ctx.userId) await tellHelper(r, 'tellStop');
    return say(ctx, t.withdrawn(id), [[btn(t.reopen, `r:${id}:o`)]]);
  }

  async function mine(ctx) {
    const t = T[ctx.L];
    const list = await store.mine(ctx.userId, 10);
    if (!list.length) return say(ctx, t.mineNone, [[btn(t.howLink, 'c:link')]]);
    const live = list.filter((r) => LIVE.includes(r.status));
    const rows = [];
    for (let i = 0; i < live.length; i += 2) rows.push(live.slice(i, i + 2).map((r) => btn(t.mineCancel(r.id), `k:${r.id}`)));
    return say(ctx, listOf(t.mineTitle, list, ctx.L, { withStatus: true }), rows);
  }

  async function act(ctx, id, action) {
    const t = T[ctx.L];
    const r = await store.request(id);
    if (!r) return toast(ctx, t.changed);
    const home = await store.home();
    if (!(await isMember(ctx, home.chat))) return toast(ctx, t.membersOnly, true);
    const mine = r.helper_id === ctx.userId || r.asker_id === ctx.userId;
    const allowed = async () => mine || (await isAdmin(ctx, home.chat));
    const name = nameOf(ctx.user);

    if (action === 't') {
      if (r.status === 'taken') return toast(ctx, r.helper_id === ctx.userId ? t.tookIt(id) : t.takenBy(r.helper_name || '?'));
      if (!(await store.take(id, ctx.userId, name))) { await refreshCard(id); return toast(ctx, t.changed); }
      await toast(ctx, t.tookIt(id));
    } else if (action === 'd') {
      // From "needs a higher level" anyone who fixed it may say so.
      if (r.status !== 'high' && !(await allowed())) return toast(ctx, t.notYours, true);
      if (!(await store.finish(id, ctx.userId, name))) { await refreshCard(id); return toast(ctx, t.changed); }
      await toast(ctx, t.markedDone);
      if (r.asker_id !== ctx.userId) await tellAsker(r, 'tellDone');
      for (const x of await store.mergedInto(id)) if (x.asker_id !== ctx.userId && x.asker_id !== r.asker_id) await tellAsker(x, 'tellMergedDone', id);
    } else if (action === 'h') {
      if (r.status === 'taken' && !(await allowed())) return toast(ctx, t.notYours, true);
      if (!(await store.setHigh(id))) { await refreshCard(id); return toast(ctx, t.changed); }
      await toast(ctx, t.markedHigh);
      if (r.asker_id !== ctx.userId) await tellAsker(r, 'tellHigh');
    } else if (action === 'g') {
      if (!(await allowed())) return toast(ctx, t.notYours, true);
      if (!(await store.release(id))) { await refreshCard(id); return toast(ctx, t.changed); }
      await toast(ctx, t.gaveBack);
    } else if (action === 'o') {
      if (!(await allowed())) return toast(ctx, t.notYours, true);
      if (!(await store.reopen(id))) { await refreshCard(id); return toast(ctx, t.changed); }
      await toast(ctx, t.reopened);
      if (r.status === 'done' && r.helper_id !== ctx.userId) await tellHelper(r, 'tellAgain');
    }
    return refreshCard(id);
  }

  /** Private message first; if they never opened a private chat, a reply under the card. */
  async function tellAsker(r, what, extra = '') {
    if (!r.asker_id) return;
    const L = (await store.lang(r.asker_id)) || config.defaultLang;
    const url = groupMessageUrl(r.chat_id, r.message_id, r.thread_id);
    const direct = await quietly(() => send({ chat_id: r.asker_id, ...base(T[L][what](r.id, extra), [
      url ? [link(T[L].seePost, url)] : [],
      what === 'tellDone' ? [btn(T[L].notFixed, `r:${r.id}:o`)] : [],
    ]) }));
    if (direct || !r.message_id) return;
    const who = `<a href="tg://user?id=${r.asker_id}">${spot(0)}</a>`;
    await postNamed('notice', { chat_id: r.chat_id, ...thread(r.thread_id) }, GROUP.closedNotice(who, T.km[what](r.id, extra)), [[r.asker_id, r.asker_name]], {
      request: r.id, reply_parameters: { message_id: r.message_id, allow_sending_without_reply: true },
    });
  }

  /** Only in private: the group has seen the card change. */
  async function tellHelper(r, what) {
    if (!r.helper_id) return;
    const L = (await store.lang(r.helper_id)) || config.defaultLang;
    const url = groupMessageUrl(r.chat_id, r.message_id, r.thread_id);
    await quietly(() => send({ chat_id: r.helper_id, ...base(T[L][what](r.id), url ? [[link(T[L].seePost, url)]] : []) }));
  }

  // -------------------------------------------------------------- open list

  /** Requests as a table. The number opens the card in the group. */
  function listOf(title, list, L, { withStatus = false, extra = () => '' } = {}) {
    const cells = (r) => {
      const url = groupMessageUrl(r.chat_id, r.message_id, r.thread_id);
      const days = Math.floor((now() - r.created_at) / DAY);
      const no = `${STATUS[r.status].mark} ${r.id}`;
      return [
        url ? `<a href="${url}">${no}</a>` : no,
        `${CARD_TYPES[r.type][L]}${withStatus ? `<br><i>${STATUS[r.status][L]}</i>` : ''}`,
        `${provinceName(r.province, L)}<br><i>${days ? T[L].days(days) : T[L].today}${extra(r)}</i>`,
      ];
    };
    return `${title ? h(title.replace(/[:៖]$/, '')) : ''}${table(T[L].columns, list.map(cells))}`;
  }

  async function openList(ctx, province = null, page = 0) {
    const t = T[ctx.L];
    const home = await store.home();
    if (!home.chat) return notConnected(ctx, home);
    if (!(await isMember(ctx, home.chat))) return say(ctx, t.membersOnly);
    const all = await store.live();
    if (!all.length) return say(ctx, t.openNone);
    const counts = new Map();
    for (const r of all) counts.set(r.province || '-', (counts.get(r.province || '-') || 0) + 1);
    if (province === null && all.length > 8 && counts.size > 1) {
      const items = [...counts].sort((a, b) => b[1] - a[1]).map(([k, n]) => btn(`${provinceName(k, ctx.L)} (${n})`, `o:${k}:0`));
      const rows = [[btn(`${t.all} (${all.length})`, 'o:all:0')]];
      for (let i = 0; i < items.length; i += 2) rows.push(items.slice(i, i + 2));
      return say(ctx, `<b>${t.openTitle(all.length)}</b>\n${t.openPick}`, rows);
    }
    const list = !province || province === 'all' ? all : all.filter((r) => (r.province || '-') === province);
    if (!list.length) return say(ctx, t.openNone);
    const size = 8;
    const p = Math.max(0, Math.min(page, Math.ceil(list.length / size) - 1));
    const text = listOf(t.openTitle(list.length), list.slice(p * size, p * size + size), ctx.L) + foot(LIVE.map((k) => `${STATUS[k].mark} ${STATUS[k][ctx.L]}`).join('<br>'));
    const key = province || 'all';
    return say(ctx, text, [
      [p > 0 ? btn(t.prev, `o:${key}:${p - 1}`) : null, (p + 1) * size < list.length ? btn(t.next, `o:${key}:${p + 1}`) : null],
      [province && counts.size > 1 && all.length > 8 ? btn(t.back, 'o') : null],
    ]);
  }

  async function nearList(ctx, draft) {
    const t = T[ctx.L];
    const home = await store.home();
    if (!home.chat || !(await isMember(ctx, home.chat))) return home.chat ? say(ctx, t.membersOnly) : notConnected(ctx, home);
    const near = (await store.live())
      .map((r) => ({ r, km: metresBetween(draft.lat, draft.lon, r.lat, r.lon) / 1000 }))
      .filter((x) => x.km <= config.nearbyKm)
      .sort((a, b) => a.km - b.km)
      .slice(0, 8);
    const back = [[btn(t.reportHere, `d:${draft.id}`)]];
    if (!near.length) return say(ctx, t.nearNone(config.nearbyKm), back);
    return say(ctx, listOf(t.nearTitle, near.map((x) => x.r), ctx.L, { extra: (r) => { const { km } = near.find((x) => x.r === r); return `, ${km < 10 ? km.toFixed(1) : Math.round(km)} km`; } }), back);
  }

  // ------------------------------------------------------------------- quiz

  async function quizCards() {
    return (await visible()).filter((c) => c.quiz && !c.pending);
  }

  function pollFor(card, L) {
    const q = card.quiz;
    return {
      question: q.q[L], options: q.options[L].map((text) => ({ text })), type: 'quiz',
      correct_option_ids: [q.answer], explanation: q.why[L], is_anonymous: true,
    };
  }

  async function quiz(ctx, index) {
    const t = T[ctx.L];
    if (!ctx.isPrivate) {
      const url = await privateUrl('quiz');
      return say(ctx, t.quizStart, url ? [[link(t.quizGo, url)]] : []);
    }
    const cards = await quizCards();
    if (!(index >= 0)) return toast(ctx, t.gone);
    if (index >= cards.length) return say(ctx, t.quizEnd, [], { edit: false });
    return api.sendPoll({
      chat_id: ctx.chatId, ...pollFor(cards[index], ctx.L),
      reply_markup: markup([[btn(t.quizRead, `c:${cards[index].key}`), btn(t.quizNext, `u:${index + 1}`)], [btn(t.home, 'h')]]),
    });
  }

  // ---------------------------------------------------------- admin commands

  /** Uses this topic for one of the three jobs, and starts a paused bot again. */
  async function connect(ctx, what) {
    const { paused } = await store.home();
    if (paused && paused !== ctx.chatId) for (const k of ['reports', 'help', 'tips']) await store.setSetting(k, null);
    await store.setSetting('paused', null);
    await store.setSetting('chat', ctx.chatId);
    await store.setSetting(what, ctx.threadId || 0);
  }

  async function setup(ctx, args) {
    const A = ADMIN[ctx.L];
    if (ctx.isPrivate) return say(ctx, A.groupOnly);
    const home = await store.home();
    if (!(await isAdmin(ctx, ctx.chatId))) return say(ctx, T[ctx.L].adminsOnly);
    if (home.chat && home.chat !== ctx.chatId) return say(ctx, A.otherGroup, [[groups && !(await groups.test()) ? btn(A.bTest, 'su:test') : null], [btn(A.bMove, 'su:move')]]);
    const [what, extra] = args.toLowerCase().split(/\s+/);
    if (['reports', 'help', 'tips'].includes(what)) {
      if (what === 'tips' && extra === 'off') { await store.setSetting('tips', null); return say(ctx, A.tipsOff); }
      await connect(ctx, what);
      return say(ctx, A.set(A.parts[what]));
    }
    if (what === 'watch' && ['on', 'off'].includes(extra)) {
      await store.setSetting('watch', extra === 'off' ? 'off' : null);
      return say(ctx, extra === 'off' ? A.watchOff : A.watchOn);
    }
    if (what === 'reset' && home.chat) {
      for (const k of ['chat', 'reports', 'help', 'tips', 'paused']) await store.setSetting(k, null);
      await store.setSetting('last_group', ctx.chatId);
      if (testing) await groups.drop();
      return say(ctx, A.reset);
    }
    if (what === 'erase') {
      if (extra !== 'yes' || home.chat || Number(await store.getSetting('last_group')) !== ctx.chatId) return say(ctx, A.eraseHow);
      await store.eraseEverything();
      return say(ctx, A.erased);
    }
    return say(ctx, ...(await setupView(ctx)));
  }

  /** What is set up, with a button for each change. */
  async function setupView(ctx) {
    const A = ADMIN[ctx.L];
    const home = await store.home();
    const state = ['reports', 'help', 'tips'].map((k) => [A.parts[k], home.chat && home[k] !== null ? `✅ ${A.isSet}` : `⬜ ${A.notSet}`]);
    const off = (await store.getSetting('watch')) === 'off';
    const me = await quietly(() => api.getMe({}));
    const role = me && (await quietly(() => api.getChatMember({ chat_id: home.chat || ctx.chatId, user_id: me.id })));
    const reads = me?.can_read_all_group_messages || role?.status === 'administrator';
    state.push([A.parts.watch, off ? `⬜ ${A.off}` : reads ? `✅ ${A.on}` : `⬜ ${A.needsAdmin}`]);
    // Only a message that everyone sees is sure to be in the topic it is about.
    const inTopic = !ctx.isPrivate && !ctx.message?.ephemeral_message_id;
    if (home.paused) return [`${h(A.pausedTitle)}<p>${A.pausedText}</p>`, home.paused === ctx.chatId && inTopic ? [[btn(A.bResume, 'su:resume')]] : []];
    return [(testing ? foot(A.testHere) : '') + A.setupHelp(state, inTopic ? A.setupTap : A.setupWhere), [
      ...(inTopic ? ['reports', 'help', 'tips'].map((k) => [btn(A.here[k], `su:${k}`)]) : []),
      ...(home.chat ? [
        [inTopic ? btn(A.bPost, 'su:post') : null],
        [off ? btn(A.bWatchOn, 'su:watch:on') : btn(A.bWatchOff, 'su:watch:off')],
        [home.tips === null || `${home.chat}:${home.tips}` !== (await store.getSetting('tips_topic')) ? btn(A.bNewTips, 'su:newtips') : null],
        [home.tips !== null ? btn(A.bTipsOff, 'su:tipsoff') : null],
        [groups && !testing && inTopic && !(await groups.test()) ? btn(A.bTest, 'su:test') : null],
        [btn(A.bPause, 'su:pause')],
        [btn(testing ? A.bUntest : A.bReset, 'su:reset')],
      ] : []),
    ]];
  }

  async function makeTipsTopic(chatId) {
    const topic = await quietly(() => api.createForumTopic({ chat_id: chatId, name: GROUP.tipsTopic }));
    if (topic) await quietly(() => send({ chat_id: chatId, ...thread(topic.message_thread_id), ...base(GROUP.tipsIntro), disable_notification: true }));
    return topic?.message_thread_id;
  }

  /** A button under the setup message. Only an admin may use it, whoever asked for the message. */
  async function setupTap(ctx, what, extra) {
    const A = ADMIN[ctx.L];
    const home = await store.home();
    const group = ctx.isPrivate ? home.chat : ctx.chatId;
    const no = (text) => toast(ctx, text.replace(/<[^>]+>/g, ''), true);
    if (!(await isAdmin(ctx, group))) return no(T[ctx.L].adminsOnly);
    const inTopic = !ctx.isPrivate && !ctx.message.ephemeral_message_id;
    const show = async (text, rows) => (inTopic
      ? editOr(() => edit('editMessageText', { chat_id: ctx.chatId, message_id: ctx.message.message_id, ...base(text, rows) }))
      : say({ ...ctx, back: 'ad' }, text, rows));
    if (what === 'move') {
      if (ctx.isPrivate || !home.chat || home.chat === ctx.chatId) return toast(ctx, T[ctx.L].changed);
      if (!(await isAdmin(ctx, home.chat))) return no(A.moveNo);
      for (const k of ['reports', 'help', 'tips']) await store.setSetting(k, null);
      await store.setSetting('chat', ctx.chatId);
      return show(...(await setupView(ctx)));
    }
    if (what === 'resume') {
      if (home.paused !== ctx.chatId) return toast(ctx, T[ctx.L].changed);
      await store.setSetting('paused', null);
      return show(...(await setupView(ctx)));
    }
    if (what === 'test') {
      if (testing || !groups || ctx.isPrivate || (await groups.test())) return toast(ctx, T[ctx.L].changed);
      if (home.chat && !(await isAdmin(ctx, home.chat))) return no(A.moveNo);
      await groups.make(ctx.chatId);
      return show(A.testMade);
    }
    if (home.chat && home.chat !== group) return no(A.otherGroup);
    if (['reports', 'help', 'tips'].includes(what)) {
      if (!inTopic) return no(A.setupWhere);
      await connect(ctx, what);
      await no(A.set(A.parts[what]));
    } else if (what === 'watch') await store.setSetting('watch', extra === 'off' ? 'off' : null);
    else if (what === 'tipsoff') await store.setSetting('tips', null);
    else if (what === 'pause' && home.chat) await store.setSetting('paused', 1);
    else if (what === 'newtips') {
      if (!home.chat) return no(A.setupWhere);
      // Turned off and on again: the topic is still there.
      const [chat, old] = ((await store.getSetting('tips_topic')) || '').split(':').map(Number);
      const id = (chat === home.chat && old) || (await makeTipsTopic(home.chat));
      if (!id) return no(A.noNewTopic);
      await store.setSetting('tips_topic', `${home.chat}:${id}`);
      await store.setSetting('tips', id);
      await no(A.newTips);
    }
    else if (what === 'reset') return show(A.resetSure, [[btn(A.yesReset, 'su:resetyes'), btn(T[ctx.L].cancel, 'su:show')]]);
    else if (what === 'resetyes' && home.chat) {
      for (const k of ['chat', 'reports', 'help', 'tips', 'paused']) await store.setSetting(k, null);
      await store.setSetting('last_group', home.chat);
      if (testing) await groups.drop();
      return show(A.reset);
    } else if (what === 'post') {
      if (!inTopic || !home.chat) return no(A.setupWhere);
      const rows = [...(await menuButtons({ ...ctx, L: 'km' })), [btn(T.km.mSettings, 'h:set'), btn('English', 'l:en')]];
      const sent = await quietly(() => send({ chat_id: ctx.chatId, ...thread(ctx.threadId), ...base(GROUP.menu, rows), disable_notification: true }));
      if (!sent) return no(T[ctx.L].oops);
      const pinned = await quietly(() => api.pinChatMessage({ chat_id: ctx.chatId, message_id: sent.message_id, disable_notification: true }));
      return no(pinned ? A.menuPosted : A.menuNotPinned);
    }
    return show(...(await setupView(ctx)));
  }

  // ----------------------------------------------------------- admin buttons

  async function adminTap(plainCtx, what, x, y) {
    const A = ADMIN[plainCtx.L];
    const t = T[plainCtx.L];
    const home = await store.home();
    const ctx = { ...plainCtx, back: 'ad' };
    if (!home.chat && !ctx.isPrivate && (await isAdmin(ctx, ctx.chatId))) return say(plainCtx, ...(await setupView({ ...ctx, message: { ephemeral_message_id: 1 } })));
    if (!home.chat) return notConnected(plainCtx, home);
    if (!(await isAdmin(ctx, home.chat))) return toast(plainCtx, t.adminsOnly, true);
    const pages = (list, page, size, key) => {
      const n = Math.max(0, Math.min(Number(page) || 0, Math.ceil(list.length / size) - 1));
      return [list.slice(n * size, n * size + size), [n > 0 ? btn(t.prev, `${key}:${n - 1}`) : null, (n + 1) * size < list.length ? btn(t.next, `${key}:${n + 1}`) : null]];
    };
    const name = (r) => `${STATUS[r.status].mark} ${r.id}. ${CARD_TYPES[r.type][ctx.L]}, ${provinceName(r.province, ctx.L)}`;
    const id = Number(x);
    switch (what) {
      case undefined: return say(plainCtx, A.panel, [
        [btn(A.bRequests, 'ad:reqs'), btn(A.bMissed, 'ad:missed')],
        [btn(A.bCards, 'ad:cards'), btn(A.bStats, 'ad:stats')],
        [btn(A.bSetup, 'ad:setup'), btn(A.bBackup, 'ad:export')],
      ]);
      case 'setup': return say(ctx, ...(await setupView({ ...ctx, message: { ephemeral_message_id: 1 } })));
      case 'stats':
      case 'missed':
      case 'export': return adminCommand(ctx, what, '');
      case 'reqs': {
        const all = await store.live();
        if (!all.length) return say(ctx, t.openNone);
        const [list, nav] = pages(all, x, 8, 'ad:reqs');
        return say(ctx, A.pickRequest, [...list.map((r) => [btn(name(r), `ad:req:${r.id}`)]), nav]);
      }
      case 'req': {
        const r = await store.request(id);
        if (!r) return say(ctx, A.noRequest(id));
        const url = groupMessageUrl(r.chat_id, r.message_id, r.thread_id);
        const live = LIVE.includes(r.status);
        return say({ ...ctx, back: 'ad:reqs' }, listOf('', [r], ctx.L, { withStatus: true }) + (r.note ? quote(esc(r.note)) : ''), [
          url ? [link(t.seeRequest, url)] : [],
          [live ? btn(A.bClose, `ad:close:${id}`) : null, live ? btn(A.bMerge, `ad:merge:${id}`) : null, btn(A.bDelete, `ad:del:${id}`)],
        ]);
      }
      case 'close': return adminCommand({ ...ctx, back: 'ad:reqs' }, 'close', String(id));
      case 'del': return say({ ...ctx, back: `ad:req:${id}` }, A.deleteSure(id), [[btn(A.yesDelete, `ad:delyes:${id}`)]]);
      case 'delyes': return adminCommand({ ...ctx, back: 'ad:reqs' }, 'delete', String(id));
      case 'merge': {
        if (y && !y.startsWith('p')) return adminCommand({ ...ctx, back: 'ad:reqs' }, 'merge', `${id} ${Number(y)}`);
        const [list, nav] = pages((await store.live()).filter((r) => r.id !== id), y?.slice(1), 8, `ad:merge:${id}`);
        return say({ ...ctx, back: `ad:req:${id}` }, list.length ? A.mergeInto(id) : t.openNone, [...list.map((r) => [btn(name(r), `ad:merge:${id}:${r.id}`)]), nav.map((b) => b && { ...b, callback_data: b.callback_data.replace(/:(\d+)$/, ':p$1') })]);
      }
      case 'cards': {
        const mark = (c) => (c.hidden ? '🙈 ' : c.pending ? '⏳ ' : '');
        const [list, nav] = pages(await allCards(), x, 10, 'ad:cards');
        return say(ctx, A.pickCard, [...list.map((c) => [btn(`${mark(c)}${c.title[ctx.L]}`, `ad:card:${c.key}`)]), nav]);
      }
      case 'card': return editCards({ ...ctx, back: 'ad:cards' }, ['approve', 'hide', 'show'].includes(y) ? `${x} ${y}` : x);
      default: return null;
    }
  }

  const checkText = (s) => (s.length > 1500 ? 'tooLong' : null);

  async function editCards(ctx, raw) {
    const A = ADMIN[ctx.L];
    const m = /^(\S+)(?:\s+(\S+)(?:\s+([\s\S]+))?)?$/.exec(raw.trim());
    const cards = await allCards();
    const page = /^\d{0,2}$/.exec(latinDigits(raw.trim()));
    if (page) {
      const size = config.cardsPerPage;
      const pages = Math.ceil(cards.length / size);
      const p = Math.max(1, Math.min(Number(page[0]) || 1, pages));
      const mark = (c) => [c.hidden && 'hidden', c.pending && 'pending', c.own ? 'new' : c.changed && 'edited'].filter(Boolean).join(', ');
      const list = cards.slice((p - 1) * size, p * size).map((c) => [`<code>${esc(c.key)}</code>`, `${esc(c.title[ctx.L])}${mark(c) ? ` <i>(${mark(c)})</i>` : ''}`]);
      return say(ctx, `${facts(list)}${pages > 1 ? `<p>${A.cardPage(p, pages)}</p>` : ''}${fold('/card …', A.cardHow)}`);
    }
    const key = m[1].toLowerCase();
    const verb = (m[2] || '').toLowerCase();
    const value = (m[3] || '').trim();
    const card = cards.find((c) => c.key === key);
    if (!card) return say(ctx, A.noCard);
    if (!verb) return say(ctx, `<p><code>${esc(card.key)}</code></p>${h(esc(card.title.km))}${blocks(card.body.km)}<hr/>${h(esc(card.title.en))}${blocks(card.body.en)}${fold('/card …', A.cardHow)}`, [[card.pending ? btn(A.bApprove, `ad:card:${key}:approve`) : null, card.hidden ? btn(A.bShow, `ad:card:${key}:show`) : btn(A.bHide, `ad:card:${key}:hide`)]]);
    if (checkText(value)) return say(ctx, A.tooLong);
    const own = async (patch) => store.saveCard(key, patch);
    if ((verb === 'km' || verb === 'en') && value) await own({ [verb]: esc(value) });
    else if (verb === 'title' && value) await own({ [ctx.L === 'en' ? 'titleEn' : 'titleKm']: cut(value, 60) });
    else if (verb === 'add' && value) {
      const row = (await store.cardRows()).find((r) => r.key === key);
      const old = row?.phrases ? JSON.parse(row.phrases) : [];
      await own({ phrases: JSON.stringify([...new Set([...old, ...value.split(/[,\n]/).map((x) => x.trim()).filter(Boolean)])].slice(0, 60)) });
    } else if (verb === 'hide') await own({ hidden: 1 });
    else if (verb === 'show') await own({ hidden: 0 });
    else if (verb === 'approve') await own({ approved: 1 });
    else if (verb === 'reset') await store.resetCard(key);
    else return say(ctx, A.cardHow);
    const after = (await allCards()).find((c) => c.key === key);
    return say(ctx, A.cardSaved(esc(after ? after.title[ctx.L] : key), esc(key)));
  }

  async function saveCard(ctx, raw) {
    const A = ADMIN[ctx.L];
    const [head, ...rest] = raw.split('\n');
    let m = /^([a-z0-9_-]{2,20})\s+(.{2,60})$/i.exec(head.trim());
    if (!m && /^[^\x00-\x7f].{1,59}$/.test(head.trim())) {
      // Only a Khmer title: find a short name that is still free.
      const taken = new Set((await allCards()).map((c) => c.key));
      let n = 1;
      while (taken.has(`card${n}`)) n++;
      m = [null, `card${n}`, head.trim()];
    }
    const src = ctx.message.reply_to_message;
    const text = rest.join('\n').trim() || messageText(src);
    const voice = src?.voice?.file_id || null;
    if (!m || (!text && !voice)) return say(ctx, A.saveHow);
    if (checkText(text)) return say(ctx, A.tooLong);
    const key = m[1].toLowerCase();
    const title = m[2].trim();
    const patch = { titleKm: title, hidden: 0 };
    if (text) patch.km = esc(text);
    if (voice) { patch.voice = voice; patch.voiceBy = src.from?.id || null; }
    const builtIn = CARDS.some((c) => c.key === key);
    if (builtIn) delete patch.titleKm;
    await store.saveCard(key, patch);
    return say(ctx, A.cardSaved(esc(title), key));
  }

  async function adminCommand(ctx, cmd, args) {
    const A = ADMIN[ctx.L];
    const home = await store.home();
    if (cmd === 'setup') return setup(ctx, args);
    if (!home.chat) return notConnected(ctx, home);
    if (!(await isAdmin(ctx, home.chat))) return say(ctx, T[ctx.L].adminsOnly);
    // "12 14 already fixed": the numbers first, then a reason.
    const lead = /^((?:#?\d+[\s,]*)*)([\s\S]*)$/.exec(latinDigits(args));
    const nums = [...new Set((lead[1].match(/\d+/g) || []).map(Number))].slice(0, 20);
    const reason = cut(args.slice(lead[1].length).replace(/\s+/g, ' ').trim(), 200);
    // An admin posting as the group has no private chat with the bot.
    if (ctx.anonymousAdmin && cmd === 'export') return say(ctx, A.ownAccount);

    if (cmd === 'card') return editCards(ctx, args);
    if (cmd === 'save') return saveCard(ctx, args);
    if (cmd === 'close') {
      if (!nums.length) return say(ctx, A.closeHow);
      const out = [];
      for (const n of nums) {
        const r = await store.request(n);
        if (!r) { out.push(A.noRequest(n)); continue; }
        if (!(await store.close(n))) { out.push(A.notLive(n)); continue; }
        await refreshCard(n);
        if (r.asker_id !== ctx.userId) await tellAsker(r, 'tellClosed', esc(reason));
        if (r.status === 'taken' && r.helper_id !== ctx.userId) await tellHelper(r, 'tellStop');
        out.push(A.closed(n));
      }
      return say(ctx, out.join('\n'));
    }
    if (cmd === 'delete') {
      if (nums.length !== 1) return say(ctx, A.deleteHow);
      const r = await store.request(nums[0]);
      if (!r) return say(ctx, A.noRequest(nums[0]));
      await store.erase(r.id);
      if (r.message_id) {
        // A bot can delete its own message only for 48 hours; after that, blank it.
        const gone = await quietly(() => api.deleteMessage({ chat_id: r.chat_id, message_id: r.message_id }));
        if (!gone) {
          const at = { chat_id: r.chat_id, message_id: r.message_id };
          const text = A.deleted(r.id);
          await blankPhoto(r);
          await quietly(() => (r.has_photo ? api.editMessageCaption({ ...at, caption: text, parse_mode: 'HTML' }) : edit('editMessageText', { ...at, ...base(text) })));
        }
      }
      for (const x of await store.postsOf('notice', r.id)) {
        await takeAway(x.chat_id, x.message_id);
        await store.postDone(x.id, false);
      }
      return say(ctx, A.deleted(r.id));
    }
    if (cmd === 'merge') {
      const [a, b] = nums;
      if (nums.length !== 2) return say(ctx, A.mergeHow);
      const [from, into] = [await store.request(a), await store.request(b)];
      if (!from || !into) return say(ctx, A.noRequest(from ? b : a));
      if (!LIVE.includes(into.status)) return say(ctx, A.notLive(b));
      if (!(await store.merge(a, b))) return say(ctx, A.notLive(a));
      await refreshCard(a);
      await cleanup();
      if (from.asker_id !== ctx.userId) await tellAsker(from, 'tellMerged', b);
      if (from.status === 'taken' && from.helper_id !== ctx.userId) await tellHelper(from, 'tellStop');
      return say(ctx, A.merged(a, b));
    }
    if (cmd === 'missed') {
      if (!ctx.isPrivate && !ctx.cb && !ctx.message.ephemeral_message_id) return say(ctx, A.ownAccount);
      const rows = await store.missed(20);
      if (!rows.length) return say(ctx, A.missedNone);
      const list = [];
      let size = 0;
      for (const r of rows) {
        const item = `<li>${esc(r.text)}</li>`;
        if ((size += item.length) > 3800) break;
        list.push(item);
      }
      return say(ctx, `${h(A.missedTitle.replace(/[:៖]$/, ''))}<ul>${list.join('')}</ul>`);
    }
    if (cmd === 'stats') return say(ctx, A.stats(await stats(A)));
    if (cmd === 'export') {
      const file = JSON.stringify({ made_at: new Date(now() * 1000).toISOString(), ...(await store.backup()) }, null, 1);
      const sent = makeFile && (await quietly(() => api.sendDocument({ chat_id: ctx.userId, document: makeFile(file, `map-help-${day()}.json`) })));
      return say(ctx, sent ? A.exportSent : A.exportFail);
    }
    return null;
  }

  async function stats(A) {
    const since = now() - 28 * DAY;
    const rows = await store.allSince(since);
    const done = rows.filter((r) => r.status === 'done').length;
    const waits = rows.filter((r) => r.first_taken_at).map((r) => (r.first_taken_at - r.created_at) / 3600).sort((a, b) => a - b);
    const mid = waits.length ? (waits[Math.floor((waits.length - 1) / 2)] + waits[Math.ceil((waits.length - 1) / 2)]) / 2 : null;
    const from = day(since);
    return {
      made: rows.length, done, share: rows.length ? `${Math.round((done / rows.length) * 100)}%` : '0%',
      median: mid === null ? '-' : A.hours(Math.round(mid)),
      asked: await store.sum('asked', from), hit: await store.sum('hit', from), joined: await store.sum('joined', from), steps: await store.sum('steps', from),
    };
  }

  // --------------------------------------------------------------- incoming

  async function context(user, chat, message, cb) {
    const L = (await store.lang(user.id)) || config.defaultLang;
    return { user, userId: user.id, chatId: chat.id, isPrivate: chat.type === 'private', threadId: message?.is_topic_message ? message.message_thread_id : null, message, cb, L };
  }

  async function firstSteps(ctx) {
    await store.count('steps', day());
    const card = (await allCards()).find((c) => c.key === 'start');
    return say(ctx, ...(await cardView(ctx, card)), { edit: false });
  }

  async function welcome(m) {
    const home = await store.home();
    const people = m.new_chat_members.filter((u) => !u.is_bot);
    if (home.chat !== m.chat.id) {
      const me = await username();
      if (!home.chat && m.new_chat_members.some((u) => u.is_bot && u.username === me)) await quietly(() => send({ chat_id: m.chat.id, ...base(GROUP.added) }));
      return;
    }
    if (!people.length) return;
    await store.count('joined', day(), people.length);
    const named = people.slice(0, 3).map((u) => [u.id, nameOf(u)]);
    const marks = named.map((_, i) => spot(i)).join(', ');
    const old = await store.postsOf('welcome');
    const sent = await postNamed('welcome', { chat_id: m.chat.id, ...thread(m.is_topic_message ? m.message_thread_id : null) },
      `${T.km.welcome(marks)}\n<i>${T.en.welcome(marks)}</i>`, named,
      { rows: [[btn(`${T.km.firstSteps} / ${T.en.firstSteps}`, 's')]], disable_notification: true });
    if (!sent) return;
    // One welcome at a time.
    for (const x of old) {
      await takeAway(x.chat_id, x.message_id);
      await store.postDone(x.id, false);
    }
  }

  async function onMessage(m) {
    if (m.migrate_to_chat_id) {
      const home = await store.home();
      if (home.chat === m.chat.id) await store.moveChat(m.chat.id, m.migrate_to_chat_id);
      return;
    }
    if (m.new_chat_members?.length) return welcome(m);
    const anonymousAdmin = m.sender_chat && m.sender_chat.id === m.chat.id;
    if (!m.from || (m.from.is_bot && !anonymousAdmin) || !['private', 'group', 'supergroup'].includes(m.chat.type)) return;
    const ctx = await context(m.from, m.chat, m, null);
    ctx.anonymousAdmin = Boolean(anonymousAdmin);

    const body = m.text || m.caption || '';
    const c = /^\/([a-z_]+)(?:@(\w+))?(?:\s+([\s\S]*))?$/i.exec(body);
    if (c && c[2] && c[2].toLowerCase() !== (await username()).toLowerCase()) return;
    const cmd = c?.[1].toLowerCase();
    // An anonymous admin has no account the bot could answer or credit.
    if (anonymousAdmin && !COMMANDS.admin.some(([n]) => n === cmd)) return;
    // Talk among members doesn't count towards anyone's limit.
    if (!cmd && !ctx.isPrivate) {
      const to = m.reply_to_message?.from;
      if (!(to?.is_bot && to.username === (await username())) || m.reply_to_message.forum_topic_created) return watch(ctx);
    }
    if (!anonymousAdmin && !(await notTooFast(ctx.userId))) return ctx.isPrivate || cmd ? say(ctx, T[ctx.L].tooFast) : null;

    if (cmd) return command(ctx, cmd, (c[3] || '').trim());
    if (!ctx.isPrivate) {
      // A reply to the bot. Act on a place, leave other talk alone.
      return startReport({ ...ctx, message: { ...m, reply_to_message: undefined } }, undefined, { quietIfNoLink: true });
    }
    if (m.text && [T.km.kbMenu, T.en.kbMenu].includes(m.text.trim())) return mainMenu(ctx);
    if (m.text) {
      const count = await coach.typed(ctx, m.text);
      if (count) return count;
    }
    if (m.document) {
      const file = await coach.fileIn(ctx, m.document);
      if (file) return file;
    }
    const got = placeFromMessage(m);
    // An album arrives as one message per picture. The first one is enough.
    if (m.media_group_id && cache) {
      const n = await quietly(() => cache.incr(`album:${ctx.userId}:${m.media_group_id}`, 1, { ttl: 600 }));
      if (n > 1 && !got.place) return null;
    }
    if (!got.place && !got.bad) {
      const added = await addToDraft(ctx);
      if (added) return added;
    }
    if (photoOf(m) && !got.place && !got.bad) {
      const attached = await coach.attach(ctx, photoOf(m), cut(got.note, config.noteMaxLength));
      if (attached) return attached;
    }
    if (got.place || got.bad || photoOf(m)) return startReport(ctx, undefined);
    if (m.text) return answer(ctx, m.text);
    if (notes?.isPicture(m.document) && !(await store.home()).chat && (await coach.allowed(ctx.userId))) {
      const kept = await quietly(() => notes.picture(m, ctx.L));
      if (kept) return kept;
    }
    if (/^image\//.test(m.document?.mime_type || '')) return say(ctx, T[ctx.L].photoAsFile);
    if (m.voice || m.audio || m.video || m.video_note) return say(ctx, T[ctx.L].cantRead);
    return say(ctx, T[ctx.L].small, menuRows(await visible(), ctx.L));
  }

  async function setLang(ctx, L, opt) {
    await store.setLang(ctx.userId, L);
    ctx.L = L;
    if (ctx.isPrivate) {
      // The buttons under the message box change with a new message only.
      await send({ chat_id: ctx.chatId, ...base(T[L].langSet), reply_markup: keyboard(L) });
      return mainMenu(ctx, { edit: false });
    }
    return say(ctx, T[L].langSet, menuRows(await visible(), L), opt);
  }

  async function command(ctx, cmd, args) {
    const t = T[ctx.L];
    if (COMMANDS.admin.some(([n]) => n === cmd)) return adminCommand(ctx, cmd, args);
    switch (cmd) {
      case 'start': {
        if (args === 'steps') return firstSteps(ctx);
        if (args === 'quiz') return quiz(ctx, 0);
        if (args === 'open') return openList(ctx);
        if (args === 'menu') return mainMenu(ctx);
        if (args === 'fix' || args === 'ask') return menuTap(ctx, args);
        // Road Check opens a school here with t.me/<bot>?start=sc_<key>
        const school = /^sc_([a-z0-9]{3,20})$/.exec(args)?.[1];
        if (school && ctx.isPrivate) {
          const shown = await coach.tap(ctx, 'zone', school);
          if (shown) return shown;
        }
        const card = args.startsWith('card_') && (await visible()).find((c) => c.key === args.slice(5));
        if (card) return say(ctx, ...(await cardView(ctx, card)));
        const lesson = /^lesson_([a-z]+)(?:_(?:km|en))?$/.exec(args)?.[1];
        if (lesson && config.learnUrl) return say(ctx, t.lessonReady, [[await lessonButton(ctx, lesson)], [btn(t.allTopics, 'ma')]]);
        if (!ctx.isPrivate) return mainMenu(ctx);
        await send({ chat_id: ctx.chatId, ...base((await store.home()).chat ? t.hello(esc(nameOf(ctx.user))) : t.helloAlone(esc(nameOf(ctx.user)))), reply_markup: keyboard(ctx.L) });
        return mainMenu(ctx);
      }
      case 'menu': return mainMenu(ctx);
      case 'help': return answer(ctx, args);
      case 'fix': return startReport(ctx, args);
      case 'open': return openList(ctx);
      case 'mine': return mine(ctx);
      case 'quiz': return quiz(ctx, 0);
      case 'lang':
      case 'settings': {
        const L = /^(en|eng|english|អង់គ្លេស)$/i.test(args) ? 'en' : /^(km|kh|khmer|ខ្មែរ)$/i.test(args) ? 'km' : null;
        if (L) return setLang(ctx, L);
        return say(ctx, t.langPick, [[btn('ខ្មែរ', 'l:km'), btn('English', 'l:en')]]);
      }
      case 'privacy': return say(ctx, t.privacy(config.keepPeopleDays, config.ownServer));
      case 'forget': return say(ctx, t.forgetAsk, [[btn(t.forgetYes, 'g'), btn(t.cancel, 'gn')]]);
      default: return ctx.isPrivate ? say(ctx, t.unknown) : null;
    }
  }

  async function onCallback(q) {
    const m = q.message;
    if (!m?.chat || !q.data) return quietly(() => api.answerCallbackQuery({ callback_query_id: q.id }));
    const ctx = await context(q.from, m.chat, m, q);
    try {
      if (!(await notTooFast(ctx.userId))) return await toast(ctx, T[ctx.L].tooFast);
      return await button(ctx, q.data.split(':'));
    } finally {
      await toast(ctx);
    }
  }

  async function button(ctx, [k, a, b, c]) {
    const t = T[ctx.L];
    const home = async () => store.home();
    // Buttons on posts everyone sees must not change that post.
    const shared = !ctx.isPrivate && !ctx.message.ephemeral_message_id;
    const opt = { edit: !shared };
    // When a question to one member had to be asked in the open, take it away once it is answered.
    const done = async (sent) => {
      if (shared && sent) await quietly(() => api.deleteMessage({ chat_id: ctx.chatId, message_id: ctx.message.message_id }));
      return sent;
    };
    switch (k) {
      case 'h': return menuTap(ctx, a);
      case 'y': return coach.tap(ctx, a, b);
      case 'ad': return adminTap(ctx, a, b, c);
      case 'su': return setupTap(ctx, a, b);
      case 'm': return say(ctx, ctx.isPrivate ? t.menuPrivate : t.menu, menuRows(await visible(), ctx.L), opt);
      case 'ma': return say(ctx, ctx.isPrivate ? t.menuPrivate : t.menu, menuRows(await visible(), ctx.L, true, Number(a) || 0), opt);
      case 'c': {
        const card = (await visible()).find((one) => one.key === a);
        return card ? say(ctx, ...(await cardView(ctx, card)), opt) : toast(ctx, t.gone);
      }
      case 'v': {
        const card = (await visible()).find((c) => c.key === a);
        if (!card?.voice) return toast(ctx, t.gone);
        const p = { chat_id: ctx.chatId, voice: card.voice, ...(ctx.isPrivate ? {} : { ephemeral_message_parameters: { callback_query_id: ctx.cb.id } }) };
        if (!(await quietly(() => api.sendVoice(p)))) return toast(ctx, t.oops);
        return null;
      }
      case 's': {
        if (await firstSteps(ctx)) return null;
        const url = await privateUrl('steps');
        ctx.answered = true;
        return quietly(() => api.answerCallbackQuery({ callback_query_id: ctx.cb.id, ...(url ? { url } : { text: t.oops }) }));
      }
      case 'n': {
        await store.setQuestion(Number(a), 'hit', 'miss');
        return offerPost(ctx, Number(a));
      }
      case 'p': return postQuestion(ctx, Number(a));
      case 'pn': return say(ctx, t.okNoPost);
      case 'f': return done(await createRequest(ctx, Number(a), b));
      case 'd':
      case 'x': {
        const draft = await store.draft(Number(a), ctx.userId);
        if (!draft) return toast(ctx, t.gone);
        const group = await home();
        if (!group.chat) return notConnected(ctx, group);
        if (k === 'x') {
          await store.setDraft(draft.id, { ...draft, apart: 1 });
          draft.apart = 1;
        }
        return done(await askType(ctx, draft));
      }
      case 'q': {
        // The words added as a note were a question after all.
        const draft = await store.draft(Number(a), ctx.userId);
        if (!draft?.note) return toast(ctx, t.gone);
        await store.setDraft(draft.id, { ...draft, note: null });
        await askType(ctx, { ...draft, note: null });
        return answer({ ...ctx, cb: null }, draft.note);
      }
      case 'k': return takeBack(ctx, Number(a));
      case 'a': {
        const draft = await store.draft(Number(a), ctx.userId);
        return draft ? nearList(ctx, draft) : toast(ctx, t.gone);
      }
      case 'z': {
        if (!(await store.claimDraft(Number(a), ctx.userId))) return toast(ctx, t.gone);
        return done(await say(ctx, t.cancelled));
      }
      case 'r': return act(ctx, Number(a), b);
      case 'o': return openList(ctx, a || null, Number(b) || 0);
      case 'u': return quiz(ctx, Number(a));
      case 'l': {
        return ['km', 'en'].includes(a) ? setLang(ctx, a, opt) : null;
      }
      case 'g': {
        await store.forget(ctx.userId);
        await say(ctx, t.forgetDone, [], opt);
        return cleanup();
      }
      case 'gn': return say(ctx, t.cancelled, [], opt);
      default: return null;
    }
  }

  // -------------------------------------------------------------- schedules

  /** Friday, 6 PM: what was done, what is still open. Silent when there is nothing to say. */
  async function weekly() {
    const home = await store.home();
    if (!home.chat || home.reports === null) return null;
    const live = await store.live();
    const done = await store.closedSince(now() - 7 * DAY);
    if (!live.length && !done.length) return null;
    const lines = [GROUP.weekly(done.length, live.length)];
    if (live.length) lines.push(GROUP.weeklyAsk, listOf('', live.slice(0, config.weeklyMaxItems), 'km'));
    else lines.push(GROUP.weeklyClear);
    const people = [...new Map(done.filter((r) => r.helper_id && r.helper_name).map((r) => [r.helper_id, r.helper_name]))].slice(0, 12);
    if (people.length) lines.push(GROUP.weeklyThanks(people.map((_, i) => spot(i)).join(', ')));
    lines.push(GROUP.weeklyEn(done.length, live.length));
    return postNamed('weekly', { chat_id: home.chat, ...thread(home.reports) }, lines.join(''), people, { rows: await weeklyRows() });
  }

  async function weeklyRows() {
    const url = await privateUrl('open');
    return url ? [[link(GROUP.openList, url)]] : [];
  }

  /** Tuesday, 5 PM: one help card and one quiz question on it. */
  async function tip() {
    const home = await store.home();
    if (!home.chat || home.tips === null) return null;
    const cards = await quizCards();
    if (!cards.length) return null;
    const n = Number((await store.getSetting('tip_index')) || 0) % cards.length;
    const card = cards[n];
    const at = { chat_id: home.chat, ...thread(home.tips) };
    const url = await privateUrl('quiz');
    await send({ ...at, ...base(`${GROUP.tip(esc(card.title.km))}${blocks(card.body.km)}`, url ? [[link('សំណួរបន្ថែម / More questions', url)]] : []) });
    // Only now, so a tip that couldn't be sent comes again next week.
    await store.setSetting('tip_index', n + 1);
    return api.sendPoll({ ...at, ...pollFor(card, 'km'), disable_notification: true });
  }

  /** Every day, 7 PM: today's small task, for those who asked to be reminded. */
  async function remind() {
    for (const { userId, build } of await coach.reminders()) {
      const [text, rows] = build((await store.lang(userId)) || config.defaultLang);
      await quietly(() => send({ chat_id: userId, ...base(text, rows) }));
    }
    await coach.backups(async (userId) => (await store.lang(userId)) || config.defaultLang);
  }

  /** Every night: open stale requests again and remove what is past its time. */
  async function nightly({ round = 0 } = {}) {
    const stale = await store.stale(now() - config.staleDays * DAY, config.batch);
    for (const r of stale) {
      if (!(await store.release(r.id))) continue;
      await refreshCard(r.id);
      if (r.helper_id) {
        const L = (await store.lang(r.helper_id)) || config.defaultLang;
        const url = groupMessageUrl(r.chat_id, r.message_id, r.thread_id);
        await quietly(() => send({ chat_id: r.helper_id, ...base(T[L].tellStale(r.id, config.staleDays), url ? [[link(T[L].seePost, url)]] : []) }));
      }
    }
    const before = now() - config.keepPeopleDays * DAY;
    const old = await store.oldPeople(before, config.batch);
    for (const r of old) await store.stripPeople(r.id);
    const posts = await store.oldPosts(before, config.batch);
    for (const x of posts) await store.setPeople(x.id, JSON.parse(x.people).map(() => null));
    const more = (await catchUp()) || [stale, old, posts].some((list) => list.length === config.batch);
    await store.purge({ drafts: now() - DAY, hits: now() - DAY, questions: now() - config.keepQuestionsDays * DAY });
    // A long list is done in short runs, one after another.
    if (more) await goOn('nightly', round);
  }

  /** Name, description and command lists. Run once after each deploy that changes them. */
  async function install() {
    const me = await api.getMe({});
    await store.setSetting('username', me.username);
    for (const L of ['km', 'en']) {
      // Khmer is also the default for every other app language.
      const codes = L === 'km' ? [undefined, 'km'] : ['en'];
      const i = L === 'km' ? 1 : 2;
      const all = [...COMMANDS.member, ...COMMANDS.admin];
      const list = (names, hide) => names.map((n) => all.find((c) => c[0] === n)).map((c) => ({ command: c[0], description: c[i], ...(hide && config.hiddenCommands.includes(c[0]) ? { is_ephemeral: true } : {}) }));
      for (const code of codes) {
        const lc = code ? { language_code: code } : {};
        // Side by side: 'tgcloud run' is stopped after 3 seconds, and each call takes about 0.2.
        await Promise.all([
          quietly(() => api.setMyName({ name: config.name[L], ...lc })),
          quietly(() => api.setMyDescription({ description: PROFILE[L].description, ...lc })),
          quietly(() => api.setMyShortDescription({ short_description: PROFILE[L].short, ...lc })),
          api.setMyCommands({ commands: list(COMMANDS.shown.private, false), scope: { type: 'all_private_chats' }, ...lc }),
          api.setMyCommands({ commands: list(COMMANDS.shown.group, true), scope: { type: 'all_group_chats' }, ...lc }),
          api.setMyCommands({ commands: list(COMMANDS.shown.admins, true), scope: { type: 'all_chat_administrators' }, ...lc }),
        ]);
      }
    }
    // The button beside the message box in private chats.
    await quietly(() => api.setChatMenuButton({ menu_button: config.learnUrl ? { type: 'web_app', text: T[config.defaultLang].lessonsShort, web_app: { url: config.learnUrl } } : { type: 'commands' } }));
    return `@${me.username}`;
  }

  return { onMessage, onCallback, weekly, tip, remind, nightly, cleanup, install, store };
}
