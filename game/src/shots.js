// When the Mountain Calls — screenshot scenes. Each one plays the real rules
// forward from a fresh world for a fixed, deterministic script, steered by a
// small autopilot (breadth-first paths to the next waypoint, attack in every
// encounter), so the frame is what a short game really looks like and the same
// seed always gives the same frame.
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_OVER, SCREEN_WIN } from './config.js';

const MAX_STEPS = 4000;

/** Breadth-first path from (sx, sy) to (tx, ty) over passable tiles. */
function findPath(world, sx, sy, tx, ty) {
  const start = `${sx},${sy}`;
  const goal = `${tx},${ty}`;
  if (start === goal) return [];
  const prev = new Map([[start, null]]);
  const queue = [[sx, sy]];
  const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  while (queue.length > 0) {
    const [x, y] = queue.shift();
    for (const [dx, dy] of dirs) {
      const nx = x + dx;
      const ny = y + dy;
      const k = `${nx},${ny}`;
      if (prev.has(k)) continue;
      if (!world.isPassable(nx, ny)) continue;
      if (world.foeAt(nx, ny)) continue;
      prev.set(k, [x, y, dx, dy]);
      if (k === goal) {
        const path = [];
        let cur = [nx, ny];
        while (prev.get(`${cur[0]},${cur[1]}`) !== null) {
          const [px, py, pdx, pdy] = prev.get(`${cur[0]},${cur[1]}`);
          path.unshift([pdx, pdy]);
          cur = [px, py];
        }
        return path;
      }
      queue.push([nx, ny]);
    }
  }
  return null;
}

/** The tile next to (tx, ty) the player can stand on, with its path. */
function findPathAdjacent(world, tx, ty) {
  let best = null;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const nx = tx + dx;
    const ny = ty + dy;
    if (!world.isPassable(nx, ny)) continue;
    if (world.foeAt(nx, ny)) continue;
    const path = findPath(world, world.state.player.x, world.state.player.y, nx, ny);
    if (path !== null && (best === null || path.length < best.length)) best = path;
  }
  return best;
}

function resolveEncounter(world, useHerb) {
  let guard = 0;
  while (world.state.encounter && !world.state.over && guard < 60) {
    guard += 1;
    const s = world.state;
    if (useHerb && s.player.hp <= 6 && s.herbs > 0) world.actEncounter('herb');
    else world.actEncounter('attack');
  }
}

/**
 * Walk a path step by step. Returns 'done', 'encounter' (an encounter opened
 * and, with stopOnEncounter, was left open), 'over', or 'nopath'.
 */
function walkPath(world, path, useHerb, stopOnEncounter) {
  if (path === null) return 'nopath';
  for (const [dx, dy] of path) {
    if (world.state.over) return 'over';
    if (world.state.encounter) {
      if (stopOnEncounter) return 'encounter';
      resolveEncounter(world, useHerb);
      if (world.state.over) return 'over';
      if (world.state.encounter) return 'encounter';
    }
    world.step(dx, dy);
    if (world.state.over) return 'over';
    if (world.state.encounter) {
      if (stopOnEncounter) return 'encounter';
      resolveEncounter(world, useHerb);
      if (world.state.over) return 'over';
    }
  }
  return world.state.encounter ? 'encounter' : 'done';
}

function nearestFoe(world) {
  const p = world.state.player;
  let best = null;
  let bestDist = Infinity;
  for (const foe of world.state.foes) {
    const d = Math.abs(foe.x - p.x) + Math.abs(foe.y - p.y);
    if (d < bestDist) {
      bestDist = d;
      best = foe;
    }
  }
  return best;
}

function itemById(world, id) {
  return world.state.items.find((i) => i.id === id) ?? null;
}

/** Walk to the named item and stand on it. */
function fetchItem(world, id) {
  const item = itemById(world, id);
  if (!item) return false;
  const path = findPath(world, world.state.player.x, world.state.player.y, item.x, item.y);
  return walkPath(world, path, true) === 'done';
}

