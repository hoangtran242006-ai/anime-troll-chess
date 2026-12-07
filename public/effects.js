// Web Audio API + Canvas Particle/Beam/Slash VFX + Anime Cut-In Engine

export class EffectsEngine {
  constructor() {
    this.canvas = document.getElementById('vfx-canvas');
    this.ctx = this.canvas.getContext('2d');
    this.cutinEl = document.getElementById('anime-cutin');
    this.cutinJp = document.getElementById('cutin-jp');
    this.cutinSub = document.getElementById('cutin-sub');
    this.roadRollerEl = document.getElementById('roadroller-prop');
    this.soundEnabled = true;
    this.audioCtx = null;

    this.particles = [];
    this.beams = [];
    this.slashes = [];
    this.rings = [];
    this.animating = false;

    this.resizeCanvas();
    window.addEventListener('resize', () => this.resizeCanvas());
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

  // Authentic Chess.com style wood / capture / check sounds
  playChessSound(type = 'move') {
    const ctx = this.ensureAudio();
    if (!ctx) return;
    const now = ctx.currentTime;

    if (type === 'move' || type === 'capture') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type === 'capture' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(type === 'capture' ? 210 : 165, now);
      osc.frequency.exponentialRampToValueAtTime(55, now + 0.08);
      gain.gain.setValueAtTime(type === 'capture' ? 0.35 : 0.22, now);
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
      gain.gain.setValueAtTime(0.22, now);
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
      osc.frequency.setValueAtTime(kind === 'purple' ? 110 : 180, now);
      osc.frequency.exponentialRampToValueAtTime(kind === 'purple' ? 520 : 880, now + 0.35);
      osc.frequency.exponentialRampToValueAtTime(42, now + 0.9);
      gain.gain.setValueAtTime(0.32, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.98);
    } else if (kind === 'zawarudo') {
      // Iconic sub-bass time stop drop
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(240, now);
      osc.frequency.exponentialRampToValueAtTime(34, now + 0.85);
      gain.gain.setValueAtTime(0.45, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.95);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.96);
    } else if (kind === 'slash') {
      for (let i = 0; i < 4; i++) {
        const t = now + i * 0.065;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sawtooth';
        osc.frequency.setValueAtTime(1400 - i * 160, t);
        osc.frequency.exponentialRampToValueAtTime(180, t + 0.09);
        gain.gain.setValueAtTime(0.18, t);
        gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + 0.11);
      }
    } else if (kind === 'impact') {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(135, now);
      osc.frequency.exponentialRampToValueAtTime(28, now + 0.5);
      gain.gain.setValueAtTime(0.36, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.56);
    }
  }

  shakeScreen(cls = 'screen-shake', duration = 600) {
    document.body.classList.remove('screen-shake', 'table-flip-shake');
    void document.body.offsetWidth;
    document.body.classList.add(cls);
    setTimeout(() => document.body.classList.remove(cls), duration);
  }

  showCutIn(jpText, subText, accentColor = '#a855f7') {
    this.cutinJp.textContent = jpText;
    this.cutinJp.style.textShadow = `0 0 22px ${accentColor}, 0 4px 0 #000`;
    this.cutinSub.textContent = subText;
    this.cutinEl.style.borderColor = accentColor;
    this.cutinEl.hidden = false;
    this.cutinEl.style.animation = 'none';
    void this.cutinEl.offsetWidth;
    this.cutinEl.style.animation = '';
    clearTimeout(this._cutinTimer);
    this._cutinTimer = setTimeout(() => {
      this.cutinEl.hidden = true;
    }, 1850);
  }

  getSquareCenter(square) {
    const el = document.querySelector(`.square[data-square="${square}"]`);
    if (!el) return null;
    const rect = el.getBoundingClientRect();
    return {
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      size: rect.width
    };
  }

  spawnBurst(x, y, colors, count = 28, speed = 8) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const mag = (0.25 + Math.random() * 0.95) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * mag,
        vy: Math.sin(angle) * mag,
        r: 2 + Math.random() * 5,
        color: colors[i % colors.length],
        life: 1,
        decay: 0.018 + Math.random() * 0.02
      });
    }
    this.startLoop();
  }

  spawnRing(x, y, color, maxRadius = 240) {
    this.rings.push({ x, y, r: 12, maxRadius, color, life: 1 });
    this.startLoop();
  }

  spawnSlash(x, y, size = 70) {
    for (let i = 0; i < 6; i++) {
      const angle = Math.random() * Math.PI;
      const len = size * (0.9 + Math.random() * 0.7);
      this.slashes.push({
        x: x + (Math.random() - 0.5) * size * 0.5,
        y: y + (Math.random() - 0.5) * size * 0.5,
        angle,
        len,
        life: 1,
        color: i % 2 === 0 ? '#ffffff' : '#ef4444'
      });
    }
    this.startLoop();
  }

  spawnHollowPurpleBeam(x1, y1, x2, y2, thickness) {
    this.beams.push({
      x1,
      y1,
      x2,
      y2,
      thickness,
      life: 1
    });
    this.startLoop();
  }

  startLoop() {
    if (this.animating) return;
    this.animating = true;
    const tick = () => {
      const ctx = this.ctx;
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

      // Beams (Hollow Purple)
      for (let i = this.beams.length - 1; i >= 0; i--) {
        const b = this.beams[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, b.life);
        ctx.lineCap = 'round';
        ctx.strokeStyle = 'rgba(168, 85, 247, 0.75)';
        ctx.lineWidth = b.thickness * (1.25 - (1 - b.life) * 0.4);
        ctx.shadowColor = '#c026d3';
        ctx.shadowBlur = 32;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();

        ctx.strokeStyle = '#faf5ff';
        ctx.lineWidth = b.thickness * 0.42 * b.life;
        ctx.beginPath();
        ctx.moveTo(b.x1, b.y1);
        ctx.lineTo(b.x2, b.y2);
        ctx.stroke();
        ctx.restore();

        b.life -= 0.025;
        if (b.life <= 0) this.beams.splice(i, 1);
      }

      // Expanding Rings
      for (let i = this.rings.length - 1; i >= 0; i--) {
        const rg = this.rings[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, rg.life);
        ctx.strokeStyle = rg.color;
        ctx.lineWidth = 5 * rg.life;
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, rg.r, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
        rg.r += (rg.maxRadius - rg.r) * 0.16;
        rg.life -= 0.03;
        if (rg.life <= 0) this.rings.splice(i, 1);
      }

      // Cleave / Dismantle Slashes
      for (let i = this.slashes.length - 1; i >= 0; i--) {
        const s = this.slashes[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.strokeStyle = s.color;
        ctx.lineWidth = 3.5;
        ctx.shadowColor = '#ef4444';
        ctx.shadowBlur = 12;
        const dx = Math.cos(s.angle) * (s.len / 2);
        const dy = Math.sin(s.angle) * (s.len / 2);
        ctx.beginPath();
        ctx.moveTo(s.x - dx, s.y - dy);
        ctx.lineTo(s.x + dx, s.y + dy);
        ctx.stroke();
        ctx.restore();
        s.life -= 0.045;
        if (s.life <= 0) this.slashes.splice(i, 1);
      }

      // Particles
      for (let i = this.particles.length - 1; i >= 0; i--) {
        const p = this.particles[i];
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.life);
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.96;
        p.vy *= 0.96;
        p.life -= p.decay;
        if (p.life <= 0) this.particles.splice(i, 1);
      }

      if (
        this.particles.length > 0 ||
        this.beams.length > 0 ||
        this.slashes.length > 0 ||
        this.rings.length > 0
      ) {
        requestAnimationFrame(tick);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        this.animating = false;
      }
    };
    requestAnimationFrame(tick);
  }

  playSkillEffect(payload) {
    const { skill } = payload;

    if (skill === 'transform') {
      this.playAnimeSfx('awaken');
      this.shakeScreen('screen-shake', 650);
      this.showCutIn('覚醒 — ANIME AWAKENING!!', 'CHESS RULES HAVE BEEN BROKEN', '#c084fc');
      for (const item of payload.pieces || []) {
        const pt = this.getSquareCenter(item.square);
        if (pt) {
          this.spawnRing(pt.x, pt.y, '#c084fc', 90);
          this.spawnBurst(pt.x, pt.y, ['#c084fc', '#facc15', '#38bdf8', '#f472b6'], 16, 6);
        }
      }
      return;
    }

    if (skill === 'gojo_infinity') {
      this.playAnimeSfx('awaken');
      this.showCutIn('無下限呪術 — INFINITY', 'GOJO ROOKS ARE UNTOUCHABLE FOR 2 TURNS', '#38bdf8');
      const rooks = document.querySelectorAll('.square.infinity-shield');
      rooks.forEach((el) => {
        const r = el.getBoundingClientRect();
        this.spawnRing(r.left + r.width / 2, r.top + r.height / 2, '#38bdf8', 110);
      });
      return;
    }

    if (skill === 'gojo_purple') {
      this.playAnimeSfx('purple');
      this.shakeScreen('screen-shake', 750);
      this.showCutIn('虚式「茈」— HOLLOW PURPLE!!', 'IMAGINARY MASS ERASES EVERYTHING', '#a855f7');
      const sqs = payload.beamSquares || [];
      if (sqs.length >= 2) {
        const first = this.getSquareCenter(sqs[0]);
        const last = this.getSquareCenter(sqs[sqs.length - 1]);
        if (first && last) {
          this.spawnHollowPurpleBeam(first.x, first.y, last.x, last.y, first.size * 0.92);
        }
      }
      for (const d of payload.destroyed || []) {
        const pt = this.getSquareCenter(d.square);
        if (pt) this.spawnBurst(pt.x, pt.y, ['#a855f7', '#e879f9', '#38bdf8', '#ffffff'], 34, 10);
      }
      return;
    }

    if (skill === 'dio_zawarudo') {
      this.playAnimeSfx('zawarudo');
      this.shakeScreen('screen-shake', 550);
      this.showCutIn('ザ・ワールド！時よ止まれ！', 'ZA WARUDO — TIME IS STOPPED (2 MOVES)', '#facc15');
      document.body.classList.add('za-warudo-invert');
      const board = document.getElementById('chessboard')?.getBoundingClientRect();
      if (board) {
        this.spawnRing(board.left + board.width / 2, board.top + board.height / 2, '#facc15', board.width * 0.8);
      }
      return;
    }

    if (skill === 'dio_roadroller') {
      this.playAnimeSfx('impact');
      this.shakeScreen('screen-shake', 850);
      this.showCutIn('ロードローラーだッ！！', 'ROADA ROLLA DA — MUDA MUDA MUDA!!', '#eab308');
      const sqs = payload.squares || [];
      if (sqs.length > 0) {
        let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
        for (const sq of sqs) {
          const el = document.querySelector(`.square[data-square="${sq}"]`);
          if (!el) continue;
          const r = el.getBoundingClientRect();
          minX = Math.min(minX, r.left);
          minY = Math.min(minY, r.top);
          maxX = Math.max(maxX, r.right);
          maxY = Math.max(maxY, r.bottom);
        }
        if (Number.isFinite(minX)) {
          this.roadRollerEl.style.left = `${minX - 18}px`;
          this.roadRollerEl.style.top = `${minY - 12}px`;
          this.roadRollerEl.style.width = `${(maxX - minX) + 36}px`;
          this.roadRollerEl.hidden = false;
          this.roadRollerEl.style.animation = 'none';
          void this.roadRollerEl.offsetWidth;
          this.roadRollerEl.style.animation = '';
          setTimeout(() => { this.roadRollerEl.hidden = true; }, 980);
          this.spawnBurst((minX + maxX) / 2, (minY + maxY) / 2, ['#facc15', '#78716c', '#ef4444', '#ffffff'], 45, 11);
        }
      }
      return;
    }

    if (skill === 'sukuna_shrine') {
      this.playAnimeSfx('slash');
      this.shakeScreen('screen-shake', 700);
      this.showCutIn('領域展開・伏魔御厨子', 'MALEVOLENT SHRINE — CLEAVE & DISMANTLE', '#ef4444');
      for (const sq of payload.squares || []) {
        const pt = this.getSquareCenter(sq);
        if (pt) this.spawnSlash(pt.x, pt.y, pt.size * 1.15);
      }
      for (const d of payload.destroyed || []) {
        const pt = this.getSquareCenter(d.square);
        if (pt) this.spawnBurst(pt.x, pt.y, ['#ef4444', '#ffffff', '#991b1b'], 28, 9);
      }
      return;
    }

    if (skill === 'saitama_flip') {
      this.playAnimeSfx('impact');
      this.shakeScreen('table-flip-shake', 880);
      this.showCutIn('マジシリーズ：マジちゃぶ台返し', 'SERIOUS TABLE FLIP!!', '#f97316');
      for (const sq of payload.squares || []) {
        const el = document.querySelector(`.square[data-square="${sq}"]`);
        if (el) {
          el.classList.remove('flipped-tile');
          void el.offsetWidth;
          el.classList.add('flipped-tile');
          setTimeout(() => el.classList.remove('flipped-tile'), 950);
          const r = el.getBoundingClientRect();
          this.spawnBurst(r.left + r.width / 2, r.top + r.height / 2, ['#f97316', '#fde047', '#a8a29e'], 10, 8);
        }
      }
    }
  }

  playShrineSlash(slashed) {
    this.playAnimeSfx('slash');
    this.shakeScreen('screen-shake', 420);
    for (const item of slashed || []) {
      const pt = this.getSquareCenter(item.square);
      if (pt) {
        this.spawnSlash(pt.x, pt.y, pt.size * 1.3);
        this.spawnBurst(pt.x, pt.y, ['#ef4444', '#ffffff'], 24, 8);
      }
    }
  }

  playInfinityBlock(square) {
    this.playAnimeSfx('awaken');
    this.showCutIn('無下限呪術 — BLOCKED!', '∞ INFINITY DEFLECTED YOUR ATTACK', '#38bdf8');
    const pt = this.getSquareCenter(square);
    if (pt) {
      this.spawnRing(pt.x, pt.y, '#38bdf8', 115);
      this.spawnBurst(pt.x, pt.y, ['#38bdf8', '#e0f2fe'], 22, 6);
    }
  }
}
