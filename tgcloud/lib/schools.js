// Schools where a public project says it built a safe school zone. A starting
// list of places to visit, taken from the news pages linked here. There are no
// coordinates on purpose: the location comes from the person who goes there,
// never from another map. A school without a url was named by a local editor;
// no published source was found, so the bot says so.
const AIP = 'https://www.aip-foundation.org/news/';

export const SCHOOLS = [
  { key: 'stueng', km: 'វិទ្យាល័យ ស្ទឹងសែន', en: 'Stueng Sen High School', where: ['កំពង់ធំ, ផ្លូវជាតិលេខ 6', 'Kampong Thom, National Road 6'], by: 'AIP Foundation, Prudential', year: 2024, speed: 30, url: `${AIP}prudential-cambodia-and-aip-foundation-make-stueng-sen-high-school-safer-through-their-safe-school-zone-infrastructure-modification-project` },
  { key: 'bakong', km: 'វិទ្យាល័យ ហ៊ុន សែន ប្រាសាទបាគង', en: 'Hun Sen Prasat Bakong High School', where: ['សៀមរាប', 'Siem Reap'], by: 'AIP Foundation, Prudential', year: 2025, speed: 30, url: `${AIP}road-safety-milestone-hun-sen-prasat-bakong-high-school-inaugurates-new-infrastructure-to-protect-students` },
  { key: 'viet', km: 'សាលាមិត្តភាពកម្ពុជា-វៀតណាម', en: 'Cambodia-Vietnam Friendship School', where: ['ភ្នំពេញ', 'Phnom Penh'], by: 'Phnom Penh City Hall, Partnership for Healthy Cities', year: 2026, speed: 30, url: 'https://education.ams.com.kh/education-update/national/news/phnom-penh-capital-safety-school-zone-project-wins-who-award/' },
  { key: 'angre', km: 'សាលា ហ៊ុន សែន ចាក់អង្រែ', en: 'Hun Sen Chak Angre School', where: ['ភ្នំពេញ', 'Phnom Penh'], by: 'Phnom Penh City Hall, Partnership for Healthy Cities', year: 2026, speed: 30, url: 'https://education.ams.com.kh/education-update/national/news/phnom-penh-capital-safety-school-zone-project-wins-who-award/' },
  { key: 'thmey', km: 'សាលាបឋមសិក្សា ភ្នំពេញថ្មី', en: 'Phnom Penh Thmey Primary School', where: ['ខណ្ឌសែនសុខ, ភ្នំពេញ', 'Sen Sok, Phnom Penh'], by: 'Phnom Penh City Hall', year: 2026, speed: 30, url: 'https://akp.gov.kh/kh/post/detail/389985' },
  { key: 'tompor', km: 'Tompor Secondary School', en: 'Tompor Secondary School', where: ['ភូមិ Tnout Bak, កំពង់ចាម', 'Tnout Bak village, Kampong Cham'], by: 'World Bank, Road Connectivity Improvement Project', year: 2026, url: 'https://www.worldbank.org/en/news/feature/2026/02/09/connecting-communities-and-boosting-opportunity-resilient-roads-transform-rural-cambodia' },
  { key: 'pochen', km: 'សាលា ពោធិ៍ចិនតុង', en: 'Pochentong School', where: ['ភ្នំពេញ', 'Phnom Penh'] },
];
