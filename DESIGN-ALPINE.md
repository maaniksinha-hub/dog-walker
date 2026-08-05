# The High Col — design notes

`alpine.html` — a glacial valley under enormous cloud, after the reference
image: emerald meadows, a braided stream, snow on the tops, monumental cumulus.

Nothing earlier was touched. `trail.html`, `city.html`, `index.html` and
`poc.html` all still work exactly as they did, each with its own link.

## The shape of the place

Everything comes from one cross-section: a flat floor, then a wall that
steepens as it climbs, with the axis meandering and a stream carved down the
middle. Ribs, gullies and a cirque at the head are noise on top of that.

**Proportion is the whole problem here, and it is arithmetic, not taste.**
For sky to sit above the skyline in a 52° frame, the tallest thing in view
needs a height-to-distance ratio under about 0.25. Three separate versions
failed that test before the numbers were set deliberately:

| attempt | what happened |
|---|---|
| floor dropping 280m over the valley | a 29% ramp — the ground filled the entire frame and you never saw sky at all |
| walls 720m tall over a 230m run | 72° cliffs, so every surface classified as rock and the valley became a grey slot |
| backdrop peaks 1900m tall at 900m | one grey wall across the top of the screen |

What works: a floor at 9% grade, near walls of 300m over a 460m run (≈33°),
and a separate backdrop range of ~750m starting 1.1km out (≈20°). A 1200m
world cannot hold both a walkable floor and mountains far enough away to read
as mountains, so the far ones are scenery — a single coarse sheet tucked
under the playable terrain, coloured per-vertex by height and slope.

Air is clear up here: fog runs at about a third of the lowland density, or
the peaks wash out to nothing.

## The clouds

Real geometry, not a noise layer painted on the dome. Painted cumulus needs a
silhouette that holds up against a ridge and parallax as you walk, and a flat
fBm layer gives neither. Each tower is a cluster of spheres — broad and
flat-bottomed at the base, smaller and offset as it rises, which is what
gives the cauliflower edge. The shader is a wrapped diffuse against the sun
plus a height term, banded just enough to read as painted.

The band positions matter more than the colours: most of a sunlit cumulus is
white and only the underside goes blue. Centred bands made every sphere read
as a grey bubble.

## The stream

A braided alpine stream, not a moat. Held at a constant 1.3m it was deeper
than you can wade along its entire length, which quietly cut the valley in
two — a reachability flood fill found **47% of the map stranded**. It now
shallows into fords on a sine, so there is a crossing every 150m or so and
the whole valley is reachable.

## What carried over

The leash, the five dog archetypes, faces and gestures, the lofi radio over
live valley sound, reputation and trust, the sky and weather dials,
photography, the map that reveals only where you have walked, and
localStorage persistence (under its own key, so it does not collide with the
other versions).

Snow, scree and rock are blended from height and slope rather than switched
on a biome name, so grass fades into scree and scree into snowfield.

## Known limits

- The head of the valley is enclosed, as a cirque should be — there is very
  little sky in that direction by design.
- The backdrop range is scenery: it has no collision and you cannot reach it.
- Stylised, not photoreal. The reference is a painting and so is this.
