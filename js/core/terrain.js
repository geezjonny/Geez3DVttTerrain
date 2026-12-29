// The shape of the land and of the caves under it, for GeezCreateAPI, the VTT and the games. Pure: no DOM, no three.js.
// map.heights: how high a square is, map.slopes: 1 a square that leans towards its neighbours, 2 a ramp, which leans only towards other
// ramps. Keys are "x,y" for the ground and "x,y,-1" for the floor below it, which holds the caves. Heights are in thirds of a wall
// and count from the same zero on both floors, so a cave floor can lie level with the ground outside: there you walk in.
export const HIGHEST = 60, WALL = 3, CELLAR = -WALL;
export const landKey = (x, y, lv = 0) => lv ? `${x},${y},${lv}` : `${x},${y}`;
const r3 = v => +v.toFixed(3), clamp = v => Math.min(HIGHEST, Math.max(-HIGHEST, v)), SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
export const hilly = (map, lv = 0) => Object.entries(map?.heights || {}).some(([k, v]) => lv ? k.endsWith(',' + lv) : v && k.split(',').length === 2);
export function heightOn(map, x, y, lv = 0) { const v = map.heights?.[landKey(x, y, lv)]; return Number.isFinite(v) ? v : lv ? CELLAR : 0; }
export function corners(map, x, y, lv = 0) { // north-west, north-east, south-east, south-west
  const own = heightOn(map, x, y, lv), lean = map.slopes?.[landKey(x, y, lv)]; if (!lean) return Array(4).fill(own);
  const next = lean === 2 ? (i, j) => [lv, lv ? 0 : -1].map(l => map.slopes[landKey(i, j, l)] === 2 ? heightOn(map, i, j, l) : null).find(v => v !== null && Math.abs(v - own) < 2) ?? null // a ramp goes on from one floor to the other
    : lv ? (i, j) => map.heights?.[landKey(i, j, lv)] ?? null : (i, j) => map.slopes[landKey(i, j)] === 2 ? null : heightOn(map, i, j); // the ground beside a cutting does not sag into it
  return [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([i, j]) => { const all = [next(i - 1, j - 1), next(i, j - 1), next(i - 1, j), next(i, j)].filter(v => v !== null); return all.length ? all.reduce((a, b) => a + b, 0) / all.length : own; });
}
export function groundY(map, x, y, lv = 0) { const i = Math.floor(x), j = Math.floor(y), [a, b, c, d] = corners(map, i, j, lv), u = x - i, v = y - j; return (a + (b - a) * u) * (1 - v) + (d + (c - d) * u) * v; }

export const SHAPES = { hill: 'Hill', valley: 'Valley', mountain: 'Mountain', raise: 'Raise', lower: 'Lower', flatten: 'Flatten', smooth: 'Smooth', reset: 'Reset' };
// One touch of the brush at square [x, y]; changes `map` ({ heights, slopes }) in place and says whether anything did.
// shaped: how much each square has had in this stroke, so that dragging a hill makes a ridge. flat: the height to flatten to.
// inside(x, y): may this square change
export function shape(map, [x, y], mode, size, shaped, flat, inside, lv = 0) {
  const big = mode === 'mountain', round = big || mode === 'hill' || mode === 'valley', r = big ? size * 2 + 1 : round ? size + .75 : 0, o = Math.floor((size - 1) / 2), cells = [];
  if (round) for (let j = Math.ceil(y - r); j <= y + r; j++) for (let i = Math.ceil(x - r); i <= x + r; i++) { const d = Math.hypot(i - x, j - y) / r, up = Math.min(1, (1 - d) / .7); if (d < 1) cells.push([i, j, big ? up * up * (3 - 2 * up) : (1 + Math.cos(d * Math.PI)) / 2]); } // a mountain is flat on top: there is room there
  else for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) cells.push([x - o + i, y - o + j, 1]);
  const todo = cells.filter(([i, j, k]) => inside(i, j) && k > (shaped.get(landKey(i, j)) || 0)), { heights, slopes } = map, base = lv ? CELLAR : 0;
  for (const [i, j, k] of todo) {
    const c = landKey(i, j, lv), near = landKey(i, j), more = (k - (shaped.get(near) || 0)) * (big ? size * 2.2 : round ? size * .5 : .5), was = heightOn(map, i, j, lv); shaped.set(near, k);
    const v = r3(clamp(mode === 'hill' || big || mode === 'raise' ? was + more : mode === 'valley' || mode === 'lower' ? was - more : mode === 'flatten' ? flat : mode === 'reset' ? base : was));
    if (round || mode === 'smooth') slopes[c] = 1; else delete slopes[c];
    if (v !== base || lv && slopes[c]) heights[c] = v; else delete heights[c];
  }
  if (round && !lv) for (const [i, j] of todo) for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const c = landKey(i + a, j + b); if (inside(i + a, j + b) && !heights[c] && !slopes[c]) slopes[c] = 1; } // the squares around lean along, so there is no crack at the foot
  return todo.length > 0;
}

