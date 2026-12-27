// v81: the world map as a real piece of the game's world: one wide terrain with little huts, woods, hills, rivers and the sea, drawn by the same engine as the battles.
// What stands where is written here, one table for each act, in the units of the map (100 across, 62.5 down: "map" in the region files, y x 0.625). ui.js draws the roads, missions and names over it.
// The camera looks straight north and has no perspective, so a spot of the map is always at the same place in the picture: MAP.cam says how to put the two over each other.
//   ground  [what, x, y, rx, ry]: a patch of land (colours: LAND); a later one lies over an earlier one     hills   [x, y, r, height, kind]: kind snow, rock, tan, black, hot, ice, volt, mesa (flat top)
//   sea     a line, and on which side the water is        rivers, pools, pits                 props   [model, x, y, size, turn (degrees, 0 = its front looks east)]
//   scatter [models, x, y, rx, ry, how many, size, ring]: strewn over a patch ("ring": along its border only)      smoke   [x, y, height, colour, how big]
import { hexToRgb } from './gl/math.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const TILT = 0.96, S = 1.3, CX = 46.5, CY = 31.25, SZ = S / Math.sin(TILT); // metres for one unit; the way north is stretched by what the slanting view takes away
export const MAP = {
  tilt: TILT, x: (mx) => (mx - CX) * S, z: (my) => (my - CY) * SZ,
  /** The camera for a view of the map (V: x, y, w in units) that fills the box (left, top, width) of a window of w x h pixels. */
  cam(V, box, w, h) { const k = box.width / V.w; return { x: (V.x + (w / 2 - box.left) / k - CX) * S, z: (V.y + (h / 2 - box.top) / k - CY) * SZ, zoom: (h * S) / (2 * k), tilt: TILT }; },
  /** How far up (in units) a spot h metres high is drawn. */
  lift: (h) => (h * Math.cos(TILT)) / S,
};
const LAND = {
  meadow: ['#6d8f43', '#7f9f4e'], forest: ['#4f7a38', '#5c8a41'], deep: ['#2f5a2e', '#3a6735'], shrine: ['#4f8f62', '#63a274'], plain: ['#a8a154', '#b8ae62'], hill: ['#b08a4e', '#c09a5c'], rock: ['#8b8068', '#9b8f75'], dark: ['#4a4456', '#565064'], void: ['#38276a', '#4d3690'],
  sand: ['#d9bb78', '#e6cb8a'], marsh: ['#5a6a3e', '#69784a'], crag: ['#77727a', '#8a848a'], ruin: ['#8f8a68', '#a29b78'], black: ['#3b3438', '#4a4146'], snow: ['#e2eaf1', '#f3f8fb'],
  waste: ['#7d7458', '#8c8264'], ember: ['#6a4436', '#7c4c38'], frost: ['#c2d6e2', '#dcebf2'], storm: ['#565072', '#645d84'], shore: ['#c9b27c', '#d8c48e'],
};
const PINE = ['grove_pine', 'grove_pine2', 'tree_pine', 'tree_pine_tall', 'tree_pine_wide'], OAK = ['grove_oak', 'grove_mixed', 'grove_birch', 'tree_oak', 'tree_oak_round', 'tree_birch'], TUFT = ['bush_round', 'bush', 'grass_long', 'flowers_yellow', 'flowers_white'];
const ring = (model, cx, cy, r, n, k, a0, a1, turn = 0) => Array.from({ length: n }, (_, i) => { const a = ((a0 + ((a1 - a0) * i) / Math.max(1, n - 1)) * Math.PI) / 180; return [model, cx + Math.cos(a) * r, cy + Math.sin(a) * r, k, (a * 180) / Math.PI + turn]; });
/** A small fortress: four towers and walls between them, the gate to the south. */
const fort = (x, y, k, a, b, wall = 'citadel_wall', tower = 'citadel_tower', gate = 'citadel_gate') => { const out = [], st = 2 * k / S; // (a piece of wall is 2 m long)
  for (const s of [-1, 1]) { for (let v = -b + st; v < b - st / 2; v += st) out.push([wall, x + s * a, y + v, k, 0]); for (let u = -a + st; u < a - st / 2; u += st) { out.push([wall, x + u, y - b, k, 90]); if (!gate || Math.abs(u) > 4.6 * k / S) out.push([wall, x + u, y + b, k, 90]); } for (const q of [-1, 1]) out.push([tower, x + s * a, y + q * b, k * 1.05, 0]); }
  if (gate) out.push([gate, x, y + b, k * 0.92, 90]); return out; };

