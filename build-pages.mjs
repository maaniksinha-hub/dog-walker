/**
 * build-pages.mjs — assemble the static site published to GitHub Pages.
 *
 *   npm i three@0.160.0
 *   node build-pages.mjs [outdir]        # default: ./site
 *
 * The games normally pull three.js from unpkg. For the hosted site we vendor
 * one copy next to them and rewrite the import maps to point at it, so the
 * site has no third-party runtime dependency and keeps working if unpkg is
 * having a bad day. One 660KB copy is shared by both games.
 */
import { readFileSync, writeFileSync, mkdirSync, cpSync } from "node:fs";
import { dirname, resolve, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const out = resolve(here, process.argv[2] || "site");
mkdirSync(join(out, "vendor"), { recursive: true });

// games that pull three.js and need their import map rewritten
const GAMES = [
  { file: "alpine.html", out: "alpine.html" },
  { file: "trail.html", out: "trail.html" },
  { file: "city.html", out: "city.html" },
  // the original tiny-planet game; renamed because index.html is the front page
  { file: "index.html", out: "planet.html" },
];
// plain-canvas pages that need no rewriting at all
const STATIC = [{ file: "poc.html", out: "poc.html" }];

cpSync(resolve(here, "node_modules/three/build/three.module.min.js"), join(out, "vendor/three.module.min.js"));
cpSync(resolve(here, "node_modules/three/examples/jsm/utils/BufferGeometryUtils.js"), join(out, "vendor/BufferGeometryUtils.js"));

const IMPORTMAP = `<script type="importmap">
{ "imports": {
  "three": "./vendor/three.module.min.js",
  "three/addons/": "./vendor/"
} }
</script>`;

for (const g of GAMES) {
  let html = readFileSync(resolve(here, g.file), "utf8");
  const before = html;
  html = html.replace(/<script type="importmap">[\s\S]*?<\/script>/, IMPORTMAP);
  if (html === before) throw new Error(`${g.file}: no import map to rewrite`);
  // the addons prefix maps to vendor/, so flatten the utils path
  html = html.replace('"three/addons/utils/BufferGeometryUtils.js"', '"three/addons/BufferGeometryUtils.js"');
  // the originals also pull a webfont; the site should not depend on one
  html = html.replace(/<link rel="preconnect"[^>]*>\s*/g, "")
             .replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>\s*/g, "");
  if (html.includes("unpkg.com")) throw new Error(`${g.file}: a unpkg reference survived`);
  writeFileSync(join(out, g.out), html);
  console.log(`${g.file} -> ${g.out}  ${(html.length / 1e6).toFixed(2)} MB (three.js vendored)`);
}
for (const f of STATIC) {
  const html = readFileSync(resolve(here, f.file), "utf8");
  writeFileSync(join(out, f.out), html);
  console.log(`${f.file} -> ${f.out}  (no dependencies)`);
}

writeFileSync(join(out, ".nojekyll"), "");
writeFileSync(join(out, "index.html"), readFileSync(resolve(here, "landing.html"), "utf8"));
console.log(`site written to ${out}`);
