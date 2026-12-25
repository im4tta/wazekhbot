// Finds the help card for a question. Khmer has no spaces between words and
// people spell the same word in more than one way, so this compares short
// groups of letters instead of splitting words.

const KM_DIGITS = '០១២៣៤៥៦៧៨៩';

export function normalise(s) {
  return (s || '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/https?:\S+|@\w+/g, ' ')
    .replace(/[\u200b-\u200d\u2060\ufeff]/g, '')
    .replace(/\u17d2\u178a/g, '\u17d2\u178f')
    .replace(/[០-៩]/g, (d) => String(KM_DIGITS.indexOf(d)))
    .replace(/km\s*\/?\s*h\b|\bkmph\b|\bkph\b/g, 'kmh')
    .replace(/['’]/g, ' ')
    .replace(/[^a-z0-9\u00c0-\u024f\u1780-\u17d3\u17dd]+/g, ' ')
    .trim();
}

const tight = (s) => normalise(s).replace(/ /g, '');

function groups(s) {
  const o = new Set();
  for (let i = 0; i + 3 <= s.length; i++) o.add(s.slice(i, i + 3));
  return o;
}

const LATIN = /^[a-z0-9 ]+$/;

// Words nearly every question here holds. They say nothing about which card
// fits, so the loose comparison leaves them out.
const COMMON = /ផ្លូវ|ផែនទី|\b(?:roads?|streets?|maps?|waze|editor|editing|edit)\b/g;
const core = (spaced) => spaced.replace(COMMON, ' ').replace(/ /g, '');

/** cards: [{ key, phrases: [..] }]. Returns the cards with a score, best first. */
export function rank(question, cards) {
  const spaced = ` ${normalise(question)} `;
  const q = spaced.replace(/ /g, '');
  if (q.length < 2) return [];
  const qg = groups(core(spaced));
  const out = [];
  for (const c of cards) {
    let best = 0;
    for (const phrase of c.phrases) {
      const n = normalise(phrase);
      if (!n) continue;
      const p = n.replace(/ /g, '');
      // A Latin phrase has to match whole words, so "link" doesn't match "blinking".
      const exact = LATIN.test(n) ? spaced.includes(` ${n} `) : q.includes(p);
      let s = 0;
      if (exact) s = 1 + Math.min(p.length, 40) / 100;
      else if (core(n).length >= 4) {
        const g = groups(core(n));
        let hit = 0;
        for (const x of g) if (qg.has(x)) hit++;
        s = (hit / g.size) * 0.95;
      }
      if (s > best) best = s;
    }
    out.push({ key: c.key, score: best });
  }
  return out.sort((a, b) => b.score - a.score);
}

/** The first n characters, never ending in the middle of a Khmer letter group or an emoji. */
export function cut(s, n) {
  if (s.length <= n) return s;
  let i = n;
  const joined = (at) => /^[\u17b4-\u17d3\u17dd\u200b-\u200d\ufe0f\udc00-\udfff]/.test(s.slice(at)) || /[\u17d2\u200d]$/.test(s.slice(0, at));
  while (i > 0 && n - i < 24 && joined(i)) i--;
  return s.slice(0, i || n);
}

export const GOOD = 0.5;
export const MAYBE = 0.34;

const HELLO = ['សួស្ដី', 'ជំរាបសួរ', 'ជម្រាបសួរ', 'hello', 'hi', 'hey', 'អរគុណ', 'អគុណ', 'thanks', 'thank you', 'ok', 'អូខេ', 'បាទ', 'ចាស'].map(tight);

/** A greeting or thanks on its own, not a question. */
export function isSmallTalk(text) {
  const t = tight(text).replace(/(បង|ប្អូន|admin|bot|បាទ|ចាស|ច្រើន|ណា)+$/, '');
  return t.length < 25 && HELLO.includes(t);
}

// ------------------------------------------------- reading the group's chat

// Words that say what is wrong at a place. The first line that fits decides.
const ISSUES = [
  ['review', /ពិនិត្យ(?:ការកែ|មើលការកែ|ឱ្យ|អោយ|ផង)|យល់ព្រម|\b(?:review|approve|approval)\b/i],
  ['speed', /ល្បឿន|\b(?:speed|mph|km\/?h)\b/i],
  ['direction', /ទិស|បត់|ច្រាស|ឯកទិស|\b(?:one[- ]?way|two[- ]?way|turns?|direction|u-?turn)\b/i],
  ['connect', /(?:មិន|អត់)(?:ទាន់)?(?:ភ្ជាប់|ជាប់|តភ្ជាប់)|ដាច់|\b(?:disconnected|unconnected|not (?:connected|joined)|gap)\b/i],
  ['missing', /ខ្វះផ្លូវ|(?:គ្មាន|អត់មាន|មិនមាន|អត់ទាន់មាន|មិនទាន់មាន)ផ្លូវ|ផ្លូវថ្មី|\b(?:missing|new road|no road|not on the map)\b/i],
  ['name', /ឈ្មោះ|\b(?:name|named|spelling|misspelled)\b/i],
  ['other', /ខុស|បញ្ហា|ជួយកែ|សូមកែ|មិនត្រូវ|មិនត្រឹមត្រូវ|បិទផ្លូវ|ផ្លូវបិទ|ខូច|\b(?:wrong|errors?|mistakes?|problems?|issues?|incorrect|broken|fix|road (?:is )?closed|closure)\b/i],
];
const FINISHED = /រួចហើយ|រួចរាល់|កែរួច|បានកែ|\b(?:fixed|done|solved|resolved)\b/i;
const EDITING = /\b(?:waze|wme|map editor|segments?|junctions?|mph|speed limit|permalink)\b|កែផែនទី|ល្បឿនកំណត់/i;

const TROUBLE = ISSUES.filter(([k]) => ['connect', 'missing', 'other'].includes(k)).map(([, re]) => re);

/**
 * What a message about a place reports: a request type, 'done' for a fix that
 * is finished, or null. strict: the words must say that something is wrong,
 * because people also share places to meet at.
 */
export function issueType(text, { strict = false } = {}) {
  const t = (text || '').normalize('NFC').replace(/[\u200b-\u200d]/g, '');
  if (strict && !EDITING.test(t) && !TROUBLE.some((re) => re.test(t))) return null;
  const type = ISSUES.find(([, re]) => re.test(t))?.[0] || null;
  return type !== 'review' && FINISHED.test(t) ? 'done' : type;
}

/** Is this about editing the map? ranked: what rank() returned for it. */
export const aboutEditing = (text, ranked) => EDITING.test(text) || (ranked[0]?.score >= 1.06 && ranked[0].key !== 'learn');
