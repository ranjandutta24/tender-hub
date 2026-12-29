// Clearly-labelled sample data so the UI can be explored offline.
const ORGS = {
  cppp: ['Ministry of Road Transport and Highways', 'NTPC Limited', 'Central Public Works Department', 'Bharat Heavy Electricals Limited', 'Airports Authority of India'],
  eproc: ['Ministry of Health and Family Welfare', 'Department of Posts', 'Indian Council of Agricultural Research', 'Ministry of Ports Shipping and Waterways'],
  gem: ['Ministry of Defence › Department of Military Affairs', 'Ministry of Railways › Indian Railways', 'Ministry of Education › IIT Kharagpur', 'Ministry of Home Affairs › CRPF'],
  wb: ['Public Works Department', 'Irrigation and Waterways Department', 'Kolkata Municipal Corporation', 'Panchayat and Rural Development', 'Health and Family Welfare Department'],
  ireps: ['Eastern Railway › Howrah Division', 'South Eastern Railway › Kharagpur', 'Northern Railway › Delhi', 'Chittaranjan Locomotive Works'],
};
const WORKS = [
  'Construction of RCC drain and road widening', 'Supply of LED street light fittings', 'Annual maintenance contract for HVAC systems',
  'Hiring of vehicles on monthly basis', 'Supply and installation of CCTV surveillance system', 'Repair of bituminous road surface',
  'Procurement of desktop computers and printers', 'Comprehensive housekeeping and sanitation services', 'Supply of medical consumables',
  'Track renewal and ballast supply', 'Painting and minor repair of staff quarters', 'Supply of transformer oil and spares',
  'Design, supply and commissioning of solar rooftop plant', 'Desilting of canal and embankment strengthening', 'Supply of office furniture',
];
function rnd(seed) { let s = seed; return () => ((s = (s * 9301 + 49297) % 233280) / 233280); }
function iso(d) {
  const p = (n) => String(n).padStart(2, '0');
  const ist = new Date(d.getTime() + 5.5 * 3600e3);
  return `${ist.getUTCFullYear()}-${p(ist.getUTCMonth() + 1)}-${p(ist.getUTCDate())}T${p(ist.getUTCHours())}:${p(ist.getUTCMinutes())}:00+05:30`;
}
function demoTenders(src) {
  const r = rnd([...src.id].reduce((a, c) => a + c.charCodeAt(0), 7));
  const now = Date.now();
  const n = 18 + Math.floor(r() * 12);
  const out = [];
  for (let i = 0; i < n; i++) {
    const pub = new Date(now - Math.floor(r() * 12) * 864e5 - Math.floor(r() * 10) * 36e5);
    const close = new Date(now + Math.floor(r() * 25 + 0.3) * 864e5 + Math.floor(r() * 8) * 36e5);
    const open = new Date(close.getTime() + 864e5);
    const orgs = ORGS[src.id] || ORGS.cppp;
    const year = new Date().getFullYear();
    const tid = src.id === 'gem' ? `GEM/${year}/B/${6800000 + Math.floor(r() * 99999)}` : `${year}_${src.id.toUpperCase()}_${400000 + Math.floor(r() * 99999)}_1`;
    out.push({
      source: src.id,
      title: WORKS[Math.floor(r() * WORKS.length)],
      refNo: src.id === 'gem' ? tid : `NIT-${Math.floor(r() * 90 + 10)}/${year}-${(year + 1) % 100}`,
      tenderId: tid,
      org: orgs[Math.floor(r() * orgs.length)],
      publishedAt: iso(pub),
      closingAt: iso(close),
      openingAt: src.id === 'gem' ? null : iso(open),
      quantity: src.id === 'gem' ? Math.floor(r() * 500 + 1) : null,
      url: src.home,
      demo: true,
    });
  }
  return out;
}
module.exports = { demoTenders };
