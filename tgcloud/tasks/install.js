import { bot } from '../lib/app.js';

export default async function () {
  const result = await bot.install();
  console.log('install', typeof result === 'string' ? result : result ? 'sent' : 'finished');
}
