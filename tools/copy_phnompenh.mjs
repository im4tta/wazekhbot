// Copies tgcloud/lib/phnompenh.js into Road Check, between its two marker lines.
// Usage: node tools/copy_phnompenh.mjs <road-check.user.js>
import { readFileSync, writeFileSync } from 'node:fs';

const file = process.argv[2];
if (!file) throw new Error('Which road-check.user.js?');
const from = readFileSync(new URL('../tgcloud/lib/phnompenh.js', import.meta.url), 'utf8');
const list = from.replace(/^\/\/ Road Check holds a copy.*$/m, '// A copy of tgcloud/lib/phnompenh.js in im4tta/wazekhbot. Change it there.').replace('export const PHNOM_PENH', 'const ROAD_CHECK_PHNOM_PENH').trim();
const old = readFileSync(file, 'utf8');
const parts = /\/\* PHNOM PENH START \*\/[\s\S]*?\/\* PHNOM PENH END \*\//;
if (!parts.test(old)) throw new Error('The marker lines are missing.');
writeFileSync(file, old.replace(parts, () => `/* PHNOM PENH START */\n${list}\n/* PHNOM PENH END */`));
