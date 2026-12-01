# Sunpatch Garden

A gardening game for make.fun: grow a garden through four seasons in 28 days, till soil, plant seeds, water them, harvest and sell.

[![make.fun](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/competitions/best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/dankurniaone/best-gardening-game-20261201-2200/rank.svg)](https://make.fun/competitions/best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/dankurniaone/best-gardening-game-20261201-2200/reward.svg)](https://make.fun/competitions/best-gardening-game-20261201-2200)

## How to play

Open `game/index.html` in a desktop browser, or run `node serve.ts` and open http://localhost:8080.

Pick a tool (keys 1-4 or click the sidebar), then click a plot: hoe to till grass into soil, seeds to plant, watering can to water, hand to harvest ripe crops, pull weeds and squash pests. Buy seed packets and sell harvest in the sidebar. Press N (or the End day button) to end the day: crops grow where the soil is wet, rain waters for free, heat dries plots out. The year runs 28 days across Spring, Summer, Autumn and Winter.

Six crops grow on different schedules and pay different prices: lettuce and carrot are quick and cheap, strawberry and tomato pay well in their seasons, corn takes longer, pumpkin takes the longest and pays the most. Crops planted out of season grow at half speed and yield one less, so the choice of what to plant now and what the season rewards is the whole game. Pests show up more often as the year goes on, and weeds creep onto empty tilled plots.

## What is in here

- `game/index.html` plus `game/src/`: the game, plain canvas and ES modules, no libraries and no network requests. `config.js` holds the tuning, `world.js` the rules, `render.js` the drawing, `input.js` the controls, `sound.js` the bleeps, `shots.js` the staged screenshot scenes, `main.js` the loop.
- `main.ts`: the Node 22 entrypoint that copies `game/` and `screenshots/` to `/output` and writes the dossier.
- `vendor/makefun-game.ts`: the kit's library, unchanged.
- `screenshots/`: four real renders of the game's own code.

## License

MIT. See LICENSE.
