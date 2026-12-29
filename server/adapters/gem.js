// Government e-Marketplace — https://bidplus.gem.gov.in/all-bids
// The listing page loads its rows from POST /all-bids-data with a CSRF token
// taken from the csrf_gem_cookie cookie set by GET /all-bids.
const { request, CookieJar } = require('../http');

const first = (v) => (Array.isArray(v) ? v[0] : v);

// GeM's Solr dates are IST wall-clock values labelled "Z".
function gemDate(v) {
  const s = first(v);
  if (!s) return null;
  const m = String(s).match(/^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2}:\d{2})/);
  return m ? `${m[1]}T${m[2]}+05:30` : null;
}

module.exports = (cfg) => ({
  id: cfg.id,
  async fetch() {
    const host = cfg.host || 'https://bidplus.gem.gov.in';
    const jar = new CookieJar();
    const page = await request(`${host}/all-bids`, { jar });
    if (page.status !== 200) throw new Error(`HTTP ${page.status} from bidplus.gem.gov.in`);
    let csrf = jar.get('csrf_gem_cookie');
    if (!csrf) {
      const m = page.text.match(/name=["']csrf_bd_gem_nk["'][^>]*value=["']([^"']+)/i);
      csrf = m && m[1];
    }
    if (!csrf) throw new Error('GeM CSRF token not found (site layout changed)');

    const out = [];
    let total = 0;
    for (let p = 1; p <= (cfg.maxPages || 10); p++) {
      const payload = {
        page: p,
        param: { searchBid: '', searchType: 'fullText' },
        filter: {
          bidStatusType: 'ongoing_bids',
          byType: 'all',
          highBidValue: '',
          byEndDate: { from: '', to: '' },
          sort: 'Bid-Start-Date-Latest',
        },
      };
      const body = `payload=${encodeURIComponent(JSON.stringify(payload))}&csrf_bd_gem_nk=${encodeURIComponent(csrf)}`;
      const res = await request(`${host}/all-bids-data`, {
        method: 'POST',
        jar,
        body,
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
          'X-Requested-With': 'XMLHttpRequest',
          Accept: 'application/json, text/javascript, */*; q=0.01',
          Origin: host,
          Referer: `${host}/all-bids`,
        },
      });
      if (res.status !== 200) throw new Error(`HTTP ${res.status} from GeM all-bids-data`);
      let json;
      try { json = JSON.parse(res.text); } catch { throw new Error('GeM returned non-JSON (blocked or layout changed)'); }
      const r = (json.response && json.response.response) || json.response || {};
      const docs = r.docs || [];
      total = r.numFound || total;
      for (const d of docs) {
        const bidNo = first(d.b_bid_number) || '';
        const id = first(d.b_id) || first(d.id) || '';
        const ministry = first(d.ba_official_details_minName) || '';
        const dept = first(d.ba_official_details_deptName) || '';
        out.push({
          source: cfg.id,
          title: first(d.b_category_name) || first(d.bd_category_name) || bidNo,
          refNo: bidNo,
          tenderId: bidNo,
          org: [ministry, dept].filter(Boolean).join(' › '),
          publishedAt: gemDate(d.final_start_date_sort || d.b_start_date),
          closingAt: gemDate(d.final_end_date_sort || d.b_end_date),
          openingAt: null,
          quantity: first(d.b_total_quantity) ?? null,
          category: /\/R\//.test(bidNo) ? 'Reverse Auction' : first(d.b_bid_type) == 2 ? 'Service' : 'Bid',
          url: id ? `${host}/showbidDocument/${id}` : `${host}/all-bids`,
        });
      }
      if (docs.length === 0 || out.length >= total) break;
    }
    if (!out.length) throw new Error('GeM returned zero ongoing bids');
    return out;
  },
});
