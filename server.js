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

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, {
  cors: { origin: '*' }
});

app.use(express.static(path.join(__dirname, 'public')));
app.get('/vendor/chess.js', (_req, res) => {
  res.sendFile(path.join(__dirname, 'node_modules/chess.js/dist/esm/chess.js'));
});

/**
 * In-memory room store.
 * Note: Never leak `hostToken` or `secretTrollEnabled` to guest clients before transform.
 */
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

  // Recompute safe castling rights from original FEN + current king/rook locations
  const origCastling = (origFen.split(/\s+/)[2] || '-');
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

function getLegalMoves(room) {
  let raw = [];
  try {
    raw = room.chess.moves({ verbose: true });
  } catch {
    raw = [];
  }
  const turn = room.chess.turn();
  const enemyColor = turn === 'w' ? 'b' : 'w';
  return raw.filter((m) => {
    const target = getPieceAt(room.chess, m.to);
    // Never allow chess.move() to capture a King directly
    if (target && target.type === 'k') return false;
    // Gojo Infinity blocks Opponent from capturing Host's Rooks
    if (
      room.effects.infinityTurns > 0 &&
      turn !== room.hostColor &&
      target &&
      target.color === room.hostColor &&
      target.type === 'r'
    ) {
      return false;
    }
    // Check if enemy is left in weird state only when relevant
    void enemyColor;
    return true;
  });
}

function createRoom(hostName, secretTrollEnabled = true) {
  const roomId = randomId(3).toUpperCase();
  const hostToken = randomId(12);
  const hostColor = 'w';
  const room = {
    id: roomId,
    hostToken,
    hostColor,
    secretTrollEnabled: Boolean(secretTrollEnabled),
    chess: new Chess(),
    status: 'waiting', // waiting | playing | finished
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
    transformed: false,
    effects: {
      infinityTurns: 0,
      zaWarudoMovesLeft: 0,
      shrine: null // { squares: string[], anchor: string, turnsLeft: number }
    },
    cooldowns: {}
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
  room.transformed = false;
  room.effects = {
    infinityTurns: 0,
    zaWarudoMovesLeft: 0,
    shrine: null
  };
  room.cooldowns = {};
}

function updateClocks(room) {
  if (room.status !== 'playing' || !room.lastTickAt) return;
  const now = Date.now();
  const elapsed = now - room.lastTickAt;
  room.lastTickAt = now;

  const activeTurn = room.chess.turn();
  // During ZA WARUDO, opponent clock is frozen; host clock ticks gently (or paused too for maximum troll)
  if (room.effects.zaWarudoMovesLeft > 0 && activeTurn !== room.hostColor) {
    return;
  }

  room.players[activeTurn].timeMs = Math.max(0, room.players[activeTurn].timeMs - elapsed);
  if (room.players[activeTurn].timeMs <= 0) {
    room.status = 'finished';
    room.winner = activeTurn === 'w' ? 'b' : 'w';
    room.endReason = 'timeout';
  }
}

function serializeState(room, forColor) {
  updateClocks(room);
  const material = computeMaterial(room.chess);
  const isHost = forColor === room.hostColor;
  const payload = {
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
    // Stealth rule: only reveal host-specific capabilities to the Host!
    // Guest only sees active effects once Host triggers transformation/skills.
    transformed: room.transformed,
    hostColor: room.transformed || isHost ? room.hostColor : null,
    effects: {
      infinityTurns: room.effects.infinityTurns,
      zaWarudoMovesLeft: room.effects.zaWarudoMovesLeft,
      shrine: room.effects.shrine
    }
  };

  if (isHost) {
    payload.isHost = true;
    payload.secretTrollEnabled = room.secretTrollEnabled;
    payload.cooldowns = room.cooldowns;
  } else {
    payload.isHost = false;
  }
  return payload;
}

function safeInCheck(chess) {
  try {
    return chess.inCheck();
  } catch {
    return false;
  }
}

function emitRoomState(room) {
  if (room.players.w.socketId) {
    io.to(room.players.w.socketId).emit('room:state', serializeState(room, 'w'));
  }
  if (room.players.b.socketId) {
    io.to(room.players.b.socketId).emit('room:state', serializeState(room, 'b'));
  }
}

function applyShrineTrap(room) {
  if (!room.effects.shrine || room.effects.shrine.turnsLeft <= 0) return [];
  const board = room.chess.board();
  const enemyColor = room.hostColor === 'w' ? 'b' : 'w';
  const slashed = [];

  for (const sq of room.effects.shrine.squares) {
    const { r, c } = squareToRC(sq);
    const piece = board[r]?.[c];
    if (piece && piece.color === enemyColor && piece.type !== 'k') {
      board[r][c] = null;
      slashed.push({ square: sq, type: piece.type });
    }
  }

  if (slashed.length > 0) {
    const nextFen = buildFenFromBoard(
      board,
      room.chess.turn(),
      room.chess.fen(),
      0,
      room.chess.moveNumber()
    );
    room.chess.load(nextFen, { skipValidation: true });
  }
  return slashed;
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
    // Custom boards after anime skills may skip standard draw heuristics safely
  }
}

