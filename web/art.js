/* The painted parts, drawn in the manner of Mithila painting: double outlines in black, shapes filled with fine lines, no empty ground.
   Everything here is our own drawing, so it needs no permission. */
const INK = '#1d1511', PAPER = '#fff8e7', RED = '#c4122f', SUN = '#f4a90a', LEAF = '#2c7a3a', BLUE = '#14569b', PINK = '#e2447c'
const pt = (d, fill, o = {}) => sv('path', { d, fill, stroke: INK, 'stroke-width': 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', ...o })
const ln = (d, stroke = INK, w = 1.3) => sv('path', { d, fill: 'none', stroke, 'stroke-width': w, 'stroke-linecap': 'round' })
const dot = (cx, cy, r, fill, o = {}) => sv('circle', { cx, cy, r, fill, stroke: INK, 'stroke-width': 1.4, ...o })
const put = (x, y, s, kids, r = 0) => sv('g', { transform: `translate(${x},${y})rotate(${r})scale(${Array.isArray(s) ? s : [s, s]})` }, ...kids)
/* The double line that marks the style: a wide black line with a paper line inside it. */
const twin = (d, fill, w = 6.5) => [pt(d, fill, { 'stroke-width': w }), ln(d, PAPER, w * .36)]
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i * 360 / n, i))
const turned = (a, ...kids) => sv('g', { transform: `rotate(${a})` }, ...kids)

