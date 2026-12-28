// Schools where a public project says it built a safe school zone. A starting
// list of places to visit, taken from the news pages linked here. There are no
// coordinates on purpose: the location comes from the person who goes there,
// never from another map. A school without a url was named by a local editor;
// no published source was found, so the bot says so. "planned" means the source
// is a plan and nothing was found that says the work is finished. The five in
// Phnom Penh have more detail, and lookup points, in phnompenh.js.
const AIP = 'https://www.aip-foundation.org/news/';

export const SCHOOLS = [
  { key: 'stueng', km: 'វិទ្យាល័យ ស្ទឹងសែន', en: 'Stueng Sen High School', where: ['កំពង់ធំ, ផ្លូវជាតិលេខ 6', 'Kampong Thom, National Road 6'], by: 'AIP Foundation, Prudential', year: 2024, speed: 30, url: `${AIP}prudential-cambodia-and-aip-foundation-make-stueng-sen-high-school-safer-through-their-safe-school-zone-infrastructure-modification-project` },
  { key: 'bakong', km: 'វិទ្យាល័យ ហ៊ុន សែន ប្រាសាទបាគង', en: 'Hun Sen Prasat Bakong High School', where: ['សៀមរាប', 'Siem Reap'], by: 'AIP Foundation, Prudential', year: 2025, speed: 30, url: `${AIP}road-safety-milestone-hun-sen-prasat-bakong-high-school-inaugurates-new-infrastructure-to-protect-students` },
  { key: 'teabanh', km: 'សាលាបឋមសិក្សា ទៀ បាញ់ គំរូ', en: 'Tea Banh Kumrou Primary School', where: ['ស្រុកពួក, សៀមរាប', 'Pouk, Siem Reap'], by: 'UNICEF, Michelin, National Road Safety Committee', year: 2026, speed: 30, planned: true, url: 'https://www.ungm.org/Public/Notice/303486' },
  { key: 'viet', km: 'សាលាមិត្តភាពកម្ពុជា-វៀតណាម', en: 'Cambodia-Vietnam Friendship School', where: ['ផ្លូវចំការដូង (217), ខណ្ឌដង្កោ, ភ្នំពេញ', 'Chamkar Doung Road (217), Dangkor, Phnom Penh'], by: 'Phnom Penh City Hall, Partnership for Healthy Cities', year: 2026, speed: 30, url: 'https://education.ams.com.kh/education-update/national/news/phnom-penh-capital-safety-school-zone-project-wins-who-award/' },
  { key: 'angre', km: 'សាលា ហ៊ុន សែន ចាក់អង្រែ', en: 'Hun Sen Chak Angre School', where: ['ផ្លូវជាតិលេខ 2, ខណ្ឌមានជ័យ, ភ្នំពេញ', 'National Road 2, Mean Chey, Phnom Penh'], by: 'Phnom Penh City Hall, Partnership for Healthy Cities', year: 2026, speed: 30, url: 'https://education.ams.com.kh/education-update/national/news/phnom-penh-capital-safety-school-zone-project-wins-who-award/' },
  { key: 'thmey', km: 'សាលាបឋមសិក្សា ភ្នំពេញថ្មី', en: 'Phnom Penh Thmey Primary School', where: ['ផ្លូវ 1019, ខណ្ឌសែនសុខ, ភ្នំពេញ', 'Street 1019, Sen Sok, Phnom Penh'], by: 'UNICEF, Michelin, National Road Safety Committee', year: 2026, speed: 30, url: 'https://www.ungm.org/Public/Notice/303486' },
  { key: 'prekleap', km: 'វិទ្យាល័យ ព្រែកលៀប', en: 'Prek Leap High School', where: ['ផ្លូវជាតិលេខ 6អា, ខណ្ឌជ្រោយចង្វារ, ភ្នំពេញ', 'National Road 6A, Chroy Changvar, Phnom Penh'], by: 'Ministry of Public Works and Transport', year: 2026, url: 'https://www.facebook.com/mpwt.gov.kh/posts/1464494922528164/' },
  { key: 'tompor', km: 'Tompor Secondary School', en: 'Tompor Secondary School', where: ['ភូមិ Tnout Bak, កំពង់ចាម', 'Tnout Bak village, Kampong Cham'], by: 'World Bank, Road Connectivity Improvement Project', year: 2026, url: 'https://www.worldbank.org/en/news/feature/2026/02/09/connecting-communities-and-boosting-opportunity-resilient-roads-transform-rural-cambodia' },
  { key: 'pochen', km: 'សាលា ហ៊ុន សែន ពោធិ៍ចិនតុង', en: 'Hun Sen Pochentong School', where: ['មហាវិថីសហព័ន្ធរុស្ស៊ី, ភ្នំពេញ', 'Russian Federation Boulevard, Phnom Penh'] },
];
