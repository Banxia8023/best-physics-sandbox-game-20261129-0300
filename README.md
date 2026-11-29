# best-physics-sandbox-game-20261129-0300

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Banxia8023/best-physics-sandbox-game-20261129-0300/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/Banxia8023/best-physics-sandbox-game-20261129-0300/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Tumble Yard — a 2D physics sandbox game. Build with planks, boxes, balls and wheels, then knock the gold stars off their perches: every star knocked down scores 25 points. The engine is a from-scratch impulse-based 2D rigid-body simulation (circles and rotated boxes, restitution and friction, a mouse spring for grabbing, explosions, and sleeping bodies so tall towers stand still), with four presets — Tower, Bridge, Dominoes and Cannon — a gravity slider, slow motion, and WebAudio sound effects. No network, no assets, no dependencies: everything is drawn with canvas. Deterministic: two runs of `main.ts` write identical bytes.

## Run it

```sh
node serve.ts --port 8080
```

Then open http://localhost:8080 and play. Drag to grab and throw bodies, scroll to zoom, right-drag to pan. `node main.ts` builds the submission dossier into `output/` (copies `game/` and `screenshots/` and writes `dossier.json`).

---

<sub>Entered on [make.fun](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
