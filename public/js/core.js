'use strict';
/* Core: utilities, i18n, Open Library API client, Kitaphana server client, router. */

const OL = 'https://openlibrary.org';
const COVERS = 'https://covers.openlibrary.org';
const LANGS = ['en', 'ru', 'tk'];
const SHELF_KEYS = ['want', 'reading', 'read', 'stopped'];

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} }
};
const debounce = (fn, ms) => { let tm; return (...a) => { clearTimeout(tm); tm = setTimeout(() => fn(...a), ms); }; };

const App = {
  lang: 'en',
  user: null,
  lib: null,                         // { shelves, ratings, notes, goals, lists }
  server: location.protocol === 'http:' || location.protocol === 'https:',
  renderId: 0
};

/* ---------- i18n ---------- */
function detectLang() {
  const saved = store.get('kp-lang', null);
  if (LANGS.includes(saved)) return saved;
  const n = (navigator.language || 'en').slice(0, 2).toLowerCase();
  return n === 'ru' ? 'ru' : n === 'tk' ? 'tk' : 'en';
}
App.lang = detectLang();
const locale = () => ({ en: 'en-GB', ru: 'ru-RU', tk: 'tk-TM' }[App.lang]);
const NUM_VARS = new Set(['n', 't', 'total', 'from', 'to']);

function fmtNum(n) {
  try { return new Intl.NumberFormat(locale()).format(n); } catch { return String(n); }
}
function t(key, vars = {}) {
  let v = I18N[App.lang][key];
  if (v === undefined) v = I18N.en[key];
  if (v === undefined) return key;
  if (typeof v === 'object') {
    let rule = 'other';
    try { rule = new Intl.PluralRules(locale()).select(Number(vars.n) || 0); } catch {}
    v = v[rule] ?? v.other;
  }
  return v.replace(/\{(\w+)\}/g, (m, k) => vars[k] === undefined ? m : NUM_VARS.has(k) && typeof vars[k] === 'number' ? fmtNum(vars[k]) : vars[k]);
}
const TK_MONTHS = ['ýanwar', 'fewral', 'mart', 'aprel', 'maý', 'iýun', 'iýul', 'awgust', 'sentýabr', 'oktýabr', 'noýabr', 'dekabr'];
function fmtDate(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return '';
  if (App.lang === 'tk') return `${d.getDate()} ${TK_MONTHS[d.getMonth()]} ${d.getFullYear()} ý.`;
  return new Intl.DateTimeFormat(locale(), { year: 'numeric', month: 'long', day: 'numeric' }).format(d);
}
function monthName(i) {
  if (App.lang === 'tk') return TK_MONTHS[i].slice(0, 3);
  return new Intl.DateTimeFormat(locale(), { month: 'short' }).format(new Date(2000, i, 1));
}
const label = tuple => tuple[1 + LANGS.indexOf(App.lang)] || tuple[1];

/* MARC 21 language codes used by Open Library → ISO 639-1, for readable names */
const MARC = { eng: 'en', rus: 'ru', tuk: 'tk', fre: 'fr', ger: 'de', spa: 'es', ita: 'it', por: 'pt', chi: 'zh', jpn: 'ja', ara: 'ar',
  tur: 'tr', ukr: 'uk', pol: 'pl', dut: 'nl', per: 'fa', kor: 'ko', hin: 'hi', swe: 'sv', gre: 'el', heb: 'he', cze: 'cs', hun: 'hu',
  rum: 'ro', bul: 'bg', fin: 'fi', dan: 'da', nor: 'no', lat: 'la', aze: 'az', uzb: 'uz', kaz: 'kk', kir: 'ky', tat: 'tt', bel: 'be',
  geo: 'ka', arm: 'hy', srp: 'sr', hrv: 'hr', slo: 'sk', slv: 'sl', cat: 'ca', ind: 'id', vie: 'vi', tha: 'th', urd: 'ur', ben: 'bn',
  tam: 'ta', tel: 'te', mar: 'mr', est: 'et', lav: 'lv', lit: 'lt', ice: 'is', wel: 'cy', gle: 'ga', glg: 'gl', baq: 'eu', mul: 'mul',
  tgk: 'tg', mon: 'mn', afr: 'af', swa: 'sw', mac: 'mk', alb: 'sq', may: 'ms', pan: 'pa', guj: 'gu', epo: 'eo', san: 'sa', yid: 'yi' };
