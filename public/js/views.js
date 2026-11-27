'use strict';
/* Page views. Each view gets ctx = { path, query, params, alive(), mount(html) }. */

const Views = {};

/* ---------- shared helpers ---------- */
function subjectSlug(name, prefix = '') {
  return prefix + String(name).toLowerCase().trim().replace(/[\s/]+/g, '_').replace(/[,.'"()?!]/g, '');
}
function subjectLabel(slug, fallback) {
  for (const g of SUBJECT_DIRECTORY) {
    if (g.slug === slug) return label([slug, ...g.h]);
    const it = g.items.find(i => i[0] === slug);
    if (it) return label(it);
  }
  const st = STACKS.find(s => s[0] === slug);
  if (st) return label(st);
  const name = fallback || slug.replace(/^(place|person|time):/, '').replace(/_/g, ' ');
  return name.charAt(0).toUpperCase() + name.slice(1);
}
function mdLite(text) {
  if (!text) return '';
  if (typeof text === 'object') text = text.value || '';
  let s = String(text).replace(/\r\n?/g, '\n');
  s = s.replace(/^\s*\[\d+\]:\s*\S+.*$/gm, '').replace(/\(\[source\]\[\d+\]\)/gi, '').replace(/^-{3,}\s*$/gm, '\n\n---\n\n');
  const inline = x => esc(x)
    .replace(/\*\*(.+?)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>')
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>')
    .replace(/\[([^\]]+)\]\[\d+\]/g, '$1');
  return s.split(/\n{2,}/).map(b => b.trim()).filter(Boolean).map(b => {
    if (/^-{3,}$/.test(b)) return '<hr>';
    const lines = b.split('\n');
    if (lines.every(l => /^\s*[-*]\s+/.test(l))) return '<ul>' + lines.map(l => '<li>' + inline(l.replace(/^\s*[-*]\s+/, '')) + '</li>').join('') + '</ul>';
    return '<p>' + lines.map(inline).join('<br>') + '</p>';
  }).join('');
}
function metaDoc(id, m = {}) {
  return { key: '/works/' + id, title: m.title, author_name: m.authors || [], cover_i: m.cover, first_publish_year: m.year,
    ebook_access: m.access || 'no_ebook', lending_identifier_s: m.ia };
}
function needLogin(ctx, title) {
  setTitle(title);
  ctx.mount(pageHTML(`<div class="auth-card" style="text-align:center">
    <h1 class="page-title">${esc(title)}</h1>
    <p class="lede" style="margin:0 auto 18px">${esc(App.server ? t('auth.need_login') : t('auth.offline'))}</p>
    ${App.server ? `<div style="display:flex;gap:8px;justify-content:center"><a class="btn btn--primary btn--lg" href="${href('/login', { next: location.hash })}">${esc(t('auth.login'))}</a><a class="btn btn--lg" href="#/signup">${esc(t('auth.signup'))}</a></div>` : ''}
  </div>`));
}
const COMMON_LANGS = ['eng', 'rus', 'tuk', 'fre', 'ger', 'spa', 'ita', 'por', 'chi', 'jpn', 'ara', 'tur', 'ukr', 'per', 'kaz', 'uzb', 'aze', 'kir', 'pol', 'kor'];
function sbox(path, q, placeholder, extraHidden = {}) {
  return `<form class="sbox" data-search-path="${path}" role="search" data-extra='${esc(JSON.stringify(extraHidden))}'>
    <input name="q" type="search" value="${esc(q)}" placeholder="${esc(placeholder)}" aria-label="${esc(placeholder)}" autocomplete="off">
    <button type="submit" aria-label="${esc(t('search.go'))}">${icon.search}</button></form>`;
}
function dropdownPill(labelHtml, items) {
  return `<div class="dropdown"><button type="button" class="pill" data-menu aria-haspopup="true" aria-expanded="false">${labelHtml}${icon.caret}</button>
    <div class="menu">${items.map(([lbl, link, on]) => `<a href="${link}" aria-current="${!!on}">${esc(lbl)}</a>`).join('')}</div></div>`;
}

/* ================= HOME ================= */
const FEATURED = [
  { id: 'trending', title: 'home.trending', more: '#/trending/daily', load: () => ol('/trending/daily.json', { limit: 20 }).then(r => r.works || []) },
  { id: 'new', title: 'home.whats_new', more: href('/search', { q: 'first_publish_year:[2020 TO *]', mode: 'ebooks', sort: 'readinglog' }),
    load: () => searchBooks({ q: 'first_publish_year:[2020 TO *] has_fulltext:true', sort: 'readinglog', limit: 20 }).then(r => r.docs) },
  { id: 'love', title: 'home.books_we_love', more: '#/subjects/open_library_staff_picks', load: () => searchBooks({ q: 'subject_key:open_library_staff_picks', sort: 'readinglog', limit: 20 }).then(r => r.docs) },
  { id: 'classics', title: 'home.classics', more: href('/search', { access: 'public', sort: 'readinglog' }), load: () => searchBooks({ q: 'ebook_access:public', sort: 'readinglog', limit: 20 }).then(r => r.docs) },
  { id: 'romance', title: 'home.romance', more: '#/subjects/romance', load: () => searchBooks({ q: 'subject_key:romance has_fulltext:true', sort: 'readinglog', limit: 20 }).then(r => r.docs) },
  { id: 'kids', title: 'home.kids', more: '#/subjects/juvenile_fiction', load: () => searchBooks({ q: 'subject_key:juvenile_fiction has_fulltext:true', sort: 'readinglog', limit: 20 }).then(r => r.docs) },
  { id: 'thrillers', title: 'home.thrillers', more: '#/subjects/thriller', load: () => searchBooks({ q: 'subject_key:thriller has_fulltext:true', sort: 'readinglog', limit: 20 }).then(r => r.docs) },
  { id: 'textbooks', title: 'home.textbooks', more: '#/subjects/textbooks', load: () => searchBooks({ q: 'subject_key:textbooks has_fulltext:true', sort: 'readinglog', limit: 20 }).then(r => r.docs) },
  { id: 'ru', title: 'home.in_russian', more: href('/search', { language: 'rus', sort: 'readinglog' }), load: () => searchBooks({ q: 'language:rus', sort: 'readinglog', limit: 20 }).then(r => r.docs) },
  { id: 'tk', title: 'home.in_turkmen', more: href('/search', { language: 'tuk', sort: 'editions' }), load: () => searchBooks({ q: 'language:tuk', sort: 'editions', limit: 20 }).then(r => r.docs) }
];
Views.home = async ctx => {
  setTitle('');
  const welcome = [
    ['w1', 'read', href('/search', { access: 'public', sort: 'readinglog' })], ['w2', 'goal', '#/mybooks'], ['w3', 'track', '#/mybooks'],
    ['w4', 'explorer', '#/explore'], ['w5', 'inside', '#/search/inside'], ['w6', 'lists', '#/lists']
  ];
  ctx.mount(pageHTML(`
    <h2 class="welcome-title">${esc(t('home.welcome'))}</h2>
    <div class="carousel" id="welcome">
      <button type="button" class="carousel__nav carousel__nav--prev" data-scroll-dir="-1" aria-label="${esc(t('search.prev'))}" disabled>${icon.left}</button>
      <div class="carousel__track hscroll__track wcards">${welcome.map(([k, ill, link]) => `<a class="wcard" href="${link}">${icon.ill[ill]}<span><b>${esc(t('home.' + k + '_t'))}</b><span>${esc(t('home.' + k + '_d'))}</span></span></a>`).join('')}</div>
      <button type="button" class="carousel__nav carousel__nav--next" data-scroll-dir="1" aria-label="${esc(t('search.next'))}">${icon.right}</button>
    </div>
    <h2 class="welcome-title" style="margin-top:24px">${esc(t('home.stacks'))}</h2>
    <div class="carousel" id="stacks">
      <button type="button" class="carousel__nav carousel__nav--prev" data-scroll-dir="-1" aria-label="${esc(t('search.prev'))}" disabled>${icon.left}</button>
      <div class="carousel__track hscroll__track stacks">${STACKS.map(s => `<a class="stack" href="#/subjects/${s[0]}"><div class="stack__fan" data-stack="${s[0]}">${'<div class="cover skeleton"></div>'.repeat(3)}</div>${esc(label(s))}</a>`).join('')}</div>
      <button type="button" class="carousel__nav carousel__nav--next" data-scroll-dir="1" aria-label="${esc(t('search.next'))}">${icon.right}</button>
    </div>
    <section class="featured">
      <h2>${esc(t('home.featured'))}</h2>
      <div class="jump">${esc(t('home.jump'))} ${FEATURED.slice(1).map(f => `<a href="#/" data-scroll="f-${f.id}">${esc(t(f.title))}</a>`).join('')}</div>
      ${FEATURED.map(f => `<div class="fsection" id="f-${f.id}"><div class="section__head"><h3><a href="${f.more}">${esc(t(f.title))}</a></h3><a class="see-all" href="${f.more}">${esc(t('home.see_all'))}${icon.right}</a></div>${carouselHTML()}</div>`).join('')}
    </section>
    <div class="home-bottom">
      <div class="box contrib">
        <div><h2>${esc(t('home.pillars_title'))}</h2><p>${esc(t('home.pillars_text'))}</p>
          <a class="btn btn--primary" href="${App.user ? '#/mybooks' : '#/signup'}">${esc(t('home.start'))} →</a></div>
        <div>
          <div class="pillar">${icon.globe}<div><b>${esc(t('home.p1_t'))}</b><span>${esc(t('home.p1_d'))}</span></div></div>
          <div class="pillar">${icon.openbook}<div><b>${esc(t('home.p2_t'))}</b><span>${esc(t('home.p2_d'))}</span></div></div>
          <div class="pillar">${icon.user}<div><b>${esc(t('home.p3_t'))}</b><span>${esc(t('home.p3_d'))}</span></div></div>
        </div>
      </div>
      <div class="box" id="home-stats"><div class="overline">${esc(t('home.stats_title'))}</div><div class="kpis">
        ${['members', 'logged', 'read', 'lists'].map(k => `<div class="kpi"><b data-kpi="${k}">—</b><span>${esc(t('stats.' + k))}</span></div>`).join('')}</div></div>
    </div>
    <div class="about">
      <div><h2 class="section__title" style="margin-bottom:10px">${esc(t('home.about_title'))}</h2>
        <p class="big">${esc(t('home.about_big'))} <a href="#/about">${esc(t('search.more'))}</a></p>
        <p>${esc(t('home.about_text'))}</p></div>
      <div style="padding-top:34px"><p class="small"><a href="https://openlibrary.org/developers/api" target="_blank" rel="noopener">${esc(t('f.api'))}</a> · <a href="https://archive.org" target="_blank" rel="noopener">${esc(t('f.ia'))}</a></p></div>
    </div>`));

  wireScroller($('#welcome'), '.carousel__track');
  wireScroller($('#stacks'), '.carousel__track');
  $$('.fsection').forEach((sec, i) => fillCarousel($('.carousel', sec), FEATURED[i].load));
  STACKS.forEach(([slug]) => ol(`/subjects/${slug}.json`, { limit: 6 }).then(r => {
    if (!ctx.alive()) return;
    const box = $(`[data-stack="${slug}"]`);
    const works = (r.works || []).slice(0, 3);
    if (box && works.length) box.innerHTML = works.map(w => coverHTML({ cover: w.cover_id, olid: w.cover_edition_key, ia: w.ia, title: w.title, size: 'S' })).join('');
  }).catch(() => {}));
  if (App.server) api('GET', '/stats').then(s => {
    if (!ctx.alive()) return;
    ['members', 'logged', 'read', 'lists'].forEach(k => { $(`[data-kpi="${k}"]`).textContent = fmtNum(s[k]); });
  }).catch(() => {});
  else $('#home-stats').remove();
};

/* ================= SEARCH ================= */
const FACETS = [
  ['language', 'language', 'facet.language'], ['author_facet', 'author_key', 'facet.author'], ['subject_facet', 'subject_facet', 'facet.subject'],
  ['first_publish_year', 'first_publish_year', 'facet.year'], ['publisher_facet', 'publisher_facet', 'facet.publisher'],
  ['person_facet', 'person_facet', 'facet.people'], ['place_facet', 'place_facet', 'facet.places'], ['time_facet', 'time_facet', 'facet.times']
];
const FACET_PARAMS = FACETS.map(f => f[1]);
const SORTS = ['relevance', 'editions', 'old', 'new', 'rating', 'readinglog', 'title', 'random'];
function buildQ(qp) {
  const p = [];
  const quote = v => '"' + v.replace(/"/g, '').trim() + '"';
  const q = (qp.get('q') || '').trim(); if (q) p.push(q);
  ['title', 'author', 'subject', 'publisher'].forEach(k => { const v = (qp.get(k) || '').trim(); if (v) p.push(`${k}:${quote(v)}`); });
  const isbn = (qp.get('isbn') || '').replace(/[^\dXx]/g, ''); if (isbn) p.push('isbn:' + isbn);
  const ddc = (qp.get('ddc') || '').replace(/[^\d.]/g, ''); if (ddc) p.push(`ddc:${ddc}*`);
  const from = parseInt(qp.get('from'), 10), to = parseInt(qp.get('to'), 10);
  if (from || to) p.push(`first_publish_year:[${from || '*'} TO ${to || '*'}]`);
  if (qp.get('mode') === 'ebooks') p.push('has_fulltext:true');
  if (qp.get('access') === 'public') p.push('ebook_access:public');
  if (!p.length) {
    // Only facet filters given (e.g. "Books in Russian"): express the first one as the query.
    const k = FACET_PARAMS.find(k => qp.get(k));
    if (k) p.push(`${k === 'author_key' ? 'author_key' : k.replace('_facet', '')}:${k === 'language' || k === 'author_key' || k === 'first_publish_year' ? qp.get(k) : quote(qp.get(k))}`);
  }
  return p.join(' ');
}
function facetParams(qp, except) {
  const out = {};
  FACET_PARAMS.forEach(k => { if (k !== except) { const v = qp.getAll(k); if (v.length) out[k] = v; } });
  return out;
}
function withParams(path, query, changes, { keepPage = false } = {}) {
  const q = new URLSearchParams(query);
  if (!keepPage) q.delete('page');
  Object.entries(changes).forEach(([k, v]) => {
    if (Array.isArray(v)) { q.delete(k); v.forEach(x => q.append(k, x)); }
    else if (v === null || v === undefined || v === '' || v === false) q.delete(k);
    else q.set(k, v);
  });
  const s = q.toString();
  return '#' + path + (s ? '?' + s : '');
}
function searchTabs(active, q) {
  const tabs = [['books', '/search'], ['authors', '/search/authors'], ['inside', '/search/inside'], ['subjects', '/search/subjects'], ['lists', '/search/lists'], ['advanced', '/advanced']];
  return `<nav class="tabs" aria-label="${esc(t('search.go'))}">${tabs.map(([k, p]) => `<a class="${k === active ? 'is-active' : ''}" href="${href(p, k === 'advanced' ? null : { q })}"${k === active ? ' aria-current="page"' : ''}>${esc(t('tab.' + k))}</a>`).join('')}</nav>`;
}
function legacyChipLabel(k, v) {
  if (k === 'ddc') return t('ddc.' + v.charAt(0));
  if (k === 'access') return t('home.classics');
  if (k === 'from') return `${t('facet.year')} ≥ ${v}`;
  if (k === 'to') return `${t('facet.year')} ≤ ${v}`;
  const names = { title: 'adv.title_f', author: 'facet.author', subject: 'facet.subject', publisher: 'facet.publisher', isbn: 'book.isbn' };
  return `${t(names[k])}: ${v}`;
}

Views.search = async ctx => {
  const qp = ctx.query, q = qp.get('q') || '';
  const page = Math.max(1, parseInt(qp.get('page'), 10) || 1);
  const sort = SORTS.includes(qp.get('sort')) ? qp.get('sort') : 'relevance';
  const view = store.get('kp-view', 'list') === 'grid' ? 'grid' : 'list';
  const built = buildQ(qp);
  setTitle(q || t('search.heading'));
  const head = `<h1 class="page-title">${esc(t('search.heading'))}</h1>${searchTabs('books', q)}${sbox('/search', q, t('search.placeholder'))}`;
  if (!built) { ctx.mount(pageHTML(head + emptyHTML(t('search.prompt')))); return; }
  ctx.mount(pageHTML(head + loadingHTML()));
  const params = { q: built, sort: sort === 'relevance' ? undefined : sort, page, limit: 20, ...facetParams(qp) };
  let r;
  try { r = await searchBooks(params); }
  catch (e) { ctx.mount(pageHTML(head + errorHTML(e))); return; }
  if (!ctx.alive()) return;
  const total = r.numFound || 0, docs = r.docs || [];
  const pages = Math.min(Math.ceil(total / 20), 500);
  const from = total ? (page - 1) * 20 + 1 : 0, to = Math.min(page * 20, total);
  const legacy = ['title', 'author', 'subject', 'publisher', 'isbn', 'ddc', 'from', 'to', 'access'].filter(k => qp.get(k));
  const ebooks = qp.get('mode') === 'ebooks';

  ctx.mount(pageHTML(head + `
    <div class="controls">
      <a class="pill" href="${withParams('/search', qp, { mode: ebooks ? null : 'ebooks' })}" aria-pressed="${ebooks}"><span class="switch"></span>${esc(t('search.readable_only'))} <span class="count" id="readable-count"></span></a>
      <span id="lang-pill">${dropdownPill(esc(t('facet.language')) + ' ', [[t('misc.loading'), location.hash]])}</span>
      <div class="controls__right">
        ${dropdownPill(esc(t('sort.' + sort)) + ' ', SORTS.map(s => [t('sort.' + s), withParams('/search', qp, { sort: s === 'relevance' ? null : s }), s === sort]))}
        <div class="viewtoggle" role="group"><button type="button" data-view="list" aria-pressed="${view === 'list'}" aria-label="${esc(t('search.list_view'))}">${icon.list}</button><button type="button" data-view="grid" aria-pressed="${view === 'grid'}" aria-label="${esc(t('search.grid_view'))}">${icon.grid}</button></div>
      </div>
    </div>
    <div class="chips-active" id="active-chips">${legacy.map(k => `<a class="chip chip--active" href="${withParams('/search', qp, { [k]: null })}">${esc(legacyChipLabel(k, qp.get(k)))} ×</a>`).join('')}</div>
    <div class="rcount">${esc(t('search.results', { from, to, total }))}</div>
    <div class="search-layout">
      <div>
        ${docs.length ? (view === 'grid' ? `<div class="book-grid">${docs.map(gridCard).join('')}</div>` : docs.map(d => resultRow(d, { query: q })).join('')) : emptyHTML(t('search.no_results'))}
        ${pagerHTML(page, pages, n => withParams('/search', qp, { page: n }, { keepPage: true }))}
      </div>
      <aside class="facets" aria-label="${esc(t('search.zoom'))}"><h2>${esc(t('search.zoom'))}</h2><p>${esc(t('search.zoom_d'))}</p><div id="facet-list">${loadingHTML()}</div></aside>
    </div>`));
  $$('[data-view]').forEach(b => b.onclick = () => { store.set('kp-view', b.dataset.view); rerender(); });

  // Real facet counts from Open Library's facet service (each field ignores its own filter, like the source site)
  const labels = {};
  const results = await Promise.all([['has_fulltext', 'has_fulltext'], ...FACETS].map(([field, param]) =>
    ol('/search/facets.json', { q: built, field, ...facetParams(qp, param) }).then(x => [field, x[field] || []]).catch(() => [field, []])));
  if (!ctx.alive()) return;
  const data = Object.fromEntries(results);
  const readable = (data.has_fulltext || []).find(x => x.value === 'true');
  if (readable) $('#readable-count').textContent = fmtNum(readable.count);
  $('#lang-pill').innerHTML = dropdownPill(esc(t('facet.language')) + ' ', (data.language || []).slice(0, 15).map(x => [`${langName(x.value)} (${fmtNum(x.count)})`, withParams('/search', qp, { language: x.value }), qp.getAll('language').includes(x.value)]));
  const html = FACETS.map(([field, param, title]) => {
    const rows = data[field] || [];
    if (!rows.length) return '';
    const sel = qp.getAll(param);
    rows.forEach(x => { labels[param + ':' + x.value] = x.label; });
    const chip = (x, i) => {
      const on = sel.includes(x.value);
      const next = on ? sel.filter(v => v !== x.value) : [...sel, x.value];
      const lbl = field === 'language' ? langName(x.value) : x.label;
      return `<a class="chip${on ? ' chip--active' : ''}${i >= 5 ? ' hidden' : ''}" href="${withParams('/search', qp, { [param]: next })}" data-more-item>${esc(lbl)} <span class="count">${fmtNum(x.count)}</span>${on ? ' ×' : ''}</a>`;
    };
    return `<div class="facet"><h3>${esc(t(title))}</h3><div class="chips">${rows.slice(0, 15).map(chip).join('')}</div>
      ${rows.length > 5 ? `<button type="button" class="more" data-more>${esc(t('search.more'))}</button>` : ''}</div>`;
  }).join('');
  $('#facet-list').innerHTML = html || `<p class="muted small">—</p>`;
  $$('#facet-list [data-more]').forEach(b => b.onclick = () => {
    const hidden = $$('[data-more-item].hidden', b.parentElement);
    if (hidden.length) { hidden.forEach(x => x.classList.remove('hidden')); b.textContent = t('search.less'); }
    else { $$('[data-more-item]', b.parentElement).forEach((x, i) => { if (i >= 5 && !x.classList.contains('chip--active')) x.classList.add('hidden'); }); b.textContent = t('search.more'); }
  });
  // Active facet chips (removable), with readable labels now that they are known
  const chips = FACET_PARAMS.flatMap(k => qp.getAll(k).map(v => {
    const lbl = k === 'language' ? langName(v) : labels[k + ':' + v] || v;
    return `<a class="chip chip--active" href="${withParams('/search', qp, { [k]: qp.getAll(k).filter(x => x !== v) })}">${esc(lbl)} ×</a>`;
  }));
  if (chips.length) $('#active-chips').insertAdjacentHTML('beforeend', chips.join('') + (chips.length + legacy.length > 1 ? `<a class="chip" href="${href('/search', { q })}">${esc(t('search.clear'))}</a>` : ''));
};

Views.searchAuthors = async ctx => {
  const q = ctx.query.get('q') || '';
  const page = Math.max(1, parseInt(ctx.query.get('page'), 10) || 1);
  setTitle(q || t('search.authors_heading'));
  const head = `<h1 class="page-title">${esc(t('search.authors_heading'))}</h1>${searchTabs('authors', q)}${sbox('/search/authors', q, t('search.placeholder'))}`;
  if (!q.trim()) { ctx.mount(pageHTML(head + emptyHTML(t('search.prompt')))); return; }
  ctx.mount(pageHTML(head + loadingHTML()));
  let r;
  try { r = await ol('/search/authors.json', { q, page, limit: 20, sort: 'work_count desc', fields: 'key,name,birth_date,death_date,top_work,work_count,top_subjects' }); }
  catch (e) { ctx.mount(pageHTML(head + errorHTML(e))); return; }
  if (!ctx.alive()) return;
  const total = r.numFound || 0;
  const rows = (r.docs || []).map(a => `<div class="arow">
      <div class="aphoto" data-photo="${esc(a.key)}"><span>${esc((a.name || '?').charAt(0))}</span></div>
      <div><h3 class="sri__title"><a href="#/authors/${esc(a.key)}">${esc(a.name)}</a></h3>
        ${a.birth_date || a.death_date ? `<div class="small muted">${[a.birth_date, a.death_date].filter(Boolean).map(esc).join(' – ')}</div>` : ''}
        <div class="sri__stats">${a.top_work ? `<span>${esc(t('search.top_work', { w: a.top_work }))}</span><span class="dot"></span>` : ''}<span>${esc(t('search.works', { n: a.work_count || 0 }))}</span></div>
        ${(a.top_subjects || []).length ? `<div class="sri__chips">${a.top_subjects.slice(0, 4).map(s => `<a class="chip" href="#/subjects/${esc(subjectSlug(s))}">${esc(s)}</a>`).join('')}</div>` : ''}
      </div></div>`).join('');
  ctx.mount(pageHTML(head + `<div class="rcount">${esc(t('search.results', { from: total ? (page - 1) * 20 + 1 : 0, to: Math.min(page * 20, total), total }))}</div>
    ${rows || emptyHTML(t('search.no_results'))}
    ${pagerHTML(page, Math.min(Math.ceil(total / 20), 100), n => href('/search/authors', { q, page: n }))}`));
  $$('[data-photo]').forEach(box => {
    const img = new Image();
    img.onload = () => { if (box.isConnected) { img.alt = ''; box.innerHTML = ''; box.appendChild(img); } };
    img.src = authorPhoto(box.dataset.photo, 'S');
  });
};

Views.searchInside = async ctx => {
  const q = ctx.query.get('q') || '';
  const page = Math.max(1, parseInt(ctx.query.get('page'), 10) || 1);
  setTitle(q || t('inside.heading'));
  const head = `<h1 class="page-title">${esc(t('inside.heading'))}</h1>${searchTabs('inside', q)}<p class="lede">${esc(t('inside.lede'))}</p>${sbox('/search/inside', q, '"…"')}`;
  if (!q.trim()) { ctx.mount(pageHTML(head)); return; }
  ctx.mount(pageHTML(head + loadingHTML()));
  let r;
  try { r = await ol('/search/inside.json', { q, page }); }
  catch (e) { ctx.mount(pageHTML(head + errorHTML(e))); return; }
  if (!ctx.alive()) return;
  const hits = (r.hits && r.hits.hits) || [];
  const total = r.hits ? (typeof r.hits.total === 'object' ? r.hits.total.value : r.hits.total) || 0 : 0;
  const rows = hits.map(h => {
    const f = h.fields || {};
    const ia = (f.identifier && f.identifier[0]) || String(h._id || '').split('|')[0];
    const title = (f.meta_title || [])[0] || ia;
    const creator = (f.meta_creator || []).join(', ');
    const year = ((f.meta_date || [])[0] || '').slice(0, 4);
    const snippets = ((h.highlight && h.highlight.text) || []).slice(0, 3)
      .map(s => `<blockquote>${esc(s).replace(/\{\{\{(.+?)\}\}\}/g, '<mark>$1</mark>')}</blockquote>`).join('');
    return `<div class="inside-hit">${coverHTML({ src: iaThumb(ia), title, author: creator })}
      <div><h3 class="sri__title">${esc(title)}</h3><div class="sri__by">${esc(creator)}${year ? ' · ' + esc(year) : ''}</div>${snippets}
      <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:6px"><a class="btn btn--sm btn--primary" href="${href('/read/' + encodeURIComponent(ia), { q })}">${esc(t('inside.open'))}</a>
      <a class="btn btn--sm" href="${href('/search', { q: title })}">${esc(t('cta.learn'))}</a></div></div></div>`;
  }).join('');
  ctx.mount(pageHTML(head + `<div class="rcount">${esc(t('inside.matches', { n: total }))}</div>
    ${rows || emptyHTML(t('search.no_results'))}
    ${pagerHTML(page, Math.min(Math.ceil(total / 20), 50), n => href('/search/inside', { q, page: n }))}`));
};

Views.searchSubjects = async ctx => {
  const q = ctx.query.get('q') || '';
  setTitle(q || t('search.subjects_heading'));
  const head = `<h1 class="page-title">${esc(t('search.subjects_heading'))}</h1>${searchTabs('subjects', q)}${sbox('/search/subjects', q, t('subj.search'))}`;
  if (!q.trim()) { ctx.mount(pageHTML(head + `<p><a href="#/subjects">${esc(t('subj.title'))} →</a></p>`)); return; }
  ctx.mount(pageHTML(head + loadingHTML()));
  let r;
  try { r = await ol('/search/subjects.json', { q, limit: 60 }); }
  catch (e) { ctx.mount(pageHTML(head + errorHTML(e))); return; }
  if (!ctx.alive()) return;
  const docs = r.docs || [];
  ctx.mount(pageHTML(head + `<div class="rcount">${esc(t('search.results', { from: docs.length ? 1 : 0, to: docs.length, total: r.numFound || 0 }))}</div>
    ${docs.length ? docs.map(s => `<div class="arow" style="grid-template-columns:1fr auto"><a class="sri__title" href="#/subjects/${esc(String(s.key).replace('/subjects/', ''))}">${esc(s.name)}</a><span class="small muted">${esc(t('subj.works', { n: s.work_count || 0 }))}</span></div>`).join('') : emptyHTML(t('search.no_results'))}`));
};

/* Open Library community lists (real lists made by openlibrary.org readers) */
Views.searchLists = async ctx => {
  const q = ctx.query.get('q') || '';
  setTitle(q || t('olists.heading'));
  const head = `<h1 class="page-title">${esc(t('olists.heading'))}</h1>${searchTabs('lists', q)}${sbox('/search/lists', q, t('search.placeholder'))}`;
  if (!q.trim()) { ctx.mount(pageHTML(head + `<p class="lede">${esc(t('olists.lede'))}</p>`)); return; }
  ctx.mount(pageHTML(head + loadingHTML()));
  let r;
  try { r = await ol('/search/lists.json', { q, limit: 40 }); }
  catch (e) { ctx.mount(pageHTML(head + errorHTML(e))); return; }
  if (!ctx.alive()) return;
  const docs = (r.docs || []).filter(d => /^\/people\/[^/]+\/lists\/OL\d+L$/.test(d.url || ''));
  ctx.mount(pageHTML(head + (docs.length ? docs.map(d => {
    const owner = d.url.split('/')[2];
    return `<div class="arow" style="grid-template-columns:1fr auto"><div><a class="sri__title" href="${href('/ol-list', { u: d.url })}">${esc(d.name || '—')}</a>
      <div class="small muted">${esc(t('lists.by', { name: owner }))}${d.last_update ? ' · ' + esc(t('lists.updated', { date: fmtDate(d.last_update) })) : ''}</div></div>
      <span class="small muted">${esc(t('olists.items', { n: d.seed_count || 0 }))}</span></div>`;
  }).join('') : emptyHTML(t('search.no_results')))));
};
Views.olList = async ctx => {
  const u = ctx.query.get('u') || '';
  if (!/^\/people\/[\w.-]+\/lists\/OL\d+L$/.test(u)) { Views.notFound(ctx); return; }
  ctx.mount(pageHTML(loadingHTML()));
  let list, seeds;
  try { [list, seeds] = await Promise.all([ol(u + '.json'), ol(u + '/seeds.json', { limit: 100 })]); }
  catch (e) { if (ctx.alive()) ctx.mount(pageHTML(errorHTML(e))); return; }
  if (!ctx.alive()) return;
  setTitle(list.name);
  const owner = u.split('/')[2];
  const entries = (seeds.entries || []);
  const cards = entries.map(s => {
    const url = s.url || '';
    const cover = s.picture && s.picture.url ? relayCover(s.picture.url.replace(/-S\.jpg$/, '-M.jpg')) : '';
    const linkTo = /^\/works\/OL\d+W$/.test(url) ? '#' + url : /^\/books\/OL\d+M$/.test(url) ? '#' + url : /^\/authors\/OL\d+A$/.test(url) ? '#' + url : /^\/subjects\//.test(url) ? '#' + url : OL + url;
    return `<div class="gcard">${coverHTML({ src: cover, title: s.title || url, link: linkTo })}<a class="gcard__title" href="${linkTo}">${esc(s.title || url)}</a></div>`;
  }).join('');
  ctx.mount(pageHTML(`<div class="breadcrumbs"><a href="#/search/lists">${esc(t('olists.heading'))}</a></div>
    <h1 class="page-title">${esc(list.name || '—')}</h1>
    <p class="muted">${esc(t('lists.by', { name: owner }))} · ${esc(t('olists.items', { n: seeds.size || entries.length }))} · <a href="${OL}${u}" target="_blank" rel="noopener">openlibrary.org${esc(u)}</a></p>
    ${list.description ? `<div class="desc" style="margin-bottom:16px">${mdLite(list.description)}</div>` : ''}
    ${entries.length ? `<div class="book-grid">${cards}</div>` : emptyHTML(t('lists.no_books'))}`));
};
/* An edition link (/books/OL…M) opens its work page */
Views.edition = async ctx => {
  ctx.mount(pageHTML(loadingHTML()));
  try {
    const e = await ol(`/books/${ctx.params.id}.json`);
    if (!ctx.alive()) return;
    const w = e.works && e.works[0] && workId(e.works[0].key);
    if (w) location.replace('#/works/' + w); else ctx.mount(pageHTML(emptyHTML(t('book.not_found'))));
  } catch (e) { if (ctx.alive()) ctx.mount(pageHTML(errorHTML(e))); }
};

/* ================= BOOK (WORK) PAGE ================= */
Views.work = async ctx => {
  const id = ctx.params.id;
  ctx.mount(pageHTML(loadingHTML()));
  let work, doc;
  try {
    const [w, s] = await Promise.all([ol(`/works/${id}.json`), searchBooks({ q: `key:"/works/${id}"`, limit: 1 }).catch(() => null)]);
    work = w; doc = (s && s.docs && s.docs[0]) || null;
  } catch (e) {
    if (!ctx.alive()) return;
    ctx.mount(pageHTML(e.code === 'notfound' ? emptyHTML(t('book.not_found')) : errorHTML(e))); return;
  }
  if (!ctx.alive()) return;
  if (work.type && work.type.key === '/type/redirect' && work.location) { location.replace('#/works/' + workId(work.location)); return; }

  const authorKeys = (work.authors || []).map(a => workId((a.author && a.author.key) || a.key)).filter(Boolean).slice(0, 6);
  let authorNames = doc && doc.author_name && doc.author_key ? authorKeys.map(k => doc.author_name[doc.author_key.indexOf(k)]) : [];
  if (authorNames.some(n => !n) || authorNames.length !== authorKeys.length) {
    authorNames = await Promise.all(authorKeys.map(k => ol(`/authors/${k}.json`).then(a => a.name).catch(() => k)));
    if (!ctx.alive()) return;
  }
  doc = Object.assign({ key: `/works/${id}` }, doc || {}, { title: work.title, author_name: authorNames, author_key: authorKeys });
  if (!doc.cover_i && work.covers && work.covers.find(c => c > 0)) doc.cover_i = work.covers.find(c => c > 0);
  remember(doc);
  setTitle(work.title);

  const { a: acc, ia } = access(doc);
  const firstYear = doc.first_publish_year || (String(work.first_publish_date || '').match(/\d{4}/) || [])[0];
  const subjects = work.subjects || [];
  const tagRow = (title, list, prefix) => list && list.length ? `<details class="tagrow"><summary><span class="tagrow__label">${esc(title)}</span>${list.slice(0, 60).map(s => `<a href="#/subjects/${esc(subjectSlug(s, prefix))}">${esc(s)}</a>`).join('')}</summary></details>` : '';
  const series = doc.series_name && doc.series_name[0] ? `<div class="edition-of"><a href="${href('/search', { q: doc.series_name[0] })}">${esc(doc.series_name[0])}</a>${doc.series_position && doc.series_position[0] ? ' · ' + esc(t('book.book_n', { n: doc.series_position[0] })) : ''}</div>` : '';
  const excerpt = (work.excerpts || []).find(x => x.excerpt);
  const desc = mdLite(work.description);
  const note = { public: 'book.read_note', borrowable: 'book.borrow_note', printdisabled: 'book.preview_note' }[acc] || 'book.no_ebook_note';
  const buyQ = encodeURIComponent(work.title + ' ' + (authorNames[0] || ''));
  const signedIn = !!App.user;
  const tabs = [['w-overview', t('book.overview')], ['w-editions', t('book.view_editions', { n: doc.edition_count || 0 })], ['w-details', t('book.details')], ['w-community', t('book.community')], ['w-related', t('book.related')]];

  ctx.mount(pageHTML(`<div class="work">
    <aside class="wside">
      ${coverHTML({ cover: doc.cover_i, olid: doc.cover_edition_key || (work.cover_edition && workId(work.cover_edition.key)), ia, title: work.title, author: authorNames[0], size: 'L' })}
      ${ia && acc !== 'no_ebook' ? `<div class="wside__row">
        <a class="btn btn--sm" href="${acc === 'public' ? href('/read/' + encodeURIComponent(ia), { w: id }) : 'https://archive.org/details/' + encodeURIComponent(ia)}"${acc === 'public' ? '' : ' target="_blank" rel="noopener"'}>${icon.eye}${esc(t('cta.preview'))}</a>
        <a class="btn btn--sm" href="https://archive.org/details/${encodeURIComponent(ia)}?view=theater#search" target="_blank" rel="noopener">${icon.textsearch}${esc(t('cta.search'))}</a></div>` : ''}
      ${ctaHTML(doc)}
      <div class="wside__note">${esc(t(note))}</div>
      ${shelfHTML(id)}
      <div class="dropdown"><button type="button" class="btn btn--block" data-menu aria-haspopup="true" aria-expanded="false">${esc(t('book.buy'))} ${icon.caret}</button>
        <div class="menu" data-buy>${buyMenu(buyQ)}</div></div>
      ${signedIn ? rateHTML(id) : `<a class="rate" href="${href('/login', { next: location.hash })}" title="${esc(t('auth.need_login'))}" style="color:var(--neutral-300);font-size:27px;text-decoration:none">★★★★★</a>`}
      <div class="wicons">
        <a href="#/" data-scroll="w-notes">${icon.note}${esc(t('book.notes_short'))}</a>
        <button type="button" data-add-list="${id}">${icon.list}${esc(t('book.lists'))}</button>
        <button type="button" data-action="copy-link">${icon.share}${esc(t('book.share'))}</button>
      </div>
    </aside>
    <div>
      <nav class="wtabs">${tabs.map(([a, l], i) => `<button type="button" class="${i ? '' : 'is-active'}" data-scroll="${a}">${esc(l)}</button>`).join('')}</nav>
      <section id="w-overview">
        ${series}
        <h1 class="wtitle">${esc(work.title)}</h1>
        ${work.subtitle ? `<div class="wsubtitle">${esc(work.subtitle)}</div>` : ''}
        <div class="wby">${byLine(authorsLinks(authorNames, authorKeys, 6))}</div>
        <div class="wstats" id="w-stats">${starsHTML(doc.ratings_average, doc.ratings_count)}</div>
        <div id="w-hist"></div>
        ${desc ? `<div class="desc" id="w-desc">${desc}</div><button type="button" class="readmore hidden" id="w-desc-toggle">${esc(t('book.more'))}</button>` : `<p class="muted">${esc(t('book.no_description'))}</p>`}
        <div class="infoboxes" id="w-info">
          ${firstYear ? `<div class="infobox"><small>${esc(t('book.first_publish'))}</small><b>${esc(firstYear)}</b></div>` : ''}
          ${doc.edition_count ? `<div class="infobox"><small>${esc(t('book.editions_tab'))}</small><b><a href="#/" data-scroll="w-editions">${fmtNum(doc.edition_count)}</a></b></div>` : ''}
          ${doc.language && doc.language.length ? `<div class="infobox"><small>${esc(t('book.language'))}</small><b>${doc.language.length > 2 ? esc(t('book.languages', { n: doc.language.length })) : doc.language.map(l => `<a href="${href('/search', { q: work.title, language: l })}">${esc(langName(l))}</a>`).join(', ')}</b></div>` : ''}
          ${doc.number_of_pages_median ? `<div class="infobox"><small>${esc(t('book.pages'))}</small><b>${fmtNum(doc.number_of_pages_median)}</b></div>` : ''}
        </div>
        ${tagRow(t('book.subjects'), subjects, '')}
        ${tagRow(t('book.people'), work.subject_people, 'person:')}
        ${tagRow(t('book.places'), work.subject_places, 'place:')}
        ${tagRow(t('book.times'), work.subject_times, 'time:')}
        ${excerpt ? `<div class="wbox"><h3>${esc(t('book.excerpt'))}</h3><blockquote class="desc" style="margin:0 4px 10px;padding-left:12px;border-left:3px solid var(--border-2)">${esc(excerpt.excerpt)}</blockquote></div>` : ''}
      </section>

      <section class="wbox" id="w-editions">
        <p style="margin:6px 2px 10px" id="w-ed-count">${esc(t('misc.loading'))}</p>
        <div style="overflow-x:auto"><table class="etable"><thead><tr><th></th><th>${esc(t('book.edition'))}</th><th>${esc(t('book.availability'))}</th></tr></thead><tbody id="w-ed-rows"><tr><td colspan="3">${loadingHTML()}</td></tr></tbody></table></div>
        <div style="text-align:center;padding:10px"><button type="button" class="btn hidden" id="w-ed-more">${esc(t('book.more_editions'))}</button></div>
      </section>

      <section class="wbox" id="w-details"><h2>${esc(t('book.details_title'))}</h2><div id="w-details-body">${loadingHTML()}</div></section>

      <section class="wbox" id="w-community"><h2>${esc(t('book.community'))}</h2><div id="w-comm-body" style="padding:0 4px 8px">${App.server ? loadingHTML() : `<p class="muted">${esc(t('auth.offline'))}</p>`}</div></section>

      <section class="wbox" id="w-notes"><h2>${esc(t('book.my_notes'))}</h2>
        ${signedIn ? `<form class="form" id="note-form" style="padding:0 4px 8px"><textarea class="textarea" name="text" maxlength="5000" placeholder="${esc(t('book.notes_placeholder'))}">${esc((App.lib.notes[id] || {}).text || '')}</textarea>
          <div><button class="btn btn--primary" type="submit">${esc(t('book.save_note'))}</button></div></form>`
          : `<p style="padding:0 4px"><a href="${href('/login', { next: location.hash })}">${esc(t('auth.need_login'))}</a></p>`}
      </section>

      <section id="w-related">
        ${authorKeys[0] ? `<div class="band section"><div class="section__head"><h3 class="section__title">${esc(t('book.more_by'))}</h3><a class="see-all" href="#/authors/${esc(authorKeys[0])}">${esc(t('home.see_all'))}${icon.right}</a></div>${carouselHTML()}</div>` : ''}
        ${subjects[0] ? `<div class="band section"><div class="section__head"><h3 class="section__title">${esc(t('book.same_shelf'))}</h3><a class="see-all" href="#/subjects/${esc(subjectSlug(subjects[0]))}">${esc(subjects[0])}${icon.right}</a></div>${carouselHTML()}</div>` : ''}
      </section>
    </div></div>`));

  const d = $('#w-desc');
  if (d && d.scrollHeight > 230) {
    d.classList.add('is-clamped');
    const tg = $('#w-desc-toggle'); tg.classList.remove('hidden');
    tg.onclick = () => { const c = d.classList.toggle('is-clamped'); tg.textContent = t(c ? 'book.more' : 'book.less'); };
  }
  const nf = $('#note-form');
  if (nf) nf.addEventListener('submit', async e => {
    e.preventDefault();
    try { const r = await api('PUT', '/note/' + id, { text: nf.text.value, meta: metaOf(id) }); App.lib.notes = r.notes; toast(t('book.note_saved')); }
    catch (err) { toast(errMsg(err)); }
  });
  if (ctx.query.get('tab') === 'editions') setTimeout(() => { const el = $('#w-editions'); if (el) el.scrollIntoView(); }, 50);

  const cars = $$('#w-related .carousel');
  let ci = 0;
  if (authorKeys[0]) fillCarousel(cars[ci++], () => searchBooks({ q: `author_key:${authorKeys[0]}`, sort: 'readinglog', limit: 20 }).then(r => r.docs.filter(x => workId(x.key) !== id)));
  if (subjects[0]) fillCarousel(cars[ci++], () => searchBooks({ q: `subject_key:${subjectSlug(subjects[0])}`, sort: 'readinglog', limit: 20 }).then(r => r.docs.filter(x => workId(x.key) !== id)));

  // Ratings + reading-log counts
  Promise.all([ol(`/works/${id}/ratings.json`).catch(() => null), ol(`/works/${id}/bookshelves.json`).catch(() => null)]).then(([rt, bs]) => {
    if (!ctx.alive()) return;
    const c = (bs && bs.counts) || {};
    const parts = [];
    if (rt && rt.summary && rt.summary.count) parts.push(starsHTML(rt.summary.average, rt.summary.count));
    parts.push(`<span>${esc(t('book.want_count', { n: fmtNum(c.want_to_read || 0) }))}</span>`,
      `<span>${esc(t('book.reading_count', { n: fmtNum(c.currently_reading || 0) }))}</span>`,
      `<span>${esc(t('book.read_count', { n: fmtNum(c.already_read || 0) }))}</span>`);
    if (c.stopped_reading) parts.push(`<span>${esc(t('book.stopped_count', { n: fmtNum(c.stopped_reading) }))}</span>`);
    $('#w-stats').innerHTML = parts.join('<span class="dot"></span>');
    if (rt && rt.summary && rt.summary.count) {
      const max = Math.max(...Object.values(rt.counts || {}), 1);
      $('#w-hist').innerHTML = `<details><summary class="small muted" style="cursor:pointer;margin-bottom:6px">${esc(t('book.rating_breakdown'))}</summary><div class="rating-hist">${[5, 4, 3, 2, 1].map(n => `<div class="bar-row"><span>${n}★</span><div class="bar"><i style="width:${((rt.counts || {})[n] || 0) / max * 100}%"></i></div><span>${fmtNum((rt.counts || {})[n] || 0)}</span></div>`).join('')}</div></details>`;
    }
  });

  // Editions table + details from the main edition
  let edOffset = 0, detailsDone = false;
  const loadEditions = async () => {
    const btn = $('#w-ed-more'); btn.disabled = true;
    try {
      const r = await ol(`/works/${id}/editions.json`, { limit: 10, offset: edOffset });
      if (!ctx.alive()) return;
      const total = r.size || 0;
      const rows = (r.entries || []).map(e => editionRow(e, doc)).join('');
      if (edOffset === 0) $('#w-ed-rows').innerHTML = rows || `<tr><td colspan="3" class="muted">—</td></tr>`; else $('#w-ed-rows').insertAdjacentHTML('beforeend', rows);
      edOffset += (r.entries || []).length;
      $('#w-ed-count').innerHTML = esc(t('book.showing_editions', { n: edOffset, total }));
      btn.classList.toggle('hidden', edOffset >= total);
      if (!detailsDone) {
        detailsDone = true;
        const main = doc.cover_edition_key || (work.cover_edition && workId(work.cover_edition.key)) ||
          ((r.entries || []).find(e => (e.isbn_13 || e.isbn_10 || []).length) || (r.entries || [])[0] || {}).key;
        loadDetails(main ? workId(main) : null);
      }
    } catch (e) {
      if (ctx.alive() && edOffset === 0) { $('#w-ed-rows').innerHTML = `<tr><td colspan="3">${errorHTML(e)}</td></tr>`; $('#w-ed-count').textContent = ''; }
      if (!detailsDone) { detailsDone = true; loadDetails(null); }
    }
    btn.disabled = false;
  };
  const loadDetails = async editionKey => {
    let e = null;
    if (editionKey) { try { e = await ol(`/books/${editionKey}.json`); } catch {} }
    if (!ctx.alive()) return;
    $('#w-details-body').innerHTML = bookDetailsHTML(work, doc, e, id);
    const isbn = e && ((e.isbn_13 || [])[0] || (e.isbn_10 || [])[0]);
    if (isbn) $('[data-buy]').innerHTML = buyMenu(encodeURIComponent(isbn.replace(/[^\dX]/gi, '')));
  };
  $('#w-ed-more').onclick = loadEditions;
  loadEditions();

  if (App.server) api('GET', '/work/' + id).then(c => {
    if (!ctx.alive()) return;
    const counts = SHELF_KEYS.filter(k => c.counts[k]).map(k => `<span>${esc(t('shelf.' + k))}: <b>${fmtNum(c.counts[k])}</b></span>`);
    if (c.rating) counts.push(starsHTML(c.rating.average, c.rating.count));
    $('#w-comm-body').innerHTML = `
      ${counts.length ? `<div class="wstats">${counts.join('<span class="dot"></span>')}</div>` : ''}
      <h3 class="overline">${esc(t('book.in_lists'))}</h3>
      ${c.lists.length ? `<div class="chips">${c.lists.map(l => `<a class="chip" href="#/lists/${esc(l.id)}">${esc(l.name)} · ${esc(l.owner)}</a>`).join('')}</div>` : `<p class="muted">${esc(t('book.no_lists'))}</p>`}`;
  }).catch(() => { if (ctx.alive()) $('#w-comm-body').innerHTML = `<p class="muted">${esc(t('err.server'))}</p>`; });
};
function buyMenu(q) {
  return [['Better World Books', `https://www.betterworldbooks.com/search/results?q=${q}`], ['Bookshop.org', `https://bookshop.org/search?keywords=${q}`], ['Amazon', `https://www.amazon.com/s?k=${q}`]]
    .map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}${icon.ext}</a>`).join('') + `<hr><div class="menu__label" style="text-transform:none;letter-spacing:0;font-weight:400">${esc(t('book.buy_note'))}</div>`;
}
function editionRow(e, workDoc) {
  const langs = (e.languages || []).map(l => langName(workId(l.key))).join(', ');
  const pub = [e.publish_date, (e.publishers || [])[0]].filter(Boolean).join(', ');
  const fmt = [e.physical_format, langs].filter(Boolean).join(` ${t('book.in_lang')} `);
  const extra = [fmt, e.edition_name].filter(Boolean).join(' - ');
  const isbn = (e.isbn_13 || [])[0] || (e.isbn_10 || [])[0] || '';
  let avail;
  if (e.ocaid && access(workDoc).a === 'public') avail = `<a class="btn btn--primary btn--block" href="${href('/read/' + encodeURIComponent(e.ocaid), { w: workId(workDoc.key) })}">${esc(t('cta.read'))}</a>`;
  else if (e.ocaid) avail = `<a class="btn btn--primary btn--block" href="https://archive.org/details/${encodeURIComponent(e.ocaid)}" target="_blank" rel="noopener">${esc(t('cta.preview_only'))}</a>`;
  else avail = `<a class="btn btn--block" href="https://search.worldcat.org/search?q=${encodeURIComponent(isbn || e.title || '')}" target="_blank" rel="noopener">${esc(t('cta.locate'))}${icon.ext}</a>`;
  return `<tr><td style="width:56px">${coverHTML({ cover: (e.covers || []).find(c => c > 0), olid: workId(e.key), ia: e.ocaid, title: e.title, size: 'S' })}</td>
    <td><a class="etitle" href="${OL}${esc(e.key)}" target="_blank" rel="noopener">${esc(e.title || '')}${e.subtitle ? ': ' + esc(e.subtitle) : ''}</a>
      ${pub ? `<div>${esc(pub)}</div>` : ''}${extra ? `<div>${esc(extra)}</div>` : ''}${isbn ? `<div class="small muted">ISBN ${esc(isbn)}</div>` : ''}</td>
    <td>${avail}</td></tr>`;
}
function bookDetailsHTML(work, doc, e, id) {
  const row = (k, v) => v ? `<dt>${esc(t(k))}</dt><dd>${v}</dd>` : '';
  const txt = v => v ? esc(Array.isArray(v) ? v.join(', ') : v) : '';
  const notes = e && (typeof e.notes === 'object' ? e.notes.value : e.notes);
  const sec = (title, body) => body.trim() ? `<h3>${esc(t(title))}</h3><dl class="dl">${body}</dl>` : '';
  const ext = (url, label) => `<a href="${esc(url)}" target="_blank" rel="noopener">${esc(label)}</a>`;
  let html = '';
  if (e) {
    html += sec('book.edition_notes',
      row('book.published_in', txt(e.publish_places)) + row('book.publisher', txt(e.publishers)) + row('book.published', txt(e.publish_date)) +
      row('book.series', txt(e.series)) + row('book.notes', notes ? esc(notes) : '') + row('book.edition_name', txt(e.edition_name)) +
      row('book.translation_of', txt(e.translation_of)) + row('book.translated_from', (e.translated_from || []).map(l => esc(langName(workId(l.key)))).join(', ')) +
      row('book.contributors', (e.contributors || []).map(c => esc(c.name) + (c.role ? ` <span class="muted">(${esc(c.role)})</span>` : '')).join('<br>')) +
      row('book.language', (e.languages || []).map(l => esc(langName(workId(l.key)))).join(', ')));
    html += sec('book.classifications',
      row('book.dewey', txt(e.dewey_decimal_class)) + row('book.lc', txt(e.lc_classifications)));
    html += sec('book.physical',
      row('book.format', txt(e.physical_format)) + row('book.pagination', txt(e.pagination)) + row('book.pages', e.number_of_pages ? fmtNum(e.number_of_pages) : '') +
      row('book.dimensions', txt(e.physical_dimensions)) + row('book.weight', txt(e.weight)));
    const ids = e.identifiers || {};
    html += sec('book.ids',
      row('book.ol_id', ext(OL + e.key, workId(e.key))) + row('book.isbn10', txt(e.isbn_10)) + row('book.isbn13', txt(e.isbn_13)) +
      row('book.lccn', txt(e.lccn)) + row('book.oclc', (e.oclc_numbers || []).map(o => ext('https://search.worldcat.org/title/' + encodeURIComponent(o), o)).join(', ')) +
      row('book.ia_id', e.ocaid ? ext('https://archive.org/details/' + encodeURIComponent(e.ocaid), e.ocaid) : '') +
      row('book.goodreads', (ids.goodreads || []).map(g => ext('https://www.goodreads.com/book/show/' + encodeURIComponent(g), g)).join(', ')) +
      row('book.librarything', (ids.librarything || []).map(g => ext('https://www.librarything.com/work/' + encodeURIComponent(g), g)).join(', ')));
  }
  html += sec('book.work_ids', row('book.work_id', ext(OL + '/works/' + id, id)) + row('book.first_publish', txt(work.first_publish_date || doc.first_publish_year)));
  if ((work.links || []).length) html += sec('book.links', `<dt></dt><dd>${work.links.filter(l => /^https?:/.test(l.url)).map(l => ext(l.url, l.title || l.url)).join('<br>')}</dd>`);
  return html || `<p class="muted">—</p>`;
}

/* ================= AUTHOR ================= */
Views.author = async ctx => {
  const id = ctx.params.id;
  const qp = ctx.query;
  const page = Math.max(1, parseInt(qp.get('page'), 10) || 1);
  const sorts = ['editions', 'old', 'new', 'rating', 'readinglog', 'title', 'random'];
  const sort = sorts.includes(qp.get('sort')) ? qp.get('sort') : 'editions';
  ctx.mount(pageHTML(loadingHTML()));
  let a, works;
  try { [a, works] = await Promise.all([ol(`/authors/${id}.json`), searchBooks({ q: `author_key:${id}`, sort, page, limit: 20 })]); }
  catch (e) { if (ctx.alive()) ctx.mount(pageHTML(e.code === 'notfound' ? emptyHTML(t('author.not_found')) : errorHTML(e))); return; }
  if (!ctx.alive()) return;
  if (a.type && a.type.key === '/type/redirect' && a.location) { location.replace('#/authors/' + workId(a.location)); return; }
  setTitle(a.name);
  const photo = (a.photos || []).find(p => p > 0);
  const total = works.numFound || 0;
  const bio = mdLite(a.bio);
  const rid = a.remote_ids || {};
  const ID_LINKS = { wikidata: ['Wikidata', 'https://www.wikidata.org/wiki/'], viaf: ['VIAF', 'https://viaf.org/viaf/'], isni: ['ISNI', 'https://isni.org/isni/'],
    goodreads: ['GoodReads', 'https://www.goodreads.com/author/show/'], librarything: ['LibraryThing', 'https://www.librarything.com/author/'],
    amazon: ['Amazon ID', 'https://www.amazon.com/-/e/'], imdb: ['IMDb', 'https://www.imdb.com/name/'], librivox: ['LibriVox', 'https://librivox.org/author/'],
    project_gutenberg: ['Project Gutenberg', 'https://www.gutenberg.org/ebooks/author/'], lc_naf: ['Library of Congress Names', 'https://id.loc.gov/authorities/names/'],
    musicbrainz: ['MusicBrainz', 'https://musicbrainz.org/artist/'], bookbrainz: ['BookBrainz', 'https://bookbrainz.org/author/'], storygraph: ['Storygraph', 'https://app.thestorygraph.com/authors/'] };
  const idList = [`<li>OLID: ${esc(id)}</li>`, ...Object.entries(rid).map(([k, v]) => {
    const [name, base] = ID_LINKS[k] || [k, null];
    return `<li>${esc(name)}: ${base ? `<a href="${base}${encodeURIComponent(v)}" target="_blank" rel="noopener">${esc(v)}</a>` : esc(v)}</li>`;
  })];
  const wiki = [];
  if (a.wikipedia && /^https?:/.test(a.wikipedia)) wiki.push(`<a href="${esc(a.wikipedia)}" target="_blank" rel="noopener">Wikipedia</a>`);
  if (rid.wikidata) wiki.push(`<a href="https://www.wikidata.org/wiki/${encodeURIComponent(rid.wikidata)}" target="_blank" rel="noopener">Wikidata</a>`);
  const sortItems = sorts.map(s => [t('sort.' + s), href('/authors/' + id, { sort: s === 'editions' ? null : s }), s === sort]);

  ctx.mount(pageHTML(`<div class="author">
    <div>
      <h1 class="page-title">${esc(a.name)}</h1>
      <div class="desc">${bio || `<p class="muted">${esc(t('author.no_bio'))}</p>`}</div>
      <p class="small">${esc(t('author.source'))}: <a href="${OL}/authors/${esc(id)}" target="_blank" rel="noopener">openlibrary.org/authors/${esc(id)}</a></p>
      <h2 class="section__title section">${esc(t('search.works', { n: total }))}</h2>
      <div class="works-tools">
        <form class="sbox sbox--plain" style="max-width:280px;margin:0" data-search-path="/search" data-extra='${esc(JSON.stringify({ author_key: id }))}'>
          <input name="q" type="search" placeholder="${esc(t('author.search_books', { name: a.name }))}" aria-label="${esc(t('author.search_books', { name: a.name }))}"><button type="submit" aria-label="${esc(t('search.go'))}">${icon.search}</button></form>
        ${dropdownPill(esc(t('sort.' + sort)) + ' ', sortItems)}
      </div>
      ${(works.docs || []).length ? works.docs.map(d => resultRow(d)).join('') : emptyHTML(t('search.no_results'))}
      ${pagerHTML(page, Math.min(Math.ceil(total / 20), 200), n => href('/authors/' + id, { sort: sort === 'editions' ? null : sort, page: n }))}
    </div>
    <aside>
      <div class="aside-box">
        ${photo ? `<img src="${authorPhotoById(photo)}" alt="${esc(a.name)}">` : `<div class="ph">${esc((a.name || '?').charAt(0))}</div>`}
        ${a.fuller_name || a.personal_name ? `<p>${esc(a.fuller_name || a.personal_name)}</p>` : ''}
        <dl class="aside-dl">${a.birth_date ? `<dt>${esc(t('author.born'))}</dt><dd>${esc(a.birth_date)}</dd>` : ''}${a.death_date ? `<dt>${esc(t('author.died'))}</dt><dd>${esc(a.death_date)}</dd>` : ''}</dl>
        ${wiki.length ? `<div class="small">${wiki.join(' · ')}</div>` : ''}
      </div>
      <div id="author-facets"></div>
      <div class="side-sec"><h2>${esc(t('author.ids'))}</h2><ul>${idList.join('')}</ul></div>
      ${(a.links || []).length ? `<div class="side-sec"><h2>${esc(t('author.links'))} <span class="small muted">${esc(t('author.links_sub'))}</span></h2><ul>${a.links.filter(l => /^https?:/.test(l.url)).map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title || l.url)}</a></li>`).join('')}</ul></div>` : ''}
      ${(a.alternate_names || []).length ? `<div class="side-sec"><h2>${esc(t('author.alternate'))}</h2><ul>${a.alternate_names.slice(0, 20).map(n => `<li>${esc(n)}</li>`).join('')}</ul></div>` : ''}
    </aside></div>`));

  // Subjects / places / people / times across this author's works (real facet counts)
  Promise.all([['subject_facet', 'book.subjects', ''], ['place_facet', 'book.places', 'place:'], ['person_facet', 'book.people', 'person:'], ['time_facet', 'book.times', 'time:']]
    .map(([field, title, prefix]) => ol('/search/facets.json', { q: `author_key:${id}`, field }).then(x => [title, prefix, x[field] || []]).catch(() => [title, prefix, []])))
    .then(groups => {
      if (!ctx.alive()) return;
      $('#author-facets').innerHTML = groups.filter(g => g[2].length).map(([title, prefix, rows]) =>
        `<div class="side-sec"><h3>${esc(t(title))}</h3><div class="inline-links">${rows.slice(0, 20).map(x => `<a href="#/subjects/${esc(subjectSlug(x.value, prefix))}">${esc(x.label)}</a>`).join('')}</div></div>`).join('');
    });
};

