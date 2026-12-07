import { Chess } from '/vendor/chess.js';
import { EffectsEngine } from '/effects.js';

const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const CAPTURE_GLYPHS = {
  w: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' }
};

const ROLE_NAMES_VI = {
  p: 'Quân Tốt',
  n: 'Quân Mã',
  b: 'Quân Tượng',
  r: 'Quân Xe',
  q: 'Quân Hậu'
};

const CHAR_META = {
  // Anime Mode
  gojo: { key: 'gojo', mode: 'anime', name: 'Gojo Satoru', passiveVi: 'Bước chéo 1 ô', asset: '/assets/anime/gojo.webp' },
  dio: { key: 'dio', mode: 'anime', name: 'DIO Brando', passiveVi: 'Lướt thẳng 1 ô', asset: '/assets/anime/dio.webp' },
  sukuna: { key: 'sukuna', mode: 'anime', name: 'Ryomen Sukuna', passiveVi: 'Bước thẳng 1 ô', asset: '/assets/anime/sukuna.webp' },
  saitama: { key: 'saitama', mode: 'anime', name: 'Saitama', passiveVi: 'Bước 4 hướng 1 ô', asset: '/assets/anime/saitama.webp' },
  madara: { key: 'madara', mode: 'anime', name: 'Uchiha Madara', passiveVi: 'Bước thẳng 1 ô', asset: '/assets/anime/madara.webp' },
  luffy: { key: 'luffy', mode: 'anime', name: 'Luffy Gear 5', passiveVi: 'Nhảy thẳng 1 ô', asset: '/assets/anime/luffy.webp' },
  goku: { key: 'goku', mode: 'anime', name: 'Son Goku', passiveVi: 'Bước chéo 1 ô', asset: '/assets/anime/goku.webp' },
  jinwoo: { key: 'jinwoo', mode: 'anime', name: 'Sung Jin-Woo', passiveVi: 'Bước chéo 1 ô', asset: '/assets/anime/jinwoo.webp' },
  // Novel Mode (Truyện Gốc)
  thanhhoang: { key: 'thanhhoang', mode: 'novel', name: 'Trần Thanh Hoàng', passiveVi: 'Đôi Cánh Áo Măng Tô (+1 chéo)', asset: '/assets/novel/thanhhoang.svg' },
  helena: { key: 'helena', mode: 'novel', name: 'Helena', passiveVi: 'Bước Chân Tinh Linh (+1 chéo)', asset: '/assets/novel/helena.svg' },
  vincent: { key: 'vincent', mode: 'novel', name: 'Vincent Ethans', passiveVi: 'Đôi Cánh Băng Long (+1 thẳng)', asset: '/assets/novel/vincent.svg' },
  aerion: { key: 'aerion', mode: 'novel', name: 'Aerion Valoris', passiveVi: 'Lôi Điện Động Năng (+1 thẳng)', asset: '/assets/novel/aerion.svg' },
  mohini: { key: 'mohini', mode: 'novel', name: 'Mohini Agatha', passiveVi: 'Cảm Ứng Địa Mạch (+1 thẳng)', asset: '/assets/novel/mohini.svg' },
  white: { key: 'white', mode: 'novel', name: 'White Angel', passiveVi: 'Bước Nhảy Không Gian (+1 chéo)', asset: '/assets/novel/white.svg' },
  lyan: { key: 'lyan', mode: 'novel', name: 'Lyan Ethans', passiveVi: 'Hồn Thể Lục Bích (+1 thẳng)', asset: '/assets/novel/lyan.svg' },
  dangton: { key: 'dangton', mode: 'novel', name: 'Đăng Tôn', passiveVi: 'Bộ Pháp Ninja (+1 chéo)', asset: '/assets/novel/dangton.svg' }
};

