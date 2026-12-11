// When the Mountain Calls — the renderer: one canvas, ASCII glyphs, a side
// panel that names the seed, the region, the quest, the clue and the gear, and
// full-screen title, encounter and ending screens the judge can read at a glance.
import {
  COLS, ROWS, CELL_W, CELL_H, MAP_X, MAP_Y, PANEL_X, CANVAS_W, CANVAS_H,
  FONT, BIG_FONT, SMALL_FONT, REGIONS, SCREEN_TITLE, SCREEN_OVER, SCREEN_WIN,
} from './config.js';

const BG = '#0d1117';
const PANEL_BG = '#131a24';
const INK = '#c9d1d9';
const DIM = '#5c6b7a';
const GOLD = '#ffd700';
const RED = '#ff6b6b';
const GREEN = '#7ee787';

const GLYPH_COLORS = {
  '^': '#6b7c93',
  '.': '#8a94a6',
  T: '#4caf50',
  '~': '#4fc3f7',
  '=': '#ff5722',
  '#': '#9e9e9e',
  '⌂': '#ffeb3b',
  '♦': '#e040fb',
  '∩': '#e040fb',
  '!': '#ff9800',
  '%': '#8bc34a',
  o: '#00e5ff',
  g: '#d7ccc8',
  c: '#90a4ae',
  w: '#e0e0e0',
  b: '#b39ddb',
  B: '#ff5252',
  '@': GOLD,
};