const ACT1 = {
  light: { sky: '#d6e8f6', bounce: '#6b6a44', sun: '#fff0cc', sunDir: [-0.55, 0.8, 0.42], ambient: 0.62, sunStrength: 0.8 }, base: 'meadow', water: ['#2f6f95', '#3f89ad', '#79bfc4'],
  sea: { line: [[64, 140], [65, 70], [70, 62.4], [74, 58.4], [78, 56], [82.6, 55], [87.4, 52.4], [88.6, 47.6], [87.6, 42], [89.4, 35.4], [93.4, 31], [96.4, 26], [96.6, 19], [95.8, 13], [97, 6], [101, -2], [112, -70]], side: 1 },
  ground: [['rock', -8, 61, 56, 15], ['forest', 14, 31.5, 22, 16.5], ['deep', 22, 26.5, 10, 9], ['shrine', 3, 16.4, 11.5, 6], ['hill', 27, 3, 13, 8.6], ['plain', 34, 38.6, 9.6, 7], ['snow', 55.5, 6, 17, 19], ['sand', 55, 37, 12.6, 9.8], ['marsh', 56, 57, 13.4, 11.5], ['crag', 76, 35, 11.6, 9.2], ['ruin', 75, 18, 11, 8.8], ['black', 89, 4, 11, 14], ['dark', 7, 53.6, 21, 4.6], ['void', 31.8, 57.4, 7.6, 5]],
  hills: [[20.4, 13, 3.2, 5.2, 'rock'], [24, 11.6, 4, 7.4, 'snow'], [28.4, 12.4, 3.6, 6.4, 'rock'], [32.6, 13.6, 3, 5, 'rock'], [36, 15.4, 2.4, 3.6, 'rock'], [17.4, 2, 2.6, 2.6, 'tan'], [33.6, 1.4, 3.2, 3.4, 'tan'], [36.6, 6, 2.6, 2.6, 'tan'], [25, -2.6, 4, 3.6, 'tan'], [47, 2, 5, 9, 'snow'], [52.6, -1.6, 5.4, 11, 'snow'], [64.6, 2, 5.4, 10, 'snow'], [45, 11, 4, 6.4, 'snow'], [50, 9, 4, 7, 'snow'], [66.4, 11, 4, 7, 'snow'], [58.6, 4, 4, 7.4, 'snow'], [48.4, 18.4, 3, 4.6, 'snow'], [66, 19.6, 2.8, 4.4, 'snow'], [69, 5.4, 4, 5.4, 'rock'],
    [46.4, 27.6, 4.8, 4.4, 'mesa'], [40, 29.4, 2.4, 2.4, 'mesa'], [68, 31.4, 2.4, 5, 'rock'], [82, 32, 3.4, 7, 'rock'], [80.6, 39.6, 3, 6, 'rock'], [69.6, 39, 2.6, 4.4, 'rock'], [83.6, 5.4, 3.4, 5.4, 'black'], [94.4, 1.4, 4, 7.4, 'black'], [88.6, -3, 5.4, 9, 'black'], [80, 0, 4, 6, 'black'], [6, 36.4, 3.6, 4, 'rock'], [2.4, 46.4, 3.4, 2.6, 'rock'], [24.6, 48, 2.6, 2.2, 'rock'], [51, 31.4, 3, 1, 'dune'], [61.6, 32.4, 3.4, 1.1, 'dune'], [48.6, 40.4, 3, 1, 'dune'], [62.6, 41, 3, 1.1, 'dune'], [55.4, 43, 3, 0.9, 'dune']],
  rivers: [[[-90, 37], [-30, 36.4], [-8, 35.2], [0, 33.6], [6, 34], [10, 31.4], [14, 29.4], [19, 29.6], [24, 30.2], [28, 27.4], [33.5, 24.7], [38, 22.6], [42, 23.2], [45, 21.4], [47.4, 15]]],
  pools: [[47, 50, 2.6, 1.3], [63.6, 49.4, 2.3, 1.2], [50.6, 56.4, 3, 1.5], [63, 57, 2.6, 1.4], [46.6, 61.4, 2.4, 1.2], [57, 61.6, 2.8, 1.3]],
  pits: [[-14, 53.8, 12, 2.2, 3.4], [-1, 53.6, 5, 2.4, 3.4], [5, 53.2, 6, 2.6, 3.4], [12, 53.2, 6, 2.5, 3.4], [19, 53.8, 5, 2.4, 3.2], [31.8, 57.2, 5.4, 3.5, 2.2]],
  props: [
    // Haven: a few huts, the mill, the well
    ['house_thatch', 1.6, 3.6, 0.72, 60], ['house_brick_cottage', 7.4, 3.4, 0.7, 120], ['house_thatch', 0.6, 7, 0.66, 20], ['house_brick', 8.2, 6.4, 0.62, 170], ['house_thatch', 4.4, 1.6, 0.66, 90], ['town_well', 2.6, 5.4, 0.7, 0], ['town_windmill', -2.6, 4.2, 0.72, 50], ['tree_oak', 6, 7.6, 0.8, 0], ['town_garden', 2.4, 8.2, 0.6, 0], ['crops_wheat', -1.6, 7.2, 0.8, 0], ['crops_corn', -2.8, 7.4, 0.8, 0], ['hay_bale', -0.6, 5.2, 0.8, 30], ['town_flowers', 5.6, 4.6, 0.8, 0],
    // the village under attack
    ['house_thatch', 14.6, 6.4, 0.6, 200], ['house_thatch', 11.8, 5.4, 0.55, 80], ['watchtower', 15, 9, 0.62, 0], ...ring('palisade', 12.5, 7.8, 3.4, 7, 0.62, -20, 100, 90), ['spike_barrier', 10, 9.4, 0.7, 40],
    // the bandits: tents in a palisade
    ['war_camp', 23.2, 4.4, 0.62, 20], ['tent', 28.6, 4, 0.85, 200], ['tent', 27.6, 2.2, 0.85, 110], ['tent', 24.6, 1.8, 0.8, 70], ['campfire_camp', 26.4, 3, 0.8, 0], ['loot_pile', 25, 3.2, 0.7, 0], ...ring('palisade', 26, 4.4, 4.5, 13, 0.72, 150, 390, 90), ['watchtower_ruin', 30.6, 5.8, 0.6, 0], ['skull_pike', 24.4, 7, 0.9, 0], ['skull_pike', 27.8, 7, 0.9, 0],
    // the Den, the caves, the shrine
    ['cave_mouth', 24, 13.8, 0.66, 90], ['bone_pile', 22.6, 17.2, 0.8, 0], ['skull_pike', 25.8, 15, 0.8, 0], ['cave_mouth', 6, 37.6, 0.62, 90], ['mushroom_giant', 8, 40.2, 0.6, 0], ['mushrooms_red', 4, 40.6, 1, 0],
    ['forest_shrine', 5.6, 12.2, 0.62, 90], ['tree_blossom', 8.2, 13, 0.8, 0], ['tree_blossom', 3, 13.4, 0.75, 0], ...ring('standing_stone', 5.6, 14.6, 2.9, 5, 0.6, 20, 160),
    // the bridge with two towers
    ['stone_bridge', 33.5, 24.75, 0.26, 24], ['bridge_tower_n', 31.9, 22.6, 0.42, 20], ['bridge_tower_s', 35.2, 27, 0.42, 20],
    // the cliff, the valley, the void
    ...ring('rock_tall', 19, 60, 14.2, 9, 0.62, 246, 294), ['anchor', 9.8, 50.9, 0.01, 0], ['gravestones', 7, 53.8, 0.7, 0], ['giant_ribs', 12.6, 54.2, 0.62, 30], ['tree_dead', 4.4, 52.8, 0.8, 0], ['tree_dead', 15.6, 53, 0.85, 0], ['bones', 11.4, 51.6, 0.8, 0], ['gate_valley', 21, 53.6, 0.5, 180],
    ['gate_void', 31.8, 55, 0.7, 90], ['void_crystal', 28, 56, 0.8, 0], ['void_crystal', 35.6, 56.2, 0.9, 40], ['void_pillar', 29.4, 59.4, 0.6, 0], ['void_pillar', 34.6, 59.2, 0.7, 60], ['void_shards', 36.8, 58, 0.9, 0], ['crystal_violet', 27, 58.2, 0.9, 0],
    // the dunes
    ['sand_obelisk', 53, 35.4, 0.72, 0], ['sand_obelisk', 59, 35.2, 0.66, 0], ['sand_statue', 56, 34, 0.62, 90], ['giant_ribs', 60.6, 38.8, 0.62, 160], ['wagon_wreck', 51.6, 38.8, 0.6, 30],
    // the marsh
    ['marsh_hut', 59.8, 50.2, 0.66, 200], ['marsh_hut', 54.6, 50, 0.5, 300], ['reeds', 48.4, 52, 1, 0], ['reeds', 61.6, 50.2, 1, 0], ['cattails', 52.6, 57.6, 1, 0], ['lily_pads', 50.6, 56.4, 0.8, 0], ['lily_pads', 63, 57, 0.8, 0], ['glow_mushroom', 55.4, 54.6, 0.9, 0],
    // the shore
    ['lighthouse', 79.4, 51.4, 0.72, 0], ['gate_wreck', 85, 48.6, 0.6, 200], ['ship_boat', 74.4, 53.2, 0.7, 40], ['driftwood', 78, 54.4, 0.8, 0], ['house_slate', 71.4, 48.4, 0.55, 300], ['ship_crates', 73, 51.4, 0.6, 0],
    // the crags, the pass
    ['rock_spire', 72, 32.6, 0.9, 0], ['rock_spire', 77.6, 31.8, 1.1, 60], ['rock_spire', 71.4, 36.4, 0.8, 30], ['rock_spire', 78.4, 36.2, 0.95, 0], ['storm_crystal', 76.6, 32.6, 0.8, 0], ['storm_crystal', 71.4, 34.6, 0.6, 0], ['gate_crag', 74.5, 31.4, 0.5, 90],
    ['gate_ice', 57.5, 13.6, 0.6, 90], ['ice_spikes', 54.4, 15.4, 0.8, 0], ['ice_spikes', 60.8, 16.4, 0.8, 0], ['snowman', 59.6, 18, 0.8, 90], ['snow_drift', 54.6, 18.2, 1, 0], ['house_thatch', 61.6, 20, 0.5, 200],
    // the ruins
    ['ruin_house', 71.4, 16.4, 0.68, 40], ['ruin_house', 77.8, 16, 0.72, 200], ['ruin_house', 71.4, 20.8, 0.62, 300], ['ruin_house', 78.6, 20.6, 0.66, 100], ['ruin_wall_tall', 74.5, 14.4, 0.6, 90], ['ruin_wall_tall', 80.6, 18, 0.55, 0], ['statue_broken', 76.6, 18.4, 0.62, 90], ['ruin_pillar', 72.6, 18.8, 0.7, 0], ['ruin_pillar', 74.6, 21.4, 0.7, 0], ['rubble', 69.4, 18.6, 0.9, 0], ['fountain', 74.4, 16.4, 0.5, 0],
    // the Black Citadel
    ...fort(88, 4.6, 0.56, 3.6, 2.7), ['king_throne', 88, 3.4, 0.62, 90], ['citadel_tower', 88, 2.7, 0.78, 0], ['citadel_watchtower', 86.2, 4.6, 0.46, 0], ['citadel_watchtower', 89.8, 4.6, 0.46, 0], ['black_brazier', 86.4, 8.6, 0.9, 0], ['black_brazier', 89.6, 8.6, 0.9, 0], ['black_banner', 85.4, 8.3, 0.8, 90], ['black_banner', 90.6, 8.3, 0.8, 90],
  ],
  scatter: [
    [PINE, 14, 31.5, 21, 15.6, 60, [0.62, 0.85], 0.16], [OAK, 13, 32, 18, 13, 60, [0.6, 0.85]], [PINE, 22, 26.5, 9.6, 8.6, 46, [0.72, 0.95]], [['tree_pine_bent', 'tree_dead', 'mushrooms_brown'], 22, 27, 8, 7, 14, [0.7, 0.9]], [['tree_blossom', 'grove_birch', 'tree_birch', 'fern'], 3, 16.4, 11, 5.6, 26, [0.55, 0.8], 0.3],
    [OAK, 8, 5, 24, 9, 12, [0.6, 0.8]], [TUFT, 6, 6, 18, 9, 40, [0.8, 1.1]], [['rock_tan_slabs', 'rock_tan_split', 'bush_dry', 'rock_tan_outcrop', 'grass_dry'], 27, 3, 13, 8, 30, [0.6, 0.9]], [['rock_outcrop', 'rock_slabs', 'rock_split', 'boulder', 'grass_dry', 'bush'], 34, 38.6, 9.4, 6.8, 34, [0.5, 0.85]],
    [['tree_snow', 'tree_snow_tall', 'rock_snow_outcrop', 'rock_snow_slabs', 'tree_snow'], 55.5, 8, 15.6, 16, 56, [0.6, 0.85]], [['cactus', 'cactus_round', 'cactus_flat', 'sandstone', 'grass_dry', 'rock_tan_slabs'], 55, 37, 12, 9, 40, [0.7, 1]], [['tree_swamp', 'tree_swamp', 'reeds', 'fern', 'rock_mossy', 'log_fallen'], 56, 56, 13, 10.6, 60, [0.6, 0.85]],
    [['rock_dark_tall', 'rock_dark_split', 'rock_spire', 'rock_dark_slabs', 'grass_gray'], 76, 35, 11.4, 9, 40, [0.5, 0.85]], [['ruin_wall_low', 'rubble', 'ruin_pillar', 'tree_dead', 'bush_dry', 'ruin_wall_tall'], 75, 18.4, 10.6, 8.2, 34, [0.5, 0.7]], [['rock_dark_tall', 'tree_dead', 'rock_dark_split', 'skull_pike'], 88, 6, 10, 11, 30, [0.55, 0.8]],
    [['rock_outcrop', 'rock_tall', 'grass_dry', 'bush_dry', 'tree_pine_young', 'rock_mossy'], 8, 60, 34, 12, 46, [0.55, 0.85]], [['tree_dead', 'rock_dark_slabs', 'rock_dark_split', 'bones'], 6, 53.6, 17, 2.4, 16, [0.5, 0.75]], [['void_shards', 'crystal_cluster', 'rock_void_split', 'rock_void_tall'], 31.8, 57.4, 7.6, 5, 18, [0.55, 0.8], 0.4],
    [['palm_tree', 'palm_tree', 'grass_long', 'beach_rock'], 77, 49.6, 11, 6.4, 24, [0.6, 0.8]], [OAK, 41, 34, 5, 12, 12, [0.6, 0.8]], [OAK, 70, 26.4, 9, 2.4, 12, [0.55, 0.75]], [PINE, 41.4, 17, 4, 8, 14, [0.6, 0.8]], [OAK, 70, 45, 8, 3, 12, [0.55, 0.8]], [TUFT, 46, 32, 46, 30, 90, [0.8, 1.1]], [PINE, 40, 52, 4, 8, 10, [0.6, 0.8]],
  ],
  smoke: [[1.4, 3.2, 2.7, '#ece6da', 0.42], [7.7, 3, 2.4, '#ece6da', 0.4], [4.2, 1.2, 2.5, '#ece6da', 0.4], [8.6, 5.8, 3.2, '#ece6da', 0.44], [61.8, 19.6, 1.9, '#f4f2ee', 0.36], [71.2, 48, 2.2, '#e4ded4', 0.36], [26.4, 3, 0.6, '#d8d0c4', 0.5], [86.2, 2.4, 5.4, '#2c262c', 1.3], [90.4, 1.8, 5, '#2c262c', 1.4], [94.4, 1, 7.4, '#3a2c2c', 1.8], [12, 5.2, 2.2, '#5a524c', 0.8]], fire: [[86.4, 8.6, 1.1], [89.6, 8.6, 1.1], [26.4, 3, 0.2]], glow: [[31.8, 57, '#a884ff'], [5.6, 12.6, '#8affc8'], [76.6, 32.6, '#cfe0ff']],
};
const ACT2 = {
  light: { sky: '#aebccc', bounce: '#5a5248', sun: '#ffe2bc', sunDir: [-0.5, 0.78, 0.46], ambient: 0.6, sunStrength: 0.66 }, base: 'waste', water: ['#14293a', '#1f4256', '#4f7f8c'],
  sea: { line: [[-90, 24], [-20, 25.4], [-8, 20.8], [0, 18.6], [9, 20.6], [16, 22.6], [24, 20.2], [33, 17.6], [40, 20.6], [46, 23], [51, 21.4], [57.6, 18.8], [62, 21.4], [66.6, 24.4], [73, 26], [81, 23.6], [88, 21.4], [97, 23.6], [210, 25]], side: -1 },
  ground: [['ember', 14, 46, 21, 16], ['frost', 50, 48, 17.6, 15], ['storm', 84, 45, 20, 16], ['ember', 8, 62, 24, 10], ['frost', 51, 62, 17, 9], ['storm', 88, 62, 22, 10]],
  hills: [[14.6, 39, 6, 9.4, 'hot'], [4, 38, 3.4, 5, 'hot'], [30, 37, 3, 4.6, 'hot'], [1.6, 50, 4, 6, 'hot'], [31, 51, 3, 4.6, 'hot'], [41, 39, 4, 7, 'ice'], [59, 38.6, 4.6, 8.4, 'ice'], [37.6, 50.6, 3.4, 5.4, 'ice'], [62, 51.6, 4, 7, 'ice'], [47, 35.6, 3, 4.6, 'ice'], [72.6, 39.4, 4, 7, 'volt'], [92.4, 37.6, 4.6, 8.4, 'volt'], [75.6, 53, 3.6, 5.6, 'volt'], [96, 50.6, 4, 7, 'volt'], [66, 32, 2.6, 2.6, 'rock'], [36, 27.4, 3, 3, 'rock'], [8, 28.4, 3, 2.8, 'rock']],
  rivers: [], pools: [], pits: [], lava: [[[14.6, 40.4], [16, 43], [13, 46.4], [9.6, 49], [11, 54], [8, 60], [9, 72]], [[15.4, 40.4], [20, 43], [21.6, 47.6], [27, 51], [28, 58], [25, 72]]],
  props: [
    ...fort(24.6, 44.6, 0.56, 3.5, 2.5), ['citadel_tower', 24.6, 43.4, 0.8, 0], ['black_brazier', 23, 48.2, 0.9, 0], ['black_brazier', 26.2, 48.2, 0.9, 0], ['gate_rift_fire', 20.4, 49, 0.6, 120],
    ...fort(50, 46, 0.56, 3.5, 2.5, 'ruin_wall_tall', 'bridge_tower_n', null), ['bridge_tower_n', 50, 45, 0.62, 0], ['ice_spikes', 45.6, 48.6, 1, 0], ['ice_spikes', 54.6, 48.4, 1.1, 0], ['ice_spikes', 48, 43, 1, 0], ['ice_block', 52.6, 49.4, 0.8, 0], ['gate_rift_ice', 45, 52, 0.6, 60], ['king_statue', 50, 49.6, 0.5, 90],
    ...fort(83, 43.6, 0.56, 3.5, 2.5), ['citadel_tower', 83, 42.4, 0.84, 0], ['storm_crystal', 79, 47, 0.9, 0], ['storm_crystal', 87.4, 46.6, 0.9, 0], ['storm_crystal', 83, 41, 0.8, 0], ['gate_rift_volt', 78.6, 49.4, 0.6, 100],
    // the harbour of the Landing, the ship, the thing in the deep
    ['landing_pier', 56, 17.8, 0.72, 270], ['landing_jetty', 54, 18.4, 0.6, 270], ['house_slate', 52, 22.8, 0.6, 60], ['house_slate', 60.4, 22.2, 0.6, 120], ['house_slate', 53.6, 25, 0.55, 80], ['ruin_house', 58.8, 25, 0.6, 90], ['watchtower_ruin', 50, 25, 0.62, 0], ['kingdom_wall', 60.6, 25.6, 0.7, 60], ['kingdom_wall', 49.4, 23, 0.7, 20], ['ship_crates', 57.6, 19.6, 0.6, 0], ['kingdom_banners', 56, 25.4, 0.6, 90], ['lighthouse', 48, 21.2, 0.6, 0],
    ['ghost_ship', 81.4, 7.4, 1.05, 180, -0.1], ['kraken_head', 71.6, 6.4, 0.3, 20, 0.3], ['gate_longboat', 86.8, 10.6, 0.5, 200, 0], ['gate_wreck', 34, 12, 0.7, 40, -0.4], ['gate_wreck', 13, 16.4, 0.6, 160, -0.4], ['ghost_ship', 22, 5, 0.8, 20, -0.7],
  ],
  scatter: [[['tree_dead', 'grove_dead', 'tree_dead_pale', 'rock_dark_slabs', 'bush_dry'], 46, 40, 54, 26, 110, [0.6, 0.85]], [['rock_dark_tall', 'rock_dark_split', 'tree_dead', 'skull_pike', 'bone_pile'], 14, 48, 20, 15, 46, [0.55, 0.85]], [['tree_snow', 'rock_snow_outcrop', 'rock_snow_tall', 'ice_spikes', 'snow_drift', 'tree_snow_tall'], 50, 49, 17, 14, 54, [0.55, 0.85]], [['storm_crystal', 'rock_dark_tall', 'tree_dead', 'rock_spire', 'rock_dark_split'], 84, 47, 19, 15, 50, [0.5, 0.8]], [['grave_cross', 'gravestones', 'banner_torn', 'sword_ground', 'spear_ground', 'fence_broken', 'cart_broken'], 48, 30, 40, 5, 34, [0.7, 0.9]]],
  smoke: [[14.6, 39, 9.6, '#4a3a36', 2.2], [4, 38, 5, '#4a3a36', 1.3], [24.6, 43, 5.6, '#2e2628', 1.4], [59, 25, 1.6, '#5c5650', 0.9], [83, 42, 6, '#3a3550', 1.4], [52, 22.8, 2, '#6a645c', 0.6]], fire: [[23, 48.2, 1.1], [26.2, 48.2, 1.1], [14.6, 39, 9]], glow: [[83, 41, '#b9a4ff'], [79, 47, '#b9a4ff'], [87.4, 46.6, '#b9a4ff'], [50, 46, '#d8f2ff']], bolts: [[80, 38], [90, 40], [84, 47], [94, 46], [76, 45]],
};

