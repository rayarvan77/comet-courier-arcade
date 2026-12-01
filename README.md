[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/rayarvan77/comet-courier-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/rayarvan77/comet-courier-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

# Comet Courier

An original arcade game built for the [make.fun](https://make.fun) best arcade game bounty. You are Pip, a courier drone flying the last delivery route through a comet storm. Grab the glowing parcels, chain them into combos, and thread the rocks — dash straight through the small ones, but the big ones end your run.

## How to play

- **Arrows / WASD** — thrust the drone
- **Mouse (hold)** — steer toward the cursor
- **Space** — dash. A dash smashes small rocks (and earns +50) but a big rock still kills you, dashing or not
- **P** — pause · **M** — sound on / off
- **Space / click** — start, and fly again after game over

## The rules, in ten seconds

Parcels drift across the storm: collect every parcel in the wave to clear it and earn a wave bonus. Each pickup inside 3.5 seconds of the last raises your combo multiplier, up to ×9 — a chain pays far more than the same parcels collected slowly. Gold parcels are worth 500 but spawn out near the rocks. A shield power-up absorbs one hit; a magnet pulls parcels toward you for 8 seconds. Every wave is faster and denser than the last: from wave 3, comet streams streak in from the edges, and from wave 4 a crosswind pushes the whole storm sideways. You have 3 lives; a hit costs one, breaks your combo, and leaves you blinking invulnerable for two seconds.

## Play it

No build step, no network requests, no libraries — plain static files:

```sh
node serve.ts        # serves game/ on http://localhost:8080
```

Open http://localhost:8080 in a desktop browser and fly. Sound is synthesised live with WebAudio (pickup blips that climb with your combo, a dash whoosh, rock crunches, a wave-clear arpeggio and a quiet bass loop) — there are no audio files.

## Layout

- `game/index.html` — the page; a 1280×720 canvas, one module script
- `game/src/config.js` — tuning, colours, wave tables
- `game/src/random.js` — seeded RNG and rock silhouettes
- `game/src/audio.js` — synthesised sound effects and music
- `game/src/input.js` — keyboard and mouse input
- `game/src/entities.js` — drone, rocks, parcels, power-ups, particles, collisions
- `game/src/waves.js` — the wave director: spawns, quotas, comet streams
- `game/src/render.js` — all canvas drawing: storm, entities, HUD, screens
- `game/src/shots.js` — deterministic screenshot poses (`?shot=start|play|wave|end`)
- `game/src/main.js` — state machine, game loop, score rules
- `main.ts` — the hand-in program (Node 22, standard library only): copies `game/` and `screenshots/` to the output directory and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code: title, mid-flight, a wave-5 storm, and game over

## License

MIT — see [LICENSE](LICENSE).
