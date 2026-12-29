// node tools/terrain-check.cjs [folder for pictures] [GeezViewer map file]: opens the GM page on a table kept in memory (never the real database),
// builds a hill with things on it, and checks that everything stands on it and the pointer finds it.
const { spawn } = require("child_process"), path = require("path"), fs = require("fs");
const { chromium } = require(process.env.PLAYWRIGHT || "C:/Users/jonge/AppData/Roaming/npm/node_modules/@playwright/mcp/node_modules/playwright");
const port = 8700 + Math.floor(Math.random() * 90), out = process.argv[2], root = path.join(__dirname, "..");
const STORE = `
const tree = globalThis.__tree = globalThis.__start || {}, watchers = [];
const at = (p) => p.split("/").filter(Boolean).reduce((v, k) => v?.[k], tree) ?? null, copy = (v) => v == null ? null : JSON.parse(JSON.stringify(v));
const write = (p, v) => { const keys = p.split("/").filter(Boolean), last = keys.pop(); let o = tree; for (const k of keys) o = o[k] ||= {}; if (v == null) delete o[last]; else o[last] = copy(v); };
const tell = (paths) => { for (const [p, cb] of watchers) if (paths.some((q) => q === p || q.startsWith(p + "/") || p.startsWith(q + "/"))) cb(copy(at(p))); };
export const watch = (p, cb) => { watchers.push([p, cb]); queueMicrotask(() => cb(copy(at(p)))); return () => {}; };
export const read = async (p) => copy(at(p)), readAt = async () => null, now = () => Date.now(), damagePc = async () => null;
export const put = async (p, v) => { write(p, v); tell([p]); }, patch = async (c) => { for (const [p, v] of Object.entries(c)) write(p, v); tell(Object.keys(c)); };
export const watchAt = () => () => {}, txnAt = async () => false, txn = async (p, fn) => { const v = fn(copy(at(p))); if (v === undefined) return false; await put(p, v); return true; };
export const gaiaRef = async () => ({ on() {}, off() {}, once: async () => ({ val: () => null }) });`;
const start = {
  seeded: true, look: "classic", wallHeight: 1.1, objects: { d1: { kind: "door", label: "Door 1", x: 300, y: 240, sx: 300, sy: 240, dir: "h", len: 1, state: "closed", doorKind: "wood", lv: 0 } },
  tokens: { t1: { x: 420, y: 380, label: "Up", lv: 0, color: "#a94c3d", hp: 9, max: 9 }, t2: { x: 60, y: 60, label: "Low", lv: 0, color: "#466c83", hp: 9, max: 9 } },
  map: { size: { cols: 22, rows: 16, x: 0, y: 0 }, level: 0, floors: { f1: { x: 0, y: 0, w: 880, h: 640, mat: "grass", lv: 0 } },
    walls: { w1: { x1: 160, y1: 240, x2: 280, y2: 240, mat: "stone", lv: 0 }, w2: { x1: 320, y1: 240, x2: 640, y2: 240, mat: "stone", lv: 0 }, w3: { x1: 640, y1: 240, x2: 640, y2: 520, mat: "stone", lv: 0 } },
    props: { p1: { kind: "table", x: 500, y: 420, lv: 0 }, p2: { kind: "tree", x: 340, y: 460, lv: 0 }, p3: { kind: "crate", x: 780, y: 100, lv: 0 } }, labels: { l1: { text: "Hilltop", x: 460, y: 300, lv: 0, size: 1 } } },
};
(async () => {
  const server = spawn("python", ["-m", "http.server", String(port), "--bind", "127.0.0.1"], { cwd: root, stdio: "ignore" }), browser = await chromium.launch({ args: ["--use-angle=d3d11", "--enable-gpu", "--ignore-gpu-blocklist"] }), errors = [];
  const ok = (yes, what) => { console.log(yes ? "ok  " : "FAIL", what); if (!yes) process.exitCode = 1; };
  try {
    for (let i = 0; i < 80 && !await fetch(`http://127.0.0.1:${port}/gm.html`).then(() => 1, () => 0); i++) await new Promise((r) => setTimeout(r, 100));
    const page = await browser.newPage({ viewport: { width: 1360, height: 800 } });
    page.on("pageerror", (e) => errors.push(e.stack)); page.on("console", (m) => m.type() === "error" && !/Failed to load resource/.test(m.text()) && errors.push(m.text()));
    await page.route(/firebaseio|firebasedatabase|googleapis\.com\/(identity|v1)/, (r) => r.abort());
    await page.route("**/js/store.js*", (r) => r.fulfill({ contentType: "text/javascript", body: STORE }));
    await page.addInitScript((s) => { globalThis.__start = s; }, start);
    await page.goto(`http://127.0.0.1:${port}/gm.html`);
    const S = "(await import('/js/vtt/state.js')).S", run = (code) => page.evaluate(`(async () => { const S = ${S}, T = await import('/js/vtt/terrain.js'); ${code} })()`), shot = async (n) => { await page.waitForTimeout(700); if (out) { fs.mkdirSync(out, { recursive: true }); await page.screenshot({ path: path.join(out, n + ".png") }); } };
    await page.waitForFunction(async () => (await import("/js/vtt/state.js")).S.v3d, null, { timeout: 30000 }); await page.waitForTimeout(2500); await shot("flat");
    // the tool itself: Build > Hills, then a drag in the angled view
    await page.click('[data-kind="hills"]'); await page.selectOption("[data-hill-size]", "5");
    const spot = await run("const c = S.v3d.screenAt(440, 360); return [c.x, c.y]");
    await page.mouse.move(...spot); await page.mouse.down(); await page.mouse.move(spot[0] + 40, spot[1], { steps: 4 }); await shot("drawing"); await page.mouse.up(); await page.waitForTimeout(400);
    ok(await run("return T.hilly(S.map) && T.hilly(globalThis.__tree.map)"), "a drag makes a hill and saves it");
    await page.keyboard.press("Control+z"); await page.waitForTimeout(300); ok(!await run("return T.hilly(S.map)"), "Ctrl+Z takes the whole stroke back");
    await page.keyboard.press("Control+y"); await page.waitForTimeout(300); ok(await run("return T.hilly(S.map)"), "Ctrl+Y puts it back");
    await page.keyboard.press("Escape");
    await run(`const m = { heights: {}, slopes: {} }, on = (x, y) => x >= 0 && y >= 0 && x < 22 && y < 16; T.shape(m, [11, 9], "hill", 7, new Map(), 0, on); T.shape(m, [3, 12], "valley", 3, new Map(), 0, on); for (const c of [[17, 3], [18, 3], [17, 4], [18, 4]]) { m.heights[c.join()] = 2; }
      const { patch } = await import('/js/store.js'); await patch({ "map/heights": m.heights, "map/slopes": m.slopes });`);
    await page.waitForTimeout(800); await shot("hill");
    const far = await run(`let worst = 0; for (const [x, y] of [[440, 380], [300, 340], [140, 500], [60, 60], [720, 160], [600, 440]]) { const c = S.v3d.screenAt(x, y), g = S.v3d.groundAt(c.x, c.y); worst = Math.max(worst, g ? Math.hypot(g.x - x, g.y - y) : 999); } return worst`);
    ok(far < 12, `the pointer finds the place on the hill (${far.toFixed(1)} of a 40 px square off)`);
    ok(await run("const c = S.v3d.screenAt(420, 380); return S.v3d.pickToken(c.x, c.y - 12) === 't1' || S.v3d.pickAt(c.x, c.y - 12)?.id === 't1'"), "the token on the hill can be clicked");
    await run("S.v3d.ruler({ x: 100, y: 380 }, { x: 800, y: 380 })"); await shot("ruler");
    await page.click("#bar-top"); await page.waitForTimeout(1200); await shot("top");
    ok(await run("const g = S.v3d.groundAt(...Object.values(S.v3d.screenAt(420, 380))); return S.v3d.isTopDown() && Math.hypot(g.x - 420, g.y - 380) < 1"), "straight down the table lies flat");
    await page.click("#bar-top"); await page.waitForTimeout(800);
    await run("S.v3d.setFirstPerson('t1')"); await page.waitForTimeout(900); await shot("eyes"); await run("S.v3d.setFirstPerson(null)");
    await run("const { patch } = await import('/js/store.js'); await patch({ 'map/floors/up': { x: 400, y: 280, w: 160, h: 160, mat: 'wood', lv: 1 }, 'map/level': 1 })"); await page.waitForTimeout(900); await shot("from-above");
    await run("const { patch } = await import('/js/store.js'); await patch({ 'map/level': 0 })");
    if (process.argv[3]) {   // a map file from GeezViewer
      const json = JSON.parse(fs.readFileSync(process.argv[3], "utf8"));
      ok(await page.evaluate(async (j) => { const { parseGeezMap, applyGeezMap } = await import("/js/vtt/geezmap.js"); await applyGeezMap(parseGeezMap(j), "new"); return (await import("/js/vtt/terrain.js")).hilly(globalThis.__tree.map); }, json), "a GeezViewer map brings its hills");
      await page.waitForTimeout(2500); await run("S.v3d.frameMap?.()"); await shot("imported");
    }
    ok(!errors.length, "no errors on the page"); errors.slice(0, 5).forEach((e) => console.log(e.slice(0, 600)));
  } finally { await browser.close(); server.kill(); }
})().catch((e) => { console.error(e); process.exit(1); });
