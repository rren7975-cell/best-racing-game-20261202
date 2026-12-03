// Drawing only: the world state in, pixels out. A camera follows the player, the track is
// painted from its centre line (grass, kerbs, asphalt, start line), cars are drawn as distinct
// silhouettes, and the HUD keeps lap, position, speed and the minimap off the road.
import { ACHIEVEMENTS, CARS, FIELD, LAPS, LIVERIES, MODES, PALETTE, TRACKS, UNITS_PER_KM, UPGRADES } from './config.js';
import { createTrack } from './track.js';
import { formatMs } from './race.js';
import { achievementCount } from './career.js';
import { cupStandings } from './cup.js';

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
export const SCREEN_GARAGE = 'garage';
export const SCREEN_TROPHIES = 'trophies';
export const SCREEN_CUP = 'cup';

/**
 * Title-screen click zones in FIELD coordinates (1280x720) — the single source of
 * truth for both the title drawing below and main.js mouse clicks.
 * Modes on one row, five circuit cards next, eight car cards below, then the
 * garage/trophies buttons and START.
 */
export function titleZones() {
  const modes = MODES.map((m, i) => ({
    x: 165 + i * 330, y: 176, w: 310, h: 32, index: i, mode: m,
  }));
  const circuits = TRACKS.map((t, i) => ({
    x: 165 + i * 196, y: 234, w: 186, h: 92, index: i, track: t,
  }));
  const cars = CARS.map((c, i) => ({
    x: 165 + i * 122, y: 352, w: 114, h: 104, index: i, car: c,
  }));
  return {
    modes,
    circuits,
    cars,
    garage: { x: 560, y: 470, w: 180, h: 36 },
    trophies: { x: 760, y: 470, w: 180, h: 36 },
    start: { x: FIELD.width / 2 - 110, y: 524, w: 220, h: 48 },
  };
}

/** Garage click zones: 8 upgrade cards (4×2), 6 livery swatches, BACK. */
export function garageZones() {
  const upgrades = UPGRADES.map((u, i) => ({
    x: 165 + (i % 4) * 242, y: 140 + Math.floor(i / 4) * 150, w: 232, h: 136, index: i, upgrade: u,
  }));
  const liveries = LIVERIES.map((l, i) => ({
    x: 165 + i * 160, y: 460, w: 150, h: 90, index: i, livery: l,
  }));
  return { upgrades, liveries, back: { x: 530, y: 580, w: 220, h: 44 } };
}

/** Trophies click zones: just BACK (the list is read-only). */
export function trophiesZones() {
  return { back: { x: 530, y: 600, w: 220, h: 44 } };
}

