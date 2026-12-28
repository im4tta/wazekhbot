// Two copies of the bot side by side: one for the real group, one for the
// group where admins try things out. The test copy has its own tables
// (test_...), so nothing done there shows up in the real group. Only the
// language a member picked is shared.
//
// Which copy answers:
// - in a group: the test copy in the test group, the real one everywhere else;
// - a button: the copy that made it. Buttons of the test copy start with "~";
// - typed text in a private chat: the copy whose screen the person used last.
import { createBot } from './bot.js';

const TABLES = ['settings', 'drafts', 'requests', 'posts', 'cards', 'questions', 'counters'];
const IN_SQL = new RegExp(`\\b(FROM|INTO|UPDATE)\\s+(${TABLES.join('|')})\\b`, 'g');
const TEST_HOURS = 24; // after this, private text goes to the real group again

export const testSql = (sql) => sql.replace(IN_SQL, '$1 test_$2');

export function createBots({ db, cache = null, later = null, notes = null, now = () => Math.floor(Date.now() / 1000), ...rest }) {
  const testDb = Object.fromEntries(['run', 'all', 'get'].map((k) => [k, (sql, p) => db[k](testSql(sql), p)]));
  const testCache = cache && {
    get: (k) => cache.get(`test:${k}`),
    set: (k, v, o) => cache.set(`test:${k}`, v, o),
    incr: (k, n, o) => cache.incr(`test:${k}`, n, o),
  };
  const testLater = later && ((task, input, seconds) => later(task, { ...input, test: true }, seconds));

  const groups = {
    async test() { return Number(await live.store.getSetting('test_chat')) || null; },
    /** Makes a group the test group. If it was the real one, its data goes along. */
    async make(chatId) {
      for (const t of TABLES) await db.run(`DELETE FROM test_${t}`, {});
      if ((await live.store.home()).chat === chatId) {
        for (const t of TABLES) {
          for (const row of await db.all(`SELECT * FROM ${t}`, {})) {
            const cols = Object.keys(row);
            await db.run(`INSERT INTO test_${t} (${cols.join(', ')}) VALUES (${cols.map((_, i) => `:v${i}`).join(', ')})`, Object.fromEntries(cols.map((c, i) => [`:v${i}`, row[c]])));
          }
          // Changed help cards stay for the real group too.
          if (t !== 'cards') await db.run(`DELETE FROM ${t}`, {});
        }
      }
      await live.store.setSetting('test_chat', chatId);
    },
    async drop() { await live.store.setSetting('test_chat', null); },
  };

  const live = createBot({ ...rest, db, cache, later, now, groups, notes });
  const test = createBot({ ...rest, db: testDb, cache: testCache, later: testLater, now, groups, testing: true });

  const modeKey = (userId) => `testing:${userId}`;
  const setMode = (userId, on) => live.store.setSetting(modeKey(userId), on ? now() + TEST_HOURS * 3600 : null);
  async function inTestMode(userId) {
    const until = Number(await live.store.getSetting(modeKey(userId)));
    if (!until) return false;
    if (until > now() && (await groups.test())) return true;
    await setMode(userId, false);
    return false;
  }

  return {
    live,
    test,
    groups,
    async onMessage(m) {
      if (m.chat.type !== 'private') {
        if (m.chat.id !== (await groups.test())) {
          // Not connected yet: keep the group's ID (nothing else), so it can be connected without /setup.
          if (m.chat.type === 'supergroup' && !(await live.store.home()).chat) await live.store.setSetting('seen_group', m.chat.id);
          return live.onMessage(m);
        }
        const result = await test.onMessage(m);
        if (m.migrate_to_chat_id) await live.store.setSetting('test_chat', m.migrate_to_chat_id);
        return result;
      }
      // Links in the test group open the private chat with "test_".
      const start = /^\/start(?:@\w+)?(?:\s+(test_)?(\S*))?\s*$/i.exec(m.text || '');
      if (start) {
        const on = Boolean(start[1] && (await groups.test()));
        await setMode(m.from.id, on);
        return (on ? test : live).onMessage(start[1] ? { ...m, text: `/start ${start[2]}`.trim() } : m);
      }
      return ((await inTestMode(m.from.id)) ? test : live).onMessage(m);
    },
    async onCallback(q) {
      const tagged = q.data?.startsWith('~');
      const chat = q.message?.chat;
      const testChat = await groups.test();
      const isPrivate = chat?.type === 'private';
      const useTest = Boolean(testChat) && (isPrivate ? tagged : chat?.id === testChat);
      const data = tagged ? q.data.slice(1) : q.data;
      if (isPrivate) await setMode(q.from.id, useTest);
      const result = await (useTest ? test : live).onCallback({ ...q, data });
      if (data === 'g') { // "Delete my data" means all of it
        await notes?.forget(q.from.id);
        const other = useTest ? live : test;
        await other.store.forget(q.from.id);
        await setMode(q.from.id, false);
        await other.cleanup();
      }
      return result;
    },
    // Nobody needs timed posts in the test group.
    weekly: () => live.weekly(),
    tip: () => live.tip(),
    remind: () => live.remind(),
    install: () => live.install(),
    cleanup: (input = {}) => (input.test ? test : live).cleanup(input),
    async nightly(input = {}) {
      if (input.test) return test.nightly(input);
      if (!input.round) {
        await db.run("DELETE FROM settings WHERE key LIKE 'testing:%' AND CAST(value AS INTEGER) < :t", { ':t': now() });
        if (later) await later('nightly', { test: true }, 20);
        else await test.nightly();
      }
      return live.nightly(input);
    },
  };
}
