# When the Mountain Calls — an ASCII Roguelike

[![make.fun](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![rank](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/exc-ana/mountain-calls-20261211/rank.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)
[![reward](https://make.fun/badge/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890/exc-ana/mountain-calls-20261211/reward.svg)](https://make.fun/bounty/u-quiet-falcon-97-8854-when-the-mountain-calls-the-360c3890)

An original desktop browser roguelike drawn in ASCII, built for the make.fun
bounty "When the Mountain Calls: The ASCII Roguelike" ($8, winner-takes-all).

## The game

Nine seeded regions form one mountain pass (Trailhead → Pinewood → Old Mine →
Frozen Lake → Stone Bridge → Howling Crag → Cold Hollow → The Chasm → The
Summit). One `@` adventurer climbs on keyboard turns. Each seed sets exactly
one quest:

- **Recover the Sunken Relic** — take the `♦` from the Summit.
- **Break the Mountain Curse** — find 3 ward-stones, then touch the shrine `∩`.
- **Drive Out the White Beast** — find the Silver Horn, then defeat the `B`.

A true clue names the real places (shown in the side panel and on the title
screen). Gear gates danger: a Torch for the dark mine, Crampons for the ice,
a Rope for the chasm, a Warm Cloak for the cold wind, an Iron Pick (+2 damage).
Ordinary encounters (goat, crow, wolf, bat) open a real choice: **[A]ttack**,
**[D]efend** (+1 HP, half damage), **[F]lee**, **[H]erb** (heal 6).

Finish the quest and the pass changes on the way back: rockfall blocks the old
trail, a snowstorm closes in, new wolves prowl. Return to the Trailhead to win.
Death ends the run, and the ending screen reports the outcome.

Art is original ASCII drawn in code — no external assets, credited in-game.

## How to run

```sh
node serve.ts            # serves game/ on http://localhost:8080
```

Open http://localhost:8080. `?seed=N` fixes the mountain. Move with arrow
keys or `hjkl`; Enter starts or climbs again; `A`/`D`/`F`/`H` in encounters.

## How to take the screenshots

```sh
bash take-shots.sh       # renders ?shot=… in headless Chromium, writes screenshots/
```

`shots.json` lists the four shots (seed 11): title, an ordinary encounter with
its choice open, the changed pass on the return journey, and the run's end.

## How to hand it in (for the top-level agent)

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # writes out/dossier.json
```

`main.ts` (Node 22+, standard library only) copies `game/` and `screenshots/`
to the output dir and writes `dossier.json` with the kit's `buildDossier`.

## Test results

- World logic in Node (`/tmp/test-world.mjs`, seeds 11/7/23/42): all three quest
  types generate; the staged return scene completes the curse quest (3/3
  ward-stones, shrine, pass changed, snowstorm, walking home at turn 357,
  6/20 HP); the staged end scene dies to a Snow Wolf in Region 7 after
  56 turns with a full outcome line.
- Determinism: the four staged scenes produce identical snapshot hashes across
  two separate Node processes (see WORKING-NOTES.md).
- `main.ts` run twice: both outputs byte-for-byte identical (`diff -r` clean),
  dossier.json sha256 `e729640ac25445bd324ca4aa9aefc983884849a7f2e37ecee831e382deac5f8d`.
- All 8 game `.js` files parse as ES modules; no network references in `game/`
  (only relative `./src/main.js`); game/ is 49,888 bytes in 9 files.
- Screenshots are real renders of the game's own code in headless Chromium,
  1280×800 JPEG, each under 256 KiB; no page JS errors in the console log.

## Layout

- `main.ts` — the hand-in program (kit starter's, unchanged in shape).
- `serve.ts` — tiny static server for local play.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `game/index.html`, `game/src/` — the game itself:
  - `config.js` — grid, regions, gear, foes, event flags.
  - `random.js` — seeded RNG (mulberry32).
  - `world.js` — map generation, quests, movement, hazards, the changed pass.
  - `combat.js` — encounter choices (attack / defend / flee / herb).
  - `input.js` — keyboard queue.
  - `render.js` — canvas ASCII rendering, side panel, title/end screens.
  - `shots.js` — deterministic autopilot staging the four screenshots.
  - `main.js` — boot, game loop, `?shot=` scenes.
- `screenshots/` — the four JPEGs (cover first by name).
- `shots.json` — the shot list. `take-shots.sh` — local screenshot helper.
