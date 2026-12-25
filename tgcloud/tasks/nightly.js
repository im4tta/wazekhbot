import { bot } from '../lib/app.js';

export default async function (input) {
  const result = await bot.nightly(input);
  console.log('nightly', typeof result === 'string' ? result : result ? 'sent' : 'finished');
}