/* ================= SUBJECTS ================= */
Views.subjects = async ctx => {
  setTitle(t('subj.title'));
  const itemLink = it => it[0].startsWith('lang:') ? href('/search', { language: it[0].slice(5), sort: 'readinglog' }) : '#/subjects/' + it[0];
  ctx.mount(pageHTML(`<h1 class="page-title">${esc(t('subj.title'))}</h1>
    ${sbox('/search/subjects', '', t('subj.search'))}
    <div class="subjects-index section">${SUBJECT_DIRECTORY.map(g => `<section>
      <h2>${g.slug ? `<a href="#/subjects/${g.slug}">${esc(label([g.slug, ...g.h]))}</a>` : esc(label(['', ...g.h]))}</h2>
      <ul>${g.items.map(it => `<li><a href="${itemLink(it)}">${esc(label(it))}</a></li>`).join('')}</ul></section>`).join('')}</div>
    <p class="small"><a href="#/about">${esc(t('subj.what_q'))}</a> ${esc(t('subj.what'))}</p>`));
};

Views.subject = async ctx => {
  const slug = ctx.params.slug.toLowerCase();
  const qp = ctx.query;
  const page = Math.max(1, parseInt(qp.get('page'), 10) || 1);
  const ebooks = qp.get('ebooks') === '1';
  const PER = 24;
  ctx.mount(pageHTML(loadingHTML()));
  let det, list;
  try {
    [det, list] = await Promise.all([
      ol(`/subjects/${encodeURIComponent(slug)}.json`, { details: 'true', limit: 1 }),
      ol(`/subjects/${encodeURIComponent(slug)}.json`, { limit: PER, offset: (page - 1) * PER, ebooks: ebooks ? 'true' : undefined })
    ]);
  } catch (e) { if (ctx.alive()) ctx.mount(pageHTML(errorHTML(e))); return; }
  if (!ctx.alive()) return;
  const name = subjectLabel(slug, det.name);
  setTitle(name);
  if (!det.work_count) { ctx.mount(pageHTML(`<h1 class="page-title">${esc(name)}</h1>${emptyHTML(t('search.no_results'))}`)); return; }
  const total = ebooks ? (list.work_count || det.ebook_count || 0) : det.work_count;
  const docs = (list.works || []).map(normalizeSubjectWork);
  // Case-insensitive subject search (facet filters need the exact original capitalisation, which the subjects API does not give)
  const facetParam = 'subject';
  const side = (title, rows, mk) => rows && rows.length ? `<div class="side-sec"><h3>${esc(title)}</h3><div class="inline-links">${rows.slice(0, 18).map(r => `<a href="${mk(r)}">${esc(r.name)}</a>`).join('')}</div></div>` : '';
  const subjLink = r => '#/subjects/' + esc(String(r.key).replace('/subjects/', ''));
  const bands = [
    ['subj.popular', () => ol(`/subjects/${encodeURIComponent(slug)}.json`, { limit: 20 }).then(r => (r.works || []).map(normalizeSubjectWork))],
    ['subj.readable', () => ol(`/subjects/${encodeURIComponent(slug)}.json`, { limit: 20, ebooks: 'true' }).then(r => (r.works || []).map(normalizeSubjectWork))]
  ];
  if (!slug.includes(':')) bands.push(['subj.new', () => searchBooks({ q: `subject_key:${slug}`, sort: 'new', limit: 20 }).then(r => r.docs)]);
  ctx.mount(pageHTML(`
    <div class="breadcrumbs"><a href="#/subjects">${esc(t('subj.title'))}</a></div>
    <div class="subj-head"><h1>${esc(name)}</h1><a href="${href('/search', { [facetParam]: det.name })}">${esc(t('subj.works', { n: det.work_count }))}</a>${det.ebook_count ? `<span class="small muted">· ${esc(t('subj.ebooks', { n: det.ebook_count }))}</span>` : ''}</div>
    <div style="margin:12px 0 4px">${sbox('/search', '', t('search.short'), { [facetParam]: det.name })}</div>
    ${bands.map(([k]) => `<div class="band section"><div class="section__head"><h3 class="section__title">${esc(t(k))}</h3></div>${carouselHTML()}</div>`).join('')}
    <div class="subj-layout">
      <div>${historyChart(det.publishing_history)}
        ${side(t('subj.related'), det.subjects, subjLink)}${side(t('subj.places'), det.places, subjLink)}${side(t('subj.people'), det.people, subjLink)}${side(t('subj.times'), det.times, subjLink)}</div>
      <div>${det.authors && det.authors.length ? `<div class="side-sec" style="margin-top:0"><h3>${esc(t('subj.authors'))}</h3><ul class="side-list">${det.authors.slice(0, 12).map(r => `<li><a href="#/authors/${esc(workId(r.key))}">${esc(r.name)}</a><span>${fmtNum(r.count)}</span></li>`).join('')}</ul></div>` : ''}
        ${det.publishers && det.publishers.length ? `<div class="side-sec"><h3>${esc(t('subj.publishers'))}</h3><ul class="side-list">${det.publishers.slice(0, 10).map(r => `<li><a href="${href('/search', { [facetParam]: det.name, publisher_facet: r.name })}">${esc(r.name)}</a><span>${fmtNum(r.count)}</span></li>`).join('')}</ul></div>` : ''}</div>
    </div>
    <section class="section" id="all-works">
      <div class="section__head"><h2 class="section__title">${esc(t('subj.all'))}</h2>
        <a class="pill" href="${href('/subjects/' + slug, { ebooks: ebooks ? null : 1 })}" aria-pressed="${ebooks}"><span class="switch"></span>${esc(t('search.readable_only'))}</a></div>
      <div class="rcount">${esc(t('search.results', { from: total ? (page - 1) * PER + 1 : 0, to: Math.min(page * PER, total), total }))}</div>
      ${docs.length ? `<div class="book-grid">${docs.map(gridCard).join('')}</div>` : emptyHTML(t('search.no_results'))}
      ${pagerHTML(page, Math.min(Math.ceil(total / PER), 400), n => href('/subjects/' + slug, { ebooks: ebooks ? 1 : null, page: n }))}
    </section>`));
  $$('.band .carousel').forEach((c, i) => fillCarousel(c, bands[i][1]));
  if (page > 1 || ebooks) setTimeout(() => { const el = $('#all-works'); if (el) el.scrollIntoView(); }, 30);
};
function historyChart(hist) {
  if (!hist || !hist.length) return '';
  const byDec = new Map();
  hist.forEach(([y, n]) => { if (y >= 1800 && y <= new Date().getFullYear()) { const d = Math.floor(y / 10) * 10; byDec.set(d, (byDec.get(d) || 0) + n); } });
  const decs = [...byDec].sort((a, b) => a[0] - b[0]);
  if (decs.length < 2) return '';
  const max = Math.max(...decs.map(d => d[1]));
  const W = 460, H = 150, bw = W / decs.length;
  const bars = decs.map(([d, n], i) => { const h = Math.max(1, n / max * (H - 22)); return `<rect x="${(i * bw + 1).toFixed(1)}" y="${(H - 16 - h).toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="1"><title>${d}s: ${fmtNum(n)}</title></rect>`; }).join('');
  return `<div class="side-sec" style="margin-top:0"><h3>${esc(t('subj.history'))}</h3>
    <svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(t('subj.history_d'))}">${bars}
    <text x="0" y="${H - 2}">${decs[0][0]}</text><text x="${W}" y="${H - 2}" text-anchor="end">${decs[decs.length - 1][0]}</text></svg>
    <p class="small muted" style="margin:4px 0 0">${esc(t('subj.history_d'))}</p></div>`;
}

