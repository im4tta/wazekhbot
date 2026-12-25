// "My Waze": a private screen that helps one editor do a little every day and
// take part in Waze's own community. The editing, the forum and the courses
// all stay on Waze; this only reminds and links. Edit counts are typed in by
// the member, nothing is read from Waze.
//
// Only people listed in the setting 'preview' (Telegram IDs, comma-separated;
// or 'all') see it.
import { h, p, facts, foot } from './rich.js';

const DISCUSS = 'https://www.waze.com/discuss/t/';
export const EDITOR = 'https://www.waze.com/editor?env=row';
// Waze Help, "View your map editor level". Levels 2 and 3 come by themselves.
const LEVELS = [[2, 3000], [3, 25000], [4, 100000], [5, 250000], [6, 500000]];
export const GOALS = [50, 100, 250, 500];

/** Steps into the official community. Keys are stored, so don't rename them. */
export const STEPS = [
  { key: 'hello', km: 'សួស្ដីក្នុងវេទិកា Waze កម្ពុជា', en: 'Say hello on the Waze Cambodia forum', url: `${DISCUSS}cambodia-wazers-welcome/48494` },
  { key: 'names', km: 'អានវិធីដាក់ឈ្មោះផ្លូវនៅកម្ពុជា', en: 'Read the naming advice for Cambodia', url: `${DISCUSS}rules-and-best-practices-for-name-of-road-and-place-in-waze-cambodia/414217` },
  { key: 'avoid', km: 'អានអំពីការកែដែលគួរជៀសវាង', en: 'Read “Edits to avoid”', url: `${DISCUSS}edits-to-avoid/377957` },
  { key: 'course', km: 'រៀនវគ្គផ្លូវការរបស់ Waze', en: 'Take an official Waze course', url: 'https://skillshop.exceedlms.com/student/catalog/list?category_ids=10277-waze-communities' },
  { key: 'forum', km: 'តាមដានវេទិកាកម្ពុជា', en: 'Follow the Cambodia forum', url: 'https://www.waze.com/discuss/c/editors/cambodia/4161' },
  { key: 'levels', km: 'មើលរបៀបឡើងកម្រិត', en: 'See how levels work', url: 'https://support.google.com/waze/answer/6264191' },
];

/** One small job a day. card: a help card that shows how. */
export const TASKS = [
  { card: 'connect', km: 'រកផ្លូវ 3 ដែលមិនភ្ជាប់គ្នានៅជិតផ្ទះអ្នក ហើយភ្ជាប់វា។', en: 'Find 3 roads near your home that aren’t joined, and join them.' },
  { card: 'none', km: 'រកផ្លូវ 10 ដែលគ្មានឈ្មោះ។ បើមិនស្គាល់ឈ្មោះ សូមដាក់ Street → None។', en: 'Find 10 roads without a name. If you don’t know the name, set Street to None.' },
  { url: 'https://www.waze.com/discuss/c/editors/cambodia/4161', km: 'បើកវេទិកា Waze កម្ពុជា អានប្រធានបទមួយ ហើយឆ្លើយ ឬសួរអ្វីមួយ។', en: 'Open the Waze Cambodia forum, read one topic, and reply or ask something.' },
  { card: 'draw', km: 'គូរផ្លូវ 5 ដែលខ្វះ នៅកន្លែងដែលអ្នកស្គាល់ ឬធ្លាប់បើកបរ។', en: 'Draw 5 missing roads in a place you know or have driven.' },
  { card: 'direction', km: 'ពិនិត្យទិសដៅផ្លូវ 5 នៅកន្លែងដែលអ្នកធ្វើដំណើររាល់ថ្ងៃ។', en: 'Check the direction of 5 roads you use every day.' },
  { open: true, km: 'ទទួលសំណើមួយពីក្រុម ហើយកែវាឱ្យរួច។', en: 'Take one open request from the group and finish it.' },
  { card: 'speed', km: 'ដាក់ល្បឿនកំណត់លើផ្លូវ 3 ដែលអ្នកបានឃើញស្លាកដោយផ្ទាល់។', en: 'Add the speed limit on 3 roads where you have seen the sign yourself.' },
  { card: 'shape', km: 'កែរូបរាងផ្លូវ 5 ឱ្យត្រូវនឹងរូបភាពផ្កាយរណប។', en: 'Fix the shape of 5 roads so they follow the satellite picture.' },
  { url: 'https://skillshop.exceedlms.com/student/catalog/list?category_ids=10277-waze-communities', km: 'រៀនមេរៀនមួយក្នុងវគ្គផ្លូវការរបស់ Waze។', en: 'Do one lesson of an official Waze course.' },
  { card: 'names', km: 'ពិនិត្យឈ្មោះផ្លូវ 5៖ ឈ្មោះពេញ គ្មានអក្សរកាត់ និងមិនលាយភាសា។', en: 'Check 5 road names: written in full, no short forms, languages not mixed.' },
  { card: 'driving', km: 'បើក Waze ពេលធ្វើដំណើរថ្ងៃនេះ ហើយកត់កន្លែងខុសមួយ ដើម្បីកែពេលក្រោយ។', en: 'Keep Waze open on today’s trip and note one mistake to fix later.' },
  { url: `${DISCUSS}edits-to-avoid/377957`, km: 'អាន “Edits to avoid” រួចពិនិត្យការកែចុងក្រោយរបស់អ្នក។', en: 'Read “Edits to avoid”, then look over your last edits.' },
];

