// Grand Prix — tuning, circuits, cars, modes, garage and trophies.
// One job: every number the rest of the game reads, so balancing is a one-file change.
export const STEP = 1 / 60;
export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };
export const TRACK_HALF_WIDTH = 58;
export const LAPS = 3;
export const RACERS = 8;
export const BEST_KEY = 'ember-ridge-best-ms';
export const CAR_KEY = 'ember-ridge-car';
export const TRACK_KEY = 'ember-ridge-track';
export const CAREER_KEY = 'grand-prix-career-v3';
/** World units per kilometre, so each circuit reads like a real 0.8 km club track. */
export const UNITS_PER_KM = 6400;

/** The Ember Ridge control points (closed loop). Start/finish sits on the long bottom straight. */
export const TRACK_POINTS = [
  [420, 1420], [950, 1520], [1520, 1510], [2020, 1440], [2260, 1180],
  [2310, 800], [2120, 480], [1760, 340], [1410, 430], [1210, 720],
  [920, 790], [660, 600], [410, 470], [260, 720], [300, 1120],
];

/** Monsoon Coast: a cliff-side coast road — long fast bottom straight, sweeping top bend. */
export const COAST_POINTS = [
  [400, 1400], [1000, 1520], [1650, 1500], [2150, 1380], [2350, 1000],
  [2280, 620], [1950, 360], [1450, 300], [950, 360], [600, 620],
  [420, 950], [520, 1250],
];

/** Cinder Peak: a twisty volcano-night circuit — hairpin wiggle in the middle, short straights. */
export const CINDER_POINTS = [
  [500, 1350], [1100, 1480], [1700, 1440], [2150, 1280], [2330, 950],
  [2250, 620], [1950, 420], [1600, 560], [1350, 820], [1500, 1080],
  [1200, 1250], [850, 1100], [600, 850], [350, 950],
];

/** Aurora Fjords: a snow-blue fjord loop — a long bridge straight, then a sweeping bay. */
export const AURORA_POINTS = [
  [420, 1380], [1000, 1500], [1650, 1480], [2150, 1360], [2330, 1050],
  [2260, 700], [1980, 420], [1520, 330], [1050, 380], [700, 560],
  [480, 820], [380, 1100],
];

/** Jade Terraces: green switchbacks — a tight S in the middle, short punchy straights. */
export const JADE_POINTS = [
  [450, 1400], [1050, 1500], [1700, 1470], [2180, 1320], [2340, 1000],
  [2220, 680], [1900, 460], [1560, 600], [1300, 840], [1500, 1060],
  [1180, 1240], [820, 1080], [560, 860], [340, 980],
];

/** Boost pads sit at these fractions of a lap, on the racing line. */
export const BOOST_SPOTS = [0.16, 0.47, 0.78];
/** Nitro pickups (wrenches) at these fractions, offset from the centre line. */
export const PICKUP_SPOTS = [
  { at: 0.08, side: -26 }, { at: 0.31, side: 28 }, { at: 0.55, side: -26 },
  { at: 0.68, side: 26 }, { at: 0.9, side: -28 },
];

/**
 * The five circuits. Each carries its own control points and ground palette, so the
 * same renderer paints a sunset ridge, a teal monsoon coast, a dark volcano night,
 * a snow-blue fjord and green terraces.
 */
export const TRACKS = [
  {
    id: 'ember', name: 'Ember Ridge', tag: 'Sunset · S-curves',
    points: TRACK_POINTS,
    grass: '#1d4a2a', grassDark: '#183f24', sand: '#8a6f45', backdrop: '#101820',
  },
  {
    id: 'monsoon', name: 'Monsoon Coast', tag: 'Coast road · straights',
    points: COAST_POINTS,
    grass: '#14503f', grassDark: '#0f4234', sand: '#c2a878', backdrop: '#0d1a24',
  },
  {
    id: 'cinder', name: 'Cinder Peak', tag: 'Volcano · hairpins',
    points: CINDER_POINTS,
    grass: '#33262b', grassDark: '#2a1f24', sand: '#6b4a3a', backdrop: '#160f14',
  },
  {
    id: 'aurora', name: 'Aurora Fjords', tag: 'Snow fjords · bridge',
    points: AURORA_POINTS,
    grass: '#7fa8c9', grassDark: '#6b96bb', sand: '#dfe9f2', backdrop: '#0a1622',
  },
  {
    id: 'jade', name: 'Jade Terraces', tag: 'Terraces · switchbacks',
    points: JADE_POINTS,
    grass: '#2f7a3d', grassDark: '#276633', sand: '#b89a5e', backdrop: '#0e1a12',
  },
];

