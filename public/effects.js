// Preloaded 12 Canon Seiyuu MP3 Audio + Mobile Autoplay Unlocker + Cinematic Canvas VFX Engine

const SOUND_PATHS = {
  awaken: '/sounds/awaken.mp3',
  gojo_hollow_purple: '/sounds/gojo_hollow_purple.mp3',
  gojo_infinity: '/sounds/gojo_infinity.mp3',
  gojo_void: '/sounds/gojo_void.mp3',
  dio_zawarudo: '/sounds/dio_zawarudo.mp3',
  dio_roadroller: '/sounds/dio_roadroller.mp3',
  dio_knives: '/sounds/dio_knives.mp3',
  sukuna_shrine: '/sounds/sukuna_shrine.mp3',
  sukuna_dismantle: '/sounds/sukuna_dismantle.mp3',
  sukuna_fuga: '/sounds/sukuna_fuga.mp3',
  saitama_serious_punch: '/sounds/saitama_serious_punch.mp3',
  saitama_tableflip: '/sounds/saitama_tableflip.mp3'
};

const CHAR_THEMES = {
  gojo: {
    avatar: '/assets/gojo.svg',
    bg: '#3b0764',
    accent: '#c084fc',
    nameVi: 'GOJO SATORU'
  },
  dio: {
    avatar: '/assets/dio.svg',
    bg: '#422006',
    accent: '#facc15',
    nameVi: 'DIO BRANDO'
  },
  sukuna: {
    avatar: '/assets/sukuna.svg',
    bg: '#450a0a',
    accent: '#ef4444',
    nameVi: 'RYOMEN SUKUNA'
  },
  saitama: {
    avatar: '/assets/saitama.svg',
    bg: '#431407',
    accent: '#f97316',
    nameVi: 'SAITAMA'
  }
};

export class EffectsEngine {
  constructor() {
    this.canvas = document.getElementById('vfx-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.cutinEl = document.getElementById('anime-cutin');
    this.cutinSlash = document.getElementById('cutin-slash');
    this.cutinAvatar = document.getElementById('cutin-avatar');
    this.cutinJp = document.getElementById('cutin-jp');
    this.cutinSub = document.getElementById('cutin-sub');
    this.roadRollerEl = document.getElementById('roadroller-prop');

    this.soundEnabled = true;
    this.audioCtx = null;
    this.audioUnlocked = false;
    this.audioBank = new Map();

    // Active Canvas FX pools
    this.particles = [];
    this.smokeClouds = [];
    this.shards = [];
    this.bricks = [];
    this.beams = [];
    this.orbs = [];
    this.slashes = [];
    this.rings = [];
    this.cracks = [];
    this.projectiles = []; // Throwing knives & Fuga flame arrows
    this.punchCones = []; // Saitama Serious Punch shockwave tunnel
    this.timeFreezeGrain = false;
    this.animating = false;

    this.preloadAllAudio();
    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  preloadAllAudio() {
    for (const [key, src] of Object.entries(SOUND_PATHS)) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = src;
      audio.playsInline = true;
      try {
        audio.load();
      } catch {
        // ignore preload warnings
      }
      this.audioBank.set(key, audio);
    }
  }

  unlockAllAudio() {
    if (this.audioUnlocked) return;
    this.audioUnlocked = true;

    const ctx = this.ensureAudio();
    if (ctx) {
      try {
        const buffer = ctx.createBuffer(1, 1, 22050);
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(ctx.destination);
        src.start(0);
      } catch {
        // ignore
      }
    }

    for (const audio of this.audioBank.values()) {
      const prevVol = audio.volume;
      audio.muted = true;
      audio.volume = 0;
      const p = audio.play();
      if (p && typeof p.then === 'function') {
        p.then(() => {
          audio.pause();
          audio.currentTime = 0;
          audio.muted = false;
          audio.volume = prevVol || 0.92;
        }).catch(() => {
          audio.muted = false;
          audio.volume = prevVol || 0.92;
        });
      } else {
        audio.muted = false;
        audio.volume = prevVol || 0.92;
      }
    }
  }

  resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = window.innerWidth * dpr;
    this.canvas.height = window.innerHeight * dpr;
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  ensureAudio() {
    if (!this.soundEnabled) return null;
    if (!this.audioCtx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) this.audioCtx = new AudioCtx();
    }
    if (this.audioCtx && this.audioCtx.state === 'suspended') {
      this.audioCtx.resume().catch(() => {});
    }
    return this.audioCtx;
  }

