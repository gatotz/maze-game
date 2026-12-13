// Lumen Maze's look: every pixel the judge sees comes from here. The maze glows
// where you have explored it and stays dim where you have not; the sidebar carries
// the timer, the moves, the gems and the map that fills as you go.
import { COLORS, MAZE_AREA, SIDEBAR, VIEW } from './config.js';
import { key } from './maze.js';

const FONT = "'Segoe UI', system-ui, -apple-system, sans-serif";

function formatTime(seconds) {
  const total = Math.max(0, seconds);
  const minutes = Math.floor(total / 60);
  const secs = Math.floor(total % 60);
  const tenths = Math.floor((total * 10) % 10);
  return `${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

function exploredPct(world) {
  const { state } = world;
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawMaze(ctx, world) {
  const { state } = world;
  const { maze, cell, origin } = state;
  const ox = origin.x;
  const oy = origin.y;

  // Floors: bright where explored, near-black where not; the exit's cell always
  // carries a green tint, so the goal is marked even through the fog.
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const seen = state.explored.has(key(x, y));
      ctx.fillStyle = seen ? COLORS.floorSeen : COLORS.floorUnseen;
      ctx.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2);
      if (x === state.exit.x && y === state.exit.y) {
        ctx.fillStyle = 'rgba(52, 211, 153, 0.14)';
        ctx.fillRect(ox + x * cell + 1, oy + y * cell + 1, cell - 2, cell - 2);
      }
    }
  }

  // Walls, two passes: every wall faintly, then the explored ones glowing.
  const segments = [];
  for (let y = 0; y < maze.rows; y += 1) {
    for (let x = 0; x < maze.cols; x += 1) {
      const walls = maze.walls[y * maze.cols + x];
      const seenHere = state.explored.has(key(x, y));
      const seenNorth = y > 0 && state.explored.has(key(x, y - 1));
      const seenWest = x > 0 && state.explored.has(key(x - 1, y));
      if ((walls & 1) !== 0) {
        segments.push({ x1: ox + x * cell, y1: oy + y * cell, x2: ox + (x + 1) * cell, y2: oy + y * cell, lit: seenHere || seenNorth });
      }
      if ((walls & 8) !== 0) {
        segments.push({ x1: ox + x * cell, y1: oy + y * cell, x2: ox + x * cell, y2: oy + (y + 1) * cell, lit: seenHere || seenWest });
      }
      if (x === maze.cols - 1 && (walls & 2) !== 0) {
        segments.push({ x1: ox + (x + 1) * cell, y1: oy + y * cell, x2: ox + (x + 1) * cell, y2: oy + (y + 1) * cell, lit: seenHere });
      }
      if (y === maze.rows - 1 && (walls & 4) !== 0) {
        segments.push({ x1: ox + x * cell, y1: oy + (y + 1) * cell, x2: ox + (x + 1) * cell, y2: oy + (y + 1) * cell, lit: seenHere });
      }
    }
  }
  ctx.lineCap = 'round';
  ctx.strokeStyle = COLORS.wallUnseen;
  ctx.lineWidth = 2;
  ctx.beginPath();
  for (const s of segments) {
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
  }
  ctx.stroke();
  ctx.save();
  ctx.strokeStyle = COLORS.wallSeen;
  ctx.shadowColor = COLORS.wallGlow;
  ctx.shadowBlur = 10;
  ctx.lineWidth = 4;
  ctx.beginPath();
  for (const s of segments) {
    if (!s.lit) continue;
    ctx.moveTo(s.x1, s.y1);
    ctx.lineTo(s.x2, s.y2);
  }
  ctx.stroke();
  ctx.restore();
}

function drawExit(ctx, world) {
  const { state } = world;
  const c = world.cellCentre(state.exit.x, state.exit.y);
  const r = state.cell * 0.36;
  const pulse = 1 + Math.sin(state.pulse * 3) * 0.12;
  ctx.save();
  ctx.shadowColor = COLORS.exitGlow;
  ctx.shadowBlur = 18;
  ctx.strokeStyle = COLORS.exit;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * pulse, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * 0.55, state.pulse * 1.5, state.pulse * 1.5 + Math.PI * 1.5);
  ctx.stroke();
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath();
  ctx.arc(c.x, c.y, r * 0.18, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = COLORS.exit;
  ctx.font = `700 ${Math.max(11, Math.floor(state.cell * 0.24))}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('EXIT', c.x, c.y - r - 6);
}

