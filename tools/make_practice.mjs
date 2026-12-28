// Builds practice.html: the bot's real code with a stand-in for Telegram, in
// one file that opens in any browser and needs no token and no internet.
// Usage: node tools/make_practice.mjs <folder with sql.js 1.x's dist files>
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const dist = process.argv[2] || join(root, 'node_modules/sql.js/dist');
const read = (p) => readFileSync(join(root, p), 'utf8');

const modules = [
  ['rich', 'tgcloud/lib/rich.js'],
  ['config', 'tgcloud/lib/config.js'], ['cards', 'tgcloud/lib/cards.js'], ['texts', 'tgcloud/lib/texts.js'],
  ['match', 'tgcloud/lib/match.js'], ['link', 'tgcloud/lib/link.js'], ['provinces', 'tgcloud/lib/provinces.js'],
  ['store', 'tgcloud/lib/store.js'], ['schools', 'tgcloud/lib/schools.js'], ['roadschools', 'tgcloud/lib/roadschools.js'], ['phnompenh', 'tgcloud/lib/phnompenh.js'], ['backup', 'tgcloud/lib/backup.js'], ['coach', 'tgcloud/lib/coach.js'], ['bot', 'tgcloud/lib/bot.js'],
  ['db', 'tests/support/sdk-db.mjs'], ['schema', 'tgcloud/schema.js'], ['telegram', 'tests/support/telegram.mjs'],
];

export function bundle() {
let code = 'const M = {};\n';
for (const [name, path] of modules) {
  const names = [];
  const src = read(path)
    .replace(/^import (\{[^}]+\}) from '([^']+)';$/gm, (_, what, from) => `const ${what} = M.${from.split('/').pop().replace(/\.m?js$/, '')};`)
    .replace(/^export (const|class|function|async function) (\w+)/gm, (_, kind, n) => { names.push(n); return `${kind} ${n}`; });
  if (/^(import|export) /m.test(src)) throw new Error(`${path} has an import or export this script can't handle`);
  code += `M.${name} = (() => {\n${src}\nreturn { ${names.join(', ')} };\n})();\n`;
}

return code;
}

if (process.argv[1] === import.meta.filename) {
const code = bundle();
const safe = (s) => s.replace(/<\/script/gi, '<\\/script');
const html = read('tools/practice.template.html')
  .replace('/*SQL*/', () => safe(readFileSync(join(dist, 'sql-wasm.js'), 'utf8')))
  .replace('/*WASM*/', () => readFileSync(join(dist, 'sql-wasm.wasm')).toString('base64'))
  .replace('/*BOT*/', () => safe(code));
writeFileSync(join(root, 'practice.html'), html);
console.log(`practice.html: ${Math.round(html.length / 1024)} KB`);
}
