'use strict';
/* API tests for server.cjs. Run: node test.cjs
   Uses a temporary data folder, so real accounts in ./data are never touched. */
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const assert = require('node:assert/strict');

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'kitaphana-test-'));
process.env.KITAPHANA_DATA = dataDir;
const { server } = require('./server.cjs');

let base, cookie = '';
async function call(method, url, body, { json = true, keepCookie = true } = {}) {
  const headers = {};
  if (cookie && keepCookie) headers.Cookie = cookie;
  if (body !== undefined) headers['Content-Type'] = json ? 'application/json' : 'application/x-www-form-urlencoded';
  const r = await fetch(base + url, { method, headers, body: body === undefined ? undefined : json ? JSON.stringify(body) : body });
  const set = r.headers.get('set-cookie');
  if (set && keepCookie) cookie = set.split(';')[0];
  const type = r.headers.get('content-type') || '';
  return { status: r.status, type, data: type.includes('json') ? await r.json() : await r.text() };
}

(async () => {
  await new Promise(res => server.listen(0, '127.0.0.1', res));
  base = `http://127.0.0.1:${server.address().port}`;
  const W = 'OL27448W';
  const meta = { title: 'The Lord of the Rings', authors: ['J.R.R. Tolkien'], cover: 14625765, year: 1954, access: 'borrowable', ia: 'lordofrings00tolk_5' };
  try {
    // static files
    let r = await call('GET', '/');
    assert.equal(r.status, 200); assert.match(r.type, /text\/html/); assert.match(r.data, /Kitaphana/);
    r = await call('GET', '/img/logo.svg'); assert.equal(r.status, 200); assert.match(r.type, /svg/);
    r = await call('GET', '/js/i18n.js'); assert.equal(r.status, 200); assert.match(r.type, /javascript/);
    r = await call('GET', '/%2e%2e/server.cjs'); assert.notEqual(r.status, 200, 'path traversal must fail');

    // session & signup validation
    r = await call('GET', '/api/me'); assert.deepEqual(r.data, { user: null });
    r = await call('POST', '/api/signup', { username: 'x', password: 'secret123' }); assert.equal(r.data.error, 'bad_username');
    r = await call('POST', '/api/signup', { username: 'karim', password: '123' }); assert.equal(r.data.error, 'weak_password');
    r = await call('POST', '/api/signup', { username: 'Karim', name: 'Karim', password: 'secret123', lang: 'tk' });
    assert.equal(r.status, 200); assert.equal(r.data.user.username, 'karim'); assert.equal(r.data.user.lang, 'tk');
    assert.ok(cookie.startsWith('kp_session='));
    r = await call('POST', '/api/signup', { username: 'KARIM', password: 'secret123' }, { keepCookie: false }); assert.equal(r.data.error, 'username_taken');

    // mutations require JSON (blocks cross-site form posts)
    r = await call('PUT', '/api/shelf/' + W, 'shelf=read', { json: false }); assert.equal(r.status, 415);

    // shelves
    r = await call('PUT', '/api/shelf/' + W, { shelf: 'want', meta }); assert.equal(r.data.shelves[W].shelf, 'want');
    r = await call('PUT', '/api/shelf/' + W, { shelf: 'read' });
    assert.equal(r.data.shelves[W].shelf, 'read'); assert.ok(r.data.shelves[W].finished); assert.equal(r.data.shelves[W].meta.title, meta.title, 'meta kept');
    r = await call('PUT', '/api/shelf/' + W, { shelf: 'bogus' }); assert.equal(r.data.error, 'bad_shelf');
    r = await call('PUT', '/api/shelf/not-a-work', { shelf: 'read' }); assert.equal(r.data.error, 'bad_work');
    r = await call('PUT', '/api/shelf/OL1W', { shelf: 'reading', meta: { title: '<script>x</script>', cover: 'evil', authors: [1, 'A'] } });
    assert.equal(r.data.shelves.OL1W.meta.cover, null); assert.deepEqual(r.data.shelves.OL1W.meta.authors, ['A']);
    r = await call('PUT', '/api/shelf/OL1W', { shelf: null }); assert.equal(r.data.shelves.OL1W, undefined);

    // ratings, notes, goals
    r = await call('PUT', '/api/rating/' + W, { value: 5, meta }); assert.equal(r.data.ratings[W].value, 5);
    r = await call('PUT', '/api/rating/' + W, { value: 9 }); assert.equal(r.data.error, 'bad_rating');
    r = await call('PUT', '/api/note/' + W, { text: 'Read again in winter', meta }); assert.equal(r.data.notes[W].text, 'Read again in winter');
    r = await call('PUT', '/api/goal', { year: 2026, target: 12 }); assert.equal(r.data.goals['2026'], 12);

    // lists
    r = await call('POST', '/api/lists', { name: 'Fantasy classics', description: 'Epic quests' }); const L = r.data.list.id;
    r = await call('POST', `/api/lists/${L}/items`, { work: W, meta }); assert.equal(r.data.list.count, 1);
    r = await call('POST', `/api/lists/${L}/items`, { work: W, meta }); assert.equal(r.data.list.count, 1, 'no duplicates');
    r = await call('GET', '/api/lists'); assert.equal(r.data.lists.length, 1); assert.equal(r.data.lists[0].owner, 'Karim');
    r = await call('GET', '/api/lists/' + L); assert.equal(r.data.list.items[0].work, W);
    r = await call('PATCH', '/api/lists/' + L, { name: 'Fantasy' }); assert.equal(r.data.list.name, 'Fantasy');
    r = await call('GET', '/api/library'); assert.equal(r.data.lists.length, 1); assert.ok(r.data.shelves[W]);

    // community data & stats
    r = await call('GET', '/api/work/' + W);
    assert.equal(r.data.counts.read, 1); assert.equal(r.data.rating.average, 5); assert.equal(r.data.lists[0].id, L);
    r = await call('GET', '/api/stats'); assert.deepEqual([r.data.members, r.data.logged, r.data.read, r.data.lists], [1, 1, 1, 1]);

    // a second user cannot touch the first user's list
    const first = cookie; cookie = '';
    await call('POST', '/api/signup', { username: 'aylar', password: 'password9' });
    r = await call('DELETE', '/api/lists/' + L, {}); assert.equal(r.status, 403);
    cookie = first;

    // password change, logout, login
    r = await call('POST', '/api/password', { current: 'wrong-one', next: 'newsecret1' }); assert.equal(r.data.error, 'bad_credentials');
    r = await call('POST', '/api/password', { current: 'secret123', next: 'newsecret1' }); assert.equal(r.data.ok, true);
    r = await call('POST', '/api/logout', {}); assert.equal(r.data.ok, true);
    cookie = '';
    r = await call('PUT', '/api/rating/' + W, { value: 3 }); assert.equal(r.status, 401);
    r = await call('POST', '/api/login', { username: 'karim', password: 'secret123' }); assert.equal(r.data.error, 'bad_credentials');
    r = await call('POST', '/api/login', { username: 'KARIM', password: 'newsecret1' }); assert.equal(r.data.user.name, 'Karim');
    r = await call('GET', '/api/library'); assert.equal(r.data.ratings[W].value, 5, 'data survives re-login');

    // delete list, persistence, no plain-text passwords
    r = await call('DELETE', '/api/lists/' + L, {}); assert.equal(r.data.ok, true);
    const raw = fs.readFileSync(path.join(dataDir, 'db.json'), 'utf8');
    assert.ok(!raw.includes('newsecret1') && !raw.includes('secret123'), 'passwords are hashed');
    assert.equal(Object.keys(JSON.parse(raw).users).length, 2);

    console.log('PASS: static files, path traversal guard, signup validation, sessions, JSON-only mutations, shelves, meta sanitizing,');
    console.log('      ratings, notes, goals, lists (create/add/dedupe/edit/delete/ownership), community data, stats,');
    console.log('      password change, logout, login, persistence, password hashing');
  } catch (e) {
    console.error('FAIL:', e.message);
    process.exitCode = 1;
  } finally {
    server.close();
    fs.rmSync(dataDir, { recursive: true, force: true });
  }
})();
