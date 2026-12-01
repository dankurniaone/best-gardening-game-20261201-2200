// Drawing only: the world's state and the current screen in, pixels out. The
// 1280x720 playfield is scaled to fit the window and centred, the margin filled
// with the backdrop colour. Canvas shapes and text only, no images: every plant
// is drawn from its crop and growth stage, so a screenshot always shows the
// live game state. The layout constants here are the hit-test truth too: main
// asks hitTest() where a click landed.

import {
  CROPS, DAYS_PER_SEASON, FIELD, FONT, GRID, PALETTE, SEASON_COLOURS, SEASONS,
  STAR_COINS, TOOLS, TOTAL_DAYS,
} from './config.js';
import { seasonDayOf, seasonOf } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

// ---- layout: every panel's rectangle, in logical pixels ----

const TOP_BAR = { y: 0, height: 56 };
const CALENDAR = { x: 24, y: 60, width: 1232, height: 36 };
const SIDEBAR = { x: 856, width: 400 };
const TOOLS_PANEL = { y: 112, height: 88 };
const SEEDS_PANEL = { y: 208, height: 204 };
const HARVEST_PANEL = { y: 420, height: 148 };
const BOTTOM = { y: 580, height: 120 };
const END_DAY_BUTTON = { x: 1060, y: 616, width: 196, height: 64 };

function plotRect(col, row) {
  return {
    x: GRID.x + col * (GRID.plot + GRID.gap),
    y: GRID.y + row * (GRID.plotHeight + GRID.gap),
    width: GRID.plot,
    height: GRID.plotHeight,
  };
}

function toolRect(index) {
  const width = (SIDEBAR.width - 24 - 3 * 8) / 4;
  return { x: SIDEBAR.x + 12 + index * (width + 8), y: TOOLS_PANEL.y + 30, width, height: 46 };
}

function seedRowRect(index) {
  return { x: SIDEBAR.x + 12, y: SEEDS_PANEL.y + 32 + index * 28, width: SIDEBAR.width - 24, height: 26 };
}

function harvestRowRect(index) {
  return { x: SIDEBAR.x + 12, y: HARVEST_PANEL.y + 32 + index * 18, width: SIDEBAR.width - 24, height: 17 };
}

/**
 * Where a click in logical coordinates landed: a plot, a tool button, a seed
 * row (select) or its buy button, a harvest row (sell one) or the sell-all
 * button, the end-day button, or null.
 */
