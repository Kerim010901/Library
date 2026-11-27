'use strict';
/* App bootstrap: routing, header search suggestions and global event delegation. */

const ROUTES = [
  [/^\/$/, 'home'],
  [/^\/search$/, 'search'],
  [/^\/search\/authors$/, 'searchAuthors'],
  [/^\/search\/inside$/, 'searchInside'],
  [/^\/search\/subjects$/, 'searchSubjects'],
  [/^\/search\/lists$/, 'searchLists'],
  [/^\/ol-list$/, 'olList'],
  [/^\/works\/(OL\d+W)(?:\/.*)?$/i, 'work', ['id']],
  [/^\/books\/(OL\d+M)(?:\/.*)?$/i, 'edition', ['id']],
  [/^\/authors\/(OL\d+A)(?:\/.*)?$/i, 'author', ['id']],
  [/^\/subjects$/, 'subjects'],
  [/^\/subjects\/(.+)$/, 'subject', ['slug']],
  [/^\/trending(?:\/(\w+))?$/, 'trending', ['period']],
  [/^\/explore$/, 'explore'],
  [/^\/lists$/, 'lists'],
  [/^\/lists\/(L[0-9a-f]+)$/, 'list', ['id']],
  [/^\/advanced$/, 'advanced'],
  [/^\/random$/, 'random'],
  [/^\/read\/([^/]+)$/, 'read', ['ia']],
  [/^\/mybooks(?:\/(\w+))?$/, 'mybooks', ['sub']],
  [/^\/account$/, 'account'],
  [/^\/login$/, 'login'],
  [/^\/signup$/, 'signup'],
  [/^\/about$/, 'about']
];

function renderChrome() {
  document.documentElement.lang = App.lang;
  renderTopbar(); renderHeader(); renderFooter();
}

async function render() {
  const { path, query } = parseHash();
  const my = ++App.renderId;
  const ctx = {
    path, query, params: {},
    alive: () => my === App.renderId,
    mount(html) { if (my === App.renderId) $('#main').innerHTML = html; }
  };
  let view = Views.notFound;
  for (const [re, name, keys = []] of ROUTES) {
    const m = path.match(re);
    if (m) {
      view = Views[name];
      keys.forEach((k, i) => { if (m[i + 1] !== undefined) { try { ctx.params[k] = decodeURIComponent(m[i + 1]); } catch { ctx.params[k] = m[i + 1]; } } });
      if (ctx.params.id && /^ol/i.test(ctx.params.id)) ctx.params.id = ctx.params.id.toUpperCase();
      break;
    }
  }
  closeMenus();
  renderHeader();
  window.scrollTo(0, 0);
  try { await view(ctx); }
  catch (e) { console.error(e); ctx.mount(pageHTML(errorHTML(e))); }
}
const rerender = () => render();

/* ---------- menus ---------- */
function closeMenus(except) {
  $$('.menu.is-open').forEach(m => {
    if (m === except) return;
    m.classList.remove('is-open');
    $$('[aria-expanded="true"]', m.parentElement).forEach(b => b.setAttribute('aria-expanded', 'false'));
  });
}
function toggleMenu(btn, menu) {
  if (!menu) return;
  const open = !menu.classList.contains('is-open');
  closeMenus(menu);
  menu.classList.toggle('is-open', open);
  btn.setAttribute('aria-expanded', String(open));
}

