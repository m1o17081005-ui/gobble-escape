/* game.js — main loop, state machine, input, collisions, hazards, HUD.
   States: title, playing, caught, win. No network, no external assets. */
(function () {
  var canvas = document.getElementById("game");
  var ctx = canvas.getContext("2d");
  var W = 960, H = 600;

  var $ = function (id) { return document.getElementById(id); };

  var state = "title";
  var levelIndex = 0;
  var level = null;
  var player = null;
  var farmer = null;
  var knives = [];
  var knifeTimer = 0;
  var particles = [];
  var rings = [];   // expanding rustle rings {x, y, t}
  var score = 0;
  var lives = 3;
  var distance = 0;
  var time = 0;
  var lastTs = 0;
  var shake = 0;
  var toastTimer = null;
  var ovenHurtCd = 0;

  var input = { left: false, right: false, up: false, down: false };

  function show(id, on) { $(id).classList.toggle("hidden", !on); }

  function toast(msg, ms) {
    var el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.add("hidden"); }, ms || 2200);
  }

  function burst(x, y, color, n, speed) {
    for (var i = 0; i < (n || 12); i++) {
      var a = Math.random() * Math.PI * 2;
      var s = (speed || 120) * (0.4 + Math.random() * 0.8);
      particles.push({
        x: x, y: y,
        vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40,
        life: 0.6 + Math.random() * 0.4, maxLife: 1,
        size: 2 + Math.random() * 3, color: color
      });
    }
  }

  function loadLevel(i) {
    levelIndex = i;
    var def = LEVELS[i];
    // deep-copy the mutable bits so a retry resets corn
    level = {
      name: def.name, intro: def.intro,
      farmerSpeed: def.farmerSpeed, farmerSight: def.farmerSight,
      knifeRate: def.knifeRate, knifeSpeed: def.knifeSpeed,
      playerStart: def.playerStart, exit: def.exit,
      walls: def.walls, haystacks: def.haystacks, ovens: def.ovens,
      corn: def.corn.map(function (c) { return { x: c.x, y: c.y, taken: false }; })
    };
    player = new Player(level.playerStart.x, level.playerStart.y);
    farmer = new Farmer(480, 150, level.farmerSpeed, level.farmerSight);
    knives = [];
    rings = [];
    knifeTimer = 0;
    ovenHurtCd = 0;
    toast(level.intro, 2600);
    show("exit-dist", true);
    updateHud();
  }

  function startGame() {
    AudioSys.unlock();
    AudioSys.startMusic();
    score = 0; lives = 3; distance = 0;
    loadLevel(0);
    state = "playing";
    show("screen-title", false);
    show("screen-caught", false);
    show("screen-win", false);
    show("hud", true);
  }

  function endCaught(reason) {
    if (state !== "playing") return;
    state = "caught";
    AudioSys.stopMusic();
    AudioSys.lose();
    $("caught-text").textContent = reason || "The farmer got you. The oven was already warm.";
    $("caught-stats").textContent = "Score " + score + "  •  Level " + (levelIndex + 1) + " (" + level.name + ")  •  Distance " + Math.round(distance) + "m";
    show("screen-caught", true);
    $("screen-caught").classList.add("zoom-pulse");
    show("hud", false);
    show("exit-dist", false);
  }

  function endWin() {
    state = "win";
    AudioSys.stopMusic();
    AudioSys.win();
    $("win-stats").textContent = "Final score " + score + "  •  Distance " + Math.round(distance) + "m  •  Lives left " + lives;
    show("screen-win", true);
    $("screen-win").classList.add("zoom-pulse");
    show("hud", false);
    show("exit-dist", false);
  }

  function hurtPlayer(reason) {
    if (player.invuln > 0 || player.iframes > 0 || state !== "playing") return;
    lives--;
    player.invuln = 2;
    player.squash = 0.6;
    shake = 18;   // ~150ms hard shake (decays at 120/s)
    var vig = $("vignette");
    vig.classList.remove("flash");
    void vig.offsetWidth;   // restart the animation
    vig.classList.add("flash");
    burst(player.x + 15, player.y + 15, "#e74c3c", 18, 160);
    AudioSys.hit();
    updateHud();
    if (lives <= 0) {
      endCaught(reason);
    } else {
      toast("Ouch! " + lives + (lives === 1 ? " life" : " lives") + " left — run!", 1800);
      // knock the player back toward the start side of the farmer
      player.x = level.playerStart.x;
      player.y = level.playerStart.y;
      farmer.x = 480; farmer.y = 150;
      farmer.state = "patrol";
    }
  }

  /* ---- collision: resolve one axis against walls ---- */
  function collideWithWalls(ent, isX) {
    for (var i = 0; i < level.walls.length; i++) {
      var w = level.walls[i];
      if (ent.x < w.x + w.w && ent.x + ent.w > w.x &&
          ent.y < w.y + w.h && ent.y + ent.h > w.y) {
        if (isX) {
          if (ent.vx > 0) ent.x = w.x - ent.w;
          else if (ent.vx < 0) ent.x = w.x + w.w;
          else ent.x = ent.x < w.x ? w.x - ent.w : w.x + w.w;
        } else {
          if (ent.vy > 0) ent.y = w.y - ent.h;
          else if (ent.vy < 0) ent.y = w.y + w.h;
          else ent.y = ent.y < w.y ? w.y - ent.h : w.y + w.h;
        }
      }
    }
  }
  // The farmer has no vx/vy set by its own update; give it a velocity
  // estimate from its movement each frame via a wrapper below.
  function collideFarmer(f, isX) {
    f.vx = f.vx || 0; f.vy = f.vy || 0;
    collideWithWalls(f, isX);
  }

  function overlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  function updateHud() {
    $("hud-score").textContent = score;
    $("hud-dist").textContent = Math.round(distance) + "m";
    $("hud-level").textContent = (levelIndex + 1) + " · " + level.name;
    $("hud-lives").textContent = "❤".repeat(Math.max(0, lives)) + "♡".repeat(Math.max(0, 3 - lives));
    // HIDDEN pill: unmissable stealth state.
    $("hud-hidden").style.display = (player && player.hidden) ? "" : "none";
    // EXIT distance under the HUD.
    if (level && player) {
      var ed = Math.hypot(level.exit.x + level.exit.w / 2 - (player.x + 15),
        level.exit.y + level.exit.h / 2 - (player.y + 15)) / 10;
      $("exit-dist").textContent = "EXIT → " + Math.round(ed) + "m";
    }
    var d = $("hud-dash");
    var ring = $("hud-dash-ring");
    if (player && player.dashReady()) {
      d.textContent = "READY"; d.style.color = "#7dd87d";
      ring.style.background = "conic-gradient(#7dd87d 100%, rgba(255,255,255,.18) 0)";
    } else if (player) {
      var frac = player.dashFraction();
      d.textContent = Math.ceil(frac * 100) + "%"; d.style.color = "#e8a838";
      ring.style.background = "conic-gradient(#e8a838 " + Math.round(frac * 100) + "%, rgba(255,255,255,.18) 0)";
    }
  }

  function update(dt) {
    time += dt;
    ovenHurtCd = Math.max(0, ovenHurtCd - dt);
    shake = Math.max(0, shake - dt * 120);   // hard shake lasts ~150ms

    var px = player.x, py = player.y;
    player.update(dt, input, level, collideWithWalls);
    distance += Math.hypot(player.x - px, player.y - py) / 10;

    // Dash trail particles.
    if (player.dashTime > 0) {
      particles.push({
        x: player.x + 15 + (Math.random() - 0.5) * 20,
        y: player.y + 15 + (Math.random() - 0.5) * 20,
        vx: -player.vx * 0.3, vy: -player.vy * 0.3,
        life: 0.35, maxLife: 0.35, size: 3 + Math.random() * 3, color: "#e8a838"
      });
    }

    // farmer: track velocity for wall sliding
    var fx = farmer.x, fy = farmer.y;
    farmer.update(dt, player, level, collideFarmer);
    farmer.vx = (farmer.x - fx) / Math.max(dt, 0.001);
    farmer.vy = (farmer.y - fy) / Math.max(dt, 0.001);

    // corn pickup: +50, but the rustle pings a nearby farmer (180px, 1.5s)
    level.corn.forEach(function (c) {
      if (!c.taken && Math.hypot(c.x - (player.x + 15), c.y - (player.y + 15)) < 26) {
        c.taken = true;
        score += 50;
        burst(c.x, c.y, "#f2c230", 10, 100);
        rings.push({ x: c.x, y: c.y, t: 0 });
        AudioSys.pickup();
        AudioSys.rustle();
        var fd = Math.hypot(farmer.x + farmer.w / 2 - (player.x + 15),
          farmer.y + farmer.h / 2 - (player.y + 15));
        if (fd < 180) {
          farmer.ping(player.x + 15, player.y + 15, 1.5);
          toast("Rustle! The farmer heard that!", 1200);
        }
      }
    });

    // ovens burn
    level.ovens.forEach(function (o) {
      if (overlap(player, o) && ovenHurtCd <= 0) {
        ovenHurtCd = 1;
        AudioSys.burn();
        hurtPlayer("You stood on a hot oven. Crispy is not a career goal.");
      }
    });

    // falling knives: telegraph 0.6s (ground shadow + warning sound)
    // before the knife starts falling.
    if (level.knifeRate > 0) {
      knifeTimer += dt;
      var interval = 1 / level.knifeRate;
      if (knifeTimer >= interval) {
        knifeTimer = 0;
        knives.push({
          x: 40 + Math.random() * 880, y: -20,
          vy: level.knifeSpeed, rot: Math.random() * Math.PI, vr: (Math.random() - 0.5) * 3,
          state: "warn", warnT: 0.6
        });
        AudioSys.knifeWarn();
      }
    }
    for (var i = knives.length - 1; i >= 0; i--) {
      var k = knives[i];
      if (k.state === "warn") {
        k.warnT -= dt;
        if (k.warnT <= 0) { k.state = "fall"; AudioSys.knife(); }
        continue;
      }
      k.y += k.vy * dt;
      k.rot += k.vr * dt;
      if (k.y > 620) { knives.splice(i, 1); continue; }
      if (Math.abs(k.x - (player.x + 15)) < 22 && Math.abs(k.y - (player.y + 15)) < 24) {
        knives.splice(i, 1);
        hurtPlayer("A falling knife got you. The kitchen is not a safe place.");
      }
    }

    // farmer catches the player (dash i-frames let you pass through him)
    if (!player.hidden && player.iframes <= 0 && overlap(player, farmer)) {
      hurtPlayer("The farmer grabbed you by the drumstick.");
    }

    // reached the exit gate
    if (overlap(player, level.exit)) {
      score += 200;
      AudioSys.levelClear();
      burst(player.x + 15, player.y + 15, "#7dd87d", 20, 180);
      if (levelIndex + 1 >= LEVELS.length) {
        endWin();
      } else {
        loadLevel(levelIndex + 1);
      }
    }

    // particles
    for (var j = particles.length - 1; j >= 0; j--) {
      var p = particles[j];
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 200 * dt;
      if (p.life <= 0) particles.splice(j, 1);
    }

    // rustle rings expand for 0.7s
    for (var r = rings.length - 1; r >= 0; r--) {
      rings[r].t += dt / 0.7;
      if (rings[r].t >= 1) rings.splice(r, 1);
    }

    updateHud();
  }

  function draw() {
    ctx.save();
    if (shake > 0) {
      ctx.translate((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
    }
    Render.ground(ctx, level ? level.name : "Farm");
    if (level) {
      Render.decor(ctx, level.name, time);
      Render.walls(ctx, level.walls, level.name);
      level.haystacks.forEach(function (h) { Render.haystack(ctx, h); });
      level.ovens.forEach(function (o) { Render.oven(ctx, o, time); });
      Render.exitGate(ctx, level.exit, time);
      Render.exitEdgeArrow(ctx, player, level.exit, time);
      level.corn.forEach(function (c) { if (!c.taken) Render.corn(ctx, c, time); });
      knives.forEach(function (k) { Render.knife(ctx, k, time); });
      Render.turkey(ctx, player, time);
      // Straw over a hidden turkey: stealth must read instantly.
      if (player.hidden) {
        for (var hi = 0; hi < level.haystacks.length; hi++) {
          var hs = level.haystacks[hi];
          if (player.x + player.w / 2 > hs.x && player.x + player.w / 2 < hs.x + hs.w &&
              player.y + player.h / 2 > hs.y && player.y + player.h / 2 < hs.y + hs.h) {
            Render.haystackCover(ctx, hs);
            break;
          }
        }
      }
      Render.farmer(ctx, farmer, time);
      particles.forEach(function (p) { Render.particle(ctx, p); });
      rings.forEach(function (rg) { Render.ring(ctx, rg.x, rg.y, rg.t, "#e8a838"); });
      // farmer state tag
      ctx.fillStyle = "rgba(58,36,16,0.85)";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText("Farmer: " + farmer.stateLabel(), 24, 574);
      if (player.hidden) {
        ctx.fillStyle = "rgba(63,122,52,0.9)";
        ctx.fillText("You are hidden — stay still!", 700, 574);
      }
    }
    ctx.restore();
  }

  function loop(ts) {
    requestAnimationFrame(loop);
    var dt = Math.min(0.05, (ts - lastTs) / 1000 || 0.016);
    lastTs = ts;
    if (state === "playing") update(dt);
    else if (state === "title") { time += dt; drawTitleBackdrop(); return; }
    draw();
  }

  // A gentle animated backdrop behind the title card.
  function drawTitleBackdrop() {
    Render.ground(ctx, "Farm");
    var demoTurkey = { x: 430, y: 380, w: 30, h: 30, facing: 1, squash: 1, invuln: 0, moving: true, walkPhase: time * 6, hidden: false };
    Render.turkey(ctx, demoTurkey, time);
    ctx.fillStyle = "rgba(58,36,16,0.75)";
    ctx.font = "bold 15px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("~ the turkey is already running ~", 480, 470);
    ctx.textAlign = "left";
  }

  /* ---- input ---- */
  var KEYMAP = {
    ArrowLeft: "left", KeyA: "left",
    ArrowRight: "right", KeyD: "right",
    ArrowUp: "up", KeyW: "up",
    ArrowDown: "down", KeyS: "down"
  };
  window.addEventListener("keydown", function (e) {
    if (KEYMAP[e.code]) { input[KEYMAP[e.code]] = true; e.preventDefault(); }
    if (e.code === "Space") {
      e.preventDefault();
      if (state === "playing") player.tryDash();
    }
    if (e.code === "KeyM") toggleSound();
    if (e.code === "Enter" && state === "title") startGame();
  });
  window.addEventListener("keyup", function (e) {
    if (KEYMAP[e.code]) input[KEYMAP[e.code]] = false;
  });
  // Keep the game from sticking keys when the window loses focus.
  window.addEventListener("blur", function () {
    input.left = input.right = input.up = input.down = false;
  });

  function toggleSound() {
    AudioSys.unlock();
    var muted = AudioSys.toggleMute();
    $("btn-sound").textContent = muted ? "♪ Sound: OFF" : "♪ Sound: ON";
    if (!muted) AudioSys.gobble();
  }

  $("btn-start").addEventListener("click", function () { AudioSys.gobble(); startGame(); });
  $("btn-retry").addEventListener("click", function () { startGame(); });
  $("btn-again").addEventListener("click", function () { startGame(); });
  $("btn-menu-caught").addEventListener("click", function () {
    state = "title"; show("screen-caught", false); show("screen-title", true); show("hud", false); show("exit-dist", false);
  });
  $("btn-menu-win").addEventListener("click", function () {
    state = "title"; show("screen-win", false); show("screen-title", true); show("hud", false); show("exit-dist", false);
  });
  $("btn-sound").addEventListener("click", toggleSound);

  // Expose a tiny handle for automated smoke-testing only.
  window.GobbleEscape = {
    state: function () { return state; },
    start: startGame,
    score: function () { return score; },
    levelName: function () { return level ? level.name : null; },
    levelIndex: function () { return levelIndex; },
    lives: function () { return lives; },
    hidden: function () { return player ? player.hidden : false; },
    farmerState: function () { return farmer ? farmer.state : null; },
    exitDistM: function () {
      if (!level || !player) return null;
      return Math.round(Math.hypot(level.exit.x + level.exit.w / 2 - (player.x + 15),
        level.exit.y + level.exit.h / 2 - (player.y + 15)) / 10);
    },
    knives: function () { return knives.map(function (k) { return k.state || "fall"; }); },
    pos: function () { return player ? { x: Math.round(player.x), y: Math.round(player.y), fx: Math.round(farmer.x), fy: Math.round(farmer.y), lives: lives } : null; },
    // Test-only helpers: place the player / farmer exactly.
    warp: function (x, y) { if (player) { player.x = x; player.y = y; } },
    warpFarmer: function (x, y) { if (farmer) { farmer.x = x; farmer.y = y; } },
    setLives: function (n) { lives = n; updateHud(); },
    loadLevel: loadLevel,
    hurt: hurtPlayer
  };

  requestAnimationFrame(loop);
})();
