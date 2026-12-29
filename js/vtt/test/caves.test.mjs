import test from "node:test";
import assert from "node:assert/strict";
import { cavesOf, floorDropped, floorWalked, tunnelChanges } from "../caves.js";
import { heightOn } from "../../core/terrain.js";
const apply = (map, changes) => { const out = structuredClone(map); for (const [p, v] of Object.entries(changes)) { const [, part, id] = p.split("/"); out[part] ||= {}; if (v === null) delete out[part][id]; else out[part][id] = v; } return out; };
let n = 0; const uid = (p) => p + n++, inside = (x, y) => x >= 0 && y >= 0 && x < 30 && y < 30, at = (x, y) => ({ x: x * 40 + 20, y: y * 40 + 20 });
const cave = { floors: { c: { x: 200, y: 200, w: 240, h: 200, lv: -1, mat: "cave" } }, walls: { s: { x1: 200, y1: 400, x2: 440, y2: 400, lv: -1, mat: "cave" }, up: { x1: 200, y1: 400, x2: 440, y2: 400, lv: 0 } } };

test("a tunnel opens the cave: you walk down into it and out again", () => {
  assert.equal(cavesOf(cave).holes.length, 0);
  const map = apply(cave, tunnelChanges(cave, [7, 18], [7, 9], { inside, uid })), { holes } = cavesOf(map);
  assert.equal(holes.length, 2, "two squares wide"); assert.ok(map.walls.up, "the wall on the ground stays"); assert.ok(!map.walls.s, "the one in the way is cut");
  assert.equal(floorWalked(map, 0, at(7, 20), at(7, 8)), -1); assert.equal(floorWalked(map, -1, at(7, 8), at(7, 20)), 0);
  assert.equal(floorWalked(map, 0, at(12, 20), at(12, 8)), 0, "over the cave you stay on the ground");
  assert.ok(Math.abs(heightOn(map, 7, 10, -1) - heightOn(map, 7, 9, -1)) < 1, "no step at the bottom");
});
test("a dropped token goes in at the mouth, and lands on the hill further on", () => {
  const map = apply(cave, tunnelChanges(cave, [7, 18], [7, 9], { inside, uid })), h = cavesOf(map).holes[0];
  assert.equal(floorDropped(map, 0, at(h.x, h.y + 3), at(h.cx, h.cy)), -1); assert.equal(floorDropped(map, 0, at(h.x, h.y + 3), at(h.cx, h.cy - 4)), 0);
  assert.equal(floorDropped(map, -1, at(h.cx, h.cy - 2), at(h.x, h.y)), 0);
});
test("nothing to dig outside the map", () => assert.equal(tunnelChanges(cave, [40, 40], [40, 50], { inside, uid }), null));
