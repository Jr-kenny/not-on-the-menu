// Not On The Menu: every tuning number, colour and map dimension in one place.
// The world is one long night-time farm, 3840 by 720 logical units, read left to
// right as three zones: the barnyard, the farmyard and the kitchen. The woods
// gate at the far right is the way out. The camera shows a 1280 by 720 window.
(function (global) {
  'use strict';

  var FIELD = { width: 1280, height: 720 };
  var WORLD = { width: 3840, height: 720, wall: 26 };
  var STEP = 1 / 60;

  var ZONES = [
    { name: 'The Barnyard', x0: 0, x1: 1280 },
    { name: 'The Farmyard', x0: 1280, x1: 2560 },
    { name: 'The Kitchen', x0: 2560, x1: 3840 }
  ];

  var TURKEY = {
    radius: 24,
    walkSpeed: 235,
    sneakSpeed: 120,
    sprintSpeed: 360,
    startX: 150,
    startY: 360,
    invulnerableAfterCatch: 2.2,
    feathers: 3
  };

  var FARMER = {
    radius: 26,
    patrolSpeed: 128,
    searchSpeed: 168,
    chaseSpeed: 318,
    visionRange: 330,
    visionHalfAngle: 0.62,
    hiddenVisionScale: 0.34,
    sneakVisionScale: 0.62,
    sprintNoiseRadius: 300,
    walkNoiseRadius: 90,
    catchDistance: 46,
    memorySeconds: 4.5,
    searchSeconds: 5.5,
    suspicionGain: 2.6,
    suspicionDecay: 0.55
  };

  var DAWN = { seconds: 210 };
  var CORN = { radius: 13, points: 10, goldenPoints: 50, throwRange: 260, startAmmo: 2, maxAmmo: 5 };
  var SCORE = { perMetre: 1, nearMiss: 15, zoneBonus: 100, escapeBonus: 250, timeBonusPerSecond: 2 };
  var OVEN = { ventSeconds: 1.1, restSeconds: 1.6, heatRadius: 86 };
  var KNIFE_TRAP = { swingSeconds: 2.4, bladeRadius: 30, armLength: 92 };

  var PALETTE = {
    night: '#1c1a2e',
    barnyard: '#4a3626',
    barnyardDark: '#3d2c1f',
    farmyard: '#3f4a2a',
    farmyardDark: '#354023',
    kitchen: '#5a4a3a',
    kitchenTile: '#6b5844',
    fence: '#7a5a36',
    fenceDark: '#5f452a',
    hay: '#d9a441',
    hayDark: '#b9832f',
    bush: '#4d6b35',
    bushDark: '#3c5529',
    crate: '#8a6a42',
    table: '#9c7a52',
    oven: '#3a3f4a',
    ovenGlow: '#ff7a2f',
    steel: '#d7dde6',
    steelDark: '#9aa5b4',
    turkeyBody: '#8a5230',
    turkeyDark: '#6e3f22',
    tailA: '#a0522d',
    tailB: '#d2691e',
    tailC: '#e8a33c',
    wattle: '#e5534b',
    beak: '#f2c94c',
    farmerCoat: '#5b7a4f',
    farmerHat: '#c9a24b',
    farmerSkin: '#e8b98a',
    vision: 'rgba(242, 201, 76, 0.16)',
    visionAlert: 'rgba(229, 83, 75, 0.22)',
    corn: '#f2c94c',
    golden: '#ffe27a',
    panel: 'rgba(24, 20, 36, 0.92)',
    panelEdge: '#e8a33c',
    text: '#f5efe2',
    muted: '#c9bda6',
    accent: '#ffb347',
    danger: '#ff6b5e',
    good: '#9be15d',
    woods: '#2e5d3a',
    dawnSky: '#f7b267'
  };

  var FONT = 'Verdana, Geneva, system-ui, sans-serif';
  var TITLE_FONT = 'Georgia, "Times New Roman", serif';
  var BEST_KEY = 'not-on-the-menu.best';

  var api = {
    FIELD: FIELD, WORLD: WORLD, STEP: STEP, ZONES: ZONES, TURKEY: TURKEY,
    FARMER: FARMER, DAWN: DAWN, CORN: CORN, SCORE: SCORE, OVEN: OVEN,
    KNIFE_TRAP: KNIFE_TRAP, PALETTE: PALETTE, FONT: FONT, TITLE_FONT: TITLE_FONT,
    BEST_KEY: BEST_KEY
  };
  global.TG = global.TG || {};
  global.TG.config = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
