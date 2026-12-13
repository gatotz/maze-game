// Lumen Maze's rules and state, with no drawing and no browser in it: the maze,
// the orb, the gems, the timer, the moves, the levels and the explored map.
// step() advances one fixed slice; the renderer only reads the state.
import { LEVELS, STEP_MS, GEM_POINTS, EXIT_POINTS, BEST_KEY } from './config.js';
import { mulberry32 } from './random.js';
import { generateMaze, farthestCell, findPath, neighbours, placeGems, key } from './maze.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAYING = 'playing';
export const SCREEN_WON = 'won';

export const EVENT_GEM = 1;
export const EVENT_WIN = 2;
export const EVENT_STEP = 4;

export function createWorld() {
  const state = {
    screen: SCREEN_TITLE,
    level: 1,
    maze: null,
    cell: 48,
    origin: { x: 0, y: 0 },
    player: { cx: 0, cy: 0, x: 0, y: 0, fromX: 0, fromY: 0, toX: 0, toY: 0, moving: 0 },
    exit: { x: 0, y: 0 },
    gems: [],
    collected: 0,
    gemTotal: 0,
    explored: new Set(),
    moves: 0,
    elapsed: 0,
    score: 0,
    best: null,
    path: [],
    particles: [],
    pulse: 0,
    seed: 1,
  };

  try {
    const saved = Number(localStorage.getItem(BEST_KEY));
    if (Number.isFinite(saved) && saved > 0) state.best = saved;
  } catch {
    state.best = null;
  }

  function cellCentre(cx, cy) {
    return {
      x: state.origin.x + (cx + 0.5) * state.cell,
      y: state.origin.y + (cy + 0.5) * state.cell,
    };
  }

  function markExplored(cx, cy) {
    state.explored.add(key(cx, cy));
    for (const next of neighbours(state.maze, cx, cy)) state.explored.add(key(next.x, next.y));
  }

  function newLevel(level, seed) {
    const spec = LEVELS[Math.min(level - 1, LEVELS.length - 1)];
    const random = mulberry32(seed + level * 7919);
    const maze = generateMaze(spec.cols, spec.rows, random);
    state.maze = maze;
    state.level = level;
    state.seed = seed;
    state.cell = Math.min(
      Math.floor(872 / spec.cols),
      Math.floor(672 / spec.rows),
    );
    state.origin = {
      x: 24 + (872 - state.cell * spec.cols) / 2,
      y: 24 + (672 - state.cell * spec.rows) / 2,
    };
    const start = { x: 0, y: 0 };
    state.exit = farthestCell(maze, start.x, start.y);
    state.gems = placeGems(maze, random, spec.gems, start, state.exit).map((g) => ({ ...g, taken: false }));
    state.gemTotal = state.gems.length;
    state.collected = 0;
    state.explored = new Set();
    state.moves = 0;
    state.elapsed = 0;
    state.path = [];
    state.particles = [];
    state.player.cx = start.x;
    state.player.cy = start.y;
    const centre = cellCentre(start.x, start.y);
    state.player.x = centre.x;
    state.player.y = centre.y;
    state.player.fromX = centre.x;
    state.player.fromY = centre.y;
    state.player.toX = centre.x;
    state.player.toY = centre.y;
    state.player.moving = 0;
    markExplored(start.x, start.y);
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 40 + Math.random() * 120;
      state.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0.6 + Math.random() * 0.4,
        age: 0,
        color,
        size: 2 + Math.random() * 3,
      });
    }
  }

  /** Begin gliding one cell in `dir` ({dx, dy}); false when a wall blocks it. */
  function tryStep(dir) {
    const p = state.player;
    if (p.moving > 0 || state.screen !== SCREEN_PLAYING) return false;
    const nx = p.cx + dir.dx;
    const ny = p.cy + dir.dy;
    if (nx < 0 || ny < 0 || nx >= state.maze.cols || ny >= state.maze.rows) return false;
    const walls = state.maze.walls[p.cy * state.maze.cols + p.cx];
    const blocked =
      (dir.dx === 1 && (walls & 2) !== 0) ||
      (dir.dx === -1 && (walls & 8) !== 0) ||
      (dir.dy === 1 && (walls & 4) !== 0) ||
      (dir.dy === -1 && (walls & 1) !== 0);
    if (blocked) return false;
    p.fromX = p.x;
    p.fromY = p.y;
    const to = cellCentre(nx, ny);
    p.toX = to.x;
    p.toY = to.y;
    p.moving = STEP_MS;
    p.cx = nx;
    p.cy = ny;
    return true;
  }

  function arrive() {
    const p = state.player;
    p.x = p.toX;
    p.y = p.toY;
    state.moves += 1;
    markExplored(p.cx, p.cy);
    let events = EVENT_STEP;
    for (const gem of state.gems) {
      if (!gem.taken && gem.x === p.cx && gem.y === p.cy) {
        gem.taken = true;
        state.collected += 1;
        state.score += GEM_POINTS;
        events |= EVENT_GEM;
        burst(p.x, p.y, '#f472b6', 14);
      }
    }
    if (p.cx === state.exit.x && p.cy === state.exit.y) {
      state.score += EXIT_POINTS;
      state.screen = SCREEN_WON;
      events |= EVENT_WIN;
      burst(p.x, p.y, '#34d399', 26);
      burst(p.x, p.y, '#fbbf24', 18);
      if (state.best === null || state.elapsed < state.best) {
        state.best = state.elapsed;
        try {
          localStorage.setItem(BEST_KEY, String(Math.round(state.elapsed * 10) / 10));
        } catch {
          // Best time is a nicety; a blocked store must never break the game.
        }
      }
    }
    return events;
  }

  /** Click-to-move: walk the shortest route to (tx, ty), one cell at a time. */
  function walkTo(tx, ty) {
    if (state.screen !== SCREEN_PLAYING || state.player.moving > 0) return;
    const path = findPath(state.maze, state.player.cx, state.player.cy, tx, ty);
    if (path.length === 0) return;
    state.path = path;
  }

  function start() {
    if (state.screen === SCREEN_TITLE) {
      state.screen = SCREEN_PLAYING;
    } else if (state.screen === SCREEN_WON) {
      newLevel(state.level + 1, state.seed);
      state.screen = SCREEN_PLAYING;
    }
  }

  function restart() {
    newLevel(state.level, state.seed);
    state.screen = SCREEN_PLAYING;
  }

  /**
   * One fixed slice of time. Returns what happened as bit flags. The timer
   * runs only while the orb is out in the maze.
   */
  function step(dt) {
    state.pulse += dt;
    let events = 0;
    for (let i = state.particles.length - 1; i >= 0; i -= 1) {
      const part = state.particles[i];
      part.age += dt;
      part.x += part.vx * dt;
      part.y += part.vy * dt;
      part.vx *= 0.96;
      part.vy *= 0.96;
      if (part.age >= part.life) state.particles.splice(i, 1);
    }
    if (state.screen !== SCREEN_PLAYING) return events;
    state.elapsed += dt;
    const p = state.player;
    if (p.moving > 0) {
      p.moving -= dt * 1000;
      const t = Math.max(0, Math.min(1, 1 - p.moving / STEP_MS));
      const eased = t * t * (3 - 2 * t);
      p.x = p.fromX + (p.toX - p.fromX) * eased;
      p.y = p.fromY + (p.toY - p.fromY) * eased;
      if (p.moving <= 0) {
        p.moving = 0;
        events |= arrive();
      }
      return events;
    }
    if (state.path.length > 0) {
      const next = state.path[0];
      const dir = { dx: next.x - p.cx, dy: next.y - p.cy };
      if (tryStep(dir)) state.path.shift();
      else state.path = [];
    }
    return events;
  }

  /** Drive the orb along a whole route at once (the screenshot stager's tool). */
  function walkRoute(cells, secondsPerStep) {
    for (const cell of cells) {
      const dir = { dx: cell.x - state.player.cx, dy: cell.y - state.player.cy };
      if (!tryStep(dir)) break;
      state.player.moving = 0;
      state.player.x = state.player.toX;
      state.player.y = state.player.toY;
      state.elapsed += secondsPerStep;
      arrive();
      if (state.screen !== SCREEN_PLAYING) break;
    }
  }

  newLevel(1, 1);
  return { state, newLevel, tryStep, walkTo, walkRoute, start, restart, step, cellCentre };
}
