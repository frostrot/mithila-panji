/* Where every person and every line of a family tree goes. No drawing here, so tests/layout.test.js can check it on its own.

   Lines run like wires on a circuit board: down from the parents, along a lane between two generations, down to the child.
   - Each family gets its own lane, so two families' lines may cross but never run on top of each other.
   - The space between generations grows with the number of lanes.
   - A line that skips a generation keeps a free column in every row it passes, so it never runs behind a person. */
function layoutFamily({ nodes, links, weds, W = 142, H = 52, GAP = 26 }) {
  const LANE = 12, NEAR = 10, step = W + GAP, ids = new Set(nodes.map(n => n.id)), given = new Map(nodes.map(n => [n.id, n.generation]))
  links = links.filter(l => ids.has(l.father) && ids.has(l.child) && l.father != l.child); weds = weds.filter(w => ids.has(w.wife))
  const couples = weds.filter(w => ids.has(w.husband) && w.husband != w.wife), wives = new Map; for (const w of couples) (wives.get(w.husband) || wives.set(w.husband, []).get(w.husband)).push(w.wife)
  const mum = new Map; for (const w of weds) for (const c of w.children) if (ids.has(c) && c != w.wife) mum.set(c, w)

  /* 1. Generations: a child is always below the parents, and a couple shares a row. */
  const down = [...links.map(l => [l.father, l.child]), ...weds.filter(w => !ids.has(w.husband)).flatMap(w => w.children.filter(c => ids.has(c) && c != w.wife).map(c => [w.wife, c]))]
  const settle = pairs => { const g = new Map(given); for (let i = 0; i < 80; i++) { let moved = false
      for (const [a, b] of down) if (g.get(b) <= g.get(a)) { g.set(b, g.get(a) + 1); moved = true }
      for (const w of pairs) { const a = g.get(w.husband), b = g.get(w.wife); if (a != b) { g.set(w.husband, Math.max(a, b)); g.set(w.wife, Math.max(a, b)); moved = true } }
      if (!moved) return g } return null }
  let gen = settle(couples); const loose = !gen; gen ??= settle([]) || new Map(given)
  const up = new Set(down.map(d => d[1])); for (let i = 0; i < 12; i++) { let moved = false                          // people with no parents in view sit just above their children
    for (const id of ids) { const h = couples.find(w => w.wife == id)?.husband; if (h && !loose) continue
      const set = [id, ...(loose ? [] : wives.get(id) || [])]; if (set.some(x => up.has(x))) continue
      const low = Math.min(...down.filter(d => set.includes(d[0])).map(d => gen.get(d[1]) - 1)); if (low < 1e9 && low > gen.get(id)) { set.forEach(x => gen.set(x, low)); moved = true } } if (!moved) break }

  /* 2. Blocks: a man with his wives. The first two stand on either side of him. */
  const rows = new Map, at = new Map, row = g => rows.get(g) || rows.set(g, []).get(g), beside = w => gen.get(w.husband) == gen.get(w.wife)
  const joined = new Set(couples.filter(beside).map(w => w.wife)), side = new Map
  const put = (m, g, w) => { const b = { m, w, x: 0 }; m.forEach(i => at.set(i, b)); row(g).push(b) }
  for (const n of nodes) { if (joined.has(n.id) && !wives.has(n.id)) continue; if (at.has(n.id)) continue
    const mine = (wives.get(n.id) || []).filter(i => joined.has(i) && !at.has(i)), m = mine.length > 1 ? [mine[1], n.id, mine[0], ...mine.slice(2)] : [n.id, ...mine]
    mine.forEach((i, k) => side.set(i, k)); put(m, gen.get(n.id), m.length * step) }
  for (const n of nodes) if (!at.has(n.id)) put([n.id], gen.get(n.id), step)
  const off = i => { const b = at.get(i); return (b.m.indexOf(i) - (b.m.length - 1) / 2) * step }, pos = i => at.get(i).x + off(i)

  /* 3. Nets: everyone who hangs from one point. Lines that skip a row get a column there. */
  const nets = new Map, segs = new Map, net = (key, id, dx, child, name) => { const n = nets.get(key) || nets.set(key, { key, id, dx, kids: [], hop: new Map }).get(key); n.kids.push([child, name]) }
  for (const l of links) { const w = mum.get(l.child), k = w && w.husband == l.father && at.get(w.wife) == at.get(l.father) ? side.get(w.wife) : null
    if (k == null) net('f' + l.father, l.father, 0, l.child, `l:${l.father}>${l.child}`); else if (k < 2) net('c' + w.wife, l.father, (k ? -1 : 1) * step / 2, l.child, `l:${l.father}>${l.child}`); else net('c' + w.wife, w.wife, 0, l.child, `l:${l.father}>${l.child}`) }
  for (const w of weds) if (!ids.has(w.husband)) for (const c of w.children) if (ids.has(c) && c != w.wife) net('m' + w.wife, w.wife, 0, c, `m:${w.wife}>${c}`)
  for (const w of couples) if (at.get(w.husband) != at.get(w.wife)) { const [a, b] = gen.get(w.husband) < gen.get(w.wife) ? [w.husband, w.wife] : [w.wife, w.husband]; if (gen.get(a) != gen.get(b)) net('w' + w.wife, a, -44, b, `w:${w.husband}>${w.wife}`) }
  for (const n of nets.values()) { n.kids = n.kids.filter(k => gen.get(k[0]) > gen.get(n.id)); if (!n.kids.length) continue
    const last = Math.max(...n.kids.map(k => gen.get(k[0]))); let top = { id: n.id, dx: n.dx }
    for (let g = gen.get(n.id); g < last; g++) { const bots = n.kids.filter(k => gen.get(k[0]) == g + 1).map(k => ({ id: k[0], room: W / 2 - 16 }))
      if (last > g + 1) { const d = `~${n.key}~${g + 1}`; put([d], g + 1, 40); bots.push({ id: d, room: 14 }) }
      const s = { net: n, top, bots }; (segs.get(g) || segs.set(g, []).get(g)).push(s); n.hop.set(g, s); top = { id: `~${n.key}~${g + 1}`, dx: 0 } } }

  /* 4. Across: slide each row until parents sit over their children, keeping the order and never overlapping. */
  const gens = [...rows.keys()].sort((a, b) => a - b), ups = new Map, downs = new Map, push = (m, k, v) => (m.get(k) || m.set(k, []).get(k)).push(v)
  for (const ss of segs.values()) for (const s of ss) { const a = at.get(s.top.id); for (const b of s.bots) { const B = at.get(b.id); push(ups, B, () => pos(s.top.id) + s.top.dx - off(b.id)) } push(downs, a, () => s.bots.reduce((t, b) => t + pos(b.id), 0) / s.bots.length - off(s.top.id) - s.top.dx) }
  for (const g of gens) { let x = 0; for (const b of rows.get(g)) { b.x = x + b.w / 2; x += b.w } }
  const mean = fs => fs.reduce((t, f) => t + f(), 0) / fs.length
  const slide = (r, a, d) => { r.forEach((b, i) => { const f = [...(a && ups.get(b) || []), ...(d && downs.get(b) || [])]; b.d = f.length ? mean(f) : b.x; b.i = i }); r.sort((p, q) => p.d - q.d || p.i - q.i)
    let o = 0; const pool = []; for (const b of r) { b.o = o + b.w / 2; o += b.w; pool.push({ z: b.d - b.o, n: 1, b: [b] }); while (pool.length > 1 && pool.at(-2).z >= pool.at(-1).z) { const q = pool.pop(), p = pool.at(-1); p.z = (p.z * p.n + q.z * q.n) / (p.n + q.n); p.n += q.n; p.b.push(...q.b) } }
    for (const p of pool) for (const b of p.b) b.x = p.z + b.o }
  for (let it = 0; it < 48; it++) { const first = it % 2 == 0, end = it > 35; for (const g of first ? gens : [...gens].reverse()) slide(rows.get(g), first || end, !first || end) }

  /* 5. Lanes: which line runs above which, chosen for the fewest crossings. */
  const shift = new Map, x = i => pos(i) + (shift.get(i) || 0), Y = new Map; let y = 0
  gens.forEach((g, gi) => { Y.set(g, y); const ss = segs.get(g) || [], deep = rows.get(g).some(b => b.m.some(i => side.get(i) > 1)) ? 1 : 0, taken = []
    for (const s of ss) { s.t = x(s.top.id) + s.top.dx; taken.push([s.t, s]) }
    for (const [s, b] of ss.flatMap(s => s.bots.map(b => [s, b])).sort((p, q) => pos(p[1].id) - pos(q[1].id))) { const want = pos(b.id), free = v => taken.every(([u, o]) => o == s && Math.abs(u - v) < .01 || Math.abs(u - v) >= NEAR); let v = want
      if (Math.abs(s.t - want) <= Math.min(b.room, 24) && free(s.t)) v = s.t; else for (let k = 0; !free(v) && k < 24; k++) { const c = want + (k % 2 ? -1 : 1) * Math.ceil((k + 1) / 2) * 5; if (Math.abs(c - want) <= b.room) v = c }
      b.x = v; taken.push([v, s]); b.dx = v - pos(b.id); if (b.id[0] == '~') shift.set(b.id, b.dx) }
    const run = ss.filter(s => s.bots.some(b => Math.abs(b.x - s.t) > .01)); for (const s of run) { const v = [s.t, ...s.bots.map(b => b.x)]; s.lo = Math.min(...v); s.hi = Math.max(...v) }
    const inside = (v, s) => v > s.lo && v < s.hi, cost = (a, b) => a.bots.filter(k => inside(k.x, b)).length + inside(b.t, a)          // a above b
    run.sort((a, b) => a.lo + a.hi - b.lo - b.hi); for (let i = 0, moved = true; moved && i < run.length + 2; i++) { moved = false; for (let k = 1; k < run.length; k++) if (cost(run[k], run[k - 1]) < cost(run[k - 1], run[k])) { [run[k - 1], run[k]] = [run[k], run[k - 1]]; moved = true } }
    let lanes = 0; run.forEach((s, i) => { s.lane = 0; for (let k = 0; k < i; k++) if (run[k].lo < s.hi + NEAR && run[k].hi > s.lo - NEAR) s.lane = Math.max(s.lane, run[k].lane + 1); lanes = Math.max(lanes, s.lane + 1) })
    const top = 28 + deep * 8, need = top + Math.max(0, lanes - 1) * LANE + 30, gap = Math.max(86, need), from = top + (gap - need) / 2; for (const s of run) s.y = H / 2 + from + s.lane * LANE
    y += (H + gap) * ((gens[gi + 1] ?? g + 1) - g) })

  /* 6. Every line as corner points. A point takes its x from one person and its y from another, so lines follow people while they move. */
  const routes = new Map, fixed = new Map; for (const [g, bs] of rows) for (const b of bs) for (const i of b.m) if (i[0] == '~') fixed.set(i, { x: x(i), y: Y.get(g) })
  for (const n of nets.values()) for (const [child, name] of n.kids) { const p = [[n.id, n.dx, n.id, n.dx ? 2 : H / 2]]; let id = n.id, dx = n.dx
    if (name[0] == 'w') p[0][3] = H / 2
    for (let g = gen.get(n.id); g < gen.get(child); g++) { const s = n.hop.get(g), b = s.bots.find(b => b.id == (g + 1 == gen.get(child) ? child : `~${n.key}~${g + 1}`)), bdx = b.id[0] == '~' ? 0 : b.dx
      if (s.y != null) p.push([id, dx, id, s.y], [b.id, bdx, id, s.y]); id = b.id; dx = bdx }
    p.push([child, dx, child, -H / 2]); routes.set(name, p) }
  for (const w of couples) if (at.get(w.husband) == at.get(w.wife)) { const k = side.get(w.wife), h = w.husband, f = w.wife, d = H / 2 + 12, e = 44            // from the third wife on, one line serves them all
    routes.set(`w:${h}>${f}`, k < 2 ? [[h, 0, h, 0], [f, 0, f, 0]] : [[h, e, h, H / 2], [h, e, h, d], [f, -30, h, d], [f, -30, f, H / 2]]) }
  const place = new Map; for (const n of nodes) place.set(n.id, { x: pos(n.id), y: Y.get(gen.get(n.id)) })
  return { place, fixed, routes }
}
/* Corner points to an SVG path with rounded corners. */
function wire(points, r = 9) {
  const p = points.filter((a, i) => !i || Math.abs(a[0] - points[i - 1][0]) + Math.abs(a[1] - points[i - 1][1]) > .4); let d = `M${p[0][0]} ${p[0][1]}`
  for (let i = 1; i < p.length - 1; i++) { const [a, b, c] = [p[i - 1], p[i], p[i + 1]], u = Math.hypot(b[0] - a[0], b[1] - a[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]), k = Math.min(r, u / 2, v / 2); d += `L${b[0] - (b[0] - a[0]) / u * k} ${b[1] - (b[1] - a[1]) / u * k}Q${b[0]} ${b[1]} ${b[0] + (c[0] - b[0]) / v * k} ${b[1] + (c[1] - b[1]) / v * k}` }
  return p.length > 1 ? d + `L${p.at(-1)[0]} ${p.at(-1)[1]}` : d
}
if (typeof module != 'undefined') module.exports = { layoutFamily, wire }
