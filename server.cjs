'use strict';
/*
 * Kitaphana server
 * - serves the site from ./public
 * - stores reader accounts, shelves, ratings, notes, goals and lists in ./data/db.json
 * Book data itself comes live from the Open Library API in the browser.
 */
const http = require('node:http');
const https = require('node:https');
const tls = require('node:tls');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const PORT = Number(process.env.PORT) || 4173;
const HOST = process.env.HOST || '127.0.0.1';
const ROOT = path.join(__dirname, 'public');
const DATA_DIR = process.env.KITAPHANA_DATA || path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');
const SHELVES = ['want', 'reading', 'read', 'stopped'];
const LANGS = ['en', 'ru', 'tk'];
const SESSION_DAYS = 30;
const COOKIE = 'kp_session';

/* ---------- storage ---------- */
function emptyDb() { return { users: {}, sessions: {}, lists: {} }; }
function loadDb() {
  try {
    const d = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
    return { users: d.users || {}, sessions: d.sessions || {}, lists: d.lists || {} };
  } catch (e) {
    if (e.code !== 'ENOENT') {
      const backup = DB_FILE + '.broken-' + Date.now();
      try { fs.copyFileSync(DB_FILE, backup); } catch {}
      console.error('data/db.json could not be read; a copy was saved as ' + backup);
    }
    return emptyDb();
  }
}
let db = loadDb();
function saveDb() {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DB_FILE);
}

/* ---------- helpers ---------- */
const id = (n = 12) => crypto.randomBytes(n).toString('hex');
const now = () => new Date().toISOString();
const hash = (pw, salt) => crypto.scryptSync(pw, salt, 64).toString('hex');
const WORK = /^OL\d{1,12}W$/;
const str = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');

class HttpError extends Error { constructor(status, code) { super(code); this.status = status; this.code = code; } }
const fail = (status, code) => { throw new HttpError(status, code); };

function cleanMeta(m) {
  m = m && typeof m === 'object' ? m : {};
  const authors = Array.isArray(m.authors) ? m.authors.filter(a => typeof a === 'string').slice(0, 5).map(a => a.slice(0, 120)) : [];
  const cover = Number.isInteger(m.cover) && m.cover > 0 ? m.cover : null;
  const year = Number.isInteger(m.year) && m.year > -3000 && m.year < 3000 ? m.year : null;
  const ia = typeof m.ia === 'string' && /^[\w.-]{1,100}$/.test(m.ia) ? m.ia : null;
  const access = ['public', 'borrowable', 'printdisabled', 'no_ebook'].includes(m.access) ? m.access : null;
  return { title: str(m.title, 300) || 'Untitled', authors, cover, year, ia, access };
}
function publicUser(u) {
  return u && { id: u.id, username: u.username, name: u.name, lang: u.lang, created: u.created };
}
function parseCookies(header = '') {
  const out = {};
  header.split(';').forEach(p => { const i = p.indexOf('='); if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim()); });
  return out;
}
function currentUser(req) {
  const token = parseCookies(req.headers.cookie)[COOKIE];
  const s = token && db.sessions[token];
  if (!s) return null;
  if (Date.parse(s.expires) < Date.now()) { delete db.sessions[token]; saveDb(); return null; }
  return db.users[s.user] || null;
}
function requireUser(req) { const u = currentUser(req); if (!u) fail(401, 'auth_required'); return u; }
function sessionCookie(token, maxAge) {
  return `${COOKIE}=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}`;
}
function startSession(res, user) {
  const token = id(32);
  db.sessions[token] = { user: user.id, expires: new Date(Date.now() + SESSION_DAYS * 864e5).toISOString() };
  res.setHeader('Set-Cookie', sessionCookie(token, SESSION_DAYS * 86400));
}
function findByUsername(name) {
  const n = name.toLowerCase();
  return Object.values(db.users).find(u => u.username === n) || null;
}

