// Lumen Maze's front door: the animation loop, the screens, and the screenshot
// hook. A plain open plays live; ?shot=title|play|map|win stages one fixed
// scene and draws it once, for the screenshots.
import { VIEW } from './config.js';
import { createWorld, EVENT_GEM, EVENT_STEP, EVENT_WIN } from './world.js';
import { draw } from './render.js';
import { createAudio } from './audio.js';
import { attachInput } from './input.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');

const world = createWorld();
const audio = createAudio();
const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed'));
if (Number.isInteger(seed) && seed > 0) world.newLevel(1, seed);

function announce() {
  const s = world.state;
  status.textContent =
    s.screen === 'title'
      ? 'Lumen Maze. Press Enter or click to start.'
      : s.screen === 'won'
        ? `Maze complete in ${s.elapsed.toFixed(1)} seconds, ${s.moves} moves, ${s.collected} of ${s.gemTotal} gems. Press Enter for the next maze.`
        : `Level ${s.level}. ${s.collected} of ${s.gemTotal} gems. ${s.moves} moves.`;
}

if (shot !== null) {
  // One staged frame, then still: the screenshot script reads window.__shotReady.
  stageShot(shot, world);
  draw(ctx, world);
  announce();
  window.__shotReady = true;
} else {
  attachInput(canvas, world, audio);
  let last = performance.now();
  let lastAnnounced = '';
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    const events = world.step(dt);
    if ((events & EVENT_STEP) !== 0) audio.step();
    if ((events & EVENT_GEM) !== 0) audio.gem();
    if ((events & EVENT_WIN) !== 0) audio.win();
    draw(ctx, world);
    const line = `${world.state.screen}:${world.state.moves}:${world.state.collected}`;
    if (line !== lastAnnounced) {
      lastAnnounced = line;
      announce();
    }
    requestAnimationFrame(frame);
  }
  announce();
  requestAnimationFrame(frame);
}
