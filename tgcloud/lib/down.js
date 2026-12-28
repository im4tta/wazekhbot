// Without its database the bot can't do anything, and used to stay silent.
// This tells the person instead. It must not touch the database itself, apart
// from one question that shows whether it answers.
import { config } from './config.js';

export const DOWN = {
  text: '⚠️ <b>មូលដ្ឋានទិន្នន័យរបស់ Bot មិនដំណើរការបណ្ដោះអាសន្ន</b>\nខ្ញុំមិនអាចអាន ឬរក្សាទុកអ្វីបានទេ។ សារចុងក្រោយរបស់អ្នកមិនត្រូវបានរក្សាទុកទេ។ សូមសាកល្បងម្ដងទៀតនៅពេលក្រោយ។\n\n⚠️ <b>The bot’s database is down for now</b>\nI can’t read or save anything. Your last message was not saved. Please try again later.',
  tap: '⚠️ មូលដ្ឋានទិន្នន័យមិនដំណើរការ។ សូមសាកម្ដងទៀតនៅពេលក្រោយ។\n\nThe database is down. Please try again later.',
  lessons: '📚 មេរៀន / Lessons',
};
const QUIET = 600; // seconds before the same person is told again

export function tellWhenDown(bot, { db, api, cache = null, log = () => {} }) {
  const isDown = async () => { try { await db.get('SELECT 1 AS ok', {}); return false; } catch { return true; } };
  const softly = async (fn) => { try { return await fn(); } catch (e) { log(e?.description || e?.message || String(e)); return null; } };

  const guard = (run, tell) => async (x) => {
    try { return await run(x); } catch (e) {
      if (!(await isDown())) throw e; // some other mistake: keep it visible
      log(`database down: ${e?.message || e}`);
      await softly(() => tell(x));
      return null;
    }
  };

  return {
    ...bot,
    onMessage: guard((m) => bot.onMessage(m), async (m) => {
      if (m.chat?.type !== 'private' || !m.from) return; // never in a group
      const told = cache && (await softly(() => cache.incr(`down:${m.from.id}`, 1, { ttl: QUIET })));
      if (told > 1) return;
      await api.sendMessage({ chat_id: m.chat.id, text: DOWN.text, parse_mode: 'HTML', ...(config.learnUrl ? { reply_markup: { inline_keyboard: [[{ text: DOWN.lessons, web_app: { url: config.learnUrl } }]] } } : {}) });
    }),
    onCallback: guard((q) => bot.onCallback(q), (q) => api.answerCallbackQuery({ callback_query_id: q.id, text: DOWN.tap, show_alert: true })),
  };
}
