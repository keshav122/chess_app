import React, { useState, useEffect, useRef, useMemo } from 'react';
import { Chess } from 'chess.js';
import {
  Users,
  Plus,
  LogIn,
  Zap,
  Flag,
  Handshake,
  RotateCcw,
  Sparkles,
  Send,
  Copy
} from 'lucide-react';
import { ChessBoard, BoardThemeId } from './ChessBoard';
import { PieceSetId } from './ChessPieceSvg';
import {
  VARIANTS,
  VariantId,
  VariantGameState,
  getVariantMeta,
  variantStateToFen,
  getLegalVariantMoves
} from '../engine/variants';
import { getOrCreatePlayerId, getPlayerName, setPlayerName } from '../services/profileService';
import { playChessSound } from '../utils/sound';

interface OpenRoom {
  roomId: string;
  hostName: string;
  timeControl: { label: string; minutes: number; increment: number };
  variantId?: VariantId;
  hostColorPref: string;
}

interface MultiplayerViewProps {
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
  initialRoomCode?: string;
  onReviewGame: (opts: {
    moves: string[];
    whiteName: string;
    blackName: string;
    resultText: string;
    userColor: 'w' | 'b';
  }) => void;
}

const TIME_CONTROLS = [
  { label: '3+0 Blitz', minutes: 3, increment: 0 },
  { label: '5+0 Blitz', minutes: 5, increment: 0 },
  { label: '10+0 Rapid', minutes: 10, increment: 0 },
  { label: 'Unlimited', minutes: 0, increment: 0 }
];

