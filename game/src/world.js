// Sunpatch Garden's rules and state, with no drawing and no browser in it: the
// plots and what grows in them, water, seasons and weather, pests and weeds,
// the seed and harvest stores, coins and score. The day ends only when the
// player says so; overnight the world steps once and reports what happened,
// so the caller can show it without the world knowing about screens.

import {
  CROPS, DAYS_PER_SEASON, GRID, SEASONS, START_COINS, TOTAL_DAYS, WEATHER,
} from './config.js';
import { pick, roll } from './random.js';

export const EVENT_NONE = 0;
export const EVENT_PLANTED = 1;
export const EVENT_WATERED = 2;
export const EVENT_HARVESTED = 4;
export const EVENT_SOLD = 8;
export const EVENT_BOUGHT = 16;
export const EVENT_WEED = 32;
export const EVENT_PEST = 64;
export const EVENT_DAY = 128;
export const EVENT_SEASON = 256;
export const EVENT_YEAR = 512;
export const EVENT_FAILED = 1024;

export const PLOT_GRASS = 'grass';
export const PLOT_SOIL = 'soil';

const WEATHER_KEYS = ['sunny', 'sunny', 'sunny', 'rain', 'cloudy', 'heat'];

/** A plot's crop, while it grows: crop index, days of watered growth so far, and pests. */
function freshCrop(cropIndex) {
  return { crop: cropIndex, growth: 0, pest: false };
}

export function cropById(id) {
  return CROPS.findIndex((crop) => crop.id === id);
}

export function seasonOf(day) {
  return SEASONS[Math.min(SEASONS.length - 1, Math.floor((day - 1) / DAYS_PER_SEASON))];
}

export function seasonDayOf(day) {
  return ((day - 1) % DAYS_PER_SEASON) + 1;
}

