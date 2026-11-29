// Keyboard, mouse and touch input. Held keys and the on-screen joystick
// give a steering vector; one-shot presses (start, pause, throw, mute) are
// queued as bit flags and taken once by the loop, so a press between two
// frames is never lost and never counted twice.
(function (global) {
  'use strict';

  var ACTION_CONFIRM = 1;
  var ACTION_PAUSE = 2;
  var ACTION_THROW = 4;
  var ACTION_MUTE = 8;

  var LEFT = { ArrowLeft: true, KeyA: true };
  var RIGHT = { ArrowRight: true, KeyD: true };
  var UP = { ArrowUp: true, KeyW: true };
  var DOWN = { ArrowDown: true, KeyS: true };
  var CONFIRM = { Space: true, Enter: true };
  var PAUSE = { KeyP: true, Escape: true };

  function createInput(canvas, touchRoot) {
    var held = { left: false, right: false, up: false, down: false, sprint: false, sneak: false };
    var actions = 0;
    var pointerTarget = null;
    var stick = { active: false, id: null, x: 0, y: 0, baseX: 0, baseY: 0 };
    var touchButtons = { sprint: false, sneak: false };

    function onKey(down) {
      return function (event) {
        var code = event.code;
        if (LEFT[code]) held.left = down;
        else if (RIGHT[code]) held.right = down;
        else if (UP[code]) held.up = down;
        else if (DOWN[code]) held.down = down;
        else if (code === 'ShiftLeft' || code === 'ShiftRight') held.sprint = down;
        else if (code === 'KeyC' || code === 'ControlLeft' || code === 'ControlRight') held.sneak = down;
        else if (down && CONFIRM[code]) { if (!event.repeat) actions |= ACTION_CONFIRM; }
        else if (down && code === 'KeyX') { if (!event.repeat) actions |= ACTION_THROW; }
        else if (down && code === 'KeyM') { if (!event.repeat) actions |= ACTION_MUTE; }
        else if (down && PAUSE[code]) { if (!event.repeat) actions |= ACTION_PAUSE; }
        else return;
        event.preventDefault();
      };
    }

    global.addEventListener('keydown', onKey(true));
    global.addEventListener('keyup', onKey(false));
    global.addEventListener('blur', function () {
      held.left = held.right = held.up = held.down = held.sprint = held.sneak = false;
      pointerTarget = null;
    });

    canvas.addEventListener('pointerdown', function (event) {
      actions |= ACTION_CONFIRM;
      var rect = canvas.getBoundingClientRect();
      pointerTarget = {
        x: (event.clientX - rect.left) / rect.width,
        y: (event.clientY - rect.top) / rect.height
      };
    });
    canvas.addEventListener('pointermove', function (event) {
      if (!pointerTarget) return;
      var rect = canvas.getBoundingClientRect();
      pointerTarget.x = (event.clientX - rect.left) / rect.width;
      pointerTarget.y = (event.clientY - rect.top) / rect.height;
    });
    canvas.addEventListener('pointerup', function () { pointerTarget = null; });
    canvas.addEventListener('pointercancel', function () { pointerTarget = null; });

    function bindHold(element, on, off) {
      if (!element) return;
      element.addEventListener('pointerdown', function (event) { event.preventDefault(); on(); });
      element.addEventListener('pointerup', off);
      element.addEventListener('pointerleave', off);
      element.addEventListener('pointercancel', off);
    }

    if (touchRoot) {
      var stickBase = touchRoot.querySelector('[data-stick]');
      var stickKnob = touchRoot.querySelector('[data-knob]');
      if (stickBase) {
        stickBase.addEventListener('pointerdown', function (event) {
          event.preventDefault();
          var rect = stickBase.getBoundingClientRect();
          stick.active = true;
          stick.id = event.pointerId;
          stick.baseX = rect.left + rect.width / 2;
          stick.baseY = rect.top + rect.height / 2;
          stick.x = 0;
          stick.y = 0;
          stickBase.setPointerCapture(event.pointerId);
        });
        stickBase.addEventListener('pointermove', function (event) {
          if (!stick.active || event.pointerId !== stick.id) return;
          var dx = (event.clientX - stick.baseX) / 44;
          var dy = (event.clientY - stick.baseY) / 44;
          var len = Math.sqrt(dx * dx + dy * dy);
          if (len > 1) { dx /= len; dy /= len; }
          stick.x = dx;
          stick.y = dy;
          if (stickKnob) stickKnob.style.transform = 'translate(' + dx * 30 + 'px,' + dy * 30 + 'px)';
        });
        function releaseStick(event) {
          if (event.pointerId !== stick.id) return;
          stick.active = false;
          stick.x = 0;
          stick.y = 0;
          if (stickKnob) stickKnob.style.transform = 'translate(0px,0px)';
        }
        stickBase.addEventListener('pointerup', releaseStick);
        stickBase.addEventListener('pointercancel', releaseStick);
      }
      bindHold(touchRoot.querySelector('[data-sprint]'),
        function () { touchButtons.sprint = true; }, function () { touchButtons.sprint = false; });
      bindHold(touchRoot.querySelector('[data-sneak]'),
        function () { touchButtons.sneak = true; }, function () { touchButtons.sneak = false; });
      var throwButton = touchRoot.querySelector('[data-throw]');
      if (throwButton) throwButton.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        actions |= ACTION_THROW;
      });
      var pauseButton = touchRoot.querySelector('[data-pause]');
      if (pauseButton) pauseButton.addEventListener('pointerdown', function (event) {
        event.preventDefault();
        actions |= ACTION_PAUSE;
      });
    }

    function readInput(turkeyScreenX, turkeyScreenY) {
      var moveX = (held.right ? 1 : 0) - (held.left ? 1 : 0);
      var moveY = (held.down ? 1 : 0) - (held.up ? 1 : 0);
      if (stick.active && (Math.abs(stick.x) > 0.12 || Math.abs(stick.y) > 0.12)) {
        moveX = stick.x;
        moveY = stick.y;
      } else if (pointerTarget && moveX === 0 && moveY === 0) {
        var dx = pointerTarget.x - turkeyScreenX;
        var dy = pointerTarget.y - turkeyScreenY;
        if (Math.abs(dx) > 0.02 || Math.abs(dy) > 0.02) {
          var len = Math.sqrt(dx * dx + dy * dy);
          moveX = dx / len;
          moveY = dy / len;
        }
      }
      return {
        moveX: moveX,
        moveY: moveY,
        sprint: held.sprint || touchButtons.sprint,
        sneak: held.sneak || touchButtons.sneak,
        throwCorn: false
      };
    }

    function takeActions() {
      var taken = actions;
      actions = 0;
      return taken;
    }

    function queueConfirm() { actions |= ACTION_CONFIRM; }

    return { readInput: readInput, takeActions: takeActions, queueConfirm: queueConfirm };
  }

  var api = {
    createInput: createInput,
    ACTION_CONFIRM: ACTION_CONFIRM, ACTION_PAUSE: ACTION_PAUSE,
    ACTION_THROW: ACTION_THROW, ACTION_MUTE: ACTION_MUTE
  };
  global.TG = global.TG || {};
  global.TG.input = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
