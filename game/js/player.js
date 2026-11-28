/* player.js — the turkey: movement, dash/flap, hiding, squash & stretch. */
(function () {
  var SPEED = 210;
  var DASH_SPEED = 520;
  var DASH_TIME = 0.22;
  var DASH_COOLDOWN = 1.6;

  function Player(x, y) {
    this.x = x; this.y = y;
    this.w = 30; this.h = 30;
    this.vx = 0; this.vy = 0;
    this.facing = 1;            // 1 = right, -1 = left
    this.dashTime = 0;
    this.dashCd = 0;
    this.hidden = false;
    this.wasHidden = false;
    this.squash = 1;            // squash/stretch factor, 1 = normal
    this.invuln = 0;            // seconds of post-hit invulnerability
    this.moving = false;
    this.walkPhase = 0;
  }

  Player.prototype.tryDash = function () {
    if (this.dashCd > 0 || this.dashTime > 0) return false;
    this.dashTime = DASH_TIME;
    this.dashCd = DASH_COOLDOWN;
    this.squash = 0.7;
    AudioSys.dash();
    return true;
  };

  Player.prototype.update = function (dt, input, level, collide) {
    var ax = 0, ay = 0;
    if (input.left) ax -= 1;
    if (input.right) ax += 1;
    if (input.up) ay -= 1;
    if (input.down) ay += 1;
    var len = Math.hypot(ax, ay);
    if (len > 0) { ax /= len; ay /= len; }
    this.moving = len > 0;
    if (ax !== 0) this.facing = ax > 0 ? 1 : -1;
    if (this.moving) this.walkPhase += dt * 12;

    this.dashCd = Math.max(0, this.dashCd - dt);
    this.invuln = Math.max(0, this.invuln - dt);
    // squash recovers toward 1
    this.squash += (1 - this.squash) * Math.min(1, dt * 8);

    var speed = SPEED;
    if (this.dashTime > 0) {
      this.dashTime -= dt;
      speed = DASH_SPEED;
    }
    this.vx = ax * speed;
    this.vy = ay * speed;

    // Move axis by axis so walls slide instead of sticking.
    this.x += this.vx * dt;
    collide(this, true);
    this.y += this.vy * dt;
    collide(this, false);

    // Clamp inside the arena.
    this.x = Math.max(16, Math.min(960 - 16 - this.w, this.x));
    this.y = Math.max(16, Math.min(600 - 16 - this.h, this.y));

    // Hiding: standing still (or barely moving) inside a haystack.
    this.hidden = false;
    if (!this.moving && this.dashTime <= 0) {
      for (var i = 0; i < level.haystacks.length; i++) {
        var h = level.haystacks[i];
        if (this.x + this.w / 2 > h.x && this.x + this.w / 2 < h.x + h.w &&
            this.y + this.h / 2 > h.y && this.y + this.h / 2 < h.y + h.h) {
          this.hidden = true;
          break;
        }
      }
    }
    if (this.hidden && !this.wasHidden) AudioSys.hide();
    this.wasHidden = this.hidden;
  };

  Player.prototype.dashReady = function () { return this.dashCd <= 0; };
  Player.prototype.dashFraction = function () {
    return this.dashCd <= 0 ? 1 : 1 - this.dashCd / DASH_COOLDOWN;
  };

  window.Player = Player;
})();
