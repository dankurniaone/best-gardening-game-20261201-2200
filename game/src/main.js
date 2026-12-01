// Boot and the one loop: input is read every frame, the world advances in fixed
// 1/60 s steps (several in a slow frame, none in a fast one), and the renderer
// paints what is there. The game moves between four screens: title, play,
// paused and season over. A day only ends when the player ends it, so the loop
// here is mostly waiting on clicks; the fixed steps keep the gardener's
// watering animation smooth.
//
// ?seed=N fixes the weather and pest pattern. ?shot=start|spring|summer|autumn
// (with &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.
import { BEST_KEY, CROPS, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_BOUGHT, EVENT_DAY, EVENT_FAILED, EVENT_HARVESTED, EVENT_PLANTED,
  EVENT_SEASON, EVENT_SOLD, EVENT_WATERED, EVENT_YEAR, createWorld,
} from './world.js';
import { ACTION_CONFIRM, ACTION_END_DAY, ACTION_PAUSE, createInput } from './input.js';
import {
  SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE, createRenderer, hitTest,
} from './render.js';
import { stageShot } from './shots.js';
import { sounds } from './sound.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
/** How long the watering droplets show after the can is used, in seconds. */
const WATER_FLASH = 0.35;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, scene.ui);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  const ui = { tool: 'hoe', seed: 0, watering: false, pointer: input.pointer };
  let screen = SCREEN_TITLE;
  let best = readBest();
  let waterTimer = 0;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    ui.tool = 'hoe';
    ui.seed = 0;
    screen = SCREEN_PLAY;
    announce('Playing. Till a plot with the hoe, then plant a seed.');
  }

  function endYear() {
    screen = SCREEN_OVER;
    if (world.score() > best) {
      best = world.score();
      saveBest(best);
    }
    announce(`The year is done. Final score ${world.score()}. Best ${best}.`);
  }

  function playSoundFor(event) {
    if (event === EVENT_PLANTED) sounds.plant();
    else if (event === EVENT_WATERED) sounds.water();
    else if (event === EVENT_HARVESTED) sounds.harvest();
    else if (event === EVENT_SOLD || event === EVENT_BOUGHT) sounds.coin();
    else if (event === EVENT_FAILED) sounds.error();
  }

  function applyToolToPlot(plot) {
    let event = EVENT_FAILED;
    if (ui.tool === 'hoe') event = world.till(plot);
    else if (ui.tool === 'seed') event = world.plant(plot, ui.seed);
    else if (ui.tool === 'can') {
      event = world.water(plot);
      if (event === EVENT_WATERED) waterTimer = WATER_FLASH;
    } else event = world.useHand(plot);
    playSoundFor(event);
    announce(world.state.message);
  }

  function handleClick(hit) {
    if (hit === null) return;
    if (hit.type === 'plot') {
      applyToolToPlot(world.plotAt(hit.col, hit.row));
    } else if (hit.type === 'tool') {
      ui.tool = TOOLS[hit.index].id;
      announce(`${TOOLS[hit.index].name} in hand.`);
    } else if (hit.type === 'seed') {
      ui.seed = hit.index;
      ui.tool = 'seed';
      announce(`${CROPS[hit.index].name} seeds picked.`);
    } else if (hit.type === 'buy') {
      playSoundFor(world.buySeed(hit.index));
      announce(world.state.message);
    } else if (hit.type === 'sell') {
      playSoundFor(world.sellCrop(hit.index));
      announce(world.state.message);
    } else if (hit.type === 'sellAll') {
      playSoundFor(world.sellAll());
      announce(world.state.message);
    } else if (hit.type === 'endDay') {
      endDay();
    }
  }

  function endDay() {
    const events = world.endDay();
    sounds.day();
    if (events & EVENT_YEAR) endYear();
    else if (events & EVENT_SEASON) announce(world.state.message);
    else announce(world.state.message);
  }

  function handleActions() {
    const actions = input.takeActions();
    const toolKey = input.takeToolKey();
    const seedKey = input.takeSeedKey();
    if (toolKey >= 0 && toolKey < TOOLS.length) {
      ui.tool = TOOLS[toolKey].id;
      announce(`${TOOLS[toolKey].name} in hand.`);
    }
    if (seedKey >= 0 && seedKey < CROPS.length) {
      ui.seed = seedKey;
      ui.tool = 'seed';
      announce(`${CROPS[seedKey].name} seeds picked.`);
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) startGame();
    else if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    } else if (actions & ACTION_END_DAY && screen === SCREEN_PLAY) {
      endDay();
    }
    for (const click of input.takeClicks()) {
      if (screen === SCREEN_TITLE || screen === SCREEN_OVER) {
        startGame();
        continue;
      }
      if (screen !== SCREEN_PLAY) continue;
      const point = renderer.toLogical(click.x, click.y);
      handleClick(hitTest(point.x, point.y));
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (waterTimer > 0) {
      waterTimer -= STEP;
      ui.watering = waterTimer > 0;
    } else {
      ui.watering = false;
    }
    while (accumulator >= STEP) {
      accumulator -= STEP;
    }
    renderer.draw(world, screen, best, ui);
  }

  // Leaving the tab pauses a running game rather than letting the day sit unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Sunpatch Garden. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