function lotus(x, y, s, c = PINK) {
  return put(x, y, s, [-68, 68, -46, 46, -23, 23, 0].map(a => turned(a, pt('M0 0C-13 -14 -10 -36 0 -46C10 -36 13 -14 0 0Z', c), ln('M0 -6V-36M-4 -12L-3 -30M4 -12L3 -30', PAPER, 1.2))).concat(pt('M-20 1C-12 9 12 9 20 1C12 -5 -12 -5 -20 1Z', LEAF)))
}
function rosette(x, y, s, a = RED, b = SUN) { return put(x, y, s, [...ring(8, r => turned(r, pt('M0 -7C-9 -13 -7 -25 0 -29C7 -25 9 -13 0 -7Z', a), ln('M0 -12V-24', PAPER, 1.4))), dot(0, 0, 9, b), dot(0, 0, 3.4, INK)]) }
function fish(x, y, s, c, fin = SUN) {
  const scales = []; for (let r = 0; r < 6; r++) for (let k = -2; k <= 2; k++) { const X = -26 + r * 12, Y = k * 9 + (r % 2 ? 4.5 : 0); if (Math.abs(Y) < 21 - Math.abs(X) * .32) scales.push(`M${X} ${Y - 5}q7 5 0 10`) }
  return put(x, y, s, [pt('M-10 -23C0 -38 20 -36 26 -20ZM-6 23C2 35 16 34 20 21Z', fin), pt('M46 0C58 -9 68 -25 84 -26C75 -9 75 9 84 26C68 25 58 9 46 0Z', fin), ln('M56 -5L76 -17M58 0H74M56 5L76 17'), ...twin('M-66 0C-38 -33 22 -33 52 0C22 33 -38 33 -66 0Z', c), ln(scales.join(''), PAPER, 1.6), ln('M-36 -20C-26 -8 -26 8 -36 20', PAPER, 3), dot(-47, -5, 6.500, PAPER), dot(-47, -5, 2.600, INK), ln('M-63 3Q-57 6 -52 5')])
}
/* A peacock looking right, its train falling behind it to the left. */
function peacock(x, y, s) {
  const train = [], N = 9
  for (let i = 0; i < N; i++) { const a = -8 - i * 11.5, L = 150 + Math.sin(i / (N - 1) * Math.PI) * 34; train.push(turned(a, pt(`M0 -9C-${L * .4} -15 -${L * .8} -19 -${L} 0C-${L * .8} 19 -${L * .4} 15 0 9Z`, i % 2 ? LEAF : '#3f9a4a'), ln(Array.from({ length: 9 }, (_, k) => `M-${28 + k * 11} -9L-${35 + k * 11} 0L-${28 + k * 11} 9`).join(''), INK, 1), dot(-L + 21, 0, 13.5, SUN), dot(-L + 21, 0, 8.5, BLUE), dot(-L + 21, 0, 3.6, RED))) }
  return put(x, y, s, [sv('g', { transform: 'translate(-22,-52)rotate(26)' }, ...train), ln('M-2 0L-6 46M-6 46l-12 7M-6 46l0 9M-6 46l12 6M18 -2L20 46M20 46l-12 7M20 46l1 9M20 46l12 6', SUN, 6), ln('M-2 0L-6 46M-6 46l-12 7M-6 46l0 9M-6 46l12 6M18 -2L20 46M20 46l-12 7M20 46l1 9M20 46l12 6', INK, 2),
    ...twin('M-48 -34C-36 -66 -2 -72 18 -64C30 -72 32 -96 30 -116C28 -138 44 -152 60 -147C74 -142 76 -126 66 -118C58 -108 60 -86 54 -58C48 -20 22 8 -8 4C-28 2 -42 -12 -48 -34Z', BLUE),
    ln(Array.from({ length: 4 }, (_, r) => Array.from({ length: 5 - (r > 2) }, (_, c) => `M${-6 + c * 11 - r * 4} ${-52 + r * 13}q6 7 11 0`).join('')).join(''), PAPER, 1.7), ln('M34 -112H56M33 -101H56M33 -90H55M31 -79H54M28 -69H51', SUN, 2.400),
    pt('M-46 -34C-28 -46 -8 -42 4 -26C-8 -10 -30 -12 -46 -34Z', RED), ln('M-36 -34C-24 -38 -12 -34 -4 -26M-34 -29C-24 -30 -16 -27 -10 -22', PAPER, 1.6),
    pt('M71 -138L92 -129L70 -125Z', SUN), dot(58, -134, 6.500, PAPER), dot(59, -134, 2.700, INK), ...[-24, -8, 8, 24].map(a => sv('g', { transform: `translate(54,-147)rotate(${a})` }, ln('M0 0V-20', INK, 1.8), dot(0, -24, 4.300, a % 16 ? PINK : SUN)))])
}
function face(kind) {
  const eye = x => [pt(`M${x - 9} -5Q${x} -14 ${x + 9} -5Q${x} 2 ${x - 9} -5Z`, PAPER, { 'stroke-width': 1.8 }), dot(x, -5.500, 3, INK)]
  return [...eye(-11), ...eye(11), ln('M-21 -15Q-11 -22 -3 -15M3 -15Q11 -22 21 -15M0 -8L-3 7H4', INK, 2), pt('M-9 14Q0 10 9 14Q0 22 -9 14Z', RED, { 'stroke-width': 1.500 }), dot(0, -23, 3.600, kind ? BLUE : RED)]
}
function sunFace(x, y, s) { return put(x, y, s, [...ring(16, (a, i) => turned(a, pt(i % 2 ? 'M-6 -36L0 -56L6 -36Z' : 'M-7 -35C-11 -48 -4 -58 0 -66C4 -58 11 -48 7 -35Z', i % 2 ? SUN : RED))), ...twin('M0 -36A36 36 0 1 1 -.1 -36Z', SUN), ...face(0)]) }
function moonFace(x, y, s) { return put(x, y, s, [...ring(14, a => turned(a, dot(0, -51, 4.500, PINK))), ...twin('M0 -38A38 38 0 1 1 -.1 -38Z', PAPER), pt('M-6 -37A38 38 0 1 0 28 25A40 40 0 0 1 -6 -37Z', BLUE, { opacity: .95 }), sv('g', { transform: 'translate(8,3)scale(.82)' }, ...face(1))]) }
function parrot(x, y, s) { return put(x, y, s, [pt('M-14 6C-34 16 -46 32 -54 44C-36 40 -16 32 -4 18Z', RED), ln('M-20 16L-42 36'), ...twin('M-18 8C-22 -14 -4 -30 14 -28C28 -26 30 -10 22 0C14 16 -8 24 -18 8Z', LEAF, 5), pt('M-12 6C-8 -8 4 -10 12 -4C6 8 -4 12 -12 6Z', SUN), pt('M26 -20C36 -20 36 -10 29 -6Z', RED), dot(16, -18, 3.600, PAPER), dot(16.500, -18, 1.500, INK), ln('M4 -22Q6 -12 14 -8', RED, 2.400)]) }

