// Lets Node load the bot's files, which import the platform's 'sdk'.
import { registerHooks } from 'node:module';
const map = { 'sdk/db': './support/sdk-db.mjs', sdk: './support/sdk.mjs' };
registerHooks({
  resolve(name, ctx, next) {
    return map[name] ? { url: new URL(map[name], import.meta.url).href, shortCircuit: true } : next(name, ctx);
  },
});
