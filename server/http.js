// Tiny zero-dependency HTTP client: cookies, redirects, gzip, per-request TLS.
const https = require('node:https');
const http = require('node:http');
const zlib = require('node:zlib');

const UA =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';

class CookieJar {
  constructor() { this.map = new Map(); }
  store(setCookie) {
    for (const c of [].concat(setCookie || [])) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      if (i > 0) this.map.set(pair.slice(0, i).trim(), pair.slice(i + 1).trim());
    }
  }
  get(name) { return this.map.get(name); }
  header() { return [...this.map].map(([k, v]) => `${k}=${v}`).join('; '); }
}

/**
 * request(url, { method, headers, body, jar, insecure, timeout }) -> { status, headers, text, url }
 * Many Indian government portals serve incomplete certificate chains, so
 * `insecure` (default true) skips chain verification. These are read-only
 * fetches of public listing pages; nothing sensitive is sent.
 */
function request(url, opts = {}, redirects = 0) {
  const { method = 'GET', headers = {}, body, jar, insecure = true, timeout = 25000 } = opts;
  return new Promise((resolve, reject) => {
    const u = new URL(url);
    const lib = u.protocol === 'http:' ? http : https;
    const h = {
      'User-Agent': UA,
      Accept: 'text/html,application/json,application/xhtml+xml,*/*;q=0.8',
      'Accept-Language': 'en-IN,en;q=0.9',
      'Accept-Encoding': 'gzip, deflate',
      ...headers,
    };
    if (jar && jar.map.size) h.Cookie = jar.header();
    if (body != null) h['Content-Length'] = Buffer.byteLength(body);
    const req = lib.request(
      u,
      { method, headers: h, rejectUnauthorized: !insecure, timeout },
      (res) => {
        if (jar) jar.store(res.headers['set-cookie']);
        if ([301, 302, 303, 307, 308].includes(res.statusCode) && res.headers.location && redirects < 6) {
          res.resume();
          const next = new URL(res.headers.location, u).toString();
          const keep = res.statusCode === 307 || res.statusCode === 308;
          return resolve(
            request(next, { ...opts, method: keep ? method : 'GET', body: keep ? body : undefined }, redirects + 1),
          );
        }
        let stream = res;
        const enc = res.headers['content-encoding'];
        if (enc === 'gzip') stream = res.pipe(zlib.createGunzip());
        else if (enc === 'deflate') stream = res.pipe(zlib.createInflate());
        const chunks = [];
        stream.on('data', (c) => chunks.push(c));
        stream.on('end', () =>
          resolve({ status: res.statusCode, headers: res.headers, text: Buffer.concat(chunks).toString('utf8'), url: u.toString() }),
        );
        stream.on('error', reject);
      },
    );
    req.on('timeout', () => req.destroy(new Error(`Timeout after ${timeout}ms: ${u.host}`)));
    req.on('error', reject);
    if (body != null) req.write(body);
    req.end();
  });
}

module.exports = { request, CookieJar };