const X = {
  km: {
    title: '🌱 Waze របស់ខ្ញុំ', task: '🎯 កិច្ចការថ្ងៃនេះ', count: '✏️ ដាក់ចំនួន edits', goal: '📅 គោលដៅ', steps: '🌍 Waze ផ្លូវការ', editor: '🗺 បើក Map Editor',
    remindOn: '⏰ រំលឹករាល់ថ្ងៃ ម៉ោង 7 យប់', remindOff: '🔕 បិទការរំលឹក', done: '✅ ធ្វើរួចហើយ', other: '🔀 កិច្ចការផ្សេង', how: '📖 របៀបធ្វើ', open: '🔗 បើក', requests: '📋 សំណើដែលនៅបើក',
    edits: 'Edits សរុប', unknown: 'មិនទាន់ដាក់', next: (n) => `ដល់កម្រិត ${n}`, left: (n) => `នៅសល់ ${n}`, auto: 'ឡើងដោយស្វ័យប្រវត្តិ', approve: 'ត្រូវមានការអនុម័តពី Waze', week: 'សប្ដាហ៍នេះ', tasks: 'កិច្ចការរួចសប្ដាហ៍នេះ', joined: 'ជំហាន Waze ផ្លូវការ',
    note: 'គុណភាពសំខាន់ជាងចំនួន។ ការកែទាំងអស់ធ្វើក្នុង Waze Map Editor។',
    askCount: 'ផ្ញើចំនួន edits របស់អ្នកមកខ្ញុំ ឧទាហរណ៍ <b>1250</b>។ អ្នកឃើញវាក្នុង Waze Map Editor ក្រោមឈ្មោះរបស់អ្នក។ ខ្ញុំមិនអានពី Waze ទេ។',
    saved: (n) => `✅ បានរក្សាទុក៖ ${n} edits`, up: (n) => `🎉 អ្នកមាន edits គ្រប់សម្រាប់កម្រិត ${n} ហើយ!`,
    askGoal: 'ចង់កែប៉ុន្មានក្នុងមួយសប្ដាហ៍?', stepsText: 'ចុចតំណដើម្បីបើក។ ចុច ⬜ ពេលធ្វើរួច។', well: '👏 ល្អណាស់! ជួបគ្នាថ្ងៃស្អែក។', already: 'ធ្វើរួចហើយថ្ងៃនេះ', remindSet: 'ខ្ញុំនឹងរំលឹករាល់ថ្ងៃ ម៉ោង 7 យប់។', remindGone: 'បិទការរំលឹកហើយ។',
  },
  en: {
    title: '🌱 My Waze', task: '🎯 Today’s task', count: '✏️ Enter my edits', goal: '📅 Goal', steps: '🌍 Official Waze', editor: '🗺 Open Map Editor',
    remindOn: '⏰ Remind me daily at 7 PM', remindOff: '🔕 Stop reminding me', done: '✅ Done', other: '🔀 Another task', how: '📖 How to do it', open: '🔗 Open', requests: '📋 Open requests',
    edits: 'Total edits', unknown: 'not entered yet', next: (n) => `To level ${n}`, left: (n) => `${n} to go`, auto: 'comes by itself', approve: 'needs Waze’s approval', week: 'This week', tasks: 'Tasks done this week', joined: 'Official Waze steps',
    note: 'Good edits matter more than many. All editing happens in Waze Map Editor.',
    askCount: 'Send me your number of edits, for example <b>1250</b>. You see it in Waze Map Editor under your name. I don’t read it from Waze.',
    saved: (n) => `✅ Saved: ${n} edits`, up: (n) => `🎉 You have enough edits for level ${n}!`,
    askGoal: 'How many edits a week would you like to make?', stepsText: 'Tap a link to open it. Tap ⬜ when you have done it.', well: '👏 Well done! See you tomorrow.', already: 'Already done today', remindSet: 'I’ll remind you every day at 7 PM.', remindGone: 'Reminders are off.',
  },
};
export const COACH_TEXTS = X;

