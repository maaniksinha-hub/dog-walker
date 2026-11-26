# The High Col · Photoreal — design notes

`real.html` — the same glacial valley as `alpine.html`, rendered for realism
instead of illustration. Open it in a browser; nothing to install.

Everything before it is untouched: `index.html`, `poc.html`, `city.html`,
`trail.html` and `alpine.html` all still work exactly as they did. This is a
sixth build, not a replacement.

---

## What "photoreal" actually meant here

Realism in a real-time renderer is mostly a lighting problem, not a polygon
problem. Four changes carry almost all of the difference:

### 1. The sky is a photograph, and it lights everything

`alpine.html` lit the valley with a directional sun plus a hand-picked ambient
colour, which is why it read as a drawing: nothing in it had been lit by a real
place. The photoreal build loads a 360° HDR panorama, runs it through
`PMREMGenerator`, and hands the result to `scene.environment`. Every material
now gets its ambient light and its reflections from a measured sky.

The same texture goes to `scene.background`, so what you see overhead is the
photograph the scene is lit by — the two agree, which is most of why it settles.

Four skies cover the day, each fetched only when the clock reaches it:

| | file | hours |
|---|---|---|
| night | `moonless_golf_1k.hdr` | 21:30 – 04:30 |
| dawn | `blouberg_sunrise_2_1k.hdr` | 04:30 – 08:30 |
| day | `quarry_01_1k.hdr` | 08:30 – 16:30 |
| dusk | `venice_sunset_1k.hdr` | 16:30 – 21:30 |

Drag the sky dial across a boundary and there is a brief hitch while the next
panorama loads and is convolved. That is the honest cost of this approach.

### 2. Physically based materials instead of cel bands

The illustrated build wrapped every material in a `toon()` helper that attached
a 3-band gradient ramp to a `MeshToonMaterial`, and drew ink outlines as
inverted back-face hulls. In `real.html` the helper keeps its name and its call
sites — every one of the couple of hundred `toon(colour)` calls still works —
but now returns a `MeshStandardMaterial`, and the outline pass is gone:

```js
function toon(color, extra = {}) {
  const { gradientMap, ...rest } = extra;   // callers still pass ramps; drop them
  return new THREE.MeshStandardMaterial({ color, roughness: 0.92, metalness: 0.0, ...rest });
}
```

Keeping the signature is what made the port tractable: the valley's geometry,
biomes, stream, weather and dog logic are shared with `alpine.html` line for
line, and only the shading layer diverges.

Grass gets a real albedo and normal map; water gets a scrolling normal map
rather than a flat blue band.

### 3. Rigged, animated characters

The illustrated builds used hand-assembled capsule-and-sphere figures with
drawn faces. Here the player, the hikers and the dogs are glTF models with
skeletons and animation clips, cross-faded by speed:

```js
function attachModel(group, kind, targetH, tint) {
  const inst = skinClone(src.scene);
  inst.updateMatrixWorld(true);            // else the measured height is ~0 and the scale explodes
  const box = new THREE.Box3().setFromObject(inst);
  const k = targetH / Math.max(1e-3, box.max.y - box.min.y);
  inst.scale.setScalar(k); inst.position.y = -box.min.y * k;
  for (const c of group.children) c.visible = false;   // the stand-in keeps animating, unseen
  group.add(inst);
}
```

The built figures are hidden rather than deleted, so every system that reads a
head position, a tail bone or a facing direction keeps working, and a model that
fails to load degrades to the illustrated character instead of to nothing.

`driveModel` picks `run` / `walk` / `idle` from the character's speed and
cross-fades between them, scaling `timeScale` so the feet roughly match the
ground rather than skating.

### 4. Tone mapping and post

ACES filmic tone mapping with an exposure curve tied to the hour, exponential
fog, bloom on the highlights, and SMAA. Shadow cascades are framed to the
player rather than the whole valley.

---

## Quality tiers

The default is **auto**: start high, measure the first ~100 real frames, and
step down until the machine holds 40fps. The first handful of frames are
discarded because they include shader compilation and texture upload, which
would otherwise condemn every machine to the lowest setting. Whatever it
settles on is remembered, so the second visit starts in the right place.

