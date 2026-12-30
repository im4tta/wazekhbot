// Field notes: a place, what is wrong there, and pictures with their position.
// For one person, in a private chat. They are kept in Telegram's key-value
// store, not in the database, so they also work while the database is down.
import { config } from './config.js';
import { placeFromMessage, inCambodia, editorUrl, metresBetween, sameSpot, PERMALINK_HELP } from './link.js';
import { readGps, addGps } from './exif.js';

const MAX_NOTES = 300, MAX_PHOTOS = 6, PER_PAGE = 8;
const OPEN_FOR = 1800; // seconds in which a picture goes to the note used last
const HEAD = 262144; // a position is near the start of a file
const MAX_BYTES = 8000000;

/** [icon, Khmer, English]. The keys are stored and exported, so don't rename them. */
export const TYPES = {
  speed: ['🚗', 'ល្បឿនកំណត់', 'Speed limit'],
  noroad: ['🛣', 'ខ្វះផ្លូវ', 'Road missing'],
  school: ['🏫', 'ស្លាកតំបន់សាលា', 'School zone sign'],
  hazard: ['⚠️', 'គ្រោះថ្នាក់', 'Hazard'],
  name: ['🏷', 'ឈ្មោះផ្លូវ', 'Road name'],
  turn: ['↪️', 'ទិសដៅ ឬការបត់', 'Direction or turn'],
  closed: ['⛔', 'ផ្លូវបិទ', 'Road closed'],
  place: ['📌', 'ទីកន្លែង', 'Place'],
  other: ['❔', 'ផ្សេងៗ', 'Other'],
};
const HAZARDS = { bump: ['រនាំងបន្ថយល្បឿន', 'Speed bump'], curve: ['កោងខ្លាំង', 'Sharp curve'], rail: ['ផ្លូវដែក', 'Railway crossing'], bridge: ['ស្ពានចង្អៀត', 'Narrow bridge'], junction: ['ផ្លូវប្រសព្វគ្រោះថ្នាក់', 'Dangerous junction'], camera: ['កាមេរ៉ា', 'Camera'] };
const SPEEDS = { speed: [20, 30, 40, 50, 60, 70, 80, 90, 100], school: [20, 30, 40, 0] };

