// Without its database the bot can't do anything, and used to stay silent.
// This tells the person instead. It must not touch the database itself, apart
// from one question that shows whether it answers.
import { config } from './config.js';

export const DOWN = {
  text: '⚠️ <b>មូលដ្ឋានទិន្នន័យរបស់ Bot មិនដំណើរការបណ្ដោះអាសន្ន</b>\nម៉ឺនុយ និង Waze របស់ខ្ញុំ មិនទាន់ប្រើបានទេ។ សារចុងក្រោយរបស់អ្នកមិនត្រូវបានរក្សាទុកទេ។ សូមសាកល្បងម្ដងទៀតនៅពេលក្រោយ។\n\n⚠️ <b>The bot’s database is down for now</b>\nThe menu and My Waze don’t work yet. Your last message was not saved. Please try again later.',
  notes: '\n\n📍 កំណត់ត្រាទីវាល នៅតែប្រើបាន៖ ផ្ញើទីតាំងមក។\n📍 Field notes still work: send me a location.',
  tap: '⚠️ មូលដ្ឋានទិន្នន័យមិនដំណើរការ។ សូមសាកម្ដងទៀតនៅពេលក្រោយ។\n\nThe database is down. Please try again later.',
  lessons: '📚 មេរៀន / Lessons',
};
const QUIET = 600; // seconds before the same person is told again

export function tellWhenDown(bot, { db, api, cache = null, notes = null, log = () => {} }) {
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

  // Field notes don't need the database, so they come first. If their own store
  // fails, the message goes on to the rest of the bot.
  const mine = async (m) => notes && m.chat?.type === 'private' && m.from && !m.from.is_bot && (await softly(() => notes.early(m)));

  return {
    ...bot,
    onMessage: guard(async (m) => {
      if (await mine(m)) return null;
      return bot.onMessage(m);
    }, async (m) => {
      if (m.chat?.type !== 'private' || !m.from) return; // never in a group
      if (notes && (await softly(() => notes.whenDown(m)))) return;
      const told = cache && (await softly(() => cache.incr(`down:${m.from.id}`, 1, { ttl: QUIET })));
      if (told > 1) return;
      await api.sendMessage({ chat_id: m.chat.id, text: DOWN.text + (notes ? DOWN.notes : ''), parse_mode: 'HTML', reply_markup: { inline_keyboard: [...(notes ? [[notes.button('km')]] : []), ...(config.learnUrl ? [[{ text: DOWN.lessons, web_app: { url: config.learnUrl } }]] : [])] } });
    }),
    onCallback: guard(async (q) => {
      if (notes && q.message?.chat?.type === 'private') {
        if (/^n(:|$)/.test(q.data || '')) return notes.tap(q);
        await softly(() => notes.leave(q.from.id));
      }
      return bot.onCallback(q);
    }, (q) => api.answerCallbackQuery({ callback_query_id: q.id, text: DOWN.tap, show_alert: true })),
  };
}