/* ================= TRENDING ================= */
Views.trending = async ctx => {
  const periods = ['now', 'daily', 'weekly', 'monthly', 'yearly', 'forever'];
  const period = periods.includes(ctx.params.period) ? ctx.params.period : 'daily';
  setTitle(t('trend.title'));
  const head = `<h1 class="page-title">${esc(t('trend.title'))}: ${esc(t('trend.' + period))}</h1><p>${esc(t('trend.lede'))}</p>
    <nav class="tabs">${periods.map(p => `<a class="${p === period ? 'is-active' : ''}" href="#/trending/${p}">${esc(t('trend.' + p))}</a>`).join('')}</nav>`;
  ctx.mount(pageHTML(head + loadingHTML()));
  let r;
  try { r = await ol(`/trending/${period}.json`, { limit: 40 }); }
  catch (e) { if (ctx.alive()) ctx.mount(pageHTML(head + errorHTML(e))); return; }
  if (!ctx.alive()) return;
  const works = r.works || [];
  const logged = w => {
    const n = w.trending_score_hourly_sum ?? w.readinglog_count ?? w.logged_count ?? w.count;
    return typeof n === 'number' ? `<div class="sri__extra">${esc(t('trend.logged', { n: Math.round(n), period: t('trend.' + period) }))}</div>` : '';
  };
  ctx.mount(pageHTML(head + (works.length ? works.map(w => resultRow(w, { extra: logged(w) })).join('') : emptyHTML(t('search.no_results')))));
};

