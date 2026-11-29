// Synthesised sound with the Web Audio API: no audio files, nothing to
// load. A gobble, corn pops, the spotted sting, the catch thud and the
// escape jingle. Sound starts on the first user gesture, as browsers ask,
// and M mutes it. Every call is safe when audio is unavailable.
(function (global) {
  'use strict';

  function createAudio() {
    var context = null;
    var muted = false;

    function ensure() {
      if (context) return context;
      var Ctor = global.AudioContext || global.webkitAudioContext;
      if (!Ctor) return null;
      try {
        context = new Ctor();
      } catch (error) {
        context = null;
      }
      return context;
    }

    function tone(freq, seconds, type, gain, slideTo) {
      if (muted) return;
      var ctx = ensure();
      if (!ctx) return;
      if (ctx.state === 'suspended') ctx.resume();
      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var amp = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(freq, now);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
      amp.gain.setValueAtTime(gain || 0.12, now);
      amp.gain.exponentialRampToValueAtTime(0.001, now + seconds);
      osc.connect(amp);
      amp.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + seconds + 0.02);
    }

    function gobble() {
      tone(180, 0.09, 'square', 0.06, 120);
      setTimeout(function () { tone(200, 0.09, 'square', 0.06, 130); }, 90);
      setTimeout(function () { tone(170, 0.13, 'square', 0.06, 100); }, 180);
    }

    function cornPop(golden) {
      tone(golden ? 880 : 660, 0.12, 'triangle', 0.1, golden ? 1320 : 990);
    }

    function spotted() {
      tone(520, 0.16, 'sawtooth', 0.08, 780);
      setTimeout(function () { tone(780, 0.2, 'sawtooth', 0.08, 520); }, 120);
    }

    function caught() {
      tone(160, 0.3, 'sawtooth', 0.12, 60);
      gobble();
    }

    function thrown() {
      tone(300, 0.14, 'sine', 0.07, 620);
    }

    function nearMiss() {
      tone(740, 0.1, 'triangle', 0.09, 1180);
    }

    function escaped() {
      var notes = [523, 659, 784, 1047];
      notes.forEach(function (note, index) {
        setTimeout(function () { tone(note, 0.22, 'triangle', 0.1); }, index * 120);
      });
      setTimeout(gobble, 520);
    }

    function toggleMute() {
      muted = !muted;
      return muted;
    }

    function isMuted() { return muted; }

    return {
      gobble: gobble, cornPop: cornPop, spotted: spotted, caught: caught,
      thrown: thrown, nearMiss: nearMiss, escaped: escaped,
      toggleMute: toggleMute, isMuted: isMuted
    };
  }

  var api = { createAudio: createAudio };
  global.TG = global.TG || {};
  global.TG.audio = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
