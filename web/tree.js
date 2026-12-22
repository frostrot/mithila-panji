/* The family canvas: lays out a family by generation, keeps couples side by side, and moves people smoothly as it changes. */
const NS = 'http://www.w3.org/2000/svg'
const sv = (t, a = {}, ...kids) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...kids.filter(Boolean)); return e }
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s

class FamilyCanvas {
  W = 142; H = 52; GAP = 26
  constructor(box, { open, pick, pickLine, expand, maybe, reduce }) {
    Object.assign(this, { box, open, pick, pickLine, expand, maybe, still: reduce, nodes: new Map(), links: [], weds: [], k: 1, tx: 0, ty: 0, showWeds: true })
    this.svg = sv('svg', { role: 'group', 'aria-label': 'Family tree' }); this.g = sv('g'); this.eg = sv('g'); this.hg = sv('g'); this.ng = sv('g')
    this.g.append(this.eg, this.hg, this.ng); this.svg.append(this.g); box.prepend(this.svg); this.pointer()
    let w = box.clientWidth, h = box.clientHeight; new ResizeObserver(() => { const dx = (box.clientWidth - w) / 2, dy = (box.clientHeight - h) / 2; w = box.clientWidth; h = box.clientHeight; if (!this.nodes.size || !dx && !dy) return; for (const v of [this, this.fly]) if (v) { v.tx += dx; v.ty += dy } this.paint() }).observe(box)
  }
  /* data: the answer of /api/graph. keep: add to what is drawn instead of replacing it. */
  show(data, { focus = data.root, keep = false, from = null } = {}) {
    const shift = keep && this.nodes.get(data.root)?.generation || 0, old = this.nodes, near = old.get(from || data.root)
    if (!keep) this.nodes = new Map()
    for (const n of data.nodes) {
      const was = old.get(n.id), at = was || near || { x: 0, y: 0 }
      if (keep && was) { was.has_father ||= n.has_father; continue }
      this.nodes.set(n.id, { ...n, generation: n.generation + shift, x: at.x, y: at.y, el: was?.el, o: was ? 1 : 0 })
    }
    if (!keep) for (const [id, n] of old) if (!this.nodes.has(id) && n.el) { n.el.onblur = n.el.onpointerleave = null; n.el.remove() }
    const key = l => l.father + '>' + l.child, wk = w => w.wife
    const merge = (a, b, f) => [...new Map([...(keep ? a : []), ...b].map(x => [f(x), x])).values()]
    this.links = merge(this.links, data.links, key); this.weds = merge(this.weds, data.marriages, wk)
    this.focus = focus; this.build(); this.solve(keep && (from || focus)); if (!keep) this.centre(focus); this.run()
  }
  get(id) { return this.nodes.get(id) }
  /* Carry a line on through another entry: b is drawn as a, and the link to b's father is marked as a possibility. */
  join(x, a, b) {
    const is = i => i == b ? a : i
    this.show({ ...x, root: a, nodes: x.nodes.filter(n => n.id != b), links: x.links.map(l => ({ ...l, father: is(l.father), child: is(l.child), maybe: l.child == b ? [a, b] : null })), marriages: x.marriages.map(w => ({ ...w, husband: is(w.husband), children: w.children.map(is) })) }, { focus: this.focus, keep: true, from: a })
  }
  visible(n) { return this.showWeds || !n.viaWed }
  build() {
    this.wedOf = new Map(this.weds.map(w => [w.wife, w])); this.wives = new Map
    for (const w of this.weds) if (this.nodes.has(w.husband) && this.nodes.has(w.wife)) (this.wives.get(w.husband) || this.wives.set(w.husband, []).get(w.husband)).push(w.wife)
    this.dad = new Map(this.links.map(l => [l.child, l.father])); this.kids = new Map
    for (const l of this.links) if (this.nodes.has(l.father) && this.nodes.has(l.child)) (this.kids.get(l.father) || this.kids.set(l.father, []).get(l.father)).push(l.child)
    this.mum = new Map; for (const w of this.weds) for (const c of w.children) this.mum.set(c, w.wife)
    /* reached only through a marriage: hidden when marriages are switched off */
    const blood = new Set([this.focus]), todo = [this.focus]
    while (todo.length) { const i = todo.pop(); for (const j of [this.dad.get(i), ...(this.kids.get(i) || [])]) if (j && !blood.has(j) && this.nodes.has(j) && !(j.startsWith('w:'))) { blood.add(j); todo.push(j) } }
    for (const n of this.nodes.values()) n.viaWed = !blood.has(n.id)
    for (const n of this.nodes.values()) this.draw(n)
    /* One path per link. Daughters first, then sons, then marriages, so a shared stretch has one clean colour. */
    this.eg.replaceChildren(); this.hg.replaceChildren(); this.edges = []
    const add = (z, cls, ids, name) => this.edges.push({ z, cls, ids, name })
    for (const l of this.links) { const b = this.get(l.child); if (b && this.nodes.has(l.father)) add(l.maybe ? 2 : b.gender == 'f' ? 0 : 1, (b.gender == 'f' ? 'f' : '') + (l.maybe ? ' maybe' : l.soft ? ' soft' : ''), [l.father, l.child], `l:${l.father}>${l.child}`) }
    for (const w of this.weds) { if (!this.nodes.has(w.wife)) continue
      for (const c of w.children) if (this.nodes.has(c)) add(0, 'f', [w.wife, c], `m:${w.wife}>${c}`)
      if (this.nodes.has(w.husband)) for (const [z, cls] of [[3, 'wed' + (w.soft ? ' soft' : '')], [4, 'wed2']]) add(z, cls, [w.husband, w.wife], `w:${w.husband}>${w.wife}`) }
    this.edges.sort((a, b) => a.z - b.z)
    for (const e of this.edges) { e.el = sv('path', { class: 'e ' + e.cls }); e.hit = sv('path', { class: 'hit' }); this.eg.append(e.el); this.hg.append(e.hit); e.hit.onclick = ev => { if (!this.moved) this.pickLine(e.ids, ev) }; e.hit.onpointerenter = () => this.over(e.name, true); e.hit.onpointerleave = () => this.over(e.name, false) }
  }
  over(name, on) { for (const e of this.edges) if (e.name == name) { e.el.classList.toggle('over', on); if (on) this.eg.append(e.el) } if (!on) this.restack() }
  restack() { this.eg.append(...this.edges.map(e => e.el)) }
  draw(n) {
    if (n.el) { n.el.onblur = n.el.onpointerleave = null; n.el.remove() } const un = !n.name, f = n.gender == 'f'
    const el = n.el = sv('g', { class: 'n' + (f ? ' f' : '') + (un ? ' un' : '') + (n.id == this.focus ? ' me' : ''), tabindex: 0, role: 'button', 'aria-label': n.roman || `Daughter of ${n.father || 'an unnamed man'}` })
    el.append(sv('rect', { class: 'bx', x: -this.W / 2, y: -this.H / 2, width: this.W, height: this.H, rx: f ? 26 : 10 }))
    const t = (y, s, c) => { const e = sv('text', { y, class: c }); e.textContent = s; el.append(e) }
    if (un) { t(-4, 'Daughter of', 's'); t(14, cut(n.father || 'name unknown', 17)) } else { t(n.name != n.roman ? -3 : 5, cut(n.roman, 17)); n.name != n.roman && t(16, cut(n.name, 18), 's') }
    const tip = sv('title'); tip.textContent = un ? `Her own name is not recorded. Father: ${n.father || 'unknown'}` : [n.roman, n.name, n.mool_roman].filter(Boolean).join(' · '); el.append(tip)
    const seen = (this.kids.get(n.id) || []).filter(c => !c.startsWith('w:')).length, down = Math.max(0, (n.children || 0) - seen), up = n.has_father && !this.nodes.has(this.dad.get(n.id))
    const plus = (y, s, label, act = () => this.expand(n.id)) => { const p = sv('g', { class: 'plus', transform: `translate(0,${y})`, role: 'button', tabindex: 0, 'aria-label': label }, sv('circle', { r: 11 })); const e = sv('text', { y: 4.5 }); e.textContent = s; const ti = sv('title'); ti.textContent = label; p.append(e, ti); const go = ev => { ev.stopPropagation(); if (!this.moved) act() }; p.onclick = go; p.onkeydown = e => { if (e.key == 'Enter') go(e) }; el.append(p) }
    if (!un && down) plus(this.H / 2 + 9, down > 9 ? '9+' : down, `Show ${down} more ${down > 1 ? 'children' : 'child'} of ${n.roman}`)
    if (!un && up) plus(-this.H / 2 - 9, '↑', `Show the father of ${n.roman}`)
    if (!un && !up && n.maybe && !this.dad.has(n.id)) plus(-this.H / 2 - 9, '?', `The books stop here. See who the father of ${n.roman} may be`, () => this.maybe(n, el))
    el.onclick = () => { if (!this.moved) this.pick(n, el) }; el.ondblclick = () => { if (!un) this.open(n.id) }; el.onkeydown = e => { if (e.key == 'Enter') this.pick(n, el) }
    el.onpointerenter = () => this.light(n.id); el.onpointerleave = () => this.light(null); el.onfocus = () => this.light(n.id); el.onblur = () => this.light(null)
    el.onpointerdown = e => { this.held = n; this.holdAt = [n.x, n.y] }
    this.ng.append(el)
  }
  light(id) {
    if (this.drag) return; const lit = new Set(id && this.nodes.has(id) ? [id] : [])
    if (lit.size) for (const e of this.edges) if (e.ids.includes(id)) e.ids.forEach(i => lit.add(i))
    if (lit.size) { const w = this.wedOf.get(id) || this.weds.find(w => w.husband == id); if (w) w.children.forEach(c => lit.add(c)); const m = this.mum.get(id); if (m) lit.add(m) }
    this.g.classList.toggle('focus', lit.size > 1)
    for (const n of this.nodes.values()) n.el.classList.toggle('lit', lit.has(n.id)); for (const e of this.edges) e.el.classList.toggle('lit', e.ids.every(i => lit.has(i)) && e.ids.includes(id))
    this.eg.append(...this.edges.filter(e => !e.el.classList.contains('lit')).map(e => e.el), ...this.edges.filter(e => e.el.classList.contains('lit')).map(e => e.el))
  }
  /* Asks layout.js where everyone goes. hold: someone who must not move on the screen while the others make room. */
  solve(hold) {
    const was = hold && this.get(hold), old = was?.O ? [was.X, was.Y] : null, on = [...this.nodes.values()].filter(n => this.visible(n)), seen = new Set(on.map(n => n.id))
    const { place, fixed, routes } = layoutFamily({ nodes: on, links: this.links, weds: this.weds.map(w => seen.has(w.husband) ? w : { ...w, husband: null }), W: this.W, H: this.H, GAP: this.GAP })
    const base = place.get(this.focus) || { x: 0, y: 0 }, now = old && place.get(hold), dx = now ? old[0] - now.x : 0, dy = now ? old[1] - now.y : -base.y
    this.routes = routes; this.fixed = fixed; for (const p of fixed.values()) { p.x += dx; p.y += dy }
    for (const n of this.nodes.values()) { const p = place.get(n.id); n.X = (p || base).x + dx; n.Y = (p || base).y + dy; n.O = p ? 1 : 0; n.el.style.pointerEvents = p ? '' : 'none' }
  }
  run() { cancelAnimationFrame(this.raf); if (this.still) { for (const n of this.nodes.values()) { n.x = n.X; n.y = n.Y; n.o = n.O } this.paint(); return }
    const tick = () => { let go = false; for (const n of this.nodes.values()) { if (n == this.heldNow) { go = true; continue } const dx = n.X - n.x, dy = n.Y - n.y, d = n.O - n.o; n.vx = ((n.vx || 0) + dx * .045) * .76; n.vy = ((n.vy || 0) + dy * .045) * .76; n.x += n.vx; n.y += n.vy; n.o += d * .14; if (Math.abs(dx) + Math.abs(dy) + Math.abs(n.vx) + Math.abs(d) * 9 > .25) go = true }
      if (this.fly) { const f = this.fly; for (const k of ['tx', 'ty', 'k']) this[k] += (f[k] - this[k]) * .13; if (Math.abs(f.tx - this.tx) + Math.abs(f.ty - this.ty) + Math.abs(f.k - this.k) * 99 < .4) this.fly = null; else go = true }
      this.paint(); if (go) this.raf = requestAnimationFrame(tick) }; tick() }
  paint() {
    this.g.setAttribute('transform', `translate(${this.tx},${this.ty})scale(${this.k})`)
    for (const n of this.nodes.values()) { n.el.setAttribute('transform', `translate(${n.x},${n.y})`); n.el.style.opacity = n.o > .98 ? '' : n.o }
    const at = i => this.nodes.get(i) || this.fixed.get(i)
    for (const e of this.edges) { const r = this.routes.get(e.name), show = r && Math.min(...e.ids.map(i => this.get(i).o)) >= .4; e.el.style.display = e.hit.style.display = show ? '' : 'none'; if (show) { const d = wire(r.map(([a, dx, b, dy]) => [at(a).x + dx, at(b).y + dy])); e.el.setAttribute('d', d); e.hit.setAttribute('d', d) } }
  }
  to(v) { if (this.still) { Object.assign(this, v); this.paint() } else { this.fly = { tx: this.tx, ty: this.ty, k: this.k, ...v }; this.run() } }
  centre(id) { const n = this.get(id), { clientWidth: w, clientHeight: h } = this.box; if (!n) return; const v = this.whole(); if (v.k >= (w < 600 ? .6 : .72)) return this.to(v); const near = [n, this.get(this.dad.get(id)), this.get(this.mum.get(id)), ...(this.wives.get(id) || []).slice(0, 2).map(i => this.get(i))].filter(x => x?.O).map(x => x.X), a = Math.min(...near) - 90, b = Math.max(...near) + 90
    const k = Math.max(.5, Math.min(w < 600 ? .8 : 1, w / (b - a))), mid = b - a <= w / k + 1 ? (a + b) / 2 : n.X; this.to({ k, tx: w / 2 - mid * k, ty: h * .47 - n.Y * k }) }
  fit() { this.to(this.whole()) }
  whole() { const on = [...this.nodes.values()].filter(n => n.O), xs = on.map(n => n.X), ys = on.map(n => n.Y), { clientWidth: w, clientHeight: h } = this.box, a = Math.min(...xs) - 90, b = Math.max(...xs) + 90, c = Math.min(...ys) - 60, d = Math.max(...ys) + 60, k = Math.max(.12, Math.min(1, w / (b - a), (h - 130) / (d - c))); return { k, tx: w / 2 - (a + b) / 2 * k, ty: h / 2 - (c + d) / 2 * k } }
  zoom(m, cx = this.box.clientWidth / 2, cy = this.box.clientHeight / 2, soft = true) { const b = this.fly || this, k = Math.max(.12, Math.min(2.2, b.k * m)), v = { k, tx: cx - (cx - b.tx) * k / b.k, ty: cy - (cy - b.ty) * k / b.k }; if (soft) this.to(v); else { this.fly = null; Object.assign(this, v); this.paint() } }
  marriages(on) { this.showWeds = on; this.solve(this.focus); this.fit() }
  pointer() {
    const pts = new Map, s = this.svg; let gap = 0
    s.onpointerdown = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); this.drag = [e.clientX, e.clientY, this.tx, this.ty]; this.moved = false; this.fly = null; if (pts.size == 2) { const [a, b] = [...pts.values()]; gap = Math.hypot(a[0] - b[0], a[1] - b[1]) } }
    s.onpointermove = e => { if (!pts.has(e.pointerId) || !this.drag) return; pts.set(e.pointerId, [e.clientX, e.clientY]); const r = s.getBoundingClientRect()
      if (pts.size == 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); this.moved = true; this.zoom(d / gap, (a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, false); gap = d; return }
      const dx = e.clientX - this.drag[0], dy = e.clientY - this.drag[1]; if (!this.moved && Math.hypot(dx, dy) < 5) return
      if (!this.moved) { this.moved = true; s.setPointerCapture(e.pointerId); s.classList.add('drag') }
      if (this.held) { const n = this.heldNow = this.held; n.x = this.holdAt[0] + dx / this.k; n.y = this.holdAt[1] + dy / this.k; this.run() } else { this.tx = this.drag[2] + dx; this.ty = this.drag[3] + dy; this.paint() } }
    s.onpointerup = s.onpointercancel = e => { pts.delete(e.pointerId); this.drag = this.held = this.heldNow = null; s.classList.remove('drag'); this.run() }
    s.addEventListener('wheel', e => { e.preventDefault(); const r = s.getBoundingClientRect(); if (e.ctrlKey || e.metaKey || !e.deltaX && Math.abs(e.deltaY) >= 100) this.zoom(Math.exp(-e.deltaY * (e.ctrlKey ? .01 : .002)), e.clientX - r.left, e.clientY - r.top, false); else { this.fly = null; this.tx -= e.deltaX; this.ty -= e.deltaY; this.paint() } }, { passive: false })
  }
}

