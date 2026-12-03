// The AI rivals: pure-pursuit drivers who chase a point ahead on the centre line, brake for
// bends, and rubber-band gently toward the player so the field stays close for a whole race.
// Each rival keeps a fixed lateral offset so the pack spreads across the road.
import { angleDiff } from './physics.js';

export function createAiDriver(rival, laneOffset) {
  let targetSpeed = 0;
  return {
    rival,
    laneOffset,
    /** Drive inputs for this step; `me` is the rival's car, `player` the player's car. */
    drive(me, player, track, dt) {
      const ahead = Math.max(90, me.speed * 0.55);
      const look = track.pointAt(track.progressAt(me.trackIndex) + ahead / track.length);
      const tx = look.x + Math.cos(look.heading + Math.PI / 2) * this.laneOffset;
      const ty = look.y + Math.sin(look.heading + Math.PI / 2) * this.laneOffset;
      const wantAngle = Math.atan2(ty - me.y, tx - me.x);
      const turn = angleDiff(me.angle, wantAngle);
      const steer = Math.max(-1, Math.min(1, turn * 2.4));

      // Brake for the bend ahead: sharper bend, lower target speed.
      const bend = Math.abs(track.curvatureAt(me.trackIndex, 170));
      const cornerSpeed = 470 - Math.min(300, bend * 60000);
      const base = me.spec.topSpeed * rival.skill;
      targetSpeed = Math.min(base, cornerSpeed);
      // Rubber-band: the field stays close for a whole race. The gap is measured in
      // whole laps of progress, and the pull scales with it — a rival a tenth of a lap
      // behind the player gains ~6%, one a tenth ahead eases off ~6%, capped either way.
      const gap = (player.lap - me.lap) + (player.progress - me.progress);
      if (!player.finished && !me.finished) {
        const band = Math.max(0.93, Math.min(1.13, 1 + gap * 0.6));
        targetSpeed *= band;
      }
      if (me.offTrack) targetSpeed *= 0.7;
      const throttle = me.speed < targetSpeed ? 1 : (Math.abs(turn) > 0.9 && me.speed > 260 ? -1 : 0);
      return { steer, throttle, handbrake: false };
    },
  };
}
