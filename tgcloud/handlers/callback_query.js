import { bot } from '../lib/app.js';

export default async function (payload) {
  await bot.onCallback(payload);
}
