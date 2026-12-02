// Ember Ridge Grand Prix — tuning, track shape, cars and colours.
// One job: every number the rest of the game reads, so balancing is a one-file change.
export const STEP = 1 / 60;
export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2600, height: 1800 };
export const TRACK_HALF_WIDTH = 58;
export const LAPS = 3;
export const RACERS = 6;
export const BEST_KEY = 'ember-ridge-best-ms';
export const CAR_KEY = 'ember-ridge-car';

/** The circuit's control points (closed loop). Start/finish sits on the long bottom straight. */
export const TRACK_POINTS = [
  [420, 1420], [950, 1520], [1520, 1510], [2020, 1440], [2260, 1180],
  [2310, 800], [2120, 480], [1760, 340], [1410, 430], [1210, 720],
  [920, 790], [660, 600], [410, 470], [260, 720], [300, 1120],
];

/** Boost pads sit at these fractions of a lap, on the racing line. */
export const BOOST_SPOTS = [0.16, 0.47, 0.78];
/** Nitro pickups (wrenches) at these fractions, offset from the centre line. */
export const PICKUP_SPOTS = [
  { at: 0.08, side: -26 }, { at: 0.31, side: 28 }, { at: 0.55, side: -26 },
  { at: 0.68, side: 26 }, { at: 0.9, side: -28 },
];

/** The three cars the player can pick on the title screen. */
export const CARS = [
  { id: 'comet', name: 'Comet GT', colour: '#e5484d', dark: '#8f1d20', topSpeed: 430, accel: 300, grip: 3.4, steer: 2.9, blurb: 'Balanced all-rounder' },
  { id: 'falcon', name: 'Falcon S', colour: '#3e7bfa', dark: '#1d4396', topSpeed: 470, accel: 262, grip: 3.1, steer: 2.7, blurb: 'Top speed, late braking' },
  { id: 'badger', name: 'Badger R', colour: '#46a758', dark: '#1f5c2c', topSpeed: 405, accel: 348, grip: 3.9, steer: 3.3, blurb: 'Grips hard, launches fast' },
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