/* ================= LIBRARY EXPLORER ================= */
Views.explore = async ctx => {
  setTitle(t('exp.title'));
  const classes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];
  ctx.mount(pageHTML(`<h1 class="page-title">${esc(t('exp.title'))}</h1><p class="lede">${esc(t('exp.lede'))}</p>
    <div class="ddc-nav">${classes.map(n => `<button type="button" class="chip" data-scroll="ddc-${n}">${n}00 · ${esc(t('ddc.' + n))}</button>`).join('')}</div>
    ${classes.map(n => `<section class="shelf-band band" id="ddc-${n}"><div class="section__head"><h2><code>${n}00</code>${esc(t('ddc.' + n))}</h2>
      <a class="see-all" href="${href('/search', { ddc: n, sort: 'readinglog' })}">${esc(t('exp.browse_all'))}${icon.right}</a></div><div class="wood">${carouselHTML()}</div></section>`).join('')}`));
  classes.forEach(n => fillCarousel($(`#ddc-${n} .carousel`), () => searchBooks({ q: `ddc:${n}*`, sort: 'readinglog', limit: 20 }).then(r => r.docs)));
};

/* ================= RANDOM ================= */
Views.random = async ctx => {
  ctx.mount(pageHTML(loadingHTML()));
  try {
    const page = 1 + Math.floor(Math.random() * 2000);
    const r = await searchBooks({ q: 'has_fulltext:true', sort: 'readinglog', limit: 1, page });
    if (!ctx.alive()) return;
    const d = r.docs && r.docs[0];
    if (d) location.replace('#/works/' + workId(d.key)); else ctx.mount(pageHTML(emptyHTML(t('search.no_results'))));
  } catch (e) { if (ctx.alive()) ctx.mount(pageHTML(errorHTML(e))); }
};