function fetchAll(world, id) {
  let guard = 0;
  while (itemById(world, id) && guard < 6) {
    guard += 1;
    if (!fetchItem(world, id)) return false;
  }
  return true;
}

/** Play the quest through: gear first, then the goal, then part of the way home. */
function playQuest(world) {
  fetchItem(world, 'torch');
  fetchItem(world, 'crampons');
  fetchItem(world, 'pick');
  fetchItem(world, 'rope');
  fetchItem(world, 'cloak');
  const quest = world.state.quest;
  if (quest === 'beast') fetchItem(world, 'horn');
  if (quest === 'curse') fetchAll(world, 'ward');
  const goal = quest === 'relic'
    ? itemById(world, 'relic')
    : quest === 'curse'
      ? itemById(world, 'shrine')
      : null;
  if (goal) {
    const path = findPath(world, world.state.player.x, world.state.player.y, goal.x, goal.y);
    walkPath(world, path, true);
  } else if (quest === 'beast') {
    const beast = world.state.foes.find((f) => f.type === 'beast');
    if (beast) {
      const path = findPathAdjacent(world, beast.x, beast.y);
      walkPath(world, path, true);
      if (world.state.encounter) resolveEncounter(world, true);
    }
  }
  // The pass has changed: walk part of the way back toward the Trailhead.
  if (world.state.questStage === 'done' && !world.state.over) {
    const home = world.state.rooms[0];
    const path = findPath(world, world.state.player.x, world.state.player.y, home.cx, home.cy);
    if (path) walkPath(world, path.slice(0, 12), true);
  }
}

/**
 * Set `world` to the named scene (start, encounter, return or end) and return
 * the screen to draw over it and the best score to show.
 */
export function stageShot(name, world) {
  world.reset();
  if (name !== 'encounter' && name !== 'return' && name !== 'end') {
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'encounter') {
    // Walk at the nearest foe and stop the moment a choice opens: the frame
    // must show the encounter, not the corpse.
    let guard = 0;
    while (!world.state.encounter && !world.state.over && guard < MAX_STEPS) {
      guard += 1;
      const foe = nearestFoe(world);
      if (!foe) break;
      const path = findPathAdjacent(world, foe.x, foe.y);
      const status = walkPath(world, path, false, true);
      if (status === 'over' || status === 'nopath' || status === 'encounter') break;
      if (!world.state.encounter && !world.state.over) {
        // Stepped next to the foe: bump it to open the encounter.
        const dx = Math.sign(foe.x - world.state.player.x);
        const dy = Math.sign(foe.y - world.state.player.y);
        if (dx !== 0) world.step(dx, 0);
        if (!world.state.encounter && dy !== 0 && !world.state.over) world.step(0, dy);
      }
    }
    if (world.state.encounter && !world.state.over) world.actEncounter('attack');
    return { screen: world.state.over ? SCREEN_OVER : SCREEN_PLAY, best: 0 };
  }
  if (name === 'return') {
    playQuest(world);
    return { screen: world.state.over ? (world.state.won ? SCREEN_WIN : SCREEN_OVER) : SCREEN_PLAY, best: 0 };
  }
  // end: a reckless climber — always attacks, never defends, never drinks a
  // herb — fights every foe it meets until the mountain ends the run.
  let guard = 0;
  while (!world.state.over && guard < MAX_STEPS) {
    guard += 1;
    const foe = nearestFoe(world);
    if (!foe) break;
    const path = findPathAdjacent(world, foe.x, foe.y);
    const status = walkPath(world, path, false);
    if (status === 'over' || status === 'nopath') break;
    if (world.state.over) break;
    if (!world.state.encounter) {
      const dx = Math.sign(foe.x - world.state.player.x);
      const dy = Math.sign(foe.y - world.state.player.y);
      if (dx !== 0) world.step(dx, 0);
      if (!world.state.encounter && dy !== 0 && !world.state.over) world.step(0, dy);
    }
    if (world.state.encounter) resolveEncounter(world, false);
  }
  return { screen: world.state.won ? SCREEN_WIN : SCREEN_OVER, best: world.state.turns };
}
