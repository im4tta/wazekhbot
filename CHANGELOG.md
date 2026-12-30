# What changed

## Unreleased

- **A warning for an old link.** When a Map Editor link has the same position as a place you already saved, the bot says so and doesn't save it again. The address in the browser can stay behind when the map moves, so it explains the Permalink button. ➕ Save it anyway keeps the place.
- **A server of your own.** `npm run server` makes a package that runs the same bot on any Node.js server, with its records in one SQLite file, for when Telegram's database is down.
- **Field notes.** Send a location or a Waze link in private, choose the issue (speed limit, missing road, school zone sign, hazard and more), then add a note and pictures. Pictures sent as files keep their GPS position; ordinary photos come back as files with the position of the note. The list can be downloaded as GeoJSON for Road Check or QGIS. Notes are kept in `kv`, so they work while the database is down.
- **Careful work, not many edits.** The weekly goal in My Waze was a number of edits. Now it is the number of days you check your own work. 🔎 Check my work has five things to look over after editing. ⚠️ I found my mistake says what to do, and gives a message to copy for the team. Older records and backup files still work.
- **Backup of My Waze.** 💾 Backup sends your own records as a file, once or every 7 days. Send the file back to restore them. The file is checked, and nothing changes before you confirm.
- **A clear message when the database is down.** In a private chat the bot now says so, in both languages, instead of staying silent. It stays quiet in groups.
- **Five Phnom Penh schools, one direction at a time.** Evidence, sign, speed, hours, start, end and photo for each direction, beside what sources say and what is still unclear. Only what you saw on site goes into the message for the forum. Earlier records are kept and shown. Roads and districts of four schools are more exact, and Prek Leap is on National Road 6A.
- **Schools beside national roads.** 242 public school grounds to check, by road number or nearest first, with the same steps as the project schools: location, sign, speed, photo, request. A list of the schools you checked, and a 🏁 mark for zones that are in Waze now. The list never says that a zone exists.
- **School zones.** Eight schools from published safe school zone projects (one still only planned), and one named by a local editor, to visit and check. The bot records the location, sign, speed and a photo, then writes a request to post on Waze's Cambodia forum.
- **Pausing a group.** While paused, the bot reads and posts nothing there and works as a personal helper. Places sent in private go on your own list of places to fix, with notes and photos.
- **My Waze (preview).** A private screen with one small editing task a day, progress to the next level, a weekly goal in days of checking your own work, an optional reminder and steps into the official Waze forum and courses. Only chosen people see it for now.
- **A test group beside the real one.** It has its own requests, cards, questions and numbers, and gets no timed posts. In private chats, test mode is marked 🧪 and ends after a day.
- **Tips and Tricks topic.** A button in the setup creates the topic and sends the weekly tip there.
- **Buttons instead of commands.** One menu leads to everything, and every screen leads back to it. Private chats have a menu button and a location button under the message box. Admins set up the group, manage requests and cards, and see the numbers with buttons. An admin can post and pin the menu in a topic, and move the bot to another group. Telegram's command list now shows only /menu, plus /fix in groups and /setup and /save for admins. The old commands still work.
- **The bot sorts the group's chat.** As a group admin it sees ordinary messages. A map link or coordinates with a problem become a request in the topic for requests. A question about map editing asked elsewhere is posted in the topic for questions, with the matching help card. Other messages are ignored and not stored. `/setup watch off` turns this off, and `/setup` shows whether it works.
- **Road Check.** The userscript has its own help card with install steps, and a section on the lessons page (first page and Tools). It replaces the `roadCheckUrl` setting.
- **Rich messages.** Request cards, lists, statistics, setup help and help cards use Telegram's headings, tables, quotes, folding parts and maps. Copy buttons give the coordinates, the Map Editor link and example commands. If Telegram refuses a rich message, the bot sends the same words as an ordinary one.
- **Clearer messages.** Request numbers, places, labels and numbers are bold, and notes and questions are shown as quotes. Example commands can be copied with a tap.
- `tasks/install` fits the hosting's 3-second limit.
- The bot is now called Waze KH Help Bot.
- The bot is live, and `learnUrl` holds the address of its lessons page.

## 1.2.0, 25 December 2026

- **The lessons page opens inside Telegram** as a Mini App, hosted by Telegram beside the bot. Your page is unchanged in `lessons/lessons.html`.
- 17 of the 19 help cards have a button to the matching lesson, in the reader's language. The first message and the private chat's menu button open the whole page.
- In groups the button works too: by way of the private chat, or straight in once the Main Mini App is on in BotFather.
- `/privacy` says that lesson progress stays on the person's own device.
- The practice page opens the lessons too.
- 68 tests, up from 62. Nothing changes in the database.

## 1.1.0, 25 December 2026

### Fixed

- **/forget now reaches everything.** Before, a name could stay on cards older than the newest 15, on a posted question, on a "done" notice under a card and in the Friday thank-you. A photo could stay after `/delete` when the request was older than 48 hours.
- **Limits hold.** Opening several places first could get past the daily limit and the "somebody already reported this" check.
- **People hear what happens.** Someone whose request was closed or merged by an admin got no message. Now they do, and so does the person who was working on it.
- **Merging** into a closed request is refused, and requests merged earlier follow along.
- **`/open`** shows the list to members of the group only.
- **`/missed` and `/export`** never answer where the whole group can read it.
- **Text after a link** no longer turns into a separate question, and a photo after a link is no longer lost.
- **Long lists** (`/missed`, `/card`, all topics) are cut between lines and shown in pages, so Telegram doesn't refuse them.
- Khmer digits work in admin commands. Emoji and Khmer letters are never cut in half.
- Replies to other bots are left alone. An album counts as one report. Old or broken buttons can't stop the bot.
- A weekly tip that couldn't be sent comes again the next week.
- The cards say what Waze's own help says about when an edit appears, no speed sign, and Save or Send for review.

### New

- 7 help cards: drawing a road, sending edits, when an edit appears, deleting a road, roundabouts and bridges, road names in Khmer and English, and things you report while driving. `names` waits for a ruling for Cambodia, like `alley` and `levels`.
- `/mine`: see your own requests and take one back.
- "Not right yet, open it again" on the message that says a request is done.
- Google Maps links and typed coordinates work, and short links get an explanation.
- `/close` takes several numbers and a reason.
- `/save` works with only a Khmer title.
- The Friday post has a button that opens the whole list.
- `/lang en` and `/lang km` switch at once.

### For developers

- New table `posts`, new columns `drafts.apart`, `requests.stale`; run `npx tgcloud migrate` after `push`.
- New task `cleanup`. It starts itself, so it has no schedule.
- 62 tests, up from 37.

## 1.0.0

First version.
