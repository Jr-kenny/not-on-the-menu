// The farm itself and its rules: the three zones, fences, hay, the oven,
// swinging carving-knife traps, corn, checkpoints and the woods gate.
// stepWorld advances one fixed step from a plain input object and returns
// event flags, so the browser loop, the screenshot scenes and the headless
// playtest all drive the exact same rules.
(function (global) {
  'use strict';

  var C = global.TG.config;
  var FIELD = C.FIELD, WORLD = C.WORLD, ZONES = C.ZONES, TURKEY = C.TURKEY;
  var DAWN = C.DAWN, CORN = C.CORN, SCORE = C.SCORE, OVEN = C.OVEN, KNIFE_TRAP = C.KNIFE_TRAP;

  var EVENT_SPOTTED = 1;
  var EVENT_CAUGHT = 2;
  var EVENT_CORN = 4;
  var EVENT_GOLDEN = 8;
  var EVENT_ZONE = 16;
  var EVENT_ESCAPED = 32;
  var EVENT_DAWN = 64;
  var EVENT_THROWN = 128;
  var EVENT_BURNED = 256;
  var EVENT_NEAR_MISS = 512;

  function box(x, y, w, h, kind, solid, blocksSight) {
    return { x: x, y: y, w: w, h: h, kind: kind, solid: !!solid, blocksSight: !!blocksSight };
  }

  function buildFarm() {
    var solids = [];
    var hides = [];
    var corns = [];
    var ovens = [];
    var knives = [];
    // Barnyard: fence runs, hay bales to hide in, crates for cover.
    solids.push(box(420, 90, 260, 26, 'fence', true, false));
    solids.push(box(420, 604, 260, 26, 'fence', true, false));
    solids.push(box(820, 300, 26, 220, 'fence', true, false));
    solids.push(box(180, 500, 90, 90, 'crate', true, true));
    solids.push(box(1020, 130, 90, 90, 'crate', true, true));
    hides.push(box(560, 330, 120, 90, 'hay', false, false));
    hides.push(box(980, 520, 120, 90, 'hay', false, false));
    hides.push(box(240, 150, 110, 80, 'hay', false, false));
    // Farmyard: hedges, a long fence with a gap, more hay and bushes.
    solids.push(box(1560, 60, 26, 260, 'fence', true, false));
    solids.push(box(1560, 420, 26, 240, 'fence', true, false));
    solids.push(box(1980, 240, 300, 26, 'fence', true, false));
    solids.push(box(2220, 470, 110, 110, 'crate', true, true));
    solids.push(box(1760, 520, 90, 90, 'crate', true, true));
    hides.push(box(1680, 300, 130, 95, 'bush', false, false));
    hides.push(box(2100, 120, 120, 90, 'hay', false, false));
    hides.push(box(2380, 560, 130, 95, 'bush', false, false));
    // Kitchen: counters, tables, the oven and two swinging carving knives.
    solids.push(box(2820, 90, 340, 60, 'counter', true, true));
    solids.push(box(2820, 570, 340, 60, 'counter', true, true));
    solids.push(box(3320, 300, 170, 90, 'table', true, true));
    solids.push(box(2980, 300, 120, 90, 'table', true, true));
    ovens.push({ x: 3260, y: 130, w: 120, h: 110, phase: 0 });
    ovens.push({ x: 3260, y: 480, w: 120, h: 110, phase: 1.35 });
    solids.push(box(3260, 130, 120, 110, 'oven', true, true));
    solids.push(box(3260, 480, 120, 110, 'oven', true, true));
    knives.push({ x: 3150, y: 360, phase: 0 });
    knives.push({ x: 3560, y: 360, phase: 1.2 });
    hides.push(box(2680, 560, 120, 90, 'hay', false, false));
    hides.push(box(3620, 120, 120, 90, 'bush', false, false));

    var cornSpots = [
      [340, 360, false], [640, 180, false], [640, 540, false], [900, 360, true],
      [1150, 200, false], [1450, 360, false], [1750, 180, false], [2050, 540, true],
      [2320, 300, false], [2500, 180, false], [2720, 360, false], [3050, 200, false],
      [3050, 520, false], [3400, 360, true], [3660, 540, false]
    ];
    for (var i = 0; i < cornSpots.length; i += 1) {
      corns.push({ x: cornSpots[i][0], y: cornSpots[i][1], golden: cornSpots[i][2], taken: false });
    }
    return { solids: solids, hides: hides, corns: corns, ovens: ovens, knives: knives };
  }

  function createWorld(random, brain) {
    var farm = buildFarm();
    var turkey = {
      x: TURKEY.startX, y: TURKEY.startY, radius: TURKEY.radius,
      angle: 0, moving: false, sprinting: false, sneaking: false,
      hidden: false, invulnerable: 0, waddle: 0
    };
    var state = {
      turkey: turkey,
      solids: farm.solids, hides: farm.hides, corns: farm.corns,
      ovens: farm.ovens, knives: farm.knives,
      score: 0, feathers: TURKEY.feathers, ammo: CORN.startAmmo,
      elapsed: 0, dawnLeft: DAWN.seconds, zone: 0, furthestX: TURKEY.startX,
      checkpoints: [TURKEY.startX, 1360, 2640],
      outcome: '', shake: 0, banner: '', bannerTimer: 0,
      nearMissArmed: true, thrownCorn: null, particles: []
    };

    function zoneOf(x) {
      if (x < ZONES[1].x0) return 0;
      if (x < ZONES[2].x0) return 1;
      return 2;
    }

    function reset() {
      turkey.x = TURKEY.startX;
      turkey.y = TURKEY.startY;
      turkey.angle = 0;
      turkey.invulnerable = 0;
      turkey.hidden = false;
      for (var i = 0; i < state.corns.length; i += 1) state.corns[i].taken = false;
      state.score = 0;
      state.feathers = TURKEY.feathers;
      state.ammo = CORN.startAmmo;
      state.elapsed = 0;
      state.dawnLeft = DAWN.seconds;
      state.zone = 0;
      state.furthestX = TURKEY.startX;
      state.outcome = '';
      state.shake = 0;
      state.banner = '';
      state.bannerTimer = 0;
      state.thrownCorn = null;
      state.particles.length = 0;
      brain.reset(0);
    }

    function collides(x, y, radius) {
      for (var i = 0; i < state.solids.length; i += 1) {
        var s = state.solids[i];
        if (!s.solid) continue;
        var nearX = Math.max(s.x, Math.min(x, s.x + s.w));
        var nearY = Math.max(s.y, Math.min(y, s.y + s.h));
        var dx = x - nearX;
        var dy = y - nearY;
        if (dx * dx + dy * dy < radius * radius) return true;
      }
      return false;
    }

    function insideHide(x, y) {
      for (var i = 0; i < state.hides.length; i += 1) {
        var h = state.hides[i];
        if (x > h.x && x < h.x + h.w && y > h.y && y < h.y + h.h) return true;
      }
      return false;
    }

    function knifeBlade(knife, time) {
      var swing = Math.sin((time / KNIFE_TRAP.swingSeconds) * Math.PI * 2 + knife.phase);
      var angle = swing * 1.05;
      return {
        x: knife.x + Math.sin(angle) * KNIFE_TRAP.armLength,
        y: knife.y + Math.cos(angle) * KNIFE_TRAP.armLength * 0.55,
        angle: angle
      };
    }

    function ovenVenting(oven, time) {
      var cycle = OVEN.ventSeconds + OVEN.restSeconds;
      return ((time + oven.phase) % cycle) < OVEN.ventSeconds;
    }

    function burst(x, y, colour, count) {
      for (var i = 0; i < count; i += 1) {
        var a = random() * Math.PI * 2;
        var speed = 40 + random() * 130;
        state.particles.push({
          x: x, y: y, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed - 30,
          life: 0.7 + random() * 0.5, colour: colour, size: 3 + random() * 4
        });
      }
      if (state.particles.length > 220) state.particles.splice(0, state.particles.length - 220);
    }

    function showBanner(text, seconds) {
      state.banner = text;
      state.bannerTimer = seconds;
    }

    // input: { moveX, moveY, sprint, sneak, throwCorn } with move in -1..1.
    function stepWorld(dt, input) {
      var events = 0;
      if (state.outcome) return events;
      state.elapsed += dt;
      state.dawnLeft = Math.max(0, DAWN.seconds - state.elapsed);
      if (state.bannerTimer > 0) state.bannerTimer = Math.max(0, state.bannerTimer - dt);
      if (state.shake > 0) state.shake = Math.max(0, state.shake - dt * 2.2);
      if (turkey.invulnerable > 0) turkey.invulnerable = Math.max(0, turkey.invulnerable - dt);

      var moveX = input.moveX || 0;
      var moveY = input.moveY || 0;
      var len = Math.sqrt(moveX * moveX + moveY * moveY);
      if (len > 1) { moveX /= len; moveY /= len; len = 1; }
      turkey.moving = len > 0.08;
      turkey.sneaking = !!input.sneak && turkey.moving;
      turkey.sprinting = !!input.sprint && turkey.moving && !turkey.sneaking;
      var speed = turkey.sneaking ? TURKEY.sneakSpeed : turkey.sprinting ? TURKEY.sprintSpeed : TURKEY.walkSpeed;
      if (turkey.moving) {
        turkey.angle = Math.atan2(moveY, moveX);
        turkey.waddle += dt * (turkey.sprinting ? 16 : 10);
        var nextX = turkey.x + moveX * speed * dt;
        var nextY = turkey.y + moveY * speed * dt;
        nextX = Math.max(WORLD.wall + turkey.radius, Math.min(WORLD.width - WORLD.wall - turkey.radius, nextX));
        nextY = Math.max(WORLD.wall + turkey.radius, Math.min(WORLD.height - WORLD.wall - turkey.radius, nextY));
        if (!collides(nextX, turkey.y, turkey.radius)) turkey.x = nextX;
        if (!collides(turkey.x, nextY, turkey.radius)) turkey.y = nextY;
      }
      turkey.hidden = insideHide(turkey.x, turkey.y) && !turkey.sprinting;

      if (turkey.x > state.furthestX) {
        state.score += Math.floor((turkey.x - state.furthestX) / 10) * SCORE.perMetre;
        state.furthestX = turkey.x;
      }
      var zone = zoneOf(turkey.x);
      if (zone > state.zone) {
        state.zone = zone;
        state.score += SCORE.zoneBonus;
        brain.setBeat(zone);
        showBanner(ZONES[zone].name, 2.2);
        events |= EVENT_ZONE;
      }

      if (input.throwCorn && state.ammo > 0 && !state.thrownCorn) {
        state.ammo -= 1;
        var tx = turkey.x + Math.cos(turkey.angle) * CORN.throwRange;
        var ty = turkey.y + Math.sin(turkey.angle) * CORN.throwRange;
        state.thrownCorn = { x: tx, y: ty, fromX: turkey.x, fromY: turkey.y, t: 0 };
        events |= EVENT_THROWN;
      }
      if (state.thrownCorn) {
        state.thrownCorn.t += dt * 2.4;
        if (state.thrownCorn.t >= 1) {
          brain.investigate(state.thrownCorn.x, state.thrownCorn.y);
          burst(state.thrownCorn.x, state.thrownCorn.y, C.PALETTE.corn, 8);
          state.thrownCorn = null;
        }
      }

      var gateX = state.zone < 2 ? ZONES[state.zone + 1].x0 : WORLD.width - 120;
      var farmerEvents = brain.step(dt, turkey, state.solids, gateX);
      if (farmerEvents & 1) {
        showBanner('SPOTTED!', 1.4);
        events |= EVENT_SPOTTED;
      }
      if (farmerEvents & 2) {
        state.feathers -= 1;
        state.shake = 1;
        burst(turkey.x, turkey.y, C.PALETTE.tailC, 16);
        events |= EVENT_CAUGHT;
        if (state.feathers <= 0) {
          state.outcome = 'caught';
          showBanner('CAUGHT!', 3);
        } else {
          showBanner('CAUGHT! A feather gone', 1.8);
          turkey.x = state.checkpoints[state.zone];
          turkey.y = 360;
          turkey.invulnerable = TURKEY.invulnerableAfterCatch;
          brain.reset(state.zone);
        }
      }

      // Near miss: the farmer close but not catching, once per approach.
      var farmer = brain.farmer;
      var gap = Math.sqrt((farmer.x - turkey.x) * (farmer.x - turkey.x) + (farmer.y - turkey.y) * (farmer.y - turkey.y));
      if (gap > 150) state.nearMissArmed = true;
      if (state.nearMissArmed && gap < 92 && gap >= C.FARMER.catchDistance && farmer.state === 'chase' && turkey.invulnerable <= 0) {
        state.score += SCORE.nearMiss;
        state.nearMissArmed = false;
        showBanner('NEAR MISS +' + SCORE.nearMiss, 1.1);
        events |= EVENT_NEAR_MISS;
      }

      for (var i = 0; i < state.corns.length; i += 1) {
        var corn = state.corns[i];
        if (corn.taken) continue;
        var dx = corn.x - turkey.x;
        var dy = corn.y - turkey.y;
        if (dx * dx + dy * dy < (CORN.radius + turkey.radius) * (CORN.radius + turkey.radius)) {
          corn.taken = true;
          state.score += corn.golden ? CORN.goldenPoints : CORN.points;
          state.ammo = Math.min(CORN.maxAmmo, state.ammo + 1);
          burst(corn.x, corn.y, corn.golden ? C.PALETTE.golden : C.PALETTE.corn, 10);
          events |= corn.golden ? EVENT_GOLDEN : EVENT_CORN;
        }
      }

      for (var k = 0; k < state.knives.length; k += 1) {
        var blade = knifeBlade(state.knives[k], state.elapsed);
        var bdx = blade.x - turkey.x;
        var bdy = blade.y - turkey.y;
        if (bdx * bdx + bdy * bdy < (KNIFE_TRAP.bladeRadius + turkey.radius * 0.7) * (KNIFE_TRAP.bladeRadius + turkey.radius * 0.7) && turkey.invulnerable <= 0) {
          state.feathers -= 1;
          state.shake = 1;
          turkey.invulnerable = TURKEY.invulnerableAfterCatch;
          burst(turkey.x, turkey.y, C.PALETTE.steel, 12);
          events |= EVENT_CAUGHT;
          if (state.feathers <= 0) state.outcome = 'caught';
          else showBanner('THE KNIFE! A feather gone', 1.8);
        }
      }

      for (var o = 0; o < state.ovens.length; o += 1) {
        var oven = state.ovens[o];
        if (!ovenVenting(oven, state.elapsed)) continue;
        var cx = oven.x + oven.w / 2;
        var cy = oven.y + oven.h / 2;
        var odx = cx - turkey.x;
        var ody = cy - turkey.y;
        if (odx * odx + ody * ody < OVEN.heatRadius * OVEN.heatRadius && turkey.invulnerable <= 0) {
          state.feathers -= 1;
          state.shake = 0.8;
          turkey.invulnerable = TURKEY.invulnerableAfterCatch;
          burst(turkey.x, turkey.y, C.PALETTE.ovenGlow, 12);
          events |= EVENT_BURNED;
          if (state.feathers <= 0) state.outcome = 'caught';
          else showBanner('TOO HOT! A feather gone', 1.8);
        }
      }

      for (var p = state.particles.length - 1; p >= 0; p -= 1) {
        var particle = state.particles[p];
        particle.life -= dt;
        particle.x += particle.vx * dt;
        particle.y += particle.vy * dt;
        particle.vy += 60 * dt;
        if (particle.life <= 0) state.particles.splice(p, 1);
      }

      if (turkey.x > WORLD.width - 150 && !state.outcome) {
        state.outcome = 'escaped';
        state.score += SCORE.escapeBonus + Math.floor(state.dawnLeft) * SCORE.timeBonusPerSecond;
        events |= EVENT_ESCAPED;
      }
      if (state.dawnLeft <= 0 && !state.outcome) {
        state.outcome = 'caught';
        events |= EVENT_DAWN;
      }
      return events;
    }

    function distanceMetres() {
      return Math.max(0, Math.floor((turkey.x - TURKEY.startX) / 10));
    }

    reset();
    return {
      state: state,
      reset: reset,
      stepWorld: stepWorld,
      knifeBlade: knifeBlade,
      ovenVenting: ovenVenting,
      distanceMetres: distanceMetres,
      zoneOf: zoneOf
    };
  }

  var api = {
    createWorld: createWorld,
    EVENT_SPOTTED: EVENT_SPOTTED, EVENT_CAUGHT: EVENT_CAUGHT, EVENT_CORN: EVENT_CORN,
    EVENT_GOLDEN: EVENT_GOLDEN, EVENT_ZONE: EVENT_ZONE, EVENT_ESCAPED: EVENT_ESCAPED,
    EVENT_DAWN: EVENT_DAWN, EVENT_THROWN: EVENT_THROWN, EVENT_BURNED: EVENT_BURNED,
    EVENT_NEAR_MISS: EVENT_NEAR_MISS
  };
  global.TG = global.TG || {};
  global.TG.world = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