const dSeg = (x, y, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = clamp(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1), 0, 1), ex = a[0] + dx * t - x, ey = a[1] + dy * t - y; return [Math.hypot(ex, ey), dx * (y - a[1]) - dy * (x - a[0])]; };
const dLine = (x, y, L) => { let d = 1e9, s = 0; for (let i = 1; i < L.length; i++) { const q = dSeg(x, y, L[i - 1], L[i]); if (q[0] < d - 1e-6) { d = q[0]; s = q[1]; } } return [d, s]; };
function dice(seed) { let s = seed; return () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; }

/** The shape of one act: heights, colours and props (made once and kept). nodes: [[x, y], ...] of the missions, roads: [[x0, y0, x1, y1], ...]; noise and hash from render.js. */
function survey(act, nodes, roads, noise, models) {
  const A = act === 2 ? ACT2 : ACT1, R = dice(act === 2 ? 7331 : 4711), land = Object.fromEntries(Object.entries(LAND).map(([k, v]) => [k, v.map(hexToRgb)]));
  const dNode = (x, y) => { let d = 99; for (const n of nodes) d = Math.min(d, Math.hypot(n[0] - x, n[1] - y)); return d; }, dRoad = (x, y) => { let d = 99; for (const r of roads) d = Math.min(d, dSeg(x, y, [r[0], r[1]], [r[2], r[3]])[0]); return d; };
  const seaAt = (x, y) => { const [d, s] = dLine(x, y, A.sea.line); return (s * A.sea.side > 0 ? 1 : -1) * d + (noise(x * 0.5 + 40, y * 0.5) - 0.5) * 1.1; }; // > 0: water
  const riverAt = (x, y) => { let d = 99; for (const L of A.rivers) d = Math.min(d, dLine(x, y, L)[0]); return d; }, lavaAt = (x, y) => { let d = 99; for (const L of A.lava || []) d = Math.min(d, dLine(x, y, L)[0]); return d; };
  const oval = (q, x, y) => Math.hypot((x - q[0]) / q[2], (y - q[1]) / q[3]);
  /** Height in metres, and what the hill is made of. */
  const height = (x, y) => {
    let h = (noise(x * 0.35 + 3, y * 0.35) - 0.5) * 0.5, kind = null, k = 0; const calm = smooth(1.5, 3.4, dNode(x, y)) * smooth(0.5, 1.7, dRoad(x, y));
    for (const [hx, hy, r, H, t] of A.hills) {
      const d = Math.hypot(hx - x, hy - y) / r; if (d > 1.25) continue; const e = d + (noise(x * 0.9 + hx, y * 0.9 + hy) - 0.5) * (t === 'dune' ? 0.2 : 0.42); let u = clamp(1 - e, 0, 1); if (!u) continue;
      u = t === 'mesa' ? smooth(0.12, 0.42, u) : t === 'dune' || t === 'tan' ? smooth(0, 1, u) : u ** 1.12 * (0.82 + 0.36 * noise(x * 1.5 + 7, y * 1.5 + hx)); if (t === 'hot' && d < 0.16) u -= (0.16 - d) * 1.7;
      const q = H * u * calm * (t === 'mesa' || t === 'dune' || t === 'tan' ? 1 : 1.25); if (q > h) { h = q; kind = t; k = u; }
    }
    for (const q of A.pits) { const d = oval(q, x, y) + (noise(x * 0.8, y * 0.8 + 9) - 0.5) * 0.3; if (d < 1.2) h = Math.min(h, -q[4] * smooth(1.08, 0.82, d)); }
    const s = seaAt(x, y); if (s > -3) { h *= smooth(0.2, -3, s); if (s > -0.6) h = Math.min(h, -0.05 - smooth(-0.6, 3.6, s) * 2); }
    const rv = riverAt(x, y); if (rv < 1.5) h = Math.min(h, h * smooth(0.6, 1.5, rv) - 0.8 * smooth(1.05, 0.3, rv)); for (const q of A.pools) { const d = oval(q, x, y) + (noise(x * 0.7 + 5, y * 0.7) - 0.5) * 0.35; if (d < 1.3) h = Math.min(h, h * smooth(0.9, 1.3, d) - 0.7 * smooth(1.08, 0.7, d)); }
    return [h, kind, k, s, rv];
  };
  const HILL = { snow: ['#6f7688', '#868d9d', '#ffffff', 0.4], ice: ['#7f9cb4', '#9ab6c8', '#ffffff', 0.34], rock: ['#7f7566', '#968b79', '#a89d8a', 0.8], tan: ['#a97f48', '#bf955a', '#cfa86c', 0.8], black: ['#2c272d', '#3d363d', '#57434a', 0.86], hot: ['#4a3530', '#5e4038', '#ff7a2a', 0.86], volt: ['#4a4368', '#5d5480', '#c9b8ff', 0.8], mesa: ['#a85f38', '#c4764a', '#cf9a5c', 0.93], dune: ['#dcbd7c', '#e8cf92', '#f2dda6', 0.7] }, HC = Object.fromEntries(Object.entries(HILL).map(([k, v]) => [k, v.map((c) => (typeof c === 'string' ? hexToRgb(c) : c))]));
  const dirt = hexToRgb('#a58a5e'), sand = land.shore, bed = hexToRgb('#8a7a56'), lava = hexToRgb('#ff7a1e'), ash = hexToRgb('#3a2824');
  const colour = (x, y, H) => {
    const n = noise(x * 0.16, y * 0.16) * 0.65 + noise(x * 0.6, y * 0.6) * 0.35, w = (noise(x * 0.32 + 20, y * 0.32) - 0.5) * 0.42; let c = mix(...land[A.base], n);
    for (const [t, ...q] of A.ground) { const d = oval([q[0], q[1], q[2], q[3]], x, y) + w; if (d < 1.08) c = mix(c, mix(...land[t], n), smooth(1.08, 0.86, d)); }
    const [h, kind, k, s, rv] = H; if (s > -2.2) c = mix(c, mix(...sand, n), smooth(-2.2, -0.9, s)); if (s > -0.5) c = mix(c, bed, 0.4 * smooth(-0.5, 0.6, s));
    const rd = dRoad(x, y), nd = dNode(x, y), on = Math.max(smooth(0.95, 0.4, rd + (noise(x * 1.3, y * 1.3) - 0.5) * 0.5) * 0.8, smooth(2.6, 1.5, nd + (noise(x, y) - 0.5) * 0.9) * 0.5); if (on > 0 && s < -0.4) c = mix(c, mix(dirt, c, 0.18), on);
    if (rv < 1.2) c = mix(c, bed, 0.6 * smooth(1.2, 0.7, rv)); if (kind && h > 0.35) { const Q = HC[kind], cap = smooth(Q[3] - 0.07, Q[3] + 0.07, k + (n - 0.5) * 0.2); c = mix(c, mix(mix(Q[0], Q[1], n), Q[2], kind === 'mesa' ? smooth(0.9, 0.99, k) : cap), smooth(0.35, 0.9, h)); if (kind === 'mesa' && k < 0.95) c = mix(c, Q[1], 0.35 * (Math.floor(h * 1.5) % 2)); }
    const lv = lavaAt(x, y); if (lv < 1.3) c = mix(mix(c, ash, smooth(1.3, 0.8, lv)), lava, smooth(0.85, 0.3, lv)); return c;
  };
  // what stands on it
  const P = [], put = (model, x, y, k, turn, dy = null) => { if (!models[model]) return; const h = height(x, y)[0]; P.push({ model, x: MAP.x(x), z: MAP.z(y), y: dy === null ? Math.max(h, -3) : dy, scale: k, rot: turn || 0, jitter: 0, r: 1 }); };
  for (const [m, x, y, k, t, dy] of A.props) if (k > 0.05) put(m, x, y, k, t, dy);
  const T = A.props.map((q) => [q[1], q[2], /wall|palisade/.test(q[0]) ? 0.9 : 1.5]);
  for (const [set, cx, cy, rx, ry, n, [k0, k1], edge] of A.scatter) for (let i = 0, tries = 0; i < n && tries < n * 14; tries++) {
    const a = R() * TAU, q = edge ? 1 - edge * R() : Math.sqrt(R()), x = cx + Math.cos(a) * rx * q, y = cy + Math.sin(a) * ry * q, m = set[Math.floor(R() * set.length)], big = /^grove/.test(m) ? 1.5 : /tree|rock|ruin|spire/.test(m) ? 0.95 : 0.6; if (x < -36 || x > 128 || y < -14 || y > 77) continue;
    if (dNode(x, y) < 2.3 + big * 0.5 || dRoad(x, y) < 0.7 + big * 0.55 || T.some((t) => Math.abs(t[0] - x) < 3 && Math.hypot(t[0] - x, t[1] - y) < t[2] * 0.55 + big * 0.75)) continue; const H = height(x, y); if (H[3] > -0.5 || H[4] < 1.1 || H[0] < -0.35 && !/void|bones|dark|dead|crystal/.test(m) || H[1] && H[0] > 1.6 || lavaAt(x, y) < 1.2) continue;
    T.push([x, y, big]); i++; put(m, x, y, k0 + R() * (k1 - k0), R() * 360);
  }
  return { A, height, colour, P, lava: lavaAt };
}
const kept = {};