Press `Q` to cycle tiers by hand — it applies immediately rather than
reloading, because everything but the ground mesh density can change live —
or force one with `?q=low|medium|high|ultra`. Choosing by hand switches the
detector off, since it would only argue with you.

| | shadow map | bloom | SMAA | pixel cap | grass density | detail fade | shadow dist |
|---|---|---|---|---|---|---|---|
| low | 1024 | – | – | 1.00 | ×0.69 | 40–110 m | 160 m |
| medium | 2048 | ✓ | ✓ | 1.25 | ×1.0 | 60–170 m | 220 m |
| high | 3072 | ✓ | ✓ | 1.60 | ×1.22 | 80–220 m | 300 m |
| ultra | 4096 | ✓ | ✓ | 2.00 | ×1.47 | 110–300 m | 380 m |

Grass density is set by the lattice spacing, not by the instance cap — the
caps never bind above `low`, so raising them alone changed nothing. Instance
buffers are nevertheless allocated at the `ultra` size (~47k, about 3MB) so
that raising quality at runtime actually raises the grass instead of silently
clipping it.

---

## Assets

About 14MB, all in `assets/`, all local — the page makes no third-party
requests:

- `hdri/` — four 1k HDR panoramas (Poly Haven, CC0)
- `models/fox.glb`, `models/soldier.glb` — the three.js example models, both
  rigged with idle/walk/run clips
- `tex/grass_d.jpg`, `tex/grass_n.jpg`, `tex/water_n.jpg`

1k panoramas rather than 2k or 4k is a deliberate trade: they are the difference
between a two-second load and a twenty-second one, and after PMREM convolution
the ambient term barely knows the difference. The visible sky is softer than a
4k would be.

---

## The HD pass

A later pass measured where the build actually fell short and fixed it. The
numbers below are measurements, not estimates.

### The ground was flat colour

The only albedo was a 1024² canvas over a 1200 m world — **1.17 m per texel** —
and the meadow part of that map is near-uniform green. So underfoot there was
no texture at all.

It is now the low-frequency layer only. Detail albedo for grass, rock and snow
is blended per-pixel in the shader by slope and altitude, at two tile scales,
faded out with distance. Measured effect: **1.30× local contrast** on ground
pixels.

Two things that had to be got right, both found by measuring:

- **Tile size is set by texels per screen pixel.** The first attempt used a
  0.4 m tile, which for a 2048 texture is 0.2 mm per texel: it mips straight
  down to its own average and is literally invisible — measured 1.00×, no
  change whatsoever. 4 m is about one texel per screen pixel at normal
  viewing distance.
- **The detail multiply is normalised by the texture's mean, measured in
  linear light from unaveraged pixels.** Letting `drawImage` downscale first
  averages in gamma space, and linearising that average underestimates the
  true mean — here by **44%** — which biases the whole image brighter.

Sky visibility is baked into the albedo by horizon-scanning the heightfield
(8 azimuths × 12 steps) off the existing `HGRID` cache. This is the job
screen-space AO would do, computed once at load. The ground also finally has a
roughness map.

### The meadow stopped at 56 m

Grass is now three LOD rings — 22 m, 60 m, 130 m — each recentred on the
player and fading at its outer edge. The blade sheet went from 64 px with
eight constant-width strokes to a dense 256 px sheet, and the blades are well
under the old 0.8 m quads.

Two bugs worth recording:

- A vertical card's true normal is horizontal, so with the sun overhead the
  blades caught almost nothing. Lifting normals toward +Y fixes that — but
  three negates normals on back faces of `DOUBLE_SIDED` materials, so every
  back-facing blade then pointed at the ground and rendered **black**. That is
  what made the meadow look like dark scribbles. Multiplying by
  `faceDirection` a second time restores it.
- The material had to move off `MeshToonMaterial`: neither Toon nor Lambert
  takes diffuse light from `scene.environment`, so under image-based lighting
  the grass sat visibly darker and flatter than the ground it grows out of.

