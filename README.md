# Grand Prix — 5-Circuit Racing

[![Best Racing Game](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Rank](https://make.fun/badge/best-racing-game-20261202-2000/rren7975-cell/best-racing-game-20261202/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)
[![Reward](https://make.fun/badge/best-racing-game-20261202-2000/rren7975-cell/best-racing-game-20261202/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000)

A complete, original top-down racing game for the [make.fun best racing game bounty](https://make.fun/bounty/best-racing-game-20261202-2000). Pick one of three modes, one of five circuits and one of eight handling-distinct cars, then race 3 laps against seven AI rivals — brake late into the hairpin, drift the S-curves, tuck into a slipstream for a speed boost, chase your best-lap ghost, and watch the live timing tower as the field fights for the same piece of road. Win races to earn credits, spend them on eight garage upgrades and six paint liveries, chase twelve trophies, and take the five-round Lantern Cup.

**The circuits:** Ember Ridge (sunset, fast S-curves), Monsoon Coast (cliff coast road, long straights), Cinder Peak (volcano night, hairpin wiggle), Aurora Fjords (snow fjords, long bridge straight), Jade Terraces (green terraces, tight switchbacks). Each is a full 3-lap race with its own shape, ground palette and length.

**The modes:** Single Race (3 laps, 8 cars), Time Trial (solo — just you, the clock and your best-lap ghost), Lantern Cup (5 rounds, one per circuit, points 10-8-6-5-4-3-2-1, standings after every round).

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open http://localhost:8080). No network, no build step.

- **Drive:** Arrow keys / WASD (or hold the mouse button and steer toward the pointer)
- **Nitro boost:** Space (collect pink N pickups for more)
- **Handbrake drift:** Shift — the tail steps out and leaves skid marks
- **Pick a circuit:** click a circuit card, or press 1 / 2 / 3 / 4 / 5 on the title screen
- **Garage:** G · **Trophies:** T · **Back:** B
- **Pause:** P · **Mute:** M

Pick one of eight cars on the title screen — Comet GT (balanced), Falcon S (top speed), Badger R (grip and launch), Kestrel R (drifty turner), Rhino GT (fastest straight), Wasp S (rocket launch), Mantis GT (blade-sharp turn-in), Orca S (smooth and quick) — each with its own top speed, acceleration, grip and steering. The HUD shows lap (1–3), position (of 8), speed in km/h, nitro, lap times, sector splits (S1/S2/S3 with best sectors) and a live timing tower with every car's gap to the leader. Drafting behind a rival triggers a slipstream boost (+10% top speed, with a wind swell and a HUD callout); from lap 2 your best-lap ghost car replays your quickest lap, translucent, for you to chase. Off the asphalt you slow down; the finish line ends the race and the results screen shows your total time, best lap, best sectors, credits earned, newly unlocked trophies and the full standings. Your best race time is saved per circuit on the machine.

## What is in the game

- Five hand-built circuits (Catmull-Rom loops through 12–15 control points each) with kerbs, a chequered start/finish line, sand run-offs, boost pads and nitro pickups — each with its own ground palette
- Arcade car physics: acceleration, braking, steering that fades near top speed, lateral grip, handbrake drifts, off-track slowdown, slipstream drafting
- Eight player cars with distinct handling (top speed / acceleration / grip / steering all differ)
- Seven AI rivals with distinct colours, silhouettes and skill, rubber-banding that scales with the gap so the field stays close for a whole race
- Race logic: 3 laps, checkpoint-guarded lap counting, live positions, best/last lap times, sector splits, live timing tower with gaps, best-lap ghost, countdown start, results screen
- Three modes: single race, solo time trial (no rivals, target-best panel), and the 5-round Lantern Cup with points and standings
- Career: race credits by finishing position, eight garage upgrades (top speed, grip, acceleration, nitro, slipstream, drift, pit crew), six paint liveries, twelve achievements (wins per circuit, ghost hunter, slipstream pro, drift king, speed demon, cup champion)
- Synthesised WebAudio sound: engine hum that follows speed, skid hiss, boost whoosh, slipstream swell, countdown beeps, finish fanfare and a bass loop — no audio files
- Particles (exhaust, boost spray, off-track dust), skid marks, speed lines in the HUD bar

## Layout

- `game/index.html` — the page; `game/src/` — one file per job: `config.js` (tuning, circuits, cars, modes, upgrades, liveries, achievements), `track.js` (circuit geometry), `physics.js` (car handling), `ai.js` (rival drivers, rubber-band), `race.js` (laps, timing, slipstream, ghost, sectors), `render.js` (all drawing, timing tower, title/garage/trophies/cup screens), `audio.js` (synthesised sound), `input.js` (keyboard + mouse), `shots.js` (screenshot scenes), `career.js` (credits, upgrades, liveries, achievements), `cup.js` (Lantern Cup points and standings), `main.js` (boot + loop)
- `main.ts` — the entry program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — four real renders of the game's own code: title (all five circuits, eight cars, three modes), Aurora Fjords mid-race, Lantern Cup standings, garage
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged

## Screenshots

The four screenshots are staged with `?shot=start|race|drift|finish|garage|cup|trophies&seed=7` (add `&track=0|1|2|3|4` to stage another circuit): each plays the real rules forward from a fresh race with a pure-pursuit autopilot, so every frame is what a real game looks like and the same seed always gives the same frame.

## License

MIT — see `LICENSE`.
