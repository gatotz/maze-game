// The screenshot scenes behind ?shot=title|play|map|win. Each one plays the real
// rules forward from a fresh maze for a fixed route — start, then the nearest
// gems, then the exit — so the frame is what a real run looks like at that
// moment, and the same seed always gives the same frame.
import { findPath } from './maze.js';
import { SCREEN_PLAYING, SCREEN_TITLE, SCREEN_WON } from './world.js';

const SECONDS_PER_STEP = 0.85;

/** A tour: the nearest gems first (up to `gemCount`), then the exit. */
function tour(world, gemCount) {
  const { state } = world;
  const route = [];
  let from = { x: state.player.cx, y: state.player.cy };
  const remaining = state.gems.slice();
  for (let i = 0; i < gemCount && remaining.length > 0; i += 1) {
    let best = null;
    let bestPath = null;
    for (const gem of remaining) {
      const path = findPath(state.maze, from.x, from.y, gem.x, gem.y);
      if (path.length === 0) continue;
      if (bestPath === null || path.length < bestPath.length) {
        best = gem;
        bestPath = path;
      }
    }
    if (bestPath === null) break;
    route.push(...bestPath);
    from = { x: best.x, y: best.y };
    remaining.splice(remaining.indexOf(best), 1);
  }
  route.push(...findPath(state.maze, from.x, from.y, state.exit.x, state.exit.y));
  return route;
}

/** Walk the route one cell at a time, stopping early when `stop` says so. */
function walkUntil(world, route, stop) {
  for (let i = 0; i < route.length; i += 1) {
    world.walkRoute([route[i]], SECONDS_PER_STEP);
    if (world.state.screen !== SCREEN_PLAYING) break;
    if (stop(world.state, i + 1, route.length)) break;
  }
}

/**
 * Set the world to the named scene and return the screen to draw over it.
 * Any unknown name is the title scene.
 */
export function stageShot(name, world) {
  const { state } = world;
  world.newLevel(1, 1);
  state.pulse = 1.2;
  if (name === 'play' || name === 'map' || name === 'win') {
    state.screen = SCREEN_PLAYING;
    if (name === 'win') {
      // The whole tour: every gem, then the exit.
      world.walkRoute(tour(world, state.gemTotal), SECONDS_PER_STEP);
      return { screen: state.screen };
    }
    // Mid-run: walk until a few gems are pocketed, so the shot shows the
    // collection working, but stop well short of the exit.
    const gemCount = name === 'play' ? 1 : 4;
    const route = tour(world, gemCount);
    const want = name === 'play' ? 1 : 3;
    const cap = name === 'play' ? 0.9 : 0.92;
    walkUntil(world, route, (s, i, n) => s.collected >= want || i >= Math.floor(n * cap));
    return { screen: state.screen };
  }
  state.screen = SCREEN_TITLE;
  return { screen: SCREEN_TITLE };
}

export { SCREEN_PLAYING, SCREEN_TITLE, SCREEN_WON };