/* ================= READER ================= */
Views.read = async ctx => {
  const ia = ctx.params.ia;
  const w = /^OL\d+W$/.test(ctx.query.get('w') || '') ? ctx.query.get('w') : null;
  const q = ctx.query.get('q') || '';
  if (!/^[\w.-]{1,100}$/.test(ia)) { Views.notFound(ctx); return; }
  const title = (w && META.get(w) && META.get(w).title) || ia;
  setTitle(title);
  const reading = w && App.lib && App.lib.shelves[w] && App.lib.shelves[w].shelf === 'reading';
  ctx.mount(pageHTML(`<div class="reader">
    <div class="reader__bar">
      <h1 id="reader-title">${esc(title)}</h1>
      ${w ? `<a class="btn" href="#/works/${w}">← ${esc(t('reader.back'))}</a>` : ''}
      ${w && !reading ? `<button type="button" class="btn" data-shelf-quick="${w}">${icon.bookmark}${esc(t('reader.mark'))}</button>` : ''}
      <a class="btn" href="https://archive.org/details/${encodeURIComponent(ia)}${q ? '?q=' + encodeURIComponent(q) : ''}" target="_blank" rel="noopener">${esc(t('reader.open_ia'))}${icon.ext}</a>
    </div>
    <iframe src="https://archive.org/embed/${encodeURIComponent(ia)}" title="${esc(title)}" allowfullscreen allow="fullscreen"></iframe>
    <p class="small muted" style="margin:8px 0 0">${esc(t('reader.note'))}</p></div>`));
  if (w && !META.get(w)) ol(`/works/${w}.json`).then(x => { if (ctx.alive() && x.title) { $('#reader-title').textContent = x.title; setTitle(x.title); } }).catch(() => {});
};

