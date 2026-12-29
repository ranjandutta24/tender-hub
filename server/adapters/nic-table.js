// Parser for the "latest active tenders" tables rendered by NIC systems:
// the CPPP Drupal site and every GePNIC (…/nicgep/app) state/PSU portal.
const { rows, parseIstDate, text } = require('../html');

const TENDER_ID = /\b(\d{4}_[A-Z0-9]+_\d+_\d+)\b/;

function findColumns(allRows) {
  for (let i = 0; i < allRows.length; i++) {
    const t = allRows[i].cells.map((c) => c.text.toLowerCase());
    const idx = (re) => t.findIndex((x) => re.test(x));
    const title = idx(/title/);
    const closing = idx(/closing/);
    if (title >= 0 && closing >= 0 && t.length >= 5) {
      return {
        headerRow: i,
        width: t.length,
        published: idx(/publish/),
        closing,
        opening: idx(/opening/),
        title,
        org: idx(/organi[sz]ation/),
        corrigendum: idx(/corrigendum/),
      };
    }
  }
  return null;
}

function parseTitleCell(cell) {
  const raw = cell.text;
  const idMatch = raw.match(TENDER_ID);
  const tenderId = idMatch ? idMatch[1] : '';
  const link = cell.links.find((l) => l.text && l.text.length > 2) || cell.links[0];
  const brackets = [...raw.matchAll(/\[([^\]]*)\]/g)].map((m) => m[1].trim()).filter(Boolean);

  let title = (link && link.text) || '';
  title = title.replace(/^\[|\]$/g, '').trim();
  if (!title) title = brackets[0] || raw.split(/\s\/\s|\[/)[0].trim();

  let refNo = '';
  if (brackets.length) {
    refNo = brackets.find((b) => b !== title && b !== tenderId && !TENDER_ID.test(b)) || '';
  } else {
    // CPPP style: "Title /REF/NO/2026_ORG_123_1"
    let rest = raw.replace(title, '').replace(tenderId, '').trim();
    refNo = rest.replace(/^\/+|\/+$/g, '').trim();
  }
  return { title, refNo, tenderId, href: link ? link.href : '' };
}

/**
 * parse(html, { baseUrl, source }) -> Tender[]
 */
function parse(html, { baseUrl, source }) {
  const all = rows(html);
  const col = findColumns(all);
  const list = [];
  const start = col ? col.headerRow + 1 : 0;
  for (let i = start; i < all.length; i++) {
    const cells = all[i].cells;
    if (cells.length < 5 || !/^\d+\.?$/.test(cells[0].text)) continue;
    const c = col || { published: 1, closing: 2, opening: 3, title: 4, org: 5, corrigendum: -1 };
    const at = (k) => (c[k] >= 0 && cells[c[k]] ? cells[c[k]] : null);
    const titleCell = at('title');
    if (!titleCell) continue;
    const t = parseTitleCell(titleCell);
    if (!t.title) continue;
    const closingAt = parseIstDate(at('closing')?.text);
    let url = '';
    try { url = t.href ? new URL(t.href, baseUrl).toString() : ''; } catch { url = ''; }
    const corr = at('corrigendum');
    list.push({
      source,
      title: t.title,
      refNo: t.refNo,
      tenderId: t.tenderId,
      org: at('org') ? at('org').text : '',
      publishedAt: parseIstDate(at('published')?.text),
      closingAt,
      openingAt: parseIstDate(at('opening')?.text),
      url,
      hasCorrigendum: !!(corr && corr.text && !/^(-+|na|no|nil|none)$/i.test(corr.text)),
    });
  }
  return list;
}

/** href of the GePNIC "Next >" pager link (id="linkFwd"), if present. */
function nextPageHref(html) {
  const tag = html.match(/<a\b[^>]*\bid\s*=\s*["']linkFwd["'][^>]*>/i);
  if (!tag) return null;
  const h = tag[0].match(/href\s*=\s*["']([^"']+)["']/i);
  return h ? h[1].replace(/&amp;/g, '&') : null;
}

module.exports = { parse, nextPageHref, parseTitleCell, TENDER_ID, text };
