import { Chess } from '/vendor/chess.js';
import { EffectsEngine } from '/effects.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const CAPTURE_GLYPHS = {
  w: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};

const PIECE_TO_CHAR = {
  r: { key: 'gojo', name: 'Gojo Satoru', roleVi: 'Quân Xe', asset: '/assets/gojo.svg' },
  n: { key: 'dio', name: 'DIO Brando', roleVi: 'Quân Mã', asset: '/assets/dio.svg' },
  b: { key: 'sukuna', name: 'Ryomen Sukuna', roleVi: 'Quân Tượng', asset: '/assets/sukuna.svg' },
  p: { key: 'saitama', name: 'Saitama', roleVi: 'Quân Tốt', asset: '/assets/saitama.svg' }
};

const CHAR_META = {
  gojo: PIECE_TO_CHAR.r,
  dio: PIECE_TO_CHAR.n,
  sukuna: PIECE_TO_CHAR.b,
  saitama: PIECE_TO_CHAR.p
};

function standardPieceSvg(color, type) {
  const isW = color === 'w';
  const fill = isW ? '#ffffff' : '#262421';
  const stroke = isW ? '#262421' : '#11100e';
  const detail = isW ? '#262421' : '#e5e5e5';

  const bodies = {
    p: `<path d="M22.5 9c-2.21 0-4 1.79-4 4 0 .89.29 1.71.78 2.38C17.33 16.5 16 18.59 16 21c0 2.03.94 3.84 2.41 5.03-3 1.06-7.41 5.55-7.41 13.47h23c0-7.92-4.41-12.41-7.41-13.47 1.47-1.19 2.41-3 2.41-5.03 0-2.41-1.33-4.5-3.28-5.62.49-.67.78-1.49.78-2.38 0-2.21-1.79-4-4-4z" fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round"/>`,
    r: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 39h27v-3H9v3zM12 36v-4h21v4H12zM11 14V9h4v2h5V9h5v2h5V9h4v5"/>
      <path d="M34 14l-3 3H14l-3-3"/>
      <path d="M31 17v12.5H14V17"/>
      <path d="M31 29.5l1.5 2.5h-20l1.5-2.5"/>
      <path d="M11 14h23" fill="none" stroke="${detail}" stroke-width="1.3"/>
    </g>`,
    n: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M 22,10 C 32.5,11 38.5,18 38,39 L 15,39 C 15,30 25,32.5 23,18"/>
      <path d="M 24,18 C 24.38,20.91 18.45,25.37 16,27 C 13,29 13.18,31.34 11,31 C 9.958,30.06 12.41,27.96 11,28 C 10,28 11.19,29.23 10,30 C 9,30 5.997,31 6,26 C 6,24 12,14 12,14 C 12,14 13.89,12.1 14,10.5 C 13.27,9.506 13.5,8.5 13.5,7.5 C 14.5,6.5 16.5,10 16.5,10 L 18.5,10 C 18.5,10 19.28,8.008 21,7 C 22,7 22,10 22,10"/>
      <circle cx="15" cy="15.5" r="1.2" fill="${detail}" stroke="none"/>
      <path d="M 11,39 h 27" fill="none" stroke="${detail}" stroke-width="1.4"/>
    </g>`,
    b: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M9 36c3.39-.97 10.11.43 13.5-2 3.39 2.43 10.11 1.03 13.5 2 0 0 1.65.54 3 2-.68.97-1.65.99-3 .5-3.39-.97-10.11.46-13.5-1-3.39 1.46-10.11.03-13.5 1-1.354.49-2.323.47-3-.5 1.354-1.94 3-2 3-2z"/>
      <path d="M15 32c2.5 2.5 12.5 2.5 15 0 .5-1.5 0-2 0-2 0-2.5-2.5-4-2.5-4 5.5-1.5 6-11.5-5-15.5-11 4-10.5 14-5 15.5 0 0-2.5 1.5-2.5 4 0 0-.5.5 0 2z"/>
      <circle cx="22.5" cy="8" r="2.5"/>
      <path d="M17.5 26h10M15 30h15m-7.5-14.5v5M20 18h5" fill="none" stroke="${detail}" stroke-width="1.5"/>
    </g>`,
    q: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="6" cy="12" r="2.5"/>
      <circle cx="14" cy="9" r="2.5"/>
      <circle cx="22.5" cy="8" r="2.5"/>
      <circle cx="31" cy="9" r="2.5"/>
      <circle cx="39" cy="12" r="2.5"/>
      <path d="M9 26c8.5-1.5 21-1.5 27 0l2.5-12.5L31 25l-.3-14.1-5.2 13.6-3-14.5-3 14.5-5.2-13.6L14 25 6.5 13.5 9 26z"/>
      <path d="M9 26c0 2 1.5 2 2.5 4 1 1.5 1 1 .5 3.5-1.5 1-1.5 2.5-1.5 2.5-1.5 1.5.5 2.5.5 2.5 6.5 1 16.5 1 23 0 0 0 1.5-1 0-2.5 0 0 .5-1.5-1-2.5-.5-2.5-.5-2 .5-3.5 1-2 2.5-2 2.5-4-8.5-1.5-18.5-1.5-27 0z"/>
      <path d="M11.5 30c3.5-1 18.5-1 22 0M12 33.5c6-1 15-1 21 0" fill="none" stroke="${detail}" stroke-width="1.4"/>
    </g>`,
    k: `<g fill="${fill}" stroke="${stroke}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
      <path d="M22.5 11.63V6M20 8h5" fill="none" stroke="${stroke}" stroke-width="2"/>
      <path d="M22.5 25s4.5-7.5 3-10.5c0 0-1-2.5-3-2.5s-3 2.5-3 2.5c-1.5 3 3 10.5 3 10.5"/>
      <path d="M11.5 37c5.5 3.5 15.5 3.5 21 0v-7s9-4.5 6-10.5c-4-6.5-13.5-3.5-16 4V27v-3.5c-3.5-7.5-13-10.5-16-4-3 6 5 10 5 10V37z"/>
      <path d="M11.5 30c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0m-21 3.5c5.5-3 15.5-3 21 0" fill="none" stroke="${detail}" stroke-width="1.4"/>
    </g>`
  };

  return `<svg viewBox="0 0 45 45" aria-hidden="true">${bodies[type] || ''}</svg>`;
}

