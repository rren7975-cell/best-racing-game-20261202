# Ember Ridge Grand Prix

[![Best Racing Game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/rren7975-cell/best-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/rren7975-cell/best-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original top-down racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Race 3 laps of the Ember Ridge sunset circuit against five AI rivals — brake late into the hairpin, drift the S-curves, hit the boost pads and spend your nitro on the straights.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open http://localhost:8080). No network, no build step.

- **Drive:** Arrow keys / WASD (or hold the mouse button and steer toward the pointer)
- **Nitro boost:** Space (collect pink N pickups for more)
- **Handbrake drift:** Shift — the tail steps out and leaves skid marks
- **Pause:** P · **Mute:** M

Pick one of three cars on the title screen — Comet GT (balanced), Falcon S (top speed), Badger R (grip and launch) — each with its own handling. The HUD shows lap (1–3), position (of 6), speed in km/h, nitro, lap times and a live minimap. Off the asphalt you slow down; the finish line ends the race and the results screen shows your total time, best lap and the full standings. Your best race time is saved on the machine.

## What is in the game

- A hand-built circuit (Catmull-Rom loop through 15 control points) with kerbs, a chequered start/finish line, sand run-offs, boost pads and nitro pickups
- Arcade car physics: acceleration, braking, steering that fades near top speed, lateral grip, handbrake drifts, off-track slowdown
- Five AI rivals with distinct colours, silhouettes and skill, rubber-banding so the field stays close for a whole race
- Race logic: 3 laps, checkpoint-guarded lap counting, live positions, best/last lap times, countdown start, results screen
- Synthesised WebAudio sound: engine hum that follows speed, skid hiss, boost whoosh, countdown beeps, finish fanfare and a bass loop — no audio files
- Particles (exhaust, boost spray, off-track dust), skid marks, speed lines in the HUD bar

## Layout

- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (tuning, track, cars), `track.js` (circuit geometry), `physics.js` (car handling), `ai.js` (rival drivers), `race.js` (laps, timing, positions, pickups), `render.js` (all drawing), `audio.js` (synthesised sound), `input.js` (keyboard + mouse), `shots.js` (screenshot scenes), `main.js` (boot + loop)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code: title, mid-race, drift, results
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

The four screenshots are staged with `?shot=start|race|drift|finish&seed=7`: each plays the real rules forward from a fresh race with a pure-pursuit autopilot, so every frame is what a real game looks like and the same seed always gives the same frame.

## License

MIT — see `LICENSE`.
