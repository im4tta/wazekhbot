// "My Waze": a private screen that helps one editor do a little every day and
// take part in Waze's own community. The editing, the forum and the courses
// all stay on Waze; this only reminds and links. Edit counts are typed in by
// the member, nothing is read from Waze.
//
// Only people listed in the setting 'preview' (Telegram IDs, comma-separated;
// or 'all') see it.
import { h, p, facts, foot, fold, map, quote, copy } from './rich.js';
import { SCHOOLS } from './schools.js';
import { PHNOM_PENH } from './phnompenh.js';
import { ROAD_SCHOOLS, SCHOOL_PROVINCES } from './roadschools.js';
import { makeBackup, readBackup, MAX_FILE } from './backup.js';
import { editorUrl, metresBetween, sameSpot, PERMALINK_HELP } from './link.js';

const DISCUSS = 'https://www.waze.com/discuss/t/';
export const EDITOR = 'https://www.waze.com/editor?env=row';
// Waze Help, "View your map editor level". Levels 2 and 3 come by themselves.
const LEVELS = [[2, 3000], [3, 25000], [4, 100000], [5, 250000], [6, 500000]];
/** Days a week to look over one's own work. A number of edits is never a goal here. */
export const AIMS = [1, 2, 3, 5];

/** The self-check after editing. Every line has to be ticked. */
export const CHECKS = [
  { km: 'បានចុច Save ឬ Send for review ហើយគ្មានអ្វីនៅសល់ដែលមិនទាន់ Save', en: 'I pressed Save or Send for review, and nothing is left unsaved' },
  { km: 'បានបើក Map Editor ឡើងវិញ ហើយមើលកន្លែងដែលខ្ញុំកែម្ដងទៀត', en: 'I reloaded the editor and looked again at each place I changed' },
  { km: 'ផ្លូវភ្ជាប់គ្នា ហើយទិសដៅ និងព្រួញបត់ត្រឹមត្រូវ', en: 'The roads are joined, and directions and turn arrows are right' },
  { km: 'ឈ្មោះ ប្រភេទ និងល្បឿន មកពីអ្វីដែលខ្ញុំដឹង ឬឃើញ មិនមែនស្មាន', en: 'Names, types and speeds are what I know or saw, not a guess' },
  { km: 'បានបើករូបភាពផ្កាយរណប និងស្រទាប់ (layers) ដើម្បីប្រៀបធៀប', en: 'I compared with the satellite picture and other layers' },
];
const ALL_CHECKED = (1 << CHECKS.length) - 1;

/** Steps into the official community. Keys are stored, so don't rename them. */
export const STEPS = [
  { key: 'hello', km: 'សួស្ដីក្នុងវេទិកា Waze កម្ពុជា', en: 'Say hello on the Waze Cambodia forum', url: `${DISCUSS}cambodia-wazers-welcome/48494` },
  { key: 'names', km: 'អានវិធីដាក់ឈ្មោះផ្លូវនៅកម្ពុជា', en: 'Read the naming advice for Cambodia', url: `${DISCUSS}rules-and-best-practices-for-name-of-road-and-place-in-waze-cambodia/414217` },
  { key: 'avoid', km: 'អានអំពីការកែដែលគួរជៀសវាង', en: 'Read “Edits to avoid”', url: `${DISCUSS}edits-to-avoid/377957` },
  { key: 'course', km: 'រៀនវគ្គផ្លូវការរបស់ Waze', en: 'Take an official Waze course', url: 'https://skillshop.exceedlms.com/student/catalog/list?category_ids=10277-waze-communities' },
  { key: 'forum', km: 'តាមដានវេទិកាកម្ពុជា', en: 'Follow the Cambodia forum', url: 'https://www.waze.com/discuss/c/editors/cambodia/4161' },
  { key: 'levels', km: 'មើលរបៀបឡើងកម្រិត', en: 'See how levels work', url: 'https://support.google.com/waze/answer/6264191' },
];

/** One small job a day. card: a help card that shows how. */
export const TASKS = [
  { card: 'connect', km: 'រកផ្លូវ 3 ដែលមិនភ្ជាប់គ្នានៅជិតផ្ទះអ្នក ហើយភ្ជាប់វា។', en: 'Find 3 roads near your home that aren’t joined, and join them.' },
  { card: 'none', km: 'រកផ្លូវ 10 ដែលគ្មានឈ្មោះ។ បើមិនស្គាល់ឈ្មោះ សូមដាក់ Street → None។', en: 'Find 10 roads without a name. If you don’t know the name, set Street to None.' },
  { url: 'https://www.waze.com/discuss/c/editors/cambodia/4161', km: 'បើកវេទិកា Waze កម្ពុជា អានប្រធានបទមួយ ហើយឆ្លើយ ឬសួរអ្វីមួយ។', en: 'Open the Waze Cambodia forum, read one topic, and reply or ask something.' },
  { card: 'draw', km: 'គូរផ្លូវ 5 ដែលខ្វះ នៅកន្លែងដែលអ្នកស្គាល់ ឬធ្លាប់បើកបរ។', en: 'Draw 5 missing roads in a place you know or have driven.' },
  { card: 'direction', km: 'ពិនិត្យទិសដៅផ្លូវ 5 នៅកន្លែងដែលអ្នកធ្វើដំណើររាល់ថ្ងៃ។', en: 'Check the direction of 5 roads you use every day.' },
  { open: true, km: 'ទទួលសំណើមួយពីក្រុម ហើយកែវាឱ្យរួច។', en: 'Take one open request from the group and finish it.' },
  { zones: true, km: 'ជ្រើសរើសសាលាមួយដែលមានតំបន់សុវត្ថិភាព ទៅពិនិត្យស្លាក ហើយកត់ត្រាអ្វីដែលអ្នកឃើញ។', en: 'Pick one school with a safe school zone, check its signs, and record what you see.' },
  { card: 'speed', km: 'ដាក់ល្បឿនកំណត់លើផ្លូវ 3 ដែលអ្នកបានឃើញស្លាកដោយផ្ទាល់។', en: 'Add the speed limit on 3 roads where you have seen the sign yourself.' },
  { card: 'shape', km: 'កែរូបរាងផ្លូវ 5 ឱ្យត្រូវនឹងរូបភាពផ្កាយរណប។', en: 'Fix the shape of 5 roads so they follow the satellite picture.' },
  { url: 'https://skillshop.exceedlms.com/student/catalog/list?category_ids=10277-waze-communities', km: 'រៀនមេរៀនមួយក្នុងវគ្គផ្លូវការរបស់ Waze។', en: 'Do one lesson of an official Waze course.' },
  { card: 'names', km: 'ពិនិត្យឈ្មោះផ្លូវ 5៖ ឈ្មោះពេញ គ្មានអក្សរកាត់ និងមិនលាយភាសា។', en: 'Check 5 road names: written in full, no short forms, languages not mixed.' },
  { card: 'driving', km: 'បើក Waze ពេលធ្វើដំណើរថ្ងៃនេះ ហើយកត់កន្លែងខុសមួយ ដើម្បីកែពេលក្រោយ។', en: 'Keep Waze open on today’s trip and note one mistake to fix later.' },
  { url: `${DISCUSS}edits-to-avoid/377957`, km: 'អាន “Edits to avoid” រួចពិនិត្យការកែចុងក្រោយរបស់អ្នក។', en: 'Read “Edits to avoid”, then look over your last edits.' },
];

// Takes the place of "take an open request" when there is no group.
const OWN_PLACE = { places: true, km: 'កែកន្លែងមួយពីបញ្ជីរបស់អ្នក។ បើបញ្ជីទទេ សូមរក្សាទុកកន្លែងមួយដែលអ្នកឃើញខុសថ្ងៃនេះ។', en: 'Fix one place from your list. If it’s empty, save one mistake you see today.' };
// Schools beside national roads, in the same shape as the project schools. Their
// point only opens the right spot; a request uses what the person recorded.
const BESIDE = ROAD_SCHOOLS.map(([key, road, km, en, , province, district, lat, lon, unsure]) => ({
  key, road, km, en, lat, lon, unsure: Boolean(unsure),
  where: [`${district}, ${SCHOOL_PROVINCES[province][0]}`, `${district}, ${SCHOOL_PROVINCES[province][1]}`],
}));
const ALL_SCHOOLS = new Map([...SCHOOLS, ...BESIDE].map((s) => [s.key, s]));
const ROADS = [...new Set(BESIDE.map((s) => s.road))].sort((a, b) => parseInt(a, 10) - parseInt(b, 10) || a.localeCompare(b));
// These five are checked one direction at a time, with evidence for each.
const GUIDES = new Map(PHNOM_PENH.map((g) => [g.key, g]));
const MAX_PLACES = 100;
const PER_PAGE = 8;

