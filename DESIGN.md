# The Long Walk — design notes

`city.html` — an open-world city built for exploration, companionship, and the
pleasure of a slow walk. Open the file in a browser; nothing to install.

**Play it online:** https://claude.ai/code/artifact/a4e701c5-9cad-4470-b890-68113a7773b8

That hosted copy is built by `build-standalone.mjs`, which inlines three.js so
the page makes no network requests at all:

```sh
npm i three@0.160.0
node build-standalone.mjs        # -> city.standalone.html
```

The original tiny-planet game is untouched: `index.html` (3D) and `poc.html`
(the 2D canvas proof of concept) still work exactly as they did.

---

## The honest constraint

The brief asks for GTA scale with photoreal geometry. A single HTML file with no
asset pipeline, no streaming, and no baked lighting cannot carry that, so the
fidelity target moved rather than the design:

- **Scale** — a ~560m × 560m city, tuned to walking speed. Crossing it on foot
  takes several minutes. Everything is procedurally generated at load: ~400
  buildings across six districts, ~700 trees, benches, lamps, hydrants, water
  bowls, piers, boats.
- **Look** — stylised-realistic, not photoreal: real materials and shadows under
  ACES tonemapping with a deliberately warm grade, physically-arced sun, volumetric
  fog. It reads as a place with weather, not as a photograph.

Everything else in the brief is implemented as mechanics, not as set dressing.

---

## The four pillars, and where they live in the code

### 1. The player composes their own calm

The instrument sits bottom-right, always present, never a settings menu.

- **Sky dial** — drag it and the clock moves with your hand. Light, shadow
  length, sky gradient, window glow and street lamps all follow continuously.
  Keyframed palettes in `SKY_KEYS`, interpolated per frame in `updateSky`.
- **Weather dial** — clear, overcast, rain, fog, first snow. Each changes light,
  fog density, saturation, ground wetness, *and how many residents are outside*.
  Rain genuinely empties the streets (`wx.out` feeds `updatePeds`).
- **Radio** — four stations plus silence, all synthesised in WebAudio through a
  generated convolution reverb. Music thins out at night and opens up at golden
  hour. Station 0 is ambient-only and fully supported.
- Time also advances on its own (~110s per in-game hour) if you leave it alone.

### 2. Reward attention, not achievement

There is no score, no timer, no fail state. The only number that grows is
reputation, and it grows from noticing:

| act | effect |
|---|---|
| letting a sniff finish instead of pulling on | +rep, dog calms |
| filling a water bowl | +rep, thirst restored |
| sitting on a bench (camera settles, you just sit) | +rep, rest restored |
| crouching down with the dog | +rep, +trust with that owner |
| letting two dogs greet | +rep, both calm |
| a photograph | +rep |

The worst outcome is a walk that ends early and gently.

### 3. The leash is the heart

`updateDog` is the largest system in the file, and the leash is the point of it.

The dog runs its own state machine — `heel`, `sniff`, `pull`, `freeze`, `flag`,
`drink`, `rest`, `greet` — driven by an archetype (anxious rescue, old boy,
puppy, escape artist, the regular). It picks its own smells, biased toward
whatever lies ahead of you and toward hydrants and tree bases.

The rope is a two-way constraint. When it runs out, the dog is pulled back *and
you are towed forward*, split by a grip factor. **Hold SPACE** to steady the
lead: your grip rises from 0.52 to 0.88, the dog is reined in, and you slow
down. Hold it near an anxious dog and it reads as reassurance instead — calm
climbs sharply.

Tension is measured from the dog's *intent* — how hard it is driving outward
along the rope — not from the leftover overshoot after the constraint resolves.
That distinction is the whole feel: measuring the residual gave a dead rope,
because the solver zeroes it every frame. The leash visibly sags with slack and
straightens as it comes tight.

Pulling against a taut lead costs the dog calm. Negotiation, not steering.

### 4. The city becomes yours

- **The map (M)** is warm paper that starts blank and reveals only the ground you
  have actually walked. District names appear once you've been there; client doors
  appear once you know them. No icon soup.
- **Reputation tiers** are written, not numeric: *a stranger with a leash* →
  *a face they've seen before* → *someone they nod to* → *the dog walker. Theirs.*
  → *part of the street*. Regulars start waving once you're known.
- **Recurring faces** — barista, street musician, jogger, the kid from the third
  floor, the shopkeeper — keep their own hours and say different things the more
  often you meet them.
- **Photography (C)** is the anti-combat: framing lines, a zoom, and a wall of
  photographs (P) captioned with district, hour and weather. Persisted.
- **Seasons** turn on a long clock (every four in-game days), recolouring foliage.
- Reputation, per-owner trust, explored map, season and photos all persist to
  `localStorage`.

---

## The walk, beat by beat

1. **Pickup** — a lamp burns over each client's door. Knock, and they say
   something different depending on how much they trust you.
2. **The leash** — negotiation begins.
3. **The city offers** — no objective markers anywhere. A whisper line
   occasionally notices something; it never instructs.
4. **Small acts of care** — three faint meters (rest, water, calm) appear only
   while you have a dog, and go amber only when something needs you.
5. **Dropoff** — the owner's warmth reflects the walk, and you get a quiet card:
   distance, minutes out, sniffs honoured, bowls filled, rests taken, dogs met,
   districts crossed.

---

## Districts

Hillside (elevated, pitched roofs, wide views) · Old Town (dense, cobbled) ·
Market · Apartments (tall, stepped) · Green Belt (the exhale — lawn, pond,
wandering paths, off-leash dogs) · Harbour (quay, railing, piers, gulls, benches
facing the water) · Riverside (low, quiet, industrial edge).

---

## Controls

| | |
|---|---|
| `W A S D` | walk · `Shift` for a brisk pace |
| drag | look around |
| `SPACE` | hold the leash steady |
| `E` | knock, sit, fill a bowl, crouch, say hello |
| `C` / `F` | camera / shutter · `P` photo wall |
| `M` | map |
| `1`–`4` | radio · `0` mute · `T` cycle weather |

Debug hooks: `?go` skip the title · `?h=18.5` set the hour · `?wx=rain` ·
`?at=x,z` · `?dog=nadia` start a walk · `?steps=N` sub-step the simulation
(useful when the renderer is slow — the leash hates a long timestep).

---

## Known limits

- Not photoreal, for the reasons above.
- Trams and shop interiors are implied (sound, schedules, lit windows), not enterable.
- The stray-dog trust thread and the home base with mementos are designed but not
  built; the photo wall stands in for the latter.
- Requires WebGL2 and fetches three.js from unpkg, matching `index.html`.
