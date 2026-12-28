// Five Phnom Penh schools to check in detail, one direction of the road at a time.
//
// From "Satellite report, 9 schools in the Map Help list", 26 December 2026 (page
// numbers are its pages). Its authors did not visit the schools, so nothing here is
// a checked fact. Each claim says what kind it is:
//   says   a published source says it
//   photo  the report saw it in a photo from the date given
//   gap    unknown, unclear, or sources disagree
// `near` is an approximate point that only helps to find the school. It was made with
// OpenStreetMap data, © OpenStreetMap contributors (ODbL 1.0) and Overture Maps.
// It is never a sign, a start or an end, and must not be copied into Waze.
// Road Check holds a copy of this list: node tools/copy_phnompenh.mjs <road-check.user.js>

export const PHNOM_PENH = [
  {
    key: 'angre', km: 'សាលា ហ៊ុន សែន ចាក់អង្រែ', en: 'Hun Sen Chak Angre School', road: '2', source: true,
    where: ['ផ្លូវជាតិលេខ 2, ចាក់អង្រែក្រោម, ខណ្ឌមានជ័យ, ភ្នំពេញ', 'National Road 2, Chak Angre Krom, Mean Chey, Phnom Penh'],
    near: { lat: 11.5128, lon: 104.9359, page: 18 },
    dirs: [['a', 'ទៅខាងជើង', 'Going north'], ['b', 'ទៅខាងត្បូង', 'Going south']],
    claims: [
      ['says', 19, 'ការងារធ្វើពី 7 កុម្ភៈ ដល់ 5 មីនា 2026 (Fresh News)។', 'Work was done from 7 February to 5 March 2026 (Fresh News).'],
      ['photo', 20, 'រូបថត 6 មេសា 2026៖ ស្លាក 30 ម៉ោង 6:00-8:00, 11:00-13:00, 16:30-18:00 ថ្ងៃសិក្សា។', 'Photo, 6 April 2026: a 30 sign for 6:00-8:00, 11:00-13:00 and 16:30-18:00 on school days.'],
      ['photo', 20, 'គំនូសឆ្លងកាត់ 2 និងលេខ 30 លើផ្លូវ។', 'Two crossings, and 30 painted on the road.'],
      ['gap', 20, 'មិនដឹងកន្លែងចាប់ផ្ដើម និងបញ្ចប់ ឬថាទិសទាំងពីរមានស្លាកឬទេ។', 'Not known: where it starts and ends, and whether both directions have the sign.'],
      ['gap', 18, 'កុំច្រឡំជាមួយសាលាបឋមសិក្សាចាក់អង្រែលើ ប្រហែល 1.2 គ.ម ខាងជើង។', 'Don’t confuse it with Chak Angre Leu Primary School, about 1.2 km north.'],
    ],
    links: [['Fresh News', 'https://m-english.freshnews.com.kh/localnews/69517-2026-04-06-07-05-52.html']],
  },
  {
    key: 'thmey', km: 'សាលាបឋមសិក្សា ភ្នំពេញថ្មី', en: 'Phnom Penh Thmey Primary School', road: '1019', source: true,
    where: ['ផ្លូវហាណូយ (1019), ខណ្ឌសែនសុខ, ភ្នំពេញ', 'Hanoi Road (1019), Sen Sok, Phnom Penh'],
    near: { lat: 11.5761, lon: 104.8706, page: 21 },
    dirs: [['a', 'ទៅខាងជើង', 'Going north'], ['b', 'ទៅខាងត្បូង', 'Going south']],
    claims: [
      ['says', 22, 'AKP ថ្ងៃ 18 ធ្នូ 2026៖ តំបន់មានគំនូស កន្លែងចត និងស្លាក ល្បឿនអតិបរមា 30។', 'AKP, 18 December 2026: the zone has markings, parking and signs, with a limit of 30.'],
      ['photo', 23, 'រូបថត 18 ធ្នូ 2026៖ ស្លាក 30 ម៉ោង 6:00-8:00, 11:00-13:00, 16:30-18:00 ថ្ងៃសិក្សា។', 'Photo, 18 December 2026: a 30 sign for 6:00-8:00, 11:00-13:00 and 16:30-18:00 on school days.'],
      ['photo', 23, 'គំនូសឆ្លងកាត់ក្រហម 2 និងកន្លែងដាក់សិស្ស។', 'Two red crossings and a place to drop off students.'],
      ['gap', 23, 'មិនឃើញស្លាកបញ្ចប់ ហើយមិនដឹងចម្ងាយពីមាត់ទ្វារ។', 'No end sign was seen, and its distance from the gate isn’t known.'],
      ['gap', 23, 'មិនដឹងថាផ្លូវ 1015 និងសាលា Hermann Gmeiner នៅក្នុងតំបន់ឬទេ។', 'Not known: whether Street 1015 and the Hermann Gmeiner school are in the zone.'],
      ['gap', 22, 'គំនូរដេញថ្លៃខុសពីអ្វីដែលបានសាងសង់។ កុំប្រើចម្ងាយក្នុងគំនូរ។', 'The tender drawing differs from what was built. Don’t use its distances.'],
    ],
    links: [['AKP', 'https://akp.gov.kh/kh/post/detail/389985'], ['Sen Sok', 'https://www.facebook.com/sensokdistrict/posts/1521051060204352/']],
  },
  {
    key: 'prekleap', km: 'វិទ្យាល័យ ព្រែកលៀប', en: 'Prek Leap High School', road: '6A', source: true,
    where: ['ផ្លូវជាតិលេខ 6អា, ខណ្ឌជ្រោយចង្វារ, ភ្នំពេញ', 'National Road 6A, Chroy Changvar, Phnom Penh'],
    near: { lat: 11.6303, lon: 104.9228, page: 24 },
    dirs: [['a', 'ទៅខាងជើង', 'Going north'], ['b', 'ទៅខាងត្បូង', 'Going south']],
    claims: [
      ['says', 25, 'ក្រសួងសាធារណការថារួចរាល់។ របាយការណ៍អានបានតែចំណងជើង និងសេចក្ដីសង្ខេប។', 'The Ministry of Public Works says it is finished. The report could read only the title and summary.'],
      ['photo', 26, 'រូបថត 20 ធ្នូ 2026៖ លេខ 30 លើផ្លូវ និងគំនូសឆ្លងកាត់ក្រហម។', 'Photo, 20 December 2026: 30 painted on the road, and a red crossing.'],
      ['gap', 26, 'មិនឃើញស្លាក 30 ឬម៉ោង។ លេខលើផ្លូវមិនមែនជាស្លាកទេ។', 'No 30 sign and no hours were seen. Paint on the road isn’t a sign.'],
      ['gap', 26, 'មិនដឹងថាតំបន់គ្របសាលាបឋមសិក្សាព្រែកលៀបដែលនៅជាប់គ្នាឬទេ។', 'Not known: whether the zone covers Prek Leap Primary School next door.'],
    ],
    links: [['MPWT', 'https://www.mpwt.gov.kh/kh/press/52622']],
  },
  {
    key: 'viet', km: 'សាលាមិត្តភាពកម្ពុជា-វៀតណាម', en: 'Cambodia-Vietnam Friendship School', road: '217', source: true,
    also: ['សម្ដេចតេជោ ហ៊ុន សែន ដង្កោ', 'Samdech Techo Hun Sen Dangkor'],
    where: ['ផ្លូវចំការដូង (217), ខណ្ឌដង្កោ, ភ្នំពេញ', 'Chamkar Doung Road (217), Dangkor, Phnom Penh'],
    near: { lat: 11.5102, lon: 104.8909, page: 15 },
    dirs: [['a', 'ទៅខាងជើង', 'Going north'], ['b', 'ទៅខាងត្បូង', 'Going south']],
    claims: [
      ['says', 16, 'ការងារធ្វើពី 7 កុម្ភៈ ដល់ 5 មីនា 2026 រួមមានស្លាកល្បឿន (Fresh News)។', 'Work was done from 7 February to 5 March 2026, with speed signs (Fresh News).'],
      ['photo', 17, 'រូបថត 6 មេសា 2026៖ គំនូសឆ្លងកាត់ 2 និងកោះឈប់ក្រហម។', 'Photo, 6 April 2026: two crossings and red waiting islands.'],
      ['gap', 17, 'មិនឃើញស្លាក 30 ឬម៉ោង ទោះតារាងទំព័រ 3 សរសេរ 30។', 'No 30 sign and no hours were seen, although the table on page 3 says 30.'],
      ['gap', 15, 'ក្លោងទ្វារអាចសរសេរឈ្មោះថ្មី។ សូមអានឈ្មោះនៅទីនោះ។', 'The gate may show a newer name. Read it there.'],
      ['gap', 16, 'ការសាងសង់ឡើងវិញចាប់ផ្ដើម 5 តុលា 2026។ មាត់ទ្វារអាចផ្លាស់ទី។', 'Rebuilding began on 5 October 2026. The gate may move.'],
    ],
    links: [['Fresh News', 'https://m-english.freshnews.com.kh/localnews/69517-2026-04-06-07-05-52.html'], ['Viet Nam News', 'https://vietnamnews.vn/society/1765412']],
  },
  {
    key: 'pochen', km: 'សាលា ហ៊ុន សែន ពោធិ៍ចិនតុង', en: 'Hun Sen Pochentong School', road: '', source: false,
    where: ['មហាវិថីសហព័ន្ធរុស្ស៊ី, សង្កាត់កាកាបទី 1, ភ្នំពេញ', 'Russian Federation Boulevard, Kakab 1, Phnom Penh'],
    near: { lat: 11.5631, lon: 104.8591, page: 30 },
    dirs: [['a', 'ទៅខាងកើត', 'Going east'], ['b', 'ទៅខាងលិច', 'Going west']],
    claims: [
      ['gap', 31, 'រកមិនឃើញគម្រោង កាលបរិច្ឆេទ ឬល្បឿនទេ។ មានតែអ្នកកែក្នុងស្រុកម្នាក់ប្រាប់។', 'No project, date or speed was found. Only a local editor named it.'],
      ['photo', 32, 'គំនូសឆ្លងកាត់ធម្មតាមួយ (4 មេសា 2026)។ វាមិនមែនជាភស្តុតាងនៃតំបន់សាលាទេ។', 'One ordinary crossing (4 April 2026). It isn’t proof of a school zone.'],
      ['gap', 33, 'ជំហានទី 2 របស់រាជធានី (តុលា 2026 ដល់មេសា 2027) មានសាលា 4 ទៀត តែមិនទាន់មានឈ្មោះ។', 'The city’s phase 2 (October 2026 to April 2027) has 4 more schools, not named yet.'],
    ],
    links: [],
  },
];
