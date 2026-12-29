// Tender Hub aggregator — zero npm dependencies (Node 18+).
//   node server/server.js           -> API + built Angular app on http://localhost:4400
//   GET /api/tenders[?refresh=1][&demo=1]
//   GET /api/sources
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { demoTenders } = require('./demo');

const PORT = +process.env.PORT || 4400;
const CONFIG = JSON.parse(fs.readFileSync(path.join(__dirname, 'sources.json'), 'utf8'));
const CACHE_MS = (CONFIG.cacheMinutes || 15) * 60e3;
const DIST = path.join(__dirname, '..', 'dist', 'tender-hub', 'browser');

const ADAPTERS = {
  cppp: require('./adapters/cppp'),
  gepnic: require('./adapters/gepnic'),
  gem: require('./adapters/gem'),
  ireps: require('./adapters/ireps'),
};

const sources = CONFIG.sources.filter((s) => s.enabled !== false);
const adapters = Object.fromEntries(sources.map((s) => [s.id, ADAPTERS[s.type](s)]));
const cache = new Map(); // id -> { at, result }
const inflight = new Map();

function publicSource(s) {
  const { id, name, fullName, scope, color, home, searchUrl } = s;
  return { id, name, fullName, scope, color, home, searchUrl: searchUrl || home };
}

async function loadSource(s, force) {
  const hit = cache.get(s.id);
  if (!force && hit && Date.now() - hit.at < CACHE_MS) return hit.result;
  if (inflight.has(s.id)) return inflight.get(s.id);
  const started = Date.now();
  const p = (async () => {
    let result;
    try {
      const tenders = await adapters[s.id].fetch();
      result = { status: 'live', tenders, error: null };
    } catch (e) {
      result = { status: e.linkOnly ? 'link-only' : 'error', tenders: [], error: e.message };
      console.warn(`[${s.id}] ${e.message}`);
    }
    result.fetchedAt = new Date().toISOString();
    result.ms = Date.now() - started;
    // Don't hold on to failures as long as successes.
    cache.set(s.id, { at: result.status === 'live' ? Date.now() : Date.now() - CACHE_MS + 60e3, result });
    return result;
  })().finally(() => inflight.delete(s.id));
  inflight.set(s.id, p);
  return p;
}

async function tenders({ refresh, demo }) {
  const results = await Promise.all(
    sources.map(async (s) => {
      if (demo) {
        return { s, r: { status: 'demo', tenders: demoTenders(s), error: null, fetchedAt: new Date().toISOString(), ms: 0 } };
      }
      return { s, r: await loadSource(s, refresh) };
    }),
  );
  const all = [];
  const meta = [];
  for (const { s, r } of results) {
    meta.push({ ...publicSource(s), status: r.status, count: r.tenders.length, error: r.error, fetchedAt: r.fetchedAt, ms: r.ms });
    for (const t of r.tenders) {
      all.push({ ...t, uid: `${s.id}:${t.tenderId || t.refNo || t.title}:${t.closingAt || ''}` });
    }
  }
  return { generatedAt: new Date().toISOString(), demo: !!demo, sources: meta, tenders: all };
}

const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.ico': 'image/x-icon', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

function sendJson(res, code, obj) {
  res.writeHead(code, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': '*' });
  res.end(JSON.stringify(obj));
}

http
  .createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    try {
      if (u.pathname === '/api/tenders') {
        return sendJson(res, 200, await tenders({ refresh: u.searchParams.has('refresh'), demo: u.searchParams.get('demo') === '1' }));
      }
      if (u.pathname === '/api/sources') return sendJson(res, 200, sources.map(publicSource));
      if (u.pathname.startsWith('/api/')) return sendJson(res, 404, { error: 'not found' });

      // Static Angular build (after `npm run build`)
      let file = path.normalize(path.join(DIST, decodeURIComponent(u.pathname)));
      if (!file.startsWith(DIST)) return res.writeHead(403).end();
      if (!fs.existsSync(file) || fs.statSync(file).isDirectory()) file = path.join(DIST, 'index.html');
      if (!fs.existsSync(file)) {
        res.writeHead(200, { 'Content-Type': 'text/plain' });
        return res.end('API running. Build the UI with `npm run build`, or use `npm start` (ng serve on :4200).');
      }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream' });
      fs.createReadStream(file).pipe(res);
    } catch (e) {
      console.error(e);
      sendJson(res, 500, { error: e.message });
    }
  })
  .listen(PORT, () => {
    console.log(`Tender Hub API on http://localhost:${PORT}  (sources: ${sources.map((s) => s.id).join(', ')})`);
    // Warm the cache so the first page load is quick.
    Promise.all(sources.map((s) => loadSource(s))).then(() => console.log('Initial fetch done.'));
  });
