// A tiny deterministic random-number generator (mulberry32). The screenshot
// scenes use it so the same seed always stages the same frame; interactive
// play uses Math.random instead.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A random helper in the range [min, max).
export function range(rng, min, max) {
  return min + rng() * (max - min);
}

// Pick one element of an array.
export function pick(rng, list) {
  return list[Math.floor(rng() * list.length)];
}
