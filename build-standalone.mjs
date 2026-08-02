/**
 * build-standalone.mjs — produce a single self-contained copy of a game page.
 *
 * The games load three.js from unpkg via an import map, which is fine for
 * local use but fails anywhere that blocks external hosts (a strict CSP, an
 * offline machine, a sandboxed embed). This inlines three.js and
 * BufferGeometryUtils so the result needs nothing from the network.
 *
 *   npm i three@0.160.0
 *   node build-standalone.mjs [infile] [outfile]      # defaults to city.html
 *
 * Each library is wrapped in its own IIFE rather than pasted at top level:
 * the minified three build uses short identifiers (em, td, Ne, w …) that
 * would otherwise collide with the game's own short names (wx, rr, V3 …).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const src = process.argv[2] || "city.html";
const out = process.argv[3] || resolve(here, src.replace(/\.html$/, "") + ".standalone.html");
const req = p => readFileSync(resolve(here, p), "utf8");

const THREE_SRC = req("node_modules/three/build/three.module.min.js");
const BGU_SRC = req("node_modules/three/examples/jsm/utils/BufferGeometryUtils.js");
const PAGE = req(src);

/* ---- three: turn the trailing `export{a as A,…}` into a returned object ---- */
function bundleThree(src) {
  const i = src.lastIndexOf("export{");
  if (i < 0) throw new Error("three: no export block found");
  const end = src.indexOf("}", i);
  const list = src.slice(i + "export{".length, end);
  const fields = list.split(",").map(entry => {
    const m = entry.trim().match(/^(.+?)\s+as\s+(.+)$/);
    return m ? `${m[2].trim()}:${m[1].trim()}` : entry.trim();
  }).filter(Boolean);
  return `const THREE=(()=>{\n${src.slice(0, i)}\nreturn {${fields.join(",")}};\n})();`;
}

/* ---- BufferGeometryUtils: swap its `import … from 'three'` for a destructure ---- */
function bundleUtils(src) {
  const body = src
    .replace(/^import\s*\{([\s\S]*?)\}\s*from\s*['"]three['"];?/m,
             (_, names) => `const {${names.trim().replace(/,\s*$/, "")}} = THREE;`)
    // the trailing `export { … }` block becomes the IIFE's return value
    .replace(/export\s*\{([\s\S]*?)\};?\s*$/,
             (_, names) => `return {${names.trim().replace(/,\s*$/, "")}};`)
    // ...and the file also has inline `export function foo()` declarations,
    // which are a syntax error anywhere but at a module's top level
    .replace(/^export\s+(?=(function|const|let|var|class)\b)/gm, "");
  if (/\bexport\b/.test(body)) throw new Error("BufferGeometryUtils: an export survived");
  return `const {mergeGeometries}=(()=>{\n${body}\n})();`;
}

const prelude = `${bundleThree(THREE_SRC)}\n${bundleUtils(BGU_SRC)}\n`;

/* ---- rewrite the page ---- */
let html = PAGE
  // the import map has nothing left to resolve
  .replace(/<script type="importmap">[\s\S]*?<\/script>\s*/, "")
  // ...so the game's own imports become plain in-scope bindings
  .replace(/^import \* as THREE from "three";\s*$/m, "")
  .replace(/^import \{ mergeGeometries \} from "three\/addons\/utils\/BufferGeometryUtils\.js";\s*$/m, "")
  .replace('<script type="module">', () => `<script type="module">\n${prelude}`);

if (html.includes("unpkg.com")) throw new Error("a reference to unpkg survived the rewrite");
if (!html.includes("const THREE=(()=>{")) throw new Error("three was not inlined");

writeFileSync(out, html);
console.log(`wrote ${out} — ${(html.length / 1e6).toFixed(2)} MB, no external requests`);
