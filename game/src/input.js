// Keyboard and mouse for Lumen Maze. Arrows/WASD step the orb, a click walks it
// to a cell, Enter starts or advances, R restarts the maze, M mutes the sound.
import { SCREEN_TITLE, SCREEN_WON } from './world.js';

const KEY_DIRS = {
  ArrowUp: { dx: 0, dy: -1 },
  ArrowDown: { dx: 0, dy: 1 },
  ArrowLeft: { dx: -1, dy: 0 },
  ArrowRight: { dx: 1, dy: 0 },
  KeyW: { dx: 0, dy: -1 },
  KeyS: { dx: 0, dy: 1 },
  KeyA: { dx: -1, dy: 0 },
  KeyD: { dx: 1, dy: 0 },
};

export function attachInput(canvas, world, audio) {
  const held = new Set();

  function pressDirection(dir) {
    if (world.state.screen !== 'playing') return;
    // A held key repeats: only step again once the orb has finished gliding.
    if (world.state.player.moving > 0) return;
    world.tryStep(dir);
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat && !KEY_DIRS[event.code]) return;
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      if (world.state.screen === SCREEN_TITLE || world.state.screen === SCREEN_WON) {
        audio.unlock();
        audio.click();
        world.start();
      }
      return;
    }
    if (event.code === 'KeyM') {
      audio.toggleMute();
      return;
    }
    if (event.code === 'KeyR') {
      world.restart();
      return;
    }
    const dir = KEY_DIRS[event.code];
    if (dir === undefined) return;
    event.preventDefault();
    audio.unlock();
    held.add(event.code);
    pressDirection(dir);
  });

  window.addEventListener('keyup', (event) => {
    held.delete(event.code);
  });

  canvas.addEventListener('mousedown', (event) => {
    audio.unlock();
    if (world.state.screen === SCREEN_TITLE || world.state.screen === SCREEN_WON) {
      audio.click();
      world.start();
      return;
    }
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const px = (event.clientX - rect.left) * scaleX;
    const py = (event.clientY - rect.top) * scaleY;
    const { state } = world;
    const cx = Math.floor((px - state.origin.x) / state.cell);
    const cy = Math.floor((py - state.origin.y) / state.cell);
    if (cx < 0 || cy < 0 || cx >= state.maze.cols || cy >= state.maze.rows) return;
    if (cx === state.player.cx && cy === state.player.cy) return;
    world.walkTo(cx, cy);
  });

  // While a direction key is held, keep stepping as each glide finishes.
  setInterval(() => {
    if (world.state.screen !== 'playing') return;
    for (const code of held) {
      const dir = KEY_DIRS[code];
      if (dir !== undefined) pressDirection(dir);
    }
  }, 60);
}
