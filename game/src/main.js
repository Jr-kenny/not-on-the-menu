// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps, and the renderer paints what is there. Screens:
// title, play, paused and game over (caught or escaped, both restart).
// ?seed=N fixes the farm. ?shot=cover|title|hide|end stages that scene,
// paints it twice and sets window.__shotReady for a screenshot.
(function (global) {
  'use strict';

  var C = global.TG.config;
  var STEP = C.STEP;
  var R = global.TG.render;
  var I = global.TG.input;
  var W = global.TG.world;

  var MAX_FRAME = 0.25;

  var params = new URLSearchParams(global.location.search);
  var shot = params.get('shot');
  var seedParam = parseInt(params.get('seed') || '', 10);
  var seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

  var canvas = document.getElementById('game');
  var status = document.getElementById('status');
  var touchRoot = document.getElementById('touch');
  var random = global.TG.random.createRandom(seed);
  var brain = global.TG.farmer.createFarmerBrain(random);
  var world = W.createWorld(random, brain);
  var renderer = R.createRenderer(canvas);
  var audio = global.TG.audio.createAudio();

  function readBest() {
    try {
      return parseInt(global.localStorage.getItem(C.BEST_KEY) || '0', 10) || 0;
    } catch (error) {
      return 0;
    }
  }

  function saveBest(value) {
    try {
      global.localStorage.setItem(C.BEST_KEY, String(value));
    } catch (error) {
      // Storage can be off (private windows): the best then lasts this visit.
    }
  }

  function runShot(name) {
    var startButton = document.getElementById('start-button');
    if (startButton) startButton.style.display = 'none';
    var scene = global.TG.shots.stageShot(name, world, brain);
    var painted = 0;
    function paint() {
      renderer.draw(world.state, world, brain.farmer, scene.screen, scene.best, scene.time);
      painted += 1;
      if (painted < 2) global.requestAnimationFrame(paint);
      else global.__shotReady = true;
    }
    global.requestAnimationFrame(paint);
  }

  function runGame() {
    var input = I.createInput(canvas, touchRoot);
    var screen = R.SCREEN_TITLE;
    var best = readBest();
    var accumulator = 0;
    var last = performance.now();
    var time = 0;

    function announce(message) {
      status.textContent = message;
    }

    function startGame() {
      world.reset();
      accumulator = 0;
      screen = R.SCREEN_PLAY;
      var startButton = document.getElementById('start-button');
      if (startButton) startButton.style.display = 'none';
      audio.gobble();
      announce('Running. Reach the woods before dawn. 3 feathers.');
    }

    function endGame() {
      screen = R.SCREEN_OVER;
      var startButton = document.getElementById('start-button');
      if (startButton) {
        startButton.textContent = 'RUN AGAIN';
        startButton.style.display = '';
      }
      if (world.state.score > best) {
        best = world.state.score;
        saveBest(best);
      }
      if (world.state.outcome === 'escaped') {
        audio.escaped();
        announce('Escaped. Score ' + world.state.score + '. Best ' + best + '.');
      } else {
        audio.caught();
        announce('Caught. Score ' + world.state.score + '. Best ' + best + '.');
      }
    }

    function reactTo(events) {
      if (events & W.EVENT_SPOTTED) audio.spotted();
      if (events & W.EVENT_CORN) audio.cornPop(false);
      if (events & W.EVENT_GOLDEN) audio.cornPop(true);
      if (events & W.EVENT_THROWN) audio.thrown();
      if (events & W.EVENT_NEAR_MISS) audio.nearMiss();
      if (events & W.EVENT_CAUGHT) audio.caught();
      if (events & W.EVENT_BURNED) audio.caught();
      if (events & W.EVENT_ZONE) audio.gobble();
      if (events & (W.EVENT_ESCAPED | W.EVENT_DAWN)) endGame();
      else if (world.state.outcome && screen === R.SCREEN_PLAY) endGame();
    }

    function handleActions() {
      var actions = input.takeActions();
      if (actions & I.ACTION_MUTE) {
        announce(audio.toggleMute() ? 'Sound off.' : 'Sound on.');
      }
      if (actions & I.ACTION_CONFIRM && (screen === R.SCREEN_TITLE || screen === R.SCREEN_OVER)) {
        startGame();
      } else if (actions & I.ACTION_PAUSE && screen === R.SCREEN_PLAY) {
        screen = R.SCREEN_PAUSED;
        announce('Paused.');
      } else if (actions & (I.ACTION_PAUSE | I.ACTION_CONFIRM) && screen === R.SCREEN_PAUSED) {
        screen = R.SCREEN_PLAY;
        announce('Running.');
      }
      return actions;
    }

    function step(actions) {
      if (screen !== R.SCREEN_PLAY) return;
      var spot = renderer.turkeyScreenPosition(world.state);
      var frameInput = input.readInput(spot.x, spot.y);
      if (actions & I.ACTION_THROW) frameInput.throwCorn = true;
      if (actions & I.ACTION_CONFIRM && world.state.ammo > 0) frameInput.throwCorn = true;
      reactTo(world.stepWorld(STEP, frameInput));
    }

    function frame(now) {
      global.requestAnimationFrame(frame);
      accumulator += Math.min((now - last) / 1000, MAX_FRAME);
      last = now;
      time += 1 / 60;
      var actions = handleActions();
      if (screen === R.SCREEN_PLAY) {
        var first = true;
        while (accumulator >= STEP && screen === R.SCREEN_PLAY) {
          step(first ? actions : 0);
          first = false;
          accumulator -= STEP;
        }
      } else {
        accumulator = 0;
      }
      renderer.draw(world.state, world, brain.farmer, screen, best, time);
    }

    document.addEventListener('visibilitychange', function () {
      if (document.hidden && screen === R.SCREEN_PLAY) {
        screen = R.SCREEN_PAUSED;
        announce('Paused.');
      }
    });

    var startButton = document.getElementById('start-button');
    if (startButton) {
      startButton.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        input.queueConfirm();
      });
    }

    announce('Not On The Menu. Press Space or tap Start to run.');
    global.requestAnimationFrame(frame);
  }

  if (shot) runShot(shot);
  else runGame();
})(typeof window !== 'undefined' ? window : globalThis);
