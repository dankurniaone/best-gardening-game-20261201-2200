// The screenshot scenes behind ?shot=start|spring|summer|autumn. Each one plays
// the real rules forward from a fresh world for a fixed number of days, steered
// by a scripted gardener (till a set of plots, plant the season's crops, water
// everything, end the day), so the frame is what a real game looks like and the
// same seed always gives the same frame. The gardener's pointer is placed over
// a bed with the watering can in hand, so every shot shows the can, the beds,
// the seed and harvest stores and the season calendar at once.

import { CROPS } from './config.js';
import { cropById } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Plot positions the scripted gardener works, in reading order. */
const WORK_PLOTS = [
  [0, 0], [1, 0], [2, 0], [3, 0], [4, 0], [5, 0],
  [0, 1], [1, 1], [2, 1], [3, 1], [4, 1], [5, 1],
  [0, 2], [1, 2], [2, 2], [3, 2], [4, 2], [5, 2],
  [0, 3], [1, 3], [2, 3], [3, 3], [4, 3], [5, 3],
];

function waterAll(world) {
  for (const plot of world.state.plots) {
    if (plot.kind === 'soil') world.water(plot);
  }
}

function tillAll(world, count) {
  for (let index = 0; index < count; index += 1) {
    const [col, row] = WORK_PLOTS[index];
    world.till(world.plotAt(col, row));
  }
}

/** Plant `cropId` in the first empty tilled plots, up to `count` of them. */
function plantSome(world, cropId, count) {
  let left = count;
  for (const plot of world.state.plots) {
    if (left === 0) break;
    if (plot.kind === 'soil' && plot.crop === null && !plot.weed) {
      if (world.plant(plot, cropById(cropId)) === 1) left -= 1;
    }
  }
}

/** Harvest everything ripe, then sell it all. Two passes: the first clears any
 * pest sitting on a ripe plant, the second picks what the first pass freed. */
function harvestAndSell(world) {
  for (let pass = 0; pass < 2; pass += 1) {
    for (const plot of world.state.plots) {
      if (plot.crop) world.useHand(plot);
    }
  }
  world.sellAll();
}

/** Pick up to `count` ripe plants of one crop into the crate, without selling. */
function harvestSome(world, cropId, count) {
  let left = count;
  for (const plot of world.state.plots) {
    if (left === 0) break;
    if (plot.crop && plot.crop.crop === cropById(cropId) && world.isMature(plot)) {
      if (world.useHand(plot) === 4) left -= 1;
    }
  }
}

/** Buy up to `count` seeds of a crop, while the coins last. */
function stockUp(world, cropId, count) {
  for (let index = 0; index < count; index += 1) {
    if (world.buySeed(cropById(cropId)) !== 16) break;
  }
}

/** One full day of scripted play: buy the day's seeds, plant them, water, end the day. */
function playDay(world, planting) {
  for (const [cropId, count] of planting) stockUp(world, cropId, count);
  for (const [cropId, count] of planting) plantSome(world, cropId, count);
  waterAll(world);
  world.endDay();
}

/** The gardener's pointer for a shot: over a bed, can in hand, mid-water. */
function gardenerUi(col, row, seedIndex) {
  const x = 24 + col * 136 + 64;
  const y = 112 + row * 116 + 40;
  return {
    tool: 'can', seed: seedIndex, watering: true,
    pointer: { x, y, inside: true },
  };
}

/**
 * Set `world` to the named scene and return the screen to draw over it, the
 * best score to show, and the UI (tool, seed, gardener pointer) for the frame.
 */
export function stageShot(name, world) {
  world.reset();

  if (name === 'spring') {
    tillAll(world, 12);
    playDay(world, [['lettuce', 6], ['carrot', 4], ['strawberry', 2]]);
    playDay(world, []);
    playDay(world, [['lettuce', 2]]);
    harvestSome(world, 'lettuce', 2);
    return { screen: SCREEN_PLAY, best: 0, ui: gardenerUi(2, 1, 2) };
  }

  if (name === 'summer') {
    tillAll(world, 18);
    playDay(world, [['lettuce', 6], ['carrot', 4], ['strawberry', 2]]);
    playDay(world, []);
    playDay(world, [['lettuce', 2]]);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    // Harvest on day 7, the last Spring day: spring crops pay full yield here.
    harvestAndSell(world);
    playDay(world, [['tomato', 6], ['corn', 4], ['strawberry', 2]]);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    return { screen: SCREEN_PLAY, best: 120, ui: gardenerUi(4, 1, 3) };
  }

  if (name === 'autumn') {
    tillAll(world, 24);
    playDay(world, [['lettuce', 6], ['carrot', 6], ['strawberry', 4]]);
    playDay(world, []);
    playDay(world, [['lettuce', 4]]);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    // Harvest on day 7, the last Spring day: spring crops pay full yield here.
    harvestAndSell(world);
    playDay(world, [['tomato', 6], ['corn', 6], ['strawberry', 2]]);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    harvestAndSell(world);
    playDay(world, [['pumpkin', 6], ['carrot', 4], ['corn', 2]]);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    playDay(world, []);
    return { screen: SCREEN_PLAY, best: 840, ui: gardenerUi(2, 0, 5) };
  }

  // The start scene: a garden mid-season behind the title panel, crops at
  // every stage so the cover shows the game at its fullest. The gardener
  // stocked up first, the way a real player would before planting this much.
  tillAll(world, 18);
  for (const crop of CROPS) world.state.seeds[crop.id] = 9;
  const stages = [
    ['lettuce', 2], ['carrot', 3], ['strawberry', 4], ['tomato', 4], ['corn', 5], ['pumpkin', 6],
  ];
  for (let index = 0; index < 18; index += 1) {
    const [col, row] = WORK_PLOTS[index];
    const plot = world.plotAt(col, row);
    const [cropId, days] = stages[index % stages.length];
    world.plant(plot, cropById(cropId));
    plot.crop.growth = [0, 0.5, 1.5, 2.5, 3.5, days][index % 6];
    plot.moisture = index % 3 === 0 ? 2 : 1;
  }
  world.state.message = 'Till a plot with the hoe, then plant a seed.';
  return { screen: SCREEN_TITLE, best: 0, ui: gardenerUi(0, 3, 0) };
}
