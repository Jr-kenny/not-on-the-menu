// Drawing only: world state in, pixels out. The camera follows the turkey
// across the three zones. Flat autumn shapes drawn with canvas paths: the
// turkey with its tail fan, the farmer with his vision cone, hay to hide
// in, the glowing oven and the swinging carving knives. HUD, title, pause
// and end screens are painted here too, big enough to read when shrunk.
(function (global) {
  'use strict';

  var C = global.TG.config;
  var FIELD = C.FIELD, WORLD = C.WORLD, ZONES = C.ZONES, P = C.PALETTE;

  var SCREEN_TITLE = 'title';
  var SCREEN_PLAY = 'play';
  var SCREEN_PAUSED = 'paused';
  var SCREEN_OVER = 'over';

  function createRenderer(canvas) {
    var context = canvas.getContext('2d');
    var view = { scale: 1, x: 0, y: 0, width: 0, height: 0 };

    function resize() {
      var ratio = Math.min(global.devicePixelRatio || 1, 2);
      view.width = Math.round(global.innerWidth * ratio);
      view.height = Math.round(global.innerHeight * ratio);
      canvas.width = view.width;
      canvas.height = view.height;
      view.scale = Math.min(view.width / FIELD.width, view.height / FIELD.height);
      view.x = (view.width - FIELD.width * view.scale) / 2;
      view.y = (view.height - FIELD.height * view.scale) / 2;
    }

    function text(value, x, y, size, colour, align, font) {
      context.font = (font === 'title' ? 'bold ' : '') + size + 'px ' + (font === 'title' ? C.TITLE_FONT : C.FONT);
      context.fillStyle = colour;
      context.textAlign = align || 'left';
      context.textBaseline = 'top';
      context.fillText(value, x, y);
    }

    function roundRect(x, y, w, h, r) {
      context.beginPath();
      context.moveTo(x + r, y);
      context.lineTo(x + w - r, y);
      context.arcTo(x + w, y, x + w, y + r, r);
      context.lineTo(x + w, y + h - r);
      context.arcTo(x + w, y + h, x + w - r, y + h, r);
      context.lineTo(x + r, y + h);
      context.arcTo(x, y + h, x, y + h - r, r);
      context.lineTo(x, y + r);
      context.arcTo(x, y, x + r, y, r);
      context.closePath();
    }

    function drawGrounds(camX) {
      context.fillStyle = P.barnyard;
      context.fillRect(0, 0, ZONES[1].x0, WORLD.height);
      context.fillStyle = P.farmyard;
      context.fillRect(ZONES[1].x0, 0, ZONES[2].x0 - ZONES[1].x0, WORLD.height);
      context.fillStyle = P.kitchen;
      context.fillRect(ZONES[2].x0, 0, WORLD.width - ZONES[2].x0, WORLD.height);
      context.fillStyle = P.kitchenTile;
      for (var tx = ZONES[2].x0; tx < WORLD.width; tx += 80) {
        for (var ty = 0; ty < WORLD.height; ty += 80) {
          if (((tx / 80) + (ty / 80)) % 2 === 0) context.fillRect(tx, ty, 80, 80);
        }
      }
      context.fillStyle = 'rgba(0,0,0,0.18)';
      context.fillRect(ZONES[1].x0 - 4, 0, 8, WORLD.height);
      context.fillRect(ZONES[2].x0 - 4, 0, 8, WORLD.height);
      // Zone name painted on the ground at each gate.
      for (var z = 0; z < ZONES.length; z += 1) {
        context.save();
        context.translate(ZONES[z].x0 + 60, 690);
        context.globalAlpha = 0.5;
        text(ZONES[z].name.toUpperCase(), 0, 0, 22, P.text, 'left', 'title');
        context.restore();
      }
      // The woods gate: trees and a dawn gap at the far right.
      context.fillStyle = P.dawnSky;
      context.fillRect(WORLD.width - 120, 240, 120, 240);
      context.fillStyle = P.woods;
      for (var i = 0; i < 7; i += 1) {
        var treeY = 40 + i * 100;
        context.beginPath();
        context.arc(WORLD.width - 70, treeY, 46, 0, Math.PI * 2);
        context.fill();
      }
      context.save();
      context.translate(WORLD.width - 108, 360);
      context.rotate(-Math.PI / 2);
      text('THE WOODS', 0, 0, 24, P.text, 'center', 'title');
      context.restore();
      context.fillStyle = 'rgba(0,0,0,0.25)';
      context.fillRect(0, 0, WORLD.width, WORLD.wall);
      context.fillRect(0, WORLD.height - WORLD.wall, WORLD.width, WORLD.wall);
      void camX;
    }

    function drawFence(s) {
      context.fillStyle = P.fence;
      context.fillRect(s.x, s.y, s.w, s.h);
      context.fillStyle = P.fenceDark;
      var horizontal = s.w >= s.h;
      var count = Math.floor((horizontal ? s.w : s.h) / 42);
      for (var i = 0; i <= count; i += 1) {
        if (horizontal) context.fillRect(s.x + i * 42, s.y - 3, 8, s.h + 6);
        else context.fillRect(s.x - 3, s.y + i * 42, s.w + 6, 8);
      }
    }

    function drawCrate(s) {
      context.fillStyle = P.crate;
      context.fillRect(s.x, s.y, s.w, s.h);
      context.strokeStyle = P.fenceDark;
      context.lineWidth = 4;
      context.strokeRect(s.x + 3, s.y + 3, s.w - 6, s.h - 6);
      context.beginPath();
      context.moveTo(s.x, s.y);
      context.lineTo(s.x + s.w, s.y + s.h);
      context.moveTo(s.x + s.w, s.y);
      context.lineTo(s.x, s.y + s.h);
      context.stroke();
    }

    function drawHide(h) {
      if (h.kind === 'hay') {
        context.fillStyle = P.hay;
        roundRect(h.x, h.y, h.w, h.h, 18);
        context.fill();
        context.strokeStyle = P.hayDark;
        context.lineWidth = 3;
        for (var i = 0; i < 5; i += 1) {
          context.beginPath();
          context.moveTo(h.x + 10, h.y + 14 + i * 16);
          context.lineTo(h.x + h.w - 10, h.y + 20 + i * 16);
          context.stroke();
        }
      } else {
        context.fillStyle = P.bush;
        for (var b = 0; b < 6; b += 1) {
          context.beginPath();
          context.arc(h.x + 22 + b * 18, h.y + h.h / 2 + (b % 2 ? 8 : -8), 26, 0, Math.PI * 2);
          context.fill();
        }
        context.fillStyle = P.bushDark;
        context.beginPath();
        context.arc(h.x + h.w / 2, h.y + h.h / 2, 24, 0, Math.PI * 2);
        context.fill();
      }
    }

    function drawOven(oven, venting, time) {
      context.fillStyle = P.oven;
      roundRect(oven.x, oven.y, oven.w, oven.h, 10);
      context.fill();
      context.fillStyle = venting ? P.ovenGlow : '#596274';
      roundRect(oven.x + 14, oven.y + 26, oven.w - 28, oven.h - 44, 8);
      context.fill();
      context.fillStyle = '#22262f';
      context.fillRect(oven.x + 14, oven.y + 10, oven.w - 28, 8);
      text('OVEN', oven.x + oven.w / 2, oven.y + oven.h / 2 - 10, 19, P.text, 'center', 'title');
      if (venting) {
        context.fillStyle = 'rgba(255,122,47,0.20)';
        context.beginPath();
        context.arc(oven.x + oven.w / 2, oven.y + oven.h / 2, C.OVEN.heatRadius, 0, Math.PI * 2);
        context.fill();
        context.fillStyle = 'rgba(255,180,90,0.55)';
        for (var i = 0; i < 4; i += 1) {
          var wobble = Math.sin(time * 9 + i * 1.7) * 6;
          context.beginPath();
          context.arc(oven.x + 24 + i * 24, oven.y - 8 + wobble, 7, 0, Math.PI * 2);
          context.fill();
        }
      }
    }

    function drawKnifeTrap(knife, blade) {
      context.strokeStyle = P.steelDark;
      context.lineWidth = 5;
      context.beginPath();
      context.moveTo(knife.x, knife.y - 70);
      context.lineTo(blade.x, blade.y);
      context.stroke();
      context.fillStyle = '#22262f';
      context.beginPath();
      context.arc(knife.x, knife.y - 70, 9, 0, Math.PI * 2);
      context.fill();
      context.save();
      context.translate(blade.x, blade.y);
      context.rotate(blade.angle + Math.PI / 2);
      context.fillStyle = P.steel;
      context.beginPath();
      context.moveTo(-30, 0);
      context.lineTo(18, -9);
      context.lineTo(34, 0);
      context.lineTo(18, 9);
      context.closePath();
      context.fill();
      context.fillStyle = P.fenceDark;
      context.fillRect(-44, -5, 16, 10);
      context.restore();
    }

    function drawCorn(corn, time) {
      if (corn.taken) return;
      var bob = Math.sin(time * 3 + corn.x) * 3;
      context.save();
      context.translate(corn.x, corn.y + bob);
      context.fillStyle = corn.golden ? P.golden : P.corn;
      context.beginPath();
      context.ellipse(0, 0, 10, 15, 0.4, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = P.bush;
      context.beginPath();
      context.moveTo(-8, 10);
      context.lineTo(0, 20);
      context.lineTo(8, 10);
      context.closePath();
      context.fill();
      if (corn.golden) {
        context.strokeStyle = P.golden;
        context.lineWidth = 2;
        context.beginPath();
        context.arc(0, 0, 20 + Math.sin(time * 4) * 3, 0, Math.PI * 2);
        context.stroke();
      }
      context.restore();
    }

    function drawTurkey(turkey) {
      if (turkey.invulnerable > 0 && Math.floor(turkey.invulnerable * 9) % 2 === 0) context.globalAlpha = 0.45;
      context.save();
      context.translate(turkey.x, turkey.y);
      context.scale(1.32, 1.32);
      context.rotate(turkey.angle);
      var wobble = turkey.moving ? Math.sin(turkey.waddle) * 0.09 : 0;
      context.rotate(wobble);
      var tailColours = [P.tailA, P.tailB, P.tailC, P.tailB, P.tailA];
      for (var i = 0; i < 5; i += 1) {
        var spread = -0.9 + i * 0.45;
        context.fillStyle = tailColours[i];
        context.beginPath();
        context.ellipse(-20 + Math.cos(spread) * -4, Math.sin(spread) * 20, 17, 9, spread, 0, Math.PI * 2);
        context.fill();
      }
      context.fillStyle = turkey.hidden ? P.turkeyDark : P.turkeyBody;
      context.beginPath();
      context.ellipse(0, 0, 24, 19, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#5d7ea6';
      context.beginPath();
      context.arc(20, 0, 10, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = P.beak;
      context.beginPath();
      context.moveTo(28, -4);
      context.lineTo(38, 0);
      context.lineTo(28, 4);
      context.closePath();
      context.fill();
      context.fillStyle = P.wattle;
      context.beginPath();
      context.ellipse(24, 8, 4, 7, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#14141c';
      context.beginPath();
      context.arc(22, -3, 2.4, 0, Math.PI * 2);
      context.fill();
      context.restore();
      context.globalAlpha = 1;
      if (turkey.hidden) text('HIDDEN', turkey.x, turkey.y - 44, 15, P.good, 'center');
    }

    function drawFarmer(farmer, time) {
      var alert = farmer.state === 'chase';
      context.fillStyle = alert ? P.visionAlert : P.vision;
      context.beginPath();
      context.moveTo(farmer.x, farmer.y);
      context.arc(farmer.x, farmer.y, C.FARMER.visionRange, farmer.angle - C.FARMER.visionHalfAngle, farmer.angle + C.FARMER.visionHalfAngle);
      context.closePath();
      context.fill();
      context.save();
      context.translate(farmer.x, farmer.y);
      context.scale(1.28, 1.28);
      context.rotate(farmer.angle);
      context.fillStyle = P.farmerCoat;
      context.beginPath();
      context.ellipse(0, 0, 25, 20, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = P.farmerSkin;
      context.beginPath();
      context.arc(16, 0, 11, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = P.farmerHat;
      context.beginPath();
      context.ellipse(12, 0, 17, 13, 0, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#a87f33';
      context.beginPath();
      context.arc(14, 0, 8, 0, Math.PI * 2);
      context.fill();
      context.fillStyle = '#3a3f4a';
      context.fillRect(24, -3, 20, 6);
      context.restore();
      var mark = '';
      if (farmer.state === 'chase') mark = '!';
      else if (farmer.state === 'search' || farmer.state === 'investigate') mark = '?';
      else if (farmer.state === 'suspicious') mark = '?';
      if (mark) {
        var bounce = Math.sin(time * 6) * 3;
        context.font = 'bold 42px ' + C.TITLE_FONT;
        context.textAlign = 'center';
        context.textBaseline = 'top';
        context.lineWidth = 6;
        context.strokeStyle = 'rgba(18,16,30,0.85)';
        context.strokeText(mark, farmer.x, farmer.y - 66 + bounce);
        text(mark, farmer.x, farmer.y - 66 + bounce, 42, alert ? P.danger : P.accent, 'center', 'title');
      }
      if (farmer.suspicion > 0.05 && farmer.state !== 'chase') {
        context.fillStyle = 'rgba(0,0,0,0.5)';
        context.fillRect(farmer.x - 26, farmer.y - 44, 52, 7);
        context.fillStyle = P.accent;
        context.fillRect(farmer.x - 26, farmer.y - 44, 52 * farmer.suspicion, 7);
      }
    }

    function drawHud(state, world) {
      context.fillStyle = 'rgba(18,16,30,0.88)';
      context.fillRect(0, 0, FIELD.width, 64);
      context.fillStyle = P.panelEdge;
      context.fillRect(0, 64, FIELD.width, 3);
      text('SCORE ' + state.score, 22, 12, 27, P.text, 'left', 'title');
      text(world.distanceMetres() + ' m', 330, 14, 24, P.muted, 'left');
      text(ZONES[state.zone].name, FIELD.width / 2, 12, 25, P.accent, 'center', 'title');
      for (var i = 0; i < C.TURKEY.feathers; i += 1) {
        context.fillStyle = i < state.feathers ? P.tailC : 'rgba(255,255,255,0.18)';
        context.beginPath();
        context.ellipse(760 + i * 30, 30, 9, 15, 0.5, 0, Math.PI * 2);
        context.fill();
      }
      text('LIVES', 742, 44, 13, P.muted, 'right');
      text('CORN x' + state.ammo, 880, 14, 23, P.corn, 'left');
      var dawnRatio = state.dawnLeft / C.DAWN.seconds;
      text('DAWN', FIELD.width - 22, 8, 15, P.muted, 'right');
      context.fillStyle = 'rgba(255,255,255,0.18)';
      context.fillRect(FIELD.width - 212, 32, 190, 14);
      context.fillStyle = dawnRatio < 0.25 ? P.danger : P.dawnSky;
      context.fillRect(FIELD.width - 212, 32, 190 * dawnRatio, 14);
      if (state.bannerTimer > 0 && state.banner) {
        context.fillStyle = 'rgba(18,16,30,0.72)';
        roundRect(FIELD.width / 2 - 230, 84, 460, 52, 12);
        context.fill();
        text(state.banner, FIELD.width / 2, 96, 30, P.accent, 'center', 'title');
      }
    }

    function drawPanel(title, lines, prompt, titleColour) {
      var w = 680;
      var h = 150 + lines.length * 36 + 70;
      var x = (FIELD.width - w) / 2;
      var y = (FIELD.height - h) / 2;
      context.fillStyle = P.panel;
      roundRect(x, y, w, h, 20);
      context.fill();
      context.strokeStyle = P.panelEdge;
      context.lineWidth = 3;
      roundRect(x, y, w, h, 20);
      context.stroke();
      text(title, FIELD.width / 2, y + 30, 52, titleColour || P.text, 'center', 'title');
      for (var i = 0; i < lines.length; i += 1) {
        text(lines[i], FIELD.width / 2, y + 108 + i * 36, 22, P.muted, 'center');
      }
      text(prompt, FIELD.width / 2, y + h - 52, 25, P.accent, 'center', 'title');
    }

    function drawTitleBackdrop(state, world, farmer, time) {
      drawWorld(state, world, farmer, time, true);
      context.fillStyle = 'rgba(16,14,28,0.38)';
      context.fillRect(0, 0, FIELD.width, FIELD.height);
    }

    // A proud turkey beside the title words, drawn with the game's own
    // turkey shapes at display size so the title screen shows its hero.
    function drawTitleTurkey(x, y, scale) {
      context.save();
      context.translate(x, y);
      context.scale(scale, scale);
      context.translate(-x, -y);
      drawTurkey({ x: x, y: y, angle: -0.25, moving: true, waddle: 2.4, hidden: false, invulnerable: 0 });
      context.restore();
    }

    function drawWorld(state, world, farmer, time, calm) {
      var turkey = state.turkey;
      var camX = Math.max(0, Math.min(WORLD.width - FIELD.width, turkey.x - FIELD.width / 2));
      var shakeX = state.shake > 0 ? Math.sin(time * 70) * 8 * state.shake : 0;
      context.save();
      context.translate(-camX + shakeX, 0);
      drawGrounds(camX);
      var i;
      for (i = 0; i < state.hides.length; i += 1) drawHide(state.hides[i]);
      for (i = 0; i < state.solids.length; i += 1) {
        var s = state.solids[i];
        if (s.kind === 'fence') drawFence(s);
        else if (s.kind === 'crate') drawCrate(s);
        else if (s.kind === 'oven') { /* drawn with ovens below */ }
        else {
          context.fillStyle = s.kind === 'counter' ? '#7d6248' : P.table;
          context.fillRect(s.x, s.y, s.w, s.h);
          context.strokeStyle = P.fenceDark;
          context.lineWidth = 3;
          context.strokeRect(s.x + 2, s.y + 2, s.w - 4, s.h - 4);
        }
      }
      for (i = 0; i < state.ovens.length; i += 1) drawOven(state.ovens[i], world.ovenVenting(state.ovens[i], state.elapsed), time);
      for (i = 0; i < state.knives.length; i += 1) drawKnifeTrap(state.knives[i], world.knifeBlade(state.knives[i], state.elapsed));
      for (i = 0; i < state.corns.length; i += 1) drawCorn(state.corns[i], time);
      if (state.thrownCorn) {
        var tc = state.thrownCorn;
        var px = tc.fromX + (tc.x - tc.fromX) * tc.t;
        var py = tc.fromY + (tc.y - tc.fromY) * tc.t - Math.sin(tc.t * Math.PI) * 40;
        context.fillStyle = P.corn;
        context.beginPath();
        context.ellipse(px, py, 9, 13, tc.t * 5, 0, Math.PI * 2);
        context.fill();
      }
      drawFarmer(farmer, time);
      drawTurkey(turkey);
      for (i = 0; i < state.particles.length; i += 1) {
        var particle = state.particles[i];
        context.globalAlpha = Math.max(0, Math.min(1, particle.life));
        context.fillStyle = particle.colour;
        context.beginPath();
        context.arc(particle.x, particle.y, particle.size, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      context.restore();
      if (!calm && farmer.spottedFlash > 0) {
        context.strokeStyle = 'rgba(255,80,60,' + (0.55 * farmer.spottedFlash) + ')';
        context.lineWidth = 26;
        context.strokeRect(0, 0, FIELD.width, FIELD.height);
      }
      return camX;
    }

    function draw(state, world, farmer, screen, best, time) {
      context.setTransform(1, 0, 0, 1, 0, 0);
      context.fillStyle = P.night;
      context.fillRect(0, 0, view.width, view.height);
      context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
      if (screen === SCREEN_TITLE) {
        drawTitleBackdrop(state, world, farmer, time);
        drawPanel('NOT ON THE MENU', [
          'One turkey. One night. Reach the woods before dawn.',
          'The farmer is hunting. The oven is lit. The knife is swinging.',
          'Move: WASD / arrows / drag    Sprint: Shift (loud!)',
          'Sneak: C    Throw corn: X or Space    Hide in hay and bush',
          'Best score: ' + best
        ], 'Press Space or tap START to run');
        drawTitleTurkey(308, 170, 1.3);
        return;
      }
      drawWorld(state, world, farmer, time, false);
      drawHud(state, world);
      if (screen === SCREEN_PAUSED) {
        context.fillStyle = 'rgba(16,14,28,0.55)';
        context.fillRect(0, 0, FIELD.width, FIELD.height);
        drawPanel('PAUSED', [
          'Move: WASD / arrows / drag    Sprint: Shift (loud!)',
          'Sneak: C    Throw corn: X or Space    Mute: M',
          'Hide in hay and bush. Reach the woods before dawn.'
        ], 'Press P to keep running');
      } else if (screen === SCREEN_OVER) {
        var escaped = state.outcome === 'escaped';
        context.fillStyle = escaped ? 'rgba(30,40,24,0.45)' : 'rgba(40,16,16,0.5)';
        context.fillRect(0, 0, FIELD.width, FIELD.height);
        drawPanel(escaped ? 'ESCAPED!' : 'CAUGHT!', [
          escaped ? 'Into the woods before dawn. Dinner is cancelled.' : 'The farmer got his Thanksgiving dinner.',
          'Score: ' + state.score + '    Distance: ' + world.distanceMetres() + ' m',
          'Best score: ' + best
        ], 'Press Space or tap to run again', escaped ? P.good : P.danger);
      }
    }

    function turkeyScreenPosition(state) {
      var camX = Math.max(0, Math.min(WORLD.width - FIELD.width, state.turkey.x - FIELD.width / 2));
      return { x: (state.turkey.x - camX) / FIELD.width, y: state.turkey.y / FIELD.height };
    }

    resize();
    global.addEventListener('resize', resize);
    return { draw: draw, turkeyScreenPosition: turkeyScreenPosition };
  }

  var api = {
    createRenderer: createRenderer,
    SCREEN_TITLE: SCREEN_TITLE, SCREEN_PLAY: SCREEN_PLAY,
    SCREEN_PAUSED: SCREEN_PAUSED, SCREEN_OVER: SCREEN_OVER
  };
  global.TG = global.TG || {};
  global.TG.render = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
