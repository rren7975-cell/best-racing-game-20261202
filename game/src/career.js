// The career: credits, garage upgrades, paint liveries and achievements. One job:
// everything the player earns and owns across races, saved in localStorage.
// `store` is any { getItem, setItem } (localStorage in the game, a plain object in
// tests); when storage is missing the career lives in memory for the visit.
import { ACHIEVEMENTS, CAREER_KEY, LIVERIES, RACE_CREDITS, UPGRADES } from './config.js';

function blankCareer() {
  return { credits: 0, owned: [], livery: 0, achievements: {} };
}

export function loadCareer(store) {
  try {
    const raw = store ? store.getItem(CAREER_KEY) : null;
    if (!raw) return blankCareer();
    const parsed = JSON.parse(raw);
    return {
      credits: Number.isFinite(parsed.credits) ? parsed.credits : 0,
      owned: Array.isArray(parsed.owned) ? parsed.owned.filter((id) => UPGRADES.some((u) => u.id === id)) : [],
      livery: Number.isInteger(parsed.livery) && parsed.livery >= 0 && parsed.livery < LIVERIES.length ? parsed.livery : 0,
      achievements: typeof parsed.achievements === 'object' && parsed.achievements !== null ? parsed.achievements : {},
    };
  } catch {
    return blankCareer();
  }
}

export function saveCareer(store, career) {
  try {
    if (store) store.setItem(CAREER_KEY, JSON.stringify(career));
  } catch {
    // Storage can be off: the career then lasts this visit only.
  }
}

/** Fold every owned upgrade into multipliers for the player's car spec. */
export function upgradeMultipliers(career) {
  const m = { top: 1, accel: 1, grip: 1, nitro: 0, draft: 1.10, driftGrip: 0.35, credits: 0 };
  for (const id of career.owned) {
    const up = UPGRADES.find((u) => u.id === id);
    if (!up) continue;
    if (up.effect.top) m.top *= up.effect.top;
    if (up.effect.accel) m.accel *= up.effect.accel;
    if (up.effect.grip) m.grip *= up.effect.grip;
    if (up.effect.nitro) m.nitro += up.effect.nitro;
    if (up.effect.draft) m.draft = up.effect.draft;
    if (up.effect.driftGrip) m.driftGrip = up.effect.driftGrip;
    if (up.effect.credits) m.credits += up.effect.credits;
  }
  return m;
}

/** The livery currently painted on the player's car. */
export function currentLivery(career) {
  return LIVERIES[career.livery % LIVERIES.length];
}

/**
 * Buy an upgrade: costs credits, keeps the career otherwise. Returns true when
 * the purchase went through (owned already, or too expensive, returns false).
 */
export function buyUpgrade(career, upgradeId) {
  const up = UPGRADES.find((u) => u.id === upgradeId);
  if (!up || career.owned.includes(upgradeId)) return false;
  if (career.credits < up.cost) return false;
  career.credits -= up.cost;
  career.owned.push(upgradeId);
  return true;
}

/** Credits a finished race pays: by position, plus the pit crew's bonus. */
export function creditsForFinish(career, position) {
  const base = RACE_CREDITS[Math.max(0, Math.min(RACE_CREDITS.length - 1, position - 1))] ?? 15;
  return base + upgradeMultipliers(career).credits;
}

/**
 * Check a finished race against every achievement not yet earned. Returns the
 * newly unlocked achievements (their names), and marks them earned on the career.
 */
export function unlockAchievements(career, stats) {
  const unlocked = [];
  for (const a of ACHIEVEMENTS) {
    if (career.achievements[a.id]) continue;
    let earned = false;
    try {
      earned = a.check(stats);
    } catch {
      earned = false;
    }
    if (earned) {
      career.achievements[a.id] = true;
      unlocked.push(a);
    }
  }
  return unlocked;
}

/** How many of the twelve achievements the player has earned. */
export function achievementCount(career) {
  return ACHIEVEMENTS.filter((a) => career.achievements[a.id]).length;
}
