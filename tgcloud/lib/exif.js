// The position inside a JPEG file: reads it, or adds one to a picture that has
// no such data. Files come from anyone, so every offset is checked.

const ascii = (v, at, n) => { let s = ''; for (let i = 0; i < n; i++) s += String.fromCharCode(v.getUint8(at + i)); return s; };

/** Where the Exif block starts, 0 when there is none, or null when this isn't a JPEG. */
function exifAt(v) {
  if (v.byteLength < 4 || v.getUint16(0) !== 0xffd8) return null;
  let at = 2;
  while (at + 10 <= v.byteLength) {
    const mark = v.getUint16(at);
    if (mark < 0xff01 || mark === 0xffda) return 0; // the picture itself starts
    if (mark === 0xffe1 && ascii(v, at + 4, 6) === 'Exif\0\0') return at + 10;
    at += 2 + v.getUint16(at + 2);
  }
  return 0;
}

/** { jpeg, exif, lat, lon } of the first part of a file. lat and lon only when they are there and make sense. */
export function readGps(bytes) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const out = { jpeg: false, exif: false };
  try {
    const base = exifAt(v);
    out.jpeg = base !== null;
    if (!base) return out;
    out.exif = true;
    const le = ascii(v, base, 2) === 'II';
    const u16 = (at) => v.getUint16(base + at, le), u32 = (at) => v.getUint32(base + at, le);
    const entries = (at) => Object.fromEntries(Array.from({ length: Math.min(u16(at), 200) }, (_, i) => [u16(at + 2 + i * 12), at + 2 + i * 12]));
    const gps = entries(u32(4))[0x8825];
    if (gps === undefined) return out;
    const tags = entries(u32(gps + 8));
    const read = (ref, tag, minus) => {
      const at = u32(tags[tag] + 8);
      const [d, m, s] = [0, 8, 16].map((o) => u32(at + o) / (u32(at + o + 4) || NaN));
      const x = d + m / 60 + (Number.isFinite(s) ? s : 0) / 3600;
      return ascii(v, base + tags[ref] + 8, 1) === minus ? -x : x;
    };
    if (![1, 2, 3, 4].every((k) => k in tags)) return out;
    const lat = read(1, 2, 'S'), lon = read(3, 4, 'W');
    if (Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && (lat || lon)) Object.assign(out, { lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) });
  } catch { /* cut off or damaged: no position */ }
  return out;
}

/** The same JPEG with a position in it, or null when it isn't a JPEG or already has Exif data. */
export function addGps(bytes, lat, lon) {
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (exifAt(v) !== 0) return null;
  const TIFF = 8 + 18 + 66 + 48; // header, first list, GPS list, two positions
  const out = new Uint8Array(bytes.length + 10 + TIFF);
  const w = new DataView(out.buffer);
  out.set(bytes.subarray(0, 2));
  w.setUint16(2, 0xffe1);
  w.setUint16(4, 8 + TIFF);
  [...'Exif\0\0MM'].forEach((c, i) => { out[6 + i] = c.charCodeAt(0); });
  const base = 12;
  const u16 = (at, x) => w.setUint16(base + at, x), u32 = (at, x) => w.setUint32(base + at, x);
  const entry = (at, tag, type, count) => { u16(at, tag); u16(at + 2, type); u32(at + 4, count); };
  u16(2, 42); u32(4, 8);
  u16(8, 1); entry(10, 0x8825, 4, 1); u32(18, 26);
  const g = 26, data = 92;
  u16(g, 5);
  entry(g + 2, 0, 1, 4); out[base + g + 10] = 2; out[base + g + 11] = 3;
  entry(g + 14, 1, 2, 2); out[base + g + 22] = (lat < 0 ? 'S' : 'N').charCodeAt(0);
  entry(g + 26, 2, 5, 3); u32(g + 34, data);
  entry(g + 38, 3, 2, 2); out[base + g + 46] = (lon < 0 ? 'W' : 'E').charCodeAt(0);
  entry(g + 50, 4, 5, 3); u32(g + 58, data + 24);
  [lat, lon].forEach((x, i) => {
    const all = Math.round(Math.abs(x) * 3600 * 1000); // thousandths of a second
    [[Math.floor(all / 3600000), 1], [Math.floor(all / 60000) % 60, 1], [all % 60000, 1000]].forEach(([a, b], k) => { u32(data + i * 24 + k * 8, a); u32(data + i * 24 + k * 8 + 4, b); });
  });
  out.set(bytes.subarray(2), base + TIFF);
  return out;
}
