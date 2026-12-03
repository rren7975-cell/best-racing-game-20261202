# Grand Prix — 3-Circuit Racing

[![Best Racing Game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/rren7975-cell/best-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/rren7975-cell/best-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original top-down racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Pick one of three circuits and one of six handling-distinct cars, then race 3 laps against five AI rivals — brake late into the hairpin, drift the S-curves, tuck into a slipstream for a speed boost, chase your best-lap ghost, and watch the live timing tower as the field fights for the same piece of road.

**The circuits:** Ember Ridge (sunset, fast S-curves), Monsoon Coast (cliff coast road, long straights), Cinder Peak (volcano night, hairpin wiggle). Each is a full 3-lap race with its own shape, ground palette and length.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open http://localhost:8080). No network, no build step.

- **Drive:** Arrow keys / WASD (or hold the mouse button and steer toward the pointer)
- **Nitro boost:** Space (collect pink N pickups for more)
- **Handbrake drift:** Shift — the tail steps out and leaves skid marks
- **Pick a circuit:** click a circuit card, or press 1 / 2 / 3 on the title screen
- **Pause:** P · **Mute:** M

Pick one of six cars on the title screen — Comet GT (balanced), Falcon S (top speed), Badger R (grip and launch), Kestrel R (drifty, turns on a coin), Rhino GT (heavy bruiser, fastest straight), Wasp S (rocket launch, nimble) — each with its own top speed, acceleration, grip and steering. The HUD shows lap (1–3), position (of 6), speed in km/h, nitro, lap times, sector splits (S1/S2/S3 with best sectors) and a live timing tower with every car's gap to the leader. Drafting behind a rival triggers a slipstream boost (+10% top speed, with a wind swell and a HUD callout); from lap 2 your best-lap ghost car replays your quickest lap, translucent, for you to chase. Off the asphalt you slow down; the finish line ends the race and the results screen shows your total time, best lap, best sectors and the full standings. Your best race time is saved per circuit on the machine.

## What is in the game

- Three hand-built circuits (Catmull-Rom loops through 12–15 control points each) with kerbs, a chequered start/finish line, sand run-offs, boost pads and nitro pickups — each with its own ground palette
- Arcade car physics: acceleration, braking, steering that fades near top speed, lateral grip, handbrake drifts, off-track slowdown, slipstream drafting
- Six player cars with distinct handling (top speed / acceleration / grip / steering all differ)
- Five AI rivals with distinct colours, silhouettes and skill, rubber-banding that scales with the gap so the field stays close for a whole race
- Race logic: 3 laps, checkpoint-guarded lap counting, live positions, best/last lap times, sector splits, live timing tower with gaps, best-lap ghost, countdown start, results screen
- Synthesised WebAudio sound: engine hum that follows speed, skid hiss, boost whoosh, slipstream swell, countdown beeps, finish fanfare and a bass loop — no audio files
- Particles (exhaust, boost spray, off-track dust), skid marks, speed lines in the HUD bar

## Layout

- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (tuning, circuits, cars), `track.js` (circuit geometry), `physics.js` (car handling), `ai.js` (rival drivers, rubber-band), `race.js` (laps, timing, slipstream, ghost, sectors), `render.js` (all drawing, timing tower, title pickers), `audio.js` (synthesised sound), `input.js` (keyboard + mouse), `shots.js` (screenshot scenes), `main.js` (boot + loop)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code: title (all three circuits, six cars), Monsoon Coast mid-race, Cinder Peak drift, Ember Ridge results
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

The four screenshots are staged with `?shot=start|race|drift|finish&seed=7` (add `&track=0|1|2` to stage another circuit): each plays the real rules forward from a fresh race with a pure-pursuit autopilot, so every frame is what a real game looks like and the same seed always gives the same frame.

## License

MIT — see `LICENSE`.
