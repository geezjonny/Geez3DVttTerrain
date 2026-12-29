import assert from "node:assert/strict";
import { test } from "node:test";
import { changesOf, corners, groundY, hilly, readHills, shape } from "../../core/terrain.js";
import { parseGeezMap } from "../geezmap.js";
import { exportGeezMap } from "../geezmap-export.js";

const all = () => true, near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
test("the ground is continuous over a hill, and level squares are steps", () => {
  const map = { heights: {}, slopes: {} };
  shape(map, [5, 5], "hill", 3, new Map(), 0, all);
  assert.ok(hilly(map) && groundY(map, 5.5, 5.5) > 0.5);
  for (let x = 3; x < 8; x++) near(corners(map, x, 5)[1], corners(map, x + 1, 5)[0]);
  const step = { heights: { "2,2": 1.5 }, slopes: {} };
  assert.deepEqual(corners(step, 2, 2), [1.5, 1.5, 1.5, 1.5]); assert.equal(groundY(step, 1.9, 2.5), 0);
});
test("a stroke gives each square its share once, and its changes undo it", () => {
  const map = { heights: {}, slopes: {} }, shaped = new Map();
  assert.ok(shape(map, [1, 1], "raise", 1, shaped, 0, all)); assert.ok(!shape(map, [1, 1], "raise", 1, shaped, 0, all));
  assert.deepEqual(changesOf({}, map), { "map/heights/1,1": 0.5 }); assert.deepEqual(changesOf(map, {}), { "map/heights/1,1": null });
  assert.ok(!shape(map, [9, 9], "raise", 1, new Map(), 0, (x) => x < 5), "off the map nothing happens");
});
test("hills survive export and import; rubbish does not", () => {
  const map = { size: { cols: 9, rows: 9 }, floors: {}, heights: { "1,2": 3, "-1,0": -2, "4,4,-1": 0 }, slopes: { "1,2": 1, "4,4,-1": 2 } };
  assert.deepEqual(parseGeezMap(JSON.parse(JSON.stringify(exportGeezMap({ map })))).hills, { heights: map.heights, slopes: map.slopes });
  assert.deepEqual(readHills({ heights: { "a/b": 1, "1,1": "x", "2,2": 99 } }), { heights: { "2,2": 60 }, slopes: {} });
});
