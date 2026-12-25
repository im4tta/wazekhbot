// "My Waze", the private helper for one editor.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TASKS, STEPS, COACH_TEXTS } from '../tgcloud/lib/coach.js';
import { CARDS } from '../tgcloud/lib/cards.js';
import { world, dara, sophea, LINK } from './support/world.mjs';

const datas = (m) => (m.reply_markup?.inline_keyboard || []).flat().map((b) => b.callback_data).filter(Boolean);
async function mine() {
  const w = await world();
  await w.bot.store.setSetting('preview', String(dara.id));
  return w;
}

test('both languages say the same things, tasks point to real cards, links are official', () => {
  assert.deepEqual(Object.keys(COACH_TEXTS.km), Object.keys(COACH_TEXTS.en));
  for (const t of TASKS) {
    assert.ok(t.km && t.en && (t.card || t.url || t.open));
    if (t.card) assert.ok(CARDS.some((c) => c.key === t.card), t.card);
  }
  for (const x of [...TASKS, ...STEPS]) if (x.url) assert.match(x.url, /^https:\/\/(www\.waze\.com|support\.google\.com\/waze|skillshop\.exceedlms\.com)\//);
});

test('only chosen people see it', async () => {
  const w = await mine();
  await w.dm(sophea, '/menu');
  assert.ok(!datas(w.last(sophea.id)).includes('y'));
  const before = w.tg.chats.get(sophea.id).messages.size;
  await w.bot.onCallback(w.tg.press(w.last(sophea.id), sophea, 'y'));
  assert.equal(w.tg.chats.get(sophea.id).messages.size, before);
  await w.dm(sophea, '1250');
  assert.equal(await w.bot.store.getSetting(`me:${sophea.id}`), null);
  await w.hidden(dara, '/menu');
  assert.ok(!datas(w.lastHidden()).includes('y'), 'not in the group');
});

test('edits, goal, task and steps, in both languages', async () => {
  const w = await mine();
  const tap = async (d) => { await w.press(w.last(dara.id), dara, `^${d}$`); return w.last(dara.id); };
  await w.dm(dara, '/lang en');
  await tap('y');
  await tap('y:count');
  await w.dm(dara, '2,900');
  assert.match(w.last(dara.id).text, /To level 3?2/);
  assert.match(w.last(dara.id).text, /100 to go/);
  await tap('y:goal'); await tap('y:goal:50');
  await w.dm(dara, '៣០២០');
  assert.match(w.last(dara.id).text, /enough edits for level 2/);
  assert.match(w.last(dara.id).text, /120 \/ 50/);
  const first = (await tap('y:task')).text;
  assert.notEqual((await tap('y:other')).text, first);
  assert.match((await tap('y:done')).text, /Well done/);
  assert.ok(!datas(w.last(dara.id)).includes('y:done'));
  await tap('y'); await tap('y:steps'); await tap('y:steps:hello'); await tap('y');
  assert.match(w.last(dara.id).text, /1 \/ 6/);
  await w.dm(dara, '/lang km');
  for (const d of ['y', 'y:count', 'y', 'y:goal', 'y', 'y:steps', 'y', 'y:task']) await tap(d);
  w.later(7 * 86400);
  await tap('y');
  assert.match(w.last(dara.id).text, /0 \/ 50/, 'a new week starts at zero');
  // A link is still a report.
  await w.dm(dara, LINK);
  assert.ok(datas(w.last(dara.id)).some((d) => /^f:/.test(d)));
});

test('the reminder comes only when asked for and not after the task is done; /forget removes it all', async () => {
  const w = await mine();
  const size = () => w.tg.chats.get(dara.id).messages.size;
  await w.dm(dara, '/menu');
  await w.press(w.last(dara.id), dara, '^y$');
  let n = size();
  await w.bot.remind();
  assert.equal(size(), n);
  await w.press(w.last(dara.id), dara, '^y:remind$');
  await w.bot.remind();
  assert.equal(size(), n + 1);
  await w.press(w.last(dara.id), dara, '^y:done$');
  await w.bot.remind();
  assert.equal(size(), n + 1);
  w.later(86400);
  await w.bot.remind();
  assert.equal(size(), n + 2);
  await w.bot.store.forget(dara.id);
  assert.equal(await w.bot.store.getSetting(`me:${dara.id}`), null);
  await w.bot.remind();
  assert.equal(size(), n + 2);
});
