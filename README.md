# Emberwild

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/daiyang11/makefun-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/daiyang11/makefun-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A top-down 2D survival game that runs entirely offline in a desktop browser.
You wake in a clearing in the ember woods with an axe, an empty stomach, and
three nights to survive. Chop trees, mine stone, pick berries, build a
campfire before dark — and when the wolves come hunting, stay in the
firelight, set traps, and fight back. Survive until dawn after the third
night and the woods are yours.

## How to run

No build step, no install, no network. From this directory:

```sh
node serve.ts
```

Then open **http://localhost:8080** in desktop Chrome and play. Any other
static file server works too — serve the `game/` folder and open
`game/index.html`.

## How to play

| Input | What it does |
|---|---|
| WASD / arrow keys | Move |
| Mouse click or Space | Swing the axe at the cursor (chop, mine, pick, fight) |
| E | Build a campfire — costs 3 wood + 2 stone |
| F | Set a spike trap — costs 3 wood (max 5) |
| Q | Eat — meat first (+35 hunger, +8 health), then berries (+22 hunger) |
| P | Pause |
| R | Play again after the game ends |
| Click / Enter | Start from the title screen |

## The rules of the woods

- **One day is 90 seconds**: daylight, then dusk, then night, then dawn.
  Survive 3 nights to win; winning happens at the dawn after the third night.
- **Health and hunger** are shown as bars in the top-left. Hunger drains
  steadily; at zero hunger your health drains instead. In daylight, while
  well fed (hunger above 60), health slowly comes back.
- **The backpack holds four things**: wood, stone, berries and meat.
  Trees give wood, rocks give stone, bushes give berries — each node takes
  a few axe swings. Gathering scores +2 per resource.
- **A campfire** holds the wolves off: they circle its light instead of
  attacking. **Spike traps** wound any wolf that steps on one.
- **Wolves** spawn at the map edges each night — a few the first night, more
  later. A bite costs 8 health. Defeating one scores +15 and drops 1 meat.
  Surviving a dawn scores +25.
- The world is grown from a single seed, so the same seed always grows the
  same clearing, trees, rocks and nights. The game simulates at a fixed
  60 Hz step.

## Screenshots

The four screenshots in `screenshots/` are real renders of this game, taken
in headless Chromium from the game's own deterministic shot scenes
(`game/src/shots.js`, `?shot=` + `?seed=` in the URL):

1. **1-start.jpg** — the title screen over the clearing, late afternoon.
2. **2-play.jpg** — midday gathering: the player swinging at a tree beside a
   lit campfire, with wood, stone and berries already in the backpack.
3. **3-night.jpg** — night at the campfire, three wolves closing in from the
   dark while the player holds the firelight.
4. **4-end.jpg** — the game-over screen ("THE WILD CLAIMS YOU") with the
   day reached, the score, and the wolves defeated.

## Files

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to
  `/output` (or `$MAKEFUN_OUTPUT_DIR`) and writes `dossier.json`.
- `game/index.html` — the page; `game/src/` holds the game in modules:
  `config.js` (tuning), `random.js` (seeded RNG), `world.js` (simulation),
  `render.js` (canvas drawing + HUD), `input.js` (keyboard and mouse),
  `shots.js` (deterministic screenshot scenes), `main.js` (game loop).
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.
- `serve.ts` — the tiny static server above.
- `shots.json` — the four screenshot scenes and their URLs.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
