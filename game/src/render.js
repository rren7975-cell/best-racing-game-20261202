// Drawing only: the world state in, pixels out. A camera follows the player, the track is
// painted from its centre line (grass, kerbs, asphalt, start line), cars are drawn as distinct
// silhouettes, and the HUD keeps lap, position, speed and the minimap off the road.
import { FIELD, LAPS, PALETTE } from './config.js';
import { formatMs } from './race.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const CAMERA_SCALE = 0.85;
const fonts = new Map();

function font(size, bold) {
  const key = `${bold ? '700 ' : ''}${size}`;
  if (!fonts.has(key)) fonts.set(key, `${bold ? '700 ' : ''}${size}px ${'system-ui, "Segoe UI", Roboto, sans-serif'}`);
  return fonts.get(key);
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  let camX = 0;
  let camY = 0;
  let camInit = false;

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
  }

  function text(value, x, y, size, colour, align, bold) {
    ctx.font = font(size, bold);
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(value, x, y);
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function panel(x, y, w, h) {
    ctx.fillStyle = PALETTE.panel;
    roundRect(x, y, w, h, 14);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelEdge;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function strokeCentreLine(track, width, colour) {
    ctx.strokeStyle = colour;
    ctx.lineWidth = width;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    const line = track.line;
    ctx.moveTo(line[0][0], line[0][1]);
    for (let i = 1; i < line.length; i += 1) ctx.lineTo(line[i][0], line[i][1]);
    ctx.closePath();
    ctx.stroke();
  }

  function drawTrack(race) {
    const track = race.track;
    // Grass with a mown checker of darker patches.
    ctx.fillStyle = PALETTE.grass;
    ctx.fillRect(-200, -200, 3000, 2200);
    ctx.fillStyle = PALETTE.grassDark;
    for (let gx = 0; gx < 13; gx += 1) {
      for (let gy = 0; gy < 9; gy += 1) {
        if ((gx + gy) % 2 === 0) ctx.fillRect(gx * 200, gy * 200, 200, 200);
      }
    }
    // A sandy run-off ring around the circuit.
    strokeCentreLine(track, 158, PALETTE.sand);
    // Kerbs: red/white dashes along both edges.
    const line = track.line;
    for (let i = 0; i < line.length; i += 6) {
      const a = line[i];
      const b = line[(i + 6) % line.length];
      const h = Math.atan2(b[1] - a[1], b[0] - a[0]);
      const nx = Math.cos(h + Math.PI / 2);
      const ny = Math.sin(h + Math.PI / 2);
      ctx.fillStyle = (i / 6) % 2 === 0 ? PALETTE.kerbRed : PALETTE.kerbWhite;
      ctx.fillRect(a[0] + nx * 58 - 4, a[1] + ny * 58 - 4, 8, 8);
      ctx.fillRect(a[0] - nx * 58 - 4, a[1] - ny * 58 - 4, 8, 8);
    }
    // Asphalt.
    strokeCentreLine(track, 116, PALETTE.asphalt);
    strokeCentreLine(track, 116, 'rgba(255,255,255,0.03)');
    // Centre dashes.
    ctx.strokeStyle = 'rgba(245,242,230,0.5)';
    ctx.lineWidth = 4;
    ctx.setLineDash([26, 34]);
    strokeCentreLine(track, 4, 'rgba(245,242,230,0.5)');
    ctx.setLineDash([]);
    // Start/finish chequers.
    const s = track.pointAt(0);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.rotate(s.heading + Math.PI / 2);
    for (let r = 0; r < 2; r += 1) {
      for (let c = 0; c < 8; c += 1) {
        ctx.fillStyle = (r + c) % 2 === 0 ? '#111111' : '#f5f2e6';
        ctx.fillRect(-58 + c * 14.5, -10 + r * 10, 14.5, 10);
      }
    }
    ctx.restore();
    // Boost pads: glowing chevrons on the asphalt.
    for (const pad of race.boosts) {
      ctx.save();
      ctx.translate(pad.x, pad.y);
      ctx.rotate(pad.heading);
      ctx.fillStyle = pad.hit > 0 ? '#8fdcff' : PALETTE.boost;
      ctx.globalAlpha = pad.hit > 0 ? 0.9 : 0.75;
      for (let k = -1; k <= 1; k += 1) {
        ctx.beginPath();
        ctx.moveTo(-18 + k * 16, -30);
        ctx.lineTo(2 + k * 16, 0);
        ctx.lineTo(-18 + k * 16, 30);
        ctx.lineTo(-30 + k * 16, 0);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
    // Nitro pickups: pink wrenches that bob.
    const bob = Math.sin(Date.now() / 300) * 3;
    for (const pk of race.pickups) {
      if (pk.taken) continue;
      ctx.save();
      ctx.translate(pk.x, pk.y + bob);
      ctx.fillStyle = PALETTE.nitro;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = font(20, true);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('N', 0, 1);
      ctx.restore();
    }
    // Skid marks fade with age; drawn as short dashes along the car's heading.
    for (const skid of race.skids) {
      ctx.save();
      ctx.translate(skid.x, skid.y);
      ctx.rotate(skid.angle);
      ctx.fillStyle = `rgba(20,20,20,${Math.min(0.6, skid.life / 8 * 0.6)})`;
      ctx.fillRect(-5, -2, 10, 4);
      ctx.restore();
    }
    // Particles.
    for (const p of race.particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.colour;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  /** One car: a top-down silhouette (spoiler, nose and number) in its own colour. */
  function drawCar(car, isPlayer) {
    ctx.save();
    ctx.translate(car.x, car.y);
    ctx.rotate(car.angle);
    const spec = car.spec;
    const shape = spec.shape || 'wing';
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(3, 4, 24, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // Body.
    ctx.fillStyle = spec.colour;
    if (shape === 'sleek') {
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(12, -11);
      ctx.lineTo(-20, -11);
      ctx.lineTo(-24, 0);
      ctx.lineTo(-20, 11);
      ctx.lineTo(12, 11);
      ctx.closePath();
      ctx.fill();
    } else if (shape === 'box') {
      roundRect(-22, -12, 44, 24, 5);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(24, 0);
      ctx.lineTo(14, -12);
      ctx.lineTo(-16, -12);
      ctx.lineTo(-22, -6);
      ctx.lineTo(-22, 6);
      ctx.lineTo(-16, 12);
      ctx.lineTo(14, 12);
      ctx.closePath();
      ctx.fill();
      // Rear wing.
      ctx.fillStyle = spec.dark;
      ctx.fillRect(-26, -15, 5, 30);
    }
    // Cockpit and nose stripe.
    ctx.fillStyle = '#1b2530';
    ctx.beginPath();
    ctx.ellipse(2, 0, 9, 6.5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = spec.dark;
    ctx.fillRect(14, -3, 8, 6);
    // Wheels.
    ctx.fillStyle = '#141414';
    ctx.fillRect(12, -14, 9, 5);
    ctx.fillRect(12, 9, 9, 5);
    ctx.fillRect(-14, -14, 9, 5);
    ctx.fillRect(-14, 9, 9, 5);
    // Player marker: a gold ring so the eye finds your car at once.
    if (isPlayer) {
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, 31, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawMinimap(race, x, y, w, h) {
    const track = race.track;
    ctx.save();
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(x - 8, y - 8, w + 16, h + 16, 10);
    ctx.fill();
    const sx = w / 2600;
    const sy = h / 1800;
    ctx.strokeStyle = '#8a97a3';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    track.line.forEach(([px, py], i) => {
      const mx = x + px * sx;
      const my = y + py * sy;
      if (i === 0) ctx.moveTo(mx, my);
      else ctx.lineTo(mx, my);
    });
    ctx.closePath();
    ctx.stroke();
    for (let i = 1; i < race.cars.length; i += 1) {
      const c = race.cars[i];
      ctx.fillStyle = c.spec.colour;
      ctx.beginPath();
      ctx.arc(x + c.x * sx, y + c.y * sy, 4, 0, Math.PI * 2);
      ctx.fill();
    }
    const p = race.player;
    ctx.fillStyle = '#fff';
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x + p.x * sx, y + p.y * sy, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  function drawHud(race, bestEverMs) {
    const player = race.player;
    const pos = race.positions[0];
    ctx.textBaseline = 'alphabetic';
    // Lap — big, top left.
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(18, 14, 190, 64, 10);
    ctx.fill();
    text(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 34, 52, 30, PALETTE.text, 'left', true);
    text(`of ${LAPS} laps`, 168, 52, 15, PALETTE.muted, 'left');
    // Position — top centre.
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(FIELD.width / 2 - 80, 14, 160, 64, 10);
    ctx.fill();
    const suffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
    text(`P${pos}`, FIELD.width / 2 - 18, 54, 32, pos === 1 ? PALETTE.gold : PALETTE.text, 'center', true);
    text(`${pos}${suffix} / 6`, FIELD.width / 2 + 34, 52, 15, PALETTE.muted, 'left');
    // Speed — big, top right, with a bar.
    const kmh = Math.round(player.speed * 0.55);
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(FIELD.width - 218, 14, 200, 64, 10);
    ctx.fill();
    text(`${kmh}`, FIELD.width - 96, 56, 34, player.boostTimer > 0 ? PALETTE.boost : PALETTE.text, 'right', true);
    text('km/h', FIELD.width - 88, 52, 15, PALETTE.muted, 'left');
    const barW = 168;
    ctx.fillStyle = '#26313b';
    ctx.fillRect(FIELD.width - 202, 64, barW, 6);
    ctx.fillStyle = player.boostTimer > 0 ? PALETTE.boost : PALETTE.accent;
    ctx.fillRect(FIELD.width - 202, 64, barW * Math.min(1, player.speed / 480), 6);
    // Nitro pips + lap times, bottom right.
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(FIELD.width - 268, FIELD.height - 118, 250, 100, 10);
    ctx.fill();
    text('NITRO', FIELD.width - 252, FIELD.height - 88, 14, PALETTE.muted, 'left', true);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < player.nitro ? PALETTE.nitro : '#3a454f';
      ctx.beginPath();
      ctx.arc(FIELD.width - 210 + i * 26, FIELD.height - 92, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    text('SPACE = boost', FIELD.width - 150, FIELD.height - 88, 13, PALETTE.muted, 'left');
    text(`LAP ${formatMs(race.elapsedMs - player.lapStartMs)}`, FIELD.width - 252, FIELD.height - 60, 15, PALETTE.text, 'left');
    text(`LAST ${formatMs(player.lastLapMs)}`, FIELD.width - 252, FIELD.height - 38, 15, PALETTE.muted, 'left');
    text(`BEST ${formatMs(player.bestLapMs || bestEverMs)}`, FIELD.width - 134, FIELD.height - 38, 15, PALETTE.gold, 'left');
    if (player.offTrack) {
      text('OFF TRACK — SLOW!', FIELD.width / 2, FIELD.height - 150, 22, '#ffb454', 'center', true);
    }
    // Minimap, bottom left.
    drawMinimap(race, 26, FIELD.height - 158, 190, 132);
    text('EMBER RIDGE', 26, FIELD.height - 168, 13, PALETTE.muted, 'left', true);
    // Countdown lights: they build up — one lit at 3, two at 2, all three at 1.
    if (race.phase === 'countdown') {
      const n = Math.ceil(race.countdownMs / 1000);
      const lit = 4 - n;
      for (let i = 0; i < 3; i += 1) {
        const on = i < lit;
        ctx.fillStyle = lit ? '#ff3b30' : '#3a454f';
        ctx.beginPath();
        ctx.arc(FIELD.width / 2 - 70 + i * 70, 150, 26, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = 'rgba(245,242,230,0.6)';
        ctx.lineWidth = 3;
        ctx.stroke();
      }
      text(n > 0 ? String(n) : 'GO!', FIELD.width / 2, 260, 64, PALETTE.text, 'center', true);
    }
  }

  function drawTitle(race, carIndex, bestEverMs) {
    // The track lives in world coordinates (2600x1800): fit the whole circuit behind the panel.
    const worldScale = Math.min(FIELD.width / 2600, FIELD.height / 1800);
    ctx.save();
    ctx.setTransform(view.scale * worldScale, 0, 0, view.scale * worldScale,
      (canvas.width - 2600 * view.scale * worldScale) / 2,
      (canvas.height - 1800 * view.scale * worldScale) / 2);
    drawTrack(race);
    race.cars.forEach((car, i) => drawCar(car, i === 0));
    ctx.restore();
    // Panel and picker in FIELD coordinates (1280x720).
    ctx.setTransform(view.scale, 0, 0, view.scale, (canvas.width - FIELD.width * view.scale) / 2, (canvas.height - FIELD.height * view.scale) / 2);
    ctx.fillStyle = 'rgba(8,12,16,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 330, 92, 660, 470);
    text('EMBER RIDGE', FIELD.width / 2, 168, 56, PALETTE.gold, 'center', true);
    text('GRAND PRIX', FIELD.width / 2, 212, 30, PALETTE.text, 'center', true);
    text('3 laps · 6 cars · sunset circuit — brake late, boost the straights', FIELD.width / 2, 248, 17, PALETTE.muted, 'center');
    // Car picker.
    const cards = [
      { x: FIELD.width / 2 - 300, w: 190 },
      { x: FIELD.width / 2 - 95, w: 190 },
      { x: FIELD.width / 2 + 110, w: 190 },
    ];
    const defs = [
      { name: 'Comet GT', colour: '#e5484d', blurb: 'Balanced all-rounder' },
      { name: 'Falcon S', colour: '#3e7bfa', blurb: 'Top speed, late braking' },
      { name: 'Badger R', colour: '#46a758', blurb: 'Grips hard, launches fast' },
    ];
    for (let i = 0; i < 3; i += 1) {
      const c = cards[i];
      const selected = i === carIndex;
      ctx.fillStyle = selected ? 'rgba(255,197,61,0.16)' : 'rgba(255,255,255,0.05)';
      roundRect(c.x, 278, c.w, 128, 10);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.gold : '#3d4a55';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      // Mini car drawing.
      ctx.save();
      ctx.translate(c.x + c.w / 2, 318);
      ctx.fillStyle = defs[i].colour;
      ctx.beginPath();
      ctx.moveTo(30, 0);
      ctx.lineTo(16, -13);
      ctx.lineTo(-18, -13);
      ctx.lineTo(-26, 0);
      ctx.lineTo(-18, 13);
      ctx.lineTo(16, 13);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1b2530';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 7, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      text(defs[i].name, c.x + c.w / 2, 352, 19, PALETTE.text, 'center', true);
      text(defs[i].blurb, c.x + c.w / 2, 374, 13, PALETTE.muted, 'center');
      if (selected) text('★ SELECTED', c.x + c.w / 2, 396, 12, PALETTE.gold, 'center', true);
    }
    text('Click a car, then press SPACE or click START', FIELD.width / 2, 436, 16, PALETTE.muted, 'center');
    // START button.
    ctx.fillStyle = PALETTE.accent;
    roundRect(FIELD.width / 2 - 110, 462, 220, 52, 10);
    ctx.fill();
    text('START RACE', FIELD.width / 2, 497, 24, '#1a1206', 'center', true);
    text('Arrows / WASD drive · Space nitro · Shift drift · P pause · M mute', FIELD.width / 2, 540, 14, PALETTE.muted, 'center');
    if (bestEverMs > 0) text(`Best race: ${formatMs(bestEverMs)}`, FIELD.width / 2, 116, 16, PALETTE.gold, 'center', true);
  }

  function drawResults(race, bestEverMs) {
    const r = race.results;
    ctx.fillStyle = 'rgba(8,12,16,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 300, 150, 600, 380);
    const medal = r.position === 1 ? '🏆' : r.position <= 3 ? '🥉' : '';
    text(`${medal} P${r.position} — RACE COMPLETE`, FIELD.width / 2, 222, 34, r.position === 1 ? PALETTE.gold : PALETTE.text, 'center', true);
    text(`Total time  ${formatMs(r.totalMs)}`, FIELD.width / 2, 282, 24, PALETTE.text, 'center');
    text(`Best lap  ${formatMs(r.bestLapMs)}`, FIELD.width / 2, 322, 22, PALETTE.muted, 'center');
    if (r.isBestEver) text('★ NEW BEST RACE TIME ★', FIELD.width / 2, 362, 20, PALETTE.gold, 'center', true);
    else text(`Best ever  ${formatMs(bestEverMs)}`, FIELD.width / 2, 362, 18, PALETTE.muted, 'center');
    text('Press SPACE or click to race again', FIELD.width / 2, 420, 18, PALETTE.accent, 'center');
    text('P pause · M mute', FIELD.width / 2, 452, 14, PALETTE.muted, 'center');
    // Final standings under the panel, one line each.
    const order = race.cars.map((car, i) => ({ name: car.spec.name, pos: race.positions[i], ms: car.finishMs || 0 })).sort((a, b) => a.pos - b.pos);
    order.forEach((entry, i) => {
      text(`${entry.pos}. ${entry.name}   ${entry.ms > 0 ? formatMs(entry.ms) : '—'}`, FIELD.width / 2, 566 + i * 22, 16, i === 0 ? PALETTE.gold : PALETTE.muted, 'center');
    });
  }

  /** Paint one frame. `screen` is title/play/paused/over; `carIndex` the picked car. */
  function draw(race, screen, carIndex, bestEverMs) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const scale = view.scale * CAMERA_SCALE;
    const vw = canvas.width / scale;
    const vh = canvas.height / scale;
    if (screen === SCREEN_TITLE) {
      ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
      drawTitle(race, carIndex, bestEverMs);
      return;
    }
    // Camera: ease toward the player, look ahead along velocity.
    const p = race.player;
    const lookX = p.x + p.vx * 0.35;
    const lookY = p.y + p.vy * 0.35;
    if (!camInit) {
      camX = lookX;
      camY = lookY;
      camInit = true;
    }
    camX += (lookX - camX) * 0.12;
    camY += (lookY - camY) * 0.12;
    const cx = Math.max(vw / 2 - 100, Math.min(2600 - vw / 2 + 100, camX));
    const cy = Math.max(vh / 2 - 100, Math.min(1800 - vh / 2 + 100, camY));
    ctx.setTransform(scale, 0, 0, scale, canvas.width / 2 - cx * scale, canvas.height / 2 - cy * scale);
    drawTrack(race);
    // Draw cars far-to-near by position so the leader sits on top.
    const order = race.cars.map((car, i) => ({ car, i })).sort((a, b) => race.positions[b.i] - race.positions[a.i]);
    for (const { car, i } of order) drawCar(car, i === 0);
    // HUD in screen space.
    ctx.setTransform(view.scale, 0, 0, view.scale, (canvas.width - FIELD.width * view.scale) / 2, (canvas.height - FIELD.height * view.scale) / 2);
    drawHud(race, bestEverMs);
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,12,16,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      panel(FIELD.width / 2 - 220, FIELD.height / 2 - 90, 440, 180);
      text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10, 44, PALETTE.text, 'center', true);
      text('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 40, 18, PALETTE.muted, 'center');
    } else if (screen === SCREEN_OVER) {
      drawResults(race, bestEverMs);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
