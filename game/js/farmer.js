/* farmer.js — the farmer AI.
   States: PATROL (wander between waypoints), CHASE (line of sight to the
   player, or a fresh memory of where the player was), SEARCH (go to the
   last seen spot, look around, then give up and patrol again).
   Line of sight is blocked by walls and by the player hiding in a haystack. */
(function () {
  var STATE = { PATROL: "patrol", CHASE: "chase", SEARCH: "search" };

  function Farmer(x, y, speed, sight) {
    this.x = x; this.y = y;
    this.w = 34; this.h = 40;
    this.speed = speed;
    this.sight = sight;
    this.state = STATE.PATROL;
    this.facing = -1;
    this.waypoints = [{ x: 120, y: 120 }, { x: 840, y: 120 }, { x: 840, y: 480 }, { x: 120, y: 480 }];
    this.wpIndex = 0;
    this.lastSeen = null;
    this.memory = 0;          // seconds the farmer keeps chasing after losing sight
    this.searchTime = 0;
    this.walkPhase = 0;
    this.spotted = false;     // set true on the frame the farmer first spots the player
    this.stuckT = 0;          // seconds spent barely moving while trying to move
    this.lastX = x; this.lastY = y;
    this.sidestepT = 0;       // seconds left of a sidestep
    this.sideX = 0; this.sideY = 0;
    this.sideSign = 1;        // alternates so a sidestep never keeps pushing into the same wall
  }

  function rectsOverlap(a, b) {
    return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  }

  // Does any wall block the segment from the farmer to the player?
  Farmer.prototype.hasLineOfSight = function (player, walls) {
    var x0 = this.x + this.w / 2, y0 = this.y + this.h / 2;
    var x1 = player.x + player.w / 2, y1 = player.y + player.h / 2;
    var dx = x1 - x0, dy = y1 - y0;
    var dist = Math.hypot(dx, dy);
    if (dist > this.sight) return false;
    var steps = Math.ceil(dist / 8);
    for (var i = 1; i < steps; i++) {
      var px = x0 + dx * i / steps, py = y0 + dy * i / steps;
      for (var j = 0; j < walls.length; j++) {
        var w = walls[j];
        if (px > w.x && px < w.x + w.w && py > w.y && py < w.y + w.h) return false;
      }
    }
    return true;
  };

  Farmer.prototype.update = function (dt, player, level, collide) {
    this.spotted = false;
    var sees = !player.hidden && player.invuln <= 0 &&
      this.hasLineOfSight(player, level.walls);

    if (sees) {
      if (this.state !== STATE.CHASE) { this.spotted = true; AudioSys.spotted(); }
      this.state = STATE.CHASE;
      this.lastSeen = { x: player.x + player.w / 2, y: player.y + player.h / 2 };
      this.memory = 1.2;
    } else if (this.state === STATE.CHASE) {
      this.memory -= dt;
      if (this.memory <= 0) {
        this.state = STATE.SEARCH;
        this.searchTime = 2.5;
      }
    }

    var tx = 0, ty = 0, speed = this.speed;
    if (this.state === STATE.CHASE && this.lastSeen) {
      tx = this.lastSeen.x - (this.x + this.w / 2);
      ty = this.lastSeen.y - (this.y + this.h / 2);
      speed = this.speed * 1.12;
    } else if (this.state === STATE.SEARCH && this.lastSeen) {
      tx = this.lastSeen.x - (this.x + this.w / 2);
      ty = this.lastSeen.y - (this.y + this.h / 2);
      speed = this.speed * 0.7;
      this.searchTime -= dt;
      if (Math.hypot(tx, ty) < 24 || this.searchTime <= 0) {
        this.state = STATE.PATROL;
        this.lastSeen = null;
      }
    } else {
      var wp = this.waypoints[this.wpIndex];
      tx = wp.x - (this.x + this.w / 2);
      ty = wp.y - (this.y + this.h / 2);
      speed = this.speed * 0.55;
      if (Math.hypot(tx, ty) < 24) this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
    }

    var len = Math.hypot(tx, ty);
    if (len > 4) {
      var vx = tx / len * speed, vy = ty / len * speed;
      if (vx !== 0) this.facing = vx > 0 ? 1 : -1;
      // Unstick: if a wall corner has pinned the farmer, sidestep
      // perpendicular to the blocked direction for a short burst.
      if (this.sidestepT > 0) {
        this.sidestepT -= dt;
        vx = this.sideX * speed; vy = this.sideY * speed;
      }
      var ox = this.x, oy = this.y;
      this.x += vx * dt;
      collide(this, true);
      this.y += vy * dt;
      collide(this, false);
      this.walkPhase += dt * 10;
      var moved = Math.hypot(this.x - ox, this.y - oy);
      if (moved < speed * dt * 0.3) {
        this.stuckT += dt;
        if (this.stuckT > 0.7) {
          this.stuckT = 0;
          this.sidestepT = 0.9;
          // Sidestep perpendicular to the blocked direction (alternating
          // side each time) plus a back-off component, so the farmer
          // pulls off the wall corner instead of grinding into it.
          var sl = Math.hypot(tx, ty) || 1;
          var px = -ty / sl * this.sideSign, py = tx / sl * this.sideSign;
          var bx = -tx / sl * 0.6, by = -ty / sl * 0.6;
          var bl = Math.hypot(px + bx, py + by) || 1;
          this.sideX = (px + bx) / bl; this.sideY = (py + by) / bl;
          this.sideSign *= -1;
          if (this.state === STATE.PATROL) this.wpIndex = (this.wpIndex + 1) % this.waypoints.length;
          else { this.state = STATE.PATROL; this.lastSeen = null; }
        }
      } else {
        this.stuckT = 0;
      }
      this.lastX = this.x; this.lastY = this.y;
    }
    this.x = Math.max(16, Math.min(960 - 16 - this.w, this.x));
    this.y = Math.max(16, Math.min(600 - 16 - this.h, this.y));
  };

  Farmer.prototype.stateLabel = function () {
    if (this.state === STATE.CHASE) return "CHASING!";
    if (this.state === STATE.SEARCH) return "SEARCHING…";
    return "patrolling";
  };

  window.Farmer = Farmer;
})();
