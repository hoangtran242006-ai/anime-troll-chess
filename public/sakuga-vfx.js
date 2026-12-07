// Dedicated Hand-Drawn 2D Sakuga Anime VFX Canvas Renderer
// Features: 12fps stepped contour boil, Manga Shuuchusen speed-lines, B&W Impact Frames,
// 3-pass cel-shaded ink strokes, Katakana SFX typography, and bespoke character setpieces.

function seededHash(n) {
  const x = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return x - Math.floor(x);
}

export class SakugaVfxCanvas {
  constructor(canvasEl) {
    this.canvas = canvasEl;
    this.ctx = this.canvas.getContext('2d');
    this.animating = false;

    // Active FX queues
    this.speedLines = [];      // { cx, cy, color, life, decay }
    this.impactFrames = [];    // { cx, cy, invert, life }
    this.beams = [];           // { x1, y1, x2, y2, thickness, color, coreColor, outlineColor, life, decay }
    this.orbs = [];            // { cx, cy, orbitR, angle, progress, mode } ('purple' | 'kamehameha')
    this.slashes = [];         // { x, y, len, angle, curve, color, life }
    this.clouds = [];          // { x, y, vx, vy, r, fill, shadow, life, decay }
    this.rings = [];           // { x, y, r, maxRadius, color, width, speedFactor, life }
    this.bolts = [];           // { x1, y1, x2, y2, color, inkColor, spread, life }
    this.projectiles = [];     // { x1, y1, x2, y2, t, speed, kind, angle } ('knife' | 'fire_arrow' | 'meteor' | 'bajrang_fist')
    this.flames = [];          // { x, y, vx, vy, size, color1, color2, life, decay }
    this.shards = [];          // { x, y, vx, vy, rot, vrot, size, color, life }
    this.bricks = [];          // { x, y, vx, vy, gravity, w, h, rot, vrot, color, life }
    this.kanji = [];           // { text, x, y, vx, vy, size, rot, color, stroke, life, decay }
    this.voidEclipses = [];    // { cx, cy, maxR, life, decay }
    this.dioClocks = [];       // { cx, cy, r, handAngle, life, decay }
    this.shadowRunes = [];     // { cx, cy, r, rot, life, decay }
    this.punchCones = [];      // { x1, y1, x2, y2, thickness, life }
    this.cracks = [];          // { branches, life }
    this.timeFreezeGrain = false;

    this.resize();
    window.addEventListener('resize', () => this.resize());
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  setTimeFreezeGrain(active) {
    const prev = this.timeFreezeGrain;
    this.timeFreezeGrain = Boolean(active);
    if (this.timeFreezeGrain && !prev) this.start();
  }

  triggerImpactFrames(cx, cy, count = 3) {
    for (let i = 0; i < count; i++) {
      setTimeout(() => {
        this.impactFrames.push({
          cx,
          cy,
          invert: i % 2 === 0,
          life: 1
        });
        this.start();
      }, i * 58);
    }
  }

  spawnSpeedLines(cx, cy, color = 'rgba(255,255,255,0.65)', durationSec = 1.6) {
    this.speedLines.push({
      cx,
      cy,
      color,
      life: 1,
      decay: 1 / (durationSec * 60)
    });
    this.start();
  }

  spawnKanji(text, x, y, color = '#facc15', size = 34, rot = -0.14) {
    this.kanji.push({
      text,
      x,
      y,
      vx: (Math.random() - 0.5) * 0.8,
      vy: -0.9 - Math.random() * 0.7,
      size,
      rot,
      color,
      stroke: '#09090b',
      life: 1,
      decay: 0.0085 // ~1.9s float
    });
    this.start();
  }

  spawnInkSlash(x, y, size = 86, color = '#ef4444') {
    for (let i = 0; i < 5; i++) {
      this.slashes.push({
        x: x + (Math.random() - 0.5) * size * 0.55,
        y: y + (Math.random() - 0.5) * size * 0.55,
        len: size * (1.05 + Math.random() * 0.75),
        angle: Math.random() * Math.PI,
        curve: (Math.random() - 0.5) * 28,
        color: i % 2 === 0 ? color : '#ffffff',
        life: 1
      });
    }
    this.start();
  }

  spawnCelClouds(x, y, count = 14, fill = '#f8fafc', shadow = '#94a3b8') {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 1.2 + Math.random() * 4.5;
      this.clouds.push({
        x: x + (Math.random() - 0.5) * 26,
        y: y + (Math.random() - 0.5) * 26,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.1,
        r: 14 + Math.random() * 20,
        fill,
        shadow,
        life: 1,
        decay: 0.011 + Math.random() * 0.008
      });
    }
    this.start();
  }

