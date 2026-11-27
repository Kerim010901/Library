'use strict';
/* Reusable UI pieces. They return HTML strings; behaviour is wired by event delegation in app.js. */

const svg = (d, extra = '') => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${extra}>${d}</svg>`;
const icon = {
  search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  caret: svg('<path d="m6 9 6 6 6-6"/>', 'class="caret"'),
  left: svg('<path d="m15 18-6-6 6-6"/>'),
  right: svg('<path d="m9 18 6-6-6-6"/>'),
  ext: svg('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>', 'class="ext"'),
  menu: svg('<path d="M4 6h16M4 12h16M4 18h16"/>'),
  globe: svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/>'),
  bookmark: svg('<path d="M6 3h12v18l-6-4.5L6 21z"/>'),
  openbook: svg('<path d="M3 6c3-1.5 6-1.5 9 .5 3-2 6-2 9-.5v13c-3-1.5-6-1.5-9 .5-3-2-6-2-9-.5z"/><path d="M12 6.5V20"/>'),
  eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
  textsearch: svg('<path d="M4 6h10M4 11h7M4 16h5"/><circle cx="16.5" cy="15.5" r="3.5"/><path d="m21 20-2-2"/>'),
  note: svg('<path d="M14 3H6a1 1 0 0 0-1 1v16a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V8z"/><path d="M14 3v5h5"/>'),
  share: svg('<circle cx="18" cy="5" r="2.5"/><circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="19" r="2.5"/><path d="m8.2 10.8 7.6-4.4M8.2 13.2l7.6 4.4"/>'),
  list: svg('<path d="M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01"/>'),
  grid: svg('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>'),
  pencil: svg('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>'),
  building: svg('<path d="M3 21h18M5 21V10M9 21V10M15 21V10M19 21V10M2 10l10-6 10 6z"/>'),
  user: svg('<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'),
  empty: svg('<path d="M4 19V5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v14M4 19a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2M4 19a2 2 0 0 1 2-2h14"/>'),
  copy: svg('<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/>'),
  /* Larger line illustrations for the welcome cards */
  ill: {
    read: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="10" width="44" height="30" rx="2"/><path d="M20 48h16M28 40v8"/><path d="M14 18c4-2 8-2 12 1v14c-4-3-8-3-12-1zM38 18c-4-2-8-2-12 1v14c4-3 8-3 12-1z"/><rect x="48" y="34" width="10" height="16" rx="5"/><path d="M53 34v5"/></svg>',
    goal: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="8" y="12" width="48" height="44" rx="3"/><path d="M8 22h48M18 6v10M30 6v10M42 6v10M54 6v10"/><path d="m22 38 7 7 14-15"/></svg>',
    track: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="6" y="6" width="40" height="52" rx="2"/><path d="M6 24h40M6 42h40M12 10v12M17 12v10M22 10v12M30 13v9M14 28v12M20 30v10M26 28v12M34 28v12M12 46v10M18 46v10M26 47v9"/><path d="M50 8v48M58 8v48M50 18h8M50 30h8M50 42h8"/></svg>',
    explorer: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 56h56M8 56V18M56 56V18M8 18h48M8 34h48"/><path d="M13 34V22M18 34V24M23 34V21M30 34V25M36 34V22M43 34V24M49 34V21M13 56V40M19 56V38M26 56V41M33 56V38M41 56V40M48 56V38"/><circle cx="46" cy="10" r="5"/><path d="m50 14 5 5"/></svg>',
    inside: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 14c7-4 15-4 22 1v38c-7-5-15-5-22-1zM50 14c-7-4-15-4-22 1"/><path d="M12 24h10M12 30h10M12 36h8"/><circle cx="42" cy="36" r="10"/><path d="m49 43 9 9"/><path d="M38 36h8"/></svg>',
    lists: '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="10" y="6" width="40" height="52" rx="3"/><path d="M20 18h22M20 30h22M20 42h16"/><path d="m13 17 2 2 3-4M13 29l2 2 3-4M13 41l2 2 3-4"/><path d="M46 46l10-10 4 4-10 10h-4z"/></svg>'
  }
};

/* ---------- chrome: top bar, header, footer ---------- */
function renderTopbar() {
  $('#topbar').innerHTML = `<div class="wrap topbar">
    <span></span>
    <div class="dropdown">
      <button type="button" data-menu aria-haspopup="true" aria-expanded="false" aria-label="${esc(t('lang.label'))}">${esc(I18N[App.lang]['lang.name'])} (${App.lang}) ${icon.globe}▾</button>
      <div class="menu menu--right" style="min-width:170px">
        ${LANGS.map(l => `<button type="button" data-lang="${l}" lang="${l}" aria-current="${l === App.lang}">${esc(I18N[l]['lang.name'])}</button>`).join('')}
      </div>
    </div>
  </div>`;
  $('#skip').textContent = t('skip');
}
function renderHeader() {
  const { path, query } = parseHash();
  const qVal = path === '/search' ? (query.get('q') || '') : '';
  const initial = App.user ? esc((App.user.name || App.user.username).trim().charAt(0).toUpperCase()) : '';
  $('#header').innerHTML = `<div class="wrap header" id="hdr">
    <a class="brand" href="#/" aria-label="Kitaphana — ${esc(t('f.home'))}"><img src="img/logo.svg" alt="" width="36" height="36"><span class="brand__name">Kitaphana</span></a>
    <nav class="nav" aria-label="${esc(t('nav.menu'))}">
      <a class="nav__link" href="#/mybooks">${icon.bookmark}<span class="nav__label">${esc(t('nav.mybooks'))}</span></a>
      <div class="dropdown">
        <button type="button" class="nav__btn" data-menu aria-expanded="false" aria-haspopup="true">${icon.openbook}<span class="nav__label">${esc(t('nav.browse'))}</span>${icon.caret}</button>
        <div class="menu">
          <a href="#/subjects">${esc(t('nav.subjects'))}<small>${esc(t('nav.subjects_d'))}</small></a>
          <a href="#/trending/daily">${esc(t('nav.trending'))}<small>${esc(t('nav.trending_d'))}</small></a>
          <a href="#/explore">${esc(t('nav.explorer'))}<small>${esc(t('nav.explorer_d'))}</small></a>
          <a href="#/lists">${esc(t('nav.lists'))}<small>${esc(t('nav.lists_d'))}</small></a>
          <hr>
          <a href="#/random">${esc(t('nav.random'))}</a>
          <a href="#/advanced">${esc(t('nav.advanced'))}</a>
        </div>
      </div>
    </nav>
    <div class="hsearch">
      <form id="header-search" role="search" autocomplete="off">
        <input name="q" type="search" value="${esc(qVal)}" placeholder="${esc(t('search.short'))}" aria-label="${esc(t('search.placeholder'))}" aria-autocomplete="list" aria-controls="suggest">
        <button type="submit" aria-label="${esc(t('search.go'))}">${icon.search}</button>
      </form>
      <div class="suggest" id="suggest" role="listbox"></div>
    </div>
    <div class="auth">
      ${App.user ? `<div class="dropdown">
          <button type="button" class="nav__btn" data-menu aria-expanded="false" aria-haspopup="true"><span class="avatar" aria-hidden="true">${initial}</span><span class="nav__label">${esc(App.user.name)}</span>${icon.caret}</button>
          <div class="menu menu--right">
            <div class="menu__label">@${esc(App.user.username)}</div>
            <a href="#/mybooks">${esc(t('nav.mybooks'))}</a>
            <a href="#/mybooks/lists">${esc(t('mb.lists'))}</a>
            <a href="#/mybooks/stats">${esc(t('mb.stats'))}</a>
            <a href="#/account">${esc(t('auth.account'))}</a>
            <hr><button type="button" data-action="logout">${esc(t('auth.logout'))}</button>
          </div></div>`
        : `<a class="auth__login" href="${href('/login', { next: location.hash })}">${esc(t('auth.login'))}</a>
           <a class="btn btn--primary" href="#/signup">${esc(t('auth.signup'))}</a>`}
      <div class="dropdown">
        <button type="button" class="burger" data-menu aria-expanded="false" aria-haspopup="true" aria-label="${esc(t('nav.menu'))}">${icon.menu}</button>
        <div class="menu menu--right">
          <div class="menu__label">${esc(t('nav.browse'))}</div>
          <a href="#/subjects">${esc(t('nav.subjects'))}</a><a href="#/trending/daily">${esc(t('nav.trending'))}</a>
          <a href="#/explore">${esc(t('nav.explorer'))}</a><a href="#/lists">${esc(t('nav.lists'))}</a>
          <a href="#/random">${esc(t('nav.random'))}</a><a href="#/advanced">${esc(t('nav.advanced'))}</a>
          <hr><div class="menu__label">${esc(t('f.help'))}</div>
          <a href="#/search/inside">${esc(t('tab.inside'))}</a>
          <a href="#/about">${esc(t('nav.about'))}</a>
          <a href="https://openlibrary.org/developers/api" target="_blank" rel="noopener">${esc(t('f.api'))}</a>
        </div>
      </div>
    </div>
  </div>`;
}
function renderFooter() {
  const ul = items => `<ul>${items.map(([l, u, ext]) => `<li><a href="${u}"${ext ? ' target="_blank" rel="noopener"' : ''}>${esc(l)}</a></li>`).join('')}</ul>`;
  $('#footer').innerHTML = `<div class="wrap"><div class="footer">
    <div><h2>Kitaphana</h2>${ul([[t('nav.about'), '#/about'], [t('nav.lists'), '#/lists'], [t('nav.explorer'), '#/explore'], [t('nav.random'), '#/random'], [App.user ? t('auth.account') : t('auth.signup'), App.user ? '#/account' : '#/signup']])}</div>
    <div><h2>${esc(t('f.discover'))}</h2>${ul([[t('f.home'), '#/'], [t('f.books'), '#/search'], [t('f.authors'), '#/search/authors'], [t('nav.subjects'), '#/subjects'], [t('nav.trending'), '#/trending/daily'], [t('nav.advanced'), '#/advanced'], [t('f.top'), '#top']])}</div>
    <div><h2>${esc(t('f.data'))}</h2>${ul([[t('f.ol'), 'https://openlibrary.org', 1], [t('f.api'), 'https://openlibrary.org/developers/api', 1], [t('f.covers'), 'https://openlibrary.org/dev/docs/api/covers', 1], [t('f.ia'), 'https://archive.org', 1]])}</div>
    <div><h2>${esc(t('f.help'))}</h2>${ul([[t('nav.about'), '#/about'], [t('about.q3'), href('/about', { q: 'q3' })], [t('tab.inside'), '#/search/inside'], [t('nav.mybooks'), '#/mybooks']])}</div>
    <div><h2>${esc(t('f.lang'))}</h2><ul>${LANGS.map(l => `<li><a href="#" data-lang="${l}" lang="${l}">${esc(I18N[l]['lang.name'])}</a></li>`).join('')}</ul></div>
  </div>
  <div class="footer__bottom"><img src="img/logo.svg" alt="" width="28" height="28"><span>${esc(t('f.attribution'))}</span><span class="footer__ver">© ${new Date().getFullYear()} Kitaphana</span></div></div>`;
}

/* ---------- covers ---------- */
/* Book pictures, as on the source site:
   - while a picture loads, the cover shape shows an animated shimmer;
   - each book tries several picture sources in turn: its cover id → the cover of its main edition
     → the scanned front page of its Internet Archive copy;
   - the picture fades in when loaded; only if every source fails is a plain grey "blank cover"
     with the title and author shown. */
function coverSources({ cover, olid, ia, src, size = 'M' }) {
  const list = [];
  if (src) list.push(src);
  if (cover && cover > 0) list.push(coverUrl(cover, size));
  if (olid && /^OL\d+M$/.test(olid)) list.push(`${coverBase()}/b/olid/${olid}-${size}.jpg${App.server ? '' : '?default=false'}`);
  if (ia && /^[\w.-]{1,100}$/.test(ia)) list.push(iaThumb(ia));
  return [...new Set(list)];
}
function coverHTML({ cover, olid, ia, src, title, author = '', link, size = 'M' }) {
  const t0 = title || t('book.untitled');
  const list = coverSources({ cover, olid, ia, src, size });
  const img = list.length ? `<img src="${esc(list[0])}" data-next="${esc(list.slice(1).join(' '))}" alt="${esc(t0)}" loading="${size === 'L' ? 'eager' : 'lazy'}" decoding="async" onload="kpCoverLoad(this)" onerror="kpCoverError(this)">` : '';
  const cls = 'cover ' + (list.length ? 'is-loading' : 'is-blank');
  const inner = `<span class="cover__blank" aria-hidden="${list.length ? 'true' : 'false'}"><b>${esc(t0)}</b><span>${esc(author)}</span></span>${img}`;
  return link ? `<a class="${cls}" href="${link}" title="${esc(t0)}${author ? ' — ' + esc(author) : ''}">${inner}</a>` : `<div class="${cls}">${inner}</div>`;
}
window.kpCoverLoad = img => {
  // Very small images are "no cover" placeholders from the source; treat them as missing.
  if (img.naturalWidth && img.naturalWidth < 20) return window.kpCoverError(img);
  img.classList.add('is-loaded');
  img.parentElement.classList.remove('is-loading');
};
window.kpCoverError = img => {
  const next = (img.dataset.next || '').split(' ').filter(Boolean);
  if (next.length) { img.dataset.next = next.slice(1).join(' '); img.src = next[0]; return; }
  const box = img.parentElement;
  img.remove();
  box.classList.remove('is-loading'); box.classList.add('is-blank');
  const blank = box.querySelector('.cover__blank'); if (blank) blank.setAttribute('aria-hidden', 'false');
};
function docCover(doc, size = 'M') {
  const { ia } = access(doc);
  return coverHTML({ cover: doc.cover_i, olid: doc.cover_edition_key, ia, title: doc.title, author: (doc.author_name || [])[0], link: `#/works/${workId(doc.key)}`, size });
}