/* The front page picture: one recorded family as a painted tree. Every leaf is a person. */
function paintedTree(t, { pick, name }) {
  const by = Object.fromEntries(t.nodes.map(n => [n.id, n])), kids = {}; for (const e of t.edges) if (by[e.child] && by[e.parent]) (kids[e.parent] ??= []).push(e.child)
  const seen = new Set, leaves = i => { if (seen.has(i)) return 0; seen.add(i); const k = kids[i] = (kids[i] || []).filter(c => !seen.has(c)); let s = 0; for (const c of k) s += leaves(c); return by[i].n = Math.max(1, s) }
  leaves(t.root); const deep = Math.max(...t.nodes.map(n => n.generation)), X = 330, Y = 520, R = 415 / deep, trunk = sv('g', { fill: 'none', stroke: '#f5b62e', 'stroke-linecap': 'round' }), lv = sv('g')
  const cols = [['#f5b62e', '#7a1023'], ['#fff6e6', '#a5122f'], ['#1f9a90', '#fff6e6'], ['#ff9a7a', '#7a1023']]; let c = 0, lo = 60, hi = 600
  const put = (i, a, b, px, py, pa, d) => { const m = (a + b) / 2, r = d ? Math.max(92 + (d - 1) * R * .93, (kids[i] || []).length ? 0 : 215 + (c % 3) * 34) : 0, x = X + Math.cos(m) * r * 1.08, y = Y - 60 - Math.sin(m) * r * .98 + (d ? 40 : 0)
    lo = Math.min(lo, x - 46); hi = Math.max(hi, x + 46)
    if (d) trunk.append(sv('path', { d: `M${px} ${py}C${px + Math.cos(pa) * R * .5} ${py - Math.sin(pa) * R * .5} ${x - Math.cos(m) * R * .4} ${y + Math.sin(m) * R * .4} ${x} ${y}`, 'stroke-width': Math.max(1.6, 11 - d * 2.1) }))
    let s = a; for (const k of kids[i] || []) { const w = (b - a) * by[k].n / by[i].n; put(k, s, s + w, x, y, d ? m : Math.PI / 2, d + 1); s += w }
    if (!d) return
    const [f, l] = cols[c++ % 4], big = (kids[i] || []).length ? .8 : 1.12, deg = -m * 180 / Math.PI
    const leaf = sv('g', {}, sv('path', { d: 'M0 0C6 -12 24 -13 36 0C24 13 6 12 0 0Z', fill: f }), sv('path', { d: 'M3 0H31M9 0l5 -6M15 0l5 -6.500M21 0l5 -5M9 0l5 6M15 0l5 6.500M21 0l5 5', stroke: l, 'stroke-width': 1.3, fill: 'none' }), sv('circle', { cx: 0, cy: 0, r: 3.2, fill: l, stroke: f }))
    const sway = sv('g', { class: 'sway', style: `transform-origin:${x}px ${y}px;animation-delay:${-(c * .37 % 4.5)}s` }, sv('g', { class: 'lf', tabindex: 0, role: 'link', 'aria-label': by[i].roman, transform: `translate(${x},${y})rotate(${deg})scale(${big})` }, leaf)), hit = sway.firstChild
    hit.onclick = () => pick(i); hit.onkeydown = e => { if (e.key == 'Enter') pick(i) }; hit.onpointerenter = hit.onfocus = () => name(by[i]); hit.onpointerleave = hit.onblur = () => name(null); lv.append(sway) }
  put(t.root, -.1 * Math.PI, 1.1 * Math.PI, X, Y - 60, Math.PI / 2, 0)
  const base = sv('path', { d: `M${X - 27} ${Y + 40}C${X - 12} ${Y - 5} ${X - 9} ${Y - 40} ${X - 5} ${Y - 62}H${X + 5}C${X + 9} ${Y - 40} ${X + 12} ${Y - 5} ${X + 27} ${Y + 40}Z`, fill: '#f5b62e' })
  const bark = sv('path', { d: [0, 1, 2, 3, 4, 5].map(i => `M${X - 19 + i * 2.6} ${Y + 32 - i * 13}q${19 - i * 2.600} 8 ${38 - i * 5.2} 0`).join(''), fill: 'none', stroke: '#7a1023', 'stroke-width': 2 })
  const fish = (x, y, k, f) => sv('g', { transform: `translate(${x},${y})scale(${k},1)` }, sv('path', { d: 'M-62 0C-34 -31 22 -31 48 0C22 31 -34 31 -62 0Z', fill: f }), sv('path', { d: 'M42 0C54 -8 66 -21 78 -22C71 -8 71 8 78 22C66 21 54 8 42 0Z', fill: '#f5b62e' }), sv('path', { d: 'M-38 -17q10 17 0 34M-25 -20q9 9 0 13.500q9 6.500 0 13.500q9 6.500 0 13M-9 -22q9 9 0 15q9 7 0 14q9 7 0 15M7 -20q9 9 0 13.500q9 6.500 0 13.500q9 6.500 0 13M22 -15q8 7 0 15q8 8 0 15M50 -5l17 -9M52 0h17M50 5l17 9', stroke: '#7a1023', 'stroke-width': 1.700, fill: 'none' }), sv('circle', { cx: -46, cy: -4, r: 6, fill: '#fff6e6', stroke: '#7a1023', 'stroke-width': 1.700 }), sv('circle', { cx: -46, cy: -4, r: 2.300, fill: '#7a1023' }))
  const wave = (y, o) => sv('path', { d: 'M-240 ' + y + 'q15 -15 30 0t30 0'.repeat(1) + 't30 0'.repeat(38), fill: 'none', stroke: '#fff6e6', 'stroke-width': 2.200, opacity: o })
  return sv('svg', { viewBox: `${lo} 0 ${hi - lo} 610`, role: 'group', 'aria-label': 'A recorded family drawn as a tree' }, trunk, base, bark, wave(562, .55), wave(578, .4), wave(594, .28), fish(178, 572, 1, '#1f9a90'), fish(482, 572, -1, '#ff9a7a'), lv)
}