const socket = io();
const effects = new EffectsEngine();
const chessView = new Chess();

const state = {
  roomId: null,
  roomState: null,
  deferredState: null,
  impactHolding: false,
  animeUnlocked: false, // Secret local unlock for BOTH Host & Guest!
  selectedSquare: null,
  pendingPromotion: null,
  targeting: null, // null | { skill, sourceSquare, axis?: 'rank'|'file' }
  hoveredSquare: null,
  lastModalEndedKey: null
};

const els = {
  appShell: document.getElementById('app-shell'),
  brandTrigger: document.getElementById('brand-secret-trigger'),
  overdriveDot: document.getElementById('overdrive-indicator'),
  connDot: document.getElementById('connection-dot'),
  roomBadge: document.getElementById('room-badge'),

  lobbyView: document.getElementById('lobby-view'),
  gameView: document.getElementById('game-view'),
  lobbyTitle: document.getElementById('lobby-title'),
  lobbySubtitle: document.getElementById('lobby-subtitle'),
  nameInput: document.getElementById('player-name-input'),
  createActions: document.getElementById('create-mode-actions'),
  directJoinActions: document.getElementById('direct-join-actions'),
  createBtn: document.getElementById('create-room-btn'),
  joinCodeInput: document.getElementById('join-code-input'),
  joinCodeBtn: document.getElementById('join-code-btn'),
  directJoinBtn: document.getElementById('direct-join-btn'),
  backHomeBtn: document.getElementById('back-home-btn'),
  lobbyError: document.getElementById('lobby-error'),

  board: document.getElementById('chessboard'),
  shrineLayerW: document.getElementById('shrine-layer-w'),
  shrineLayerB: document.getElementById('shrine-layer-b'),
  timestopOverlay: document.getElementById('timestop-overlay'),
  actionBar: document.getElementById('anime-action-bar'),

  topAvatar: document.getElementById('top-avatar'),
  topName: document.getElementById('top-name'),
  topElo: document.getElementById('top-elo'),
  topDot: document.getElementById('top-status-dot'),
  topCaptured: document.getElementById('top-captured'),
  topAdv: document.getElementById('top-advantage'),
  topClock: document.getElementById('top-clock'),

  bottomAvatar: document.getElementById('bottom-avatar'),
  bottomName: document.getElementById('bottom-name'),
  bottomElo: document.getElementById('bottom-elo'),
  bottomDot: document.getElementById('bottom-status-dot'),
  bottomCaptured: document.getElementById('bottom-captured'),
  bottomAdv: document.getElementById('bottom-advantage'),
  bottomClock: document.getElementById('bottom-clock'),

  inviteCard: document.getElementById('invite-card'),
  inviteLinkInput: document.getElementById('invite-link-input'),
  copyLinkBtn: document.getElementById('copy-link-btn'),
  copyFeedback: document.getElementById('copy-feedback'),
  turnIndicator: document.getElementById('turn-indicator'),
  moveList: document.getElementById('move-list'),
  soundToggleBtn: document.getElementById('sound-toggle-btn'),
  resignBtn: document.getElementById('resign-btn'),
  rematchBtn: document.getElementById('rematch-btn'),

  promoDialog: document.getElementById('promotion-dialog'),
  gameoverDialog: document.getElementById('gameover-dialog'),
  gameoverTitle: document.getElementById('gameover-title'),
  gameoverReason: document.getElementById('gameover-reason'),
  modalRematchBtn: document.getElementById('modal-rematch-btn')
};

// Unlock mobile autoplay on very first touch/click anywhere on page or board
['pointerdown', 'touchstart', 'click'].forEach((evtName) => {
  document.addEventListener(evtName, () => effects.unlockAllAudio(), { once: true, passive: true });
});

function getUrlRoomId() {
  const params = new URLSearchParams(window.location.search);
  return (params.get('room') || '').trim().toUpperCase();
}

function getStoredHostToken(roomId) {
  try {
    return sessionStorage.getItem(`chesslive_host_${roomId}`) || null;
  } catch {
    return null;
  }
}

function storeHostToken(roomId, token) {
  try {
    sessionStorage.setItem(`chesslive_host_${roomId}`, token);
  } catch {
    // ignore
  }
}

function formatClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function showLobbyError(msg) {
  els.lobbyError.textContent = msg;
  els.lobbyError.hidden = false;
}

function clearLobbyError() {
  els.lobbyError.hidden = true;
}

