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

Defaults are tuned for a modern laptop on integrated graphics. Press `Q` in
game to cycle low → medium → high (twice, to confirm — it reloads, because
shadow resolution and the post chain are fixed at startup), or force one with
`?q=high`. The choice persists.

| | shadow map | bloom | SMAA | pixel ratio cap | grass blades | shadow distance |
|---|---|---|---|---|---|---|
| low | 1024 | – | – | 1.0 | 9,000 | 160 m |
| medium *(default)* | 2048 | ✓ | ✓ | 1.5 | 15,000 | 220 m |
| high | 4096 | ✓ | ✓ | 2.0 | 26,000 | 320 m |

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
