/* render.js — every visual is drawn in canvas/CSS code. No image assets. */
(function () {
  function rr(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function ellipse(ctx, x, y, rx, ry) {
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  var Render = {
    /* ---- scenery ---- */
    ground: function (ctx, levelName) {
      ctx.fillStyle = levelName === "Kitchen" ? "#d9c39a" : "#e8d5a8";
      ctx.fillRect(0, 0, 960, 600);
      // subtle checker floor, cheap and autumnal
      ctx.fillStyle = levelName === "Kitchen" ? "rgba(120,80,40,0.08)" : "rgba(150,110,50,0.07)";
      for (var y = 0; y < 600; y += 60) {
        for (var x = ((y / 60) % 2) * 60; x < 960; x += 120) ctx.fillRect(x, y, 60, 60);
      }
      if (levelName === "Barn") {
        ctx.fillStyle = "rgba(90,50,20,0.12)";
        ctx.fillRect(0, 0, 960, 600);
      }
    },

    walls: function (ctx, walls) {
      walls.forEach(function (w) {
        ctx.fillStyle = "#8a5a2b";
        rr(ctx, w.x, w.y, w.w, w.h, 4); ctx.fill();
        ctx.fillStyle = "#a9743c";
        ctx.fillRect(w.x + 3, w.y + 3, w.w - 6, 6);
      });
    },

    haystack: function (ctx, h) {
      ctx.fillStyle = "#d9a441";
      ctx.beginPath();
      ctx.moveTo(h.x, h.y + h.h);
      ctx.quadraticCurveTo(h.x + h.w / 2, h.y - 14, h.x + h.w, h.y + h.h);
      ctx.closePath(); ctx.fill();
      ctx.strokeStyle = "#b57f22"; ctx.lineWidth = 2;
      for (var i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(h.x + 10 + i * 11, h.y + h.h - 4);
        ctx.lineTo(h.x + 14 + i * 11, h.y + 12);
        ctx.stroke();
      }
    },

    oven: function (ctx, o, t) {
      ctx.fillStyle = "#5c5c66";
      rr(ctx, o.x, o.y, o.w, o.h, 6); ctx.fill();
      ctx.fillStyle = "#2e2e33";
      ctx.fillRect(o.x + 8, o.y + 26, o.w - 16, 20);
      // animated flame flicker in the oven window
      var flick = Math.sin(t * 9 + o.x) * 3;
      ctx.fillStyle = "#ff7a1a";
      ctx.beginPath();
      ctx.moveTo(o.x + 16, o.y + 44);
      ctx.quadraticCurveTo(o.x + 24, o.y + 28 + flick, o.x + 32, o.y + 44);
      ctx.quadraticCurveTo(o.x + 40, o.y + 30 - flick, o.x + 48, o.y + 44);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 11px sans-serif";
      ctx.fillText("HOT!", o.x + o.w / 2 - 14, o.y + 14);
    },

    corn: function (ctx, c, t) {
      var bob = Math.sin(t * 3 + c.x) * 3;
      ctx.fillStyle = "#f2c230";
      ellipse(ctx, c.x, c.y + bob, 9, 13);
      ctx.strokeStyle = "#c98f1b"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(c.x - 5, c.y + bob - 6); ctx.lineTo(c.x + 5, c.y + bob + 6); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x + 5, c.y + bob - 6); ctx.lineTo(c.x - 5, c.y + bob + 6); ctx.stroke();
      ctx.fillStyle = "#3f7a34";
      ctx.fillRect(c.x - 2, c.y + bob - 18, 4, 7);
    },

    exitGate: function (ctx, e, t) {
      var pulse = 0.5 + 0.5 * Math.sin(t * 4);
      ctx.fillStyle = "rgba(63,122,52," + (0.25 + 0.25 * pulse) + ")";
      ctx.fillRect(e.x - 8, e.y - 8, e.w + 16, e.h + 16);
      ctx.fillStyle = "#3f7a34";
      rr(ctx, e.x, e.y, e.w, e.h, 8); ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = "bold 13px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("EXIT", e.x + e.w / 2, e.y + e.h / 2 - 4);
      ctx.font = "18px sans-serif";
      ctx.fillText("\u2192", e.x + e.w / 2, e.y + e.h / 2 + 18);
      ctx.textAlign = "left";
    },

    knife: function (ctx, k) {
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.rotate(k.rot);
      ctx.fillStyle = "#c8ccd4";
      ctx.beginPath();
      ctx.moveTo(0, -14); ctx.lineTo(7, 4); ctx.lineTo(0, 10); ctx.lineTo(-7, 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#6b3f1d";
      ctx.fillRect(-3, 10, 6, 10);
      ctx.restore();
    },

    /* ---- characters ---- */
    turkey: function (ctx, p, t) {
      var cx = p.x + p.w / 2, cy = p.y + p.h / 2;
      var bob = p.moving ? Math.sin(p.walkPhase) * 2 : Math.sin(t * 2) * 1;
      var squashY = p.squash, squashX = 2 - p.squash;
      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.scale(squashX * p.facing, squashY);
      if (p.invuln > 0 && Math.floor(t * 12) % 2 === 0) ctx.globalAlpha = 0.4;
      // tail feathers (fan)
      ctx.fillStyle = "#a34d1f";
      for (var i = -2; i <= 2; i++) {
        ctx.save();
        ctx.rotate(i * 0.45);
        ellipse(ctx, 0, -16, 5, 13);
        ctx.restore();
      }
      // body
      ctx.fillStyle = "#8a5a2b";
      ellipse(ctx, 0, 0, 15, 13);
      ctx.fillStyle = "#c98a4b";
      ellipse(ctx, 0, 3, 10, 8);
      // wing
      ctx.fillStyle = "#6b3f1d";
      ellipse(ctx, -3, 1, 8, 5);
      // head
      ctx.fillStyle = "#8a5a2b";
      ellipse(ctx, 12, -12, 8, 8);
      // beak + wattle
      ctx.fillStyle = "#e8a838";
      ctx.beginPath(); ctx.moveTo(18, -13); ctx.lineTo(26, -10); ctx.lineTo(18, -8); ctx.closePath(); ctx.fill();
      ctx.fillStyle = "#c0392b";
      ellipse(ctx, 15, -5, 3, 5);
      // eye
      ctx.fillStyle = "#fff"; ellipse(ctx, 14, -14, 3, 3);
      ctx.fillStyle = "#000"; ellipse(ctx, 15, -14, 1.5, 1.5);
      ctx.restore();

      if (p.hidden) {
        ctx.fillStyle = "#3f7a34";
        ctx.font = "bold 12px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("HIDDEN!", cx, p.y - 8);
        ctx.textAlign = "left";
      }
    },

    farmer: function (ctx, f, t) {
      var cx = f.x + f.w / 2, cy = f.y + f.h / 2;
      var bob = Math.sin(f.walkPhase) * 2;
      var chasing = f.state === "chase";
      ctx.save();
      ctx.translate(cx, cy + bob);
      ctx.scale(f.facing, 1);
      // legs
      ctx.fillStyle = "#3a3a4a";
      ctx.fillRect(-10, 8, 7, 12);
      ctx.fillRect(3, 8, 7, 12);
      // body: overalls
      ctx.fillStyle = "#2f5d8a";
      rr(ctx, -14, -8, 28, 20, 5); ctx.fill();
      // shirt
      ctx.fillStyle = chasing ? "#c0392b" : "#d94f3d";
      rr(ctx, -14, -8, 28, 10, 5); ctx.fill();
      // arms
      ctx.fillStyle = "#d94f3d";
      ctx.fillRect(-18, -6, 6, 14);
      ctx.fillRect(12, -6, 6, 14);
      // head
      ctx.fillStyle = "#e8b98a";
      ellipse(ctx, 0, -16, 10, 10);
      // beard
      ctx.fillStyle = "#e8e0cc";
      ellipse(ctx, 2, -9, 7, 5);
      // hat
      ctx.fillStyle = "#6b3f1d";
      ctx.fillRect(-11, -26, 22, 5);
      ctx.fillRect(-8, -34, 16, 9);
      // angry / searching eyes
      ctx.fillStyle = "#000";
      ellipse(ctx, 3, -17, 1.6, 1.6);
      ellipse(ctx, 8, -17, 1.6, 1.6);
      ctx.restore();

      // state label + sight cone hint
      ctx.fillStyle = chasing ? "#9b1c1c" : "#6b3f1d";
      ctx.font = "bold 11px sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(chasing ? "!" : "?", cx, f.y - 6);
      ctx.textAlign = "left";
      if (chasing) {
        ctx.fillStyle = "rgba(155,28,28,0.9)";
        ctx.font = "bold 12px sans-serif";
        ctx.fillText("HE SEES YOU!", cx - 34, f.y - 20);
      }
    },

    particle: function (ctx, pt) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }
  };

  window.Render = Render;
})();