const TK_LANGS = { en: 'iňlis dili', ru: 'rus dili', tk: 'türkmen dili', fr: 'fransuz dili', de: 'nemes dili', es: 'ispan dili', it: 'italýan dili',
  pt: 'portugal dili', zh: 'hytaý dili', ja: 'ýapon dili', ar: 'arap dili', tr: 'türk dili', uk: 'ukrain dili', pl: 'polýak dili', nl: 'niderland dili',
  fa: 'pars dili', ko: 'koreý dili', hi: 'hindi dili', az: 'azerbaýjan dili', uz: 'özbek dili', kk: 'gazak dili', ky: 'gyrgyz dili', la: 'latyn dili', el: 'grek dili' };
function langName(code) {
  const iso = MARC[code] || code;
  if (App.lang === 'tk' && TK_LANGS[iso]) return TK_LANGS[iso].replace(/^./, c => c.toUpperCase());
  try {
    const n = new Intl.DisplayNames([locale(), 'en'], { type: 'language' }).of(iso);
    return n && n !== iso ? n.replace(/^./, c => c.toLocaleUpperCase(locale())) : code;
  } catch { return code; }
}

/* ---------- toast ---------- */
let toastTimer;
function toast(msg) {
  const el = $('#toast');
  el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 3200);
}
function errMsg(e) {
  const code = e && e.code;
  if (code && (I18N.en['err.' + code])) return t('err.' + code);
  return t('err.generic');
}

/* ---------- Open Library API ---------- */
const olCache = new Map();
/* Short-lived browser cache (15 min) so going back, reloading or switching language does not refetch. */
const SESSION_TTL = 15 * 60 * 1000;
function sessionGet(key) {
  try {
    const raw = sessionStorage.getItem('ol:' + key);
    if (!raw) return undefined;
    const { at, data } = JSON.parse(raw);
    if (Date.now() - at > SESSION_TTL) { sessionStorage.removeItem('ol:' + key); return undefined; }
    return data;
  } catch { return undefined; }
}
function sessionPut(key, data) {
  const value = JSON.stringify({ at: Date.now(), data });
  if (value.length > 400000) return;
  try { sessionStorage.setItem('ol:' + key, value); }
  catch {
    // Storage full: drop the oldest half of our entries and try once more.
    try {
      const keys = Object.keys(sessionStorage).filter(k => k.startsWith('ol:'));
      keys.slice(0, Math.ceil(keys.length / 2)).forEach(k => sessionStorage.removeItem(k));
      sessionStorage.setItem('ol:' + key, value);
    } catch {}
  }
}
function ol(path, params = {}) {
  // Through the local server when it runs (works behind blocked proxies, cached); directly otherwise.
  const url = new URL(path.startsWith('http') ? path : (App.server ? location.origin + '/ol' : OL) + path);
  Object.entries(params).forEach(([k, v]) => {
    if (Array.isArray(v)) v.forEach(x => url.searchParams.append(k, x));
    else if (v !== undefined && v !== null && v !== '') url.searchParams.set(k, v);
  });
  const key = url.toString();
  if (olCache.has(key)) return olCache.get(key);
  const p = (async () => {
    const cached = sessionGet(key);
    if (cached !== undefined) return cached;
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 30000);
    try {
      const r = await fetch(key, { signal: ctl.signal });
      if (r.status === 404) throw Object.assign(new Error('notfound'), { code: 'notfound' });
      if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), { code: 'network' });
      const data = await r.json();
      sessionPut(key, data);
      return data;
    } catch (e) {
      if (!e.code) e.code = 'network';
      throw e;
    } finally { clearTimeout(timer); }
  })();
  olCache.set(key, p);
  p.catch(() => olCache.delete(key));
  if (olCache.size > 400) olCache.delete(olCache.keys().next().value);
  return p;
}

const SEARCH_FIELDS = 'key,title,subtitle,author_name,author_key,cover_i,cover_edition_key,first_publish_year,edition_count,ebook_access,ebook_count_i,ia,' +
  'has_fulltext,public_scan_b,lending_identifier_s,ratings_average,ratings_count,want_to_read_count,already_read_count,' +
  'language,subject,publisher,person,place,series_name,series_position,number_of_pages_median';
const olLang = () => (App.lang === 'en' ? 'en' : App.lang === 'ru' ? 'ru' : 'tk');

function searchBooks(params) {
  return ol('/search.json', { fields: SEARCH_FIELDS, lang: olLang(), ...params });
}

const workId = key => String(key || '').split('/').pop();
/* Image URLs: served (and cached on disk) by the local server when it runs */
const coverBase = () => (App.server ? '/covers' : COVERS);
const coverUrl = (id, size = 'M') => (id && id > 0 ? `${coverBase()}/b/id/${id}-${size}.jpg` : '');
const authorPhoto = (olid, size = 'M') => `${coverBase()}/a/olid/${olid}-${size}.jpg${App.server ? '' : '?default=false'}`;
const authorPhotoById = (id, size = 'M') => `${coverBase()}/a/id/${id}-${size}.jpg`;
const iaThumb = id => App.server ? `/iaimg/${encodeURIComponent(id)}` : `https://archive.org/services/img/${encodeURIComponent(id)}`;
const relayCover = u => App.server ? String(u).replace(/^https?:\/\/covers\.openlibrary\.org/, '/covers') : u;