/* basic brute-force guard for login/signup */
const attempts = new Map();
function throttle(req) {
  const key = req.socket.remoteAddress || 'local';
  const t = Date.now();
  const list = (attempts.get(key) || []).filter(x => t - x < 60000);
  list.push(t);
  attempts.set(key, list);
  if (list.length > 15) fail(429, 'too_many_attempts');
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0; const chunks = [];
    req.on('data', c => { size += c.length; if (size > 64 * 1024) { reject(new HttpError(413, 'too_large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => {
      if (!chunks.length) return resolve({});
      try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); resolve(v && typeof v === 'object' ? v : {}); }
      catch { reject(new HttpError(400, 'bad_json')); }
    });
    req.on('error', reject);
  });
}

function listSummary(l) {
  const owner = db.users[l.owner];
  return { id: l.id, name: l.name, description: l.description, owner: owner ? owner.name : '—', ownerId: l.owner,
    count: l.items.length, covers: l.items.filter(i => i.meta.cover).slice(0, 4).map(i => i.meta.cover), created: l.created, updated: l.updated };
}
function ownList(user, listId) {
  const l = db.lists[listId];
  if (!l) fail(404, 'not_found');
  if (l.owner !== user.id) fail(403, 'forbidden');
  return l;
}
function libraryOf(u) {
  return {
    shelves: u.shelves, ratings: u.ratings, notes: u.notes, goals: u.goals,
    lists: Object.values(db.lists).filter(l => l.owner === u.id).map(listSummary)
  };
}

