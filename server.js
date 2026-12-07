import express from 'express';
import { createServer } from 'node:http';
import { Server } from 'socket.io';
import { Chess } from 'chess.js';
import crypto from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const INITIAL_TIME_MS = 5 * 60 * 1000;
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };

const ANIME_ROSTER = ['gojo', 'dio', 'sukuna', 'saitama', 'madara', 'luffy', 'goku', 'jinwoo'];
const NOVEL_ROSTER = ['thanhhoang', 'helena', 'vincent', 'aerion', 'mohini', 'white', 'lyan', 'dangton'];
const ROSTERS = { anime: ANIME_ROSTER, novel: NOVEL_ROSTER };
const DIAG_STEP_CHARS = new Set([
  'gojo', 'goku', 'jinwoo',
  'thanhhoang', 'helena', 'white', 'dangton'
]);

// Cooldowns in FULL player turns
const SKILL_COOLDOWNS = {
  gojo_infinity: 4,
  gojo_purple: 3,
  gojo_void: 4,
  dio_zawarudo: 4,
  dio_roadroller: 3,
  dio_knives: 2,
  sukuna_shrine: 4,
  sukuna_dismantle: 2,
  sukuna_fuga: 4,
  saitama_serious_punch: 2,
  saitama_flip: 4,
  madara_fireball: 2,
  madara_meteor: 4,
  luffy_lightning: 3,
  luffy_bajrang: 4,
  goku_teleport: 3,
  goku_kamehameha: 3,
  jinwoo_mutilate: 2,
  jinwoo_arise: 4,
  thanhhoang_push: 2,
  thanhhoang_antimagic: 4,
  thanhhoang_vengan: 4,
  helena_phantom: 4,
  helena_lightbeam: 3,
  helena_bingan: 4,
  vincent_icesword: 2,
  vincent_glacier: 3,
  vincent_iceage: 4,
  aerion_thunder: 3,
  aerion_salamander: 2,
  aerion_plasma: 4,
  mohini_tachdia: 2,
  mohini_dome: 4,
  mohini_skyfortress: 4,
  white_mirrorspace: 4,
  white_gravityflip: 3,
  white_spatialslash: 4,
  lyan_pierce: 2,
  lyan_seal: 3,
  lyan_maxpower: 4,
  dangton_blink: 3,
  dangton_hookshot: 2,
  dangton_crows: 3
};

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname, 'public')));
app.get('/vendor/chess.js', (_req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules/chess.js/dist/esm/chess.js'));
});

const rooms = new Map();

function randomId(bytes = 4) {
  return crypto.randomBytes(bytes).toString('hex');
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

function get3x3CenteredSquares(centerSq) {
  const { r, c } = squareToRC(centerSq);
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      const sq = rcToSquare(r + dr, c + dc);
      if (sq) out.push(sq);
    }
  }
  return out;
}

function getAdjacentSquares(centerSq) {
  const { r, c } = squareToRC(centerSq);
  const out = [];
  for (let dr = -1; dr <= 1; dr++) {
    for (let dc = -1; dc <= 1; dc++) {
      if (dr === 0 && dc === 0) continue;
      const sq = rcToSquare(r + dr, c + dc);
      if (sq) out.push(sq);
    }
  }
  return out;
}

function buildRayFromSource(sourceSq, targetSq, mode = 'ortho', maxSteps = 7) {
  const s = squareToRC(sourceSq);
  const t = squareToRC(targetSq);
  const drRaw = t.r - s.r;
  const dcRaw = t.c - s.c;
  if (drRaw === 0 && dcRaw === 0) return [];

  let dr = 0;
  let dc = 0;
  if (mode === 'diag') {
    if (Math.abs(drRaw) !== Math.abs(dcRaw)) return [];
    dr = Math.sign(drRaw);
    dc = Math.sign(dcRaw);
  } else if (mode === 'any8') {
    if (drRaw !== 0 && dcRaw !== 0 && Math.abs(drRaw) !== Math.abs(dcRaw)) {
      // Snap to nearest cardinal/diagonal direction
      const absR = Math.abs(drRaw);
      const absC = Math.abs(dcRaw);
      if (Math.abs(absR - absC) <= 1) {
        dr = Math.sign(drRaw);
        dc = Math.sign(dcRaw);
      } else if (absR > absC) {
        dr = Math.sign(drRaw);
      } else {
        dc = Math.sign(dcRaw);
      }
    } else {
      dr = Math.sign(drRaw);
      dc = Math.sign(dcRaw);
    }
  } else {
    // ortho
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

function buildFireWallSquares(sourceSq, targetSq) {
  const s = squareToRC(sourceSq);
  const t = squareToRC(targetSq);
  const drRaw = t.r - s.r;
  const dcRaw = t.c - s.c;
  if (drRaw === 0 && dcRaw === 0) return [];

  let dr = 0;
  let dc = 0;
  if (Math.abs(drRaw) >= Math.abs(dcRaw)) dr = Math.sign(drRaw);
  else dc = Math.sign(dcRaw);

  const squares = [];
  for (let depth = 1; depth <= 2; depth++) {
    for (let lat = -1; lat <= 1; lat++) {
      const rr = dr !== 0 ? s.r + dr * depth : s.r + lat;
      const cc = dc !== 0 ? s.c + dc * depth : s.c + lat;
      const sq = rcToSquare(rr, cc);
      if (sq) squares.push(sq);
    }
  }
  return squares;
}

function build2x2Squares(anchorSq) {
  const { r, c } = squareToRC(anchorSq);
  const clampedR = Math.min(Math.max(r, 0), 6);
  const clampedC = Math.min(Math.max(c, 0), 6);
  const squares = [];
  for (let dr = 0; dr < 2; dr++) {
    for (let dc = 0; dc < 2; dc++) {
      squares.push(rcToSquare(clampedR + dr, clampedC + dc));
    }
  }
  return { squares, topLeft: rcToSquare(clampedR, clampedC) };
}

function build3x3ClampedSquares(anchorSq) {
  const { r, c } = squareToRC(anchorSq);
  const clampedR = Math.min(Math.max(r, 1), 6);
  const clampedC = Math.min(Math.max(c, 1), 6);
  const centerSq = rcToSquare(clampedR, clampedC);
  return { squares: get3x3CenteredSquares(centerSq), centerSq };
}

function buildCrossSquares(centerSq) {
  const { r, c } = squareToRC(centerSq);
  return [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]]
    .map(([dr, dc]) => rcToSquare(r + dr, c + dc))
    .filter(Boolean);
}

function buildVenganSweepSquares(sourceSq, targetSq) {
  const s = squareToRC(sourceSq);
  const t = squareToRC(targetSq);
  const drRaw = t.r - s.r;
  const dcRaw = t.c - s.c;
  const perpDirs = Math.abs(drRaw) >= Math.abs(dcRaw)
    ? [[0, -1], [0, 0], [0, 1]]
    : [[-1, 0], [0, 0], [1, 0]];
  return perpDirs
    .map(([dr, dc]) => rcToSquare(t.r + dr, t.c + dc))
    .filter(Boolean);
}

function buildFenFromBoard(board, turn, origFen, halfmove = 0, fullmove = 1) {
  const rows = [];
  for (let r = 0; r < 8; r++) {
    let empty = 0;
    let rowStr = '';
    for (let c = 0; c < 8; c++) {
      const cell = board[r][c];
      if (!cell) {
        empty++;
      } else {
        if (empty > 0) {
          rowStr += String(empty);
          empty = 0;
        }
        rowStr += cell.color === 'w' ? cell.type.toUpperCase() : cell.type.toLowerCase();
      }
    }
    if (empty > 0) rowStr += String(empty);
    rows.push(rowStr);
  }

  const origCastling = origFen.split(/\s+/)[2] || '-';
  let castling = '';
  const wKing = board[7][4];
  const bKing = board[0][4];
  if (wKing && wKing.color === 'w' && wKing.type === 'k') {
    if (origCastling.includes('K') && board[7][7]?.color === 'w' && board[7][7]?.type === 'r') castling += 'K';
    if (origCastling.includes('Q') && board[7][0]?.color === 'w' && board[7][0]?.type === 'r') castling += 'Q';
  }
  if (bKing && bKing.color === 'b' && bKing.type === 'k') {
    if (origCastling.includes('k') && board[0][7]?.color === 'b' && board[0][7]?.type === 'r') castling += 'k';
    if (origCastling.includes('q') && board[0][0]?.color === 'b' && board[0][0]?.type === 'r') castling += 'q';
  }
  if (!castling) castling = '-';

  return `${rows.join('/')} ${turn} ${castling} - ${halfmove} ${fullmove}`;
}

function getPieceAt(chess, sq) {
  if (!sq || sq.length !== 2) return null;
  const { r, c } = squareToRC(sq);
  return chess.board()[r]?.[c] || null;
}

function findNearestEmptySquare(board, r, c, allowPawnRanksOnly = false, forbiddenSet = null) {
  const candidates = [];
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
      if (allowPawnRanksOnly && (nr === 0 || nr === 7)) continue;
      const sq = rcToSquare(nr, nc);
      if (forbiddenSet && forbiddenSet.has(sq)) continue;
      if (!board[nr][nc]) {
        candidates.push({ r: nr, c: nc, dist: Math.abs(dr) + Math.abs(dc) });
      }
    }
  }
  if (candidates.length > 0) {
    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0];
  }
  for (let nr = 0; nr < 8; nr++) {
    if (allowPawnRanksOnly && (nr === 0 || nr === 7)) continue;
    for (let nc = 0; nc < 8; nc++) {
      const sq = rcToSquare(nr, nc);
      if (forbiddenSet && forbiddenSet.has(sq)) continue;
      if (!board[nr][nc]) return { r: nr, c: nc };
    }
  }
  return null;
}

function computeMaterial(chess) {
  const board = chess.board();
  const initialCounts = { p: 8, n: 2, b: 2, r: 2, q: 1 };
  const onBoard = {
    w: { p: 0, n: 0, b: 0, r: 0, q: 0, score: 0 },
    b: { p: 0, n: 0, b: 0, r: 0, q: 0, score: 0 }
  };

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const piece = board[r][c];
      if (!piece || piece.type === 'k') continue;
      onBoard[piece.color][piece.type]++;
      onBoard[piece.color].score += PIECE_VALUES[piece.type] || 0;
    }
  }

  const capturedBy = { w: [], b: [] };
  for (const type of ['q', 'r', 'b', 'n', 'p']) {
    const missingBlack = Math.max(0, initialCounts[type] - onBoard.b[type]);
    for (let i = 0; i < missingBlack; i++) capturedBy.w.push(type);
    const missingWhite = Math.max(0, initialCounts[type] - onBoard.w[type]);
    for (let i = 0; i < missingWhite; i++) capturedBy.b.push(type);
  }

  return {
    capturedBy,
    diff: onBoard.w.score - onBoard.b.score,
    scores: { w: onBoard.w.score, b: onBoard.b.score }
  };
}

function findAwakenedSquareById(room, pieceId) {
  for (const [sq, info] of Object.entries(room.awakenedSquares)) {
    if (info.id === pieceId) return sq;
  }
  return null;
}

function rollRandomCharacter(room, playerColor) {
  const activeRoster = ROSTERS[room.rosterMode] || NOVEL_ROSTER;
  const owned = new Set(
    Object.values(room.awakenedSquares)
      .filter((a) => a.color === playerColor)
      .map((a) => a.charKey)
  );
  const fresh = activeRoster.filter((c) => !owned.has(c));
  const pool = fresh.length > 0 ? fresh : activeRoster;
  return pool[Math.floor(Math.random() * pool.length)];
}

