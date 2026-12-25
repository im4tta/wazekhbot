// Builds site/index.html, the page that opens inside Telegram: your lessons
// page as it is, plus the small script in lessons/telegram.js.
// To update the lessons, replace lessons/lessons.html and run: npm run site
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

export function buildSite() {
  const page = read('lessons/lessons.html');
  if (page.split('</head>').length !== 2) throw new Error('lessons.html needs exactly one </head>');
  const add = `<script src="https://telegram.org/js/telegram-web-app.js"></script>\n<script>\n${read('lessons/telegram.js')}</script>\n</head>`;
  return page.replace('</head>', () => add);
}

if (process.argv[1] === import.meta.filename) {
  mkdirSync(join(root, 'site'), { recursive: true });
  const html = buildSite();
  writeFileSync(join(root, 'site/index.html'), html);
  console.log(`site/index.html: ${Math.round(Buffer.byteLength(html) / 1024)} KB`);
}