/* ---------- API routes ---------- */
async function api(req, res, url) {
  const method = req.method;
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean).map(decodeURIComponent);
  const route = parts[0] || '';
  if (method !== 'GET' && method !== 'HEAD') {
    // Mutations must be JSON: plain cross-site forms cannot send this content type without a CORS preflight.
    if (!/^application\/json/i.test(req.headers['content-type'] || '')) fail(415, 'json_required');
  }
  const body = method === 'GET' ? {} : await readBody(req);

  if (route === 'me' && method === 'GET') return { user: publicUser(currentUser(req)) };
  if (route === 'me' && method === 'PATCH') {
    const u = requireUser(req);
    if (body.name !== undefined) { const n = str(body.name, 60); if (!n) fail(400, 'name_required'); u.name = n; }
    if (body.lang !== undefined) { if (!LANGS.includes(body.lang)) fail(400, 'bad_lang'); u.lang = body.lang; }
    saveDb(); return { user: publicUser(u) };
  }
  if (route === 'signup' && method === 'POST') {
    throttle(req);
    const username = str(body.username, 30).toLowerCase();
    const name = str(body.name, 60) || username;
    const password = typeof body.password === 'string' ? body.password : '';
    if (!/^[a-z0-9_.-]{3,30}$/.test(username)) fail(400, 'bad_username');
    if (password.length < 8 || password.length > 200) fail(400, 'weak_password');
    if (findByUsername(username)) fail(409, 'username_taken');
    const salt = id(16);
    const u = { id: id(8), username, name, salt, hash: hash(password, salt), created: now(), lang: LANGS.includes(body.lang) ? body.lang : 'en',
      shelves: {}, ratings: {}, notes: {}, goals: {} };
    db.users[u.id] = u; startSession(res, u); saveDb();
    return { user: publicUser(u) };
  }
  if (route === 'login' && method === 'POST') {
    throttle(req);
    const u = findByUsername(str(body.username, 30));
    const password = typeof body.password === 'string' ? body.password : '';
    if (!u || !crypto.timingSafeEqual(Buffer.from(hash(password, u.salt), 'hex'), Buffer.from(u.hash, 'hex'))) fail(401, 'bad_credentials');
    startSession(res, u); saveDb();
    return { user: publicUser(u) };
  }
  if (route === 'logout' && method === 'POST') {
    const token = parseCookies(req.headers.cookie)[COOKIE];
    if (token) { delete db.sessions[token]; saveDb(); }
    res.setHeader('Set-Cookie', sessionCookie('', 0));
    return { ok: true };
  }
  if (route === 'password' && method === 'POST') {
    const u = requireUser(req); throttle(req);
    const ok = crypto.timingSafeEqual(Buffer.from(hash(String(body.current || ''), u.salt), 'hex'), Buffer.from(u.hash, 'hex'));
    if (!ok) fail(401, 'bad_credentials');
    const next = typeof body.next === 'string' ? body.next : '';
    if (next.length < 8 || next.length > 200) fail(400, 'weak_password');
    u.salt = id(16); u.hash = hash(next, u.salt); saveDb();
    return { ok: true };
  }
  if (route === 'library' && method === 'GET') return libraryOf(requireUser(req));

  if (route === 'shelf' && method === 'PUT') {
    const u = requireUser(req); const w = parts[1];
    if (!WORK.test(w || '')) fail(400, 'bad_work');
    if (body.shelf === null) delete u.shelves[w];
    else {
      if (!SHELVES.includes(body.shelf)) fail(400, 'bad_shelf');
      const prev = u.shelves[w];
      u.shelves[w] = { shelf: body.shelf, added: prev ? prev.added : now(), updated: now(),
        finished: body.shelf === 'read' ? (prev && prev.shelf === 'read' && prev.finished ? prev.finished : now()) : null,
        meta: cleanMeta(body.meta || (prev && prev.meta)) };
    }
    saveDb(); return { shelves: u.shelves };
  }
  if (route === 'rating' && method === 'PUT') {
    const u = requireUser(req); const w = parts[1];
    if (!WORK.test(w || '')) fail(400, 'bad_work');
    const v = Number(body.value);
    if (!Number.isInteger(v) || v < 0 || v > 5) fail(400, 'bad_rating');
    if (v === 0) delete u.ratings[w]; else u.ratings[w] = { value: v, at: now(), meta: cleanMeta(body.meta) };
    saveDb(); return { ratings: u.ratings };
  }
  if (route === 'note' && method === 'PUT') {
    const u = requireUser(req); const w = parts[1];
    if (!WORK.test(w || '')) fail(400, 'bad_work');
    const text = str(body.text, 5000);
    if (!text) delete u.notes[w]; else u.notes[w] = { text, at: now(), meta: cleanMeta(body.meta) };
    saveDb(); return { notes: u.notes };
  }
  if (route === 'goal' && method === 'PUT') {
    const u = requireUser(req);
    const year = Number(body.year), target = Number(body.target);
    if (!Number.isInteger(year) || year < 2000 || year > 2100) fail(400, 'bad_year');
    if (!Number.isInteger(target) || target < 0 || target > 10000) fail(400, 'bad_target');
    if (target === 0) delete u.goals[year]; else u.goals[year] = target;
    saveDb(); return { goals: u.goals };
  }

  if (route === 'lists') {
    const listId = parts[1];
    if (!listId && method === 'GET') {
      return { lists: Object.values(db.lists).filter(l => l.items.length || url.searchParams.get('all'))
        .sort((a, b) => b.updated.localeCompare(a.updated)).map(listSummary) };
    }
    if (!listId && method === 'POST') {
      const u = requireUser(req);
      const name = str(body.name, 100); if (!name) fail(400, 'name_required');
      if (Object.values(db.lists).filter(l => l.owner === u.id).length >= 200) fail(400, 'too_many_lists');
      const l = { id: 'L' + id(6), owner: u.id, name, description: str(body.description, 1000), created: now(), updated: now(), items: [] };
      db.lists[l.id] = l; saveDb(); return { list: listSummary(l) };
    }
    if (listId && !parts[2] && method === 'GET') {
      const l = db.lists[listId]; if (!l) fail(404, 'not_found');
      return { list: { ...listSummary(l), items: l.items } };
    }
    if (listId && !parts[2] && method === 'PATCH') {
      const l = ownList(requireUser(req), listId);
      if (body.name !== undefined) { const n = str(body.name, 100); if (!n) fail(400, 'name_required'); l.name = n; }
      if (body.description !== undefined) l.description = str(body.description, 1000);
      l.updated = now(); saveDb(); return { list: listSummary(l) };
    }
    if (listId && !parts[2] && method === 'DELETE') {
      ownList(requireUser(req), listId); delete db.lists[listId]; saveDb(); return { ok: true };
    }
    if (listId && parts[2] === 'items' && method === 'POST') {
      const l = ownList(requireUser(req), listId);
      if (!WORK.test(body.work || '')) fail(400, 'bad_work');
      if (!l.items.some(i => i.work === body.work)) {
        if (l.items.length >= 1000) fail(400, 'list_full');
        l.items.push({ work: body.work, meta: cleanMeta(body.meta), added: now() });
        l.updated = now(); saveDb();
      }
      return { list: listSummary(l) };
    }
    if (listId && parts[2] === 'items' && parts[3] && method === 'DELETE') {
      const l = ownList(requireUser(req), listId);
      l.items = l.items.filter(i => i.work !== parts[3]); l.updated = now(); saveDb();
      return { list: listSummary(l) };
    }
  }

  if (route === 'work' && method === 'GET') {
    const w = parts[1]; if (!WORK.test(w || '')) fail(400, 'bad_work');
    const counts = { want: 0, reading: 0, read: 0, stopped: 0 }; let sum = 0, n = 0;
    for (const u of Object.values(db.users)) {
      if (u.shelves[w]) counts[u.shelves[w].shelf]++;
      if (u.ratings[w]) { sum += u.ratings[w].value; n++; }
    }
    const lists = Object.values(db.lists).filter(l => l.items.some(i => i.work === w)).map(listSummary);
    return { counts, rating: n ? { average: sum / n, count: n } : null, lists };
  }

  if (route === 'stats' && method === 'GET') {
    const users = Object.values(db.users);
    const month = Date.now() - 30 * 864e5;
    let logged = 0, read = 0, ratings = 0;
    users.forEach(u => {
      const s = Object.values(u.shelves); logged += s.length; read += s.filter(x => x.shelf === 'read').length;
      ratings += Object.keys(u.ratings).length;
    });
    return { members: users.length, newMembers: users.filter(u => Date.parse(u.created) > month).length, logged, read, ratings,
      lists: Object.keys(db.lists).length };
  }
  fail(404, 'not_found');
}