function enterGameView(roomId) {
  state.roomId = roomId;
  els.lobbyView.hidden = true;
  els.gameView.hidden = false;
  els.roomBadge.hidden = false;
  els.roomBadge.textContent = `Room: ${roomId}`;
  const shareUrl = `${window.location.origin}/?room=${roomId}`;
  els.inviteLinkInput.value = shareUrl;
  window.history.replaceState({}, '', `/?room=${roomId}`);
}

function squareToRC(sq) {
  return { r: 8 - Number(sq[1]), c: FILES.indexOf(sq[0]) };
}

function rcToSquare(r, c) {
  if (r < 0 || r > 7 || c < 0 || c > 7) return null;
  return `${FILES[c]}${8 - r}`;
}

function getPieceOnClientBoard(sq) {
  if (!sq || !state.roomState) return null;
  try {
    chessView.load(state.roomState.fen, { skipValidation: true });
    const { r, c } = squareToRC(sq);
    return chessView.board()[r]?.[c] || null;
  } catch {
    return null;
  }
}

// === SECRET UNLOCK TRIGGER (PC & MOBILE, HOST & GUEST) ===
function triggerSecretUnlock() {
  effects.unlockAllAudio();
  state.animeUnlocked = !state.animeUnlocked;
  els.overdriveDot.hidden = !state.animeUnlocked;

  if (!state.animeUnlocked) {
    state.targeting = null;
  } else {
    navigator.vibrate?.(55);
    effects.playSecretUnlockChime();
    els.appShell.classList.remove('secret-pulse');
    void els.appShell.offsetWidth;
    els.appShell.classList.add('secret-pulse');
  }

  renderBoard();
  renderActionBar();
}

function attachFiveTapTrigger(el) {
  let taps = [];
  el.addEventListener('pointerdown', () => {
    const now = performance.now();
    taps = taps.filter((t) => now - t <= 2000);
    taps.push(now);
    if (taps.length >= 5) {
      taps = [];
      triggerSecretUnlock();
    }
  });
}

attachFiveTapTrigger(els.brandTrigger);
attachFiveTapTrigger(els.bottomClock);

window.addEventListener('keydown', (e) => {
  const tag = document.activeElement?.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA') return;
  if (e.key === '~' || e.key === '`' || e.code === 'Backquote' || e.key === 'F2') {
    e.preventDefault();
    triggerSecretUnlock();
  }
});

// === TARGET PREVIEW HELPERS ===
function computePreviewSquares(targeting, anchorSq) {
  if (!targeting || !anchorSq) return [];
  const { r, c } = squareToRC(anchorSq);

  if (targeting.skill === 'gojo_purple') {
    if (targeting.axis === 'rank') {
      return Array.from({ length: 8 }, (_, col) => rcToSquare(r, col));
    }
    return Array.from({ length: 8 }, (_, row) => rcToSquare(row, c));
  }
  if (targeting.skill === 'dio_roadroller') {
    const cr = Math.min(Math.max(r, 0), 6);
    const cc = Math.min(Math.max(c, 0), 6);
    const out = [];
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) out.push(rcToSquare(cr + dr, cc + dc));
    }
    return out;
  }
  if (targeting.skill === 'sukuna_shrine' || targeting.skill === 'saitama_flip') {
    const cr = Math.min(Math.max(r, 0), 4);
    const cc = Math.min(Math.max(c, 0), 4);
    const out = [];
    for (let dr = 0; dr < 4; dr++) {
      for (let dc = 0; dc < 4; dc++) out.push(rcToSquare(cr + dr, cc + dc));
    }
    return out;
  }
  return [];
}

function updateHoverPreview() {
  const previewSet = new Set(
    state.targeting && state.hoveredSquare
      ? computePreviewSquares(state.targeting, state.hoveredSquare)
      : []
  );
  els.board.querySelectorAll('.square').forEach((el) => {
    el.classList.toggle('target-preview', previewSet.has(el.dataset.square));
  });
}

// === INDIVIDUAL PIECE AWAKEN & SKILL DISPATCH ===
function requestAwakenPiece(square) {
  effects.unlockAllAudio();
  socket.emit('troll:awaken_piece', { square }, (res) => {
    if (res?.ok) {
      state.selectedSquare = square;
      renderBoard();
      renderActionBar();
    }
  });
}

function startSkillFromPiece(sourceSquare, skillKey) {
  effects.unlockAllAudio();
  if (skillKey === 'gojo_infinity' || skillKey === 'dio_zawarudo') {
    socket.emit('troll:skill', { skill: skillKey, sourceSquare });
    return;
  }
  if (skillKey === 'gojo_purple_rank') {
    state.targeting = { skill: 'gojo_purple', sourceSquare, axis: 'rank' };
    state.hoveredSquare = sourceSquare;
  } else if (skillKey === 'gojo_purple_file') {
    state.targeting = { skill: 'gojo_purple', sourceSquare, axis: 'file' };
    state.hoveredSquare = sourceSquare;
  } else {
    state.targeting = { skill: skillKey, sourceSquare };
    state.hoveredSquare = null;
  }
  renderActionBar();
  updateHoverPreview();
}

