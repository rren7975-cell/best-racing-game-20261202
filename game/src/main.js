// Boot and the one loop: input is read every frame, the race advances in fixed 1/60 s steps,
// and the renderer paints what is there. Screens: title (pick a mode, circuit and car),
// garage, trophies, cup standings, play, paused, results.
//
// ?seed=N fixes the race. ?shot=start|race|drift|finish|garage|cup|trophies (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CARS, CAR_KEY, MODES, STEP, TRACKS, TRACK_KEY } from './config.js';
import { createRandom } from './random.js';
import { createRace } from './race.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_NITRO, ACTION_PAUSE, createInput } from './input.js';
import {
  SCREEN_CUP, SCREEN_GARAGE, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, SCREEN_TROPHIES,
  cupZones, createRenderer, garageZones, titleZones, trophiesZones,
} from './render.js';
import { stageShot } from './shots.js';
import {
  buyUpgrade, creditsForFinish, currentLivery, loadCareer, saveCareer,
  unlockAchievements, upgradeMultipliers,
} from './career.js';
import { createCup, cupChampion, cupFinished, cupPlayerPosition, cupRoundTrack, playerCarName, recordCupRound } from './cup.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
// ?track=0|1|2|3|4 or an id (ember|monsoon|cinder|aurora|jade) picks the circuit.
const trackParam = params.get('track') ?? '';
const trackFromParam = (() => {
  const n = Number.parseInt(trackParam, 10);
  if (Number.isInteger(n)) return n;
  const byId = TRACKS.findIndex((t) => t.id === trackParam);
  return byId >= 0 ? byId : 0;
})();

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const store = window.localStorage;
const career = loadCareer(store);

