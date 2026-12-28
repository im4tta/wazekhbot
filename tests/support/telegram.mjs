// A small stand-in for Telegram, used by the tests and the practice page.
// It keeps chats in memory and refuses what the real Bot API refuses, as far
// as this bot can run into it.

export class BotApiError extends Error {
  constructor(code, description) { super(description); this.code = code; this.description = description; }
}
const bad = (d, code = 400) => { throw new BotApiError(code, d); };
const bytes = (s) => new TextEncoder().encode(s).length;

export function plain(html) {
  if (/^<(h3|p|table|footer)\b/.test(html)) return richPlain(html);
  const stack = [];
  const out = html.replace(/<(\/?)([a-z]+)([^>]*)>/g, (_, close, tag, attrs) => {
    if (!['b', 'i', 'u', 'code', 'pre', 'a', 'blockquote'].includes(tag)) bad(`can't parse entities: unsupported tag ${tag}`);
    if (close) { if (stack.pop() !== tag) bad('can\'t parse entities: tags are not closed in order'); } else {
      if (tag === 'a' && !/^ href="(https:\/\/|tg:\/\/)[^"]+"$/.test(attrs)) bad('can\'t parse entities: bad link');
      stack.push(tag);
    }
    return '';
  });
  if (stack.length) bad('can\'t parse entities: tag is not closed');
  if (/[<>]/.test(out) || /&(?!amp;|lt;|gt;|quot;)/.test(out)) bad('can\'t parse entities: character must be escaped');
  return out.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&');
}

// The block tags and inline tags of rich messages that the bot uses. The real
// parser is stricter about some things and looser about others; these were tried
// on the live bot.
const RICH = new Set(['h3', 'h4', 'p', 'table', 'tr', 'th', 'td', 'ol', 'ul', 'li', 'blockquote', 'cite', 'details', 'summary', 'footer', 'b', 'i', 'u', 'code', 'a', 'tg-button']);
const VOID = new Set(['br', 'hr', 'tg-map']);
export function richPlain(html) {
  const stack = [];
  const inline = ['th', 'td', 'p', 'h3', 'h4', 'summary', 'footer', 'cite'];
  const out = html.replace(/<(\/?)([a-z][a-z0-9-]*)([^<>]*?)(\/?)>/g, (_, close, tag, attrs) => {
    if (VOID.has(tag)) return tag === 'br' ? '\n' : '';
    if (!RICH.has(tag)) bad(`unknown rich tag ${tag}`);
    if (close) {
      if (stack.pop() !== tag) bad(`rich tag ${tag} is not closed in order`);
      return ['th', 'td'].includes(tag) ? ' ' : ['h3', 'h4', 'p', 'tr', 'li', 'summary', 'footer', 'blockquote'].includes(tag) ? '\n' : '';
    }
    if (['h3', 'h4', 'p', 'table', 'ol', 'ul', 'details', 'footer', 'blockquote'].includes(tag) && stack.some((x) => inline.includes(x))) bad(`${tag} inside ${stack.at(-1)}`);
    if (tag === 'tg-button') {
      const m = /^ type="copy_text" text="([^"]*)"$/.exec(attrs);
      if (!m || !m[1] || m[1].length > 256) bad('bad copy button');
    }
    stack.push(tag);
    return '';
  });
  if (stack.length) bad('a rich tag is not closed');
  if (/[<>]/.test(out) || /&(?!amp;|lt;|gt;|quot;)/.test(out)) bad('character must be escaped');
  if (out.length > 32768) bad('rich message is too long');
  if ((html.match(/<(p|li|tr|h3|h4|details|blockquote|footer|table|ol|ul)\b/g) || []).length > 500) bad('too many blocks');
  return out.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&amp;/g, '&').trim();
}

let nextTopic = 900;

