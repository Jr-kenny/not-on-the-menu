// The farmer's brain: patrol, suspicion, chase, search and cornering.
// He walks a beat in each zone, watches a cone in front of him, hears a
// sprinting turkey, remembers where he last saw it, searches that ground,
// and cuts toward the zone gate when a chase runs long. Solid obstacles
// block his sight. Hiding in hay or bush shrinks what he can see.
(function (global) {
  'use strict';

  var FARMER = global.TG.config.FARMER;
  var WORLD = global.TG.config.WORLD;

  var STATE_PATROL = 'patrol';
  var STATE_SUSPICIOUS = 'suspicious';
  var STATE_CHASE = 'chase';
  var STATE_SEARCH = 'search';
  var STATE_INVESTIGATE = 'investigate';
  var STATE_RETURN = 'return';

  function distance(ax, ay, bx, by) {
    var dx = bx - ax;
    var dy = by - ay;
    return Math.sqrt(dx * dx + dy * dy);
  }

  function angleTo(ax, ay, bx, by) {
    return Math.atan2(by - ay, bx - ax);
  }

  function angleGap(a, b) {
    var gap = a - b;
    while (gap > Math.PI) gap -= Math.PI * 2;
    while (gap < -Math.PI) gap += Math.PI * 2;
    return Math.abs(gap);
  }

  // True when the straight line from (ax, ay) to (bx, by) crosses a solid box.
  function sightBlocked(ax, ay, bx, by, solids) {
    var steps = 24;
    for (var i = 1; i < steps; i += 1) {
      var t = i / steps;
      var x = ax + (bx - ax) * t;
      var y = ay + (by - ay) * t;
      for (var j = 0; j < solids.length; j += 1) {
        var s = solids[j];
        if (s.blocksSight && x > s.x && x < s.x + s.w && y > s.y && y < s.y + s.h) return true;
      }
    }
    return false;
  }

  function createFarmerBrain(random) {
    var farmer = {
      x: 900, y: 360, angle: Math.PI, radius: FARMER.radius,
      state: STATE_PATROL, suspicion: 0, waypoint: 0,
      lastSeenX: 0, lastSeenY: 0, memory: 0, searchTimer: 0,
      targetX: 900, targetY: 360, chaseSeconds: 0, spottedFlash: 0,
      waypoints: []
    };

    function setBeat(zoneIndex) {
      var base = zoneIndex * 1280;
      farmer.waypoints = [
        { x: base + 300, y: 170 },
        { x: base + 980, y: 170 },
        { x: base + 980, y: 550 },
        { x: base + 300, y: 550 },
        { x: base + 640, y: 360 }
      ];
      // Start on the far corner of the beat, away from the turkey's entry,
      // so every zone opens with a fair moment to read the ground.
      farmer.waypoint = 2;
    }

    function reset(zoneIndex) {
      setBeat(zoneIndex);
      var first = farmer.waypoints[farmer.waypoint];
      farmer.x = first.x;
      farmer.y = first.y;
      farmer.angle = Math.PI;
      farmer.state = STATE_PATROL;
      farmer.suspicion = 0;
      farmer.memory = 0;
      farmer.searchTimer = 0;
      farmer.chaseSeconds = 0;
      farmer.spottedFlash = 0;
      farmer.targetX = first.x;
      farmer.targetY = first.y;
    }

    function canSee(turkey, solids) {
      var dist = distance(farmer.x, farmer.y, turkey.x, turkey.y);
      var range = FARMER.visionRange;
      if (turkey.hidden) range *= FARMER.hiddenVisionScale;
      else if (turkey.sneaking) range *= FARMER.sneakVisionScale;
      if (dist > range) return 0;
      var facing = angleGap(farmer.angle, angleTo(farmer.x, farmer.y, turkey.x, turkey.y));
      var closeEnough = dist < 70;
      if (!closeEnough && facing > FARMER.visionHalfAngle) return 0;
      if (sightBlocked(farmer.x, farmer.y, turkey.x, turkey.y, solids)) return 0;
      var closeness = 1 - dist / range;
      return 0.35 + closeness * 0.65;
    }

    function hears(turkey) {
      var dist = distance(farmer.x, farmer.y, turkey.x, turkey.y);
      if (turkey.sprinting && dist < FARMER.sprintNoiseRadius) return true;
      if (turkey.moving && !turkey.sneaking && dist < FARMER.walkNoiseRadius) return true;
      return false;
    }

    function moveToward(tx, ty, speed, dt, solids) {
      var dist = distance(farmer.x, farmer.y, tx, ty);
      if (dist < 4) return true;
      var want = angleTo(farmer.x, farmer.y, tx, ty);
      var turn = want - farmer.angle;
      while (turn > Math.PI) turn -= Math.PI * 2;
      while (turn < -Math.PI) turn += Math.PI * 2;
      var maxTurn = 3.4 * dt;
      farmer.angle += Math.max(-maxTurn, Math.min(maxTurn, turn));
      var stepX = Math.cos(farmer.angle) * speed * dt;
      var stepY = Math.sin(farmer.angle) * speed * dt;
      var nextX = Math.max(WORLD.wall + farmer.radius, Math.min(WORLD.width - WORLD.wall - farmer.radius, farmer.x + stepX));
      var nextY = Math.max(WORLD.wall + farmer.radius, Math.min(WORLD.height - WORLD.wall - farmer.radius, farmer.y + stepY));
      if (!insideSolid(nextX, farmer.y, solids)) farmer.x = nextX;
      if (!insideSolid(farmer.x, nextY, solids)) farmer.y = nextY;
      return distance(farmer.x, farmer.y, tx, ty) < 14;
    }

    function insideSolid(x, y, solids) {
      for (var i = 0; i < solids.length; i += 1) {
        var s = solids[i];
        if (!s.solid) continue;
        var nearX = Math.max(s.x, Math.min(x, s.x + s.w));
        var nearY = Math.max(s.y, Math.min(y, s.y + s.h));
        if (distance(x, y, nearX, nearY) < farmer.radius * 0.8) return true;
      }
      return false;
    }

    function investigate(x, y) {
      if (farmer.state === STATE_CHASE) return;
      farmer.targetX = x;
      farmer.targetY = y;
      farmer.state = STATE_INVESTIGATE;
      farmer.searchTimer = 2.2;
    }

    // One fixed step. Returns event flags: 1 spotted now, 2 caught the turkey.
    function step(dt, turkey, solids, zoneGateX) {
      var events = 0;
      if (farmer.spottedFlash > 0) farmer.spottedFlash = Math.max(0, farmer.spottedFlash - dt);
      var sight = canSee(turkey, solids);
      var heard = hears(turkey);
      var wasChasing = farmer.state === STATE_CHASE;

      if (sight > 0) {
        farmer.suspicion = Math.min(1, farmer.suspicion + FARMER.suspicionGain * sight * dt * 2.2);
        farmer.lastSeenX = turkey.x;
        farmer.lastSeenY = turkey.y;
        farmer.memory = FARMER.memorySeconds;
      } else if (heard) {
        farmer.suspicion = Math.min(1, farmer.suspicion + 0.7 * dt);
        farmer.lastSeenX = turkey.x;
        farmer.lastSeenY = turkey.y;
        farmer.memory = Math.max(farmer.memory, 1.6);
      } else {
        farmer.suspicion = Math.max(0, farmer.suspicion - FARMER.suspicionDecay * dt);
      }

      if (farmer.suspicion >= 1 && farmer.state !== STATE_CHASE) {
        farmer.state = STATE_CHASE;
        farmer.chaseSeconds = 0;
        farmer.spottedFlash = 1.2;
        events |= 1;
      } else if (farmer.suspicion > 0.45 && farmer.state === STATE_PATROL) {
        farmer.state = STATE_SUSPICIOUS;
      }

      if (farmer.state === STATE_CHASE) {
        farmer.chaseSeconds += dt;
        if (sight > 0) {
          farmer.lastSeenX = turkey.x;
          farmer.lastSeenY = turkey.y;
          farmer.memory = FARMER.memorySeconds;
        } else {
          farmer.memory -= dt;
        }
        // Cornering: a long chase cuts toward the gate the turkey is running for.
        var aimX = farmer.lastSeenX;
        var aimY = farmer.lastSeenY;
        if (farmer.chaseSeconds > 5 && turkey.x < zoneGateX) {
          aimX = farmer.lastSeenX * 0.45 + zoneGateX * 0.55;
          aimY = farmer.lastSeenY * 0.6 + turkey.y * 0.4;
        }
        moveToward(aimX, aimY, FARMER.chaseSpeed, dt, solids);
        if (distance(farmer.x, farmer.y, turkey.x, turkey.y) < FARMER.catchDistance && turkey.invulnerable <= 0) {
          events |= 2;
        }
        if (farmer.memory <= 0 && sight === 0) {
          farmer.state = STATE_SEARCH;
          farmer.searchTimer = FARMER.searchSeconds;
          farmer.suspicion = 0.55;
        }
      } else if (farmer.state === STATE_SEARCH) {
        var arrived = moveToward(farmer.lastSeenX, farmer.lastSeenY, FARMER.searchSpeed, dt, solids);
        farmer.searchTimer -= dt;
        if (arrived) farmer.angle += Math.sin(farmer.searchTimer * 2.4) * 1.9 * dt;
        if (farmer.searchTimer <= 0) {
          farmer.state = STATE_RETURN;
          farmer.suspicion = 0;
        }
      } else if (farmer.state === STATE_INVESTIGATE) {
        var there = moveToward(farmer.targetX, farmer.targetY, FARMER.searchSpeed, dt, solids);
        farmer.searchTimer -= dt;
        if (there) farmer.angle += 1.4 * dt;
        if (farmer.searchTimer <= 0) farmer.state = STATE_RETURN;
      } else if (farmer.state === STATE_SUSPICIOUS) {
        moveToward(farmer.lastSeenX, farmer.lastSeenY, FARMER.searchSpeed * 0.8, dt, solids);
        if (farmer.suspicion <= 0.1) farmer.state = STATE_RETURN;
      } else if (farmer.state === STATE_RETURN) {
        var home = farmer.waypoints[farmer.waypoint];
        if (moveToward(home.x, home.y, FARMER.patrolSpeed, dt, solids)) farmer.state = STATE_PATROL;
      } else {
        var beat = farmer.waypoints[farmer.waypoint];
        if (moveToward(beat.x, beat.y, FARMER.patrolSpeed, dt, solids)) {
          farmer.waypoint = (farmer.waypoint + 1) % farmer.waypoints.length;
        }
      }
      if (wasChasing && farmer.state !== STATE_CHASE) farmer.chaseSeconds = 0;
      return events;
    }

    reset(0);
    return {
      farmer: farmer,
      reset: reset,
      setBeat: setBeat,
      step: step,
      investigate: investigate,
      canSee: canSee
    };
  }

  var api = {
    createFarmerBrain: createFarmerBrain,
    STATE_PATROL: STATE_PATROL, STATE_SUSPICIOUS: STATE_SUSPICIOUS,
    STATE_CHASE: STATE_CHASE, STATE_SEARCH: STATE_SEARCH,
    STATE_INVESTIGATE: STATE_INVESTIGATE, STATE_RETURN: STATE_RETURN
  };
  global.TG = global.TG || {};
  global.TG.farmer = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
