// The caves: floor -1, which has heights of its own (terrain.js) and so can come up to the ground. Pure: no DOM, no three.js.
import { cutLine, floorAfter, landKey, mouths, tunnel } from "../core/terrain.js";
const U = 40, lvOf = (o) => o.lv ?? 0;

export function caveSquares(map) {
  const out = new Set(), each = (a, f) => { for (let y = Math.floor(a.y / U); y < (a.y + a.h) / U; y++) for (let x = Math.floor(a.x / U); x < (a.x + a.w) / U; x++) f(landKey(x, y)); };
  for (const a of Object.values(map.floors || {})) if (lvOf(a) === -1) each(a, (k) => out.add(k));
  for (const a of Object.values(map.holes || {})) if (lvOf(a) === -1) each(a, (k) => out.delete(k));
  return out;
}
// The caves and their mouths, worked out again only when something they depend on is another object.
let last = null;
export function cavesOf(map) {
  const parts = [map.floors, map.holes, map.walls, map.heights, map.slopes];
  if (!last || parts.some((p, i) => p !== last.parts[i])) {
    const squares = caveSquares(map);
    last = { parts, squares, holes: squares.size ? mouths(map, squares, Object.values(map.walls || {}).filter((w) => lvOf(w) === -1).map((w) => [w.x1 / U, w.y1 / U, w.x2 / U, w.y2 / U])) : [] };
  }
  return last;
}
// The floor somebody is on after walking from a to b (px).
export const floorWalked = (map, lv, a, b) => floorAfter(cavesOf(map).holes, lv, [a.x / U, a.y / U], [b.x / U, b.y / U]);
// The same for a token that is picked up and put down: only on the square just past the mouth, or it could not be put on the hill above.
export function floorDropped(map, lv, a, b) {
  const to = floorWalked(map, lv, a, b), x = Math.floor(b.x / U), y = Math.floor(b.y / U);
  return to !== lv && cavesOf(map).holes.some((h) => (to === -1 ? h.cx === x && h.cy === y : h.x === x && h.y === y)) ? to : lv;
}
// The database changes for a tunnel from square a to square b, two squares wide, or null when there is nothing to dig.
export function tunnelChanges(map, a, b, { lv = 0, fall = 0.6, inside, uid }) {
  const { squares } = cavesOf(map), t = tunnel({ heights: map.heights || {}, slopes: map.slopes || {} }, a, b, (x, y) => squares.has(landKey(x, y)), { lv, fall, inside }), out = {};
  if (!Object.keys(t.ground).length && !Object.keys(t.cave).length) return null;
  const dig = (part, floor) => { for (const [k, h] of Object.entries(part)) { const [x, y] = k.split(",").map(Number), key = landKey(x, y, floor); out[`map/heights/${key}`] = h; out[`map/slopes/${key}`] = 2; if (floor || Math.abs(h) > 0.01) out[`map/floors/${uid("f")}${x}_${y}`] = { x: x * U, y: y * U, w: U, h: U, lv: floor, mat: floor ? "cave" : "dirt" }; } };
  dig(t.ground, 0); dig(t.cave, -1);
  for (const [id, w] of Object.entries(map.walls || {})) {
    const left = lvOf(w) === -1 && cutLine([w.x1 / U, w.y1 / U, w.x2 / U, w.y2 / U], t.strip); if (!left) continue;
    out[`map/walls/${id}`] = null; left.forEach(([x1, y1, x2, y2], k) => { out[`map/walls/${uid("w")}${k}`] = { ...w, x1: x1 * U, y1: y1 * U, x2: x2 * U, y2: y2 * U }; });
  }
  t.walls.forEach(([x1, y1, x2, y2], k) => { out[`map/walls/${uid("w")}t${k}`] = { x1: x1 * U, y1: y1 * U, x2: x2 * U, y2: y2 * U, mat: "cave", lv: -1 }; });
  return out;
}
