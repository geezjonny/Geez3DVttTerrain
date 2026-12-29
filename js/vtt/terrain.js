// Hills on the ground floor. Pure: no DOM, no three.js. The same rule as GeezViewer/pixel/map.js, so maps look alike in both.
// map.heights: how high a square is, map.slopes: squares that lean towards their neighbours. Keys "x,y" in squares, heights in
// thirds of a wall (a wall is 3 high).
export const HIGHEST = 12, WALL = 3;
const key = (x, y) => `${x},${y}`, r3 = (v) => +v.toFixed(3);
export const hilly = (map) => Object.values(map?.heights || {}).some(Boolean);
const at = (map, x, y) => Number(map.heights?.[key(x, y)]) || 0;
export function corners(map, x, y) { // north-west, north-east, south-east, south-west
  if (!map.slopes?.[key(x, y)]) return Array(4).fill(at(map, x, y));
  return [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]].map(([i, j]) => (at(map, i - 1, j - 1) + at(map, i, j - 1) + at(map, i - 1, j) + at(map, i, j)) / 4);
}
export function groundY(map, x, y) { const i = Math.floor(x), j = Math.floor(y), [a, b, c, d] = corners(map, i, j), u = x - i, v = y - j; return (a + (b - a) * u) * (1 - v) + (d + (c - d) * u) * v; }

export const SHAPES = { hill: "Hill", valley: "Valley", raise: "Raise", lower: "Lower", flatten: "Flatten", smooth: "Smooth", reset: "Reset" };
// One touch of the brush at square [x, y]; changes `map` ({ heights, slopes }) in place and says whether anything did.
// shaped: how much each square has had in this stroke, so that dragging a hill makes a ridge. flat: the height to flatten to.
// inside(x, y): is this square on the map
export function shape(map, [x, y], mode, size, shaped, flat, inside) {
  const round = mode === "hill" || mode === "valley", r = round ? size + 0.75 : 0, o = Math.floor((size - 1) / 2), cells = [];
  if (round) for (let j = Math.ceil(y - r); j <= y + r; j++) for (let i = Math.ceil(x - r); i <= x + r; i++) { const d = Math.hypot(i - x, j - y) / r; if (d < 1) cells.push([i, j, (1 + Math.cos(d * Math.PI)) / 2]); }
  else for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) cells.push([x - o + i, y - o + j, 1]);
  const todo = cells.filter(([i, j, k]) => inside(i, j) && k > (shaped.get(key(i, j)) || 0)), { heights, slopes } = map;
  for (const [i, j, k] of todo) {
    const c = key(i, j), more = (k - (shaped.get(c) || 0)) * (round ? size * 0.5 : 0.5), was = at(map, i, j); shaped.set(c, k);
    const v = r3(Math.min(HIGHEST, Math.max(-HIGHEST, mode === "hill" || mode === "raise" ? was + more : mode === "valley" || mode === "lower" ? was - more : mode === "flatten" ? flat : mode === "reset" ? 0 : was)));
    if (round || mode === "smooth") slopes[c] = 1; else delete slopes[c];
    if (v) heights[c] = v; else delete heights[c];
  }
  return todo.length > 0;
}
// The database changes that turn `before` into `after`.
export function changesOf(before, after) {
  const out = {};
  for (const part of ["heights", "slopes"]) for (const k of new Set([...Object.keys(before[part] || {}), ...Object.keys(after[part] || {})])) { const v = after[part]?.[k] ?? null; if (v !== (before[part]?.[k] ?? null)) out[`map/${part}/${k}`] = v; }
  return out;
}
// What a map file says about hills, with everything that is not a square and a number left out.
export function readHills(f) {
  const out = { heights: {}, slopes: {} };
  for (const part of ["heights", "slopes"]) for (const [k, v] of Object.entries(f?.[part] || {})) if (/^-?\d+,-?\d+$/.test(k) && Number.isFinite(v) && v) out[part][k] = part === "slopes" ? 1 : Math.min(HIGHEST, Math.max(-HIGHEST, v));
  return out;
}
