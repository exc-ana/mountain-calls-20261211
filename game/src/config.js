// When the Mountain Calls — configuration: the map grid, the canvas, the screen
// names, and every tunable number of the climb. One file, no logic.
export const COLS = 76;
export const ROWS = 34;
export const CELL_W = 13;
export const CELL_H = 20;
export const MAP_X = 6;
export const MAP_Y = 52;
export const PANEL_X = 1004;
export const CANVAS_W = 1280;
export const CANVAS_H = 800;
export const FONT = '16px "DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace';
export const BIG_FONT = 'bold 30px "DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace';
export const SMALL_FONT = '13px "DejaVu Sans Mono", "Liberation Mono", Menlo, Consolas, monospace';
export const BEST_KEY = 'mountain-calls-best';

// Screens the game moves between.
export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

// The nine regions of the pass, in order, with their names and themes.
export const REGIONS = [
  { name: 'Trailhead', theme: 'meadow' },
  { name: 'Pinewood', theme: 'pines' },
  { name: 'Old Mine', theme: 'dark' },
  { name: 'Frozen Lake', theme: 'ice' },
  { name: 'Stone Bridge', theme: 'bridge' },
  { name: 'Howling Crag', theme: 'crag' },
  { name: 'Cold Hollow', theme: 'cold' },
  { name: 'The Chasm', theme: 'chasm' },
  { name: 'The Summit', theme: 'summit' },
];

// Terrain glyphs.
export const T = {
  MOUNTAIN: '^',
  FLOOR: '.',
  TREE: 'T',
  STREAM: '~',
  ICE: '~',
  CHASM: '=',
  RUBBLE: '#',
  WALL: '#',
  TRAILHEAD: '⌂',
  SHRINE: '∩',
  RELIC: '♦',
  BEAST: 'B',
};

// Gear: what it is, where it is found, what danger it gates.
export const GEAR = {
  torch: { name: 'Torch', glyph: '!', verb: 'see in the dark' },
  crampons: { name: 'Crampons', glyph: '!', verb: 'walk the ice' },
  rope: { name: 'Rope', glyph: '!', verb: 'cross the chasm' },
  cloak: { name: 'Warm Cloak', glyph: '!', verb: 'bear the cold wind' },
  pick: { name: 'Iron Pick', glyph: '!', verb: 'strike harder (+2 damage)' },
  horn: { name: 'Silver Horn', glyph: '!', verb: 'drive out the beast' },
};

// Foes of the pass: glyph, name, health, damage, home regions.
export const FOES = {
  goat: { glyph: 'g', name: 'Mountain Goat', hp: 4, dmg: 1, regions: [0, 5] },
  crow: { glyph: 'c', name: 'Rock Crow', hp: 3, dmg: 1, regions: [2, 4] },
  wolf: { glyph: 'w', name: 'Snow Wolf', hp: 6, dmg: 2, regions: [1, 3, 6] },
  bat: { glyph: 'b', name: 'Cave Bat', hp: 3, dmg: 1, regions: [2, 7] },
  beast: { glyph: 'B', name: 'The White Beast', hp: 14, dmg: 3, regions: [8] },
};

export const PLAYER_HP = 20;
export const PLAYER_DMG = 3;
export const HERB_HEAL = 6;

// Event flags a world step returns.
export const EVENT_NONE = 0;
export const EVENT_HIT = 1;
export const EVENT_OVER = 2;
export const EVENT_WIN = 4;
export const EVENT_PICKUP = 8;
export const EVENT_QUEST = 16;
export const EVENT_CHANGED = 32;
