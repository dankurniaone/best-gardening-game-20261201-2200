// A small seeded random source (mulberry32) so a screenshot seed always stages
// the same garden. The world takes one of these at creation and never touches
// Math.random, which keeps staged scenes and playtests repeatable.

export function createRandom(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick one entry of `list` with the seeded source. */
export function pick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** An integer from 0 to `max` inclusive, with the seeded source. */
export function roll(random, max) {
  return Math.floor(random() * (max + 1));
}