// The parts of a line [x1, y1, x2, y2] left outside a rectangle, or null when none of it is inside.
export function cutLine([x1, y1, x2, y2], [l, t, r, b]) {
  const dx = x2 - x1, dy = y2 - y1, len = Math.hypot(dx, dy); let from = 0, to = 1;
  for (const [p, q] of [[-dx, x1 - l], [dx, r - x1], [-dy, y1 - t], [dy, b - y1]]) { if (Math.abs(p) < 1e-9) { if (q <= 0) return null; } else if (p < 0) from = Math.max(from, q / p); else to = Math.min(to, q / p); }
  if ((to - from) * len < .02) return null;
  return [[0, from], [to, 1]].filter(([s, e]) => (e - s) * len > .05).map(([s, e]) => [x1 + dx * s, y1 + dy * s, x1 + dx * e, y1 + dy * e].map(r3));
}

// Where you walk from the ground into a cave: [{ x, y, cx, cy }], the square outside and the one in the cave beside it.
// cave(x, y): is there a floor below; walls: the lines [x1, y1, x2, y2] that stand down there, without their doorways
export function mouths(map, caves, walls = []) {
  const out = [], under = new Set(caves), across = (a, b, c, d) => (c[0] - a[0]) * (b[1] - a[1]) - (c[1] - a[1]) * (b[0] - a[0]) > 0 !== (d[0] - a[0]) * (b[1] - a[1]) - (d[1] - a[1]) * (b[0] - a[0]) > 0;
  for (const k of under) {
    const [cx, cy] = k.split(',').map(Number);
    for (const [dx, dy] of SIDES) {
      const x = cx + dx, y = cy + dy; if (under.has(landKey(x, y))) continue;
      const ex = cx + .5 + dx * .499, ey = cy + .5 + dy * .499, floor = groundY(map, ex, ey, -1); if (Math.abs(groundY(map, ex + dx * .002, ey + dy * .002) - floor) > 1 || groundY(map, ex, ey) < floor + WALL - .5) continue;
      const p = [cx + .5, cy + .5], q = [x + .5, y + .5]; if (walls.some(([a, b, c, d]) => across(p, q, [a, b], [c, d]) && across([a, b], [c, d], p, q))) continue;
      out.push({ x, y, cx, cy });
    }
  }
  return out;
}
// Which floor you are on after going from one place to another in a straight line (in squares).
export function floorAfter(holes, lv, [x1, y1], [x2, y2]) {
  if (lv !== 0 && lv !== -1 || !holes.length) return lv;
  const n = Math.ceil(Math.hypot(x2 - x1, y2 - y1) * 8); let x = Math.floor(x1), y = Math.floor(y1);
  const go = (i, j) => { for (const h of holes) if (lv === 0 && h.x === x && h.y === y && h.cx === i && h.cy === j) { lv = -1; break; } else if (lv === -1 && h.cx === x && h.cy === y && h.x === i && h.y === j) { lv = 0; break; } x = i; y = j; };
  for (let k = 1; k <= n; k++) { const i = Math.floor(x1 + (x2 - x1) * k / n), j = Math.floor(y1 + (y2 - y1) * k / n); if (i !== x && j !== y) go(i, y); if (i !== x || j !== y) go(i, j); }
  return lv;
}

