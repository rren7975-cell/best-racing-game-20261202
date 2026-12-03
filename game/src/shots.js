// The screenshot scenes behind ?shot=start|race|drift|finish|garage|cup|trophies. Each
// one plays the real rules forward from a fresh race for a fixed time, steered by a
// pure-pursuit autopilot (the same steering the AI uses), so every frame is what a
// real game looks like and the same seed always gives the same frame. Add &seed=N for
// a fixed race, &track=0|1|2|3|4 to stage another circuit, &car=0..7 to stage another
// car (main.js reads those two). The garage, cup and trophies scenes stage a
// mid-career save (420 CR, three upgrades bought, four trophies earned, cup after
// round 3) so the screenshots show those screens as a real player would see them.
import { STEP } from './config.js';
import { angleDiff } from './physics.js';
import { SCREEN_CUP, SCREEN_GARAGE, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_TROPHIES } from './render.js';
import { createCup, recordCupRound } from './cup.js';

/** A mid-career save, staged for screenshots: credits, upgrades, a livery, trophies. */
function stagedCareer() {
  return {
    credits: 420,
    owned: ['turbo', 'aero', 'tyres'],
    livery: 1,
    achievements: { 'first-win': true, podium: true, 'ghost-hunter': true, 'slip-pro': true },
  };
}

/** A cup after three rounds: the player second, 2 points off the lead. */
function stagedCup() {
  const cup = createCup('Comet GT');
  recordCupRound(cup, ['Vex', 'Comet GT', 'Mira', 'Otto', 'Juno', 'Pip', 'Neo', 'Zara']);
  recordCupRound(cup, ['Mira', 'Comet GT', 'Vex', 'Juno', 'Otto', 'Neo', 'Pip', 'Zara']);
  recordCupRound(cup, ['Comet GT', 'Vex', 'Mira', 'Otto', 'Juno', 'Pip', 'Zara', 'Neo']);
  return cup;
}

const START_SECONDS = 4;
const RACE_SECONDS = 38;
const FINISH_LIMIT_SECONDS = 420;

function autopilotDrive(race, car, driftMode) {
  const track = race.state.track;
  const ahead = Math.max(90, car.speed * 0.55);
  const look = track.pointAt(track.progressAt(car.trackIndex) + ahead / track.length);
  const wantAngle = Math.atan2(look.y - car.y, look.x - car.x);
  const turn = angleDiff(car.angle, wantAngle);
  const steer = Math.max(-1, Math.min(1, turn * 2.4));
  const bend = Math.abs(track.curvatureAt(car.trackIndex, 170));
  const cornerSpeed = 470 - Math.min(300, bend * 60000);
  const target = Math.min(car.spec.topSpeed, cornerSpeed);
  const throttle = car.speed < target ? 1 : (Math.abs(turn) > 0.9 && car.speed > 260 ? -1 : 0);
  // Brake late into the hairpin, then fire the nitro on the straight after it.
  const nitro = car.progress > 0.36 && car.progress < 0.44 && car.nitro > 0;
  // Drift mode: hold the handbrake through any real bend, like a human would,
  // so the frame catches the car sliding with fresh skid marks behind it.
  const handbrake = driftMode === true && Math.abs(turn) > 0.28 && car.speed > 200;
  return { steer, throttle, handbrake, nitro };
}

function driveRace(race, seconds, driftMode) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const drive = autopilotDrive(race, race.state.player, driftMode);
    race.step(drive, STEP);
    if (race.state.phase === 'results') break;
  }
}

/**
 * Set `race` to the named scene and return the screen to draw and the best-race time to show.
 * The finish scene runs the autopilot until the player crosses the line on lap 3.
 */
export function stageShot(name, race) {
  if (name === 'garage') {
    return { screen: SCREEN_GARAGE, best: 0, career: stagedCareer(), extra: { career: stagedCareer(), modeIndex: 0 } };
  }
  if (name === 'cup') {
    const cup = stagedCup();
    return { screen: SCREEN_CUP, best: 0, cup, extra: { cup, cupFinished: false } };
  }
  if (name === 'trophies') {
    return { screen: SCREEN_TROPHIES, best: 0, career: stagedCareer(), extra: { career: stagedCareer(), modeIndex: 0 } };
  }
  if (name === 'race') {
    driveRace(race, RACE_SECONDS);
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'drift') {
    // Drive in drift mode until the player reaches the twisty middle of the lap, so the
    // frame catches the car sliding through a corner with fresh skid marks behind it.
    const steps = Math.floor(FINISH_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      const drive = autopilotDrive(race, race.state.player, true);
      race.step(drive, STEP);
      if (race.state.player.progress > 0.56 && race.state.player.lap === 2) break;
      if (race.state.phase === 'results') break;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'finish') {
    const steps = Math.floor(FINISH_LIMIT_SECONDS / STEP);
    for (let i = 0; i < steps; i += 1) {
      const drive = autopilotDrive(race, race.state.player);
      race.step(drive, STEP);
      if (race.state.phase === 'results') break;
    }
    return { screen: race.state.phase === 'results' ? SCREEN_OVER : SCREEN_PLAY, best: race.state.results ? race.state.results.totalMs : 0 };
  }
  driveRace(race, START_SECONDS);
  return { screen: SCREEN_TITLE, best: 0, career: stagedCareer(), extra: { career: stagedCareer(), modeIndex: 2 } };
}
