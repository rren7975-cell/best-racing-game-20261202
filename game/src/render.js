// Drawing only: the world state in, pixels out. A camera follows the player, the track is
// painted from its centre line (grass, kerbs, asphalt, start line), cars are drawn as distinct
// silhouettes, and the HUD keeps lap, position, speed and the minimap off the road.
import { CARS, FIELD, LAPS, PALETTE, TRACKS, UNITS_PER_KM } from './config.js';
import { createTrack } from './track.js';
import { formatMs } from './race.js';

/** Each circuit's length in km, measured from its own centre line (computed once). */
const TRACK_KM = new Map();
function trackKm(id) {
  if (!TRACK_KM.has(id)) {
    const def = TRACKS.find((t) => t.id === id);
    TRACK_KM.set(id, (createTrack(def.points).length / UNITS_PER_KM).toFixed(2));
  }
  return TRACK_KM.get(id);
}

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

/**
 * Title-screen click zones in FIELD coordinates (1280x720) — the single source of
 * truth for both the title drawing below and main.js mouse clicks.
 * Circuits on the top row, six car cards in the middle, START beneath them.
 */
export function titleZones() {
  const circuits = TRACKS.map((t, i) => ({
    x: 165 + i * 320, y: 196, w: 300, h: 104, index: i, track: t,
  }));
  const cars = CARS.map((c, i) => ({
    x: 165 + i * 160, y: 330, w: 150, h: 118, index: i, car: c,
  }));
  return {
    circuits,
    cars,
    start: { x: FIELD.width / 2 - 110, y: 478, w: 220, h: 52 },
  };
}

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
    const def = race.trackDef || {};
    const grass = def.grass || PALETTE.grass;
    const grassDark = def.grassDark || PALETTE.grassDark;
    const sand = def.sand || PALETTE.sand;
    // Grass with a mown checker of darker patches.
    ctx.fillStyle = grass;
    ctx.fillRect(-200, -200, 3000, 2200);
    ctx.fillStyle = grassDark;
    for (let gx = 0; gx < 13; gx += 1) {
      for (let gy = 0; gy < 9; gy += 1) {
        if ((gx + gy) % 2 === 0) ctx.fillRect(gx * 200, gy * 200, 200, 200);
      }
    }
    // A sandy run-off ring around the circuit.
    strokeCentreLine(track, 158, sand);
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

  /** The best-lap ghost: the player's own quickest lap, replayed translucent. */
  function drawGhost(ghost, spec) {
    if (!ghost) return;
    ctx.save();
    ctx.globalAlpha = 0.38;
    ctx.translate(ghost.x, ghost.y);
    ctx.rotate(ghost.angle);
    ctx.fillStyle = spec.colour;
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
    ctx.strokeStyle = PALETTE.gold;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 0.8;
    ctx.font = font(12, true);
    ctx.fillStyle = PALETTE.gold;
    ctx.textAlign = 'center';
    ctx.fillText('GHOST', ghost.x, ghost.y - 34);
    ctx.globalAlpha = 1;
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
    // Slipstream: drafting behind a rival reads at a glance.
    if (player.drafting) {
      text('≫ SLIPSTREAM +10% ≪', FIELD.width / 2, 108, 18, PALETTE.boost, 'center', true);
    }
    // Live timing tower: every car, its gap to the leader, under the lap panel.
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(18, 88, 216, 26 + race.tower.length * 21, 10);
    ctx.fill();
    text('TIMING', 30, 108, 13, PALETTE.muted, 'left', true);
    text('GAP', 216, 108, 13, PALETTE.muted, 'right', true);
    race.tower.forEach((row, i) => {
      const y = 128 + i * 21;
      const isPlayer = row.name === player.spec.name;
      text(`${row.pos}. ${row.name}`, 30, y, 14, isPlayer ? PALETTE.gold : PALETTE.text, 'left', isPlayer);
      text(row.gapText, 216, y, 14, row.pos === 1 ? PALETTE.gold : PALETTE.muted, 'right');
    });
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
    // Nitro pips + lap times + sector splits, bottom right.
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(FIELD.width - 288, FIELD.height - 148, 270, 130, 10);
    ctx.fill();
    text('NITRO', FIELD.width - 272, FIELD.height - 118, 14, PALETTE.muted, 'left', true);
    for (let i = 0; i < 3; i += 1) {
      ctx.fillStyle = i < player.nitro ? PALETTE.nitro : '#3a454f';
      ctx.beginPath();
      ctx.arc(FIELD.width - 246 + i * 26, FIELD.height - 122, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    text('SPACE = boost', FIELD.width - 158, FIELD.height - 118, 13, PALETTE.muted, 'left');
    text(`LAP ${formatMs(race.elapsedMs - player.lapStartMs)}`, FIELD.width - 272, FIELD.height - 90, 15, PALETTE.text, 'left');
    text(`LAST ${formatMs(player.lastLapMs)}`, FIELD.width - 272, FIELD.height - 68, 15, PALETTE.muted, 'left');
    text(`BEST ${formatMs(player.bestLapMs || bestEverMs)}`, FIELD.width - 154, FIELD.height - 68, 15, PALETTE.gold, 'left');
    const sectorText = [0, 1, 2].map((s) => {
      const v = player.sectorTimes[s];
      return `S${s + 1} ${v > 0 ? (v / 1000).toFixed(2) : '--'}`;
    }).join('   ');
    text(sectorText, FIELD.width - 272, FIELD.height - 44, 14, PALETTE.muted, 'left');
    const bestSectors = [0, 1, 2].map((s) => {
      const v = player.sectorBest[s];
      return `S${s + 1} ${v > 0 ? (v / 1000).toFixed(2) : '--'}`;
    }).join('   ');
    text(`BEST ${bestSectors}`, FIELD.width - 272, FIELD.height - 26, 13, PALETTE.gold, 'left');
    if (player.offTrack) {
      text('OFF TRACK — SLOW!', FIELD.width / 2, FIELD.height - 150, 22, '#ffb454', 'center', true);
    }
    // Minimap, bottom left.
    drawMinimap(race, 26, FIELD.height - 158, 190, 132);
    text((race.trackDef ? race.trackDef.name : 'EMBER RIDGE').toUpperCase(), 26, FIELD.height - 176, 13, PALETTE.muted, 'left', true);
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

  function drawTitle(race, carIndex, bestEverMs, trackIndex) {
    // The track lives in world coordinates (2600x1800): fit the whole circuit behind the panel.
    const worldScale = Math.min(FIELD.width / 2600, FIELD.height / 1800);
    ctx.save();
    ctx.setTransform(view.scale * worldScale, 0, 0, view.scale * worldScale,
      (canvas.width - 2600 * view.scale * worldScale) / 2,
      (canvas.height - 1800 * view.scale * worldScale) / 2);
    drawTrack(race);
    race.cars.forEach((car, i) => drawCar(car, i === 0));
    ctx.restore();
    // Panel and pickers in FIELD coordinates (1280x720).
    ctx.setTransform(view.scale, 0, 0, view.scale, (canvas.width - FIELD.width * view.scale) / 2, (canvas.height - FIELD.height * view.scale) / 2);
    ctx.fillStyle = 'rgba(8,12,16,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(140, 60, 1000, 600);
    text('GRAND PRIX', FIELD.width / 2, 124, 52, PALETTE.gold, 'center', true);
    text('3 circuits · 6 cars · slipstream, ghost & live timing', FIELD.width / 2, 156, 16, PALETTE.muted, 'center');
    if (bestEverMs > 0) text(`Best race here: ${formatMs(bestEverMs)}`, FIELD.width / 2, 180, 14, PALETTE.gold, 'center', true);
    const zones = titleZones();
    // Circuit picker: each card shows the circuit's own shape, name and length.
    text('PICK A CIRCUIT', 165, 190, 13, PALETTE.muted, 'left', true);
    for (const z of zones.circuits) {
      const t = z.track;
      const selected = z.index === trackIndex;
      ctx.fillStyle = selected ? 'rgba(255,197,61,0.16)' : 'rgba(255,255,255,0.05)';
      roundRect(z.x, z.y, z.w, z.h, 10);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.gold : '#3d4a55';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      // Mini circuit shape.
      const pts = t.points;
      let minX = Infinity;
      let minY = Infinity;
      let maxX = -Infinity;
      let maxY = -Infinity;
      for (const [px, py] of pts) {
        minX = Math.min(minX, px);
        minY = Math.min(minY, py);
        maxX = Math.max(maxX, px);
        maxY = Math.max(maxY, py);
      }
      const s = Math.min(76 / (maxX - minX), 76 / (maxY - minY));
      ctx.strokeStyle = selected ? PALETTE.gold : '#c8d2da';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        const mx = z.x + 14 + (px - minX) * s;
        const my = z.y + 14 + (py - minY) * s;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.closePath();
      ctx.stroke();
      text(t.name, z.x + 104, z.y + 34, 20, PALETTE.text, 'left', true);
      text(t.tag, z.x + 104, z.y + 56, 12, PALETTE.muted, 'left');
      text(`${trackKm(t.id)} km · 3 laps`, z.x + 104, z.y + 78, 13, PALETTE.gold, 'left');
      if (selected) text('★ SELECTED', z.x + 104, z.y + 96, 11, PALETTE.gold, 'left', true);
    }
    // Car picker: six handling-distinct cars.
    text('PICK A CAR', 165, 324, 13, PALETTE.muted, 'left', true);
    for (const z of zones.cars) {
      const c = z.car;
      const selected = z.index === carIndex;
      ctx.fillStyle = selected ? 'rgba(255,197,61,0.16)' : 'rgba(255,255,255,0.05)';
      roundRect(z.x, z.y, z.w, z.h, 10);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.gold : '#3d4a55';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      // Mini car drawing.
      ctx.save();
      ctx.translate(z.x + z.w / 2, z.y + 32);
      ctx.fillStyle = c.colour;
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
      text(c.name, z.x + z.w / 2, z.y + 62, 17, PALETTE.text, 'center', true);
      text(c.blurb, z.x + z.w / 2, z.y + 82, 11, PALETTE.muted, 'center');
      text(`${Math.round(c.topSpeed * 0.55)} km/h · grip ${c.grip.toFixed(1)}`, z.x + z.w / 2, z.y + 98, 11, PALETTE.muted, 'center');
      if (selected) text('★ SELECTED', z.x + z.w / 2, z.y + 112, 11, PALETTE.gold, 'center', true);
    }
    // START button.
    ctx.fillStyle = PALETTE.accent;
    roundRect(zones.start.x, zones.start.y, zones.start.w, zones.start.h, 10);
    ctx.fill();
    text('START RACE', FIELD.width / 2, zones.start.y + 35, 24, '#1a1206', 'center', true);
    text('Click a circuit and a car, then press SPACE or click START  ·  1/2/3 picks a circuit', FIELD.width / 2, 556, 14, PALETTE.muted, 'center');
    text('Arrows / WASD drive · Space nitro · Shift drift · P pause · M mute', FIELD.width / 2, 580, 14, PALETTE.muted, 'center');
    text('Draft behind rivals for a slipstream boost — chase your best-lap ghost from lap 2', FIELD.width / 2, 604, 14, PALETTE.muted, 'center');
  }

  function drawResults(race, bestEverMs) {
    const r = race.results;
    ctx.fillStyle = 'rgba(8,12,16,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 300, 150, 600, 380);
    const medal = r.position === 1 ? '🏆' : r.position <= 3 ? '🥉' : '';
    text(`${medal} P${r.position} — RACE COMPLETE`, FIELD.width / 2, 222, 34, r.position === 1 ? PALETTE.gold : PALETTE.text, 'center', true);
    text(`${race.trackDef ? race.trackDef.name : ''} · Total time  ${formatMs(r.totalMs)}`, FIELD.width / 2, 256, 20, PALETTE.muted, 'center');
    text(`Best lap  ${formatMs(r.bestLapMs)}`, FIELD.width / 2, 292, 22, PALETTE.muted, 'center');
    const sectors = r.sectorBest.map((v, s) => `S${s + 1} ${v > 0 ? (v / 1000).toFixed(2) : '--'}`).join('   ');
    text(`Best sectors  ${sectors}`, FIELD.width / 2, 322, 18, PALETTE.gold, 'center');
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
  function draw(race, screen, carIndex, bestEverMs, trackIndex) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = (race.trackDef && race.trackDef.backdrop) || PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const scale = view.scale * CAMERA_SCALE;
    const vw = canvas.width / scale;
    const vh = canvas.height / scale;
    if (screen === SCREEN_TITLE) {
      ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
      drawTitle(race, carIndex, bestEverMs, trackIndex);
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
    // Best-lap ghost first, under the field.
    drawGhost(race.ghost, race.player.spec);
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
