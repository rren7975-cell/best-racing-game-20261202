// The circuit: a closed Catmull-Rom loop through TRACK_POINTS, sampled into a dense centre
// line. Everything else asks it three questions: where am I on the track, how far off it, and
// which way does it bend ahead.
import { TRACK_HALF_WIDTH, TRACK_POINTS } from './config.js';

const SAMPLES_PER_SEGMENT = 48;

/** One Catmull-Rom point between p1 and p2, with p0 and p3 as neighbours. */
function catmullRom(p0, p1, p2, p3, t) {
  const t2 = t * t;
  const t3 = t2 * t;
  return [
    0.5 * (2 * p1[0] + (-p0[0] + p2[0]) * t + (2 * p0[0] - 5 * p1[0] + 4 * p2[0] - p3[0]) * t2 + (-p0[0] + 3 * p1[0] - 3 * p2[0] + p3[0]) * t3),
    0.5 * (2 * p1[1] + (-p0[1] + p2[1]) * t + (2 * p0[1] - 5 * p1[1] + 4 * p2[1] - p3[1]) * t2 + (-p0[1] + 3 * p1[1] - 3 * p2[1] + p3[1]) * t3),
  ];
}

function buildCentreLine(points) {
  const pts = points;
  const n = pts.length;
  const line = [];
  for (let i = 0; i < n; i += 1) {
    const p0 = pts[(i - 1 + n) % n];
    const p1 = pts[i];
    const p2 = pts[(i + 1) % n];
    const p3 = pts[(i + 2) % n];
    for (let s = 0; s < SAMPLES_PER_SEGMENT; s += 1) {
      line.push(catmullRom(p0, p1, p2, p3, s / SAMPLES_PER_SEGMENT));
    }
  }
  return line;
}

/** Build a circuit from any closed list of control points (defaults to Ember Ridge). */
export function createTrack(points = TRACK_POINTS) {
  const line = buildCentreLine(points);
  const count = line.length;
  const cum = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const a = line[i];
    const b = line[(i + 1) % count];
    cum[i + 1] = cum[i] + Math.hypot(b[0] - a[0], b[1] - a[1]);
  }
  const length = cum[count];
  // Heading of each sample, for the racing line and the minimap.
  const heading = new Float64Array(count);
  for (let i = 0; i < count; i += 1) {
    const a = line[(i - 1 + count) % count];
    const b = line[(i + 1) % count];
    heading[i] = Math.atan2(b[1] - a[1], b[0] - a[0]);
  }

  /** Nearest centre-line sample to (x, y); searches around the last known index first. */
  function nearest(x, y, hint) {
    let best = hint;
    let bestD = Infinity;
    const span = 40;
    for (let k = -span; k <= span; k += 1) {
      const i = (hint + k + count) % count;
      const dx = line[i][0] - x;
      const dy = line[i][1] - y;
      const d = dx * dx + dy * dy;
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    // If the hint was stale (teleport, first frame), fall back to a full scan.
    if (bestD > TRACK_HALF_WIDTH * TRACK_HALF_WIDTH * 9) {
      for (let i = 0; i < count; i += 1) {
        const dx = line[i][0] - x;
        const dy = line[i][1] - y;
        const d = dx * dx + dy * dy;
        if (d < bestD) {
          bestD = d;
          best = i;
        }
      }
    }
    return { index: best, dist: Math.sqrt(bestD) };
  }

  /** Track progress 0..1 at a sample index. */
  function progressAt(index) {
    return cum[index] / length;
  }

  /** How sharply the track bends `ahead` metres past a sample (radians per metre, signed). */
  function curvatureAt(index, aheadMetres) {
    const ahead = Math.round((aheadMetres / length) * count);
    const a = heading[index];
    const b = heading[(index + ahead) % count];
    let d = b - a;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    return d / Math.max(1, aheadMetres);
  }

  /** Point on the centre line at a lap fraction, plus its heading. */
  function pointAt(fraction) {
    const target = ((fraction % 1) + 1) % 1 * length;
    let lo = 0;
    let hi = count;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (cum[mid] < target) lo = mid + 1;
      else hi = mid;
    }
    const i = Math.max(0, lo - 1);
    return { x: line[i][0], y: line[i][1], heading: heading[i], index: i };
  }

  return { line, count, length, heading, nearest, progressAt, curvatureAt, pointAt };
}
