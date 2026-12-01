// Sunpatch Garden: every tuning number, crop, season and colour in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A year is four seasons of seven days. The game ends after day 28. */
export const DAYS_PER_SEASON = 7;
export const SEASONS = ['Spring', 'Summer', 'Autumn', 'Winter'];
export const TOTAL_DAYS = 28;

export const START_COINS = 40;

/** Weather for a day: what it does to every plot's moisture overnight. */
export const WEATHER = {
  sunny: { label: 'Sunny', water: 0 },
  rain: { label: 'Rain', water: 2 },
  cloudy: { label: 'Cloudy', water: 0 },
  heat: { label: 'Heatwave', water: -1 },
};

/**
 * The six crops. days is how many watered days to maturity; price is what a
 * seed packet costs; sell is what one harvested unit pays; yield is how many
 * units a mature plant gives; seasons lists where it grows at full speed.
 * Out of season a crop still grows, at half speed, and yields one unit less.
 */
export const CROPS = [
  { id: 'lettuce', name: 'Lettuce', days: 2, price: 3, sell: 7, yield: 2, seasons: ['Spring', 'Autumn'], leaf: '#7ec850', fruit: '#a8e063' },
  { id: 'carrot', name: 'Carrot', days: 3, price: 4, sell: 9, yield: 2, seasons: ['Spring', 'Autumn'], leaf: '#4da64d', fruit: '#e8822e' },
  { id: 'strawberry', name: 'Strawberry', days: 4, price: 8, sell: 18, yield: 3, seasons: ['Spring', 'Summer'], leaf: '#3f9142', fruit: '#e63946' },
  { id: 'tomato', name: 'Tomato', days: 4, price: 7, sell: 16, yield: 3, seasons: ['Summer'], leaf: '#3e7d32', fruit: '#d62828' },
  { id: 'corn', name: 'Corn', days: 5, price: 9, sell: 22, yield: 3, seasons: ['Summer', 'Autumn'], leaf: '#558b2f', fruit: '#f2c94c' },
  { id: 'pumpkin', name: 'Pumpkin', days: 6, price: 12, sell: 30, yield: 2, seasons: ['Autumn'], leaf: '#33691e', fruit: '#ef6c00' },
];

export const SEASON_COLOURS = {
  Spring: '#8fce6e',
  Summer: '#f2c94c',
  Autumn: '#e8822e',
  Winter: '#7fb3d5',
};

/** The garden grid: four beds of six plots. */
export const GRID = { cols: 6, rows: 4, x: 24, y: 112, plot: 128, gap: 8, plotHeight: 108 };

/** Tools, in the order their keys select them. */
export const TOOLS = [
  { id: 'hoe', name: 'Hoe', key: '1', hint: 'till a grass plot' },
  { id: 'seed', name: 'Seeds', key: '2', hint: 'plant the chosen seed' },
  { id: 'can', name: 'Watering can', key: '3', hint: 'water a plot' },
  { id: 'hand', name: 'Hand', key: '4', hint: 'harvest, pull weeds, squash pests' },
];

export const PALETTE = {
  backdrop: '#2c3a2e',
  sky: '#f7f3e3',
  panel: '#fffdf5',
  panelEdge: '#d8cfae',
  text: '#2e2a1f',
  muted: '#7a7263',
  soil: '#8a5a33',
  soilTilled: '#6e4525',
  soilWet: '#54331b',
  grass: '#9ccb6a',
  bedEdge: '#5d4037',
  gold: '#b8860b',
  coin: '#f2c94c',
  danger: '#c0392b',
  good: '#2e7d32',
  highlight: '#fff176',
};

export const FONT = '"Trebuchet MS", "Segoe UI", system-ui, sans-serif';

/** Where the best score is kept between visits (this browser only). */
export const BEST_KEY = 'sunpatch-garden.best';

/** Coins for a finished year: the stars on the season summary. */
export const STAR_COINS = [300, 700, 1200];