function syncEntitiesWithBoard(room) {
  const board = room.chess.board();

  for (const [sq, info] of Object.entries(room.awakenedSquares)) {
    const { r, c } = squareToRC(sq);
    const cell = board[r]?.[c];
    if (!cell || cell.color !== info.color || cell.type === 'k') {
      delete room.awakenedSquares[sq];
    }
  }

  for (const [sq, color] of Object.entries(room.shadowSoldiers)) {
    const { r, c } = squareToRC(sq);
    const cell = board[r]?.[c];
    if (!cell || cell.color !== color) {
      delete room.shadowSoldiers[sq];
    }
  }

  for (const [sq, unit] of Object.entries(room.spiritUnits || {})) {
    const { r, c } = squareToRC(sq);
    const cell = board[r]?.[c];
    if (!cell || cell.color !== unit.color) {
      delete room.spiritUnits[sq];
    }
  }

  for (const [sq, shield] of Object.entries(room.effects.infinityShields)) {
    const { r, c } = squareToRC(sq);
    const cell = board[r]?.[c];
    if (!cell || cell.color !== shield.color || shield.turnsLeft <= 0) {
      delete room.effects.infinityShields[sq];
    }
  }

  for (const [sq, stun] of Object.entries(room.effects.effectStuns)) {
    const { r, c } = squareToRC(sq);
    const cell = board[r]?.[c];
    if (!cell || cell.color !== stun.color || stun.turnsLeft <= 0) {
      delete room.effects.effectStuns[sq];
    }
  }

  for (const [sq, sil] of Object.entries(room.effects.effectSilences || {})) {
    const { r, c } = squareToRC(sq);
    const cell = board[r]?.[c];
    if (!cell || cell.color !== sil.color || sil.turnsLeft <= 0) {
      delete room.effects.effectSilences[sq];
    }
  }

  // Update caster-following domains
  const survivingDomains = [];
  for (const dom of room.effects.domains) {
    if (dom.turnsLeft <= 0) continue;
    const casterSq = findAwakenedSquareById(room, dom.casterId);
    if (!casterSq) continue;
    dom.centerSquare = casterSq;
    dom.squares = get3x3CenteredSquares(casterSq);
    survivingDomains.push(dom);
  }
  room.effects.domains = survivingDomains;

  // Derived map of all stunned squares (Void / Bingan domain + skill stuns)
  const stunned = {};
  const silenced = {};
  for (const dom of room.effects.domains) {
    const enemyColor = dom.owner === 'w' ? 'b' : 'w';
    if (dom.type === 'void' || dom.type === 'bingan') {
      for (const sq of dom.squares) {
        const { r, c } = squareToRC(sq);
        const cell = board[r]?.[c];
        if (cell && cell.color === enemyColor && cell.type !== 'k') {
          stunned[sq] = true;
        }
      }
    } else if (dom.type === 'antimagic') {
      for (const sq of dom.squares) {
        const { r, c } = squareToRC(sq);
        const cell = board[r]?.[c];
        if (cell && cell.color === enemyColor && cell.type !== 'k') {
          silenced[sq] = true;
        }
      }
    }
  }
  for (const [sq, stun] of Object.entries(room.effects.effectStuns)) {
    if (stun.turnsLeft > 0) stunned[sq] = true;
  }
  for (const [sq, sil] of Object.entries(room.effects.effectSilences || {})) {
    if (sil.turnsLeft > 0) silenced[sq] = true;
  }
  room.effects.stunnedSquares = stunned;
  room.effects.silencedSquares = silenced;
}

function transferMapKey(mapObj, fromSq, toSq) {
  if (mapObj[fromSq] !== undefined) {
    mapObj[toSq] = mapObj[fromSq];
    delete mapObj[fromSq];
  }
}

function remapEntitiesAfterEvents(room, destroyedList = [], movedList = []) {
  for (const d of destroyedList) {
    const sq = typeof d === 'string' ? d : d.square;
    delete room.awakenedSquares[sq];
    delete room.effects.infinityShields[sq];
    delete room.effects.effectStuns[sq];
    if (room.effects.effectSilences) delete room.effects.effectSilences[sq];
    delete room.shadowSoldiers[sq];
    if (room.spiritUnits) delete room.spiritUnits[sq];
  }
  if (movedList.length > 0) {
    const awkSnap = {};
    const shieldSnap = {};
    const stunSnap = {};
    const silSnap = {};
    const shadowSnap = {};
    const spiritSnap = {};
    for (const mv of movedList) {
      if (room.awakenedSquares[mv.from]) {
        awkSnap[mv.to] = room.awakenedSquares[mv.from];
        delete room.awakenedSquares[mv.from];
      }
      if (room.effects.infinityShields[mv.from]) {
        shieldSnap[mv.to] = room.effects.infinityShields[mv.from];
        delete room.effects.infinityShields[mv.from];
      }
      if (room.effects.effectStuns[mv.from]) {
        stunSnap[mv.to] = room.effects.effectStuns[mv.from];
        delete room.effects.effectStuns[mv.from];
      }
      if (room.effects.effectSilences?.[mv.from]) {
        silSnap[mv.to] = room.effects.effectSilences[mv.from];
        delete room.effects.effectSilences[mv.from];
      }
      if (room.shadowSoldiers[mv.from]) {
        shadowSnap[mv.to] = room.shadowSoldiers[mv.from];
        delete room.shadowSoldiers[mv.from];
      }
      if (room.spiritUnits?.[mv.from]) {
        spiritSnap[mv.to] = room.spiritUnits[mv.from];
        delete room.spiritUnits[mv.from];
      }
    }
    Object.assign(room.awakenedSquares, awkSnap);
    Object.assign(room.effects.infinityShields, shieldSnap);
    Object.assign(room.effects.effectStuns, stunSnap);
    Object.assign(room.effects.effectSilences, silSnap);
    Object.assign(room.shadowSoldiers, shadowSnap);
    Object.assign(room.spiritUnits, spiritSnap);
  }
  syncEntitiesWithBoard(room);
}

function isProtectedByEnemyInfinity(room, square, attackerColor) {
  const shield = room.effects.infinityShields[square];
  return Boolean(shield && shield.turnsLeft > 0 && shield.color !== attackerColor);
}

function isOwnKingInCheckAfterBoard(board, color, origFen) {
  try {
    const probe = new Chess();
    const fen = buildFenFromBoard(board, color, origFen, 0, 1);
    probe.load(fen, { skipValidation: true });
    return probe.inCheck();
  } catch {
    return false;
  }
}

function getLegalMoves(room) {
  syncEntitiesWithBoard(room);
  const turn = room.chess.turn();
  const stunned = room.effects.stunnedSquares || {};
  let raw = [];
  try {
    raw = room.chess.moves({ verbose: true });
  } catch {
    raw = [];
  }

  const legal = raw.filter((m) => {
    if (stunned[m.from]) return false;
    const target = getPieceAt(room.chess, m.to);
    if (target && target.type === 'k') return false;
    if (isProtectedByEnemyInfinity(room, m.to, turn)) return false;
    return true;
  });

  // Empowered Anime Mobility (+1 diagonal or +1 orthogonal step)
  const existingPairs = new Set(legal.map((m) => `${m.from}_${m.to}`));
  const board = room.chess.board();
  const origFen = room.chess.fen();

  for (const [sq, awk] of Object.entries(room.awakenedSquares)) {
    if (awk.color !== turn) continue;
    if (stunned[sq]) continue;

    const { r, c } = squareToRC(sq);
    const piece = board[r]?.[c];
    if (!piece) continue;

    const extraOffsets = DIAG_STEP_CHARS.has(awk.charKey)
      ? [[-1, -1], [-1, 1], [1, -1], [1, 1]]
      : [[-1, 0], [1, 0], [0, -1], [0, 1]];

    for (const [dr, dc] of extraOffsets) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
      if (piece.type === 'p' && (nr === 0 || nr === 7)) continue;

      const toSq = rcToSquare(nr, nc);
      const pairKey = `${sq}_${toSq}`;
      if (existingPairs.has(pairKey)) continue;

      const dest = board[nr][nc];
      if (dest && dest.color === turn) continue;
      if (dest && dest.type === 'k') continue;
      if (isProtectedByEnemyInfinity(room, toSq, turn)) continue;

      const cloneBoard = board.map((row) => row.map((cell) => (cell ? { ...cell } : null)));
      cloneBoard[nr][nc] = cloneBoard[r][c];
      cloneBoard[r][c] = null;
      if (isOwnKingInCheckAfterBoard(cloneBoard, turn, origFen)) continue;

      existingPairs.add(pairKey);
      legal.push({
        color: turn,
        from: sq,
        to: toSq,
        piece: piece.type,
        captured: dest ? dest.type : undefined,
        empowered: true
      });
    }
  }

  return legal;
}

function createFreshEffects() {
  return {
    infinityShields: {},
    zaWarudo: null,
    domains: [],
    effectStuns: {}, // { [sq]: { color, turnsLeft } }
    effectSilences: {}, // { [sq]: { color, turnsLeft } }
    stunnedSquares: {},
    silencedSquares: {},
    scorched: null
  };
}

function createRoom(hostName, rosterMode = 'novel') {
  const roomId = randomId(3).toUpperCase();
  const hostToken = randomId(12);
  const room = {
    id: roomId,
    hostToken,
    rosterMode: rosterMode === 'anime' ? 'anime' : 'novel',
    chess: new Chess(),
    status: 'waiting',
    winner: null,
    endReason: null,
    lastMove: null,
    moveHistory: [],
    players: {
      w: {
        name: (hostName || 'Player1').slice(0, 20),
        elo: 1245 + Math.floor(Math.random() * 60),
        socketId: null,
        connected: false,
        timeMs: INITIAL_TIME_MS
      },
      b: {
        name: 'Waiting for opponent...',
        elo: 1210 + Math.floor(Math.random() * 65),
        socketId: null,
        connected: false,
        timeMs: INITIAL_TIME_MS
      }
    },
    lastTickAt: null,
    awakenedSquares: {},
    shadowSoldiers: {}, // { [sq]: 'w'|'b' }
    spiritUnits: {}, // { [sq]: { color, kind } }
    effects: createFreshEffects()
  };
  rooms.set(roomId, room);
  return room;
}

function resetRoomForRematch(room) {
  room.chess = new Chess();
  room.status = room.players.w.connected && room.players.b.connected ? 'playing' : 'waiting';
  room.winner = null;
  room.endReason = null;
  room.lastMove = null;
  room.moveHistory = [];
  room.players.w.timeMs = INITIAL_TIME_MS;
  room.players.b.timeMs = INITIAL_TIME_MS;
  room.lastTickAt = room.status === 'playing' ? Date.now() : null;
  room.awakenedSquares = {};
  room.shadowSoldiers = {};
  room.spiritUnits = {};
  room.effects = createFreshEffects();
}

function updateClocks(room) {
  if (room.status !== 'playing' || !room.lastTickAt) return;
  const now = Date.now();
  const elapsed = now - room.lastTickAt;
  room.lastTickAt = now;

  const activeTurn = room.chess.turn();
  if (room.effects.zaWarudo && room.effects.zaWarudo.movesLeft > 0 && activeTurn !== room.effects.zaWarudo.color) {
    return;
  }

  room.players[activeTurn].timeMs = Math.max(0, room.players[activeTurn].timeMs - elapsed);
  if (room.players[activeTurn].timeMs <= 0) {
    room.status = 'finished';
    room.winner = activeTurn === 'w' ? 'b' : 'w';
    room.endReason = 'timeout';
  }
}

function safeInCheck(chess) {
  try {
    return chess.inCheck();
  } catch {
    return false;
  }
}

function serializeState(room, forColor) {
  updateClocks(room);
  syncEntitiesWithBoard(room);
  const material = computeMaterial(room.chess);

  return {
    roomId: room.id,
    rosterMode: room.rosterMode,
    fen: room.chess.fen(),
    turn: room.chess.turn(),
    status: room.status,
    winner: room.winner,
    endReason: room.endReason,
    lastMove: room.lastMove,
    moveHistory: room.moveHistory,
    inCheck: safeInCheck(room.chess),
    myColor: forColor,
    players: {
      w: {
        name: room.players.w.name,
        elo: room.players.w.elo,
        connected: room.players.w.connected,
        timeMs: room.players.w.timeMs
      },
      b: {
        name: room.players.b.name,
        elo: room.players.b.elo,
        connected: room.players.b.connected,
        timeMs: room.players.b.timeMs
      }
    },
    material,
    legalMoves: room.status === 'playing' ? getLegalMoves(room) : [],
    awakenedSquares: room.awakenedSquares,
    shadowSoldiers: room.shadowSoldiers,
    spiritUnits: room.spiritUnits,
    effects: room.effects
  };
}

function emitRoomState(room) {
  if (room.players.w.socketId) {
    io.to(room.players.w.socketId).emit('room:state', serializeState(room, 'w'));
  }
  if (room.players.b.socketId) {
    io.to(room.players.b.socketId).emit('room:state', serializeState(room, 'b'));
  }
}

function applyShrineDomains(room) {
  syncEntitiesWithBoard(room);
  const board = room.chess.board();
  const allSlashed = [];

  for (const dom of room.effects.domains) {
    if (dom.type !== 'shrine' || dom.turnsLeft <= 0) continue;
    const victimColor = dom.owner === 'w' ? 'b' : 'w';

    for (const sq of dom.squares) {
      const { r, c } = squareToRC(sq);
      const piece = board[r]?.[c];
      if (piece && piece.color === victimColor && piece.type !== 'k') {
        board[r][c] = null;
        allSlashed.push({ square: sq, type: piece.type, color: piece.color, ownerColor: dom.owner });
      }
    }
  }

  if (allSlashed.length > 0) {
    const nextFen = buildFenFromBoard(
      board,
      room.chess.turn(),
      room.chess.fen(),
      0,
      room.chess.moveNumber()
    );
    room.chess.load(nextFen, { skipValidation: true });
    remapEntitiesAfterEvents(room, allSlashed, []);
  }
  return allSlashed;
}

function tickDownEffectsForMover(room, actingColor) {
  for (const info of Object.values(room.awakenedSquares)) {
    if (info.color !== actingColor) continue;
    for (const [k, v] of Object.entries(info.cooldowns || {})) {
      if (v <= 1) delete info.cooldowns[k];
      else info.cooldowns[k] = v - 1;
    }
  }

  for (const [sq, shield] of Object.entries(room.effects.infinityShields)) {
    shield.turnsLeft -= 1;
    if (shield.turnsLeft <= 0) delete room.effects.infinityShields[sq];
  }
  for (const [sq, stun] of Object.entries(room.effects.effectStuns)) {
    stun.turnsLeft -= 1;
    if (stun.turnsLeft <= 0) delete room.effects.effectStuns[sq];
  }
  for (const [sq, sil] of Object.entries(room.effects.effectSilences || {})) {
    sil.turnsLeft -= 1;
    if (sil.turnsLeft <= 0) delete room.effects.effectSilences[sq];
  }
  for (const dom of room.effects.domains) {
    dom.turnsLeft -= 1;
  }
  room.effects.domains = room.effects.domains.filter((d) => d.turnsLeft > 0);

  if (room.effects.scorched) {
    room.effects.scorched.turnsLeft -= 1;
    if (room.effects.scorched.turnsLeft <= 0) room.effects.scorched = null;
  }
}