function formatClock(ms: number): string {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${s.toString().padStart(2, '0')}`;
}

export const MultiplayerView: React.FC<MultiplayerViewProps> = ({
  pieceSet = 'classic',
  boardTheme = 'green',
  initialRoomCode = '',
  onReviewGame
}) => {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);
  const [onlineCount, setOnlineCount] = useState(1);
  const [openRooms, setOpenRooms] = useState<OpenRoom[]>([]);
  const [nickname, setNickname] = useState(() => getPlayerName());

  const [selectedTc, setSelectedTc] = useState(TIME_CONTROLS[2]);
  const [selectedVariant, setSelectedVariant] = useState<VariantId>('standard');
  const [colorPref, setColorPref] = useState<'random' | 'w' | 'b'>('random');
  const [isPublicRoom, setIsPublicRoom] = useState(true);
  const [joinCode, setJoinCode] = useState(initialRoomCode);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  // Active match state
  const [roomId, setRoomId] = useState<string | null>(null);
  const [waitingRoomId, setWaitingRoomId] = useState<string | null>(null);
  const [quickMatching, setQuickMatching] = useState(false);

  const [activeVariantId, setActiveVariantId] = useState<VariantId>('standard');
  const [variantState, setVariantState] = useState<VariantGameState | null>(null);
  const [yourColor, setYourColor] = useState<'w' | 'b'>('w');
  const [opponentName, setOpponentName] = useState('Opponent');
  const [chess, setChess] = useState(() => new Chess());
  const [moves, setMoves] = useState<string[]>([]);
  const [lastMove, setLastMove] = useState<{ from: string; to: string } | null>(null);
  const [gameOverText, setGameOverText] = useState<string | null>(null);
  const [drawOfferedByOpp, setDrawOfferedByOpp] = useState(false);
  const [rematchOffered, setRematchOffered] = useState(false);

  const [clocks, setClocks] = useState<{
    w: number;
    b: number;
    unlimited: boolean;
    turn: 'w' | 'b';
    lastTick: number;
  } | null>(null);
  const [displayClocks, setDisplayClocks] = useState<{ w: number; b: number }>({ w: 600000, b: 600000 });

  const [chatMessages, setChatMessages] = useState<{ sender: string; text: string }[]>([]);
  const [chatInput, setChatInput] = useState('');

  useEffect(() => {
    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
    wsRef.current = ws;

    ws.onopen = () => {
      setConnected(true);
      ws.send(
        JSON.stringify({
          type: 'hello',
          playerId: getOrCreatePlayerId(),
          name: getPlayerName()
        })
      );
    };

    ws.onclose = () => {
      setConnected(false);
    };

    ws.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }

      switch (msg.type) {
        case 'lobby_state':
          setOnlineCount(msg.onlineCount || 1);
          setOpenRooms(msg.openRooms || []);
          break;
        case 'room_created':
          setWaitingRoomId(msg.roomId);
          setQuickMatching(false);
          setStatusMsg(null);
          break;
        case 'quick_match_waiting':
          setQuickMatching(true);
          setWaitingRoomId(null);
          break;
        case 'quick_match_cancelled':
          setQuickMatching(false);
          break;
        case 'game_start': {
          const vId: VariantId = msg.variantId || 'standard';
          setWaitingRoomId(null);
          setQuickMatching(false);
          setRoomId(msg.roomId);
          setActiveVariantId(vId);
          setVariantState(msg.variantState || null);
          setYourColor(msg.yourColor);
          setOpponentName(msg.opponent?.name || 'Opponent');
          setChess(new Chess());
          setMoves([]);
          setLastMove(null);
          setGameOverText(null);
          setDrawOfferedByOpp(false);
          setRematchOffered(false);
          setChatMessages([]);
          setClocks(msg.clocks);
          setDisplayClocks({ w: msg.clocks.w, b: msg.clocks.b });
          playChessSound('move');
          break;
        }
        case 'move_made': {
          if (msg.variantId && msg.variantId !== 'standard' && msg.variantState) {
            setVariantState(msg.variantState);
            if (msg.move?.from && msg.move?.to) {
              setLastMove({ from: msg.move.from, to: msg.move.to });
            }
            setMoves(msg.variantState.moves || []);
            playChessSound(msg.variantState.inCheck ? 'check' : 'move');
          } else {
            setChess((prev) => {
              const next = new Chess(prev.fen());
              const m = next.move(msg.move);
              if (m) {
                setLastMove({ from: m.from, to: m.to });
                setMoves((old) => [...old, m.san]);
                playChessSound(m.captured ? 'capture' : next.inCheck() ? 'check' : 'move');
              }
              return next;
            });
          }
          if (msg.clocks) {
            setClocks(msg.clocks);
            setDisplayClocks({ w: msg.clocks.w, b: msg.clocks.b });
          }
          break;
        }
        case 'game_over':
          if (msg.winner === 'draw') {
            setGameOverText(`Draw by ${msg.reason}`);
          } else {
            const winnerLabel = msg.winner === 'w' ? 'White' : 'Black';
            setGameOverText(`${winnerLabel} wins by ${msg.reason}`);
          }
          playChessSound('gameover');
          break;
        case 'draw_offered':
          setDrawOfferedByOpp(true);
          break;
        case 'draw_declined':
          setStatusMsg('Draw offer declined.');
          break;
        case 'rematch_offered':
          setRematchOffered(true);
          break;
        case 'opponent_left':
          setGameOverText('Opponent disconnected');
          break;
        case 'chat':
          setChatMessages((prev) => [...prev, { sender: msg.sender, text: msg.text }]);
          break;
        case 'error':
          setStatusMsg(msg.message);
          break;
      }
    };

    return () => {
      ws.close();
    };
  }, []);

  // Tick active clock locally
  useEffect(() => {
    if (!roomId || !clocks || clocks.unlimited || gameOverText || moves.length === 0) return;
    const interval = setInterval(() => {
      const elapsed = Date.now() - clocks.lastTick;
      setDisplayClocks({
        w: clocks.turn === 'w' ? Math.max(0, clocks.w - elapsed) : clocks.w,
        b: clocks.turn === 'b' ? Math.max(0, clocks.b - elapsed) : clocks.b
      });
    }, 250);
    return () => clearInterval(interval);
  }, [roomId, clocks, gameOverText, moves.length]);

  const sendWs = (payload: object) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(payload));
    }
  };

  const handleSaveName = (val: string) => {
    setNickname(val);
    setPlayerName(val);
    sendWs({ type: 'hello', playerId: getOrCreatePlayerId(), name: val || 'Player' });
  };

  const handleMove = (from: string, to: string, promotion?: string) => {
    if (!roomId || gameOverText) return false;

    if (activeVariantId !== 'standard' && variantState) {
      if (variantState.turn !== yourColor) return false;
      const legal = getLegalVariantMoves(variantState, from);
      if (!legal.some((m) => m.to === to)) return false;
      sendWs({ type: 'move', move: { from, to, promotion } });
      return true;
    }

    if (chess.turn() !== yourColor) return false;
    const test = new Chess(chess.fen());
    const m = test.move({ from, to, promotion });
    if (!m) return false;

    sendWs({
      type: 'move',
      move: { from, to, promotion },
      fen: test.fen()
    });
    return true;
  };

  const sendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim()) return;
    sendWs({ type: 'chat', text: chatInput.trim() });
    setChatInput('');
  };

  const whiteName = yourColor === 'w' ? `${nickname} (You)` : opponentName;
  const blackName = yourColor === 'b' ? `${nickname} (You)` : opponentName;

  const isVariantMatch = activeVariantId !== 'standard' && variantState !== null;
  const activeFen = isVariantMatch && variantState ? variantStateToFen(variantState) : chess.fen();
  const activeTurn = isVariantMatch && variantState ? variantState.turn : chess.turn();
  const activePieceSet: PieceSetId = isVariantMatch ? 'royal' : pieceSet;

  if (roomId) {
    return (
      <div className="mp-game-layout">
        <div className="mp-board-col">
          <div className="player-banner">
            <span>{yourColor === 'w' ? `⬛ ${blackName}` : `⬜ ${whiteName}`}</span>
            {clocks && !clocks.unlimited && (
              <span className="clock-pill">
                {formatClock(yourColor === 'w' ? displayClocks.b : displayClocks.w)}
              </span>
            )}
          </div>

          <ChessBoard
            fen={activeFen}
            orientation={yourColor}
            interactive={!gameOverText && activeTurn === yourColor}
            allowedColor={yourColor}
            lastMove={lastMove}
            pieceSet={activePieceSet}
            boardTheme={boardTheme}
            customLegalMoves={
              isVariantMatch && variantState
                ? (sq) =>
                    getLegalVariantMoves(variantState, sq).map((m) => ({
                      to: m.to,
                      captured: Boolean(m.captured)
                    }))
                : undefined
            }
            customInCheck={isVariantMatch && variantState ? variantState.inCheck : undefined}
            onMove={handleMove}
          />

          <div className="player-banner">
            <span>{yourColor === 'w' ? `⬜ ${whiteName}` : `⬛ ${blackName}`}</span>
            {clocks && !clocks.unlimited && (
              <span className="clock-pill">
                {formatClock(yourColor === 'w' ? displayClocks.w : displayClocks.b)}
              </span>
            )}
          </div>
        </div>

        <div className="mp-side-col">
          <div className="panel-card">
            <div className="mp-room-header">
              <span>
                Room: <strong>{roomId}</strong>
                {isVariantMatch && (
                  <span className="variant-pill" style={{ marginLeft: 8 }}>
                    {getVariantMeta(activeVariantId).name}
                  </span>
                )}
              </span>
              <span className="turn-pill">
                {gameOverText
                  ? gameOverText
                  : activeTurn === yourColor
                  ? 'Your Turn'
                  : `${opponentName}'s Turn`}
              </span>
            </div>

            {drawOfferedByOpp && !gameOverText && (
              <div className="draw-banner">
                <span>Opponent offers a draw.</span>
                <div>
                  <button
                    className="btn-primary-xs"
                    onClick={() => {
                      setDrawOfferedByOpp(false);
                      sendWs({ type: 'accept_draw' });
                    }}
                  >
                    Accept
                  </button>
                  <button
                    className="btn-ghost"
                    onClick={() => {
                      setDrawOfferedByOpp(false);
                      sendWs({ type: 'decline_draw' });
                    }}
                  >
                    Decline
                  </button>
                </div>
              </div>
            )}

            <div className="mp-actions-row">
              {!gameOverText ? (
                <>
                  <button className="btn-ghost" onClick={() => sendWs({ type: 'offer_draw' })}>
                    <Handshake size={15} /> Offer Draw
                  </button>
                  <button className="btn-danger-ghost" onClick={() => sendWs({ type: 'resign' })}>
                    <Flag size={15} /> Resign
                  </button>
                </>
              ) : (
                <>
                  <button className="btn-primary-xs" onClick={() => sendWs({ type: 'rematch_request' })}>
                    <RotateCcw size={14} /> {rematchOffered ? 'Accept Rematch' : 'Rematch'}
                  </button>
                  {moves.length > 0 && !isVariantMatch && (
                    <button
                      className="btn-accent-sm"
                      onClick={() =>
                        onReviewGame({
                          moves,
                          whiteName,
                          blackName,
                          resultText: gameOverText,
                          userColor: yourColor
                        })
                      }
                    >
                      <Sparkles size={14} /> Review Match
                    </button>
                  )}
                  <button
                    className="btn-ghost"
                    onClick={() => {
                      sendWs({ type: 'leave_room' });
                      setRoomId(null);
                    }}
                  >
                    Leave
                  </button>
                </>
              )}
            </div>
          </div>

          <div className="panel-card mp-moves-card">
            <h4 className="panel-subtitle">Moves</h4>
            <div className="moves-text-list">
              {moves.length === 0 ? (
                <span className="muted-text">Waiting for White's first move...</span>
              ) : (
                moves.map((m, i) => (
                  <span key={i} className="move-token">
                    {i % 2 === 0 ? `${Math.floor(i / 2) + 1}. ` : ''}
                    {m}
                  </span>
                ))
              )}
            </div>
          </div>

          <div className="panel-card mp-chat-card">
            <h4 className="panel-subtitle">Match Chat</h4>
            <div className="chat-log">
              {chatMessages.map((c, i) => (
                <div key={i} className="chat-line">
                  <strong>{c.sender}:</strong> {c.text}
                </div>
              ))}
            </div>
            <form className="chat-form" onSubmit={sendChat}>
              <input
                type="text"
                placeholder="Say hello or gg..."
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
              />
              <button type="submit" className="btn-icon">
                <Send size={15} />
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="mp-lobby-layout">
      <div className="panel-card mp-lobby-hero">
        <div className="lobby-top">
          <div>
            <h2 className="panel-title">
              <Users size={20} /> Play Online with Friends & Website Visitors
            </h2>
            <p className="muted-text">
              Anyone accessing this website can join your open room, enter your room code, or use Quick Match.
            </p>
          </div>
          <div className="online-badge">
            <span className={`dot ${connected ? 'dot-on' : 'dot-off'}`} />
            {onlineCount} Online
          </div>
        </div>

        <div className="nickname-row">
          <label className="field-label">Your Display Name</label>
          <input
            className="text-input"
            value={nickname}
            maxLength={24}
            onChange={(e) => handleSaveName(e.target.value)}
            placeholder="Enter your name..."
          />
        </div>

        {statusMsg && <div className="status-alert">{statusMsg}</div>}
      </div>

      <div className="mp-lobby-grid">
        {/* Create Room & Quick Match */}
        <div className="panel-card">
          <h3 className="panel-title">
            <Plus size={18} /> Start a Match
          </h3>

          <label className="field-label">Time Control</label>
          <div className="pill-group">
            {TIME_CONTROLS.map((tc) => (
              <button
                key={tc.label}
                className={`pill-btn ${selectedTc.label === tc.label ? 'active' : ''}`}
                onClick={() => setSelectedTc(tc)}
              >
                {tc.label}
              </button>
            ))}
          </div>

          <label className="field-label" style={{ marginTop: 14 }}>
            Game Version
          </label>
          <div className="pill-group">
            {VARIANTS.map((v) => (
              <button
                key={v.id}
                className={`pill-btn ${selectedVariant === v.id ? 'active' : ''}`}
                onClick={() => setSelectedVariant(v.id)}
              >
                {v.name}
              </button>
            ))}
          </div>

          <label className="field-label" style={{ marginTop: 14 }}>
            Your Side
          </label>
          <div className="pill-group">
            {(
              [
                { id: 'random', label: 'Random' },
                { id: 'w', label: 'White' },
                { id: 'b', label: 'Black' }
              ] as const
            ).map((c) => (
              <button
                key={c.id}
                className={`pill-btn ${colorPref === c.id ? 'active' : ''}`}
                onClick={() => setColorPref(c.id)}
              >
                {c.label}
              </button>
            ))}
          </div>

          <label className="checkbox-row">
            <input
              type="checkbox"
              checked={isPublicRoom}
              onChange={(e) => setIsPublicRoom(e.target.checked)}
            />
            List room publicly in the website lobby
          </label>

          <div className="mp-start-buttons">
            <button
              className="btn-primary"
              onClick={() =>
                sendWs({
                  type: 'create_room',
                  timeControl: selectedTc,
                  variantId: selectedVariant,
                  color: colorPref,
                  isPublic: isPublicRoom
                })
              }
            >
              <Plus size={16} /> Create Room
            </button>
            <button
              className="btn-secondary"
              onClick={() =>
                quickMatching
                  ? sendWs({ type: 'cancel_quick_match' })
                  : sendWs({ type: 'quick_match', timeControl: selectedTc, variantId: selectedVariant })
              }
            >
              <Zap size={16} /> {quickMatching ? 'Cancel Quick Match...' : 'Quick Match'}
            </button>
          </div>

          {waitingRoomId && (
            <div className="waiting-room-box">
              <div>
                Waiting for opponent in room <strong>{waitingRoomId}</strong>
              </div>
              <div className="waiting-actions">
                <button
                  className="btn-ghost"
                  onClick={() =>
                    navigator.clipboard?.writeText(
                      `${window.location.origin}${window.location.pathname}?room=${waitingRoomId}`
                    )
                  }
                >
                  <Copy size={14} /> Copy Invite Link
                </button>
                <button
                  className="btn-danger-ghost"
                  onClick={() => {
                    sendWs({ type: 'leave_room' });
                    setWaitingRoomId(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Join by Code & Open Rooms */}
        <div className="panel-card">
          <h3 className="panel-title">
            <LogIn size={18} /> Join a Match
          </h3>
          <div className="join-code-row">
            <input
              className="text-input"
              placeholder="Enter 6-letter Room Code (e.g. AB12CD)"
              value={joinCode}
              onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
              maxLength={8}
            />
            <button
              className="btn-primary"
              onClick={() => sendWs({ type: 'join_room', roomId: joinCode })}
            >
              Join
            </button>
          </div>

          <h4 className="panel-subtitle" style={{ marginTop: 18 }}>
            Open Rooms on This Website ({openRooms.length})
          </h4>
          {openRooms.length === 0 ? (
            <p className="muted-text">No open public rooms yet. Create one or hit Quick Match!</p>
          ) : (
            <div className="open-rooms-list">
              {openRooms.map((r) => (
                <div key={r.roomId} className="open-room-row">
                  <div>
                    <strong>{r.hostName}</strong>
                    <div className="muted-text" style={{ fontSize: 12 }}>
                      {getVariantMeta(r.variantId || 'standard').name} • {r.timeControl.label} • Code: {r.roomId}
                    </div>
                  </div>
                  <button
                    className="btn-primary-xs"
                    onClick={() => sendWs({ type: 'join_room', roomId: r.roomId })}
                  >
                    Join Game
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
