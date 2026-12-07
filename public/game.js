import { Chess } from '/vendor/chess.js';
import { EffectsEngine } from '/effects.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9 };
const CAPTURE_GLYPHS = {
  w: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};

const ANIME_ASSETS = {
  r: '/assets/gojo.svg',
  n: '/assets/dio.svg',
  b: '/assets/sukuna.svg',
  p: '/assets/saitama.svg'
};

// Crisp Chess.com Neo-style inline SVGs for standard mode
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
  selectedSquare: null,
  pendingPromotion: null,
  targetingSkill: null, // null | 'gojo_purple_rank' | 'gojo_purple_file' | 'dio_roadroller' | 'sukuna_shrine' | 'saitama_flip'
  hoveredSquare: null,
  lastModalEndedKey: null
};

// DOM Elements
const els = {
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
  stealthTrigger: document.getElementById('stealth-mode-trigger'),
  secretHostOption: document.getElementById('secret-host-option'),
  secretHostCheckbox: document.getElementById('secret-host-checkbox'),

  board: document.getElementById('chessboard'),
  shrineLayer: document.getElementById('shrine-layer'),
  timestopOverlay: document.getElementById('timestop-overlay'),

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

  secretToggle: document.getElementById('secret-panel-toggle'),
  trollPanel: document.getElementById('troll-panel'),
  closeTrollPanel: document.getElementById('close-troll-panel'),
  transformBlock: document.getElementById('transform-block'),
  skillsBlock: document.getElementById('skills-block'),
  btnTransform: document.getElementById('btn-transform'),
  btnResetCd: document.getElementById('btn-reset-cd'),
  targetingBanner: document.getElementById('targeting-banner'),
  targetingText: document.getElementById('targeting-text'),
  cancelTargetBtn: document.getElementById('cancel-target-btn'),

  promoDialog: document.getElementById('promotion-dialog'),
  gameoverDialog: document.getElementById('gameover-dialog'),
  gameoverTitle: document.getElementById('gameover-title'),
  gameoverReason: document.getElementById('gameover-reason'),
  modalRematchBtn: document.getElementById('modal-rematch-btn')
};

function getUrlRoomId() {
  const params = new URLSearchParams(window.location.search);
  return (params.get('room') || '').trim().toUpperCase();
}

function getStoredHostToken(roomId) {
  try {
    return localStorage.getItem(`chesslive_host_${roomId}`) || null;
  } catch {
    return null;
  }
}