// A tunnel from square a to square b, as straight as it goes. Where there is not enough land above it, it is an open cut in the ground.
// under(x, y): is there a cave floor already. lv: the floor it starts on. fall: how much it goes down with every square; it ends level with a cave that is already at b.
// Gives { ground: { key: height }, cave: { key: height }, walls: [line], strip: [x1, y1, x2, y2] }: strip is what it goes through.
export function tunnel(map, a, b, under, { lv = 0, wide = 2, fall = .6, inside = () => true } = {}) {
  const along = Math.abs(b[0] - a[0]) >= Math.abs(b[1] - a[1]) ? 0 : 1, way = Math.sign(b[along] - a[along]) || 1, long = Math.abs(b[along] - a[along]) + 1, from = heightOn(map, ...a, lv), end = along ? [a[0], b[1]] : [b[0], a[1]], down = under(...end) && long > 1 ? (from - heightOn(map, ...end, -1)) / (long - 1) : fall;
  const out = { ground: {}, cave: {}, walls: [], strip: null }, cell = (i, k) => along ? [a[0] + k, a[1] + i * way] : [a[0] + i * way, a[1] + k], kind = [];
  for (let i = 0; i < long; i++) {
    const row = Array.from({ length: wide }, (_, k) => cell(i, k)).filter(c => inside(...c)), h = r3(clamp(from - down * i)), covered = row.length && row.every(c => under(...c) || Math.min(...corners(map, ...c)) >= h + WALL + .2); kind.push(row.length ? covered : null);
    for (const c of row) if (covered) { if (!under(...c)) out.cave[landKey(...c)] = h; } else if (heightOn(map, ...c) > h || Math.abs(heightOn(map, ...c) - h) < 1.2) out.ground[landKey(...c)] = h;
  }
  const line = (i, k, j, l) => { const at = (p, q) => { const u = way > 0 ? p : 1 - p; return along ? [a[0] + q, a[1] + u] : [a[0] + u, a[1] + q]; }; out.walls.push([...at(i, k), ...at(j, l)]); };
  for (let i = 0; i < long; i++) if (kind[i]) {
    for (const [k, side] of [[-1, 0], [wide, wide]]) if (!under(...cell(i, k))) line(i, side, i + 1, side);
    for (const [j, at] of [[i - 1, i], [i + 1, i + 1]]) if (kind[j] === undefined || kind[j] === null) for (let k = 0; k < wide; k++) if (!under(...cell(j, k)) && under(...cell(i, k)) === false && Math.abs(heightOn(map, ...cell(j, k)) - (from - down * i)) > 1) line(at, k, at, k + 1);
  }
  const p = cell(0, 0), q = cell(long - 1, wide - 1), box = [Math.min(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[0], q[0]) + 1, Math.max(p[1], q[1]) + 1]; out.strip = along ? [box[0], box[1] - .4, box[2], box[3] + .4] : [box[0] - .4, box[1], box[2] + .4, box[3]]; // a little further, through the wall of the cave it meets
  return out;
}

// The database changes that turn `before` into `after`.
export function changesOf(before, after) {
  const out = {};
  for (const part of ['heights', 'slopes']) for (const k of new Set([...Object.keys(before[part] || {}), ...Object.keys(after[part] || {})])) { const v = after[part]?.[k] ?? null; if (v !== (before[part]?.[k] ?? null)) out[`map/${part}/${k}`] = v; }
  return out;
}
// What a map file says about the land, with everything that is not a square and a number left out.
export function readHills(f) {
  const out = { heights: {}, slopes: {} };
  for (const part of ['heights', 'slopes']) for (const [k, v] of Object.entries(f?.[part] || {})) if (/^-?\d+,-?\d+(,-1)?$/.test(k) && Number.isFinite(v)) { if (part === 'slopes') { if (v) out.slopes[k] = v === 2 ? 2 : 1; } else if (v || k.endsWith(',-1')) out.heights[k] = clamp(v); }
  return out;
}