function checkPostActionEndConditions(room) {
  if (room.status !== 'playing') return;
  try {
    const legal = getLegalMoves(room);
    if (legal.length === 0) {
      if (safeInCheck(room.chess)) {
        room.status = 'finished';
        room.winner = room.chess.turn() === 'w' ? 'b' : 'w';
        room.endReason = 'checkmate';
      } else {
        room.status = 'finished';
        room.winner = 'draw';
        room.endReason = 'stalemate';
      }
      return;
    }
    if (room.chess.isInsufficientMaterial()) {
      room.status = 'finished';
      room.winner = 'draw';
      room.endReason = 'insufficient';
    }
  } catch {
    // safe ignore
  }
}

function finalizeTurnAfterAction(room, actingColor) {
  let timeResumed = false;

  if (room.effects.zaWarudo && room.effects.zaWarudo.color === actingColor) {
    room.effects.zaWarudo.movesLeft -= 1;
    if (room.effects.zaWarudo.movesLeft > 0) {
      const sameTurnFen = buildFenFromBoard(
        room.chess.board(),
        actingColor,
        room.chess.fen(),
        0,
        room.chess.moveNumber()
      );
      room.chess.load(sameTurnFen, { skipValidation: true });
    } else {
      room.effects.zaWarudo = null;
      timeResumed = true;
      const nextTurn = actingColor === 'w' ? 'b' : 'w';
      const nextFen = buildFenFromBoard(
        room.chess.board(),
        nextTurn,
        room.chess.fen(),
        0,
        room.chess.moveNumber() + (actingColor === 'b' ? 1 : 0)
      );
      room.chess.load(nextFen, { skipValidation: true });
    }
  } else if (room.chess.turn() === actingColor) {
    const nextTurn = actingColor === 'w' ? 'b' : 'w';
    const nextFen = buildFenFromBoard(
      room.chess.board(),
      nextTurn,
      room.chess.fen(),
      0,
      room.chess.moveNumber() + (actingColor === 'b' ? 1 : 0)
    );
    room.chess.load(nextFen, { skipValidation: true });
  }

  const slashed = applyShrineDomains(room);
  if (slashed.length > 0) {
    io.to(room.id).emit('troll:shrine_slash', { slashed });
  }

  tickDownEffectsForMover(room, actingColor);
  syncEntitiesWithBoard(room);
  checkPostActionEndConditions(room);

  if (timeResumed) {
    io.to(room.id).emit('troll:time_resume', {});
  }
}

