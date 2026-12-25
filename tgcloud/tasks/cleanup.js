import { bot } from '../lib/app.js';

// Takes names and photos off the group's messages after /forget. The bot starts
// it by itself when there are more messages than one run should edit.
export default async function (input) {
  await bot.cleanup(input);
  console.log('cleanup finished');
}
