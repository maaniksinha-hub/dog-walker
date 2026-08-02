# The Quiet Miles — design notes

`trail.html` — nature trails, woods, meadows, a river running down to the sea.
Open the file in a browser; nothing to install.

**Play it online:** https://maaniksinha-hub.github.io/dog-walker/ (public)
Also at https://claude.ai/code/artifact/3327b25b-b71a-4803-8181-ed10d76af0d6 (private)

Nothing earlier was touched. `index.html` and `poc.html` (the tiny-planet
originals) and `city.html` (the city version, with its own link and its own
`DESIGN.md`) all still work exactly as they did.

```sh
npm i three@0.160.0
node build-standalone.mjs trail.html      # -> trail.standalone.html, no network
```

---

## What changed from the city version

| | city | trails |
|---|---|---|
| world | 560m street grid, 7 districts | 640m valley: forest, meadow, foothill, ridge, marsh, river, lake, beach |
| terrain | flat with one hill | fBm heightfield, carved river valley, lake basin, coastline |
| look | photoreal-ish, warm grade | cel shading — 3-band toon ramp, ink outlines, anime backlight |
| characters | plain capsules | oversized heads, drawn faces, six expressions |
| sound | ambient + synth stations | **lofi** — drums, bass, tape-warped keys, vinyl — over live nature |

---

## The land

A single fBm heightfield, shaped by masks rather than authored: a ridge
climbing to the north-west, a coastline dissolving into the sea in the south,
a river valley carved along a polyline from the high ground to the river
mouth, a lake basin, and a flattened green for the hamlet.

Heights come from a 513×513 cache sampled bilinearly — the raw function walks
the river polyline and is far too heavy to call per frame.

**Biome mix:** forest 27%, meadow 25%, ridge 16%, sea 12%, foothill 10%,
marsh 4%, river 3%, lake 3%, beach 1%.

Water is a real boundary. `waterYAt` gives the surface height of river, lake
or sea over any point; anything deeper than 0.7m turns you along the bank
instead of letting you walk in. Dogs wade to 1.0m. Steep ground turns you
aside the same way, so cliffs are edges rather than walls.

## The look

- **Cel shading** — every material is `MeshToonMaterial` on a shared 3-band
  ramp, so light falls in steps rather than gradients.
- **Ink outlines** — back-face hulls, with thickness specified in *world
  units* and converted per mesh. A flat percentage scale makes a 0.08m ear
  outline sub-pixel while giving a roof a fat black band.
- **The backlight** — a second cool directional light from behind and across
  the sun. This is most of what makes it read as anime rather than as a toy.
- **Sky** — a shader with drifting fBm cumulus projected onto a plane
  overhead, lit from the sun's direction, plus stars at night.
- **Grass** — instanced cross-quads that lean on the wind in the vertex
  shader. They sit on a deterministic world lattice and only fill in near the
  player, refilling as you walk: a fixed budget spread over the whole map gave
  one tuft per 29m², which reads as sprigs, not a field.

## The faces

Expressions are transparent canvas overlays on a plane in front of the head,
so one small shared set serves every character regardless of skin tone.
People get calm / happy / blink / worried / sleepy / wow; dogs get calm /
happy / blink / wary / sleepy. Eyes are drawn as an iris ring with two
catchlights rather than a flat blob — at any real viewing distance a filled
oval just reads as sunglasses.

The dog's face is driven by its state, so you can read the animal without
looking at a meter: wary when its calm drops, sleepy when it is flagging,
happy when it is calm and moving.

## The sound

**Lofi, live, over the valley.** A 16th-note scheduler with swing pushes the
off-beats late — that is most of the feel. Each station has its own tempo,
key and four-bar progression of 7ths and 9ths:

- *Riverbank Tapes* — 74bpm, F, warm
- *Study, Cedar Room* — 68bpm, sparser, darker
- *Night Porch* — 61bpm, minor, slowest
- *Birds only* — no music at all, fully supported

Drums are synthesised (sine kick, band-passed noise snare, high-passed hats).
Keys are pairs of detuned sines with a slow LFO on the frequency — the
tape-warped electric piano. The whole music bus is band-limited and dusted
with vinyl crackle.

Underneath, the valley plays itself: wind in the trees scaled by weather,
water that gets louder as you approach the river, lake or surf (and changes
filter for surf), birdsong by biome and hour, crickets and an owl after dark,
gulls at the shore.

## What carried over

The leash (tension read from the dog's intent, not the constraint residual),
the five dog archetypes, care and attention as the only progression,
reputation and per-owner trust, the sky and weather dials, photography and
the photo shelf, the map that reveals only where you've walked, seasons on a
long clock, and localStorage persistence.

Deer replace traffic as the thing that startles a nervous dog: get within
26m and they break cover, which spooks your dog and counts as a wild thing
seen.

## Controls

| | |
|---|---|
| `W A S D` | walk (3.4 m/s) · `Shift` to stride out (6.0 m/s) |
| drag | look around |
| `SPACE` | hold the lead steady, or reassure a frightened dog |
| `E` | knock, sit, let the dog drink, crouch down, say hello |
| `C` / `F` | camera / shutter · `P` the photo shelf |
| `M` | map |
| `1`–`4` | radio · `T` cycle weather · drag the dials for sky and weather |

Debug: `?go` · `?h=17.5` · `?wx=mist` · `?at=x,z` · `?dog=aoi` · `?steps=N`.

## Movement

Walking is 3.4 m/s and striding out is 6.0 m/s, reached in about a twelfth of
a second. Uphill costs you up to 40% of that, but only uphill: the grade is
measured along the direction you are actually travelling, so contouring and
descending are free. Taxing the raw slope magnitude instead — as an earlier
version did — quietly capped you at two-thirds speed almost everywhere.

Dog paces run 1.75–3.3 m/s so a healthy dog can match a brisk human; heeling
means matching your pace within what the animal can manage, rather than a
fixed fraction of it. The old boy genuinely cannot keep up with a run, and
you will feel that in the lead — which is the intended lesson.

## Known limits

- Stylised, not photoreal — that is the point here, but it is a change of
  direction from the city version rather than an improvement on it.
- Faces are flat overlays, not rigged geometry; they read from the front and
  from three-quarters, and disappear in profile.
- The stray-dog trust thread and a furnishable home are still designed but
  unbuilt.