export function createWorld(random) {
  const plots = [];
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      plots.push({
        row, col, kind: PLOT_GRASS, crop: null, moisture: 0, weed: false,
        wateredToday: false, justPlanted: false,
      });
    }
  }

  const state = {
    plots,
    day: 1,
    coins: START_COINS,
    earned: 0,
    seeds: { lettuce: 3, carrot: 2, strawberry: 0, tomato: 0, corn: 0, pumpkin: 0 },
    harvest: { lettuce: 0, carrot: 0, strawberry: 0, tomato: 0, corn: 0, pumpkin: 0 },
    weather: 'sunny',
    weatherByDay: {},
    message: '',
    harvestedKinds: new Set(),
    soldKinds: new Set(),
  };

  function weatherFor(day) {
    if (!state.weatherByDay[day]) {
      state.weatherByDay[day] = pick(random, WEATHER_KEYS);
    }
    return state.weatherByDay[day];
  }

  function reset() {
    for (const plot of plots) {
      plot.kind = PLOT_GRASS;
      plot.crop = null;
      plot.moisture = 0;
      plot.weed = false;
      plot.wateredToday = false;
      plot.justPlanted = false;
    }
    state.day = 1;
    state.coins = START_COINS;
    state.earned = 0;
    state.seeds = { lettuce: 3, carrot: 2, strawberry: 0, tomato: 0, corn: 0, pumpkin: 0 };
    state.harvest = { lettuce: 0, carrot: 0, strawberry: 0, tomato: 0, corn: 0, pumpkin: 0 };
    state.weatherByDay = {};
    state.weather = weatherFor(1);
    state.message = 'Till a plot with the hoe, then plant a seed.';
    state.harvestedKinds = new Set();
    state.soldKinds = new Set();
  }

  function plotAt(col, row) {
    if (col < 0 || col >= GRID.cols || row < 0 || row >= GRID.rows) return null;
    return plots[row * GRID.cols + col];
  }

  function cropDef(plot) {
    return plot.crop === null ? null : CROPS[plot.crop.crop];
  }

  function inSeason(cropIndex) {
    return CROPS[cropIndex].seasons.includes(seasonOf(state.day));
  }

  function isMature(plot) {
    const def = cropDef(plot);
    return def !== null && plot.crop.growth >= def.days;
  }

  /** Growth stage 0 to 3 for drawing: seed, sprout, growing, mature. */
  function stageOf(plot) {
    const def = cropDef(plot);
    if (def === null) return 0;
    if (plot.crop.growth >= def.days) return 3;
    if (plot.crop.growth >= def.days * 0.66) return 2;
    if (plot.crop.growth >= def.days * 0.33) return 1;
    return 0;
  }

  /** What one harvested unit of this crop is worth in the score. */
  function score() {
    let value = state.coins;
    for (const crop of CROPS) value += state.harvest[crop.id] * crop.sell;
    return value;
  }

  function till(plot) {
    if (plot.kind !== PLOT_GRASS) return EVENT_FAILED;
    plot.kind = PLOT_SOIL;
    state.message = 'Good soil. Plant a seed in it.';
    return EVENT_NONE;
  }

  function plant(plot, cropIndex) {
    if (plot.kind !== PLOT_SOIL || plot.crop !== null || plot.weed) return EVENT_FAILED;
    const crop = CROPS[cropIndex];
    if (state.seeds[crop.id] <= 0) {
      state.message = `No ${crop.name} seeds left. Buy more in the shop.`;
      return EVENT_FAILED;
    }
    state.seeds[crop.id] -= 1;
    plot.crop = freshCrop(cropIndex);
    plot.justPlanted = true;
    state.message = inSeason(cropIndex)
      ? `${crop.name} planted. It loves this season.`
      : `${crop.name} planted, but it is out of season here. It will grow slowly.`;
    return EVENT_PLANTED;
  }

  function water(plot) {
    if (plot.kind !== PLOT_SOIL) return EVENT_FAILED;
    if (plot.moisture >= 2) {
      state.message = 'That plot is already soaked.';
      return EVENT_FAILED;
    }
    plot.moisture = 2;
    plot.wateredToday = true;
    state.message = 'Watered. The soil drinks it in.';
    return EVENT_WATERED;
  }

  function harvest(plot) {
    if (!isMature(plot)) return EVENT_FAILED;
    const def = cropDef(plot);
    const amount = inSeason(plot.crop.crop) ? def.yield : Math.max(1, def.yield - 1);
    state.harvest[def.id] += amount;
    state.harvestedKinds.add(def.id);
    plot.crop = null;
    plot.moisture = 1;
    state.message = `Harvested ${amount} ${def.name}. Sell it in the shop, or keep it for the score.`;
    return EVENT_HARVESTED;
  }

  function clearWeed(plot) {
    if (!plot.weed) return EVENT_FAILED;
    plot.weed = false;
    state.message = 'Weed pulled. The plot is clear again.';
    return EVENT_WEED;
  }

  function clearPest(plot) {
    if (!plot.crop || !plot.crop.pest) return EVENT_FAILED;
    plot.crop.pest = false;
    state.message = 'Pest squashed. The plant can grow again.';
    return EVENT_PEST;
  }

  /** The hand tool: harvest when ripe, else pull a weed, else squash a pest. */
  function useHand(plot) {
    if (plot.weed) return clearWeed(plot);
    if (plot.crop && plot.crop.pest) return clearPest(plot);
    if (plot.crop && isMature(plot)) return harvest(plot);
    if (plot.crop) {
      state.message = 'Not ripe yet. Water it and wait a day.';
      return EVENT_FAILED;
    }
    state.message = 'Nothing to pick here.';
    return EVENT_FAILED;
  }

  function buySeed(cropIndex) {
    const crop = CROPS[cropIndex];
    if (state.coins < crop.price) {
      state.message = `Not enough coins for ${crop.name} seeds. Sell some harvest first.`;
      return EVENT_FAILED;
    }
    state.coins -= crop.price;
    state.seeds[crop.id] += 1;
    state.message = `Bought a ${crop.name} seed packet.`;
    return EVENT_BOUGHT;
  }

  function sellCrop(cropIndex) {
    const crop = CROPS[cropIndex];
    if (state.harvest[crop.id] <= 0) {
      state.message = `No ${crop.name} in the harvest crate to sell.`;
      return EVENT_FAILED;
    }
    state.harvest[crop.id] -= 1;
    state.coins += crop.sell;
    state.earned += crop.sell;
    state.soldKinds.add(crop.id);
    state.message = `Sold a ${crop.name} for ${crop.sell} coins.`;
    return EVENT_SOLD;
  }

  function sellAll() {
    let total = 0;
    let count = 0;
    for (const crop of CROPS) {
      const amount = state.harvest[crop.id];
      if (amount > 0) {
        total += amount * crop.sell;
        count += amount;
        state.harvest[crop.id] = 0;
        state.soldKinds.add(crop.id);
      }
    }
    if (count === 0) {
      state.message = 'The harvest crate is empty. Nothing to sell.';
      return EVENT_FAILED;
    }
    state.coins += total;
    state.earned += total;
    state.message = `Sold ${count} harvest for ${total} coins.`;
    return EVENT_SOLD;
  }

  /** Overnight: crops grow where the soil is wet, water dries, pests and weeds arrive. */
  function endDay() {
    let events = EVENT_DAY;
    const seasonBefore = seasonOf(state.day);
    const weather = state.weather;

    for (const plot of plots) {
      plot.justPlanted = false;
      if (plot.crop) {
        if (plot.crop.pest) {
          // A pest eats the day: no growth, and it may spread to a neighbour.
          if (random() < 0.15) {
            const neighbour = plotAt(plot.col + (random() < 0.5 ? 1 : -1), plot.row);
            if (neighbour && neighbour.crop && !neighbour.crop.pest) neighbour.crop.pest = true;
          }
        } else if (plot.moisture > 0) {
          plot.crop.growth += inSeason(plot.crop.crop) ? 1 : 0.5;
        }
      }
      if (weather === 'rain') plot.moisture = 2;
      else if (weather === 'heat') plot.moisture = Math.max(0, plot.moisture - 2);
      else if (weather === 'cloudy') plot.moisture = Math.max(0, plot.moisture - 0.5);
      else plot.moisture = Math.max(0, plot.moisture - 1);
      plot.wateredToday = false;
    }

    // Weeds creep onto empty tilled plots; the chance grows as the year goes on.
    const weedChance = 0.03 + state.day * 0.002;
    for (const plot of plots) {
      if (plot.kind === PLOT_SOIL && !plot.crop && !plot.weed && random() < weedChance) {
        plot.weed = true;
      }
    }

    // Pests arrive more often later in the year, and love ripe plants.
    const pestChance = 0.015 + state.day * 0.002;
    for (const plot of plots) {
      if (plot.crop && !plot.crop.pest && random() < pestChance) plot.crop.pest = true;
    }

    if (state.day >= TOTAL_DAYS) {
      events |= EVENT_YEAR;
      state.message = 'The year is done. See how the garden scored.';
      return events;
    }
    state.day += 1;
    state.weather = weatherFor(state.day);
    const seasonNow = seasonOf(state.day);
    if (seasonNow !== seasonBefore) {
      events |= EVENT_SEASON;
      state.message = `${seasonNow} has come. ${WEATHER[state.weather].label} today. New crops love this season.`;
    } else {
      state.message = `Day ${state.day}, ${seasonNow}. ${WEATHER[state.weather].label} today.`;
    }
    return events;
  }

  /** A plot's overnight weather, for the calendar strip. */
  function forecast(day) {
    return weatherFor(day);
  }

  reset();
  return {
    state, reset, plotAt, cropDef, inSeason, isMature, stageOf, score,
    till, plant, water, useHand, buySeed, sellCrop, sellAll, endDay, forecast,
  };
}
