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
const INITIAL_TIME_MS = 5 * 60 * 1000; // 5:00 Blitz
const FILES = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'];
const PIECE_VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const PIECE_TO_CHAR = {
  r: 'gojo',
  n: 'dio',
  b: 'sukuna',
  p: 'saitama'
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
  const file = FILES.indexOf(sq[0]);
  const rank = Number(sq[1]);
  return { r: 8 - rank, c: file };
}

function rcToSquare(r, c) {
  if (r < 0 || r > 7 || c < 0 || c > 7) return null;
  return `${FILES[c]}${8 - r}`;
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
  const b = chess.board();
  return b[r]?.[c] || null;
}

function findNearestEmptySquare(board, r, c, allowPawnRanksOnly = false) {
  const candidates = [];
  for (let dr = -2; dr <= 2; dr++) {
    for (let dc = -2; dc <= 2; dc++) {
      if (dr === 0 && dc === 0) continue;
      const nr = r + dr;
      const nc = c + dc;
      if (nr < 0 || nr > 7 || nc < 0 || nc > 7) continue;
      if (allowPawnRanksOnly && (nr === 0 || nr === 7)) continue;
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

function syncAwakenedWithBoard(room) {
  const board = room.chess.board();
  for (const [sq, info] of Object.entries(room.awakenedSquares)) {
    const { r, c } = squareToRC(sq);
    const cell = board[r]?.[c];
    if (!cell || cell.color !== info.color || cell.type === 'k') {
      delete room.awakenedSquares[sq];
    }
  }
  for (const [sq, shield] of Object.entries(room.effects.infinityShields)) {
    const { r, c } = squareToRC(sq);
    const cell = board[r]?.[c];
    if (!cell || cell.color !== shield.color || shield.turnsLeft <= 0) {
      delete room.effects.infinityShields[sq];
    }
  }
}

function remapAwakenedAndShields(room, destroyedList = [], movedList = []) {
  for (const d of destroyedList) {
    const sq = typeof d === 'string' ? d : d.square;
    delete room.awakenedSquares[sq];
    delete room.effects.infinityShields[sq];
  }
  if (movedList.length > 0) {
    const awkSnap = {};
    const shieldSnap = {};
    for (const mv of movedList) {
      if (room.awakenedSquares[mv.from]) {
        awkSnap[mv.to] = room.awakenedSquares[mv.from];
        delete room.awakenedSquares[mv.from];
      }
      if (room.effects.infinityShields[mv.from]) {
        shieldSnap[mv.to] = room.effects.infinityShields[mv.from];
        delete room.effects.infinityShields[mv.from];
      }
    }
    Object.assign(room.awakenedSquares, awkSnap);
    Object.assign(room.effects.infinityShields, shieldSnap);
  }
  syncAwakenedWithBoard(room);
}

function isProtectedByEnemyInfinity(room, square, moverColor) {
  const shield = room.effects.infinityShields[square];
  return Boolean(shield && shield.turnsLeft > 0 && shield.color !== moverColor);
}

function getLegalMoves(room) {
  let raw = [];
  try {
    raw = room.chess.moves({ verbose: true });
  } catch {
    raw = [];
  }
  const turn = room.chess.turn();
  return raw.filter((m) => {
    const target = getPieceAt(room.chess, m.to);
    if (target && target.type === 'k') return false;
    if (isProtectedByEnemyInfinity(room, m.to, turn)) return false;
    return true;
  });
}

function createFreshEffects() {
  return {
    infinityShields: {}, // { [sq]: { color, turnsLeft } }
    zaWarudo: null, // null | { color, movesLeft, sourceSquare }
    shrines: { w: null, b: null }, // { owner, squares, anchor, turnsLeft }
    scorched: null // null | { squares, turnsLeft }
  };
}

function createRoom(hostName) {
  const roomId = randomId(3).toUpperCase();
  const hostToken = randomId(12);
  const room = {
    id: roomId,
    hostToken,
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
  syncAwakenedWithBoard(room);
  const material = computeMaterial(room.chess);

  return {
    roomId: room.id,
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

function applyShrineTraps(room) {
  const board = room.chess.board();
  const allSlashed = [];

  for (const ownerColor of ['w', 'b']) {
    const shrine = room.effects.shrines[ownerColor];
    if (!shrine || shrine.turnsLeft <= 0) continue;
    const victimColor = ownerColor === 'w' ? 'b' : 'w';

    for (const sq of shrine.squares) {
      const { r, c } = squareToRC(sq);
      const piece = board[r]?.[c];
      if (piece && piece.color === victimColor && piece.type !== 'k') {
        board[r][c] = null;
        allSlashed.push({ square: sq, type: piece.type, color: piece.color, ownerColor });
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
    remapAwakenedAndShields(room, allSlashed, []);
  }
  return allSlashed;
}

function checkPostMoveEndConditions(room) {
  if (room.status !== 'playing') return;
  try {
    if (room.chess.isCheckmate()) {
      room.status = 'finished';
      room.winner = room.chess.turn() === 'w' ? 'b' : 'w';
      room.endReason = 'checkmate';
      return;
    }
    if (room.chess.isStalemate()) {
      room.status = 'finished';
      room.winner = 'draw';
      room.endReason = 'stalemate';
      return;
    }
    if (room.chess.isInsufficientMaterial()) {
      room.status = 'finished';
      room.winner = 'draw';
      room.endReason = 'insufficient';
    }
  } catch {
    // Custom post-skill positions ignore standard draw heuristics safely
  }
}

function checkTurnEffectsDecay(room) {
  for (const [sq, shield] of Object.entries(room.effects.infinityShields)) {
    shield.turnsLeft -= 1;
    if (shield.turnsLeft <= 0) delete room.effects.infinityShields[sq];
  }
  for (const owner of ['w', 'b']) {
    if (room.effects.shrines[owner]) {
      room.effects.shrines[owner].turnsLeft -= 1;
      if (room.effects.shrines[owner].turnsLeft <= 0) {
        room.effects.shrines[owner] = null;
      }
    }
  }
  if (room.effects.scorched) {
    room.effects.scorched.turnsLeft -= 1;
    if (room.effects.scorched.turnsLeft <= 0) {
      room.effects.scorched = null;
    }
  }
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

function build4x4Squares(anchorSq) {
  const { r, c } = squareToRC(anchorSq);
  const clampedR = Math.min(Math.max(r, 0), 4);
  const clampedC = Math.min(Math.max(c, 0), 4);
  const squares = [];
  for (let dr = 0; dr < 4; dr++) {
    for (let dc = 0; dc < 4; dc++) {
      squares.push(rcToSquare(clampedR + dr, clampedC + dc));
    }
  }
  return { squares, topLeft: rcToSquare(clampedR, clampedC) };
}

io.on('connection', (socket) => {
  socket.data.roomId = null;
  socket.data.color = null;

  socket.on('room:create', ({ name }, cb) => {
    const room = createRoom(name);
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
    if (!room) {
      cb?.({ ok: false, error: 'Room not found or expired.' });
      return;
    }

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
      cb?.({ ok: false, error: 'Match room is already full (2/2 players).' });
      return;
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

    if (isProtectedByEnemyInfinity(room, to, playerColor)) {
      io.to(room.id).emit('troll:infinity_block', { square: to, attackerSquare: from });
      return cb?.({ ok: false, error: 'Blocked by Gojo Infinity!' });
    }

    const targetPiece = getPieceAt(room.chess, to);
    const legal = getLegalMoves(room);
    const isNormalLegal = legal.some((m) => m.from === from && m.to === to);

    if (!isNormalLegal) {
      // Allow K.O. of exposed enemy King during ZA WARUDO extra move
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

    let moveObj;
    try {
      moveObj = room.chess.move({ from, to, promotion: promotion || 'q' });
    } catch {
      return cb?.({ ok: false, error: 'Invalid move.' });
    }
    if (!moveObj) return cb?.({ ok: false, error: 'Illegal move.' });

    // Update awakenedSquares & infinityShields for this move (including en-passant & castling)
    if (moveObj.flags.includes('e')) {
      const epSq = `${moveObj.to[0]}${moveObj.from[1]}`;
      delete room.awakenedSquares[epSq];
      delete room.effects.infinityShields[epSq];
    }
    delete room.awakenedSquares[moveObj.to];
    delete room.effects.infinityShields[moveObj.to];

    if (room.awakenedSquares[moveObj.from]) {
      room.awakenedSquares[moveObj.to] = room.awakenedSquares[moveObj.from];
      delete room.awakenedSquares[moveObj.from];
    }
    if (room.effects.infinityShields[moveObj.from]) {
      room.effects.infinityShields[moveObj.to] = room.effects.infinityShields[moveObj.from];
      delete room.effects.infinityShields[moveObj.from];
    }

    // Castling rook transfer
    if (moveObj.flags.includes('k')) {
      const rFrom = moveObj.color === 'w' ? 'h1' : 'h8';
      const rTo = moveObj.color === 'w' ? 'f1' : 'f8';
      if (room.awakenedSquares[rFrom]) {
        room.awakenedSquares[rTo] = room.awakenedSquares[rFrom];
        delete room.awakenedSquares[rFrom];
      }
      if (room.effects.infinityShields[rFrom]) {
        room.effects.infinityShields[rTo] = room.effects.infinityShields[rFrom];
        delete room.effects.infinityShields[rFrom];
      }
    } else if (moveObj.flags.includes('q')) {
      const rFrom = moveObj.color === 'w' ? 'a1' : 'a8';
      const rTo = moveObj.color === 'w' ? 'd1' : 'd8';
      if (room.awakenedSquares[rFrom]) {
        room.awakenedSquares[rTo] = room.awakenedSquares[rFrom];
        delete room.awakenedSquares[rFrom];
      }
      if (room.effects.infinityShields[rFrom]) {
        room.effects.infinityShields[rTo] = room.effects.infinityShields[rFrom];
        delete room.effects.infinityShields[rFrom];
      }
    }

    room.lastMove = { from: moveObj.from, to: moveObj.to };
    room.moveHistory.push({
      san: moveObj.san,
      color: moveObj.color,
      from: moveObj.from,
      to: moveObj.to
    });

    // ZA WARUDO consecutive double move handling
    let timeResumed = false;
    if (room.effects.zaWarudo && room.effects.zaWarudo.color === playerColor) {
      room.effects.zaWarudo.movesLeft -= 1;
      if (room.effects.zaWarudo.movesLeft > 0) {
        const nextFen = buildFenFromBoard(
          room.chess.board(),
          playerColor,
          room.chess.fen(),
          0,
          room.chess.moveNumber()
        );
        room.chess.load(nextFen, { skipValidation: true });
      } else {
        room.effects.zaWarudo = null;
        timeResumed = true;
      }
    }

    // Apply Malevolent Shrine domain slashes
    const slashed = applyShrineTraps(room);
    if (slashed.length > 0) {
      io.to(room.id).emit('troll:shrine_slash', { slashed });
    }

    checkTurnEffectsDecay(room);
    syncAwakenedWithBoard(room);
    checkPostMoveEndConditions(room);

    if (timeResumed) {
      io.to(room.id).emit('troll:time_resume', {});
    }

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

  // === INDIVIDUAL PIECE AWAKENING (HOST & GUEST) ===
  socket.on('troll:awaken_piece', ({ square }, cb) => {
    const room = rooms.get(socket.data.roomId);
    const playerColor = socket.data.color;
    if (!room || !playerColor) return cb?.({ ok: false, error: 'Not in room.' });
    if (room.status !== 'playing') {
      return cb?.({ ok: false, error: 'Chờ đối thủ vào phòng trước khi biến hình!' });
    }

    const piece = getPieceAt(room.chess, square);
    if (!piece || piece.color !== playerColor) {
      return cb?.({ ok: false, error: 'Hãy chọn quân cờ của bạn.' });
    }
    const charKey = PIECE_TO_CHAR[piece.type];
    if (!charKey) {
      return cb?.({ ok: false, error: 'Chỉ Xe, Mã, Tượng và Tốt mới có dạng Biến Hình Anime!' });
    }
    if (room.awakenedSquares[square]) {
      return cb?.({ ok: false, error: 'Quân cờ này đã biến hình rồi!' });
    }

    room.awakenedSquares[square] = {
      color: playerColor,
      charKey,
      baseType: piece.type
    };

    io.to(room.id).emit('troll:skill', {
      skill: 'awaken_piece',
      color: playerColor,
      square,
      pieceType: piece.type,
      charKey
    });
    emitRoomState(room);
    cb?.({ ok: true, charKey, square });
  });

  // === PER-PIECE ANIME SKILLS (HOST & GUEST) ===
  socket.on('troll:skill', ({ skill, sourceSquare, targetSquare, axis }, cb) => {
    const room = rooms.get(socket.data.roomId);
    const playerColor = socket.data.color;
    if (!room || !playerColor) return cb?.({ ok: false, error: 'Not in room.' });
    if (room.status !== 'playing') return cb?.({ ok: false, error: 'Game is not active.' });

    syncAwakenedWithBoard(room);
    const awk = room.awakenedSquares[sourceSquare];
    if (!awk || awk.color !== playerColor) {
      return cb?.({ ok: false, error: 'Hãy chọn quân cờ đã biến hình của bạn!' });
    }

    updateClocks(room);
    const enemyColor = playerColor === 'w' ? 'b' : 'w';
    const board = room.chess.board();
    const destroyed = [];
    const moved = [];

    if (skill === 'gojo_infinity') {
      if (awk.charKey !== 'gojo') return cb?.({ ok: false, error: 'Cần chọn Gojo!' });
      room.effects.infinityShields[sourceSquare] = {
        color: playerColor,
        turnsLeft: 4 // 2 full rounds
      };
      io.to(room.id).emit('troll:skill', {
        skill: 'gojo_infinity',
        color: playerColor,
        sourceSquare,
        charKey: 'gojo'
      });
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    if (skill === 'gojo_purple') {
      if (awk.charKey !== 'gojo') return cb?.({ ok: false, error: 'Cần chọn Gojo!' });
      const sq = targetSquare || sourceSquare;
      const { r: targetR, c: targetC } = squareToRC(sq);
      const beamAxis = axis === 'rank' ? 'rank' : 'file';
      const beamSquares = [];

      if (beamAxis === 'rank') {
        for (let c = 0; c < 8; c++) beamSquares.push(rcToSquare(targetR, c));
      } else {
        for (let r = 0; r < 8; r++) beamSquares.push(rcToSquare(r, targetC));
      }

      for (const bSq of beamSquares) {
        const { r, c } = squareToRC(bSq);
        const piece = board[r][c];
        if (!piece || piece.color !== enemyColor) continue;
        if (piece.type === 'k') {
          const safeSpot = findNearestEmptySquare(board, r, c, false);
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

      room.effects.scorched = { squares: beamSquares, turnsLeft: 4 };
      const nextFen = buildFenFromBoard(
        board,
        room.chess.turn(),
        room.chess.fen(),
        0,
        room.chess.moveNumber()
      );
      room.chess.load(nextFen, { skipValidation: true });
      remapAwakenedAndShields(room, destroyed, moved);

      io.to(room.id).emit('troll:skill', {
        skill: 'gojo_purple',
        color: playerColor,
        charKey: 'gojo',
        sourceSquare,
        originSquare: sq,
        axis: beamAxis,
        beamSquares,
        destroyed,
        moved
      });
      checkPostMoveEndConditions(room);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    if (skill === 'dio_zawarudo') {
      if (awk.charKey !== 'dio') return cb?.({ ok: false, error: 'Cần chọn DIO!' });
      room.effects.zaWarudo = {
        color: playerColor,
        movesLeft: 2,
        sourceSquare
      };
      const nextFen = buildFenFromBoard(
        board,
        playerColor,
        room.chess.fen(),
        0,
        room.chess.moveNumber()
      );
      room.chess.load(nextFen, { skipValidation: true });

      io.to(room.id).emit('troll:skill', {
        skill: 'dio_zawarudo',
        color: playerColor,
        charKey: 'dio',
        sourceSquare,
        movesLeft: 2
      });
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    if (skill === 'dio_roadroller') {
      if (awk.charKey !== 'dio') return cb?.({ ok: false, error: 'Cần chọn DIO!' });
      const sq = targetSquare || 'd5';
      const { squares, topLeft } = build2x2Squares(sq);

      for (const zSq of squares) {
        if (zSq === sourceSquare) continue; // Don't crush DIO himself
        const { r, c } = squareToRC(zSq);
        const piece = board[r][c];
        if (!piece) continue;
        if (piece.type === 'k') {
          if (piece.color === enemyColor) {
            const safeSpot = findNearestEmptySquare(board, r, c, false);
            if (safeSpot && !squares.includes(rcToSquare(safeSpot.r, safeSpot.c))) {
              board[safeSpot.r][safeSpot.c] = piece;
              board[r][c] = null;
              moved.push({ from: zSq, to: rcToSquare(safeSpot.r, safeSpot.c), type: 'k' });
            }
          }
          continue;
        }
        board[r][c] = null;
        destroyed.push({ square: zSq, type: piece.type, color: piece.color });
      }

      const nextFen = buildFenFromBoard(
        board,
        room.chess.turn(),
        room.chess.fen(),
        0,
        room.chess.moveNumber()
      );
      room.chess.load(nextFen, { skipValidation: true });
      remapAwakenedAndShields(room, destroyed, moved);

      io.to(room.id).emit('troll:skill', {
        skill: 'dio_roadroller',
        color: playerColor,
        charKey: 'dio',
        sourceSquare,
        topLeft,
        squares,
        destroyed,
        moved
      });
      checkPostMoveEndConditions(room);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    if (skill === 'sukuna_shrine') {
      if (awk.charKey !== 'sukuna') return cb?.({ ok: false, error: 'Cần chọn Sukuna!' });
      const sq = targetSquare || 'c5';
      const { squares, topLeft } = build4x4Squares(sq);
      room.effects.shrines[playerColor] = {
        owner: playerColor,
        squares,
        anchor: topLeft,
        turnsLeft: 6
      };

      for (const sSq of squares) {
        const { r, c } = squareToRC(sSq);
        const piece = board[r][c];
        if (piece && piece.color === enemyColor && piece.type !== 'k') {
          board[r][c] = null;
          destroyed.push({ square: sSq, type: piece.type, color: piece.color });
        }
      }

      if (destroyed.length > 0) {
        const nextFen = buildFenFromBoard(
          board,
          room.chess.turn(),
          room.chess.fen(),
          0,
          room.chess.moveNumber()
        );
        room.chess.load(nextFen, { skipValidation: true });
        remapAwakenedAndShields(room, destroyed, []);
      }

      io.to(room.id).emit('troll:skill', {
        skill: 'sukuna_shrine',
        color: playerColor,
        charKey: 'sukuna',
        sourceSquare,
        topLeft,
        squares,
        destroyed
      });
      checkPostMoveEndConditions(room);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    if (skill === 'saitama_flip') {
      if (awk.charKey !== 'saitama') return cb?.({ ok: false, error: 'Cần chọn Saitama!' });
      const sq = targetSquare || 'c5';
      const { squares, topLeft } = build4x4Squares(sq);

      const victims = [];
      for (const fSq of squares) {
        const { r, c } = squareToRC(fSq);
        const piece = board[r][c];
        if (piece && piece.color === enemyColor) {
          victims.push({ sq: fSq, r, c, piece });
        }
      }

      for (const v of victims) {
        if (v.piece.type === 'k') {
          const emptyPool = [];
          for (let nr = 0; nr < 8; nr++) {
            for (let nc = 0; nc < 8; nc++) {
              const candSq = rcToSquare(nr, nc);
              if (!board[nr][nc] && !squares.includes(candSq)) {
                emptyPool.push({ r: nr, c: nc });
              }
            }
          }
          if (emptyPool.length > 0) {
            const pick = emptyPool[Math.floor(Math.random() * emptyPool.length)];
            board[pick.r][pick.c] = v.piece;
            board[v.r][v.c] = null;
            moved.push({ from: v.sq, to: rcToSquare(pick.r, pick.c), type: 'k' });
          }
          continue;
        }

        const flingOff = Math.random() < 0.65;
        if (!flingOff) {
          const validEmpty = [];
          for (let nr = 0; nr < 8; nr++) {
            if (v.piece.type === 'p' && (nr === 0 || nr === 7)) continue;
            for (let nc = 0; nc < 8; nc++) {
              const candSq = rcToSquare(nr, nc);
              if (!board[nr][nc] && !squares.includes(candSq)) {
                validEmpty.push({ r: nr, c: nc });
              }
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

      const nextFen = buildFenFromBoard(
        board,
        room.chess.turn(),
        room.chess.fen(),
        0,
        room.chess.moveNumber()
      );
      room.chess.load(nextFen, { skipValidation: true });
      remapAwakenedAndShields(room, destroyed, moved);

      io.to(room.id).emit('troll:skill', {
        skill: 'saitama_flip',
        color: playerColor,
        charKey: 'saitama',
        sourceSquare,
        topLeft,
        squares,
        destroyed,
        moved
      });
      checkPostMoveEndConditions(room);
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
      if (room.status !== prevStatus) {
        emitRoomState(room);
      }
    }
  }
}, 1000);

httpServer.listen(PORT, () => {
  console.log(`Chess server listening on http://localhost:${PORT}`);
});