const X = {
  km: {
    title: '📍 កំណត់ត្រាទីវាល', empty: 'មិនទាន់មានកំណត់ត្រាទេ។', how: 'ផ្ញើ <b>ទីតាំង</b> (📎 → Location) ឬតំណ Waze មកខ្ញុំ ហើយជ្រើសថាមានបញ្ហាអ្វី។', todo: 'ត្រូវធ្វើ', done: 'រួចហើយ',
    ask: 'មានបញ្ហាអ្វីនៅទីនេះ?', askSpeed: 'ស្លាកបង្ហាញល្បឿនប៉ុន្មាន?', askHazard: 'គ្រោះថ្នាក់អ្វី?', noSpeed: 'គ្មានល្បឿន', skip: 'រំលង',
    photos: 'រូបភាព', send: 'ឥឡូវនេះផ្ញើរូបភាពបាន។ ផ្ញើជា <b>ឯកសារ</b> (📎 → File) ដើម្បីរក្សាគុណភាព និងទីតាំង GPS ក្នុងរូប។ រូបថតធម្មតា បាត់ GPS ដូច្នេះខ្ញុំនឹងដាក់ទីតាំងនៃកំណត់ត្រាជំនួស។',
    note: '✏️ សរសេរកំណត់ចំណាំ', askNote: 'សូមសរសេរកំណត់ចំណាំរបស់អ្នក ហើយផ្ញើមក។', files: '📁 យករូបជាឯកសារ', change: '🔄 ប្ដូរប្រភេទ', again: '➕ បញ្ហាមួយទៀតនៅទីនេះ', markDone: '✅ រួចហើយ', markTodo: '↩️ មិនទាន់រួច', drop: '🗑 លុប', dropAsk: 'លុបកំណត់ត្រានេះ?', yes: 'បាទ/ចាស លុប', no: 'បោះបង់', open: '🗺 បើកក្នុង Waze', request: '📋 ចម្លងសំណើ',
    list: '📋 បញ្ជីទាំងអស់', back: '⬅️ ក្រោយ', export: '💾 យកបញ្ជីសម្រាប់ Road Check', clear: '🗑 លុបទាំងអស់', clearAsk: 'លុបកំណត់ត្រា និងតំណរូបភាពទាំងអស់?', cleared: 'បានលុបទាំងអស់។', gone: 'កំណត់ត្រានេះលែងមានហើយ។',
    same: 'តំណនេះមានទីតាំងដូចកន្លែងដែលអ្នកបានរក្សាទុករួចហើយ', sameText: 'ខ្ញុំមិនទាន់រក្សាទុកវាម្ដងទៀតទេ។ បើអ្នកបានរំកិលផែនទី អាសយដ្ឋានក្នុង Browser អាចនៅចាស់ដដែល។ ក្នុង Map Editor សូមចុចប៊ូតុង Permalink (រូបតំណ នៅខាងលើស្ដាំផែនទី) រួចចម្លងតំណពីទីនោះ ហើយផ្ញើមកខ្ញុំ។', sameSee: '📌 មើលកន្លែងចាស់', sameKeep: '➕ រក្សាទុកដែរ', sameHow: 'របៀបចម្លង Permalink',
    saved: 'បានរក្សាទុក', gps: 'GPS ក្នុងឯកសារ', gpsNote: 'ប្រើទីតាំងនៃកំណត់ត្រា', far: (m) => `ថតឆ្ងាយពីកំណត់ត្រា ${m} ម៉ែត្រ`, full: `បញ្ជីពេញហើយ (${MAX_NOTES})។ សូមលុបខ្លះសិន។`, fullPhotos: `កំណត់ត្រាមួយដាក់រូបបាន ${MAX_PHOTOS}។ សូមបង្កើតកំណត់ត្រាមួយទៀត។`,
    outside: 'ទីតាំងនេះនៅក្រៅកម្ពុជា។', noGps: 'រូបនេះគ្មានទីតាំង GPS ទេ។ សូមផ្ញើទីតាំងមុន រួចផ្ញើរូបនេះម្ដងទៀត។', fileFail: 'ផ្ញើរូបខ្លះមិនបាន។ សូមសាកម្ដងទៀត។',
    caption: 'ក្នុង Waze Map Editor បើក Road Check → បញ្ជី → នាំចូលឯកសារនេះ។ QGIS ក៏បើកវាបាន។ ឯកសារមានទីតាំង និងកំណត់ចំណាំរបស់អ្នក។', fail: 'មិនបានសម្រេចទេ។ សូមសាកម្ដងទៀត។',
  },
  en: {
    title: '📍 Field notes', empty: 'No notes yet.', how: 'Send me a <b>location</b> (📎 → Location) or a Waze link, then choose what is wrong there.', todo: 'To do', done: 'Done',
    ask: 'What is the issue here?', askSpeed: 'What speed does the sign show?', askHazard: 'What kind of hazard?', noSpeed: 'No speed', skip: 'Skip',
    photos: 'Pictures', send: 'You can send pictures now. Send them as a <b>file</b> (📎 → File) to keep the full quality and the GPS position in them. An ordinary photo loses its GPS, so I use the position of this note instead.',
    note: '✏️ Write a note', askNote: 'Write your note and send it.', files: '📁 Get pictures as files', change: '🔄 Change the type', again: '➕ Another issue here', markDone: '✅ Done', markTodo: '↩️ Not done yet', drop: '🗑 Delete', dropAsk: 'Delete this note?', yes: 'Yes, delete', no: 'Cancel', open: '🗺 Open in Waze', request: '📋 Copy a request',
    list: '📋 All notes', back: '⬅️ Back', export: '💾 Get the list for Road Check', clear: '🗑 Delete all', clearAsk: 'Delete all notes and their pictures from my list?', cleared: 'All notes are deleted.', gone: 'This note no longer exists.',
    same: 'This link has the same position as a place you already saved', sameText: 'I haven’t saved it again. If you moved the map, the address in the browser may still be the old one. In the Map Editor, press the Permalink button (the link icon, top right of the map), copy the link from there and send it to me.', sameSee: '📌 See the saved place', sameKeep: '➕ Save it anyway', sameHow: 'How to copy a Permalink',
    saved: 'Saved', gps: 'GPS from the file', gpsNote: 'uses the position of the note', far: (m) => `taken ${m} m from the note`, full: `The list is full (${MAX_NOTES}). Please delete some first.`, fullPhotos: `A note can have ${MAX_PHOTOS} pictures. Please make another note.`,
    outside: 'This place is outside Cambodia.', noGps: 'This picture has no GPS position. Send a location first, then this picture again.', fileFail: 'Some pictures couldn’t be sent. Please try again.',
    caption: 'In the Waze Map Editor, open Road Check → List → import this file. QGIS can open it too. The file holds your places and notes.', fail: 'That didn’t work. Please try again.',
  },
};
export { X as NOTE_TEXTS };

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const btn = (text, callback_data) => ({ text, callback_data });
const isPicture = (d) => /^image\//.test(d?.mime_type || '') || /\.(jpe?g|png|heic|webp|tiff?)$/i.test(d?.file_name || '');