const X = {
  km: {
    zones: '🏫 តំបន់សាលារៀន', zonesText: 'គម្រោងសាធារណៈ ឬអ្នកកែក្នុងស្រុកបាននិយាយថា សាលាទាំងនេះមានតំបន់សុវត្ថិភាព។ សូមទៅមើលផ្ទាល់ រួចកត់ត្រាអ្វីដែលអ្នកឃើញ។', zonesNote: 'កុំចម្លងទីតាំងពីផែនទីផ្សេង។ ពិនិត្យពេលឈប់ កុំពិនិត្យពេលកំពុងបើកបរ។',
    zWhere: 'ទីកន្លែង', zBy: 'គម្រោង', zLocal: 'អ្នកកែក្នុងស្រុកប្រាប់ មិនទាន់រកឃើញប្រភពផ្សាយ', zSays: 'គម្រោងប្រកាស', zPlanned: 'គម្រោងផែនការ មិនទាន់បញ្ជាក់ថារួចរាល់', zPlace: 'ទីតាំង', zSign: 'ស្លាកតំបន់សាលា', zSpeed: 'ល្បឿនលើស្លាក', zPhoto: 'រូបថត', yes: 'មាន', no: 'គ្មាន', notYet: 'មិនទាន់ពិនិត្យ', noSpeed: 'មិនមានសរសេរ',
    zHere: '📍 ដាក់ទីតាំង', zSignYes: '🪧 មានស្លាក', zSignNo: '🚫 គ្មានស្លាក', zSource: '🔗 ប្រភព', zAgain: '↺ ចាប់ផ្ដើមឡើងវិញ', zForum: '💬 បើកវេទិកាកម្ពុជា', zNoText: 'គ្មានល្បឿន',
    zAsk: 'ពេលនៅមុខសាលា ចុច <b>📍 ផ្ញើទីតាំងរបស់ខ្ញុំ</b> ខាងក្រោម។ ឬរកសាលានៅក្នុង Waze Map Editor ហើយផ្ញើតំណមកខ្ញុំ។ បន្ទាប់មកអាចផ្ញើរូបថតស្លាក។', zGoogle: 'សម្រាប់តំបន់សាលារៀន សូមកុំប្រើតំណ Google Maps។ ផ្ញើទីតាំងរបស់អ្នក ឬតំណ Waze។',
    zReady: 'រួចរាល់! ចម្លងសារនេះ ហើយដាក់ក្នុងវេទិកា ដើម្បីឱ្យអ្នកកែដែលមានកម្រិតខ្ពស់ជាងដាក់ School Zone។', zNone: 'អរគុណ! បើគ្មានស្លាក សូមកុំស្នើ School Zone នៅឡើយ។ គ្រាន់តែមានសាលា មិនទាន់គ្រប់គ្រាន់ទេ។', zCopy: '📋 ចម្លង', zDone: 'សាលាបានពិនិត្យ',
    zNear: '📍 សាលានៅជិតខ្ញុំ', zRoads: '🛣 សាលាតាមផ្លូវជាតិ', zMine: '📋 សាលាដែលខ្ញុំបានពិនិត្យ', zProjects: 'សាលាដែលមានគម្រោង៖', zNearAsk: 'ចុច <b>📍 ផ្ញើទីតាំងរបស់ខ្ញុំ</b> ខាងក្រោម។ ខ្ញុំនឹងបង្ហាញសាលាជិតបំផុត។ ខ្ញុំមិនរក្សាទុកទីតាំងនេះទេ។', zNearHave: 'សាលារដ្ឋជិតផ្លូវជាតិ ដែលនៅជិតអ្នកបំផុត។ ចម្ងាយគិតជាបន្ទាត់ត្រង់។',
    zRoadsText: (n) => `សាលារដ្ឋ ${n} នៅជាប់ផ្លូវជាតិ។ ជ្រើសរើសលេខផ្លូវ។`, zRoad: 'ផ្លូវជាតិលេខ', zRoadText: 'សាលាដែលគួរពិនិត្យមុន នៅខាងលើ។', zUnknown: 'បញ្ជីនេះមិនបញ្ជាក់ថាមានតំបន់សាលា ឬល្បឿន 30 ទេ។ សូមរកមើលស្លាក។', zUnsure: '⚠️ សូមផ្ទៀងផ្ទាត់ឈ្មោះសាលាសិន។ ប្រភពមិនស៊ីគ្នាល្អទេ។', zOpen: '🗺 បើកកន្លែងនេះ', zData: 'ឈ្មោះ៖ ក្រសួងអប់រំ 2025-2026។ ទីតាំងប្រហាក់ប្រហែល៖ © OpenStreetMap (ODbL) សម្រាប់រកកន្លែងប៉ុណ្ណោះ។', zNoMine: 'មិនទាន់មានទេ។ ជ្រើសរើសសាលាមួយ ហើយកត់ត្រាអ្វីដែលអ្នកឃើញ។', zInWaze: '🏁 មានក្នុង Waze ហើយ',
    bk: '💾 បម្រុងទុក', bkText: 'ខ្ញុំផ្ញើកំណត់ត្រារបស់អ្នកជាឯកសារមួយ៖ ចំនួនកែ គោលដៅ ការពិនិត្យការងារ ជំហាន កន្លែង និងសាលា។ បើទិន្នន័យបាត់ សូមផ្ញើឯកសារនោះមកខ្ញុំវិញ។', bkNote: 'ឯកសារមានទីតាំង និងកំណត់ចំណាំរបស់អ្នក។ កុំចែករំលែកវា។', bkNow: '📤 ផ្ញើឥឡូវនេះ', bkOn: '🗓 ផ្ញើរាល់សប្ដាហ៍', bkOff: '🔕 ឈប់ផ្ញើរាល់សប្ដាហ៍', bkWeekly: 'បានបើក។ ខ្ញុំនឹងផ្ញើរាល់ 7 ថ្ងៃ ម៉ោង 7 យប់។', bkStopped: 'បានបិទ។', bkSent: '✅ បានផ្ញើឯកសារ។', bkFail: 'ផ្ញើឯកសារមិនបាន។ សូមសាកម្ដងទៀត។',
    bkCaption: '💾 ឯកសារបម្រុងទុករបស់អ្នក។ ដើម្បីស្ដារទិន្នន័យ សូមផ្ញើវាមកខ្ញុំវិញ។', bkBad: 'នេះមិនមែនជាឯកសារបម្រុងទុកដែលខ្ញុំអាចអានបានទេ។ គ្មានអ្វីផ្លាស់ប្ដូរទេ។', bkAsk: 'ស្ដារឯកសារនេះ?', bkReplace: 'វានឹងជំនួសកំណត់ត្រាបច្ចុប្បន្នរបស់អ្នក។', bkDay: 'ថ្ងៃបង្កើត', bkIn: 'ក្នុងឯកសារ', bkHave: 'ឥឡូវនេះ', bkCount: (p, s) => `កន្លែង ${p} · សាលា ${s}`, bkYes: '♻️ ស្ដារ', bkNo: 'បោះបង់', bkDone: '✅ បានស្ដារកំណត់ត្រារបស់អ្នក។', bkOld: 'សំណើនេះចាស់ហើយ។ សូមផ្ញើឯកសារម្ដងទៀត។',
    gTitle: '🏙 សាលា 5 នៅភ្នំពេញ', gSource: 'មានប្រភពផ្សាយថារួច។ អ្នកមិនទាន់បានពិនិត្យទេ។', gNoSource: 'មិនច្បាស់៖ រកមិនឃើញប្រភពថាមានតំបន់សាលា។', gStatus: 'ស្ថានភាព', gAlso: 'ឈ្មោះមួយទៀត', gClaims: '📄 អ្វីដែលប្រភពនិយាយ (មិនទាន់ផ្ទៀងផ្ទាត់)', gKind: { says: 'ប្រភពនិយាយ', photo: 'ឃើញក្នុងរូបថត', gap: 'មិនច្បាស់' }, gPage: 'ទំព័រ', gReport: 'ទំព័រនៃរបាយការណ៍ផ្កាយរណប 26 ធ្នូ 2026។ ទីតាំងប្រហាក់ប្រហែលសម្រាប់រកសាលាប៉ុណ្ណោះ៖ © OpenStreetMap (ODbL)។', gFind: '🔎 រកសាលា (ប្រហាក់ប្រហែល)', gOld: 'កំណត់ត្រាចាស់', gOldText: 'មាន តែគ្មានទិស។ សូមពិនិត្យតាមទិសនីមួយៗ។',
    gProof: 'ភស្តុតាង', gRecorded: 'កត់នៅ', gSite: '👀 ខ្ញុំឃើញនៅទីនោះ', gPicture: '🖼 ពីរូបភាព', gSiteWord: 'ឃើញនៅទីនោះ', gPictureWord: 'ពីរូបភាព មិនទាន់ពិនិត្យនៅទីនោះ', gHours: 'ម៉ោងលើស្លាក', gNoHours: '🕘 គ្មានម៉ោងលើស្លាក', gNoHoursWord: 'គ្មានសរសេរ', gType: '✏️ សរសេរម៉ោង', gTypeAsk: 'សរសេរម៉ោង និងថ្ងៃ ដូចលើស្លាកពិត។ បើគ្មាន សូមចុច «គ្មានម៉ោង»។', gStart: 'ចាប់ផ្ដើម', gEnd: 'បញ្ចប់', gStartGo: '📍 ទីតាំងស្លាកចាប់ផ្ដើម', gEndGo: '📍 ទីតាំងបញ្ចប់', gNoEnd: '🚫 មិនឃើញស្លាកបញ្ចប់', gNoEndWord: 'មិនឃើញស្លាក', gAskPlace: 'ពេលឈរក្បែរស្លាកនៃទិសនេះ ចុច <b>📍 ផ្ញើទីតាំងរបស់ខ្ញុំ</b> ខាងក្រោម ឬផ្ញើតំណ Waze Map Editor។ បន្ទាប់មកអាចផ្ញើរូបថតស្លាក។',
    gStep: { ev: 'អ្នកដឹងដោយរបៀបណា?', sign: 'ទិសនេះមានស្លាកតំបន់សាលាទេ?', speed: 'ល្បឿនប៉ុន្មានលើស្លាក?', hours: 'ស្លាកមានសរសេរម៉ោងទេ?', start: 'ស្លាកចាប់ផ្ដើមនៅឯណា?', end: 'តំបន់បញ្ចប់នៅឯណា?' }, gOk: '✅ ទិសនេះរួចរាល់។', gVisit: 'បានកត់ពីរូបភាព។ សូមទៅមើលផ្ទាល់ មុនស្នើ School Zone។', gRough: 'នេះជាទីតាំងប្រហាក់ប្រហែលពីរបាយការណ៍ មិនមែនជាទីតាំងស្លាកទេ។ សូមផ្ញើទីតាំងដែលអ្នកឃើញស្លាក។', gFar: 'ទីតាំងនេះឆ្ងាយពីសាលាជាង 1.5 គ.ម។ សូមពិនិត្យម្ដងទៀត។', gSame: 'កន្លែងចាប់ផ្ដើម និងបញ្ចប់ដូចគ្នា។ សូមផ្ញើទីតាំងផ្សេង។', gRequest: '📋 សារសម្រាប់វេទិកា', gRequestText: 'ចុចលើសារដើម្បីចម្លង។ វាមានតែអ្វីដែលអ្នកឃើញនៅទីនោះ។ ខ្ញុំមិនផ្ញើវាទេ។', gState: { '': 'មិនទាន់ពិនិត្យ', part: 'កំពុងពិនិត្យ', pic: 'ពីរូបភាព ត្រូវទៅមើល', y: 'មានស្លាក', n: 'គ្មានស្លាក' }, zWaze: 'ក្នុង Waze', zFar: (m) => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} ម៉ែត្រ` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)} គ.ម.`),
    title: '🌱 Waze របស់ខ្ញុំ', task: '🎯 កិច្ចការថ្ងៃនេះ', count: '✏️ ដាក់ចំនួន edits', aim: '📅 គោលដៅ', steps: '🌍 Waze ផ្លូវការ', editor: '🗺 បើក Map Editor',
    add: '📌 រក្សាទុកកន្លែងមួយ', list: '🗂 កន្លែងត្រូវកែ', saved1: '📌 បានរក្សាទុក', same: 'តំណនេះមានទីតាំងដូចកន្លែងដែលអ្នកបានរក្សាទុករួចហើយ', sameText: 'ខ្ញុំមិនទាន់រក្សាទុកវាម្ដងទៀតទេ។ បើអ្នកបានរំកិលផែនទី អាសយដ្ឋានក្នុង Browser អាចនៅចាស់ដដែល។ ក្នុង Map Editor សូមចុចប៊ូតុង Permalink (រូបតំណ នៅខាងលើស្ដាំផែនទី) រួចចម្លងតំណពីទីនោះ ហើយផ្ញើមកខ្ញុំ។', sameSee: '📌 មើលកន្លែងចាស់', sameKeep: '➕ រក្សាទុកដែរ', sameHow: 'របៀបចម្លង Permalink', fixIt: '🗺 កែក្នុង Map Editor', fixed: '✅ កែរួចហើយ', drop: '🗑 យកចេញ', note1: '✏️ បន្ថែមកំណត់ចំណាំ', photo: '📷 មើលរូបថត', back: '← ត្រឡប់ក្រោយ', nextPage: 'បន្ទាប់ →',
    addText: 'ផ្ញើទីតាំង ឬតំណ Waze ឬ Google Maps មកខ្ញុំ។ អាចបន្ថែមពាក្យខ្លីៗ ឬរូបថត។ ពេលនៅកុំព្យូទ័រ បើកបញ្ជីរបស់អ្នក ហើយកែ។', none: 'បញ្ជីរបស់អ្នកទទេ។ ពេលឃើញផែនទីខុស ផ្ញើទីតាំងមកខ្ញុំ។', full: `បញ្ជីពេញហើយ (${MAX_PLACES})។ សូមកែ ឬយកចេញខ្លះសិន។`, askNote: 'សរសេរកំណត់ចំណាំខ្លីមួយ។', nice: '👏 បានកែមួយទៀត!', gone: 'កន្លែងនេះលែងមានក្នុងបញ្ជីហើយ។', waiting: 'កន្លែងត្រូវកែ', fixedWeek: 'កែរួចសប្ដាហ៍នេះ', only: 'មានតែអ្នកទេដែលឃើញបញ្ជីនេះ។ Map Editor ត្រូវការកុំព្យូទ័រ។',
    remindOn: '⏰ រំលឹករាល់ថ្ងៃ ម៉ោង 7 យប់', remindOff: '🔕 បិទការរំលឹក', done: '✅ ធ្វើរួចហើយ', other: '🔀 កិច្ចការផ្សេង', how: '📖 របៀបធ្វើ', open: '🔗 បើក', requests: '📋 សំណើដែលនៅបើក',
    edits: 'Edits សរុប', unknown: 'មិនទាន់ដាក់', next: (n) => `ដល់កម្រិត ${n}`, left: (n) => `នៅសល់ ${n}`, auto: 'ឡើងដោយស្វ័យប្រវត្តិ', approve: 'ត្រូវមានការអនុម័តពី Waze', checks: 'ថ្ងៃពិនិត្យការងារសប្ដាហ៍នេះ', told: 'កំហុសបានកែ ឬប្រាប់ក្រុម', tasks: 'កិច្ចការរួចសប្ដាហ៍នេះ', joined: 'ជំហាន Waze ផ្លូវការ',
    note: 'គុណភាពសំខាន់ជាងចំនួន។ ការកែទាំងអស់ធ្វើក្នុង Waze Map Editor។',
    askCount: 'ផ្ញើចំនួន edits របស់អ្នកមកខ្ញុំ ឧទាហរណ៍ <b>1250</b>។ អ្នកឃើញវាក្នុង Waze Map Editor ក្រោមឈ្មោះរបស់អ្នក។ ខ្ញុំមិនអានពី Waze ទេ។',
    saved: (n) => `✅ បានរក្សាទុក៖ ${n} edits`, up: (n) => `🎉 អ្នកមាន edits គ្រប់សម្រាប់កម្រិត ${n} ហើយ!`,
    askAim: 'ក្នុងមួយសប្ដាហ៍ ចង់ពិនិត្យការងារខ្លួនឯងប៉ុន្មានថ្ងៃ? ខ្ញុំលែងដាក់គោលដៅតាមចំនួន edits ហើយ ព្រោះការកែឱ្យត្រូវសំខាន់ជាង។',
    check: '🔎 ពិនិត្យការងារខ្ញុំ', checkText: 'ក្រោយកែរួច សូមពិនិត្យការងារខ្លួនឯង មុនឈប់។ ចុច ⬜ ពេលពិនិត្យចំណុចនោះរួច។', checkTip: 'កែបន្តិច រួច Save ហើយសឹមបន្ត។ បើ Map Editor គាំង អ្នកមិនបាត់ការងារច្រើនទេ។', checked: '✅ ពិនិត្យរួចទាំងអស់', checkNice: '👏 ល្អណាស់! អ្នកបានពិនិត្យការងារថ្ងៃនេះរួចហើយ។', checkAlready: 'ថ្ងៃនេះបានរាប់រួចហើយ។ ពិនិត្យម្ដងទៀតក៏បាន។',
    slip: '⚠️ ខ្ញុំឃើញកំហុសរបស់ខ្ញុំ', slipText: 'កំហុសអាចកើតមានចំពោះអ្នកណាក៏បាន។ បើដឹងច្បាស់ថាត្រូវកែយ៉ាងណា សូមកែ ហើយ Save។ បើមិនប្រាកដ សូមទុកវាសិន ហើយប្រាប់ក្រុមឱ្យឆាប់។ ចុចលើសារដើម្បីចម្លង រួចដាក់ក្នុងក្រុម ឬវេទិការបស់អ្នក។ ខ្ញុំមិនផ្ញើវាទេ។', slipPost: 'ខ្ញុំបានកែខុសនៅលើផែនទី ហើយត្រូវការជំនួយ។\nកន្លែង៖ (ដាក់តំណពី Map Editor)\nអ្វីដែលខ្ញុំបានកែ៖ \nអ្វីដែលខុស៖ ', slipDone: '✅ កែរួច ឬប្រាប់ក្រុមហើយ', slipNice: '👏 អរគុណ! ប្រាប់ឆាប់ ក្រុមអាចកែបានឆាប់។', stepsText: 'ចុចតំណដើម្បីបើក។ ចុច ⬜ ពេលធ្វើរួច។', well: '👏 ល្អណាស់! ជួបគ្នាថ្ងៃស្អែក។', already: 'ធ្វើរួចហើយថ្ងៃនេះ', remindSet: 'ខ្ញុំនឹងរំលឹករាល់ថ្ងៃ ម៉ោង 7 យប់។', remindGone: 'បិទការរំលឹកហើយ។',
  },
  en: {
    zones: '🏫 School zones', zonesText: 'Public projects or local editors say these schools have a safe school zone. Go and look, then record what you see.', zonesNote: 'Don’t copy locations from other maps. Check while parked, never while driving.',
    zWhere: 'Where', zBy: 'Project', zLocal: 'named by a local editor, no published source found', zSays: 'Project says', zPlanned: 'planned, not confirmed as finished', zPlace: 'Location', zSign: 'School zone sign', zSpeed: 'Speed on the sign', zPhoto: 'Photo', yes: 'yes', no: 'no', notYet: 'not checked yet', noSpeed: 'none shown',
    zHere: '📍 Add the location', zSignYes: '🪧 There is a sign', zSignNo: '🚫 No sign', zSource: '🔗 Source', zAgain: '↺ Start again', zForum: '💬 Open Cambodia forum', zNoText: 'No speed',
    zAsk: 'When you’re at the school, tap <b>📍 Send my location</b> below. Or find the school in Waze Map Editor and send me the link. After that you can send a photo of the sign.', zGoogle: 'For school zones, please don’t use a Google Maps link. Send your own location or a Waze link.',
    zReady: 'Ready! Copy this message and post it on the forum, so a higher-level editor can add the School Zone.', zNone: 'Thank you! Without a sign, don’t ask for a School Zone yet. A school alone isn’t enough.', zCopy: '📋 Copy', zDone: 'Schools checked',
    zNear: '📍 Schools near me', zRoads: '🛣 Schools by national road', zMine: '📋 Schools I checked', zProjects: 'Schools with a project:', zNearAsk: 'Tap <b>📍 Send my location</b> below and I’ll show the nearest schools. I don’t keep this location.', zNearHave: 'The public schools beside national roads that are nearest to you. Distances are in a straight line.',
    zRoadsText: (n) => `${n} public school grounds beside national roads. Choose a road number.`, zRoad: 'National Road', zRoadText: 'The best ones to check come first.', zUnknown: 'This list doesn’t say there is a school zone or a 30 limit here. Look for the sign.', zUnsure: '⚠️ Make sure of the school’s name first. The sources don’t agree well.', zOpen: '🗺 Open this spot', zData: 'Names: Ministry of Education, 2025-2026. Rough position: © OpenStreetMap (ODbL), only for finding the place.', zNoMine: 'Nothing yet. Choose a school and record what you see.', zInWaze: '🏁 It’s in Waze now',
    bk: '💾 Backup', bkText: 'I send your records as a file: edit count, goal, self-checks, steps, places and schools. If the data is ever lost, send that file back to me.', bkNote: 'The file holds your places and notes. Don’t share it.', bkNow: '📤 Send it now', bkOn: '🗓 Send it every week', bkOff: '🔕 Stop the weekly file', bkWeekly: 'Turned on. I’ll send it every 7 days at 7 PM.', bkStopped: 'Turned off.', bkSent: '✅ The file is sent.', bkFail: 'The file couldn’t be sent. Please try again.',
    bkCaption: '💾 Your backup. To restore your records, send this file back to me.', bkBad: 'This isn’t a backup file I can read. Nothing was changed.', bkAsk: 'Restore this file?', bkReplace: 'It replaces the records you have now.', bkDay: 'Made on', bkIn: 'In the file', bkHave: 'Now', bkCount: (p, s) => `${p} places · ${s} schools`, bkYes: '♻️ Restore', bkNo: 'Cancel', bkDone: '✅ Your records are restored.', bkOld: 'That question is too old. Please send the file again.',
    gTitle: '🏙 Five schools in Phnom Penh', gSource: 'A published source says it is in place. You haven’t checked it.', gNoSource: 'Uncertain: no source was found for a school zone.', gStatus: 'Status', gAlso: 'Also called', gClaims: '📄 What sources say (not verified)', gKind: { says: 'Source says', photo: 'Seen in a photo', gap: 'Unclear' }, gPage: 'p.', gReport: 'Pages of the satellite report of 26 December 2026. The rough point is only for finding the school: © OpenStreetMap (ODbL).', gFind: '🔎 Find the school (rough)', gOld: 'Earlier record', gOldText: 'saved without a direction. Please check each direction.',
    gProof: 'Evidence', gRecorded: 'recorded', gSite: '👀 I saw it there', gPicture: '🖼 From a picture', gSiteWord: 'seen on site', gPictureWord: 'from a picture, not checked on site', gHours: 'Hours on the sign', gNoHours: '🕘 No hours on the sign', gNoHoursWord: 'none written', gType: '✏️ Type the hours', gTypeAsk: 'Type the hours and days exactly as the sign shows them. If there are none, tap “No hours”.', gStart: 'Start', gEnd: 'End', gStartGo: '📍 Where the start sign is', gEndGo: '📍 Where it ends', gNoEnd: '🚫 No end sign seen', gNoEndWord: 'no end sign seen', gAskPlace: 'When you stand by the sign for this direction, tap <b>📍 Send my location</b> below, or send a Waze Map Editor link. After that you can send a photo of the sign.',
    gStep: { ev: 'How do you know?', sign: 'Is there a school zone sign in this direction?', speed: 'What speed does the sign show?', hours: 'Does the sign show hours?', start: 'Where is the start sign?', end: 'Where does the zone end?' }, gOk: '✅ This direction is complete.', gVisit: 'Recorded from a picture. Go and look before asking for a School Zone.', gRough: 'That is the report’s rough point, not the place of a sign. Send the place where you saw the sign.', gFar: 'That place is more than 1.5 km from the school. Please check it.', gSame: 'The start and the end are the same place. Please send a different one.', gRequest: '📋 Message for the forum', gRequestText: 'Tap the message to copy it. It holds only what you saw on site. I don’t send it.', gState: { '': 'not checked', part: 'started', pic: 'from a picture, needs a visit', y: 'has a sign', n: 'no sign' }, zWaze: 'In Waze', zFar: (m) => (m < 950 ? `${Math.max(50, Math.round(m / 50) * 50)} m` : `${(m / 1000).toFixed(m < 9950 ? 1 : 0)} km`),
    title: '🌱 My Waze', task: '🎯 Today’s task', count: '✏️ Enter my edits', aim: '📅 Goal', steps: '🌍 Official Waze', editor: '🗺 Open Map Editor',
    add: '📌 Save a place', list: '🗂 Places to fix', saved1: '📌 Saved', same: 'This link has the same position as a place you already saved', sameText: 'I haven’t saved it again. If you moved the map, the address in the browser may still be the old one. In the Map Editor, press the Permalink button (the link icon, top right of the map), copy the link from there and send it to me.', sameSee: '📌 See the saved place', sameKeep: '➕ Save it anyway', sameHow: 'How to copy a Permalink', fixIt: '🗺 Fix in Map Editor', fixed: '✅ Fixed', drop: '🗑 Remove', note1: '✏️ Add a note', photo: '📷 See photo', back: '← Back', nextPage: 'Next →',
    addText: 'Send me a location, or a Waze or Google Maps link. You can add a few words or a photo. When you’re at a computer, open your list and fix it.', none: 'Your list is empty. When you see a mistake on the map, send me the location.', full: `Your list is full (${MAX_PLACES}). Fix or remove some first.`, askNote: 'Write a short note.', nice: '👏 One more fixed!', gone: 'This place is no longer on your list.', waiting: 'Places to fix', fixedWeek: 'Fixed this week', only: 'Only you see this list. Map Editor needs a computer.',
    remindOn: '⏰ Remind me daily at 7 PM', remindOff: '🔕 Stop reminding me', done: '✅ Done', other: '🔀 Another task', how: '📖 How to do it', open: '🔗 Open', requests: '📋 Open requests',
    edits: 'Total edits', unknown: 'not entered yet', next: (n) => `To level ${n}`, left: (n) => `${n} to go`, auto: 'comes by itself', approve: 'needs Waze’s approval', checks: 'Days I checked my work this week', told: 'Mistakes I fixed or told the team about', tasks: 'Tasks done this week', joined: 'Official Waze steps',
    note: 'Good edits matter more than many. All editing happens in Waze Map Editor.',
    askCount: 'Send me your number of edits, for example <b>1250</b>. You see it in Waze Map Editor under your name. I don’t read it from Waze.',
    saved: (n) => `✅ Saved: ${n} edits`, up: (n) => `🎉 You have enough edits for level ${n}!`,
    askAim: 'On how many days a week would you like to check your own work? I no longer set a goal in edits, because getting them right matters more.',
    check: '🔎 Check my work', checkText: 'When you finish editing, look over your own work before you stop. Tap ⬜ when you have checked that line.', checkTip: 'Edit a little, save, then go on. If the editor crashes, you lose very little.', checked: '✅ All checked', checkNice: '👏 Well done! You have checked today’s work.', checkAlready: 'Today is already counted. Checking again is always fine.',
    slip: '⚠️ I found my mistake', slipText: 'It can happen to anyone. If you know exactly how to put it right, fix it and save. If you’re not sure, leave it and tell the team soon. Tap the message to copy it, then post it in your group or on the forum. I don’t send it.', slipPost: 'I made a mistake on the map and need help.\nPlace: (paste the Map Editor link)\nWhat I changed: \nWhat is wrong: ', slipDone: '✅ Fixed, or told the team', slipNice: '👏 Thank you! The sooner the team knows, the sooner it’s right.', stepsText: 'Tap a link to open it. Tap ⬜ when you have done it.', well: '👏 Well done! See you tomorrow.', already: 'Already done today', remindSet: 'I’ll remind you every day at 7 PM.', remindGone: 'Reminders are off.',
  },
};
export const COACH_TEXTS = X;

