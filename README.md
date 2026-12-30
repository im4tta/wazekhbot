# Waze KH Help Bot

An unofficial Telegram bot for people who edit the Waze map of Cambodia. It answers map-editing questions in Khmer or English, and turns "please fix this road" into a numbered list that somebody finishes.

Version 1.2, 25 December 2026. The bot runs as @wazekhbot since 25 December 2026. The steps below are how it was put online, and how to do it again. `CHANGELOG.md` says what changed since 1.0 and 1.1.

## Try it now, without Telegram

Open `practice.html` in any browser. It runs the bot's real code with a pretend group, and nothing leaves the page. Switch between a new editor, a helper and an admin at the top. The lesson buttons open your lessons page too, so keep the `site` folder beside `practice.html`.

## Before you start

1. **The group owner agrees** to having the bot in the group.
2. **A senior editor reads the 20 cards** in `tgcloud/lib/cards.js`. Three of them wait for a ruling for Cambodia: `alley` (alley, passageway or pedestrian path), `levels` (levels and locks) and `names` (how to write road names in Khmer and English). They carry a note that says so until an admin sends `/card alley approve`, `/card levels approve` and `/card names approve`.
3. **A native Khmer speaker reads the Khmer** in `cards.js` and `texts.js`.
4. **You check Telegram's terms for Serverless** in BotFather. I found no published price, usage limits or statement on how its database is encrypted.

## Go live

You need Node.js 22.15 or newer on your computer.

**1. Create the bot (BotFather, on your phone or computer)**

- Send `/newbot`. Name: `ជំនួយផែនទី`. Pick a username that ends in `bot` and doesn't contain "waze", for example `map_help_kh_bot` if it is free.
- Leave privacy mode **on**. The bot then reads ordinary messages only in a group where it is an admin. There it posts map problems and questions about editing in the right topic (`/setup watch off` stops that).
- In the bot's settings, turn on **Serverless** and get the CLI access token.
- Don't paste that token in any chat, this one included. It goes only into your own terminal in the next step.

**2. Put the code online**

In this folder:

```sh
npm install
npx tgcloud login
npx tgcloud push
npx tgcloud migrate
npx tgcloud run tasks/install
npx tgcloud status
```

`login` asks for the token. `push` sends the code, the three schedules and the lessons page, `migrate` makes the database tables, and `install` sets the name, description and command menus in both languages. `status` should show the webhook in sync.

When you update the bot later, run `npm install`, `npx tgcloud push`, `npx tgcloud migrate` and `npx tgcloud run tasks/install` again. Version 1.1 adds one table and three columns, so don't skip `migrate`.

**3. Turn on the lessons page**

`push` also puts the page in `site/` online, on Telegram's own hosting, and prints its address: `https://app….tgcloud.ai/`.

- Copy that address into `learnUrl` in `tgcloud/lib/config.js`.
- Run `npx tgcloud push` and `npx tgcloud run tasks/install` once more.

Now the help cards have a **មើលមេរៀនមានរូប** button that opens the matching lesson inside Telegram, and a **មេរៀន** button sits beside the message box in private chats. Anyone who knows the page's address can open it, also outside Telegram.

In a group, Telegram allows such a button only as a link, so it first opens the private chat with the bot. To skip that step, open the bot's settings in BotFather, turn on its **Main Mini App** with the same address, and wait ten minutes. The bot notices by itself.

**4. Test in a small group of your own**

Make a private group with Topics turned on and three topics, and add the bot. Send each of these inside its topic:

```
/setup reports
/setup help
/setup tips
```

Then check these nine things on a phone:

- `/help mph` shows an answer that only you can see
- `/fix` with a Map Editor link makes a card in the reports topic
- replying `/fix` to someone else's message that has a link also works
- another person taps **ខ្ញុំធ្វើ**, then **រួចរាល់**, and you get a private message
- a voice note answered with `/save test ចំណងជើង` becomes a card you can listen to
- after a link in the private chat, a photo and a short text land on the same request
- `/forget` takes your name and photo off the card within a few minutes
- the lesson button on a card opens that lesson, the back button returns to the list, and dragging the road on the first page works
- long Khmer text and the buttons look right