function checkTurnEffectsDecay(room) {
  if (room.effects.infinityTurns > 0) {
    room.effects.infinityTurns = Math.max(0, room.effects.infinityTurns - 1);
  }
  if (room.effects.shrine) {
    room.effects.shrine.turnsLeft -= 1;
    if (room.effects.shrine.turnsLeft <= 0) {
      room.effects.shrine = null;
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

  socket.on('room:create', ({ name, secretTrollEnabled }, cb) => {
    const room = createRoom(name, secretTrollEnabled !== false);
    room.players.w.socketId = socket.id;
    room.players.w.connected = true;
    socket.join(room.id);
    socket.data.roomId = room.id;
    socket.data.color = 'w';

    if (typeof cb === 'function') {
      cb({
        ok: true,
        roomId: room.id,
        hostToken: room.hostToken,
        state: serializeState(room, 'w')
      });
    }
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
      assignedColor = room.hostColor;
      if (name) room.players[assignedColor].name = String(name).slice(0, 20);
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

    // Freeze Guest moves while ZA WARUDO active
    if (room.effects.zaWarudoMovesLeft > 0 && playerColor !== room.hostColor) {
      return cb?.({ ok: false, error: 'Time is stopped!' });
    }

    const targetPiece = getPieceAt(room.chess, to);

    // Gojo Infinity Protection check
    if (
      room.effects.infinityTurns > 0 &&
      playerColor !== room.hostColor &&
      targetPiece &&
      targetPiece.color === room.hostColor &&
      targetPiece.type === 'r'
    ) {
      io.to(room.id).emit('troll:infinity_block', { square: to, attackerSquare: from });
      return cb?.({ ok: false, error: 'Blocked by Gojo Infinity!' });
    }

    // Special ZA WARUDO direct King K.O. if enemy King was exposed on host's extra move
    const legal = getLegalMoves(room);
    const isNormalLegal = legal.some((m) => m.from === from && m.to === to);
    if (!isNormalLegal) {
      // Allow host to K.O. exposed enemy king during ZA WARUDO if directly attacked
      if (playerColor === room.hostColor && room.effects.zaWarudoMovesLeft > 0 && targetPiece?.type === 'k') {
        try {
          const allRaw = room.chess.moves({ verbose: true });
          if (allRaw.some((m) => m.from === from && m.to === to)) {
            room.status = 'finished';
            room.winner = room.hostColor;
            room.endReason = 'ZA WARUDO K.O.!';
            room.lastMove = { from, to };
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

    room.lastMove = { from: moveObj.from, to: moveObj.to };
    room.moveHistory.push({
      san: moveObj.san,
      color: moveObj.color,
      from: moveObj.from,
      to: moveObj.to
    });

    // Handle ZA WARUDO consecutive double move
    let timeResumed = false;
    if (room.effects.zaWarudoMovesLeft > 0 && playerColor === room.hostColor) {
      room.effects.zaWarudoMovesLeft -= 1;
      if (room.effects.zaWarudoMovesLeft > 0) {
        // Force turn back to Host for the 2nd consecutive move!
        const nextFen = buildFenFromBoard(
          room.chess.board(),
          room.hostColor,
          room.chess.fen(),
          0,
          room.chess.moveNumber()
        );
        room.chess.load(nextFen, { skipValidation: true });
      } else {
        timeResumed = true;
      }
    }

    // Apply Malevolent Shrine trap if enemy stepped into or remains in domain
    const slashed = applyShrineTrap(room);
    if (slashed.length > 0) {
      io.to(room.id).emit('troll:shrine_slash', {
        slashed,
        anchor: room.effects.shrine?.anchor,
        squares: room.effects.shrine?.squares || []
      });
    }

    checkTurnEffectsDecay(room);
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
    emitRoomState(room);
  });

  socket.on('game:rematch', () => {
    const room = rooms.get(socket.data.roomId);
    if (!room) return;
    resetRoomForRematch(room);
    io.to(room.id).emit('game:rematched', {});
    emitRoomState(room);
  });

  // === SECRET ANIME TROLL ACTIONS (HOST ONLY) ===
  socket.on('troll:transform', (_payload, cb) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || socket.data.color !== room.hostColor || !room.secretTrollEnabled) {
      return cb?.({ ok: false, error: 'Unauthorized.' });
    }
    if (room.status !== 'playing') {
      return cb?.({ ok: false, error: 'Wait for opponent to join first!' });
    }
    room.transformed = true;

    const board = room.chess.board();
    const hostPieces = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = board[r][c];
        if (p && p.color === room.hostColor && ['r', 'n', 'b', 'p'].includes(p.type)) {
          hostPieces.push({ square: rcToSquare(r, c), type: p.type });
        }
      }
    }

    io.to(room.id).emit('troll:skill', {
      skill: 'transform',
      hostColor: room.hostColor,
      pieces: hostPieces
    });
    emitRoomState(room);
    cb?.({ ok: true });
  });

  socket.on('troll:reset_cooldowns', (_payload, cb) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || socket.data.color !== room.hostColor || !room.secretTrollEnabled) {
      return cb?.({ ok: false });
    }
    room.cooldowns = {};
    emitRoomState(room);
    cb?.({ ok: true });
  });

  socket.on('troll:skill', ({ skill, targetSquare, axis }, cb) => {
    const room = rooms.get(socket.data.roomId);
    if (!room || socket.data.color !== room.hostColor || !room.secretTrollEnabled) {
      return cb?.({ ok: false, error: 'Unauthorized.' });
    }
    if (room.status !== 'playing') {
      return cb?.({ ok: false, error: 'Game is not active.' });
    }
    if (!room.transformed) {
      return cb?.({ ok: false, error: 'Activate Anime Awakening first!' });
    }

    updateClocks(room);
    const enemyColor = room.hostColor === 'w' ? 'b' : 'w';
    const board = room.chess.board();
    const destroyed = [];
    const moved = [];

    if (skill === 'gojo_infinity') {
      room.effects.infinityTurns = 4; // 2 full rounds
      io.to(room.id).emit('troll:skill', {
        skill: 'gojo_infinity',
        hostColor: room.hostColor
      });
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    if (skill === 'gojo_purple') {
      const sq = targetSquare || 'd4';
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

      const nextFen = buildFenFromBoard(
        board,
        room.chess.turn(),
        room.chess.fen(),
        0,
        room.chess.moveNumber()
      );
      room.chess.load(nextFen, { skipValidation: true });

      io.to(room.id).emit('troll:skill', {
        skill: 'gojo_purple',
        hostColor: room.hostColor,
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
      room.effects.zaWarudoMovesLeft = 2;
      const nextFen = buildFenFromBoard(
        board,
        room.hostColor,
        room.chess.fen(),
        0,
        room.chess.moveNumber()
      );
      room.chess.load(nextFen, { skipValidation: true });

      io.to(room.id).emit('troll:skill', {
        skill: 'dio_zawarudo',
        hostColor: room.hostColor,
        movesLeft: 2
      });
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    if (skill === 'dio_roadroller') {
      const sq = targetSquare || 'd5';
      const { squares, topLeft } = build2x2Squares(sq);

      for (const zSq of squares) {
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
          continue; // Never delete Kings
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

      io.to(room.id).emit('troll:skill', {
        skill: 'dio_roadroller',
        hostColor: room.hostColor,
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
      const sq = targetSquare || 'c6';
      const { squares, topLeft } = build4x4Squares(sq);
      room.effects.shrine = {
        squares,
        anchor: topLeft,
        turnsLeft: 6 // 3 full rounds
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
      }

      io.to(room.id).emit('troll:skill', {
        skill: 'sukuna_shrine',
        hostColor: room.hostColor,
        topLeft,
        squares,
        destroyed
      });
      checkPostMoveEndConditions(room);
      emitRoomState(room);
      return cb?.({ ok: true });
    }

    if (skill === 'saitama_flip') {
      const sq = targetSquare || 'c6';
      const { squares, topLeft } = build4x4Squares(sq);

      // Collect enemy pieces in the 4x4 region first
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
          // Toss enemy King to a random empty square elsewhere on board!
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

        // 65% chance flung completely off board; 35% scrambled to another empty square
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

      io.to(room.id).emit('troll:skill', {
        skill: 'saitama_flip',
        hostColor: room.hostColor,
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

// Periodic clock tick check for timeouts (1s interval)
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
