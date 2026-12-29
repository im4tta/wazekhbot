// One person's My Waze as a file, and back. A file can be changed by hand or
// come from anyone, so everything read from it is checked and unknown parts
// are left out. Photos stay on Telegram: the file holds only their IDs, which
// work with this bot alone.

const VERSION = 1;
export const MAX_FILE = 1000000; // bytes
const KEEP = ['edits', 'aim', 'checks', 'checkDay', 'told', 'remind', 'backup', 'steps', 'week', 'done', 'doneDay', 'fixed', 'last', 'places', 'schools'];

export const makeBackup = (me, now) => JSON.stringify({ bot: 'waze-kh-help', version: VERSION, made_at: new Date(now * 1000).toISOString(), me: Object.fromEntries(KEEP.map((k) => [k, me[k]])) }, null, 1);

const plain = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const whole = (x, max = 1e10) => (Number.isInteger(x) && x >= 0 && x <= max ? x : undefined);
const text = (x, max) => (typeof x === 'string' ? x.slice(0, max) : undefined);
const fileId = (x) => (typeof x === 'string' && /^[\w-]{1,250}$/.test(x) ? x : undefined);
const point = (x) => (Number.isFinite(x?.lat) && Number.isFinite(x?.lon) && Math.abs(x.lat) <= 85 && Math.abs(x.lon) <= 180 ? { lat: x.lat, lon: x.lon } : undefined);
const sign = (x) => (x === 'y' || x === 'n' ? x : undefined);
const speed = (x) => ([0, 20, 30, 40].includes(x) ? x : undefined);

function leg(x) {
  if (x?.ev !== 's' && x?.ev !== 'p') return undefined;
  return { ev: x.ev, t: whole(x.t) || 0, sign: sign(x.sign), speed: speed(x.speed), hours: text(x.hours, 120), start: point(x.start), end: x.end === 'x' ? 'x' : point(x.end), photo: fileId(x.photo) };
}

function school(x) {
  const d = Object.fromEntries(['a', 'b'].map((k) => [k, leg(plain(x.d)[k])]).filter(([, v]) => v));
  return { ...point(x), t: whole(x.t) || 0, sign: sign(x.sign), speed: speed(x.speed), photo: fileId(x.photo), done: x.done === true || undefined, ...(Object.keys(d).length ? { d } : {}) };
}

/** { me, day } or null when it isn't a backup of this bot. */
export function readBackup(json, { steps, aims, isSchool, maxPlaces }) {
  let file;
  try { file = plain(JSON.parse(json)); } catch { return null; }
  if (file.bot !== 'waze-kh-help' || file.version !== VERSION || plain(file.me) !== file.me) return null;
  const x = file.me;
  const places = (Array.isArray(x.places) ? x.places : []).filter((r) => point(r)).slice(0, maxPlaces).map((r, n) => ({
    i: n + 1, ...point(r), zoom: whole(r.zoom, 22) ?? 17, note: text(r.note, 200) || undefined, photo: fileId(r.photo), t: whole(r.t) || 0,
    objects: Object.fromEntries(Object.entries(plain(r.objects)).filter(([k, v]) => /^[a-zA-Z]{1,30}$/.test(k) && typeof v === 'string' && /^[\w.,-]{1,400}$/.test(v))),
  }));
  return {
    day: /^\d{4}-\d\d-\d\d/.exec(file.made_at)?.[0] || '?',
    me: {
      // Older files hold a goal in edits. It isn't used any more, and the rest of the file still counts.
      edits: whole(x.edits, 9999999) ?? null, aim: aims.includes(x.aim) ? x.aim : 2, checks: whole(x.checks, 7) || 0, checkDay: whole(x.checkDay) || 0, told: whole(x.told, 1000) || 0,
      remind: x.remind === true, backup: x.backup === true, steps: steps.filter((k) => Array.isArray(x.steps) && x.steps.includes(k)),
      week: whole(x.week) || 0, done: whole(x.done, 1000) || 0, doneDay: whole(x.doneDay) || 0, fixed: whole(x.fixed, 100000) || 0,
      last: places.length, places,
      schools: Object.fromEntries(Object.entries(plain(x.schools)).filter(([k, v]) => isSchool(k) && plain(v) === v).map(([k, v]) => [k, school(v)])),
    },
  };
}

/** UTF-8 bytes as text. The hosting has no TextDecoder to count on. */
export function fromUtf8(bytes) {
  let out = '';
  for (const b of bytes) out += `%${b.toString(16).padStart(2, '0')}`;
  try { return decodeURIComponent(out); } catch { return ''; }
}