  playVoiceLine(soundKey, fallbackKind) {
    if (!this.soundEnabled) return;
    const baseAudio = this.audioBank.get(soundKey);
    if (!baseAudio) {
      this.playAnimeSfx(fallbackKind);
      return;
    }

    try {
      baseAudio.pause();
      baseAudio.muted = false;
      baseAudio.volume = 0.94;
      baseAudio.currentTime = 0;
      const playPromise = baseAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => {
          this.playAnimeSfx(fallbackKind);
        });
      }
    } catch {
      this.playAnimeSfx(fallbackKind);
    }
  }

  playSecretUnlockChime() {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;
    [587.33, 880].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, now + idx * 0.06);
      gain.gain.setValueAtTime(0.08, now + idx * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.06 + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + idx * 0.06);
      osc.stop(now + idx * 0.06 + 0.17);
    });
  }

  playChessSound(type = 'move') {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'move' || type === 'capture') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'capture' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(type === 'capture' ? 215 : 165, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
      gain.gain.setValueAtTime(type === 'capture' ? 0.32 : 0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.1);
    } else if (type === 'check') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(480, now);
      osc.frequency.exponentialRampToValueAtTime(310, now + 0.16);
      gain.gain.setValueAtTime(0.2, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.19);
    }
  }

  playAnimeSfx(kind) {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (kind === 'awaken' || kind === 'purple') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(kind === 'purple' ? 115 : 185, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'purple' ? 540 : 880, now + 0.32);
      osc.frequency.exponentialRampToValueAtTime(40, now + 0.85);
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.9);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.92);
    } else if (kind === 'zawarudo') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(32, now + 0.85);
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.92);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.94);
    } else if (kind === 'slash') {
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.055;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1500 - i * 160, t);
        osc.frequency.exponentialRampToValueAtTime(180, t + 0.085);
        gain.gain.setValueAtTime(0.16, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.095);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.1);
      }
    } else if (kind === 'impact' || kind === 'fire') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = kind === 'fire' ? 'sawtooth' : 'square';
      osc.frequency.setValueAtTime(kind === 'fire' ? 190 : 125, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.52);
      gain.gain.setValueAtTime(0.28, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    }
  }

  shakeScreen(cls = 'screen-shake', duration = 620) {
    document.body.classList.remove('screen-shake', 'heavy-shake');
    void document.body.offsetWidth;
    document.body.classList.add(cls);
    setTimeout(() => document.body.classList.remove(cls), duration);
  }

  showPersonaCutIn(charKey, jpText, viSubText, durationMs = 1200) {
    const theme = CHAR_THEMES[charKey] || CHAR_THEMES.gojo;
    this.cutinAvatar.src = theme.avatar;
    this.cutinJp.textContent = jpText;
    this.cutinSub.textContent = viSubText;
    this.cutinSlash.style.setProperty('--cutin-bg', theme.bg);
    this.cutinSlash.style.setProperty('--cutin-accent', theme.accent);

    this.cutinEl.hidden = false;
    this.cutinSlash.style.animation = 'none';
    void this.cutinSlash.offsetWidth;
    this.cutinSlash.style.animation = '';

    clearTimeout(this._cutinTimer);
    this._cutinTimer = setTimeout(() => {
      this.cutinEl.hidden = true;
    }, durationMs);
  }

  setTimeFreezeGrain(active) {
    const prev = this.timeFreezeGrain;
    this.timeFreezeGrain = Boolean(active);
    if (this.timeFreezeGrain && !prev) this.startLoop();
  }

  getSquareCenter(square) {
    const el = document.querySelector(`.square[data-square="${square}"]`);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      size: rect.width,
      rect
    };
  }

  spawnBurst(x, y, colors, count = 28, speed = 8.5) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.25 + Math.random() * 0.95) * speed;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        r: 2 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 1,
        decay: 0.017 + Math.random() * 0.02
      });
    }
    this.startLoop();
  }

  spawnSmoke(x, y, count = 16, tint = 'rgba(214, 211, 209, 0.55)') {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 1.2 + Math.random() * 4.2;
      this.smokeClouds.push({
        x: x + (Math.random() - 0.5) * 28,
        y: y + (Math.random() - 0.5) * 28,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 1.2,
        r: 14 + Math.random() * 20,
        color: tint,
        life: 1,
        decay: 0.016 + Math.random() * 0.014
      });
    }
    this.startLoop();
  }

  spawnShatterShards(x, y, colors = ['#ef4444', '#f8fafc', '#1f2937'], count = 14) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = 3 + Math.random() * 8;
      this.shards.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.35,
        size: 6 + Math.random() * 8,
        color: colors[i % colors.length],
        life: 1
      });
    }
    this.startLoop();
  }

  spawnFlyingBricks(x, y, isLight) {
    const color = isLight ? '#ebecd0' : '#739552';
    for (let i = 0; i < 3; i++) {
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 1.9;
      const speed = 5 + Math.random() * 9;
      this.bricks.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 3.5,
        gravity: 0.36,
        w: 11 + Math.random() * 10,
        h: 7 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vrot: (Math.random() - 0.5) * 0.28,
        color,
        life: 1
      });
    }
    this.startLoop();
  }

  spawnRing(x, y, color, maxRadius = 260, speedFactor = 0.15) {
    this.rings.push({ x, y, r: 10, maxRadius, color, speedFactor, life: 1 });
    this.startLoop();
  }

  spawnSlash(x, y, size = 72) {
    for (let i = 0; i < 7; i++) {
      const angle = Math.random() * Math.PI;
      const len = size * (0.95 + Math.random() * 0.8);
      this.slashes.push({
        x: x + (Math.random() - 0.5) * size * 0.6,
        y: y + (Math.random() - 0.5) * size * 0.6,
        angle, len,
        life: 1,
        color: i % 2 === 0 ? '#ffffff' : '#ef4444'
      });
    }
    this.startLoop();
  }

  spawnProjectile(x1, y1, x2, y2, kind = 'knife', delayFrames = 0) {
    this.projectiles.push({
      x1, y1, x2, y2,
      t: -delayFrames * 0.08,
      speed: kind === 'fire_arrow' ? 0.085 : 0.11,
      kind,
      angle: Math.atan2(y2 - y1, x2 - x1)
    });
    this.startLoop();
  }

  spawnPunchCone(x1, y1, x2, y2, thickness) {
    this.punchCones.push({
      x1, y1, x2, y2,
      thickness,
      life: 1
    });
    this.startLoop();
  }

  spawnRedBlueConvergence(x, y, radius = 44) {
    this.orbs.push({ cx: x, cy: y, orbitR: radius, angle: 0, progress: 0 });
    this.startLoop();
  }

  spawnHollowPurpleLaser(x1, y1, x2, y2, thickness) {
    this.beams.push({ x1, y1, x2, y2, thickness, life: 1 });
    this.startLoop();
  }

  spawnGroundCracks(x, y, radius = 50) {
    const branches = [];
    for (let b = 0; b < 5; b++) {
      let angle = (Math.PI * 2 * b) / 5 + (Math.random() - 0.5) * 0.4;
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
    this.startLoop();
  }

  drawLightningBetween(ctx, x1, y1, x2, y2, spread, strokeStyle, width) {
    const steps = 14;
    const dx = (x2 - x1) / steps;
    const dy = (y2 - y1) / steps;
    const len = Math.hypot(x2 - x1, y2 - y1) || 1;
    const nx = -(y2 - y1) / len;
    const ny = (x2 - x1) / len;

    ctx.save();
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = width;
    ctx.shadowColor = '#e879f9';
    ctx.shadowBlur = 14;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    for (let i = 1; i < steps; i++) {
      const jitter = (Math.random() - 0.5) * spread;
      ctx.lineTo(x1 + dx * i + nx * jitter, y1 + dy * i + ny * jitter);
    }
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  startLoop() {
    if (this.animating) return;
    this.animating = true;

    const tick = () => {
      const ctx = this.ctx;
      const W = window.innerWidth;
      const H = window.innerHeight;
      ctx.clearRect(0, 0, W, H);

      if (this.timeFreezeGrain) {
        ctx.save();
        for (let i = 0; i < 34; i++) {
          ctx.fillStyle = i % 3 === 0 ? 'rgba(250, 204, 21, 0.35)' : 'rgba(255, 255, 255, 0.2)';
          ctx.fillRect(Math.random() * W, Math.random() * H, i % 4 === 0 ? 22 : 3, 2);
        }
        ctx.restore();
      }

      // Ground Cracks
      for (let i = this.cracks.length - 1; i >= 0; i--) {
        const cr = this.cracks[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, cr.life);
        ctx.strokeStyle = '#fb923c';
        ctx.lineWidth = 2.5;
        ctx.shadowColor = '#ea580c';
        ctx.shadowBlur = 8;
        for (const pts of cr.branches) {
          ctx.beginPath();
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let k = 1; k < pts.length; k++) ctx.lineTo(pts[k].x, pts[k].y);
          ctx.stroke();
        }
        ctx.restore();
        cr.life -= 0.018;
        if (cr.life <= 0) this.cracks.splice(i, 1);
      }

      // Gojo Red + Blue Orbs
      for (let i = this.orbs.length - 1; i >= 0; i--) {
        const o = this.orbs[i];
        o.progress += 0.018;
        o.angle += 0.26 + o.progress * 0.25;
        const curR = Math.max(0, o.orbitR * (1 - o.progress));
        ctx.save();
        if (o.progress < 0.86) {
          const rx = o.cx + Math.cos(o.angle) * curR;
          const ry = o.cy + Math.sin(o.angle) * curR;
          const bx = o.cx + Math.cos(o.angle + Math.PI) * curR;
          const by = o.cy + Math.sin(o.angle + Math.PI) * curR;
          ctx.shadowColor = '#ef4444'; ctx.shadowBlur = 22; ctx.fillStyle = '#ef4444';
          ctx.beginPath(); ctx.arc(rx, ry, 13, 0, Math.PI * 2); ctx.fill();
          ctx.shadowColor = '#38bdf8'; ctx.shadowBlur = 22; ctx.fillStyle = '#38bdf8';
          ctx.beginPath(); ctx.arc(bx, by, 13, 0, Math.PI * 2); ctx.fill();
        } else {
          const coreR = 22 + (o.progress - 0.86) * 140;
          ctx.shadowColor = '#c026d3'; ctx.shadowBlur = 38;
          ctx.fillStyle = 'rgba(168, 85, 247, 0.9)';
          ctx.beginPath(); ctx.arc(o.cx, o.cy, coreR, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(o.cx, o.cy, coreR * 0.45, 0, Math.PI * 2); ctx.fill();
        }
        ctx.restore();
        if (o.progress >= 1.05) this.orbs.splice(i, 1);
      }

      // Hollow Purple Laser Beams
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(147, 51, 234, 0.82)';
        ctx.lineWidth = b.thickness * (1.3 - (1 - b.life) * 0.35);
        ctx.shadowColor = '#d946ef';
        ctx.shadowBlur = 42;
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
        ctx.strokeStyle = '#fdf4ff';
        ctx.lineWidth = b.thickness * 0.44 * b.life;
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
        ctx.restore();
        if (b.life > 0.25) {
          this.drawLightningBetween(ctx, b.x1, b.y1, b.x2, b.y2, b.thickness * 1.1, '#ffffff', 2.6);
          this.drawLightningBetween(ctx, b.x1, b.y1, b.x2, b.y2, b.thickness * 1.4, '#e879f9', 2);
        }
        b.life -= 0.022;
        if (b.life <= 0) this.beams.splice(i, 1);
      }

      // Saitama Serious Punch Shockwave Cones
      for (let i = this.punchCones.length - 1; i >= 0; i--) {
        const pc = this.punchCones[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, pc.life);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(249, 115, 22, 0.78)';
        ctx.lineWidth = pc.thickness * (1.5 - pc.life * 0.3);
        ctx.shadowColor = '#facc15';
        ctx.shadowBlur = 36;
        ctx.beginPath(); ctx.moveTo(pc.x1, pc.y1); ctx.lineTo(pc.x2, pc.y2); ctx.stroke();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = pc.thickness * 0.55 * pc.life;
        ctx.beginPath(); ctx.moveTo(pc.x1, pc.y1); ctx.lineTo(pc.x2, pc.y2); ctx.stroke();
        ctx.restore();
        pc.life -= 0.028;
        if (pc.life <= 0) this.punchCones.splice(i, 1);
      }

      // Projectiles (DIO Knives & Sukuna Fuga Flame Arrow)
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.t += pr.speed;
        if (pr.t >= 0 && pr.t <= 1.05) {
          const clamped = Math.min(1, pr.t);
          const x = pr.x1 + (pr.x2 - pr.x1) * clamped;
          const y = pr.y1 + (pr.y2 - pr.y1) * clamped;
          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(pr.angle);
          if (pr.kind === 'knife') {
            ctx.shadowColor = '#facc15';
            ctx.shadowBlur = 12;
            ctx.fillStyle = '#f8fafc';
            ctx.beginPath();
            ctx.moveTo(18, 0);
            ctx.lineTo(-10, -4.5);
            ctx.lineTo(-6, 0);
            ctx.lineTo(-10, 4.5);
            ctx.closePath();
            ctx.fill();
            ctx.fillStyle = '#eab308';
            ctx.fillRect(-15, -2.5, 7, 5);
          } else {
            // Blazing Fuga Flame Arrow
            ctx.shadowColor = '#f97316';
            ctx.shadowBlur = 26;
            ctx.strokeStyle = '#fef08a';
            ctx.lineWidth = 6;
            ctx.beginPath(); ctx.moveTo(-34, 0); ctx.lineTo(22, 0); ctx.stroke();
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.moveTo(30, 0); ctx.lineTo(10, -11); ctx.lineTo(14, 0); ctx.lineTo(10, 11);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        }
        if (pr.t > 1.05) this.projectiles.splice(i, 1);
      }

      // Smoke Clouds
      for (let i = this.smokeClouds.length - 1; i >= 0; i--) {
        const sm = this.smokeClouds[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, sm.life * 0.65);
        ctx.fillStyle = sm.color;
        ctx.beginPath(); ctx.arc(sm.x, sm.y, sm.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        sm.x += sm.vx; sm.y += sm.vy; sm.r += 0.45; sm.life -= sm.decay;
        if (sm.life <= 0) this.smokeClouds.splice(i, 1);
      }

      // Shockwave Rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, rg.life);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 6 * rg.life;
        ctx.beginPath(); ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        rg.r += (rg.maxRadius - rg.r) * rg.speedFactor;
        rg.life -= 0.026;
        if (rg.life <= 0) this.rings.splice(i, 1);
      }

      // Slashes
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const s = this.slashes[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.6;
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 14;
        const dx = Math.cos(s.angle) * (s.len / 2);
        const dy = Math.sin(s.angle) * (s.len / 2);
        ctx.beginPath(); ctx.moveTo(s.x - dx, s.y - dy); ctx.lineTo(s.x + dx, s.y + dy); ctx.stroke();
        ctx.restore();
        s.life -= 0.042;
        if (s.life <= 0) this.slashes.splice(i, 1);
      }

      // Flying Bricks
      for (let i = this.bricks.length - 1; i >= 0; i--) {
        const br = this.bricks[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, br.life);
        ctx.translate(br.x, br.y);
        ctx.rotate(br.rot);
        ctx.fillStyle = br.color;
        ctx.strokeStyle = '#18181b';
        ctx.lineWidth = 1.5;
        ctx.fillRect(-br.w / 2, -br.h / 2, br.w, br.h);
        ctx.strokeRect(-br.w / 2, -br.h / 2, br.w, br.h);
        ctx.restore();
        br.x += br.vx; br.y += br.vy; br.vy += br.gravity; br.rot += br.vrot; br.life -= 0.018;
        if (br.life <= 0) this.bricks.splice(i, 1);
      }

      // Shatter Shards
      for (let i = this.shards.length - 1; i >= 0; i--) {
        const sh = this.shards[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, sh.life);
        ctx.translate(sh.x, sh.y);
        ctx.rotate(sh.rot);
        ctx.fillStyle = sh.color;
        ctx.beginPath();
        ctx.moveTo(0, -sh.size);
        ctx.lineTo(sh.size * 0.85, sh.size * 0.7);
        ctx.lineTo(-sh.size * 0.75, sh.size * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
        sh.x += sh.vx; sh.y += sh.vy; sh.vy += 0.22; sh.rot += sh.vrot; sh.life -= 0.022;
        if (sh.life <= 0) this.shards.splice(i, 1);
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
        p.x += p.vx; p.y += p.vy; p.vx *= 0.96; p.vy *= 0.96; p.life -= p.decay;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      if (
        this.timeFreezeGrain ||
        this.particles.length > 0 ||
        this.smokeClouds.length > 0 ||
        this.shards.length > 0 ||
        this.bricks.length > 0 ||
        this.beams.length > 0 ||
        this.orbs.length > 0 ||
        this.slashes.length > 0 ||
        this.rings.length > 0 ||
        this.cracks.length > 0 ||
        this.projectiles.length > 0 ||
        this.punchCones.length > 0
      ) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, W, H);
        this.animating = false;
      }
    };

    requestAnimationFrame(tick);
  }

  playSkillEffect(payload, onImpact) {
    const { skill } = payload;

    // 0. Individual Piece Awakening
    if (skill === 'awaken_piece') {
      const charKey = payload.charKey || 'gojo';
      const theme = CHAR_THEMES[charKey] || CHAR_THEMES.gojo;
      this.playVoiceLine('awaken', 'awaken');
      this.shakeScreen('screen-shake', 520);
      this.showPersonaCutIn(charKey, '覚醒 • AWAKENING!!', `${theme.nameVi} THỨC TỈNH!`, 1100);
      const pt = this.getSquareCenter(payload.square);
      if (pt) {
        this.spawnRing(pt.x, pt.y, theme.accent, 130);
        this.spawnBurst(pt.x, pt.y, [theme.accent, '#ffffff', '#facc15'], 34, 9);
      }
      onImpact?.();
      return;
    }

    // 1. Gojo Infinity
    if (skill === 'gojo_infinity') {
      this.playVoiceLine('gojo_infinity', 'awaken');
      this.showPersonaCutIn('gojo', '無下限呪術 • INFINITY', 'VÔ HẠ HẠN — MIỄN NHIỄM ĐÒN ĐÁNH (3 LƯỢT)', 1150);
      const pt = this.getSquareCenter(payload.sourceSquare);
      if (pt) {
        this.spawnRing(pt.x, pt.y, '#38bdf8', 150);
        this.spawnBurst(pt.x, pt.y, ['#38bdf8', '#c084fc', '#e0f2fe'], 28, 6.5);
      }
      onImpact?.();
      return;
    }

    // 2. Gojo Hollow Purple (Ray out from Gojo)
    if (skill === 'gojo_purple') {
      this.playVoiceLine('gojo_hollow_purple', 'purple');
      this.showPersonaCutIn('gojo', '虚式「茈」', 'TỬ THỨC: HOLLOW PURPLE!!', 1180);
      const srcPt = this.getSquareCenter(payload.sourceSquare);
      if (srcPt) this.spawnRedBlueConvergence(srcPt.x, srcPt.y, srcPt.size * 0.85);

      setTimeout(() => {
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 880);
        const sqs = payload.beamSquares || [];
        if (sqs.length >= 2) {
          const first = this.getSquareCenter(sqs[0]);
          const last = this.getSquareCenter(sqs[sqs.length - 1]);
          if (first && last) this.spawnHollowPurpleLaser(first.x, first.y, last.x, last.y, first.size * 0.92);
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) {
            this.spawnBurst(pt.x, pt.y, ['#a855f7', '#e879f9', '#38bdf8', '#ffffff'], 34, 11);
            this.spawnShatterShards(pt.x, pt.y, ['#c084fc', '#f5d0fe', '#1e1b4b'], 12);
          }
        }
        onImpact?.();
      }, 1150);
      return;
    }

    // 3. Gojo Unlimited Void (3x3 Galaxy Domain Following Gojo!)
    if (skill === 'gojo_void') {
      this.playVoiceLine('gojo_void', 'awaken');
      this.shakeScreen('screen-shake', 680);
      this.showPersonaCutIn('gojo', '領域展開・無量空処', 'VÔ LƯỢNG KHÔNG XỨ — ĐÓNG BĂNG TÂM TRÍ 3x3!', 1250);
      const srcPt = this.getSquareCenter(payload.sourceSquare);
      if (srcPt) {
        this.spawnRing(srcPt.x, srcPt.y, '#38bdf8', srcPt.size * 4.2, 0.12);
        this.spawnRing(srcPt.x, srcPt.y, '#818cf8', srcPt.size * 3.0, 0.15);
      }
      for (const sq of payload.squares || []) {
        const pt = this.getSquareCenter(sq);
        if (pt) this.spawnBurst(pt.x, pt.y, ['#38bdf8', '#e0f2fe', '#818cf8', '#ffffff'], 10, 5);
      }
      onImpact?.();
      return;
    }

    // 4. DIO ZA WARUDO
    if (skill === 'dio_zawarudo') {
      this.playVoiceLine('dio_zawarudo', 'zawarudo');
      this.shakeScreen('screen-shake', 620);
      this.showPersonaCutIn('dio', 'ザ・ワールド！時よ止まれ！', 'NGỪNG THỜI GIAN — 2 HÀNH ĐỘNG LIÊN TIẾP!', 1220);
      const srcPt = this.getSquareCenter(payload.sourceSquare);
      const ox = srcPt ? srcPt.x : window.innerWidth / 2;
      const oy = srcPt ? srcPt.y : window.innerHeight / 2;
      this.spawnRing(ox, oy, '#facc15', Math.max(window.innerWidth, window.innerHeight), 0.12);
      this.spawnRing(ox, oy, '#a855f7', Math.max(window.innerWidth, window.innerHeight) * 0.75, 0.1);
      document.body.classList.add('za-warudo-invert');
      this.setTimeFreezeGrain(true);
      onImpact?.();
      return;
    }

    // 5. DIO Road Roller (2x2 Crush + Leap)
    if (skill === 'dio_roadroller') {
      this.playVoiceLine('dio_roadroller', 'impact');
      this.showPersonaCutIn('dio', 'ロードローラーだッ！！', 'XE LU HỦY DIỆT VÙNG 2x2!', 1150);

      setTimeout(() => {
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 940);
        const sqs = payload.squares || [];
        if (sqs.length > 0) {
          let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
          for (const sq of sqs) {
            const pt = this.getSquareCenter(sq);
            if (!pt) continue;
            minX = Math.min(minX, pt.rect.left);
            minY = Math.min(minY, pt.rect.top);
            maxX = Math.max(maxX, pt.rect.right);
            maxY = Math.max(maxY, pt.rect.bottom);
          }
          if (Number.isFinite(minX)) {
            const cx = (minX + maxX) / 2;
            const cy = (minY + maxY) / 2;
            this.roadRollerEl.style.left = `${minX - 24}px`;
            this.roadRollerEl.style.top = `${minY - 18}px`;
            this.roadRollerEl.style.width = `${(maxX - minX) + 48}px`;
            this.roadRollerEl.hidden = false;
            this.roadRollerEl.style.animation = 'none';
            void this.roadRollerEl.offsetWidth;
            this.roadRollerEl.style.animation = '';
            setTimeout(() => { this.roadRollerEl.hidden = true; }, 1120);
            this.spawnSmoke(cx, cy, 26, 'rgba(214, 211, 209, 0.62)');
            this.spawnBurst(cx, cy, ['#facc15', '#ef4444', '#ffffff', '#78716c'], 44, 12);
          }
        }
        onImpact?.();
      }, 1100);
      return;
    }

    // 6. DIO Checkmate Knives Barrage
    if (skill === 'dio_knives') {
      this.playVoiceLine('dio_knives', 'slash');
      this.showPersonaCutIn('dio', 'チェックメイトだッ！！', 'PHI DAO NGỪNG THỜI GIAN — MUDA MUDA!', 1100);
      const src = this.getSquareCenter(payload.sourceSquare);
      const dst = this.getSquareCenter(payload.targetSquare);

      setTimeout(() => {
        this.playAnimeSfx('slash');
        if (src && dst) {
          for (let k = 0; k < 8; k++) {
            const jitterX = (Math.random() - 0.5) * 26;
            const jitterY = (Math.random() - 0.5) * 26;
            this.spawnProjectile(src.x + jitterX, src.y + jitterY, dst.x, dst.y, 'knife', k * 0.7);
          }
          setTimeout(() => {
            this.shakeScreen('screen-shake', 420);
            this.spawnShatterShards(dst.x, dst.y, ['#facc15', '#f8fafc', '#94a3b8'], 16);
            this.spawnBurst(dst.x, dst.y, ['#facc15', '#ffffff'], 24, 9);
            onImpact?.();
          }, 220);
        } else {
          onImpact?.();
        }
      }, 950);
      return;
    }

    // 7. Sukuna Malevolent Shrine (3x3 Centered On & Following Sukuna!)
    if (skill === 'sukuna_shrine') {
      this.playVoiceLine('sukuna_shrine', 'slash');
      this.showPersonaCutIn('sukuna', '領域展開・伏魔御厨子', 'PHỤC MA NGỰ TRÙ TỬ — BÁM THEO SUKUNA (3 LƯỢT)', 1220);

      for (const sq of payload.squares || []) {
        const pt = this.getSquareCenter(sq);
        if (pt) this.spawnSmoke(pt.x, pt.y, 2, 'rgba(220, 38, 38, 0.45)');
      }

      setTimeout(() => {
        this.playAnimeSfx('slash');
        this.shakeScreen('heavy-shake', 820);
        for (const sq of payload.squares || []) {
          const pt = this.getSquareCenter(sq);
          if (pt) this.spawnSlash(pt.x, pt.y, pt.size * 1.25);
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) {
            this.spawnShatterShards(pt.x, pt.y, ['#ef4444', '#ffffff', '#18181b'], 16);
            this.spawnBurst(pt.x, pt.y, ['#dc2626', '#fca5a5', '#ffffff'], 24, 9.5);
          }
        }
        onImpact?.();
      }, 1150);
      return;
    }

    // 8. Sukuna Dismantle / World-Cutting Slash (Diagonal Ray)
    if (skill === 'sukuna_dismantle') {
      this.playVoiceLine('sukuna_dismantle', 'slash');
      this.showPersonaCutIn('sukuna', '解・捌 — 世界を断つ斬撃', 'TRẢM & BÁT — XUYÊN PHÁ ĐƯỜNG CHÉO!', 1080);

      setTimeout(() => {
        this.playAnimeSfx('slash');
        this.shakeScreen('screen-shake', 560);
        const sqs = payload.raySquares || [];
        for (const sq of sqs) {
          const pt = this.getSquareCenter(sq);
          if (pt) this.spawnSlash(pt.x, pt.y, pt.size * 1.35);
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) {
            this.spawnShatterShards(pt.x, pt.y, ['#ef4444', '#ffffff', '#18181b'], 18);
            this.spawnBurst(pt.x, pt.y, ['#ef4444', '#ffffff'], 24, 10);
          }
        }
        onImpact?.();
      }, 1020);
      return;
    }

    // 9. Sukuna Divine Flame — Fuga (Flaming Arrow + Thermobaric Blast!)
    if (skill === 'sukuna_fuga') {
      this.playVoiceLine('sukuna_fuga', 'fire');
      this.showPersonaCutIn(
        'sukuna',
        '竈「開」— FUGA!!',
        payload.empoweredByShrine ? 'HỎA TIỄN KHAI (CƯỜNG HÓA LÃNH ĐỊA 3x3)!' : 'HỎA TIỄN KHAI — THIÊU RỤI CHỮ THẬP!',
        1180
      );
      const src = this.getSquareCenter(payload.sourceSquare);
      const dst = this.getSquareCenter(payload.targetSquare);

      setTimeout(() => {
        if (src && dst) this.spawnProjectile(src.x, src.y, dst.x, dst.y, 'fire_arrow', 0);
        setTimeout(() => {
          this.playAnimeSfx('fire');
          this.shakeScreen('heavy-shake', 880);
          for (const sq of payload.blastSquares || []) {
            const pt = this.getSquareCenter(sq);
            if (pt) {
              this.spawnBurst(pt.x, pt.y, ['#f97316', '#facc15', '#ef4444', '#ffffff'], 22, 10);
              this.spawnSmoke(pt.x, pt.y, 4, 'rgba(234, 88, 12, 0.5)');
            }
          }
          for (const d of payload.destroyed || []) {
            const pt = this.getSquareCenter(d.square);
            if (pt) this.spawnShatterShards(pt.x, pt.y, ['#f97316', '#fef08a', '#7f1d1d'], 14);
          }
          onImpact?.();
        }, 260);
      }, 980);
      return;
    }

    // 10. Saitama Serious Punch (3-Square Shockwave Straight Ahead)
    if (skill === 'saitama_serious_punch') {
      this.playVoiceLine('saitama_serious_punch', 'impact');
      this.showPersonaCutIn('saitama', '必殺マジシリーズ・マジ殴り', 'ĐẤM NGHIÊM TÚC — SÓNG XUNG KÍCH 3 Ô!', 1150);

      setTimeout(() => {
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 900);
        const sqs = payload.raySquares || [];
        if (sqs.length >= 2) {
          const first = this.getSquareCenter(sqs[0]);
          const last = this.getSquareCenter(sqs[sqs.length - 1]);
          if (first && last) {
            this.spawnPunchCone(first.x, first.y, last.x, last.y, first.size * 0.95);
            this.spawnRing(first.x, first.y, '#f97316', first.size * 3.2, 0.18);
          }
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) {
            this.spawnBurst(pt.x, pt.y, ['#f97316', '#fef08a', '#ffffff'], 34, 12);
            this.spawnShatterShards(pt.x, pt.y, ['#fdba74', '#ffffff', '#431407'], 16);
          }
        }
        onImpact?.();
      }, 1100);
      return;
    }

    // 11. Saitama Serious Table Flip (3x3 Adjacent 3D Board Lift)
    if (skill === 'saitama_flip') {
      this.playVoiceLine('saitama_tableflip', 'impact');
      this.showPersonaCutIn('saitama', '必殺マジシリーズ：マジちゃぶ台返し', 'NGHIÊM TÚC LẬT BÀN (3x3 CẬN CHIẾN)!!', 1200);
      const sqs = payload.squares || [];
      if (sqs.length > 0) {
        const midPt = this.getSquareCenter(payload.centerSquare || sqs[Math.floor(sqs.length / 2)]);
        if (midPt) this.spawnGroundCracks(midPt.x, midPt.y, midPt.size * 1.9);
      }

      setTimeout(() => {
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 960);
        sqs.forEach((sq, idx) => {
          const el = document.querySelector(`.square[data-square="${sq}"]`);
          if (el) {
            const isLight = el.classList.contains('light');
            el.classList.remove('flipped-tile');
            void el.offsetWidth;
            el.classList.add('flipped-tile');
            setTimeout(() => el.classList.remove('flipped-tile'), 1080);

            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            this.spawnFlyingBricks(cx, cy, isLight);
            if (idx % 2 === 0) this.spawnSmoke(cx, cy, 4, 'rgba(231, 229, 228, 0.55)');
          }
        });
        onImpact?.();
      }, 1150);
      return;
    }

    onImpact?.();
  }

  playShrineSlash(slashed) {
    this.playAnimeSfx('slash');
    this.shakeScreen('screen-shake', 440);
    for (const item of slashed || []) {
      const pt = this.getSquareCenter(item.square);
      if (pt) {
        this.spawnSlash(pt.x, pt.y, pt.size * 1.35);
        this.spawnShatterShards(pt.x, pt.y, ['#ef4444', '#ffffff', '#18181b'], 14);
      }
    }
  }

  playInfinityBlock(square) {
    this.playVoiceLine('gojo_infinity', 'awaken');
    this.showPersonaCutIn('gojo', '無下限呪術 — BLOCKED!', 'ĐÒN TẤN CÔNG BỊ VÔ HẠ HẠN CHẶN ĐỨNG!', 1100);
    const pt = this.getSquareCenter(square);
    if (pt) {
      this.spawnRing(pt.x, pt.y, '#38bdf8', 125);
      this.spawnBurst(pt.x, pt.y, ['#38bdf8', '#e0f2fe'], 24, 6.5);
    }
  }
}
