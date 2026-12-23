/* The family canvas: lays out a family by generation, keeps couples side by side, and moves people smoothly as it changes. */
const NS = 'http://www.w3.org/2000/svg'
const sv = (t, a = {}, ...kids) => { const e = document.createElementNS(NS, t); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); e.append(...kids.filter(Boolean)); return e }
/* '1880–1938', 'b. 1957', 'c. 1550–1607', or 'c. 1870' for an estimate */
const years = l => { if (!l) return ''; const b = l.kind == 'estimate' ? Math.round(l.born / 10) * 10 : l.born, about = l.give > 2; return l.died ? `${about ? 'c. ' : ''}${b}–${l.died}` : `${about ? 'c. ' : 'b. '}${b}` }
const cut = (s, n) => s.length > n ? s.slice(0, n - 1) + '…' : s

class FamilyCanvas {
  W = 142; H = 64; GAP = 26; AX = 0
  constructor(box, { open, pick, pickLine, expand, maybe, reduce }) {
    Object.assign(this, { box, open, pick, pickLine, expand, maybe, still: reduce, nodes: new Map(), links: [], weds: [], k: 1, tx: 0, ty: 0, showWeds: true })
    this.svg = sv('svg', { role: 'group', 'aria-label': 'Family tree' }); this.g = sv('g'); this.eg = sv('g'); this.hg = sv('g'); this.ng = sv('g')
    this.g.append(this.eg, this.hg, this.ng); this.ax = sv('g', { class: 'ax' }); this.svg.append(this.g, this.ax); box.prepend(this.svg); this.pointer()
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
    const yr = years(n.life), up1 = yr ? 9 : 0, t = (y, s, c) => { const e = sv('text', { y, class: c }); e.textContent = s; el.append(e) }
    if (un) { t(-4, 'Daughter of', 's'); t(14, cut(n.father || 'name unknown', 17)) } else { t((n.name != n.roman ? -3 : 5) - up1, cut(n.roman, 17)); n.name != n.roman && t(16 - up1, cut(n.name, 18), 's'); yr && t(n.name != n.roman ? 24 : 18, yr, 'y' + (n.life.kind == 'estimate' ? '' : ' sure')) }
    const tip = sv('title'); tip.textContent = un ? `Her own name is not recorded. Father: ${n.father || 'unknown'}` : [n.roman, n.name, n.mool_roman, n.life && (n.life.kind == 'estimate' ? `Born about ${years(n.life).slice(3)}, an estimate` : years(n.life))].filter(Boolean).join(' · '); el.append(tip)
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
    this.scale(place, dy); this.routes = routes; this.fixed = fixed; for (const p of fixed.values()) { p.x += dx; p.y += dy }
    for (const n of this.nodes.values()) { const p = place.get(n.id); n.X = (p || base).x + dx; n.Y = (p || base).y + dy; n.O = p ? 1 : 0; n.el.style.pointerEvents = p ? '' : 'none' }
  }
  /* The years down the left side: one mark per generation, the middle birth year of the people in it. */
  scale(place, dy) {
    const rows = new Map; for (const [id, p] of place) { const l = this.get(id)?.life, y = Math.round(p.y + dy); if (l) (rows.get(y) || rows.set(y, []).get(y)).push(l.born) }
    this.rows = [...rows].sort((a, b) => a[0] - b[0]).map(([y, b]) => ({ y, year: Math.round(b.sort((p, q) => p - q)[b.length >> 1] / 10) * 10 }))
    this.rows = this.rows.filter((r, i, all) => !i || r.year > Math.max(...all.slice(0, i).map(q => q.year)))
    this.AX = this.rows.length ? 66 : 0; this.ax.replaceChildren(); if (!this.AX) return
    this.ax.append(sv('rect', { width: this.AX, height: 9999 })); const tip = sv('title'); tip.textContent = 'About when each generation was born'; this.ax.append(tip)
    for (const r of this.rows) { const t = sv('text', { x: 10, y: 5 }); t.textContent = r.year; r.el = sv('g', {}, t, sv('path', { d: `M${this.AX - 13} 0h13` })); this.ax.append(r.el) }
  }
  run() { cancelAnimationFrame(this.raf); if (this.still) { for (const n of this.nodes.values()) { n.x = n.X; n.y = n.Y; n.o = n.O } this.paint(); return }
    const tick = () => { let go = false; for (const n of this.nodes.values()) { if (n == this.heldNow) { go = true; continue } const dx = n.X - n.x, dy = n.Y - n.y, d = n.O - n.o; n.vx = ((n.vx || 0) + dx * .045) * .76; n.vy = ((n.vy || 0) + dy * .045) * .76; n.x += n.vx; n.y += n.vy; n.o += d * .14; if (Math.abs(dx) + Math.abs(dy) + Math.abs(n.vx) + Math.abs(d) * 9 > .25) go = true }
      if (this.fly) { const f = this.fly; for (const k of ['tx', 'ty', 'k']) this[k] += (f[k] - this[k]) * .13; if (Math.abs(f.tx - this.tx) + Math.abs(f.ty - this.ty) + Math.abs(f.k - this.k) * 99 < .4) this.fly = null; else go = true }
      this.paint(); if (go) this.raf = requestAnimationFrame(tick) }; tick() }
  paint() {
    this.g.setAttribute('transform', `translate(${this.tx},${this.ty})scale(${this.k})`)
    for (const n of this.nodes.values()) { n.el.setAttribute('transform', `translate(${n.x},${n.y})`); n.el.style.opacity = n.o > .98 ? '' : n.o }
    let last = -99; for (const r of this.rows || []) { const y = r.y * this.k + this.ty, ok = y - last > 24; if (ok) last = y; r.el.setAttribute('transform', `translate(0,${y})`); r.el.style.display = ok ? '' : 'none' }
    const at = i => this.nodes.get(i) || this.fixed.get(i)
    for (const e of this.edges) { const r = this.routes.get(e.name), show = r && Math.min(...e.ids.map(i => this.get(i).o)) >= .4; e.el.style.display = e.hit.style.display = show ? '' : 'none'; if (show) { const d = wire(r.map(([a, dx, b, dy]) => [at(a).x + dx, at(b).y + dy])); e.el.setAttribute('d', d); e.hit.setAttribute('d', d) } }
  }
  to(v) { if (this.still) { Object.assign(this, v); this.paint() } else { this.fly = { tx: this.tx, ty: this.ty, k: this.k, ...v }; this.run() } }
  centre(id) { const n = this.get(id), { clientWidth: w, clientHeight: h } = this.box; if (!n) return; const v = this.whole(); if (v.k >= (w < 600 ? .6 : .72)) return this.to(v); const near = [n, this.get(this.dad.get(id)), this.get(this.mum.get(id)), ...(this.wives.get(id) || []).slice(0, 2).map(i => this.get(i))].filter(x => x?.O).map(x => x.X), a = Math.min(...near) - 90, b = Math.max(...near) + 90
    const k = Math.max(.5, Math.min(w < 600 ? .8 : 1, (w - this.AX) / (b - a))), mid = b - a <= (w - this.AX) / k + 1 ? (a + b) / 2 : n.X; this.to({ k, tx: (w + this.AX) / 2 - mid * k, ty: h * .47 - n.Y * k }) }
  fit() { this.to(this.whole()) }
  whole() { const on = [...this.nodes.values()].filter(n => n.O), xs = on.map(n => n.X), ys = on.map(n => n.Y), { clientWidth: w, clientHeight: h } = this.box, a = Math.min(...xs) - 90, b = Math.max(...xs) + 90, c = Math.min(...ys) - 60, d = Math.max(...ys) + 60, k = Math.max(.12, Math.min(1, (w - this.AX) / (b - a), (h - 130) / (d - c))); return { k, tx: (w + this.AX) / 2 - (a + b) / 2 * k, ty: h / 2 - (c + d) / 2 * k } }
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