/* ---------- small text helpers ---------- */
function joinAnd(parts) {
  if (parts.length <= 1) return parts.join('');
  return parts.slice(0, -1).join(', ') + ' ' + esc(t('misc.and')) + ' ' + parts[parts.length - 1];
}
function authorsLinks(names = [], keys = [], max = 4) {
  if (!names.length) return esc(t('book.unknown_author'));
  const out = names.slice(0, max).map((n, i) => keys[i] ? `<a href="#/authors/${esc(workId(keys[i]))}">${esc(n)}</a>` : esc(n));
  return joinAnd(out) + (names.length > max ? ' …' : '');
}
function byLine(inner) { const by = t('book.by'); return by ? `${esc(by)} ${inner}` : inner; }
function starsHTML(avg, count, { withCount = true } = {}) {
  if (!avg || !count) return '';
  const pct = Math.max(0, Math.min(100, avg / 5 * 100));
  return `<span class="stars" title="${avg.toFixed(2)}"><span class="stars5" aria-hidden="true">★★★★★<i style="width:${pct.toFixed(1)}%">★★★★★</i></span>
    <span>${fmtNum(Math.round(avg * 10) / 10)}${withCount ? ` (${esc(t('book.ratings', { n: count }))})` : ''}</span></span>`;
}

/* ---------- action buttons ---------- */
/* Primary availability action, labelled like the source site:
   public → Read (in our reader), borrowable → Borrow, printdisabled → Preview Only, else → Locate / Learn More */