/* ================= KITAPHANA READER LISTS ================= */
function listCard(l) {
  const covers = l.covers.slice(0, 4);
  while (covers.length < 4) covers.push(null);
  return `<a class="list-card" href="#/lists/${esc(l.id)}">
    <div class="list-card__covers">${covers.map(c => c ? coverHTML({ cover: c, title: '', size: 'S' }) : '<div class="cover"></div>').join('')}</div>
    <div><b>${esc(l.name)}</b><div class="small muted">${esc(t('lists.by', { name: l.owner }))}</div>
    <div class="small" style="margin-top:6px">${esc(t('lists.items', { n: l.count }))}</div>
    ${l.description ? `<div class="small muted" style="margin-top:6px;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden">${esc(l.description)}</div>` : ''}</div></a>`;
}
function listForm(l = {}) {
  return `<form class="form" method="dialog" id="list-form">
    <div class="field"><label for="lf-name">${esc(t('lists.name'))}</label><input class="input" id="lf-name" name="name" maxlength="100" required value="${esc(l.name || '')}"></div>
    <div class="field"><label for="lf-desc">${esc(t('lists.description'))}</label><textarea class="textarea" id="lf-desc" name="description" maxlength="1000">${esc(l.description || '')}</textarea></div>
    <div class="dialog-actions"><button type="button" class="btn" data-close>${esc(t('misc.cancel'))}</button><button class="btn btn--primary" type="submit">${esc(t('misc.save'))}</button></div></form>`;
}
function createListDialog() {
  return new Promise(resolve => {
    const d = openDialog(`<h2>${esc(t('lists.create'))}</h2>${listForm()}`);
    $('[data-close]', d).onclick = () => d.close();
    d.addEventListener('close', () => resolve(null));
    $('#list-form', d).addEventListener('submit', async e => {
      e.preventDefault();
      try { const r = await api('POST', '/lists', { name: e.target.name.value, description: e.target.description.value }); toast(t('lists.created')); resolve(r.list); d.close(); }
      catch (err) { toast(errMsg(err)); }
    });
  });
}
Views.lists = async ctx => {
  setTitle(t('lists.title'));
  const head = `<div class="section__head"><h1 class="page-title">${esc(t('lists.title'))}</h1>${App.user ? `<button type="button" class="btn btn--primary" id="new-list">${esc(t('lists.create'))}</button>` : ''}</div>
    <p class="lede">${esc(t('lists.lede'))}</p>
    <div class="box" style="margin:14px 0 20px"><div class="overline">${esc(t('olists.heading'))}</div><p class="small">${esc(t('olists.lede'))}</p>${sbox('/search/lists', '', t('search.placeholder'))}</div>`;
  if (!App.server) { ctx.mount(pageHTML(head + `<div class="notice">${esc(t('auth.offline'))}</div>`)); return; }
  ctx.mount(pageHTML(head + loadingHTML()));
  let r;
  try { r = await api('GET', '/lists'); } catch (e) { if (ctx.alive()) ctx.mount(pageHTML(head + errorHTML(e))); return; }
  if (!ctx.alive()) return;
  ctx.mount(pageHTML(head + `<h2 class="section__title" style="margin-bottom:12px">${esc(t('lists.ours'))}</h2>` + (r.lists.length ? `<div class="list-cards">${r.lists.map(listCard).join('')}</div>`
    : emptyHTML(t('lists.empty'), App.user ? '' : `<a class="btn btn--primary" href="#/signup">${esc(t('auth.signup'))}</a>`))));
  const nb = $('#new-list');
  if (nb) nb.onclick = async () => { const l = await createListDialog(); if (l) go('/lists/' + l.id); };
};
Views.list = async ctx => {
  const id = ctx.params.id;
  if (!App.server) { ctx.mount(pageHTML(`<div class="notice">${esc(t('auth.offline'))}</div>`)); return; }
  ctx.mount(pageHTML(loadingHTML()));
  let l;
  try { l = (await api('GET', '/lists/' + encodeURIComponent(id))).list; }
  catch (e) { if (ctx.alive()) ctx.mount(pageHTML(e.code === 'not_found' ? emptyHTML(t('lists.not_found')) : errorHTML(e))); return; }
  if (!ctx.alive()) return;
  setTitle(l.name);
  const mine = App.user && App.user.id === l.ownerId;
  ctx.mount(pageHTML(`<div class="breadcrumbs"><a href="#/lists">${esc(t('lists.title'))}</a></div>
    <div class="section__head"><div><h1 class="page-title" style="margin-bottom:4px">${esc(l.name)}</h1>
      <div class="muted">${esc(t('lists.by', { name: l.owner }))} · ${esc(t('lists.items', { n: l.count }))} · ${esc(t('lists.updated', { date: fmtDate(l.updated) }))}</div></div>
      ${mine ? `<div style="display:flex;gap:8px"><button type="button" class="btn" id="edit-list">${esc(t('lists.edit'))}</button><button type="button" class="btn btn--danger" id="del-list">${esc(t('lists.delete'))}</button></div>` : ''}</div>
    ${l.description ? `<p class="lede" style="white-space:pre-line">${esc(l.description)}</p>` : ''}
    <div class="section">${l.items.length ? `<div class="book-grid">${l.items.map(it => {
      const card = gridCard(metaDoc(it.work, it.meta));
      return mine ? card.replace(/<\/div>\s*$/, `<button type="button" class="btn btn--sm btn--ghost btn--danger" data-list-remove="${esc(it.work)}">${esc(t('lists.remove_item'))}</button></div>`) : card;
    }).join('')}</div>` : emptyHTML(t('lists.no_books'))}</div>`));
  if (!mine) return;
  $('#del-list').onclick = async () => {
    if (!(await confirmDialog(t('lists.delete_confirm', { name: l.name })))) return;
    try { await api('DELETE', '/lists/' + id); await refreshLibrary(); toast(t('lists.deleted')); go('/mybooks/lists'); } catch (e) { toast(errMsg(e)); }
  };
  $('#edit-list').onclick = () => {
    const d = openDialog(`<h2>${esc(t('lists.edit'))}</h2>${listForm(l)}`);
    $('[data-close]', d).onclick = () => d.close();
    $('#list-form', d).addEventListener('submit', async e => {
      e.preventDefault();
      try { await api('PATCH', '/lists/' + id, { name: e.target.name.value, description: e.target.description.value }); d.close(); rerender(); }
      catch (err) { toast(errMsg(err)); }
    });
  };
  $$('[data-list-remove]').forEach(b => b.onclick = async () => {
    try { await api('DELETE', `/lists/${id}/items/${b.dataset.listRemove}`); rerender(); } catch (e) { toast(errMsg(e)); }
  });
};