// === RENDER THUMB-FRIENDLY ACTION BAR ===
function renderActionBar() {
  const rs = state.roomState;
  if (!rs || rs.status !== 'playing' || !state.animeUnlocked) {
    els.actionBar.hidden = true;
    els.actionBar.innerHTML = '';
    return;
  }

  // 1. Active Targeting Mode
  if (state.targeting) {
    els.actionBar.hidden = false;
    const { skill, sourceSquare, axis } = state.targeting;
    const promptMap = {
      gojo_purple: axis === 'rank'
        ? 'Chạm vào 1 ô trên bàn cờ để bắn Tử Thức NGANG!'
        : 'Chạm vào 1 ô trên bàn cờ để bắn Tử Thức DỌC!',
      dio_roadroller: 'Chạm vào vùng 2x2 trên bàn cờ để thả Xe Lu!',
      sukuna_shrine: 'Chạm vào vùng 4x4 trên bàn cờ để mở Lãnh Địa Phục Ma!',
      saitama_flip: 'Chạm vào vùng 4x4 trên bàn cờ để Nghiêm Túc Lật Bàn!'
    };

    els.actionBar.innerHTML = `
      <span class="action-hint-text">🎯 ${promptMap[skill] || 'Chọn mục tiêu trên bàn cờ...'}</span>
      <div class="action-bar-buttons">
        ${skill === 'gojo_purple' ? `
          <button type="button" class="btn-action-skill ${axis === 'rank' ? 'active-axis' : ''}" data-axis="rank">↔ Ngang</button>
          <button type="button" class="btn-action-skill ${axis === 'file' ? 'active-axis' : ''}" data-axis="file">↕ Dọc</button>
          <button type="button" class="btn-action-skill" data-fire-now="1">🟣 Khai Hỏa Ngay!</button>
        ` : ''}
        <button type="button" class="btn-action-cancel" data-cancel-target="1">✕ Hủy</button>
      </div>
    `;

    els.actionBar.querySelectorAll('[data-axis]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (!state.targeting) return;
        state.targeting.axis = btn.dataset.axis;
        state.hoveredSquare = state.hoveredSquare || sourceSquare;
        renderActionBar();
        updateHoverPreview();
      });
    });

    els.actionBar.querySelector('[data-fire-now]')?.addEventListener('click', () => {
      const targetSq = state.hoveredSquare || sourceSquare;
      const cur = state.targeting;
      state.targeting = null;
      renderActionBar();
      updateHoverPreview();
      socket.emit('troll:skill', {
        skill: 'gojo_purple',
        sourceSquare: cur.sourceSquare,
        targetSquare: targetSq,
        axis: cur.axis
      });
    });

    els.actionBar.querySelector('[data-cancel-target]')?.addEventListener('click', () => {
      state.targeting = null;
      renderActionBar();
      updateHoverPreview();
    });
    return;
  }

  // 2. Selected Own Piece Mode
  const sq = state.selectedSquare;
  const piece = sq ? getPieceOnClientBoard(sq) : null;
  if (!sq || !piece || piece.color !== rs.myColor) {
    els.actionBar.hidden = false;
    els.actionBar.innerHTML = `
      <span class="action-hint-text">✦ Chế độ Anime đã mở — Chạm vào Xe, Mã, Tượng hoặc Tốt của bạn để Biến Hình!</span>
    `;
    return;
  }

  const awk = rs.awakenedSquares?.[sq];

  // 2A. Piece is ALREADY awakened -> show character skills!
  if (awk && awk.color === rs.myColor) {
    const meta = CHAR_META[awk.charKey];
    let skillButtonsHtml = '';

    if (awk.charKey === 'gojo') {
      skillButtonsHtml = `
        <button type="button" class="btn-action-skill" data-cast="gojo_infinity">🛡️ Vô Hạ Hạn</button>
        <button type="button" class="btn-action-skill" data-cast="gojo_purple_rank">🟣 Tử Thức (Ngang)</button>
        <button type="button" class="btn-action-skill" data-cast="gojo_purple_file">🟣 Tử Thức (Dọc)</button>
      `;
    } else if (awk.charKey === 'dio') {
      skillButtonsHtml = `
        <button type="button" class="btn-action-skill" data-cast="dio_zawarudo">⏱ ZA WARUDO!</button>
        <button type="button" class="btn-action-skill" data-cast="dio_roadroller">🚧 ROADA ROLLA (2x2)</button>
      `;
    } else if (awk.charKey === 'sukuna') {
      skillButtonsHtml = `
        <button type="button" class="btn-action-skill" data-cast="sukuna_shrine">⛩️ Lãnh Địa Phục Ma (4x4)</button>
      `;
    } else if (awk.charKey === 'saitama') {
      skillButtonsHtml = `
        <button type="button" class="btn-action-skill" data-cast="saitama_flip">💥 Nghiêm Túc Lật Bàn (4x4)</button>
      `;
    }

    els.actionBar.hidden = false;
    els.actionBar.innerHTML = `
      <div class="action-bar-char">
        <img src="${meta.asset}" alt="${meta.name}">
        <div class="action-bar-char-info">
          <strong>${meta.name} (${sq.toUpperCase()})</strong>
          <span>Chọn tuyệt kỹ để tung chiêu</span>
        </div>
      </div>
      <div class="action-bar-buttons">${skillButtonsHtml}</div>
    `;

    els.actionBar.querySelectorAll('[data-cast]').forEach((btn) => {
      btn.addEventListener('click', () => startSkillFromPiece(sq, btn.dataset.cast));
    });
    return;
  }

  // 2B. Piece is NOT awakened yet -> show Awaken button if R/N/B/P
  const candidateMeta = PIECE_TO_CHAR[piece.type];
  if (candidateMeta) {
    els.actionBar.hidden = false;
    els.actionBar.innerHTML = `
      <div class="action-bar-char">
        <img src="${candidateMeta.asset}" alt="${candidateMeta.name}">
        <div class="action-bar-char-info">
          <strong>${candidateMeta.roleVi} (${sq.toUpperCase()})</strong>
          <span>Hóa thân thành ${candidateMeta.name}</span>
        </div>
      </div>
      <div class="action-bar-buttons">
        <button type="button" class="btn-action-awaken" data-awaken-sq="${sq}">
          ⚡ Biến Hình Anime (${candidateMeta.name})
        </button>
      </div>
    `;
    els.actionBar.querySelector('[data-awaken-sq]')?.addEventListener('click', () => {
      requestAwakenPiece(sq);
    });
    return;
  }

  // 2C. King or standard Queen selected
  els.actionBar.hidden = false;
  els.actionBar.innerHTML = `
    <span class="action-hint-text">Chọn Xe, Mã, Tượng hoặc Tốt để kích hoạt Biến Hình Anime.</span>
  `;
}

