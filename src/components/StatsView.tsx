import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  Clock,
  Crown,
  Flame,
  Sparkles,
  Target,
  TrendingUp,
  Trophy,
  Zap,
  Compass,
  Play,
  ArrowRight,
  Award,
  ShieldCheck
} from 'lucide-react';
import { ChessBoard, BoardThemeId } from './ChessBoard';
import { PieceSetId } from './ChessPieceSvg';
import { MatchSummary, PlayerProfile } from '../services/profileService';
import { AuthUser } from '../services/authService';
import { DIFFICULTIES } from '../engine/difficulties';
import { deriveOutcomeFromResult } from '../engine/insightsExtractor';

type StatsSubTab = 'overview' | 'openings' | 'tactics' | 'strategy' | 'endgames' | 'time' | 'brilliant';
type DateRangeId = '7D' | '30D' | '90D' | '1Y' | 'ALL';
type TimeControlFilter = 'all' | 'rapid' | 'ten_min' | 'blitz' | 'untimed' | 'computer' | 'multiplayer' | 'imported';

interface StatsViewProps {
  profile: PlayerProfile;
  authUser: AuthUser | null;
  playerName: string;
  pieceSet?: PieceSetId;
  boardTheme?: BoardThemeId;
  onOpenReviewForMatch: (matchId: string, jumpToPly?: number) => void;
  onPracticeMotif: (motif?: string) => void;
  onOpenImport: () => void;
  onOpenLessons: () => void;
  onPlayComputer: () => void;
}

function getMatchOutcome(m: MatchSummary): 'win' | 'loss' | 'draw' {
  if (m.outcome) return m.outcome;
  return deriveOutcomeFromResult(m.result, m.userColor || 'w');
}

function parseBotElo(eloStr: string): number {
  const num = parseInt(eloStr.replace(/[^0-9]/g, ''), 10);
  return Number.isNaN(num) ? 1000 : num;
}

