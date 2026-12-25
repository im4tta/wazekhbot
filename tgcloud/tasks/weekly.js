import { bot } from '../lib/app.js';

export default async function () {
  const result = await bot.weekly();
  console.log('weekly', typeof result === 'string' ? result : result ? 'sent' : 'finished');
}
