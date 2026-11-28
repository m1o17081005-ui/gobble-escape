/* audio.js — all sounds synthesized with WebAudio, no audio files. */
(function () {
  var ctx = null;
  var master = null;
  var musicTimer = null;
  var musicOn = false;
  var muted = false;
  var step = 0;

  // Simple cheerful loop: C major pentatonic-ish bass + pluck melody.
  var MELODY = [523, 659, 784, 659, 880, 784, 659, 587, 523, 587, 659, 0, 784, 659, 523, 0];
  var BASS = [131, 131, 175, 196, 131, 175, 196, 220];

  function ensure() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    }
    if (ctx.state === "suspended") ctx.resume();
    return true;
  }

  function tone(freq, dur, type, vol, when, slideTo) {
    if (!ctx || muted) return;
    var t = ctx.currentTime + (when || 0);
    var o = ctx.createOscillator();
    var g = ctx.createGain();
    o.type = type || "sine";
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noiseBurst(dur, vol, when) {
    if (!ctx || muted) return;
    var t = ctx.currentTime + (when || 0);
    var len = Math.floor(ctx.sampleRate * dur);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var data = buf.getChannelData(0);
    for (var i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var src = ctx.createBufferSource();
    src.buffer = buf;
    var g = ctx.createGain();
    g.gain.value = vol || 0.15;
    var f = ctx.createBiquadFilter();
    f.type = "lowpass"; f.frequency.value = 1200;
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t);
  }

  function playMusicStep() {
    if (!musicOn || muted) return;
    var m = MELODY[step % MELODY.length];
    var b = BASS[Math.floor(step / 2) % BASS.length];
    if (m) tone(m, 0.22, "triangle", 0.10);
    if (step % 2 === 0) tone(b, 0.4, "sine", 0.12);
    step++;
    musicTimer = setTimeout(playMusicStep, 240);
  }

  window.AudioSys = {
    unlock: function () { ensure(); },
    isMuted: function () { return muted; },
    toggleMute: function () {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    startMusic: function () {
      if (!ensure() || musicOn) return;
      musicOn = true; step = 0; playMusicStep();
    },
    stopMusic: function () {
      musicOn = false;
      if (musicTimer) { clearTimeout(musicTimer); musicTimer = null; }
    },
    // Comedic two-note gobble: low honk sliding down, then a chirp.
    gobble: function () { tone(320, 0.12, "square", 0.12, 0, 180); tone(520, 0.09, "square", 0.10, 0.13, 700); },
    dash: function () { noiseBurst(0.18, 0.18); tone(500, 0.16, "sine", 0.10, 0, 900); },
    pickup: function () { tone(880, 0.10, "sine", 0.16); tone(1318, 0.14, "sine", 0.16, 0.08); },
    hit: function () { tone(160, 0.3, "sawtooth", 0.22, 0, 60); noiseBurst(0.2, 0.2); },
    burn: function () { noiseBurst(0.35, 0.2); tone(220, 0.3, "sawtooth", 0.12, 0, 90); },
    knife: function () { tone(1200, 0.12, "sine", 0.10, 0, 300); },
    hide: function () { tone(420, 0.15, "triangle", 0.12); tone(420, 0.15, "triangle", 0.12, 0.16); },
    spotted: function () { tone(700, 0.1, "square", 0.14); tone(700, 0.1, "square", 0.14, 0.12); tone(950, 0.18, "square", 0.14, 0.24); },
    levelClear: function () {
      [523, 659, 784, 1046].forEach(function (f, i) { tone(f, 0.22, "triangle", 0.16, i * 0.12); });
    },
    win: function () {
      [523, 659, 784, 1046, 1318].forEach(function (f, i) { tone(f, 0.3, "triangle", 0.16, i * 0.14); });
    },
    lose: function () {
      [400, 350, 300, 200].forEach(function (f, i) { tone(f, 0.3, "sawtooth", 0.12, i * 0.18); });
    }
  };
})();