If replying `/fix` doesn't bring the link along, take `'fix'` out of `hiddenCommands` in `tgcloud/lib/config.js`, then run `npx tgcloud push` and `npx tgcloud run tasks/install`.

When you're done, send `/setup reset` and then `/setup erase yes` in the test group. That clears the test requests, so real ones start at number 1.

**5. Move to the real group**

- Add the bot as an ordinary member. It needs no admin rights.
- Straight away, send the three `/setup` commands in **Map Issues & Reports**, **Help & Support** and **Tips & Resources**.
- In BotFather, turn off **Allow groups**, so nobody can add it elsewhere.
- Set the privacy policy in BotFather. The text is in `PRIVACY.md`; BotFather may ask for a link, so put it on a page of yours first.
- Post the launch message from `LAUNCH.md` when you and the owner are ready.

## Run it on a server of your own

The bot can also run without Telegram Serverless, on any server with Node.js 22.13 or newer, such as a Node.js plan at Anajak Cloud. It needs no other packages.

```sh
npm run server
```

This makes `dist/server`. Upload what is in it and follow `START-HERE.txt`. The token goes only into the file `.env` on the server. Records are in one SQLite file, `data.db`. It starts empty: records in Telegram's database don't come along.

The first start removes the bot's webhook, so messages no longer reach Telegram Serverless. The lessons page stays there. To go back, stop the server and run `npx tgcloud push`. Telegram Serverless still runs its timed tasks, so take the schedules out of `tgcloud.jsonc` there once its database works again; otherwise reminders could come twice.

## What members can do

| Send | What happens |
| --- | --- |
| `/menu` | The menu: everything below also has a button |
| `/help` or `/help` and a question | A help card, shown only to that member |
| `/fix` and a link, or as a reply | A numbered request in the reports topic |
| `/open` | The open requests, by province |
| `/mine` | Their own last 10 requests, with a button to take one back |
| `/quiz` | Short questions, in a private chat |
| `/lang` | Khmer or English |
| `/privacy`, `/forget` | What is stored, and delete it |

In a private chat no command is needed: a question gets an answer, and a link or location starts a request. Waze links, full Google Maps links, typed coordinates and Telegram locations all work. The bot can't open short Google Maps links, so it explains what to send instead. A photo or a few words sent right after the place go on the same request.

When a request is done, the person who asked gets a message with a button to open it again if the road still isn't right.

By itself, the bot welcomes new members, posts the open list on Friday at 6 PM, and posts one card with a quiz question on Tuesday at 5 PM. Both posts are easy to change in `tgcloud.jsonc` (times are UTC), and `/setup tips off` stops the Tuesday one.

## What admins can do

Any admin of the group can use these. Send `/card`, `/missed`, `/stats` and `/export` in the private chat to keep the group quiet.

| Send | What happens |
| --- | --- |
| `/save parking ចំណតរថយន្ត` as a reply | Makes that message or voice note a help card. A Khmer title alone is enough. Ask the speaker first. |
| `/card` | The list of cards, and how to change them. `/card 2` shows the next page. |
| `/missed` | Questions the bot couldn't answer, without names. Write the next card from these. |
| `/stats` | Numbers for the last 28 days, beside the plan's targets |
| `/close 12 14 already fixed` | Closes one or more requests. The people who asked are told, with the reason if you give one. |
| `/merge 12 9` | Puts request 12 into request 9. Whoever asked for 12 hears when 9 is done. |
| `/delete 12` | Removes a request for good |
| `/setup` | Choose the bot's topics, or see what is set |
| `/export` | A backup file with requests and cards, without names |

## Choices already made

These follow the plan's suggestions. All of them are in `tgcloud/lib/config.js` or one command away.

- Name: Waze KH Help Bot, "unofficial" in its description, no Waze logo
- Reads only what is sent to it
- Khmer first, English by choice
- 5 requests a day for each member (admins have no limit)
- A second report within 40 metres points to the first
- A taken request opens again after 3 days without news
- Names, IDs, photos and notes come off a request 90 days after it closes, and names come off the bot's other posts 90 days after posting

## Good to know