/** The three ways to race: a single 3-lap race, a solo time trial, or a 5-round cup. */
export const MODES = [
  { id: 'race', name: 'SINGLE RACE', blurb: '3 laps · 8 cars' },
  { id: 'time', name: 'TIME TRIAL', blurb: 'Solo · chase the ghost' },
  { id: 'cup', name: 'LANTERN CUP', blurb: '5 rounds · points' },
];

/** Championship points for positions 1–8 in each Lantern Cup round. */
export const CUP_POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
/** Credits paid for finishing positions 1–8 in a single race. */
export const RACE_CREDITS = [120, 90, 70, 55, 40, 30, 20, 15];

/** The eight cars the player can pick on the title screen — each handles differently. */
export const CARS = [
  { id: 'comet', name: 'Comet GT', colour: '#e5484d', dark: '#8f1d20', topSpeed: 430, accel: 300, grip: 3.4, steer: 2.9, shape: 'wing', blurb: 'Balanced all-rounder' },
  { id: 'falcon', name: 'Falcon S', colour: '#3e7bfa', dark: '#1d4396', topSpeed: 470, accel: 262, grip: 3.1, steer: 2.7, shape: 'sleek', blurb: 'Top speed' },
  { id: 'badger', name: 'Badger R', colour: '#46a758', dark: '#1f5c2c', topSpeed: 405, accel: 348, grip: 3.9, steer: 3.3, shape: 'box', blurb: 'Grip + launch' },
  { id: 'kestrel', name: 'Kestrel R', colour: '#dfe6ea', dark: '#7d8a93', topSpeed: 440, accel: 315, grip: 2.9, steer: 3.6, shape: 'sleek', blurb: 'Drifty turner' },
  { id: 'rhino', name: 'Rhino GT', colour: '#c07a2a', dark: '#6e4514', topSpeed: 488, accel: 238, grip: 3.3, steer: 2.5, shape: 'box', blurb: 'Fastest straight' },
  { id: 'wasp', name: 'Wasp S', colour: '#22d3ee', dark: '#0e7490', topSpeed: 418, accel: 365, grip: 3.6, steer: 3.1, shape: 'wing', blurb: 'Rocket launch' },
  { id: 'mantis', name: 'Mantis GT', colour: '#9d4edd', dark: '#5a189a', topSpeed: 462, accel: 290, grip: 3.0, steer: 3.4, shape: 'sleek', blurb: 'Blade-sharp turn-in' },
  { id: 'orca', name: 'Orca S', colour: '#e8ecef', dark: '#6c757d', topSpeed: 448, accel: 330, grip: 3.5, steer: 3.0, shape: 'box', blurb: 'Smooth & quick' },
];

/** The seven AI rivals: each a colour, a silhouette and a skill level. */
export const RIVALS = [
  { name: 'Vex', colour: '#f76b15', dark: '#8a3a08', skill: 0.99, shape: 'wing' },
  { name: 'Mira', colour: '#8e4ec6', dark: '#4d2a72', skill: 0.965, shape: 'sleek' },
  { name: 'Otto', colour: '#12a594', dark: '#0a5c53', skill: 0.94, shape: 'box' },
  { name: 'Juno', colour: '#e5c542', dark: '#7d6c14', skill: 0.915, shape: 'wing' },
  { name: 'Pip', colour: '#e93d82', dark: '#7c1d45', skill: 0.885, shape: 'sleek' },
  { name: 'Neo', colour: '#ffbe0b', dark: '#8a6d00', skill: 0.87, shape: 'wing' },
  { name: 'Zara', colour: '#fb5607', dark: '#7c2d05', skill: 0.85, shape: 'sleek' },
];

/**
 * The eight garage upgrades, bought with race credits. Each is one level: buy it
 * once and it stays. `effect` multiplies the matching player-car number.
 */