export function hitTest(x, y) {
  for (let row = 0; row < GRID.rows; row += 1) {
    for (let col = 0; col < GRID.cols; col += 1) {
      const r = plotRect(col, row);
      if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) return { type: 'plot', col, row };
    }
  }
  for (let index = 0; index < TOOLS.length; index += 1) {
    const r = toolRect(index);
    if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) return { type: 'tool', index };
  }
  for (let index = 0; index < CROPS.length; index += 1) {
    const r = seedRowRect(index);
    if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) {
      const buy = { x: r.x + r.width - 52, y: r.y + 1, width: 52, height: 24 };
      if (x >= buy.x) return { type: 'buy', index };
      return { type: 'seed', index };
    }
  }
  for (let index = 0; index < CROPS.length; index += 1) {
    const r = harvestRowRect(index);
    if (x >= r.x && x < r.x + r.width && y >= r.y && y < r.y + r.height) return { type: 'sell', index };
  }
  const sellAll = { x: SIDEBAR.x + 12, y: HARVEST_PANEL.y + HARVEST_PANEL.height - 30, width: SIDEBAR.width - 24, height: 24 };
  if (x >= sellAll.x && x < sellAll.x + sellAll.width && y >= sellAll.y && y < sellAll.y + sellAll.height) return { type: 'sellAll' };
  if (x >= END_DAY_BUTTON.x && x < END_DAY_BUTTON.x + END_DAY_BUTTON.width
    && y >= END_DAY_BUTTON.y && y < END_DAY_BUTTON.y + END_DAY_BUTTON.height) return { type: 'endDay' };
  return null;
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const fonts = new Map();

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, bold) {
    const key = `${size}${bold ? 'b' : ''}`;
    if (!fonts.has(key)) fonts.set(key, `${bold ? 'bold ' : ''}${size}px ${FONT}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function panel(x, y, width, height) {
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, width, height, 10);
    context.fill();
    context.stroke();
  }

  function circle(x, y, radius, color) {
    context.fillStyle = color;
    context.beginPath();
    context.arc(x, y, radius, 0, Math.PI * 2);
    context.fill();
  }

  function ellipse(x, y, rx, ry, color) {
    context.fillStyle = color;
    context.beginPath();
    context.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    context.fill();
  }

  // ---- plants: one drawing per crop, per growth stage ----

  function drawSprout(cx, cy, scale) {
    context.strokeStyle = '#4da64d';
    context.lineWidth = 3 * scale;
    context.beginPath();
    context.moveTo(cx, cy);
    context.lineTo(cx, cy - 14 * scale);
    context.stroke();
    ellipse(cx - 6 * scale, cy - 16 * scale, 7 * scale, 4 * scale, '#7ec850');
    ellipse(cx + 6 * scale, cy - 16 * scale, 7 * scale, 4 * scale, '#7ec850');
  }

  function drawBush(cx, cy, scale, leaf) {
    ellipse(cx, cy - 8 * scale, 22 * scale, 14 * scale, leaf);
    ellipse(cx - 14 * scale, cy - 2 * scale, 14 * scale, 10 * scale, leaf);
    ellipse(cx + 14 * scale, cy - 2 * scale, 14 * scale, 10 * scale, leaf);
  }

  function drawMature(cx, cy, scale, crop) {
    const leaf = crop.leaf;
    const fruit = crop.fruit;
    if (crop.id === 'lettuce') {
      circle(cx, cy - 10 * scale, 20 * scale, fruit);
      circle(cx, cy - 14 * scale, 12 * scale, '#c8f169');
    } else if (crop.id === 'carrot') {
      drawBush(cx, cy + 6 * scale, scale * 0.8, leaf);
      context.fillStyle = fruit;
      context.beginPath();
      context.moveTo(cx - 10 * scale, cy - 2 * scale);
      context.lineTo(cx + 10 * scale, cy - 2 * scale);
      context.lineTo(cx, cy + 22 * scale);
      context.closePath();
      context.fill();
    } else if (crop.id === 'strawberry') {
      drawBush(cx, cy, scale, leaf);
      circle(cx - 12 * scale, cy - 4 * scale, 7 * scale, fruit);
      circle(cx + 10 * scale, cy - 8 * scale, 7 * scale, fruit);
      circle(cx, cy + 4 * scale, 7 * scale, fruit);
    } else if (crop.id === 'tomato') {
      context.strokeStyle = leaf;
      context.lineWidth = 4 * scale;
      context.beginPath();
      context.moveTo(cx, cy + 12 * scale);
      context.lineTo(cx, cy - 22 * scale);
      context.stroke();
      circle(cx - 12 * scale, cy - 10 * scale, 9 * scale, fruit);
      circle(cx + 11 * scale, cy - 16 * scale, 9 * scale, fruit);
      circle(cx, cy - 2 * scale, 9 * scale, fruit);
    } else if (crop.id === 'corn') {
      context.strokeStyle = leaf;
      context.lineWidth = 5 * scale;
      context.beginPath();
      context.moveTo(cx, cy + 14 * scale);
      context.lineTo(cx, cy - 30 * scale);
      context.stroke();
      ellipse(cx - 10 * scale, cy - 12 * scale, 8 * scale, 16 * scale, fruit);
      ellipse(cx + 10 * scale, cy - 12 * scale, 8 * scale, 16 * scale, fruit);
    } else if (crop.id === 'pumpkin') {
      circle(cx, cy - 6 * scale, 22 * scale, fruit);
      context.strokeStyle = '#d84315';
      context.lineWidth = 2 * scale;
      context.beginPath();
      context.arc(cx, cy - 6 * scale, 14 * scale, -1.2, 1.2);
      context.stroke();
      context.beginPath();
      context.arc(cx, cy - 6 * scale, 14 * scale, Math.PI - 1.2, Math.PI + 1.2);
      context.stroke();
    }
  }

  function drawPlant(plot, world) {
    const rect = plotRect(plot.col, plot.row);
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height - 26;
    const stage = world.stageOf(plot);
    const crop = world.cropDef(plot);
    if (crop === null) return;
    const scale = 1.1;
    if (stage === 0) {
      circle(cx - 10, cy, 3, '#5d4037');
      circle(cx, cy - 3, 3, '#5d4037');
      circle(cx + 10, cy, 3, '#5d4037');
    } else if (stage === 1) {
      drawSprout(cx, cy, scale);
    } else if (stage === 2) {
      drawBush(cx, cy, scale, crop.leaf);
    } else {
      drawMature(cx, cy, scale, crop);
    }
    if (plot.crop.pest) {
      circle(cx + 18, cy - 26, 6, '#3e2723');
      context.strokeStyle = '#3e2723';
      context.lineWidth = 2;
      for (let leg = -1; leg <= 1; leg += 1) {
        context.beginPath();
        context.moveTo(cx + 18 + leg * 4, cy - 22);
        context.lineTo(cx + 18 + leg * 7, cy - 14);
        context.stroke();
      }
    }
  }

  function drawWeed(plot) {
    const rect = plotRect(plot.col, plot.row);
    const cx = rect.x + rect.width / 2;
    const cy = rect.y + rect.height - 26;
    context.strokeStyle = '#33691e';
    context.lineWidth = 3;
    for (const dx of [-14, -5, 5, 14]) {
      context.beginPath();
      context.moveTo(cx + dx, cy);
      context.lineTo(cx + dx * 1.4, cy - 26 - Math.abs(dx));
      context.stroke();
    }
  }

  function drawPlot(plot, world, hovered) {
    const rect = plotRect(plot.col, plot.row);
    const wet = plot.moisture > 0;
    context.fillStyle = plot.kind === 'grass' ? PALETTE.grass : (wet ? PALETTE.soilWet : PALETTE.soilTilled);
    context.strokeStyle = PALETTE.bedEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(rect.x, rect.y, rect.width, rect.height, 8);
    context.fill();
    context.stroke();
    if (plot.kind === 'grass') {
      context.strokeStyle = '#7cb342';
      context.lineWidth = 2;
      for (let i = 0; i < 5; i += 1) {
        const bx = rect.x + 18 + i * 22;
        context.beginPath();
        context.moveTo(bx, rect.y + rect.height - 18);
        context.lineTo(bx + 4, rect.y + rect.height - 34);
        context.stroke();
      }
    }
    if (plot.kind === 'soil' && wet) {
      circle(rect.x + rect.width - 16, rect.y + 14, 4, '#4fc3f7');
      circle(rect.x + rect.width - 28, rect.y + 20, 3, '#4fc3f7');
    }
    if (plot.crop) drawPlant(plot, world);
    if (plot.weed) drawWeed(plot);
    if (plot.crop && world.isMature(plot)) {
      context.fillStyle = '#fff176';
      context.beginPath();
      context.arc(rect.x + 16, rect.y + 14, 9, 0, Math.PI * 2);
      context.fill();
      text('!', rect.x + 16, rect.y + 18, 14, '#2e2a1f', 'center', true);
    }
    if (hovered) {
      context.strokeStyle = PALETTE.highlight;
      context.lineWidth = 4;
      context.beginPath();
      context.roundRect(rect.x - 2, rect.y - 2, rect.width + 4, rect.height + 4, 10);
      context.stroke();
    }
  }

  // ---- the gardener, watering can in hand ----

  function drawGardener(x, y, tool, watering) {
    // A small gardener seen from the side: straw hat, green apron, boots.
    context.fillStyle = '#5d4037';
    context.fillRect(x - 9, y + 12, 7, 14);
    context.fillRect(x + 3, y + 12, 7, 14);
    context.fillStyle = '#2e7d32';
    context.fillRect(x - 11, y - 8, 22, 22);
    circle(x, y - 16, 10, '#f2c9a0');
    context.fillStyle = '#f2c94c';
    ellipse(x, y - 22, 15, 5, '#f2c94c');
    context.fillRect(x - 6, y - 30, 12, 8);
    if (tool === 'can') {
      // The watering can, held out in front, spout tipped down.
      context.fillStyle = '#42a5f5';
      context.beginPath();
      context.roundRect(x + 12, y - 6, 20, 14, 4);
      context.fill();
      context.strokeStyle = '#42a5f5';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 30, y - 2);
      context.lineTo(x + 42, y + 8);
      context.stroke();
      context.beginPath();
      context.arc(x + 10, y - 4, 7, Math.PI * 0.5, Math.PI * 1.5);
      context.stroke();
      if (watering) {
        context.fillStyle = '#4fc3f7';
        for (let i = 0; i < 5; i += 1) {
          circle(x + 44 + i * 3, y + 14 + i * 9, 2.5, '#4fc3f7');
        }
      }
    } else if (tool === 'hoe') {
      context.strokeStyle = '#8d6e63';
      context.lineWidth = 4;
      context.beginPath();
      context.moveTo(x + 12, y - 6);
      context.lineTo(x + 30, y + 10);
      context.stroke();
      context.fillStyle = '#b0bec5';
      context.fillRect(x + 28, y + 8, 12, 5);
    } else if (tool === 'hand') {
      circle(x + 16, y + 2, 6, '#f2c9a0');
    } else {
      // Seeds: a small packet in hand.
      context.fillStyle = '#fff176';
      context.fillRect(x + 12, y - 4, 12, 16);
      context.fillStyle = '#7ec850';
      context.fillRect(x + 14, y - 1, 8, 6);
    }
  }

  // ---- HUD, calendar, sidebar, bottom bar ----

  function drawTopBar(world, score, best) {
    const state = world.state;
    const season = seasonOf(state.day);
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, 0, FIELD.width, TOP_BAR.height);
    context.fillStyle = SEASON_COLOURS[season];
    context.fillRect(0, TOP_BAR.height - 4, FIELD.width, 4);
    text('Sunpatch Garden', 24, 36, 26, PALETTE.text, 'left', true);
    circle(330, 28, 11, PALETTE.coin);
    text('$', 330, 32, 15, '#7a5c00', 'center', true);
    text(`${state.coins} coins`, 348, 36, 22, PALETTE.text, 'left', true);
    text(`Day ${state.day} of ${TOTAL_DAYS}  ·  ${season}`, 640, 36, 22, PALETTE.text, 'center', true);
    text(`Score ${score}`, 1000, 36, 22, PALETTE.text, 'left', true);
    text(`Best ${best}`, 1160, 36, 20, PALETTE.muted, 'left');
  }

  function weatherGlyph(weather, x, y) {
    if (weather === 'rain') {
      context.fillStyle = '#4fc3f7';
      circle(x - 4, y + 6, 2.5, '#4fc3f7');
      circle(x + 4, y + 6, 2.5, '#4fc3f7');
      ellipse(x, y - 2, 9, 6, '#90a4ae');
    } else if (weather === 'cloudy') {
      ellipse(x, y, 10, 6, '#90a4ae');
    } else if (weather === 'heat') {
      context.strokeStyle = '#e8822e';
      context.lineWidth = 2;
      context.beginPath();
      context.moveTo(x - 6, y + 6);
      context.lineTo(x - 2, y - 4);
      context.lineTo(x + 2, y + 6);
      context.lineTo(x + 6, y - 4);
      context.stroke();
    } else {
      circle(x, y, 6, '#f2c94c');
    }
  }

  function drawCalendar(world) {
    const state = world.state;
    const cellWidth = CALENDAR.width / TOTAL_DAYS;
    for (let day = 1; day <= TOTAL_DAYS; day += 1) {
      const season = seasonOf(day);
      const x = CALENDAR.x + (day - 1) * cellWidth;
      context.fillStyle = SEASON_COLOURS[season];
      context.globalAlpha = day === state.day ? 1 : 0.45;
      context.fillRect(x + 1, CALENDAR.y, cellWidth - 2, CALENDAR.height);
      context.globalAlpha = 1;
      text(String(day), x + cellWidth / 2, CALENDAR.y + 14, 11, '#2e2a1f', 'center', day === state.day);
      weatherGlyph(world.forecast(day), x + cellWidth / 2, CALENDAR.y + 27);
      if (day === state.day) {
        context.strokeStyle = '#2e2a1f';
        context.lineWidth = 3;
        context.strokeRect(x + 1, CALENDAR.y, cellWidth - 2, CALENDAR.height);
      }
    }
    for (let index = 0; index < SEASONS.length; index += 1) {
      const x = CALENDAR.x + index * DAYS_PER_SEASON * cellWidth;
      text(SEASONS[index], x + 4, CALENDAR.y + CALENDAR.height + 13, 12, PALETTE.muted, 'left');
    }
  }

  function drawTools(ui) {
    panel(SIDEBAR.x, TOOLS_PANEL.y, SIDEBAR.width, TOOLS_PANEL.height);
    text('Tools', SIDEBAR.x + 12, TOOLS_PANEL.y + 22, 16, PALETTE.text, 'left', true);
    for (let index = 0; index < TOOLS.length; index += 1) {
      const rect = toolRect(index);
      const selected = ui.tool === TOOLS[index].id;
      context.fillStyle = selected ? '#c8e6c9' : '#f1ead6';
      context.strokeStyle = selected ? PALETTE.good : PALETTE.panelEdge;
      context.lineWidth = selected ? 3 : 1;
      context.beginPath();
      context.roundRect(rect.x, rect.y, rect.width, rect.height, 8);
      context.fill();
      context.stroke();
      text(TOOLS[index].name, rect.x + rect.width / 2, rect.y + 20, 14, PALETTE.text, 'center', true);
      text(`[${TOOLS[index].key}]`, rect.x + rect.width / 2, rect.y + 38, 12, PALETTE.muted, 'center');
    }
  }

  function drawSeeds(world, ui) {
    const state = world.state;
    panel(SIDEBAR.x, SEEDS_PANEL.y, SIDEBAR.width, SEEDS_PANEL.height);
    text('Seed packets', SIDEBAR.x + 12, SEEDS_PANEL.y + 22, 16, PALETTE.text, 'left', true);
    text('click a row to pick it, Buy to stock up', SIDEBAR.x + SIDEBAR.width - 12, SEEDS_PANEL.y + 22, 12, PALETTE.muted, 'right');
    for (let index = 0; index < CROPS.length; index += 1) {
      const crop = CROPS[index];
      const rect = seedRowRect(index);
      const selected = ui.seed === index;
      if (selected) {
        context.fillStyle = '#fff9c4';
        context.fillRect(rect.x, rect.y, rect.width, rect.height);
      }
      circle(rect.x + 10, rect.y + 13, 7, crop.fruit);
      const seasonOk = crop.seasons.includes(seasonOf(state.day));
      text(crop.name, rect.x + 24, rect.y + 18, 15, PALETTE.text, 'left', selected);
      text(`${crop.days}d`, rect.x + 130, rect.y + 18, 13, PALETTE.muted, 'left');
      text(seasonOk ? 'in season' : 'off season', rect.x + 168, rect.y + 18, 12, seasonOk ? PALETTE.good : '#c0392b', 'left');
      text(`x${state.seeds[crop.id]}`, rect.x + 258, rect.y + 18, 14, PALETTE.text, 'right', true);
      context.fillStyle = '#e8f5e9';
      context.strokeStyle = PALETTE.good;
      context.lineWidth = 1;
      context.beginPath();
      context.roundRect(rect.x + rect.width - 52, rect.y + 1, 52, 24, 6);
      context.fill();
      context.stroke();
      text(`Buy $${crop.price}`, rect.x + rect.width - 26, rect.y + 18, 12, PALETTE.good, 'center', true);
    }
  }

  function drawHarvest(world) {
    const state = world.state;
    panel(SIDEBAR.x, HARVEST_PANEL.y, SIDEBAR.width, HARVEST_PANEL.height);
    text('Harvest crate', SIDEBAR.x + 12, HARVEST_PANEL.y + 22, 16, PALETTE.text, 'left', true);
    text('click a row to sell one', SIDEBAR.x + SIDEBAR.width - 12, HARVEST_PANEL.y + 22, 12, PALETTE.muted, 'right');
    for (let index = 0; index < CROPS.length; index += 1) {
      const crop = CROPS[index];
      const rect = harvestRowRect(index);
      circle(rect.x + 10, rect.y + 8, 6, crop.fruit);
      text(crop.name, rect.x + 24, rect.y + 13, 13, PALETTE.text, 'left');
      text(`x${state.harvest[crop.id]}`, rect.x + 150, rect.y + 13, 13, PALETTE.text, 'left', true);
      text(`$${crop.sell} each`, rect.x + rect.width - 4, rect.y + 13, 12, PALETTE.muted, 'right');
    }
    const sellAll = { x: SIDEBAR.x + 12, y: HARVEST_PANEL.y + HARVEST_PANEL.height - 30, width: SIDEBAR.width - 24, height: 24 };
    context.fillStyle = '#fff3e0';
    context.strokeStyle = '#e8822e';
    context.lineWidth = 1;
    context.beginPath();
    context.roundRect(sellAll.x, sellAll.y, sellAll.width, sellAll.height, 6);
    context.fill();
    context.stroke();
    text('Sell all harvest', sellAll.x + sellAll.width / 2, sellAll.y + 17, 13, '#e65100', 'center', true);
  }

  function drawBottomBar(world, ui) {
    const state = world.state;
    const crop = CROPS[ui.seed];
    context.fillStyle = PALETTE.panel;
    context.fillRect(0, BOTTOM.y, FIELD.width, BOTTOM.height);
    context.fillStyle = PALETTE.panelEdge;
    context.fillRect(0, BOTTOM.y, FIELD.width, 2);
    text(state.message, 24, BOTTOM.y + 32, 19, PALETTE.text, 'left');
    const tool = TOOLS.find((item) => item.id === ui.tool);
    text(`Tool: ${tool.name}  ·  Seed: ${crop.name}  ·  Keys 1-4 tools, Q-Y seeds, N end day, P pause`,
      24, BOTTOM.y + 62, 14, PALETTE.muted, 'left');
    text(`Season ${seasonOf(state.day)}: ${seasonDayOf(state.day)} of ${DAYS_PER_SEASON} days. ` +
      `Crops in season grow full speed; out of season they grow half speed and yield one less.`,
      24, BOTTOM.y + 88, 14, PALETTE.muted, 'left');
    context.fillStyle = '#2e7d32';
    context.beginPath();
    context.roundRect(END_DAY_BUTTON.x, END_DAY_BUTTON.y, END_DAY_BUTTON.width, END_DAY_BUTTON.height, 10);
    context.fill();
    text('End day  [N]', END_DAY_BUTTON.x + END_DAY_BUTTON.width / 2, END_DAY_BUTTON.y + 40, 20, '#ffffff', 'center', true);
  }

  function drawPanelScreen(title, lines, prompt) {
    context.fillStyle = 'rgba(44, 58, 46, 0.55)';
    context.fillRect(0, 0, FIELD.width, FIELD.height);
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(x, y, width, height, 14);
    context.fill();
    context.stroke();
    text(title, FIELD.width / 2, y + 64, 40, PALETTE.text, 'center', true);
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 108 + index * 32, 19, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 28, 20, PALETTE.good, 'center', true);
  }

  function hoveredPlot(ui) {
    if (!ui.pointer || !ui.pointer.inside) return null;
    const scale = view.scale;
    const lx = (ui.pointer.x * (window.devicePixelRatio || 1) - view.x) / scale;
    const ly = (ui.pointer.y * (window.devicePixelRatio || 1) - view.y) / scale;
    const hit = hitTest(lx, ly);
    if (hit && hit.type === 'plot') return hit;
    return null;
  }

  /** Paint one frame: the field, the HUD and the panel for the screen the game is on. */
  function draw(world, screen, best, ui) {
    const state = world.state;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.fillStyle = PALETTE.sky;
    context.fillRect(0, 0, FIELD.width, FIELD.height);

    const hover = hoveredPlot(ui);
    for (const plot of state.plots) {
      drawPlot(plot, world, hover !== null && hover.col === plot.col && hover.row === plot.row);
    }
    drawTopBar(world, world.score(), best);
    drawCalendar(world);
    drawTools(ui);
    drawSeeds(world, ui);
    drawHarvest(world);
    drawBottomBar(world, ui);

    if ((screen === SCREEN_PLAY || screen === SCREEN_TITLE) && ui.pointer && ui.pointer.inside) {
      const scale = view.scale;
      const lx = (ui.pointer.x * (window.devicePixelRatio || 1) - view.x) / scale;
      const ly = (ui.pointer.y * (window.devicePixelRatio || 1) - view.y) / scale;
      drawGardener(lx, ly - 14, ui.tool, ui.watering === true);
    }

    if (screen === SCREEN_TITLE) {
      drawPanelScreen('Sunpatch Garden', [
        'Grow a garden through four seasons in 28 days.',
        'Till soil, plant seeds, water them, harvest and sell.',
        'In-season crops grow fast. Rain waters for free. Watch for pests.',
        `Best score so far: ${best}`,
      ], 'Press Space or click to start');
    } else if (screen === SCREEN_PAUSED) {
      drawPanelScreen('Paused', ['The garden will wait for you.'], 'Press P to keep gardening');
    } else if (screen === SCREEN_OVER) {
      const stars = world.score() >= STAR_COINS[2] ? 3 : world.score() >= STAR_COINS[1] ? 2 : world.score() >= STAR_COINS[0] ? 1 : 0;
      drawPanelScreen('The year is done', [
        `Final score: ${world.score()}   ·   Coins earned: ${state.earned}`,
        `Crops harvested: ${state.harvestedKinds.size} kinds   ·   Crops sold: ${state.soldKinds.size} kinds`,
        `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`,
      ], 'Press Space or click to plant a new year');
    }
  }

  /** CSS pixels from a pointer event (relative to the canvas) into logical field pixels. */
  function toLogical(cssX, cssY) {
    const ratio = window.devicePixelRatio || 1;
    return {
      x: (cssX * ratio - view.x) / view.scale,
      y: (cssY * ratio - view.y) / view.scale,
    };
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toLogical };
}
