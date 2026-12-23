const $ = s => document.querySelector(s), main = $('#main')
function el(tag, props = {}, ...kids) { const e = document.createElement(tag); for (let [k, v] of Object.entries(props)) if (k == 'href' && v) e.href = full(v); else if (v != null && v !== false) k in e && k != 'style' ? e[k] = v : e.setAttribute(k, v); e.append(...kids.flat(3).filter(k => k != null && k !== false && k !== '' && k !== 0)); return e }
/* The site can also live under a folder, as on GitHub Pages, with no server: then ASK (static/ask.js) answers instead. */
const BASE = document.documentElement.dataset.base || '', here = () => location.pathname.slice(BASE.length) || '/'
const full = u => BASE && u[0] == '/' && u != BASE && !u.startsWith(BASE + '/') ? BASE + u : u
const get = u => window.ASK ? ASK(u) : fetch(u).then(r => r.ok ? r.json() : Promise.reject(r.status))
const enc = id => id.split('/').map(encodeURIComponent).join('/'), url = id => '/person/' + enc(id)
const letter = n => [...new Intl.Segmenter('hi', { granularity: 'grapheme' }).segment(n || '?')][0]?.segment || '?'
const both = (r, d) => d ? r && r != d ? `${r} (${d})` : d : '', num = n => n.toLocaleString(), many = (n, one, more) => `${num(n)} ${n == 1 ? one : more}`
const leaf = p => el('span', { className: 'leaf' + (p.gender == 'f' ? ' f' : ''), ariaHidden: 'true' }, letter(p.name))
const reduce = matchMedia('(prefers-reduced-motion:reduce)').matches
let turn = 0, listAt = '/', facets, canvas

/* ---------- search box with people suggested while typing ---------- */
function finder(form, value = '') {
  const input = el('input', { type: 'search', name: 'q', autocomplete: 'off', placeholder: 'Name of an ancestor', ariaLabel: 'Search for an ancestor', value, role: 'combobox', ariaExpanded: 'false' })
  const sug = el('div', { className: 'sug', hidden: true, role: 'listbox' }); let t, n = 0, on = -1
  const shut = () => { sug.hidden = true; input.ariaExpanded = 'false'; on = -1 }, go = to => { shut(); input.blur(); nav(to) }
  const all = () => '/search?' + new URLSearchParams({ q: input.value.trim() })
  form.replaceChildren(el('div', { className: 'box' }, input, el('button', { className: 'go' }, 'Search')), sug)
  form.onsubmit = e => { e.preventDefault(); const a = sug.children[on]; if (!sug.hidden && a) go(a.getAttribute('href')); else if (input.value.trim()) go(all()) }
  input.oninput = () => { clearTimeout(t); const q = input.value.trim(), me = ++n; if (q.length < 2) return shut()
    t = setTimeout(async () => { const r = await get('/api/search?limit=6&q=' + encodeURIComponent(q)).catch(() => null); if (me != n || !r || document.activeElement != input) return; on = -1
      sug.replaceChildren(...r.results.map(p => el('a', { href: url(p.id), role: 'option' }, leaf(p), el('span', {}, el('b', {}, p.roman), ' ', p.name != p.roman && el('small', {}, p.name), el('br'), el('small', {}, [p.father && `Child of ${p.father.roman}`, p.mool_roman].filter(Boolean).join(' · ') || 'Family not known yet')))), el('a', { className: 'all', href: all(), role: 'option' }, r.total ? `See all ${num(r.total)}${r.capped ? '+' : ''} results` : 'No exact match. See close names')); sug.hidden = false; input.ariaExpanded = 'true' }, 140) }
  input.onkeydown = e => { if (e.key == 'Escape') shut(); if (!['ArrowDown', 'ArrowUp'].includes(e.key) || sug.hidden) return; e.preventDefault(); const k = sug.children.length; on = (on + (e.key == 'ArrowDown' ? 1 : k + (on < 0 ? 0 : -1))) % k; [...sug.children].forEach((a, i) => a.ariaSelected = String(i == on)) }
  form.addEventListener('focusout', e => { if (!form.contains(e.relatedTarget)) setTimeout(shut, 150) }); return input
}

