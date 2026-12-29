// Minimal HTML table helpers (no dependencies). Good enough for the plain
// server-rendered tables used by NIC GePNIC and CPPP pages.
const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', '#39': "'" };

function decode(s) {
  return s
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)))
    .replace(/&([a-z0-9#]+);/gi, (m, n) => (n.toLowerCase() in ENT ? ENT[n.toLowerCase()] : m));
}

function text(html) {
  return decode(
    html
      .replace(/<script[\s\S]*?<\/script>/gi, ' ')
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<br\s*\/?>/gi, ' ')
      .replace(/<[^>]+>/g, ' '),
  )
    .replace(/\s+/g, ' ')
    .trim();
}

/** Returns [{ html, cells: [{ html, text, links:[{href,text}] }] }] for every <tr>. */
function rows(html) {
  const out = [];
  const trRe = /<tr\b[^>]*>([\s\S]*?)<\/tr>/gi;
  let m;
  while ((m = trRe.exec(html))) {
    const cells = [];
    const tdRe = /<t([dh])\b[^>]*>([\s\S]*?)<\/t\1>/gi;
    let c;
    while ((c = tdRe.exec(m[1]))) {
      const links = [];
      const aRe = /<a\b[^>]*href\s*=\s*["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
      let a;
      while ((a = aRe.exec(c[2]))) links.push({ href: decode(a[1]), text: text(a[2]) });
      cells.push({ th: c[1].toLowerCase() === 'h', html: c[2], text: text(c[2]), links });
    }
    out.push({ html: m[1], cells });
  }
  return out;
}

const MON = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };

/** "29-Dec-2026 06:00 PM" / "29-12-2026 18:00" (IST) -> ISO string with +05:30, or null. */
function parseIstDate(s) {
  if (!s) return null;
  const m = String(s).match(/(\d{1,2})[-\/ ]([A-Za-z]{3}|\d{1,2})[-\/ ](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::\d{2})?\s*([AP]M)?)?/i);
  if (!m) return null;
  const day = +m[1];
  const mon = isNaN(+m[2]) ? MON[m[2].toLowerCase()] : +m[2] - 1;
  if (mon == null) return null;
  let hh = m[4] ? +m[4] : 0;
  const mm = m[5] ? +m[5] : 0;
  if (m[6]) {
    const pm = m[6].toUpperCase() === 'PM';
    if (pm && hh < 12) hh += 12;
    if (!pm && hh === 12) hh = 0;
  }
  const p = (n) => String(n).padStart(2, '0');
  return `${m[3]}-${p(mon + 1)}-${p(day)}T${p(hh)}:${p(mm)}:00+05:30`;
}

module.exports = { decode, text, rows, parseIstDate };