/* ---------- account actions ---------- */
function requireAccount() {
  if (!App.server) { toast(t('auth.offline')); return false; }
  if (!App.user) { location.hash = href('/login', { next: location.hash }); return false; }
  return true;
}
async function setShelf(id, shelf) {
  if (!requireAccount()) return;
  try {
    const r = await api('PUT', '/shelf/' + id, { shelf: shelf || null, meta: metaOf(id) });
    App.lib.shelves = r.shelves;
    refreshShelves(id);
    toast(shelf ? t('shelf.saved', { shelf: t('shelf.' + shelf) }) : t('shelf.removed'));
    if (parseHash().path.startsWith('/mybooks')) rerender();
  } catch (e) { toast(errMsg(e)); }
}
async function rate(id, value) {
  if (!requireAccount()) return;
  try {
    const r = await api('PUT', '/rating/' + id, { value, meta: metaOf(id) });
    App.lib.ratings = r.ratings;
    $$(`[data-rate-for="${id}"]`).forEach(el => { el.outerHTML = rateHTML(id); });
    if (value) toast(t('book.rated', { n: value }));
  } catch (e) { toast(errMsg(e)); }
}
async function addToList(id) {
  if (!requireAccount()) return;
  try { await refreshLibrary(); } catch (e) { toast(errMsg(e)); return; }
  const add = async list => {
    try {
      const r = await api('POST', `/lists/${list.id}/items`, { work: id, meta: metaOf(id) });
      toast(t(r.list.count > list.count ? 'lists.added' : 'lists.already', { name: list.name }));
      refreshLibrary().catch(() => {});
    } catch (e) { toast(errMsg(e)); }
  };
  const d = openDialog(`<h2>${esc(t('lists.pick'))}</h2>
    <div class="pick-list">${App.lib.lists.map(l => `<button type="button" class="btn" data-pick="${esc(l.id)}"><span>${esc(l.name)}</span><span class="muted small">${esc(t('lists.items', { n: l.count }))}</span></button>`).join('')}
      <button type="button" class="btn btn--outline" data-pick-new>+ ${esc(t('lists.new'))}</button></div>
    <div class="dialog-actions"><button type="button" class="btn" data-close>${esc(t('misc.close'))}</button></div>`);
  d.addEventListener('click', async e => {
    const pick = e.target.closest('[data-pick]');
    if (pick) { d.close(); await add(App.lib.lists.find(l => l.id === pick.dataset.pick)); return; }
    if (e.target.closest('[data-pick-new]')) { d.close(); const l = await createListDialog(); if (l) await add(l); return; }
    if (e.target.closest('[data-close]')) d.close();
  });
}
async function logout() {
  try { await api('POST', '/logout'); } catch {}
  App.user = null; App.lib = null;
  renderChrome(); toast(t('auth.bye'));
  if (/^\/(mybooks|account)/.test(parseHash().path)) go('/'); else rerender();
}