// === RENDER CHESSBOARD ===
function renderBoard() {
  const rs = state.roomState;
  if (!rs) return;

  try {
    chessView.load(rs.fen, { skipValidation: true });
  } catch {
    return;
  }

  const boardArr = chessView.board();
  const isFlipped = rs.myColor === 'b';
  const rowOrder = isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];
  const colOrder = isFlipped ? [7, 6, 5, 4, 3, 2, 1, 0] : [0, 1, 2, 3, 4, 5, 6, 7];

  const legalFromSelected = new Map();
  if (state.selectedSquare && rs.turn === rs.myColor) {
    for (const m of rs.legalMoves || []) {
      if (m.from === state.selectedSquare) {
        legalFromSelected.set(m.to, m);
      }
    }
  }

  const previewSet = new Set(
    state.targeting && state.hoveredSquare
      ? computePreviewSquares(state.targeting, state.hoveredSquare)
      : []
  );

  const scorchedSet = new Set(rs.effects?.scorched?.squares || []);

  els.board.innerHTML = '';

  rowOrder.forEach((r, visualRowIdx) => {
    colOrder.forEach((c, visualColIdx) => {
      const sqName = rcToSquare(r, c);
      const isLight = (r + c) % 2 === 0;
      const piece = boardArr[r][c];
      const awk = rs.awakenedSquares?.[sqName];

      const sqEl = document.createElement('div');
      sqEl.className = `square ${isLight ? 'light' : 'dark'}`;
      sqEl.dataset.square = sqName;

      if (rs.lastMove && (rs.lastMove.from === sqName || rs.lastMove.to === sqName)) {
        sqEl.classList.add('last-move');
      }
      if (scorchedSet.has(sqName)) {
        sqEl.classList.add('scorched');
      }
      if (state.selectedSquare === sqName) {
        sqEl.classList.add(awk ? 'selected-anime' : 'selected');
      }
      if (rs.inCheck && piece && piece.type === 'k' && piece.color === rs.turn) {
        sqEl.classList.add('in-check');
      }
      if (rs.effects?.infinityShields?.[sqName]?.turnsLeft > 0) {
        sqEl.classList.add('infinity-shield');
      }
      if (previewSet.has(sqName)) {
        sqEl.classList.add('target-preview');
      }

      const hintMove = legalFromSelected.get(sqName);
      if (hintMove) {
        sqEl.classList.add(piece ? 'hint-capture' : 'hint-dot');
      }

      // Coordinates
      if (visualColIdx === 0) {
        const rankLabel = document.createElement('span');
        rankLabel.className = 'coord-rank';
        rankLabel.textContent = String(8 - r);
        sqEl.appendChild(rankLabel);
      }
      if (visualRowIdx === 7) {
        const fileLabel = document.createElement('span');
        fileLabel.className = 'coord-file';
        fileLabel.textContent = FILES[c];
        sqEl.appendChild(fileLabel);
      }

      // Piece SVG or Individual Awakened Anime Portrait
      if (piece) {
        const pieceEl = document.createElement('div');
        if (awk && CHAR_META[awk.charKey]) {
          pieceEl.className = `piece anime-piece team-${piece.color}`;
          const img = document.createElement('img');
          img.src = CHAR_META[awk.charKey].asset;
          img.alt = CHAR_META[awk.charKey].name;
          pieceEl.appendChild(img);
        } else {
          pieceEl.className = 'piece';
          pieceEl.innerHTML = standardPieceSvg(piece.color, piece.type);
        }
        sqEl.appendChild(pieceEl);

        // On-Piece Floating "⚡ Biến Hình" Halo Chip when selected & unawakened!
        if (
          state.animeUnlocked &&
          rs.status === 'playing' &&
          state.selectedSquare === sqName &&
          piece.color === rs.myColor &&
          !awk &&
          PIECE_TO_CHAR[piece.type] &&
          !state.targeting
        ) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `piece-awaken-chip ${visualRowIdx === 0 ? 'chip-bottom' : ''}`;
          chip.textContent = '⚡ Biến Hình';
          chip.addEventListener('click', (ev) => {
            ev.stopPropagation();
            requestAwakenPiece(sqName);
          });
          sqEl.appendChild(chip);
        }
      }

      sqEl.addEventListener('pointerenter', () => {
        if (state.targeting) {
          state.hoveredSquare = sqName;
          updateHoverPreview();
        }
      });

      sqEl.addEventListener('click', () => handleSquareClick(sqName, piece));
      els.board.appendChild(sqEl);
    });
  });

  renderShrineOverlay(els.shrineLayerW, rs.effects?.shrines?.w, isFlipped);
  renderShrineOverlay(els.shrineLayerB, rs.effects?.shrines?.b, isFlipped);
}