function ctaHTML(doc, { compact = false } = {}) {
  const id = workId(doc.key);
  const { a, ia } = access(doc);
  if (a === 'public' && ia) return `<a class="btn btn--primary" href="${href('/read/' + encodeURIComponent(ia), { w: id })}" title="${esc(t('cta.read_title'))}">${esc(t('cta.read'))}</a>`;
  if (a === 'borrowable' && ia) {
    if (compact) return `<a class="btn btn--primary" href="${OL}/borrow/ia/${encodeURIComponent(ia)}" target="_blank" rel="noopener" title="${esc(t('cta.borrow_title'))}">${esc(t('cta.borrow'))}</a>`;
    return `<div class="split dropdown">
      <a class="btn btn--primary" href="${OL}/borrow/ia/${encodeURIComponent(ia)}" target="_blank" rel="noopener" title="${esc(t('cta.borrow_title'))}">${esc(t('cta.borrow'))}</a>
      <button type="button" class="btn btn--primary split__caret" data-menu aria-haspopup="true" aria-expanded="false" aria-label="${esc(t('cta.borrow'))}">${icon.caret}</button>
      <div class="menu">
        <a href="${OL}/borrow/ia/${encodeURIComponent(ia)}" target="_blank" rel="noopener">${esc(t('cta.borrow'))}${icon.ext}</a>
        <a href="${OL}/borrow/ia/${encodeURIComponent(ia)}?_autoReadAloud=show" target="_blank" rel="noopener">${esc(t('cta.listen'))}${icon.ext}</a>
        <a href="https://archive.org/details/${encodeURIComponent(ia)}" target="_blank" rel="noopener">${esc(t('cta.preview'))}${icon.ext}</a>
      </div></div>`;
  }
  if (a === 'printdisabled' && ia) return `<a class="btn btn--primary" href="https://archive.org/details/${encodeURIComponent(ia)}" target="_blank" rel="noopener" title="${esc(t('cta.preview_title'))}">${esc(t('cta.preview_only'))}</a>`;
  if (compact) return `<a class="btn" href="#/works/${id}">${esc(t('cta.learn'))}</a>`;
  return `<a class="btn btn--primary" href="https://search.worldcat.org/search?q=${encodeURIComponent((doc.title || '') + ' ' + ((doc.author_name || [])[0] || ''))}" target="_blank" rel="noopener" title="${esc(t('cta.locate_title'))}">${esc(t('cta.locate'))}${icon.ext}</a>`;
}
function previewLink(doc) {
  const { a, ia } = access(doc);
  if (!ia || a === 'no_ebook') return '';
  const link = a === 'public' ? href('/read/' + encodeURIComponent(ia), { w: workId(doc.key) }) : `https://archive.org/details/${encodeURIComponent(ia)}`;
  return `<a class="preview-link" href="${link}"${a === 'public' ? '' : ' target="_blank" rel="noopener"'}>${icon.openbook}${esc(t('cta.preview'))}</a>`;
}
/* Reading-log split button: "Want to Read ▾" with all shelves + Add to list */
function shelfHTML(id) {
  const cur = App.lib && App.lib.shelves[id] ? App.lib.shelves[id].shelf : null;
  return `<div class="split dropdown shelf${cur ? ' is-set' : ''}" data-shelf-for="${id}">
    <button type="button" class="btn" ${cur ? 'data-shelf-open' : 'data-shelf-set="want"'}>${cur ? '✓ ' : ''}${esc(t('shelf.' + (cur || 'want')))}</button>
    <button type="button" class="btn split__caret" data-shelf-open aria-haspopup="true" aria-expanded="false" aria-label="${esc(t('shelf.choose'))}">${icon.caret}</button>
    <div class="menu" role="menu">
      ${SHELF_KEYS.map(k => `<button type="button" role="menuitemradio" aria-checked="${k === cur}" data-shelf-set="${k}">${esc(t('shelf.' + k))}</button>`).join('')}
      <hr><button type="button" role="menuitem" data-add-list="${id}">${esc(t('shelf.add_list'))}…</button>
      ${cur ? `<button type="button" role="menuitem" data-shelf-set="">${esc(t('shelf.remove'))}</button>` : ''}
    </div>
  </div>`;
}
function refreshShelves(id) { $$(`.shelf[data-shelf-for="${id}"]`).forEach(el => { el.outerHTML = shelfHTML(id); }); }
function rateHTML(id) {
  const cur = App.lib && App.lib.ratings[id] ? App.lib.ratings[id].value : 0;
  return `<div data-rate-for="${id}"><div class="rate" role="group" aria-label="${esc(t('book.my_rating'))}">
    ${[1, 2, 3, 4, 5].map(n => `<button type="button" data-rate="${n}" class="${n <= cur ? 'on' : ''}" aria-label="${n} / 5" aria-pressed="${n === cur}">★</button>`).join('')}</div>
    ${cur ? `<button type="button" class="rate__clear" data-rate="0">${esc(t('book.clear_rating'))}</button>` : ''}</div>`;
}

