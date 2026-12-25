// One group with topics, an admin, two members and a stranger, for the tests.
import assert from 'node:assert/strict';
import { createBot } from '../../tgcloud/lib/bot.js';
import { makeDb } from './db.mjs';
import { makeTelegram, makeCache } from './telegram.mjs';

export const GROUP = -1001234567890;
export const REPORTS = 11, HELP = 12, TIPS = 13;
export const user = (id, first_name) => ({ id, first_name, is_bot: false });
export const admin = user(1, 'Admin'), dara = user(2, 'Dara'), sophea = user(3, 'Sophea'), stranger = user(9, 'Stranger');
export const LINK = 'https://www.waze.com/en-US/editor?env=row&lat=13.36330&lon=103.85640&s=20489175039&zoomLevel=18&segments=123456';

export async function world({ connect = true } = {}) {
  let t = 1798000000; // 2026-12-23
  const now = () => t;
  const db = makeDb();
  const tg = makeTelegram({ now });
  const cache = makeCache(now);
  const logs = [];
  const queue = []; // tasks the bot started for later
  const bot = createBot({ db, api: tg.api, now, cache, makeFile: (data, name) => ({ data, name }), later: (task, input, seconds) => { queue.push([task, input, seconds]); }, log: (x) => logs.push(x) });
  tg.addChat({ id: GROUP, type: 'supergroup', title: 'Waze Cambodia', is_forum: true }, { members: [admin, dara, sophea], admins: [admin.id] });
  for (const u of [admin, dara, sophea, stranger]) tg.addChat({ id: u.id, type: 'private', first_name: u.first_name });
  const w = {
    db, tg, bot, cache, logs, queue, now, later: (s) => { t += s; },
    inTopic: (from, topic, extra) => bot.onMessage(tg.message(GROUP, from, { ...(topic ? { message_thread_id: topic, is_topic_message: true } : {}), ...extra })),
    hidden: (from, text, extra) => bot.onMessage(tg.hiddenCommand(GROUP, from, { text, ...extra })),
    dm: (from, extra) => bot.onMessage(tg.message(from.id, from, typeof extra === 'string' ? { text: extra } : extra)),
    press: async (m, from, data) => {
      const datas = (m.reply_markup?.inline_keyboard || []).flat().map((b) => b.callback_data).filter(Boolean);
      const d = datas.find((x) => x === data) || datas.find((x) => new RegExp(data).test(x));
      assert.ok(d, `no button ${data} in ${JSON.stringify(datas)}`);
      const before = tg.toasts.length;
      await bot.onCallback(tg.press(m, from, d));
      assert.equal(tg.toasts.length, before + 1, 'every tap gets exactly one answer');
      return tg.toasts.at(-1);
    },
    last: (chat) => [...tg.chats.get(chat).messages.values()].filter((m) => m.from.id === tg.me.id).at(-1),
    lastHidden: () => [...tg.hidden.values()].at(-1),
    req: (id) => db.get('SELECT * FROM requests WHERE id = :id', { ':id': id }),
    cardOf: async (id) => { const r = await w.req(id); return tg.chats.get(GROUP).messages.get(r.message_id); },
  };
  if (connect) {
    await w.inTopic(admin, REPORTS, { text: '/setup reports' });
    await w.inTopic(admin, HELP, { text: '/setup help' });
    await w.inTopic(admin, TIPS, { text: '/setup tips' });
  }
  return w;
}

/** Member reports a place in private and picks a type. Returns the request. */
export async function report(w, from = dara, text = LINK, type = 'missing') {
  await w.dm(from, text);
  await w.press(w.last(from.id), from, `^f:\\d+:${type}$`);
  return w.db.get('SELECT * FROM requests ORDER BY id DESC LIMIT 1', {});
}