const num = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, ',');
const bar = (part) => { const n = Math.max(0, Math.min(10, Math.floor(part * 10))); return '▰'.repeat(n) + '▱'.repeat(10 - n); };

export function makeCoach({ store, now, utcOffsetHours, say, toast, btn, link, latinDigits, cut, esc, provinceOf, sendPhoto, sendFile, readFile, notes = null }) {
  const today = () => Math.floor((now() + utcOffsetHours * 3600) / 86400);
  const weekOf = (d) => Math.floor((d + 3) / 7); // weeks start on Monday
  const key = (userId) => `me:${userId}`;

  async function allowed(userId) {
    const list = (await store.getSetting('preview')) || '';
    return list === 'all' || list.split(',').includes(String(userId));
  }

  async function load(userId) {
    const me = { edits: null, aim: 2, checks: 0, checkDay: 0, told: 0, remind: false, steps: [], week: 0, done: 0, doneDay: 0, fixed: 0, places: [], schools: {}, at: null, near: 0, last: 0, noteFor: null, same: null, skip: 0, skipDay: 0, backup: false, backupDay: 0, restore: null, ...JSON.parse((await store.getSetting(key(userId))) || '{}') };
    if (me.week !== weekOf(today())) Object.assign(me, { week: weekOf(today()), checks: 0, told: 0, done: 0, fixed: 0 });
    me.group = Boolean((await store.home()).chat);
    return me;
  }
  const save = (userId, { group, ...me }) => store.setSetting(key(userId), JSON.stringify(me));

  function taskOf(me) {
    const t = TASKS[(today() + (me.skipDay === today() ? me.skip : 0)) % TASKS.length];
    return t.open && !me.group ? OWN_PLACE : t;
  }

  function taskRows(me, x, L) {
    const t = taskOf(me);
    return [
      [t.card ? btn(x.how, `c:${t.card}`) : null, t.url ? link(x.open, t.url) : null, t.open ? btn(x.requests, 'o') : null, t.places ? (notes ? notes.button(L) : btn(x.list, 'y:places')) : null, t.zones ? btn(x.zones, 'y:zones') : null, t.url || t.places || t.zones ? null : link(x.editor, EDITOR)],
      me.doneDay === today() ? [] : [btn(x.done, 'y:done'), btn(x.other, 'y:other')],
      me.doneDay === today() && me.checkDay !== today() && !t.url ? [btn(x.check, 'y:check')] : [],
      me.places.length && !t.places ? [btn(`${x.list} (${me.places.length})`, 'y:places')] : [],
      [btn(x.title, 'y')],
    ];
  }
  const taskText = (me, L) => h(X[L].task) + p(taskOf(me)[L]) + (me.doneDay === today() ? p(X[L].well) : '');

  async function screen(ctx, me, lead = '') {
    const x = X[ctx.L];
    const next = me.edits === null ? null : LEVELS.find(([, n]) => me.edits < n);
    return say(ctx, h(x.title) + (lead ? p(lead) : '') + facts([
      [x.checks, `${me.checks} / ${me.aim}${me.checks >= me.aim ? ' 🎉' : ''}`],
      [x.told, String(me.told)],
      [x.edits, me.edits === null ? x.unknown : num(me.edits)],
      next ? [x.next(next[0]), `${bar(me.edits / next[1])}<br>${x.left(num(next[1] - me.edits))} · ${next[0] <= 3 ? x.auto : x.approve}`] : null,
      [x.tasks, String(me.done)],
      [x.waiting, String(me.places.length + (notes ? await notes.count(ctx.userId, true) : 0))],
      [x.fixedWeek, String(me.fixed)],
      [x.zDone, `${Object.entries(me.schools).filter(([k, r]) => wasChecked(k, r)).length} / ${ALL_SCHOOLS.size}`],
      [x.joined, `${STEPS.filter((s) => me.steps.includes(s.key)).length} / ${STEPS.length}`],
    ]) + foot(x.note), [
      [btn(x.task, 'y:task'), btn(x.check, 'y:check')],
      notes ? [notes.button(ctx.L), me.places.length ? btn(x.list, 'y:places') : null] : [btn(x.add, 'y:add'), btn(x.list, 'y:places')],
      [btn(x.count, 'y:count'), btn(x.aim, 'y:aim')],
      [btn(x.steps, 'y:steps')],
      [btn(x.zones, 'y:zones'), link(x.editor, EDITOR)],
      [btn(me.remind ? x.remindOff : x.remindOn, 'y:remind')],
      [btn(x.bk, 'y:backup')],
    ]);
  }

  /** The ticks travel in the buttons, so nothing half done is stored. */
  function checkScreen(ctx, ticks = 0) {
    const x = X[ctx.L];
    return say({ ...ctx, back: 'y' }, h(x.check) + p(x.checkText) + CHECKS.map((c, i) => p(`${ticks & (1 << i) ? '✅' : '⬜'} ${i + 1}. ${c[ctx.L]}`)).join('') + foot(x.checkTip), [
      CHECKS.map((c, i) => btn(`${ticks & (1 << i) ? '✅' : '⬜'} ${i + 1}`, `y:check:${ticks ^ (1 << i)}`)),
      ticks === ALL_CHECKED ? [btn(x.checked, 'y:check:ok')] : [],
      [btn(x.slip, 'y:slip'), link(x.editor, EDITOR)],
    ]);
  }

  // ---- a copy of these records, for the person to keep
  async function sendBackup(userId, L, me) {
    const sent = await sendFile(userId, makeBackup(me, now()), `my-waze-${new Date((now() + utcOffsetHours * 3600) * 1000).toISOString().slice(0, 10)}.json`, X[L].bkCaption);
    if (sent) {
      me.backupDay = today();
      await save(userId, me);
    }
    return Boolean(sent);
  }

  const backupScreen = (ctx, me, lead = '') => say({ ...ctx, back: 'y' }, h(X[ctx.L].bk) + (lead ? p(lead) : '') + p(X[ctx.L].bkText) + foot(X[ctx.L].bkNote), [
    [btn(X[ctx.L].bkNow, 'y:backup:now')], [btn(me.backup ? X[ctx.L].bkOff : X[ctx.L].bkOn, 'y:backup:week')],
  ]);

  const readBack = async (id) => readBackup((await readFile(id)) || '', { steps: STEPS.map((s) => s.key), aims: AIMS, isSchool: (k) => ALL_SCHOOLS.has(k), maxPlaces: MAX_PLACES });

  /** A .json file sent to the bot. Nothing changes before the person confirms. */
  async function fileIn(ctx, doc) {
    if (!/\.json$/i.test(doc.file_name || '') || !(await allowed(ctx.userId))) return null;
    const x = X[ctx.L];
    const got = doc.file_size <= MAX_FILE ? await readBack(doc.file_id) : null;
    if (!got) return say({ ...ctx, back: 'y' }, p(x.bkBad));
    const me = await load(ctx.userId);
    me.restore = { f: doc.file_id, t: now() };
    await save(ctx.userId, me);
    const count = (one) => x.bkCount(one.places.length, Object.keys(one.schools).length);
    return say(ctx, h(x.bkAsk) + p(x.bkReplace) + facts([[x.bkDay, got.day], [x.bkIn, count(got.me)], [x.bkHave, count(me)]]), [[btn(x.bkYes, 'y:restore:yes'), btn(x.bkNo, 'y:restore:no')]]);
  }

  /** Sends the weekly file to everyone who asked for it. */
  async function backups(langOf) {
    for (const row of await store.settingsLike('me:')) {
      const userId = Number(row.key.slice(3));
      if (!JSON.parse(row.value).backup || !(await allowed(userId))) continue;
      const me = await load(userId);
      if (today() - me.backupDay >= 7) await sendBackup(userId, await langOf(userId), me);
    }
  }

  // ---- school zones: what this person saw at each school
  const checked = (r) => Boolean(r && (r.sign === 'n' || (r.sign === 'y' && r.lat && r.speed !== undefined)));
  const wasChecked = (k, r) => checked(r) || (GUIDES.has(k) && GUIDES.get(k).dirs.every(([d]) => ['y', 'n'].includes(legState(r?.d?.[d]))));
  /** One direction: '' nothing, 'part', 'pic' (all answered, but from a picture), 'y' a sign or 'n' no sign, both seen on site. */
  const nextStep = (l = {}) => (!l.ev ? 'ev' : !l.sign ? 'sign' : l.sign === 'n' ? null : l.speed === undefined ? 'speed' : l.hours === undefined ? 'hours' : !l.start ? 'start' : !l.end ? 'end' : null);
  const legState = (l) => (!l ? '' : nextStep(l) ? 'part' : l.ev === 'p' ? 'pic' : l.sign);
  const FORUM = 'https://www.waze.com/discuss/c/editors/cambodia/4161';

  function zonesScreen(ctx, me) {
    const x = X[ctx.L];
    const mine = Object.keys(me.schools).filter((k) => ALL_SCHOOLS.has(k)).length;
    return say({ ...ctx, back: 'y' }, h(x.zones) + p(x.zonesText) + foot(x.zonesNote), [
      [btn(x.zNear, 'y:znear')], [btn(x.zRoads, 'y:zroads')], mine ? [btn(`${x.zMine} (${mine})`, 'y:zmine')] : [],
      ...SCHOOLS.map((s) => [schoolButton(ctx, me, s)]),
    ]);
  }

  /** ⬜ to do, ✏️ started, ✅ has a sign, 🚫 no sign, 🏁 already in Waze. */
  function schoolButton(ctx, me, s, more = '') {
    const r = me.schools[s.key];
    const legs = GUIDES.has(s.key) && r ? GUIDES.get(s.key).dirs.map(([d]) => legState(r.d?.[d])) : null;
    const mark = r?.done ? '🏁' : legs ? (!legs.every((l) => l === 'y' || l === 'n') ? '✏️' : legs.includes('y') ? '✅' : '🚫') : checked(r) ? (r.sign === 'y' ? '✅' : '🚫') : r ? '✏️' : '⬜';
    return btn(`${mark} ${cut(s[ctx.L], 44)}${more}`, `y:zone:${s.key}`);
  }

  function roadsScreen(ctx) {
    const x = X[ctx.L];
    const rows = [];
    ROADS.forEach((road, i) => {
      if (i % 4 === 0) rows.push([]);
      rows.at(-1).push(btn(`${road} (${BESIDE.filter((s) => s.road === road).length})`, `y:zroad:${road}`));
    });
    return say({ ...ctx, back: 'y:zones' }, h(x.zRoads) + p(x.zRoadsText(BESIDE.length)) + foot(x.zData), rows);
  }

  /** One page of a list of schools. to: the callback that a page number is added to. */
  function schoolPages(ctx, me, list, page, to) {
    const at = Math.max(0, Math.min(page || 0, Math.ceil(list.length / PER_PAGE) - 1));
    return [...list.slice(at * PER_PAGE, (at + 1) * PER_PAGE).map((s) => [schoolButton(ctx, me, s)]),
      [at > 0 ? btn(X[ctx.L].back, `${to}${at - 1}`) : null, (at + 1) * PER_PAGE < list.length ? btn(X[ctx.L].nextPage, `${to}${at + 1}`) : null]];
  }

  function roadScreen(ctx, me, road, page) {
    const x = X[ctx.L];
    const list = BESIDE.filter((s) => s.road === road);
    if (!list.length) return roadsScreen(ctx);
    const done = list.filter((s) => checked(me.schools[s.key])).length;
    return say({ ...ctx, back: 'y:zroads' }, h(`🛣 ${x.zRoad} ${road}`) + p(`${x.zRoadText}<br>${x.zDone}: ${done} / ${list.length}`) + foot(x.zUnknown), schoolPages(ctx, me, list, page, `y:zroad:${road}.`));
  }

  function mineScreen(ctx, me, page) {
    const x = X[ctx.L];
    const list = Object.entries(me.schools).filter(([k]) => ALL_SCHOOLS.has(k)).sort((a, b) => b[1].t - a[1].t).map(([k]) => ALL_SCHOOLS.get(k));
    return say({ ...ctx, back: 'y:zones' }, h(x.zMine) + p(list.length ? '⬜ → ✏️ → ✅ / 🚫 → 🏁' : x.zNoMine) + foot(x.zonesNote), schoolPages(ctx, me, list, page, 'y:zmine:'));
  }

  function nearScreen(ctx, me, place) {
    const x = X[ctx.L];
    const list = BESIDE.map((s) => ({ s, m: metresBetween(place.lat, place.lon, s.lat, s.lon) })).sort((a, b) => a.m - b.m).slice(0, PER_PAGE);
    return say({ ...ctx, back: 'y:zones' }, h(x.zNear) + p(x.zNearHave) + foot(x.zUnknown), list.map(({ s, m }) => [schoolButton(ctx, me, s, ` · ${x.zFar(m)}`)]));
  }

  /** What to post on Waze's forum. A copy button takes 256 characters. */
  const request = (s, r) => `School Zone request: ${cut(s.en, 68)}, ${s.where[1]}. I checked it on ${new Date((r.t + utcOffsetHours * 3600) * 1000).toISOString().slice(0, 10)}: sign ${r.speed ? `with ${r.speed} km/h` : 'without a speed'}. ${editorUrl({ lat: r.lat, lon: r.lon, zoom: 17 })}`;

  // ---- the five in Phnom Penh: claims on one side, what this person recorded for each direction on the other
  const day = (t) => new Date((t + utcOffsetHours * 3600) * 1000).toISOString().slice(0, 10);
  const at = (r) => editorUrl({ lat: r.lat, lon: r.lon, zoom: 18 });
  const speedWord = (l, x) => (l.speed ? `${l.speed} km/h` : x.noSpeed);

  function guideScreen(ctx, me, g) {
    const x = X[ctx.L], n = ctx.L === 'km' ? 0 : 1;
    const r = me.schools[g.key] || {};
    const states = g.dirs.map(([d]) => legState(r.d?.[d]));
    const claims = g.claims.map(([kind, page, ...text]) => p(`<b>${x.gKind[kind]}</b> (${x.gPage} ${page}): ${esc(text[n])}`)).join('');
    return say({ ...ctx, back: 'y:zones' }, h(`🏫 ${esc(g[ctx.L])}`) + facts([
      [x.gStatus, r.done ? `🏁 ${x.zInWaze.slice(3)}` : g.source ? x.gSource : x.gNoSource],
      [x.zWhere, esc(g.where[n])],
      g.also ? [x.gAlso, esc(g.also[n])] : null,
      ...g.dirs.map((d, i) => [d[n + 1], x.gState[states[i]]]),
      r.sign || r.lat ? [x.gOld, x.gOldText] : null,
    ]) + fold(x.gClaims, claims) + foot(`${x.zonesNote}<br>${x.gReport}`), [
      g.dirs.map((d, i) => btn(`${{ '': '⬜', part: '✏️', pic: '🖼', y: '✅', n: '🚫' }[states[i]]} ${d[n + 1]}`, `y:zleg:${g.key}.${d[0]}`)),
      states.includes('y') && !r.done ? [btn(x.gRequest, `y:zreq:${g.key}`), link(x.zForum, FORUM)] : [],
      states.includes('y') && !states.some((l) => l === '' || l === 'part' || l === 'pic') && !r.done ? [btn(x.zInWaze, `y:zset:${g.key}.d`)] : [],
      [link(x.gFind, editorUrl({ lat: g.near.lat, lon: g.near.lon, zoom: 17 })), ...g.links.map(([name, url]) => link(`🔗 ${name}`, url))],
      [r.photo ? btn(x.photo, `y:zphoto:${g.key}`) : null, me.schools[g.key] ? btn(x.zAgain, `y:zset:${g.key}.x`) : null],
    ]);
  }

  /** One direction, one question at a time. */
  function legScreen(ctx, me, g, d, lead = '') {
    const x = X[ctx.L], n = ctx.L === 'km' ? 0 : 1;
    const l = me.schools[g.key]?.d?.[d] || {};
    const step = nextStep(l);
    const to = (v) => `y:zl:${g.key}.${d}.${v}`;
    const spot = (r) => (r ? `✅ <a href="${esc(at(r))}">${r.lat}, ${r.lon}</a>` : x.notYet);
    const answers = {
      ev: [btn(x.gSite, to('es')), btn(x.gPicture, to('ep'))],
      sign: [btn(x.zSignYes, to('y')), btn(x.zSignNo, to('n'))],
      speed: [20, 30, 40].map((v) => btn(`${v} km/h`, to(v))).concat(btn(x.zNoText, to(0))),
      hours: [btn(x.gType, to('ht')), btn(x.gNoHours, to('h0'))],
      start: [btn(x.gStartGo, to('ps'))],
      end: [btn(x.gEndGo, to('pe')), btn(x.gNoEnd, to('e0'))],
    };
    return say({ ...ctx, back: `y:zone:${g.key}` }, h(`${g.dirs.find(([k]) => k === d)[n + 1]} · ${esc(g[ctx.L])}`) + (lead ? p(lead) : '') + p(step ? `<b>${x.gStep[step]}</b>` : l.ev === 'p' ? x.gVisit : l.sign === 'n' ? x.zNone : x.gOk) + facts([
      [x.gProof, l.ev ? `${l.ev === 's' ? x.gSiteWord : x.gPictureWord} (${x.gRecorded} ${day(l.t)})` : x.notYet],
      [x.zSign, l.sign ? (l.sign === 'y' ? x.yes : x.no) : x.notYet],
      l.sign === 'y' ? [x.zSpeed, l.speed === undefined ? x.notYet : speedWord(l, x)] : null,
      l.sign === 'y' ? [x.gHours, l.hours === undefined ? x.notYet : esc(l.hours) || x.gNoHoursWord] : null,
      l.sign === 'y' ? [x.gStart, spot(l.start)] : null,
      l.sign === 'y' ? [x.gEnd, l.end === 'x' ? x.gNoEndWord : spot(l.end)] : null,
      l.photo ? [x.zPhoto, '✅'] : null,
    ]) + foot(x.zonesNote), [
      step ? answers[step] : [],
      l.ev === 'p' ? [btn(x.gSite, to('es'))] : [],
      [l.photo ? btn(x.photo, to('ph')) : null, l.ev ? btn(x.zAgain, to('x')) : null],
    ]);
  }

  /** For the forum, in English. Only directions seen on site are given as facts. */
  function guideRequest(g, r) {
    const x = X.en;
    return [`School Zone request: ${g.en}${g.also ? ` (also called ${g.also[1]})` : ''}, ${g.where[1]}`, ...g.dirs.map(([d, , name]) => {
      const l = r.d?.[d];
      const state = legState(l);
      if (state === 'n') return `${name}: seen on site (recorded ${day(l.t)}), no school zone sign.`;
      if (state !== 'y') return `${name}: not checked on site yet.`;
      return `${name}: seen on site (recorded ${day(l.t)}).\n- Speed on the sign: ${speedWord(l, x)}\n- Hours on the sign: ${l.hours || x.gNoHoursWord}\n- Start: ${at(l.start)}\n- End: ${l.end === 'x' ? x.gNoEndWord : at(l.end)}\n- Photo: ${l.photo ? 'yes' : 'no'}`;
    })].join('\n\n');
  }

  function legTap(ctx, me, g, d, v) {
    const old = me.schools[g.key]?.d?.[d] || {};
    if (v === 'ph') return old.photo ? sendPhoto(ctx, old.photo) : null;
    const keep = async (l) => {
      const r = { ...me.schools[g.key], d: { ...me.schools[g.key]?.d, [d]: l }, done: undefined, t: now() };
      if (!l) delete r.d[d];
      me.schools[g.key] = r;
      if (!l && !Object.keys(r.d).length && !r.sign && !r.lat && !r.photo) delete me.schools[g.key];
      me.at = null;
      me.hoursFor = null;
      await save(ctx.userId, me);
      return legScreen(ctx, me, g, d);
    };
    const step = nextStep(old);
    if (v === 'x') return keep(undefined);
    // Going from a picture to a visit: what the picture showed must be read again there.
    if (v === 'es' && old.ev !== 's') return keep({ ev: 's', t: now() });
    if (v === 'ep' && !old.ev) return keep({ ev: 'p', t: now() });
    if (step === 'sign' && (v === 'y' || v === 'n')) return keep({ ...old, sign: v, t: now() });
    if (step === 'speed' && ['0', '20', '30', '40'].includes(v)) return keep({ ...old, speed: Number(v), t: now() });
    if (step === 'hours' && v === 'h0') return keep({ ...old, hours: '', t: now() });
    if (step === 'end' && v === 'e0') return keep({ ...old, end: 'x', t: now() });
    const ask = { ht: 'hours', ps: 'start', pe: 'end' }[v];
    if (!ask || step !== ask) return legScreen(ctx, me, g, d); // an old button
    Object.assign(me, { near: 0, noteFor: null, at: v === 'ht' ? null : { k: g.key, d, e: ask, t: now() }, hoursFor: v === 'ht' ? { k: g.key, d, t: now() } : null });
    return save(ctx.userId, me).then(() => say({ ...ctx, back: `y:zleg:${g.key}.${d}` }, h(X[ctx.L].gStep[ask]) + p(v === 'ht' ? X[ctx.L].gTypeAsk : X[ctx.L].gAskPlace) + foot(X[ctx.L].zonesNote)));
  }

  async function legPlace(ctx, me, g, place, photo) {
    const x = X[ctx.L];
    const { d, e } = me.at;
    const l = me.schools[g.key]?.d?.[d];
    if (!l || nextStep(l) !== e) return null;
    const point = { lat: Number(place.lat.toFixed(5)), lon: Number(place.lon.toFixed(5)) };
    const far = metresBetween(point.lat, point.lon, g.near.lat, g.near.lon);
    const no = far < 2 ? x.gRough : far > 1500 ? x.gFar : e === 'end' && metresBetween(point.lat, point.lon, l.start.lat, l.start.lon) < 2 ? x.gSame : '';
    if (no) return say({ ...ctx, back: `y:zleg:${g.key}.${d}` }, p(no));
    Object.assign(l, { [e]: point, t: now() }, photo ? { photo } : {});
    me.schools[g.key].t = now();
    me.at.got = true;
    await save(ctx.userId, me);
    return legScreen(ctx, me, g, d);
  }

  function zoneScreen(ctx, me, s, lead = '') {
    if (GUIDES.has(s.key)) return guideScreen(ctx, me, GUIDES.get(s.key));
    const x = X[ctx.L];
    const r = me.schools[s.key] || {};
    const ready = checked(r) && r.sign === 'y';
    const text = ready ? esc(request(s, r)) : '';
    return say({ ...ctx, back: s.road ? `y:zroad:${s.road}` : 'y:zones' }, h(`🏫 ${esc(s[ctx.L])}`) + (lead ? p(lead) : '') + (s.road && !r.sign ? p(s.unsure ? `${x.zUnsure}<br>${x.zUnknown}` : x.zUnknown) : '') + (r.lat ? map(r) : '') + facts([
      s.road ? [x.zRoad, s.road] : null,
      [x.zWhere, s.where[ctx.L === 'km' ? 0 : 1]],
      s.road ? null : [x.zBy, s.url ? `${s.by} (${s.year})` : x.zLocal],
      s.speed ? [x.zSays, `${s.speed} km/h${s.planned ? ` (${x.zPlanned})` : ''}`] : null,
      [x.zPlace, r.lat ? '✅' : x.notYet],
      [x.zSign, r.sign ? (r.sign === 'y' ? `✅ ${x.yes}` : `🚫 ${x.no}`) : x.notYet],
      r.sign === 'y' ? [x.zSpeed, r.speed === undefined ? x.notYet : r.speed ? `${r.speed} km/h` : x.noSpeed] : null,
      r.photo ? [x.zPhoto, '✅'] : null,
      r.done ? [x.zWaze, '🏁'] : null,
    ]) + (ready && !r.done ? p(x.zReady) + quote(text) + p(copy(text, x.zCopy)) : r.sign === 'n' ? p(x.zNone) : '') + foot(s.road ? `${x.zonesNote}<br>${x.zData}` : x.zonesNote), [
      r.lat ? [link(x.editor, editorUrl({ lat: r.lat, lon: r.lon, zoom: 17 }))] : [btn(x.zHere, `y:here:${s.key}`), s.road ? link(x.zOpen, editorUrl({ lat: s.lat, lon: s.lon, zoom: 17 })) : null],
      r.sign ? [] : [btn(x.zSignYes, `y:zset:${s.key}.y`), btn(x.zSignNo, `y:zset:${s.key}.n`)],
      r.sign === 'y' && r.speed === undefined ? [20, 30, 40].map((n) => btn(`${n} km/h`, `y:zset:${s.key}.${n}`)).concat(btn(x.zNoText, `y:zset:${s.key}.0`)) : [],
      ready && !r.done ? [btn(x.zInWaze, `y:zset:${s.key}.d`)] : [],
      [ready ? link(x.zForum, FORUM) : null, s.url ? link(x.zSource, s.url) : null],
      [r.photo ? btn(x.photo, `y:zphoto:${s.key}`) : null, me.schools[s.key] ? btn(x.zAgain, `y:zset:${s.key}.x`) : null],
    ]);
  }

  const waitingSchool = (me) => (me.at && me.at.t > now() - 1800 ? ALL_SCHOOLS.get(me.at.k) || null : null);

  /** The location that was asked for with "Add the location" or "Schools near me". Returns null when none was. */
  async function schoolPlace(ctx, place, photo) {
    if (!(await allowed(ctx.userId))) return null;
    const me = await load(ctx.userId);
    if (me.near > now() - 600) {
      me.near = 0; // the location itself is not kept
      await save(ctx.userId, me);
      return nearScreen(ctx, me, place);
    }
    const s = waitingSchool(me);
    if (!s || me.at.got) return null;
    if (place.kind === 'google') return say({ ...ctx, back: `y:zone:${s.key}` }, p(X[ctx.L].zGoogle));
    if (me.at.d) return legPlace(ctx, me, GUIDES.get(s.key), place, photo);
    me.schools[s.key] = { ...me.schools[s.key], lat: Number(place.lat.toFixed(5)), lon: Number(place.lon.toFixed(5)), t: now(), ...(photo ? { photo } : {}) };
    me.at.got = true;
    await save(ctx.userId, me);
    return zoneScreen(ctx, me, s);
  }

  function placeScreen(ctx, r, lead) {
    const x = X[ctx.L];
    return say({ ...ctx, back: 'y:places' }, h(lead || `📌 ${esc(provinceOf(r, ctx.L))}`) + map(r) + facts([
      ['📍', esc(provinceOf(r, ctx.L))],
      r.note ? ['✏️', esc(r.note)] : null,
    ]) + foot(x.only), [
      [link(x.fixIt, editorUrl(r))],
      [btn(x.fixed, `y:fixed:${r.i}`), btn(x.drop, `y:drop:${r.i}`)],
      [btn(x.note1, `y:note:${r.i}`), r.photo ? btn(x.photo, `y:photo:${r.i}`) : null],
    ]);
  }

  function listScreen(ctx, me, page = 0, lead = '') {
    const x = X[ctx.L];
    const inside = { ...ctx, back: 'y' };
    if (!me.places.length) return say(inside, h(x.list) + p(lead || x.none), [[btn(x.add, 'y:add')]]);
    const at = Math.max(0, Math.min(page, Math.ceil(me.places.length / PER_PAGE) - 1));
    const rows = me.places.slice(at * PER_PAGE, (at + 1) * PER_PAGE).map((r) => [btn(cut(`${r.photo ? '📷' : '📌'} ${r.note || provinceOf(r, ctx.L)}`, 50), `y:place:${r.i}`)]);
    return say(inside, h(`${x.list} (${me.places.length})`) + (lead ? p(lead) : '') + foot(x.only), [...rows,
      [at > 0 ? btn(x.back, `y:places:${at - 1}`) : null, (at + 1) * PER_PAGE < me.places.length ? btn(x.nextPage, `y:places:${at + 1}`) : null]]);
  }

  /** Keeps a place for this person to fix later. */
  async function savePlace(ctx, place, note, photo) {
    const x = X[ctx.L];
    const me = await load(ctx.userId);
    if (me.places.length >= MAX_PLACES) return listScreen(ctx, me, 0, x.full);
    const old = sameSpot(place, me.places);
    if (old) {
      const { kind, ...spot } = place;
      Object.assign(me, { same: { place: spot, note, photo, t: now() }, at: null, noteFor: null, hoursFor: null });
      await save(ctx.userId, me);
      return say({ ...ctx, back: 'y:places' }, h(`⚠️ ${x.same}`) + p(x.sameText), [
        [btn(x.sameSee, `y:place:${old.i}`), btn(x.sameKeep, `y:same:${me.same.t}`)],
        [link(x.sameHow, PERMALINK_HELP)],
      ]);
    }
    me.same = null;
    me.hoursFor = null;
    me.last += 1;
    const r = { i: me.last, lat: place.lat, lon: place.lon, zoom: place.zoom, objects: place.objects, note: note || undefined, photo: photo || undefined, t: now() };
    me.places.push(r);
    me.at = null;
    me.noteFor = null;
    await save(ctx.userId, me);
    return placeScreen(ctx, r, x.saved1);
  }

  /** A photo sent right after a place belongs to it. */
  async function attach(ctx, photo, note) {
    if (!(await allowed(ctx.userId))) return null;
    const me = await load(ctx.userId);
    const s = waitingSchool(me);
    if (s && me.at.d) {
      const l = me.schools[s.key]?.d?.[me.at.d];
      if (!l) return null;
      l.photo = photo;
      await save(ctx.userId, me);
      return legScreen(ctx, me, GUIDES.get(s.key), me.at.d);
    }
    if (s) {
      me.schools[s.key] = { t: now(), ...me.schools[s.key], photo };
      await save(ctx.userId, me);
      return zoneScreen(ctx, me, s);
    }
    const r = me.places.at(-1);
    if (me.group || !r || r.photo || r.t < now() - 1800) return null;
    r.photo = photo;
    if (note) r.note = note;
    await save(ctx.userId, me);
    return placeScreen(ctx, r, X[ctx.L].saved1);
  }

  async function tap(ctx, what, extra) {
    if (!ctx.isPrivate || !(await allowed(ctx.userId))) return null;
    const x = X[ctx.L];
    const me = await load(ctx.userId);
    const inside = { ...ctx, back: 'y' };
    switch (what) {
      case undefined: return screen(ctx, me);
      case 'backup':
        if (extra === 'now') return backupScreen(ctx, me, (await sendBackup(ctx.userId, ctx.L, me)) ? x.bkSent : x.bkFail);
        if (extra !== 'week') return backupScreen(ctx, me);
        me.backup = !me.backup;
        await save(ctx.userId, me);
        return backupScreen(ctx, me, me.backup ? x.bkWeekly : x.bkStopped);
      case 'restore': {
        const asked = me.restore;
        me.restore = null;
        const got = extra === 'yes' && asked?.t > now() - 3600 ? await readBack(asked.f) : null;
        // Buttons that wait for an answer belong to the old records.
        if (got) Object.assign(me, got.me, { at: null, near: 0, noteFor: null, same: null, hoursFor: null, backupDay: me.backupDay });
        await save(ctx.userId, me);
        if (extra !== 'yes') return screen(ctx, await load(ctx.userId));
        return got ? screen(ctx, await load(ctx.userId), x.bkDone) : say(inside, p(asked?.t > now() - 3600 ? x.bkBad : x.bkOld));
      }
      case 'count': return say(inside, p(x.askCount));
      case 'add':
        if (me.near) await save(ctx.userId, { ...me, near: 0 });
        return say(inside, h(x.add) + p(x.addText));
      case 'places': return listScreen(ctx, me, Number(extra) || 0);
      case 'same': { // the button works once, and only for the last such link
        const kept = me.same;
        if (!kept || kept.t !== Number(extra)) return listScreen(ctx, me);
        return savePlace(ctx, kept.place, kept.note, kept.photo);
      }
      case 'zones': return zonesScreen(ctx, me);
      case 'znear':
        Object.assign(me, { near: now(), at: null, noteFor: null });
        await save(ctx.userId, me);
        return say({ ...ctx, back: 'y:zones' }, h(x.zNear) + p(x.zNearAsk));
      case 'zroads': return roadsScreen(ctx);
      case 'zroad': {
        const [road, page] = String(extra).split('.');
        return roadScreen(ctx, me, road, Number(page) || 0);
      }
      case 'zmine': return mineScreen(ctx, me, Number(extra) || 0);
      case 'zleg':
      case 'zl':
      case 'zreq': {
        const [k, d, v] = String(extra).split('.');
        const g = GUIDES.get(k);
        if (!g) return zonesScreen(ctx, me);
        if (what === 'zreq') {
          if (!g.dirs.some(([one]) => legState(me.schools[k]?.d?.[one]) === 'y')) return guideScreen(ctx, me, g);
          return say({ ...ctx, back: `y:zone:${k}` }, `${x.gRequestText}\n\n<pre>${esc(guideRequest(g, me.schools[k]))}</pre>`, [[link(x.zForum, FORUM)]]);
        }
        if (!g.dirs.some(([one]) => one === d)) return guideScreen(ctx, me, g);
        return what === 'zleg' ? legScreen(ctx, me, g, d) : legTap(ctx, me, g, d, v);
      }
      case 'zone':
      case 'here':
      case 'zphoto':
      case 'zset': {
        const [k, v] = String(extra).split('.');
        const s = ALL_SCHOOLS.get(k);
        if (!s) return zonesScreen(ctx, me);
        if (what === 'zone') return zoneScreen(ctx, me, s);
        if (what === 'zphoto') return me.schools[k]?.photo ? sendPhoto(ctx, me.schools[k].photo) : null;
        if (GUIDES.has(k) && (what === 'here' || !['x', 'd'].includes(v))) return zoneScreen(ctx, me, s); // buttons from before directions
        if (what === 'here') {
          me.at = { k, t: now() };
          me.near = 0;
          me.noteFor = null;
          await save(ctx.userId, me);
          return say({ ...ctx, back: `y:zone:${k}` }, h(`🏫 ${esc(s[ctx.L])}`) + p(x.zAsk) + foot(x.zonesNote));
        }
        if (v === 'x') {
          delete me.schools[k];
          me.at = null;
        } else if (v === 'y' || v === 'n') me.schools[k] = { ...me.schools[k], sign: v, speed: undefined, done: undefined, t: now() };
        else if (v === 'd' && (GUIDES.has(k) ? GUIDES.get(k).dirs.every(([d]) => ['y', 'n'].includes(legState(me.schools[k]?.d?.[d]))) && Object.values(me.schools[k].d).some((l) => l.sign === 'y') : checked(me.schools[k]) && me.schools[k].sign === 'y')) me.schools[k] = { ...me.schools[k], done: true };
        else if (['0', '20', '30', '40'].includes(v) && me.schools[k]?.sign === 'y') me.schools[k] = { ...me.schools[k], speed: Number(v), t: now() };
        await save(ctx.userId, me);
        return zoneScreen(ctx, me, s);
      }
      case 'place':
      case 'photo':
      case 'note':
      case 'fixed':
      case 'drop': {
        const r = me.places.find((one) => one.i === Number(extra));
        if (!r) return listScreen(ctx, me, 0, x.gone);
        if (what === 'place') return placeScreen(ctx, r);
        if (what === 'photo') return r.photo ? sendPhoto(ctx, r.photo) : null;
        if (what === 'note') {
          me.noteFor = { i: r.i, t: now() };
          await save(ctx.userId, me);
          return say({ ...ctx, back: `y:place:${r.i}` }, p(x.askNote));
        }
        me.places = me.places.filter((one) => one !== r);
        if (what === 'fixed') me.fixed += 1;
        await save(ctx.userId, me);
        return listScreen(ctx, me, 0, what === 'fixed' ? x.nice : '');
      }
      case 'goal': // buttons in messages from when the goal was a number of edits
      case 'aim':
        if (what === 'goal' || !AIMS.includes(Number(extra))) return say(inside, p(x.askAim), [AIMS.map((n) => btn(String(n), `y:aim:${n}`))]);
        me.aim = Number(extra);
        break;
      case 'check':
        if (extra !== 'ok') return checkScreen(ctx, Number(extra) & ALL_CHECKED);
        if (me.checkDay === today()) return screen(ctx, me, x.checkAlready);
        me.checkDay = today();
        me.checks += 1;
        await save(ctx.userId, me);
        return screen(ctx, me, x.checkNice);
      case 'slip':
        if (extra !== 'ok') return say({ ...ctx, back: 'y:check' }, `<b>${x.slip}</b>\n\n${x.slipText}\n\n<pre>${esc(x.slipPost)}</pre>`, [[btn(x.slipDone, 'y:slip:ok')], [link(x.zForum, FORUM), link(x.editor, EDITOR)]]);
        me.told += 1;
        await save(ctx.userId, me);
        return screen(ctx, me, x.slipNice);
      case 'remind':
        me.remind = !me.remind;
        await toast(ctx, me.remind ? x.remindSet : x.remindGone);
        break;
      case 'task': return say(ctx, taskText(me, ctx.L), taskRows(me, x, ctx.L));
      case 'other':
        me.skip = (me.skipDay === today() ? me.skip : 0) + 1;
        me.skipDay = today();
        await save(ctx.userId, me);
        return say(ctx, taskText(me, ctx.L), taskRows(me, x, ctx.L));
      case 'done':
        if (me.doneDay === today()) return toast(ctx, x.already);
        me.doneDay = today();
        me.done += 1;
        await save(ctx.userId, me);
        return say(ctx, taskText(me, ctx.L), taskRows(me, x, ctx.L));
      case 'steps':
        if (STEPS.some((s) => s.key === extra)) {
          me.steps = me.steps.includes(extra) ? me.steps.filter((k) => k !== extra) : [...me.steps, extra];
          await save(ctx.userId, me);
        }
        return say(inside, h(x.steps) + p(x.stepsText), STEPS.map((s) => [link(s[ctx.L], s.url), btn(me.steps.includes(s.key) ? '✅' : '⬜', `y:steps:${s.key}`)]));
      default: return null;
    }
    await save(ctx.userId, me);
    return screen(ctx, me);
  }

  /** A note that was asked for, or a number: this person's edit count. Returns null when it isn't for us. */
  async function typed(ctx, text) {
    if (!(await allowed(ctx.userId))) return null;
    const mine = await load(ctx.userId);
    if (mine.hoursFor) {
      const { k, d, t } = mine.hoursFor;
      const l = mine.schools[k]?.d?.[d];
      const fresh = t > now() - 600 && l && nextStep(l) === 'hours' && !/https?:\/\//.test(text);
      mine.hoursFor = null;
      if (fresh) Object.assign(l, { hours: cut(text.trim().replace(/\s+/g, ' '), 120), t: now() });
      await save(ctx.userId, mine);
      if (fresh) return legScreen(ctx, mine, GUIDES.get(k), d);
    }
    if (mine.noteFor) {
      const r = mine.places.find((one) => one.i === mine.noteFor.i);
      const fresh = mine.noteFor.t > now() - 600 && !/https?:\/\//.test(text);
      mine.noteFor = null;
      if (r && fresh) r.note = cut(text.trim(), 200);
      await save(ctx.userId, mine);
      if (r && fresh) return placeScreen(ctx, r, X[ctx.L].saved1);
    }
    const digits = latinDigits(text.trim()).replace(/[,\s]/g, '');
    if (!/^\d{1,7}$/.test(digits)) return null;
    const x = X[ctx.L];
    const me = await load(ctx.userId);
    const before = me.edits;
    me.edits = Number(digits);
    await save(ctx.userId, me);
    const level = before === null ? null : LEVELS.filter(([, n]) => before < n && me.edits >= n).at(-1);
    return screen(ctx, me, x.saved(num(me.edits)) + (level ? `<br>${x.up(level[0])}` : ''));
  }

  /** Everyone who wants today's reminder and hasn't done the task. */
  async function reminders() {
    const out = [];
    for (const row of await store.settingsLike('me:')) {
      const userId = Number(row.key.slice(3));
      if (!JSON.parse(row.value).remind || !(await allowed(userId))) continue;
      const me = await load(userId);
      if (me.doneDay === today()) continue;
      out.push({ userId, build: (L) => [taskText(me, L), taskRows(me, X[L], L)] });
    }
    return out;
  }

  return { allowed, tap, typed, fileIn, backups, reminders, savePlace, schoolPlace, attach, zonesButton: (L) => btn(X[L].zones, 'y:zones'), placeButtons: (L) => (notes ? [notes.button(L), btn(X[L].list, 'y:places')] : [btn(X[L].add, 'y:add'), btn(X[L].list, 'y:places')]), button: (L) => btn(X[L].title, 'y') };
}