/** The region of an act's map: for World, like any other region, but nothing ever happens in it. */
export function mapRegion(data, act) {
  const A = act === 2 ? ACT2 : ACT1; return { ...data.regions.village, id: 'world_map', order: 999, worldMap: act, name: '', size: { base: 40, max: 40, perPlayer: 0 }, props: [], placed: [], paths: null, pets: null, critters: {}, shape: null, border: null, wall: false, night: null, start: [0, 0], light: A.light, sky: '#8fb8c9', water: null };
}

export const mapMethods = {
  /** The ground of the world map, in chunks like every other ground; w.props gets what stands on it. */
  buildWorldMap(w, Mesh, noise) {
    const act = w.region.worldMap, K = kept[act] || (kept[act] = survey(act, w.region.nodes, w.region.roads, noise, this.data.models)), A = K.A, X = 112, Z0 = -92, Z1 = 92, c = 1.25, NX = Math.round((2 * X) / c) + 1, NZ = Math.round((Z1 - Z0) / c) + 1, CH = 28, n = 8; w.props = K.P;
    this.chunkGrid = { lo: -X, size: CH, n }; const chunks = [], M = []; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { chunks.push({ x0: -X + a * CH, z0: -X + b * CH, x1: -X + (a + 1) * CH, z1: -X + (b + 1) * CH, ground: null, props: null }); M.push(new Mesh()); }
    if (!K.H) { K.H = new Float32Array(NX * NZ); K.C = new Float32Array(NX * NZ * 3); K.W = new Float32Array(NX * NZ); for (let b = 0; b < NZ; b++) for (let a = 0; a < NX; a++) { const x = (-X + a * c) / S + CX, y = (Z0 + b * c) / SZ + CY, k = b * NX + a, q = K.height(x, y), col = K.colour(x, y, q); K.H[k] = q[0]; K.W[k] = q[3] > -1.5 || q[4] < 1.6 || A.pools.some((o) => Math.hypot((x - o[0]) / o[2], (y - o[1]) / o[3]) < 1.4) ? 1 : 0; K.C.set(col, k * 3); } }
    const wc = A.water.map(hexToRgb), foam = [0.93, 0.98, 1], LV = -0.22, at = (k, up) => [-X + (k % NX) * c, up ? LV : K.H[k], Z0 + Math.floor(k / NX) * c];
    const corner = (m, p, nx, ny, nz, col) => { m.pos.push(p[0], p[1], p[2]); m.nrm.push(nx, ny, nz); m.col.push(col[0], col[1], col[2], 0); if (p[1] < m.ylo) m.ylo = p[1]; if (p[1] > m.yhi) m.yhi = p[1]; };
    const round = (k) => { const a = k % NX, b = Math.floor(k / NX), x = K.H[a ? k - 1 : k] - K.H[a < NX - 1 ? k + 1 : k], z = K.H[b ? k - NX : k] - K.H[b < NZ - 1 ? k + NX : k], l = Math.hypot(x, 2 * c, z); return [x / l, (2 * c) / l, z / l]; }; // (gentle ground is smooth, steep rock has facets)
    const wet = (k) => { const d = LV - K.H[k], x = -X + (k % NX) * c, z = Z0 + Math.floor(k / NX) * c, q = noise(x * 0.3, z * 0.3) * 0.6 + noise(x * 0.8, z * 0.8) * 0.4; return mix(mix(foam, wc[2], smooth(0, 0.2, d)), mix(wc[0], wc[1], q), smooth(0.12, 1.3, d)); };
    for (let b = 0; b < NZ - 1; b++) for (let a = 0; a < NX - 1; a++) {
      const k = b * NX + a, Q = [k, k + 1, k + NX + 1, k + NX], m = M[this.chunkIndex(-X + (a + 0.5) * c, Z0 + (b + 0.5) * c)], hs = Q.map((i) => K.H[i]), deep = hs.every((h) => h < LV - 0.6) && Q.every((i) => K.W[i]);
      if (!deep) for (const T of (a + b) & 1 ? [[0, 2, 1], [0, 3, 2]] : [[0, 3, 1], [1, 3, 2]]) { const p = T.map((i) => at(Q[i])), u = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], v = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]]; const flat = smooth(0.35, 0.85, Math.max(Math.abs(u[1]), Math.abs(v[1])) / c); let nx = u[1] * v[2] - u[2] * v[1], ny = u[2] * v[0] - u[0] * v[2], nz = u[0] * v[1] - u[1] * v[0]; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; for (let i = 0; i < 3; i++) { const j = Q[T[i]] * 3, g = round(Q[T[i]]); corner(m, p[i], g[0] + (nx - g[0]) * flat, g[1] + (ny - g[1]) * flat, g[2] + (nz - g[2]) * flat, [K.C[j], K.C[j + 1], K.C[j + 2]]); } }
      if (Q.some((i) => K.W[i]) && hs.some((h) => h < LV)) for (const T of [[0, 3, 1], [1, 3, 2]]) for (const i of T) corner(m, at(Q[i], true), 0, 1, 0, wet(Q[i]));
    }
    chunks.forEach((ch, k) => { ch.ground = M[k].build(this.r); ch.ylo = Math.min(-2, M[k].ylo); ch.yhi = Math.max(6, M[k].yhi + 1); }); this.wallGeo = null; this.groundColor = () => [0.6, 0.55, 0.4]; this.mapAct = A; this.mapH = K.height; return chunks;
  },
  /** Smoke over the huts and fires, sparks, a glow here and there, lightning over the Kingdom of Storms. */
  mapLife(dt) {
    const A = this.mapAct, w = this.world; if (!A || !w || !w.region.worldMap || !(dt > 0)) return; const R = Math.random, q = this.gfx.particles, seen = (x, z) => this.inView(x, z, 60);
    for (const [x, y, h, c, k] of A.smoke) if (R() < dt * 3.4 * (0.4 + 0.6 * q)) { const X = MAP.x(x), Z = MAP.z(y); if (!seen(X, Z)) continue; const col = this._mc || (this._mc = {}), rgb = col[c] || (col[c] = hexToRgb(c)); if (!this.r.comic) { this.emit(X, h, Z, 0.4, 1, -0.1, 1.6, 0.5 * k, rgb, 0); continue; } this.puff(X + (R() - 0.5) * 0.3 * k, h, Z + (R() - 0.5) * 0.3 * k, { vx: 0.45, vz: -0.1, vy: 1 + 0.3 * k, r0: 0.18 * k, r1: (0.55 + R() * 0.25) * k, dur: 2.4 + R(), c0: rgb, c1: rgb.map((v) => Math.min(1, v * 1.25 + 0.05)), from: 0.3 }); }
    for (const [x, y, h] of A.fire) if (R() < dt * 9 * q) { const X = MAP.x(x), Z = MAP.z(y); if (seen(X, Z)) this.emit(X + (R() - 0.5) * 0.3, h, Z + (R() - 0.5) * 0.3, 0.1, 1.3, 0, 0.6, 0.2, R() < 0.5 ? [1, 0.6, 0.2] : [1, 0.85, 0.35], 0); }
    for (const [x, y, c] of A.glow) if (R() < dt * 5 * q) { const X = MAP.x(x) + (R() - 0.5) * 4, Z = MAP.z(y) + (R() - 0.5) * 3; if (seen(X, Z)) this.emit(X, 0.3, Z, 0, 0.8, 0, 1.3, 0.2, hexToRgb(c), 0); }
    if (A.bolts && R() < dt * 0.35) { const [x, y] = A.bolts[Math.floor(R() * A.bolts.length)], X = MAP.x(x), Z = MAP.z(y); if (seen(X, Z)) { this.jag(X + 2, 16, Z - 2, X, 0.4, Z, [0.86, 0.8, 1], 1.1, 0.7, 0.28, 8); this.jag(X + 2, 16, Z - 2, X, 0.4, Z, [1, 1, 1], 0.7, 0.4, 0.2, 7); } }
  },
};
