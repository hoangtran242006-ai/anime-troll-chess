// 20 Preloaded Seiyuu MP3s + Mobile Autoplay Unlocker + Manga Panel Cut-In + Sakuga VFX Choreography
import { SakugaVfxCanvas } from '/sakuga-vfx.js';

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
  saitama_tableflip: '/sounds/saitama_tableflip.mp3',
  madara_fireball: '/sounds/madara_fireball.mp3',
  madara_meteor: '/sounds/madara_meteor.mp3',
  luffy_lightning: '/sounds/luffy_lightning.mp3',
  luffy_bajrang: '/sounds/luffy_bajrang.mp3',
  goku_teleport: '/sounds/goku_teleport.mp3',
  goku_kamehameha: '/sounds/goku_kamehameha.mp3',
  jinwoo_mutilate: '/sounds/jinwoo_mutilate.mp3',
  jinwoo_arise: '/sounds/jinwoo_arise.mp3'
};

const CHAR_THEMES = {
  gojo: { avatar: '/assets/anime/gojo.webp', bg: '#3b0764', accent: '#c084fc', nameVi: 'GOJO SATORU' },
  dio: { avatar: '/assets/anime/dio.webp', bg: '#422006', accent: '#facc15', nameVi: 'DIO BRANDO' },
  sukuna: { avatar: '/assets/anime/sukuna.webp', bg: '#450a0a', accent: '#ef4444', nameVi: 'RYOMEN SUKUNA' },
  saitama: { avatar: '/assets/anime/saitama.webp', bg: '#431407', accent: '#f97316', nameVi: 'SAITAMA' },
  madara: { avatar: '/assets/anime/madara.webp', bg: '#7f1d1d', accent: '#fb923c', nameVi: 'UCHIHA MADARA' },
  luffy: { avatar: '/assets/anime/luffy.webp', bg: '#1e293b', accent: '#f8fafc', nameVi: 'LUFFY GEAR 5' },
  goku: { avatar: '/assets/anime/goku.webp', bg: '#0c4a6e', accent: '#38bdf8', nameVi: 'SON GOKU' },
  jinwoo: { avatar: '/assets/anime/jinwoo.webp', bg: '#1e1b4b', accent: '#a855f7', nameVi: 'SUNG JIN-WOO' }
};

export class EffectsEngine {
  constructor() {
    this.canvas = document.getElementById('vfx-canvas');
    this.sakuga = new SakugaVfxCanvas(this.canvas);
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

    this.preloadAllAudio();
  }

