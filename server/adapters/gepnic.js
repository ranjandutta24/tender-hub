// Any NIC GePNIC portal (wbtenders.gov.in, eprocure.gov.in/eprocure, state portals…)
// Uses the public "Latest Active Tenders" page, which needs no login or captcha,
// and follows the "Next" pager inside the same session.
const { request, CookieJar } = require('../http');
const nic = require('./nic-table');

module.exports = (cfg) => ({
  id: cfg.id,
  async fetch() {
    const jar = new CookieJar();
    const base = cfg.appUrl; // e.g. https://wbtenders.gov.in/nicgep/app
    // Prime the session (JSESSIONID) from the home page.
    await request(`${base}?page=Home&service=page`, { jar }).catch(() => null);
    let url = `${base}?page=FrontEndLatestActiveTenders&service=page`;
    const out = [];
    const seen = new Set();
    for (let p = 0; p < (cfg.maxPages || 5) && url; p++) {
      const res = await request(url, { jar });
      if (res.status !== 200) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
      const items = nic.parse(res.text, { baseUrl: url, source: cfg.id });
      let fresh = 0;
      for (const t of items) {
        const k = t.tenderId || t.title + t.closingAt;
        if (!seen.has(k)) { seen.add(k); out.push(t); fresh++; }
      }
      if (!fresh) break;
      const next = nic.nextPageHref(res.text);
      url = next ? new URL(next, url).toString() : null;
    }
    if (!out.length) throw new Error('No tender table in the response — blocked by a network proxy, a captcha, or the page layout changed');
    // GePNIC row links are session-bound; keep them but also give a stable search link.
    for (const t of out) t.searchUrl = `${base}?page=FrontEndAdvancedSearch&service=page`;
    return out;
  },
});