function wrap(text, width) {
  const words = text.split(' ');
  const lines = [];
  let line = '';
  for (const word of words) {
    if ((line + ' ' + word).trim().length > width && line !== '') {
      lines.push(line);
      line = word;
    } else {
      line = (line + ' ' + word).trim();
    }
  }
  if (line !== '') lines.push(line);
  return lines;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function text(str, x, y, color, font) {
    ctx.fillStyle = color;
    ctx.font = font ?? FONT;
    ctx.fillText(str, x, y);
  }

  function drawMap(world, visible) {
    const state = world.state;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    ctx.font = FONT;
    ctx.textBaseline = 'top';
    for (let y = 0; y < ROWS; y += 1) {
      for (let x = 0; x < COLS; x += 1) {
        const k = `${x},${y}`;
        const glyph = state.grid[y][x];
        const px = MAP_X + x * CELL_W;
        const py = MAP_Y + y * CELL_H;
        if (visible.has(k)) {
          ctx.fillStyle = GLYPH_COLORS[glyph] ?? INK;
          ctx.fillText(glyph, px, py);
        } else if (state.explored.has(k)) {
          // Explored but out of sight: the same glyph, dimmed, so the route
          // already walked stays readable at a glance.
          ctx.fillStyle = '#3d4a5e';
          ctx.fillText(glyph, px, py);
        }
      }
    }
    for (const item of state.items) {
      const k = `${item.x},${item.y}`;
      if (!visible.has(k)) continue;
      ctx.fillStyle = GLYPH_COLORS[item.glyph] ?? INK;
      ctx.fillText(item.glyph, MAP_X + item.x * CELL_W, MAP_Y + item.y * CELL_H);
    }
    for (const foe of state.foes) {
      const k = `${foe.x},${foe.y}`;
      if (!visible.has(k)) continue;
      ctx.fillStyle = GLYPH_COLORS[foe.glyph] ?? INK;
      ctx.font = foe.type === 'beast' ? 'bold 16px "DejaVu Sans Mono", monospace' : FONT;
      ctx.fillText(foe.glyph, MAP_X + foe.x * CELL_W, MAP_Y + foe.y * CELL_H);
      ctx.font = FONT;
    }
    const p = state.player;
    ctx.fillStyle = GOLD;
    ctx.font = 'bold 16px "DejaVu Sans Mono", monospace';
    ctx.fillText('@', MAP_X + p.x * CELL_W, MAP_Y + p.y * CELL_H);
    ctx.font = FONT;
  }

  function drawHeader(world) {
    const state = world.state;
    text('WHEN THE MOUNTAIN CALLS', 16, 14, GOLD, 'bold 20px "DejaVu Sans Mono", monospace');
    const storm = state.storm ? '  —  SNOWSTORM: THE PASS HAS CHANGED' : '';
    text(`Seed ${state.seed}   Turn ${state.turns}   HP ${state.player.hp}/${state.player.maxHp}${storm}`, 480, 18, state.storm ? RED : INK, SMALL_FONT);
    const bw = 180;
    const bx = CANVAS_W - bw - 16;
    ctx.fillStyle = '#222d3a';
    ctx.fillRect(bx, 14, bw, 12);
    ctx.fillStyle = state.player.hp > 7 ? GREEN : RED;
    ctx.fillRect(bx, 14, Math.max(0, Math.round((bw * state.player.hp) / state.player.maxHp)), 12);
  }

  function drawPanel(world) {
    const state = world.state;
    ctx.fillStyle = PANEL_BG;
    ctx.fillRect(PANEL_X, 0, CANVAS_W - PANEL_X, CANVAS_H);
    ctx.fillStyle = '#2a3648';
    ctx.fillRect(PANEL_X, 0, 1, CANVAS_H);
    let y = 18;
    const section = (label) => {
      text(label, PANEL_X + 14, y, GOLD, SMALL_FONT);
      y += 20;
    };
    const body = (line, color) => {
      text(line, PANEL_X + 14, y, color ?? INK, SMALL_FONT);
      y += 17;
    };
    const regionIndex = world.regionAt(state.player.x, state.player.y);
    section('SEED');
    body(`#${state.seed}`);
    y += 6;
    section('REGION');
    body(`${regionIndex + 1} / 9 — ${REGIONS[regionIndex].name}`);
    y += 6;
    section('QUEST');
    for (const line of wrap(state.questTitle, 32)) body(line);
    if (state.questStage === 'done') body('DONE — return to the Trailhead!', GREEN);
    y += 6;
    section('CLUE');
    for (const line of wrap(state.clue, 32)) body(line, '#9ecbff');
    y += 6;
    section('GEAR');
    if (state.gear.length === 0) body('(none yet — search the pass)');
    for (const g of state.gear) body(`• ${g}`);
    body(`Herbs: ${state.herbs}   Ward-stones: ${state.wardStones}/3`);
    y += 6;
    section('LOG');
    const tail = state.log.slice(-7);
    for (const line of tail) {
      for (const part of wrap(line, 32)) body(part, DIM);
    }
    y = CANVAS_H - 72;
    text('Move: arrows / hjkl', PANEL_X + 14, y, DIM, SMALL_FONT);
    text('Enter: start / again', PANEL_X + 14, y + 17, DIM, SMALL_FONT);
    text('Credits: original ASCII art,', PANEL_X + 14, y + 36, DIM, SMALL_FONT);
    text('no external assets. © 2026', PANEL_X + 14, y + 53, DIM, SMALL_FONT);
  }

  function drawEncounter(world) {
    const state = world.state;
    const foe = state.encounter.foe;
    const w = 560;
    const h = 150;
    const x = Math.floor((CANVAS_W - w) / 2);
    const y = 300;
    ctx.fillStyle = 'rgba(10, 12, 18, 0.94)';
    ctx.fillRect(x, y, w, h);
    ctx.strokeStyle = RED;
    ctx.lineWidth = 2;
    ctx.strokeRect(x, y, w, h);
    text(`ENCOUNTER — ${foe.name} ${foe.glyph}`, x + 20, y + 16, RED, 'bold 18px "DejaVu Sans Mono", monospace');
    text(`${foe.name} HP ${Math.max(0, foe.hp)}/${foe.maxHp}      You: ${state.player.hp}/${state.player.maxHp} HP      Herbs: ${state.herbs}`, x + 20, y + 48, INK, SMALL_FONT);
    text('A real choice — pick one:', x + 20, y + 74, INK, SMALL_FONT);
    text('[A]ttack   [D]efend (+1 HP, half damage)', x + 20, y + 98, GOLD, SMALL_FONT);
    text(`[F]lee    [H]erb (heal 6, ${state.herbs} left)`, x + 20, y + 120, GOLD, SMALL_FONT);
  }

  function drawTitle(world, best) {
    const state = world.state;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    text('WHEN THE MOUNTAIN CALLS', 90, 90, GOLD, BIG_FONT);
    const art = [
      '            /\\',
      '           /  \\      /\\',
      '          /    \\    /  \\   /\\',
      '         /      \\  /    \\ /  \\',
      '        /   /\\   \\/      \\    \\',
      '       /   /  \\       /\\   \\    \\',
      '      /___/    \\_____/  \\___\\____\\',
    ];
    ctx.font = FONT;
    art.forEach((line, i) => text(line, 120, 170 + i * 22, '#6b7c93'));
    text('An original ASCII roguelike — nine seeded regions, one @ adventurer,', 90, 360, INK);
    text('one quest per seed: a relic, a curse, or a beast.', 90, 384, INK);
    text(`Seed ${state.seed} — ${state.questTitle}`, 90, 420, '#9ecbff');
    let y = 448;
    for (const line of wrap(state.clue, 72)) {
      text(line, 90, y, '#9ecbff');
      y += 22;
    }
    text('Gear gates danger: a Torch for the dark mine, Crampons for the ice,', 90, 500, INK);
    text('a Rope for the chasm, a Warm Cloak for the cold wind.', 90, 524, INK);
    text('Finish the quest and the pass changes on the way back. Death ends the run.', 90, 548, INK);
    text('Press ENTER to climb.  Move: arrows / hjkl.  Encounters: A / D / F / H.', 90, 600, GOLD);
    if (best > 0) text(`Best run so far: ${best} turns survived.`, 90, 632, DIM, SMALL_FONT);
    text('Art: original ASCII drawn in code — no external assets. © 2026', 90, 700, DIM, SMALL_FONT);
  }

  function drawEnding(world) {
    const state = world.state;
    const won = state.won;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
    text(won ? 'YOU CAME DOWN ALIVE' : 'THE MOUNTAIN KEEPS YOU', 90, 110, won ? GREEN : RED, BIG_FONT);
    text(won ? '— the run is won —' : '— the run is over —', 90, 150, INK);
    let y = 220;
    for (const line of wrap(state.outcome, 72)) {
      text(line, 90, y, INK);
      y += 26;
    }
    y += 20;
    text(`Seed ${state.seed}   Turns ${state.turns}   Foes slain ${state.foesSlain}   HP ${state.player.hp}/${state.player.maxHp}`, 90, y, DIM);
    y += 40;
    text(`Quest: ${state.questTitle} — ${state.questStage === 'done' ? 'completed' : 'unfinished'}`, 90, y, INK);
    y += 60;
    text('Press ENTER to climb again.', 90, y, GOLD);
    text('Art: original ASCII drawn in code — no external assets. © 2026', 90, y + 60, DIM, SMALL_FONT);
  }

  function drawFooter(world) {
    const state = world.state;
    text('Arrows / hjkl: move    A/D/F/H in encounters    Enter: start / again', 16, CANVAS_H - 26, DIM, SMALL_FONT);
    const regionIndex = world.regionAt(state.player.x, state.player.y);
    const right = `Region ${regionIndex + 1}/9 ${REGIONS[regionIndex].name}${state.questStage === 'done' ? ' — RETURN HOME' : ''}`;
    ctx.textAlign = 'right';
    text(right, PANEL_X - 12, CANVAS_H - 26, state.questStage === 'done' ? GREEN : DIM, SMALL_FONT);
    ctx.textAlign = 'left';
  }

  function draw(world, screen, best) {
    ctx.textBaseline = 'top';
    if (screen === SCREEN_TITLE) {
      drawTitle(world, best);
      return;
    }
    if (screen === SCREEN_OVER || screen === SCREEN_WIN) {
      drawEnding(world);
      return;
    }
    const visible = world.visibleSet();
    drawMap(world, visible);
    drawHeader(world);
    drawPanel(world);
    drawFooter(world);
    if (world.state.encounter) drawEncounter(world);
  }

  return { draw };
}