const CHAR_SKILLS = {
  gojo: [
    { key: 'gojo_infinity', label: '🛡️ Vô Hạ Hạn', instant: true, desc: 'Miễn nhiễm 3 lượt' },
    { key: 'gojo_purple', label: '🟣 Tử Thức', instant: false, desc: 'Bắn thẳng 4 hướng từ Gojo' },
    { key: 'gojo_void', label: '🌌 Vô Lượng Không Xứ', instant: true, desc: 'Lãnh địa 3x3 choáng theo Gojo' }
  ],
  dio: [
    { key: 'dio_zawarudo', label: '⏱ ZA WARUDO!', instant: true, desc: 'Ngừng thời gian (2 hành động)' },
    { key: 'dio_knives', label: '🔪 Phi Dao', instant: false, desc: 'Bắn 1 địch trong tầm 3 ô' },
    { key: 'dio_roadroller', label: '🚧 Xe Lu 2x2', instant: false, desc: 'Nhảy đè 2x2 trong tầm 3 ô' }
  ],
  sukuna: [
    { key: 'sukuna_shrine', label: '⛩️ Phục Ma 3x3', instant: true, desc: 'Lãnh địa chém theo Sukuna' },
    { key: 'sukuna_dismantle', label: '⚔️ Trảm / Bát', instant: false, desc: 'Chém xuyên đường chéo (2 địch)' },
    { key: 'sukuna_fuga', label: '🔥 Hỏa Tiễn Khai', instant: false, desc: 'Nổ + (hoặc 3x3 nếu có Lãnh Địa)' }
  ],
  saitama: [
    { key: 'saitama_serious_punch', label: '👊 Đấm Nghiêm Túc', instant: false, desc: 'Sóng xung kích 3 ô thẳng' },
    { key: 'saitama_flip', label: '💥 Lật Bàn 3x3', instant: false, desc: 'Lật mảng 3x3 tầm <= 2 ô' }
  ],
  madara: [
    { key: 'madara_fireball', label: '🔥 Hào Hỏa Diệt Khước', instant: false, desc: 'Bức tường lửa 2x3 trước mặt' },
    { key: 'madara_meteor', label: '☄️ Thiên Thạch 3x3', instant: false, desc: 'Gọi thiên thạch tầm 4 ô' }
  ],
  luffy: [
    { key: 'luffy_lightning', label: '⚡ Thần Sấm (Choáng)', instant: false, desc: 'Diệt 1 địch + choáng 2 địch cạnh' },
    { key: 'luffy_bajrang', label: '🥊 Bajrang Gun', instant: false, desc: 'Nghiền & đẩy lùi 3x3 tầm 3 ô' }
  ],
  goku: [
    { key: 'goku_teleport', label: '⚡ Dịch Chuyển', instant: false, desc: 'Biến tới ô trống <= 5 ô + đánh cạnh' },
    { key: 'goku_kamehameha', label: '🌊 Kamehameha', instant: false, desc: 'Chưởng 8 hướng xuyên bàn cờ' }
  ],
  jinwoo: [
    { key: 'jinwoo_mutilate', label: '🗡️ Đoạt Mệnh', instant: false, desc: 'Ám sát địch trong tầm 2 ô' },
    { key: 'jinwoo_arise', label: '👁️ ARISE!', instant: true, desc: 'Triệu hồi tối đa 2 Quân Bóng Tối' }
  ],
  thanhhoang: [
    { key: 'thanhhoang_push', label: '💥 Xung Kích "Đẩy"', instant: false, desc: 'Đẩy lùi địch vùng 3x3, ép tường là vỡ' },
    { key: 'thanhhoang_antimagic', label: '🔮 Pháp Cụ Nhiễu Loạn', instant: true, desc: 'Cấm chiêu 3x3 theo cậu + Giáp Phi Newton' },
    { key: 'thanhhoang_vengan', label: '🐍 Triệu Hồi Vengan', instant: false, desc: 'Quét hàng 3 ô & triệu hồi Mã Vengan' }
  ],
  helena: [
    { key: 'helena_phantom', label: '👻 Trạng Thái Hư Ảnh', instant: true, desc: 'Miễn nhiễm đòn & chiêu trong 3 lượt' },
    { key: 'helena_lightbeam', label: '✨ Bạo Quang – Xuyên Phá', instant: false, desc: 'Bắn tia 8 hướng diệt 2 địch & giải choáng' },
    { key: 'helena_bingan', label: '🌺 Vườn Hoa Bỉ Ngạn', instant: true, desc: 'Lãnh địa 3x3 choáng địch theo Helena' }
  ],
  vincent: [
    { key: 'vincent_icesword', label: '❄️ Băng Kiếm Tâm Chiến Ý', instant: false, desc: 'Lướt chém tầm 2 + đóng băng 1 địch cạnh' },
    { key: 'vincent_glacier', label: '🐉 Đại Băng Long Glacier', instant: false, desc: 'Đập 2x2 diệt <=2 địch & đóng băng' },
    { key: 'vincent_iceage', label: '🌨️ Kỷ Nguyên Băng Hà', instant: false, desc: 'Diệt tâm 3x3 + đóng băng 2 lượt xung quanh' }
  ],
  aerion: [
    { key: 'aerion_thunder', label: '⚡ Tia Sấm Phẫn Nộ', instant: false, desc: 'Diệt 1 địch tầm 4 + tê liệt 2 địch cạnh' },
    { key: 'aerion_salamander', label: '🔥 Salamander Nguyên Thủy', instant: false, desc: 'Bức tường lửa 2x3 thiêu rụi trước mặt' },
    { key: 'aerion_plasma', label: '☀️ Vụ Nổ Plasma', instant: false, desc: 'Nổ chữ thập + tầm 4 ô' }
  ],
  mohini: [
    { key: 'mohini_tachdia', label: '🕳️ Tách Địa', instant: false, desc: 'Sụt hố 2x2 diệt Tốt & trói quân lớn 2 lượt' },
    { key: 'mohini_dome', label: '🪨 Mai Rùa Địa Mạch', instant: true, desc: 'Vòm bảo hộ cho Mohini & đồng minh cạnh' },
    { key: 'mohini_skyfortress', label: '🏰 Pháo Đài Thiên Không', instant: false, desc: 'Oanh kích tầm 5 ô + đẩy dạt xung quanh' }
  ],
  white: [
    { key: 'white_mirrorspace', label: '🪞 Không Gian Gương', instant: true, desc: 'Khiên gương 2 lượt + triệu hồi Phân Thân Tượng' },
    { key: 'white_gravityflip', label: '🌀 Đảo Chiều Không Gian', instant: false, desc: 'Trượt địch 3x3 theo trọng lực, đập tường vỡ' },
    { key: 'white_spatialslash', label: '⚔️ Trảm Vết Nứt', instant: false, desc: 'Dịch chuyển tầm 5 chém XUYÊN KHIÊN' }
  ],
  lyan: [
    { key: 'lyan_pierce', label: '💎 Bích Ngọc – Xuyên Thấu', instant: false, desc: 'Đâm chéo diệt tối đa 2 quân địch' },
    { key: 'lyan_seal', label: '⛓️ Bàn Tay Ngọc Phong Hồn', instant: false, desc: 'Trói + Cấm chiêu chữ thập + trong 2 lượt' },
    { key: 'lyan_maxpower', label: '❇️ Phát Lực Tối Đa!', instant: false, desc: 'Bùng nổ gai lục bích 3x3 tầm <= 2 ô' }
  ],
  dangton: [
    { key: 'dangton_blink', label: '🐦‍⬛ Dịch Chuyển Tức Thời', instant: false, desc: 'Biến <= 5 ô & kéo theo 1 đồng minh cạnh' },
    { key: 'dangton_hookshot', label: '🔫 Đạn Đặc Chế', instant: false, desc: 'Bắn hạ 1 quân địch tầm <= 4 ô' },
    { key: 'dangton_crows', label: '🌑 Đàn Quạ Đen', instant: false, desc: 'Choáng & Cấm chiêu <=3 địch vùng 3x3' }
  ]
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
  animeUnlocked: false,
  selectedMode: 'novel',
  selectedSquare: null,
  pendingPromotion: null,
  targeting: null,
  hoveredSquare: null,
  actionToast: null,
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
  lobbyModePicker: document.getElementById('lobby-mode-picker'),
  createActions: document.getElementById('create-mode-actions'),
  directJoinActions: document.getElementById('direct-join-actions'),
  createBtn: document.getElementById('create-room-btn'),
  joinCodeInput: document.getElementById('join-code-input'),
  joinCodeBtn: document.getElementById('join-code-btn'),
  directJoinBtn: document.getElementById('direct-join-btn'),
  backHomeBtn: document.getElementById('back-home-btn'),
  lobbyError: document.getElementById('lobby-error'),

  board: document.getElementById('chessboard'),
  domainsLayer: document.getElementById('domains-layer'),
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

['pointerdown', 'touchstart', 'click'].forEach((evtName) => {
  document.addEventListener(evtName, () => effects.unlockAllAudio(), { once: true, passive: true });
});

function getUrlRoomId() {
  return (new URLSearchParams(window.location.search).get('room') || '').trim().toUpperCase();
}

function getStoredHostToken(roomId) {
  try { return sessionStorage.getItem(`chesslive_host_${roomId}`) || null; } catch { return null; }
}

function storeHostToken(roomId, token) {
  try { sessionStorage.setItem(`chesslive_host_${roomId}`, token); } catch { /* ignore */ }
}

function formatClock(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}`;
}

function showLobbyError(msg) {
  els.lobbyError.textContent = msg;
  els.lobbyError.hidden = false;
}

function clearLobbyError() {
  els.lobbyError.hidden = true;
}

function showActionToast(msg) {
  state.actionToast = msg;
  renderActionBar();
  clearTimeout(showActionToast._t);
  showActionToast._t = setTimeout(() => {
    state.actionToast = null;
    renderActionBar();
  }, 2600);
}

function enterGameView(roomId) {
  state.roomId = roomId;
  els.lobbyView.hidden = true;
  els.gameView.hidden = false;
  els.roomBadge.hidden = false;
  els.roomBadge.textContent = `Room: ${roomId}`;
  els.inviteLinkInput.value = `${window.location.origin}/?room=${roomId}`;
  window.history.replaceState({}, '', `/?room=${roomId}`);
}

function squareToRC(sq) {
  return { r: 8 - Number(sq[1]), c: FILES.indexOf(sq[0]) };
}

function rcToSquare(r, c) {
  if (r < 0 || r > 7 || c < 0 || c > 7) return null;
  return `${FILES[c]}${8 - r}`;
}

function chebyshevDist(sqA, sqB) {
  const a = squareToRC(sqA);
  const b = squareToRC(sqB);
  return Math.max(Math.abs(a.r - b.r), Math.abs(a.c - b.c));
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

// === SPATIAL RANGE & TARGET PREVIEW HELPERS ===
function buildRayClient(sourceSq, targetSq, mode = 'ortho', maxSteps = 7) {
  const s = squareToRC(sourceSq);
  const t = squareToRC(targetSq);
  const drRaw = t.r - s.r;
  const dcRaw = t.c - s.c;
  if (drRaw === 0 && dcRaw === 0) return [];

  let dr = 0, dc = 0;
  if (mode === 'diag') {
    if (Math.abs(drRaw) !== Math.abs(dcRaw)) return [];
    dr = Math.sign(drRaw);
    dc = Math.sign(dcRaw);
  } else if (mode === 'any8') {
    if (drRaw !== 0 && dcRaw !== 0 && Math.abs(drRaw) !== Math.abs(dcRaw)) {
      const absR = Math.abs(drRaw), absC = Math.abs(dcRaw);
      if (Math.abs(absR - absC) <= 1) { dr = Math.sign(drRaw); dc = Math.sign(dcRaw); }
      else if (absR > absC) dr = Math.sign(drRaw);
      else dc = Math.sign(dcRaw);
    } else {
      dr = Math.sign(drRaw);
      dc = Math.sign(dcRaw);
    }
  } else {
    if (drRaw !== 0 && dcRaw !== 0) {
      if (Math.abs(drRaw) >= Math.abs(dcRaw)) dr = Math.sign(drRaw);
      else dc = Math.sign(dcRaw);
    } else {
      dr = Math.sign(drRaw);
      dc = Math.sign(dcRaw);
    }
  }

  const ray = [];
  for (let step = 1; step <= maxSteps; step++) {
    const sq = rcToSquare(s.r + dr * step, s.c + dc * step);
    if (!sq) break;
    ray.push(sq);
  }
  return ray;
}

function computeValidRangeSquares(targeting) {
  if (!targeting) return new Set();
  const { skill, sourceSquare } = targeting;
  const s = squareToRC(sourceSquare);
  const out = new Set();

  if (skill === 'gojo_purple') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      for (let step = 1; step <= 7; step++) {
        const sq = rcToSquare(s.r + dr * step, s.c + dc * step);
        if (!sq) break;
        out.add(sq);
      }
    }
    return out;
  }

  if (skill === 'sukuna_dismantle' || skill === 'lyan_pierce') {
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      for (let step = 1; step <= 7; step++) {
        const sq = rcToSquare(s.r + dr * step, s.c + dc * step);
        if (!sq) break;
        out.add(sq);
      }
    }
    return out;
  }

  if (skill === 'goku_kamehameha' || skill === 'helena_lightbeam') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      for (let step = 1; step <= 7; step++) {
        const sq = rcToSquare(s.r + dr * step, s.c + dc * step);
        if (!sq) break;
        out.add(sq);
      }
    }
    return out;
  }

  if (skill === 'saitama_serious_punch') {
    for (const [dr, dc] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) {
      for (let step = 1; step <= 3; step++) {
        const sq = rcToSquare(s.r + dr * step, s.c + dc * step);
        if (!sq) break;
        out.add(sq);
      }
    }
    return out;
  }

  const maxRange =
    (skill === 'goku_teleport' || skill === 'mohini_skyfortress' || skill === 'white_spatialslash' || skill === 'dangton_blink') ? 5
      : (skill === 'sukuna_fuga' || skill === 'madara_meteor' || skill === 'luffy_lightning' || skill === 'aerion_thunder' || skill === 'aerion_plasma' || skill === 'dangton_hookshot' || skill === 'dangton_crows') ? 4
        : (skill === 'saitama_flip' || skill === 'jinwoo_mutilate' || skill === 'thanhhoang_push' || skill === 'vincent_icesword' || skill === 'lyan_maxpower') ? 2
          : 3;

  const casterPiece = getPieceOnClientBoard(sourceSquare);
  const enemyTargetOnly = new Set([
    'dio_knives', 'luffy_lightning', 'jinwoo_mutilate',
    'vincent_icesword', 'aerion_thunder', 'white_spatialslash', 'dangton_hookshot'
  ]);
  const dashEnemySkills = new Set(['jinwoo_mutilate', 'vincent_icesword', 'white_spatialslash']);
  const emptyTargetOnly = new Set(['goku_teleport', 'dangton_blink']);

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const sq = rcToSquare(r, c);
      if (!sq || sq === sourceSquare || chebyshevDist(sourceSquare, sq) > maxRange) continue;

      const p = getPieceOnClientBoard(sq);
      if (enemyTargetOnly.has(skill)) {
        if (p && p.color !== state.roomState?.myColor && p.type !== 'k') {
          if (!(dashEnemySkills.has(skill) && casterPiece?.type === 'p' && (r === 0 || r === 7))) {
            out.add(sq);
          }
        }
      } else if (emptyTargetOnly.has(skill)) {
        if (!p && !(casterPiece?.type === 'p' && (r === 0 || r === 7))) out.add(sq);
      } else {
        out.add(sq);
      }
    }
  }
  return out;
}

function computePreviewSquares(targeting, anchorSq) {
  if (!targeting || !anchorSq) return [];
  const { skill, sourceSquare } = targeting;
  const { r, c } = squareToRC(anchorSq);

  if (skill === 'gojo_purple') return buildRayClient(sourceSquare, anchorSq, 'ortho', 7);
  if (skill === 'sukuna_dismantle' || skill === 'lyan_pierce') return buildRayClient(sourceSquare, anchorSq, 'diag', 7);
  if (skill === 'goku_kamehameha' || skill === 'helena_lightbeam') return buildRayClient(sourceSquare, anchorSq, 'any8', 7);
  if (skill === 'saitama_serious_punch') return buildRayClient(sourceSquare, anchorSq, 'ortho', 3);
  if (
    skill === 'dio_knives' || skill === 'luffy_lightning' || skill === 'jinwoo_mutilate' || skill === 'goku_teleport' ||
    skill === 'vincent_icesword' || skill === 'aerion_thunder' || skill === 'white_spatialslash' ||
    skill === 'dangton_blink' || skill === 'dangton_hookshot'
  ) {
    return [anchorSq];
  }

  if (skill === 'madara_fireball' || skill === 'aerion_salamander') {
    const s = squareToRC(sourceSquare);
    const drRaw = r - s.r, dcRaw = c - s.c;
    if (drRaw === 0 && dcRaw === 0) return [];
    let dr = 0, dc = 0;
    if (Math.abs(drRaw) >= Math.abs(dcRaw)) dr = Math.sign(drRaw);
    else dc = Math.sign(dcRaw);
    const out = [];
    for (let d = 1; d <= 2; d++) {
      for (let lat = -1; lat <= 1; lat++) {
        const sq = rcToSquare(dr !== 0 ? s.r + dr * d : s.r + lat, dc !== 0 ? s.c + dc * d : s.c + lat);
        if (sq) out.push(sq);
      }
    }
    return out;
  }

  if (skill === 'thanhhoang_vengan') {
    const s = squareToRC(sourceSquare);
    const perpDirs = Math.abs(r - s.r) >= Math.abs(c - s.c)
      ? [[0, -1], [0, 0], [0, 1]]
      : [[-1, 0], [0, 0], [1, 0]];
    return perpDirs.map(([dr, dc]) => rcToSquare(r + dr, c + dc)).filter(Boolean);
  }

  if (skill === 'dio_roadroller' || skill === 'vincent_glacier' || skill === 'mohini_tachdia') {
    const cr = Math.min(Math.max(r, 0), 6), cc = Math.min(Math.max(c, 0), 6);
    const out = [];
    for (let dr = 0; dr < 2; dr++) for (let dc = 0; dc < 2; dc++) out.push(rcToSquare(cr + dr, cc + dc));
    return out;
  }

  if (skill === 'aerion_plasma' || skill === 'lyan_seal') {
    return [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].map(([dr, dc]) => rcToSquare(r + dr, c + dc)).filter(Boolean);
  }

  if (skill === 'sukuna_fuga') {
    const awk = state.roomState?.awakenedSquares?.[sourceSquare];
    const hasShrine = (state.roomState?.effects?.domains || []).some((d) => d.casterId === awk?.id && d.type === 'shrine');
    if (hasShrine) {
      const out = [];
      for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
        const sq = rcToSquare(r + dr, c + dc);
        if (sq) out.push(sq);
      }
      return out;
    }
    return [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].map(([dr, dc]) => rcToSquare(r + dr, c + dc)).filter(Boolean);
  }

  if (
    skill === 'luffy_bajrang' || skill === 'thanhhoang_push' || skill === 'vincent_iceage' ||
    skill === 'mohini_skyfortress' || skill === 'white_gravityflip' || skill === 'dangton_crows'
  ) {
    const out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const sq = rcToSquare(r + dr, c + dc);
      if (sq) out.push(sq);
    }
    return out;
  }

  if (skill === 'saitama_flip' || skill === 'madara_meteor' || skill === 'lyan_maxpower') {
    const cr = Math.min(Math.max(r, 1), 6), cc = Math.min(Math.max(c, 1), 6);
    const out = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) out.push(rcToSquare(cr + dr, cc + dc));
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

// === RANDOM AWAKENING & SKILL DISPATCH ===
function requestAwakenPiece(square) {
  effects.unlockAllAudio();
  socket.emit('troll:awaken_piece', { square }, (res) => {
    if (res?.ok) {
      state.selectedSquare = square;
      renderBoard();
      renderActionBar();
    } else if (res?.error) {
      showActionToast(res.error);
    }
  });
}

function dispatchSkill(skillKey, sourceSquare, targetSquare = undefined) {
  effects.unlockAllAudio();
  socket.emit('troll:skill', { skill: skillKey, sourceSquare, targetSquare }, (res) => {
    if (!res?.ok && res?.error) showActionToast(res.error);
  });
}

function startSkillFromPiece(sourceSquare, skillDef) {
  effects.unlockAllAudio();
  if (skillDef.instant) {
    dispatchSkill(skillDef.key, sourceSquare);
    return;
  }
  state.targeting = { skill: skillDef.key, sourceSquare };
  state.hoveredSquare = null;
  renderBoard();
  renderActionBar();
}

function renderModeSwitchHtml(rs) {
  const mode = rs.rosterMode === 'anime' ? 'anime' : 'novel';
  const locked = Object.keys(rs.awakenedSquares || {}).length > 0;
  const lockCls = locked ? 'locked' : '';
  return `
    <div class="action-mode-switch" role="group" aria-label="Roster Mode">
      <button type="button" class="btn-mode-pill ${mode === 'novel' ? 'active' : ''} ${lockCls}" data-switch-mode="novel">📖 Truyện Gốc</button>
      <button type="button" class="btn-mode-pill ${mode === 'anime' ? 'active' : ''} ${lockCls}" data-switch-mode="anime">⚡ Anime</button>
    </div>
  `;
}

function wireModeSwitch() {
  els.actionBar.querySelectorAll('[data-switch-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.switchMode;
      if (!nextMode || nextMode === (state.roomState?.rosterMode || 'novel')) return;
      socket.emit('troll:set_mode', { rosterMode: nextMode }, (res) => {
        if (!res?.ok && res?.error) showActionToast(res.error);
      });
    });
  });
}

function renderActionBar() {
  const rs = state.roomState;
  if (!rs || rs.status !== 'playing' || !state.animeUnlocked) {
    els.actionBar.hidden = true;
    els.actionBar.innerHTML = '';
    return;
  }

  const toastHtml = state.actionToast ? `<div class="action-error-toast">⚠️ ${state.actionToast}</div>` : '';
  const isMyTurn = rs.turn === rs.myColor;
  const mode = rs.rosterMode === 'anime' ? 'anime' : 'novel';
  const isNovel = mode === 'novel';

  if (state.targeting) {
    els.actionBar.hidden = false;
    const prompts = {
      gojo_purple: 'Chọn hướng thẳng (ô xanh) từ Gojo để bắn Tử Thức!',
      dio_knives: 'Chọn quân địch sáng xanh (tầm 3 ô) để phóng Phi Dao!',
      dio_roadroller: 'Chọn ô sáng xanh (tầm 3 ô) để DIO nhảy thả Xe Lu 2x2!',
      sukuna_dismantle: 'Chọn đường chéo sáng xanh từ Sukuna để tung Trảm / Bát!',
      sukuna_fuga: 'Chọn ô sáng xanh (tầm 4 ô) để bắn Hỏa Tiễn Khai!',
      saitama_serious_punch: 'Chọn hướng thẳng (tầm 3 ô) để tung Đấm Nghiêm Túc!',
      saitama_flip: 'Chọn ô sáng xanh gần Saitama (tầm <= 2 ô) để Lật Bàn 3x3!',
      madara_fireball: 'Chọn hướng (tầm 3 ô) để thổi Hào Hỏa Diệt Khước 2x3!',
      madara_meteor: 'Chọn tâm rơi Thiên Thạch 3x3 (tầm 4 ô)!',
      luffy_lightning: 'Chọn quân địch sáng xanh (tầm 4 ô) để giáng Thần Sấm!',
      luffy_bajrang: 'Chọn tâm đấm Bajrang Gun 3x3 (tầm 3 ô)!',
      goku_teleport: 'Chọn ô trống sáng xanh (tầm 5 ô) để Dịch Chuyển & đánh cạnh!',
      goku_kamehameha: 'Chọn 1 trong 8 hướng sáng xanh để bắn Kamehameha!',
      jinwoo_mutilate: 'Chọn quân địch sáng xanh (tầm 2 ô) để Ám Sát!',
      thanhhoang_push: 'Chọn tâm đẩy lùi 3x3 (tầm <= 2 ô) quanh Thanh Hoàng!',
      thanhhoang_vengan: 'Chọn ô (tầm <= 3 ô) để Vengan quét hàng 3 ô & triệu hồi!',
      helena_lightbeam: 'Chọn 1 trong 8 hướng để bắn Bạo Quang – Xuyên Phá!',
      vincent_icesword: 'Chọn quân địch (tầm <= 2 ô) để lướt chém Băng Kiếm!',
      vincent_glacier: 'Chọn ô (tầm <= 3 ô) để Đại Băng Long Glacier đập 2x2!',
      vincent_iceage: 'Chọn tâm 3x3 (tầm <= 3 ô) để giáng Kỷ Nguyên Băng Hà!',
      aerion_thunder: 'Chọn quân địch (tầm <= 4 ô) để giáng Tia Sấm Phẫn Nộ!',
      aerion_salamander: 'Chọn hướng (tầm <= 3 ô) để Salamander phun lửa 2x3!',
      aerion_plasma: 'Chọn tâm chữ thập + (tầm <= 4 ô) để kích nổ Plasma!',
      mohini_tachdia: 'Chọn ô (tầm <= 3 ô) để đặt bẫy sụt hố Tách Địa 2x2!',
      mohini_skyfortress: 'Chọn tâm oanh kích (tầm <= 5 ô) cho Pháo Đài Thiên Không!',
      white_gravityflip: 'Chọn tâm vùng 3x3 (tầm <= 3 ô) để Đảo Chiều Trọng Lực!',
      white_spatialslash: 'Chọn quân địch (tầm <= 5 ô) để chém Xuyên Khiên!',
      lyan_pierce: 'Chọn đường chéo từ Lyan để bắn Bích Ngọc Xuyên Thấu!',
      lyan_seal: 'Chọn tâm chữ thập + (tầm <= 3 ô) để Bàn Tay Ngọc Phong Hồn!',
      lyan_maxpower: 'Chọn tâm 3x3 (tầm <= 2 ô) để Bích Ngọc Phát Lực Tối Đa!',
      dangton_blink: 'Chọn ô trống (tầm <= 5 ô) để Dịch Chuyển & kéo theo đồng minh cạnh!',
      dangton_hookshot: 'Chọn quân địch (tầm <= 4 ô) để bắn Đạn Đặc Chế!',
      dangton_crows: 'Chọn tâm 3x3 (tầm <= 4 ô) để thả Đàn Quạ Đen!'
    };

    els.actionBar.innerHTML = `
      ${toastHtml}
      <span class="action-hint-text">🎯 ${prompts[state.targeting.skill] || 'Chọn mục tiêu trên bàn cờ...'} (Tính 1 nước đi)</span>
      <div class="action-bar-buttons">
        <button type="button" class="btn-action-cancel" data-cancel-target="1">✕ Hủy</button>
      </div>
    `;
    els.actionBar.querySelector('[data-cancel-target]')?.addEventListener('click', () => {
      state.targeting = null;
      renderBoard();
      renderActionBar();
    });
    return;
  }

  const sq = state.selectedSquare;
  const piece = sq ? getPieceOnClientBoard(sq) : null;
  if (!sq || !piece || piece.color !== rs.myColor) {
    els.actionBar.hidden = false;
    const idleHint = isNovel
      ? '📖 Chế độ Truyện Gốc — Chạm bất kỳ quân cờ nào (trừ Vua) để Thức Tỉnh 8 Nhân Vật Chủ Chốt!'
      : '⚡ Chế độ Anime — Chạm bất kỳ quân cờ nào (trừ Vua) để Random Thức Tỉnh 8 Huyền Thoại!';
    els.actionBar.innerHTML = `
      ${toastHtml}
      <span class="action-hint-text">${idleHint}</span>
      ${renderModeSwitchHtml(rs)}
    `;
    wireModeSwitch();
    return;
  }

  const awk = rs.awakenedSquares?.[sq];
  const isStunned = Boolean(rs.effects?.stunnedSquares?.[sq]);
  const isSilenced = Boolean(rs.effects?.silencedSquares?.[sq]);

  if (awk && awk.color === rs.myColor) {
    const meta = CHAR_META[awk.charKey];
    const skills = CHAR_SKILLS[awk.charKey] || [];
    const buttonsHtml = skills.map((sk) => {
      const cd = awk.cooldowns?.[sk.key] || 0;
      const disabled = !isMyTurn || isStunned || isSilenced || cd > 0;
      const cdBadge = cd > 0 ? ` (⏳ ${cd}L)` : '';
      return `<button type="button" class="btn-action-skill" data-cast="${sk.key}" ${disabled ? 'disabled' : ''} title="${sk.desc}">
        ${sk.label}${cdBadge}
      </button>`;
    }).join('');

    const statusLine = isStunned
      ? '⚡ Đang bị choáng — không thể hành động lượt này!'
      : isSilenced
        ? '🔮 Đang bị nhiễu loạn / phong ấn ma lực — không thể dùng chiêu!'
        : !isMyTurn
          ? `Nội tại: ${meta.passiveVi} • Đợi đến lượt bạn`
          : `Nội tại: ${meta.passiveVi} • Chiêu = 1 nước đi`;

    els.actionBar.hidden = false;
    els.actionBar.innerHTML = `
      ${toastHtml}
      <div class="action-bar-char">
        <img src="${meta.asset}" alt="${meta.name}">
        <div class="action-bar-char-info">
          <strong>${meta.name} (${sq.toUpperCase()})</strong>
          <span>${statusLine}</span>
        </div>
      </div>
      <div class="action-bar-buttons">${buttonsHtml}</div>
    `;

    els.actionBar.querySelectorAll('[data-cast]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const def = skills.find((s) => s.key === btn.dataset.cast);
        if (def) startSkillFromPiece(sq, def);
      });
    });
    return;
  }

  if (piece.type !== 'k') {
    const roleLabel = ROLE_NAMES_VI[piece.type] || 'Quân Cờ';
    const poolLabel = isNovel ? '1 trong 8 Nhân Vật Truyện Gốc!' : '1 trong 8 Huyền Thoại Anime!';
    const awakenDisabled = !isMyTurn || isStunned || isSilenced;
    const awakenLabel = isSilenced
      ? '🔮 Đang bị nhiễu loạn ma lực'
      : isStunned
        ? '⚡ Đang bị choáng'
        : isMyTurn
          ? '🎲 Biến Hình Ngẫu Nhiên!'
          : 'Đợi lượt của bạn để Biến Hình';

    els.actionBar.hidden = false;
    els.actionBar.innerHTML = `
      ${toastHtml}
      <div class="action-bar-char">
        <div class="action-bar-char-info">
          <strong>${roleLabel} (${sq.toUpperCase()})</strong>
          <span>Gacha Ngẫu Nhiên ${poolLabel}</span>
        </div>
      </div>
      <div class="action-bar-buttons">
        ${renderModeSwitchHtml(rs)}
        <button type="button" class="btn-action-awaken" data-awaken-sq="${sq}" ${awakenDisabled ? 'disabled' : ''}>
          ${awakenLabel}
        </button>
      </div>
    `;
    wireModeSwitch();
    els.actionBar.querySelector('[data-awaken-sq]')?.addEventListener('click', () => {
      requestAwakenPiece(sq);
    });
    return;
  }

  els.actionBar.hidden = false;
  els.actionBar.innerHTML = `
    ${toastHtml}
    <span class="action-hint-text">Vua không thể biến hình — chọn quân khác để Gacha!</span>
    ${renderModeSwitchHtml(rs)}
  `;
  wireModeSwitch();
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
  if (state.selectedSquare && rs.turn === rs.myColor && !state.targeting) {
    for (const m of rs.legalMoves || []) {
      if (m.from === state.selectedSquare) legalFromSelected.set(m.to, m);
    }
  }

  const validRangeSet = computeValidRangeSquares(state.targeting);
  const previewSet = new Set(
    state.targeting && state.hoveredSquare
      ? computePreviewSquares(state.targeting, state.hoveredSquare)
      : []
  );
  const scorchedSet = new Set(rs.effects?.scorched?.squares || []);
  const stunnedMap = rs.effects?.stunnedSquares || {};
  const silencedMap = rs.effects?.silencedSquares || {};
  const shadowSoldiers = rs.shadowSoldiers || {};
  const spiritUnits = rs.spiritUnits || {};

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

      if (rs.lastMove && (rs.lastMove.from === sqName || rs.lastMove.to === sqName)) sqEl.classList.add('last-move');
      if (scorchedSet.has(sqName)) sqEl.classList.add('scorched');
      if (shadowSoldiers[sqName]) sqEl.classList.add('shadow-soldier');
      if (spiritUnits[sqName]?.kind === 'vengan') sqEl.classList.add('spirit-vengan');
      if (spiritUnits[sqName]?.kind === 'mirror_clone') sqEl.classList.add('spirit-clone');
      if (state.selectedSquare === sqName) sqEl.classList.add(awk ? 'selected-anime' : 'selected');
      if (rs.inCheck && piece && piece.type === 'k' && piece.color === rs.turn) sqEl.classList.add('in-check');
      const shieldInfo = rs.effects?.infinityShields?.[sqName];
      if (shieldInfo?.turnsLeft > 0) {
        sqEl.classList.add('infinity-shield');
        sqEl.dataset.shieldKind = shieldInfo.kind || 'infinity';
      }
      if (stunnedMap[sqName]) sqEl.classList.add('stunned-piece');
      if (silencedMap[sqName]) sqEl.classList.add('silenced-piece');
      if (validRangeSet.has(sqName)) sqEl.classList.add('skill-range');
      if (previewSet.has(sqName)) sqEl.classList.add('target-preview');

      const hintMove = legalFromSelected.get(sqName);
      if (hintMove) {
        if (piece) sqEl.classList.add('hint-capture');
        else if (hintMove.empowered) sqEl.classList.add('hint-empowered');
        else sqEl.classList.add('hint-dot');
      }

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

        if (
          state.animeUnlocked &&
          rs.status === 'playing' &&
          rs.turn === rs.myColor &&
          !stunnedMap[sqName] &&
          !silencedMap[sqName] &&
          state.selectedSquare === sqName &&
          piece.color === rs.myColor &&
          !awk &&
          piece.type !== 'k' &&
          !state.targeting
        ) {
          const chip = document.createElement('button');
          chip.type = 'button';
          chip.className = `piece-awaken-chip ${visualRowIdx === 0 ? 'chip-bottom' : ''}`;
          chip.textContent = '🎲 Biến Hình';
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

  renderFollowingDomains(rs, isFlipped);
}

function renderFollowingDomains(rs, isFlipped) {
  els.domainsLayer.innerHTML = '';
  const domainIcons = {
    shrine: '⛩️',
    void: '🌌',
    antimagic: '🔮',
    bingan: '🌺'
  };
  for (const dom of rs.effects?.domains || []) {
    if (!dom.squares || dom.squares.length === 0) continue;

    let minVisR = 8, minVisC = 8, maxVisR = -1, maxVisC = -1;
    for (const sq of dom.squares) {
      const { r, c } = squareToRC(sq);
      const visR = isFlipped ? 7 - r : r;
      const visC = isFlipped ? 7 - c : c;
      minVisR = Math.min(minVisR, visR);
      minVisC = Math.min(minVisC, visC);
      maxVisR = Math.max(maxVisR, visR);
      maxVisC = Math.max(maxVisC, visC);
    }

    const box = document.createElement('div');
    box.className = `domain-box ${dom.type}`;
    box.style.left = `${minVisC * 12.5}%`;
    box.style.top = `${minVisR * 12.5}%`;
    box.style.width = `${(maxVisC - minVisC + 1) * 12.5}%`;
    box.style.height = `${(maxVisR - minVisR + 1) * 12.5}%`;

    if (dom.type === 'shrine') {
      const img = document.createElement('img');
      img.src = '/assets/malevolent-shrine.svg';
      img.alt = '';
      box.appendChild(img);
    }

    const tag = document.createElement('span');
    tag.className = 'domain-turns-tag';
    tag.textContent = `${domainIcons[dom.type] || '✨'} ${Math.max(1, Math.ceil(dom.turnsLeft / 2))}L`;
    box.appendChild(tag);
    els.domainsLayer.appendChild(box);
  }
}

function handleSquareClick(sqName, pieceOnSquare) {
  effects.unlockAllAudio();
  const rs = state.roomState;
  if (!rs || rs.status !== 'playing') return;

  if (state.targeting) {
    const validRange = computeValidRangeSquares(state.targeting);
    if (!validRange.has(sqName)) {
      showActionToast('Ô nằm ngoài tầm kỹ năng — hãy chạm vào ô sáng xanh!');
      return;
    }
    const cur = state.targeting;
    state.targeting = null;
    state.hoveredSquare = null;
    renderBoard();
    renderActionBar();
    dispatchSkill(cur.skill, cur.sourceSquare, sqName);
    return;
  }

  const zaWarudo = rs.effects?.zaWarudo;
  if (zaWarudo && zaWarudo.movesLeft > 0 && zaWarudo.color !== rs.myColor) return;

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

    const shield = rs.effects?.infinityShields?.[sqName];
    if (shield && shield.turnsLeft > 0 && shield.color !== rs.myColor) {
      effects.playInfinityBlock(sqName, shield.kind || 'infinity');
      state.selectedSquare = null;
      renderBoard();
      renderActionBar();
      return;
    }
  }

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
    if (!res?.ok) {
      if (!res?.error?.includes('protection shield') && !res?.error?.includes('Infinity') && res?.error) {
        showActionToast(res.error);
      }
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
  els.topClock.classList.toggle('active', rs.status === 'playing' && rs.turn === oppColor);
  els.bottomClock.classList.toggle('active', rs.status === 'playing' && rs.turn === selfColor);
  els.topClock.classList.toggle('low', oppMs <= 30000);
  els.bottomClock.classList.toggle('low', selfMs <= 30000);
}

function renderSidebar() {
  const rs = state.roomState;
  if (!rs) return;

  els.inviteCard.hidden = rs.players.w.connected && rs.players.b.connected;

  const zw = rs.effects?.zaWarudo;
  if (rs.status === 'waiting') els.turnIndicator.textContent = 'Waiting for opponent';
  else if (rs.status === 'finished') els.turnIndicator.textContent = 'Match Ended';
  else if (zw && zw.movesLeft > 0) {
    els.turnIndicator.textContent = zw.color === rs.myColor ? `ZA WARUDO (${zw.movesLeft} moves)` : 'TIME STOPPED!';
  } else {
    els.turnIndicator.textContent = rs.turn === rs.myColor ? 'Your turn' : "Opponent's turn";
  }

  els.resignBtn.disabled = rs.status !== 'playing';
  els.rematchBtn.hidden = rs.status !== 'finished';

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
    els.gameoverReason.textContent = `${rs.players[rs.winner]?.name || 'Winner'} won by ${rs.endReason}.`;
  }
  if (!els.gameoverDialog.open) els.gameoverDialog.showModal();
}

function applyRoomState(nextState) {
  const prevLen = state.roomState?.moveHistory?.length || 0;
  const nextLen = nextState.moveHistory?.length || 0;

  state.roomState = nextState;
  if (nextLen > prevLen) {
    const last = nextState.moveHistory[nextLen - 1];
    const san = last?.san || '';
    const isNormalOrEmpowered = /^[a-hNBRQKO]/.test(san) || /^⚡[A-Z]+x?[a-h][1-8]$/.test(san);
    if (isNormalOrEmpowered) {
      if (nextState.inCheck) effects.playChessSound('check');
      else if (san.includes('x')) effects.playChessSound('capture');
      else effects.playChessSound('move');
    }
  }

  renderPlayerBars();
  renderBoard();
  renderSidebar();
  renderActionBar();
  checkGameOverModal();
}

// === SOCKET EVENTS ===
socket.on('connect', () => els.connDot.classList.add('ok'));
socket.on('disconnect', () => els.connDot.classList.remove('ok'));

socket.on('room:state', (nextState) => {
  if (state.impactHolding) {
    state.deferredState = nextState;
    return;
  }
  applyRoomState(nextState);
});

socket.on('troll:skill', (payload) => {
  if (payload?.skill) state.impactHolding = true;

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

socket.on('troll:shrine_slash', (payload) => effects.playShrineSlash(payload.slashed));
socket.on('troll:infinity_block', (payload) => effects.playInfinityBlock(payload.square, payload.shieldKind));

socket.on('troll:time_resume', () => {
  document.body.classList.remove('za-warudo-invert');
  effects.setTimeFreezeGrain(false);
  effects.showMangaCutIn('dio', '時は動き出す…', 'THỜI GIAN ĐÃ CHẠY TRỞ LẠI!', 1300);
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
els.lobbyModePicker?.querySelectorAll('[data-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.dataset.mode === 'anime' ? 'anime' : 'novel';
    state.selectedMode = mode;
    els.lobbyModePicker.querySelectorAll('[data-mode]').forEach((b) => {
      const active = b.dataset.mode === mode;
      b.classList.toggle('active', active);
      b.setAttribute('aria-checked', active ? 'true' : 'false');
    });
  });
});

els.createBtn.addEventListener('click', () => {
  effects.unlockAllAudio();
  clearLobbyError();
  const name = els.nameInput.value.trim() || 'Player1';
  socket.emit('room:create', { name, rosterMode: state.selectedMode }, (res) => {
    if (!res?.ok) return showLobbyError(res?.error || 'Could not create room.');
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
    if (!res?.ok) return showLobbyError(res?.error || 'Could not join room.');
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

els.resignBtn.addEventListener('click', () => socket.emit('game:resign'));
els.rematchBtn.addEventListener('click', () => socket.emit('game:rematch'));
els.modalRematchBtn.addEventListener('click', () => socket.emit('game:rematch'));

els.promoDialog.querySelectorAll('.promo-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    const piece = btn.dataset.piece;
    const pending = state.pendingPromotion;
    state.pendingPromotion = null;
    els.promoDialog.close();
    if (pending) submitMove(pending.from, pending.to, piece);
  });
});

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