const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const bar = (part) => { const n = Math.max(0, Math.min(10, Math.floor(part * 10))); return '▰'.repeat(n) + '▱'.repeat(10 - n); };

export function makeCoach({ store, now, utcOffsetHours, say, toast, btn, link, latinDigits }) {
  const today = () => Math.floor((now() + utcOffsetHours * 3600) / 86400);
  const weekOf = (d) => Math.floor((d + 3) / 7); // weeks start on Monday
  const key = (userId) => `me:${userId}`;

  async function allowed(userId) {
    const list = (await store.getSetting('preview')) || '';
    return list === 'all' || list.split(',').includes(String(userId));
  }

  async function load(userId) {
    const me = { edits: null, base: null, goal: 100, remind: false, steps: [], week: 0, done: 0, doneDay: 0, skip: 0, skipDay: 0, ...JSON.parse((await store.getSetting(key(userId))) || '{}') };
    if (me.week !== weekOf(today())) Object.assign(me, { week: weekOf(today()), base: me.edits, done: 0 });
    return me;
  }
  const save = (userId, me) => store.setSetting(key(userId), JSON.stringify(me));

  const taskOf = (me) => TASKS[(today() + (me.skipDay === today() ? me.skip : 0)) % TASKS.length];

  function taskRows(me, x, L) {
    const t = taskOf(me);
    return [
      [t.card ? btn(x.how, `c:${t.card}`) : null, t.url ? link(x.open, t.url) : null, t.open ? btn(x.requests, 'o') : null, t.url ? null : link(x.editor, EDITOR)],
      me.doneDay === today() ? [] : [btn(x.done, 'y:done'), btn(x.other, 'y:other')],
      [btn(x.title, 'y')],
    ];
  }
  const taskText = (me, L) => h(X[L].task) + p(taskOf(me)[L]) + (me.doneDay === today() ? p(X[L].well) : '');

  async function screen(ctx, me, lead = '') {
    const x = X[ctx.L];
    const next = me.edits === null ? null : LEVELS.find(([, n]) => me.edits < n);
    const gained = me.edits === null ? 0 : Math.max(0, me.edits - me.base);
    return say(ctx, h(x.title) + (lead ? p(lead) : '') + facts([
      [x.edits, me.edits === null ? x.unknown : num(me.edits)],
      next ? [x.next(next[0]), `${bar(me.edits / next[1])}<br>${x.left(num(next[1] - me.edits))} · ${next[0] <= 3 ? x.auto : x.approve}`] : null,
      [x.week, `${num(gained)} / ${num(me.goal)}${gained >= me.goal ? ' 🎉' : ''}`],
      [x.tasks, String(me.done)],
      [x.joined, `${STEPS.filter((s) => me.steps.includes(s.key)).length} / ${STEPS.length}`],
    ]) + foot(x.note), [
      [btn(x.task, 'y:task'), btn(x.count, 'y:count')],
      [btn(x.steps, 'y:steps'), btn(x.goal, 'y:goal')],
      [link(x.editor, EDITOR)],
      [btn(me.remind ? x.remindOff : x.remindOn, 'y:remind')],
    ]);
  }

  async function tap(ctx, what, extra) {
    if (!ctx.isPrivate || !(await allowed(ctx.userId))) return null;
    const x = X[ctx.L];
    const me = await load(ctx.userId);
    const inside = { ...ctx, back: 'y' };
    switch (what) {
      case undefined: return screen(ctx, me);
      case 'count': return say(inside, p(x.askCount));
      case 'goal':
        if (!GOALS.includes(Number(extra))) return say(inside, p(x.askGoal), [GOALS.map((n) => btn(String(n), `y:goal:${n}`))]);
        me.goal = Number(extra);
        break;
      case 'remind':
        me.remind = !me.remind;
        await toast(ctx, me.remind ? x.remindSet : x.remindGone);
        break;
      case 'task': return say(ctx, taskText(me, ctx.L), taskRows(me, x, ctx.L));
      case 'other':
        me.skip = (me.skipDay === today() ? me.skip : 0) + 1;
        me.skipDay = today();
        await save(ctx.userId, me);
        return say(ctx, taskText(me, ctx.L), taskRows(me, x, ctx.L));
      case 'done':
        if (me.doneDay === today()) return toast(ctx, x.already);
        me.doneDay = today();
        me.done += 1;
        await save(ctx.userId, me);
        return say(ctx, taskText(me, ctx.L), taskRows(me, x, ctx.L));
      case 'steps':
        if (STEPS.some((s) => s.key === extra)) {
          me.steps = me.steps.includes(extra) ? me.steps.filter((k) => k !== extra) : [...me.steps, extra];
          await save(ctx.userId, me);
        }
        return say(inside, h(x.steps) + p(x.stepsText), STEPS.map((s) => [link(s[ctx.L], s.url), btn(me.steps.includes(s.key) ? '✅' : '⬜', `y:steps:${s.key}`)]));
      default: return null;
    }
    await save(ctx.userId, me);
    return screen(ctx, me);
  }

  /** A message that is only a number is this person's edit count. Returns null when it isn't for us. */
  async function typed(ctx, text) {
    const digits = latinDigits(text.trim()).replace(/[,\s]/g, '');
    if (!/^\d{1,7}$/.test(digits) || !(await allowed(ctx.userId))) return null;
    const x = X[ctx.L];
    const me = await load(ctx.userId);
    const before = me.edits;
    me.edits = Number(digits);
    // The first number is the start of the count; a smaller one corrects it.
    if (me.base === null || me.edits < me.base) me.base = me.edits;
    await save(ctx.userId, me);
    const level = before === null ? null : LEVELS.filter(([, n]) => before < n && me.edits >= n).at(-1);
    return screen(ctx, me, x.saved(num(me.edits)) + (level ? `<br>${x.up(level[0])}` : ''));
  }

  /** Everyone who wants today's reminder and hasn't done the task. */
  async function reminders() {
    const out = [];
    for (const row of await store.settingsLike('me:')) {
      const userId = Number(row.key.slice(3));
      if (!JSON.parse(row.value).remind || !(await allowed(userId))) continue;
      const me = await load(userId);
      if (me.doneDay === today()) continue;
      out.push({ userId, build: (L) => [taskText(me, L), taskRows(me, X[L], L)] });
    }
    return out;
  }

  return { allowed, tap, typed, reminders, button: (L) => btn(X[L].title, 'y') };
}