/* ---------- header search with live suggestions ---------- */
let suggestSeq = 0, suggestIndex = -1;
function closeSuggest() { const s = $('#suggest'); if (s) { s.classList.remove('is-open'); s.innerHTML = ''; } suggestIndex = -1; }
const runSuggest = debounce(async q => {
  const box = $('#suggest');
  if (!box) return;
  if (q.length < 2) { closeSuggest(); return; }
  const my = ++suggestSeq;
  try {
    const r = await ol('/search.json', { q, limit: 6, fields: 'key,title,author_name,cover_i,cover_edition_key,lending_identifier_s,first_publish_year', lang: olLang() });
    if (my !== suggestSeq || !$('#suggest')) return;
    const docs = r.docs || [];
    box.innerHTML = docs.map(d => `<a href="#/works/${workId(d.key)}" role="option">${coverHTML({ cover: d.cover_i, olid: d.cover_edition_key, ia: d.lending_identifier_s, title: d.title, size: 'S' })}
      <span><b>${esc(d.title)}</b><span>${esc((d.author_name || []).slice(0, 2).join(', '))}${d.first_publish_year ? ' · ' + d.first_publish_year : ''}</span></span></a>`).join('') +
      `<a class="suggest__all" href="${href('/search', { q })}">${esc(t('search.suggest_all', { q }))}</a>`;
    box.classList.add('is-open'); suggestIndex = -1;
  } catch { closeSuggest(); }
}, 280);
document.addEventListener('input', e => { if (e.target.closest('#header-search')) runSuggest(e.target.value.trim()); });
document.addEventListener('keydown', e => {
  if (!e.target.closest('#header-search')) return;
  const items = $$('#suggest a');
  if (!items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    suggestIndex = (suggestIndex + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((a, i) => a.classList.toggle('is-active', i === suggestIndex));
  } else if (e.key === 'Enter' && suggestIndex >= 0) {
    e.preventDefault(); location.hash = items[suggestIndex].getAttribute('href'); closeSuggest();
  } else if (e.key === 'Escape') closeSuggest();
});

/* ---------- global events ---------- */
document.addEventListener('click', e => {
  if (!e.target.closest('.hsearch')) closeSuggest();
  const el = e.target.closest('button, a');
  if (!el) { if (!e.target.closest('.menu')) closeMenus(); return; }
  const ds = el.dataset;

  if (ds.lang) { e.preventDefault(); setLang(ds.lang); renderChrome(); rerender(); return; }
  if (el.id === 'skip') { e.preventDefault(); $('#main').focus(); return; }
  if (el.getAttribute('href') === '#top') { e.preventDefault(); window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  if (ds.action === 'rerender') { rerender(); return; }
  if (ds.action === 'logout') { logout(); return; }
  if (ds.action === 'copy-link') {
    const url = location.href;
    if (navigator.share && matchMedia('(pointer: coarse)').matches) { navigator.share({ title: document.title, url }).catch(() => {}); return; }
    (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => toast(t('book.copied')), () => { prompt(t('book.copy_link'), url); });
    return;
  }
  if (ds.menu !== undefined) { e.preventDefault(); toggleMenu(el, el.nextElementSibling); return; }
  if (ds.shelfOpen !== undefined) { const sh = el.closest('.shelf'); toggleMenu($('.split__caret', sh), $('.menu', sh)); return; }
  if (ds.shelfSet !== undefined) { const id = el.closest('.shelf').dataset.shelfFor; closeMenus(); setShelf(id, ds.shelfSet); return; }
  if (ds.shelfQuick) { setShelf(ds.shelfQuick, 'reading').then(() => { if (App.user) el.remove(); }); return; }
  if (ds.rate !== undefined) { rate(el.closest('[data-rate-for]').dataset.rateFor, Number(ds.rate)); return; }
  if (ds.addList) { closeMenus(); addToList(ds.addList); return; }
  if (ds.scrollDir) {
    const track = $('.carousel__track', el.closest('.carousel'));
    track.scrollBy({ left: Number(ds.scrollDir) * track.clientWidth * 0.85, behavior: 'smooth' }); return;
  }
  if (ds.scroll) {
    e.preventDefault();
    const target = document.getElementById(ds.scroll);
    if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    const tabs = el.closest('.wtabs, .tabs');
    if (tabs) { $$('.is-active', tabs).forEach(x => x.classList.remove('is-active')); el.classList.add('is-active'); }
    return;
  }
  if (!el.closest('.menu') || el.tagName === 'A') closeMenus();
});

document.addEventListener('submit', e => {
  const f = e.target;
  if (f.id === 'header-search') {
    e.preventDefault(); closeSuggest();
    const q = f.q.value.trim();
    if (q) location.hash = href('/search', { q }); else f.q.focus();
    return;
  }
  if (f.dataset.searchPath) {
    e.preventDefault();
    let extra = {};
    try { extra = JSON.parse(f.dataset.extra || '{}'); } catch {}
    const q = f.q.value.trim();
    location.hash = href(f.dataset.searchPath, { q, ...extra });
  }
});

document.addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    if ($('.menu.is-open')) closeMenus();
  }
  if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) {
    const input = $('#header-search input'); if (input) { e.preventDefault(); input.focus(); }
  }
});

window.addEventListener('hashchange', render);

/* ---------- start ---------- */
(async () => {
  renderChrome();
  await loadSession();
  renderChrome();
  render();
})();
