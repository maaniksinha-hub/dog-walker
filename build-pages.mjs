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

const GAMES = [
  { file: "trail.html", title: "The Quiet Miles" },
  { file: "city.html", title: "The Long Walk" },
];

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
  if (html.includes("unpkg.com")) throw new Error(`${g.file}: a unpkg reference survived`);
  writeFileSync(join(out, g.file), html);
  console.log(`${g.file} -> ${(html.length / 1e6).toFixed(2)} MB (three.js vendored)`);
}

writeFileSync(join(out, ".nojekyll"), "");
writeFileSync(join(out, "index.html"), readFileSync(resolve(here, "landing.html"), "utf8"));
console.log(`site written to ${out}`);