### Distance had no air in it

Flat fog of one colour washed the far walls to a colourless grey-green. The
fog chunks are now patched once at startup to carry world position and a sun
direction, so haze thins with altitude and brightens toward the sun. Materials
that never receive the uniforms fall back to classic exponential fog rather
than breaking.

### The image was ungraded

A grade pass — saturation, contrast, a cool lift in the toe, vignette, fine
grain. Cheapest item in the whole pass and a large part of why the greens went
from fluorescent to grass.

### Smaller things

- Shadow cascade tightened from ±60 m to ±40 m (5.9 cm → 3.9 cm per texel at
  2048) and snapped to whole texels so edges stop crawling as you walk.
- Wind sway on the conifers, phase-offset per instance.
- Water gets a second normal layer at a different scale drifting the other
  way, and a fresnel term — one scrolling map reads as a texture being slid
  along, and flat 0.80 opacity read as coloured glass.
- **Fixed a real bug**: the resize handler never re-applied the pixel ratio and
  never resized the bloom or SMAA passes, so the image degraded after any
  window resize.

### A trap worth knowing

Any material that injects its own shader source needs its own
`customProgramCacheKey`. Without one, three hands it whichever program was
compiled first for the same material parameters — silently, with no error.
Every injected material here carries a key.

---

## Honest limits

- **Ambient occlusion via SAO had to be dropped.** The camera spans 0.3m to
  5200m so the scene can hold both the dog's paws and a 1900m backdrop range,
  and at that ratio the depth buffer has nothing left to resolve contact shadows
  with — SAO produced white and green halos around every silhouette. Two nearer
  clip planes would fix it and cost the mountains, so the pass came out
  entirely. Contact shading comes from the shadow map alone, and objects sit on
  the ground less convincingly than they would with it.
- **The walker is a re-tinted soldier model.** It is the rigged human three.js
  ships, and it looks like one. A dog walker in a coat would need a model this
  repo does not have.
- **Every dog wears the same coat.** Tinting only multiplies, so it can darken
  the fox's fur texture but never lighten it; keeping the real texture is the
  more photographic choice, and the price is that the archetypes are told apart
  by size, gait and behaviour rather than by colour.
- **Terrain, trees and buildings are still procedural geometry.** They are lit
  properly now, but they are the same shapes as the illustrated build. This is
  realism of light, not of modelling.
- Heavier than the other five builds by roughly 14MB and a few seconds.
- **The sky is still the stretched photograph.** A procedural scattering sky
  was planned and is not done: a 1k panorama is roughly 150 source pixels
  across a 52° field of view, so it is soft, and it still hard-switches
  between four photographs as the clock passes the boundaries.
- **Rock and snow surfaces are synthesised, not photographed**, because the
  texture libraries are unreachable from the build environment (Poly Haven and
  ambientCG are both blocked; only `raw.githubusercontent.com` gets through).
  If either becomes reachable they can be swapped in without touching the
  shader work.
- **Ambient occlusion is still only baked.** The horizon-scan grounds the
  terrain, but small objects — rocks, benches, the dog — are grounded by the
  shadow map alone.
- No foot IK, so feet still skate slightly on steep ground. Models are not yet
  Meshopt-compressed, which measurement says is worth 2,268 KB → 867 KB.
- **Still no cascaded shadow maps.** One cascade, fitted tight around the
  player; nothing beyond 40 m self-shadows.

---

## Controls

Identical to `alpine.html`.

| | |
|---|---|
| `W A S D` | walk · `Shift` to stride out |
| drag | look around |
| `SPACE` | hold the lead steady, or crouch and reassure |
| `E` | knock, sit, fill a bowl, say hello |
| `C` / `F` | camera / shutter · `P` photo wall |
| `M` | map |
| `1`–`4` | radio · `0` mute · `T` cycle weather |

Debug hooks: `?go` skip the title · `?h=18.5` set the hour · `?wx=rain` ·
`?dog=yuki` start a walk · `?q=low|medium|high` force a quality tier ·
`?steps=N` sub-step the simulation.
