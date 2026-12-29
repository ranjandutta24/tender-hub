// Central Public Procurement Portal — https://eprocure.gov.in/cppp/latestactivetendersnew/cpppdata
const { request } = require('../http');
const nic = require('./nic-table');

module.exports = (cfg) => ({
  id: cfg.id,
  async fetch() {
    const out = [];
    const seen = new Set();
    for (let p = 0; p < (cfg.maxPages || 5); p++) {
      const url = p === 0 ? cfg.listUrl : `${cfg.listUrl}?page=${p}`;
      const res = await request(url);
      if (res.status !== 200) throw new Error(`HTTP ${res.status} from ${new URL(url).host}`);
      const items = nic.parse(res.text, { baseUrl: url, source: cfg.id });
      let fresh = 0;
      for (const t of items) {
        const k = t.tenderId || t.title + t.closingAt;
        if (!seen.has(k)) { seen.add(k); out.push(t); fresh++; }
      }
      if (!fresh) break;
    }
    if (!out.length) throw new Error('No tender table in the response — blocked by a network proxy, a captcha, or the page layout changed');
    return out;
  },
});