/* ================= ADVANCED SEARCH ================= */
Views.advanced = async ctx => {
  setTitle(t('adv.title'));
  const qp = ctx.query;
  const f = (name, key, type = 'text', extra = '') => `<div class="field"><label for="adv-${name}">${esc(t(key))}</label><input class="input" id="adv-${name}" name="${name}" type="${type}" value="${esc(qp.get(name) || '')}" ${extra}></div>`;
  ctx.mount(pageHTML(`<h1 class="page-title">${esc(t('adv.title'))}</h1>${searchTabs('advanced', '')}
    <form class="form" id="adv-form" style="max-width:720px">
      <p class="muted" style="margin:0">${esc(t('adv.lede'))}</p>
      ${f('q', 'adv.q')}
      <div class="form-row">${f('title', 'adv.title_f')}${f('author', 'adv.author')}</div>
      <div class="form-row">${f('subject', 'adv.subject')}${f('publisher', 'adv.publisher')}</div>
      <div class="form-row">${f('isbn', 'adv.isbn', 'text', 'inputmode="numeric"')}
        <div class="field"><label for="adv-language">${esc(t('adv.language'))}</label><select class="select" id="adv-language" name="language"><option value="">${esc(t('adv.any_lang'))}</option>
        ${COMMON_LANGS.map(c => [c, langName(c)]).sort((a, b) => a[1].localeCompare(b[1], locale())).map(([c, n]) => `<option value="${c}">${esc(n)}</option>`).join('')}</select></div></div>
      <div class="form-row">${f('from', 'adv.from', 'number', 'min="0" max="2100"')}${f('to', 'adv.to', 'number', 'min="0" max="2100"')}</div>
      <label class="toggle"><input type="checkbox" name="mode" value="ebooks"> ${esc(t('adv.ebooks'))}</label>
      <div><button class="btn btn--primary btn--lg" type="submit">${icon.search}${esc(t('adv.submit'))}</button></div>
    </form>`));
  $('#adv-form').addEventListener('submit', e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    const params = {};
    ['q', 'title', 'author', 'subject', 'publisher', 'isbn', 'language', 'from', 'to', 'mode'].forEach(k => { const v = (data[k] || '').trim(); if (v) params[k] = v; });
    if (!Object.keys(params).filter(k => k !== 'mode').length) { toast(t('adv.empty')); return; }
    location.hash = href('/search', params);
  });
};

/* ================= MY BOOKS ================= */
function shelfCounts() {
  const c = { want: 0, reading: 0, read: 0, stopped: 0 };
  Object.values(App.lib.shelves).forEach(s => { c[s.shelf]++; });
  return c;
}
function readIn(year) { return Object.values(App.lib.shelves).filter(s => s.shelf === 'read' && s.finished && new Date(s.finished).getFullYear() === year); }
function goalHTML() {
  const year = new Date().getFullYear();
  const target = App.lib.goals[year] || 0;
  const done = readIn(year).length;
  const pct = target ? Math.min(1, done / target) : 0;
  const C = 2 * Math.PI * 40;
  return `<div class="box"><div class="overline">${esc(t('mb.goal_title', { year }))}</div>
    <div class="goal">
      ${target ? `<svg class="goal__ring" viewBox="0 0 100 100" role="img" aria-label="${esc(t('mb.goal_progress', { n: done, t: target }))}"><circle class="track" cx="50" cy="50" r="40"/><circle class="val" cx="50" cy="50" r="40" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${(C * (1 - pct)).toFixed(1)}"/><text x="50" y="50">${Math.round(pct * 100)}%</text></svg>` : ''}
      <div style="flex:1;min-width:220px">
        <p style="margin:0 0 10px">${target ? `<b>${esc(t('mb.goal_progress', { n: done, t: target }))}</b>${done >= target ? ' — ' + esc(t('mb.goal_done')) : ''}` : esc(t('mb.goal_none'))}</p>
        <form id="goal-form" style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">
          <div class="field"><label for="goal-n">${esc(t('mb.goal_label', { year }))}</label><input class="input" id="goal-n" name="target" type="number" min="0" max="10000" value="${target || ''}" style="width:140px"></div>
          <button class="btn btn--primary" type="submit" style="height:36px">${esc(t('mb.goal_save'))}</button></form>
      </div></div></div>`;
}
function shelfRow(id, entry) {
  const m = entry.meta || {};
  const doc = metaDoc(id, m);
  remember(doc);
  const r = App.lib.ratings[id];
  const when = entry.shelf === 'read' && entry.finished ? t('mb.finished', { date: fmtDate(entry.finished) }) : t('mb.added', { date: fmtDate(entry.added) });
  return `<article class="sri">
    <div class="sri__cover">${docCover(doc)}${previewLink(doc)}</div>
    <div class="sri__main"><h3 class="sri__title"><a href="#/works/${id}">${esc(m.title)}</a></h3>
      <div class="sri__by">${esc((m.authors || []).join(', ') || t('book.unknown_author'))}</div>
      <div class="sri__stats">${m.year ? `<span>${esc(t('book.first_published', { y: m.year }))}</span><span class="dot"></span>` : ''}<span>${esc(when)}</span>
      ${r ? `<span class="dot"></span>${starsHTML(r.value, 1, { withCount: false })}` : ''}</div></div>
    <div class="actions">${ctaHTML(doc, { compact: true })}${shelfHTML(id)}</div></article>`;
}
function exportCSV() {
  const rows = [['Work ID', 'Title', 'Authors', 'First published', 'Shelf', 'Date added', 'Date finished', 'My rating', 'My note']];
  Object.entries(App.lib.shelves).forEach(([id, s]) => rows.push([id, s.meta.title, (s.meta.authors || []).join('; '), s.meta.year || '', t('shelf.' + s.shelf),
    (s.added || '').slice(0, 10), (s.finished || '').slice(0, 10), App.lib.ratings[id] ? App.lib.ratings[id].value : '', (App.lib.notes[id] || {}).text || '']));
  const csv = '﻿' + rows.map(r => r.map(v => `"${String(v).replace(/"/g, '""')}"`).join(',')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `kitaphana-reading-log-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