  preloadAllAudio() {
    for (const [key, src] of Object.entries(SOUND_PATHS)) {
      const audio = new Audio();
      audio.preload = 'auto';
      audio.src = src;
      audio.playsInline = true;
      try { audio.load(); } catch { /* ignore */ }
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
      } catch { /* ignore */ }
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
      baseAudio.volume = 0.95;
      baseAudio.currentTime = 0;
      const playPromise = baseAudio.play();
      if (playPromise && typeof playPromise.catch === 'function') {
        playPromise.catch(() => this.playAnimeSfx(fallbackKind));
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
      gain.gain.setValueAtTime(0.22, now);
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
      gain.gain.setValueAtTime(0.32, now);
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
        gain.gain.setValueAtTime(0.15, t);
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
      gain.gain.setValueAtTime(0.24, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.56);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.58);
    }
  }

  shakeScreen(cls = 'screen-shake', duration = 700) {
    document.body.classList.remove('screen-shake', 'heavy-shake');
    void document.body.offsetWidth;
    document.body.classList.add(cls);
    setTimeout(() => document.body.classList.remove(cls), duration);
  }

  showMangaCutIn(charKey, jpText, viSubText, durationMs = 1750) {
    const theme = CHAR_THEMES[charKey] || CHAR_THEMES.gojo;
    this.cutinAvatar.src = theme.avatar;
    this.cutinJp.textContent = jpText;
    this.cutinSub.textContent = `${theme.nameVi} • ${viSubText}`;
    this.cutinSlash.style.setProperty('--cutin-bg', theme.bg);
    this.cutinSlash.style.setProperty('--cutin-accent', theme.accent);

    this.cutinEl.hidden = false;
    this.cutinSlash.style.animation = 'none';
    void this.cutinSlash.offsetWidth;
    this.cutinSlash.style.animation = `mangaCutIn ${durationMs}ms cubic-bezier(0.16, 1, 0.3, 1) forwards`;

    clearTimeout(this._cutinTimer);
    this._cutinTimer = setTimeout(() => {
      this.cutinEl.hidden = true;
    }, durationMs);
  }

  setTimeFreezeGrain(active) {
    this.sakuga.setTimeFreezeGrain(active);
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

  /**
   * Plays Slower Cinematic Showcase (3.4s – 4.2s) with 12fps Hand-Drawn Sakuga VFX,
   * Manga Cut-in Portrait, Impact Frames, and synchronized `onImpact()`.
   */
  playSkillEffect(payload, onImpact) {
    const { skill } = payload;

    // 0. RANDOM GACHA AWAKENING ROULETTE (~1.65s)
    if (skill === 'awaken_piece') {
      const charKey = payload.charKey || 'gojo';
      const theme = CHAR_THEMES[charKey] || CHAR_THEMES.gojo;
      this.playVoiceLine('awaken', 'awaken');
      const sqEl = document.querySelector(`.square[data-square="${payload.square}"]`);
      const pt = this.getSquareCenter(payload.square);
      const rosterKeys = Object.keys(CHAR_THEMES);

      if (sqEl) {
        const badge = document.createElement('div');
        badge.className = 'gacha-roulette';
        const img = document.createElement('img');
        badge.appendChild(img);
        sqEl.appendChild(badge);

        let idx = 0;
        const spin = setInterval(() => {
          img.src = CHAR_THEMES[rosterKeys[idx % rosterKeys.length]].avatar;
          idx++;
        }, 85);

        setTimeout(() => {
          clearInterval(spin);
          badge.remove();
          if (pt) {
            this.sakuga.spawnSpeedLines(pt.x, pt.y, theme.accent, 1.4);
            this.sakuga.triggerImpactFrames(pt.x, pt.y, 2);
            this.sakuga.spawnRing(pt.x, pt.y, theme.accent, 160, 8, 0.11);
            this.sakuga.spawnCelClouds(pt.x, pt.y, 10, '#ffffff', theme.accent);
            this.sakuga.spawnKanji('覚醒!!', pt.x, pt.y - 45, theme.accent, 36);
          }
          this.shakeScreen('screen-shake', 600);
          this.showMangaCutIn(charKey, '覚醒 • RANDOM AWAKENING!!', 'THỨC TỈNH SỨC MẠNH ANIME!', 1600);
          onImpact?.();
        }, 880);
      } else {
        this.showMangaCutIn(charKey, '覚醒 • AWAKENING!!', 'THỨC TỈNH SỨC MẠNH ANIME!', 1550);
        onImpact?.();
      }
      return;
    }

    // 1. GOJO: INFINITY
    if (skill === 'gojo_infinity') {
      const pt = this.getSquareCenter(payload.sourceSquare);
      this.playVoiceLine('gojo_infinity', 'awaken');
      this.showMangaCutIn('gojo', '無下限呪術 • INFINITY', 'VÔ HẠ HẠN — MIỄN NHIỄM 3 LƯỢT!', 1650);
      if (pt) {
        this.sakuga.spawnSpeedLines(pt.x, pt.y, '#38bdf8', 1.6);
        this.sakuga.spawnRing(pt.x, pt.y, '#38bdf8', 180, 8, 0.08);
        this.sakuga.spawnKanji('無限 ∞', pt.x, pt.y - 40, '#38bdf8', 34);
      }
      setTimeout(() => onImpact?.(), 1350);
      return;
    }

    // 2. GOJO: HOLLOW PURPLE (1.95s Slow Red+Blue Fusion -> Impact Frames -> Colossal Beam!)
    if (skill === 'gojo_purple') {
      this.playVoiceLine('gojo_hollow_purple', 'purple');
      this.showMangaCutIn('gojo', '虚式「茈」— HOLLOW PURPLE', 'TỬ THỨC: HƯ THỨC TỬ!', 1850);
      const srcPt = this.getSquareCenter(payload.sourceSquare);
      if (srcPt) {
        this.sakuga.spawnSpeedLines(srcPt.x, srcPt.y, '#c084fc', 2.2);
        this.sakuga.spawnChargeOrbs(srcPt.x, srcPt.y, srcPt.size * 1.1, 'purple');
      }

      setTimeout(() => {
        if (srcPt) this.sakuga.triggerImpactFrames(srcPt.x, srcPt.y, 3);
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 980);
        const sqs = payload.beamSquares || [];
        if (sqs.length >= 2) {
          const first = this.getSquareCenter(sqs[0]);
          const last = this.getSquareCenter(sqs[sqs.length - 1]);
          if (first && last) {
            this.sakuga.spawnBeam(first.x, first.y, last.x, last.y, first.size * 0.96, '#a855f7', '#fdf4ff');
            this.sakuga.spawnKanji('茈!!', (first.x + last.x) / 2, (first.y + last.y) / 2 - 20, '#e879f9', 46);
          }
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) {
            this.sakuga.spawnCelClouds(pt.x, pt.y, 8, '#e879f9', '#581c87');
            this.sakuga.spawnShatterShards(pt.x, pt.y, ['#c084fc', '#f5d0fe', '#1e1b4b'], 16);
          }
        }
        onImpact?.();
      }, 1950);
      return;
    }

    // 3. GOJO: UNLIMITED VOID (Eclipse Black-Hole + Cosmos + 1.8s Showcase)
    if (skill === 'gojo_void') {
      this.playVoiceLine('gojo_void', 'awaken');
      this.showMangaCutIn('gojo', '領域展開・無量空処', 'LÃNH ĐỊA: VÔ LƯỢNG KHÔNG XỨ!', 1950);
      const srcPt = this.getSquareCenter(payload.sourceSquare);
      if (srcPt) {
        this.sakuga.spawnSpeedLines(srcPt.x, srcPt.y, '#e0f2fe', 2.2);
        this.sakuga.spawnVoidEclipse(srcPt.x, srcPt.y, srcPt.size * 2.5);
        this.sakuga.spawnRing(srcPt.x, srcPt.y, '#38bdf8', srcPt.size * 4.5, 9, 0.08);
        this.sakuga.spawnKanji('無量空処', srcPt.x, srcPt.y - 50, '#e0f2fe', 38);
      }
      setTimeout(() => {
        this.shakeScreen('screen-shake', 680);
        onImpact?.();
      }, 1750);
      return;
    }

    // 4. DIO: ZA WARUDO (Giant Roman Clock + Expanding Time Sphere)
    if (skill === 'dio_zawarudo') {
      this.playVoiceLine('dio_zawarudo', 'zawarudo');
      this.showMangaCutIn('dio', 'ザ・ワールド！時よ止まれ！', 'NGỪNG THỜI GIAN — 2 HÀNH ĐỘNG!', 1950);
      const srcPt = this.getSquareCenter(payload.sourceSquare);
      const ox = srcPt ? srcPt.x : window.innerWidth / 2;
      const oy = srcPt ? srcPt.y : window.innerHeight / 2;
      this.sakuga.spawnDioClock(ox, oy, 115);
      this.sakuga.spawnKanji('ゴゴゴゴ', ox - 70, oy - 75, '#facc15', 32, -0.2);

      setTimeout(() => {
        this.sakuga.triggerImpactFrames(ox, oy, 2);
        this.shakeScreen('screen-shake', 680);
        this.sakuga.spawnRing(ox, oy, '#facc15', Math.max(window.innerWidth, window.innerHeight), 12, 0.09);
        document.body.classList.add('za-warudo-invert');
        this.setTimeFreezeGrain(true);
        onImpact?.();
      }, 1500);
      return;
    }

    // 5. DIO: ROADA ROLLA DA!
    if (skill === 'dio_roadroller') {
      this.playVoiceLine('dio_roadroller', 'impact');
      this.showMangaCutIn('dio', 'ロードローラーだッ！！', 'XE LU HỦY DIỆT VÙNG 2x2!', 1800);

      setTimeout(() => {
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 980);
        const sqs = payload.squares || [];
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
          this.sakuga.triggerImpactFrames(cx, cy, 3);
          this.roadRollerEl.style.left = `${minX - 24}px`;
          this.roadRollerEl.style.top = `${minY - 18}px`;
          this.roadRollerEl.style.width = `${(maxX - minX) + 48}px`;
          this.roadRollerEl.hidden = false;
          this.roadRollerEl.style.animation = 'none';
          void this.roadRollerEl.offsetWidth;
          this.roadRollerEl.style.animation = 'roadRollerDrop 1.35s cubic-bezier(0.22, 1, 0.36, 1) forwards';
          setTimeout(() => { this.roadRollerEl.hidden = true; }, 1380);

          this.sakuga.spawnCelClouds(cx, cy, 18, '#e7e5e4', '#78716c');
          this.sakuga.spawnKanji('無駄無駄無駄!!', cx, cy - 50, '#facc15', 34);
        }
        onImpact?.();
      }, 1750);
      return;
    }

    // 6. DIO: CHECKMATE KNIVES (Frozen Mid-Air Knives -> Simultaneous Barrage!)
    if (skill === 'dio_knives') {
      this.playVoiceLine('dio_knives', 'slash');
      this.showMangaCutIn('dio', 'チェックメイトだッ！！', 'PHI DAO NGỪNG THỜI GIAN!', 1600);
      const src = this.getSquareCenter(payload.sourceSquare);
      const dst = this.getSquareCenter(payload.targetSquare);

      if (src && dst) {
        // Spawn knives suspended mid-air (`delaySec = 1.25s`) before launching!
        for (let k = 0; k < 8; k++) {
          const jx = (Math.random() - 0.5) * 44;
          const jy = (Math.random() - 0.5) * 44;
          this.sakuga.spawnProjectile(src.x + jx, src.y + jy, dst.x, dst.y, 'knife', 1.2 + k * 0.04, 0.085);
        }
      }

      setTimeout(() => {
        this.playAnimeSfx('slash');
        if (dst) {
          this.sakuga.triggerImpactFrames(dst.x, dst.y, 2);
          this.sakuga.spawnShatterShards(dst.x, dst.y, ['#facc15', '#f8fafc', '#94a3b8'], 16);
          this.sakuga.spawnKanji('ズバッ!!', dst.x, dst.y - 30, '#facc15', 34);
        }
        this.shakeScreen('screen-shake', 520);
        onImpact?.();
      }, 1900);
      return;
    }

    // 7. SUKUNA: MALEVOLENT SHRINE
    if (skill === 'sukuna_shrine') {
      this.playVoiceLine('sukuna_shrine', 'slash');
      this.showMangaCutIn('sukuna', '領域展開・伏魔御厨子', 'PHỤC MA NGỰ TRÙ TỬ (BÁM SUKUNA)', 1950);
      const src = this.getSquareCenter(payload.sourceSquare);
      if (src) this.sakuga.spawnSpeedLines(src.x, src.y, '#ef4444', 2.2);

      setTimeout(() => {
        if (src) this.sakuga.triggerImpactFrames(src.x, src.y, 3);
        this.playAnimeSfx('slash');
        this.shakeScreen('heavy-shake', 880);
        for (const sq of payload.squares || []) {
          const pt = this.getSquareCenter(sq);
          if (pt) this.sakuga.spawnInkSlash(pt.x, pt.y, pt.size * 1.35, '#ef4444');
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) this.sakuga.spawnShatterShards(pt.x, pt.y, ['#ef4444', '#ffffff', '#18181b'], 18);
        }
        if (src) this.sakuga.spawnKanji('斬!!', src.x, src.y - 45, '#ef4444', 44);
        onImpact?.();
      }, 1950);
      return;
    }

    // 8. SUKUNA: DISMANTLE
    if (skill === 'sukuna_dismantle') {
      this.playVoiceLine('sukuna_dismantle', 'slash');
      this.showMangaCutIn('sukuna', '解・捌 — DISMANTLE', 'TRẢM & BÁT XUYÊN ĐƯỜNG CHÉO!', 1650);

      setTimeout(() => {
        this.playAnimeSfx('slash');
        this.shakeScreen('screen-shake', 600);
        for (const sq of payload.raySquares || []) {
          const pt = this.getSquareCenter(sq);
          if (pt) this.sakuga.spawnInkSlash(pt.x, pt.y, pt.size * 1.45, '#dc2626');
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) {
            this.sakuga.triggerImpactFrames(pt.x, pt.y, 2);
            this.sakuga.spawnShatterShards(pt.x, pt.y, ['#ef4444', '#ffffff', '#18181b'], 18);
          }
        }
        onImpact?.();
      }, 1650);
      return;
    }

    // 9. SUKUNA: FUGA (Flame Bow Arrow -> Towering Cel Fire Pillar!)
    if (skill === 'sukuna_fuga') {
      this.playVoiceLine('sukuna_fuga', 'fire');
      this.showMangaCutIn('sukuna', '竈「開」— FUGA!!', 'HỎA TIỄN KHAI — THIÊU RỤI!', 1850);
      const src = this.getSquareCenter(payload.sourceSquare);
      const dst = this.getSquareCenter(payload.targetSquare);

      if (src) this.sakuga.spawnCelFlames(src.x, src.y, 12, '#fb923c', '#fef08a');
      setTimeout(() => {
        if (src && dst) this.sakuga.spawnProjectile(src.x, src.y, dst.x, dst.y, 'fire_arrow', 0, 0.06);
        setTimeout(() => {
          if (dst) this.sakuga.triggerImpactFrames(dst.x, dst.y, 3);
          this.playAnimeSfx('fire');
          this.shakeScreen('heavy-shake', 920);
          for (const sq of payload.blastSquares || []) {
            const pt = this.getSquareCenter(sq);
            if (pt) {
              this.sakuga.spawnCelFlames(pt.x, pt.y, 10, '#ea580c', '#fef08a');
              this.sakuga.spawnCelClouds(pt.x, pt.y, 6, '#fdba74', '#7c2d12');
            }
          }
          if (dst) this.sakuga.spawnKanji('轟!!', dst.x, dst.y - 45, '#fb923c', 44);
          onImpact?.();
        }, 360);
      }, 1650);
      return;
    }

    // 10. SAITAMA: SERIOUS PUNCH
    if (skill === 'saitama_serious_punch') {
      this.playVoiceLine('saitama_serious_punch', 'impact');
      this.showMangaCutIn('saitama', '必殺マジシリーズ・マジ殴り', 'ĐẤM NGHIÊM TÚC — SÓNG XUNG KÍCH!', 1850);
      const src = this.getSquareCenter(payload.sourceSquare);
      if (src) this.sakuga.spawnSpeedLines(src.x, src.y, '#f97316', 2.0);

      setTimeout(() => {
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 960);
        const sqs = payload.raySquares || [];
        if (sqs.length >= 2) {
          const first = this.getSquareCenter(sqs[0]);
          const last = this.getSquareCenter(sqs[sqs.length - 1]);
          if (first && last) {
            this.sakuga.triggerImpactFrames(first.x, first.y, 3);
            this.sakuga.spawnPunchCone(first.x, first.y, last.x, last.y, first.size * 0.96);
            this.sakuga.spawnCelClouds(last.x, last.y, 16, '#ffffff', '#94a3b8');
            this.sakuga.spawnKanji('ドォォォン!!', last.x, last.y - 30, '#f97316', 38);
          }
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) this.sakuga.spawnShatterShards(pt.x, pt.y, ['#f97316', '#fef08a', '#18181b'], 18);
        }
        onImpact?.();
      }, 1850);
      return;
    }

    // 11. SAITAMA: SERIOUS TABLE FLIP
    if (skill === 'saitama_flip') {
      this.playVoiceLine('saitama_tableflip', 'impact');
      this.showMangaCutIn('saitama', 'マジちゃぶ台返し!!', 'NGHIÊM TÚC LẬT BÀN (3x3)!', 1850);
      const sqs = payload.squares || [];
      const midPt = this.getSquareCenter(payload.centerSquare || sqs[Math.floor(sqs.length / 2)]);
      if (midPt) this.sakuga.spawnGroundCracks(midPt.x, midPt.y, midPt.size * 2.0);

      setTimeout(() => {
        if (midPt) this.sakuga.triggerImpactFrames(midPt.x, midPt.y, 3);
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 980);
        sqs.forEach((sq, idx) => {
          const el = document.querySelector(`.square[data-square="${sq}"]`);
          if (el) {
            const isLight = el.classList.contains('light');
            el.classList.remove('flipped-tile');
            void el.offsetWidth;
            el.classList.add('flipped-tile');
            setTimeout(() => el.classList.remove('flipped-tile'), 1120);
            const r = el.getBoundingClientRect();
            const cx = r.left + r.width / 2;
            const cy = r.top + r.height / 2;
            this.sakuga.spawnFlyingBricks(cx, cy, isLight);
            if (idx % 2 === 0) this.sakuga.spawnCelClouds(cx, cy, 4, '#f5f5f4', '#78716c');
          }
        });
        if (midPt) this.sakuga.spawnKanji('ガガガ!!', midPt.x, midPt.y - 45, '#fb923c', 38);
        onImpact?.();
      }, 1850);
      return;
    }

    // 12. MADARA: KATON GOUKA MEKKYAKU (Sweeping Fire Wall)
    if (skill === 'madara_fireball') {
      this.playVoiceLine('madara_fireball', 'fire');
      this.showMangaCutIn('madara', '火遁・豪火滅却!!', 'HỎA ĐỘN: HÀO HỎA DIỆT KHƯỚC!', 1850);
      const src = this.getSquareCenter(payload.sourceSquare);
      if (src) this.sakuga.spawnSpeedLines(src.x, src.y, '#fb923c', 1.9);

      setTimeout(() => {
        this.playAnimeSfx('fire');
        this.shakeScreen('heavy-shake', 840);
        for (const sq of payload.fireSquares || []) {
          const pt = this.getSquareCenter(sq);
          if (pt) {
            this.sakuga.spawnCelFlames(pt.x, pt.y, 12, '#ea580c', '#fef08a');
            this.sakuga.spawnCelClouds(pt.x, pt.y, 4, '#fed7aa', '#9a3412');
          }
        }
        const dst = this.getSquareCenter(payload.targetSquare);
        if (dst) {
          this.sakuga.triggerImpactFrames(dst.x, dst.y, 2);
          this.sakuga.spawnKanji('炎!!', dst.x, dst.y - 40, '#fb923c', 42);
        }
        onImpact?.();
      }, 1750);
      return;
    }

    // 13. MADARA: TENGAI SHINSEI METEOR
    if (skill === 'madara_meteor') {
      this.playVoiceLine('madara_meteor', 'impact');
      this.showMangaCutIn('madara', '天碍震星 — TENGAI SHINSEI', 'THIÊN THẠCH GIÁNG THẾ (3x3)!', 2000);
      const dst = this.getSquareCenter(payload.centerSquare);

      setTimeout(() => {
        if (dst) {
          this.sakuga.spawnProjectile(dst.x + 180, -120, dst.x, dst.y, 'meteor', 0, 0.048);
        }
        setTimeout(() => {
          if (dst) {
            this.sakuga.triggerImpactFrames(dst.x, dst.y, 3);
            this.sakuga.spawnRing(dst.x, dst.y, '#fb923c', 260, 10, 0.12);
            this.sakuga.spawnCelClouds(dst.x, dst.y, 20, '#fed7aa', '#44403c');
            this.sakuga.spawnKanji('轟音!!', dst.x, dst.y - 50, '#fb923c', 42);
          }
          this.playAnimeSfx('impact');
          this.shakeScreen('heavy-shake', 980);
          onImpact?.();
        }, 420);
      }, 1650);
      return;
    }

    // 14. LUFFY GEAR 5: KAMINARI (Conqueror's Haki Lightning + Chain Stun)
    if (skill === 'luffy_lightning') {
      this.playVoiceLine('luffy_lightning', 'awaken');
      this.showMangaCutIn('luffy', 'ゴムゴムの雷 — GEAR 5!!', 'THẦN SẤM — SÉT BÁ VƯƠNG & CHOÁNG!', 1850);
      const src = this.getSquareCenter(payload.sourceSquare);
      const dst = this.getSquareCenter(payload.targetSquare);

      setTimeout(() => {
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 820);
        if (src && dst) {
          this.sakuga.triggerImpactFrames(dst.x, dst.y, 3);
          this.sakuga.spawnBolt(src.x, src.y, dst.x, dst.y, '#ef4444', '#09090b', 46);
          this.sakuga.spawnBolt(dst.x, dst.y - 240, dst.x, dst.y, '#facc15', '#09090b', 38);
          this.sakuga.spawnCelClouds(dst.x, dst.y, 12, '#ffffff', '#cbd5e1');
          this.sakuga.spawnKanji('ドン!!', dst.x, dst.y - 45, '#facc15', 42);
        }
        for (const stSq of payload.stunned || []) {
          const stPt = this.getSquareCenter(stSq);
          if (dst && stPt) {
            this.sakuga.spawnBolt(dst.x, dst.y, stPt.x, stPt.y, '#ef4444', '#09090b', 22);
          }
        }
        onImpact?.();
      }, 1750);
      return;
    }

    // 15. LUFFY GEAR 5: BAJRANG GUN
    if (skill === 'luffy_bajrang') {
      this.playVoiceLine('luffy_bajrang', 'impact');
      this.showMangaCutIn('luffy', 'ゴムゴムの猿神銃!!', 'BAJRANG GUN — ĐẨY LÙI 3x3!', 1900);
      const dst = this.getSquareCenter(payload.targetSquare);

      setTimeout(() => {
        if (dst) this.sakuga.spawnProjectile(dst.x, -110, dst.x, dst.y, 'bajrang_fist', 0, 0.055);
        setTimeout(() => {
          if (dst) {
            this.sakuga.triggerImpactFrames(dst.x, dst.y, 3);
            this.sakuga.spawnRing(dst.x, dst.y, '#ffffff', 220, 10, 0.14);
            this.sakuga.spawnCelClouds(dst.x, dst.y, 18, '#ffffff', '#94a3b8');
            this.sakuga.spawnKanji('バコン!!', dst.x, dst.y - 50, '#ffffff', 40);
          }
          this.playAnimeSfx('impact');
          this.shakeScreen('heavy-shake', 950);
          onImpact?.();
        }, 360);
      }, 1650);
      return;
    }

    // 16. GOKU: INSTANT TRANSMISSION
    if (skill === 'goku_teleport') {
      this.playVoiceLine('goku_teleport', 'awaken');
      this.showMangaCutIn('goku', '瞬間移動!!', 'DỊCH CHUYỂN TỨC THỜI & ĐÁNH ÚP!', 1550);
      const src = this.getSquareCenter(payload.sourceSquare);
      const dst = this.getSquareCenter(payload.targetSquare);

      setTimeout(() => {
        if (src && dst) {
          this.sakuga.spawnBolt(src.x, src.y, dst.x, dst.y, '#38bdf8', '#09090b', 18);
          this.sakuga.spawnRing(src.x, src.y, '#e0f2fe', 90, 6, 0.16);
          this.sakuga.spawnRing(dst.x, dst.y, '#38bdf8', 150, 8, 0.14);
          this.sakuga.spawnKanji('シュン!!', dst.x, dst.y - 38, '#38bdf8', 36);
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) this.sakuga.spawnShatterShards(pt.x, pt.y, ['#38bdf8', '#ffffff', '#09090b'], 16);
        }
        this.shakeScreen('screen-shake', 560);
        onImpact?.();
      }, 1450);
      return;
    }

    // 17. GOKU: KAMEHAMEHA (1.9s Charge -> 8-Direction Azure Wave!)
    if (skill === 'goku_kamehameha') {
      this.playVoiceLine('goku_kamehameha', 'purple');
      this.showMangaCutIn('goku', 'かめはめ波ァァッ!!', 'KAMEHAMEHA — SÓNG NĂNG LƯỢNG XANH!', 1950);
      const src = this.getSquareCenter(payload.sourceSquare);
      if (src) {
        this.sakuga.spawnSpeedLines(src.x, src.y, '#38bdf8', 2.2);
        this.sakuga.spawnChargeOrbs(src.x, src.y, src.size, 'kamehameha');
      }

      setTimeout(() => {
        if (src) this.sakuga.triggerImpactFrames(src.x, src.y, 3);
        this.playAnimeSfx('impact');
        this.shakeScreen('heavy-shake', 950);
        const sqs = payload.beamSquares || [];
        if (sqs.length >= 2) {
          const first = this.getSquareCenter(sqs[0]);
          const last = this.getSquareCenter(sqs[sqs.length - 1]);
          if (first && last) {
            this.sakuga.spawnBeam(first.x, first.y, last.x, last.y, first.size * 0.94, '#38bdf8', '#ffffff');
            this.sakuga.spawnKanji('波!!', (first.x + last.x) / 2, (first.y + last.y) / 2 - 20, '#38bdf8', 46);
          }
        }
        for (const d of payload.destroyed || []) {
          const pt = this.getSquareCenter(d.square);
          if (pt) this.sakuga.spawnShatterShards(pt.x, pt.y, ['#38bdf8', '#ffffff', '#0c4a6e'], 16);
        }
        onImpact?.();
      }, 1900);
      return;
    }

    // 18. SUNG JIN-WOO: MUTILATE
    if (skill === 'jinwoo_mutilate') {
      this.playVoiceLine('jinwoo_mutilate', 'slash');
      this.showMangaCutIn('jinwoo', '影の君主 — MUTILATE', 'ĐOẠT MỆNH ÁM SÁT!', 1600);
      const src = this.getSquareCenter(payload.sourceSquare);
      const dst = this.getSquareCenter(payload.targetSquare);

      setTimeout(() => {
        this.playAnimeSfx('slash');
        this.shakeScreen('screen-shake', 600);
        if (src && dst) {
          this.sakuga.triggerImpactFrames(dst.x, dst.y, 2);
          this.sakuga.spawnBolt(src.x, src.y, dst.x, dst.y, '#a855f7', '#09090b', 16);
          this.sakuga.spawnInkSlash(dst.x, dst.y, dst.size * 1.6, '#a855f7');
          this.sakuga.spawnShatterShards(dst.x, dst.y, ['#a855f7', '#38bdf8', '#09090b'], 18);
          this.sakuga.spawnKanji('斬滅!!', dst.x, dst.y - 36, '#c084fc', 36);
        }
        onImpact?.();
      }, 1550);
      return;
    }

    // 19. SUNG JIN-WOO: ARISE (Shadow Monarch Runes + Shadow Flames + Summon Soldiers!)
    if (skill === 'jinwoo_arise') {
      this.playVoiceLine('jinwoo_arise', 'awaken');
      this.showMangaCutIn('jinwoo', '起きろ — ARISE.', 'HÃY TRỖI DẬY — TRIỆU HỒI QUÂN BÓNG TỐI!', 1950);
      const src = this.getSquareCenter(payload.sourceSquare);
      if (src) {
        this.sakuga.spawnShadowRune(src.x, src.y, src.size * 1.75);
        this.sakuga.spawnSpeedLines(src.x, src.y, '#a855f7', 2.0);
      }

      setTimeout(() => {
        if (src) this.sakuga.triggerImpactFrames(src.x, src.y, 2);
        this.shakeScreen('screen-shake', 680);
        for (const sp of payload.spawned || []) {
          const pt = this.getSquareCenter(sp.square);
          if (pt) {
            this.sakuga.spawnCelFlames(pt.x, pt.y, 14, '#7c3aed', '#38bdf8');
            this.sakuga.spawnRing(pt.x, pt.y, '#a855f7', 110, 6, 0.12);
          }
        }
        if (src) this.sakuga.spawnKanji('起きろ…', src.x, src.y - 45, '#c084fc', 38);
        onImpact?.();
      }, 1750);
      return;
    }

    onImpact?.();
  }

  playShrineSlash(slashed) {
    this.playAnimeSfx('slash');
    this.shakeScreen('screen-shake', 480);
    for (const item of slashed || []) {
      const pt = this.getSquareCenter(item.square);
      if (pt) {
        this.sakuga.spawnInkSlash(pt.x, pt.y, pt.size * 1.4, '#ef4444');
        this.sakuga.spawnShatterShards(pt.x, pt.y, ['#ef4444', '#ffffff', '#18181b'], 16);
      }
    }
  }

  playInfinityBlock(square) {
    this.playVoiceLine('gojo_infinity', 'awaken');
    this.showMangaCutIn('gojo', '無下限呪術 — BLOCKED!', 'ĐÒN TẤN CÔNG BỊ VÔ HẠ HẠN CHẶN ĐỨNG!', 1300);
    const pt = this.getSquareCenter(square);
    if (pt) {
      this.sakuga.spawnRing(pt.x, pt.y, '#38bdf8', 140, 8, 0.12);
      this.sakuga.spawnKanji('∞', pt.x, pt.y - 30, '#38bdf8', 42);
    }
  }
}
