// Finds a place in what a member sent: a Waze link, a Google Maps link, a
// Telegram location or typed coordinates. It only reads the text of the link.
// Nothing is ever fetched from Waze or Google.

import { messageText } from './rich.js';

const HOSTS = new Set(['waze.com', 'www.waze.com', 'beta.waze.com', 'ul.waze.com']);
const GOOGLE = new Set(['maps.google.com', 'www.google.com', 'google.com', 'maps.google.com.kh', 'www.google.com.kh', 'google.com.kh']);
const SHORT = new Set(['maps.app.goo.gl', 'goo.gl', 'g.co']);
const OBJECTS = ['segments', 'nodes', 'venues', 'mapUpdateRequest', 'mapProblem', 'mapComments', 'editSuggestions', 'bigJunctions'];
const BOX = { south: 9.8, north: 14.75, west: 102.25, east: 107.7 };
const B32 = '0123456789bcdefghjkmnpqrstuvwxyz';

export function inCambodia(lat, lon) {
  return lat >= BOX.south && lat <= BOX.north && lon >= BOX.west && lon <= BOX.east;
}

export function metresBetween(aLat, aLon, bLat, bLon) {
  const r = Math.PI / 180;
  const h = Math.sin(((bLat - aLat) * r) / 2) ** 2
    + Math.cos(aLat * r) * Math.cos(bLat * r) * Math.sin(((bLon - aLon) * r) / 2) ** 2;
  return 12742000 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function geohash(code) {
  let lat = [-90, 90], lon = [-180, 180], even = true;
  for (const c of code.toLowerCase()) {
    const v = B32.indexOf(c);
    if (v < 0) return null;
    for (let bit = 4; bit >= 0; bit--) {
      const range = even ? lon : lat;
      const mid = (range[0] + range[1]) / 2;
      range[(v >> bit) & 1 ? 0 : 1] = mid;
      even = !even;
    }
  }
  return [(lat[0] + lat[1]) / 2, (lon[0] + lon[1]) / 2];
}

function point(lat, lon) {
  lat = Number(lat); lon = Number(lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
  return { lat: Math.round(lat * 1e5) / 1e5, lon: Math.round(lon * 1e5) / 1e5 };
}

function pair(text) {
  const m = /^\s*(?:ll\.)?(-?\d{1,3}(?:\.\d+)?)\s*,\s*(-?\d{1,3}(?:\.\d+)?)/.exec(text || '');
  return m && point(m[1], m[2]);
}

const decode = (s) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };

// The platform documents no URL class, so this reads the few parts needed.
// The host has to be plain letters: "waze.com@evil.example" doesn't pass.
function splitUrl(raw) {
  const m = /^(?:https?:\/\/)?([a-z0-9.-]+)(\/[^?#]*)?(?:\?([^#]*))?(?:#.*)?$/i.exec(raw.replace(/&amp;/gi, '&'));
  if (!m) return null;
  const query = new Map();
  for (const part of (m[3] || '').split('&')) {
    const i = part.indexOf('=');
    if (i > 0 && !query.has(decode(part.slice(0, i)))) query.set(decode(part.slice(0, i)), decode(part.slice(i + 1)));
  }
  return { host: m[1].toLowerCase(), path: decode(m[2] || '/'), query };
}

function google(u) {
  const { path, query: q } = u;
  if (!u.host.startsWith('maps.') && !/^\/maps(\/|$)/.test(path)) return null;
  // The pin itself, when the link has one, comes before the middle of the screen.
  const pin = /!3d(-?\d{1,3}\.\d+)!4d(-?\d{1,3}\.\d+)/.exec(path);
  let p = pin && point(pin[1], pin[2]);
  for (const k of ['q', 'query', 'destination', 'll']) p = p || pair(q.get(k));
  if (!p) p = pair((/\/(?:place|search|dir\/[^/]*)\/(-?\d{1,3}\.\d+,\s*-?\d{1,3}\.\d+)/.exec(path) || [])[1]);
  if (!p) p = pair((/\/@(-?\d{1,3}\.\d+,-?\d{1,3}\.\d+)/.exec(path) || [])[1]);
  return p ? { ...p, zoom: 17, objects: {}, kind: 'google' } : { bad: 'no_place' };
}

/**
 * One URL to { lat, lon, zoom, objects, kind }, or { bad } when it is a map
 * link without a readable place ('no_place') or a short Google link that only
 * a browser can open ('short'), or null for any other address.
 */
export function parseUrl(raw) {
  const app = /^waze:\/\/\/?\??(.*)$/i.exec(raw);
  const u = splitUrl(app ? `https://waze.com/ul?${app[1]}` : raw);
  if (!u) return null;
  if (SHORT.has(u.host)) return u.host === 'maps.app.goo.gl' || /^\/maps\//.test(u.path) ? { bad: 'short' } : null;
  if (GOOGLE.has(u.host)) return google(u);
  if (!HOSTS.has(u.host)) return null;
  const q = u.query;
  const path = u.path;

  if (/\/editor\/?$/.test(path)) {
    const p = q.has('lat') && q.has('lon') ? point(q.get('lat'), q.get('lon')) : null;
    if (!p) return { bad: 'no_place' };
    const zoom = Math.round(Number(q.get('zoomLevel') || q.get('zoom')));
    const objects = {};
    for (const k of OBJECTS) {
      const v = q.get(k);
      if (v && /^[\w.,\-]{1,400}$/.test(v)) objects[k] = v;
    }
    return { ...p, zoom: zoom >= 12 && zoom <= 22 ? zoom : 17, objects, kind: 'editor' };
  }

  const hash = /^\/ul\/h([0-9a-z]{4,12})\/?$/i.exec(path);
  if (hash) {
    const g = geohash(hash[1]);
    const p = g && point(g[0], g[1]);
    return p ? { ...p, zoom: 17, objects: {}, kind: 'app' } : { bad: 'no_place' };
  }
  for (const k of ['ll', 'latlng', 'to']) {
    const p = pair(q.get(k));
    if (p) return { ...p, zoom: 17, objects: {}, kind: 'app' };
  }
  // The live map in a browser: /live-map?lat=…&lon=…
  const p = q.has('lat') && q.has('lon') ? point(q.get('lat'), q.get('lon')) : null;
  return p ? { ...p, zoom: 17, objects: {}, kind: 'app' } : { bad: 'no_place' };
}

const URL_RE = /waze:\/\/[^\s<>"'«»។]*|(?:https?:\/\/)?(?:www\.|beta\.|ul\.)?waze\.com\/[^\s<>"'«»។]*|(?:https?:\/\/)?(?:(?:www\.|maps\.)?google\.com(?:\.kh)?\/|maps\.app\.goo\.gl\/|goo\.gl\/maps\/|g\.co\/maps\/)[^\s<>"«»។]*/gi;

const KM_DIGITS = '០១២៣៤៥៦៧៨៩';
export const latinDigits = (s) => s.replace(/[០-៩]/g, (d) => String(KM_DIGITS.indexOf(d)));

const DMS = String.raw`(\d{1,3})\s*[°º]\s*(\d{1,2})\s*['′’]\s*(\d{1,2}(?:\.\d+)?)\s*(?:["″”]|'')?\s*`;
const DMS_RE = new RegExp(`${DMS}([NS])[\\s,]*${DMS}([EW])`, 'i');
const NUMBERS_RE = /(^|[^\d.,\-])((?:lat(?:itude)?\s*[:=]?\s*)?(-?\d{1,3}\.\d{3,})\s*°?\s*[NE]?(\s*[,;]\s*|\s+)(?:lon(?:g|gitude)?\s*[:=]?\s*)?(-?\d{1,3}\.\d{3,})(?:\s*°?\s*[EN]\b|°)?)(?![\d]|[.,]\d)/i;

/** Coordinates someone typed, in Latin or Khmer digits. Returns { lat, lon, rest } or null. */
export function typedPlace(text) {
  const t = latinDigits(text || '');
  const cut = (at, length) => `${text.slice(0, at)} ${text.slice(at + length)}`;
  const d = DMS_RE.exec(t);
  if (d) {
    const deg = (i) => Number(d[i]) + Number(d[i + 1]) / 60 + Number(d[i + 2]) / 3600;
    const p = point(/s/i.test(d[4]) ? -deg(1) : deg(1), /w/i.test(d[8]) ? -deg(5) : deg(5));
    if (p) return { ...p, rest: cut(d.index, d[0].length) };
  }
  const m = NUMBERS_RE.exec(t);
  if (!m) return null;
  const a = Number(m[3]), b = Number(m[5]);
  const rest = cut(m.index + m[1].length, m[2].length);
  // Some maps give the longitude first. In Cambodia the two can't be confused.
  if (inCambodia(a, b)) return { ...point(a, b), rest };
  if (inCambodia(b, a)) return { ...point(b, a), rest };
  // Two numbers with only a space between them may be anything, so those
  // count only when they land in Cambodia.
  const p = /[,;]/.test(m[4]) ? point(a, b) : null;
  return p && { ...p, rest };
}

/**
 * Reads one Telegram message. Returns { place, bad, note } where place may be
 * null, and note is the member's own text with links and the command removed.
 */
export function placeFromMessage(m, args) {
  const body = args !== undefined ? args : messageText(m);
  const note = cleanNote(body);
  const loc = m?.location || m?.venue?.location;
  if (loc) {
    const p = point(loc.latitude, loc.longitude);
    if (p) return { place: { ...p, zoom: 17, objects: {}, kind: 'location' }, note };
  }
  const urls = (messageText(m) || body).match(URL_RE) || [];
  for (const e of [...(m?.entities || []), ...(m?.caption_entities || [])]) if (e.type === 'text_link' && e.url) urls.push(e.url);
  let bad;
  for (const raw of urls) {
    const r = parseUrl(raw.replace(/[)\].,!?៖]+$/, ''));
    if (r?.kind) return { place: r, note };
    if (r?.bad) bad = r.bad;
  }
  const typed = typedPlace(body.replace(URL_RE, ' '));
  if (typed) {
    return { place: { lat: typed.lat, lon: typed.lon, zoom: 17, objects: {}, kind: 'typed' }, note: cleanNote(typed.rest) };
  }
  return { place: null, bad, note };
}

const DATE_RE = /\d{1,2}([-/.])\d{1,2}\1(?:19|20)\d{2}|(?:19|20)\d{2}([-/.])\d{1,2}\2\d{1,2}/g;

// Phone numbers go, whatever is typed between the digits. Dates, road numbers
// and a row of speeds stay.
function withoutPhones(text) {
  return text.replace(/\+?[(]?[\d០-៩][\d០-៩\s\-./()]{6,}[\d០-៩]/g, (run) => {
    const t = latinDigits(run).replace(DATE_RE, ' ').trim();
    const digits = t.replace(/\D/g, '');
    const phone = digits.length >= 8
      && (/^\(?(\+|0|855)/.test(t) || /\d{8}/.test(t) || /^\d{2,3}\D+\d{3}\D+\d{3,4}$/.test(t));
    return phone ? ' ' : run;
  });
}

/** Text without links, e-mail addresses, @names and phone numbers, so none is kept by accident. */
export function cleanNote(text) {
  return withoutPhones((text || '')
    .replace(/^\/\w+(@\w+)?/, ' ')
    .replace(URL_RE, ' ')
    .replace(/https?:\/\/\S+/gi, ' ')
    .replace(/\b(?:[a-z0-9-]+\.)+[a-z]{2,}\/\S*/gi, ' ')
    .replace(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g, ' ')
    .replace(/(^|[^\w])@\w{3,}/g, '$1'))
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[\s.,;:។៖]+$/, '')
    .trim();
}

/** Waze's own page about the button that copies an up-to-date link. */
export const PERMALINK_HELP = 'https://www.waze.com/discuss/t/permalink-waze-map-editor/379132';

/**
 * The saved place that has the same position as a Map Editor link. The address in the
 * browser can stay behind when the map moves, so such a link is often an old one.
 */
export const sameSpot = (place, list) => (place.kind === 'editor' && list.findLast((r) => ['lat', 'lon'].every((k) => r[k].toFixed(5) === place[k].toFixed(5)))) || null;

/** Editor link with only the place and the selected objects, no layer settings. */
export function editorUrl(r) {
  const q = ['env=row', `lat=${r.lat}`, `lon=${r.lon}`, `zoomLevel=${r.zoom || 17}`];
  const objects = typeof r.objects === 'string' ? JSON.parse(r.objects || '{}') : r.objects || {};
  for (const [k, v] of Object.entries(objects)) q.push(`${k}=${encodeURIComponent(v).replace(/%2C/g, ',')}`);
  return `https://www.waze.com/editor?${q.join('&')}`;
}

export function appUrl(r) {
  return `https://waze.com/ul?ll=${r.lat},${r.lon}&zoom=${r.zoom || 17}`;
}

export function groupMessageUrl(chatId, messageId, threadId) {
  const c = String(chatId);
  if (!c.startsWith('-100') || !messageId) return null;
  return `https://t.me/c/${c.slice(4)}/${threadId ? `${threadId}/` : ''}${messageId}`;
}
