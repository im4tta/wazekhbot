// Puts everything a server needs into dist/server: npm run server
import { cpSync, mkdirSync, readFileSync, rmSync, writeFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = join(import.meta.dirname, '..');
const out = process.argv[2] || join(root, 'dist/server');
rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
for (const f of ['index.mjs', 'sdk.mjs', 'schema.mjs', 'START-HERE.txt']) cpSync(join(root, 'server', f), join(out, f));
cpSync(join(root, 'tgcloud'), join(out, 'bot'), { recursive: true });
// The bot's files import 'sdk'; here that is a file beside them.
const point = (dir, up) => {
  for (const f of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, f.name);
    if (f.isDirectory()) { point(path, `../${up}`); continue; }
    writeFileSync(path, readFileSync(path, 'utf8').replace(/from 'sdk\/db'/g, `from '${up}schema.mjs'`).replace(/from 'sdk'/g, `from '${up}sdk.mjs'`));
  }
};
point(join(out, 'bot'), '../');
const settings = readFileSync(join(root, 'tgcloud.jsonc'), 'utf8');
const list = [...settings.matchAll(/"task": "(\w+)", "cron": "([^"]+)"/g)].map(([, task, cron]) => ({ task, cron }));
if (!list.length || list.some(({ cron }) => !/^\d+ \d+ \* \* (\*|[A-Z]{3})$/.test(cron))) throw new Error('a schedule that server/index.mjs cannot read');
writeFileSync(join(out, 'schedules.mjs'), `export default ${JSON.stringify(list, null, 2)};\n`);
writeFileSync(join(out, 'package.json'), `${JSON.stringify({ name: 'waze-kh-help-bot', private: true, type: 'module', main: 'index.mjs', scripts: { start: 'node index.mjs' }, engines: { node: '>=22.13' } }, null, 2)}\n`);
// Many panels start index.js and offer no other name.
writeFileSync(join(out, 'index.js'), "import './index.mjs';\n");
console.log(`${out}: ready`);
