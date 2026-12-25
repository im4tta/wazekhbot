// Everything you may want to change is in this file.
// After a change: npx tgcloud push, then npx tgcloud run tasks/install

export const config = {
  // Name and texts shown on the bot's profile (set by tasks/install).
  name: { km: 'Waze KH Help Bot', en: 'Waze KH Help Bot' },

  // Language for people who haven't chosen one: 'km' or 'en'.
  defaultLang: 'km',

  // Phnom Penh is UTC+7 all year.
  utcOffsetHours: 7,

  // Limits that keep spam out.
  requestsPerDay: 5,
  actionsPerMinute: 20,
  noteMaxLength: 200,

  // A new report this close to an open one is treated as the same place.
  nearMetres: 40,
  // "What needs fixing near here" looks this far.
  nearbyKm: 25,

  // Someone who took a request has this long before it opens again.
  staleDays: 3,

  // How long names and Telegram IDs stay on a closed request, and how long
  // unanswered questions are kept.
  keepPeopleDays: 90,
  keepQuestionsDays: 90,

  // Friday list.
  weeklyMaxItems: 8,

  // The lessons page, opened inside Telegram from the help cards. 'npx tgcloud
  // push' puts it online and prints its address (https://app….tgcloud.ai/).
  // Copy that address here. While this is empty, the bot shows no lesson buttons.
  learnUrl: 'https://app9117453304.tgcloud.ai/',

  // Shows a "Road Check" button on the lessons card. Off until you turn it on.
  // The address is 'https://greasyfork.org/scripts/612731'
  roadCheckUrl: '',

  // Topics on one page of the full list, and cards on one page of /card.
  topicsPerPage: 30,
  cardsPerPage: 25,

  // Messages the bot edits in one go before it leaves the rest for a moment later.
  batch: 20,

  // Commands whose text stays hidden from the rest of the group. If replying
  // /fix to someone's message doesn't work well in your test group, take
  // 'fix' out of this list and run tasks/install again.
  hiddenCommands: ['help', 'fix', 'open', 'mine', 'quiz', 'lang', 'privacy', 'forget', 'missed', 'stats', 'export'],
};
