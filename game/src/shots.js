// The screenshot scenes behind ?shot=cover|title|hide|end. Each scene puts
// the real world into a real game state (positions set through the world's
// own state, then stepped with the real rules) so the frame is what the
// game itself renders, the same every time for the same seed.
(function (global) {
  'use strict';

  var R = global.TG.render;

  function placeTurkey(world, x, y, angle) {
    var turkey = world.state.turkey;
    turkey.x = x;
    turkey.y = y;
    turkey.angle = angle;
    turkey.moving = true;
    turkey.waddle = 2;
  }

  function placeFarmer(brain, x, y, angle, stateName, suspicion) {
    var farmer = brain.farmer;
    farmer.x = x;
    farmer.y = y;
    farmer.angle = angle;
    farmer.state = stateName;
    farmer.suspicion = suspicion;
    farmer.lastSeenX = x + 200;
    farmer.lastSeenY = y;
  }

  function settle(world, brain, seconds, input) {
    var steps = Math.round(seconds / global.TG.config.STEP);
    for (var i = 0; i < steps; i += 1) world.stepWorld(global.TG.config.STEP, input);
  }

  // Cover: mid-chase in the kitchen. Turkey sprinting past the oven and a
  // swinging knife, farmer close behind with his cone on it, HUD full.
  function stageCover(world, brain) {
    world.reset();
    world.state.score = 1840;
    world.state.feathers = 2;
    world.state.ammo = 3;
    world.state.elapsed = 96;
    world.state.dawnLeft = 114;
    world.state.zone = 2;
    world.state.furthestX = 3180;
    brain.setBeat(2);
    placeTurkey(world, 3350, 300, 0.1);
    placeFarmer(brain, 3130, 330, 0.05, 'chase', 1);
    brain.farmer.spottedFlash = 0.7;
    world.state.banner = 'SPOTTED!';
    world.state.bannerTimer = 1.2;
    settle(world, brain, 0.3, { moveX: 1, moveY: 0.1, sprint: true, sneak: false, throwCorn: false });
    return { screen: R.SCREEN_PLAY, best: 1840, time: 96.4 };
  }

  function stageTitle(world, brain) {
    world.reset();
    brain.setBeat(0);
    placeTurkey(world, 340, 420, 0.3);
    placeFarmer(brain, 880, 240, 2.6, 'patrol', 0);
    settle(world, brain, 0.2, { moveX: 0, moveY: 0, sprint: false, sneak: false, throwCorn: false });
    return { screen: R.SCREEN_TITLE, best: 1840, time: 3 };
  }

  // Hide: turkey tucked in the barnyard hay while the farmer searches past.
  function stageHide(world, brain) {
    world.reset();
    world.state.score = 640;
    world.state.feathers = 3;
    world.state.ammo = 2;
    world.state.elapsed = 38;
    world.state.dawnLeft = 172;
    world.state.zone = 0;
    world.state.furthestX = 620;
    brain.setBeat(0);
    placeTurkey(world, 620, 375, 0);
    world.state.turkey.moving = false;
    world.state.turkey.hidden = true;
    placeFarmer(brain, 800, 330, 2.9, 'search', 0.55);
    brain.farmer.lastSeenX = 700;
    brain.farmer.lastSeenY = 380;
    settle(world, brain, 0.15, { moveX: 0, moveY: 0, sprint: false, sneak: true, throwCorn: false });
    world.state.turkey.hidden = true;
    return { screen: R.SCREEN_PLAY, best: 640, time: 38.2 };
  }

  function stageEnd(world, brain) {
    world.reset();
    world.state.score = 2915;
    world.state.feathers = 2;
    world.state.ammo = 1;
    world.state.elapsed = 151;
    world.state.dawnLeft = 59;
    world.state.zone = 2;
    world.state.furthestX = 3720;
    world.state.outcome = 'escaped';
    brain.setBeat(2);
    placeTurkey(world, 3720, 360, 0);
    placeFarmer(brain, 3400, 300, 0.4, 'search', 0.4);
    return { screen: R.SCREEN_OVER, best: 2915, time: 151 };
  }

  function stageShot(name, world, brain) {
    if (name === 'cover') return stageCover(world, brain);
    if (name === 'hide') return stageHide(world, brain);
    if (name === 'end') return stageEnd(world, brain);
    return stageTitle(world, brain);
  }

  var api = { stageShot: stageShot };
  global.TG = global.TG || {};
  global.TG.shots = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