Views.mybooks = async ctx => {
  if (!App.user) { needLogin(ctx, t('mb.title')); return; }
  const sub = ctx.params.sub || '';
  try { await refreshLibrary(); } catch (e) { ctx.mount(pageHTML(errorHTML(e))); return; }
  if (!ctx.alive()) return;
  const counts = shelfCounts();
  const navItem = (key, labelText, count) => `<a href="#/mybooks${key ? '/' + key : ''}" class="${sub === key ? 'is-active' : ''}">${esc(labelText)}${count !== undefined ? `<span>${fmtNum(count)}</span>` : ''}</a>`;
  const nav = `<nav class="mb-nav" aria-label="${esc(t('mb.title'))}">
    <h2>${esc(t('mb.title'))}</h2>${navItem('', t('mb.overview'))}
    <h2>${esc(t('mb.reading_log'))}</h2>${SHELF_KEYS.map(k => navItem(k, t('shelf.' + k), counts[k])).join('')}
    <h2>${esc(t('mb.more'))}</h2>${navItem('lists', t('mb.lists'), App.lib.lists.length)}${navItem('ratings', t('mb.ratings'), Object.keys(App.lib.ratings).length)}
    ${navItem('notes', t('mb.notes'), Object.keys(App.lib.notes).length)}${navItem('stats', t('mb.stats'))}${navItem('export', t('mb.import_export'))}</nav>`;
  let body = '', title = t('mb.title');
  const entries = Object.entries(App.lib.shelves);
  const sorted = k => entries.filter(([, e]) => e.shelf === k).sort((a, b) => b[1].updated.localeCompare(a[1].updated));

  if (!sub) {
    body = `<h1 class="page-title">${esc(t('mb.hello', { name: App.user.name }))}</h1>${goalHTML()}
      ${SHELF_KEYS.map(k => {
        const items = sorted(k);
        return `<div class="band section"><div class="section__head"><h3 class="section__title"><a href="#/mybooks/${k}">${esc(t('shelf.' + k))}</a> <span class="small muted">(${fmtNum(items.length)})</span></h3>${items.length ? `<a class="see-all" href="#/mybooks/${k}">${esc(t('home.see_all'))}${icon.right}</a>` : ''}</div>
          ${items.length ? `<div class="carousel"><div class="carousel__track">${items.slice(0, 20).map(([id, e]) => carouselItem(metaDoc(id, e.meta))).join('')}</div></div>` : `<p class="muted">${esc(t('mb.empty_shelf'))}</p>`}</div>`;
      }).join('')}`;
  } else if (SHELF_KEYS.includes(sub)) {
    title = t('shelf.' + sub);
    const items = sorted(sub);
    body = `<h1 class="page-title">${esc(title)}</h1><div class="rcount">${esc(t('lists.items', { n: items.length }))}</div>
      ${items.length ? items.map(([id, e]) => shelfRow(id, e)).join('') : emptyHTML(t('mb.empty_shelf'), `<a class="btn btn--primary" href="#/search">${esc(t('search.go'))}</a>`)}`;
  } else if (sub === 'lists') {
    title = t('mb.lists');
    body = `<div class="section__head"><h1 class="page-title">${esc(title)}</h1><button type="button" class="btn btn--primary" id="new-list">${esc(t('lists.create'))}</button></div>
      ${App.lib.lists.length ? `<div class="list-cards">${App.lib.lists.map(listCard).join('')}</div>` : emptyHTML(t('lists.empty'))}`;
  } else if (sub === 'ratings') {
    title = t('mb.ratings');
    const rs = Object.entries(App.lib.ratings).sort((a, b) => b[1].at.localeCompare(a[1].at));
    body = `<h1 class="page-title">${esc(title)}</h1>${rs.length ? rs.map(([id, r]) => `<article class="sri"><div class="sri__cover">${coverHTML({ cover: r.meta.cover, ia: r.meta.ia, title: r.meta.title, link: '#/works/' + id })}</div>
      <div class="sri__main"><h3 class="sri__title"><a href="#/works/${id}">${esc(r.meta.title)}</a></h3><div class="sri__by">${esc((r.meta.authors || []).join(', '))}</div><div class="small muted">${esc(fmtDate(r.at))}</div></div>
      <div class="actions">${rateHTML(id)}</div></article>`).join('') : emptyHTML(t('mb.empty_ratings'))}`;
  } else if (sub === 'notes') {
    title = t('mb.notes');
    const ns = Object.entries(App.lib.notes).sort((a, b) => b[1].at.localeCompare(a[1].at));
    body = `<h1 class="page-title">${esc(title)}</h1>${ns.length ? ns.map(([id, n]) => `<article class="sri" style="grid-template-columns:76px 1fr"><div class="sri__cover">${coverHTML({ cover: n.meta.cover, ia: n.meta.ia, title: n.meta.title, link: '#/works/' + id })}</div>
      <div class="sri__main"><h3 class="sri__title"><a href="#/works/${id}">${esc(n.meta.title)}</a></h3><div class="small muted">${esc(fmtDate(n.at))}</div><p style="white-space:pre-line;margin:8px 0 0">${esc(n.text)}</p></div></article>`).join('') : emptyHTML(t('mb.empty_notes'))}`;
  } else if (sub === 'stats') {
    title = t('mb.stats');
    const year = new Date().getFullYear();
    const rated = Object.values(App.lib.ratings);
    const avg = rated.length ? rated.reduce((s, r) => s + r.value, 0) / rated.length : 0;
    const months = Array(12).fill(0);
    readIn(year).forEach(s => months[new Date(s.finished).getMonth()]++);
    const mmax = Math.max(1, ...months);
    const authors = new Map();
    Object.values(App.lib.shelves).filter(s => s.shelf === 'read').forEach(s => (s.meta.authors || []).slice(0, 1).forEach(a => authors.set(a, (authors.get(a) || 0) + 1)));
    const top = [...authors].sort((a, b) => b[1] - a[1]).slice(0, 8);
    body = `<h1 class="page-title">${esc(title)}</h1>
      <div class="kpi-row">${[[entries.length, 'mb.stat_total'], [readIn(year).length, 'mb.stat_year'], [avg ? Math.round(avg * 10) / 10 : '—', 'mb.stat_avg'], [rated.length, 'mb.stat_rated']]
        .map(([v, k]) => `<div class="box kpi"><b>${typeof v === 'number' ? fmtNum(v) : v}</b><span>${esc(t(k, { year }))}</span></div>`).join('')}</div>
      <div class="box"><div class="overline">${esc(t('mb.by_month', { year }))}</div>
        <svg class="chart" viewBox="0 0 360 150" role="img" aria-label="${esc(t('mb.by_month', { year }))}">${months.map((n, i) => {
          const h = n / mmax * 110; return `<rect x="${i * 30 + 4}" y="${126 - h}" width="22" height="${Math.max(h, 1)}" rx="2"><title>${esc(monthName(i))}: ${n}</title></rect><text x="${i * 30 + 15}" y="144" text-anchor="middle">${esc(monthName(i))}</text>${n ? `<text x="${i * 30 + 15}" y="${120 - h}" text-anchor="middle">${n}</text>` : ''}`; }).join('')}</svg></div>
      <div class="box section"><div class="overline">${esc(t('mb.top_authors'))}</div>
        ${top.length ? `<ul class="side-list">${top.map(([a, n]) => `<li><a href="${href('/search', { author: a })}">${esc(a)}</a><span>${fmtNum(n)}</span></li>`).join('')}</ul>` : `<p class="muted" style="margin:0">—</p>`}</div>`;
  } else if (sub === 'export') {
    title = t('mb.import_export');
    body = `<h1 class="page-title">${esc(title)}</h1><div class="box"><p>${esc(t('mb.export_d'))}</p>
      <button type="button" class="btn btn--primary btn--lg" id="export-csv" ${entries.length ? '' : 'disabled'}>${esc(t('mb.export'))}</button></div>`;
  } else { go('/mybooks'); return; }

  setTitle(title);
  ctx.mount(pageHTML(`<div class="mb">${nav}<div>${body}</div></div>`));
  const gf = $('#goal-form');
  if (gf) gf.addEventListener('submit', async e => {
    e.preventDefault();
    try { const r = await api('PUT', '/goal', { year: new Date().getFullYear(), target: parseInt(gf.target.value, 10) || 0 }); App.lib.goals = r.goals; toast(t('mb.goal_saved')); rerender(); }
    catch (err) { toast(errMsg(err)); }
  });
  const nb = $('#new-list');
  if (nb) nb.onclick = async () => { const l = await createListDialog(); if (l) { await refreshLibrary(); go('/lists/' + l.id); } };
  const ex = $('#export-csv');
  if (ex) ex.onclick = exportCSV;
  $$('.mb .carousel').forEach(c => wireScroller(c, '.carousel__track'));
};

/* ================= ACCOUNT ================= */
Views.account = async ctx => {
  if (!App.user) { needLogin(ctx, t('acc.title')); return; }
  setTitle(t('acc.title'));
  ctx.mount(pageHTML(`<div style="max-width:560px">
    <h1 class="page-title">${esc(t('acc.title'))}</h1><p class="muted">@${esc(App.user.username)} · ${esc(t('acc.member_since', { date: fmtDate(App.user.created) }))}</p>
    <form class="box form section" id="profile-form"><h2 class="section__title">${esc(t('acc.profile'))}</h2>
      <div class="field"><label for="pf-name">${esc(t('auth.name'))}</label><input class="input" id="pf-name" name="name" maxlength="60" required value="${esc(App.user.name)}"></div>
      <div class="field"><label for="pf-lang">${esc(t('lang.label'))}</label><select class="select" id="pf-lang" name="lang">${LANGS.map(l => `<option value="${l}"${l === App.user.lang ? ' selected' : ''}>${esc(I18N[l]['lang.name'])}</option>`).join('')}</select><small>${esc(t('acc.lang_hint'))}</small></div>
      <div><button class="btn btn--primary" type="submit">${esc(t('acc.save'))}</button></div></form>
    <form class="box form section" id="pw-form"><h2 class="section__title">${esc(t('acc.change_password'))}</h2>
      <div class="field"><label for="pw-cur">${esc(t('acc.current'))}</label><input class="input" id="pw-cur" name="current" type="password" autocomplete="current-password" required></div>
      <div class="field"><label for="pw-new">${esc(t('acc.new'))}</label><input class="input" id="pw-new" name="next" type="password" autocomplete="new-password" minlength="8" required><small>${esc(t('auth.password_hint'))}</small></div>
      <div><button class="btn btn--primary" type="submit">${esc(t('acc.change_password'))}</button></div></form></div>`));
  $('#profile-form').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const r = await api('PATCH', '/me', { name: e.target.name.value, lang: e.target.lang.value });
      App.user = r.user; toast(t('acc.saved'));
      if (r.user.lang !== App.lang) setLang(r.user.lang);
      renderChrome(); rerender();
    } catch (err) { toast(errMsg(err)); }
  });
  $('#pw-form').addEventListener('submit', async e => {
    e.preventDefault();
    try { await api('POST', '/password', { current: e.target.current.value, next: e.target.next.value }); e.target.reset(); toast(t('acc.password_changed')); }
    catch (err) { toast(errMsg(err)); }
  });
};

/* ================= LOGIN / SIGNUP ================= */
function safeNext(q) { const n = q.get('next') || ''; return /^#\/(?!login|signup)/.test(n) ? n : '#/mybooks'; }
function authPage(ctx, mode) {
  const isLogin = mode === 'login';
  setTitle(t(isLogin ? 'auth.login' : 'auth.signup'));
  if (App.user) { location.replace(safeNext(ctx.query)); return; }
  const next = ctx.query.get('next') || '';
  ctx.mount(pageHTML(`<div class="auth-card">
    <h1 class="page-title">${esc(t(isLogin ? 'auth.login_title' : 'auth.signup_title'))}</h1>
    ${isLogin ? '' : `<p class="muted">${esc(t('auth.signup_lede'))}</p>`}
    ${App.server ? '' : `<div class="notice" style="margin-bottom:14px">${esc(t('auth.offline'))}</div>`}
    <div class="notice notice--error hidden" id="auth-err" role="alert" style="margin-bottom:14px"></div>
    <form class="form" id="auth-form" novalidate>
      <div class="field"><label for="au-user">${esc(t('auth.username'))}</label><input class="input" id="au-user" name="username" autocomplete="username" required maxlength="30" autocapitalize="none" spellcheck="false">${isLogin ? '' : `<small>${esc(t('auth.username_hint'))}</small>`}</div>
      ${isLogin ? '' : `<div class="field"><label for="au-name">${esc(t('auth.name'))}</label><input class="input" id="au-name" name="name" autocomplete="name" maxlength="60"></div>`}
      <div class="field"><label for="au-pass">${esc(t('auth.password'))}</label><input class="input" id="au-pass" name="password" type="password" autocomplete="${isLogin ? 'current-password' : 'new-password'}" required>${isLogin ? '' : `<small>${esc(t('auth.password_hint'))}</small>`}</div>
      <button class="btn btn--primary btn--lg btn--block" type="submit" ${App.server ? '' : 'disabled'}>${esc(t(isLogin ? 'auth.login' : 'auth.signup'))}</button>
    </form>
    <p class="small" style="margin:16px 0 0">${esc(t(isLogin ? 'auth.no_account' : 'auth.have_account'))} <a href="${href(isLogin ? '/signup' : '/login', { next })}">${esc(t(isLogin ? 'auth.signup' : 'auth.login'))}</a></p>
  </div>`));
  $('#auth-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = e.target, err = $('#auth-err');
    const btn = $('button[type=submit]', f); btn.disabled = true;
    try {
      const body = { username: f.username.value.trim(), password: f.password.value };
      if (!isLogin) { body.name = f.name.value.trim(); body.lang = App.lang; }
      const r = await api('POST', isLogin ? '/login' : '/signup', body);
      App.user = r.user;
      App.lib = await api('GET', '/library');
      if (isLogin && r.user.lang && r.user.lang !== App.lang && !store.get('kp-lang-chosen', false)) setLang(r.user.lang, false);
      toast(t('auth.welcome', { name: r.user.name }));
      renderChrome();
      location.hash = safeNext(ctx.query);
    } catch (ex) { err.textContent = errMsg(ex); err.classList.remove('hidden'); btn.disabled = false; }
  });
}
Views.login = ctx => authPage(ctx, 'login');
Views.signup = ctx => authPage(ctx, 'signup');

/* ================= ABOUT ================= */
Views.about = async ctx => {
  setTitle(t('about.title'));
  ctx.mount(pageHTML(`<div style="max-width:820px">
    <div style="display:flex;gap:18px;align-items:center;margin-bottom:10px"><img src="img/logo.svg" alt="" width="64" height="64"><div><h1 class="page-title" style="margin:0">${esc(t('about.title'))}</h1><p class="lede" style="margin:0">${esc(t('f.text'))}</p></div></div>
    ${[1, 2, 3, 4, 5, 6].map(n => `<section class="wbox" id="q${n}"><h3>${esc(t('about.q' + n))}</h3><p style="margin:0 2px 8px">${esc(t('about.a' + n))}</p></section>`).join('')}
    <p class="small muted section">${esc(t('f.attribution'))}</p></div>`));
  const target = ctx.query.get('q');
  if (target && $('#' + target)) $('#' + target).scrollIntoView();
};

Views.notFound = async ctx => {
  setTitle(t('err.notfound'));
  ctx.mount(pageHTML(emptyHTML(t('err.notfound'), `<a class="btn btn--primary" href="#/">${esc(t('f.home'))}</a>`)));
};