function storeHostToken(roomId, token) {
  try {
    localStorage.setItem(`chesslive_host_${roomId}`, token);
  } catch {
    // ignore storage errors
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

function computePreviewSquares(skill, anchorSq) {
  if (!anchorSq) return [];
  const { r, c } = squareToRC(anchorSq);

  if (skill === 'gojo_purple_rank') {
    return Array.from({ length: 8 }, (_, col) => rcToSquare(r, col));
  }
  if (skill === 'gojo_purple_file') {
    return Array.from({ length: 8 }, (_, row) => rcToSquare(row, c));
  }
  if (skill === 'dio_roadroller') {
    const cr = Math.min(Math.max(r, 0), 6);
    const cc = Math.min(Math.max(c, 0), 6);
    const out = [];
    for (let dr = 0; dr < 2; dr++) {
      for (let dc = 0; dc < 2; dc++) out.push(rcToSquare(cr + dr, cc + dc));
    }
    return out;
  }
  if (skill === 'sukuna_shrine' || skill === 'saitama_flip') {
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
    state.targetingSkill && state.hoveredSquare
      ? computePreviewSquares(state.targetingSkill, state.hoveredSquare)
      : []
  );
  els.board.querySelectorAll('.square').forEach((el) => {
    el.classList.toggle('target-preview', previewSet.has(el.dataset.square));
  });
}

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
  if (state.selectedSquare) {
    for (const m of rs.legalMoves || []) {
      if (m.from === state.selectedSquare) {
        legalFromSelected.set(m.to, m);
      }
    }
  }

  const previewSet = new Set(
    state.targetingSkill && state.hoveredSquare
      ? computePreviewSquares(state.targetingSkill, state.hoveredSquare)
      : []
  );

  els.board.innerHTML = '';

  rowOrder.forEach((r, visualRowIdx) => {
    colOrder.forEach((c, visualColIdx) => {
      const sqName = rcToSquare(r, c);
      const isLight = (r + c) % 2 === 0;
      const piece = boardArr[r][c];

      const sqEl = document.createElement('div');
      sqEl.className = `square ${isLight ? 'light' : 'dark'}`;
      sqEl.dataset.square = sqName;

      if (rs.lastMove && (rs.lastMove.from === sqName || rs.lastMove.to === sqName)) {
        sqEl.classList.add('last-move');
      }
      if (state.selectedSquare === sqName) {
        sqEl.classList.add('selected');
      }
      if (rs.inCheck && piece && piece.type === 'k' && piece.color === rs.turn) {
        sqEl.classList.add('in-check');
      }
      if (
        rs.effects?.infinityTurns > 0 &&
        piece &&
        piece.color === rs.hostColor &&
        piece.type === 'r'
      ) {
        sqEl.classList.add('infinity-shield');
      }
      if (previewSet.has(sqName)) {
        sqEl.classList.add('target-preview');
      }

      const hintMove = legalFromSelected.get(sqName);
      if (hintMove) {
        sqEl.classList.add(piece ? 'hint-capture' : 'hint-dot');
      }

      // Corner Coordinates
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

      // Piece Rendering (Standard vs Transformed Anime)
      if (piece) {
        const pieceEl = document.createElement('div');
        const isAnime =
          rs.transformed &&
          rs.hostColor &&
          piece.color === rs.hostColor &&
          ANIME_ASSETS[piece.type];

        pieceEl.className = `piece ${isAnime ? 'anime-piece' : ''}`;
        if (isAnime) {
          const img = document.createElement('img');
          img.src = ANIME_ASSETS[piece.type];
          img.alt = `${piece.color}${piece.type}`;
          pieceEl.appendChild(img);
        } else {
          pieceEl.innerHTML = standardPieceSvg(piece.color, piece.type);
        }
        sqEl.appendChild(pieceEl);
      }

      sqEl.addEventListener('pointerenter', () => {
        if (state.targetingSkill) {
          state.hoveredSquare = sqName;
          updateHoverPreview();
        }
      });

      sqEl.addEventListener('click', () => handleSquareClick(sqName, piece));
      els.board.appendChild(sqEl);
    });
  });

  renderShrineOverlay(rs, isFlipped);
}

function renderShrineOverlay(rs, isFlipped) {
  const shrine = rs.effects?.shrine;
  if (!shrine || !shrine.squares || shrine.squares.length === 0) {
    els.shrineLayer.hidden = true;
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

  els.shrineLayer.style.left = `${minVisC * 12.5}%`;
  els.shrineLayer.style.top = `${minVisR * 12.5}%`;
  els.shrineLayer.style.width = `${(maxVisC - minVisC + 1) * 12.5}%`;
  els.shrineLayer.style.height = `${(maxVisR - minVisR + 1) * 12.5}%`;
  if (!els.shrineLayer.querySelector('img')) {
    const img = document.createElement('img');
    img.src = '/assets/malevolent-shrine.svg';
    img.alt = '';
    els.shrineLayer.appendChild(img);
  }
  els.shrineLayer.hidden = false;
}

function handleSquareClick(sqName, pieceOnSquare) {
  const rs = state.roomState;
  if (!rs || rs.status !== 'playing') return;

  // 1. If Host is aiming an area/beam skill
  if (state.targetingSkill && rs.isHost) {
    const skillChoice = state.targetingSkill;
    state.targetingSkill = null;
    els.targetingBanner.hidden = true;
    updateHoverPreview();

    if (skillChoice === 'gojo_purple_rank') {
      socket.emit('troll:skill', { skill: 'gojo_purple', targetSquare: sqName, axis: 'rank' });
    } else if (skillChoice === 'gojo_purple_file') {
      socket.emit('troll:skill', { skill: 'gojo_purple', targetSquare: sqName, axis: 'file' });
    } else {
      socket.emit('troll:skill', { skill: skillChoice, targetSquare: sqName });
    }
    return;
  }

  // 2. Normal Chess Move handling
  if (rs.turn !== rs.myColor) return;
  if (rs.effects?.zaWarudoMovesLeft > 0 && !rs.isHost) return;

  // If clicking a legal target from selected square
  if (state.selectedSquare) {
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

    // Special ZA WARUDO direct King K.O. check
    if (
      rs.isHost &&
      rs.effects?.zaWarudoMovesLeft > 0 &&
      pieceOnSquare &&
      pieceOnSquare.type === 'k' &&
      pieceOnSquare.color !== rs.myColor
    ) {
      submitMove(state.selectedSquare, sqName);
      return;
    }
  }

  // Select own piece
  if (pieceOnSquare && pieceOnSquare.color === rs.myColor) {
    state.selectedSquare = state.selectedSquare === sqName ? null : sqName;
    renderBoard();
    return;
  }

  // If opponent clicked a Gojo Infinity-protected Rook while a piece was selected
  if (
    state.selectedSquare &&
    rs.effects?.infinityTurns > 0 &&
    !rs.isHost &&
    pieceOnSquare &&
    pieceOnSquare.color === rs.hostColor &&
    pieceOnSquare.type === 'r'
  ) {
    effects.playInfinityBlock(sqName);
  }

  state.selectedSquare = null;
  renderBoard();
}

function submitMove(from, to, promotion = undefined) {
  state.selectedSquare = null;
  socket.emit('game:move', { from, to, promotion }, (res) => {
    if (!res?.ok && res?.error?.includes('Infinity')) {
      effects.playInfinityBlock(to);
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

  // Captured pieces & material advantage (+38 possible!)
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

  // Show invite card only while waiting for opponent
  els.inviteCard.hidden = rs.players.w.connected && rs.players.b.connected;

  // Turn pill
  if (rs.status === 'waiting') {
    els.turnIndicator.textContent = 'Waiting for opponent';
  } else if (rs.status === 'finished') {
    els.turnIndicator.textContent = 'Match Ended';
  } else if (rs.effects?.zaWarudoMovesLeft > 0) {
    els.turnIndicator.textContent = rs.isHost
      ? `ZA WARUDO (${rs.effects.zaWarudoMovesLeft} moves)`
      : 'TIME STOPPED!';
  } else {
    els.turnIndicator.textContent = rs.turn === rs.myColor ? 'Your turn' : "Opponent's turn";
  }

  els.resignBtn.disabled = rs.status !== 'playing';
  els.rematchBtn.hidden = rs.status !== 'finished';

  // Move list pairs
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

function renderTrollControls() {
  const rs = state.roomState;
  if (!rs) return;

  // Strict Stealth Guard: NEVER show secret controls on Guest client!
  const allowSecret = Boolean(rs.isHost && rs.secretTrollEnabled);
  els.secretToggle.hidden = !allowSecret;
  if (!allowSecret) {
    els.trollPanel.hidden = true;
    return;
  }

  els.transformBlock.hidden = Boolean(rs.transformed);
  els.skillsBlock.hidden = !rs.transformed;

  // ZA WARUDO visual inversion + Guest freeze overlay
  const timeStopped = rs.effects?.zaWarudoMovesLeft > 0;
  document.body.classList.toggle('za-warudo-invert', Boolean(timeStopped));
  els.timestopOverlay.hidden = !(timeStopped && !rs.isHost);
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

// === Socket Events ===
socket.on('connect', () => {
  els.connDot.classList.add('ok');
});

socket.on('disconnect', () => {
  els.connDot.classList.remove('ok');
});

socket.on('room:state', (nextState) => {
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
  renderTrollControls();
  checkGameOverModal();
});

socket.on('troll:skill', (payload) => {
  effects.playSkillEffect(payload);
});

socket.on('troll:shrine_slash', (payload) => {
  effects.playShrineSlash(payload.slashed);
});

socket.on('troll:infinity_block', (payload) => {
  effects.playInfinityBlock(payload.square);
});

socket.on('troll:time_resume', () => {
  document.body.classList.remove('za-warudo-invert');
  effects.showCutIn('時は動き出す…', 'TIME HAS BEGUN TO MOVE AGAIN', '#facc15');
});

socket.on('game:rematched', () => {
  document.body.classList.remove('za-warudo-invert');
  state.selectedSquare = null;
  state.targetingSkill = null;
  els.targetingBanner.hidden = true;
  if (els.gameoverDialog.open) els.gameoverDialog.close();
});

// Local smooth 1s clock interpolation
setInterval(() => {
  const rs = state.roomState;
  if (!rs || rs.status !== 'playing') return;
  const active = rs.turn;
  if (rs.effects?.zaWarudoMovesLeft > 0 && active !== rs.hostColor) return;
  rs.players[active].timeMs = Math.max(0, rs.players[active].timeMs - 1000);
  updateClocksDom();
}, 1000);

// === UI Event Wiring ===
els.stealthTrigger.addEventListener('click', () => {
  els.secretHostOption.hidden = !els.secretHostOption.hidden;
});

els.createBtn.addEventListener('click', () => {
  clearLobbyError();
  const name = els.nameInput.value.trim() || 'Player1';
  const secretTrollEnabled = els.secretHostCheckbox.checked;
  socket.emit('room:create', { name, secretTrollEnabled }, (res) => {
    if (!res?.ok) {
      return showLobbyError(res?.error || 'Could not create room.');
    }
    storeHostToken(res.roomId, res.hostToken);
    state.roomState = res.state;
    enterGameView(res.roomId);
    renderPlayerBars();
    renderBoard();
    renderSidebar();
    renderTrollControls();
  });
});

function joinRoom(roomId) {
  clearLobbyError();
  const cleanId = (roomId || '').trim().toUpperCase();
  if (!cleanId) return showLobbyError('Please enter a room code.');
  const name = els.nameInput.value.trim() || `Guest_${Math.floor(100 + Math.random() * 900)}`;
  const hostToken = getStoredHostToken(cleanId);

  socket.emit('room:join', { roomId: cleanId, name, hostToken }, (res) => {
    if (!res?.ok) {
      return showLobbyError(res?.error || 'Could not join room.');
    }
    state.roomState = res.state;
    enterGameView(res.roomId);
    renderPlayerBars();
    renderBoard();
    renderSidebar();
    renderTrollControls();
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

// Pawn Promotion Dialog buttons
els.promoDialog.querySelectorAll('.promo-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const piece = btn.dataset.piece;
    const pending = state.pendingPromotion;
    state.pendingPromotion = null;
    els.promoDialog.close();
    if (pending) submitMove(pending.from, pending.to, piece);
  });
});

// Secret Host Panel Toggle
function toggleSecretPanel() {
  if (!state.roomState?.isHost || !state.roomState?.secretTrollEnabled) return;
  els.trollPanel.hidden = !els.trollPanel.hidden;
}

els.secretToggle.addEventListener('click', toggleSecretPanel);
els.closeTrollPanel.addEventListener('click', () => {
  els.trollPanel.hidden = true;
});

window.addEventListener('keydown', (e) => {
  if (e.key === '`' && document.activeElement?.tagName !== 'INPUT') {
    toggleSecretPanel();
  }
});

els.btnTransform.addEventListener('click', () => {
  socket.emit('troll:transform', {}, (res) => {
    if (!res?.ok && res?.error) {
      els.targetingBanner.hidden = false;
      els.targetingText.textContent = res.error;
      setTimeout(() => { els.targetingBanner.hidden = true; }, 2200);
    }
  });
});

els.btnResetCd.addEventListener('click', () => {
  socket.emit('troll:reset_cooldowns');
  document.querySelectorAll('.skill-btn').forEach((b) => { b.disabled = false; });
});

els.cancelTargetBtn.addEventListener('click', () => {
  state.targetingSkill = null;
  els.targetingBanner.hidden = true;
  updateHoverPreview();
});

document.querySelectorAll('.skill-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const skill = btn.dataset.skill;
    if (skill === 'gojo_infinity' || skill === 'dio_zawarudo') {
      socket.emit('troll:skill', { skill });
      return;
    }

    const labels = {
      gojo_purple_rank: 'Chọn 1 ô trên hàng ngang để bắn Tử Thức!',
      gojo_purple_file: 'Chọn 1 ô trên cột dọc để bắn Tử Thức!',
      dio_roadroller: 'Chọn vùng 2x2 để thả Xe Lu ROADA ROLLA DA!',
      sukuna_shrine: 'Chọn vùng 4x4 để mở Lãnh Địa Phục Ma!',
      saitama_flip: 'Chọn vùng 4x4 để Lật Bàn Serious Table Flip!'
    };

    state.targetingSkill = skill;
    els.targetingText.textContent = labels[skill] || 'Click board square...';
    els.targetingBanner.hidden = false;
  });
});

// Boot: check ?room=XXXX in URL
(function boot() {
  const urlRoom = getUrlRoomId();
  if (!urlRoom) return;

  const hostToken = getStoredHostToken(urlRoom);
  if (hostToken) {
    // Rejoin seamlessly as Host
    socket.emit('room:join', { roomId: urlRoom, hostToken }, (res) => {
      if (res?.ok) {
        state.roomState = res.state;
        enterGameView(res.roomId);
        renderPlayerBars();
        renderBoard();
        renderSidebar();
        renderTrollControls();
      }
    });
  } else {
    // Clean Chess.com Guest Invite screen — zero troll hints
    els.createActions.hidden = true;
    els.directJoinActions.hidden = false;
    els.lobbyTitle.textContent = `Join Match #${urlRoom}`;
    els.lobbySubtitle.textContent = 'You were invited to a 5-minute Blitz chess match.';
    els.stealthTrigger.hidden = true;
  }
})();