function renderShrineOverlay(layerEl, shrine, isFlipped) {
  if (!shrine || !shrine.squares || shrine.squares.length === 0) {
    layerEl.hidden = true;
    return;
  }

  let minVisR = 8, minVisC = 8, maxVisR = -1, maxVisC = -1;
  for (const sq of shrine.squares) {
    const { r, c } = squareToRC(sq);
    const visR = isFlipped ? 7 - r : r;
    const visC = isFlipped ? 7 - c : c;
    minVisR = Math.min(minVisR, visR);
    minVisC = Math.min(minVisC, visC);
    maxVisR = Math.max(maxVisR, visR);
    maxVisC = Math.max(maxVisC, visC);
  }

  layerEl.style.left = `${minVisC * 12.5}%`;
  layerEl.style.top = `${minVisR * 12.5}%`;
  layerEl.style.width = `${(maxVisC - minVisC + 1) * 12.5}%`;
  layerEl.style.height = `${(maxVisR - minVisR + 1) * 12.5}%`;
  layerEl.hidden = false;
}

function handleSquareClick(sqName, pieceOnSquare) {
  effects.unlockAllAudio();
  const rs = state.roomState;
  if (!rs || rs.status !== 'playing') return;

  // 1. Targeting Mode for Active Anime Skill
  if (state.targeting) {
    const cur = state.targeting;
    state.targeting = null;
    renderActionBar();
    updateHoverPreview();

    socket.emit('troll:skill', {
      skill: cur.skill,
      sourceSquare: cur.sourceSquare,
      targetSquare: sqName,
      axis: cur.axis
    });
    return;
  }

  const zaWarudo = rs.effects?.zaWarudo;
  const frozenByEnemy = Boolean(zaWarudo && zaWarudo.movesLeft > 0 && zaWarudo.color !== rs.myColor);
  if (frozenByEnemy) return;

  // 2. Attempting a Legal Chess Move from Selected Piece (when it is my turn)
  if (state.selectedSquare && rs.turn === rs.myColor) {
    const matchingMoves = (rs.legalMoves || []).filter(
      (m) => m.from === state.selectedSquare && m.to === sqName
    );
    if (matchingMoves.length > 0) {
      const needsPromo = matchingMoves.some((m) => m.promotion);
      if (needsPromo) {
        state.pendingPromotion = { from: state.selectedSquare, to: sqName };
        els.promoDialog.showModal();
      } else {
        submitMove(state.selectedSquare, sqName);
      }
      return;
    }

    // Direct King K.O. during ZA WARUDO extra move
    if (
      zaWarudo &&
      zaWarudo.color === rs.myColor &&
      zaWarudo.movesLeft > 0 &&
      pieceOnSquare &&
      pieceOnSquare.type === 'k' &&
      pieceOnSquare.color !== rs.myColor
    ) {
      submitMove(state.selectedSquare, sqName);
      return;
    }

    // Clicking an enemy Infinity-shielded Gojo while attempting to move
    const shield = rs.effects?.infinityShields?.[sqName];
    if (shield && shield.turnsLeft > 0 && shield.color !== rs.myColor) {
      effects.playInfinityBlock(sqName);
      state.selectedSquare = null;
      renderBoard();
      renderActionBar();
      return;
    }
  }

  // 3. Selecting Own Piece (Allowed even on opponent's turn so you can Awaken / Cast Skills!)
  if (pieceOnSquare && pieceOnSquare.color === rs.myColor) {
    state.selectedSquare = state.selectedSquare === sqName ? null : sqName;
    renderBoard();
    renderActionBar();
    return;
  }

  state.selectedSquare = null;
  renderBoard();
  renderActionBar();
}

function submitMove(from, to, promotion = undefined) {
  state.selectedSquare = null;
  socket.emit('game:move', { from, to, promotion }, (res) => {
    if (!res?.ok && res?.error?.includes('Infinity')) {
      effects.playInfinityBlock(to);
    } else if (res?.ok && state.animeUnlocked) {
      // Keep moved awakened piece selected for quick follow-up or clear cleanly
      renderActionBar();
    }
  });
}

function renderPlayerBars() {
  const rs = state.roomState;
  if (!rs) return;

  const selfColor = rs.myColor;
  const oppColor = selfColor === 'w' ? 'b' : 'w';

  const opp = rs.players[oppColor];
  const self = rs.players[selfColor];

  els.topAvatar.className = `avatar ${oppColor === 'w' ? 'avatar-white' : 'avatar-black'}`;
  els.topAvatar.textContent = oppColor === 'w' ? '♘' : '♞';
  els.topName.textContent = opp.name;
  els.topElo.textContent = `(${opp.elo})`;
  els.topDot.classList.toggle('online', Boolean(opp.connected));

  els.bottomAvatar.className = `avatar ${selfColor === 'w' ? 'avatar-white' : 'avatar-black'}`;
  els.bottomAvatar.textContent = selfColor === 'w' ? '♘' : '♞';
  els.bottomName.textContent = self.name;
  els.bottomElo.textContent = `(${self.elo})`;
  els.bottomDot.classList.toggle('online', Boolean(self.connected));

  const oppCapturedList = rs.material?.capturedBy?.[oppColor] || [];
  const selfCapturedList = rs.material?.capturedBy?.[selfColor] || [];
  els.topCaptured.textContent = oppCapturedList.map((t) => CAPTURE_GLYPHS[selfColor][t] || '').join('');
  els.bottomCaptured.textContent = selfCapturedList.map((t) => CAPTURE_GLYPHS[oppColor][t] || '').join('');

  const diffForSelf = selfColor === 'w' ? rs.material.diff : -rs.material.diff;
  els.bottomAdv.textContent = diffForSelf > 0 ? `+${diffForSelf}` : '';
  els.topAdv.textContent = diffForSelf < 0 ? `+${Math.abs(diffForSelf)}` : '';

  updateClocksDom();
}

