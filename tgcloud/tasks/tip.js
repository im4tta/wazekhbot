import { bot } from '../lib/app.js';

export default async function () {
  const result = await bot.tip();
  console.log('tip', typeof result === 'string' ? result : result ? 'sent' : 'finished');
}
