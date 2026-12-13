// The maze itself: generation, distances, paths and gem spots. No drawing here,
// no browser in here — pure grids, so the screenshot stager can drive it too.
import { shuffled } from './random.js';

// Wall bits, one per side of a cell.
export const NORTH = 1;
export const EAST = 2;
export const SOUTH = 4;
export const WEST = 8;

const DIRS = [
  { dx: 0, dy: -1, wall: NORTH, opposite: SOUTH },
  { dx: 1, dy: 0, wall: EAST, opposite: WEST },
  { dx: 0, dy: 1, wall: SOUTH, opposite: NORTH },
  { dx: -1, dy: 0, wall: WEST, opposite: EAST },
];

export function key(x, y) {
  return `${x},${y}`;
}

/**
 * A perfect maze (exactly one route between any two cells) carved by an
 * iterative recursive backtracker. `walls` is a flat array of wall bitmasks,
 * one per cell, row-major.
 */
export function generateMaze(cols, rows, random) {
  const walls = new Array(cols * rows).fill(NORTH | EAST | SOUTH | WEST);
  const visited = new Array(cols * rows).fill(false);
  const at = (x, y) => y * cols + x;
  const stack = [[0, 0]];
  visited[at(0, 0)] = true;
  while (stack.length > 0) {
    const [x, y] = stack[stack.length - 1];
    const options = [];
    for (const dir of shuffled(random, DIRS)) {
      const nx = x + dir.dx;
      const ny = y + dir.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows || visited[at(nx, ny)]) continue;
      options.push(dir);
    }
    if (options.length === 0) {
      stack.pop();
      continue;
    }
    const dir = options[0];
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    walls[at(x, y)] &= ~dir.wall;
    walls[at(nx, ny)] &= ~dir.opposite;
    visited[at(nx, ny)] = true;
    stack.push([nx, ny]);
  }
  return { cols, rows, walls };
}

/** Can the orb step from (x, y) toward `dir` (no wall in the way)? */
export function canStep(maze, x, y, dir) {
  return (maze.walls[y * maze.cols + x] & dir.wall) === 0;
}

/** The four open neighbours of a cell, as {x, y, dir}. */
export function neighbours(maze, x, y) {
  const out = [];
  for (const dir of DIRS) {
    const nx = x + dir.dx;
    const ny = y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    if (canStep(maze, x, y, dir)) out.push({ x: nx, y: ny, dir });
  }
  return out;
}

/** Breadth-first distances from (sx, sy) over the open passages. */
export function bfsDistances(maze, sx, sy) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const at = (x, y) => y * maze.cols + x;
  dist[at(sx, sy)] = 0;
  const queue = [[sx, sy]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (const next of neighbours(maze, x, y)) {
      if (dist[at(next.x, next.y)] !== -1) continue;
      dist[at(next.x, next.y)] = dist[at(x, y)] + 1;
      queue.push([next.x, next.y]);
    }
  }
  return dist;
}

/** The cell farthest (by passage length) from (sx, sy): the exit's home. */
export function farthestCell(maze, sx, sy) {
  const dist = bfsDistances(maze, sx, sy);
  let best = { x: sx, y: sy };
  let bestDist = 0;
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const d = dist[y * maze.cols + x];
      if (d > bestDist) {
        bestDist = d;
        best = { x, y };
      }
    }
  }
  return { ...best, dist: bestDist };
}

/** The shortest route from (sx, sy) to (tx, ty) as a list of cells, start excluded. */
export function findPath(maze, sx, sy, tx, ty) {
  const at = (x, y) => y * maze.cols + x;
  const prev = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [[sx, sy]];
  prev[at(sx, sy)] = at(sx, sy);
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    if (x === tx && y === ty) break;
    for (const next of neighbours(maze, x, y)) {
      if (prev[at(next.x, next.y)] !== -1) continue;
      prev[at(next.x, next.y)] = at(x, y);
      queue.push([next.x, next.y]);
    }
  }
  if (prev[at(tx, ty)] === -1) return [];
  const path = [];
  let cur = at(tx, ty);
  while (cur !== at(sx, sy)) {
    path.push({ x: cur % maze.cols, y: Math.floor(cur / maze.cols) });
    cur = prev[cur];
  }
  return path.reverse();
}

/**
 * Gem spots: dead ends first (the maze's quiet corners), then far cells,
 * kept away from the start and the exit so collecting them means exploring.
 */
export function placeGems(maze, random, count, start, exit) {
  const dist = bfsDistances(maze, start.x, start.y);
  const at = (x, y) => y * maze.cols + x;
  const scored = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      if ((x === start.x && y === start.y) || (x === exit.x && y === exit.y)) continue;
      const d = dist[at(x, y)];
      if (d < 4) continue;
      const deadEnd = neighbours(maze, x, y).length === 1;
      scored.push({ x, y, score: d + (deadEnd ? 30 : 0) + random() * 8 });
    }
  }
  scored.sort((a, b) => b.score - a.score);
  const picked = [];
  for (const cell of scored) {
    if (picked.length >= count) break;
    if (picked.some((p) => Math.abs(p.x - cell.x) + Math.abs(p.y - cell.y) < 3)) continue;
    picked.push({ x: cell.x, y: cell.y });
  }
  return picked;
}