/* ---------- the popup: who someone is and where it is written ---------- */
let popup
function closePop() { popup?.remove(); popup = null; document.querySelector('.n.sel')?.classList.remove('sel') }
function openPop(at, kids) {
  closePop(); const r = at.getBoundingClientRect ? at.getBoundingClientRect() : at, box = popup = el('div', { className: 'pop', role: 'dialog', ariaLabel: 'Source', tabIndex: -1 }, el('button', { className: 'x', ariaLabel: 'Close', onclick: closePop }, '×'), kids)
  document.body.append(box); if (innerWidth <= 620) return box
  const place = () => { const w = box.offsetWidth, h = box.offsetHeight, right = r.right + 12 + w < innerWidth; let x = right ? r.right + 12 : r.left - w - 12; if (x < 12) x = Math.max(12, Math.min(innerWidth - w - 12, r.left)); box.style.left = x + 'px'; box.style.top = Math.max(76, Math.min(innerHeight - h - 12, r.top - 20)) + 'px' }
  place(); new ResizeObserver(place).observe(box); box.focus({ preventScroll: true }); return box
}
addEventListener('pointerdown', e => { if (popup && !popup.contains(e.target)) closePop() }, true); addEventListener('keydown', e => { if (e.key == 'Escape') closePop() })
const nBooks = b => b.length > 1 ? `${b.length} books` : b[0]?.places > 1 ? `${b[0].places} places` : 'Source'
/* The printed words around the names, with the names marked. */
function quote(x) {
  if (!x.text) return null
  const res = x.marks.map(m => new RegExp([...m.replace(/\s/g, '')].map(c => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*') + '[ःाौो]*', 'g')), hits = res.flatMap((r, k) => [...x.text.matchAll(r)].map(m => ({ k, a: m.index, b: m.index + m[0].length }))).sort((p, q) => p.a - q.a || q.b - p.b).filter((h, i, all) => !i || h.a >= all[i - 1].b)
  let best = hits[0]; if (new Set(hits.map(h => h.k)).size > 1) { let gap = 1e9; hits.forEach((h, i) => { const n = hits[i + 1]; if (n && n.k != h.k && n.a - h.b < gap) { gap = n.a - h.b; best = h } }) }
  const p = el('blockquote', { lang: 'mai' }), draw = all => { let a = all || !best ? 0 : Math.max(0, best.a - 70), b = all ? x.text.length : Math.min(x.text.length, (best?.b || 0) + 150); if (a) a = x.text.indexOf(' ', a) + 1; if (b < x.text.length) b = x.text.lastIndexOf(' ', b)
    const out = [a ? '… ' : '']; let at = a; for (const h of hits) if (h.a >= at && h.b <= b) { out.push(x.text.slice(at, h.a), el('mark', {}, x.text.slice(h.a, h.b))); at = h.b } out.push(x.text.slice(at, b), b < x.text.length ? ' …' : ''); p.replaceChildren(...out, ...(!all && (a || b < x.text.length) ? [el('button', { className: 'more', onclick: () => draw(true) }, 'Full passage')] : [])) }
  draw(false); return p
}
const place = x => el('li', {}, el('div', { className: 'at' }, el('b', {}, x.book), x.page && el('span', {}, `page ${x.page}`), x.page_id ? el('a', { href: '/api/scan/' + enc(x.page_id), target: '_blank' }, 'See the page') : x.url && el('a', { href: x.url, target: '_blank' }, 'See the source')), quote(x) || (x.source_id == 'decoding-panji' ? el('small', {}, 'A table in this book names the same people.') : null))
function placesList(e, first = 3) { const ul = el('ul', { className: 'places' }), draw = n => ul.replaceChildren(...e.places.slice(0, n).map(place), ...(e.places.length > n ? [el('li', {}, el('button', { className: 'more', onclick: () => draw(99) }, `Show ${e.places.length - n} more`))] : e.total > e.places.length ? [el('li', { className: 'dim' }, `And ${e.total - e.places.length} more places`)] : [])); draw(first); return ul }
const ask = (a, b) => get('/api/evidence?' + new URLSearchParams(b ? { a, b } : { a }))
async function showSource(at, title, a, b) { const body = el('div', { className: 'dim' }, 'Looking it up…'), box = openPop(at, [el('h3', {}, title), body]); const e = await ask(a, b).catch(() => null); if (popup != box) return; body.className = ''; body.replaceChildren(...(e?.places.length ? [placesList(e)] : ['These two are linked through another record, so no single entry names both.'])) }
const srcBtn = (title, books, a, b) => el('button', { className: 'srcb', type: 'button', onclick(e) { e.preventDefault(); e.stopPropagation(); showSource(this, title, a, b) } }, nBooks(books || []))

/* ---------- home ---------- */
/* the painting is only needed here, so its file is only fetched here */
const paint = () => window.painting ? Promise.resolve() : new Promise((ok, no) => document.head.append(el('script', { src: full('/web/art.js'), onload: ok, onerror: no })))
async function home(me) {
  document.title = 'Mithila Panji'; const form = el('form', { className: 'find', role: 'search' }), art = el('div', { className: 'art' }), tag = el('p', { className: 'tag', role: 'status' }), nums = el('p', { className: 'nums' })
  main.replaceChildren(el('section', { className: 'hero' }, el('div', { className: 'say' }, el('p', { className: 'tir', lang: 'mai-Tirh', ariaLabel: 'Mithila, in Tirhuta script' }, '𑒧𑒱𑒟𑒱𑒪𑒰'), el('h1', {}, 'Find your family in the Panji of Mithila'), el('p', {}, 'Search an ancestor, then walk through parents, children and marriages.'), form,
    el('div', { className: 'try' }, (window.SITE?.examples || ['Shubhankar', 'Ramchandra son of Gopal', 'यदुनाथ']).map(q => el('a', { href: '/search?' + new URLSearchParams({ q }) }, q))), nums), art))
  finder(form)
  const [s, f] = await Promise.all([get('/api/stats'), get('/api/featured').catch(() => null), paint()]); if (me != turn) return
  nums.textContent = `${num(s.people)} people${s.marriages ? ` and ${num(s.marriages)} marriages` : ''}, each with its source.`
  if (f?.nodes.length) { const root = f.nodes.find(n => n.id == f.root), idle = `The family of ${root.roman}. Each leaf is a person.`; tag.textContent = idle; art.append(painting(f, { pick: id => nav(url(id)), name: n => tag.textContent = n ? `${n.roman} · ${n.name}` : idle }), tag) }
}
const browse = async () => facets ??= await get('/api/browse')
const bars = (k, rows) => { const top = Math.max(...rows.map(r => r.people), 1); return rows.filter(r => r.people).map(r => el('a', { href: `/search?${k}=${encodeURIComponent(r.id)}` }, el('span', {}, el('b', {}, r.roman), el('span', { className: 'dim' }, num(r.people))), el('i', { style: `width:${Math.max(2, r.people / top * 100)}%` }))) }
const LISTS = { mool: ['Mools', 'The ancestral village of a lineage. Choose one to see everyone recorded in it.'], gotra: ['Gotras', 'The older clan that several mools belong to. Choose one to see everyone recorded in it.'] }
async function groups(k, me) {
  document.title = `${LISTS[k][0]} · Mithila Panji`; await browse(); if (me != turn) return
  main.replaceChildren(el('section', { className: 'band' }, el('h2', {}, LISTS[k][0]), el('p', { className: 'dim' }, LISTS[k][1]), el('div', { className: 'mools' }, bars(k, facets[k]))), k == 'mool' && clans(await get('/api/places').catch(() => null)) || '')
}
/* Karna Kayastha mools: we have the names of the clans, and no family records yet */
const clans = r => r?.clans.length ? el('section', { className: 'band clans' }, el('h2', {}, 'Karna Kayastha mools'), el('p', { className: 'dim' }, `${num(r.clans.reduce((n, c) => n + c.mools.length, 0))} mools in ${r.clans.length} gotras. Their family records are not here yet.`), r.clans.map(c => el('details', {}, el('summary', {}, el('b', {}, c.roman), el('span', { className: 'dim' }, many(c.mools.length, 'mool', 'mools'))), el('p', { className: 'dim' }, `Pravara: ${c.pravara}`), el('ul', {}, c.mools.map(m => el('li', {}, m.roman, ' ', el('span', { className: 'deva' }, m.name), m.other && el('small', { className: 'dim' }, ` also ${m.other}`))))))) : null
async function villages(me) {
  document.title = 'Villages · Mithila Panji'; const { villages: all } = await get('/api/places'); if (me != turn) return; let shown = 90
  const find = el('input', { type: 'search', placeholder: 'Village, mool or district', ariaLabel: 'Find a village', autocomplete: 'off' }), list = el('div', { className: 'places' }), count = el('p', { className: 'dim', role: 'status' }), more = el('button', { className: 'btn' }, 'Show more villages')
  const row = v => { const inside = [el('b', {}, v.roman), v.name && el('span', { className: 'deva' }, v.name), v.unverified && el('em', { className: 'led' }, 'Unverified'), el('small', { className: 'dim' }, [v.people && many(v.people, 'person', 'people'), v.mools, v.district && [...new Set([v.block, v.district])].filter(Boolean).join(', ')].filter(Boolean).join(' · ') || 'Named in a list')]; return v.people ? el('a', { href: '/search?place=' + encodeURIComponent(v.name || v.roman) }, inside) : el('div', {}, inside) }
  const draw = () => { const q = find.value.trim().toLowerCase(), rows = q ? all.filter(v => [v.roman, v.name, v.mools, v.district, v.block].some(x => x?.toLowerCase().includes(q))) : all; count.textContent = many(rows.length, 'village', 'villages'); list.replaceChildren(...rows.slice(0, shown).map(row)); more.hidden = rows.length <= shown }
  find.oninput = () => { shown = 90; draw() }; more.onclick = () => { shown += 180; draw() }; draw()
  main.replaceChildren(el('section', { className: 'band' }, el('h2', {}, 'Villages'), el('p', { className: 'dim' }, 'Where families lived, with the mools found there. Districts are as the source gives them. Darbhanga once covered far more than it does today.'), el('div', { className: 'box findplace' }, find), count, list, more))
}

/* ---------- results ---------- */
const lines = xs => xs.flatMap((x, i) => [i ? ', ' : '', el('a', { href: url(x.id) }, x.roman)])
function card(p) {
  const about = [p.mool_roman && `${p.mool_roman} mool`, p.place && p.place != p.mool && p.place_roman, p.occupation && (p.occupation_english || p.occupation)].filter(Boolean).join(' · ')
  return el('article', { className: 'card' }, el('div', { className: 'mini' },
    p.line ? p.line.slice(1).reverse().map(x => el('p', { className: 'up' }, el('a', { href: url(x.id) }, x.roman), x.name != x.roman && el('span', { className: 'dim' }, ` ${x.name}`))) : p.father && el('p', { className: 'up' }, el('span', { className: 'dim' }, 'Child of '), el('a', { href: url(p.father.id) }, p.father.roman)),
    el('h2', { className: p.gender == 'f' ? 'f' : '' }, el('a', { href: p.same ? withSame(p.id, ...p.same) : url(p.id), className: 'main' }, p.roman), p.name != p.roman && el('span', { className: 'deva' }, p.name)),
    p.spelled?.length ? el('p', { className: 'dim' }, `Also spelled ${p.spelled.slice(0, 2).map(x => x.name).join(', ')}`) : null,
    p.wife && el('p', { className: 'wife' }, el('span', { className: 'dim' }, 'Married '), p.wife.name ? `${p.wife.name}, daughter of ${p.wife.father}` : `a daughter of ${p.wife.father}`, p.wife.mool && el('span', { className: 'dim' }, ` (${p.wife.mool})`)),
    p.children ? el('p', { className: 'down' }, el('span', { className: 'dim' }, p.children > 1 ? 'Children ' : 'Child '), lines(p.some_children), p.children > p.some_children.length && el('span', { className: 'dim' }, ` and ${p.children - p.some_children.length} more`)) : null),
    el('footer', {}, el('span', {}, about || 'Mool not recorded'), srcBtn(p.roman, p.books, p.id)))
}
const UP = ['Father', 'Grandfather', 'Great-grandfather'], upName = i => UP[i] || `${i + 1} generations up`
/* A gotra or mool menu: a plain select whose choices follow the search. */
function menu(name, label, value, change) {
  const pick = el('select', { name, onchange: change }); let drawn = false; const draw = (rows, counts, plain) => {
    const now = drawn ? pick.value : value || '', list = rows.filter(r => r.id == now || (counts ? counts[r.id] : r.people)).map(r => ({ ...r, n: counts ? counts[r.id] || 0 : r.people })).sort((a, b) => a.roman.localeCompare(b.roman))
    pick.replaceChildren(el('option', { value: '' }, `Any ${label.toLowerCase()}`), ...list.map(r => el('option', { value: r.id }, `${r.roman} · ${r.name}${plain ? '' : ` (${num(r.n)})`}`))); pick.value = now; drawn = true; pick.classList.toggle('set', !!now) }
  return { box: el('label', {}, label, pick), draw, pick }
}
/* The family line: father, then as many older ancestors as someone knows. */
function lineBox(names, change) {
  const row = el('div', { className: 'line' }), add = el('button', { type: 'button', className: 'add' }), vals = () => [...row.querySelectorAll('input')].map(i => i.value.trim())
  const label = () => { const n = row.querySelectorAll('input').length; add.hidden = n >= 10; add.textContent = n < 3 ? `+ ${upName(n)}` : '+ Older ancestor' }
  const box = (v, i) => el('label', {}, upName(i), el('input', { value: v, autocomplete: 'off', maxLength: 100, placeholder: i ? 'Leave blank if unknown' : '' }))
  row.append(...(names.length ? names : ['']).map(box), add); label()
  add.onclick = () => { const b = box('', row.querySelectorAll('input').length); add.before(b); label(); b.querySelector('input').focus() }
  row.oninput = change; return { row, vals }
}
async function results(me) {
  await browse(); if (me != turn) return; listAt = here() + location.search
  const a = new URLSearchParams(location.search), out = el('div', { className: 'cards' }), head = el('h1', {}), count = el('p', { role: 'status', className: 'dim' }), near = el('p', { className: 'near dim' }), more = el('button', { className: 'btn', hidden: true }, 'Show more people'); let offset = 0, run = 0, t
  const q0 = a.get('q') || '', linked = a.get('linked') || '', soon = () => { clearTimeout(t); t = setTimeout(load, 250) }; document.title = `${q0 || 'Search'} · Mithila Panji`
  const gotra = menu('gotra', 'Gotra', a.get('gotra'), () => load()), mool = menu('mool', 'Mool', a.get('mool'), () => load()), village = el('input', { value: a.get('place') || '', autocomplete: 'off', oninput: soon }), up = lineBox(a.getAll('line').length ? a.getAll('line') : [a.get('father') || ''], soon)
  const clear = el('button', { type: 'button', className: 'more', onclick: () => nav('/search?' + new URLSearchParams({ q: q0 })) }, 'Clear filters')
  gotra.draw(facets.gotra); mool.draw(facets.mool)
  const f = el('form', { className: 'filters', ariaLabel: 'Narrow the results', onsubmit: e => { e.preventDefault(); load() } }, gotra.box, mool.box, el('label', {}, 'Village', village), up.row, clear)
  main.replaceChildren(el('div', { className: 'res' }, head, count, f, near, out, more))
  const part = (r, n, two) => el('h2', { className: 'part' }, two ? `${n == r.asked ? `All ${n}` : `${n} of your ${r.asked}`} names, if two entries for ${two} mean the same man` : n == r.asked ? `All ${n} names, in this order` : `${n} of your ${r.asked} names, in this order`)
  async function load(add) {
    const line = up.vals(); while (line.length && !line.at(-1)) line.pop()
    const q = new URLSearchParams([['q', q0], ['gotra', gotra.pick.value], ['mool', mool.pick.value], ['place', village.value], ['linked', linked]].filter(x => x[1].trim())); line.forEach(x => q.append('line', x)); const mine = ++run
    if (!add) { offset = 0; listAt = '/search?' + q; history.replaceState(0, '', full(listAt)) }
    const m = facets.mool.find(x => x.id == mool.pick.value), g = facets.gotra.find(x => x.id == gotra.pick.value); head.textContent = q0 || (m ? `${m.roman} mool` : g ? `${g.roman} gotra` : 'Search the Panji'); clear.hidden = !(m || g || village.value.trim() || line.length)
    if (!q.size) { out.replaceChildren(); near.replaceChildren(); more.hidden = true; count.textContent = 'Type a name above, or use the filters.'; return }
    q.set('offset', offset); q.set('limit', 24); const r = await get('/api/search?' + q).catch(() => null); if (mine != run || me != turn) return; if (!r) { count.textContent = 'Search is not working right now. Please try again.'; return }
    if (!add) { out.replaceChildren(); const plain = !r.filters && (q0 || line.length || village.value.trim()); gotra.draw(facets.gotra, r.filters?.gotra, plain); mool.draw(facets.mool, r.filters?.mool, plain)
      count.textContent = !r.total ? '' : r.asked ? r.best == r.asked ? `${many(r.total, 'family line', 'family lines')} with every name you gave.` : `The books don't link all ${r.asked} names in one line. ${r.results[0]?.same || add ? 'Two entries may fit together.' : 'These are the longest parts found.'}` : `${num(r.total)}${r.capped ? '+' : ''} ${r.total == 1 ? 'person' : 'people'}. ${r.note || ''}`
      near.replaceChildren(...(r.total && r.similar.length && (r.note || r.total < 5) ? ['Similar names: ', ...r.similar.slice(0, 4).flatMap((s, i) => [i ? ', ' : '', el('a', { href: '/search?q=' + encodeURIComponent(s.roman) }, s.roman)])] : [])) }
    let last = add ? out.dataset.n : ''; for (const p of r.results) { const k = p.matched && p.matched + (p.same_name || ''); if (k && k != last) { out.append(part(r, p.matched, p.same_name)); last = k } out.append(card(p)) } out.dataset.n = last
    offset += 24; more.hidden = offset >= Math.min(r.total, 2000)
    if (!r.total) out.append(el('div', { className: 'empty' }, el('h2', {}, 'No one found'), el('p', {}, r.asked ? 'No two of these names are linked in the books. Try another spelling, or remove a filter.' : clear.hidden ? 'Try another spelling, or an older ancestor.' : 'Try another spelling, or remove a filter.'), r.similar.length ? el('p', { className: 'near' }, 'Similar names: ', r.similar.slice(0, 4).flatMap((s, i) => [i ? ', ' : '', el('a', { href: '/search?q=' + encodeURIComponent(s.roman) }, s.roman)])) : null))
  }
  more.onclick = () => load(true); load()
}

/* ---------- one person's details ---------- */
const glow = id => ({ onpointerenter: () => canvas?.light(id), onpointerleave: () => canvas?.light(null) })
const link = p => el('a', { href: url(p.id), ...glow(p.id) }, el('b', {}, p.roman), p.name != p.roman && el('span', { className: 'deva' }, p.name))
const inline = p => el('a', { href: url(p.id), ...glow(p.id) }, p.roman)
function group(title, rows, me, how) { if (!rows.length) return null; const ul = el('ul'), draw = n => ul.replaceChildren(...rows.slice(0, n).map(p => el('li', {}, link(p), me && p.books?.length ? srcBtn(how(p), p.books, me.id, p.id) : null)), ...rows.length > n ? [el('li', {}, el('button', { className: 'more', onclick: () => draw(999) }, `Show ${rows.length - n} more`))] : []); draw(8); return el('section', { className: 'grp' }, el('h3', {}, rows.length > 1 ? `${title} (${rows.length})` : title), ul) }
const join = xs => xs.flatMap((x, i) => [i ? i == xs.length - 1 ? ' and ' : ', ' : '', inline(x)])
const daughterOf = m => m.wife_father ? ['daughter of ', inline(m.wife_father), m.wife_father.mool_roman ? ` (${m.wife_father.mool_roman})` : ''] : ['her father is not recorded']
function weddings(p) {
  const w = p.marriages, card = (title, rows, line, kids) => rows.length ? el('section', { className: 'grp' }, el('h3', {}, rows.length > 1 ? `${title[1]} (${rows.length})` : title[0]), rows.map(m => el('div', { className: 'wedd' }, el('p', {}, line(m)), kids && m.children.length ? el('small', {}, 'Children: ', join(m.children)) : null, m.with && m.books?.length ? srcBtn('This marriage', m.books, p.id, m.with) : null))) : null
  const her = m => m.wife ? [inline(m.wife), ', ', daughterOf(m)] : ['A ', daughterOf(m)]
  return { mother: card(['Mother', 'Mothers'], w.mother ? [w.mother] : [], her), wives: card(['Wife', 'Wives'], w.wives, her, w.wives.length > 1), husbands: card(['Husband', 'Husbands'], w.husbands, m => m.husband ? [inline(m.husband), m.husband.mool_roman ? ` (${m.husband.mool_roman})` : ''] : 'Not recorded', 1),
    daughters: card(['Daughter who married', 'Daughters who married'], w.daughters, m => [m.wife ? inline(m.wife) : 'A daughter', m.husband ? [', married ', inline(m.husband), m.husband.mool_roman ? ` (${m.husband.mool_roman})` : ''] : ''], 1) }
}
function details(p) {
  const father = p.parents.find(x => x.kind == 'father'), wed = weddings(p), body = el('div'), child = x => `${x.roman}, child of ${p.roman}`
  const wider = [group('Grandchildren', p.grandchildren), group("Father's brothers and sisters", p.uncles), group("Brothers' and sisters' children", p.nephews)].filter(Boolean)
  const kin = [father && group('Father', [father], p, x => `${p.roman}, child of ${x.roman}`), wed.mother, wed.wives, wed.husbands, group('Children', p.children, p, child), wed.daughters, group('Brothers and sisters', p.siblings, p, x => `${p.roman} and ${x.roman}`), wider.length && el('details', { className: 'wider' }, el('summary', {}, 'Wider family'), wider)].filter(Boolean)
  const T = { Family: () => kin.length ? kin : [el('p', { className: 'dim', style: 'padding:14px 0' }, 'This entry names no relatives.')], Sources: () => { const box = el('div', {}, el('p', { className: 'dim' }, 'Looking it up…')); ask(p.id).then(e => box.replaceChildren(placesList(e, 4), ...(p.matches.length ? [group('May be the same person', p.matches)] : []))).catch(() => box.replaceChildren('The sources could not be loaded.')); return [box] } }
  const tabs = el('div', { className: 'tabs', role: 'tablist' }), show = t => { details.tab = t; body.replaceChildren(...T[t]().filter(Boolean)); for (const b of tabs.children) b.ariaSelected = String(b.dataset.t == t) }
  tabs.append(...Object.keys(T).map(t => { const b = el('button', { role: 'tab', onclick: () => show(t) }, t == 'Sources' ? `Sources (${p.places})` : t); b.dataset.t = t; return b })); show(details.tab || 'Family')
  const lived = l => !l ? [] : l.kind == 'estimate' ? [['Born', `about ${Math.round(l.born / 10) * 10}`]] : [['Born', l.kind == 'reign' ? `about ${l.born}, worked out from his reign` : (l.give > 2 ? 'about ' : '') + l.born], ['Died', l.died], ['Dates from', [l.source, l.note].filter(Boolean).join('. ')]]
  const facts = [...lived(p.life), ['Mool', both(p.mool_roman, p.mool) + (p.mool_inferred ? ', likely' : '')], ['Branch', p.branch && p.branch != p.mool && both(p.branch_roman, p.branch)], ['Gotra', both(p.gotra_roman, p.gotra)], ['Village', p.place && p.place != p.mool && both(p.place_roman, p.place)], ['Occupation', p.occupation && both(p.occupation_english, p.occupation)], ['Education', p.education && both(p.education_english, p.education)], ['Title', p.titles], ['Also called', both(p.alias_roman, p.alias)], ['Also spelled', p.spelled?.length && p.spelled.map(x => both(x.roman, x.name)).join(', ')]].filter(x => x[1])
  return el('div', { className: 'who' }, el('div', { className: 'top' }, leaf(p), el('div', {}, el('h1', {}, p.roman), p.name != p.roman && el('div', { className: 'deva' }, p.name))), el('dl', { className: 'facts' }, facts.flatMap(([k, v]) => [el('dt', {}, k), el('dd', {}, v)])), tabs, body)
}

/* ---------- where the books stop: carry the line on through another entry ---------- */
const SAME = () => (new URLSearchParams(location.search).get('same') || '').split('~'), withSame = (id, a, b) => url(id) + '?' + new URLSearchParams({ same: a + '~' + b })
const contList = (p, rows) => { const ul = el('div', { className: 'conts' }), draw = n => ul.replaceChildren(...rows.slice(0, n).map(x => el('a', { href: withSame(p.id, p.top.id, x.id) }, el('b', {}, `Son of ${x.line[0]}`), x.line.length > 1 && el('small', {}, `, son of ${x.line.slice(1).join(', son of ')}`), x.page_reference && el('em', { className: 'led' }, 'Page reference'))), ...(rows.length > n ? [el('button', { className: 'more', onclick: () => draw(999) }, `Show ${rows.length - n} more`)] : [])); draw(6); return ul }
const contText = p => `The entry that names ${p.top.roman} does not give his father. ${p.continues.some(x => x.page_reference) ? 'The book has a page number beside the name, and it leads to the entry marked below. It is probably him, but not proven. ' : ''}${p.continues.length > 1 ? `${p.continues.length} other entries name a man` : 'Another entry names a man'} of the same name and mool. If you know which is him, choose it to continue the tree.`
const bothPlaces = async (at, name, a, b) => { const body = el('div', { className: 'dim' }, 'Looking it up…'), box = openPop(at, [el('h3', {}, `Is this one ${name} or two?`), el('p', { className: 'dim' }, 'Two entries name him, and neither says they are the same man.'), body]); const e = await Promise.all([ask(a), ask(b)]).catch(() => null); if (popup != box) return; body.className = ''; body.replaceChildren(...(e ? e.flatMap((x, i) => [el('h4', {}, i ? 'Entry with his father' : 'Entry in this family'), placesList(x, 1)]) : ['The sources could not be loaded.'])) }
function contBox(p, b) {
  if (b) return el('section', { className: 'cont' }, el('h3', {}, `Continued past ${p.top.roman}, not proven`), el('p', {}, `The dashed line is right only if both entries mean the same ${p.top.roman}. ${b.page_reference ? 'A page number in the book leads there, but nothing else confirms it.' : 'The books do not say so.'}`), el('button', { className: 'more', onclick() { bothPlaces(this, p.top.roman, p.top.id, b.id) } }, 'Compare the two entries'), el('a', { className: 'undo', href: url(p.id) }, 'Undo'))
  return p.continues.length ? el('section', { className: 'cont' }, el('h3', {}, `The line stops at ${p.top.roman}`), el('p', {}, contText(p)), contList(p, p.continues)) : null
}

/* ---------- the family tree page ---------- */
async function person(id, me) {
  const [p, g] = await Promise.all([get('/api/person/' + enc(id)), get('/api/graph/' + enc(id))]).catch(() => []); if (me != turn) return
  const [from, to] = SAME(), fits = p && from == p.top.id && p.continues.some(x => x.id == to), [b, bg] = fits ? await Promise.all([get('/api/person/' + enc(to)), get(`/api/graph/${enc(to)}?up=6&down=0`)]).catch(() => []) : []; if (me != turn) return
  if (!p) { canvas = null; main.replaceChildren(el('div', { className: 'empty' }, el('h2', {}, 'We could not find this person'), el('p', { style: 'margin-top:14px' }, el('a', { className: 'btn', href: '/' }, 'Search again')))); return }
  document.title = `${p.roman} · Mithila Panji`; let page = $('.exp')
  if (!page || !canvas) {
    const box = el('div', { className: 'canvas' }), wedb = el('button', { ariaPressed: 'true', onclick() { const on = this.ariaPressed != 'true'; this.ariaPressed = String(on); canvas.marriages(on) } }, 'Marriages')
    const k = (cls, t, two) => { const s = sv('svg', { viewBox: '0 0 28 12' }, sv('path', { class: 'e ' + cls, d: 'M1 6H27' }), two && sv('path', { class: 'e wed2', d: 'M1 6H27' })); return el('span', {}, s, t) }
    box.append(el('nav', { className: 'crumbs', ariaLabel: 'Line of descent' }), el('div', { className: 'key' }, k('', 'Son'), k('f', 'Daughter'), k('wed', 'Marriage', true)), el('div', { className: 'tools' }, wedb, el('button', { onclick: () => canvas.fit() }, 'Fit'), el('button', { ariaLabel: 'Zoom out', onclick: () => canvas.zoom(.77) }, '−'), el('button', { ariaLabel: 'Zoom in', onclick: () => canvas.zoom(1.3) }, '+')))
    main.replaceChildren(page = el('div', { className: 'exp' }, box, el('aside', { className: 'side', ariaLabel: 'Details' })))
    canvas = new FamilyCanvas(box, { reduce, open: i => nav(url(i)), maybe: (n, at) => openPop(at, [el('h3', {}, `The line stops at ${n.roman}`), el('p', { className: 'dim' }, contText(canvas.person)), contList(canvas.person, canvas.person.continues)]), pick: person1, pickLine: line1, expand: async i => { const x = await get(`/api/graph/${enc(i)}?up=1&down=1`).catch(() => null); if (x && canvas) canvas.show(x, { focus: canvas.focus, keep: true, from: i }) } })
  }
  closePop(); canvas.person = p; const end = g.nodes.find(n => n.id == p.top.id); if (end && !b) end.maybe = p.continues.length; canvas.show(g)
  if (b) { if (!canvas.get(p.top.id)) { const more = await get(`/api/graph/${enc(id)}?up=6&down=2`).catch(() => null); if (me != turn) return; if (more) canvas.show(more) } if (canvas.get(p.top.id)) { canvas.join(bg, p.top.id, b.id); canvas.fit() } }
  const c = page.querySelector('.crumbs'); c.replaceChildren(...(b ? b.line.map(x => el('a', { href: url(x.id), className: 'gap' }, x.roman)) : []), ...p.line.map(x => el('a', { href: b ? withSame(x.id, p.top.id, b.id) : url(x.id) }, x.roman)), el('b', {}, p.roman)); c.scrollLeft = c.scrollWidth
  const side = page.querySelector('.side'); side.replaceChildren(details(p)); const cb = contBox(p, b); if (cb) side.querySelector('.tabs').before(cb); side.scrollTop = 0
}

/* a person or a line in the tree was clicked */
const nameOf = n => n.roman || `Daughter of ${n.father || 'an unnamed man'}`
async function person1(n, at) {
  const w = n.name ? null : canvas.wedOf.get(n.id), body = el('div', { className: 'dim' }, 'Looking it up…'), here = n.id == canvas.focus
  const box = openPop(at, [el('div', { className: 'top' }, leaf(n), el('div', {}, el('h3', {}, nameOf(n)), n.name && n.name != n.roman && el('span', { className: 'deva' }, n.name))), el('p', { className: 'dim' }, [n.mool_roman && `${n.mool_roman} mool`, n.occupation, !n.name && 'Her own name is not recorded'].filter(Boolean).join(' · ')), n.name && !here && el('a', { className: 'btn go', href: url(n.id) }, 'Show this family'), body]); at.classList.add('sel')
  const dad = canvas.dad.get(n.id), e = await (n.name ? ask(n.id) : w.husband && dad ? ask(w.husband, dad) : ask(w.husband || dad || w.children[0])).catch(() => null); if (popup != box) return
  body.className = ''; const other = [...new Set((n.name && e?.places || []).flatMap(x => x.marks))].filter(x => x != n.name); body.replaceChildren(other.length ? el('p', { className: 'dim' }, `Also spelled ${other.slice(0, 4).join(', ')}`) : '', ...(e?.places.length ? [el('h4', {}, e.total > 1 ? `Found in ${e.total} places` : 'Found in'), placesList(e, 2)] : ['No source found.']))
}
function line1(ids, e) {
  const hop = canvas.links.find(l => l.maybe && l.father == ids[0] && l.child == ids[1]); if (hop) return bothPlaces({ left: e.clientX, right: e.clientX, top: e.clientY }, canvas.get(ids[1]).roman, ...hop.maybe)
  const [a, b] = ids.map(i => canvas.get(i)), at = { left: e.clientX, right: e.clientX, top: e.clientY }, real = n => n.name ? n.id : canvas.wedOf.get(n.id)?.husband, wed = canvas.wedOf.get(b.id)?.husband == a.id
  if (wed) return showSource(at, `${a.roman} married ${b.roman || nameOf(b).replace('Daughter', 'a daughter')}`, a.id, canvas.dad.get(b.id) || (b.name ? b.id : null))
  showSource(at, `${nameOf(b)}${b.name ? `, child of ${nameOf(a).replace('Daughter', 'a daughter')}` : ''}`, real(a), real(b))
}

/* ---------- pages ---------- */
function route() {
  const me = ++turn, path = here(), q = new URLSearchParams(location.search), m = path.match(/^\/person\/(.+)$/), at = m ? 'map' : path == '/' && !q.size ? 'home' : 'page'
  document.body.className = at; main.className = at; if (!m) canvas = null; if (at != 'home') finder($('#topfind'), q.get('q') || '')
  for (const a of document.querySelectorAll('header nav a')) a.getAttribute('href') == full(path) ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current')
  const oops = () => { if (me == turn) main.replaceChildren(el('div', { className: 'empty' }, el('h2', {}, 'This page could not load'), el('p', {}, window.ASK ? 'Please check your internet connection, then reload.' : 'Please check that the server is running, then reload.'))) }
  if (m) person(m[1].split('/').map(decodeURIComponent).join('/'), me).catch(oops); else (path == '/mools' ? me => groups('mool', me) : path == '/gotras' ? me => groups('gotra', me) : path == '/villages' ? villages : at == 'home' ? home : results)(me).catch(oops)
}
function nav(to) { closePop(); history.pushState(0, '', full(to)); route(); scrollTo(0, 0) }
addEventListener('popstate', () => { closePop(); route() })
document.addEventListener('click', e => { const a = e.target.closest?.('a[href]'); if (!a || a.target || e.metaKey || e.ctrlKey || e.shiftKey || a.origin != location.origin || a.pathname.startsWith('/api/') || !(a.pathname + '/').startsWith(BASE + '/')) return; e.preventDefault(); nav(a.getAttribute('href')) })
route()
