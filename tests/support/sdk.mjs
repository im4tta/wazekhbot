// Stand-in for 'sdk', so the test can load handlers and tasks as they are.
import { makeDb } from './db.mjs';
import { makeTelegram, makeCache, makeKv } from './telegram.mjs';
const now = () => Math.floor(Date.now() / 1000);
export const db = makeDb();
export const telegram = makeTelegram({ now });
export const api = telegram.api;
export const cache = makeCache(now);
export const kv = makeKv();
export class InputFile { constructor(data, name, options) { Object.assign(this, { data, name, options }); } }
export const enqueued = [];
export const tasks = { async enqueue(name, input = {}, options = {}) { enqueued.push([name, input, options]); } };