  spawnCelFlames(x, y, count = 16, c1 = '#fb923c', c2 = '#fef08a') {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
      const sp = 1.5 + Math.random() * 5.2;
      this.flames.push({
        x: x + (Math.random() - 0.5) * 24,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 1.5,
        size: 10 + Math.random() * 14,
        color1: c1,
        color2: c2,
        life: 1,
        decay: 0.012 + Math.random() * 0.01
      });
    }
    this.start();
  }

  spawnBolt(x1, y1, x2, y2, color = '#ef4444', inkColor = '#09090b', spread = 32) {
    this.bolts.push({ x1, y1, x2, y2, color, inkColor, spread, life: 1 });
    this.start();
  }

  spawnBeam(x1, y1, x2, y2, thickness, color = '#a855f7', coreColor = '#fdf4ff') {
    this.beams.push({
      x1, y1, x2, y2, thickness, color, coreColor, outlineColor: '#09090b',
      life: 1, decay: 0.012
    });
    this.start();
  }

  spawnChargeOrbs(cx, cy, orbitR, mode = 'purple') {
    this.orbs.push({ cx, cy, orbitR, angle: 0, progress: 0, mode });
    this.start();
  }

  spawnRing(x, y, color, maxRadius = 260, width = 7, speedFactor = 0.1) {
    this.rings.push({ x, y, r: 10, maxRadius, color, width, speedFactor, life: 1 });
    this.start();
  }

  spawnVoidEclipse(cx, cy, maxR) {
    this.voidEclipses.push({ cx, cy, maxR, life: 1, decay: 0.0085 });
    this.start();
  }

  spawnDioClock(cx, cy, r) {
    this.dioClocks.push({ cx, cy, r, handAngle: -Math.PI / 2, life: 1, decay: 0.009 });
    this.start();
  }

  spawnShadowRune(cx, cy, r) {
    this.shadowRunes.push({ cx, cy, r, rot: 0, life: 1, decay: 0.009 });
    this.start();
  }

  spawnProjectile(x1, y1, x2, y2, kind = 'knife', delaySec = 0, speed = 0.045) {
    this.projectiles.push({
      x1, y1, x2, y2,
      t: -delaySec * 60 * speed,
      speed,
      kind,
      angle: Math.atan2(y2 - y1, x2 - x1)
    });
    this.start();
  }

  spawnPunchCone(x1, y1, x2, y2, thickness) {
    this.punchCones.push({ x1, y1, x2, y2, thickness, life: 1 });
    this.start();
  }

  spawnShatterShards(x, y, colors = ['#ef4444', '#f8fafc', '#18181b'], count = 16) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 3 + Math.random() * 8.5;
      this.shards.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 2.2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.3,
        size: 7 + Math.random() * 9,
        color: colors[i % colors.length],
        life: 1
      });
    }
    this.start();
  }

  spawnFlyingBricks(x, y, isLight) {
    const color = isLight ? '#ebecd0' : '#739552';
    for (let i = 0; i < 4; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const sp = 4.5 + Math.random() * 8.5;
      this.bricks.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 3.5,
        gravity: 0.28,
        w: 12 + Math.random() * 11,
        h: 8 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.24,
        color,
        life: 1
      });
    }
    this.start();
  }

  spawnGroundCracks(x, y, radius = 55) {
    const branches = [];
    for (let b = 0; b < 6; b++) {
      let angle = (Math.PI * 2 * b) / 6 + (Math.random() - 0.5) * 0.4;
      const pts = [{ x, y }];
      let cx = x, cy = y;
      for (let seg = 0; seg < 4; seg++) {
        angle += (Math.random() - 0.5) * 0.65;
        const step = (radius / 4) * (0.8 + Math.random() * 0.5);
        cx += Math.cos(angle) * step;
        cy += Math.sin(angle) * step;
        pts.push({ x: cx, y: cy });
      }
      branches.push(pts);
    }
    this.cracks.push({ branches, life: 1 });
    this.start();
  }

  drawBoiledLightning(ctx, x1, y1, x2, y2, spread, color, inkColor, stepFrame, seedBase) {
    const steps = 12;
    const dx = (x2 - x1) / steps;
    const dy = (y2 - y1) / steps;
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;

    const pts = [{ x: x1, y: y1 }];
    for (let i = 1; i < steps; i++) {
      const jitter = (seededHash(stepFrame * 31 + seedBase + i * 7) - 0.5) * spread;
      pts.push({ x: x1 + dx * i + nx * jitter, y: y1 + dy * i + ny * jitter });
    }
    pts.push({ x: x2, y: y2 });

    // Pass 1: Heavy black ink contour
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 7.5;
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.stroke();

    // Pass 2: Cel accent color
    ctx.strokeStyle = color;
    ctx.lineWidth = 4.2;
    ctx.stroke();

    // Pass 3: White energy core
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.restore();
  }

  start() {
    if (this.animating) return;
    this.animating = true;

    const tick = (now) => {
      const ctx = this.ctx;
      const W = window.innerWidth;
      const H = window.innerHeight;
      const stepFrame = Math.floor(now / 78); // ~12.8 FPS anime-on-twos contour boil!
      ctx.clearRect(0, 0, W, H);

      // 0. Time Freeze Static Grain (DIO ZA WARUDO)
      if (this.timeFreezeGrain) {
        ctx.save();
        for (let i = 0; i < 28; i++) {
          const rx = seededHash(stepFrame * 17 + i) * W;
          const ry = seededHash(stepFrame * 23 + i * 3) * H;
          ctx.fillStyle = i % 3 === 0 ? 'rgba(250, 204, 21, 0.34)' : 'rgba(255, 255, 255, 0.22)';
          ctx.fillRect(rx, ry, i % 4 === 0 ? 24 : 3, 2);
        }
        ctx.restore();
      }

      // 1. Manga Speed-Lines (Shuuchusen) around perimeter
      for (let i = this.speedLines.length - 1; i >= 0; i--) {
        const sl = this.speedLines[i];
        const maxD = Math.hypot(W, H);
        ctx.save();
        ctx.globalAlpha = Math.max(0, sl.life * 0.72);
        for (let k = 0; k < 44; k++) {
          const baseA = (Math.PI * 2 * k) / 44 + (seededHash(stepFrame * 13 + k) - 0.5) * 0.08;
          const innerR = 135 + seededHash(stepFrame * 7 + k * 5) * 95;
          const w = 1.5 + seededHash(k * 11) * 4.5;
          ctx.strokeStyle = k % 5 === 0 ? sl.color : 'rgba(9, 9, 11, 0.75)';
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(sl.cx + Math.cos(baseA) * innerR, sl.cy + Math.sin(baseA) * innerR);
          ctx.lineTo(sl.cx + Math.cos(baseA) * maxD, sl.cy + Math.sin(baseA) * maxD);
          ctx.stroke();
        }
        ctx.restore();
        sl.life -= sl.decay;
        if (sl.life <= 0) this.speedLines.splice(i, 1);
      }

      // 2. Gojo Unlimited Void Eclipse Black-Hole + Cosmos Brush Streaks
      for (let i = this.voidEclipses.length - 1; i >= 0; i--) {
        const ve = this.voidEclipses[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, ve.life);
        const curR = ve.maxR * (0.65 + (1 - ve.life) * 0.45);
        // Dark ink core
        ctx.fillStyle = 'rgba(9, 9, 24, 0.72)';
        ctx.beginPath();
        ctx.arc(ve.cx, ve.cy, curR * 0.55, 0, Math.PI * 2);
        ctx.fill();
        // Hand-drawn white accretion ring on twos
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 5;
        ctx.shadowColor = '#38bdf8';
        ctx.shadowBlur = 24;
        ctx.beginPath();
        for (let a = 0; a <= Math.PI * 2 + 0.2; a += 0.22) {
          const j = (seededHash(stepFrame * 19 + Math.round(a * 10)) - 0.5) * 9;
          const px = ve.cx + Math.cos(a) * (curR * 0.62 + j);
          const py = ve.cy + Math.sin(a) * (curR * 0.62 + j);
          if (a === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.stroke();
        ctx.restore();
        ve.life -= ve.decay;
        if (ve.life <= 0) this.voidEclipses.splice(i, 1);
      }

      // 3. DIO Giant Roman Numeral Clock Face
      for (let i = this.dioClocks.length - 1; i >= 0; i--) {
        const dc = this.dioClocks[i];
        dc.handAngle += dc.life > 0.55 ? 0.14 : 0; // Snaps to a dead halt when time stops!
        ctx.save();
        ctx.globalAlpha = Math.max(0, dc.life * 0.85);
        ctx.translate(dc.cx, dc.cy);
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 8;
        ctx.beginPath(); ctx.arc(0, 0, dc.r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#facc15';
        ctx.lineWidth = 4;
        ctx.stroke();

        // Roman markers XII, III, VI, IX
        ctx.fillStyle = '#fef08a';
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 3;
        ctx.font = '900 18px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        [['XII', 0, -dc.r * 0.8], ['III', dc.r * 0.8, 0], ['VI', 0, dc.r * 0.8], ['IX', -dc.r * 0.8, 0]].forEach(([t, tx, ty]) => {
          ctx.strokeText(t, tx, ty);
          ctx.fillText(t, tx, ty);
        });

        // Clock Hands
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(dc.handAngle) * dc.r * 0.68, Math.sin(dc.handAngle) * dc.r * 0.68); ctx.stroke();
        ctx.strokeStyle = '#facc15'; ctx.lineWidth = 3.5; ctx.stroke();
        ctx.restore();

        dc.life -= dc.decay;
        if (dc.life <= 0) this.dioClocks.splice(i, 1);
      }

      // 4. Sung Jin-Woo Shadow Monarch Runes
      for (let i = this.shadowRunes.length - 1; i >= 0; i--) {
        const sr = this.shadowRunes[i];
        sr.rot += 0.025;
        ctx.save();
        ctx.globalAlpha = Math.max(0, sr.life);
        ctx.translate(sr.cx, sr.cy);
        ctx.rotate(sr.rot);
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = 7;
        ctx.beginPath(); ctx.arc(0, 0, sr.r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 3.5; ctx.stroke();
        ctx.beginPath();
        for (let k = 0; k < 6; k++) {
          const a = (Math.PI * 2 * k) / 6;
          const x = Math.cos(a) * sr.r * 0.92;
          const y = Math.sin(a) * sr.r * 0.92;
          if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        }
        ctx.closePath();
        ctx.strokeStyle = '#38bdf8';
        ctx.lineWidth = 2.5;
        ctx.stroke();
        ctx.restore();
        sr.life -= sr.decay;
        if (sr.life <= 0) this.shadowRunes.splice(i, 1);
      }

      // 5. Ground Cracks
      for (let i = this.cracks.length - 1; i >= 0; i--) {
        const cr = this.cracks[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, cr.life);
        for (const pts of cr.branches) {
          ctx.strokeStyle = '#09090b'; ctx.lineWidth = 5;
          ctx.beginPath(); ctx.moveTo(pts[0].x, pts[0].y);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
          ctx.stroke();
          ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 2.2; ctx.stroke();
        }
        ctx.restore();
        cr.life -= 0.011;
        if (cr.life <= 0) this.cracks.splice(i, 1);
      }

      // 6. Charge Orbs (Gojo Red+Blue / Goku Kamehameha Core)
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        o.progress += 0.0095; // ~1.75s slow dramatic charge!
        o.angle += 0.14 + o.progress * 0.18;
        ctx.save();
        if (o.mode === 'purple') {
          const curR = Math.max(0, o.orbitR * (1 - o.progress));
          if (o.progress < 0.85) {
            const rx = o.cx + Math.cos(o.angle) * curR;
            const ry = o.cy + Math.sin(o.angle) * curR;
            const bx = o.cx + Math.cos(o.angle + Math.PI) * curR;
            const by = o.cy + Math.sin(o.angle + Math.PI) * curR;
            // Black ink rim + cel orb
            ctx.strokeStyle = '#09090b'; ctx.lineWidth = 4;
            ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(rx, ry, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(bx, by, 15, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          } else {
            const coreR = 24 + (o.progress - 0.85) * 160;
            ctx.strokeStyle = '#09090b'; ctx.lineWidth = 5;
            ctx.fillStyle = '#a855f7'; ctx.beginPath(); ctx.arc(o.cx, o.cy, coreR, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(o.cx, o.cy, coreR * 0.45, 0, Math.PI * 2); ctx.fill();
          }
        } else {
          // Goku Kamehameha Cupped-Hands Cyan Star Charge
          const r = 10 + o.progress * 26 + Math.sin(now * 0.03) * 3;
          for (let ray = 0; ray < 8; ray++) {
            const a = (Math.PI * 2 * ray) / 8 + o.angle * 0.4;
            ctx.strokeStyle = '#e0f2fe'; ctx.lineWidth = 2.5;
            ctx.beginPath();
            ctx.moveTo(o.cx, o.cy);
            ctx.lineTo(o.cx + Math.cos(a) * r * 2.1, o.cy + Math.sin(a) * r * 2.1);
            ctx.stroke();
          }
          ctx.strokeStyle = '#09090b'; ctx.lineWidth = 4;
          ctx.fillStyle = '#38bdf8'; ctx.beginPath(); ctx.arc(o.cx, o.cy, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(o.cx, o.cy, r * 0.52, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        if (o.progress >= 1.05) this.orbs.splice(i, 1);
      }

      // 7. Hand-Drawn Cel-Shaded Beams (Hollow Purple & Kamehameha)
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        const boilW = b.thickness * (1.15 + (seededHash(stepFrame * 11 + i) - 0.5) * 0.22);
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.lineCap = 'round';
        // Pass 1: Heavy Manga Black Ink Outline
        ctx.strokeStyle = b.outlineColor;
        ctx.lineWidth = boilW + 10;
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
        // Pass 2: Cel Energy Band
        ctx.strokeStyle = b.color;
        ctx.lineWidth = boilW;
        ctx.stroke();
        // Pass 3: Razor White Core
        ctx.strokeStyle = b.coreColor;
        ctx.lineWidth = boilW * 0.44 * b.life;
        ctx.stroke();
        ctx.restore();

        if (b.life > 0.2) {
          this.drawBoiledLightning(ctx, b.x1, b.y1, b.x2, b.y2, boilW * 1.15, b.color, '#09090b', stepFrame, i * 17);
        }
        b.life -= b.decay;
        if (b.life <= 0) this.beams.splice(i, 1);
      }

      // 8. Saitama Serious Punch Shockwave Cone
      for (let i = this.punchCones.length - 1; i >= 0; i--) {
        const pc = this.punchCones[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pc.life);
        ctx.lineCap = 'round';
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = pc.thickness * 1.35 + 10;
        ctx.beginPath(); ctx.moveTo(pc.x1, pc.y1); ctx.lineTo(pc.x2, pc.y2); ctx.stroke();
        ctx.strokeStyle = '#f97316'; ctx.lineWidth = pc.thickness * 1.3; ctx.stroke();
        ctx.strokeStyle = '#ffffff'; ctx.lineWidth = pc.thickness * 0.55 * pc.life; ctx.stroke();
        ctx.restore();
        pc.life -= 0.015;
        if (pc.life <= 0) this.punchCones.splice(i, 1);
      }

      // 9. Projectiles (Knives, Fuga Fire Arrow, Madara Tengai Shinsei Meteor, Luffy Bajrang Fist)
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.t += pr.speed;
        const clamped = Math.max(0, Math.min(1, pr.t));
        const showFrozen = pr.kind === 'knife' && pr.t < 0; // Suspended mid-air before launch!

        if (showFrozen || (pr.t >= 0 && pr.t <= 1.05)) {
          const x = pr.x1 + (pr.x2 - pr.x1) * clamped;
          const y = pr.y1 + (pr.y2 - pr.y1) * clamped;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(pr.angle);

          if (pr.kind === 'knife') {
            ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(20, 0); ctx.lineTo(-10, -5); ctx.lineTo(-6, 0); ctx.lineTo(-10, 5); ctx.closePath();
            ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#eab308'; ctx.fillRect(-16, -3, 7, 6); ctx.strokeRect(-16, -3, 7, 6);
          } else if (pr.kind === 'fire_arrow') {
            ctx.strokeStyle = '#09090b'; ctx.lineWidth = 10;
            ctx.beginPath(); ctx.moveTo(-38, 0); ctx.lineTo(24, 0); ctx.stroke();
            ctx.strokeStyle = '#fb923c'; ctx.lineWidth = 6; ctx.stroke();
            ctx.strokeStyle = '#fef08a'; ctx.lineWidth = 2.5; ctx.stroke();
            ctx.fillStyle = '#fef08a'; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2.5;
            ctx.beginPath(); ctx.moveTo(32, 0); ctx.lineTo(10, -12); ctx.lineTo(14, 0); ctx.lineTo(10, 12); ctx.closePath();
            ctx.fill(); ctx.stroke();
          } else if (pr.kind === 'meteor') {
            // Cross-hatched Manga Tengai Shinsei Meteor wrapped in Cel Flame!
            ctx.rotate(-pr.angle);
            ctx.fillStyle = '#ea580c'; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.arc(0, 0, 68, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#44403c';
            ctx.beginPath(); ctx.arc(0, 0, 54, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
            // Manga cross-hatch shadow
            ctx.strokeStyle = '#1c1917'; ctx.lineWidth = 2;
            for (let l = -35; l <= 35; l += 10) {
              ctx.beginPath(); ctx.moveTo(l, -36); ctx.lineTo(l + 18, 36); ctx.stroke();
            }
          } else if (pr.kind === 'bajrang_fist') {
            ctx.rotate(-pr.angle);
            // Colossal Gear 5 Black-Haki & White Cartoon Fist!
            ctx.fillStyle = '#18181b'; ctx.strokeStyle = '#dc2626'; ctx.lineWidth = 5;
            ctx.beginPath(); ctx.roundRect(-52, -46, 104, 92, 26); ctx.fill(); ctx.stroke();
            ctx.fillStyle = '#f8fafc'; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 3.5;
            ctx.beginPath(); ctx.roundRect(-38, -34, 76, 68, 18); ctx.fill(); ctx.stroke();
          }
          ctx.restore();
        }
        if (pr.t > 1.05) this.projectiles.splice(i, 1);
      }

      // 10. Jagged Boiled Bolts (Luffy Haki / Gojo Lightning)
      for (let i = this.bolts.length - 1; i >= 0; i--) {
        const bl = this.bolts[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, bl.life);
        this.drawBoiledLightning(ctx, bl.x1, bl.y1, bl.x2, bl.y2, bl.spread, bl.color, bl.inkColor, stepFrame, i * 19);
        ctx.restore();
        bl.life -= 0.02;
        if (bl.life <= 0) this.bolts.splice(i, 1);
      }

      // 11. 3-Pass Hand-Drawn Crescent Slashes (Sukuna / Jin-Woo)
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const s = this.slashes[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.translate(s.x, s.y);
        ctx.rotate(s.angle);
        const half = s.len / 2;
        ctx.beginPath();
        ctx.moveTo(-half, 0);
        ctx.quadraticCurveTo(0, s.curve - 8, half, 0);
        ctx.quadraticCurveTo(0, s.curve + 8, -half, 0);
        ctx.closePath();
        ctx.fillStyle = s.color;
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 3.5;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
        s.life -= 0.025;
        if (s.life <= 0) this.slashes.splice(i, 1);
      }

      // 12. Cel-Shaded Billowing Clouds / Smoke / Cartoon Puffs
      for (let i = this.clouds.length - 1; i >= 0; i--) {
        const cl = this.clouds[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, cl.life * 0.88);
        ctx.fillStyle = cl.shadow;
        ctx.strokeStyle = '#09090b';
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(cl.x, cl.y, cl.r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = cl.fill;
        ctx.beginPath(); ctx.arc(cl.x - cl.r * 0.14, cl.y - cl.r * 0.16, cl.r * 0.72, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        cl.x += cl.vx; cl.y += cl.vy; cl.r += 0.35; cl.life -= cl.decay;
        if (cl.life <= 0) this.clouds.splice(i, 1);
      }

      // 13. Cel-Shaded Flames (Madara / Sukuna Fuga / Jin-Woo Shadow Flames)
      for (let i = this.flames.length - 1; i >= 0; i--) {
        const fl = this.flames[i];
        const j = (seededHash(stepFrame * 29 + i) - 0.5) * 4;
        ctx.save();
        ctx.globalAlpha = Math.max(0, fl.life);
        ctx.translate(fl.x + j, fl.y);
        ctx.fillStyle = fl.color1; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.moveTo(0, -fl.size * 1.4);
        ctx.quadraticCurveTo(fl.size, 0, 0, fl.size * 0.7);
        ctx.quadraticCurveTo(-fl.size, 0, 0, -fl.size * 1.4);
        ctx.fill(); ctx.stroke();
        ctx.fillStyle = fl.color2;
        ctx.beginPath();
        ctx.moveTo(0, -fl.size * 0.75);
        ctx.quadraticCurveTo(fl.size * 0.45, 0, 0, fl.size * 0.4);
        ctx.quadraticCurveTo(-fl.size * 0.45, 0, 0, -fl.size * 0.75);
        ctx.fill();
        ctx.restore();
        fl.x += fl.vx; fl.y += fl.vy; fl.life -= fl.decay;
        if (fl.life <= 0) this.flames.splice(i, 1);
      }

      // 14. Ink-Outlined Shockwave Rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, rg.life);
        ctx.strokeStyle = '#09090b'; ctx.lineWidth = rg.width * rg.life + 4;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = rg.color; ctx.lineWidth = rg.width * rg.life; ctx.stroke();
        ctx.restore();
        rg.r += (rg.maxRadius - rg.r) * rg.speedFactor;
        rg.life -= 0.016;
        if (rg.life <= 0) this.rings.splice(i, 1);
      }

      // 15. Flying Bricks & Shatter Shards
      for (let i = this.bricks.length - 1; i >= 0; i--) {
        const br = this.bricks[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, br.life);
        ctx.translate(br.x, br.y);
        ctx.rotate(br.rot);
        ctx.fillStyle = br.color; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2;
        ctx.fillRect(-br.w / 2, -br.h / 2, br.w, br.h);
        ctx.strokeRect(-br.w / 2, -br.h / 2, br.w, br.h);
        ctx.restore();
        br.x += br.vx; br.y += br.vy; br.vy += br.gravity; br.rot += br.vrot; br.life -= 0.012;
        if (br.life <= 0) this.bricks.splice(i, 1);
      }

      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, sh.life);
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.color; ctx.strokeStyle = '#09090b'; ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(0, -sh.size); ctx.lineTo(sh.size * 0.85, sh.size * 0.7); ctx.lineTo(-sh.size * 0.75, sh.size * 0.5);
        ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.restore();
        sh.x += sh.vx; sh.y += sh.vy; sh.vy += 0.2; sh.rot += sh.vrot; sh.life -= 0.014;
        if (sh.life <= 0) this.shards.splice(i, 1);
      }

      // 16. Floating Manga SFX Katakana/Kanji (ゴゴゴゴ / ドン!! / ズバァッ!!)
      for (let i = this.kanji.length - 1; i >= 0; i--) {
        const kj = this.kanji[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, kj.life * 1.4));
        ctx.translate(kj.x, kj.y);
        ctx.rotate(kj.rot);
        ctx.font = `900 ${kj.size}px "Hiragino Kaku Gothic Pro", "Yu Gothic", Impact, sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineJoin = 'round';
        ctx.strokeStyle = kj.stroke;
        ctx.lineWidth = 8;
        ctx.strokeText(kj.text, 0, 0);
        ctx.fillStyle = kj.color;
        ctx.fillText(kj.text, 0, 0);
        ctx.restore();
        kj.x += kj.vx; kj.y += kj.vy; kj.life -= kj.decay;
        if (kj.life <= 0) this.kanji.splice(i, 1);
      }

      // 17. Sakuga Impact Frames (Topmost B&W High-Contrast Flash!)
      for (let i = this.impactFrames.length - 1; i >= 0; i--) {
        const im = this.impactFrames[i];
        ctx.save();
        ctx.fillStyle = im.invert ? '#09090b' : '#ffffff';
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = im.invert ? '#ffffff' : '#09090b';
        for (let sp = 0; sp < 26; sp++) {
          const a = (Math.PI * 2 * sp) / 26;
          ctx.beginPath();
          ctx.moveTo(im.cx, im.cy);
          ctx.lineTo(im.cx + Math.cos(a - 0.04) * W, im.cy + Math.sin(a - 0.04) * W);
          ctx.lineTo(im.cx + Math.cos(a + 0.04) * W, im.cy + Math.sin(a + 0.04) * W);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        im.life -= 0.45;
        if (im.life <= 0) this.impactFrames.splice(i, 1);
      }

      if (
        this.timeFreezeGrain ||
        this.speedLines.length > 0 ||
        this.impactFrames.length > 0 ||
        this.beams.length > 0 ||
        this.orbs.length > 0 ||
        this.slashes.length > 0 ||
        this.clouds.length > 0 ||
        this.rings.length > 0 ||
        this.bolts.length > 0 ||
        this.projectiles.length > 0 ||
        this.flames.length > 0 ||
        this.shards.length > 0 ||
        this.bricks.length > 0 ||
        this.kanji.length > 0 ||
        this.voidEclipses.length > 0 ||
        this.dioClocks.length > 0 ||
        this.shadowRunes.length > 0 ||
        this.punchCones.length > 0 ||
        this.cracks.length > 0
      ) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, W, H);
        this.animating = false;
      }
    };

    requestAnimationFrame(tick);
  }
}