function checkMarkup(m, chat) {
  if ((m?.inline_keyboard || []).flat().length > 100) bad('reply markup is too long');
  for (const row of m?.inline_keyboard || []) {
    if (!row.length || row.length > 8) bad('bad keyboard row');
    for (const b of row) {
      if (!b.text) bad('button text is empty');
      if (b.callback_data !== undefined && (bytes(b.callback_data) < 1 || bytes(b.callback_data) > 64)) bad('BUTTON_DATA_INVALID');
      if (b.url !== undefined && !/^https:\/\//.test(b.url)) bad('BUTTON_URL_INVALID');
      if (b.copy_text && !(b.copy_text.text.length >= 1 && b.copy_text.text.length <= 256)) bad('BUTTON_COPY_TEXT_INVALID');
      if (b.web_app && chat?.type !== 'private') bad('BUTTON_TYPE_INVALID');
      if (b.web_app && !/^https:\/\//.test(b.web_app.url)) bad('BUTTON_URL_INVALID');
      if ([b.url, b.callback_data, b.web_app, b.copy_text].filter((x) => x !== undefined).length !== 1) bad('button needs one action');
    }
  }
}

export function makeTelegram({ now, onChange = () => {}, me = { id: 999, is_bot: true, first_name: 'Map Help', username: 'map_help_test_bot' } }) {
  const chats = new Map(); // id -> { chat, members, admins, messages, next }
  const calls = [];
  const hidden = new Map(); // `${chat}:${user}:${id}` -> message
  const fresh = new Map(); // callback or hidden command -> time
  let ephemeral = 0;
  const tg = {
    me, chats, calls, hidden, toasts: [], fail: new Map(), strangerPrivate: new Set(), files: new Map(),
    addChat(chat, { members = [], admins = [] } = {}) {
      chats.set(chat.id, { chat, members: new Map(members.map((u) => [u.id, u])), admins: new Set(admins), messages: new Map(), next: 1 });
    },
    message(chatId, from, extra = {}) {
      const c = chats.get(chatId);
      const m = { message_id: c.next++, from, chat: c.chat, date: now(), ...extra };
      c.messages.set(m.message_id, m);
      onChange();
      return m;
    },
    hiddenCommand(chatId, from, extra) {
      const c = chats.get(chatId);
      const m = { message_id: 0, ephemeral_message_id: ++ephemeral, from, chat: c.chat, date: now(), ...extra };
      fresh.set(`e${m.ephemeral_message_id}`, now());
      return m;
    },
    press(message, from, data) {
      const id = `q${fresh.size + 1}`;
      fresh.set(id, now());
      return { id, from, message, data, chat_instance: '1' };
    },
  };

  function body(p, key = 'text', max = 4096) {
    if (key === 'text' && p.rich_message) {
      if (p.text || p.parse_mode || p.link_preview_options) bad('a rich message has no text');
      checkMarkup(p.reply_markup, p.ephemeral_message_parameters ? null : chats.get(p.chat_id)?.chat);
      return { text: richPlain(p.rich_message.html), html: p.rich_message.html, rich: true, reply_markup: p.reply_markup };
    }
    const t = p[key];
    if (!t && key === 'text') bad('message text is empty');
    const text = p.parse_mode === 'HTML' ? plain(t || '') : t || '';
    if (text.length > max) bad('message is too long');
    checkMarkup(p.reply_markup, p.ephemeral_message_parameters ? null : chats.get(p.chat_id)?.chat);
    return { [key]: text, html: t, rich: false, reply_markup: p.reply_markup };
  }

  function deliver(p, content) {
    const e = p.ephemeral_message_parameters;
    if (e) {
      const reply = p.reply_parameters?.ephemeral_message_id;
      const src = e.callback_query_id || (reply && `e${reply}`);
      if (!src || !fresh.has(src)) bad('ephemeral messages need a recent action');
      if (now() - fresh.get(src) > 15) bad('EPHEMERAL_MESSAGE_EXPIRED');
      const c = chats.get(p.chat_id) || bad('chat not found');
      const m = { message_id: 0, ephemeral_message_id: ++ephemeral, from: me, chat: c.chat, date: now(), ...content };
      hidden.set(`${p.chat_id}:${m.ephemeral_message_id}`, m);
      onChange();
      return m;
    }
    const c = chats.get(p.chat_id);
    if (!c) bad('chat not found');
    if (c.chat.type === 'private' && tg.strangerPrivate.has(p.chat_id)) bad("Forbidden: bot can't initiate conversation with a user", 403);
    const extra = p.message_thread_id ? { message_thread_id: p.message_thread_id, is_topic_message: true } : {};
    if (p.reply_parameters?.message_id) extra.reply_to = p.reply_parameters.message_id;
    return tg.message(p.chat_id, me, { ...extra, ...content });
  }

  function change(p, key) {
    const m = chats.get(p.chat_id)?.messages.get(p.message_id);
    if (!m) bad('message to edit not found');
    if (key === 'text' && m.photo) bad('there is no text in the message to edit');
    if (key === 'caption' && !m.photo) bad('there is no caption in the message to edit');
    const n = body(p, key, key === 'caption' ? 1024 : 4096);
    if (n.html === m.html && JSON.stringify(n.reply_markup) === JSON.stringify(m.reply_markup)) bad('Bad Request: message is not modified');
    Object.assign(m, n, { edited: true });
    onChange();
    return m;
  }

  const methods = {
    getMe: () => me,
    sendMessage: (p) => (p.rich_message ? bad('message text is empty') : deliver(p, body(p))),
    sendRichMessage: (p) => (p.rich_message ? deliver(p, body(p)) : bad('rich message is empty')),
    sendPhoto: (p) => deliver(p, { photo: [{ file_id: p.photo }], ...body(p, 'caption', 1024) }),
    sendVoice: (p) => deliver(p, { voice: { file_id: p.voice } }),
    sendDocument: (p) => { if ((p.caption || '').length > 1024) bad('caption is too long'); return deliver(p, { document: p.document, caption: p.caption }); },
    getFileContent: (id) => tg.files.get(id) || bad('wrong file_id'),
    getFileStream(id) {
      const all = tg.files.get(id) || bad('wrong file_id');
      return { body: (async function* parts() { for (let i = 0; i < all.length; i += 65536) yield all.slice(i, i + 65536); }()) };
    },
    sendPoll(p) {
      if (p.question.length > 300 || p.options.length < 2 || p.options.some((o) => o.text.length > 100) || p.explanation.length > 200) bad('POLL_INVALID');
      if (!Array.isArray(p.correct_option_ids)) bad('quiz needs correct_option_ids');
      checkMarkup(p.reply_markup);
      return deliver(p, { poll: p, reply_markup: p.reply_markup });
    },
    editMessageText: (p) => change(p, 'text'),
    editMessageCaption: (p) => change(p, 'caption'),
    editMessageMedia(p) {
      const m = chats.get(p.chat_id)?.messages.get(p.message_id) || bad('message to edit not found');
      m.photo = [{ file_id: p.media.media }];
      m.caption = ''; m.html = ''; m.reply_markup = undefined;
      onChange();
      return m;
    },
    editEphemeralMessageText(p) {
      const m = hidden.get(`${p.chat_id}:${p.ephemeral_message_id}`) || bad('message not found');
      Object.assign(m, body(p), { reply_markup: p.reply_markup });
      onChange();
      return true;
    },
    deleteMessage(p) {
      const c = chats.get(p.chat_id);
      const m = c?.messages.get(p.message_id) || bad('message to delete not found');
      if (now() - m.date > 48 * 3600) bad("message can't be deleted");
      c.messages.delete(p.message_id);
      onChange();
      return true;
    },
    createForumTopic(p) {
      const c = chats.get(p.chat_id) || bad('chat not found');
      if (!c.chat?.is_forum && !c.is_forum) bad('the chat is not a forum');
      if (!p.name || p.name.length > 128) bad('TOPIC_TITLE_INVALID');
      return { message_thread_id: (nextTopic += 1), name: p.name };
    },
    pinChatMessage(p) {
      const m = chats.get(p.chat_id)?.messages.get(p.message_id) || bad('message to pin not found');
      m.pinned = true;
      return true;
    },
    answerCallbackQuery(p) {
      if (!fresh.has(p.callback_query_id)) bad('query is too old');
      if ((p.text || '').length > 200) bad('MESSAGE_TOO_LONG');
      if (/<|&amp;/.test(p.text || '')) bad('markup in a pop-up');
      tg.toasts.push(p);
      onChange();
      return true;
    },
    getChatAdministrators: (p) => [...(chats.get(p.chat_id) || bad('chat not found')).admins].map((id) => ({ user: { id } })),
    getChatMember(p) {
      const c = chats.get(p.chat_id) || bad('chat not found');
      return { status: c.members.has(p.user_id) ? 'member' : 'left' };
    },
    setMyName: () => true,
    setMyDescription: (p) => p.description.length <= 512 || bad('too long'),
    setMyShortDescription: (p) => p.short_description.length <= 120 || bad('too long'),
    setChatMenuButton(p) {
      if (p.menu_button.type === 'web_app' && !(p.menu_button.text && /^https:\/\//.test(p.menu_button.web_app?.url))) bad('BUTTON_URL_INVALID');
      return true;
    },
    setMyCommands(p) {
      if (p.commands.length > 100) bad('too many commands');
      for (const c of p.commands) if (!/^[a-z0-9_]{1,32}$/.test(c.command) || !c.description || c.description.length > 256) bad('BOT_COMMAND_INVALID');
      return true;
    },
  };

  tg.api = new Proxy({}, {
    get: (_, name) => async (p = {}) => {
      calls.push([name, p]);
      if (!methods[name]) throw new Error(`the bot called ${name}, which the stand-in doesn't know`);
      const down = tg.fail.has(name) ? name : name === 'sendRichMessage' ? 'sendMessage' : name; // no sending at all
      if (tg.fail.has(down)) { const f = tg.fail.get(down); if (typeof f === 'string') bad(f); throw Object.assign(new BotApiError(f.code, f.description), { parameters: f.parameters }); }
      return methods[name](p);
    },
  });
  return tg;
}

/** The lasting store: same rules for keys, sizes and values as Telegram's. */
export function makeKv() {
  const m = new Map();
  const key = (k) => { if (!/^[\w.:/-]{1,128}$/.test(k)) throw new Error('bad kv key'); return k; };
  const text = (v) => { const s = JSON.stringify(v); if (v === null || v === undefined) throw new TypeError('kv: nothing to store'); if (bytes(s) > 65536) throw new Error('kv: value too big'); return s; };
  const read = (k) => (m.has(key(k)) ? JSON.parse(m.get(k)) : null);
  const kv = {
    down: false, size: () => m.size, keys: () => [...m.keys()],
    get: async (k) => read(k),
    getMany: async (ks) => { if (ks.length > 100) throw new Error('kv: too many keys'); return ks.map(read); },
    set: async (k, v) => { m.set(key(k), text(v)); return true; },
    delete: async (k) => m.delete(key(k)),
    async compareAndSwap(k, was, v) {
      const now = m.has(key(k)) ? m.get(k) : null;
      if ((was === null ? null : JSON.stringify(was)) !== now) return { ok: false, value: read(k) };
      m.set(k, text(v));
      return { ok: true, value: v };
    },
  };
  return new Proxy(kv, { get: (o, name) => (o.down && typeof o[name] === 'function' && !['size', 'keys'].includes(name) ? async () => { throw new Error('KvError'); } : o[name]) });
}

export function makeCache(now) {
  const m = new Map();
  const live = (k) => { const v = m.get(k); if (v && v.until > now()) return v; m.delete(k); return null; };
  return {
    clear: () => m.clear(),
    async get(k) { return live(k)?.value ?? null; },
    async set(k, value, { ttl = 1e9 } = {}) { m.set(k, { value: JSON.parse(JSON.stringify(value)), until: now() + ttl }); return true; },
    async incr(k, d = 1, { ttl = 1e9 } = {}) {
      if (!/^[\w.:/-]{1,128}$/.test(k)) throw new Error('bad cache key');
      const v = live(k) || { value: 0, until: now() + ttl };
      v.value += d; m.set(k, v); return v.value;
    },
  };
}