/* The painting on the front page: one recorded family as a tree. Every leaf is a person. */
function painting(t, { pick, name }) {
  const W = 760, H = 800, B = 40, GROUND = 676, X = W / 2, Y = 520
  const by = Object.fromEntries(t.nodes.map(n => [n.id, n])), kids = {}; for (const e of t.edges) if (by[e.child] && by[e.parent]) (kids[e.parent] ??= []).push(e.child)
  const seen = new Set, count = i => { if (seen.has(i)) return 0; seen.add(i); const k = kids[i] = (kids[i] || []).filter(c => !seen.has(c)); let s = 0; for (const c of k) s += count(c); return by[i].n = Math.max(1, s) }
  count(t.root); const deep = Math.max(...t.nodes.map(n => n.generation), 1), dark = sv('g', { fill: 'none', stroke: INK, 'stroke-linecap': 'round' }), wood = sv('g', { fill: 'none', stroke: '#b4511a', 'stroke-linecap': 'round' }), leaves = sv('g'); let c = 0
  const branch = (d, w) => { dark.append(sv('path', { d, 'stroke-width': w + 4.5 })); wood.append(sv('path', { d, 'stroke-width': w })) }
  const grow = (i, a, b, px, py, pa, d) => {
    const m = (a + b) / 2, tip = !(kids[i] || []).length, r = d ? 88 + (d - 1) / Math.max(1, deep - 1) * 250 + (tip ? (c % 3 - 1) * 26 + 24 : 0) : 0, x = X + Math.cos(m) * r * .86, y = Y - Math.sin(m) * r * 1.06 - (d ? 22 : 0)
    if (d) { const q = Math.hypot(x - px, y - py) * .42; branch(`M${px} ${py}C${px + Math.cos(pa) * q} ${py - Math.sin(pa) * q} ${x - Math.cos(m) * q} ${y + Math.sin(m) * q} ${x} ${y}`, Math.max(1.8, 12 - d * 2.7)) }
    let s = a; for (const k of kids[i] || []) { const w = (b - a) * by[k].n / by[i].n; grow(k, s, s + w, x, y, d ? m : Math.PI / 2, d + 1); s += w }
    if (!d) return
    const f = [LEAF, RED, SUN, PINK, BLUE][c++ % 5], size = tip ? 1.32 : .92
    const lf = sv('g', { class: 'lf', tabindex: 0, role: 'link', 'aria-label': by[i].roman, transform: `translate(${x},${y})rotate(${-m * 180 / Math.PI})scale(${size})` }, sv('g', {}, pt('M0 0C6 -13 25 -14 38 0C25 14 6 13 0 0Z', f), ln('M3 0H33M9 0l5 -6.500M15 0l5 -7.500M21 0l5 -6.500M9 0l5 6.500M15 0l5 7.500M21 0l5 6.500', f == SUN ? INK : PAPER, 1.300)))
    lf.onclick = () => pick(i); lf.onkeydown = e => { if (e.key == 'Enter') pick(i) }; lf.onpointerenter = lf.onfocus = () => name(by[i]); lf.onpointerleave = lf.onblur = () => name(null)
    leaves.append(sv('g', { class: 'sway', style: `transform-origin:${x}px ${y}px;animation-delay:${-(c * .37 % 4.5)}s` }, lf))
  }
  grow(t.root, .015 * Math.PI, .985 * Math.PI, X, Y, Math.PI / 2, 0)
  const trunk = `M${X - 44} ${GROUND + 6}C${X - 16} ${GROUND - 34} ${X - 14} ${Y + 50} ${X - 9} ${Y - 6}H${X + 9}C${X + 14} ${Y + 50} ${X + 16} ${GROUND - 34} ${X + 44} ${GROUND + 6}Z`
  const bark = Array.from({ length: 9 }, (_, i) => { const y = Y + 16 + i * 15, w = 9 + i * i * .22 + i; return `M${X - w} ${y}q${w} 8 ${w * 2} 0` }).join('')
  /* small sprigs fill the ground, away from the larger figures */
  const sprigs = sv('g', { opacity: .62 }); let n = 0
  for (let y = 66; y < GROUND - 8; y += 34) for (let x = 62 + (n++ % 2) * 19; x < W - 54; x += 38) sprigs.append(n % 2 ? put(x, y, .8, [ln('M0 7V-3M0 3C-6 2 -8 -2 -8 -6C-3 -5 0 -2 0 3C0 -2 3 -5 8 -6C8 -2 6 2 0 3', LEAF, 1.500)]) : put(x, y, .8, [0, 72, 144, 216, 288].map(a => turned(a, sv('ellipse', { cx: 0, cy: -4.500, rx: 2.300, ry: 3.700, fill: x % 3 ? SUN : RED }))) ))
  const waves = sv('g'); for (let r = 0; r < 6; r++) waves.append(ln(`M${B} ${GROUND + 14 + r * 14}` + 'q8.5 -9 17 0t17 0'.repeat(20), r % 2 ? '#8fc4ea' : PAPER, 1.600))
  const edge = sv('g'), unit = (x, y, r, i) => put(x, y, 1, [pt('M-17 15C-15 -4 -6 -11 0 -13C6 -11 15 -4 17 15Z', i % 2 ? SUN : PAPER, { 'stroke-width': 1.800 }), pt('M-8 15C-7 4 -3 0 0 -2C3 0 7 4 8 15Z', i % 2 ? RED : LEAF, { 'stroke-width': 1.500 }), dot(-18, -10, 2.600, i % 2 ? PAPER : SUN, { 'stroke-width': 1 })], r)
  for (let i = 0, k = 19; i < k; i++) { const x = B + (i + .5) * (W - 2 * B) / k; edge.append(unit(x, B / 2, 0, i), unit(x, H - B / 2, 180, i)) }
  for (let i = 0, k = 20; i < k; i++) { const y = B + (i + .5) * (H - 2 * B) / k; edge.append(unit(B / 2, y, -90, i), unit(W - B / 2, y, 90, i)) }
  const box = (x, w, o) => sv('rect', { x, y: x, width: W - 2 * x, height: H - 2 * x, fill: 'none', stroke: INK, 'stroke-width': w, ...o })
  return sv('svg', { viewBox: `0 0 ${W} ${H}`, role: 'group', 'aria-label': 'A recorded family painted as a tree, with peacocks, fish, the sun and the moon' },
    sv('rect', { width: W, height: H, fill: RED }), edge, sv('rect', { x: B, y: B, width: W - 2 * B, height: H - 2 * B, fill: PAPER }), sprigs,
    sunFace(112, 118, .82), moonFace(W - 112, 118, .84), parrot(222, 112, .82), put(W - 222, 112, [-.82, .82], [parrot(0, 0, 1)]),
    sv('rect', { x: B, y: GROUND, width: W - 2 * B, height: H - B - GROUND, fill: BLUE }), waves, pt(`M${B} ${GROUND}H${W - B}`, 'none', { 'stroke-width': 6 }), ln(`M${B} ${GROUND}H${W - B}`, SUN, 2.500),
    dark, wood, pt(trunk, '#b4511a', { 'stroke-width': 3 }), ln(bark, PAPER, 1.700), peacock(262, GROUND - 48, .92), put(W - 262, GROUND - 48, [-.92, .92], [peacock(0, 0, 1)]),
    fish(196, 722, .72, RED), put(W - 196, 722, [-1, 1], [fish(0, 0, .72, PINK)]), lotus(X, 742, .82), lotus(96, 748, .5, PAPER), lotus(W - 96, 748, .5, PAPER), leaves,
    box(4, 5), box(B, 6), box(B, 2, { stroke: PAPER }), ...[[B / 2, B / 2], [W - B / 2, B / 2], [B / 2, H - B / 2], [W - B / 2, H - B / 2]].map(([x, y]) => sv('g', {}, sv('rect', { x: x - 20, y: y - 20, width: 40, height: 40, fill: BLUE, stroke: INK, 'stroke-width': 2.500 }), rosette(x, y, .6, PAPER, SUN))))
}
