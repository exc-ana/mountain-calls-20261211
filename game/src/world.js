// When the Mountain Calls — the world: a seeded mountain pass of nine connected
// regions, one @ adventurer, one quest per seed, gear that gates danger, and a
// pass that changes on the way back. Pure logic, no drawing, no input.
import { COLS, ROWS, REGIONS, T, GEAR, FOES, PLAYER_HP, EVENT_NONE, EVENT_HIT, EVENT_OVER, EVENT_WIN, EVENT_PICKUP, EVENT_QUEST, EVENT_CHANGED } from './config.js';
import { makeRng } from './random.js';
import { resolveEncounter } from './combat.js';

const QUESTS = ['relic', 'curse', 'beast'];
const QUEST_TITLE = {
  relic: 'Recover the Sunken Relic',
  curse: 'Break the Mountain Curse',
  beast: 'Drive Out the White Beast',
};

function key(x, y) {
  return `${x},${y}`;
}

export function createWorld(seed) {
  // The generator is rebuilt from the seed on every build, so reset() always
  // rebuilds the identical mountain.
  let rng = makeRng(seed);
  const next = () => rng.next();
  const int = (min, max) => min + Math.floor(next() * (max - min + 1));
  const pick = (list) => list[Math.floor(next() * list.length)];
  const chance = (p) => next() < p;

  const state = {
    seed: 0,
    quest: 'relic',
    questTitle: '',
    clue: '',
    grid: [],
    regionOf: [],
    rooms: [],
    player: { x: 0, y: 0, hp: PLAYER_HP, maxHp: PLAYER_HP },
    gear: [],
    herbs: 0,
    wardStones: 0,
    foes: [],
    items: [],
    log: [],
    turns: 0,
    coldTurns: 0,
    questStage: 'seeking',
    changed: false,
    storm: false,
    over: false,
    won: false,
    outcome: '',
    encounter: null,
    foesSlain: 0,
    steps: 0,
    explored: new Set(),
  };

  function log(message) {
    state.log.push(message);
    if (state.log.length > 60) state.log.shift();
  }

  function regionBlock(index) {
    const row = Math.floor(index / 3);
    const col = index % 3;
    return { x0: col * 25 + 1, y0: row * 11 + 1, x1: col * 25 + 24, y1: row * 11 + 10 };
  }

  function carveRoom(index) {
    const b = regionBlock(index);
    const x0 = b.x0 + int(1, 3);
    const y0 = b.y0 + int(0, 2);
    const x1 = b.x1 - int(1, 3);
    const y1 = b.y1 - int(0, 2);
    const room = { x0, y0, x1, y1, cx: Math.floor((x0 + x1) / 2), cy: Math.floor((y0 + y1) / 2) };
    for (let y = y0; y <= y1; y += 1) {
      for (let x = x0; x <= x1; x += 1) state.grid[y][x] = T.FLOOR;
    }
    return room;
  }

  function carveCorridor(x0, y0, x1, y1) {
    let x = x0;
    let y = y0;
    while (x !== x1) {
      state.grid[y][x] = T.FLOOR;
      x += x1 > x ? 1 : -1;
    }
    while (y !== y1) {
      state.grid[y][x] = T.FLOOR;
      y += y1 > y ? 1 : -1;
    }
    state.grid[y][x] = T.FLOOR;
  }

  function decorate(index, room) {
    const theme = REGIONS[index].theme;
    const sprinkle = (glyph, count) => {
      for (let n = 0; n < count; n += 1) {
        const x = int(room.x0, room.x1);
        const y = int(room.y0, room.y1);
        if (state.grid[y][x] === T.FLOOR) state.grid[y][x] = glyph;
      }
    };
    if (theme === 'pines') sprinkle(T.TREE, 14);
    if (theme === 'meadow') sprinkle(T.TREE, 8);
    if (theme === 'crag') sprinkle(T.RUBBLE, 10);
    if (theme === 'cold') sprinkle(T.STREAM, 6);
    if (theme === 'summit') sprinkle(T.RUBBLE, 6);
    if (theme === 'ice') {
      for (let y = room.y0; y <= room.y1; y += 1) {
        for (let x = room.x0; x <= room.x1; x += 1) {
          if (state.grid[y][x] === T.FLOOR && chance(0.4)) state.grid[y][x] = T.ICE;
        }
      }
    }
    if (theme === 'chasm') {
      const band = Math.floor((room.y0 + room.y1) / 2);
      for (let x = room.x0; x <= room.x1; x += 1) state.grid[band][x] = T.CHASM;
    }
  }

  function buildGrid() {
    state.grid = [];
    state.regionOf = [];
    for (let y = 0; y < ROWS; y += 1) {
      state.grid.push(new Array(COLS).fill(T.MOUNTAIN));
      state.regionOf.push(new Array(COLS).fill(-1));
    }
    for (let index = 0; index < 9; index += 1) {
      const b = regionBlock(index);
      for (let y = b.y0; y <= b.y1; y += 1) {
        for (let x = b.x0; x <= b.x1; x += 1) state.regionOf[y][x] = index;
      }
    }
    state.rooms = [];
    for (let index = 0; index < 9; index += 1) state.rooms.push(carveRoom(index));
    // Corridors between neighbouring regions.
    for (let index = 0; index < 9; index += 1) {
      const row = Math.floor(index / 3);
      const col = index % 3;
      if (col < 2) carveCorridor(state.rooms[index].cx, state.rooms[index].cy, state.rooms[index + 1].cx, state.rooms[index + 1].cy);
      if (row < 2) carveCorridor(state.rooms[index].cx, state.rooms[index].cy, state.rooms[index + 3].cx, state.rooms[index + 3].cy);
    }
    for (let index = 0; index < 9; index += 1) decorate(index, state.rooms[index]);
    // The Summit's north door is a chasm gap too, so the rope gates every way in.
    const summit = state.rooms[8];
    const gx = summit.cx;
    for (let y = summit.y0 - 2; y < summit.y0; y += 1) {
      if (state.grid[y][gx] === T.FLOOR) state.grid[y][gx] = T.CHASM;
    }
  }

  function freeTileIn(region) {
    const room = state.rooms[region];
    for (let tries = 0; tries < 200; tries += 1) {
      const x = int(room.x0, room.x1);
      const y = int(room.y0, room.y1);
      if (state.grid[y][x] === T.FLOOR && !foeAt(x, y) && !itemAt(x, y)) return { x, y };
    }
    return { x: room.cx, y: room.cy };
  }

  function foeAt(x, y) {
    return state.foes.find((f) => f.x === x && f.y === y) ?? null;
  }

  function itemAt(x, y) {
    return state.items.find((i) => i.x === x && i.y === y) ?? null;
  }

  function placeGear(id, region) {
    const spot = freeTileIn(region);
    state.items.push({ id, kind: 'gear', name: GEAR[id].name, glyph: GEAR[id].glyph, x: spot.x, y: spot.y, region });
  }

  function placeHerb(region) {
    const spot = freeTileIn(region);
    state.items.push({ id: 'herb', kind: 'herb', name: 'Mountain Herb', glyph: '%', x: spot.x, y: spot.y, region });
  }

  function spawnFoe(type, region) {
    const spot = freeTileIn(region);
    const def = FOES[type];
    state.foes.push({ type, name: def.name, glyph: def.glyph, hp: def.hp, maxHp: def.hp, dmg: def.dmg, x: spot.x, y: spot.y, home: region });
  }

  function buildQuest() {
    state.quest = pick(QUESTS);
    state.questTitle = QUEST_TITLE[state.quest];
    if (state.quest === 'relic') {
      const spot = freeTileIn(8);
      state.items.push({ id: 'relic', kind: 'relic', name: 'Sunken Relic', glyph: T.RELIC, x: spot.x, y: spot.y, region: 8 });
      state.clue = 'Clue: the Sunken Relic waits past the chasm, on the Summit (Region 9). Bring a Rope.';
    } else if (state.quest === 'curse') {
      const spot = freeTileIn(8);
      state.items.push({ id: 'shrine', kind: 'shrine', name: 'Cursed Shrine', glyph: T.SHRINE, x: spot.x, y: spot.y, region: 8 });
      for (const region of [2, 4, 6]) {
        const s = freeTileIn(region);
        state.items.push({ id: 'ward', kind: 'ward', name: 'Ward-Stone', glyph: 'o', x: s.x, y: s.y, region });
      }
      state.clue = 'Clue: three ward-stones break the curse — Old Mine (3), Stone Bridge (5), Cold Hollow (7). Then the shrine on the Summit (9).';
    } else {
      const spot = freeTileIn(8);
      state.foes.push({ type: 'beast', name: FOES.beast.name, glyph: FOES.beast.glyph, hp: FOES.beast.hp, maxHp: FOES.beast.hp, dmg: FOES.beast.dmg, x: spot.x, y: spot.y, home: 8 });
      state.clue = 'Clue: the White Beast fears the Silver Horn, hidden in the Howling Crag (Region 6). Sound it, then face it on the Summit (9).';
    }
  }

  function build(seedValue) {
    rng = makeRng(seedValue);
    state.seed = seedValue;
    state.foes = [];
    state.items = [];
    state.log = [];
    state.turns = 0;
    state.coldTurns = 0;
    state.questStage = 'seeking';
    state.changed = false;
    state.storm = false;
    state.over = false;
    state.won = false;
    state.outcome = '';
    state.encounter = null;
    state.foesSlain = 0;
    state.steps = 0;
    state.herbs = 0;
    state.wardStones = 0;
    state.gear = [];
    state.explored = new Set();
    buildGrid();
    const start = state.rooms[0];
    state.grid[start.cy][start.cx] = T.TRAILHEAD;
    state.player.x = start.cx;
    state.player.y = start.cy;
    state.player.hp = PLAYER_HP;
    buildQuest();
    placeGear('torch', 1);
    placeGear('crampons', 2);
    placeGear('pick', 3);
    placeGear('rope', 4);
    placeGear('cloak', 5);
    if (state.quest === 'beast') placeGear('horn', 5);
    for (const region of [0, 1, 3, 4, 6, 7]) placeHerb(region);
    spawnFoe('goat', 0);
    spawnFoe('wolf', 1);
    spawnFoe('crow', 2);
    spawnFoe('bat', 2);
    spawnFoe('wolf', 3);
    spawnFoe('crow', 4);
    spawnFoe('goat', 5);
    spawnFoe('wolf', 6);
    spawnFoe('bat', 7);
    if (state.quest !== 'beast') {
      spawnFoe('wolf', 8);
      spawnFoe('wolf', 8);
    }
    log(`Seed ${seedValue} — ${state.questTitle}.`);
    log(state.clue);
    log('You stand at the Trailhead. Find your way to the Summit.');
    visibleSet();
  }

  // Build the mountain for this seed right away, so reset() can rebuild it.
  build(seed);

  function regionAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return -1;
    return state.regionOf[y][x];
  }

  function tileAt(x, y) {
    if (x < 0 || y < 0 || x >= COLS || y >= ROWS) return T.MOUNTAIN;
    return state.grid[y][x];
  }

  function isPassable(x, y) {
    const tile = tileAt(x, y);
    if (tile === T.MOUNTAIN || tile === T.WALL || tile === T.RUBBLE || tile === T.TREE) return false;
    if (tile === T.CHASM && !state.gear.includes('rope')) return false;
    return true;
  }

  function viewRadius() {
    if (state.storm) return 8;
    if (regionAt(state.player.x, state.player.y) === 2 && !state.gear.includes('torch')) return 3;
    return 12;
  }

  function visibleSet() {
    const radius = viewRadius();
    const seen = new Set();
    const px = state.player.x;
    const py = state.player.y;
    for (let y = py - radius; y <= py + radius; y += 1) {
      for (let x = px - radius; x <= px + radius; x += 1) {
        if (x < 0 || y < 0 || x >= COLS || y >= ROWS) continue;
        const dx = x - px;
        const dy = y - py;
        if (dx * dx + dy * dy > radius * radius) continue;
        seen.add(key(x, y));
        state.explored.add(key(x, y));
      }
    }
    return seen;
  }

  function damagePlayer(amount, source) {
    state.player.hp -= amount;
    log(`${source} hits you for ${amount}. (${state.player.hp}/${state.player.maxHp} HP)`);
    if (state.player.hp <= 0) {
      state.player.hp = 0;
      state.over = true;
      state.outcome = `You died ${source === 'The cold' ? 'of the cold wind' : `to ${source}`} in Region ${regionAt(state.player.x, state.player.y) + 1}, ${REGIONS[regionAt(state.player.x, state.player.y)].name}, after ${state.turns} turns. The mountain keeps its secret.`;
      log('You have died. The run is over.');
      return EVENT_HIT | EVENT_OVER;
    }
    return EVENT_HIT;
  }

  function triggerChange() {
    state.changed = true;
    state.storm = true;
    // Rockfall: two corridor tiles become rubble, closing the old trail.
    const rubbleSpots = [];
    for (let tries = 0; tries < 400 && rubbleSpots.length < 2; tries += 1) {
      const x = int(1, COLS - 2);
      const y = int(1, ROWS - 2);
      if (state.grid[y][x] !== T.FLOOR) continue;
      if (Math.abs(x - state.player.x) + Math.abs(y - state.player.y) < 6) continue;
      if (rubbleSpots.some((s) => s.x === x && s.y === y)) continue;
      rubbleSpots.push({ x, y });
    }
    for (const s of rubbleSpots) state.grid[s.y][s.x] = T.RUBBLE;
    for (let n = 0; n < 3; n += 1) spawnFoe('wolf', int(0, 8));
    log('THE MOUNTAIN STIRS — rockfall blocks the old trail! The pass has changed.');
    log('A snowstorm closes in. Find your way back to the Trailhead (Region 1).');
  }

  function checkGoal() {
    const item = itemAt(state.player.x, state.player.y);
    if (item && item.kind === 'relic' && state.quest === 'relic') {
      state.items = state.items.filter((i) => i !== item);
      state.questStage = 'done';
      log('You lift the Sunken Relic! It is warm as a coal.');
      triggerChange();
      return EVENT_QUEST | EVENT_CHANGED;
    }
    if (item && item.kind === 'shrine' && state.quest === 'curse') {
      if (state.wardStones >= 3) {
        state.questStage = 'done';
        log('The ward-stones flare — the curse breaks like ice in spring!');
        triggerChange();
        return EVENT_QUEST | EVENT_CHANGED;
      }
      log(`The shrine hums. You hold ${state.wardStones}/3 ward-stones — it wants all three.`);
      return EVENT_NONE;
    }
    return EVENT_NONE;
  }

  function checkWin() {
    if (state.questStage === 'done' && tileAt(state.player.x, state.player.y) === T.TRAILHEAD) {
      state.won = true;
      state.over = true;
      const questWord = state.quest === 'relic' ? 'the Sunken Relic home' : state.quest === 'curse' ? 'the curse broken' : 'the beast driven out';
      state.outcome = `You made it back to the Trailhead with ${questWord} — ${state.turns} turns, ${state.foesSlain} foes slain, ${state.player.hp}/${state.player.maxHp} HP left. The mountain lets you go.`;
      log('You made it home. The run is won.');
      return EVENT_WIN;
    }
    return EVENT_NONE;
  }

  function enemyTurn() {
    let events = EVENT_NONE;
    for (const foe of [...state.foes]) {
      if (state.over) break;
      if (state.encounter) break;
      const dist = Math.abs(foe.x - state.player.x) + Math.abs(foe.y - state.player.y);
      if (dist === 1) {
        events |= damagePlayer(foe.dmg, foe.name);
        continue;
      }
      if (dist <= 7) {
        const dx = Math.sign(state.player.x - foe.x);
        const dy = Math.sign(state.player.y - foe.y);
        const options = [];
        if (dx !== 0) options.push([foe.x + dx, foe.y]);
        if (dy !== 0) options.push([foe.x, foe.y + dy]);
        if (dx !== 0) options.push([foe.x, foe.y + dy]);
        if (dy !== 0) options.push([foe.x + dx, foe.y]);
        for (const [nx, ny] of options) {
          // A foe haunts its own region and never wanders off after the player.
          if (regionAt(nx, ny) !== foe.home) continue;
          if (isPassable(nx, ny) && !foeAt(nx, ny) && !(nx === state.player.x && ny === state.player.y)) {
            foe.x = nx;
            foe.y = ny;
            break;
          }
        }
      } else if (chance(0.5)) {
        const dirs = [[1, 0], [-1, 0], [0, 1], [0, -1]];
        const [dx, dy] = pick(dirs);
        const nx = foe.x + dx;
        const ny = foe.y + dy;
        if (regionAt(nx, ny) !== foe.home) continue;
        if (isPassable(nx, ny) && !foeAt(nx, ny) && !(nx === state.player.x && ny === state.player.y)) {
          foe.x = nx;
          foe.y = ny;
        }
      }
    }
    // A foe that closed in opens an encounter: the next move is a choice.
    if (!state.over && !state.encounter) {
      const near = state.foes.find((f) => Math.abs(f.x - state.player.x) + Math.abs(f.y - state.player.y) === 1);
      if (near) {
        state.encounter = { foe: near, log: `${near.name} bars your way!` };
        log(state.encounter.log);
      }
    }
    return events;
  }

  function hazards() {
    let events = EVENT_NONE;
    if (state.over) return events;
    if (regionAt(state.player.x, state.player.y) === 6 && !state.gear.includes('cloak')) {
      state.coldTurns += 1;
      if (state.coldTurns % 5 === 0) {
        log('The cold wind bites through your coat. (-1 HP)');
        events |= damagePlayer(1, 'The cold');
      }
    }
    return events;
  }

  function pickUp() {
    const item = itemAt(state.player.x, state.player.y);
    if (!item) return EVENT_NONE;
    if (item.kind === 'gear') {
      state.gear.push(item.id);
      state.items = state.items.filter((i) => i !== item);
      log(`Picked up ${item.name} — now you can ${GEAR[item.id].verb}.`);
      return EVENT_PICKUP;
    }
    if (item.kind === 'herb') {
      state.herbs += 1;
      state.items = state.items.filter((i) => i !== item);
      log('Picked up a Mountain Herb. (H heals 6 in an encounter.)');
      return EVENT_PICKUP;
    }
    if (item.kind === 'ward') {
      state.wardStones += 1;
      state.items = state.items.filter((i) => i !== item);
      log(`Ward-stone ${state.wardStones}/3 — it hums against the curse.`);
      return EVENT_PICKUP;
    }
    return EVENT_NONE;
  }

  function step(dx, dy) {
    if (state.over) return EVENT_NONE;
    if (state.encounter) return EVENT_NONE;
    const nx = state.player.x + dx;
    const ny = state.player.y + dy;
    const tile = tileAt(nx, ny);
    if (tile === T.CHASM && !state.gear.includes('rope')) {
      log('The chasm yawns below — you need a Rope to cross.');
      return EVENT_NONE;
    }
    if (!isPassable(nx, ny)) {
      log(tile === T.TREE ? 'A pine blocks the way.' : 'The mountain does not yield.');
      return EVENT_NONE;
    }
    const foe = foeAt(nx, ny);
    if (foe) {
      state.encounter = { foe, log: `${foe.name} bars your way!` };
      log(state.encounter.log);
      return EVENT_NONE;
    }
    state.player.x = nx;
    state.player.y = ny;
    state.turns += 1;
    state.steps += 1;
    visibleSet();
    let events = EVENT_NONE;
    if (tile === T.ICE && !state.gear.includes('crampons')) {
      log('You slip on the ice! (-1 HP)');
      events |= damagePlayer(1, 'The ice');
      if (state.over) return events;
    }
    events |= pickUp();
    events |= checkGoal();
    if (state.over) return events;
    events |= checkWin();
    if (state.over) return events;
    events |= enemyTurn();
    if (state.over) return events;
    events |= hazards();
    return events;
  }

  function actEncounter(choice) {
    if (!state.encounter || state.over) return EVENT_NONE;
    const events = resolveEncounter(state, choice, {
      damagePlayer,
      foeAt,
      isPassable,
      tileAt,
      log,
      triggerChange,
    });
    visibleSet();
    if (state.over) return events | EVENT_OVER;
    if (!state.encounter) {
      // The exchange is over: the rest of the pass takes its turn.
      let more = enemyTurn();
      if (!state.over) more |= hazards();
      return events | more;
    }
    return events;
  }

  function reset(seedValue) {
    build(seedValue === undefined ? state.seed : seedValue);
  }

  return {
    state,
    build,
    reset,
    step,
    actEncounter,
    regionAt,
    tileAt,
    isPassable,
    foeAt,
    itemAt,
    visibleSet,
    viewRadius,
    damagePlayer,
    log,
    key,
  };
}
