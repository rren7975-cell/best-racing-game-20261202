// One car, player or AI: position, heading, velocity, and the arcade handling model.
// Steering bites harder the faster you go (up to a point), grip bleeds off lateral slide, the
// handbrake cuts grip for a drift, grass drags and caps speed, boost pads and nitro add speed.
import { TRACK_HALF_WIDTH } from './config.js';

export function createCar(spec, x, y, angle) {
  return {
    spec, x, y, angle,
    vx: 0, vy: 0,
    speed: 0,
    offTrack: false,
    drifting: false,
    boostTimer: 0,
    draftTimer: 0,
    drafting: false,
    nitro: 1,
    lap: 1,
    progress: 0,
    trackIndex: 0,
    finished: false,
    finishMs: 0,
    lapStartMs: 0,
    lastLapMs: 0,
    bestLapMs: 0,
    checkpoint: false,
    skid: 0,
    // Sector splits (player only, filled by race.js): S1/S2/S3 of the current lap.
    sectorIndex: 0,
    sectorStartMs: 0,
    sectorTimes: [0, 0, 0],
    sectorBest: [0, 0, 0],
  };
}

/** Signed angle difference, wrapped to -PI..PI. */
export function angleDiff(a, b) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}

/**
 * Advance one car a fixed step. `drive` is { steer: -1..1, throttle: -1..1, handbrake: bool }.
 * `trackInfo` is { dist, index } from the track's nearest() for this car.
 */
export function stepCar(car, drive, trackInfo, dt) {
  const spec = car.spec;
  const forwardX = Math.cos(car.angle);
  const forwardY = Math.sin(car.angle);
  const forwardSpeed = car.vx * forwardX + car.vy * forwardY;
  const rightX = -forwardY;
  const rightY = forwardX;
  const lateralSpeed = car.vx * rightX + car.vy * rightY;

  car.offTrack = trackInfo.dist > TRACK_HALF_WIDTH;
  const surfaceGrip = car.offTrack ? 1.6 : spec.grip;
  // Slipstream: tucked in behind another car, the air lets go — +10% top speed
  // (+15% with the Slipstream Kit upgrade, carried on the car's spec).
  if (car.draftTimer > 0) car.draftTimer -= dt;
  car.drafting = car.draftTimer > 0;
  const draftBoost = car.drafting ? (car.spec.draftBonus ?? 1.10) : 1;
  const topSpeed = car.offTrack
    ? spec.topSpeed * 0.55
    : spec.topSpeed * (car.boostTimer > 0 ? 1.35 : 1) * draftBoost;
  if (car.boostTimer > 0) car.boostTimer -= dt;

  // Steering: less bite at very low speed, fades near top speed so the car stays stable.
  const speedFactor = Math.min(1, Math.abs(forwardSpeed) / 140);
  const steerAuthority = spec.steer * speedFactor * (1 - 0.25 * Math.min(1, Math.abs(forwardSpeed) / spec.topSpeed));
  const gripNow = drive.handbrake ? surfaceGrip * (spec.driftGrip ?? 0.35) : surfaceGrip;
  car.angle += drive.steer * steerAuthority * dt * Math.sign(forwardSpeed || 1);

  // Engine and brakes along the heading.
  let accel = 0;
  if (drive.throttle > 0) accel = spec.accel * (forwardSpeed < topSpeed ? 1 : 0.12);
  else if (drive.throttle < 0) accel = forwardSpeed > 30 ? -520 : -200;
  if (drive.throttle === 0) accel = -Math.sign(forwardSpeed) * 60;
  if (car.offTrack) accel -= Math.sign(forwardSpeed) * 120;
  const newForward = forwardSpeed + accel * dt;

  // Lateral slide decays with grip; steering injects slip the grip must bleed off.
  // Turning swings the nose ahead of the velocity, so the tail steps out — a little
  // at full grip, a lot with the handbrake down (grip cut), which is what a drift is.
  const steerSlip = drive.steer * Math.abs(forwardSpeed) * 0.25 * dt;
  const newLateral = lateralSpeed * Math.exp(-gripNow * dt) - steerSlip;
  car.drifting = drive.handbrake && Math.abs(forwardSpeed) > 120 && Math.abs(newLateral) > 18;
  car.skid = car.drifting ? 1 : Math.max(0, car.skid - dt * 3);

  const fx = Math.cos(car.angle);
  const fy = Math.sin(car.angle);
  const rx = -fy;
  const ry = fx;
  car.vx = fx * newForward + rx * newLateral;
  car.vy = fy * newForward + ry * newLateral;
  car.x += car.vx * dt;
  car.y += car.vy * dt;
  car.speed = Math.hypot(car.vx, car.vy);
}