/* ---------- Open Library relay ----------
 * The browser asks this server for Open Library data and covers instead of contacting openlibrary.org itself.
 * - Node connects directly, so the site keeps working when a system proxy/VPN path to openlibrary.org is blocked.
 * - JSON answers are cached in memory for 15 minutes; cover images are cached on disk permanently,
 *   so a cover that took seconds the first time opens instantly afterwards.
 * Only read-only Open Library catalogue paths are allowed (this is not an open proxy).
 */
const OL_ORIGIN = 'https://openlibrary.org';
const COVERS_ORIGIN = 'https://covers.openlibrary.org';
const UA = 'Kitaphana/1.0 (library catalogue; local server)';
const OL_PATHS = [
  /^\/search\.json$/, /^\/search\/(authors|subjects|lists|inside|facets)\.json$/,
  /^\/works\/OL\d+W(\.json|\/(ratings|bookshelves|editions)\.json)$/, /^\/books\/OL\d+M\.json$/, /^\/authors\/OL\d+A(\.json|\/works\.json)$/,
  /^\/subjects\/[^/]{1,200}\.json$/, /^\/trending\/(now|daily|weekly|monthly|yearly|forever)\.json$/,
  /^\/people\/[\w.-]{1,100}\/lists\/OL\d+L(\.json|\/seeds\.json)$/
];
const jsonCache = new Map(); // key -> { at, status, body }
const JSON_TTL = 15 * 60 * 1000;
const inflight = new Map();

/* Two network routes to Open Library: a direct connection, and (if the computer has one configured)
   the HTTP proxy from HTTPS_PROXY / HTTP_PROXY / ALL_PROXY. Either can be blocked depending on the
   network (on this kind of setup openlibrary.org may block the proxy while archive.org, where cover
   pictures are stored, is blocked for direct access). So the first request to each website races both
   routes and the winner is remembered for that website for 10 minutes. */
