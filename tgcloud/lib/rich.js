// Telegram's rich messages (Bot API 10.3): headings, tables, quotes, folding
// parts, maps and copy buttons. A text that starts with one of the block tags
// below is sent as a rich message; every other text is an ordinary one.

export const isRich = (s) => /^<(?:h3|p|table)\b/.test(s);

const attr = (s) => s.replace(/"/g, '&quot;');
/** A button inside the text that copies it. Telegram allows 256 characters. */
export const copy = (value, label = '📋') => `<tg-button type="copy_text" text="${attr(value)}">${label}</tg-button>`;
/** Something to copy, with its button beside it. value is HTML-escaped already. */
export const code = (value) => `<code>${value}</code> ${copy(value)}`;

export const h = (text) => `<h3>${text}</h3>`;
export const p = (text) => `<p>${text}</p>`;
export const foot = (text) => `<footer>${text}</footer>`;
export const quote = (text, by) => `<blockquote>${text}${by ? `<cite>${by}</cite>` : ''}</blockquote>`;
export const fold = (title, inside) => `<details><summary>${title}</summary>${inside}</details>`;
export const map = (r) => `<tg-map lat="${r.lat}" long="${r.lon}" zoom="${Math.max(13, Math.min(18, r.zoom || 17))}"/>`;

const row = (tag, cells) => `<tr>${cells.map((c, i) => (tag === 'th' || (tag === 'name' && i === 0) ? `<th align="left">${c}</th>` : `<td>${c}</td>`)).join('')}</tr>`;
/** Rows of name and value. */
export const facts = (rows) => `<table bordered striped compact>${rows.filter(Boolean).map((r) => row('name', r)).join('')}</table>`;
/** A list with a line of column names. */
export const table = (head, rows) => `<table bordered striped compact>${row('th', head)}${rows.map((r) => row('td', r)).join('')}</table>`;

/** The plain text of a help card, with its numbers, dots and small titles, as blocks. */
export function blocks(text) {
  const out = [];
  let list = null, para = [];
  const flush = () => {
    if (para.length) out.push(p(para.join('<br>')));
    if (list) out.push(`<${list.tag}>${list.items.map((x) => `<li>${x}</li>`).join('')}</${list.tag.slice(0, 2)}>`);
    para = []; list = null;
  };
  for (const line of text.split('\n')) {
    const item = /^(?:(\d{1,3})\.|[•-])\s+(.+)$/.exec(line);
    const title = /^<b>([^<]+)<\/b>$/.exec(line);
    if (item) {
      const kind = item[1] ? 'ol' : 'ul';
      if (list?.kind !== kind) {
        flush();
        list = { kind, tag: item[1] && item[1] !== '1' ? `ol start="${Number(item[1])}"` : kind, items: [] };
      }
      list.items.push(item[2]);
    } else if (title) {
      flush();
      out.push(`<h4>${title[1]}</h4>`);
    } else if (line.trim()) {
      if (list) flush();
      para.push(line);
    } else flush();
  }
  flush();
  return out.join('').replace(/<code>([^<]{1,250})<\/code>/g, (_, x) => code(x));
}

/** The same message in the few tags that captions and ordinary messages allow. */
export function classic(html) {
  if (!isRich(html)) return html;
  return html
    .replace(/ ?<tg-button\b[^>]*>[^<]*<\/tg-button>/g, '')
    .replace(/<\/?tg-button-row[^>]*>|<tg-map[^>]*>/g, '')
    .replace(/<ol(?: start="(\d+)")?>([\s\S]*?)<\/ol>/g, (_, from, inside) => { let n = Number(from || 1); return `${inside.replace(/<li>/g, () => `${n++}. `)}\n`; })
    .replace(/<li>/g, '• ').replace(/<\/li>/g, '\n').replace(/<ul>/g, '').replace(/<\/ul>/g, '\n')
    .replace(/<\/t[hd]>(?=<t[hd])/g, (t) => `${t} `)
    .replace(/<th[^>]*>([\s\S]*?)<\/th>/g, '<b>$1</b>').replace(/<\/?td[^>]*>/g, '')
    .replace(/<\/tr>/g, '\n').replace(/<\/?table[^>]*>|<tr>/g, (t) => (t === '</table>' ? '\n' : ''))
    .replace(/<h[34]>/g, '<b>').replace(/<\/h[34]>/g, '</b>\n')
    .replace(/<summary>/g, '<b>').replace(/<\/summary>/g, '</b>\n').replace(/<\/?details>/g, '')
    .replace(/<cite>/g, '\n— ').replace(/<\/cite>/g, '').replace(/<\/blockquote>/g, '</blockquote>\n')
    .replace(/<footer>/g, '<i>').replace(/<\/footer>/g, '</i>\n')
    .replace(/<br>/g, '\n').replace(/<p>/g, '').replace(/<\/p>/g, '\n\n').replace(/<hr\/>/g, '\n')
    .replace(/\n{3,}/g, '\n\n').trim();
}

/** The words of a message, also of a rich one. */
const PARTS = ['text', 'summary', 'caption', 'cells', 'items', 'blocks', 'credit'];
const words = (x) => (typeof x === 'string' ? x : Array.isArray(x) ? x.map(words).join(' ') : x && typeof x === 'object' ? PARTS.map((k) => words(x[k])).filter(Boolean).join(' ') : '');
export const messageText = (m) => m?.text || m?.caption || words(m?.rich_message?.blocks);