- The bot never reads or changes the Waze map. Waze's terms don't allow automated access, so "done" means a member said it is done.
- Province names near a border can be off by a kilometre or two, because the borders are simplified.
- To update the lessons, replace `lessons/lessons.html` with your new page, run `npm run site`, then `npx tgcloud push`. Lesson progress stays on each person's own device.
- The lessons page contains your group's invite link. Anyone who can see the page or this folder can use it.
- The [Road Check](https://greasyfork.org/scripts/612731) userscript has its own help card (`roadcheck` in `tgcloud/lib/cards.js`) and a section on the lessons page (`script` in `lessons/lessons.html`).
- The bot can't hear voice messages. It asks for text instead.

## For developers

```sh
npm test            # 124 tests, no internet needed
npm run site        # rebuild site/index.html from lessons/
npm i --no-save sql.js && npm run practice   # rebuild practice.html
```

**Without a group** the bot is a personal helper: a location or link sent in private is kept on that person's own list of places to fix. An admin can pause a connected group with **⏸ Pause this group** in `/setup`, and resume it later; the topics are kept.

**🌱 My Waze** (`tgcloud/lib/coach.js`) helps one editor in private: a small task a day, **🔎 Check my work** (five things to look over after editing, counted once a day), **⚠️ I found my mistake** (fix it, or copy a message for the team), a weekly goal in days of checking and never in edits, the edits left to the next level, and links into Waze's own forum and courses. **🏫 School zones** (`tgcloud/lib/schools.js`) lists schools where a public project says it built a safe school zone, plus any named by a local editor (shown as having no published source); the list holds names and sources but no coordinates, because the location, sign and speed must come from someone who checked. **Schools by national road** and **Schools near me** (`tgcloud/lib/roadschools.js`) add 242 public school grounds beside national roads as places to look. That list doesn't claim a school zone or a 30 limit. Its points only open the right spot, and a request uses only what the person recorded. Names come from the Ministry of Education list (2025-2026) and the points from OpenStreetMap (ODbL); `tools/make_road_schools.py` makes the file from the workbook. A location sent for "near me" is used once and not kept. Road Check can open a school with `t.me/<bot>?start=sc_<key>`. Five Phnom Penh schools (`tgcloud/lib/phnompenh.js`) are checked **one direction at a time**: evidence (seen on site or only from a picture), sign, speed, hours, start, end and photo. What sources say is shown apart, marked as not verified, with page numbers. The forum message holds only what was seen on site; a picture never becomes a request, and the rough lookup point is refused as the place of a sign. **💾 Backup** sends a member their own records as a file, once or every 7 days (with the `remind` task); sending the file back restores them after a question. Photos stay on Telegram, the file holds only their IDs. After a complete loss of the database, the setting `preview` has to be set again before anyone can restore. It reads nothing from Waze; members type in their edit count. Only the Telegram IDs in the setting `preview` see it, or everyone when it is `all`.

To try things without disturbing members, connect a second group: send `/setup` there and tap **🧪 Use as the test group**. `tgcloud/lib/groups.js` runs a second copy of the bot for it, with its own `test_` tables. New code still reaches both groups at once.

`tgcloud/lib/bot.js` holds all behaviour and takes the database, the Bot API and the clock as inputs. `tgcloud/lib/app.js` connects it to Telegram Serverless, so another host needs only its own version of that one file. Long jobs, like taking a name off many cards, are done 20 messages at a time: `tasks/cleanup.js` and `tasks/nightly.js` start themselves again until nothing is left. `lessons/telegram.js` is the only thing added to the lessons page: it opens the right lesson and uses Telegram's back button and links. Each card names its lesson with `lesson` in `cards.js`. The code uses Bot API 10.5 features (private replies in groups).

Checked here: the tests, against a stand-in for Telegram, and the practice page in a simulated browser, with thousands of button presses by a script. The map advice in the cards was compared with Waze's own help pages. Not checked: a real Telegram group, and the Khmer by a native speaker. That is what the steps above are for.

## Credits

Province borders: © OpenStreetMap contributors, ODbL 1.0, by way of geoBoundaries and @paramira/geo-packs. `provinces.js` keeps that license. `practice.html` includes sql.js (MIT). Waze is a trademark of its owner, and this bot is not made or supported by Waze.