/* Turn the different Open Library shapes (search, subjects, trending) into one */
function normalizeSubjectWork(w) {
  const status = w.availability && w.availability.status;
  const access = w.public_scan ? 'public' : status && status.startsWith('borrow') ? 'borrowable' : w.has_fulltext ? 'printdisabled' : 'no_ebook';
  return {
    key: w.key, title: w.title, author_name: (w.authors || []).map(a => a.name), author_key: (w.authors || []).map(a => workId(a.key)),
    cover_i: w.cover_id, cover_edition_key: w.cover_edition_key, first_publish_year: w.first_publish_year, edition_count: w.edition_count,
    ebook_access: access, lending_identifier_s: w.lending_identifier || w.ia || (w.availability && w.availability.identifier) || null
  };
}
function access(doc) {
  const a = doc.ebook_access || (doc.public_scan_b ? 'public' : doc.has_fulltext ? 'printdisabled' : 'no_ebook');
  const ia = doc.lending_identifier_s || (Array.isArray(doc.ia) ? doc.ia[0] : doc.ia) || null;
  return { a, ia };
}
/* Book metadata saved with shelf/list entries so My Books renders without refetching */
const META = new Map();
function remember(doc) {
  if (!doc || !doc.key) return;
  const { a, ia } = access(doc);
  META.set(workId(doc.key), {
    title: doc.title || '', authors: (doc.author_name || []).slice(0, 5), cover: doc.cover_i || null,
    year: doc.first_publish_year || null, ia: ia, access: a
  });
}
const metaOf = id => META.get(id) || (App.lib && App.lib.shelves[id] && App.lib.shelves[id].meta) || { title: id, authors: [] };

/* ---------- Kitaphana server API ---------- */
async function api(method, path, body) {
  if (!App.server) throw Object.assign(new Error('server'), { code: 'server' });
  let r;
  try {
    r = await fetch('/api' + path, {
      method, credentials: 'same-origin',
      headers: method === 'GET' ? {} : { 'Content-Type': 'application/json' },
      body: method === 'GET' ? undefined : JSON.stringify(body || {})
    });
  } catch { throw Object.assign(new Error('server'), { code: 'server' }); }
  let data = null;
  try { data = await r.json(); } catch {}
  if (!data) throw Object.assign(new Error('server'), { code: 'server' });
  if (!r.ok) throw Object.assign(new Error(data.error || 'generic'), { code: data.error || 'generic', status: r.status });
  return data;
}
async function loadSession() {
  if (!App.server) return;
  try {
    const { user } = await api('GET', '/me');
    App.user = user;
    App.lib = user ? await api('GET', '/library') : null;
    if (user && user.lang && LANGS.includes(user.lang) && !store.get('kp-lang-chosen', false)) setLang(user.lang, false);
  } catch (e) {
    if (e.code === 'server') App.server = false;
  }
}
async function refreshLibrary() { if (App.user) App.lib = await api('GET', '/library'); }

/* ---------- language & theme ---------- */
function setLang(lang, persist = true) {
  if (!LANGS.includes(lang)) return;
  App.lang = lang;
  document.documentElement.lang = lang;
  store.set('kp-lang', lang);
  if (persist) {
    store.set('kp-lang-chosen', true);
    if (App.user) api('PATCH', '/me', { lang }).then(r => { App.user = r.user; }).catch(() => {});
  }
}
function toggleTheme() {
  const root = document.documentElement;
  const dark = root.getAttribute('data-theme') === 'dark' ||
    (!root.getAttribute('data-theme') && matchMedia('(prefers-color-scheme: dark)').matches);
  const next = dark ? 'light' : 'dark';
  root.setAttribute('data-theme', next);
  try { localStorage.setItem('kp-theme', next); } catch {}
}

/* ---------- router ---------- */
function parseHash() {
  const raw = location.hash.replace(/^#/, '') || '/';
  const [p, q = ''] = raw.split('?');
  let path = p;
  try { path = decodeURI(p); } catch {}
  return { path: path || '/', query: new URLSearchParams(q) };
}
function go(path) { location.hash = '#' + path; }
function href(path, params) {
  if (!params) return '#' + path;
  const q = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '' && v !== false) q.set(k, v); });
  const s = q.toString();
  return '#' + path + (s ? '?' + s : '');
}
function setTitle(s) { document.title = s ? `${s} | Kitaphana` : `Kitaphana — ${t('brand.tag')}`; }
