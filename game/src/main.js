// Boot and the one loop: input is read every frame, the race advances in fixed 1/60 s steps,
// and the renderer paints what is there. Screens: title (pick a car), play, paused, results.
//
// ?seed=N fixes the race. ?shot=start|race|drift|finish (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, CAR_KEY, CARS, STEP } from './config.js';
import { createRandom } from './random.js';
import { createRace } from './race.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_NITRO, ACTION_PAUSE, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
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

function runShot() {
  const race = createRace(createRandom(seed), readCar());
  const scene = stageShot(shot, race);
  const renderer = createRenderer(canvas);
  window.__raceState = () => race.state;
  window.__screen = () => scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(race.state, scene.screen, readCar(), scene.best || readBest());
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
  let bestEverMs = readBest();
  let race = createRace(createRandom(seed), carIndex);
  race.state.bestEverMs = bestEverMs;
  let accumulator = 0;
  let last = performance.now();
  let lastCountSecond = 4;

  function announce(message) {
    status.textContent = message;
  }

  function startRace() {
    race = createRace(createRandom(Math.floor(Math.random() * 4294967296)), carIndex);
    race.state.bestEverMs = bestEverMs;
    screen = SCREEN_PLAY;
    lastCountSecond = 4;
    audio.resume();
    audio.startMusic();
    announce(`Racing. ${race.state.player.spec.name}. 3 laps.`);
  }

  function finishRace() {
    screen = SCREEN_OVER;
    const results = race.state.results;
    if (results && results.isBestEver) {
      bestEverMs = results.totalMs;
      saveBest(bestEverMs);
    }
    audio.stopMusic();
    audio.fanfare();
    announce(`Finished P${results ? results.position : 6}. Total ${results ? results.totalMs : 0} ms.`);
  }

  function clickZones() {
    // Title screen: three car cards and the START button, in FIELD coordinates (1280x720).
    const w = window.innerWidth;
    const h = window.innerHeight;
    const scale = Math.min(w / 1280, h / 720);
    const ox = (w - 1280 * scale) / 2;
    const oy = (h - 720 * scale) / 2;
    return {
      scale, ox, oy,
      cards: [0, 1, 2].map((i) => ({
        x: ox + (640 - 300 + i * 205) * scale,
        y: oy + 278 * scale,
        w: 190 * scale,
        h: 120 * scale,
        index: i,
      })),
      start: { x: ox + 530 * scale, y: oy + 462 * scale, w: 220 * scale, h: 52 * scale },
    };
  }

  function handleClick() {
    const click = input.takeClick();
    if (!click) return;
    audio.resume();
    if (screen === SCREEN_TITLE) {
      const zones = clickZones();
      for (const card of zones.cards) {
        if (click.x >= card.x && click.x <= card.x + card.w && click.y >= card.y && click.y <= card.y + card.h) {
          carIndex = card.index;
          saveCar(carIndex);
          race = createRace(createRandom(seed), carIndex);
          race.state.bestEverMs = bestEverMs;
          return;
        }
      }
      const s = zones.start;
      if (click.x >= s.x && click.x <= s.x + s.w && click.y >= s.y && click.y <= s.y + s.h) startRace();
    } else if (screen === SCREEN_OVER) {
      startRace();
    }
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Muted.' : 'Sound on.');
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startRace();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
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
    renderer.draw(race.state, screen, carIndex, bestEverMs);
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

  announce('Ember Ridge Grand Prix. Pick a car, press Space or click Start.');
  requestAnimationFrame(frame);
}

if (shot) runShot();
else runGame();
