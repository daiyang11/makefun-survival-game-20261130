# makefun-survival-game-20261130

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/daiyang11/makefun-survival-game-20261130/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/daiyang11/makefun-survival-game-20261130/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**Emberwild** — a complete survival game that plays offline in a desktop browser from its own files. Gather wood, stone and berries by day, build a campfire before dark, and survive the wolves that hunt at night. Survive three nights to win.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network, no dependencies: `game/` is plain HTML and ES modules, and `main.ts` (Node 22, standard library only) hands the entry in with `MAKEFUN_OUTPUT_DIR=out node main.ts`.

## How to play

- **WASD / arrow keys** — move. **Click or Space** — swing the axe toward the cursor: chop trees, mine rocks, pick berries, fight wolves.
- **E** — build a campfire (3 wood + 2 stone). Firelight holds the wolves off.
- **F** — set a spike trap (3 wood). **Q** — eat (berries +22 hunger, meat +35 hunger and +8 health).
- **P** — pause.
- Hunger drains all day; at zero hunger your health drains. Daylight slowly heals you while you are well fed. Each dawn survived scores +25; a wolf defeated scores +15.

## Screenshots

Four real renders of the game, taken in a browser from `?shot=` scenes (`shots.json`): the title over a fresh clearing, gathering at midday, night at the campfire with wolves closing in, and the end of a run.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