export const UPGRADES = [
  { id: 'turbo', name: 'Turbo Engine', cost: 150, desc: '+8% top speed', effect: { top: 1.08 } },
  { id: 'aero', name: 'Racing Aero', cost: 120, desc: '+10% grip', effect: { grip: 1.10 } },
  { id: 'tyres', name: 'Soft Slick Tyres', cost: 100, desc: '+8% acceleration', effect: { accel: 1.08 } },
  { id: 'carbon', name: 'Carbon Body', cost: 140, desc: '+6% accel, +2% top speed', effect: { accel: 1.06, top: 1.02 } },
  { id: 'nitro', name: 'Big Nitro Tank', cost: 80, desc: '+1 nitro at race start', effect: { nitro: 1 } },
  { id: 'slip', name: 'Slipstream Kit', cost: 90, desc: 'Draft gives +15% speed', effect: { draft: 1.15 } },
  { id: 'drift', name: 'Drift Kit', cost: 70, desc: 'Drifts hold more speed', effect: { driftGrip: 0.5 } },
  { id: 'crew', name: 'Pit Crew', cost: 60, desc: '+30 credits per race', effect: { credits: 30 } },
];

/** The six paint schemes for the player's car, picked in the garage. */
export const LIVERIES = [
  { id: 'flame', name: 'Sunset Flame', colour: '#ff6b35', dark: '#8a2f0d' },
  { id: 'arctic', name: 'Arctic Frost', colour: '#bfe9ff', dark: '#4a7ba6' },
  { id: 'stealth', name: 'Stealth Night', colour: '#2b2f36', dark: '#0d0f12' },
  { id: 'mint', name: 'Mint Fresh', colour: '#7ef0c1', dark: '#1d7a52' },
  { id: 'royal', name: 'Royal Purple', colour: '#9b5de5', dark: '#4a1d7a' },
  { id: 'cherry', name: 'Cherry Blossom', colour: '#ffb3c7', dark: '#a34a68' },
];

/**
 * The twelve achievements. `check` reads one finished race's stats and says whether
 * the achievement is earned: { position, trackId, bestLapMs, draftSeconds,
 * driftSeconds, maxKmh, cupChampion }.
 */
export const ACHIEVEMENTS = [
  { id: 'first-win', name: 'First Win', desc: 'Win a race', check: (s) => s.position === 1 },
  { id: 'podium', name: 'Podium Finish', desc: 'Finish in the top 3', check: (s) => s.position <= 3 },
  { id: 'ember-win', name: 'Ember Champion', desc: 'Win on Ember Ridge', check: (s) => s.position === 1 && s.trackId === 'ember' },
  { id: 'coast-win', name: 'Coast Master', desc: 'Win on Monsoon Coast', check: (s) => s.position === 1 && s.trackId === 'monsoon' },
  { id: 'cinder-win', name: 'Volcano Conqueror', desc: 'Win on Cinder Peak', check: (s) => s.position === 1 && s.trackId === 'cinder' },
  { id: 'aurora-win', name: 'Aurora Ace', desc: 'Win on Aurora Fjords', check: (s) => s.position === 1 && s.trackId === 'aurora' },
  { id: 'jade-win', name: 'Terrace King', desc: 'Win on Jade Terraces', check: (s) => s.position === 1 && s.trackId === 'jade' },
  { id: 'ghost-hunter', name: 'Ghost Hunter', desc: 'Set a best lap under 13.5 s', check: (s) => s.bestLapMs > 0 && s.bestLapMs < 13500 },
  { id: 'slip-pro', name: 'Slipstream Pro', desc: 'Draft for 10 s in one race', check: (s) => s.draftSeconds >= 10 },
  { id: 'drift-king', name: 'Drift King', desc: 'Drift for 5 s in one race', check: (s) => s.driftSeconds >= 5 },
  { id: 'speed-demon', name: 'Speed Demon', desc: 'Hit 270 km/h', check: (s) => s.maxKmh >= 270 },
  { id: 'cup-champion', name: 'Lantern Cup Champion', desc: 'Win the Lantern Cup', check: (s) => s.cupChampion === true },
];

export const PALETTE = {
  backdrop: '#101820',
  grass: '#1d4a2a',
  grassDark: '#183f24',
  sand: '#8a6f45',
  asphalt: '#3a3f46',
  asphaltEdge: '#2b2f35',
  kerbRed: '#d13438',
  kerbWhite: '#f2f0e8',
  line: '#f5f2e6',
  gold: '#ffc53d',
  text: '#f5f2e6',
  muted: '#b9c2c9',
  panel: 'rgba(12, 18, 24, 0.88)',
  panelEdge: '#3d4a55',
  accent: '#ff9a3d',
  boost: '#39c5ff',
  nitro: '#ff5da2',
};

export const FONT = 'system-ui, "Segoe UI", Roboto, sans-serif';
