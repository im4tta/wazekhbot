// The help cards. An admin can change any of them from the group with /card,
// so this file only holds the starting text.
//
// Before launch: a senior editor checks the rules, a native Khmer speaker
// checks the Khmer. Cards with pending: true tell the reader that Cambodia's
// own rule isn't settled yet; /card <key> approve takes that line away.

export const CARDS = [
  {
    key: 'none',
    lesson: 'name',
    topic: true,
    title: { km: 'ផ្លូវមិនស្គាល់ឈ្មោះ', en: 'Street name unknown' },
    body: {
      km: 'បើមិនស្គាល់ឈ្មោះផ្លូវ សូមកុំស្មានដាក់។\n\n1. ចុចលើផ្លូវនោះ។\n2. នៅត្រង់ Address → Street សូមជ្រើសរើស <b>None</b>។\n3. ចុច <b>Save</b>។ អ្នកកម្រិត 1 អាចឃើញ <b>Send for review</b> ជំនួស។\n\nពេលដឹងឈ្មោះច្បាស់ ចាំបន្ថែមតាមក្រោយ។',
      en: 'If you don’t know the street name, don’t guess.\n\n1. Click the road.\n2. Under Address → Street, choose <b>None</b>.\n3. Press <b>Save</b>. A level 1 editor may see <b>Send for review</b> instead.\n\nAdd the name later, once you’re sure.',
    },
    phrases: ['មិនស្គាល់ឈ្មោះ', 'អត់ស្គាល់ឈ្មោះ', 'អត់ដឹងឈ្មោះ', 'មិនដឹងឈ្មោះ', 'គ្មានឈ្មោះផ្លូវ', 'អត់មានឈ្មោះផ្លូវ', 'ផ្លូវអត់ឈ្មោះ', 'ឈ្មោះផ្លូវដាក់អ្វី', 'ឈ្មោះផ្លូវដាក់អី', 'street none', 'no street name', 'no name', 'unknown street', 'unnamed road', 'street name អត់ដឹង', 'ផ្លូវនេះឈ្មោះអី', 'ផ្លូវនេះឈ្មោះអ្វី'],
    quiz: {
      q: { km: 'អ្នកគូសផ្លូវថ្មីមួយ តែមិនស្គាល់ឈ្មោះ។ ត្រូវដាក់អ្វីនៅ Street?', en: 'You drew a new road but don’t know its name. What goes in Street?' },
      options: { km: ['ឈ្មោះដែលស្មានថាត្រូវ', 'None', 'ឈ្មោះភូមិ', 'ទុកពណ៌ក្រហមចោល'], en: ['A name that seems right', 'None', 'The village name', 'Leave it red'] },
      answer: 1,
      why: { km: 'ជ្រើសរើស None រួចបន្ថែមឈ្មោះពេលដឹងច្បាស់។', en: 'Choose None, and add the name once you’re sure.' },
    },
  },
  {
    key: 'units',
    lesson: 'setup',
    topic: true,
    title: { km: 'ប្ដូរពី mph ទៅ km/h', en: 'Change mph to km/h' },
    body: {
      km: 'ក្នុង Map Editor៖\n\n1. ចូល <b>Settings</b>។\n2. ត្រង់ <b>Units</b> ជ្រើសរើស <b>Metric</b>។\n\nល្បឿននឹងបង្ហាញជា km/h ជំនួស mph។ សូមពិនិត្យរឿងនេះមុនកែល្បឿន ព្រោះលេខ 50 ជា mph គឺប្រហែល 80 km/h។',
      en: 'In the Map Editor:\n\n1. Open <b>Settings</b>.\n2. Under <b>Units</b>, choose <b>Metric</b>.\n\nSpeeds will show in km/h instead of mph. Check this before you edit a speed, because 50 in mph is about 80 km/h.',
    },
    phrases: ['ប្ដូរ mph', 'mph', 'km/h', 'kmh', 'metric', 'units', 'imperial', 'miles', 'ម៉ាយ', 'គីឡូម៉ែត្រក្នុងមួយម៉ោង', 'គីឡូម៉ែត', 'kilometers', 'kilometres', 'ខ្នាតរង្វាស់', 'ប្ដូរខ្នាត'],
    quiz: {
      q: { km: 'ល្បឿនក្នុង Map Editor បង្ហាញជា mph។ ត្រូវប្ដូរនៅឯណា?', en: 'Speeds in the Map Editor show in mph. Where do you change that?' },
      options: { km: ['Settings → Units → Metric', 'Address → Street', 'Layers → Roads', 'ប្ដូរមិនបានទេ'], en: ['Settings → Units → Metric', 'Address → Street', 'Layers → Roads', 'It can’t be changed'] },
      answer: 0,
      why: { km: 'Metric បង្ហាញល្បឿនជា km/h។', en: 'Metric shows speeds in km/h.' },
    },
  },
  {
    key: 'connect',
    lesson: 'join',
    topic: true,
    title: { km: 'ផ្លូវដែលមិនភ្ជាប់គ្នា', en: 'Roads that don’t connect' },
    body: {
      km: 'បើផ្លូវពីរមិនភ្ជាប់គ្នា Waze មិនអាចនាំអ្នកបើកបរឆ្លងកាត់ត្រង់នោះបានទេ។\n\n1. ពង្រីកផែនទីឱ្យជិត។\n2. ចុចលើផ្លូវ រួចអូសចុងរបស់វាទៅដាក់លើផ្លូវមួយទៀត។ ចំណុចប្រសព្វនឹងកើតឡើងដោយខ្លួនឯង។\n3. ពិនិត្យព្រួញបត់៖ ពណ៌បៃតងគឺបត់បាន ពណ៌ក្រហមគឺបត់មិនបាន។ ចុចលើព្រួញ ដើម្បីប្ដូរ។\n4. ចុច <b>Save</b>។ អ្នកកម្រិត 1 អាចឃើញ <b>Send for review</b> ជំនួស។',
      en: 'If two roads aren’t joined, Waze can’t send drivers through that spot.\n\n1. Zoom in close.\n2. Click the road and drag its end onto the other road. A junction appears by itself.\n3. Check the turn arrows: green means allowed, red means not allowed. Click an arrow to change it.\n4. Press <b>Save</b>. A level 1 editor may see <b>Send for review</b> instead.',
    },
    phrases: ['ផ្លូវដាច់', 'ដាច់មួយកំណាត់', 'មិនភ្ជាប់', 'មិនជាប់', 'អត់ជាប់', 'ភ្ជាប់ផ្លូវ', 'តភ្ជាប់', 'ផ្លូវប្រសព្វ', 'not connected', 'connect', 'disconnected', 'junction', 'node', 'gap', 'broken road', 'join roads'],
    quiz: {
      q: { km: 'អ្នកអូសចុងផ្លូវទៅដាក់លើផ្លូវមួយទៀតហើយ។ បន្ទាប់ត្រូវពិនិត្យអ្វី?', en: 'You dragged a road’s end onto another road. What do you check next?' },
      options: { km: ['ពណ៌ផ្ទះ', 'ព្រួញបត់', 'អាកាសធាតុ', 'មិនបាច់ពិនិត្យទេ'], en: ['House colors', 'The turn arrows', 'The weather', 'Nothing'] },
      answer: 1,
      why: { km: 'បៃតងបត់បាន ក្រហមបត់មិនបាន។ ចុចលើព្រួញ ដើម្បីប្ដូរ។', en: 'Green is allowed, red isn’t. Click an arrow to change it.' },
    },
  },
  {
    key: 'link',
    topic: true,
    title: { km: 'ចម្លងតំណទីតាំង', en: 'Copy a link to a place' },
    body: {
      km: '<b>លើកុំព្យូទ័រ (Map Editor)</b>\n1. ពង្រីកទៅកន្លែងនោះ រួចចុចលើផ្លូវដែលចង់បង្ហាញ។\n2. ចុចរូបតំណ (<b>Permalink</b>) នៅខាងស្ដាំខាងលើ។\n3. ផ្ញើតំណនោះមកខ្ញុំក្នុងសារឯកជន។\n\n<b>លើទូរសព្ទ</b>\nផ្ញើទីតាំង Telegram មកខ្ញុំក្នុងសារឯកជន ឬចុចចែករំលែកទីកន្លែងក្នុងកម្មវិធី Waze រួចផ្ញើតំណនោះមក។',
      en: '<b>On a computer (Map Editor)</b>\n1. Zoom to the place and click the road you mean.\n2. Click the link icon (<b>Permalink</b>) at the top right.\n3. Send me that link in a private message.\n\n<b>On a phone</b>\nSend me a Telegram location in a private message, or share the place from the Waze app and send me that link.',
    },
    phrases: ['permalink', 'ចម្លងតំណ', 'តំណទីតាំង', 'យកតំណ', 'ផ្ញើតំណ', 'copy link', 'copy the link', 'ផ្ញើ link', 'យក link', 'share location', 'ផ្ញើទីតាំង', 'share link'],
    quiz: {
      q: { km: 'មុនចុច Permalink គួរធ្វើអ្វីសិន?', en: 'What should you do before pressing Permalink?' },
      options: { km: ['បិទ browser', 'ពង្រីកទៅកន្លែងនោះ ហើយចុចលើផ្លូវ', 'លុបផ្លូវ', 'ប្ដូរភាសា'], en: ['Close the browser', 'Zoom to the place and click the road', 'Delete the road', 'Change the language'] },
      answer: 1,
      why: { km: 'តំណនឹងបើកចំកន្លែង និងចំផ្លូវដែលអ្នកចង់បង្ហាញ។', en: 'The link then opens on the exact place and road.' },
    },
  },
  {
    key: 'speed',
    lesson: 'speed',
    topic: true,
    title: { km: 'ល្បឿនកំណត់មិនត្រឹមត្រូវ', en: 'Wrong speed limit' },
    body: {
      km: 'ដាក់ល្បឿនតាមស្លាកសញ្ញានៅលើផ្លូវ កុំស្មាន។\n\n1. ពិនិត្យថា Settings → Units ជា Metric។\n2. ចុចលើផ្លូវ រួចរកកន្លែង <b>Speed limit</b> នៅខាងឆ្វេង។\n3. ដាក់លេខតាមស្លាក។ ផ្លូវទ្វេទិសមានល្បឿនមួយសម្រាប់ទិសនីមួយៗ។\n4. ចុច <b>Save</b>។ អ្នកកម្រិត 1 អាចឃើញ <b>Send for review</b> ជំនួស។\n\nបើល្បឿនប្ដូរនៅកណ្ដាលផ្លូវ ត្រូវកាត់ផ្លូវត្រង់នោះសិន។ បើគ្មានស្លាក សូមសួរអ្នកកែជាន់ខ្ពស់មុន។\n\nបើគ្មានសិទ្ធិកែ សូមផ្ញើតំណមកខ្ញុំក្នុងសារឯកជន ហើយសរសេរលេខដែលឃើញលើស្លាក។',
      en: 'Use the speed on the road sign. Don’t guess.\n\n1. Check that Settings → Units is Metric.\n2. Click the road and find <b>Speed limit</b> on the left.\n3. Enter the number on the sign. A two-way road has one speed for each direction.\n4. Press <b>Save</b>. A level 1 editor may see <b>Send for review</b> instead.\n\nIf the speed changes partway, cut the road there first. If there is no sign, ask a senior editor first.\n\nIf you can’t edit it, send me the link in a private message and write the number you saw on the sign.',
    },
    phrases: ['ល្បឿនកំណត់', 'កំណត់ល្បឿន', 'ល្បឿនខុស', 'ដាក់ល្បឿន', 'កែល្បឿន', 'ស្លាកល្បឿន', 'ល្បឿន', 'speed limit', 'speed', 'wrong speed', 'speed sign', 'no speed sign', 'គ្មានស្លាកល្បឿន', 'អត់មានស្លាកល្បឿន'],
    quiz: {
      q: { km: 'អ្នកមិនបានឃើញស្លាកល្បឿនទេ។ គួរធ្វើអ្វី?', en: 'You haven’t seen the speed sign. What should you do?' },
      options: { km: ['ដាក់ 40', 'ដាក់ដូចផ្លូវក្បែរនោះ', 'មិនស្មាន ហើយសួរអ្នកដែលបានឃើញស្លាក', 'ដាក់លេខខ្ពស់បំផុត'], en: ['Enter 40', 'Copy the road beside it', 'Don’t guess, ask someone who saw the sign', 'Enter the highest number'] },
      answer: 2,
      why: { km: 'ល្បឿនត្រូវមកពីស្លាកសញ្ញាពិតនៅលើផ្លូវ។', en: 'The speed has to come from the real sign on the road.' },
    },
  },
  {
    key: 'start',
    lesson: 'start',
    topic: true,
    title: { km: '3 ជំហានដំបូងសម្រាប់អ្នកកែថ្មី', en: 'First 3 steps for a new editor' },
    body: {
      km: '1. <b>ចាប់ផ្ដើមកន្លែងដែលអ្នកស្គាល់។</b> បើក Waze Map Editor លើកុំព្យូទ័រ (មិនមែនទូរសព្ទ) ចូលគណនី Waze រួចពង្រីកទៅតំបន់ជិតផ្ទះ។\n2. <b>កែរឿងតូចមួយ។</b> ឧទាហរណ៍ ផ្លូវដែលមិនភ្ជាប់គ្នា ឬឈ្មោះផ្លូវដែលអ្នកដឹងច្បាស់។ សូមកុំលុបផ្លូវ។\n3. <b>សុំឱ្យគេពិនិត្យ។</b> ចម្លងតំណ ផ្ញើតំណមកខ្ញុំក្នុងសារឯកជន រួចជ្រើសរើស «ពិនិត្យការកែរបស់ខ្ញុំ»។\n\nឆ្ងល់ត្រង់ណា សួរខ្ញុំបានគ្រប់ពេលក្នុងសារឯកជន។',
      en: '1. <b>Start where you know the roads.</b> Open the Waze Map Editor on a computer, not a phone, sign in with your Waze account and zoom to the area near your home.\n2. <b>Fix one small thing.</b> For example, two roads that aren’t joined, or a street name you’re sure of. Please don’t delete roads.\n3. <b>Ask for a review.</b> Copy the link, send me the link in a private message and choose “Review my edits”.\n\nAsk anything, any time, in a private message to me.',
    },
    phrases: ['ចាប់ផ្ដើម', 'អ្នកកែថ្មី', 'សមាជិកថ្មី', 'ជំហានដំបូង', 'របៀបកែផែនទី', 'ចង់កែផែនទី', 'ចូលរួមកែ', 'ចង់រៀនកែ', 'កែលើទូរសព្ទ', 'ប្រើទូរសព្ទ', 'ប្រើទូរស័ព្ទ', 'how to start', 'how to edit', 'how do i edit', 'edit the map', 'edit on phone', 'mobile', 'getting started', 'first steps', 'beginner', 'new editor', 'start editing'],
    quiz: {
      q: { km: 'អ្នកកែថ្មី គួរចាប់ផ្ដើមកែនៅកន្លែងណា?', en: 'Where should a new editor start?' },
      options: { km: ['តំបន់ដែលខ្លួនស្គាល់', 'ផ្លូវជាតិធំៗ', 'ប្រទេសផ្សេង', 'កន្លែងណាក៏បាន'], en: ['An area they know', 'The big national roads', 'Another country', 'Anywhere'] },
      answer: 0,
      why: { km: 'អ្នកដឹងថាផ្លូវពិតយ៉ាងម៉េច ហើយកែខុសតិចជាង។', en: 'You know what the real roads look like, so you make fewer mistakes.' },
    },
  },
  {
    key: 'draw',
    lesson: 'join',
    topic: true,
    title: { km: 'គូរផ្លូវថ្មី', en: 'Draw a new road' },
    body: {
      km: 'គូរតែផ្លូវដែលអ្នកដឹងថាមានពិត និងឡានអាចបើកបាន។ មើលជាមុនសិនថាផ្លូវនោះមានរួចហើយឬនៅ។\n\n1. ពង្រីកផែនទី ដើម្បីឃើញផ្លូវច្បាស់លើរូបផ្កាយរណប។\n2. ចុចគ្រាប់ចុច <b>I</b> រួចចុចលើផ្លូវចាស់ ត្រង់កន្លែងដែលផ្លូវថ្មីចេញ។\n3. ចុចតាមកណ្ដាលផ្លូវ។ ដាក់ចំណុចតែត្រង់កន្លែងដែលផ្លូវបត់។\n4. ចុចពីរដងដើម្បីបញ្ចប់ រួចកំណត់ឈ្មោះ ប្រភេទ និងទិសដៅ។\n5. ពិនិត្យព្រួញបត់ រួចចុច <b>Save</b>។\n\nបើអ្នកឃើញ <b>Send for review</b> ជំនួស Save នោះ Waze មិនទាន់ឱ្យផ្ញើផ្លូវថ្មីតាមវិធីនេះទេ។ សូមផ្ញើទីតាំងមកខ្ញុំក្នុងសារឯកជន រួចជ្រើសរើស «ខ្វះផ្លូវ»។',
      en: 'Draw only roads you know are real and a car can use. First check that the road isn’t on the map already.\n\n1. Zoom in until you see the road clearly in the satellite picture.\n2. Press <b>I</b>, then click the old road where the new one starts.\n3. Click along the middle of the road. Add points only where it bends.\n4. Double-click to finish, then set the name, type and direction.\n5. Check the turn arrows, then press <b>Save</b>.\n\nIf you see <b>Send for review</b> instead of Save, Waze doesn’t take new roads that way yet. Send me the place in a private message and choose “missing road”.',
    },
    phrases: ['គូរផ្លូវ', 'គូសផ្លូវ', 'ផ្លូវថ្មី', 'ដាក់ផ្លូវថ្មី', 'បន្ថែមផ្លូវ', 'ថែមផ្លូវ', 'បង្កើតផ្លូវ', 'ខ្វះផ្លូវ', 'អត់មានផ្លូវលើផែនទី', 'draw', 'draw a road', 'draw road', 'new road', 'add road', 'add a road', 'add new road', 'create road', 'create a road', 'missing road', 'new segment'],
    quiz: {
      q: { km: 'មុនគូរផ្លូវថ្មី ត្រូវពិនិត្យអ្វីមុនគេ?', en: 'What do you check first, before drawing a new road?' },
      options: { km: ['ផ្លូវនោះមានលើផែនទីរួចហើយឬនៅ', 'ពណ៌របស់ផ្លូវ', 'ចំនួនចំណុច', 'មិនបាច់ពិនិត្យទេ'], en: ['Whether it is already on the map', 'The road’s color', 'The number of points', 'Nothing'] },
      answer: 0,
      why: { km: 'ផ្លូវពីរគូរជាន់គ្នា ធ្វើឱ្យការនាំផ្លូវខុស។', en: 'Two roads drawn on top of each other lead to wrong directions.' },
    },
  },
  {
    key: 'names',
    lesson: 'name',
    pending: true,
    title: { km: 'សរសេរឈ្មោះផ្លូវ ខ្មែរ និងអង់គ្លេស', en: 'Writing road names in Khmer and English' },
    body: {
      km: 'អ្នកកែផែនទីកម្ពុជាបានស្នើក្នុងវេទិកា Waze (តុលា 2026) ដូច្នេះ៖\n\n• <b>ឈ្មោះចម្បង</b> ជាអង់គ្លេស៖ <code>Street 271</code>\n• <b>ឈ្មោះទីពីរ (Alternate)</b> ជាខ្មែរ៖ <code>ផ្លូវលេខ ២៧១</code>\n• សរសេរពាក្យពេញ៖ Street 271 មិនមែន St. 271 ទេ។\n• កុំដាក់ភាសាពីរក្នុងប្រអប់តែមួយ។\n\nបើមិនដឹងឈ្មោះ សូមជ្រើសរើស <b>None</b> កុំស្មាន។',
      en: 'Cambodian editors proposed this in the Waze forum (October 2026):\n\n• <b>Main name</b> in English: <code>Street 271</code>\n• <b>Alternate name</b> in Khmer: <code>ផ្លូវលេខ ២៧១</code>\n• Write words in full: Street 271, not St. 271.\n• Don’t put two languages in one box.\n\nIf you don’t know the name, choose <b>None</b>. Don’t guess.',
    },
    phrases: ['ឈ្មោះផ្លូវជាខ្មែរ', 'ឈ្មោះផ្លូវជាភាសាខ្មែរ', 'ឈ្មោះផ្លូវជាអង់គ្លេស', 'សរសេរឈ្មោះផ្លូវ', 'ឈ្មោះផ្លូវសរសេរ', 'ខ្មែរ ឬអង់គ្លេស', 'ដាក់ឈ្មោះផ្លូវ', 'ប្ដូរឈ្មោះផ្លូវ', 'ឈ្មោះផ្លូវខុស', 'ឈ្មោះទីពីរ', 'street name', 'road name', 'street names', 'road names', 'name in khmer', 'khmer name', 'english name', 'alternate', 'alternate name', 'alt name', 'rename', 'wrong name', 'st or street'],
    quiz: null,
  },
  {
    key: 'send',
    lesson: 'area',
    topic: true,
    title: { km: 'Save មិនបាន ឬឃើញ Send for review', en: 'Can’t save, or you see Send for review' },
    body: {
      km: 'អ្នកកែកម្រិត 1 អាចឃើញ <b>Send for review</b> ជំនួស Save។ នេះជារឿងធម្មតា។\n\n1. ចុច <b>Send for review</b>។\n2. សរសេរខ្លីៗថាអ្នកដឹងដោយរបៀបណា ឧទាហរណ៍៖ «ខ្ញុំបើកកាត់ទីនេះ ហើយឃើញស្លាក»។\n3. អ្នកកែស្ម័គ្រចិត្តនឹងពិនិត្យ ជាធម្មតាក្នុងរយៈពេលប៉ុន្មានថ្ងៃ ហើយ Waze ប្រាប់លទ្ធផលតាមអ៊ីមែល។\n\nក្នុងមួយថ្ងៃផ្ញើបានច្រើនបំផុត 10 ហើយផ្លូវនីមួយៗមានការកែបានច្រើនបំផុត 10។ វិធីនេះមិនទាន់អាចបង្កើត ឬលុបផ្លូវបានទេ។ សម្រាប់រឿងនោះ ឬបើផ្លូវជាប់សោ សូមផ្ញើតំណមកខ្ញុំក្នុងសារឯកជន។',
      en: 'A level 1 editor may see <b>Send for review</b> instead of Save. That’s normal.\n\n1. Press <b>Send for review</b>.\n2. Write briefly how you know, for example “I drove here and saw the sign”.\n3. Volunteer editors check it, usually within a few days, and Waze e-mails you the result.\n\nYou can send at most 10 a day, with at most 10 changes for each road. You can’t create or delete a road this way yet. For that, or if the road is locked, send me the link in a private message.',
    },
    phrases: ['send for review', 'រក្សាទុកមិនបាន', 'អត់ save បាន', 'save មិនបាន', 'save អត់បាន', 'save មិនចេញ', 'អត់ឃើញ save', 'cant save', 'can t save', 'can not save', 'cannot save', 'why can t i save', 'save button', 'no save', 'ប៊ូតុង save', 'suggest edit', 'suggested edit', 'រង់ចាំពិនិត្យ'],
    quiz: {
      q: { km: 'ពេលចុច Send for review គួរសរសេរអ្វី?', en: 'What should you write when you press Send for review?' },
      options: { km: ['មិនបាច់សរសេរ', 'អ្នកដឹងដោយរបៀបណា', 'លេខទូរសព្ទ', 'ពាក្យសម្ងាត់'], en: ['Nothing', 'How you know the change is right', 'Your phone number', 'Your password'] },
      answer: 1,
      why: { km: 'អ្នកពិនិត្យមិនស្គាល់កន្លែងនោះទេ។ ហេតុផលច្បាស់ជួយឱ្យគេយល់ព្រមលឿន។', en: 'The reviewer may not know the place. A clear reason helps them approve it sooner.' },
    },
  },
  {
    key: 'when',
    lesson: 'area',
    topic: true,
    title: { km: 'ពេលណាការកែចេញក្នុង Waze?', en: 'When does an edit show in Waze?' },
    body: {
      km: 'Waze ធ្វើបច្ចុប្បន្នភាពផែនទីប្រហែលមួយដងក្នុងមួយថ្ងៃ។ ដូច្នេះការកែមិនចេញភ្លាមក្នុងកម្មវិធី ឬ Live Map ទេ។\n\n1. ពិនិត្យថាបានចុច Save ហើយ។ បើផ្ញើជា Send for review ត្រូវរង់ចាំគេយល់ព្រមសិន។\n2. មើល <b>Tile build</b> នៅខាងក្រោម Map Editor។ បើពេលនោះក្រោយការកែរបស់អ្នក វាគួរចេញហើយ។\n3. បិទ ហើយបើកកម្មវិធី Waze ម្ដងទៀត។\n\nបើនៅតែមិនចេញក្រោយពីរបីថ្ងៃ សូមផ្ញើតំណមកខ្ញុំក្នុងសារឯកជន រួចជ្រើសរើស «ពិនិត្យការកែរបស់ខ្ញុំ»។',
      en: 'Waze updates the map about once a day, so an edit doesn’t show at once in the app or the Live Map.\n\n1. Check that you pressed Save. If you used Send for review, it has to be approved first.\n2. Look at <b>Tile build</b> at the bottom of the Map Editor. If that time is after your edit, it should show.\n3. Close the Waze app and open it again.\n\nStill nothing after two or three days? Send me the link in a private message and choose “review my edits”.',
    },
    phrases: ['អត់ចេញលើ app', 'អត់ចេញក្នុង waze', 'មិនចេញក្នុង waze', 'មិនទាន់ចេញ', 'អត់ទាន់ចេញ', 'កែហើយអត់ឃើញ', 'កែហើយមិនឃើញ', 'កែរួចមិនឃើញ', 'ប៉ុន្មានថ្ងៃទើបចេញ', 'ពេលណាចេញ', 'ពេលណាទើបឃើញ', 'update ពេលណា', 'not showing', 'not show', 'show in the app', 'show in app', 'my edit', 'edit not live', 'when will', 'how long', 'tile build', 'map update', 'refresh'],
    quiz: {
      q: { km: 'អ្នកទើប Save មុននេះមួយម៉ោង តែ app មិនទាន់ឃើញ។ ហេតុអ្វី?', en: 'You saved an hour ago, but the app doesn’t show it yet. Why?' },
      options: { km: ['ការកែបាត់ហើយ', 'ផែនទីធ្វើបច្ចុប្បន្នភាពប្រហែលមួយដងក្នុងមួយថ្ងៃ', 'ត្រូវកែម្ដងទៀត', 'ទូរសព្ទខូច'], en: ['The edit is lost', 'The map updates about once a day', 'You have to do it again', 'The phone is broken'] },
      answer: 1,
      why: { km: 'មើល Tile build នៅខាងក្រោម Map Editor ដើម្បីដឹងពេលចុងក្រោយ។', en: 'Tile build at the bottom of the Map Editor shows the last update.' },
    },
  },
  {
    key: 'alley',
    lesson: 'types',
    pending: true,
    title: { km: 'ផ្លូវតូច៖ Alley, Passageway ឬ Pedestrian path', en: 'Alley, passageway or pedestrian path' },
    body: {
      km: 'សូមសួរខ្លួនឯងថា រថយន្តបើកចូលបានទេ?\n\n• បើរថយន្តចូលបាន កុំដាក់ប្រភេទសម្រាប់អ្នកថ្មើរជើង ព្រោះ Waze អាចមិននាំអ្នកបើកបរចូលត្រង់នោះ។\n• បើចូលបានតែមនុស្សដើរ វាមិនមែនជាផ្លូវសម្រាប់រថយន្តទេ។\n• បើមិនប្រាកដ សូមផ្ញើតំណមកខ្ញុំក្នុងសារឯកជន និងរូបថត មុនប្ដូរប្រភេទផ្លូវ។',
      en: 'Ask yourself: can a car drive in?\n\n• If a car can, don’t use a type meant for people on foot, because Waze may not send drivers there.\n• If only people on foot can, it isn’t a road for cars.\n• If you’re not sure, send me the link and a photo in a private message before you change the road type.',
    },
    phrases: ['ផ្លូវតូច', 'ផ្លូវដើរ', 'ផ្លូវថ្មើរជើង', 'ផ្លូវអ្នកថ្មើរជើង', 'ច្រក', 'ផ្លូវលំ', 'ហែម', 'alley', 'passageway', 'pedestrian', 'pedestrian path', 'walking trail', 'narrow road', 'narrow street', 'ប្រភេទផ្លូវ', 'road type'],
    quiz: null,
  },
  {
    key: 'imagery',
    lesson: 'setup',
    title: { km: 'ជ្រើសរើសរូបភាពផ្កាយរណប', en: 'Choosing a satellite layer' },
    body: {
      km: 'ចូលបញ្ជីស្រទាប់ (Layers) ក្នុង Map Editor៖\n\n• <b>Satellite imagery</b> ជារូបភាពធម្មតា។ វាអាចចាស់។\n• <b>Additional imagery</b> អាចថ្មីជាង ប៉ុន្តែបង្ហាញសម្រាប់អ្នកកែកម្រិតខ្ពស់។\n• <b>GPS tracks</b> បង្ហាញដានដែលអ្នកប្រើ Waze បានបើកកាត់។\n\nរូបភាពមិនឃើញផ្លូវ មិនមែនមានន័យថាគ្មានផ្លូវទេ។ សូមសួរអ្នកស្គាល់កន្លែងនោះ មុននឹងលុប។',
      en: 'Open Layers in the Map Editor:\n\n• <b>Satellite imagery</b> is the usual picture. It can be old.\n• <b>Additional imagery</b> may be newer, but it shows only for higher-ranked editors.\n• <b>GPS tracks</b> show where Waze users have driven.\n\nA road that isn’t in the picture may still exist. Ask someone who knows the place before you delete it.',
    },
    phrases: ['រូបភាពផ្កាយរណប', 'ផ្កាយរណប', 'រូបភាពចាស់', 'រូបភាពមិនច្បាស់', 'រូបភាពមិនឃើញ', 'ស្រទាប់', 'satellite', 'additional imagery', 'imagery', 'layer', 'layers', 'gps tracks', 'gps points', 'google map ចាស់', 'old imagery', 'street view'],
    quiz: {
      q: { km: 'រូបភាពផ្កាយរណបមិនឃើញផ្លូវមួយ ដែលមានលើផែនទី។ គួរធ្វើអ្វី?', en: 'The satellite picture doesn’t show a road that is on the map. What should you do?' },
      options: { km: ['លុបផ្លូវភ្លាម', 'ពិនិត្យ GPS tracks និងសួរអ្នកស្គាល់កន្លែង', 'ប្ដូរឈ្មោះផ្លូវ', 'បិទផែនទី'], en: ['Delete the road at once', 'Check GPS tracks and ask someone who knows the place', 'Rename the road', 'Close the map'] },
      answer: 1,
      why: { km: 'រូបភាពអាចថតមុនពេលសង់ផ្លូវ។', en: 'The picture may be older than the road.' },
    },
  },
  {
    key: 'direction',
    lesson: 'turns',
    title: { km: 'ទិសដៅ ឬការបត់មានការផ្លាស់ប្ដូរ', en: 'Direction or turn has changed' },
    body: {
      km: '<b>ទិសដៅផ្លូវ</b>\nចុចលើផ្លូវ រួចប្ដូរទិសដៅនៅខាងឆ្វេង ឬចុចគ្រាប់ចុច R។ ព្រួញលើផ្លូវបង្ហាញទិស។\n\n<b>ការបត់</b>\nចុចលើផ្លូវ រួចមើលព្រួញនៅផ្លូវប្រសព្វ។ បៃតងបត់បាន ក្រហមបត់មិនបាន។ ចុចលើព្រួញ ដើម្បីប្ដូរ។\n\nសូមកែតែពេលអ្នកបានឃើញស្លាកសញ្ញាពិត។ ទិសដៅខុសអាចនាំអ្នកបើកបរបញ្ច្រាសទិស។',
      en: '<b>Road direction</b>\nClick the road and change the direction on the left, or press R. The arrows on the road show the direction.\n\n<b>Turns</b>\nClick the road and look at the arrows at the junction. Green is allowed, red isn’t. Click an arrow to change it.\n\nChange these only when you’ve seen the real sign. A wrong direction can send drivers against the traffic.',
    },
    phrases: ['ទិសដៅ', 'ឯកទិស', 'ទ្វេទិស', 'ផ្លូវទៅមក', 'ហាមបត់', 'បត់ឆ្វេង', 'បត់ស្ដាំ', 'បត់មិនបាន', 'បញ្ច្រាសទិស', 'one way', 'two way', 'oneway', 'direction', 'turn', 'no turn', 'u turn', 'turn arrow'],
    quiz: {
      q: { km: 'ព្រួញពណ៌ក្រហមនៅផ្លូវប្រសព្វ មានន័យដូចម្ដេច?', en: 'What does a red arrow at a junction mean?' },
      options: { km: ['បត់បាន', 'បត់មិនបាន', 'ផ្លូវកំពុងជួសជុល', 'ផ្លូវមានស្ទះ'], en: ['The turn is allowed', 'The turn isn’t allowed', 'Roadworks', 'Traffic jam'] },
      answer: 1,
      why: { km: 'ចុចលើព្រួញ ដើម្បីប្ដូររវាងបៃតង និងក្រហម។', en: 'Click the arrow to switch between green and red.' },
    },
  },
  {
    key: 'remove',
    lesson: 'simple',
    title: { km: 'កុំលុបផ្លូវចាស់', en: 'Keep old roads' },
    body: {
      km: 'ការលុបផ្លូវធ្វើឱ្យបាត់ទិន្នន័យល្បឿនរបស់វា។ បើអាច សូមកែផ្លូវចាស់ ជំនួសការគូរថ្មី។\n\n1. អូសផ្លូវចាស់ទៅទីតាំងត្រឹមត្រូវ។\n2. កែឈ្មោះ និងទិសដៅ។\n3. លុបតែពេលផ្លូវនោះពិតជាគ្មាន។\n\nបើមិនប្រាកដថាផ្លូវនោះនៅមានឬអត់ សូមផ្ញើតំណមកខ្ញុំក្នុងសារឯកជន ហើយសួរអ្នកស្គាល់កន្លែងនោះ។',
      en: 'Deleting a road also deletes its speed data. If you can, fix the old road instead of drawing a new one.\n\n1. Drag the old road to the right place.\n2. Fix its name and direction.\n3. Delete it only when the road really doesn’t exist.\n\nNot sure whether the road is still there? Send me the link in a private message and ask someone who knows the place.',
    },
    phrases: ['លុបផ្លូវ', 'លុបចោល', 'លុបផ្លូវចាស់', 'ផ្លូវលែងមាន', 'ផ្លូវអត់មានទៀត', 'delete', 'delete road', 'delete a road', 'remove road', 'remove a road', 'road is gone', 'road does not exist'],
    quiz: {
      q: { km: 'ផ្លូវមួយគូរខុសទីតាំងបន្តិច។ គួរធ្វើអ្វី?', en: 'A road is drawn a little off its real place. What should you do?' },
      options: { km: ['លុប ហើយគូរថ្មី', 'អូសវាទៅទីតាំងត្រឹមត្រូវ', 'ប្ដូរឈ្មោះ', 'ទុកចោល'], en: ['Delete it and draw a new one', 'Drag it to the right place', 'Rename it', 'Leave it'] },
      answer: 1,
      why: { km: 'ផ្លូវចាស់រក្សាទិន្នន័យល្បឿន។ ការលុបធ្វើឱ្យវាបាត់។', en: 'The old road keeps its speed data. Deleting it loses that.' },
    },
  },
  {
    key: 'shape',
    lesson: 'bridge',
    title: { km: 'រង្វង់មូល និងស្ពាន', en: 'Roundabouts and bridges' },
    body: {
      km: '<b>រង្វង់មូល</b>\nចុចគ្រាប់ចុច <b>O</b> រួចគូររង្វង់មូលរបស់ Waze។ កុំគូរផ្លូវធម្មតាជារង្វង់ដោយដៃ។\n\n<b>ស្ពាន និងផ្លូវក្រោមដី</b>\nផ្លូវដែលឆ្លងពីលើគ្នា មិនត្រូវមានចំណុចប្រសព្វទេ។ ចុចលើស្ពាន រួចប្ដូរ <b>Elevation</b> ទៅ 1។ ផ្លូវខាងក្រោមនៅ Ground។\n\nបើរង្វង់មូល ឬស្ពានមានរួចហើយ តែខុស សូមផ្ញើតំណមកខ្ញុំក្នុងសារឯកជន មុននឹងលុប។',
      en: '<b>Roundabouts</b>\nPress <b>O</b> and draw Waze’s own roundabout. Don’t draw an ordinary road in a circle by hand.\n\n<b>Bridges and underpasses</b>\nRoads that cross above each other must not share a junction. Click the bridge and set <b>Elevation</b> to 1. The road below stays at Ground.\n\nIf a roundabout or bridge is already there but wrong, send me the link in a private message before you delete it.',
    },
    phrases: ['រង្វង់មូល', 'គូររង្វង់', 'ស្ពាន', 'ស្ពានអាកាស', 'ផ្លូវក្រោមដី', 'roundabout', 'circle', 'bridge', 'flyover', 'overpass', 'underpass', 'tunnel', 'elevation'],
    quiz: {
      q: { km: 'ស្ពានអាកាសឆ្លងពីលើផ្លូវមួយ។ ត្រូវដាក់ចំណុចប្រសព្វទេ?', en: 'A flyover crosses above a road. Should they share a junction?' },
      options: { km: ['ដាក់', 'មិនដាក់ ហើយប្ដូរ Elevation របស់ស្ពាន', 'លុបផ្លូវខាងក្រោម', 'ដាក់ពណ៌ក្រហម'], en: ['Yes', 'No, and change the bridge’s Elevation', 'Delete the road below', 'Color it red'] },
      answer: 1,
      why: { km: 'បើមានចំណុចប្រសព្វ Waze អាចប្រាប់ឱ្យបត់ពីលើស្ពានចុះក្រោម។', en: 'With a junction, Waze could tell drivers to turn off the bridge onto the road below.' },
    },
  },
  {
    key: 'driving',
    title: { km: 'ផ្លូវស្ទះ ប៉ូលិស កាមេរ៉ា ឬគ្រោះថ្នាក់', en: 'Traffic, police, cameras or hazards' },
    body: {
      km: 'រឿងទាំងនេះរាយការណ៍ក្នុង <b>កម្មវិធី Waze</b> មិនមែនក្នុង Map Editor ទេ។\n\n• ចុចប៊ូតុង <b>Report</b> ក្នុងកម្មវិធី រួចជ្រើសរើសប្រភេទ។\n• បើផែនទីខុសពេលកំពុងធ្វើដំណើរ៖ <b>Report</b> → <b>Map issue</b> → ជ្រើសរើសប្រភេទ → សរសេរចំណាំ → <b>Send</b>។\n\nសូមឱ្យអ្នករួមដំណើរធ្វើ ឬឈប់ឡានសិន។ កុំប្រើទូរសព្ទពេលកំពុងបើកបរ។',
      en: 'These are reported in the <b>Waze app</b>, not in the Map Editor.\n\n• Tap <b>Report</b> in the app and choose what you see.\n• If the map itself is wrong while you’re on the road: <b>Report</b> → <b>Map issue</b> → choose the type → add a comment → <b>Send</b>.\n\nLet a passenger do it, or stop first. Please don’t use your phone while driving.',
    },
    phrases: ['ផ្លូវស្ទះ', 'ស្ទះចរាចរណ៍', 'កកស្ទះ', 'ប៉ូលិស', 'នគរបាលចរាចរណ៍', 'កាមេរ៉ាល្បឿន', 'កាមេរ៉ា', 'គ្រោះថ្នាក់ចរាចរណ៍', 'ទឹកជំនន់', 'ផ្លូវលិចទឹក', 'traffic', 'traffic jam', 'police', 'speed camera', 'red light camera', 'camera', 'accident', 'hazard', 'crash', 'flood', 'flooded', 'map issue', 'report in the app'],
    quiz: null,
  },
  {
    key: 'levels',
    lesson: 'area',
    pending: true,
    title: { km: 'កម្រិតអ្នកកែ និងសោផ្លូវ', en: 'Editor levels and road locks' },
    body: {
      km: '• អ្នកកែកម្រិត 1 ផ្ញើការកែជា <b>suggestion</b> ឱ្យគេពិនិត្យ៖ យ៉ាងច្រើន 10 ក្នុងមួយថ្ងៃ។ មើលប្រធានបទ Send for review។\n• ផ្លូវធំៗអាចមានសោ (<b>Lock level</b>)។ បើកម្រិតអ្នកទាបជាងសោ អ្នកកែផ្លូវនោះមិនបានទេ។\n• សូមផ្ញើតំណមកខ្ញុំក្នុងសារឯកជន រួចអ្នកកែកម្រិតខ្ពស់អាចជួយ។',
      en: '• A level 1 editor sends edits as <b>suggestions</b> for review: at most 10 a day. See the topic “Send for review”.\n• Bigger roads can be locked (<b>Lock level</b>). If your level is below the lock, you can’t edit that road.\n• Send me the link in a private message, and a higher-level editor can help.',
    },
    phrases: ['ឡើងកម្រិត', 'កម្រិតអ្នកកែ', 'កម្រិត 2', 'level 2', 'level 1', 'level up', 'lock', 'lock level', 'locked', 'ចាក់សោ', 'សោផ្លូវ', 'ដោះសោ', 'unlock', 'suggestion', 'suggestions', 'កែមិនបាន', '10 ក្នុងមួយថ្ងៃ', 'daily limit', 'rank', 'level 3', 'higher level', 'editor level'],
    quiz: null,
  },
  {
    key: 'review',
    lesson: 'check',
    title: { km: 'សុំឱ្យគេពិនិត្យការកែ', en: 'Ask for a review' },
    body: {
      km: '1. ចម្លងតំណ (Permalink) នៅកន្លែងដែលអ្នកបានកែ។\n2. ផ្ញើតំណនោះមកខ្ញុំក្នុងសារឯកជន។\n3. ជ្រើសរើស <b>ពិនិត្យការកែរបស់ខ្ញុំ</b>។\n\nសំណើនឹងបង្ហាញក្នុង Map Issues &amp; Reports ហើយខ្ញុំប្រាប់អ្នក ពេលមានគេពិនិត្យរួច។',
      en: '1. Copy the link (Permalink) at the place you edited.\n2. Send me that link in a private message.\n3. Choose <b>Review my edits</b>.\n\nThe request appears in Map Issues &amp; Reports, and I tell you when someone has checked it.',
    },
    phrases: ['ពិនិត្យការកែ', 'ពិនិត្យ edit', 'ជួយពិនិត្យ', 'ជួយ review', 'review', 'review edits', 'review my edits', 'approve', 'អនុម័ត', 'check my edits', 'ពិនិត្យឱ្យផង'],
    quiz: null,
  },
  {
    key: 'learn',
    lesson: 'home',
    title: { km: 'កន្លែងរៀន', en: 'Where to learn' },
    body: {
      km: '• <b>ក្នុងក្រុមនេះ៖</b> topic Tips &amp; Resources និង 🏠 ម៉ឺនុយរបស់ខ្ញុំ។\n• <b>សាកល្បងចំណេះដឹង៖</b> 🎯 សំណួរខ្លី ក្នុងម៉ឺនុយ មានសំណួរខ្លីៗជាភាសាខ្មែរ។\n• <b>ពី Waze៖</b> មគ្គុទេសក៍ចាប់ផ្ដើម ជាភាសាអង់គ្លេស។ ចុចប៊ូតុងខាងក្រោម។\n\nវិធានក្នុងមគ្គុទេសក៍របស់ប្រទេសផ្សេង អាចខុសពីកម្ពុជា។ បើមិនប្រាកដ សូមសួរមុន។',
      en: '• <b>In this group:</b> the Tips &amp; Resources topic and my 🏠 menu.\n• <b>Test yourself:</b> 🎯 Quiz in the menu has short questions in Khmer or English.\n• <b>From Waze:</b> the quick-start guide, in English. Use the button below.\n\nRules in another country’s guide can differ from Cambodia’s. If you’re not sure, ask first.',
    },
    phrases: ['រៀននៅឯណា', 'កន្លែងរៀន', 'មេរៀន', 'វីដេអូ', 'វគ្គសិក្សា', 'រៀនកែផែនទី', 'learn', 'video', 'course', 'tutorial', 'guide', 'wazeopedia', 'training'],
    links: [{ km: 'មគ្គុទេសក៍របស់ Waze', en: 'Waze quick-start guide', url: 'https://www.waze.com/discuss/t/map-editing-quick-start-guide/377946' }],
    quiz: null,
  },
  {
    key: 'roadcheck',
    lesson: 'tools',
    topic: true,
    title: { km: 'Road Check៖ ពិនិត្យផ្លូវ', en: 'Road Check: find road mistakes' },
    body: {
      km: '<b>Road Check</b> ជា userscript ក្រៅផ្លូវការ សម្រាប់ Waze Map Editor ជាខ្មែរ និងអង់គ្លេស។ វាមិនរក្សាទុក និងមិនផ្ញើជំនួសអ្នកឡើយ។\n\n• <b>បញ្ហា៖</b> ពិនិត្យ 20 យ៉ាង ដូចជាផ្លូវមិនភ្ជាប់គ្នា។\n• <b>កែផ្លូវ៖</b> ដាក់ឈ្មោះអង់គ្លេស និងខ្មែរ ប្ដូរប្រភេទ និងល្បឿន ម្ដងមួយផ្លូវ។\n• <b>ពណ៌៖</b> ឃើញភ្លាមថាផ្លូវណាខ្វះឈ្មោះ ឬខ្វះល្បឿនកំណត់។\n\n<b>ដំឡើងលើកុំព្យូទ័រ</b>\n1. បន្ថែម Tampermonkey ទៅក្នុង Chrome, Edge ឬ Firefox។\n2. ក្នុង Chrome ឬ Edge សូមចុចស្ដាំលើរូប Tampermonkey ចុច <b>Manage Extension</b> រួចបើក <b>Allow User Scripts</b>។\n3. ចុចប៊ូតុងខាងក្រោម រួចចុចប៊ូតុងដំឡើង។\n\nសូមសាកវាក្នុង Practice mode មុនសិន ហើយពិនិត្យការកែនីមួយៗ មុនរក្សាទុក ឬផ្ញើ។',
      en: '<b>Road Check</b> is an unofficial userscript for the Waze Map Editor, in Khmer and English. It never saves or sends for you.\n\n• <b>Finds problems:</b> 20 checks, such as roads that aren’t joined.\n• <b>Fixes one road at a time:</b> English and Khmer names, type and speed.\n• <b>Colors the map:</b> see which roads have no name or no speed limit.\n\n<b>Install it on a computer</b>\n1. Add Tampermonkey to Chrome, Edge or Firefox.\n2. In Chrome or Edge, right-click the Tampermonkey icon, choose <b>Manage Extension</b> and turn on <b>Allow User Scripts</b>.\n3. Use the button below, then press the install button.\n\nTry it in practice mode first, and check every change before you save or send it.',
    },
    phrases: ['road check', 'roadcheck', 'script', 'userscript', 'user script', 'greasy fork', 'greasyfork', 'tampermonkey', 'extension', 'ស្គ្រីប', 'ឧបករណ៍ពិនិត្យផ្លូវ', 'ដំឡើង script', 'install script'],
    links: [{ km: 'ដំឡើង Road Check', en: 'Install Road Check', url: 'https://greasyfork.org/scripts/612731' }],
    quiz: null,
  },
];
