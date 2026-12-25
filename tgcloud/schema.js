// Every table but members exists twice: test_... holds the test group's data
// (see lib/groups.js).
import { table, integer, real, text, index } from 'sdk/db';

// One row per setting: the group, its topics and small counters of the bot itself.
const makeSettings = (test = '') => table(`${test}settings`, {
  key: text('key').primaryKey(),
  value: text('value').notNull(),
});
export const settings = makeSettings();
export const testSettings = makeSettings('test_');

export const members = table('members', {
  id: integer('id').primaryKey(), // Telegram user id
  lang: text('lang').notNull(),
});

// A report that is still missing its place or its type. Removed after a day.
const makeDrafts = (test = '') => table(`${test}drafts`, {
  id: integer('id').primaryKey(),
  userId: integer('user_id').notNull(),
  lat: real('lat'),
  lon: real('lon'),
  zoom: integer('zoom'),
  objects: text('objects'),
  note: text('note'),
  photo: text('photo'),
  apart: integer('apart').default(0), // 1: the member said it isn't the open request nearby
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  byUser: index(`${test}idx_drafts_user`).on(t.userId),
}));

const makeRequests = (test = '') => table(`${test}requests`, {
  id: integer('id').primaryKey(),
  lat: real('lat').notNull(),
  lon: real('lon').notNull(),
  zoom: integer('zoom'),
  objects: text('objects'),
  type: text('type').notNull(),
  province: text('province'),
  note: text('note'),
  photo: text('photo'),
  hasPhoto: integer('has_photo').default(0),
  stale: integer('stale').default(0), // the card in the group is behind: 1 text, 2 text and photo
  status: text('status').notNull(), // open, taken, high, done, merged, closed, deleted
  askerId: integer('asker_id'),
  askerName: text('asker_name'),
  helperId: integer('helper_id'),
  helperName: text('helper_name'),
  mergedInto: integer('merged_into'),
  chatId: integer('chat_id'),
  threadId: integer('thread_id'),
  messageId: integer('message_id'),
  createdAt: integer('created_at').notNull(),
  firstTakenAt: integer('first_taken_at'),
  takenAt: integer('taken_at'),
  closedAt: integer('closed_at'),
}, (t) => ({
  byStatus: index(`${test}idx_requests_status`).on(t.status),
  byAsker: index(`${test}idx_requests_asker`).on(t.askerId),
}));

// Other messages in the group that name a member, so /forget can take the name
// off again. html holds a mark where each name goes; people is a JSON list of
// [Telegram ID, name], and null for someone whose name is gone.
const makePosts = (test = '') => table(`${test}posts`, {
  id: integer('id').primaryKey(),
  chatId: integer('chat_id').notNull(),
  messageId: integer('message_id').notNull(),
  kind: text('kind').notNull(), // question, notice, weekly, welcome
  request: integer('request'),
  html: text('html').notNull(),
  people: text('people').notNull(),
  stale: integer('stale').default(0),
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  byTime: index(`${test}idx_posts_time`).on(t.createdAt),
}));

// Admin changes to the cards in lib/cards.js, and cards made with /save.
const makeCards = (test = '') => table(`${test}cards`, {
  key: text('key').primaryKey(),
  titleKm: text('title_km'),
  titleEn: text('title_en'),
  km: text('km'),
  en: text('en'),
  phrases: text('phrases'),
  hidden: integer('hidden').default(0),
  approved: integer('approved').default(0),
  voice: text('voice'),
  voiceBy: integer('voice_by'),
  updatedAt: integer('updated_at').notNull(),
});
export const cards = makeCards();
export const testCards = makeCards('test_');
export const posts = makePosts();
export const testPosts = makePosts('test_');
export const requests = makeRequests();
export const testRequests = makeRequests('test_');
export const drafts = makeDrafts();
export const testDrafts = makeDrafts('test_');

// Questions, without who asked. state: hit, miss, posted
const makeQuestions = (test = '') => table(`${test}questions`, {
  id: integer('id').primaryKey(),
  text: text('text').notNull(),
  state: text('state').notNull(),
  createdAt: integer('created_at').notNull(),
}, (t) => ({
  byState: index(`${test}idx_questions_state`).on(t.state),
}));

// Totals per day, never per person: asked, hit, joined, steps
const makeCounters = (test = '') => table(`${test}counters`, {
  key: text('key').primaryKey(), // "asked:2026-12-25"
  n: integer('n').notNull(),
});
export const counters = makeCounters();
export const testCounters = makeCounters('test_');
export const questions = makeQuestions();
export const testQuestions = makeQuestions('test_');