/** Cup standings click zones: NEXT ROUND / FINISH / BACK TO TITLE. */
export function cupZones() {
  return { next: { x: FIELD.width / 2 - 130, y: 540, w: 260, h: 48 } };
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

  function drawHud(race, bestEverMs, extra = {}) {
    const player = race.player;
    const pos = race.positions[0];
    const fieldSize = race.cars.length;
    ctx.textBaseline = 'alphabetic';
    // Lap — big, top left.
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(18, 14, 190, 64, 10);
    ctx.fill();
    text(`LAP ${Math.min(player.lap, LAPS)}/${LAPS}`, 34, 52, 30, PALETTE.text, 'left', true);
    text(`of ${LAPS} laps`, 168, 52, 15, PALETTE.muted, 'left');
    // Mode chip under the lap panel: time trial is solo, the cup shows its round.
    if (race.mode === 'time') {
      text('⏱ TIME TRIAL — SOLO', 34, 100, 14, PALETTE.boost, 'left', true);
    } else if (race.mode === 'cup' && extra.cupRound) {
      text(`🏆 LANTERN CUP — ROUND ${extra.cupRound}/5`, 34, 100, 14, PALETTE.gold, 'left', true);
    }
    // Position — top centre.
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(FIELD.width / 2 - 80, 14, 160, 64, 10);
    ctx.fill();
    const suffix = pos === 1 ? 'st' : pos === 2 ? 'nd' : pos === 3 ? 'rd' : 'th';
    text(`P${pos}`, FIELD.width / 2 - 18, 54, 32, pos === 1 ? PALETTE.gold : PALETTE.text, 'center', true);
    text(`${pos}${suffix} / ${fieldSize}`, FIELD.width / 2 + 34, 52, 15, PALETTE.muted, 'left');
    // Slipstream: drafting behind a rival reads at a glance.
    if (player.drafting) {
      text('≫ SLIPSTREAM +10% ≪', FIELD.width / 2, 108, 18, PALETTE.boost, 'center', true);
    }
    // Live timing tower: every car, its gap to the leader, under the lap panel.
    // A solo time trial has no field to time, so the tower stays hidden there.
    if (race.mode !== 'time') {
      ctx.fillStyle = 'rgba(12,18,24,0.72)';
      roundRect(18, 118, 216, 26 + race.tower.length * 21, 10);
      ctx.fill();
      text('TIMING', 30, 138, 13, PALETTE.muted, 'left', true);
      text('GAP', 216, 138, 13, PALETTE.muted, 'right', true);
      race.tower.forEach((row, i) => {
        const y = 158 + i * 21;
        const isPlayer = row.name === player.spec.name;
        text(`${row.pos}. ${row.name}`, 30, y, 14, isPlayer ? PALETTE.gold : PALETTE.text, 'left', isPlayer);
        text(row.gapText, 216, y, 14, row.pos === 1 ? PALETTE.gold : PALETTE.muted, 'right');
      });
    } else {
      // Time trial: the target to beat sits where the tower would be.
      ctx.fillStyle = 'rgba(12,18,24,0.72)';
      roundRect(18, 118, 216, 78, 10);
      ctx.fill();
      text('TARGET', 30, 138, 13, PALETTE.muted, 'left', true);
      text(`BEST ${formatMs(player.bestLapMs || bestEverMs)}`, 30, 164, 15, PALETTE.gold, 'left');
      text(`THIS LAP ${formatMs(race.elapsedMs - player.lapStartMs)}`, 30, 186, 14, PALETTE.text, 'left');
    }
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
    // Nitro pips + lap times + sector splits, bottom right. The pips sit on their
    // own row clear of the NITRO label, so nothing overlaps.
    ctx.fillStyle = 'rgba(12,18,24,0.72)';
    roundRect(FIELD.width - 288, FIELD.height - 168, 270, 150, 10);
    ctx.fill();
    text('NITRO', FIELD.width - 272, FIELD.height - 140, 14, PALETTE.muted, 'left', true);
    const maxNitro = race.nitroMax || 3;
    for (let i = 0; i < maxNitro; i += 1) {
      ctx.fillStyle = i < player.nitro ? PALETTE.nitro : '#3a454f';
      ctx.beginPath();
      ctx.arc(FIELD.width - 212 + i * 26, FIELD.height - 144, 8, 0, Math.PI * 2);
      ctx.fill();
    }
    text('SPACE = boost', FIELD.width - 18, FIELD.height - 140, 13, PALETTE.muted, 'right');
    text(`LAP ${formatMs(race.elapsedMs - player.lapStartMs)}`, FIELD.width - 272, FIELD.height - 116, 15, PALETTE.text, 'left');
    text(`LAST ${formatMs(player.lastLapMs)}`, FIELD.width - 272, FIELD.height - 94, 15, PALETTE.muted, 'left');
    text(`BEST ${formatMs(player.bestLapMs || bestEverMs)}`, FIELD.width - 154, FIELD.height - 94, 15, PALETTE.gold, 'left');
    const sectorText = [0, 1, 2].map((s) => {
      const v = player.sectorTimes[s];
      return `S${s + 1} ${v > 0 ? (v / 1000).toFixed(2) : '--'}`;
    }).join('   ');
    text(sectorText, FIELD.width - 272, FIELD.height - 72, 14, PALETTE.muted, 'left');
    const bestSectors = [0, 1, 2].map((s) => {
      const v = player.sectorBest[s];
      return `S${s + 1} ${v > 0 ? (v / 1000).toFixed(2) : '--'}`;
    }).join('   ');
    text(`BEST ${bestSectors}`, FIELD.width - 272, FIELD.height - 50, 13, PALETTE.gold, 'left');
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

  function drawTitle(race, carIndex, bestEverMs, trackIndex, extra = {}) {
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
    const career = extra.career || { credits: 0, owned: [], livery: 0, achievements: {} };
    const modeIndex = extra.modeIndex ?? 0;
    text('GRAND PRIX', FIELD.width / 2, 118, 46, PALETTE.gold, 'center', true);
    text('5 circuits · 8 cars · 3 modes · garage, cup & trophies', FIELD.width / 2, 146, 16, PALETTE.muted, 'center');
    const zones = titleZones();
    // Mode picker: single race, time trial or the 5-round Lantern Cup.
    text('PICK A MODE', 165, 168, 13, PALETTE.muted, 'left', true);
    for (const z of zones.modes) {
      const m = z.mode;
      const selected = z.index === modeIndex;
      ctx.fillStyle = selected ? 'rgba(255,197,61,0.16)' : 'rgba(255,255,255,0.05)';
      roundRect(z.x, z.y, z.w, z.h, 10);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.gold : '#3d4a55';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      text(m.name, z.x + 16, z.y + 22, 17, selected ? PALETTE.gold : PALETTE.text, 'left', true);
      text(m.blurb, z.x + z.w - 16, z.y + 22, 13, PALETTE.muted, 'right');
    }
    // Circuit picker: each card shows the circuit's own shape, name and length.
    text('PICK A CIRCUIT', 165, 226, 13, PALETTE.muted, 'left', true);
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
      const s = Math.min(56 / (maxX - minX), 56 / (maxY - minY));
      ctx.strokeStyle = selected ? PALETTE.gold : '#c8d2da';
      ctx.lineWidth = 3;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], i) => {
        const mx = z.x + 12 + (px - minX) * s;
        const my = z.y + 12 + (py - minY) * s;
        if (i === 0) ctx.moveTo(mx, my);
        else ctx.lineTo(mx, my);
      });
      ctx.closePath();
      ctx.stroke();
      text(t.name, z.x + 78, z.y + 32, 15, PALETTE.text, 'left', true);
      text(t.tag, z.x + 78, z.y + 52, 10, PALETTE.muted, 'left');
      text(`${trackKm(t.id)} km · 3 laps`, z.x + 78, z.y + 70, 11, PALETTE.gold, 'left');
      if (selected) text('★ SELECTED', z.x + 78, z.y + 86, 10, PALETTE.gold, 'left', true);
    }
    // Car picker: eight handling-distinct cars.
    text('PICK A CAR', 165, 344, 13, PALETTE.muted, 'left', true);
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
      ctx.translate(z.x + z.w / 2, z.y + 28);
      ctx.fillStyle = c.colour;
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.lineTo(14, -11);
      ctx.lineTo(-16, -11);
      ctx.lineTo(-22, 0);
      ctx.lineTo(-16, 11);
      ctx.lineTo(14, 11);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#1b2530';
      ctx.beginPath();
      ctx.ellipse(0, 0, 8, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      text(c.name, z.x + z.w / 2, z.y + 54, 13, PALETTE.text, 'center', true);
      text(c.blurb, z.x + z.w / 2, z.y + 70, 9, PALETTE.muted, 'center');
      text(`${Math.round(c.topSpeed * 0.55)} km/h · grip ${c.grip.toFixed(1)}`, z.x + z.w / 2, z.y + 86, 9, PALETTE.muted, 'center');
      if (selected) text('★ SELECTED', z.x + z.w / 2, z.y + 100, 9, PALETTE.gold, 'center', true);
    }
    // Credits and the garage / trophies doors.
    text(`💰 ${career.credits} CR`, 165, 496, 18, PALETTE.gold, 'left', true);
    text(`${achievementCount(career)}/12 🏆`, 330, 496, 15, PALETTE.muted, 'left');
    for (const [key, label] of [['garage', '🔧 GARAGE'], ['trophies', '🏆 TROPHIES']]) {
      const z = zones[key];
      ctx.fillStyle = 'rgba(255,255,255,0.07)';
      roundRect(z.x, z.y, z.w, z.h, 10);
      ctx.fill();
      ctx.strokeStyle = '#3d4a55';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      text(label, z.x + z.w / 2, z.y + 24, 16, PALETTE.text, 'center', true);
    }
    // START button.
    ctx.fillStyle = PALETTE.accent;
    roundRect(zones.start.x, zones.start.y, zones.start.w, zones.start.h, 10);
    ctx.fill();
    const startLabel = modeIndex === 2 ? 'START LANTERN CUP' : modeIndex === 1 ? 'START TIME TRIAL' : 'START RACE';
    text(startLabel, FIELD.width / 2, zones.start.y + 32, 21, '#1a1206', 'center', true);
    text('Click a mode, circuit and car, then press SPACE or click START  ·  1–5 picks a circuit', FIELD.width / 2, 592, 14, PALETTE.muted, 'center');
    text('Arrows / WASD drive · Space nitro · Shift drift · P pause · M mute · G garage', FIELD.width / 2, 616, 14, PALETTE.muted, 'center');
    text('Draft behind rivals for a slipstream boost — chase your best-lap ghost from lap 2', FIELD.width / 2, 640, 14, PALETTE.muted, 'center');
  }

  /** The garage: eight upgrades to buy with race credits, six paint liveries. */
  function drawGarage(career) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(140, 40, 1000, 640);
    text('🔧 GARAGE', FIELD.width / 2, 96, 40, PALETTE.gold, 'center', true);
    text(`💰 ${career.credits} CR — win races to earn more`, FIELD.width / 2, 122, 16, PALETTE.muted, 'center');
    const zones = garageZones();
    text('UPGRADES', 165, 134, 13, PALETTE.muted, 'left', true);
    for (const z of zones.upgrades) {
      const u = z.upgrade;
      const owned = career.owned.includes(u.id);
      const afford = career.credits >= u.cost;
      ctx.fillStyle = owned ? 'rgba(255,197,61,0.16)' : 'rgba(255,255,255,0.05)';
      roundRect(z.x, z.y, z.w, z.h, 10);
      ctx.fill();
      ctx.strokeStyle = owned ? PALETTE.gold : '#3d4a55';
      ctx.lineWidth = owned ? 3 : 1.5;
      ctx.stroke();
      text(u.name, z.x + 14, z.y + 30, 17, PALETTE.text, 'left', true);
      text(u.desc, z.x + 14, z.y + 56, 13, PALETTE.muted, 'left');
      text(owned ? '★ OWNED' : `${u.cost} CR`, z.x + 14, z.y + 88, 16, owned ? PALETTE.gold : (afford ? PALETTE.accent : PALETTE.muted), 'left', true);
      if (!owned) text(afford ? 'Click to buy' : 'Not enough credits', z.x + 14, z.y + 112, 12, PALETTE.muted, 'left');
    }
    text('PAINT — LIVERIES', 165, 452, 13, PALETTE.muted, 'left', true);
    for (const z of zones.liveries) {
      const l = z.livery;
      const selected = z.index === career.livery;
      ctx.fillStyle = l.colour;
      roundRect(z.x, z.y, z.w, 46, 8);
      ctx.fill();
      ctx.strokeStyle = selected ? PALETTE.gold : '#3d4a55';
      ctx.lineWidth = selected ? 3 : 1.5;
      ctx.stroke();
      text(l.name, z.x + z.w / 2, z.y + 68, 13, selected ? PALETTE.gold : PALETTE.text, 'center', true);
      if (selected) text('★ PAINTED', z.x + z.w / 2, z.y + 86, 10, PALETTE.gold, 'center', true);
    }
    ctx.fillStyle = PALETTE.accent;
    roundRect(zones.back.x, zones.back.y, zones.back.w, zones.back.h, 10);
    ctx.fill();
    text('← BACK TO TITLE', FIELD.width / 2, zones.back.y + 30, 18, '#1a1206', 'center', true);
    text('Upgrades apply to your car in every mode · G or click BACK to return', FIELD.width / 2, 650, 14, PALETTE.muted, 'center');
  }

  /** The trophy cabinet: all twelve achievements, earned gold, locked grey. */
  function drawTrophies(career) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(140, 40, 1000, 640);
    const earned = achievementCount(career);
    text('🏆 TROPHIES', FIELD.width / 2, 96, 40, PALETTE.gold, 'center', true);
    text(`${earned} of 12 earned — win races, draft, drift and take the Lantern Cup`, FIELD.width / 2, 122, 16, PALETTE.muted, 'center');
    const zones = trophiesZones();
    ACHIEVEMENTS.forEach((a, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = 165 + col * 500;
      const y = 140 + row * 72;
      const has = !!career.achievements[a.id];
      ctx.fillStyle = has ? 'rgba(255,197,61,0.14)' : 'rgba(255,255,255,0.04)';
      roundRect(x, y, 470, 62, 10);
      ctx.fill();
      ctx.strokeStyle = has ? PALETTE.gold : '#3d4a55';
      ctx.lineWidth = has ? 2 : 1.5;
      ctx.stroke();
      text(has ? '★' : '🔒', x + 18, y + 40, 24, has ? PALETTE.gold : PALETTE.muted, 'left', true);
      text(a.name, x + 58, y + 30, 17, has ? PALETTE.text : PALETTE.muted, 'left', true);
      text(a.desc, x + 58, y + 52, 13, PALETTE.muted, 'left');
    });
    ctx.fillStyle = PALETTE.accent;
    roundRect(zones.back.x, zones.back.y, zones.back.w, zones.back.h, 10);
    ctx.fill();
    text('← BACK TO TITLE', FIELD.width / 2, zones.back.y + 30, 18, '#1a1206', 'center', true);
  }

  /** Lantern Cup standings between rounds, or the final table with its champion. */
  function drawCup(cup, finished) {
    ctx.fillStyle = PALETTE.backdrop;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    panel(FIELD.width / 2 - 300, 100, 600, 480);
    text('🏆 LANTERN CUP', FIELD.width / 2, 168, 36, PALETTE.gold, 'center', true);
    const order = cupStandings(cup);
    if (finished) {
      text(`CHAMPION: ${order[0].name} — ${order[0].pts} PTS`, FIELD.width / 2, 200, 20, PALETTE.gold, 'center', true);
    } else {
      const next = TRACKS[cup.round % TRACKS.length];
      text(`ROUND ${cup.round}/5 DONE — NEXT: ${next.name.toUpperCase()}`, FIELD.width / 2, 200, 16, PALETTE.muted, 'center');
    }
    order.forEach((row, i) => {
      const y = 236 + i * 34;
      const isPlayer = row.isPlayer;
      text(`${i + 1}.`, FIELD.width / 2 - 240, y, 18, isPlayer ? PALETTE.gold : PALETTE.text, 'left', true);
      text(row.name, FIELD.width / 2 - 200, y, 18, isPlayer ? PALETTE.gold : PALETTE.text, 'left', isPlayer);
      text(`${row.pts} PTS`, FIELD.width / 2 + 240, y, 18, isPlayer ? PALETTE.gold : PALETTE.muted, 'right', true);
    });
    const zones = cupZones();
    ctx.fillStyle = PALETTE.accent;
    roundRect(zones.next.x, zones.next.y, zones.next.w, zones.next.h, 10);
    ctx.fill();
    const label = finished ? 'BACK TO TITLE' : `NEXT — ${TRACKS[cup.round % TRACKS.length].name.toUpperCase()}`;
    text(label, FIELD.width / 2, zones.next.y + 32, 18, '#1a1206', 'center', true);
  }

  function drawResults(race, bestEverMs, extra = {}) {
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
    if (extra.creditsEarned) text(`+${extra.creditsEarned} CR earned`, FIELD.width / 2, 392, 18, PALETTE.gold, 'center', true);
    if (extra.unlocked && extra.unlocked.length > 0) {
      const names = extra.unlocked.slice(0, 2).map((a) => a.name).join(' · ');
      const more = extra.unlocked.length > 2 ? ` (+${extra.unlocked.length - 2} more)` : '';
      text(`🏆 Unlocked: ${names}${more}`, FIELD.width / 2, 420, 16, PALETTE.gold, 'center', true);
    }
    text('Press SPACE or click to race again', FIELD.width / 2, 458, 18, PALETTE.accent, 'center');
    text('P pause · M mute · G garage', FIELD.width / 2, 486, 14, PALETTE.muted, 'center');
    // Final standings under the panel, one line each.
    const order = race.cars.map((car, i) => ({ name: car.spec.name, pos: race.positions[i], ms: car.finishMs || 0 })).sort((a, b) => a.pos - b.pos);
    order.forEach((entry, i) => {
      text(`${entry.pos}. ${entry.name}   ${entry.ms > 0 ? formatMs(entry.ms) : '—'}`, FIELD.width / 2, 556 + i * 20, 16, i === 0 ? PALETTE.gold : PALETTE.muted, 'center');
    });
  }

  /** Paint one frame. `screen` is title/play/paused/over/garage/trophies/cup; `carIndex` the picked car. */
  function draw(race, screen, carIndex, bestEverMs, trackIndex, extra = {}) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = (race.trackDef && race.trackDef.backdrop) || PALETTE.backdrop;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    const scale = view.scale * CAMERA_SCALE;
    const vw = canvas.width / scale;
    const vh = canvas.height / scale;
    if (screen === SCREEN_TITLE) {
      ctx.setTransform(scale, 0, 0, scale, (canvas.width - FIELD.width * scale) / 2, (canvas.height - FIELD.height * scale) / 2);
      drawTitle(race, carIndex, bestEverMs, trackIndex, extra);
      return;
    }
    if (screen === SCREEN_GARAGE || screen === SCREEN_TROPHIES || screen === SCREEN_CUP) {
      ctx.setTransform(view.scale, 0, 0, view.scale, (canvas.width - FIELD.width * view.scale) / 2, (canvas.height - FIELD.height * view.scale) / 2);
      if (screen === SCREEN_GARAGE) drawGarage(extra.career);
      else if (screen === SCREEN_TROPHIES) drawTrophies(extra.career);
      else drawCup(extra.cup, extra.cupFinished);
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
    drawHud(race, bestEverMs, extra);
    // Achievement toast: a fresh unlock flashes at the top of the screen.
    if (extra.toast) {
      ctx.fillStyle = 'rgba(12,18,24,0.85)';
      roundRect(FIELD.width / 2 - 220, 84, 440, 34, 10);
      ctx.fill();
      ctx.strokeStyle = PALETTE.gold;
      ctx.lineWidth = 2;
      ctx.stroke();
      text(extra.toast, FIELD.width / 2, 107, 16, PALETTE.gold, 'center', true);
    }
    if (screen === SCREEN_PAUSED) {
      ctx.fillStyle = 'rgba(8,12,16,0.6)';
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      panel(FIELD.width / 2 - 220, FIELD.height / 2 - 90, 440, 180);
      text('PAUSED', FIELD.width / 2, FIELD.height / 2 - 10, 44, PALETTE.text, 'center', true);
      text('Press P to resume', FIELD.width / 2, FIELD.height / 2 + 40, 18, PALETTE.muted, 'center');
    } else if (screen === SCREEN_OVER) {
      drawResults(race, bestEverMs, extra);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