function updateClocksDom() {
  const rs = state.roomState;
  if (!rs) return;
  const selfColor = rs.myColor;
  const oppColor = selfColor === 'w' ? 'b' : 'w';

  const oppMs = rs.players[oppColor].timeMs;
  const selfMs = rs.players[selfColor].timeMs;

  els.topClock.textContent = formatClock(oppMs);
  els.bottomClock.textContent = formatClock(selfMs);

  const oppActive = rs.status === 'playing' && rs.turn === oppColor;
  const selfActive = rs.status === 'playing' && rs.turn === selfColor;

  els.topClock.classList.toggle('active', oppActive);
  els.bottomClock.classList.toggle('active', selfActive);
  els.topClock.classList.toggle('low', oppMs <= 30000);
  els.bottomClock.classList.toggle('low', selfMs <= 30000);
}

function renderSidebar() {
  const rs = state.roomState;
  if (!rs) return;

  els.inviteCard.hidden = rs.players.w.connected && rs.players.b.connected;

  const zw = rs.effects?.zaWarudo;
  if (rs.status === 'waiting') {
    els.turnIndicator.textContent = 'Waiting for opponent';
  } else if (rs.status === 'finished') {
    els.turnIndicator.textContent = 'Match Ended';
  } else if (zw && zw.movesLeft > 0) {
    els.turnIndicator.textContent = zw.color === rs.myColor
      ? `ZA WARUDO (${zw.movesLeft} moves)`
      : 'TIME STOPPED!';
  } else {
    els.turnIndicator.textContent = rs.turn === rs.myColor ? 'Your turn' : "Opponent's turn";
  }

  els.resignBtn.disabled = rs.status !== 'playing';
  els.rematchBtn.hidden = rs.status !== 'finished';

  // ZA WARUDO screen state
  const timeStopped = Boolean(zw && zw.movesLeft > 0);
  document.body.classList.toggle('za-warudo-invert', timeStopped);
  effects.setTimeFreezeGrain(timeStopped);
  els.timestopOverlay.hidden = !(timeStopped && zw.color !== rs.myColor);

  const hist = rs.moveHistory || [];
  els.moveList.innerHTML = '';
  for (let i = 0; i < hist.length; i += 2) {
    const numEl = document.createElement('span');
    numEl.className = 'move-num';
    numEl.textContent = `${Math.floor(i / 2) + 1}.`;
    els.moveList.appendChild(numEl);

    const wCell = document.createElement('span');
    wCell.className = `move-cell ${i === hist.length - 1 ? 'latest' : ''}`;
    wCell.textContent = hist[i]?.san || '';
    els.moveList.appendChild(wCell);

    const bCell = document.createElement('span');
    bCell.className = `move-cell ${i + 1 === hist.length - 1 ? 'latest' : ''}`;
    bCell.textContent = hist[i + 1]?.san || '';
    els.moveList.appendChild(bCell);
  }
  els.moveList.scrollTop = els.moveList.scrollHeight;
}

function checkGameOverModal() {
  const rs = state.roomState;
  if (!rs || rs.status !== 'finished') {
    state.lastModalEndedKey = null;
    if (els.gameoverDialog.open) els.gameoverDialog.close();
    return;
  }

  const key = `${rs.winner}_${rs.endReason}_${rs.moveHistory.length}`;
  if (state.lastModalEndedKey === key) return;
  state.lastModalEndedKey = key;

  if (rs.winner === 'draw') {
    els.gameoverTitle.textContent = 'Draw';
    els.gameoverReason.textContent = `Match ended in a draw (${rs.endReason}).`;
  } else {
    const iWon = rs.winner === rs.myColor;
    els.gameoverTitle.textContent = iWon ? 'Victory!' : 'Defeat';
    const winnerName = rs.players[rs.winner]?.name || 'Winner';
    els.gameoverReason.textContent = `${winnerName} won by ${rs.endReason}.`;
  }

  if (!els.gameoverDialog.open) {
    els.gameoverDialog.showModal();
  }
}

function applyRoomState(nextState) {
  const prevLen = state.roomState?.moveHistory?.length || 0;
  const nextLen = nextState.moveHistory?.length || 0;

  state.roomState = nextState;
  if (nextLen > prevLen) {
    const last = nextState.moveHistory[nextLen - 1];
    if (nextState.inCheck) {
      effects.playChessSound('check');
    } else if (last?.san?.includes('x')) {
      effects.playChessSound('capture');
    } else {
      effects.playChessSound('move');
    }
  }

  renderPlayerBars();
  renderBoard();
  renderSidebar();
  renderActionBar();
  checkGameOverModal();
}

// === SOCKET EVENTS ===
socket.on('connect', () => {
  els.connDot.classList.add('ok');
});

socket.on('disconnect', () => {
  els.connDot.classList.remove('ok');
});

