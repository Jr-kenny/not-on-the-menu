// A small seeded random number generator (mulberry32). The same seed always
// builds the same farm and the same screenshot scenes, so every render is
// repeatable and the headless playtest can replay a run exactly.
(function (global) {
  'use strict';

  function createRandom(seed) {
    var a = seed | 0;
    return function random() {
      a = (a + 0x6d2b79f5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function range(random, min, max) {
    return min + random() * (max - min);
  }

  function pick(random, list) {
    return list[Math.floor(random() * list.length) % list.length];
  }

  var api = { createRandom: createRandom, range: range, pick: pick };
  global.TG = global.TG || {};
  global.TG.random = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