export function makeNotes({ kv, api, makeFile, now = () => Math.floor(Date.now() / 1000), log = () => {} }) {
  const top = (uid) => `notes:${uid}`;
  const one = (uid, n) => `notes:${uid}:${n}`;
  const softly = async (fn) => { try { return await fn(); } catch (e) { log(e?.description || e?.message || String(e)); return null; } };

  /** Changes a value; pictures of an album arrive at the same moment, so nothing may be lost. fn returns false to leave it. */
  async function change(key, fn, start = null) {
    let was = await kv.get(key);
    for (let i = 0; i < 12; i++) {
      const next = JSON.parse(JSON.stringify(was ?? start));
      if (next === null || fn(next) === false) return null;
      const r = await kv.compareAndSwap(key, was, next);
      if (r.ok) return next;
      was = r.value;
    }
    throw new Error('notes: too many changes at once');
  }
  const NEW = { next: 1, ids: [], cur: 0, at: 0, ask: false, lang: null };
  const index = async (uid) => (await kv.get(top(uid))) || { ...NEW };
  const setTop = (uid, fn) => change(top(uid), fn, NEW);
  const langOf = (i, L) => i.lang || L || config.defaultLang;
  const fresh = (i) => (i.cur && i.at > now() - OPEN_FOR ? i.cur : 0);

  async function every(uid, ids) {
    const out = [];
    for (let i = 0; i < ids.length; i += 100) out.push(...(await kv.getMany(ids.slice(i, i + 100).map((n) => one(uid, n)))));
    return out.filter(Boolean);
  }

  // ---- words
  const typeOf = (r, L) => (r.type ? `${TYPES[r.type][0]} ${TYPES[r.type][L === 'km' ? 1 : 2]}` : `❔ ${X[L].ask}`);
  const detailOf = (r, L) => (r.detail === undefined ? '' : r.type === 'hazard' ? HAZARDS[r.detail]?.[L === 'km' ? 0 : 1] || '' : r.detail ? `${r.detail} km/h` : X[L].noSpeed);
  const local = (t) => new Date((t + config.utcOffsetHours * 3600) * 1000).toISOString();
  const spot = (r) => `${r.lat.toFixed(5)}, ${r.lon.toFixed(5)}`;
  const fileName = (r, i) => `N${String(r.n).padStart(3, '0')}-${r.type || 'note'}${r.detail === undefined ? '' : `-${r.detail}`}-${i + 1}_${r.lat.toFixed(5)}_${r.lon.toFixed(5)}.jpg`;
  const nameIn = (r, p, i) => (p.keep ? p.name || fileName(r, i) : fileName(r, i));

  /** For the forum or a higher-level editor. A copy button takes 256 characters. */
  function request(r) {
    const head = `Waze map issue in Cambodia: ${r.type ? TYPES[r.type][2] : 'Other'}${detailOf(r, 'en') ? ` (${detailOf(r, 'en')})` : ''}. Noted ${local(r.t).slice(0, 10)}. `;
    const url = `https://www.waze.com/editor?env=row&lat=${r.lat.toFixed(5)}&lon=${r.lon.toFixed(5)}&zoomLevel=18`;
    const room = 256 - head.length - url.length - 1;
    const note = r.note && room > 12 ? `${[...r.note].join('').slice(0, room).replace(/[\ud800-\udbff]$/, '')} ` : '';
    return head + note + url;
  }

  // ---- sending
  async function show(to, text, rows) {
    const p = { chat_id: to.chat, text, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: { inline_keyboard: rows.map((r) => r.filter(Boolean)).filter((r) => r.length) } };
    if (to.edit) {
      try { return await api.editMessageText({ ...p, message_id: to.edit }); } catch (e) {
        if (/not modified/i.test(e?.description || '')) return true;
        log(e?.description || e?.message || String(e));
      }
    }
    return api.sendMessage(p);
  }

  const typeRows = (r, L) => {
    const all = Object.entries(TYPES).map(([k, [icon, km, en]]) => btn(`${icon} ${L === 'km' ? km : en}`, `n:t:${r.n}:${k}`));
    return [0, 2, 4, 6, 8].map((i) => all.slice(i, i + 2));
  };

  function noteScreen(to, r, L, lead = '') {
    const x = X[L];
    const facts = `${lead ? `${lead}\n` : ''}<b>#${r.n} ${r.type ? typeOf(r, L) : ''}</b>${detailOf(r, L) ? ` · ${detailOf(r, L)}` : ''}\n📍 <code>${spot(r)}</code>${r.acc ? ` (±${r.acc} m)` : ''}${r.note ? `\n✏️ ${esc(r.note)}` : ''}${r.photos.length ? `\n📷 ${x.photos}: ${r.photos.length}` : ''}`;
    if (!r.type) return show(to, `${facts}\n\n${x.ask}`, [...typeRows(r, L), [btn(x.drop, `n:x:${r.n}`)]]);
    if (r.detail === undefined && !r.skip && SPEEDS[r.type]) {
      const b = SPEEDS[r.type].map((v) => btn(v ? String(v) : x.noSpeed, `n:d:${r.n}:${v}`));
      return show(to, `${facts}\n\n${x.askSpeed}`, [b.slice(0, 5), b.slice(5), [btn(x.skip, `n:d:${r.n}:-`)]]);
    }
    if (r.detail === undefined && !r.skip && r.type === 'hazard') {
      const b = Object.entries(HAZARDS).map(([k, w]) => btn(w[L === 'km' ? 0 : 1], `n:d:${r.n}:${k}`));
      return show(to, `${facts}\n\n${x.askHazard}`, [b.slice(0, 2), b.slice(2, 4), b.slice(4), [btn(x.skip, `n:d:${r.n}:-`)]]);
    }
    return show(to, `${facts}\n${r.done ? `✅ ${x.done}` : `⬜ ${x.todo}`}${r.photos.length ? '' : `\n\n${x.send}`}`, [
      [{ text: x.open, url: editorUrl(r) }, { text: x.request, copy_text: { text: request(r) } }],
      [btn(x.note, `n:w:${r.n}`), r.photos.length ? btn(x.files, `n:f:${r.n}`) : null],
      [btn(r.done ? x.markTodo : x.markDone, `n:s:${r.n}`), btn(x.change, `n:c:${r.n}`)],
      [btn(x.again, `n:n:${r.n}`)],
      [btn(x.drop, `n:x:${r.n}`), btn(x.list, 'n')],
    ]);
  }

  async function listScreen(to, uid, L, page = 0, lead = '') {
    const x = X[L];
    const all = (await every(uid, (await index(uid)).ids)).sort((a, b) => Boolean(a.done) - Boolean(b.done) || b.n - a.n);
    const at = Math.max(0, Math.min(page, Math.ceil(all.length / PER_PAGE) - 1));
    const done = all.filter((r) => r.done).length;
    return show(to, `${lead ? `${lead}\n\n` : ''}<b>${x.title}</b>\n${all.length ? `⬜ ${x.todo}: ${all.length - done} · ✅ ${x.done}: ${done}` : x.empty}\n\n${x.how}`, [
      ...all.slice(at * PER_PAGE, (at + 1) * PER_PAGE).map((r) => [btn(`${r.done ? '✅' : '⬜'} #${r.n} ${r.type ? typeOf(r, L) : '❔'}${detailOf(r, L) ? ` ${detailOf(r, L)}` : ''}${r.photos.length ? ` 📷${r.photos.length}` : ''}`, `n:o:${r.n}`)]),
      [at > 0 ? btn('⬅️', `n:l:${at - 1}`) : null, (at + 1) * PER_PAGE < all.length ? btn('➡️', `n:l:${at + 1}`) : null],
      all.length ? [btn(x.export, 'n:e')] : [],
      [btn(L === 'km' ? 'English' : 'ខ្មែរ', 'n:g'), all.length ? btn(x.clear, 'n:a') : null],
    ]);
  }

  // ---- adding
  /** A new note. from: { place, note, photo } */
  async function create(to, uid, { place, note, photo }, L) {
    const before = await index(uid);
    L = langOf(before, L);
    if (!inCambodia(place.lat, place.lon)) return show(to, X[L].outside, []);
    if (before.ids.length >= MAX_NOTES) return show(to, X[L].full, [[btn(X[L].list, 'n')]]);
    const old = place.kind === 'editor' && sameSpot(place, (await every(uid, before.ids)).filter((r) => !r.done));
    if (old) {
      const { kind, ...spot } = place;
      const t = now();
      await setTop(uid, (i) => { i.same = { place: spot, note, photo, t }; i.ask = false; });
      return show(to, `⚠️ <b>${X[L].same}</b>\n\n${X[L].sameText}`, [
        [btn(`${X[L].sameSee} #${old.n}`, `n:o:${old.n}`), btn(X[L].sameKeep, `n:k:${t}`)],
        [{ text: X[L].sameHow, url: PERMALINK_HELP }],
      ]);
    }
    let n;
    await setTop(uid, (i) => { n = i.next; delete i.same; i.next += 1; i.lang = L; });
    const r = { n, lat: Number(place.lat.toFixed(6)), lon: Number(place.lon.toFixed(6)), zoom: place.zoom || 17, objects: place.objects || {}, t: now(), photos: photo ? [photo] : [] };
    if (note) r.note = note.slice(0, config.noteMaxLength);
    if (place.acc) r.acc = place.acc;
    await kv.set(one(uid, n), r);
    await setTop(uid, (i) => { i.ids.push(n); i.cur = n; i.at = now(); i.ask = false; });
    return noteScreen(to, r, L, `✅ ${X[L].saved}`);
  }

  const photoIn = (m) => (m.photo?.length ? { id: m.photo.at(-1).file_id } : isPicture(m.document) ? { id: m.document.file_id, doc: true, name: String(m.document.file_name || '').replace(/[^\w.-]+/g, '_').slice(-80), size: m.document.file_size || 0 } : null);

  /** Looks for a position at the start of a file. */
  async function look(photo) {
    if (!photo.doc) return photo;
    const head = await softly(async () => {
      const parts = [];
      let size = 0;
      for await (const part of (await api.getFileStream(photo.id)).body) {
        parts.push(part); size += part.length;
        if (size >= HEAD) break;
      }
      const all = new Uint8Array(size);
      let at = 0;
      for (const part of parts) { all.set(part, at); at += part.length; }
      return readGps(all);
    });
    // keep: sent back as it came. Only a JPEG without any such data can get a position.
    return { ...photo, ...(head?.lat === undefined ? {} : { lat: head.lat, lon: head.lon }), keep: !head?.jpeg || head.exif || photo.size > MAX_BYTES };
  }

  async function addPhoto(to, uid, n, m, L) {
    const x = X[L];
    const photo = await look(photoIn(m));
    let full = false;
    const caption = (m.caption || '').trim().slice(0, config.noteMaxLength);
    const r = await change(one(uid, n), (one1) => {
      full = one1.photos.length >= MAX_PHOTOS;
      if (full) return false;
      one1.photos.push(photo);
      if (caption && !one1.note) one1.note = caption;
      return true;
    });
    if (!r) return show(to, full ? x.fullPhotos : x.gone, [[btn(x.list, 'n')]]);
    await setTop(uid, (i) => { i.at = now(); });
    const far = photo.lat === undefined ? 0 : Math.round(metresBetween(r.lat, r.lon, photo.lat, photo.lon));
    return show(to, `✅ ${x.saved}: #${n} · 📷 ${r.photos.length}/${MAX_PHOTOS}\n${photo.lat === undefined ? x.gpsNote : `${x.gps}: <code>${spot(photo)}</code>${far > 30 ? ` (${x.far(far)})` : ''}`}`, [[btn(`#${n} ${r.type ? typeOf(r, L) : X[L].ask}`, `n:o:${n}`)]]);
  }

  /** A picture file with a position in it makes its own note. */
  async function picture(m, L) {
    const uid = m.from.id, to = { chat: m.chat.id };
    const photo = await look(photoIn(m));
    if (photo.lat === undefined) return show(to, X[langOf(await index(uid), L)].noGps, []);
    return create(to, uid, { place: { lat: photo.lat, lon: photo.lon }, note: (m.caption || '').trim(), photo }, L);
  }

  function placeIn(m) {
    const got = placeFromMessage(m);
    const acc = Math.round(m.location?.horizontal_accuracy || 0);
    return got.place ? { ...got, place: { ...got.place, ...(acc ? { acc } : {}) } } : got;
  }

  // ---- files
  /** One picture as a file that knows its position. */
  async function sendPhoto(to, r, p, i, L) {
    const at = p.lat === undefined ? r : p;
    const caption = `#${r.n} ${typeOf(r, L)} · ${spot(at)}`;
    if (p.keep) return api.sendDocument({ chat_id: to.chat, document: p.id, caption });
    const bytes = await api.getFileContent(p.id);
    return api.sendDocument({ chat_id: to.chat, document: makeFile(addGps(bytes, at.lat, at.lon) || bytes, fileName(r, i), 'image/jpeg'), caption });
  }

  /** GeoJSON, which Road Check and map programs can read. */
  const exported = (list) => JSON.stringify({
    type: 'FeatureCollection', source: 'waze-kh-help', version: 1, made_at: new Date(now() * 1000).toISOString(),
    features: list.map((r) => ({
      type: 'Feature', id: `n${r.n}`, geometry: { type: 'Point', coordinates: [r.lon, r.lat] },
      properties: {
        id: `n${r.n}`, type: r.type || 'other', detail: r.detail ?? null, title: `${r.type ? TYPES[r.type][2] : 'Other'}${detailOf(r, 'en') ? `: ${detailOf(r, 'en')}` : ''}`, note: r.note || '', done: Boolean(r.done), noted_at: new Date(r.t * 1000).toISOString(), accuracy_m: r.acc ?? null, link: editorUrl(r),
        photos: r.photos.map((p, i) => ({ name: nameIn(r, p, i), lat: p.lat ?? r.lat, lon: p.lon ?? r.lon, position: p.lat === undefined ? 'note' : 'photo' })),
      },
    })),
  }, null, 1);

  async function forget(uid) {
    const { ids } = await index(uid);
    for (const n of ids) await kv.delete(one(uid, n));
    await kv.delete(top(uid));
  }

  async function act(to, uid, [what, a, b], i) {
    const L = langOf(i), x = X[L], n = Number(a);
    const edit = (fn) => change(one(uid, n), fn);
    if (what === undefined || what === 'l') return listScreen(to, uid, L, n || 0);
    if (what === 'g') {
      const other = L === 'km' ? 'en' : 'km';
      await setTop(uid, (y) => { y.lang = other; });
      return listScreen(to, uid, other);
    }
    if (what === 'a') return show(to, x.clearAsk, [[btn(x.yes, 'n:aa'), btn(x.no, 'n')]]);
    if (what === 'aa') {
      await forget(uid);
      await setTop(uid, (y) => { y.lang = L; });
      return listScreen(to, uid, L, 0, x.cleared);
    }
    if (what === 'e') {
      const list = await every(uid, i.ids);
      return api.sendDocument({ chat_id: to.chat, document: makeFile(exported(list), `waze-notes-${local(now()).slice(0, 10)}.geojson`, 'application/geo+json'), caption: x.caption });
    }
    if (what === 'k') { // the button works once, and only for the last such link
      let kept = null;
      await setTop(uid, (y) => { kept = y.same?.t === n ? y.same : null; if (!kept) return false; delete y.same; });
      return kept ? create(to, uid, kept, L) : listScreen(to, uid, L);
    }
    const r = i.ids.includes(n) ? await kv.get(one(uid, n)) : null;
    if (!r) return listScreen(to, uid, L, 0, x.gone);
    if (what !== 'x' && what !== 'xx') await setTop(uid, (y) => { y.cur = n; y.at = now(); y.ask = what === 'w'; });
    switch (what) {
      case 't': {
        if (!TYPES[b]) return null;
        return noteScreen(to, await edit((y) => { y.type = b; delete y.detail; delete y.skip; }), L);
      }
      case 'd': {
        const ok = r.type === 'hazard' ? b in HAZARDS : SPEEDS[r.type]?.includes(Number(b));
        if (b !== '-' && !ok) return noteScreen(to, r, L);
        return noteScreen(to, await edit((y) => { if (b === '-') y.skip = true; else y.detail = y.type === 'hazard' ? b : Number(b); }), L);
      }
      case 'c': return show(to, `<b>#${n}</b> ${x.ask}`, [...typeRows(r, L), [btn(x.back, `n:o:${n}`)]]);
      case 's': return noteScreen(to, await edit((y) => { y.done = !y.done; }), L);
      case 'w': return show(to, `<b>#${n}</b> ${x.askNote}`, [[btn(x.back, `n:o:${n}`)]]);
      case 'n': return create({ chat: to.chat }, uid, { place: r }, L);
      case 'f': {
        let bad = 0;
        for (const [k, p] of r.photos.entries()) if (!(await softly(() => sendPhoto(to, r, p, k, L)))) bad += 1;
        return bad ? show({ chat: to.chat }, x.fileFail, [[btn(x.files, `n:f:${n}`)]]) : true;
      }
      case 'x': return show(to, `<b>#${n}</b> ${x.dropAsk}`, [[btn(x.yes, `n:xx:${n}`), btn(x.no, `n:o:${n}`)]]);
      case 'xx':
        await setTop(uid, (y) => { y.ids = y.ids.filter((k) => k !== n); if (y.cur === n) y.cur = 0; y.ask = false; });
        await kv.delete(one(uid, n));
        return listScreen(to, uid, L);
      default: return noteScreen(to, r, L);
    }
  }

  return {
    create, picture, forget,
    button: (L) => btn(X[L].title, 'n'),
    /** How many notes; with todo, only those that are not done. */
    count: async (uid, todo = false) => (await softly(async () => { const { ids } = await index(uid); return todo ? (await every(uid, ids)).filter((r) => !r.done).length : ids.length; })) ?? 0,
    isPicture,

    /** Before anything else in a private chat: true when the message was for the notes. */
    async early(m) {
      const uid = m.from.id, to = { chat: m.chat.id };
      const text = (m.text || '').trim();
      if (/^\/notes(@\w+)?$/i.test(text)) {
        await listScreen(to, uid, langOf(await index(uid)));
        return true;
      }
      const pic = photoIn(m);
      if (!pic && !text) return false;
      const i = await index(uid);
      const n = fresh(i);
      if (!n) return false;
      const L = langOf(i);
      if (pic) {
        if (placeIn(m).place) return false;
        await addPhoto(to, uid, n, m, L);
        return true;
      }
      if (text.startsWith('/')) await setTop(uid, (y) => { y.cur = 0; y.ask = false; });
      if (!i.ask || text.startsWith('/') || placeIn(m).place) return false;
      await setTop(uid, (y) => { y.ask = false; y.at = now(); });
      const r = await change(one(uid, n), (y) => { y.note = text.slice(0, config.noteMaxLength); });
      await (r ? noteScreen(to, r, L, `✅ ${X[L].saved}`) : listScreen(to, uid, L, 0, X[L].gone));
      return true;
    },

    /** While the database is down: true when the message holds a place, or a picture file. */
    async whenDown(m) {
      const got = placeIn(m);
      const pic = photoIn(m);
      if (got.place) await create({ chat: m.chat.id }, m.from.id, { ...got, photo: pic && (await look(pic)) });
      else if (pic?.doc) await picture(m);
      else return false;
      return true;
    },

    /** Another screen was opened, so the next picture or text isn't for a note. */
    async leave(uid) {
      const i = await kv.get(top(uid));
      if (i?.cur) await setTop(uid, (y) => { y.cur = 0; y.ask = false; });
    },

    async tap(q) {
      const uid = q.from.id;
      const to = { chat: q.message.chat.id, edit: q.message.message_id };
      let L = config.defaultLang;
      try {
        const i = await index(uid);
        L = langOf(i);
        await act(to, uid, q.data.split(':').slice(1), i);
        await softly(() => api.answerCallbackQuery({ callback_query_id: q.id }));
      } catch (e) {
        log(e?.description || e?.message || String(e));
        await softly(() => api.answerCallbackQuery({ callback_query_id: q.id, text: X[L].fail, show_alert: true }));
      }
    },
  };
}
