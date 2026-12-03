// The race itself: cars, laps, timing, positions, boost pads, nitro pickups, particles and
// skid marks — plus slipstream drafting, a best-lap ghost car, sector splits and a live
// timing tower. No drawing and no browser in here — render.js paints this state.
import { BOOST_SPOTS, CARS, LAPS, PICKUP_SPOTS, RIVALS, TRACKS, TRACK_HALF_WIDTH } from './config.js';
import { createTrack } from './track.js';
import { createAiDriver } from './ai.js';
import { createCar, stepCar } from './physics.js';

export const COUNTDOWN_MS = 3000;
/** Slipstream window: a car 30–120 units behind another, near its centre line, drafts. */
const DRAFT_MIN = 30;
const DRAFT_MAX = 120;
const DRAFT_LATERAL = 26;

export function formatMs(ms) {
  if (ms <= 0) return '--:--.---';
  const total = Math.floor(ms);
  const m = Math.floor(total / 60000);
  const s = Math.floor((total % 60000) / 1000);
  const r = total % 1000;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${String(r).padStart(3, '0')}`;
}

export function createRace(random, carIndex, trackId = 0, options = {}) {
  const mode = options.mode === 'time' || options.mode === 'cup' ? options.mode : 'race';
  const solo = mode === 'time';
  const trackDef = TRACKS[((trackId % TRACKS.length) + TRACKS.length) % TRACKS.length];
  const track = createTrack(trackDef.points);
  const start = track.pointAt(0);
  const cars = [];
  const drivers = [];
  const specs = [];
  if (!solo) {
    for (let i = 0; i < RIVALS.length; i += 1) {
      const r = RIVALS[i];
      specs.push({ topSpeed: 415 + r.skill * 45, accel: 285, grip: 3.3, steer: 2.9, colour: r.colour, dark: r.dark, name: r.name, shape: r.shape });
    }
  }
  // Grid: rivals ahead in two columns, player last on the grid (back row).
  const grid = [];
  for (let row = 0; row < 4; row += 1) {
    grid.push({ back: 26 + row * 34, side: -24 });
    grid.push({ back: 26 + row * 34, side: 24 });
  }
  const baseSpec = CARS[carIndex % CARS.length];
  // Garage upgrades and the painted livery reshape the player's car before the race.
  const mult = options.multipliers || { top: 1, accel: 1, grip: 1, nitro: 0, draft: 1.10, driftGrip: 0.35, credits: 0 };
  const playerSpec = {
    ...baseSpec,
    topSpeed: baseSpec.topSpeed * mult.top,
    accel: baseSpec.accel * mult.accel,
    grip: baseSpec.grip * mult.grip,
    draftBonus: mult.draft,
    driftGrip: mult.driftGrip,
    colour: options.livery ? options.livery.colour : baseSpec.colour,
    dark: options.livery ? options.livery.dark : baseSpec.dark,
  };
  const allSpecs = [playerSpec, ...specs];
  const slots = [7, 0, 1, 2, 3, 4, 5, 6];
  for (let i = 0; i < allSpecs.length; i += 1) {
    const slot = grid[slots[i]];
    const bx = start.x - Math.cos(start.heading) * slot.back + Math.cos(start.heading + Math.PI / 2) * slot.side;
    const by = start.y - Math.sin(start.heading) * slot.back + Math.sin(start.heading + Math.PI / 2) * slot.side;
    cars.push(createCar(allSpecs[i], bx, by, start.heading));
  }
  // The player's nitro starts with the Big Nitro Tank's extra pip, when owned.
  cars[0].nitro = 1 + (mult.nitro || 0);
  for (let i = 1; i < cars.length; i += 1) {
    drivers.push(createAiDriver(RIVALS[i - 1], (i % 2 === 0 ? -1 : 1) * (14 + random() * 22)));
  }
  const boosts = BOOST_SPOTS.map((at) => {
    const p = track.pointAt(at);
    return { x: p.x, y: p.y, heading: p.heading, at, hit: 0 };
  });
  const pickups = PICKUP_SPOTS.map((s) => {
    const p = track.pointAt(s.at);
    return {
      x: p.x + Math.cos(p.heading + Math.PI / 2) * s.side,
      y: p.y + Math.sin(p.heading + Math.PI / 2) * s.side,
      taken: false,
    };
  });
  const particles = [];
  const skids = [];
  const state = {
    track, trackDef, cars, drivers, boosts, pickups, particles, skids,
    elapsedMs: 0,
    countdownMs: COUNTDOWN_MS,
    phase: 'countdown',
    mode,
    player: cars[0],
    positions: cars.map((_, i) => i + 1),
    tower: [],
    raceOver: false,
    results: null,
    message: '',
    messageMs: 0,
    bestEverMs: 0,
    // Best-lap ghost: samples of the player's quickest lap, keyed by lap progress.
    ghostTrail: [],
    ghost: null,
    ghostSamples: [],
    draftSteps: 0,
    driftMs: 0,
    maxKmh: 0,
    nitroMax: 3 + (mult.nitro || 0),
    stepCount: 0,
  };
  for (const car of cars) {
    const near = track.nearest(car.x, car.y, 0);
    car.trackIndex = near.index;
    car.progress = track.progressAt(near.index);
    car.lapStartMs = 0;
    car.sectorStartMs = 0;
  }

  function totalProgress(car) {
    return (car.lap - 1) + car.progress;
  }

  function updatePositions() {
    const order = cars
      .map((car, i) => ({ i, p: car.finished ? 99 + (1 - car.finishMs / 1e9) : totalProgress(car) }))
      .sort((a, b) => b.p - a.p);
    state.positions = new Array(cars.length);
    order.forEach((entry, rank) => {
      state.positions[entry.i] = rank + 1;
    });
    // Live timing tower: position, name and gap to the leader.
    const lapMs = state.player.bestLapMs > 0 ? state.player.bestLapMs : 85000;
    const leader = cars[order[0].i];
    const leaderP = order[0].p;
    state.tower = order.map((entry) => {
      const car = cars[entry.i];
      let gapText;
      if (entry.i === order[0].i) gapText = 'LEADER';
      else if (car.finished && leader.finished) gapText = formatMs(car.finishMs - leader.finishMs);
      else if (leader.finished) gapText = `+${(((LAPS - entry.p) * lapMs) / 1000).toFixed(2)}`;
      else gapText = `+${(((leaderP - entry.p) * lapMs) / 1000).toFixed(3)}`;
      return { name: car.spec.name, pos: state.positions[entry.i], gapText, finished: car.finished };
    });
  }

  function spawnParticle(x, y, vx, vy, life, colour, size) {
    if (particles.length > 420) particles.shift();
    particles.push({ x, y, vx, vy, life, maxLife: life, colour, size });
  }

  function carExhaust(car, drive) {
    const backX = car.x - Math.cos(car.angle) * 22;
    const backY = car.y - Math.sin(car.angle) * 22;
    if (car.boostTimer > 0) {
      spawnParticle(backX, backY, -Math.cos(car.angle) * 120 + (random() - 0.5) * 60, -Math.sin(car.angle) * 120 + (random() - 0.5) * 60, 0.35, '#39c5ff', 5);
    } else if (drive.throttle > 0 && car.speed > 60) {
      if (random() < 0.35) spawnParticle(backX, backY, (random() - 0.5) * 30, (random() - 0.5) * 30, 0.5, 'rgba(200,200,200,0.5)', 3);
    }
    if (car.offTrack && car.speed > 80) {
      spawnParticle(car.x + (random() - 0.5) * 30, car.y + (random() - 0.5) * 30, (random() - 0.5) * 40, (random() - 0.5) * 40, 0.6, '#c9a86a', 4);
    }
  }

  function addSkid(car) {
    if (skids.length > 500) skids.shift();
    const lx = Math.cos(car.angle + Math.PI / 2);
    const ly = Math.sin(car.angle + Math.PI / 2);
    for (const side of [-9, 9]) {
      skids.push({ x: car.x - Math.cos(car.angle) * 16 + lx * side, y: car.y - Math.sin(car.angle) * 16 + ly * side, life: 8, angle: car.angle });
    }
  }

  /**
   * Slipstream: a car tucked in behind another — ahead of it, close, near its centre
   * line — drafts and gains top speed (physics.js reads car.draftTimer).
   */
  function updateDraft(car) {
    for (const other of cars) {
      if (other === car || other.finished) continue;
      const dx = other.x - car.x;
      const dy = other.y - car.y;
      const dist = Math.hypot(dx, dy);
      if (dist < DRAFT_MIN || dist > DRAFT_MAX) continue;
      const ahead = (dx * Math.cos(car.angle) + dy * Math.sin(car.angle)) / dist;
      const lateral = Math.abs(-dx * Math.sin(car.angle) + dy * Math.cos(car.angle));
      if (ahead > 0.86 && lateral < DRAFT_LATERAL) {
        const wasDrafting = car.draftTimer > 0;
        car.draftTimer = 0.15;
        if (car === state.player) {
          state.draftSteps += 1;
          if (!wasDrafting) state.audioDraft = true;
        }
        return;
      }
    }
  }

  /** Where the ghost car sits at this lap progress, or null when there is no best lap yet. */
  function ghostAt(progress) {
    const trail = state.ghostTrail;
    if (trail.length < 2) return null;
    let lo = 0;
    let hi = trail.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (trail[mid].p < progress) lo = mid + 1;
      else hi = mid;
    }
    const b = trail[Math.min(lo, trail.length - 1)];
    const a = trail[Math.max(0, lo - 1)];
    const span = Math.max(1e-6, b.p - a.p);
    const t = Math.max(0, Math.min(1, (progress - a.p) / span));
    return {
      x: a.x + (b.x - a.x) * t,
      y: a.y + (b.y - a.y) * t,
      angle: a.angle + (b.angle - a.angle) * t,
    };
  }

  /** Lap bookkeeping: the start line only counts after the mid-lap checkpoint was passed. */
  function lapCheck(car, nowMs) {
    const prev = car.progress;
    const near = track.nearest(car.x, car.y, car.trackIndex);
    car.trackIndex = near.index;
    car.progress = track.progressAt(near.index);
    // Sector splits for the player: S1 ends at 1/3 of a lap, S2 at 2/3.
    if (car === state.player && !car.finished) {
      for (let s = 0; s < 2; s += 1) {
        const mark = (s + 1) / 3;
        if (car.sectorIndex === s && prev < mark && car.progress >= mark) {
          const t = nowMs - car.sectorStartMs;
          car.sectorTimes[s] = t;
          if (car.sectorBest[s] === 0 || t < car.sectorBest[s]) car.sectorBest[s] = t;
          car.sectorIndex = s + 1;
          car.sectorStartMs = nowMs;
        }
      }
    }
    if (prev < 0.5 && car.progress >= 0.5) car.checkpoint = true;
    if (prev > 0.9 && car.progress < 0.1 && car.checkpoint) {
      car.checkpoint = false;
      car.lap += 1;
      const lapMs = nowMs - car.lapStartMs;
      car.lastLapMs = lapMs;
      if (car.bestLapMs === 0 || lapMs < car.bestLapMs) car.bestLapMs = lapMs;
      car.lapStartMs = nowMs;
      if (car === state.player) {
        // The lap just finished becomes the ghost if it was the player's best.
        if (lapMs === car.bestLapMs && state.ghostSamples.length > 10) {
          state.ghostTrail = state.ghostSamples.slice();
        }
        // Third sector: from the 2/3 mark to the line.
        const s3 = nowMs - car.sectorStartMs;
        car.sectorTimes[2] = s3;
        if (car.sectorBest[2] === 0 || s3 < car.sectorBest[2]) car.sectorBest[2] = s3;
        car.sectorIndex = 0;
        car.sectorStartMs = nowMs;
        // sectorTimes keeps the lap just finished on the HUD until each split is
        // beaten again next lap; sectorBest is the record to chase.
        state.ghostSamples = [];
      }
      if (car.lap > LAPS) {
        car.finished = true;
        car.finishMs = nowMs;
      }
      return true;
    }
    return false;
  }

  function stepPlayer(drive, dt) {
    const player = state.player;
    if (drive.nitro && player.nitro > 0 && player.boostTimer <= 0 && player.speed > 40) {
      player.nitro -= 1;
      player.boostTimer = 1.1;
      state.audioBoost = true;
    }
    updateDraft(player);
    const near = track.nearest(player.x, player.y, player.trackIndex);
    stepCar(player, drive, near, dt);
    // Achievement stats: how long the player drifted, and the fastest speed seen.
    if (player.drifting) state.driftMs += dt * 1000;
    state.maxKmh = Math.max(state.maxKmh, Math.round(player.speed * 0.55));
    carExhaust(player, drive);
    if (player.drifting) addSkid(player);
    const crossed = lapCheck(player, state.elapsedMs);
    if (crossed && player === state.player) {
      if (player.finished) state.audioFinish = true;
      else state.audioLap = true;
    }
    for (const pad of boosts) {
      if (pad.hit > 0) pad.hit -= dt;
      const dx = player.x - pad.x;
      const dy = player.y - pad.y;
      if (pad.hit <= 0 && dx * dx + dy * dy < 46 * 46) {
        pad.hit = 3;
        player.boostTimer = 0.9;
        state.audioBoost = true;
        for (let i = 0; i < 14; i += 1) {
          spawnParticle(pad.x, pad.y, (random() - 0.5) * 220, (random() - 0.5) * 220, 0.5, '#39c5ff', 4);
        }
      }
    }
    for (const pk of pickups) {
      if (pk.taken) continue;
      const dx = player.x - pk.x;
      const dy = player.y - pk.y;
      if (dx * dx + dy * dy < 34 * 34) {
        pk.taken = true;
        player.nitro = Math.min(state.nitroMax, player.nitro + 1);
        state.audioPickup = true;
      }
    }
  }

  function stepAi(dt) {
    for (let i = 1; i < cars.length; i += 1) {
      const car = cars[i];
      if (car.finished) continue;
      updateDraft(car);
      const drive = drivers[i - 1].drive(car, state.player, track, dt);
      const near = track.nearest(car.x, car.y, car.trackIndex);
      stepCar(car, drive, near, dt);
      carExhaust(car, drive);
      if (car.drifting) addSkid(car);
      lapCheck(car, state.elapsedMs);
    }
  }

  /** One fixed step of the race. `drive` is the player's input; empty during the countdown. */
  function step(drive, dt) {
    if (state.phase === 'countdown') {
      state.countdownMs -= dt * 1000;
      if (state.countdownMs <= 0) {
        state.phase = 'racing';
        state.countdownMs = 0;
        for (const car of cars) {
          car.lapStartMs = 0;
          car.sectorStartMs = 0;
        }
        state.audioGo = true;
      }
      return;
    }
    if (state.phase !== 'racing') return;
    state.elapsedMs += dt * 1000;
    state.stepCount += 1;
    stepPlayer(drive, dt);
    stepAi(dt);
    // Record the player's line for the ghost (every 3rd step is plenty).
    const player = state.player;
    if (!player.finished && state.stepCount % 3 === 0) {
      state.ghostSamples.push({ p: player.progress, x: player.x, y: player.y, angle: player.angle });
    }
    state.ghost = player.lap >= 2 && !player.finished ? ghostAt(player.progress) : null;
    for (let i = particles.length - 1; i >= 0; i -= 1) {
      const p = particles[i];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }
    for (let i = skids.length - 1; i >= 0; i -= 1) {
      skids[i].life -= dt;
      if (skids[i].life <= 0) skids.splice(i, 1);
    }
    updatePositions();
    if (state.player.finished && !state.raceOver) {
      state.raceOver = true;
      state.phase = 'results';
      const total = state.player.finishMs;
      const pos = state.positions[0];
      state.results = {
        position: pos,
        totalMs: total,
        bestLapMs: state.player.bestLapMs,
        sectorBest: state.player.sectorBest.slice(),
        isBestEver: state.bestEverMs === 0 || total < state.bestEverMs,
        // Achievement stats for this race, read by main.js after the flag.
        draftSeconds: state.draftSteps / 60,
        driftSeconds: state.driftMs / 1000,
        maxKmh: state.maxKmh,
        trackId: trackDef.id,
        mode: state.mode,
      };
      if (state.results.isBestEver) state.bestEverMs = total;
    }
    if (state.messageMs > 0) state.messageMs -= dt * 1000;
  }

  return { state, step, formatMs };
}
