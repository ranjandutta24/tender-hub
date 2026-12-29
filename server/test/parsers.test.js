// node server/test/parsers.test.js — checks the parsers against sample markup
// modelled on the real CPPP / GePNIC / GeM responses.
const assert = require('node:assert');
const http = require('node:http');
const nic = require('../adapters/nic-table');

const gepnicHtml = `<table class="list_table" id="table"><tr class="list_header">
<td>S.No</td><td>e-Published Date</td><td>Closing Date</td><td>Opening Date</td><td>Title and Ref.No./Tender ID</td><td>Organisation Chain</td></tr>
<tr class="even"><td>1.</td><td>29-Dec-2026 10:00 AM</td><td>12-Jan-2027 03:00 PM</td><td>14-Jan-2027 11:00 AM</td>
<td><a id="DirectLink_0" href="/nicgep/app?component=%24DirectLink&amp;page=FrontEndLatestActiveTenders&amp;service=direct&amp;session=T&amp;sp=SabC">[Construction of Drain at Ward 12]</a> [WBPWD/EE/NIT-07/2026-27][2026_PWD_912345_1]</td>
<td>Public Works Department||Kolkata Division</td></tr>
<tr class="odd"><td>2.</td><td>28-Dec-2026 05:30 PM</td><td>05-Jan-2027 12:00 PM</td><td>06-Jan-2027 12:00 PM</td>
<td><a href="/nicgep/app?sp=x">[Supply of &amp; LED lights]</a> [KMC/EL/22][2026_KMC_900001_1]</td><td>Kolkata Municipal Corporation</td></tr>
</table><a id="linkFwd" title="Next" href="/nicgep/app?component=%24TablePages.linkFwd&amp;page=FrontEndLatestActiveTenders&amp;service=direct&amp;session=T">Next &gt;</a>`;

const g = nic.parse(gepnicHtml, { baseUrl: 'https://wbtenders.gov.in/nicgep/app?page=x', source: 'wb' });
assert.strictEqual(g.length, 2);
assert.strictEqual(g[0].title, 'Construction of Drain at Ward 12');
assert.strictEqual(g[0].refNo, 'WBPWD/EE/NIT-07/2026-27');
assert.strictEqual(g[0].tenderId, '2026_PWD_912345_1');
assert.strictEqual(g[0].closingAt, '2027-01-12T15:00:00+05:30');
assert.strictEqual(g[0].publishedAt, '2026-12-29T10:00:00+05:30');
assert.ok(g[0].url.startsWith('https://wbtenders.gov.in/nicgep/app?component=%24DirectLink&page='));
assert.strictEqual(g[1].title, 'Supply of & LED lights');
assert.strictEqual(g[1].closingAt, '2027-01-05T12:00:00+05:30');
assert.ok(nic.nextPageHref(gepnicHtml).includes('linkFwd&page='));

const cpppHtml = `<table class="table" id="table"><thead><tr><th>S.No</th><th>e-Published Date</th><th>Bid Submission Closing Date</th><th>Tender Opening Date</th><th>Title/Ref.No./Tender ID</th><th>Organisation Name</th><th>Corrigendum</th></tr></thead>
<tbody><tr><td>1.</td><td>29-Dec-2026 06:00 PM</td><td>19-Jan-2027 03:00 PM</td><td>20-Jan-2027 03:30 PM</td>
<td><a href="https://eprocure.gov.in/cppp/tendersfullview/MjM0NTY3" target="_blank">Annual Maintenance of HVAC at Block A</a>/NTPC/FAR/2026/88/2026_NTPC_55555_1</td>
<td>NTPC Limited</td><td>--</td></tr>
<tr><td>2.</td><td>29-Dec-2026 12:05 PM</td><td>30-Dec-2026 11:00 AM</td><td>30-Dec-2026 11:30 AM</td>
<td><a href="https://eprocure.gov.in/cppp/tendersfullview/QQQ">Hiring of Vehicles</a>/AAI/CHQ/12/2026_AAI_77777_2</td><td>Airports Authority of India</td><td>Corrigendum</td></tr></tbody></table>`;
const c = nic.parse(cpppHtml, { baseUrl: 'https://eprocure.gov.in/cppp/latestactivetendersnew/cpppdata', source: 'cppp' });
assert.strictEqual(c.length, 2);
assert.strictEqual(c[0].title, 'Annual Maintenance of HVAC at Block A');
assert.strictEqual(c[0].refNo, 'NTPC/FAR/2026/88');
assert.strictEqual(c[0].tenderId, '2026_NTPC_55555_1');
assert.strictEqual(c[0].org, 'NTPC Limited');
assert.strictEqual(c[0].closingAt, '2027-01-19T15:00:00+05:30');
assert.strictEqual(c[0].hasCorrigendum, false);
assert.strictEqual(c[1].hasCorrigendum, true);
console.log('NIC table parser: OK');

// GeM: mock bidplus with cookie CSRF + JSON
let posted;
const srv = http.createServer((req, res) => {
  if (req.url === '/all-bids') {
    res.writeHead(200, { 'Set-Cookie': 'csrf_gem_cookie=tok123; path=/', 'Content-Type': 'text/html' });
    return res.end('<html>ok</html>');
  }
  if (req.url === '/all-bids-data' && req.method === 'POST') {
    let b = ''; req.on('data', (d) => (b += d)); req.on('end', () => {
      posted = new URLSearchParams(b);
      const page = JSON.parse(posted.get('payload')).page;
      const docs = page === 1 ? [{ b_id: [8123], b_bid_number: ['GEM/2026/B/6912345'], b_category_name: ['Laptop - Notebook'], ba_official_details_minName: ['Ministry of Defence'], ba_official_details_deptName: ['Department of Military Affairs'], final_start_date_sort: ['2026-12-28T10:00:00Z'], final_end_date_sort: ['2027-01-08T18:00:00Z'], b_total_quantity: [40] }] : [];
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ response: { response: { numFound: 1, docs } } }));
    });
    return;
  }
  res.writeHead(404).end();
});
srv.listen(0, async () => {
  const host = `http://127.0.0.1:${srv.address().port}`;
  const gem = require('../adapters/gem')({ id: 'gem', host, maxPages: 3 });
  const list = await gem.fetch();
  assert.strictEqual(posted.get('csrf_bd_gem_nk'), 'tok123');
  assert.strictEqual(list.length, 1);
  assert.strictEqual(list[0].title, 'Laptop - Notebook');
  assert.strictEqual(list[0].org, 'Ministry of Defence › Department of Military Affairs');
  assert.strictEqual(list[0].closingAt, '2027-01-08T18:00:00+05:30');
  assert.strictEqual(list[0].url, `${host}/showbidDocument/8123`);
  console.log('GeM adapter: OK');
  srv.close();
});