/* ---------- book items ---------- */
/* Carousel item: cover + one action button (as on the source home page) */
function carouselItem(doc) {
  remember(doc);
  return `<div class="citem">${docCover(doc)}${ctaHTML(doc, { compact: true })}</div>`;
}
/* Grid card: cover, title, author, action */
function gridCard(doc) {
  remember(doc);
  const id = workId(doc.key);
  return `<div class="gcard">${docCover(doc)}
    <a class="gcard__title" href="#/works/${id}">${esc(doc.title || t('book.untitled'))}</a>
    <div class="gcard__by">${esc((doc.author_name || []).slice(0, 2).join(', ') || t('book.unknown_author'))}</div>
    ${ctaHTML(doc, { compact: true })}</div>`;
}
function skeletonItems(n = 7) {
  return Array.from({ length: n }, () => `<div class="citem citem-skel" aria-hidden="true"><div class="cover skeleton"></div><div class="skeleton" style="height:30px"></div></div>`).join('');
}
/* Search / trending / author result row */
function resultRow(doc, { extra = '', query = '' } = {}) {
  remember(doc);
  const id = workId(doc.key);
  const stats = [];
  if (doc.ratings_average && doc.ratings_count) stats.push(starsHTML(doc.ratings_average, doc.ratings_count));
  if (doc.want_to_read_count) stats.push(`<span>${esc(t('book.want_count', { n: fmtNum(doc.want_to_read_count) }))}</span>`);
  const series = doc.series_name && doc.series_name[0]
    ? `<div class="sri__series"><a href="${href('/search', { q: doc.series_name[0] })}">${esc(doc.series_name[0])}</a>${doc.series_position && doc.series_position[0] ? ': ' + esc(t('book.book_n', { n: doc.series_position[0] })) : ''}</div>` : '';
  // Subject chips that relate to the query (like the source's matching-subject chips)
  const words = query.toLowerCase().split(/\W+/).filter(w => w.length > 3);
  const chips = words.length ? (doc.subject || []).filter(s => words.some(w => s.toLowerCase().includes(w))).slice(0, 2) : [];
  const ias = (Array.isArray(doc.ia) ? doc.ia : []).slice(0, 5);
  const edText = doc.edition_count ? esc(t('book.editions', { n: doc.edition_count })) + (doc.ebook_count_i ? ', ' + esc(t('book.ebooks', { n: doc.ebook_count_i })) : '') : '';
  return `<article class="sri">
    <div class="sri__cover">${docCover(doc)}${previewLink(doc)}</div>
    <div class="sri__main">
      ${series}
      <h3 class="sri__title"><a href="#/works/${id}">${esc(doc.title || t('book.untitled'))}</a></h3>
      ${doc.subtitle ? `<div class="sri__sub">${esc(doc.subtitle)}</div>` : ''}
      <div class="sri__by">${byLine(authorsLinks(doc.author_name, doc.author_key))}</div>
      ${stats.length ? `<div class="sri__stats">${stats.join('<span class="dot"></span>')}</div>` : ''}
      ${chips.length ? `<div class="sri__chips">${chips.map(s => `<a class="chip chip--strong" href="#/subjects/${esc(subjectSlug(s))}">${esc(s)}</a>`).join('')}</div>` : ''}
      <div class="sri__eds">
        ${ias.length ? `<div class="edstrip">${ias.map(x => `<img src="${iaThumb(x)}" alt="" loading="lazy" onerror="this.remove()">`).join('')}</div>` : ''}
        <div>${doc.first_publish_year ? `<div>${esc(t('book.first_published', { y: doc.first_publish_year }))}</div>` : ''}${edText ? `<a href="${href('/works/' + id, { tab: 'editions' })}">${edText}</a>` : ''}</div>
      </div>
      ${extra}
    </div>
    <div class="actions">${ctaHTML(doc)}${shelfHTML(id)}</div>
  </article>`;
}