function readBest(trackIndex) {
  try {
    return Number.parseInt(window.localStorage.getItem(`${BEST_KEY}-${TRACKS[trackIndex].id}`) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(trackIndex, value) {
  try {
    window.localStorage.setItem(`${BEST_KEY}-${TRACKS[trackIndex].id}`, String(value));
  } catch {
    // Storage can be off (private windows): the best time then lasts this visit only.
  }
}

function readCar() {
  try {
    const v = Number.parseInt(window.localStorage.getItem(CAR_KEY) ?? '0', 10);
    return Number.isInteger(v) && v >= 0 && v < CARS.length ? v : 0;
  } catch {
    return 0;
  }
}

function saveCar(value) {
  try {
    window.localStorage.setItem(CAR_KEY, String(value));
  } catch {
    // Ignore.
  }
}

function readTrack() {
  try {
    const v = Number.parseInt(window.localStorage.getItem(TRACK_KEY) ?? '0', 10);
    return Number.isInteger(v) && v >= 0 && v < TRACKS.length ? v : 0;
  } catch {
    return 0;
  }
}

function saveTrack(value) {
  try {
    window.localStorage.setItem(TRACK_KEY, String(value));
  } catch {
    // Ignore.
  }
}

/** A race built from the current picks, with the garage's upgrades and livery on the car. */
function buildRace(carIndex, trackIndex, mode) {
  return createRace(createRandom(seed), carIndex, trackIndex, {
    mode,
    multipliers: upgradeMultipliers(career),
    livery: currentLivery(career),
  });
}

function runShot() {
  const trackIndex = shot ? trackFromParam : readTrack();
  // ?car=0..7 stages a different car for the screenshot; otherwise the saved pick.
  const carParam = Number.parseInt(params.get('car') ?? '', 10);
  const shotCar = Number.isInteger(carParam) && carParam >= 0 && carParam < CARS.length ? carParam : readCar();
  const race = buildRace(shotCar, trackIndex, 'race');
  const scene = stageShot(shot, race);
  const renderer = createRenderer(canvas);
  window.__raceState = () => race.state;
  window.__screen = () => scene.screen;
  window.__career = () => scene.career || career;
  window.__cup = () => scene.cup || null;
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen, shotCar, scene.best || readBest(trackIndex), trackIndex, scene.extra || {});
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const renderer = createRenderer(canvas);
  let screen = SCREEN_TITLE;
  let carIndex = readCar();
  let trackIndex = readTrack();
  let modeIndex = 0;
  let bestEverMs = readBest(trackIndex);
  let race = buildRace(carIndex, trackIndex, 'race');
  race.state.bestEverMs = bestEverMs;
  let cup = null;
  let lastCredits = 0;
  let lastUnlocked = [];
  let accumulator = 0;
  let last = performance.now();
  let lastCountSecond = 4;

  function announce(message) {
    status.textContent = message;
  }

  function modeId() {
    return MODES[modeIndex].id;
  }

  function rebuildTitleRace() {
    race = buildRace(carIndex, trackIndex, 'race');
    bestEverMs = readBest(trackIndex);
    race.state.bestEverMs = bestEverMs;
  }

  function startRace() {
    if (modeId() === 'cup') {
      if (!cup) cup = createCup(playerCarName(carIndex));
      trackIndex = cupRoundTrack(cup);
    }
    race = createRace(createRandom(Math.floor(Math.random() * 4294967296)), carIndex, trackIndex, {
      mode: modeId(),
      multipliers: upgradeMultipliers(career),
      livery: currentLivery(career),
    });
    race.state.bestEverMs = readBest(trackIndex);
    screen = SCREEN_PLAY;
    lastCountSecond = 4;
    audio.resume();
    audio.startMusic();
    announce(`Racing ${TRACKS[trackIndex].name}. ${race.state.player.spec.name}. 3 laps.`);
  }

  function finishRace() {
    screen = SCREEN_OVER;
    const results = race.state.results;
    if (results && results.isBestEver) {
      bestEverMs = results.totalMs;
      saveBest(trackIndex, bestEverMs);
    }
    // Credits and achievements for the race just run.
    lastCredits = 0;
    lastUnlocked = [];
    if (results) {
      if (modeId() === 'time') {
        lastCredits = results.isBestEver ? 50 : 20;
      } else {
        lastCredits = creditsForFinish(career, results.position);
      }
      let cupChampionNow = false;
      if (modeId() === 'cup' && cup) {
        const finishOrder = race.state.cars
          .map((car, i) => ({ name: car.spec.name, pos: race.state.positions[i] }))
          .sort((a, b) => a.pos - b.pos)
          .map((e) => e.name);
        recordCupRound(cup, finishOrder);
        if (cupFinished(cup)) {
          cupChampionNow = cupChampion(cup) === playerCarName(carIndex);
          if (cupChampionNow) lastCredits += 200;
        }
      }
      career.credits += lastCredits;
      lastUnlocked = unlockAchievements(career, {
        position: results.position,
        trackId: results.trackId,
        bestLapMs: results.bestLapMs,
        draftSeconds: results.draftSeconds,
        driftSeconds: results.driftSeconds,
        maxKmh: results.maxKmh,
        cupChampion: cupChampionNow,
      });
      saveCareer(store, career);
    }
    audio.stopMusic();
    audio.fanfare();
    announce(`Finished P${results ? results.position : 8}. Total ${results ? results.totalMs : 0} ms. +${lastCredits} CR.`);
  }

  /** After a cup round: the standings screen, or the title when the cup is over. */
  function afterCupRound() {
    if (cup && cupFinished(cup)) {
      screen = SCREEN_CUP;
    } else if (cup) {
      screen = SCREEN_CUP;
    } else {
      startRace();
    }
  }

  function drawExtra() {
    return {
      career,
      modeIndex,
      cup,
      cupRound: cup ? cup.round + 1 : 0,
      cupFinished: cup ? cupFinished(cup) : false,
      creditsEarned: lastCredits,
      unlocked: lastUnlocked,
    };
  }

  function clickZones() {
    // Click zones in FIELD coordinates (1280x720), mapped to window pixels.
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = Math.min(w / 1280, h / 720);
    const ox = (w - 1280 * scale) / 2;
    const oy = (h - 720 * scale) / 2;
    const map = (z) => ({ ...z, x: ox + z.x * scale, y: oy + z.y * scale, w: z.w * scale, h: z.h * scale });
    if (screen === SCREEN_GARAGE) {
      const z = garageZones();
      return {
        upgrades: z.upgrades.map(map), liveries: z.liveries.map(map), back: map(z.back),
      };
    }
    if (screen === SCREEN_TROPHIES) {
      return { back: map(trophiesZones().back) };
    }
    if (screen === SCREEN_CUP) {
      return { next: map(cupZones().next) };
    }
    const zones = titleZones();
    return {
      modes: zones.modes.map(map),
      circuits: zones.circuits.map(map),
      cars: zones.cars.map(map),
      garage: map(zones.garage),
      trophies: map(zones.trophies),
      start: map(zones.start),
    };
  }

  function hit(zone, click) {
    return click.x >= zone.x && click.x <= zone.x + zone.w && click.y >= zone.y && click.y <= zone.y + zone.h;
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.resume();
    const zones = clickZones();
    if (screen === SCREEN_TITLE) {
      for (const z of zones.modes) {
        if (hit(z, click)) {
          modeIndex = z.index;
          return;
        }
      }
      for (const z of zones.circuits) {
        if (hit(z, click)) {
          trackIndex = z.index;
          saveTrack(trackIndex);
          rebuildTitleRace();
          return;
        }
      }
      for (const card of zones.cars) {
        if (hit(card, click)) {
          carIndex = card.index;
          saveCar(carIndex);
          rebuildTitleRace();
          return;
        }
      }
      if (hit(zones.garage, click)) {
        screen = SCREEN_GARAGE;
        return;
      }
      if (hit(zones.trophies, click)) {
        screen = SCREEN_TROPHIES;
        return;
      }
      if (hit(zones.start, click)) startRace();
    } else if (screen === SCREEN_GARAGE) {
      for (const z of zones.upgrades) {
        if (hit(z, click)) {
          if (buyUpgrade(career, z.upgrade.id)) saveCareer(store, career);
          return;
        }
      }
      for (const z of zones.liveries) {
        if (hit(z, click)) {
          career.livery = z.index;
          saveCareer(store, career);
          rebuildTitleRace();
          return;
        }
      }
      if (hit(zones.back, click)) screen = SCREEN_TITLE;
    } else if (screen === SCREEN_TROPHIES) {
      if (hit(zones.back, click)) screen = SCREEN_TITLE;
    } else if (screen === SCREEN_CUP) {
      if (hit(zones.next, click)) {
        if (cupFinished(cup)) {
          cup = null;
          screen = SCREEN_TITLE;
        } else {
          startRace();
        }
      }
    } else if (screen === SCREEN_OVER) {
      if (modeId() === 'cup' && cup) afterCupRound();
      else startRace();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    // Number keys 1–5 pick a circuit on the title screen.
    const num = input.takeNumber();
    if (screen === SCREEN_TITLE && num >= 1 && num <= TRACKS.length) {
      trackIndex = num - 1;
      saveTrack(trackIndex);
      rebuildTitleRace();
    }
    // Letter keys: G opens the garage, T the trophies, B goes back to the title.
    const letter = input.takeLetter();
    if (letter === 'g' && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) screen = SCREEN_GARAGE;
    else if (letter === 't' && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) screen = SCREEN_TROPHIES;
    else if (letter === 'b' && (screen === SCREEN_GARAGE || screen === SCREEN_TROPHIES)) screen = SCREEN_TITLE;
    if (actions & ACTION_CONFIRM && screen === SCREEN_TITLE) startRace();
    else if (actions & ACTION_CONFIRM && screen === SCREEN_OVER) {
      if (modeId() === 'cup' && cup) afterCupRound();
      else startRace();
    } else if (actions & ACTION_CONFIRM && screen === SCREEN_CUP) {
      if (cupFinished(cup)) {
        cup = null;
        screen = SCREEN_TITLE;
      } else {
        startRace();
      }
    } else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      audio.engine(0, false, false);
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Racing.');
    }
  }

  function consumeAudioFlags() {
    const s = race.state;
    if (s.audioGo) {
      s.audioGo = false;
      audio.count(true);
    }
    if (s.audioLap) {
      s.audioLap = false;
      audio.count(false);
    }
    if (s.audioBoost) {
      s.audioBoost = false;
      audio.boost();
    }
    if (s.audioDraft) {
      s.audioDraft = false;
      audio.slipstream();
    }
    if (s.audioPickup) {
      s.audioPickup = false;
      audio.pickup();
    }
    if (s.audioFinish) {
      s.audioFinish = false;
    }
    const second = Math.ceil(s.countdownMs / 1000);
    if (s.phase === 'countdown' && second !== lastCountSecond && second >= 1) {
      lastCountSecond = second;
      audio.count(false);
    }
  }

  function step() {
    if (screen !== SCREEN_PLAY) return;
    const flags = input.flags();
    const drive = {
      steer: input.steer(),
      throttle: input.throttle(),
      handbrake: (flags & 16) !== 0,
      nitro: (flags & 8) !== 0,
    };
    race.step(drive, STEP);
    consumeAudioFlags();
    audio.engine(Math.min(1, race.state.player.speed / 470), race.state.player.drifting, race.state.phase === 'racing');
    if (race.state.phase === 'results') finishRace();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleClick();
    handleActions();
    if (screen === SCREEN_PLAY) {
      while (accumulator >= STEP && screen === SCREEN_PLAY) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(race.state, screen, carIndex, bestEverMs, trackIndex, drawExtra());
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // Introspection for headless playtests (read-only state, no gameplay effect).
  window.__raceState = () => race.state;
  window.__screen = () => screen;
  window.__career = () => career;
  window.__cup = () => cup;

  announce('Grand Prix. Pick a mode, a circuit and a car, press Space or click Start.');
  requestAnimationFrame(frame);
}

if (shot) runShot();
else runGame();
