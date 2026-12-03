// Grand Prix — tuning, circuits, cars and colours.
// One job: every number the rest of the game reads, so balancing is a one-file change.
export const STEP = 1 / 60;
export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };
export const TRACK_HALF_WIDTH = 58;
export const LAPS = 3;
export const RACERS = 6;
export const BEST_KEY = 'ember-ridge-best-ms';
export const CAR_KEY = 'ember-ridge-car';
export const TRACK_KEY = 'ember-ridge-track';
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

/** Boost pads sit at these fractions of a lap, on the racing line. */
export const BOOST_SPOTS = [0.16, 0.47, 0.78];
/** Nitro pickups (wrenches) at these fractions, offset from the centre line. */
export const PICKUP_SPOTS = [
  { at: 0.08, side: -26 }, { at: 0.31, side: 28 }, { at: 0.55, side: -26 },
  { at: 0.68, side: 26 }, { at: 0.9, side: -28 },
];

/**
 * The three circuits. Each carries its own control points and ground palette, so the
 * same renderer paints a sunset ridge, a teal monsoon coast and a dark volcano night.
 */
export const TRACKS = [
  {
    id: 'ember', name: 'Ember Ridge', tag: 'Sunset circuit · fast S-curves',
    points: TRACK_POINTS,
    grass: '#1d4a2a', grassDark: '#183f24', sand: '#8a6f45', backdrop: '#101820',
  },
  {
    id: 'monsoon', name: 'Monsoon Coast', tag: 'Cliff coast road · long straights',
    points: COAST_POINTS,
    grass: '#14503f', grassDark: '#0f4234', sand: '#c2a878', backdrop: '#0d1a24',
  },
  {
    id: 'cinder', name: 'Cinder Peak', tag: 'Volcano night · hairpin wiggle',
    points: CINDER_POINTS,
    grass: '#33262b', grassDark: '#2a1f24', sand: '#6b4a3a', backdrop: '#160f14',
  },
];

/** The six cars the player can pick on the title screen — each handles differently. */
export const CARS = [
  { id: 'comet', name: 'Comet GT', colour: '#e5484d', dark: '#8f1d20', topSpeed: 430, accel: 300, grip: 3.4, steer: 2.9, shape: 'wing', blurb: 'Balanced all-rounder' },
  { id: 'falcon', name: 'Falcon S', colour: '#3e7bfa', dark: '#1d4396', topSpeed: 470, accel: 262, grip: 3.1, steer: 2.7, shape: 'sleek', blurb: 'Top speed, late braking' },
  { id: 'badger', name: 'Badger R', colour: '#46a758', dark: '#1f5c2c', topSpeed: 405, accel: 348, grip: 3.9, steer: 3.3, shape: 'box', blurb: 'Grips hard, launches fast' },
  { id: 'kestrel', name: 'Kestrel R', colour: '#dfe6ea', dark: '#7d8a93', topSpeed: 440, accel: 315, grip: 2.9, steer: 3.6, shape: 'sleek', blurb: 'Drifty, turns on a coin' },
  { id: 'rhino', name: 'Rhino GT', colour: '#c07a2a', dark: '#6e4514', topSpeed: 488, accel: 238, grip: 3.3, steer: 2.5, shape: 'box', blurb: 'Heavy bruiser, fastest straight' },
  { id: 'wasp', name: 'Wasp S', colour: '#22d3ee', dark: '#0e7490', topSpeed: 418, accel: 365, grip: 3.6, steer: 3.1, shape: 'wing', blurb: 'Rocket launch, nimble' },
];

/** The five AI rivals: each a colour, a silhouette and a skill level. */
export const RIVALS = [
  { name: 'Vex', colour: '#f76b15', dark: '#8a3a08', skill: 0.99, shape: 'wing' },
  { name: 'Mira', colour: '#8e4ec6', dark: '#4d2a72', skill: 0.965, shape: 'sleek' },
  { name: 'Otto', colour: '#12a594', dark: '#0a5c53', skill: 0.94, shape: 'box' },
  { name: 'Juno', colour: '#e5c542', dark: '#7d6c14', skill: 0.915, shape: 'wing' },
  { name: 'Pip', colour: '#e93d82', dark: '#7c1d45', skill: 0.885, shape: 'sleek' },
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