/* ---------- carousels ---------- */
let carouselSeq = 0;
function carouselHTML() {
  return `<div class="carousel" id="c${++carouselSeq}">
    <button type="button" class="carousel__nav carousel__nav--prev" data-scroll-dir="-1" aria-label="${esc(t('search.prev'))}" disabled>${icon.left}</button>
    <div class="carousel__track">${skeletonItems(8)}</div>
    <button type="button" class="carousel__nav carousel__nav--next" data-scroll-dir="1" aria-label="${esc(t('search.next'))}">${icon.right}</button>
  </div>`;
}
function wireScroller(el, trackSel) {
  const track = $(trackSel, el);
  const prev = $('.carousel__nav--prev', el), next = $('.carousel__nav--next', el);
  const update = () => {
    if (prev) prev.disabled = track.scrollLeft < 8;
    if (next) next.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 8;
  };
  track.addEventListener('scroll', debounce(update, 60), { passive: true });
  update();
  return update;
}
/* Lazily fill a carousel once it scrolls into view. loader() resolves to docs. */
function fillCarousel(el, loader, render = carouselItem) {
  if (!el) return;
  const track = $('.carousel__track', el);
  const update = wireScroller(el, '.carousel__track');
  const run = async () => {
    try {
      const docs = (await loader()).filter(d => d && d.key);
      if (!el.isConnected) return;
      track.innerHTML = docs.length ? docs.map(render).join('') : `<p class="muted">${esc(t('search.no_results'))}</p>`;
    } catch (e) {
      if (!el.isConnected) return;
      track.innerHTML = `<p class="muted">${esc(errMsg(e))} <button type="button" class="btn btn--sm">${esc(t('misc.retry'))}</button></p>`;
      $('button', track).onclick = () => { track.innerHTML = skeletonItems(8); run(); };
    }
    update();
  };
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => { if (entries.some(e => e.isIntersecting)) { io.disconnect(); run(); } }, { rootMargin: '400px' });
    io.observe(el);
  } else run();
}