const PROXY = ['HTTPS_PROXY', 'https_proxy', 'HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy']
  .map(k => process.env[k]).find(v => v && /^http:\/\//i.test(v)) || null;
const directAgent = new https.Agent({ keepAlive: true, maxSockets: 24 });
const preferredRoutes = new Map(); // hostname -> { route, at }

function requestOnce(u, route, ms) {
  return new Promise((resolve, reject) => {
    const target = new URL(u);
    let finished = false, req = null, creq = null;
    const done = (err, val) => {
      if (finished) return; finished = true; clearTimeout(timer);
      if (err) { if (req) req.destroy(); if (creq) creq.destroy(); reject(err); } else resolve(val);
    };
    const timer = setTimeout(() => done(new Error('timeout')), ms);
    const send = socket => {
      let agent = directAgent;
      if (socket) {
        // HTTPS inside the proxy tunnel: a one-off agent whose connection is the TLS-wrapped tunnel socket.
        const tlsSocket = tls.connect({ socket, servername: target.hostname });
        agent = new https.Agent({ keepAlive: false });
        agent.createConnection = () => tlsSocket;
      }
      req = https.request({
        host: target.hostname, path: target.pathname + target.search, method: 'GET', servername: target.hostname,
        headers: { 'User-Agent': UA, Accept: '*/*' }, agent
      }, res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => done(null, { status: res.statusCode, headers: res.headers, body: Buffer.concat(chunks) }));
        res.on('error', done);
      });
      req.on('error', done);
      req.end();
    };
    if (route === 'direct') return send(null);
    const p = new URL(PROXY);
    creq = http.request({ host: p.hostname, port: p.port || 80, method: 'CONNECT', path: `${target.hostname}:443`, headers: { Host: `${target.hostname}:443` } });
    creq.on('connect', (res, socket) => {
      if (res.statusCode !== 200) { socket.destroy(); return done(new Error('proxy ' + res.statusCode)); }
      send(socket);
    });
    creq.on('error', done);
    creq.end();
  });
}
/* One request using the best known route for that website, racing both routes when none is known yet. */
async function requestBest(u, ms) {
  const host = new URL(u).hostname;
  const known = preferredRoutes.get(host);
  if (known && Date.now() - known.at < 10 * 60 * 1000) {
    try { return await requestOnce(u, known.route, ms); } catch { preferredRoutes.delete(host); }
  }
  const routes = PROXY ? ['direct', 'proxy'] : ['direct'];
  return Promise.any(routes.map(route => requestOnce(u, route, ms).then(r => {
    if (!preferredRoutes.has(host)) preferredRoutes.set(host, { route, at: Date.now() });
    return r;
  })));
}
/* Follows redirects (covers.openlibrary.org → archive.org …); each hop picks its own route. */
async function getFollow(u, route, ms) {
  for (let i = 0; i < 6; i++) {
    const r = route ? await requestOnce(u, route, ms) : await requestBest(u, ms);
    if ([301, 302, 303, 307, 308].includes(r.status) && r.headers.location) { u = new URL(r.headers.location, u).toString(); continue; }
    return r;
  }
  throw new Error('too many redirects');
}
const upstream = (u, ms = 30000) => getFollow(u, null, ms);
async function relayJson(res, url) {
  const p = url.pathname.slice(3); // strip "/ol"
  let decoded;
  try { decoded = decodeURIComponent(p); } catch { res.writeHead(400); return res.end(); }
  if (!OL_PATHS.some(re => re.test(decoded))) { res.writeHead(404, { 'Content-Type': 'application/json' }); return res.end('{"error":"not_allowed"}'); }
  const target = OL_ORIGIN + p + url.search;
  const hit = jsonCache.get(target);
  const send = r => { res.writeHead(r.status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-cache' }); res.end(r.body); };
  if (hit && Date.now() - hit.at < JSON_TTL) return send(hit);
  try {
    if (!inflight.has(target)) {
      inflight.set(target, (async () => {
        const r = await upstream(target, 30000);
        const body = r.body.toString('utf8');
        const out = { at: Date.now(), status: r.status, body };
        if (r.status === 200) {
          jsonCache.set(target, out);
          if (jsonCache.size > 800) jsonCache.delete(jsonCache.keys().next().value);
        }
        return out;
      })().finally(() => inflight.delete(target)));
    }
    send(await inflight.get(target));
  } catch (e) {
    res.writeHead(502, { 'Content-Type': 'application/json' });
    res.end('{"error":"upstream_unreachable"}');
  }
}

const COVER_DIR = path.join(DATA_DIR, 'covers');
const COVER_RE = /^\/(b\/(id|olid|isbn)|a\/(id|olid))\/[\w-]{1,40}-[SML]\.jpg$/;
const IA_RE = /^[\w.-]{1,100}$/;
/* Returns { status, buf } for a cover ("/b/id/123-M.jpg" style path) or an Internet Archive item thumbnail.
   Reads the disk copy when there is one; otherwise downloads it once and saves it in data/covers/. */
async function getImage(kind, name) {
  let source, cacheName;
  if (kind === 'cover') {
    if (!COVER_RE.test(name)) return { status: 404 };
    source = COVERS_ORIGIN + name + '?default=false';
    cacheName = name.slice(1).replace(/\//g, '_');
  } else {
    if (!IA_RE.test(name)) return { status: 404 };
    source = 'https://archive.org/services/img/' + name;
    cacheName = 'ia_' + name + '.jpg';
  }
  const file = path.join(COVER_DIR, cacheName);
  const missing = file + '.missing';
  try { return { status: 200, buf: await fs.promises.readFile(file) }; } catch {}
  try {
    const st = await fs.promises.stat(missing);
    if (Date.now() - st.mtimeMs < 7 * 864e5) return { status: 404 };
  } catch {}
  const key = 'img:' + file;
  if (!inflight.has(key)) {
    inflight.set(key, (async () => {
      try {
        const r = await upstream(source, 45000);
        if (r.status === 404) return { status: 404 };
        if (r.status !== 200 || !/^image\//.test(r.headers['content-type'] || '')) return { status: 502 };
        // Open Library returns a tiny 1×1 placeholder when a cover does not exist.
        if (r.body.length < 1000) return { status: 404 };
        await fs.promises.mkdir(COVER_DIR, { recursive: true });
        await fs.promises.writeFile(file, r.body);
        return { status: 200, buf: r.body };
      } catch { return { status: 502 }; }
    })().then(out => {
      if (out.status === 404) fs.promises.mkdir(COVER_DIR, { recursive: true }).then(() => fs.promises.writeFile(missing, '')).catch(() => {});
      return out;
    }).finally(() => inflight.delete(key)));
  }
  return inflight.get(key);
}
async function relayImage(res, url) {
  const isCover = url.pathname.startsWith('/covers/');
  const out = await getImage(isCover ? 'cover' : 'ia', url.pathname.slice(7));
  if (out.status === 200) {
    res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'public, max-age=2592000, immutable' });
    return res.end(out.buf);
  }
  res.writeHead(out.status); res.end();
}

/* ---------- background cover download ----------
 * Shortly after start (and then every 12 hours) the server downloads the pictures of the books shown on
 * the home page — the Featured carousels and the "Browse the stacks" shelves — so they open instantly.
 */
const WARM_FEEDS = [
  '/trending/daily.json?limit=20',
  '/search.json?q=first_publish_year%3A%5B2020+TO+*%5D+has_fulltext%3Atrue&sort=readinglog&limit=20',
  '/search.json?q=subject_key%3Aopen_library_staff_picks&sort=readinglog&limit=20',
  '/search.json?q=ebook_access%3Apublic&sort=readinglog&limit=20',
  ...['romance', 'juvenile_fiction', 'thriller', 'textbooks'].map(s => `/search.json?q=subject_key%3A${s}+has_fulltext%3Atrue&sort=readinglog&limit=20`),
  '/search.json?q=language%3Arus&sort=readinglog&limit=20', '/search.json?q=language%3Atuk&sort=editions&limit=20',
  ...['open_library_staff_picks', 'crime', 'drama', 'fantasy', 'horror', 'mystery_and_detective_stories', 'romance',
    'science_fiction', 'thriller', 'juvenile_fiction', 'history', 'biography'].map(s => `/subjects/${s}.json?limit=6`)
];
async function warmCovers() {
  const jobs = new Map();
  for (const feed of WARM_FEEDS) {
    try {
      const r = await upstream(OL_ORIGIN + feed, 30000);
      if (r.status !== 200) continue;
      const data = JSON.parse(r.body.toString('utf8'));
      for (const d of [...(data.docs || []), ...(data.works || [])]) {
        const id = d.cover_i || d.cover_id;
        if (id > 0) { jobs.set('c' + id, ['cover', `/b/id/${id}-M.jpg`]); if (feed.startsWith('/subjects/')) jobs.set('s' + id, ['cover', `/b/id/${id}-S.jpg`]); }
        else if (d.cover_edition_key) jobs.set('e' + d.cover_edition_key, ['cover', `/b/olid/${d.cover_edition_key}-M.jpg`]);
      }
    } catch {}
  }
  const list = [...jobs.values()];
  let done = 0, saved = 0;
  const worker = async () => {
    while (list.length) {
      const [kind, name] = list.shift();
      const out = await getImage(kind, name);
      done++; if (out.status === 200) saved++;
    }
  };
  await Promise.all(Array.from({ length: 4 }, worker));
  if (done) console.log(`Book covers ready: ${saved} of ${done} home-page pictures are saved on this computer.`);
}

/* ---------- static files ---------- */
const TYPES = { html: 'text/html; charset=utf-8', css: 'text/css; charset=utf-8', js: 'text/javascript; charset=utf-8',
  svg: 'image/svg+xml', png: 'image/png', jpg: 'image/jpeg', ico: 'image/x-icon', json: 'application/json', webmanifest: 'application/manifest+json', txt: 'text/plain; charset=utf-8' };
function serveStatic(req, res, url) {
  let name;
  try { name = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
  const file = path.resolve(ROOT, '.' + (name === '/' ? '/index.html' : name));
  if (file !== ROOT && !file.startsWith(ROOT + path.sep)) { res.writeHead(403); return res.end(); }
  fs.readFile(file, (err, data) => {
    if (err) {
      // Unknown paths fall back to the app (it uses #hash routes, so this is only a safety net).
      return fs.readFile(path.join(ROOT, 'index.html'), (e2, html) => {
        if (e2) { res.writeHead(404); return res.end('Not found'); }
        res.writeHead(404, { 'Content-Type': TYPES.html }); res.end(html);
      });
    }
    const ext = path.extname(file).slice(1).toLowerCase();
    res.writeHead(200, { 'Content-Type': TYPES[ext] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    res.end(req.method === 'HEAD' ? undefined : data);
  });
}

const server = http.createServer(async (req, res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  const url = new URL(req.url, 'http://localhost');
  if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
    try {
      const out = await api(req, res, url);
      res.writeHead(200, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' });
      res.end(JSON.stringify(out));
    } catch (e) {
      const status = e instanceof HttpError ? e.status : 500;
      if (status === 500) console.error(e);
      res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ error: e instanceof HttpError ? e.code : 'server_error' }));
    }
    return;
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') { res.writeHead(405); return res.end(); }
  if (url.pathname.startsWith('/ol/')) return relayJson(res, url);
  if (url.pathname.startsWith('/covers/') || url.pathname.startsWith('/iaimg/')) return relayImage(res, url);
  serveStatic(req, res, url);
});

if (require.main === module) {
  server.on('error', e => {
    if (e.code === 'EADDRINUSE') console.log(`Port ${PORT} is already in use. Kitaphana is probably already running: http://${HOST}:${PORT}`);
    else console.error(e);
    process.exit(1);
  });
  server.listen(PORT, HOST, () => {
    console.log(`Kitaphana is running: http://${HOST}:${PORT}\nClose this window (or press Ctrl+C) to stop it.`);
    if (!process.env.KITAPHANA_NO_WARM) {
      console.log('Downloading book covers for the home page in the background…');
      setTimeout(() => warmCovers().catch(() => {}), 2000);
      setInterval(() => warmCovers().catch(() => {}), 12 * 3600 * 1000).unref();
    }
  });
}
module.exports = { server, getFollow, upstream };