io.on('connection', (socket) => {
  socket.data.roomId = null;
  socket.data.color = null;

  socket.on('room:create', ({ name, rosterMode }, cb) => {
    const room = createRoom(name, rosterMode);
    room.players.w.socketId = socket.id;
    room.players.w.connected = true;
    socket.join(room.id);
    socket.data.roomId = room.id;
    socket.data.color = 'w';

    cb?.({
      ok: true,
      roomId: room.id,
      hostToken: room.hostToken,
      state: serializeState(room, 'w')
    });
  });

  socket.on('room:join', ({ roomId, name, hostToken }, cb) => {
    const cleanId = String(roomId || '').trim().toUpperCase();
    const room = rooms.get(cleanId);
    if (!room) return cb?.({ ok: false, error: 'Room not found or expired.' });

    let assignedColor = null;
    if (hostToken && hostToken === room.hostToken) {
      assignedColor = 'w';
      if (name) room.players.w.name = String(name).slice(0, 20);
    } else if (!room.players.b.connected || room.players.b.socketId === socket.id) {
      assignedColor = 'b';
      room.players.b.name = (name ? String(name).trim() : 'Guest_' + randomId(2).toUpperCase()).slice(0, 20);
    } else if (!room.players.w.connected) {
      assignedColor = 'w';
      if (name) room.players.w.name = String(name).slice(0, 20);
    } else {
      return cb?.({ ok: false, error: 'Match room is already full (2/2 players).' });
    }

    room.players[assignedColor].socketId = socket.id;
    room.players[assignedColor].connected = true;
    socket.join(room.id);
    socket.data.roomId = room.id;
    socket.data.color = assignedColor;

    if (room.players.w.connected && room.players.b.connected && room.status === 'waiting') {
      room.status = 'playing';
      room.lastTickAt = Date.now();
    }

    cb?.({ ok: true, roomId: room.id, state: serializeState(room, assignedColor) });
    emitRoomState(room);
  });

  socket.on('troll:set_mode', ({ rosterMode }, cb) => {
    const room = rooms.get(socket.data.roomId);
    const playerColor = socket.data.color;
    if (!room || !playerColor) return cb?.({ ok: false, error: 'Not in room.' });
    if (rosterMode !== 'novel' && rosterMode !== 'anime') {
      return cb?.({ ok: false, error: 'Mode không hợp lệ.' });
    }
    if (Object.keys(room.awakenedSquares).length > 0 && room.status === 'playing') {
      return cb?.({ ok: false, error: 'Đã có quân thức tỉnh trong ván này — hãy Rematch để đổi Mode!' });
    }
    room.rosterMode = rosterMode;
    emitRoomState(room);
    cb?.({ ok: true, rosterMode });
  });

  socket.on('game:move', ({ from, to, promotion }, cb) => {
    const room = rooms.get(socket.data.roomId);
    const playerColor = socket.data.color;
    if (!room || !playerColor) return cb?.({ ok: false, error: 'Not in room.' });

    updateClocks(room);
    if (room.status !== 'playing') return cb?.({ ok: false, error: 'Game is not active.' });
    if (room.chess.turn() !== playerColor) return cb?.({ ok: false, error: 'Not your turn.' });

    if (room.effects.zaWarudo && room.effects.zaWarudo.movesLeft > 0 && room.effects.zaWarudo.color !== playerColor) {
      return cb?.({ ok: false, error: 'Time is stopped!' });
    }

    if (room.effects.stunnedSquares?.[from]) {
      return cb?.({ ok: false, error: 'Quân này đang bị choáng!' });
    }

    if (isProtectedByEnemyInfinity(room, to, playerColor)) {
      const shieldKind = room.effects.infinityShields[to]?.kind || 'infinity';
      io.to(room.id).emit('troll:infinity_block', { square: to, attackerSquare: from, shieldKind });
      return cb?.({ ok: false, error: 'Blocked by protection shield!' });
    }

    const legal = getLegalMoves(room);
    const matchedMove = legal.find((m) => m.from === from && m.to === to);
    const targetPiece = getPieceAt(room.chess, to);

    if (!matchedMove) {
      if (
        room.effects.zaWarudo &&
        room.effects.zaWarudo.color === playerColor &&
        room.effects.zaWarudo.movesLeft > 0 &&
        targetPiece?.type === 'k'
      ) {
        try {
          const allRaw = room.chess.moves({ verbose: true });
          if (allRaw.some((m) => m.from === from && m.to === to)) {
            room.status = 'finished';
            room.winner = playerColor;
            room.endReason = 'ZA WARUDO K.O.!';
            room.lastMove = { from, to };
            room.effects.zaWarudo = null;
            emitRoomState(room);
            return cb?.({ ok: true });
          }
        } catch {
          // ignore
        }
      }
      return cb?.({ ok: false, error: 'Illegal move.' });
    }

    if (matchedMove.empowered) {
      const board = room.chess.board();
      const s = squareToRC(from);
      const t = squareToRC(to);
      const movingPiece = board[s.r][s.c];
      const captured = board[t.r][t.c];
      board[t.r][t.c] = movingPiece;
      board[s.r][s.c] = null;

      const nextTurn = playerColor === 'w' ? 'b' : 'w';
      const nextFen = buildFenFromBoard(
        board,
        nextTurn,
        room.chess.fen(),
        0,
        room.chess.moveNumber() + (playerColor === 'b' ? 1 : 0)
      );
      room.chess.load(nextFen, { skipValidation: true });

      delete room.awakenedSquares[to];
      delete room.effects.infinityShields[to];
      delete room.effects.effectStuns[to];
      delete room.effects.effectSilences[to];
      delete room.shadowSoldiers[to];
      delete room.spiritUnits[to];
      transferMapKey(room.awakenedSquares, from, to);
      transferMapKey(room.effects.infinityShields, from, to);
      transferMapKey(room.effects.effectStuns, from, to);
      transferMapKey(room.effects.effectSilences, from, to);
      transferMapKey(room.shadowSoldiers, from, to);
      transferMapKey(room.spiritUnits, from, to);

      const awk = room.awakenedSquares[to];
      const label = awk ? awk.charKey.toUpperCase() : movingPiece.type.toUpperCase();
      room.lastMove = { from, to };
      room.moveHistory.push({
        san: `⚡${label}${captured ? 'x' : ''}${to}`,
        color: playerColor,
        from,
        to
      });

      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    let moveObj;
    try {
      moveObj = room.chess.move({ from, to, promotion: promotion || 'q' });
    } catch {
      return cb?.({ ok: false, error: 'Invalid move.' });
    }
    if (!moveObj) return cb?.({ ok: false, error: 'Illegal move.' });

    if (moveObj.flags.includes('e')) {
      const epSq = `${moveObj.to[0]}${moveObj.from[1]}`;
      delete room.awakenedSquares[epSq];
      delete room.effects.infinityShields[epSq];
      delete room.effects.effectStuns[epSq];
      delete room.effects.effectSilences[epSq];
      delete room.shadowSoldiers[epSq];
      delete room.spiritUnits[epSq];
    }
    delete room.awakenedSquares[moveObj.to];
    delete room.effects.infinityShields[moveObj.to];
    delete room.effects.effectStuns[moveObj.to];
    delete room.effects.effectSilences[moveObj.to];
    delete room.shadowSoldiers[moveObj.to];
    delete room.spiritUnits[moveObj.to];

    transferMapKey(room.awakenedSquares, moveObj.from, moveObj.to);
    transferMapKey(room.effects.infinityShields, moveObj.from, moveObj.to);
    transferMapKey(room.effects.effectStuns, moveObj.from, moveObj.to);
    transferMapKey(room.effects.effectSilences, moveObj.from, moveObj.to);
    transferMapKey(room.shadowSoldiers, moveObj.from, moveObj.to);
    transferMapKey(room.spiritUnits, moveObj.from, moveObj.to);

    if (moveObj.flags.includes('k')) {
      const rFrom = moveObj.color === 'w' ? 'h1' : 'h8';
      const rTo = moveObj.color === 'w' ? 'f1' : 'f8';
      transferMapKey(room.awakenedSquares, rFrom, rTo);
      transferMapKey(room.effects.infinityShields, rFrom, rTo);
      transferMapKey(room.effects.effectStuns, rFrom, rTo);
      transferMapKey(room.effects.effectSilences, rFrom, rTo);
    } else if (moveObj.flags.includes('q')) {
      const rFrom = moveObj.color === 'w' ? 'a1' : 'a8';
      const rTo = moveObj.color === 'w' ? 'd1' : 'd8';
      transferMapKey(room.awakenedSquares, rFrom, rTo);
      transferMapKey(room.effects.infinityShields, rFrom, rTo);
      transferMapKey(room.effects.effectStuns, rFrom, rTo);
      transferMapKey(room.effects.effectSilences, rFrom, rTo);
    }

    room.lastMove = { from: moveObj.from, to: moveObj.to };
    room.moveHistory.push({
      san: moveObj.san,
      color: moveObj.color,
      from: moveObj.from,
      to: moveObj.to
    });

    finalizeTurnAfterAction(room, playerColor);
    emitRoomState(room);
    cb?.({ ok: true, move: moveObj });
  });

  socket.on('game:resign', () => {
    const room = rooms.get(socket.data.roomId);
    const playerColor = socket.data.color;
    if (!room || !playerColor || room.status !== 'playing') return;
    room.status = 'finished';
    room.winner = playerColor === 'w' ? 'b' : 'w';
    room.endReason = 'resign';
    room.effects.zaWarudo = null;
    emitRoomState(room);
  });

  socket.on('game:rematch', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    resetRoomForRematch(room);
    io.to(room.id).emit('game:rematched', {});
    emitRoomState(room);
  });

  // === RANDOM GACHA INDIVIDUAL AWAKENING (ANY NON-KING PIECE) ===
  socket.on('troll:awaken_piece', ({ square, forceChar }, cb) => {
    const room = rooms.get(socket.data.roomId);
    const playerColor = socket.data.color;
    if (!room || !playerColor) return cb?.({ ok: false, error: 'Not in room.' });
    if (room.status !== 'playing') {
      return cb?.({ ok: false, error: 'Chờ đối thủ vào phòng trước khi biến hình!' });
    }
    if (room.chess.turn() !== playerColor) {
      return cb?.({ ok: false, error: 'Chỉ có thể Biến Hình trong lượt đi của bạn!' });
    }
    if (room.effects.stunnedSquares?.[square]) {
      return cb?.({ ok: false, error: 'Quân này đang bị choáng!' });
    }
    if (room.effects.silencedSquares?.[square]) {
      return cb?.({ ok: false, error: 'Quân này đang bị nhiễu loạn/phong ấn ma lực!' });
    }

    const piece = getPieceAt(room.chess, square);
    if (!piece || piece.color !== playerColor) {
      return cb?.({ ok: false, error: 'Hãy chọn quân cờ của bạn.' });
    }
    if (piece.type === 'k') {
      return cb?.({ ok: false, error: 'Vua không thể biến hình!' });
    }
    if (room.awakenedSquares[square]) {
      return cb?.({ ok: false, error: 'Quân cờ này đã biến hình rồi!' });
    }

    const activeRoster = ROSTERS[room.rosterMode] || NOVEL_ROSTER;
    const charKey = (forceChar && activeRoster.includes(forceChar))
      ? forceChar
      : rollRandomCharacter(room, playerColor);

    delete room.shadowSoldiers[square];
    delete room.spiritUnits[square];
    room.awakenedSquares[square] = {
      id: randomId(4),
      color: playerColor,
      charKey,
      baseType: piece.type,
      cooldowns: {}
    };

    io.to(room.id).emit('troll:skill', {
      skill: 'awaken_piece',
      color: playerColor,
      square,
      pieceType: piece.type,
      charKey,
      rosterMode: room.rosterMode
    });
    emitRoomState(room);
    cb?.({ ok: true, charKey, square });
  });

  // === 19 ANIME SKILLS + 24 NOVEL SKILLS (EACH COSTS 1 FULL MOVE) ===
  socket.on('troll:skill', ({ skill, sourceSquare, targetSquare }, cb) => {
    const room = rooms.get(socket.data.roomId);
    const playerColor = socket.data.color;
    if (!room || !playerColor) return cb?.({ ok: false, error: 'Not in room.' });

    updateClocks(room);
    if (room.status !== 'playing') return cb?.({ ok: false, error: 'Game is not active.' });
    if (room.chess.turn() !== playerColor) {
      return cb?.({ ok: false, error: 'Chiêu thức tính là 1 nước đi — hãy đợi đến lượt của bạn!' });
    }
    if (room.effects.zaWarudo && room.effects.zaWarudo.movesLeft > 0 && room.effects.zaWarudo.color !== playerColor) {
      return cb?.({ ok: false, error: 'Thời gian đang bị ngừng!' });
    }

    syncEntitiesWithBoard(room);
    const awk = room.awakenedSquares[sourceSquare];
    if (!awk || awk.color !== playerColor) {
      return cb?.({ ok: false, error: 'Hãy chọn quân đã thức tỉnh của bạn!' });
    }
    if (room.effects.stunnedSquares?.[sourceSquare]) {
      return cb?.({ ok: false, error: 'Quân này đang bị choáng!' });
    }
    if (room.effects.silencedSquares?.[sourceSquare]) {
      return cb?.({ ok: false, error: 'Quân này đang bị nhiễu loạn / phong ấn ma lực — không thể dùng chiêu!' });
    }
    if ((awk.cooldowns?.[skill] || 0) > 0) {
      return cb?.({ ok: false, error: `Chiêu đang hồi (${awk.cooldowns[skill]} lượt nữa)!` });
    }

    const enemyColor = playerColor === 'w' ? 'b' : 'w';
    const board = room.chess.board();
    const destroyed = [];
    const moved = [];
    const blockedByInfinity = [];
    const cdVal = SKILL_COOLDOWNS[skill] || 3;

    // 1. GOJO: INFINITY
    if (skill === 'gojo_infinity') {
      if (awk.charKey !== 'gojo') return cb?.({ ok: false, error: 'Cần chọn Gojo!' });
      room.effects.infinityShields[sourceSquare] = { color: playerColor, turnsLeft: 6 };
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: sourceSquare };
      room.moveHistory.push({ san: `🛡️∞ Gojo (${sourceSquare})`, color: playerColor, from: sourceSquare, to: sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'gojo', sourceSquare });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 2. GOJO: HOLLOW PURPLE
    if (skill === 'gojo_purple') {
      if (awk.charKey !== 'gojo') return cb?.({ ok: false, error: 'Cần chọn Gojo!' });
      const raySquares = buildRayFromSource(sourceSquare, targetSquare, 'ortho', 7);
      if (raySquares.length === 0) return cb?.({ ok: false, error: 'Hãy chọn 1 hướng thẳng từ Gojo!' });

      for (const bSq of raySquares) {
        const { r, c } = squareToRC(bSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, bSq, playerColor)) {
          blockedByInfinity.push(bSq);
          continue;
        }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, new Set(raySquares));
          if (safeSpot) {
            board[safeSpot.r][safeSpot.c] = piece;
            board[r][c] = null;
            moved.push({ from: bSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
          }
        } else {
          board[r][c] = null;
          destroyed.push({ square: bSq, type: piece.type, color: piece.color });
        }
      }

      room.effects.scorched = { squares: raySquares, turnsLeft: 4 };
      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: raySquares[raySquares.length - 1] };
      room.moveHistory.push({ san: `🟣 Tử Thức →${raySquares[raySquares.length - 1]}`, color: playerColor, from: sourceSquare, to: raySquares[raySquares.length - 1] });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'gojo', sourceSquare, beamSquares: [sourceSquare, ...raySquares], destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 3. GOJO: UNLIMITED VOID
    if (skill === 'gojo_void') {
      if (awk.charKey !== 'gojo') return cb?.({ ok: false, error: 'Cần chọn Gojo!' });
      const squares = get3x3CenteredSquares(sourceSquare);
      room.effects.domains = room.effects.domains.filter((d) => !(d.casterId === awk.id && d.type === 'void'));
      room.effects.domains.push({ id: randomId(4), type: 'void', owner: playerColor, casterId: awk.id, centerSquare: sourceSquare, squares, turnsLeft: 5 });
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: sourceSquare };
      room.moveHistory.push({ san: `🌌 Vô Lượng (${sourceSquare})`, color: playerColor, from: sourceSquare, to: sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'gojo', sourceSquare, squares });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 4. DIO: ZA WARUDO
    if (skill === 'dio_zawarudo') {
      if (awk.charKey !== 'dio') return cb?.({ ok: false, error: 'Cần chọn DIO!' });
      room.effects.zaWarudo = { color: playerColor, movesLeft: 2, sourceSquare, casterId: awk.id };
      awk.cooldowns[skill] = cdVal;
      room.lastMove = { from: sourceSquare, to: sourceSquare };
      room.moveHistory.push({ san: `⏱ ZA WARUDO!`, color: playerColor, from: sourceSquare, to: sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'dio', sourceSquare, movesLeft: 2 });
      syncEntitiesWithBoard(room);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 5. DIO: ROAD ROLLER
    if (skill === 'dio_roadroller') {
      if (awk.charKey !== 'dio') return cb?.({ ok: false, error: 'Cần chọn DIO!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Xe Lu chỉ thả được trong tầm 3 ô quanh DIO!' });
      }
      const { squares, topLeft } = build2x2Squares(targetSquare);
      const zoneSet = new Set(squares);

      for (const zSq of squares) {
        if (zSq === sourceSquare) continue;
        const { r, c } = squareToRC(zSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, zSq, playerColor)) { blockedByInfinity.push(zSq); continue; }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, zoneSet);
          if (safeSpot) {
            board[safeSpot.r][safeSpot.c] = piece;
            board[r][c] = null;
            moved.push({ from: zSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
          }
          continue;
        }
        board[r][c] = null;
        destroyed.push({ square: zSq, type: piece.type, color: piece.color });
      }

      let landingSq = sourceSquare;
      if (!zoneSet.has(sourceSquare)) {
        for (const zSq of squares) {
          const { r, c } = squareToRC(zSq);
          if (!board[r][c]) {
            const srcRC = squareToRC(sourceSquare);
            if (!(board[srcRC.r][srcRC.c]?.type === 'p' && (r === 0 || r === 7))) {
              board[r][c] = board[srcRC.r][srcRC.c];
              board[srcRC.r][srcRC.c] = null;
              moved.push({ from: sourceSquare, to: zSq, type: board[r][c].type });
              landingSq = zSq;
              break;
            }
          }
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      (room.awakenedSquares[landingSq] || awk).cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: landingSq };
      room.moveHistory.push({ san: `🚧 Xe Lu (${topLeft})`, color: playerColor, from: sourceSquare, to: landingSq });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'dio', sourceSquare, landingSquare: landingSq, topLeft, squares, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 6. DIO: CHECKMATE KNIVES
    if (skill === 'dio_knives') {
      if (awk.charKey !== 'dio') return cb?.({ ok: false, error: 'Cần chọn DIO!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Phi Dao chỉ phóng được trong tầm 3 ô quanh DIO!' });
      }
      const { r, c } = squareToRC(targetSquare);
      const target = board[r]?.[c];
      if (!target || target.color !== enemyColor || target.type === 'k') {
        return cb?.({ ok: false, error: 'Chọn 1 quân địch (trừ Vua) trong tầm 3 ô!' });
      }
      if (isProtectedByEnemyInfinity(room, targetSquare, playerColor)) blockedByInfinity.push(targetSquare);
      else { board[r][c] = null; destroyed.push({ square: targetSquare, type: target.type, color: target.color }); }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🔪 Phi Dao x${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'dio', sourceSquare, targetSquare, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 7. SUKUNA: MALEVOLENT SHRINE
    if (skill === 'sukuna_shrine') {
      if (awk.charKey !== 'sukuna') return cb?.({ ok: false, error: 'Cần chọn Sukuna!' });
      const squares = get3x3CenteredSquares(sourceSquare);
      room.effects.domains = room.effects.domains.filter((d) => !(d.casterId === awk.id && d.type === 'shrine'));
      room.effects.domains.push({ id: randomId(4), type: 'shrine', owner: playerColor, casterId: awk.id, centerSquare: sourceSquare, squares, turnsLeft: 7 });

      for (const sSq of squares) {
        const { r, c } = squareToRC(sSq);
        const piece = board[r][c];
        if (piece && piece.color === enemyColor && piece.type !== 'k') {
          board[r][c] = null;
          destroyed.push({ square: sSq, type: piece.type, color: piece.color });
        }
      }

      if (destroyed.length > 0) {
        room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
        remapEntitiesAfterEvents(room, destroyed, []);
      }
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: sourceSquare };
      room.moveHistory.push({ san: `⛩️ Phục Ma (${sourceSquare})`, color: playerColor, from: sourceSquare, to: sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'sukuna', sourceSquare, squares, destroyed });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 8. SUKUNA: DISMANTLE
    if (skill === 'sukuna_dismantle') {
      if (awk.charKey !== 'sukuna') return cb?.({ ok: false, error: 'Cần chọn Sukuna!' });
      const diagRay = buildRayFromSource(sourceSquare, targetSquare, 'diag', 7);
      if (diagRay.length === 0) return cb?.({ ok: false, error: 'Trảm/Bát bắn theo 4 đường chéo từ Sukuna!' });

      let hitCount = 0;
      for (const dSq of diagRay) {
        if (hitCount >= 2) break;
        const { r, c } = squareToRC(dSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, dSq, playerColor)) { blockedByInfinity.push(dSq); hitCount++; continue; }
        board[r][c] = null;
        destroyed.push({ square: dSq, type: piece.type, color: piece.color });
        hitCount++;
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: diagRay[diagRay.length - 1] };
      room.moveHistory.push({ san: `⚔️ Trảm →${diagRay[diagRay.length - 1]}`, color: playerColor, from: sourceSquare, to: diagRay[diagRay.length - 1] });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'sukuna', sourceSquare, raySquares: [sourceSquare, ...diagRay], destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 9. SUKUNA: FUGA
    if (skill === 'sukuna_fuga') {
      if (awk.charKey !== 'sukuna') return cb?.({ ok: false, error: 'Cần chọn Sukuna!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 4) {
        return cb?.({ ok: false, error: 'Hỏa Tiễn Khai có tầm bắn tối đa 4 ô!' });
      }
      const hasActiveShrine = room.effects.domains.some((d) => d.casterId === awk.id && d.type === 'shrine');
      const blastSquares = hasActiveShrine
        ? get3x3CenteredSquares(targetSquare)
        : [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].map(([dr, dc]) => {
            const t = squareToRC(targetSquare);
            return rcToSquare(t.r + dr, t.c + dc);
          }).filter(Boolean);

      for (const fSq of blastSquares) {
        const { r, c } = squareToRC(fSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (!hasActiveShrine && isProtectedByEnemyInfinity(room, fSq, playerColor)) { blockedByInfinity.push(fSq); continue; }
        board[r][c] = null;
        destroyed.push({ square: fSq, type: piece.type, color: piece.color });
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🔥 Khai (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'sukuna', sourceSquare, targetSquare, blastSquares, empoweredByShrine: hasActiveShrine, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 10. SAITAMA: SERIOUS PUNCH
    if (skill === 'saitama_serious_punch') {
      if (awk.charKey !== 'saitama') return cb?.({ ok: false, error: 'Cần chọn Saitama!' });
      const punchRay = buildRayFromSource(sourceSquare, targetSquare, 'ortho', 3);
      if (punchRay.length === 0) return cb?.({ ok: false, error: 'Chọn 1 hướng thẳng từ Saitama!' });

      for (const pSq of punchRay) {
        const { r, c } = squareToRC(pSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, pSq, playerColor)) { blockedByInfinity.push(pSq); continue; }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, new Set(punchRay));
          if (safeSpot) { board[safeSpot.r][safeSpot.c] = piece; board[r][c] = null; moved.push({ from: pSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' }); }
        } else {
          board[r][c] = null;
          destroyed.push({ square: pSq, type: piece.type, color: piece.color });
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: punchRay[punchRay.length - 1] };
      room.moveHistory.push({ san: `👊 Đấm Nghiêm Túc →${punchRay[punchRay.length - 1]}`, color: playerColor, from: sourceSquare, to: punchRay[punchRay.length - 1] });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'saitama', sourceSquare, raySquares: [sourceSquare, ...punchRay], destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 11. SAITAMA: SERIOUS TABLE FLIP
    if (skill === 'saitama_flip') {
      if (awk.charKey !== 'saitama') return cb?.({ ok: false, error: 'Cần chọn Saitama!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 2) {
        return cb?.({ ok: false, error: 'Lật Bàn chỉ dùng trong tầm <= 2 ô quanh Saitama!' });
      }
      const { squares, centerSq } = build3x3ClampedSquares(targetSquare);
      const zoneSet = new Set(squares);

      const victims = [];
      for (const fSq of squares) {
        if (fSq === sourceSquare) continue;
        const { r, c } = squareToRC(fSq);
        const piece = board[r][c];
        if (piece && piece.color === enemyColor) victims.push({ sq: fSq, r, c, piece });
      }
      for (const v of victims) {
        if (isProtectedByEnemyInfinity(room, v.sq, playerColor)) { blockedByInfinity.push(v.sq); continue; }
        if (v.piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, v.r, v.c, false, zoneSet);
          if (safeSpot) { board[safeSpot.r][safeSpot.c] = v.piece; board[v.r][v.c] = null; moved.push({ from: v.sq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' }); }
          continue;
        }
        const flingOff = Math.random() < 0.65;
        if (!flingOff) {
          const validEmpty = [];
          for (let nr = 0; nr < 8; nr++) {
            if (v.piece.type === 'p' && (nr === 0 || nr === 7)) continue;
            for (let nc = 0; nc < 8; nc++) {
              const candSq = rcToSquare(nr, nc);
              if (!board[nr][nc] && !zoneSet.has(candSq)) validEmpty.push({ r: nr, c: nc });
            }
          }
          if (validEmpty.length > 0) {
            const pick = validEmpty[Math.floor(Math.random() * validEmpty.length)];
            board[pick.r][pick.c] = v.piece;
            board[v.r][v.c] = null;
            moved.push({ from: v.sq, to: rcToSquare(pick.r, pick.c), type: v.piece.type });
            continue;
          }
        }
        board[v.r][v.c] = null;
        destroyed.push({ square: v.sq, type: v.piece.type, color: v.piece.color });
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: centerSq };
      room.moveHistory.push({ san: `💥 Lật Bàn (${centerSq})`, color: playerColor, from: sourceSquare, to: centerSq });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'saitama', sourceSquare, centerSquare: centerSq, squares, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 12. MADARA: KATON GOUKA MEKKYAKU (2-deep x 3-wide Fire Wall)
    if (skill === 'madara_fireball') {
      if (awk.charKey !== 'madara') return cb?.({ ok: false, error: 'Cần chọn Madara!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Chọn hướng bắn Hỏa Độn trong tầm 3 ô!' });
      }
      const fireSquares = buildFireWallSquares(sourceSquare, targetSquare);
      if (fireSquares.length === 0) return cb?.({ ok: false, error: 'Chọn hướng trước mặt Madara!' });

      for (const fSq of fireSquares) {
        const { r, c } = squareToRC(fSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, fSq, playerColor)) { blockedByInfinity.push(fSq); continue; }
        board[r][c] = null;
        destroyed.push({ square: fSq, type: piece.type, color: piece.color });
      }

      room.effects.scorched = { squares: fireSquares, turnsLeft: 4 };
      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🔥 Hào Hỏa Diệt Khước`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'madara', sourceSquare, targetSquare, fireSquares, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 13. MADARA: TENGAI SHINSEI METEOR (3x3 Meteor within Range <= 4)
    if (skill === 'madara_meteor') {
      if (awk.charKey !== 'madara') return cb?.({ ok: false, error: 'Cần chọn Madara!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 4) {
        return cb?.({ ok: false, error: 'Thiên Thạch chỉ triệu hồi trong tầm 4 ô!' });
      }
      const { squares, centerSq } = build3x3ClampedSquares(targetSquare);
      const zoneSet = new Set(squares);

      for (const mSq of squares) {
        if (mSq === sourceSquare) continue;
        const { r, c } = squareToRC(mSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, mSq, playerColor)) { blockedByInfinity.push(mSq); continue; }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, zoneSet);
          if (safeSpot) { board[safeSpot.r][safeSpot.c] = piece; board[r][c] = null; moved.push({ from: mSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' }); }
          continue;
        }
        board[r][c] = null;
        destroyed.push({ square: mSq, type: piece.type, color: piece.color });
      }

      room.effects.scorched = { squares, turnsLeft: 4 };
      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: centerSq };
      room.moveHistory.push({ san: `☄️ Thiên Thạch (${centerSq})`, color: playerColor, from: sourceSquare, to: centerSq });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'madara', sourceSquare, centerSquare: centerSq, squares, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 14. LUFFY GEAR 5: KAMINARI (Destroy Target <= 4 + Chain Stun 2 Adjacent Enemies!)
    if (skill === 'luffy_lightning') {
      if (awk.charKey !== 'luffy') return cb?.({ ok: false, error: 'Cần chọn Luffy!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 4) {
        return cb?.({ ok: false, error: 'Thần Sấm chỉ giáng trong tầm 4 ô!' });
      }
      const { r, c } = squareToRC(targetSquare);
      const target = board[r]?.[c];
      if (!target || target.color !== enemyColor || target.type === 'k') {
        return cb?.({ ok: false, error: 'Chọn 1 quân địch (trừ Vua) trong tầm 4 ô!' });
      }

      if (isProtectedByEnemyInfinity(room, targetSquare, playerColor)) {
        blockedByInfinity.push(targetSquare);
      } else {
        board[r][c] = null;
        destroyed.push({ square: targetSquare, type: target.type, color: target.color });
      }

      // Chain stun up to 2 adjacent enemy non-King pieces for 1 enemy turn (2 half-moves)
      const stunned = [];
      for (const adjSq of getAdjacentSquares(targetSquare)) {
        if (stunned.length >= 2) break;
        const adjRC = squareToRC(adjSq);
        const adjPiece = board[adjRC.r]?.[adjRC.c];
        if (adjPiece && adjPiece.color === enemyColor && adjPiece.type !== 'k') {
          room.effects.effectStuns[adjSq] = { color: enemyColor, turnsLeft: 2 };
          stunned.push(adjSq);
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `⚡ Kaminari x${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'luffy', sourceSquare, targetSquare, stunned, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 15. LUFFY GEAR 5: BAJRANG GUN (Crush Target <= 3 + Bounce Surrounding 3x3 Away!)
    if (skill === 'luffy_bajrang') {
      if (awk.charKey !== 'luffy') return cb?.({ ok: false, error: 'Cần chọn Luffy!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Bajrang Gun chỉ đấm trong tầm 3 ô quanh Luffy!' });
      }

      const centerRC = squareToRC(targetSquare);
      const centerPiece = board[centerRC.r]?.[centerRC.c];
      if (centerPiece && centerPiece.color === enemyColor && centerPiece.type !== 'k') {
        if (isProtectedByEnemyInfinity(room, targetSquare, playerColor)) blockedByInfinity.push(targetSquare);
        else {
          board[centerRC.r][centerRC.c] = null;
          destroyed.push({ square: targetSquare, type: centerPiece.type, color: centerPiece.color });
        }
      }

      const areaSquares = get3x3CenteredSquares(targetSquare);
      for (const adjSq of getAdjacentSquares(targetSquare)) {
        const { r, c } = squareToRC(adjSq);
        const p = board[r][c];
        if (!p || p.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, adjSq, playerColor)) continue;

        const pushR = r + Math.sign(r - centerRC.r);
        const pushC = c + Math.sign(c - centerRC.c);
        const destSq = rcToSquare(pushR, pushC);
        if (destSq && !board[pushR][pushC] && !(p.type === 'p' && (pushR === 0 || pushR === 7))) {
          board[pushR][pushC] = p;
          board[r][c] = null;
          moved.push({ from: adjSq, to: destSq, type: p.type });
        } else if (p.type !== 'k') {
          board[r][c] = null;
          destroyed.push({ square: adjSq, type: p.type, color: p.color });
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🥊 Bajrang Gun (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'luffy', sourceSquare, targetSquare, squares: areaSquares, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 16. GOKU: INSTANT TRANSMISSION (Teleport to Empty Square <= 5 + Shockwave Strike 1 Adjacent Enemy!)
    if (skill === 'goku_teleport') {
      if (awk.charKey !== 'goku') return cb?.({ ok: false, error: 'Cần chọn Goku!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 5) {
        return cb?.({ ok: false, error: 'Dịch Chuyển Tức Thời tối đa 5 ô!' });
      }
      const dstRC = squareToRC(targetSquare);
      if (board[dstRC.r][dstRC.c]) {
        return cb?.({ ok: false, error: 'Hãy chọn 1 ô trống để Dịch Chuyển tới!' });
      }
      const srcRC = squareToRC(sourceSquare);
      const gokuPiece = board[srcRC.r][srcRC.c];
      if (gokuPiece.type === 'p' && (dstRC.r === 0 || dstRC.r === 7)) {
        return cb?.({ ok: false, error: 'Tốt không thể dịch chuyển lên hàng 1/8!' });
      }

      board[dstRC.r][dstRC.c] = gokuPiece;
      board[srcRC.r][srcRC.c] = null;
      moved.push({ from: sourceSquare, to: targetSquare, type: gokuPiece.type });

      // Shockwave-strike up to 1 adjacent enemy non-King piece next to landing square
      for (const adjSq of getAdjacentSquares(targetSquare)) {
        const adjRC = squareToRC(adjSq);
        const victim = board[adjRC.r]?.[adjRC.c];
        if (victim && victim.color === enemyColor && victim.type !== 'k') {
          if (isProtectedByEnemyInfinity(room, adjSq, playerColor)) { blockedByInfinity.push(adjSq); break; }
          board[adjRC.r][adjRC.c] = null;
          destroyed.push({ square: adjSq, type: victim.type, color: victim.color });
          break;
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      (room.awakenedSquares[targetSquare] || awk).cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `⚡ Dịch Chuyển →${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'goku', sourceSquare, targetSquare, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 17. GOKU: KAMEHAMEHA (8-Direction Ray From Goku)
    if (skill === 'goku_kamehameha') {
      if (awk.charKey !== 'goku') return cb?.({ ok: false, error: 'Cần chọn Goku!' });
      const raySquares = buildRayFromSource(sourceSquare, targetSquare, 'any8', 7);
      if (raySquares.length === 0) return cb?.({ ok: false, error: 'Chọn 1 trong 8 hướng bắn Kamehameha!' });

      for (const kSq of raySquares) {
        const { r, c } = squareToRC(kSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, kSq, playerColor)) { blockedByInfinity.push(kSq); continue; }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, new Set(raySquares));
          if (safeSpot) { board[safeSpot.r][safeSpot.c] = piece; board[r][c] = null; moved.push({ from: kSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' }); }
        } else {
          board[r][c] = null;
          destroyed.push({ square: kSq, type: piece.type, color: piece.color });
        }
      }

      room.effects.scorched = { squares: raySquares, turnsLeft: 3 };
      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: raySquares[raySquares.length - 1] };
      room.moveHistory.push({ san: `🌊 Kamehameha →${raySquares[raySquares.length - 1]}`, color: playerColor, from: sourceSquare, to: raySquares[raySquares.length - 1] });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'goku', sourceSquare, beamSquares: [sourceSquare, ...raySquares], destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 18. SUNG JIN-WOO: MUTILATE (Dash <= 2 onto Enemy Non-King & Assassinate!)
    if (skill === 'jinwoo_mutilate') {
      if (awk.charKey !== 'jinwoo') return cb?.({ ok: false, error: 'Cần chọn Sung Jin-Woo!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 2) {
        return cb?.({ ok: false, error: 'Đoạt Mệnh chỉ ám sát được địch trong tầm 2 ô!' });
      }
      const dstRC = squareToRC(targetSquare);
      const victim = board[dstRC.r]?.[dstRC.c];
      if (!victim || victim.color !== enemyColor || victim.type === 'k') {
        return cb?.({ ok: false, error: 'Chọn 1 quân địch (trừ Vua) trong tầm 2 ô!' });
      }
      const srcRC = squareToRC(sourceSquare);
      const caster = board[srcRC.r][srcRC.c];
      if (caster.type === 'p' && (dstRC.r === 0 || dstRC.r === 7)) {
        return cb?.({ ok: false, error: 'Quân Tốt không thể lướt lên hàng 1/8 bằng Đoạt Mệnh!' });
      }

      if (isProtectedByEnemyInfinity(room, targetSquare, playerColor)) {
        blockedByInfinity.push(targetSquare);
      } else {
        destroyed.push({ square: targetSquare, type: victim.type, color: victim.color });
        board[dstRC.r][dstRC.c] = caster;
        board[srcRC.r][srcRC.c] = null;
        moved.push({ from: sourceSquare, to: targetSquare, type: caster.type });
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      (room.awakenedSquares[targetSquare] || awk).cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🗡️ Đoạt Mệnh x${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'jinwoo', sourceSquare, targetSquare, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // 19. SUNG JIN-WOO: ARISE (Summon up to 2 Shadow Soldiers in Empty Adjacent Squares!)
    if (skill === 'jinwoo_arise') {
      if (awk.charKey !== 'jinwoo') return cb?.({ ok: false, error: 'Cần chọn Sung Jin-Woo!' });
      const spawned = [];
      for (const adjSq of getAdjacentSquares(sourceSquare)) {
        if (spawned.length >= 2) break;
        const { r, c } = squareToRC(adjSq);
        if (board[r][c]) continue;
        // First Shadow Soldier is a Shadow Knight ('n'), second is a Shadow Pawn ('p') if valid rank
        const summonType = spawned.length === 0 ? 'n' : (r > 0 && r < 7 ? 'p' : 'n');
        board[r][c] = { type: summonType, color: playerColor };
        room.shadowSoldiers[adjSq] = playerColor;
        spawned.push({ square: adjSq, type: summonType });
      }

      if (spawned.length === 0) {
        return cb?.({ ok: false, error: 'Không có ô trống quanh Jin-Woo để triệu hồi Quân Bóng Tối!' });
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      syncEntitiesWithBoard(room);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: spawned[0].square };
      room.moveHistory.push({ san: `👁️ ARISE! (+${spawned.length} Bóng)`, color: playerColor, from: sourceSquare, to: spawned[0].square });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'jinwoo', sourceSquare, spawned });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // === 24 CANON NOVEL CHARACTER SKILLS ===

    // N1. TRẦN THANH HOÀNG: XUNG KÍCH "ĐẨY" (3x3 Knockback + Crush on Wall/Obstacle)
    if (skill === 'thanhhoang_push') {
      if (awk.charKey !== 'thanhhoang') return cb?.({ ok: false, error: 'Cần chọn Trần Thanh Hoàng!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 2) {
        return cb?.({ ok: false, error: 'Chọn ô mục tiêu trong tầm 2 ô quanh Thanh Hoàng!' });
      }
      const areaSquares = get3x3CenteredSquares(targetSquare);
      const sRC = squareToRC(sourceSquare);
      const tRC = squareToRC(targetSquare);
      const ordered = [...getAdjacentSquares(targetSquare), targetSquare];

      for (const zSq of ordered) {
        if (!areaSquares.includes(zSq) || zSq === sourceSquare) continue;
        const { r, c } = squareToRC(zSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, zSq, playerColor)) {
          blockedByInfinity.push(zSq);
          continue;
        }
        const pDr = zSq === targetSquare ? Math.sign(tRC.r - sRC.r) : Math.sign(r - tRC.r);
        const pDc = zSq === targetSquare ? Math.sign(tRC.c - sRC.c) : Math.sign(c - tRC.c);
        const destR = r + pDr;
        const destC = c + pDc;
        const destSq = rcToSquare(destR, destC);

        if (destSq && !board[destR][destC] && !(piece.type === 'p' && (destR === 0 || destR === 7))) {
          board[destR][destC] = piece;
          board[r][c] = null;
          moved.push({ from: zSq, to: destSq, type: piece.type });
        } else if (piece.type !== 'k') {
          board[r][c] = null;
          destroyed.push({ square: zSq, type: piece.type, color: piece.color });
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `💥 Đẩy (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'thanhhoang', sourceSquare, targetSquare, squares: areaSquares, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N2. TRẦN THANH HOÀNG: PHÁP CỤ NHIỄU LOẠN + GIÁP PHI NEWTON
    if (skill === 'thanhhoang_antimagic') {
      if (awk.charKey !== 'thanhhoang') return cb?.({ ok: false, error: 'Cần chọn Trần Thanh Hoàng!' });
      const squares = get3x3CenteredSquares(sourceSquare);
      room.effects.domains = room.effects.domains.filter((d) => !(d.casterId === awk.id && d.type === 'antimagic'));
      room.effects.domains.push({ id: randomId(4), type: 'antimagic', owner: playerColor, casterId: awk.id, centerSquare: sourceSquare, squares, turnsLeft: 6 });
      room.effects.infinityShields[sourceSquare] = { color: playerColor, turnsLeft: 4, kind: 'newton' };
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: sourceSquare };
      room.moveHistory.push({ san: `🔮 Nhiễu Loạn (${sourceSquare})`, color: playerColor, from: sourceSquare, to: sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'thanhhoang', sourceSquare, squares });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N3. TRẦN THANH HOÀNG: TRIỆU HỒI VENGAN (Sweep 1x3 + Summon Serpent Knight)
    if (skill === 'thanhhoang_vengan') {
      if (awk.charKey !== 'thanhhoang') return cb?.({ ok: false, error: 'Cần chọn Trần Thanh Hoàng!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Chọn ô trong tầm 3 ô quanh Thanh Hoàng để triệu hồi Vengan!' });
      }
      const sweepSquares = buildVenganSweepSquares(sourceSquare, targetSquare);
      const sweepSet = new Set(sweepSquares);

      for (const sSq of sweepSquares) {
        const { r, c } = squareToRC(sSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, sSq, playerColor)) {
          blockedByInfinity.push(sSq);
          continue;
        }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, sweepSet);
          if (safeSpot) {
            board[safeSpot.r][safeSpot.c] = piece;
            board[r][c] = null;
            moved.push({ from: sSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
          }
        } else {
          board[r][c] = null;
          destroyed.push({ square: sSq, type: piece.type, color: piece.color });
        }
      }

      const spawned = [];
      const spawnCandidates = [targetSquare, ...sweepSquares.filter((sq) => sq !== targetSquare)];
      for (const spSq of spawnCandidates) {
        const { r, c } = squareToRC(spSq);
        if (!board[r][c]) {
          board[r][c] = { type: 'n', color: playerColor };
          spawned.push({ square: spSq, type: 'n', kind: 'vengan' });
          break;
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      for (const sp of spawned) {
        room.spiritUnits[sp.square] = { color: playerColor, kind: 'vengan' };
      }
      syncEntitiesWithBoard(room);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🐍 Vengan (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'thanhhoang', sourceSquare, targetSquare, sweepSquares, spawned, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N4. HELENA: TRẠNG THÁI HƯ ẢNH (3 Turns Intangibility)
    if (skill === 'helena_phantom') {
      if (awk.charKey !== 'helena') return cb?.({ ok: false, error: 'Cần chọn Helena!' });
      room.effects.infinityShields[sourceSquare] = { color: playerColor, turnsLeft: 6, kind: 'phantom' };
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: sourceSquare };
      room.moveHistory.push({ san: `👻 Hư Ảnh (${sourceSquare})`, color: playerColor, from: sourceSquare, to: sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'helena', sourceSquare });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N5. HELENA: BẠO QUANG – XUYÊN PHÁ (8-Dir Ray: Destroy up to 2 Enemies + Cleanse Allies)
    if (skill === 'helena_lightbeam') {
      if (awk.charKey !== 'helena') return cb?.({ ok: false, error: 'Cần chọn Helena!' });
      const raySquares = buildRayFromSource(sourceSquare, targetSquare, 'any8', 7);
      if (raySquares.length === 0) return cb?.({ ok: false, error: 'Chọn 1 trong 8 hướng phóng Bạo Quang!' });

      const cleansed = [];
      let hitCount = 0;
      for (const bSq of raySquares) {
        const { r, c } = squareToRC(bSq);
        const piece = board[r][c];
        if (!piece) continue;
        if (piece.color === playerColor) {
          if (room.effects.effectStuns[bSq] || room.effects.effectSilences[bSq]) {
            delete room.effects.effectStuns[bSq];
            delete room.effects.effectSilences[bSq];
            cleansed.push(bSq);
          }
          continue;
        }
        if (hitCount >= 2 || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, bSq, playerColor)) {
          blockedByInfinity.push(bSq);
          hitCount++;
          continue;
        }
        board[r][c] = null;
        destroyed.push({ square: bSq, type: piece.type, color: piece.color });
        hitCount++;
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: raySquares[raySquares.length - 1] };
      room.moveHistory.push({ san: `✨ Bạo Quang →${raySquares[raySquares.length - 1]}`, color: playerColor, from: sourceSquare, to: raySquares[raySquares.length - 1] });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'helena', sourceSquare, beamSquares: [sourceSquare, ...raySquares], cleansed, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N6. HELENA: VƯỜN HOA BỈ NGẠN (3x3 Caster-Following Stun Domain)
    if (skill === 'helena_bingan') {
      if (awk.charKey !== 'helena') return cb?.({ ok: false, error: 'Cần chọn Helena!' });
      const squares = get3x3CenteredSquares(sourceSquare);
      room.effects.domains = room.effects.domains.filter((d) => !(d.casterId === awk.id && d.type === 'bingan'));
      room.effects.domains.push({ id: randomId(4), type: 'bingan', owner: playerColor, casterId: awk.id, centerSquare: sourceSquare, squares, turnsLeft: 5 });
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: sourceSquare };
      room.moveHistory.push({ san: `🌺 Bỉ Ngạn (${sourceSquare})`, color: playerColor, from: sourceSquare, to: sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'helena', sourceSquare, squares });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N7. VINCENT: BĂNG KIẾM TÂM CHIẾN Ý (Dash <= 2, Assassinate + Freeze 1 Adjacent)
    if (skill === 'vincent_icesword') {
      if (awk.charKey !== 'vincent') return cb?.({ ok: false, error: 'Cần chọn Vincent Ethans!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 2) {
        return cb?.({ ok: false, error: 'Băng Kiếm chỉ lướt chém được địch trong tầm 2 ô!' });
      }
      const dstRC = squareToRC(targetSquare);
      const victim = board[dstRC.r]?.[dstRC.c];
      if (!victim || victim.color !== enemyColor || victim.type === 'k') {
        return cb?.({ ok: false, error: 'Chọn 1 quân địch (trừ Vua) trong tầm 2 ô!' });
      }
      const srcRC = squareToRC(sourceSquare);
      const caster = board[srcRC.r][srcRC.c];
      if (caster.type === 'p' && (dstRC.r === 0 || dstRC.r === 7)) {
        return cb?.({ ok: false, error: 'Quân Tốt không thể lướt lên hàng 1/8!' });
      }

      if (isProtectedByEnemyInfinity(room, targetSquare, playerColor)) {
        blockedByInfinity.push(targetSquare);
      } else {
        destroyed.push({ square: targetSquare, type: victim.type, color: victim.color });
        board[dstRC.r][dstRC.c] = caster;
        board[srcRC.r][srcRC.c] = null;
        moved.push({ from: sourceSquare, to: targetSquare, type: caster.type });
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);

      const stunned = [];
      for (const adjSq of getAdjacentSquares(targetSquare)) {
        const adjRC = squareToRC(adjSq);
        const adjPiece = board[adjRC.r]?.[adjRC.c];
        if (adjPiece && adjPiece.color === enemyColor && adjPiece.type !== 'k' && !isProtectedByEnemyInfinity(room, adjSq, playerColor)) {
          room.effects.effectStuns[adjSq] = { color: enemyColor, turnsLeft: 2 };
          stunned.push(adjSq);
          break;
        }
      }
      syncEntitiesWithBoard(room);

      (room.awakenedSquares[targetSquare] || awk).cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `❄️ Băng Kiếm x${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'vincent', sourceSquare, targetSquare, stunned, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N8. VINCENT: ĐẠI BĂNG LONG GLACIER (2x2 Slam: Destroy <=2 + Freeze)
    if (skill === 'vincent_glacier') {
      if (awk.charKey !== 'vincent') return cb?.({ ok: false, error: 'Cần chọn Vincent Ethans!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Glacier chỉ đập trong tầm 3 ô quanh Vincent!' });
      }
      const { squares, topLeft } = build2x2Squares(targetSquare);
      const zoneSet = new Set(squares);
      let destroyCount = 0;
      const toFreeze = [];

      for (const zSq of squares) {
        if (zSq === sourceSquare) continue;
        const { r, c } = squareToRC(zSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, zSq, playerColor)) {
          blockedByInfinity.push(zSq);
          continue;
        }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, zoneSet);
          if (safeSpot) {
            board[safeSpot.r][safeSpot.c] = piece;
            board[r][c] = null;
            moved.push({ from: zSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
          }
        } else if (destroyCount < 2) {
          board[r][c] = null;
          destroyed.push({ square: zSq, type: piece.type, color: piece.color });
          destroyCount++;
        } else {
          toFreeze.push(zSq);
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);

      const stunned = [];
      for (const sq of toFreeze) {
        room.effects.effectStuns[sq] = { color: enemyColor, turnsLeft: 2 };
        stunned.push(sq);
      }
      for (const adjSq of getAdjacentSquares(targetSquare)) {
        if (zoneSet.has(adjSq)) continue;
        const adjRC = squareToRC(adjSq);
        const adjP = board[adjRC.r]?.[adjRC.c];
        if (adjP && adjP.color === enemyColor && adjP.type !== 'k' && !isProtectedByEnemyInfinity(room, adjSq, playerColor)) {
          room.effects.effectStuns[adjSq] = { color: enemyColor, turnsLeft: 2 };
          stunned.push(adjSq);
          break;
        }
      }
      syncEntitiesWithBoard(room);

      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🐉 Glacier (${topLeft})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'vincent', sourceSquare, targetSquare, topLeft, squares, stunned, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N9. VINCENT: KỶ NGUYÊN BĂNG HÀ (3x3: Shatter Center + 2-Turn Freeze Around)
    if (skill === 'vincent_iceage') {
      if (awk.charKey !== 'vincent') return cb?.({ ok: false, error: 'Cần chọn Vincent Ethans!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Kỷ Nguyên Băng Hà chỉ giáng trong tầm 3 ô!' });
      }
      const squares = get3x3CenteredSquares(targetSquare);
      const zoneSet = new Set(squares);
      const freezeCandidates = [];

      for (const iSq of squares) {
        if (iSq === sourceSquare) continue;
        const { r, c } = squareToRC(iSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, iSq, playerColor)) {
          blockedByInfinity.push(iSq);
          continue;
        }
        if (iSq === targetSquare) {
          if (piece.type === 'k') {
            const safeSpot = findNearestEmptySquare(board, r, c, false, zoneSet);
            if (safeSpot) {
              board[safeSpot.r][safeSpot.c] = piece;
              board[r][c] = null;
              moved.push({ from: iSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
            }
          } else {
            board[r][c] = null;
            destroyed.push({ square: iSq, type: piece.type, color: piece.color });
          }
        } else if (piece.type !== 'k') {
          freezeCandidates.push(iSq);
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);

      const stunned = [];
      for (const fSq of freezeCandidates) {
        room.effects.effectStuns[fSq] = { color: enemyColor, turnsLeft: 4 };
        stunned.push(fSq);
      }
      syncEntitiesWithBoard(room);

      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🌨️ Băng Hà (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'vincent', sourceSquare, targetSquare, squares, stunned, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N10. AERION: TIA SẤM PHẪN NỘ (Destroy <= 4 + Stun up to 2 Adjacent)
    if (skill === 'aerion_thunder') {
      if (awk.charKey !== 'aerion') return cb?.({ ok: false, error: 'Cần chọn Aerion Valoris!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 4) {
        return cb?.({ ok: false, error: 'Tia Sấm chỉ giáng trong tầm 4 ô!' });
      }
      const { r, c } = squareToRC(targetSquare);
      const target = board[r]?.[c];
      if (!target || target.color !== enemyColor || target.type === 'k') {
        return cb?.({ ok: false, error: 'Chọn 1 quân địch (trừ Vua) trong tầm 4 ô!' });
      }
      if (isProtectedByEnemyInfinity(room, targetSquare, playerColor)) {
        blockedByInfinity.push(targetSquare);
      } else {
        board[r][c] = null;
        destroyed.push({ square: targetSquare, type: target.type, color: target.color });
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);

      const stunned = [];
      for (const adjSq of getAdjacentSquares(targetSquare)) {
        if (stunned.length >= 2) break;
        const adjRC = squareToRC(adjSq);
        const adjPiece = board[adjRC.r]?.[adjRC.c];
        if (adjPiece && adjPiece.color === enemyColor && adjPiece.type !== 'k' && !isProtectedByEnemyInfinity(room, adjSq, playerColor)) {
          room.effects.effectStuns[adjSq] = { color: enemyColor, turnsLeft: 2 };
          stunned.push(adjSq);
        }
      }
      syncEntitiesWithBoard(room);

      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `⚡ Tia Sấm x${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'aerion', sourceSquare, targetSquare, stunned, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N11. AERION: SALAMANDER – ĐẠI HỎA NGUYÊN THỦY (2x3 Fire Wall)
    if (skill === 'aerion_salamander') {
      if (awk.charKey !== 'aerion') return cb?.({ ok: false, error: 'Cần chọn Aerion Valoris!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Chọn hướng phun lửa Salamander trong tầm 3 ô!' });
      }
      const fireSquares = buildFireWallSquares(sourceSquare, targetSquare);
      if (fireSquares.length === 0) return cb?.({ ok: false, error: 'Chọn hướng trước mặt Aerion!' });

      for (const fSq of fireSquares) {
        const { r, c } = squareToRC(fSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, fSq, playerColor)) { blockedByInfinity.push(fSq); continue; }
        board[r][c] = null;
        destroyed.push({ square: fSq, type: piece.type, color: piece.color });
      }

      room.effects.scorched = { squares: fireSquares, turnsLeft: 4 };
      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🔥 Salamander (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'aerion', sourceSquare, targetSquare, fireSquares, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N12. AERION: VỤ NỔ PLASMA (+ Cross Blast <= 4)
    if (skill === 'aerion_plasma') {
      if (awk.charKey !== 'aerion') return cb?.({ ok: false, error: 'Cần chọn Aerion Valoris!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 4) {
        return cb?.({ ok: false, error: 'Vụ Nổ Plasma có tầm bắn tối đa 4 ô!' });
      }
      const blastSquares = buildCrossSquares(targetSquare);
      const blastSet = new Set(blastSquares);

      for (const bSq of blastSquares) {
        if (bSq === sourceSquare) continue;
        const { r, c } = squareToRC(bSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, bSq, playerColor)) { blockedByInfinity.push(bSq); continue; }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, blastSet);
          if (safeSpot) {
            board[safeSpot.r][safeSpot.c] = piece;
            board[r][c] = null;
            moved.push({ from: bSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
          }
        } else {
          board[r][c] = null;
          destroyed.push({ square: bSq, type: piece.type, color: piece.color });
        }
      }

      room.effects.scorched = { squares: blastSquares, turnsLeft: 4 };
      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `☀️ Plasma (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'aerion', sourceSquare, targetSquare, blastSquares, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N13. MOHINI: TÁCH ĐỊA (2x2 Trap: Destroy Pawns + Trap/Stun Heavy Pieces 2 Turns)
    if (skill === 'mohini_tachdia') {
      if (awk.charKey !== 'mohini') return cb?.({ ok: false, error: 'Cần chọn Mohini Agatha!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Tách Địa chỉ đặt trong tầm 3 ô quanh Mohini!' });
      }
      const { squares, topLeft } = build2x2Squares(targetSquare);
      const trapCandidates = [];

      for (const tSq of squares) {
        if (tSq === sourceSquare) continue;
        const { r, c } = squareToRC(tSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, tSq, playerColor)) { blockedByInfinity.push(tSq); continue; }
        if (piece.type === 'p') {
          board[r][c] = null;
          destroyed.push({ square: tSq, type: 'p', color: piece.color });
        } else {
          trapCandidates.push(tSq);
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);

      const stunned = [];
      for (const trSq of trapCandidates) {
        room.effects.effectStuns[trSq] = { color: enemyColor, turnsLeft: 4 };
        stunned.push(trSq);
      }
      syncEntitiesWithBoard(room);

      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🕳️ Tách Địa (${topLeft})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'mohini', sourceSquare, targetSquare, squares, stunned, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N14. MOHINI: MAI RÙA ĐỊA MẠCH (Earth Dome Shield for Mohini 2T + Adjacent Allies 1T)
    if (skill === 'mohini_dome') {
      if (awk.charKey !== 'mohini') return cb?.({ ok: false, error: 'Cần chọn Mohini Agatha!' });
      const shieldedSquares = [sourceSquare];
      room.effects.infinityShields[sourceSquare] = { color: playerColor, turnsLeft: 4, kind: 'earth_dome' };
      for (const adjSq of getAdjacentSquares(sourceSquare)) {
        const { r, c } = squareToRC(adjSq);
        const p = board[r]?.[c];
        if (p && p.color === playerColor && p.type !== 'k') {
          room.effects.infinityShields[adjSq] = { color: playerColor, turnsLeft: 2, kind: 'earth_dome' };
          shieldedSquares.push(adjSq);
        }
      }
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: sourceSquare };
      room.moveHistory.push({ san: `🪨 Mai Rùa (${sourceSquare})`, color: playerColor, from: sourceSquare, to: sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'mohini', sourceSquare, shieldedSquares });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N15. MOHINI: PHÁO ĐÀI THIÊN KHÔNG (Range <= 5 Bombardment + Push Adjacent Enemies)
    if (skill === 'mohini_skyfortress') {
      if (awk.charKey !== 'mohini') return cb?.({ ok: false, error: 'Cần chọn Mohini Agatha!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 5) {
        return cb?.({ ok: false, error: 'Pháo Đài Thiên Không chỉ bắn trong tầm 5 ô!' });
      }
      const areaSquares = get3x3CenteredSquares(targetSquare);
      const areaSet = new Set(areaSquares);
      const cRC = squareToRC(targetSquare);
      const cPiece = board[cRC.r][cRC.c];

      if (cPiece && cPiece.color === enemyColor) {
        if (isProtectedByEnemyInfinity(room, targetSquare, playerColor)) {
          blockedByInfinity.push(targetSquare);
        } else if (cPiece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, cRC.r, cRC.c, false, areaSet);
          if (safeSpot) {
            board[safeSpot.r][safeSpot.c] = cPiece;
            board[cRC.r][cRC.c] = null;
            moved.push({ from: targetSquare, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
          }
        } else {
          board[cRC.r][cRC.c] = null;
          destroyed.push({ square: targetSquare, type: cPiece.type, color: cPiece.color });
        }
      }

      const stunCandidates = [];
      for (const adjSq of getAdjacentSquares(targetSquare)) {
        if (adjSq === sourceSquare) continue;
        const { r, c } = squareToRC(adjSq);
        const p = board[r][c];
        if (!p || p.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, adjSq, playerColor)) { blockedByInfinity.push(adjSq); continue; }
        const pushR = r + Math.sign(r - cRC.r);
        const pushC = c + Math.sign(c - cRC.c);
        const destSq = rcToSquare(pushR, pushC);
        if (destSq && !board[pushR][pushC] && !(p.type === 'p' && (pushR === 0 || pushR === 7))) {
          board[pushR][pushC] = p;
          board[r][c] = null;
          moved.push({ from: adjSq, to: destSq, type: p.type });
        } else if (p.type !== 'k') {
          stunCandidates.push(adjSq);
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);

      const stunned = [];
      for (const sSq of stunCandidates) {
        room.effects.effectStuns[sSq] = { color: enemyColor, turnsLeft: 2 };
        stunned.push(sSq);
      }
      syncEntitiesWithBoard(room);

      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🏰 Pháo Đài (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'mohini', sourceSquare, targetSquare, squares: areaSquares, stunned, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N16. WHITE ANGEL: KHÔNG GIAN GƯƠNG & PHÂN THÂN (Mirror Shield 2T + Clone Bishop)
    if (skill === 'white_mirrorspace') {
      if (awk.charKey !== 'white') return cb?.({ ok: false, error: 'Cần chọn White Angel!' });
      room.effects.infinityShields[sourceSquare] = { color: playerColor, turnsLeft: 4, kind: 'mirror' };
      const spawned = [];
      for (const adjSq of getAdjacentSquares(sourceSquare)) {
        const { r, c } = squareToRC(adjSq);
        if (board[r][c]) continue;
        board[r][c] = { type: 'b', color: playerColor };
        room.spiritUnits[adjSq] = { color: playerColor, kind: 'mirror_clone' };
        spawned.push({ square: adjSq, type: 'b', kind: 'mirror_clone' });
        break;
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      syncEntitiesWithBoard(room);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: spawned[0]?.square || sourceSquare };
      room.moveHistory.push({ san: `🪞 Phân Thân (${sourceSquare})`, color: playerColor, from: sourceSquare, to: spawned[0]?.square || sourceSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'white', sourceSquare, spawned });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N17. WHITE ANGEL: ĐẢO CHIỀU KHÔNG GIAN (3x3 Horizontal Gravity Slide + Wall Backlash)
    if (skill === 'white_gravityflip') {
      if (awk.charKey !== 'white') return cb?.({ ok: false, error: 'Cần chọn White Angel!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Đảo Chiều Không Gian chỉ dùng trong tầm 3 ô!' });
      }
      const squares = get3x3CenteredSquares(targetSquare);
      const sRC = squareToRC(sourceSquare);
      const tRC = squareToRC(targetSquare);
      const drRaw = tRC.r - sRC.r;
      const dcRaw = tRC.c - sRC.c;
      let gDr = 0;
      let gDc = 0;
      if (Math.abs(drRaw) >= Math.abs(dcRaw)) gDr = Math.sign(drRaw) || 1;
      else gDc = Math.sign(dcRaw) || 1;

      const targets = [];
      for (const gSq of squares) {
        if (gSq === sourceSquare) continue;
        const { r, c } = squareToRC(gSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, gSq, playerColor)) {
          blockedByInfinity.push(gSq);
          continue;
        }
        targets.push({ sq: gSq, r, c, piece });
      }
      targets.sort((a, b) => (b.r * gDr + b.c * gDc) - (a.r * gDr + a.c * gDc));

      const stunAfter = [];
      for (const item of targets) {
        let curR = item.r;
        let curC = item.c;
        let shattered = false;
        for (let step = 0; step < 2; step++) {
          const nr = curR + gDr;
          const nc = curC + gDc;
          const nextSq = rcToSquare(nr, nc);
          if (!nextSq || board[nr][nc] || (item.piece.type === 'p' && (nr === 0 || nr === 7))) {
            shattered = true;
            break;
          }
          board[nr][nc] = item.piece;
          board[curR][curC] = null;
          curR = nr;
          curC = nc;
        }
        if (shattered) {
          board[curR][curC] = null;
          destroyed.push({ square: item.sq, type: item.piece.type, color: item.piece.color });
        } else {
          const finalSq = rcToSquare(curR, curC);
          moved.push({ from: item.sq, to: finalSq, type: item.piece.type });
          stunAfter.push(finalSq);
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);

      const stunned = [];
      for (const stSq of stunAfter) {
        room.effects.effectStuns[stSq] = { color: enemyColor, turnsLeft: 2 };
        stunned.push(stSq);
      }
      syncEntitiesWithBoard(room);

      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🌀 Đảo Chiều (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'white', sourceSquare, targetSquare, squares, gravityDir: [gDr, gDc], stunned, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N18. WHITE ANGEL: TRẢM VẾT NỨT KHÔNG GIAN (Range <= 5 Shield-Piercing Blink Assassinate)
    if (skill === 'white_spatialslash') {
      if (awk.charKey !== 'white') return cb?.({ ok: false, error: 'Cần chọn White Angel!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 5) {
        return cb?.({ ok: false, error: 'Vết Nứt Không Gian tối đa 5 ô!' });
      }
      const dstRC = squareToRC(targetSquare);
      const victim = board[dstRC.r]?.[dstRC.c];
      if (!victim || victim.color !== enemyColor || victim.type === 'k') {
        return cb?.({ ok: false, error: 'Chọn 1 quân địch (trừ Vua) trong tầm 5 ô!' });
      }
      const srcRC = squareToRC(sourceSquare);
      const caster = board[srcRC.r][srcRC.c];
      if (caster.type === 'p' && (dstRC.r === 0 || dstRC.r === 7)) {
        return cb?.({ ok: false, error: 'Quân Tốt không thể dịch chuyển lên hàng 1/8!' });
      }

      delete room.effects.infinityShields[targetSquare];
      destroyed.push({ square: targetSquare, type: victim.type, color: victim.color });
      board[dstRC.r][dstRC.c] = caster;
      board[srcRC.r][srcRC.c] = null;
      moved.push({ from: sourceSquare, to: targetSquare, type: caster.type });

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      (room.awakenedSquares[targetSquare] || awk).cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `⚔️ Vết Nứt x${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'white', sourceSquare, targetSquare, destroyed, moved });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N19. LYAN ETHANS: BÍCH NGỌC – PHÂN TÁCH & XUYÊN THẤU (Diagonal Pierce <= 2)
    if (skill === 'lyan_pierce') {
      if (awk.charKey !== 'lyan') return cb?.({ ok: false, error: 'Cần chọn Lyan Ethans!' });
      const diagRay = buildRayFromSource(sourceSquare, targetSquare, 'diag', 7);
      if (diagRay.length === 0) return cb?.({ ok: false, error: 'Bích Ngọc Xuyên Thấu bắn theo 4 đường chéo từ Lyan!' });

      let hitCount = 0;
      for (const dSq of diagRay) {
        if (hitCount >= 2) break;
        const { r, c } = squareToRC(dSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, dSq, playerColor)) { blockedByInfinity.push(dSq); hitCount++; continue; }
        board[r][c] = null;
        destroyed.push({ square: dSq, type: piece.type, color: piece.color });
        hitCount++;
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: diagRay[diagRay.length - 1] };
      room.moveHistory.push({ san: `💎 Bích Ngọc →${diagRay[diagRay.length - 1]}`, color: playerColor, from: sourceSquare, to: diagRay[diagRay.length - 1] });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'lyan', sourceSquare, raySquares: [sourceSquare, ...diagRay], destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N20. LYAN ETHANS: BÀN TAY NGỌC PHONG HỒN (+ Cross Seal: Stun + Silence 2 Turns)
    if (skill === 'lyan_seal') {
      if (awk.charKey !== 'lyan') return cb?.({ ok: false, error: 'Cần chọn Lyan Ethans!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 3) {
        return cb?.({ ok: false, error: 'Bàn Tay Ngọc Phong Hồn chỉ vươn tới trong tầm 3 ô!' });
      }
      const crossSquares = buildCrossSquares(targetSquare);
      const sealTargets = [];

      for (const cSq of crossSquares) {
        if (cSq === sourceSquare) continue;
        const { r, c } = squareToRC(cSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, cSq, playerColor)) { blockedByInfinity.push(cSq); continue; }
        if (cSq === targetSquare && piece.type === 'p') {
          board[r][c] = null;
          destroyed.push({ square: cSq, type: 'p', color: piece.color });
        } else {
          sealTargets.push(cSq);
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);

      const stunned = [];
      for (const sSq of sealTargets) {
        room.effects.effectStuns[sSq] = { color: enemyColor, turnsLeft: 4 };
        room.effects.effectSilences[sSq] = { color: enemyColor, turnsLeft: 6 };
        stunned.push(sSq);
      }
      syncEntitiesWithBoard(room);

      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `⛓️ Phong Hồn (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'lyan', sourceSquare, targetSquare, squares: crossSquares, stunned, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N21. LYAN ETHANS: BÍCH NGỌC VẠN TRẠNG – PHÁT LỰC TỐI ĐA! (3x3 Spire Eruption <= 2)
    if (skill === 'lyan_maxpower') {
      if (awk.charKey !== 'lyan') return cb?.({ ok: false, error: 'Cần chọn Lyan Ethans!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 2) {
        return cb?.({ ok: false, error: 'Phát Lực Tối Đa chỉ dùng trong tầm <= 2 ô quanh Lyan!' });
      }
      const { squares, centerSq } = build3x3ClampedSquares(targetSquare);
      const zoneSet = new Set(squares);

      for (const mSq of squares) {
        if (mSq === sourceSquare) continue;
        const { r, c } = squareToRC(mSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (isProtectedByEnemyInfinity(room, mSq, playerColor)) { blockedByInfinity.push(mSq); continue; }
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false, zoneSet);
          if (safeSpot) {
            board[safeSpot.r][safeSpot.c] = piece;
            board[r][c] = null;
            moved.push({ from: mSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
          }
        } else {
          board[r][c] = null;
          destroyed.push({ square: mSq, type: piece.type, color: piece.color });
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, moved);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: centerSq };
      room.moveHistory.push({ san: `❇️ Vạn Trạng (${centerSq})`, color: playerColor, from: sourceSquare, to: centerSq });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'lyan', sourceSquare, centerSquare: centerSq, squares, destroyed, moved, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N22. ĐĂNG TÔN: DỊCH CHUYỂN TỨC THỜI (Teleport <= 5 + Carry 1 Adjacent Ally!)
    if (skill === 'dangton_blink') {
      if (awk.charKey !== 'dangton') return cb?.({ ok: false, error: 'Cần chọn Đăng Tôn!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 5) {
        return cb?.({ ok: false, error: 'Dịch Chuyển Tức Thời tối đa 5 ô!' });
      }
      const dstRC = squareToRC(targetSquare);
      if (board[dstRC.r][dstRC.c]) {
        return cb?.({ ok: false, error: 'Hãy chọn 1 ô trống để Dịch Chuyển tới!' });
      }
      const srcRC = squareToRC(sourceSquare);
      const caster = board[srcRC.r][srcRC.c];
      if (caster.type === 'p' && (dstRC.r === 0 || dstRC.r === 7)) {
        return cb?.({ ok: false, error: 'Quân Tốt không thể dịch chuyển lên hàng 1/8!' });
      }

      let carriedAlly = null;
      for (const adjSq of getAdjacentSquares(sourceSquare)) {
        if (adjSq === targetSquare) continue;
        const aRC = squareToRC(adjSq);
        const aPiece = board[aRC.r]?.[aRC.c];
        if (aPiece && aPiece.color === playerColor && aPiece.type !== 'k') {
          carriedAlly = { sq: adjSq, r: aRC.r, c: aRC.c, piece: aPiece };
          break;
        }
      }

      board[dstRC.r][dstRC.c] = caster;
      board[srcRC.r][srcRC.c] = null;
      moved.push({ from: sourceSquare, to: targetSquare, type: caster.type });

      if (carriedAlly) {
        for (const landAdj of getAdjacentSquares(targetSquare)) {
          const lRC = squareToRC(landAdj);
          if (!board[lRC.r][lRC.c] && !(carriedAlly.piece.type === 'p' && (lRC.r === 0 || lRC.r === 7))) {
            board[lRC.r][lRC.c] = carriedAlly.piece;
            board[carriedAlly.r][carriedAlly.c] = null;
            moved.push({ from: carriedAlly.sq, to: landAdj, type: carriedAlly.piece.type });
            break;
          }
        }
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, [], moved);
      (room.awakenedSquares[targetSquare] || awk).cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🐦‍⬛ Dịch Chuyển →${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'dangton', sourceSquare, targetSquare, moved });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N23. ĐĂNG TÔN: SÚNG BẮN MÓC & ĐẠN ĐẶC CHẾ (Snipe Enemy <= 4)
    if (skill === 'dangton_hookshot') {
      if (awk.charKey !== 'dangton') return cb?.({ ok: false, error: 'Cần chọn Đăng Tôn!' });
      if (!targetSquare || chebyshevDist(sourceSquare, targetSquare) > 4) {
        return cb?.({ ok: false, error: 'Súng Bắn Móc chỉ bắn hạ được trong tầm 4 ô!' });
      }
      const { r, c } = squareToRC(targetSquare);
      const target = board[r]?.[c];
      if (!target || target.color !== enemyColor || target.type === 'k') {
        return cb?.({ ok: false, error: 'Chọn 1 quân địch (trừ Vua) trong tầm 4 ô!' });
      }
      if (isProtectedByEnemyInfinity(room, targetSquare, playerColor)) {
        blockedByInfinity.push(targetSquare);
      } else {
        board[r][c] = null;
        destroyed.push({ square: targetSquare, type: target.type, color: target.color });
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);
      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🔫 Đạn Đặc Chế x${targetSquare}`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'dangton', sourceSquare, targetSquare, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    // N24. ĐĂNG TÔN: ĐÀN QUẠ ĐEN TẬP KÍCH (3x3 <= 4: Stun & Silence up to 3 Enemies)
    if (skill === 'dangton_crows') {
      if (awk.charKey !== 'dangton') return cb?.({ ok: false, error: 'Cần chọn Đăng Tôn!' });
      if (!targetSquare || targetSquare === sourceSquare || chebyshevDist(sourceSquare, targetSquare) > 4) {
        return cb?.({ ok: false, error: 'Đàn Quạ Đen chỉ tập kích trong tầm 4 ô!' });
      }
      const squares = get3x3CenteredSquares(targetSquare);
      const crowTargets = [];
      let hitCount = 0;

      for (const cSq of squares) {
        if (hitCount >= 3 || cSq === sourceSquare) continue;
        const { r, c } = squareToRC(cSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor || piece.type === 'k') continue;
        if (isProtectedByEnemyInfinity(room, cSq, playerColor)) { blockedByInfinity.push(cSq); hitCount++; continue; }
        if (cSq === targetSquare && piece.type === 'p') {
          board[r][c] = null;
          destroyed.push({ square: cSq, type: 'p', color: piece.color });
        } else {
          crowTargets.push(cSq);
        }
        hitCount++;
      }

      room.chess.load(buildFenFromBoard(board, room.chess.turn(), room.chess.fen(), 0, room.chess.moveNumber()), { skipValidation: true });
      remapEntitiesAfterEvents(room, destroyed, []);

      const stunned = [];
      for (const sq of crowTargets) {
        room.effects.effectStuns[sq] = { color: enemyColor, turnsLeft: 2 };
        room.effects.effectSilences[sq] = { color: enemyColor, turnsLeft: 4 };
        stunned.push(sq);
      }
      syncEntitiesWithBoard(room);

      awk.cooldowns[skill] = cdVal + 1;
      room.lastMove = { from: sourceSquare, to: targetSquare };
      room.moveHistory.push({ san: `🌑 Quạ Đen (${targetSquare})`, color: playerColor, from: sourceSquare, to: targetSquare });

      io.to(room.id).emit('troll:skill', { skill, color: playerColor, charKey: 'dangton', sourceSquare, targetSquare, squares, stunned, destroyed, blockedByInfinity });
      finalizeTurnAfterAction(room, playerColor);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    return cb?.({ ok: false, error: 'Unknown skill.' });
  });

  socket.on('disconnect', () => {
    const room = rooms.get(socket.data.roomId);
    const playerColor = socket.data.color;
    if (!room || !playerColor) return;
    if (room.players[playerColor].socketId === socket.id) {
      room.players[playerColor].connected = false;
      room.players[playerColor].socketId = null;
      emitRoomState(room);
    }
  });
});

setInterval(() => {
  for (const room of rooms.values()) {
    if (room.status === 'playing') {
      const prevStatus = room.status;
      updateClocks(room);
      if (room.status !== prevStatus) emitRoomState(room);
    }
  }
}, 1000);

httpServer.listen(PORT, () => {
  console.log(`Chess server listening on http://localhost:${PORT}`);
});