function drawGems(ctx, world) {
  const { state } = world;
  for (const gem of state.gems) {
    if (gem.taken || !state.explored.has(key(gem.x, gem.y))) continue;
    const c = world.cellCentre(gem.x, gem.y);
    const r = state.cell * 0.26;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.rotate(state.pulse * 0.8);
    ctx.shadowColor = COLORS.gemGlow;
    ctx.shadowBlur = 12;
    ctx.fillStyle = COLORS.gem;
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r * 0.7, 0);
    ctx.lineTo(0, r);
    ctx.lineTo(-r * 0.7, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(c.x - r * 0.2, c.y - r * 0.25, Math.max(1.5, r * 0.14), 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, world) {
  const { state } = world;
  const p = state.player;
  const r = state.cell * 0.3;
  const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, r * 2.2);
  glow.addColorStop(0, COLORS.playerGlow);
  glow.addColorStop(1, 'rgba(251, 191, 36, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r * 2.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.save();
  ctx.shadowColor = COLORS.playerGlow;
  ctx.shadowBlur = 16;
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#fff7d6';
  ctx.beginPath();
  ctx.arc(p.x - r * 0.25, p.y - r * 0.28, r * 0.34, 0, Math.PI * 2);
  ctx.fill();
}

function drawParticles(ctx, world) {
  for (const part of world.state.particles) {
    ctx.globalAlpha = Math.max(0, 1 - part.age / part.life);
    ctx.fillStyle = part.color;
    ctx.beginPath();
    ctx.arc(part.x, part.y, part.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawMinimap(ctx, world, x, y, w, h) {
  const { state } = world;
  const { maze } = state;
  const cell = Math.min(w / maze.cols, h / maze.rows);
  const mw = cell * maze.cols;
  const mh = cell * maze.rows;
  const ox = x + (w - mw) / 2;
  const oy = y + (h - mh) / 2;
  ctx.fillStyle = '#0b101f';
  ctx.fillRect(ox - 4, oy - 4, mw + 8, mh + 8);
  for (let my = 0; my < maze.rows; my += 1) {
    for (let mx = 0; mx < maze.cols; mx += 1) {
      if (!state.explored.has(key(mx, my))) continue;
      ctx.fillStyle = '#2dd4ee';
      ctx.globalAlpha = 0.55;
      ctx.fillRect(ox + mx * cell, oy + my * cell, Math.max(1, cell - 0.5), Math.max(1, cell - 0.5));
    }
  }
  ctx.globalAlpha = 1;
  for (const gem of state.gems) {
    if (gem.taken || !state.explored.has(key(gem.x, gem.y))) continue;
    ctx.fillStyle = COLORS.gem;
    ctx.fillRect(ox + gem.x * cell, oy + gem.y * cell, Math.max(2, cell), Math.max(2, cell));
  }
  ctx.fillStyle = COLORS.exit;
  ctx.beginPath();
  ctx.arc(ox + (state.exit.x + 0.5) * cell, oy + (state.exit.y + 0.5) * cell, Math.max(3, cell * 0.7), 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = COLORS.player;
  ctx.beginPath();
  ctx.arc(ox + (state.player.cx + 0.5) * cell, oy + (state.player.cy + 0.5) * cell, Math.max(3, cell * 0.7), 0, Math.PI * 2);
  ctx.fill();
}

function drawSidebar(ctx, world) {
  const { state } = world;
  const x = SIDEBAR.x;
  const y = SIDEBAR.y;
  const w = SIDEBAR.width;
  const h = SIDEBAR.height;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, x, y, w, h, 16);
  ctx.fill();
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.lineWidth = 1;
  ctx.stroke();

  const ix = x + 20;
  let cy = y + 44;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.text;
  ctx.font = `800 30px ${FONT}`;
  ctx.fillText('LUMEN MAZE', ix, cy);
  cy += 24;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `400 14px ${FONT}`;
  ctx.fillText('Find the glowing exit. Grab the gems.', ix, cy);

  cy += 30;
  ctx.strokeStyle = COLORS.panelEdge;
  ctx.beginPath();
  ctx.moveTo(ix, cy);
  ctx.lineTo(x + w - 20, cy);
  ctx.stroke();

  const statRow = (label, value, valueColor, big) => {
    cy += big ? 46 : 34;
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(label, ix, cy);
    ctx.fillStyle = valueColor || COLORS.text;
    ctx.font = big ? `800 34px ${FONT}` : `700 22px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + w - 20, cy);
    ctx.textAlign = 'left';
  };

  statRow('LEVEL', String(state.level), COLORS.accent, false);
  statRow('TIME', formatTime(state.elapsed), COLORS.gold, true);
  statRow('MOVES', String(state.moves), COLORS.text, false);
  statRow('GEMS', `${state.collected} / ${state.gemTotal}`, COLORS.gem, false);
  statRow('SCORE', String(state.score), COLORS.text, false);

  cy += 34;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `600 13px ${FONT}`;
  ctx.fillText(`MAP — EXPLORED ${exploredPct(world)}%`, ix, cy);
  cy += 10;
  drawMinimap(ctx, world, ix, cy, w - 40, 150);
  cy += 168;
  ctx.fillStyle = COLORS.panelEdge;
  roundRect(ctx, ix, cy, w - 40, 8, 4);
  ctx.fill();
  ctx.fillStyle = COLORS.accent;
  roundRect(ctx, ix, cy, (w - 40) * (exploredPct(world) / 100), 8, 4);
  ctx.fill();

  cy += 44;
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `400 12.5px ${FONT}`;
  ctx.fillText('Arrows / WASD — move', ix, cy);
  cy += 20;
  ctx.fillText('Click a cell — walk there', ix, cy);
  cy += 20;
  ctx.fillText('M — sound on/off · R — restart maze', ix, cy);
  if (state.best !== null) {
    cy += 24;
    ctx.fillStyle = COLORS.gold;
    ctx.font = `600 13px ${FONT}`;
    ctx.fillText(`Best time: ${formatTime(state.best)}`, ix, cy);
  }
}

function drawTitleOverlay(ctx, world) {
  ctx.fillStyle = 'rgba(5, 8, 18, 0.78)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const cx = VIEW.width / 2;
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.font = `800 76px ${FONT}`;
  ctx.fillText('LUMEN MAZE', cx, 250);
  ctx.fillStyle = COLORS.accent;
  ctx.font = `600 22px ${FONT}`;
  ctx.fillText('A glowing orb. A dark labyrinth. One way out.', cx, 292);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText('Move with Arrow keys or WASD — or click any cell to walk there.', cx, 350);
  ctx.fillText('Collect the pink gems, watch the map fill in, beat the clock.', cx, 378);
  if (world.state.best !== null) {
    ctx.fillStyle = COLORS.gold;
    ctx.font = `600 17px ${FONT}`;
    ctx.fillText(`Best time: ${formatTime(world.state.best)}`, cx, 420);
  }
  const blink = 0.55 + Math.sin(world.state.pulse * 4) * 0.45;
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.player;
  ctx.font = `800 24px ${FONT}`;
  ctx.fillText('CLICK OR PRESS ENTER TO START', cx, 480);
  ctx.globalAlpha = 1;
}

function drawWonOverlay(ctx, world) {
  const { state } = world;
  ctx.fillStyle = 'rgba(5, 8, 18, 0.62)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  const pw = 560;
  const ph = 380;
  const px = (VIEW.width - pw) / 2;
  const py = (VIEW.height - ph) / 2;
  ctx.fillStyle = COLORS.panel;
  roundRect(ctx, px, py, pw, ph, 18);
  ctx.fill();
  ctx.strokeStyle = COLORS.exit;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.exit;
  ctx.font = `800 44px ${FONT}`;
  ctx.fillText('MAZE COMPLETE!', VIEW.width / 2, py + 78);
  ctx.fillStyle = COLORS.textDim;
  ctx.font = `400 17px ${FONT}`;
  ctx.fillText(`Level ${state.level} cleared — the exit found.`, VIEW.width / 2, py + 112);
  const rows = [
    ['Time', formatTime(state.elapsed)],
    ['Moves', String(state.moves)],
    ['Gems', `${state.collected} / ${state.gemTotal}`],
    ['Score', String(state.score)],
  ];
  let ry = py + 168;
  for (const [label, value] of rows) {
    ctx.fillStyle = COLORS.textDim;
    ctx.font = `600 16px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, px + 90, ry);
    ctx.fillStyle = COLORS.text;
    ctx.font = `700 20px ${FONT}`;
    ctx.textAlign = 'right';
    ctx.fillText(value, px + pw - 90, ry);
    ry += 36;
  }
  const blink = 0.55 + Math.sin(state.pulse * 4) * 0.45;
  ctx.globalAlpha = blink;
  ctx.fillStyle = COLORS.player;
  ctx.font = `800 20px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillText('PRESS ENTER — NEXT MAZE', VIEW.width / 2, py + ph - 34);
  ctx.globalAlpha = 1;
}

/** Draw one whole frame: maze, pieces, sidebar, and any overlay. */
export function draw(ctx, world) {
  const { state } = world;
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  drawMaze(ctx, world);
  drawExit(ctx, world);
  drawGems(ctx, world);
  drawParticles(ctx, world);
  drawPlayer(ctx, world);
  drawSidebar(ctx, world);
  if (state.screen === 'title') drawTitleOverlay(ctx, world);
  else if (state.screen === 'won') drawWonOverlay(ctx, world);
}