function getMatchOpponentRating(m: MatchSummary): number {
  if (typeof m.opponentRating === 'number') return m.opponentRating;
  const diff = DIFFICULTIES.find((d) => m.opponent.toLowerCase().includes(d.name.toLowerCase()));
  if (diff) return parseBotElo(diff.elo);
  return 1000;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Recent';
  return d.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

const TrendChart: React.FC<{ values: number[]; label: string; suffix?: string; color?: string }> = ({
  values,
  label,
  suffix = '',
  color = '#81b64c'
}) => {
  if (values.length < 2) {
    return (
      <div className="stats-chart-empty">
        <TrendingUp size={20} />
        <span>Play or import at least 2 games to plot your {label.toLowerCase()} trend.</span>
      </div>
    );
  }

  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = Math.max(10, max - min);
  const padMin = Math.floor(min - span * 0.12);
  const padMax = Math.ceil(max + span * 0.12);
  const w = 520;
  const h = 130;

  const pts = values.map((v, i) => {
    const x = (i / (values.length - 1)) * (w - 24) + 12;
    const y = h - 14 - ((v - padMin) / Math.max(1, padMax - padMin)) * (h - 28);
    return { x, y, v };
  });

  const polyline = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
  const area = `12,${h - 14} ${polyline} ${(w - 12).toFixed(1)},${h - 14}`;

  return (
    <div className="stats-chart-wrap">
      <div className="stats-chart-head">
        <span className="muted small">{label} Trend ({values.length} games)</span>
        <span className="stats-chart-latest">
          Latest: <strong>{values[values.length - 1]}{suffix}</strong>
        </span>
      </div>
      <svg viewBox={`0 0 ${w} ${h}`} className="stats-svg-chart" preserveAspectRatio="none">
        <defs>
          <linearGradient id="statsAreaGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={color} stopOpacity="0.32" />
            <stop offset="100%" stopColor={color} stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <polygon points={area} fill="url(#statsAreaGrad)" />
        <polyline fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" points={polyline} />
        {pts.map((p, idx) => (
          <circle key={idx} cx={p.x} cy={p.y} r="3.2" fill={color} />
        ))}
      </svg>
    </div>
  );
};

export const StatsView: React.FC<StatsViewProps> = ({
  profile,
  authUser,
  playerName,
  pieceSet = 'classic',
  boardTheme = 'green',
  onOpenReviewForMatch,
  onPracticeMotif,
  onOpenImport,
  onOpenLessons,
  onPlayComputer
}) => {
  const [subTab, setSubTab] = useState<StatsSubTab>('overview');
  const [dateRange, setDateRange] = useState<DateRangeId>('90D');
  const [tcFilter, setTcFilter] = useState<TimeControlFilter>('all');
  const [viewMode, setViewMode] = useState<'all' | 'strengths'>('all');
  const [openingSide, setOpeningSide] = useState<'w' | 'b'>('w');
  const [tacticsMode, setTacticsMode] = useState<'found' | 'allowed'>('found');
  const [strategyPosFilter, setStrategyPosFilter] = useState<'all' | 'balanced' | 'advantage' | 'disadvantage'>('all');

  const filteredMatches = useMemo(() => {
    const now = Date.now();
    const daysMap: Record<DateRangeId, number> = { '7D': 7, '30D': 30, '90D': 90, '1Y': 365, ALL: 36500 };
    const cutoff = now - daysMap[dateRange] * 86400000;

    return profile.matches.filter((m) => {
      const t = Date.parse(m.date);
      if (!Number.isNaN(t) && t < cutoff) return false;
      if (tcFilter === 'all') return true;
      if (tcFilter === 'computer') return m.mode === 'computer';
      if (tcFilter === 'multiplayer') return m.mode === 'multiplayer';
      if (tcFilter === 'imported') return m.mode === 'imported';
      return m.timeControl === tcFilter;
    });
  }, [profile.matches, dateRange, tcFilter]);

  const overviewStats = useMemo(() => {
    const total = filteredMatches.length;
    let wins = 0;
    let draws = 0;
    let losses = 0;
    let bestWin: { opponent: string; rating: number; date: string } | null = null;
    let highestRating = profile.ratings?.[tcFilter === 'all' ? 'rapid' : tcFilter] || 800;
    let highestRatingDate = '';

    let oppSumAll = 0;
    let oppSumWin = 0;
    let oppSumDraw = 0;
    let oppSumLoss = 0;

    let currentStreak = 0;
    let bestStreak = 0;
    const chrono = [...filteredMatches].reverse();
    const ratingSeries: number[] = [];
    const accuracySeries: number[] = [];

    for (const m of chrono) {
      const out = getMatchOutcome(m);
      const oppR = getMatchOpponentRating(m);
      oppSumAll += oppR;

      if (typeof m.playerRatingAfter === 'number') {
        ratingSeries.push(m.playerRatingAfter);
        if (m.playerRatingAfter >= highestRating) {
          highestRating = m.playerRatingAfter;
          highestRatingDate = m.date;
        }
      }
      accuracySeries.push(m.accuracy);

      if (out === 'win') {
        wins += 1;
        oppSumWin += oppR;
        currentStreak += 1;
        if (currentStreak > bestStreak) bestStreak = currentStreak;
        if (!bestWin || oppR >= bestWin.rating) {
          bestWin = { opponent: m.opponent, rating: oppR, date: m.date };
        }
      } else {
        currentStreak = 0;
        if (out === 'draw') {
          draws += 1;
          oppSumDraw += oppR;
        } else {
          losses += 1;
          oppSumLoss += oppR;
        }
      }
    }

    const avgAcc = total > 0 ? Math.round(filteredMatches.reduce((s, m) => s + m.accuracy, 0) / total) : 0;

    return {
      total,
      wins,
      draws,
      losses,
      winPct: total > 0 ? ((wins / total) * 100).toFixed(1) : '0.0',
      drawPct: total > 0 ? ((draws / total) * 100).toFixed(1) : '0.0',
      lossPct: total > 0 ? ((losses / total) * 100).toFixed(1) : '0.0',
      highestRating,
      highestRatingDate,
      bestWin,
      bestStreak,
      avgOppAll: total > 0 ? Math.round(oppSumAll / total) : 0,
      avgOppWin: wins > 0 ? Math.round(oppSumWin / wins) : 0,
      avgOppDraw: draws > 0 ? Math.round(oppSumDraw / draws) : 0,
      avgOppLoss: losses > 0 ? Math.round(oppSumLoss / losses) : 0,
      avgAcc,
      ratingSeries,
      accuracySeries
    };
  }, [filteredMatches, profile.ratings, tcFilter]);

  const openingStats = useMemo(() => {
    const withOpening = filteredMatches.filter((m) => m.openingMetrics || m.openingName);
    const accList = filteredMatches
      .map((m) => m.phaseAccuracy?.opening)
      .filter((v): v is number => typeof v === 'number');
    const devList = withOpening
      .map((m) => m.openingMetrics?.development)
      .filter((v): v is number => typeof v === 'number');
    const ksList = withOpening
      .map((m) => m.openingMetrics?.kingSafety)
      .filter((v): v is number => typeof v === 'number');
    const castledCount = withOpening.filter((m) => m.openingMetrics?.castled).length;

    const byOpeningMap = new Map<
      string,
      { eco: string; name: string; games: number; wins: number; draws: number; losses: number; accSum: number; accCount: number }
    >();

    for (const m of filteredMatches) {
      const side = m.userColor === 'b' ? 'b' : 'w';
      if (side !== openingSide) continue;
      const name = m.openingName || 'Standard Game';
      const eco = m.openingEco || 'A00';
      const key = `${eco}:${name}`;
      const row = byOpeningMap.get(key) || {
        eco,
        name,
        games: 0,
        wins: 0,
        draws: 0,
        losses: 0,
        accSum: 0,
        accCount: 0
      };
      row.games += 1;
      const out = getMatchOutcome(m);
      if (out === 'win') row.wins += 1;
      else if (out === 'draw') row.draws += 1;
      else row.losses += 1;
      const opAcc = m.phaseAccuracy?.opening ?? m.accuracy;
      row.accSum += opAcc;
      row.accCount += 1;
      byOpeningMap.set(key, row);
    }

    const openingsList = Array.from(byOpeningMap.values()).sort((a, b) => b.games - a.games);

    return {
      openingAccuracy: accList.length > 0 ? Math.round(accList.reduce((a, b) => a + b, 0) / accList.length) : overviewStats.avgAcc,
      development: devList.length > 0 ? Math.round(devList.reduce((a, b) => a + b, 0) / devList.length) : 0,
      kingSafety: ksList.length > 0 ? Math.round(ksList.reduce((a, b) => a + b, 0) / ksList.length) : 0,
      castleRate: withOpening.length > 0 ? Math.round((castledCount / withOpening.length) * 100) : 0,
      openingsList
    };
  }, [filteredMatches, openingSide, overviewStats.avgAcc]);

  const tacticsStats = useMemo(() => {
    const foundCounts: Record<string, number> = {};
    const allowedCounts: Record<string, number> = {};

    for (const m of filteredMatches) {
      if (m.tacticsFound) {
        for (const [k, v] of Object.entries(m.tacticsFound)) {
          foundCounts[k] = (foundCounts[k] || 0) + v;
        }
      }
      if (m.tacticsAllowed) {
        for (const [k, v] of Object.entries(m.tacticsAllowed)) {
          allowedCounts[k] = (allowedCounts[k] || 0) + v;
        }
      }
    }

    // Also include profile.mistakeCounts fallback if no per-match tacticsAllowed yet
    if (Object.keys(allowedCounts).length === 0) {
      if (profile.mistakeCounts.missed_tactic > 0) allowedCounts['Tactical Shots'] = profile.mistakeCounts.missed_tactic;
      if (profile.mistakeCounts.hanging_piece > 0) allowedCounts['Hanging Pieces'] = profile.mistakeCounts.hanging_piece;
      if (profile.mistakeCounts.missed_mate > 0) allowedCounts['Mate Threats'] = profile.mistakeCounts.missed_mate;
    }

    const motifs = ['Pins', 'Forks', 'Discoveries', 'Skewers', 'Hanging Pieces', 'Sacrifices', 'Mate Threats', 'Tactical Shots'];
    const rows = motifs.map((motif) => {
      const found = foundCounts[motif] || 0;
      const allowed = allowedCounts[motif] || 0;
      const total = found + allowed;
      const hitRate = total > 0 ? Math.round((found / total) * 100) : null;
      return { motif, found, allowed, hitRate };
    });

    return rows;
  }, [filteredMatches, profile.mistakeCounts]);

  const strategyStats = useMemo(() => {
    const withStrat = filteredMatches.filter((m) => m.strategyMetrics);
    const avgOf = (getter: (m: MatchSummary) => number | null | undefined) => {
      const vals = withStrat.map(getter).filter((v): v is number => typeof v === 'number');
      return vals.length > 0 ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : null;
    };

    const selectedAcc =
      strategyPosFilter === 'all'
        ? avgOf((m) => m.strategyMetrics?.overall) ?? overviewStats.avgAcc
        : strategyPosFilter === 'balanced'
        ? avgOf((m) => m.strategyMetrics?.balanced)
        : strategyPosFilter === 'advantage'
        ? avgOf((m) => m.strategyMetrics?.advantage)
        : avgOf((m) => m.strategyMetrics?.disadvantage);

    return {
      overall: selectedAcc,
      pieceActivity: avgOf((m) => m.strategyMetrics?.pieceActivity),
      centerControl: avgOf((m) => m.strategyMetrics?.centerControl),
      pawnStructure: avgOf((m) => m.strategyMetrics?.pawnStructure)
    };
  }, [filteredMatches, strategyPosFilter, overviewStats.avgAcc]);

  const endgameStats = useMemo(() => {
    const endgames = filteredMatches.filter((m) => m.endgameInfo?.reached);
    const winRateFor = (state: 'better' | 'equal' | 'worse') => {
      const subset = endgames.filter((m) => m.endgameInfo?.entryState === state);
      if (subset.length === 0) return { pct: null, count: 0 };
      const wins = subset.filter((m) => getMatchOutcome(m) === 'win').length;
      return { pct: Math.round((wins / subset.length) * 100), count: subset.length };
    };

    const types: { id: 'kp' | 'rook' | 'minor' | 'queen'; label: string }[] = [
      { id: 'kp', label: 'King & Pawn' },
      { id: 'rook', label: 'Rook Endgames' },
      { id: 'minor', label: 'Minor Piece' },
      { id: 'queen', label: 'Queen Endgames' }
    ];

    const byType = types.map((t) => {
      const sub = endgames.filter((m) => m.endgameInfo?.type === t.id);
      const wins = sub.filter((m) => getMatchOutcome(m) === 'win').length;
      return {
        ...t,
        count: sub.length,
        winPct: sub.length > 0 ? Math.round((wins / sub.length) * 100) : null
      };
    });

    const egAccs = filteredMatches
      .map((m) => m.phaseAccuracy?.endgame)
      .filter((v): v is number => typeof v === 'number');

    return {
      total: endgames.length,
      avgAccuracy: egAccs.length > 0 ? Math.round(egAccs.reduce((a, b) => a + b, 0) / egAccs.length) : null,
      fromBetter: winRateFor('better'),
      fromEqual: winRateFor('equal'),
      fromWorse: winRateFor('worse'),
      byType
    };
  }, [filteredMatches]);

  const timeStats = useMemo(() => {
    const withTime = filteredMatches.filter((m) => m.timeStats);
    const advVals = withTime.map((m) => m.timeStats?.timeAdvantageRate).filter((v): v is number => typeof v === 'number');
    const lowVals = withTime.map((m) => m.timeStats?.lowTimeAccuracy).filter((v): v is number => typeof v === 'number');
    const fastLosses = withTime.filter((m) => m.timeStats?.fastLoss).length;
    const flagged = withTime.filter((m) => m.timeStats?.flagged).length;
    const swindles = withTime.filter((m) => m.timeStats?.swindle).length;
    const losses = filteredMatches.filter((m) => getMatchOutcome(m) === 'loss').length;
    const wins = filteredMatches.filter((m) => getMatchOutcome(m) === 'win').length;

    return {
      timeAdvantageRate: advVals.length > 0 ? Math.round(advVals.reduce((a, b) => a + b, 0) / advVals.length) : null,
      lowTimeAccuracy: lowVals.length > 0 ? Math.round(lowVals.reduce((a, b) => a + b, 0) / lowVals.length) : null,
      fastLossRate: losses > 0 ? Math.round((fastLosses / losses) * 100) : 0,
      flagRate: losses > 0 ? Math.round((flagged / losses) * 100) : 0,
      swindleRate: wins > 0 ? Math.round((swindles / wins) * 100) : 0,
      sampleCount: withTime.length
    };
  }, [filteredMatches]);

  const brilliantList = useMemo(() => {
    const items: {
      matchId: string;
      opponent: string;
      date: string;
      ply: number;
      san: string;
      fenBefore: string;
      uci: string;
      hasArchive: boolean;
    }[] = [];

    for (const m of filteredMatches) {
      if (Array.isArray(m.brilliantMoves)) {
        for (const bm of m.brilliantMoves) {
          items.push({
            matchId: m.id,
            opponent: m.opponent,
            date: m.date,
            ply: bm.ply,
            san: bm.san,
            fenBefore: bm.fenBefore,
            uci: bm.uci,
            hasArchive: Boolean(m.hasArchive)
          });
        }
      }
    }
    return items;
  }, [filteredMatches]);

  // Smart Coach Recommendation
  const coachTip = useMemo(() => {
    if (filteredMatches.length === 0) {
      return {
        title: 'Build Your Insights Profile',
        desc: 'Play a game against the computer or import your Chess.com / Lichess games to unlock personalized Opening, Tactics, Endgame, and Time insights.',
        cta: 'Import Games',
        action: onOpenImport
      };
    }
    if (timeStats.lowTimeAccuracy !== null && timeStats.lowTimeAccuracy < 65) {
      return {
        title: `Low Time Accuracy is ${timeStats.lowTimeAccuracy}%`,
        desc: 'Your accuracy drops sharply under 30 seconds. Practice pattern recognition in the Trainer so forcing moves become automatic.',
        cta: 'Drill Tactics',
        action: () => onPracticeMotif()
      };
    }
    if (endgameStats.fromBetter.pct !== null && endgameStats.fromBetter.pct < 70) {
      return {
        title: `Endgame Conversion: ${endgameStats.fromBetter.pct}% from Better Positions`,
        desc: 'Sharpen king opposition and rook endgame technique with interactive Endgame Lessons.',
        cta: 'Open Lessons',
        action: onOpenLessons
      };
    }
    const worstMotif = [...tacticsStats].filter((r) => r.allowed > 0).sort((a, b) => b.allowed - a.allowed)[0];
    if (worstMotif) {
      return {
        title: `Focus Area: ${worstMotif.motif} (${worstMotif.allowed} allowed)`,
        desc: `You missed or allowed ${worstMotif.motif.toLowerCase()} most often in recent games. Run targeted drills to plug this leak.`,
        cta: 'Train Now',
        action: () => onPracticeMotif(worstMotif.motif)
      };
    }
    return {
      title: `Strong Form — ${overviewStats.avgAcc}% Avg Accuracy`,
      desc: 'Challenge a higher-rated bot or sharpen your opening repertoire with Guided Lessons.',
      cta: 'Play Computer',
      action: onPlayComputer
    };
  }, [filteredMatches.length, timeStats.lowTimeAccuracy, endgameStats.fromBetter.pct, tacticsStats, overviewStats.avgAcc, onOpenImport, onPracticeMotif, onOpenLessons, onPlayComputer]);

  const currentRating =
    profile.ratings?.[tcFilter === 'all' ? 'rapid' : tcFilter] ??
    profile.ratings?.rapid ??
    800;

  return (
    <div className="stats-shell">
      {/* Header */}
      <div className="stats-hero-card">
        <div className="stats-user-row">
          <div className="stats-avatar">{(playerName || 'G')[0].toUpperCase()}</div>
          <div>
            <div className="stats-username-row">
              <h2>{authUser ? authUser.displayName : playerName}</h2>
              {authUser && <span className="badge-pill">@{authUser.username}</span>}
              <span className="badge-pill badge-accent">Rating {currentRating}</span>
            </div>
            <p className="muted small">
              {authUser?.createdAt
                ? `Joined ${formatShortDate(authUser.createdAt)}`
                : 'Local Player Profile'}{' '}
              • {profile.matches.length} total analyzed games
            </p>
          </div>
        </div>

        <div className="stats-filters-bar">
          <select
            className="select-input stats-tc-select"
            value={tcFilter}
            onChange={(e) => setTcFilter(e.target.value as TimeControlFilter)}
          >
            <option value="all">All Modes & Time Controls</option>
            <option value="ten_min">10 Min</option>
            <option value="rapid">Rapid (15+10)</option>
            <option value="blitz">Blitz (5+0)</option>
            <option value="untimed">Untimed</option>
            <option value="computer">vs Computer</option>
            <option value="multiplayer">Multiplayer</option>
            <option value="imported">Imported Games</option>
          </select>

          <div className="stats-pill-group">
            {(['7D', '30D', '90D', '1Y', 'ALL'] as DateRangeId[]).map((r) => (
              <button
                key={r}
                className={`stats-range-btn ${dateRange === r ? 'active' : ''}`}
                onClick={() => setDateRange(r)}
              >
                {r}
              </button>
            ))}
          </div>

          <div className="stats-pill-group">
            <button
              className={`stats-range-btn ${viewMode === 'all' ? 'active' : ''}`}
              onClick={() => setViewMode('all')}
            >
              All Stats
            </button>
            <button
              className={`stats-range-btn ${viewMode === 'strengths' ? 'active' : ''}`}
              onClick={() => setViewMode('strengths')}
            >
              Strengths & Weaknesses
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="stats-subtabs">
        {(
          [
            { id: 'overview', label: 'Overview', icon: BarChart3 },
            { id: 'openings', label: 'Openings', icon: BookOpen },
            { id: 'tactics', label: 'Tactics', icon: Target },
            { id: 'strategy', label: 'Strategy', icon: Compass },
            { id: 'endgames', label: 'Endgames', icon: Crown },
            { id: 'time', label: 'Time', icon: Clock },
            { id: 'brilliant', label: `Brilliant Moves (${brilliantList.length})`, icon: Sparkles }
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              className={`stats-subtab-btn ${subTab === tab.id ? 'active' : ''}`}
              onClick={() => setSubTab(tab.id)}
            >
              <Icon size={15} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* OVERVIEW */}
      {subTab === 'overview' && (
        <div className="stats-grid">
          {/* Smart Coach Recommendation */}
          <div className="stats-card stats-coach-banner">
            <div className="stats-coach-left">
              <div className="stats-coach-badge">
                <Zap size={16} />
                <span>Coach Focus</span>
              </div>
              <h3>{coachTip.title}</h3>
              <p className="muted small">{coachTip.desc}</p>
            </div>
            <button className="btn-primary" onClick={coachTip.action}>
              {coachTip.cta} <ArrowRight size={15} />
            </button>
          </div>

          {/* Trend Chart + WDL */}
          <div className="stats-card stats-span-2">
            <div className="stats-wdl-row">
              <div className="stats-wdl-item win">
                <span>WINS</span>
                <strong>{overviewStats.winPct}%</strong>
                <small>{overviewStats.wins} games</small>
              </div>
              <div className="stats-wdl-item draw">
                <span>DRAWS</span>
                <strong>{overviewStats.drawPct}%</strong>
                <small>{overviewStats.draws} games</small>
              </div>
              <div className="stats-wdl-item loss">
                <span>LOSSES</span>
                <strong>{overviewStats.lossPct}%</strong>
                <small>{overviewStats.losses} games</small>
              </div>
            </div>
            <TrendChart
              values={
                overviewStats.ratingSeries.length >= 2
                  ? overviewStats.ratingSeries
                  : overviewStats.accuracySeries
              }
              label={overviewStats.ratingSeries.length >= 2 ? 'Rating' : 'Accuracy'}
              suffix={overviewStats.ratingSeries.length >= 2 ? '' : '%'}
            />
          </div>

          {/* Highlights */}
          <div className="stats-card">
            <h3 className="stats-card-title">Highlights</h3>
            <div className="stats-metric-list">
              <div className="stats-metric-row">
                <div className="stats-metric-label">
                  <TrendingUp size={16} className="accent-green" />
                  <div>
                    <strong>Highest Rating</strong>
                    <span className="muted small">
                      {overviewStats.highestRatingDate ? formatShortDate(overviewStats.highestRatingDate) : 'Current Peak'}
                    </span>
                  </div>
                </div>
                <span className="stats-metric-val">{overviewStats.highestRating}</span>
              </div>

              <div className="stats-metric-row">
                <div className="stats-metric-label">
                  <Trophy size={16} className="accent-gold" />
                  <div>
                    <strong>Best Win</strong>
                    <span className="muted small">
                      {overviewStats.bestWin ? overviewStats.bestWin.opponent : 'No wins recorded yet'}
                    </span>
                  </div>
                </div>
                <span className="stats-metric-val">
                  {overviewStats.bestWin ? overviewStats.bestWin.rating : '—'}
                </span>
              </div>

              <div className="stats-metric-row">
                <div className="stats-metric-label">
                  <Flame size={16} className="accent-orange" />
                  <div>
                    <strong>Best Win Streak</strong>
                    <span className="muted small">Consecutive victories</span>
                  </div>
                </div>
                <span className="stats-metric-val">{overviewStats.bestStreak}</span>
              </div>
            </div>
          </div>

          {/* Avg Opponent Rating */}
          <div className="stats-card">
            <h3 className="stats-card-title">Avg. Opponent Rating</h3>
            <div className="stats-metric-list">
              <div className="stats-metric-row">
                <span>All Games</span>
                <span className="stats-metric-val">{overviewStats.avgOppAll || '—'}</span>
              </div>
              <div className="stats-metric-row">
                <span className="accent-green">When you win</span>
                <span className="stats-metric-val">{overviewStats.avgOppWin || '—'}</span>
              </div>
              <div className="stats-metric-row">
                <span className="muted">When you draw</span>
                <span className="stats-metric-val">{overviewStats.avgOppDraw || '—'}</span>
              </div>
              <div className="stats-metric-row">
                <span className="accent-red">When you lose</span>
                <span className="stats-metric-val">{overviewStats.avgOppLoss || '—'}</span>
              </div>
            </div>
          </div>

          {/* Bot Mastery */}
          <div className="stats-card stats-span-2">
            <div className="stats-card-head">
              <h3 className="stats-card-title">Bot Mastery & Progression</h3>
              <span className="muted small">Defeat every AI tier</span>
            </div>
            <div className="bot-mastery-grid">
              {DIFFICULTIES.map((d) => {
                const wins = profile.botWins?.[d.id] || 0;
                return (
                  <div key={d.id} className={`bot-badge-card ${wins > 0 ? 'defeated' : ''}`}>
                    <div className="bot-badge-top">
                      <span className="bot-dot" style={{ background: d.badgeColor }} />
                      <strong>{d.name}</strong>
                      <span className="muted small">{d.elo}</span>
                    </div>
                    <div className="bot-badge-foot">
                      {wins > 0 ? (
                        <span className="accent-green small">
                          <ShieldCheck size={13} /> {wins} {wins === 1 ? 'win' : 'wins'}
                        </span>
                      ) : (
                        <span className="muted small">Not defeated yet</span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Recent Games with Instant Review */}
          <div className="stats-card stats-span-2">
            <div className="stats-card-head">
              <h3 className="stats-card-title">Recent Analyzed Matches</h3>
              <span className="muted small">Click Review to inspect any archived game</span>
            </div>
            {filteredMatches.length === 0 ? (
              <p className="muted small">No matches in this filter yet.</p>
            ) : (
              <div className="stats-matches-table">
                {filteredMatches.slice(0, 10).map((m) => {
                  const out = getMatchOutcome(m);
                  return (
                    <div key={m.id} className="stats-match-row">
                      <span className={`outcome-pill ${out}`}>{out.toUpperCase()}</span>
                      <div className="stats-match-main">
                        <strong>vs {m.opponent}</strong>
                        <span className="muted small">
                          {m.openingName ? `${m.openingEco || ''} ${m.openingName}` : m.mode} • {formatShortDate(m.date)}
                        </span>
                      </div>
                      <div className="stats-match-nums">
                        <span>{m.accuracy}% acc</span>
                        <span className="muted small">{m.mistakes}M / {m.blunders}B</span>
                      </div>
                      {m.hasArchive ? (
                        <button className="btn-secondary btn-sm" onClick={() => onOpenReviewForMatch(m.id)}>
                          <Play size={13} /> Review
                        </button>
                      ) : (
                        <span className="muted small">Summary only</span>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* OPENINGS */}
      {subTab === 'openings' && (
        <div className="stats-grid">
          <div className="stats-card">
            <h3 className="stats-card-title">Openings Stats</h3>
            <div className="stats-metric-list">
              <div className="stats-metric-row">
                <span>Opening Accuracy</span>
                <span className="stats-metric-val">{openingStats.openingAccuracy}%</span>
              </div>
              <div className="stats-metric-row">
                <span>Development Score</span>
                <span className="stats-metric-val">{openingStats.development}%</span>
              </div>
              <div className="stats-metric-row">
                <span>King Safety & Castling</span>
                <span className="stats-metric-val">{openingStats.kingSafety}% ({openingStats.castleRate}% castled)</span>
              </div>
            </div>
          </div>

          <div className="stats-card">
            <div className="stats-card-head">
              <h3 className="stats-card-title">Performance by Opening</h3>
              <div className="stats-pill-group">
                <button
                  className={`stats-range-btn ${openingSide === 'w' ? 'active' : ''}`}
                  onClick={() => setOpeningSide('w')}
                >
                  As White
                </button>
                <button
                  className={`stats-range-btn ${openingSide === 'b' ? 'active' : ''}`}
                  onClick={() => setOpeningSide('b')}
                >
                  As Black
                </button>
              </div>
            </div>
            {openingStats.openingsList.length === 0 ? (
              <p className="muted small">No games recorded as {openingSide === 'w' ? 'White' : 'Black'} in this filter.</p>
            ) : (
              <div className="stats-metric-list">
                {openingStats.openingsList.slice(0, 12).map((op) => {
                  const winRate = Math.round((op.wins / op.games) * 100);
                  const acc = Math.round(op.accSum / Math.max(1, op.accCount));
                  return (
                    <div key={`${op.eco}-${op.name}`} className="stats-opening-row">
                      <div>
                        <strong>{op.name}</strong>
                        <div className="muted small">
                          {op.eco} • {op.games} {op.games === 1 ? 'game' : 'games'} • {acc}% avg acc
                        </div>
                      </div>
                      <div className="stats-opening-right">
                        <span className="accent-green">{winRate}% W</span>
                        <span className="muted small">{op.wins}W-{op.draws}D-{op.losses}L</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TACTICS */}
      {subTab === 'tactics' && (
        <div className="stats-grid">
          <div className="stats-card stats-span-2">
            <div className="stats-card-head">
              <h3 className="stats-card-title">Tactics Stats</h3>
              <div className="stats-pill-group">
                <button
                  className={`stats-range-btn ${tacticsMode === 'found' ? 'active' : ''}`}
                  onClick={() => setTacticsMode('found')}
                >
                  Found
                </button>
                <button
                  className={`stats-range-btn ${tacticsMode === 'allowed' ? 'active' : ''}`}
                  onClick={() => setTacticsMode('allowed')}
                >
                  Allowed / Missed
                </button>
              </div>
            </div>

            <div className="tactics-cards-grid">
              {tacticsStats.map((row) => {
                const count = tacticsMode === 'found' ? row.found : row.allowed;
                const isWeak = row.allowed > row.found;
                if (viewMode === 'strengths' && tacticsMode === 'allowed' && row.allowed === 0) return null;
                return (
                  <div key={row.motif} className={`tactic-stat-card ${isWeak ? 'weak' : ''}`}>
                    <div className="tactic-stat-top">
                      <strong>{row.motif}</strong>
                      <span className="stats-metric-val">{count}</span>
                    </div>
                    <p className="muted small">
                      {row.hitRate !== null ? `${row.hitRate}% tactical conversion` : 'No occurrences in range'}
                    </p>
                    <button className="btn-secondary btn-sm" onClick={() => onPracticeMotif(row.motif)}>
                      <Target size={13} /> Train {row.motif}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* STRATEGY */}
      {subTab === 'strategy' && (
        <div className="stats-grid">
          <div className="stats-card stats-span-2">
            <div className="stats-card-head">
              <h3 className="stats-card-title">Strategy Stats</h3>
              <select
                className="select-input"
                value={strategyPosFilter}
                onChange={(e) => setStrategyPosFilter(e.target.value as typeof strategyPosFilter)}
              >
                <option value="all">All Positions</option>
                <option value="balanced">Balanced Positions</option>
                <option value="advantage">With Advantage</option>
                <option value="disadvantage">At Disadvantage</option>
              </select>
            </div>

            <div className="stats-metric-list">
              <div className="stats-metric-row">
                <span>Overall Strategic Accuracy</span>
                <span className="stats-metric-val">
                  {strategyStats.overall !== null ? `${strategyStats.overall}%` : '—'}
                </span>
              </div>
              <div className="stats-metric-row">
                <span>Piece Activity & Mobility</span>
                <span className="stats-metric-val">
                  {strategyStats.pieceActivity !== null ? `${strategyStats.pieceActivity}%` : '—'}
                </span>
              </div>
              <div className="stats-metric-row">
                <span>Center Control</span>
                <span className="stats-metric-val">
                  {strategyStats.centerControl !== null ? `${strategyStats.centerControl}%` : '—'}
                </span>
              </div>
              <div className="stats-metric-row">
                <span>Pawn Structure Integrity</span>
                <span className="stats-metric-val">
                  {strategyStats.pawnStructure !== null ? `${strategyStats.pawnStructure}%` : '—'}
                </span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ENDGAMES */}
      {subTab === 'endgames' && (
        <div className="stats-grid">
          <div className="stats-card">
            <h3 className="stats-card-title">Endgame Win Percentage</h3>
            <p className="muted small">Based on evaluation when entering the endgame ({endgameStats.total} endgames)</p>
            <div className="stats-metric-list">
              <div className="stats-metric-row">
                <span className="accent-green">From Better Position</span>
                <span className="stats-metric-val">
                  {endgameStats.fromBetter.pct !== null ? `${endgameStats.fromBetter.pct}% (${endgameStats.fromBetter.count})` : '—'}
                </span>
              </div>
              <div className="stats-metric-row">
                <span>From Equal Position</span>
                <span className="stats-metric-val">
                  {endgameStats.fromEqual.pct !== null ? `${endgameStats.fromEqual.pct}% (${endgameStats.fromEqual.count})` : '—'}
                </span>
              </div>
              <div className="stats-metric-row">
                <span className="accent-red">From Worse Position</span>
                <span className="stats-metric-val">
                  {endgameStats.fromWorse.pct !== null ? `${endgameStats.fromWorse.pct}% (${endgameStats.fromWorse.count})` : '—'}
                </span>
              </div>
            </div>
          </div>

          <div className="stats-card">
            <div className="stats-card-head">
              <h3 className="stats-card-title">By Endgame Type</h3>
              {endgameStats.avgAccuracy !== null && (
                <span className="badge-pill">{endgameStats.avgAccuracy}% avg acc</span>
              )}
            </div>
            <div className="stats-metric-list">
              {endgameStats.byType.map((et) => (
                <div key={et.id} className="stats-metric-row">
                  <span>{et.label}</span>
                  <span className="stats-metric-val">
                    {et.winPct !== null ? `${et.winPct}% win (${et.count})` : '0 games'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TIME */}
      {subTab === 'time' && (
        <div className="stats-grid">
          <div className="stats-card stats-span-2">
            <div className="stats-card-head">
              <h3 className="stats-card-title">Time Management</h3>
              <span className="muted small">Computed from timed games ({timeStats.sampleCount} recorded)</span>
            </div>
            <div className="stats-metric-list">
              <div className="stats-metric-row">
                <div>
                  <strong>Time Advantage Rate</strong>
                  <p className="muted small">How often you hold more time on the clock than your opponent</p>
                </div>
                <span className="stats-metric-val">
                  {timeStats.timeAdvantageRate !== null ? `${timeStats.timeAdvantageRate}%` : '—'}
                </span>
              </div>
              <div className="stats-metric-row">
                <div>
                  <strong>Fast Loss Rate</strong>
                  <p className="muted small">Losses occurring quickly with plenty of time still on your clock</p>
                </div>
                <span className="stats-metric-val">{timeStats.fastLossRate}%</span>
              </div>
              <div className="stats-metric-row">
                <div>
                  <strong>Low Time Accuracy</strong>
                  <p className="muted small">Move accuracy when under 30 seconds remaining</p>
                </div>
                <span className="stats-metric-val">
                  {timeStats.lowTimeAccuracy !== null ? `${timeStats.lowTimeAccuracy}%` : '—'}
                </span>
              </div>
              <div className="stats-metric-row">
                <div>
                  <strong>Flag Rate</strong>
                  <p className="muted small">Percentage of losses caused by running out of time</p>
                </div>
                <span className="stats-metric-val">{timeStats.flagRate}%</span>
              </div>
              <div className="stats-metric-row">
                <div>
                  <strong>Swindle Rate</strong>
                  <p className="muted small">Wins achieved after being down significantly (-2.2 or worse)</p>
                </div>
                <span className="stats-metric-val">{timeStats.swindleRate}%</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BRILLIANT MOVES */}
      {subTab === 'brilliant' && (
        <div className="stats-card">
          <div className="stats-card-head">
            <h3 className="stats-card-title">Brilliant Moves (!!)</h3>
            <span className="muted small">{brilliantList.length} brilliant moves found</span>
          </div>
          {brilliantList.length === 0 ? (
            <div className="stats-empty-box">
              <Award size={28} className="accent-cyan" />
              <p>No Brilliant (`!!`) moves recorded in this date range yet.</p>
              <p className="muted small">Play bold sacrifices or sharp tactical wins and run Game Review to collect them here!</p>
            </div>
          ) : (
            <div className="brilliant-gallery">
              {brilliantList.map((bm, idx) => (
                <div key={`${bm.matchId}-${bm.ply}-${idx}`} className="brilliant-card">
                  <div className="brilliant-mini-board">
                    <ChessBoard
                      fen={bm.fenBefore}
                      interactive={false}
                      pieceSet={pieceSet}
                      boardTheme={boardTheme}
                      arrows={
                        bm.uci.length >= 4
                          ? [{ from: bm.uci.slice(0, 2), to: bm.uci.slice(2, 4), color: 'rgba(38, 198, 218, 0.85)' }]
                          : []
                      }
                    />
                  </div>
                  <div className="brilliant-card-meta">
                    <div className="brilliant-move-tag">!! {bm.san}</div>
                    <span className="muted small">vs {bm.opponent} • {formatShortDate(bm.date)}</span>
                    {bm.hasArchive && (
                      <button
                        className="btn-primary btn-sm"
                        onClick={() => onOpenReviewForMatch(bm.matchId, bm.ply)}
                      >
                        View in Review
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
