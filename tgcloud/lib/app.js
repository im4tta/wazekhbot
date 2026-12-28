// Connects the bot to Telegram Serverless.
import { db, api, cache, kv, tasks, InputFile } from 'sdk';
import { createBots } from './groups.js';
import { makeNotes } from './notes.js';
import { tellWhenDown } from './down.js';

const utf8 = (s) => {
  const out = [];
  for (const ch of s) {
    const c = ch.codePointAt(0);
    if (c < 0x80) out.push(c);
    else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 63));
    else if (c < 0x10000) out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
    else out.push(0xf0 | (c >> 18), 0x80 | ((c >> 12) & 63), 0x80 | ((c >> 6) & 63), 0x80 | (c & 63));
  }
  return new Uint8Array(out);
};

const log = (text) => console.log(text);
const makeFile = (data, name, type = 'application/json') => new InputFile(typeof data === 'string' ? utf8(data) : data, name, { type });
const notes = makeNotes({ kv, api, makeFile, log });

const bots = createBots({
  db,
  api,
  cache,
  notes,
  makeFile,
  later: (task, input, seconds) => tasks.enqueue(task, input, { delay: seconds }),
  log,
});

export const bot = tellWhenDown(bots, { db, api, cache, notes, log });