/* ---------- pagination ---------- */
function pagerHTML(page, pages, mk) {
  if (pages <= 1) return '';
  const nums = [...new Set([1, pages, page - 2, page - 1, page, page + 1, page + 2].filter(n => n >= 1 && n <= pages))].sort((a, b) => a - b);
  let out = '', prev = 0;
  if (page > 1) out += `<a href="${mk(page - 1)}" rel="prev">‹ ${esc(t('search.prev'))}</a>`;
  for (const n of nums) {
    if (n - prev > 1) out += `<span class="gap">…</span>`;
    out += n === page ? `<span class="is-current" aria-current="page">${fmtNum(n)}</span>` : `<a href="${mk(n)}">${fmtNum(n)}</a>`;
    prev = n;
  }
  if (page < pages) out += `<a href="${mk(page + 1)}" rel="next">${esc(t('search.next'))} ›</a>`;
  return `<nav class="pager" aria-label="pagination">${out}</nav>`;
}

/* ---------- page frame & states ---------- */
const pageHTML = (inner, cls = '') => `<div class="wrap page-wrap"><div class="page ${cls}">${inner}</div></div>`;
function errorHTML(e) {
  return `<div class="empty">${icon.empty}<p>${esc(e && e.code === 'notfound' ? t('err.notfound') : errMsg(e))}</p>
    <button type="button" class="btn" data-action="rerender">${esc(t('misc.retry'))}</button></div>`;
}
function emptyHTML(msg, actions = '') { return `<div class="empty">${icon.empty}<p>${esc(msg)}</p>${actions}</div>`; }
const loadingHTML = () => `<div class="page-loading"><span class="spinner" role="status" aria-label="${esc(t('misc.loading'))}"></span></div>`;

/* ---------- dialogs ---------- */
function openDialog(html) {
  const d = document.createElement('dialog');
  d.innerHTML = html;
  document.body.appendChild(d);
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', e => { if (e.target === d) d.close(); });
  d.showModal();
  return d;
}
function confirmDialog(msg) {
  return new Promise(resolve => {
    const d = openDialog(`<p>${esc(msg)}</p><div class="dialog-actions">
      <button type="button" class="btn" value="no">${esc(t('misc.cancel'))}</button>
      <button type="button" class="btn btn--primary" value="yes">${esc(t('misc.delete'))}</button></div>`);
    let answered = false;
    $$('button', d).forEach(b => b.onclick = () => { answered = true; resolve(b.value === 'yes'); d.close(); });
    d.addEventListener('close', () => { if (!answered) resolve(false); });
  });
}
