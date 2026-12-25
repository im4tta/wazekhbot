import { bot } from '../lib/app.js';

export default async function () {
  const result = await bot.remind();
  console.log('remind', typeof result === 'string' ? result : result ? 'sent' : 'finished');
}