socket.on('room:state', (nextState) => {
  if (state.impactHolding) {
    state.deferredState = nextState;
    return;
  }
  applyRoomState(nextState);
});

socket.on('troll:skill', (payload) => {
  const delayedSkills = new Set(['gojo_purple', 'dio_roadroller', 'sukuna_shrine', 'saitama_flip']);
  if (delayedSkills.has(payload.skill)) {
    state.impactHolding = true;
  }

  effects.playSkillEffect(payload, () => {
    state.impactHolding = false;
    if (state.deferredState) {
      const pending = state.deferredState;
      state.deferredState = null;
      applyRoomState(pending);
    } else if (state.roomState) {
      renderBoard();
      renderActionBar();
    }
  });
});

socket.on('troll:shrine_slash', (payload) => {
  effects.playShrineSlash(payload.slashed);
});

socket.on('troll:infinity_block', (payload) => {
  effects.playInfinityBlock(payload.square);
});

socket.on('troll:time_resume', () => {
  document.body.classList.remove('za-warudo-invert');
  effects.setTimeFreezeGrain(false);
  effects.showPersonaCutIn('dio', '時は動き出す…', 'THỜI GIAN ĐÃ CHẠY TRỞ LẠI!', 1100);
});

socket.on('game:rematched', () => {
  document.body.classList.remove('za-warudo-invert');
  effects.setTimeFreezeGrain(false);
  state.impactHolding = false;
  state.deferredState = null;
  state.selectedSquare = null;
  state.targeting = null;
  if (els.gameoverDialog.open) els.gameoverDialog.close();
});

// Smooth 1s local clock countdown
setInterval(() => {
  const rs = state.roomState;
  if (!rs || rs.status !== 'playing') return;
  const active = rs.turn;
  const zw = rs.effects?.zaWarudo;
  if (zw && zw.movesLeft > 0 && active !== zw.color) return;
  rs.players[active].timeMs = Math.max(0, rs.players[active].timeMs - 1000);
  updateClocksDom();
}, 1000);

// === UI EVENT WIRING ===
els.createBtn.addEventListener('click', () => {
  effects.unlockAllAudio();
  clearLobbyError();
  const name = els.nameInput.value.trim() || 'Player1';
  socket.emit('room:create', { name }, (res) => {
    if (!res?.ok) {
      return showLobbyError(res?.error || 'Could not create room.');
    }
    storeHostToken(res.roomId, res.hostToken);
    enterGameView(res.roomId);
    applyRoomState(res.state);
  });
});

function joinRoom(roomId) {
  effects.unlockAllAudio();
  clearLobbyError();
  const cleanId = (roomId || '').trim().toUpperCase();
  if (!cleanId) return showLobbyError('Please enter a room code.');
  const name = els.nameInput.value.trim() || `Guest_${Math.floor(100 + Math.random() * 900)}`;
  const hostToken = getStoredHostToken(cleanId);

  socket.emit('room:join', { roomId: cleanId, name, hostToken }, (res) => {
    if (!res?.ok) {
      return showLobbyError(res?.error || 'Could not join room.');
    }
    enterGameView(res.roomId);
    applyRoomState(res.state);
  });
}

els.joinCodeBtn.addEventListener('click', () => joinRoom(els.joinCodeInput.value));
els.directJoinBtn.addEventListener('click', () => joinRoom(getUrlRoomId()));

els.backHomeBtn.addEventListener('click', () => {
  window.history.replaceState({}, '', '/');
  els.directJoinActions.hidden = true;
  els.createActions.hidden = false;
  els.lobbyTitle.textContent = 'Play Live Chess';
  els.lobbySubtitle.textContent = 'Challenge a friend to a standard 5-minute Blitz game.';
  clearLobbyError();
});

els.copyLinkBtn.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(els.inviteLinkInput.value);
    els.copyFeedback.hidden = false;
    setTimeout(() => { els.copyFeedback.hidden = true; }, 1800);
  } catch {
    els.inviteLinkInput.select();
  }
});

els.soundToggleBtn.addEventListener('click', () => {
  effects.unlockAllAudio();
  effects.soundEnabled = !effects.soundEnabled;
  els.soundToggleBtn.textContent = effects.soundEnabled ? '🔊 Sound: On' : '🔇 Sound: Off';
});

els.resignBtn.addEventListener('click', () => {
  socket.emit('game:resign');
});

els.rematchBtn.addEventListener('click', () => {
  socket.emit('game:rematch');
});

els.modalRematchBtn.addEventListener('click', () => {
  socket.emit('game:rematch');
});

els.promoDialog.querySelectorAll('.promo-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const piece = btn.dataset.piece;
    const pending = state.pendingPromotion;
    state.pendingPromotion = null;
    els.promoDialog.close();
    if (pending) submitMove(pending.from, pending.to, piece);
  });
});

// Boot: check ?room=XXXX in URL
(function boot() {
  const urlRoom = getUrlRoomId();
  if (!urlRoom) return;

  const hostToken = getStoredHostToken(urlRoom);
  if (hostToken) {
    socket.emit('room:join', { roomId: urlRoom, hostToken }, (res) => {
      if (res?.ok) {
        enterGameView(res.roomId);
        applyRoomState(res.state);
      }
    });
  } else {
    els.createActions.hidden = true;
    els.directJoinActions.hidden = false;
    els.lobbyTitle.textContent = `Join Match #${urlRoom}`;
    els.lobbySubtitle.textContent = 'You were invited to a 5-minute Blitz chess match.';
  }
})();
