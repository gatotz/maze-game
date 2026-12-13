// Lumen Maze: the game's fixed numbers. One clear job: every tunable lives here.
export const VIEW = { width: 1280, height: 720 };

// The maze panel on the left, the HUD sidebar on the right.
export const MAZE_AREA = { x: 24, y: 24, width: 872, height: 672 };
export const SIDEBAR = { x: 920, y: 24, width: 336, height: 672 };

// Milliseconds one cell step takes while the orb glides.
export const STEP_MS = 150;

// One level per row: the maze grows and the gems multiply as you climb.
export const LEVELS = [
  { cols: 15, rows: 11, gems: 5 },
  { cols: 19, rows: 13, gems: 6 },
  { cols: 23, rows: 15, gems: 7 },
  { cols: 27, rows: 17, gems: 8 },
  { cols: 29, rows: 19, gems: 9 },
];

export const GEM_POINTS = 100;
export const EXIT_POINTS = 250;

export const COLORS = {
  bg: '#0a0e1a',
  panel: '#101828',
  panelEdge: '#1e2a44',
  floorSeen: '#182238',
  floorUnseen: '#0b101f',
  wallSeen: '#2dd4ee',
  wallUnseen: '#1b2c4a',
  wallGlow: 'rgba(45, 212, 238, 0.55)',
  player: '#fbbf24',
  playerGlow: 'rgba(251, 191, 36, 0.75)',
  exit: '#34d399',
  exitGlow: 'rgba(52, 211, 153, 0.8)',
  gem: '#f472b6',
  gemGlow: 'rgba(244, 114, 182, 0.8)',
  text: '#e8eefc',
  textDim: '#8fa0bf',
  accent: '#2dd4ee',
  gold: '#fbbf24',
};

export const BEST_KEY = 'lumen-maze-best-seconds';
