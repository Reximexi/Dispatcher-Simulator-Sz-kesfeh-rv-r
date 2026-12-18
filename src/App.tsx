import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  FastForward,
  History,
  List,
  Map as MapIcon,
  Moon,
  PanelRightClose,
  PanelRightOpen,
  Pause,
  Play,
  SlidersHorizontal,
  Sun,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  EDGES,
  LEVEL_CROSSINGS,
  NODES,
  PORTALS,
  SIGNALS,
  STATION_TRACKS,
  SWITCHES,
  findRoute,
  findShuntRoute,
} from './data/stationTopology';
import { SHIFTS } from './data/timetables';
import {
  buildEdgePolyLengthMap,
  getTrainScaleLengthPx,
} from './utils/trainGeometry';
import {
  ActiveTrain,
  AuxiliarySystemsState,
  ComputedRoute,
  ControlMode,
  Direction,
  ExclusionState,
  ExternalFsztPoint,
  ExternalFsztState,
  ExternalFsztUnit,
  FaultState,
  FieldIncident,
  GamePhase,
  LevelCrossingState,
  LogEntry,
  PassengerState,
  PassengerUnit,
  PathHistorySegment,
  ReplaySnapshot,
  RouteKind,
  RouteMode,
  ShiftDefinition,
  ShiftRecord,
  SignalDef,
  StoredRouteRequest,
  ThemeMode,
  TrainConductorState,
  TrainConductorUnit,
} from './types/railway';
import { soundEngine } from './utils/sound';
import { StationSchematic } from './components/StationSchematic';
import { TimetablePanel, formatClock } from './components/TimetablePanel';
import { InspectorPanel } from './components/InspectorPanel';
import {
  GuideModal,
  RecordsModal,
  ShiftCompleteModal,
  TitleMenu,
} from './components/ShiftModals';
import {
  ReplayModal,
  SecurityConfirmModal,
  SecurityConfirmRequest,
} from './components/ElektraModals';
import {
  ACHIEVEMENTS,
  AchievementDef,
  AchievementStats,
  AchievementStore,
  evaluateAchievements,
  loadAchievements,
  saveAchievements,
} from './data/achievements';
import {
  AchievementsModal,
  renderAchievementIcon,
} from './components/AchievementsModal';

const STORAGE_KEY_RECORDS = 'sfv_forgalmi_records_v1';
const STORAGE_KEY_THEME = 'sfv_forgalmi_theme_v1';

function loadRecords(): Record<string, ShiftRecord> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_RECORDS);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

function saveRecords(records: Record<string, ShiftRecord>): void {
  try {
    localStorage.setItem(STORAGE_KEY_RECORDS, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors
  }
}

function buildInitialSwitches(): Record<string, 'N' | 'R'> {
  const map: Record<string, 'N' | 'R'> = {};
  for (const sw of SWITCHES) {
    map[sw.id] = 'N';
  }
  return map;
}

function buildInitialCrossings(): Record<string, LevelCrossingState> {
  const map: Record<string, LevelCrossingState> = {};
  for (const lc of LEVEL_CROSSINGS) {
    map[lc.id] = { id: lc.id, manualClosed: false, faulty: false };
  }
  return map;
}

const EDGE_PIXEL_LEN_MAP = buildEdgePolyLengthMap(EDGES, NODES);
const STATION_TRACKS_MAP = new Map(STATION_TRACKS.map((t) => [t.id, t]));
const PORTALS_MAP = new Map(PORTALS.map((p) => [p.id, p]));
const SIGNALS_MAP = new Map(SIGNALS.map((s) => [s.id, s]));

function getEdgePixelLen(edgeId: string): number {
  return EDGE_PIXEL_LEN_MAP.get(edgeId) ?? 180;
}

function computeCenteredStopProgress(
  edgeId: string,
  dir: 'EAST' | 'WEST',
  totalPx: number
): number {
  const edgePx = getEdgePixelLen(edgeId);
  const offset = Math.min(0.42, (totalPx * 0.5) / edgePx);
  return dir === 'EAST' ? 0.5 + offset : 0.5 - offset;
}

const EDGES_BY_ID_MAP = new Map(EDGES.map((e) => [e.id, e]));

function projectPointOnEdgeProg(edgeId: string, sx: number, sy: number): number | null {
  const edge = EDGES_BY_ID_MAP.get(edgeId);
  if (!edge) return null;
  const l = NODES[edge.left];
  const r = NODES[edge.right];
  if (!l || !r) return null;
  const dx = r.x - l.x;
  const dy = r.y - l.y;
  const len2 = dx * dx + dy * dy;
  if (len2 < 1e-6) return 0.5;
  return Math.max(0, Math.min(1, ((sx - l.x) * dx + (sy - l.y) * dy) / len2));
}

function computeDwarfStopProgress(
  edgeId: string,
  dir: 'EAST' | 'WEST',
  sigTargetObj?: SignalDef
): number {
  const edgePx = Math.max(12, getEdgePixelLen(edgeId));
  const clearancePx = edgePx < 36 ? 11 : 14;
  if (!sigTargetObj) {
    return dir === 'EAST'
      ? Math.max(0.55, 1 - clearancePx / edgePx)
      : Math.min(0.45, clearancePx / edgePx);
  }

  const sigProg = projectPointOnEdgeProg(edgeId, sigTargetObj.x, sigTargetObj.y);
  if (sigProg === null) {
    return dir === 'EAST' ? 0.85 : 0.15;
  }

  const opposingSig = SIGNALS.find(
    (s) =>
      s.kind === 'SHUNT' &&
      s.governedEdgeId === edgeId &&
      s.id !== sigTargetObj.id &&
      s.direction !== dir
  );
  const oppProg = opposingSig
    ? projectPointOnEdgeProg(edgeId, opposingSig.x, opposingSig.y)
    : null;

  if (dir === 'EAST') {
    const rawTarget = sigProg - clearancePx / edgePx;
    if (sigProg >= 0.35 && rawTarget * edgePx >= 3.5) {
      return Math.max(0.06, Math.min(0.94, rawTarget));
    }
    if (oppProg !== null && oppProg > sigProg) {
      return Math.max(sigProg + 0.12, Math.min(0.86, oppProg - (clearancePx + 2) / edgePx));
    }
    return Math.max(0.45, Math.min(0.86, 1 - clearancePx / edgePx));
  }

  const rawTarget = sigProg + clearancePx / edgePx;
  if (sigProg <= 0.75 && (1 - rawTarget) * edgePx >= 3.5) {
    return Math.max(0.06, Math.min(0.94, rawTarget));
  }
  if (oppProg !== null && oppProg < sigProg) {
    return Math.min(sigProg - 0.12, Math.max(0.14, oppProg + (clearancePx + 2) / edgePx));
  }
  return Math.min(0.55, Math.max(0.14, clearancePx / edgePx));
}

const FSZT_HOMES: ReadonlyArray<{
  id: 'FSZT_1' | 'FSZT_2' | 'FSZT_3';
  label: string;
  x: number;
  y: number;
}> = [
  { id: 'FSZT_1', label: 'FSZT 1', x: 754, y: 825 },
  { id: 'FSZT_2', label: 'FSZT 2', x: 760, y: 825 },
  { id: 'FSZT_3', label: 'FSZT 3', x: 766, y: 825 },
];

const FSZT_WALK_SPEED_PX_PER_SEC = 24;
const FSZT_EARLY_ARRIVAL_LEAD_SEC = 145; // Leaves building ~2m25s early to stand ready >= 2 min before departure
const FSZT_DISPATCH_TO_MOVE_SEC = 1.6;
const FSZT_DISPATCH_HOLD_MOVING_SEC = 2.9;
const FSZT_OBSERVE_MAX_SEC = 4.5;

type FsztPlatformId = 'P1' | 'P23' | 'P45' | 'P6' | 'P78' | 'P9';

interface FsztPlatformBand {
  id: FsztPlatformId;
  y: number;
  minX: number;
  maxX: number;
}

const FSZT_PLATFORMS: FsztPlatformBand[] = [
  { id: 'P1', y: 811, minX: 596, maxX: 814 },
  { id: 'P23', y: 750, minX: 576, maxX: 814 },
  { id: 'P45', y: 686, minX: 532, maxX: 908 },
  { id: 'P6', y: 617, minX: 466, maxX: 986 },
  { id: 'P78', y: 587, minX: 560, maxX: 766 },
  { id: 'P9', y: 551, minX: 762, maxX: 904 },
];

interface FsztGraphVertex {
  key: string;
  platformId: FsztPlatformId;
  x: number;
  y: number;
}

// Fixed pedestrian nodes: Aluljáró (x=685, 1 <-> 2-3 <-> 4-5 <-> 6-9; NO 7-8 connection),
// 1–2 szolgálati átjáró after V1/V2 & before SW69 (x=814), V-side first-third szolgálati átjárók (x=744, x=838),
// and 6–9 shared concourse (x=766, x=825) providing direct step-in access to 7–8. közös peron.
const FSZT_STATIC_VERTICES: FsztGraphVertex[] = [
  { key: 'P1_U', platformId: 'P1', x: 685, y: 811 },
  { key: 'P1_S12', platformId: 'P1', x: 814, y: 811 },

  { key: 'P23_U', platformId: 'P23', x: 685, y: 750 },
  { key: 'P23_S2345', platformId: 'P23', x: 744, y: 750 },
  { key: 'P23_S12', platformId: 'P23', x: 814, y: 750 },

  { key: 'P45_U', platformId: 'P45', x: 685, y: 686 },
  { key: 'P45_S2345', platformId: 'P45', x: 744, y: 686 },
  { key: 'P45_S456', platformId: 'P45', x: 838, y: 686 },

  { key: 'P6_U', platformId: 'P6', x: 685, y: 617 },
  { key: 'P6_E78', platformId: 'P6', x: 742, y: 617 },
  { key: 'P6_C69', platformId: 'P6', x: 825, y: 617 },
  { key: 'P6_S456', platformId: 'P6', x: 838, y: 617 },

  { key: 'P78_E', platformId: 'P78', x: 742, y: 587 },
  { key: 'P78_E9', platformId: 'P78', x: 766, y: 587 },

  { key: 'P9_E', platformId: 'P9', x: 766, y: 551 },
  { key: 'P9_C69', platformId: 'P9', x: 825, y: 551 },
];

const FSZT_CROSSING_LINKS: ReadonlyArray<[string, string, number]> = [
  // Aluljáró (underpass shaft x=685 connecting 1, 2-3, 4-5, 6-9; 7-8 has NO underpass connection)
  ['P1_U', 'P23_U', 16],
  ['P23_U', 'P45_U', 16],
  ['P45_U', 'P6_U', 16],
  // 1–2 szolgálati átjáró (behind V1/V2 & before switch 69)
  ['P1_S12', 'P23_S12', 4],
  // V-side first-third szolgálati átjárók (2-3 <-> 4-5 and 4-5 <-> 6-9)
  ['P23_S2345', 'P45_S2345', 4],
  ['P45_S456', 'P6_S456', 4],
  // 6–9 közös peron concourse behind 7-es csonka (BUF_07) to 7-8. közös peron & Track 9 (zero rails crossed)
  ['P6_E78', 'P78_E', 0],
  ['P78_E9', 'P9_E', 0],
  ['P6_C69', 'P9_C69', 0],
];

// Passengers NEVER cross szolgálati átjárók; they strictly use Aluljáró (x=685) & 6-9 shared concourse
const PASSENGER_CROSSING_LINKS: ReadonlyArray<[string, string, number]> = [
  ['P1_U', 'P23_U', 12],
  ['P23_U', 'P45_U', 12],
  ['P45_U', 'P6_U', 12],
  ['P6_E78', 'P78_E', 0],
  ['P78_E9', 'P9_E', 0],
  ['P6_C69', 'P9_C69', 0],
];

function snapToFsztPlatform(px: number, py: number): {
  platformId: FsztPlatformId;
  x: number;
  y: number;
} {
  let best = FSZT_PLATFORMS[0];
  let bestDy = Infinity;
  for (const p of FSZT_PLATFORMS) {
    const dy = Math.abs(py - p.y);
    if (dy < bestDy) {
      bestDy = dy;
      best = p;
    }
  }
  const clampedX = Math.max(best.minX, Math.min(best.maxX, px));
  return { platformId: best.id, x: clampedX, y: best.y };
}

function findPedestrianPath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  crossingLinks: ReadonlyArray<[string, string, number]>
): ExternalFsztPoint[] {
  if (Math.hypot(toX - fromX, toY - fromY) < 0.8) {
    return [{ x: toX, y: toY }];
  }

  const startSnap = snapToFsztPlatform(fromX, fromY);
  const endSnap = snapToFsztPlatform(toX, toY);

  const nodes: Array<{ key: string; x: number; y: number; platformId?: FsztPlatformId }> = [
    ...FSZT_STATIC_VERTICES,
    { key: '__START_SNAP__', ...startSnap },
    { key: '__END_SNAP__', ...endSnap },
  ];

  const nodeMap = new Map(nodes.map((n) => [n.key, n]));
  const adj = new Map<string, Array<{ to: string; cost: number }>>();
  const addEdge = (a: string, b: string, extraCost = 0) => {
    const na = nodeMap.get(a);
    const nb = nodeMap.get(b);
    if (!na || !nb) return;
    const dist = Math.hypot(nb.x - na.x, nb.y - na.y) + extraCost;
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a)!.push({ to: b, cost: dist });
    adj.get(b)!.push({ to: a, cost: dist });
  };

  // Connect nodes along each platform horizontally (sorted by x)
  for (const p of FSZT_PLATFORMS) {
    const onPlat = nodes
      .filter((n) => n.platformId === p.id)
      .sort((a, b) => a.x - b.x);
    for (let i = 0; i < onPlat.length - 1; i++) {
      addEdge(onPlat[i].key, onPlat[i + 1].key, 0);
    }
  }

  // Connect crossings & underpass
  for (const [a, b, penalty] of crossingLinks) {
    addEdge(a, b, penalty);
  }

  // Dijkstra from __START_SNAP__ to __END_SNAP__
  const distMap = new Map<string, number>();
  const prevMap = new Map<string, string>();
  const visited = new Set<string>();
  distMap.set('__START_SNAP__', 0);

  while (true) {
    let bestKey: string | null = null;
    let bestDist = Infinity;
    for (const [k, d] of distMap.entries()) {
      if (!visited.has(k) && d < bestDist) {
        bestDist = d;
        bestKey = k;
      }
    }
    if (!bestKey || bestKey === '__END_SNAP__') break;
    visited.add(bestKey);
    for (const edge of adj.get(bestKey) ?? []) {
      if (visited.has(edge.to)) continue;
      const nd = bestDist + edge.cost;
      if (nd < (distMap.get(edge.to) ?? Infinity)) {
        distMap.set(edge.to, nd);
        prevMap.set(edge.to, bestKey);
      }
    }
  }

  const rawPoints: ExternalFsztPoint[] = [];
  let cur: string | undefined = '__END_SNAP__';
  while (cur) {
    const n = nodeMap.get(cur);
    if (n) rawPoints.push({ x: n.x, y: n.y });
    cur = prevMap.get(cur);
  }
  rawPoints.reverse();
  rawPoints.push({ x: toX, y: toY });

  // Deduplicate tiny segments & colinear middle points
  const cleaned: ExternalFsztPoint[] = [];
  for (const pt of rawPoints) {
    if (
      cleaned.length === 0 &&
      Math.hypot(pt.x - fromX, pt.y - fromY) < 0.8
    ) {
      continue;
    }
    const prev = cleaned[cleaned.length - 1];
    if (prev && Math.hypot(pt.x - prev.x, pt.y - prev.y) < 0.8) {
      continue;
    }
    cleaned.push(pt);
  }

  const simplified: ExternalFsztPoint[] = [];
  for (let i = 0; i < cleaned.length; i++) {
    const p = cleaned[i];
    if (simplified.length >= 1 && i < cleaned.length - 1) {
      const a = simplified[simplified.length - 1];
      const b = cleaned[i + 1];
      const cross = Math.abs((p.x - a.x) * (b.y - a.y) - (p.y - a.y) * (b.x - a.x));
      if (cross < 0.5) continue;
    }
    simplified.push(p);
  }

  return simplified.length > 0 ? simplified : [{ x: toX, y: toY }];
}

function findFsztPath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): ExternalFsztPoint[] {
  return findPedestrianPath(fromX, fromY, toX, toY, FSZT_CROSSING_LINKS);
}

function findPassengerPath(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): ExternalFsztPoint[] {
  return findPedestrianPath(fromX, fromY, toX, toY, PASSENGER_CROSSING_LINKS);
}

function computeWaypointsLength(
  fromX: number,
  fromY: number,
  pts: ExternalFsztPoint[]
): number {
  let total = 0;
  let cx = fromX;
  let cy = fromY;
  for (const pt of pts) {
    total += Math.hypot(pt.x - cx, pt.y - cy);
    cx = pt.x;
    cy = pt.y;
  }
  return total;
}

function estimateFsztPathDistance(
  fromX: number,
  fromY: number,
  toX: number,
  toY: number
): number {
  return computeWaypointsLength(fromX, fromY, findFsztPath(fromX, fromY, toX, toY));
}

function advanceAlongWaypoints(
  startX: number,
  startY: number,
  waypoints: ExternalFsztPoint[],
  stepPx: number
): {
  x: number;
  y: number;
  remaining: ExternalFsztPoint[];
  arrived: boolean;
} {
  let x = startX;
  let y = startY;
  let remDist = stepPx;
  const remaining = waypoints.map((p) => ({ ...p }));

  while (remaining.length > 0 && remDist > 0) {
    const next = remaining[0];
    const dx = next.x - x;
    const dy = next.y - y;
    const d = Math.hypot(dx, dy);
    if (d <= remDist + 0.6) {
      x = next.x;
      y = next.y;
      remDist -= d;
      remaining.shift();
    } else {
      const ratio = remDist / d;
      x += dx * ratio;
      y += dy * ratio;
      remDist = 0;
    }
  }

  return {
    x,
    y,
    remaining,
    arrived: remaining.length === 0,
  };
}

function createInitialFsztState(): ExternalFsztState {
  return FSZT_HOMES.map((home) => ({
    id: home.id,
    label: home.label,
    phase: 'IDLE',
    x: home.x,
    y: home.y,
    homeX: home.x,
    homeY: home.y,
    targetX: home.x,
    targetY: home.y,
    waypoints: [],
    targetTrainId: null,
    targetTrackCode: null,
    phaseElapsedSec: 0,
    trainMovedConfirmed: false,
  }));
}

function isFreightTrain(tr: Pick<ActiveTrain, 'category' | 'rollingStock'>): boolean {
  return tr.category === 'TEHER' || tr.rollingStock === 'FREIGHT';
}

function getFsztPlatformTarget(
  trackId: string,
  dir: Direction
): { x: number; y: number; trackCode: string } {
  const st = STATION_TRACKS_MAP.get(trackId);
  const trackCode = st?.code ?? trackId.replace(/^T/, '');
  let y = (st?.y ?? 686) + 12;
  let minX = (st?.xStart ?? 560) + 20;
  let maxX = (st?.xEnd ?? 880) - 20;

  switch (trackId) {
    case 'T01':
      y = 811;
      minX = 606;
      maxX = 778;
      break;
    case 'T02':
    case 'T03':
      y = 750;
      minX = 588;
      maxX = 782;
      break;
    case 'T04':
    case 'T05':
      y = 686;
      minX = 544;
      maxX = 896;
      break;
    case 'T06':
      y = 617;
      minX = 496;
      maxX = 964;
      break;
    case 'T07':
    case 'T08':
      y = 587;
      minX = 570;
      maxX = 688;
      break;
    case 'T09':
      y = 551;
      minX = 770;
      maxX = 894;
      break;
  }

  const midX = st ? (st.xStart + st.xEnd) * 0.5 : 700;
  const span = Math.max(40, maxX - minX);
  const offset = Math.min(54, span * 0.34);
  const rawX = dir === 'EAST' ? midX + offset : midX - offset;
  const x = Math.max(minX, Math.min(maxX, rawX));
  return { x, y, trackCode };
}

function trainHasConductor(tr: ActiveTrain): boolean {
  if (isFreightTrain(tr)) return false;
  const outgoingCat = tr.nextServiceCategory ?? tr.category;
  if (outgoingCat === 'G43') return false; // G43 runs KN (kalauz nélkül)
  if (tr.detachedFromTrainId) return false;
  return true;
}

function getConductorPlatformTarget(
  trackId: string,
  dir: Direction
): { x: number; y: number; trackCode: string } {
  const st = STATION_TRACKS_MAP.get(trackId);
  const trackCode = st?.code ?? trackId.replace(/^T/, '');
  let y = (st?.y ?? 686) + 12;
  let minX = (st?.xStart ?? 560) + 22;
  let maxX = (st?.xEnd ?? 880) - 22;

  switch (trackId) {
    case 'T01':
      y = 810;
      minX = 608;
      maxX = 774;
      break;
    case 'T02':
      y = 752;
      minX = 590;
      maxX = 780;
      break;
    case 'T03':
      y = 747;
      minX = 590;
      maxX = 780;
      break;
    case 'T04':
      y = 688;
      minX = 548;
      maxX = 892;
      break;
    case 'T05':
      y = 683;
      minX = 548;
      maxX = 892;
      break;
    case 'T06':
      y = 617;
      minX = 496;
      maxX = 958;
      break;
    case 'T07':
      y = 589;
      minX = 572;
      maxX = 686;
      break;
    case 'T08':
      y = 585;
      minX = 572;
      maxX = 686;
      break;
    case 'T09':
      y = 551;
      minX = 772;
      maxX = 892;
      break;
  }

  const midX = st ? (st.xStart + st.xEnd) * 0.5 : 700;
  const span = Math.max(36, maxX - minX);
  const offset = Math.min(22, span * 0.16);
  // Stand slightly behind mid-train doors (opposite end from FSZT)
  const rawX = dir === 'EAST' ? midX - offset : midX + offset;
  const x = Math.max(minX, Math.min(maxX, rawX));
  return { x, y, trackCode };
}

const PASSENGER_TRACK_IDS = new Set([
  'T01',
  'T02',
  'T03',
  'T04',
  'T05',
  'T06',
  'T07',
  'T08',
  'T09',
]);

const PASSENGER_COAT_COLORS = [
  '#38BDF8',
  '#F59E0B',
  '#A78BFA',
  '#FB7185',
  '#34D399',
  '#60A5FA',
  '#FBBF24',
  '#94A3B8',
];

function hashSeed(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function getPassengerTrafficRegime(clockSec: number): {
  kind: 'PEAK' | 'DAY' | 'EVENING' | 'NIGHT';
  label: string;
} {
  const hour = Math.floor((((clockSec % 86400) + 86400) % 86400) / 3600);
  if ((hour >= 6 && hour <= 8) || (hour >= 14 && hour <= 18)) {
    return { kind: 'PEAK', label: 'Csúcsidő (sűrű utasforgalom)' };
  }
  if (hour >= 9 && hour <= 13) {
    return { kind: 'DAY', label: 'Napközben (élénk ütemes forgalom)' };
  }
  if (hour === 5 || (hour >= 19 && hour <= 21)) {
    return { kind: 'EVENING', label: 'Esti / hajnali (mérsékelt forgalom)' };
  }
  return { kind: 'NIGHT', label: 'Éjszakai (gyér utasforgalom)' };
}

function getPassengerTargetCount(
  clockSec: number,
  tr: ActiveTrain,
  concurrentActiveCount: number
): number {
  const regime = getPassengerTrafficRegime(clockSec);
  const outgoingCat = tr.nextServiceCategory ?? tr.category;
  const highDemand =
    outgoingCat === 'IC' ||
    outgoingCat === 'SEBES' ||
    outgoingCat === 'Z30' ||
    outgoingCat === 'G43';

  if (regime.kind === 'PEAK') {
    const base = highDemand ? 18 : outgoingCat === 'IR' ? 15 : 13;
    return base + (concurrentActiveCount >= 4 ? 2 : 0);
  }
  if (regime.kind === 'DAY') {
    const base = highDemand ? 8 : outgoingCat === 'IR' ? 7 : 6;
    return base + (concurrentActiveCount >= 4 ? 1 : 0);
  }
  if (regime.kind === 'EVENING') {
    const base = highDemand ? 5 : outgoingCat === 'IR' ? 4 : 3;
    return base;
  }
  const hour = Math.floor((((clockSec % 86400) + 86400) % 86400) / 3600);
  if (hour >= 0 && hour <= 4) return highDemand ? 2 : 1;
  return highDemand ? 3 : 2;
}

function resolvePassengerTrackId(
  tr: ActiveTrain,
  entryRoute?: ComputedRoute
): string {
  if (tr.assignedTrackId && PASSENGER_TRACK_IDS.has(tr.assignedTrackId)) {
    return tr.assignedTrackId;
  }
  if (
    entryRoute?.targetTrackId &&
    PASSENGER_TRACK_IDS.has(entryRoute.targetTrackId)
  ) {
    return entryRoute.targetTrackId;
  }
  if (tr.preferredTrack && PASSENGER_TRACK_IDS.has(tr.preferredTrack)) {
    return tr.preferredTrack;
  }
  return 'T04';
}

function getPassengerWaitSpot(
  trackId: string,
  idx: number,
  total: number,
  seedVal: number
): { x: number; y: number } {
  let y = 686;
  let minX = 560;
  let maxX = 870;

  switch (trackId) {
    case 'T01':
      y = 808 + (seedVal % 3);
      minX = 610;
      maxX = 772;
      break;
    case 'T02':
      y = 752 + (seedVal % 3);
      minX = 588;
      maxX = 782;
      break;
    case 'T03':
      y = 746 + (seedVal % 3);
      minX = 588;
      maxX = 782;
      break;
    case 'T04':
      y = 688 + (seedVal % 3);
      minX = 542;
      maxX = 890;
      break;
    case 'T05':
      y = 682 + (seedVal % 3);
      minX = 542;
      maxX = 890;
      break;
    case 'T06':
      y = 615 + (seedVal % 4);
      minX = 505;
      maxX = 938;
      break;
    case 'T07':
      y = 589 + (seedVal % 3);
      minX = 572;
      maxX = 698;
      break;
    case 'T08':
      y = 583 + (seedVal % 3);
      minX = 572;
      maxX = 698;
      break;
    case 'T09':
      y = 549 + (seedVal % 3);
      minX = 772;
      maxX = 892;
      break;
  }

  const center = (minX + maxX) * 0.5;
  const spreadSpan = Math.max(84, (maxX - minX) * 0.9);
  const t = total <= 1 ? 0.5 : idx / Math.max(1, total - 1);
  const jitter = ((seedVal % 15) - 7) * 1.1;
  const rowStagger = total > 8 ? (idx % 2 === 0 ? -1.4 : 1.4) : 0;
  const x = Math.max(
    minX,
    Math.min(maxX, center - spreadSpan * 0.5 + t * spreadSpan + jitter)
  );
  return { x, y: y + rowStagger };
}

function incEdgeOcc(counts: Map<string, number>, edgeId: string): void {
  counts.set(edgeId, (counts.get(edgeId) ?? 0) + 1);
}

function decEdgeOcc(counts: Map<string, number>, edgeId: string): void {
  const next = (counts.get(edgeId) ?? 0) - 1;
  if (next <= 0) counts.delete(edgeId);
  else counts.set(edgeId, next);
}

function advanceTrainAlongEdges(params: {
  currentEdgeId: string;
  edgeProgress: number;
  travelDirection: Direction;
  remainingEdgeIds: string[];
  pathHistory: PathHistorySegment[];
  distPx: number;
  occupiedCounts: Map<string, number>;
  stopTarget: { edgeId: string; stopProg: number } | null;
  allowTargetEdgeOccupied?: boolean;
}): {
  currentEdgeId: string;
  edgeProgress: number;
  remainingEdgeIds: string[];
  pathHistory: PathHistorySegment[];
  arrivedAtStop: boolean;
  reachedRouteEnd: boolean;
} {
  let currEdgeId = params.currentEdgeId;
  let currProg = params.edgeProgress;
  const dir = params.travelDirection;
  let remaining = params.remainingEdgeIds;
  let history = params.pathHistory;
  let remDistPx = Math.max(0, params.distPx);
  let arrivedAtStop = false;
  let reachedRouteEnd = false;

  // Gentle deceleration into platform stop when within last 48 SVG px
  if (params.stopTarget && remaining.length === 0) {
    const edgePx = Math.max(12, getEdgePixelLen(currEdgeId));
    const deltaToStop =
      dir === 'EAST'
        ? params.stopTarget.stopProg - currProg
        : currProg - params.stopTarget.stopProg;
    const remToStopPx = Math.max(0, deltaToStop * edgePx);
    if (remToStopPx > 0 && remToStopPx < 48) {
      remDistPx *= Math.max(0.45, remToStopPx / 48);
    }
  }

  let guard = 0;
  while (remDistPx > 1e-6 && guard < 32) {
    guard += 1;
    const edgePx = Math.max(12, getEdgePixelLen(currEdgeId));

    if (params.stopTarget && remaining.length === 0) {
      const stopDelta =
        dir === 'EAST'
          ? params.stopTarget.stopProg - currProg
          : currProg - params.stopTarget.stopProg;
      if (stopDelta <= 0) {
        currProg = params.stopTarget.stopProg;
        arrivedAtStop = true;
        break;
      }
      const distToStopPx = stopDelta * edgePx;
      if (remDistPx >= distToStopPx) {
        currProg = params.stopTarget.stopProg;
        arrivedAtStop = true;
        remDistPx = 0;
        break;
      }
      const stepProg = remDistPx / edgePx;
      currProg = dir === 'EAST' ? currProg + stepProg : currProg - stepProg;
      remDistPx = 0;
      break;
    }

    const endDelta = dir === 'EAST' ? 1 - currProg : currProg;
    const distToEndPx = Math.max(0, endDelta * edgePx);

    if (remDistPx < distToEndPx) {
      const stepProg = remDistPx / edgePx;
      currProg = dir === 'EAST' ? currProg + stepProg : currProg - stepProg;
      remDistPx = 0;
      break;
    }

    if (remaining.length === 0) {
      currProg = dir === 'EAST' ? 1 : 0;
      reachedRouteEnd = true;
      remDistPx = 0;
      break;
    }

    const [nextEdge, ...rest] = remaining;
    const isNextOccupied = (params.occupiedCounts.get(nextEdge) ?? 0) > 0;
    const canEnterOccupied = Boolean(params.allowTargetEdgeOccupied && rest.length === 0);

    if (isNextOccupied && !canEnterOccupied) {
      currProg = dir === 'EAST' ? Math.max(currProg, 0.96) : Math.min(currProg, 0.04);
      break;
    }

    remDistPx -= distToEndPx;
    decEdgeOcc(params.occupiedCounts, currEdgeId);
    incEdgeOcc(params.occupiedCounts, nextEdge);
    currEdgeId = nextEdge;
    remaining = rest;
    currProg = dir === 'EAST' ? 0 : 1;
    history = [...history, { edgeId: nextEdge, dir }].slice(-18);
  }

  return {
    currentEdgeId: currEdgeId,
    edgeProgress: currProg,
    remainingEdgeIds: remaining,
    pathHistory: history,
    arrivedAtStop,
    reachedRouteEnd,
  };
}

function isLine6FreightActiveNow(allTrains: ActiveTrain[], elapsedSec: number): boolean {
  return allTrains.some((t) => {
    const touchesLine6 = t.originPortalId === 'P_6K' || t.destPortalId === 'P_6K';
    if (!touchesLine6) return false;
    if (t.status === 'COMPLETED' || t.status === 'TERMINATED') return false;
    if (t.status !== 'SCHEDULED') return true;
    return t.approachTimeSec - elapsedSec <= 900;
  });
}

function getKertiOccupancy(kertiId: 'TK1' | 'TK2', allTrains: ActiveTrain[]) {
  const onKerti = allTrains.filter(
    (t) =>
      (t.assignedTrackId === kertiId || t.shuntTargetTrackId === kertiId) &&
      (t.status === 'AT_STATION' ||
        t.status === 'READY_TO_DEPART' ||
        t.status === 'STABLED' ||
        t.status === 'SHUNTING' ||
        t.status === 'ENTERING')
  );
  const flirtUnits = onKerti
    .filter((t) => t.rollingStock === 'EMU' && t.emuModel !== 'KISS')
    .reduce(
      (acc, t) => acc + (t.unitCount ?? Math.max(1, Math.round(t.lengthMeters / 77))),
      0
    );
  const kissUnits = onKerti
    .filter((t) => t.rollingStock === 'EMU' && t.emuModel === 'KISS')
    .reduce(
      (acc, t) => acc + (t.unitCount ?? Math.max(1, Math.round(t.lengthMeters / 156))),
      0
    );
  return { flirtUnits, kissUnits, totalCount: onKerti.length };
}

function canAcceptOnKerti(
  kertiId: 'TK1' | 'TK2',
  train: Pick<ActiveTrain, 'rollingStock' | 'emuModel' | 'unitCount' | 'lengthMeters'>,
  allTrains: ActiveTrain[]
): { ok: boolean; reason?: string } {
  if (train.rollingStock !== 'EMU') {
    return { ok: false, reason: 'A Kerti vágányokra csak motorvonat állítható.' };
  }
  const occ = getKertiOccupancy(kertiId, allTrains);
  if (train.emuModel === 'KISS') {
    const reqUnits = train.unitCount ?? Math.max(1, Math.round(train.lengthMeters / 156));
    if (occ.flirtUnits > 0 || occ.kissUnits + reqUnits > 1) {
      return {
        ok: false,
        reason: `${kertiId === 'TK1' ? 'Kerti 1' : 'Kerti 2'}. vágányra legfeljebb 1 KISS vagy 2 FLIRT fér!`,
      };
    }
    return { ok: true };
  }
  const reqUnits = train.unitCount ?? Math.max(1, Math.round(train.lengthMeters / 77));
  if (occ.kissUnits > 0 || occ.flirtUnits + reqUnits > 2) {
    return {
      ok: false,
      reason: `${kertiId === 'TK1' ? 'Kerti 1' : 'Kerti 2'}. vágányra legfeljebb 2 FLIRT vagy 1 KISS fér!`,
    };
  }
  return { ok: true };
}

function createInitialTrains(shift: ShiftDefinition): ActiveTrain[] {
  const baseTrains: ActiveTrain[] = shift.trains.map((item) => {
    const portal = PORTALS.find((p) => p.id === item.originPortalId);
    return {
      ...item,
      status: 'SCHEDULED',
      currentEdgeId: null,
      edgeProgress: 0,
      travelDirection: portal?.directionIn ?? 'EAST',
      pathHistory: [],
      assignedTrackId: null,
      activeRouteId: null,
      remainingEdgeIds: [],
      shuntLegsPending: [],
      shuntTargetTrackId: null,
      shuntPauseRemainingSec: 0,
      dwellRemainingSec: item.dwellSec,
      actualArrivalSec: null,
      actualDepartureSec: null,
      delaySec: 0,
      entryDelayPenaltyGiven: false,
      speedMetersPerSec:
        item.category === 'IC'
          ? 24
          : item.category === 'TEHER'
          ? 15
          : 20,
    };
  });

  if (shift.trains.some((t) => t.needsFlirtCouple)) {
    baseTrains.push({
      id: `RESERVE_FLIRT_${shift.id}`,
      number: 'TARTALÉK 415',
      name: 'Tartalék FLIRT (1×)',
      category: 'SZEMELY',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 1,
      propulsion: 'ELECTRIC',
      lengthMeters: 77,
      originPortalId: 'P_30KB',
      destPortalId: 'P_30KB',
      approachTimeSec: 0,
      schedArrivalSec: 0,
      schedDepartureSec: 86400,
      dwellSec: 0,
      preferredTrack: 'TK1',
      notes:
        'Kerti 1. vágányon tárolt 1× FLIRT tartalék — csúcsidő kezdetén a Z30 szerelvényhez csatolandó.',
      status: 'STABLED',
      currentEdgeId: 'E_TK1',
      edgeProgress: 0.5,
      travelDirection: 'WEST',
      pathHistory: [],
      assignedTrackId: 'TK1',
      activeRouteId: null,
      remainingEdgeIds: [],
      shuntLegsPending: [],
      shuntTargetTrackId: null,
      shuntPauseRemainingSec: 0,
      dwellRemainingSec: 0,
      actualArrivalSec: 0,
      actualDepartureSec: null,
      delaySec: 0,
      entryDelayPenaltyGiven: false,
      speedMetersPerSec: 15,
      detachedFromTrainId: 'INIT_RESERVE_TK1',
    });
  }

  return baseTrains;
}

function buildSnapshot(
  timeSec: number,
  trains: ActiveTrain[],
  activeRoutes: ComputedRoute[],
  switchPositions: Record<string, 'N' | 'R'>,
  exclusions: ExclusionState,
  faults: FaultState,
  label?: string
): ReplaySnapshot {
  return {
    timeSec,
    trains: trains.map((t) => ({
      id: t.id,
      number: t.number,
      status: t.status,
      currentEdgeId: t.currentEdgeId,
      edgeProgress: t.edgeProgress,
      travelDirection: t.travelDirection,
      assignedTrackId: t.assignedTrackId,
      originPortalId: t.originPortalId,
      destPortalId: t.destPortalId,
      category: t.category,
      rollingStock: t.rollingStock,
      emuModel: t.emuModel,
      unitCount: t.unitCount,
      locoRear: t.locoRear,
      lengthMeters: t.lengthMeters,
      carTypes: t.carTypes,
    })),
    activeRoutes: activeRoutes.map((rt) => ({
      id: rt.id,
      edgeIds: rt.edgeIds,
      routeKind: rt.routeKind,
      signalIdToClear: rt.signalIdToClear,
      hasDiverging: rt.hasDiverging,
      emergencyReleaseEndsAt: rt.emergencyReleaseEndsAt,
    })),
    switchPositions: { ...switchPositions },
    excludedTracks: [...exclusions.tracks],
    faultyEdges: [...faults.axleCounterEdges],
    label,
  };
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_THEME);
      return saved === 'light' ? 'light' : 'dark';
    } catch {
      return 'dark';
    }
  });

  const [phase, setPhase] = useState<GamePhase>('TITLE_MENU');
  const [activeShift, setActiveShift] = useState<ShiftDefinition>(SHIFTS[0]);
  const [simElapsedSec, setSimElapsedSec] = useState(0);
  const [simSpeed, setSimSpeed] = useState<1 | 2 | 4 | 8>(2);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [trains, setTrains] = useState<ActiveTrain[]>(() =>
    createInitialTrains(SHIFTS[0])
  );
  const [uiTrains, setUiTrains] = useState<ActiveTrain[]>(() => trains);
  const [activeRoutes, setActiveRoutes] = useState<ComputedRoute[]>([]);
  const [storedRoutes, setStoredRoutes] = useState<StoredRouteRequest[]>([]);
  const [switchPositions, setSwitchPositions] = useState<Record<string, 'N' | 'R'>>(
    buildInitialSwitches
  );

  // MÁV Elektra-2 / EBO 2 interlocking states
  const [routeMode, setRouteMode] = useState<RouteMode>('TRAIN');
  const [controlMode, setControlMode] = useState<ControlMode>('LOCAL');
  const [exclusions, setExclusions] = useState<ExclusionState>({
    tracks: [],
    switches: [],
    signals: [],
  });
  const [faults, setFaults] = useState<FaultState>({
    axleCounterEdges: [],
    signals: [],
    incidents: [],
  });
  const [autoFaultsEnabled, setAutoFaultsEnabled] = useState(true);
  const [faultBonusScore, setFaultBonusScore] = useState(0);
  const [crossings, setCrossings] = useState<Record<string, LevelCrossingState>>(
    buildInitialCrossings
  );
  const [auxSystems, setAuxSystems] = useState<AuxiliarySystemsState>({
    switchHeating: false,
    yardLighting: true,
  });
  const [fsztState, setFsztState] = useState<ExternalFsztState>(
    createInitialFsztState
  );
  const [conductorState, setConductorState] = useState<TrainConductorState>([]);
  const [passengerState, setPassengerState] = useState<PassengerState>([]);
  const [securityCounter, setSecurityCounter] = useState(0);
  const [pendingConfirm, setPendingConfirm] = useState<SecurityConfirmRequest | null>(
    null
  );
  const [virAnnouncement, setVirAnnouncement] = useState<string | null>(null);
  const [replaySnapshots, setReplaySnapshots] = useState<ReplaySnapshot[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [records, setRecords] = useState<Record<string, ShiftRecord>>(loadRecords);

  // Interactive selection state
  const [selectedStartSignalId, setSelectedStartSignalId] = useState<string | null>(null);
  const [selectedTrainId, setSelectedTrainId] = useState<string | null>(null);
  const [selectedTrackId, setSelectedTrackId] = useState<string | null>(null);
  const [selectedSwitchId, setSelectedSwitchId] = useState<string | null>(null);
  const [selectedCrossingId, setSelectedCrossingId] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string>(
    'Válassz bejárati vagy kijárati jelzőt a vágányút állításához.'
  );

  // Modals & Responsive Panel / Drawer States
  const [showGuide, setShowGuide] = useState(false);
  const [showRecords, setShowRecords] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showReplay, setShowReplay] = useState(false);
  const [achievementStore, setAchievementStore] =
    useState<AchievementStore>(loadAchievements);
  const [achievementToastQueue, setAchievementToastQueue] = useState<
    AchievementDef[]
  >([]);
  const [desktopRailOpen, setDesktopRailOpen] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1120 : true
  );
  const [desktopRailTab, setDesktopRailTab] = useState<
    'SPLIT' | 'INSPECTOR' | 'TIMETABLE'
  >('SPLIT');
  const [tabletSheet, setTabletSheet] = useState<'MAP' | 'TIMETABLE' | 'INSPECTOR'>(
    'MAP'
  );

  // Refs synced with latest simulation & async handlers
  const simElapsedRef = useRef(0);
  const activeRoutesRef = useRef(activeRoutes);
  activeRoutesRef.current = activeRoutes;
  const trainsRef = useRef(trains);
  const switchPositionsRef = useRef(switchPositions);
  switchPositionsRef.current = switchPositions;
  const exclusionsRef = useRef(exclusions);
  exclusionsRef.current = exclusions;
  const faultsRef = useRef(faults);
  faultsRef.current = faults;
  const crossingsRef = useRef(crossings);
  crossingsRef.current = crossings;
  const storedRoutesRef = useRef(storedRoutes);
  storedRoutesRef.current = storedRoutes;
  const controlModeRef = useRef(controlMode);
  controlModeRef.current = controlMode;
  const securityCounterRef = useRef(securityCounter);
  securityCounterRef.current = securityCounter;
  const lastSnapshotSecRef = useRef(-10);
  const lastKofiCheckSecRef = useRef(-10);
  const lastIncidentTickSecRef = useRef(0);
  const nextAutoFaultSecRef = useRef(900);
  const autoFaultsEnabledRef = useRef(autoFaultsEnabled);
  autoFaultsEnabledRef.current = autoFaultsEnabled;
  const fsztStateRef = useRef<ExternalFsztState>(fsztState);
  fsztStateRef.current = fsztState;
  const conductorStateRef = useRef<TrainConductorState>(conductorState);
  conductorStateRef.current = conductorState;
  const passengerStateRef = useRef<PassengerState>(passengerState);
  passengerStateRef.current = passengerState;
  const spawnedPassengerKeysRef = useRef<Set<string>>(new Set());
  const achievementStoreRef = useRef<AchievementStore>(achievementStore);
  achievementStoreRef.current = achievementStore;
  const shiftAchievementRecordedRef = useRef(false);
  const activeShiftIdRef = useRef(activeShift.id);
  activeShiftIdRef.current = activeShift.id;

  // Sync dark class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    soundEngine.enabled = soundEnabled;
  }, [soundEnabled]);

  const appendLog = useCallback(
    (
      timeSec: number,
      message: string,
      severity: LogEntry['severity'] = 'info',
      category: LogEntry['category'] = 'TRAFFIC',
      secCounter?: number
    ) => {
      setLogs((prev) => [
        {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          timeSec,
          message,
          severity,
          category,
          securityCounter: secCounter,
        },
        ...prev.slice(0, 149),
      ]);
    },
    []
  );

  const recordAchievementEvent = useCallback(
    (
      patchStats: (prev: AchievementStats) => AchievementStats,
      shiftIdOverride?: string
    ) => {
      const { nextStore, newlyUnlocked } = evaluateAchievements(
        achievementStoreRef.current,
        patchStats,
        shiftIdOverride ?? activeShiftIdRef.current
      );
      achievementStoreRef.current = nextStore;
      setAchievementStore(nextStore);
      saveAchievements(nextStore);
      if (newlyUnlocked.length > 0) {
        soundEngine.playAchievement();
        setAchievementToastQueue((prev) => [...prev, ...newlyUnlocked]);
        for (const ach of newlyUnlocked) {
          appendLog(
            simElapsedRef.current,
            `Teljesítmény feloldva: ${ach.title} — ${ach.description}`,
            'success',
            'SYSTEM'
          );
        }
      }
    },
    [appendLog]
  );

  const recordAchievementRef = useRef(recordAchievementEvent);
  recordAchievementRef.current = recordAchievementEvent;

  useEffect(() => {
    if (achievementToastQueue.length === 0) return;
    const timer = window.setTimeout(() => {
      setAchievementToastQueue((prev) => prev.slice(1));
    }, 4500);
    return () => window.clearTimeout(timer);
  }, [achievementToastQueue]);

  const captureSnapshot = useCallback((label?: string) => {
    lastSnapshotSecRef.current = simElapsedRef.current;
    const snap = buildSnapshot(
      simElapsedRef.current,
      trainsRef.current,
      activeRoutesRef.current,
      switchPositionsRef.current,
      exclusionsRef.current,
      faultsRef.current,
      label
    );
    setReplaySnapshots((prev) => [...prev.slice(-179), snap]);
  }, []);

  const requestSecurityAction = useCallback(
    (req: SecurityConfirmRequest) => {
      soundEngine.playRelayClick();
      setPendingConfirm(req);
    },
    []
  );

  const handleConfirmSecurityModal = useCallback(() => {
    if (!pendingConfirm) return;
    const nextCount = securityCounterRef.current + 1;
    securityCounterRef.current = nextCount;
    setSecurityCounter(nextCount);
    const fn = pendingConfirm.onConfirm;
    setPendingConfirm(null);
    fn();
  }, [pendingConfirm]);

  const startShift = useCallback((shift: ShiftDefinition) => {
    const initTrains = createInitialTrains(shift);
    const initSwitches = buildInitialSwitches();
    const initCrossings = buildInitialCrossings();
    const emptyExclusions: ExclusionState = { tracks: [], switches: [], signals: [] };
    const emptyFaults: FaultState = { axleCounterEdges: [], signals: [], incidents: [] };

    setActiveShift(shift);
    setTrains(initTrains);
    setUiTrains(initTrains);
    trainsRef.current = initTrains;
    setActiveRoutes([]);
    activeRoutesRef.current = [];
    setStoredRoutes([]);
    storedRoutesRef.current = [];
    setSwitchPositions(initSwitches);
    switchPositionsRef.current = initSwitches;
    setExclusions(emptyExclusions);
    exclusionsRef.current = emptyExclusions;
    setFaults(emptyFaults);
    faultsRef.current = emptyFaults;
    const initFszt = createInitialFsztState();
    setFsztState(initFszt);
    fsztStateRef.current = initFszt;
    setConductorState([]);
    conductorStateRef.current = [];
    setPassengerState([]);
    passengerStateRef.current = [];
    spawnedPassengerKeysRef.current = new Set();
    setFaultBonusScore(0);
    setCrossings(initCrossings);
    crossingsRef.current = initCrossings;
    setRouteMode('TRAIN');
    setControlMode('LOCAL');
    controlModeRef.current = 'LOCAL';
    setSecurityCounter(0);
    securityCounterRef.current = 0;
    setPendingConfirm(null);
    setVirAnnouncement(null);
    setSimElapsedSec(0);
    simElapsedRef.current = 0;
    lastSnapshotSecRef.current = 0;
    lastKofiCheckSecRef.current = 0;
    lastIncidentTickSecRef.current = 0;
    nextAutoFaultSecRef.current = 900;
    shiftAchievementRecordedRef.current = false;
    setSimSpeed(2);
    setSelectedStartSignalId(null);
    setSelectedTrainId(null);
    setSelectedTrackId(null);
    setSelectedSwitchId(null);
    setSelectedCrossingId(null);
    setReplaySnapshots([
      buildSnapshot(0, initTrains, [], initSwitches, emptyExclusions, emptyFaults, 'Műszak kezdete'),
    ]);
    setLogs([
      {
        id: 'init',
        timeSec: 0,
        message: `Szolgálat átvéve: ${shift.title}. Az Elektra-2 / EBO 2 biztosítóberendezés üzemkész.`,
        severity: 'info',
        category: 'SYSTEM',
      },
    ]);
    setStatusBanner('Szolgálat elindítva — figyeld a bejárati jelzőkhöz érkező vonatokat!');
    setPhase('PLAYING');
    soundEngine.playRouteLocked();
  }, []);

  // Compute blocked edges, switch nodes & locked switches from current state
  const getLockMaps = useCallback(
    (currentRoutes: ComputedRoute[], currentTrains: ActiveTrain[]) => {
      const blockedEdgeIds = new Set<string>();
      const blockedNodeIds = new Set<string>();
      const lockedSwitchPositions = new Map<string, 'N' | 'R'>();

      for (const rt of currentRoutes) {
        for (const eid of rt.edgeIds) {
          blockedEdgeIds.add(eid);
        }
        for (const nid of rt.nodeIds) {
          if (nid.startsWith('SW_')) {
            blockedNodeIds.add(nid);
          }
        }
        for (const req of rt.switchReqs) {
          lockedSwitchPositions.set(req.switchId, req.position);
        }
      }

      for (const tr of currentTrains) {
        if (
          tr.status === 'COMPLETED' ||
          tr.status === 'TERMINATED' ||
          tr.status === 'SCHEDULED'
        ) {
          continue;
        }
        if (tr.currentEdgeId) {
          blockedEdgeIds.add(tr.currentEdgeId);
        }
        if (
          tr.assignedTrackId &&
          (tr.status === 'AT_STATION' ||
            tr.status === 'READY_TO_DEPART' ||
            tr.status === 'STABLED' ||
            tr.status === 'ENTERING' ||
            tr.status === 'SHUNTING')
        ) {
          const st = STATION_TRACKS.find((t) => t.id === tr.assignedTrackId);
          if (st) blockedEdgeIds.add(st.edgeId);
        }
      }

      return { blockedEdgeIds, blockedNodeIds, lockedSwitchPositions };
    },
    []
  );

  // Trigger crossing bell if a newly set route closes an open crossing
  const notifyCrossingsForRoute = useCallback(
    (route: ComputedRoute, prevRoutes: ComputedRoute[]) => {
      if (!route.crossingIds || route.crossingIds.length === 0) return;
      const alreadyClosed = new Set<string>();
      for (const r of prevRoutes) {
        for (const cid of r.crossingIds ?? []) alreadyClosed.add(cid);
      }
      for (const [cid, st] of Object.entries(crossingsRef.current)) {
        if (st.manualClosed) alreadyClosed.add(cid);
      }
      if (route.crossingIds.some((cid) => !alreadyClosed.has(cid))) {
        soundEngine.playCrossingBell();
      }
    },
    []
  );

  // Execute a shunting movement from a signal on a station track or holding shunt signal to a track or dwarf shunt signal
  const startShuntFromSignalToTrack = useCallback(
    (
      fromSignalId: string,
      toTargetId: string,
      opts?: { silentIfBlocked?: boolean }
    ): boolean => {
      const fromSig = SIGNALS.find((s) => s.id === fromSignalId);
      const targetTrack = STATION_TRACKS.find((t) => t.id === toTargetId);
      const targetSig = !targetTrack
        ? SIGNALS.find(
            (s) => s.id === toTargetId && s.kind === 'SHUNT' && Boolean(s.governedEdgeId)
          )
        : undefined;
      if (!fromSig || (!targetTrack && !targetSig)) return false;

      if (exclusionsRef.current.signals.includes(fromSignalId)) {
        const msg = `Jelzőkizárás aktív: a(z) ${fromSig.label} jelző ki van zárva!`;
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'warning', 'SECURITY');
        }
        return false;
      }

      if (faultsRef.current.signals.includes(fromSignalId)) {
        const msg = `Jelzőzavar (${fromSig.label}): a tolatásjelző nem kezelhető! Javítsd a zavart.`;
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'warning', 'FAULT');
        }
        return false;
      }

      if (
        activeRoutesRef.current.some(
          (rt) => rt.signalIdToClear === fromSignalId
        )
      ) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(`A(z) ${fromSig.label} jelzőhöz már van aktív vágányút.`);
        }
        return false;
      }

      const candidateTrackIds =
        fromSig.groupTrackIds && fromSig.groupTrackIds.length > 0
          ? fromSig.groupTrackIds
          : fromSig.trackId
          ? [fromSig.trackId]
          : [];

      const standingTrain =
        candidateTrackIds.length > 0
          ? trainsRef.current.find(
              (t) =>
                t.assignedTrackId &&
                candidateTrackIds.includes(t.assignedTrackId) &&
                (t.status === 'AT_STATION' || t.status === 'READY_TO_DEPART')
            ) ??
            trainsRef.current.find(
              (t) =>
                t.assignedTrackId &&
                candidateTrackIds.includes(t.assignedTrackId) &&
                t.status === 'STABLED'
            )
          : undefined;

      const holdingTrain = !standingTrain
        ? trainsRef.current.find(
            (t) =>
              t.status === 'SHUNTING' &&
              !t.activeRouteId &&
              (t.holdingAtSignalId === fromSignalId ||
                (Boolean(fromSig.governedEdgeId) &&
                  t.currentEdgeId === fromSig.governedEdgeId))
          )
        : undefined;

      const trainToShunt = standingTrain ?? holdingTrain;

      if (!trainToShunt || (!trainToShunt.assignedTrackId && !trainToShunt.currentEdgeId)) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(
            candidateTrackIds.length > 0
              ? `A(z) ${fromSig.label} jelzőhöz tartozó vágányon nem áll eltolatható szerelvény.`
              : `A(z) ${fromSig.label} jelzőnél nem várakozik eltolatható szerelvény.`
          );
        }
        return false;
      }

      if (targetTrack && trainToShunt.assignedTrackId === toTargetId) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner('A célvágány megegyezik a jelenlegi vágánnyal.');
        }
        return false;
      }

      if (
        targetSig &&
        (trainToShunt.holdingAtSignalId === toTargetId ||
          (!trainToShunt.assignedTrackId &&
            Boolean(targetSig.governedEdgeId) &&
            targetSig.governedEdgeId === trainToShunt.currentEdgeId))
      ) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner('A szerelvény már ennél a tolatásjelzőnél várakozik.');
        }
        return false;
      }

      if (targetTrack) {
        if (targetTrack.isFuelDepot && trainToShunt.propulsion !== 'DIESEL') {
          const msg = `Az Üzemanyagkútra (Kút) csak dízel jármű állítható be!`;
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(msg);
          }
          return false;
        }

        if (targetTrack.isDieselHoldTrack) {
          if (trainToShunt.propulsion !== 'DIESEL') {
            const msg = `A 6-os vonali kihúzóra csak dízel jármű állítható!`;
            if (!opts?.silentIfBlocked) {
              soundEngine.playError();
              setStatusBanner(msg);
            }
            return false;
          }
          if (isLine6FreightActiveNow(trainsRef.current, simElapsedRef.current)) {
            const msg = `A 6-os vonali kiszolgáló tehervonat közlekedése miatt a 6-K kihúzó lefoglalt!`;
            if (!opts?.silentIfBlocked) {
              soundEngine.playError();
              setStatusBanner(msg);
            }
            return false;
          }
        }

        if (toTargetId === 'TK1' || toTargetId === 'TK2') {
          const kertiCheck = canAcceptOnKerti(toTargetId, trainToShunt, trainsRef.current);
          if (!kertiCheck.ok) {
            if (!opts?.silentIfBlocked) {
              soundEngine.playError();
              setStatusBanner(kertiCheck.reason ?? 'A Kerti vágány megtelt.');
            }
            return false;
          }
        }

        const effTargetLen =
          trainToShunt.category !== 'TEHER' && targetTrack.passengerLength
            ? targetTrack.passengerLength
            : targetTrack.usableLength;

        if (trainToShunt.lengthMeters > effTargetLen) {
          const msg = `Tolatási hosszhiba: ${trainToShunt.number} (${trainToShunt.lengthMeters} m) nem fér el a(z) ${targetTrack.code}. vágányon (${effTargetLen} m)!`;
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(msg);
            appendLog(simElapsedRef.current, msg, 'error', 'TRAFFIC');
          }
          return false;
        }
      }

      const srcTrack = trainToShunt.assignedTrackId
        ? STATION_TRACKS.find((t) => t.id === trainToShunt.assignedTrackId)
        : undefined;
      const startEdgeId = srcTrack ? srcTrack.edgeId : trainToShunt.currentEdgeId;
      if (!startEdgeId) return false;

      if (!srcTrack) {
        const startEdgeObj = EDGES.find((e) => e.id === startEdgeId);
        const matchesSignal =
          Boolean(startEdgeObj) &&
          (trainToShunt.holdingAtSignalId === fromSignalId ||
            fromSig.governedEdgeId === startEdgeId ||
            startEdgeObj!.left === fromSig.nodeId ||
            startEdgeObj!.right === fromSig.nodeId);
        if (!startEdgeObj || !matchesSignal) {
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(`A szerelvény nem a(z) ${fromSig.label} jelző előtt áll.`);
          }
          return false;
        }
      }

      let effectiveSigId = fromSignalId;
      if (srcTrack) {
        const trackSigId =
          fromSig.direction === 'WEST' ? srcTrack.westSignalId : srcTrack.eastSignalId;
        if (trackSigId) effectiveSigId = trackSigId;
      }

      if (toTargetId === 'T6K' || effectiveSigId === 'SIG_V6K') {
        if (exclusionsRef.current.switches.includes('Ks6K')) {
          const msg = `A(z) Ks6K kisiklasztó saru kizárás alatt áll — a 6-K csonka nem használható!`;
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(msg);
            appendLog(simElapsedRef.current, msg, 'warning', 'SECURITY');
          }
          return false;
        }
        if ((switchPositionsRef.current['Ks6K'] ?? 'N') !== 'R') {
          const msg = `A(z) Ks6K kisiklasztó saru védőállásban (felrakva) van! Kapcsold le Tolatás módban a 6-K csonka használatához.`;
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(msg);
            appendLog(simElapsedRef.current, msg, 'warning', 'SECURITY');
          }
          return false;
        }
      }

      const { blockedEdgeIds, blockedNodeIds, lockedSwitchPositions } = getLockMaps(
        activeRoutesRef.current,
        trainsRef.current
      );
      blockedEdgeIds.delete(startEdgeId);
      if (targetTrack && (toTargetId === 'TK1' || toTargetId === 'TK2')) {
        const occ = getKertiOccupancy(toTargetId, trainsRef.current);
        if (occ.totalCount <= 1) {
          blockedEdgeIds.delete(targetTrack.edgeId);
        }
      }

      const damagedSwitches = faultsRef.current.incidents
        .filter((i) => i.targetType === 'SWITCH')
        .map((i) => i.targetId);

      const { route, error } = findShuntRoute({
        fromSignalId: effectiveSigId,
        toTrackId: targetTrack ? targetTrack.id : undefined,
        toSignalId: targetSig ? targetSig.id : undefined,
        startEdgeId: !srcTrack ? startEdgeId : undefined,
        blockedEdgeIds,
        lockedSwitchPositions,
        blockedNodeIds,
        excludedTrackIds: new Set(exclusionsRef.current.tracks),
        excludedSwitchIds: new Set([
          ...exclusionsRef.current.switches,
          ...damagedSwitches,
        ]),
        excludedSignalIds: new Set(exclusionsRef.current.signals),
        faultyEdgeIds: new Set(faultsRef.current.axleCounterEdges),
        faultySignalIds: new Set(faultsRef.current.signals),
      });

      if (!route) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(error ?? 'Tolatási vágányút nem állítható be.');
          appendLog(
            simElapsedRef.current,
            error ?? 'Tolatási vágányút sikertelen.',
            'warning',
            'TRAFFIC'
          );
        }
        return false;
      }

      if (
        (toTargetId === 'T6K' ||
          effectiveSigId === 'SIG_V6K' ||
          route.edgeIds.includes('E_T6K')) &&
        (switchPositionsRef.current['Ks6K'] ?? 'N') !== 'R'
      ) {
        const msg = `A(z) Ks6K kisiklasztó saru védőállásban (felrakva) van! Kapcsold le Tolatás módban a 6-K csonka használatához.`;
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'warning', 'SECURITY');
        }
        return false;
      }

      if (
        (toTargetId === 'T6K' ||
          effectiveSigId === 'SIG_V6K' ||
          route.edgeIds.includes('E_T6K')) &&
        !route.switchReqs.some((req) => req.switchId === 'Ks6K')
      ) {
        route.switchReqs = [...route.switchReqs, { switchId: 'Ks6K', position: 'R' }];
      }

      const leg1 = route.legs?.[0];
      const leg1Reqs = leg1 ? leg1.switchReqs : route.switchReqs;
      const leg1Edges = leg1 ? leg1.edgeIds : route.edgeIds;
      const leg1Dir = leg1 ? leg1.direction : route.direction;
      const pendingLegs = route.legs?.slice(1) ?? [];

      notifyCrossingsForRoute(route, activeRoutesRef.current);

      const nextSwitches = { ...switchPositionsRef.current };
      for (const req of leg1Reqs) {
        nextSwitches[req.switchId] = req.position;
      }
      switchPositionsRef.current = nextSwitches;
      setSwitchPositions(nextSwitches);

      const nextRoutes = [...activeRoutesRef.current, route];
      activeRoutesRef.current = nextRoutes;
      setActiveRoutes(nextRoutes);

      const startProg = !srcTrack
        ? Math.max(0.04, Math.min(0.96, trainToShunt.edgeProgress))
        : leg1Dir === trainToShunt.travelDirection
        ? trainToShunt.edgeProgress
        : Math.max(0.05, Math.min(0.95, 1 - trainToShunt.edgeProgress));

      const nextTrains = trainsRef.current.map((tr) =>
        tr.id === trainToShunt.id
          ? {
              ...tr,
              status: 'SHUNTING' as const,
              activeRouteId: route.id,
              assignedTrackId: null,
              holdingAtSignalId: null,
              currentEdgeId: startEdgeId,
              edgeProgress: startProg,
              travelDirection: leg1Dir,
              pathHistory: [{ edgeId: startEdgeId, dir: leg1Dir }],
              remainingEdgeIds: leg1Edges,
              shuntLegsPending: pendingLegs,
              shuntTargetTrackId: targetTrack ? targetTrack.id : null,
              shuntTargetSignalId: targetSig ? targetSig.id : null,
              shuntPauseRemainingSec: 0,
            }
          : tr
      );
      trainsRef.current = nextTrains;
      setTrains(nextTrains);
      setUiTrains(nextTrains);

      setSelectedStartSignalId(null);
      const fromLabel = srcTrack ? `${srcTrack.code}.` : fromSig.label;
      const toLabel = targetTrack ? targetTrack.code : `${targetSig!.label} jelző`;
      const msg = `Tolatási vágányút lezárva: ${trainToShunt.number} (${fromLabel} → ${toLabel}${pendingLegs.length > 0 ? ', irányváltással' : ''}).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'success', 'TRAFFIC');
      soundEngine.playRouteLocked();
      captureSnapshot(`Tolatás: ${trainToShunt.number}`);
      recordAchievementEvent((s) => ({
        ...s,
        routesLocked: s.routesLocked + 1,
      }));
      return true;
    },
    [appendLog, captureSnapshot, getLockMaps, notifyCrossingsForRoute, recordAchievementEvent]
  );

  // Split surplus 1x FLIRT unit off a multi-unit FLIRT train onto Kerti 1 or Kerti 2
  const handleSplitFlirtUnit = useCallback(
    (
      train: ActiveTrain,
      targetKertiId: 'TK1' | 'TK2',
      opts?: { silentIfBlocked?: boolean }
    ): boolean => {
      if (
        train.emuModel !== 'FLIRT' ||
        (train.unitCount ?? 1) < 2 ||
        train.splitDone ||
        !train.assignedTrackId
      ) {
        return false;
      }
      const kertiCheck = canAcceptOnKerti(
        targetKertiId,
        { rollingStock: 'EMU', emuModel: 'FLIRT', unitCount: 1, lengthMeters: 77 },
        trainsRef.current
      );
      if (!kertiCheck.ok) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(kertiCheck.reason ?? 'A Kerti vágány megtelt.');
        }
        return false;
      }

      const srcTrack = STATION_TRACKS.find((t) => t.id === train.assignedTrackId);
      const targetTrack = STATION_TRACKS.find((t) => t.id === targetKertiId);
      if (!srcTrack || !targetTrack) return false;

      const candidateSigIds = [srcTrack.eastSignalId, srcTrack.westSignalId].filter(
        (id): id is string => Boolean(id)
      );
      if (candidateSigIds.length === 0) return false;

      const { blockedEdgeIds, blockedNodeIds, lockedSwitchPositions } = getLockMaps(
        activeRoutesRef.current,
        trainsRef.current
      );
      blockedEdgeIds.delete(srcTrack.edgeId);
      const occ = getKertiOccupancy(targetKertiId, trainsRef.current);
      if (occ.totalCount <= 1) {
        blockedEdgeIds.delete(targetTrack.edgeId);
      }

      let chosenRoute: ComputedRoute | null = null;
      let chosenError: string | undefined;
      for (const sigId of candidateSigIds) {
        if (activeRoutesRef.current.some((r) => r.signalIdToClear === sigId)) continue;
        const damagedSwitches = faultsRef.current.incidents
          .filter((i) => i.targetType === 'SWITCH')
          .map((i) => i.targetId);

        const res = findShuntRoute({
          fromSignalId: sigId,
          toTrackId: targetKertiId,
          blockedEdgeIds,
          lockedSwitchPositions,
          blockedNodeIds,
          excludedTrackIds: new Set(exclusionsRef.current.tracks),
          excludedSwitchIds: new Set([
            ...exclusionsRef.current.switches,
            ...damagedSwitches,
          ]),
          excludedSignalIds: new Set(exclusionsRef.current.signals),
          faultyEdgeIds: new Set(faultsRef.current.axleCounterEdges),
        });
        if (res.route) {
          chosenRoute = res.route;
          break;
        }
        chosenError = res.error;
      }

      if (!chosenRoute) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(chosenError ?? 'A lekapcsolt FLIRT egységnek nincs szabad tolatóútja.');
        }
        return false;
      }

      const leg1 = chosenRoute.legs?.[0];
      const leg1Reqs = leg1 ? leg1.switchReqs : chosenRoute.switchReqs;
      const leg1Edges = leg1 ? leg1.edgeIds : chosenRoute.edgeIds;
      const leg1Dir = leg1 ? leg1.direction : chosenRoute.direction;
      const pendingLegs = chosenRoute.legs?.slice(1) ?? [];

      notifyCrossingsForRoute(chosenRoute, activeRoutesRef.current);

      const nextSwitches = { ...switchPositionsRef.current };
      for (const req of leg1Reqs) {
        nextSwitches[req.switchId] = req.position;
      }
      switchPositionsRef.current = nextSwitches;
      setSwitchPositions(nextSwitches);

      const nextRoutes = [...activeRoutesRef.current, chosenRoute];
      activeRoutesRef.current = nextRoutes;
      setActiveRoutes(nextRoutes);

      const detachedTrain: ActiveTrain = {
        ...train,
        id: `${train.id}_SPLIT`,
        number: `${train.number}/B`,
        name: `${train.name} (lekapcsolt FLIRT)`,
        unitCount: 1,
        lengthMeters: 77,
        surplusFlirtUnits: 0,
        shouldStableIfIdle: false,
        nextServiceNumber: undefined,
        nextServiceName: undefined,
        nextServiceCategory: undefined,
        dwellSec: 0,
        dwellRemainingSec: 0,
        status: 'SHUNTING',
        activeRouteId: chosenRoute.id,
        assignedTrackId: null,
        currentEdgeId: srcTrack.edgeId,
        edgeProgress: leg1Dir === 'EAST' ? 0.68 : 0.32,
        travelDirection: leg1Dir,
        pathHistory: [{ edgeId: srcTrack.edgeId, dir: leg1Dir }],
        remainingEdgeIds: leg1Edges,
        shuntLegsPending: pendingLegs,
        shuntTargetTrackId: targetKertiId,
        shuntPauseRemainingSec: 0,
        detachedFromTrainId: train.id,
        splitDone: true,
      };

      const nextTrains = [
        ...trainsRef.current.map((tr) =>
          tr.id === train.id
            ? {
                ...tr,
                unitCount: Math.max(1, (tr.unitCount ?? 2) - 1),
                lengthMeters: Math.max(77, tr.lengthMeters - 77),
                name: tr.name.includes('3× FLIRT')
                  ? tr.name.replace(
                      '3× FLIRT',
                      `${Math.max(1, (tr.unitCount ?? 2) - 1)}× FLIRT`
                    )
                  : tr.name,
                surplusFlirtUnits: 0,
                splitDone: true,
              }
            : tr
        ),
        detachedTrain,
      ];
      trainsRef.current = nextTrains;
      setTrains(nextTrains);
      setUiTrains(nextTrains);

      const msg = `FLIRT egység lekapcsolva: ${detachedTrain.number} → ${targetTrack.code} (+40 pont).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'success', 'TRAFFIC');
      soundEngine.playRouteLocked();
      captureSnapshot(`FLIRT lekapcsolás: ${train.number}`);
      recordAchievementEvent((s) => ({
        ...s,
        flirtSplits: s.flirtSplits + 1,
      }));
      return true;
    },
    [appendLog, captureSnapshot, getLockMaps, notifyCrossingsForRoute, recordAchievementEvent]
  );

  // Shunt and couple a stabled 1x FLIRT reserve unit from Kerti 1/2 onto a peak-start Z30 train
  const handleCoupleFlirtUnit = useCallback(
    (
      targetTrain: ActiveTrain,
      sourceReserve?: ActiveTrain,
      opts?: { silentIfBlocked?: boolean }
    ): boolean => {
      if (
        !targetTrain.needsFlirtCouple ||
        targetTrain.coupleDone ||
        !targetTrain.assignedTrackId ||
        (targetTrain.status !== 'AT_STATION' && targetTrain.status !== 'READY_TO_DEPART')
      ) {
        return false;
      }

      const alreadyCoupling = trainsRef.current.some(
        (t) => t.couplingTargetTrainId === targetTrain.id && t.status === 'SHUNTING'
      );
      if (alreadyCoupling) return false;

      const targetTrack = STATION_TRACKS.find((t) => t.id === targetTrain.assignedTrackId);
      if (!targetTrack || targetTrack.isSiding) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner('A célvonatnak peronvágányon kell állnia a rácsatoláshoz.');
        }
        return false;
      }

      const effLen = targetTrack.passengerLength ?? targetTrack.usableLength;
      if (targetTrain.lengthMeters + 77 > effLen) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(
            `A(z) ${targetTrack.code}. vágány (${effLen} m) túl rövid a 3× FLIRT (232 m) szerelvényhez!`
          );
        }
        return false;
      }

      const reserve =
        sourceReserve &&
        sourceReserve.detachedFromTrainId &&
        sourceReserve.emuModel === 'FLIRT' &&
        sourceReserve.status === 'STABLED' &&
        sourceReserve.assignedTrackId
          ? sourceReserve
          : trainsRef.current.find(
              (t) =>
                Boolean(t.detachedFromTrainId) &&
                t.emuModel === 'FLIRT' &&
                t.status === 'STABLED' &&
                Boolean(t.assignedTrackId) &&
                (t.unitCount ?? 1) === 1
            );

      if (!reserve || !reserve.assignedTrackId) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(
            'Nincs szabad tárolt 1× FLIRT tartalék egység a rácsatoláshoz (Kerti 1/2).'
          );
        }
        return false;
      }

      const srcTrack = STATION_TRACKS.find((t) => t.id === reserve.assignedTrackId);
      if (!srcTrack) return false;

      const candidateSigIds = [srcTrack.westSignalId, srcTrack.eastSignalId].filter(
        (id): id is string => Boolean(id)
      );
      if (candidateSigIds.length === 0) return false;

      const { blockedEdgeIds, blockedNodeIds, lockedSwitchPositions } = getLockMaps(
        activeRoutesRef.current,
        trainsRef.current
      );
      blockedEdgeIds.delete(srcTrack.edgeId);
      blockedEdgeIds.delete(targetTrack.edgeId);

      const damagedSwitches = faultsRef.current.incidents
        .filter((i) => i.targetType === 'SWITCH')
        .map((i) => i.targetId);

      let chosenRoute: ComputedRoute | null = null;
      let chosenError: string | undefined;
      let bestScore: [number, number] | null = null;

      for (const sigId of candidateSigIds) {
        if (activeRoutesRef.current.some((r) => r.signalIdToClear === sigId)) continue;
        const res = findShuntRoute({
          fromSignalId: sigId,
          toTrackId: targetTrack.id,
          blockedEdgeIds,
          lockedSwitchPositions,
          blockedNodeIds,
          excludedTrackIds: new Set(exclusionsRef.current.tracks),
          excludedSwitchIds: new Set([
            ...exclusionsRef.current.switches,
            ...damagedSwitches,
          ]),
          excludedSignalIds: new Set(exclusionsRef.current.signals),
          faultyEdgeIds: new Set(faultsRef.current.axleCounterEdges),
        });
        if (res.route) {
          const legsCount = res.route.legs ? res.route.legs.length : 1;
          const edgesCount = res.route.edgeIds.length;
          if (
            !bestScore ||
            legsCount < bestScore[0] ||
            (legsCount === bestScore[0] && edgesCount < bestScore[1])
          ) {
            bestScore = [legsCount, edgesCount];
            chosenRoute = res.route;
          }
        } else if (!chosenError) {
          chosenError = res.error;
        }
      }

      if (!chosenRoute) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(
            chosenError ?? 'Nincs szabad tolatási vágányút a FLIRT rácsatoláshoz.'
          );
        }
        return false;
      }

      const leg1 = chosenRoute.legs?.[0];
      const leg1Reqs = leg1 ? leg1.switchReqs : chosenRoute.switchReqs;
      const leg1Edges = leg1 ? leg1.edgeIds : chosenRoute.edgeIds;
      const leg1Dir = leg1 ? leg1.direction : chosenRoute.direction;
      const pendingLegs = chosenRoute.legs?.slice(1) ?? [];

      notifyCrossingsForRoute(chosenRoute, activeRoutesRef.current);

      const nextSwitches = { ...switchPositionsRef.current };
      for (const req of leg1Reqs) {
        nextSwitches[req.switchId] = req.position;
      }
      switchPositionsRef.current = nextSwitches;
      setSwitchPositions(nextSwitches);

      const nextRoutes = [...activeRoutesRef.current, chosenRoute];
      activeRoutesRef.current = nextRoutes;
      setActiveRoutes(nextRoutes);

      const startProg =
        leg1Dir === reserve.travelDirection
          ? reserve.edgeProgress
          : Math.max(0.05, Math.min(0.95, 1 - reserve.edgeProgress));

      const nextTrains = trainsRef.current.map((tr) =>
        tr.id === reserve.id
          ? {
              ...tr,
              status: 'SHUNTING' as const,
              activeRouteId: chosenRoute!.id,
              assignedTrackId: null,
              currentEdgeId: srcTrack.edgeId,
              edgeProgress: startProg,
              travelDirection: leg1Dir,
              pathHistory: [{ edgeId: srcTrack.edgeId, dir: leg1Dir }],
              remainingEdgeIds: leg1Edges,
              shuntLegsPending: pendingLegs,
              shuntTargetTrackId: targetTrack.id,
              shuntPauseRemainingSec: 0,
              couplingTargetTrainId: targetTrain.id,
            }
          : tr
      );
      trainsRef.current = nextTrains;
      setTrains(nextTrains);
      setUiTrains(nextTrains);

      const msg = `FLIRT rácsatolás elindítva: ${reserve.number} (${srcTrack.code}) → ${targetTrain.number} (${targetTrack.code}. vágány).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'success', 'TRAFFIC');
      soundEngine.playRouteLocked();
      captureSnapshot(`FLIRT rácsatolás: ${targetTrain.number}`);
      return true;
    },
    [appendLog, captureSnapshot, getLockMaps, notifyCrossingsForRoute]
  );

  // Attempt to establish a route from signal -> target (track or portal)
  const attemptSetRoute = useCallback(
    (
      fromSignalId: string,
      toTargetId: string,
      opts?: {
        allowCallOn?: boolean;
        routeKind?: RouteKind;
        silentIfBlocked?: boolean;
        secCounter?: number;
      }
    ): boolean => {
      const fromSig = SIGNALS.find((s) => s.id === fromSignalId);
      if (!fromSig) return false;

      if (fromSig.unusedBranchSignal) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(
            `A(z) ${fromSig.label} jelző forgalom nélküli kiágazásra mutat, nem használható!`
          );
        }
        return false;
      }

      const allowCallOn = Boolean(opts?.allowCallOn);
      const effectiveMode: RouteKind = allowCallOn
        ? 'CALL_ON'
        : opts?.routeKind ??
          (fromSig.kind === 'SHUNT' ||
          (routeMode === 'SHUNT' && (fromSig.kind === 'EXIT' || fromSig.kind === 'ENTRY'))
            ? 'SHUNT'
            : 'TRAIN');

      // Shunt routing between station tracks / sidings or to throat dwarf shunt signals (EXIT or SHUNT starting signal)
      if (
        effectiveMode === 'SHUNT' &&
        (toTargetId.startsWith('T') || toTargetId.startsWith('SIG_')) &&
        fromSig.kind !== 'ENTRY'
      ) {
        return startShuntFromSignalToTrack(fromSignalId, toTargetId, {
          silentIfBlocked: opts?.silentIfBlocked,
        });
      }

      if (exclusionsRef.current.signals.includes(fromSignalId)) {
        const msg = `Jelzőkizárás aktív: a(z) ${fromSig.label} jelző ki van zárva!`;
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'warning', 'SECURITY');
        }
        return false;
      }

      if (faultsRef.current.signals.includes(fromSignalId) && !allowCallOn) {
        const msg = `Jelzőzavar (${fromSig.label}): normál vágányút nem állítható! Javítsd a zavart vagy adj hívójelzést.`;
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'warning', 'FAULT');
        }
        return false;
      }

      // Check if signal already has an active route starting from or passing through it (do NOT block if an entry route merely terminates at this EXIT signal!)
      if (
        activeRoutesRef.current.some(
          (rt) =>
            rt.signalIdToClear === fromSignalId ||
            (fromSig.kind === 'EXIT' &&
              rt.direction === fromSig.direction &&
              rt.nodeIds.includes(fromSig.nodeId) &&
              rt.nodeIds[rt.nodeIds.length - 1] !== fromSig.nodeId &&
              !rt.targetTrackId)
        )
      ) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(`A(z) ${fromSig.label} jelzőhöz már van beállított vágányút.`);
        }
        return false;
      }

      // If ENTRY or inbound BLOCK route onto a track (via track ID or destination EXIT signal), verify length + platform suitability
      const targetSigObj = SIGNALS.find((s) => s.id === toTargetId);
      const targetTrack =
        STATION_TRACKS.find((t) => t.id === toTargetId) ??
        (targetSigObj?.kind === 'EXIT' && targetSigObj.trackId
          ? STATION_TRACKS.find((t) => t.id === targetSigObj.trackId)
          : undefined);
      const isInboundTrainSig =
        fromSig.kind === 'ENTRY' ||
        (fromSig.kind === 'BLOCK' && fromSig.direction === 'WEST');
      let approachingTrainForVir: ActiveTrain | undefined;

      if (isInboundTrainSig && targetSigObj?.kind === 'BLOCK') {
        if (
          targetSigObj.direction !== fromSig.direction ||
          (fromSig.kind === 'BLOCK' &&
            fromSig.portalId &&
            targetSigObj.portalId &&
            fromSig.portalId !== targetSigObj.portalId)
        ) {
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(
              `Hibás céljelző: ${fromSig.label} és ${targetSigObj.label} nem kompatibilis vonalszakaszon áll!`
            );
          }
          return false;
        }
      }

      if (isInboundTrainSig && targetTrack) {
        if (targetTrack.isSiding && effectiveMode !== 'SHUNT') {
          const msg = `Mellékvágányra (${targetTrack.code}) közvetlen vonatvágányút nem állítható — fogadd fővágányra, majd állítsd át tolatással!`;
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(msg);
            appendLog(simElapsedRef.current, msg, 'warning', 'TRAFFIC');
          }
          return false;
        }
        if (exclusionsRef.current.tracks.includes(targetTrack.id)) {
          const msg = `Vágánykizárás aktív: a(z) ${targetTrack.code}. vágány le van zárva!`;
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(msg);
            appendLog(simElapsedRef.current, msg, 'warning', 'SECURITY');
          }
          return false;
        }

        const approachingTrain =
          trainsRef.current.find((t) => t.holdingAtSignalId === fromSignalId) ??
          [...trainsRef.current]
            .filter(
              (t) =>
                (t.status === 'APPROACHING' ||
                  (fromSig.kind === 'BLOCK' && t.status === 'ENTERING')) &&
                (fromSig.kind === 'ENTRY'
                  ? PORTALS.find((p) => p.id === t.originPortalId)?.entrySignalId ===
                    fromSignalId
                  : t.originPortalId === fromSig.portalId)
            )
            .sort((a, b) => a.approachTimeSec - b.approachTimeSec)[0];
        approachingTrainForVir = approachingTrain;

        if (approachingTrain) {
          const catenaryBroken = faultsRef.current.incidents.some(
            (inc) => inc.kind === 'CATENARY_BREAK' && inc.targetId === targetTrack.id
          );
          if (
            catenaryBroken &&
            approachingTrain.propulsion !== 'DIESEL' &&
            !allowCallOn &&
            effectiveMode !== 'SHUNT'
          ) {
            const msg = `Felsővezeték-szakadás (${targetTrack.code}. vágány · F.1. Áramszedőt le!): villamos vonat normál vágányúttal nem járhat be! Engedd be hívójelzéssel (leeresztett áramszedővel) / másik vágányra, majd zárd ki a vágányt!`;
            if (!opts?.silentIfBlocked) {
              soundEngine.playError();
              setStatusBanner(msg);
              appendLog(simElapsedRef.current, msg, 'error', 'FAULT');
            }
            return false;
          }
        }

        if (approachingTrain && effectiveMode !== 'SHUNT') {
          const effLen =
            approachingTrain.category !== 'TEHER' && targetTrack.passengerLength
              ? targetTrack.passengerLength
              : targetTrack.usableLength;
          if (approachingTrain.lengthMeters > effLen) {
            const msg = `Vágányhossz hiba: ${approachingTrain.number} (${approachingTrain.lengthMeters} m) nem fér el a(z) ${targetTrack.code}. vágányon (${effLen} m)!`;
            if (!opts?.silentIfBlocked) {
              soundEngine.playError();
              setStatusBanner(msg);
              appendLog(simElapsedRef.current, msg, 'error', 'TRAFFIC');
            }
            return false;
          }
          if (
            approachingTrain.category !== 'TEHER' &&
            !targetTrack.hasPlatform
          ) {
            const msg = `Figyelem: ${approachingTrain.number} személyszállító vonat nem fogadható peron nélküli vágányra (${targetTrack.code}. vágány)!`;
            if (!opts?.silentIfBlocked) {
              soundEngine.playError();
              setStatusBanner(msg);
              appendLog(simElapsedRef.current, msg, 'warning', 'TRAFFIC');
            }
            return false;
          }
        }
      }

      // If EXIT or outbound BLOCK route to a portal/block/destination signal, verify train & destination match
      const directTargetPortal = PORTALS.find((p) => p.id === toTargetId);
      const targetPortal =
        directTargetPortal ??
        (targetSigObj?.kind === 'BLOCK' &&
        targetSigObj.direction === fromSig.direction &&
        targetSigObj.portalId
          ? PORTALS.find((p) => p.id === targetSigObj.portalId)
          : targetSigObj?.kind === 'ENTRY' && targetSigObj.portalId
          ? (() => {
              const p = PORTALS.find((pt) => pt.id === targetSigObj.portalId);
              return p && p.directionOut === fromSig.direction ? p : undefined;
            })()
          : undefined);
      let effectiveFromSignalId = fromSignalId;
      let resolvedExitTrackId = fromSig.trackId;
      let mustPassNodeId: string | undefined;
      let departingTrainForVir: ActiveTrain | undefined;
      let allowedThroughTrackIds: Set<string> | undefined;
      let preferredThroughTrackId: string | undefined;
      let preferFreightThrough = false;

      // Through-route validation when routing directly from ENTRY / inbound BLOCK to a departure portal or outbound BLOCK signal
      if (
        isInboundTrainSig &&
        !targetTrack &&
        (targetPortal ||
          directTargetPortal ||
          (targetSigObj?.kind === 'ENTRY' && targetSigObj.portalId) ||
          targetSigObj?.kind === 'BLOCK')
      ) {
        const requestedPortal =
          targetPortal ??
          (targetSigObj?.portalId
            ? PORTALS.find((p) => p.id === targetSigObj.portalId)
            : undefined);

        if (requestedPortal && requestedPortal.directionOut !== fromSig.direction) {
          const validDirs =
            fromSig.direction === 'EAST'
              ? 'keleti (20-V, 5-V, 30-V-jobb, 30S-V)'
              : 'nyugati (30-K-bal, 45-K, 6-K)';
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(
              `Hibás irány: ${fromSig.label} jelzőről áthaladó vágányút csak ${validDirs} kimenetre állítható!`
            );
          }
          return false;
        }

        const approachingThrough =
          trainsRef.current.find((t) => t.holdingAtSignalId === fromSignalId) ??
          [...trainsRef.current]
            .filter(
              (t) =>
                (t.status === 'APPROACHING' ||
                  (fromSig.kind === 'BLOCK' && t.status === 'ENTERING')) &&
                (fromSig.kind === 'ENTRY'
                  ? PORTALS.find((p) => p.id === t.originPortalId)?.entrySignalId ===
                    fromSignalId
                  : t.originPortalId === fromSig.portalId)
            )
            .sort((a, b) => a.approachTimeSec - b.approachTimeSec)[0];

        if (approachingThrough) {
          if (!approachingThrough.isThrough && approachingThrough.dwellSec > 0) {
            const msg = `${approachingThrough.number} menetrend szerint megáll az állomáson — fogadd állomási vágányra (01–15)!`;
            if (!opts?.silentIfBlocked) {
              soundEngine.playError();
              setStatusBanner(msg);
              appendLog(simElapsedRef.current, msg, 'warning', 'TRAFFIC');
            }
            return false;
          }
          if (
            requestedPortal &&
            approachingThrough.destPortalId !== requestedPortal.id
          ) {
            const expectedPortal = PORTALS.find(
              (p) => p.id === approachingThrough.destPortalId
            );
            const msg = `Hibás áthaladási irány! ${approachingThrough.number} céliránya ${expectedPortal?.code}, nem ${requestedPortal.code}!`;
            if (!opts?.silentIfBlocked) {
              soundEngine.playError();
              setStatusBanner(msg);
              appendLog(simElapsedRef.current, msg, 'error', 'TRAFFIC');
            }
            return false;
          }
          preferredThroughTrackId = approachingThrough.preferredTrack;
          preferFreightThrough = approachingThrough.category === 'TEHER';
        }

        const validThroughTracks = STATION_TRACKS.filter((st) => {
          if (st.isSiding) return false;
          if (exclusionsRef.current.tracks.includes(st.id)) return false;
          if (approachingThrough) {
            const catenaryBroken = faultsRef.current.incidents.some(
              (inc) => inc.kind === 'CATENARY_BREAK' && inc.targetId === st.id
            );
            if (
              catenaryBroken &&
              approachingThrough.propulsion !== 'DIESEL' &&
              !allowCallOn
            ) {
              return false;
            }
            if (approachingThrough.category !== 'TEHER' && !st.hasPlatform) {
              return false;
            }
            const effLen =
              approachingThrough.category !== 'TEHER' && st.passengerLength
                ? st.passengerLength
                : st.usableLength;
            if (approachingThrough.lengthMeters > effLen) {
              return false;
            }
          }
          return true;
        });

        if (validThroughTracks.length === 0) {
          const msg = approachingThrough
            ? `Nincs szabad / megfelelő hosszúságú vágány ${approachingThrough.number} (${approachingThrough.lengthMeters} m) áthaladásához!`
            : 'Nincs szabad áthaladó fővágány az útvonalhoz!';
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner(msg);
            appendLog(simElapsedRef.current, msg, 'error', 'TRAFFIC');
          }
          return false;
        }
        allowedThroughTrackIds = new Set(validThroughTracks.map((t) => t.id));
      }

      if (fromSig.kind === 'BLOCK' && fromSig.direction === 'EAST' && targetPortal) {
        if (fromSig.portalId && fromSig.portalId !== targetPortal.id) {
          if (!opts?.silentIfBlocked) {
            const msg = `Hibás irány: a(z) ${fromSig.label} jelző nem a(z) ${targetPortal.code} vonalszakaszon áll!`;
            soundEngine.playError();
            setStatusBanner(msg);
          }
          return false;
        }
        const holdingTrain = trainsRef.current.find(
          (t) => t.holdingAtSignalId === fromSignalId
        );
        if (holdingTrain && holdingTrain.destPortalId !== targetPortal.id) {
          if (!opts?.silentIfBlocked) {
            const expectedPortal = PORTALS.find(
              (p) => p.id === holdingTrain.destPortalId
            );
            const msg = `Hibás kijárati irány! ${holdingTrain.number} céliránya ${expectedPortal?.code}, nem ${targetPortal.code}!`;
            soundEngine.playError();
            setStatusBanner(msg);
            appendLog(simElapsedRef.current, msg, 'error', 'TRAFFIC');
          }
          return false;
        }
      }

      if (fromSig.kind === 'EXIT' && targetPortal) {
        const candidateTrackIds =
          fromSig.groupTrackIds && fromSig.groupTrackIds.length > 0
            ? fromSig.groupTrackIds
            : fromSig.trackId
            ? [fromSig.trackId]
            : [];

        if (candidateTrackIds.length > 0) {
          const standingTrains = trainsRef.current.filter(
            (t) =>
              t.assignedTrackId &&
              candidateTrackIds.includes(t.assignedTrackId) &&
              (t.status === 'READY_TO_DEPART' ||
                t.status === 'AT_STATION' ||
                t.status === 'ENTERING')
          );

          let matchingTrain =
            standingTrains.find(
              (t) =>
                t.destPortalId === targetPortal.id &&
                t.status === 'READY_TO_DEPART'
            ) ??
            standingTrains.find(
              (t) =>
                t.destPortalId === targetPortal.id &&
                t.status === 'AT_STATION'
            ) ??
            standingTrains.find((t) => t.destPortalId === targetPortal.id) ??
            standingTrains[0];

          let entryRouteTrackId = matchingTrain?.assignedTrackId ?? undefined;

          // Also match an APPROACHING train that already has an active ENTRY route onto one of candidateTrackIds
          if (!matchingTrain) {
            const activeEntries = activeRoutesRef.current
              .filter(
                (rt) =>
                  rt.routeKind !== 'SHUNT' &&
                  rt.targetTrackId &&
                  candidateTrackIds.includes(rt.targetTrackId)
              )
              .map((rt) => {
                const t = [...trainsRef.current]
                  .filter(
                    (tr) =>
                      tr.status === 'APPROACHING' &&
                      PORTALS.find((p) => p.id === tr.originPortalId)
                        ?.entrySignalId === rt.signalIdToClear
                  )
                  .sort((a, b) => a.approachTimeSec - b.approachTimeSec)[0];
                return t ? { train: t, trackId: rt.targetTrackId! } : null;
              })
              .filter((x): x is { train: ActiveTrain; trackId: string } => Boolean(x));

            const entryMatch =
              activeEntries.find((x) => x.train.destPortalId === targetPortal.id) ??
              activeEntries[0];
            if (entryMatch) {
              matchingTrain = entryMatch.train;
              entryRouteTrackId = entryMatch.trackId;
            }
          }

          if (!matchingTrain) {
            const preLockTrack =
              !fromSig.groupTrackIds?.length && resolvedExitTrackId
                ? STATION_TRACKS.find((t) => t.id === resolvedExitTrackId)
                : undefined;

            if (preLockTrack && !preLockTrack.isSiding) {
              if (exclusionsRef.current.tracks.includes(preLockTrack.id)) {
                const msg = `Vágánykizárás aktív: a(z) ${preLockTrack.code}. vágány le van zárva!`;
                if (!opts?.silentIfBlocked) {
                  soundEngine.playError();
                  setStatusBanner(msg);
                  appendLog(simElapsedRef.current, msg, 'warning', 'SECURITY');
                }
                return false;
              }
            } else {
              if (!opts?.silentIfBlocked) {
                const trackDesc = fromSig.trackId
                  ? `${fromSig.trackId.replace('T', '')}. vágányon`
                  : `${fromSig.label} kijárati jelzőhöz tartozó vágányokon`;
                soundEngine.playError();
                setStatusBanner(`A(z) ${trackDesc} jelenleg nem áll induló vagy érkező vonat.`);
              }
              return false;
            }
          }

          if (matchingTrain && matchingTrain.destPortalId !== targetPortal.id) {
            if (!opts?.silentIfBlocked) {
              const expectedPortal = PORTALS.find(
                (p) => p.id === matchingTrain.destPortalId
              );
              const msg = `Hibás kijárati irány! ${matchingTrain.number} céliránya ${expectedPortal?.code}, nem ${targetPortal.code}!`;
              soundEngine.playError();
              setStatusBanner(msg);
              appendLog(simElapsedRef.current, msg, 'error', 'TRAFFIC');
            }
            return false;
          }

          if (
            matchingTrain &&
            (matchingTrain.status === 'AT_STATION' ||
              matchingTrain.status === 'READY_TO_DEPART')
          ) {
            departingTrainForVir = matchingTrain;
          }
          if (entryRouteTrackId) {
            resolvedExitTrackId = entryRouteTrackId;
          }
          const resolvedTrackObj = STATION_TRACKS.find(
            (t) => t.id === resolvedExitTrackId
          );
          if (resolvedTrackObj) {
            const trackExitSigId =
              fromSig.direction === 'WEST'
                ? resolvedTrackObj.westSignalId
                : resolvedTrackObj.eastSignalId;
            if (trackExitSigId && trackExitSigId !== fromSignalId) {
              effectiveFromSignalId = trackExitSigId;
              mustPassNodeId = fromSig.nodeId;
            }
          }
        }
      }

      const { blockedEdgeIds, blockedNodeIds, lockedSwitchPositions } = getLockMaps(
        activeRoutesRef.current,
        trainsRef.current
      );

      if (fromSig.kind === 'EXIT' && resolvedExitTrackId) {
        const st = STATION_TRACKS.find((t) => t.id === resolvedExitTrackId);
        if (st) blockedEdgeIds.delete(st.edgeId);
      }

      const damagedSwitches = faultsRef.current.incidents
        .filter((i) => i.targetType === 'SWITCH')
        .map((i) => i.targetId);

      const { route, error } = findRoute({
        fromSignalId: effectiveFromSignalId,
        toTargetId,
        blockedEdgeIds,
        blockedNodeIds,
        lockedSwitchPositions,
        mustPassNodeId,
        routeKind: effectiveMode,
        allowCallOn,
        excludedTrackIds: new Set(exclusionsRef.current.tracks),
        excludedSwitchIds: new Set([
          ...exclusionsRef.current.switches,
          ...damagedSwitches,
        ]),
        excludedSignalIds: new Set(exclusionsRef.current.signals),
        faultyEdgeIds: new Set(faultsRef.current.axleCounterEdges),
        faultySignalIds: new Set(faultsRef.current.signals),
        allowedThroughTrackIds,
        preferredThroughTrackId,
        preferFreightTracks: preferFreightThrough,
      });

      if (!route) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(error ?? 'Vágányút nem állítható be.');
          appendLog(
            simElapsedRef.current,
            error ?? 'Vágányút beállítása sikertelen.',
            'warning',
            'TRAFFIC'
          );
        }
        return false;
      }

      if (opts?.secCounter !== undefined) {
        route.securityCounter = opts.secCounter;
      }

      notifyCrossingsForRoute(route, activeRoutesRef.current);

      const nextSwitches = { ...switchPositionsRef.current };
      for (const req of route.switchReqs) {
        nextSwitches[req.switchId] = req.position;
      }
      switchPositionsRef.current = nextSwitches;
      setSwitchPositions(nextSwitches);

      const nextRoutes = [...activeRoutesRef.current, route];
      activeRoutesRef.current = nextRoutes;
      setActiveRoutes(nextRoutes);
      setSelectedStartSignalId(null);

      const destLabel = route.targetTrackId
        ? `${STATION_TRACKS.find((t) => t.id === route.targetTrackId)?.code}. vágány`
        : route.targetBlockSignalId
        ? `${
            SIGNALS.find((s) => s.id === route.targetBlockSignalId)?.label ??
            route.targetBlockSignalId.replace('SIG_', '')
          } jelző`
        : PORTALS.find((p) => p.id === route.targetPortalId)?.code ?? toTargetId;

      if (targetTrack && approachingTrainForVir && approachingTrainForVir.category !== 'TEHER') {
        setVirAnnouncement(
          `VÍR: Tájékoztatjuk kedves Utasainkat, hogy a(z) ${approachingTrainForVir.number} (${approachingTrainForVir.name}) vonat a(z) ${targetTrack.code}. vágányra érkezik.`
        );
      } else if (directTargetPortal && departingTrainForVir && departingTrainForVir.category !== 'TEHER') {
        setVirAnnouncement(
          `VÍR: A(z) ${departingTrainForVir.number} (${departingTrainForVir.name}) vonat hamarosan indul ${directTargetPortal.code} irányába.`
        );
      }

      const prefix = allowCallOn
        ? 'Hívójelzés kiadva'
        : isInboundTrainSig && !route.targetTrackId && route.targetPortalId
        ? 'Áthaladó vágányút lezárva'
        : 'Vágányút lezárva';
      const msg = `${prefix}: ${fromSig.label} → ${destLabel}.`;
      setStatusBanner(msg);
      appendLog(
        simElapsedRef.current,
        msg,
        allowCallOn ? 'warning' : 'success',
        allowCallOn ? 'SECURITY' : 'TRAFFIC',
        opts?.secCounter
      );
      soundEngine.playRouteLocked();
      captureSnapshot(msg);
      recordAchievementEvent((s) => ({
        ...s,
        routesLocked: s.routesLocked + 1,
        callOnUsed: s.callOnUsed + (allowCallOn ? 1 : 0),
      }));
      return true;
    },
    [
      appendLog,
      captureSnapshot,
      getLockMaps,
      notifyCrossingsForRoute,
      recordAchievementEvent,
      routeMode,
      startShuntFromSignalToTrack,
    ]
  );

  // Store route for automatic execution once conflict clears
  const handleStoreRoute = useCallback(
    (fromSignalId: string, toTargetId: string, kind: 'TRAIN' | 'SHUNT') => {
      const fromSig = SIGNALS.find((s) => s.id === fromSignalId);
      if (!fromSig) return;
      const targetLbl = toTargetId.startsWith('T')
        ? `${STATION_TRACKS.find((t) => t.id === toTargetId)?.code ?? toTargetId}. vág.`
        : toTargetId.startsWith('SIG_')
        ? `${SIGNALS.find((s) => s.id === toTargetId)?.label ?? toTargetId.replace('SIG_', '')} jelző`
        : PORTALS.find((p) => p.id === toTargetId)?.code ?? toTargetId;
      const label = `${kind === 'SHUNT' ? 'TOL ' : ''}${fromSig.label} → ${targetLbl}`;

      // Try setting immediately first; if already clear, lock right away
      const lockedNow = attemptSetRoute(fromSignalId, toTargetId, {
        routeKind: kind,
        silentIfBlocked: true,
      });
      if (lockedNow) return;

      setStoredRoutes((prev) => {
        const filtered = prev.filter(
          (sr) => !(sr.fromSignalId === fromSignalId && sr.toTargetId === toTargetId)
        );
        return [
          ...filtered,
          {
            id: `STR_${fromSignalId}_${toTargetId}_${Date.now()}`,
            fromSignalId,
            toTargetId,
            routeKind: kind,
            createdAtSec: simElapsedRef.current,
            label,
          },
        ];
      });
      soundEngine.playRelayClick();
      const msg = `Vágányút tárolva: ${label} (automatikusan lezáródik, amint felszabadul).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'info', 'TRAFFIC');
    },
    [appendLog, attemptSetRoute]
  );

  const handleCancelStoredRoute = useCallback((storedId: string) => {
    soundEngine.playRelayClick();
    setStoredRoutes((prev) => prev.filter((sr) => sr.id !== storedId));
    setStatusBanner('Tárolt vágányút törölve.');
  }, []);

  // Call-on aspect (Hívójelzés) with Security Counter modal
  const handleTriggerCallOn = useCallback(
    (fromSignalId: string, toTargetId: string) => {
      const sig = SIGNALS.find((s) => s.id === fromSignalId);
      if (!sig) return;
      const targetLbl = toTargetId.startsWith('T')
        ? `${STATION_TRACKS.find((t) => t.id === toTargetId)?.code}. vágány`
        : PORTALS.find((p) => p.id === toTargetId)?.code ?? toTargetId;

      requestSecurityAction({
        title: 'Hívójelzés (H) engedélyezése',
        targetLabel: `${sig.label} → ${targetLbl}`,
        description:
          'A hívójelzés megkerüli a vágányút-ellenőrzés tengelyszámláló- és jelzőzavar-tiltását, és legfeljebb 30 km/h sebességgel történő áthaladást engedélyez.',
        consequence:
          'A művelet biztonsági számlálóval naplózásra kerül. Győződj meg róla, hogy a célvágány szabad és a váltók helyes állásúak!',
        confirmLabel: 'Hívójelzés kiadása',
        tone: 'warning',
        onConfirm: () => {
          attemptSetRoute(fromSignalId, toTargetId, {
            allowCallOn: true,
            routeKind: 'CALL_ON',
            secCounter: securityCounterRef.current,
          });
        },
      });
    },
    [attemptSetRoute, requestSecurityAction]
  );

  // Cancel or Emergency Release (Számlált kényszeroldás)
  const handleCancelRoute = useCallback(
    (routeId: string) => {
      const rt = activeRoutesRef.current.find((r) => r.id === routeId);
      if (!rt) return;

      if (rt.emergencyReleaseEndsAt !== undefined) {
        soundEngine.playRelayClick();
        setStatusBanner(
          `Kényszeroldás folyamatban (${Math.max(
            0,
            Math.ceil(rt.emergencyReleaseEndsAt - simElapsedRef.current)
          )} mp van hátra).`
        );
        return;
      }

      const trainMovingOnRoute = trainsRef.current.some(
        (t) => t.activeRouteId === routeId
      );
      const fromSig = SIGNALS.find((s) => s.id === rt.signalIdToClear);
      const trainApproachingAtSig =
        trainsRef.current.some((t) => t.holdingAtSignalId === rt.signalIdToClear) ||
        (fromSig?.kind === 'ENTRY' &&
          trainsRef.current.some(
            (t) =>
              t.status === 'APPROACHING' &&
              PORTALS.find((p) => p.id === t.originPortalId)?.entrySignalId ===
                fromSig.id
          ));

      if (!trainMovingOnRoute && !trainApproachingAtSig) {
        soundEngine.playRelayClick();
        setActiveRoutes((prev) => prev.filter((r) => r.id !== routeId));
        setStatusBanner('Vágányút normál feloldással törölve.');
        appendLog(
          simElapsedRef.current,
          `Vágányút normál feloldása (${fromSig?.label ?? rt.fromId}).`,
          'info',
          'TRAFFIC'
        );
        return;
      }

      const destLbl = rt.targetTrackId
        ? `${STATION_TRACKS.find((t) => t.id === rt.targetTrackId)?.code}. vágány`
        : rt.targetBlockSignalId
        ? `${
            SIGNALS.find((s) => s.id === rt.targetBlockSignalId)?.label ??
            rt.targetBlockSignalId.replace('SIG_', '')
          } jelző`
        : PORTALS.find((p) => p.id === rt.targetPortalId)?.code ?? rt.toId;

      requestSecurityAction({
        title: 'Számlált kényszeroldás',
        targetLabel: `${fromSig?.label ?? rt.fromId} → ${destLbl}`,
        description: trainMovingOnRoute
          ? 'A vágányúton jelenleg vonat közlekedik! A kényszeroldás azonnal Megállj! állásba ejti a jelzőt, és a váltókat 12 mp biztonsági időzítésig zárva tartja.'
          : 'A bejárati jelző előtt közeledő vonat várakozik! A kényszeroldás azonnal Megállj! jelzést ad, majd 12 mp késleltetés után oldja fel a váltózárat.',
        consequence:
          'Biztonságkritikus művelet: a számláló növekszik és a várakozási idő alatt a váltók nem állíthatók át.',
        confirmLabel: 'Kényszeroldás indítása',
        tone: 'danger',
        onConfirm: () => {
          const releaseAt = simElapsedRef.current + 12;
          const cnt = securityCounterRef.current;
          setActiveRoutes((prev) =>
            prev.map((r) =>
              r.id === routeId
                ? { ...r, emergencyReleaseEndsAt: releaseAt, securityCounter: cnt }
                : r
            )
          );
          soundEngine.playFaultAlarm();
          const msg = `Kényszeroldás elindítva (${fromSig?.label ?? rt.fromId} → ${destLbl}), feloldás 12 mp múlva.`;
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'warning', 'SECURITY', cnt);
          captureSnapshot(`Kényszeroldás #${cnt}`);
        },
      });
    },
    [appendLog, captureSnapshot, requestSecurityAction]
  );

  const handleSelectSignal = useCallback(
    (sig: SignalDef) => {
      if (sig.unusedBranchSignal) {
        soundEngine.playError();
        setStatusBanner(
          `A(z) ${sig.label} jelző forgalom nélküli kiágazásra mutat, fővágányi közlekedésre nem használható!`
        );
        return;
      }

      // If we already have a start signal selected, try completing the route to the clicked signal/track
      if (selectedStartSignalId && selectedStartSignalId !== sig.id) {
        const startSig = SIGNALS.find((s) => s.id === selectedStartSignalId);
        if (startSig) {
          const isInboundStart =
            startSig.kind === 'ENTRY' ||
            (startSig.kind === 'BLOCK' && startSig.direction === 'WEST');
          if (
            (routeMode === 'SHUNT' || startSig.kind === 'SHUNT') &&
            (startSig.kind === 'SHUNT' || startSig.kind === 'EXIT')
          ) {
            if (sig.trackId) {
              attemptSetRoute(selectedStartSignalId, sig.trackId);
              return;
            }
            if (sig.kind === 'SHUNT' && sig.governedEdgeId) {
              attemptSetRoute(selectedStartSignalId, sig.id, { routeKind: 'SHUNT' });
              return;
            }
          }
          if (
            isInboundStart &&
            sig.trackId &&
            sig.kind === 'EXIT' &&
            sig.direction === startSig.direction
          ) {
            attemptSetRoute(selectedStartSignalId, sig.id);
            return;
          }
          if (
            sig.kind === 'BLOCK' &&
            !sig.unusedBranchSignal &&
            sig.direction === startSig.direction &&
            (startSig.kind === 'ENTRY' ||
              startSig.kind === 'EXIT' ||
              startSig.kind === 'BLOCK')
          ) {
            attemptSetRoute(selectedStartSignalId, sig.id, { routeKind: 'TRAIN' });
            return;
          }
          if (
            (startSig.kind === 'EXIT' ||
              startSig.kind === 'ENTRY' ||
              startSig.kind === 'BLOCK') &&
            sig.kind === 'ENTRY' &&
            sig.portalId
          ) {
            const destPortal = PORTALS.find((p) => p.id === sig.portalId);
            if (
              destPortal &&
              destPortal.directionOut === startSig.direction &&
              (!startSig.portalId || startSig.portalId !== destPortal.id)
            ) {
              attemptSetRoute(selectedStartSignalId, destPortal.id, { routeKind: 'TRAIN' });
              return;
            }
          }
        }
      }

      soundEngine.playRelayClick();
      if (sig.kind === 'SHUNT' && routeMode !== 'SHUNT') {
        setRouteMode('SHUNT');
      }
      setSelectedStartSignalId(sig.id);
      setSelectedSwitchId(null);
      setSelectedCrossingId(null);
      setSelectedTrackId(sig.trackId ?? null);

      if (sig.isMastShuntSignal) {
        setStatusBanner(
          `Biztosított árbócos tolatásjelző (6K): ${sig.label} — Válassz célvágányt vagy váltókörzeti tolatásjelzőt!`
        );
      } else if (sig.kind === 'SHUNT') {
        setStatusBanner(
          `Törpe tolatásjelző: ${sig.label} — Válassz szabad célvágányt vagy tolatásjelzőt!`
        );
      } else if (routeMode === 'SHUNT' && (sig.kind === 'ENTRY' || sig.kind === 'EXIT')) {
        setStatusBanner(
          `Tolatási kezdőjelző (F.1.): ${sig.label} — Kattints egy szabad célvágányra, mellékvágányra vagy tolatásjelzőre!`
        );
      } else if (sig.kind === 'ENTRY') {
        setStatusBanner(
          `Kezdőpont: ${sig.label} (${sig.lineLabel}) — Válassz célvágányt (01–15), kijárati főjelzőt vagy áthaladáshoz kimeneti vonalat!`
        );
      } else if (sig.kind === 'BLOCK') {
        setStatusBanner(
          sig.direction === 'WEST'
            ? `Kezdőpont: ${sig.label} (${sig.lineLabel ?? 'bevezető főjelző'}) — Válassz célvágányt (01–15), kijárati főjelzőt vagy közelebbi főjelzőt!`
            : `Kezdőpont: ${sig.label} (${sig.lineLabel ?? 'kivezető főjelző'}) — Válassz kijárati célt vagy következő térközjelzőt!`
        );
      } else {
        const exitDesc = sig.trackId
          ? `${sig.trackId.replace('T', '')}. vágány`
          : sig.lineLabel ?? 'csoportkijárat';
        setStatusBanner(
          `Kezdőpont: ${sig.label} (${exitDesc}) — Válassz kijárati célt (vonalat / céljelzőt)!`
        );
      }
    },
    [attemptSetRoute, routeMode, selectedStartSignalId]
  );

  const handleQuickShuntTrain = useCallback(
    (
      train: ActiveTrain,
      toTrackId: string,
      opts?: { silentIfBlocked?: boolean }
    ): boolean => {
      const targetTrack = STATION_TRACKS.find((t) => t.id === toTrackId);
      if (!targetTrack) return false;

      if (!train.assignedTrackId) {
        if (
          train.status !== 'SHUNTING' ||
          train.activeRouteId ||
          (!train.holdingAtSignalId && !train.currentEdgeId)
        ) {
          return false;
        }
        const candidateSigIds = Array.from(
          new Set(
            [
              train.holdingAtSignalId,
              ...SIGNALS.filter(
                (s) => s.kind === 'SHUNT' && s.governedEdgeId === train.currentEdgeId
              ).map((s) => s.id),
            ].filter((id): id is string => Boolean(id))
          )
        );
        if (candidateSigIds.length === 0) {
          if (!opts?.silentIfBlocked) {
            soundEngine.playError();
            setStatusBanner('A várakozó szerelvényhez nem található tolatásjelző.');
          }
          return false;
        }

        const { blockedEdgeIds, blockedNodeIds, lockedSwitchPositions } = getLockMaps(
          activeRoutesRef.current,
          trainsRef.current
        );
        if (train.currentEdgeId) {
          blockedEdgeIds.delete(train.currentEdgeId);
        }
        if (toTrackId === 'TK1' || toTrackId === 'TK2') {
          const occ = getKertiOccupancy(toTrackId, trainsRef.current);
          if (occ.totalCount <= 1) {
            blockedEdgeIds.delete(targetTrack.edgeId);
          }
        }

        const damagedSwitches = faultsRef.current.incidents
          .filter((i) => i.targetType === 'SWITCH')
          .map((i) => i.targetId);

        let chosenSigId: string | null = null;
        let bestScore: [number, number] | null = null;
        for (const sigId of candidateSigIds) {
          const res = findShuntRoute({
            fromSignalId: sigId,
            toTrackId,
            startEdgeId: train.currentEdgeId ?? undefined,
            blockedEdgeIds,
            lockedSwitchPositions,
            blockedNodeIds,
            excludedTrackIds: new Set(exclusionsRef.current.tracks),
            excludedSwitchIds: new Set([
              ...exclusionsRef.current.switches,
              ...damagedSwitches,
            ]),
            excludedSignalIds: new Set(exclusionsRef.current.signals),
            faultyEdgeIds: new Set(faultsRef.current.axleCounterEdges),
            faultySignalIds: new Set(faultsRef.current.signals),
          });
          if (res.route) {
            const legsCount = res.route.legs?.length ?? 1;
            const edgesCount = res.route.edgeIds.length;
            if (
              !bestScore ||
              legsCount < bestScore[0] ||
              (legsCount === bestScore[0] && edgesCount < bestScore[1])
            ) {
              bestScore = [legsCount, edgesCount];
              chosenSigId = sigId;
            }
          }
        }

        return startShuntFromSignalToTrack(chosenSigId ?? candidateSigIds[0], toTrackId, opts);
      }

      const st = STATION_TRACKS.find((t) => t.id === train.assignedTrackId);
      if (!st) return false;

      const candidateSigIds = [st.westSignalId, st.eastSignalId].filter(
        (id): id is string => Boolean(id)
      );
      if (candidateSigIds.length === 0) {
        if (!opts?.silentIfBlocked) {
          soundEngine.playError();
          setStatusBanner(`A(z) ${st.code}. vágányról nincs tolatási kijárati jelző!`);
        }
        return false;
      }

      // Check both ends (e.g. T26 / TKUT only reachable via east throat, T07 via west throat)
      const { blockedEdgeIds, blockedNodeIds, lockedSwitchPositions } = getLockMaps(
        activeRoutesRef.current,
        trainsRef.current
      );
      blockedEdgeIds.delete(st.edgeId);
      if (toTrackId === 'TK1' || toTrackId === 'TK2') {
        const occ = getKertiOccupancy(toTrackId, trainsRef.current);
        if (occ.totalCount <= 1) {
          blockedEdgeIds.delete(targetTrack.edgeId);
        }
      }

      let chosenSigId: string | null = null;
      let bestScore: [number, number] | null = null;
      for (const sigId of candidateSigIds) {
        const res = findShuntRoute({
          fromSignalId: sigId,
          toTrackId,
          blockedEdgeIds,
          lockedSwitchPositions,
          blockedNodeIds,
          excludedTrackIds: new Set(exclusionsRef.current.tracks),
          excludedSwitchIds: new Set(exclusionsRef.current.switches),
          excludedSignalIds: new Set(exclusionsRef.current.signals),
          faultyEdgeIds: new Set(faultsRef.current.axleCounterEdges),
          faultySignalIds: new Set(faultsRef.current.signals),
        });
        if (res.route) {
          const legsCount = res.route.legs?.length ?? 1;
          const edgesCount = res.route.edgeIds.length;
          if (
            !bestScore ||
            legsCount < bestScore[0] ||
            (legsCount === bestScore[0] && edgesCount < bestScore[1])
          ) {
            bestScore = [legsCount, edgesCount];
            chosenSigId = sigId;
          }
        }
      }

      return startShuntFromSignalToTrack(chosenSigId ?? candidateSigIds[0], toTrackId, opts);
    },
    [getLockMaps, startShuntFromSignalToTrack]
  );

  const handleSelectTrack = useCallback(
    (trackId: string) => {
      if (selectedStartSignalId) {
        const startSig = SIGNALS.find((s) => s.id === selectedStartSignalId);
        if (
          startSig &&
          (startSig.kind === 'ENTRY' ||
            startSig.kind === 'SHUNT' ||
            (startSig.kind === 'BLOCK' && startSig.direction === 'WEST') ||
            (routeMode === 'SHUNT' && startSig.kind === 'EXIT'))
        ) {
          attemptSetRoute(selectedStartSignalId, trackId);
          return;
        }
      }

      const trainHere = trainsRef.current.find(
        (t) =>
          t.assignedTrackId === trackId &&
          (t.status === 'AT_STATION' ||
            t.status === 'READY_TO_DEPART' ||
            t.status === 'STABLED')
      );

      // In SHUNT mode, clicking an occupied track then clicking an eligible target track shunts directly
      const targetCanTakeAnother =
        !trainHere ||
        ((trackId === 'TK1' || trackId === 'TK2') &&
          getKertiOccupancy(trackId, trainsRef.current).totalCount < 2);
      if (routeMode === 'SHUNT' && targetCanTakeAnother && selectedTrackId && selectedTrackId !== trackId) {
        const standingOnPrev = trainsRef.current.find(
          (t) =>
            t.assignedTrackId === selectedTrackId &&
            (t.status === 'AT_STATION' ||
              t.status === 'READY_TO_DEPART' ||
              t.status === 'STABLED')
        );
        if (standingOnPrev) {
          handleQuickShuntTrain(standingOnPrev, trackId);
          return;
        }
      }

      soundEngine.playRelayClick();
      setSelectedTrackId(trackId);
      setSelectedSwitchId(null);
      setSelectedCrossingId(null);

      if (trainHere) {
        setSelectedTrainId(trainHere.id);
        setDesktopRailTab((prev) => (prev === 'TIMETABLE' ? 'INSPECTOR' : prev));
        if (routeMode === 'SHUNT') {
          const st = STATION_TRACKS.find((t) => t.id === trackId);
          setStatusBanner(
            `Tolatás: ${trainHere.number} (${st?.code ?? trackId}) — kattints egy szabad célvágányra vagy válassz a kezelőben!`
          );
        }
      }
    },
    [attemptSetRoute, handleQuickShuntTrain, routeMode, selectedStartSignalId, selectedTrackId]
  );

  const handleSelectPortal = useCallback(
    (portalId: string) => {
      if (selectedStartSignalId) {
        const startSig = SIGNALS.find((s) => s.id === selectedStartSignalId);
        const targetPortal = PORTALS.find((p) => p.id === portalId);
        if (
          startSig &&
          (startSig.kind === 'EXIT' ||
            (startSig.kind === 'BLOCK' && startSig.direction === 'EAST') ||
            ((startSig.kind === 'ENTRY' ||
              (startSig.kind === 'BLOCK' && startSig.direction === 'WEST')) &&
              targetPortal?.directionOut === startSig.direction))
        ) {
          attemptSetRoute(selectedStartSignalId, portalId, { routeKind: 'TRAIN' });
          return;
        }
      }
      const portal = PORTALS.find((p) => p.id === portalId);
      if (portal) {
        const sig = SIGNALS.find((s) => s.id === portal.entrySignalId);
        if (sig) handleSelectSignal(sig);
      }
    },
    [attemptSetRoute, handleSelectSignal, selectedStartSignalId]
  );

  const handleToggleSwitch = useCallback(
    (switchId: string) => {
      const sw = SWITCHES.find((s) => s.id === switchId);
      if (sw?.isDerailer && routeMode !== 'SHUNT') {
        soundEngine.playError();
        setStatusBanner(
          `A(z) ${sw.label} kisiklasztó saru csak Tolatás módban kapcsolható!`
        );
        return;
      }

      const damagedSw = faultsRef.current.incidents.find(
        (i) => i.targetType === 'SWITCH' && i.targetId === switchId
      );
      if (damagedSw) {
        soundEngine.playError();
        setStatusBanner(
          `A(z) ${switchId}. váltó mechanikailag sérült — zárd ki és hívd a szakszolgálatot!`
        );
        return;
      }
      if (exclusionsRef.current.switches.includes(switchId)) {
        soundEngine.playError();
        setStatusBanner(
          sw?.isDerailer
            ? `A(z) ${sw.label} kisiklasztó saru kizárás alatt áll!`
            : `A(z) ${switchId}. váltó szoftveres kizárás alatt áll!`
        );
        return;
      }
      const locked = activeRoutesRef.current.some((rt) =>
        rt.switchReqs.some((req) => req.switchId === switchId)
      );
      if (locked) {
        soundEngine.playError();
        setStatusBanner(
          sw?.isDerailer
            ? `A(z) ${sw.label} kisiklasztó saru tolatási vágányútban le van zárva!`
            : `A(z) ${switchId}. váltó vágányútban le van zárva!`
        );
        return;
      }
      if (
        sw?.isDerailer &&
        trainsRef.current.some(
          (t) =>
            t.status === 'SHUNTING' &&
            (t.currentEdgeId === 'E_T6K' || t.remainingEdgeIds.includes('E_T6K'))
        )
      ) {
        soundEngine.playError();
        setStatusBanner(
          `A 6-K csonkán tolatási mozgás van folyamatban — a(z) ${sw.label} saru nem állítható!`
        );
        return;
      }

      soundEngine.playRelayClick();
      const prevPos = switchPositionsRef.current[switchId] ?? 'N';
      const nextPos: 'N' | 'R' = prevPos === 'N' ? 'R' : 'N';
      setSwitchPositions((prev) => ({
        ...prev,
        [switchId]: nextPos,
      }));
      if (sw?.isDerailer) {
        const msg =
          nextPos === 'R'
            ? `${sw.label} kisiklasztó saru lehajtva — a 6-K csonkavágány átjárható.`
            : `${sw.label} kisiklasztó saru vágányra téve (védőállás).`;
        setStatusBanner(msg);
        appendLog(simElapsedRef.current, msg, 'info', 'SECURITY');
      }
    },
    [appendLog, routeMode]
  );

  const handleSelectSwitch = useCallback(
    (switchId: string) => {
      const sw = SWITCHES.find((s) => s.id === switchId);
      setSelectedSwitchId(switchId);
      setSelectedStartSignalId(null);
      setSelectedTrackId(null);
      setSelectedCrossingId(null);
      if (sw?.isDerailer) {
        if (routeMode === 'SHUNT') {
          handleToggleSwitch(switchId);
        } else {
          soundEngine.playRelayClick();
          const pos = switchPositionsRef.current[switchId] ?? 'N';
          setStatusBanner(
            `${sw.label} kisiklasztó saru (${pos === 'N' ? 'védőállás / felrakva' : 'lehajtva'}) — kapcsolásához válts Tolatás módra!`
          );
        }
        return;
      }
      soundEngine.playRelayClick();
      setDesktopRailTab((prev) => (prev === 'TIMETABLE' ? 'INSPECTOR' : prev));
    },
    [handleToggleSwitch, routeMode]
  );

  const handleSelectCrossing = useCallback((crossingId: string) => {
    soundEngine.playRelayClick();
    setSelectedCrossingId(crossingId);
    setSelectedStartSignalId(null);
    setSelectedTrackId(null);
    setSelectedSwitchId(null);
    setDesktopRailTab((prev) => (prev === 'TIMETABLE' ? 'INSPECTOR' : prev));
  }, []);

  const handleQuickRouteEntry = useCallback(
    (train: ActiveTrain, trackId: string) => {
      const portal = PORTALS.find((p) => p.id === train.originPortalId);
      const sigId = train.holdingAtSignalId ?? portal?.entrySignalId;
      if (!sigId) return;
      attemptSetRoute(sigId, trackId, { routeKind: 'TRAIN' });
    },
    [attemptSetRoute]
  );

  const handleQuickRouteThrough = useCallback(
    (train: ActiveTrain) => {
      const portal = PORTALS.find((p) => p.id === train.originPortalId);
      const sigId = train.holdingAtSignalId ?? portal?.entrySignalId;
      if (!sigId) return;
      attemptSetRoute(sigId, train.destPortalId, { routeKind: 'TRAIN' });
    },
    [attemptSetRoute]
  );

  const handleQuickRouteExit = useCallback(
    (train: ActiveTrain, portalId: string) => {
      if (!train.assignedTrackId) return;
      const st = STATION_TRACKS.find((t) => t.id === train.assignedTrackId);
      const portal = PORTALS.find((p) => p.id === portalId);
      if (!st || !portal) return;

      const exitSignalId =
        portal.directionOut === 'WEST' ? st.westSignalId : st.eastSignalId;
      if (!exitSignalId) {
        soundEngine.playError();
        setStatusBanner(
          `A(z) ${st.code}. vágányról nincs kijárati jelző ebbe az irányba!`
        );
        return;
      }
      attemptSetRoute(exitSignalId, portalId, { routeKind: 'TRAIN' });
    },
    [attemptSetRoute]
  );

  const handleStartShuntFromTrack = useCallback(
    (trackId: string, side: 'WEST' | 'EAST') => {
      const st = STATION_TRACKS.find((t) => t.id === trackId);
      if (!st) return;
      const sigId =
        (side === 'WEST' ? st.westSignalId : st.eastSignalId) ??
        st.westSignalId ??
        st.eastSignalId;
      if (!sigId) return;
      setRouteMode('SHUNT');
      setSelectedStartSignalId(sigId);
      setSelectedTrackId(null);
      setStatusBanner(
        `Tolatás mód: válaszd ki a célvágányt a(z) ${sigId.replace('SIG_', '')} jelzőtől!`
      );
      soundEngine.playRelayClick();
    },
    []
  );

  // Exclusions ("Gombkupak" / Vágányzár) + Specialist Crew Incident transitions
  const handleToggleTrackExclusion = useCallback(
    (trackId: string) => {
      const st = STATION_TRACKS.find((t) => t.id === trackId);
      const isAlready = exclusionsRef.current.tracks.includes(trackId);
      const activeInc = faultsRef.current.incidents.find(
        (i) => i.targetType === 'TRACK' && i.targetId === trackId
      );

      if (!isAlready) {
        const busy = trainsRef.current.some(
          (t) =>
            t.assignedTrackId === trackId &&
            (t.status === 'AT_STATION' ||
              t.status === 'READY_TO_DEPART' ||
              t.status === 'ENTERING' ||
              t.status === 'SHUNTING')
        );
        if (busy) {
          soundEngine.playError();
          setStatusBanner(
            `A(z) ${st?.code ?? trackId}. vágányon jelenleg vonat tartózkodik, nem zárható ki!`
          );
          return;
        }
      } else if (activeInc && activeInc.phase === 'REPAIRING') {
        soundEngine.playError();
        setStatusBanner(
          `A szakszolgálat jelenleg javítja a(z) ${st?.code ?? trackId}. vágányt (${Math.ceil(activeInc.repairRemainingSec)} mp) — a munka végéig nem nyitható meg!`
        );
        return;
      }

      soundEngine.playRelayClick();
      setExclusions((prev) => ({
        ...prev,
        tracks: isAlready
          ? prev.tracks.filter((id) => id !== trackId)
          : [...prev.tracks, trackId],
      }));

      if (!isAlready && activeInc?.phase === 'WAITING_EXCLUSION') {
        setFaults((prev) => ({
          ...prev,
          incidents: prev.incidents.map((inc) =>
            inc.id === activeInc.id ? { ...inc, phase: 'REPAIRING' as const } : inc
          ),
        }));
        const msg = `Vágánykizárás megtörtént (${st?.code ?? trackId}. vág.) — a szakszolgálat megkezdte a javítást!`;
        setStatusBanner(msg);
        appendLog(simElapsedRef.current, msg, 'info', 'FAULT');
        captureSnapshot(msg);
        return;
      }

      if (isAlready && activeInc?.phase === 'REPAIRED') {
        setFaults((prev) => ({
          ...prev,
          incidents: prev.incidents.filter((inc) => inc.id !== activeInc.id),
        }));
        setFaultBonusScore((s) => s + 60);
        soundEngine.playRouteLocked();
        const msg = `${st?.code ?? trackId}. vágány újra megnyitva — szakszolgálati helyreállítás lezárva (+60 pont).`;
        setStatusBanner(msg);
        appendLog(simElapsedRef.current, msg, 'success', 'FAULT');
        captureSnapshot(msg);
        recordAchievementEvent((s) => ({
          ...s,
          faultsResolved: s.faultsResolved + 1,
        }));
        return;
      }

      const msg = isAlready
        ? `Vágánykizárás feloldva: ${st?.code ?? trackId}. vágány.`
        : `Vágánykizárás beállítva: ${st?.code ?? trackId}. vágány (F.1. Vágányzáró jelző).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'info', 'SECURITY');
      captureSnapshot(msg);
    },
    [appendLog, captureSnapshot, recordAchievementEvent]
  );

  const handleToggleSwitchExclusion = useCallback(
    (switchId: string) => {
      const isAlready = exclusionsRef.current.switches.includes(switchId);
      const activeInc = faultsRef.current.incidents.find(
        (i) => i.targetType === 'SWITCH' && i.targetId === switchId
      );

      if (!isAlready) {
        const locked = activeRoutesRef.current.some((rt) =>
          rt.switchReqs.some((req) => req.switchId === switchId)
        );
        if (locked) {
          soundEngine.playError();
          setStatusBanner(`A(z) ${switchId}. váltó vágányútban le van zárva!`);
          return;
        }
      } else if (activeInc && activeInc.phase === 'REPAIRING') {
        soundEngine.playError();
        setStatusBanner(
          `A szakszolgálat még javítja a(z) ${switchId}. váltót (${Math.ceil(activeInc.repairRemainingSec)} mp)!`
        );
        return;
      }

      soundEngine.playRelayClick();
      setExclusions((prev) => ({
        ...prev,
        switches: isAlready
          ? prev.switches.filter((id) => id !== switchId)
          : [...prev.switches, switchId],
      }));

      if (!isAlready && activeInc?.phase === 'WAITING_EXCLUSION') {
        setFaults((prev) => ({
          ...prev,
          incidents: prev.incidents.map((inc) =>
            inc.id === activeInc.id ? { ...inc, phase: 'REPAIRING' as const } : inc
          ),
        }));
        const msg = `Váltókizárás beállítva (${switchId}. váltó) — a szakszolgálat megkezdte a javítást!`;
        setStatusBanner(msg);
        appendLog(simElapsedRef.current, msg, 'info', 'FAULT');
        return;
      }

      if (isAlready && activeInc?.phase === 'REPAIRED') {
        setFaults((prev) => ({
          ...prev,
          incidents: prev.incidents.filter((inc) => inc.id !== activeInc.id),
        }));
        setFaultBonusScore((s) => s + 60);
        soundEngine.playRouteLocked();
        const msg = `${switchId}. váltó újra üzemkész — helyreállítás lezárva (+60 pont).`;
        setStatusBanner(msg);
        appendLog(simElapsedRef.current, msg, 'success', 'FAULT');
        recordAchievementEvent((s) => ({
          ...s,
          faultsResolved: s.faultsResolved + 1,
        }));
        return;
      }

      const msg = isAlready
        ? `Váltókizárás feloldva: ${switchId}. váltó.`
        : `Váltókizárás beállítva: ${switchId}. váltó (gombkupak).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'info', 'SECURITY');
    },
    [appendLog, recordAchievementEvent]
  );

  const handleToggleSignalExclusion = useCallback(
    (signalId: string) => {
      const sig = SIGNALS.find((s) => s.id === signalId);
      const isAlready = exclusionsRef.current.signals.includes(signalId);
      soundEngine.playRelayClick();
      setExclusions((prev) => ({
        ...prev,
        signals: isAlready
          ? prev.signals.filter((id) => id !== signalId)
          : [...prev.signals, signalId],
      }));
      const msg = isAlready
        ? `Jelzőkizárás feloldva: ${sig?.label ?? signalId}.`
        : `Jelzőkizárás beállítva: ${sig?.label ?? signalId} (kezelés tiltva).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'info', 'SECURITY');
    },
    [appendLog]
  );

  // Axle Counter Reset (Tengelyszámláló alaphelyzet) with Security Modal
  const handleResetAxleCounterFault = useCallback(
    (edgeId: string) => {
      const st = STATION_TRACKS.find((t) => t.edgeId === edgeId);
      const label = st ? `${st.code}. vágány` : edgeId;
      requestSecurityAction({
        title: 'Tengelyszámláló alaphelyzetbe állítása',
        targetLabel: label,
        description:
          'A tengelyszámláló alaphelyzetbe állítása (TSZ-alaphelyzet) törli a téves foglaltságjelzést az érintett vágányszakaszon.',
        consequence:
          'Csak vizuális vagy visszajelentett szabadonlét-ellenőrzés után hajtható végre! A parancs biztonsági számlálóval rögzítődik.',
        confirmLabel: 'Alaphelyzetbe állítás',
        tone: 'warning',
        onConfirm: () => {
          const cnt = securityCounterRef.current;
          setFaults((prev) => ({
            ...prev,
            axleCounterEdges: prev.axleCounterEdges.filter((e) => e !== edgeId),
          }));
          setFaultBonusScore((s) => s + 20);
          soundEngine.playRouteLocked();
          const msg = `Tengelyszámláló alaphelyzetbe állítva (${label}, +20 pont).`;
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'success', 'FAULT', cnt);
          captureSnapshot(`TSZ alaphelyzet #${cnt}`);
          recordAchievementEvent((s) => ({
            ...s,
            faultsResolved: s.faultsResolved + 1,
          }));
        },
      });
    },
    [appendLog, captureSnapshot, recordAchievementEvent, requestSecurityAction]
  );

  const handleAcknowledgeSignalFault = useCallback(
    (signalId: string) => {
      const sig = SIGNALS.find((s) => s.id === signalId);
      setFaults((prev) => ({
        ...prev,
        signals: prev.signals.filter((id) => id !== signalId),
      }));
      setFaultBonusScore((s) => s + 20);
      soundEngine.playRouteLocked();
      const msg = `Jelzőzavar megszüntetve: ${sig?.label ?? signalId} jelző újra üzemkész (+20 pont).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'success', 'FAULT');
      captureSnapshot(msg);
      recordAchievementEvent((s) => ({
        ...s,
        faultsResolved: s.faultsResolved + 1,
      }));
    },
    [appendLog, captureSnapshot, recordAchievementEvent]
  );

  const handleToggleCrossingManual = useCallback(
    (crossingId: string) => {
      const lc = LEVEL_CROSSINGS.find((l) => l.id === crossingId);
      const prevSt = crossingsRef.current[crossingId];
      const nextClosed = !(prevSt?.manualClosed ?? false);
      setCrossings((prev) => ({
        ...prev,
        [crossingId]: {
          id: crossingId,
          manualClosed: nextClosed,
          faulty: prev[crossingId]?.faulty ?? false,
        },
      }));
      soundEngine.playCrossingBell();
      const msg = nextClosed
        ? `${lc?.code ?? crossingId} sorompó kézzel lezárva.`
        : `${lc?.code ?? crossingId} sorompó kézi zárása feloldva.`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'info', 'SYSTEM');
    },
    [appendLog]
  );

  const handleAcknowledgeCrossingFault = useCallback(
    (crossingId: string) => {
      const lc = LEVEL_CROSSINGS.find((l) => l.id === crossingId);
      setCrossings((prev) => ({
        ...prev,
        [crossingId]: {
          id: crossingId,
          manualClosed: prev[crossingId]?.manualClosed ?? false,
          faulty: false,
        },
      }));
      setFaultBonusScore((s) => s + 20);
      soundEngine.playRouteLocked();
      const msg = `${lc?.code ?? crossingId} sorompózavar nyugtázva és javítva (+20 pont).`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'success', 'FAULT');
      recordAchievementEvent((s) => ({
        ...s,
        faultsResolved: s.faultsResolved + 1,
      }));
    },
    [appendLog, recordAchievementEvent]
  );

  const handleDispatchCrew = useCallback(
    (incidentId: string) => {
      const inc = faultsRef.current.incidents.find((i) => i.id === incidentId);
      if (!inc || inc.phase !== 'REPORTED') return;
      const crewLabel =
        inc.crewType === 'FELSOVEZETEK'
          ? 'Felsővezetéki szakszolgálat'
          : inc.crewType === 'BIZTBER'
          ? 'Biztber szakszolgálat'
          : 'Pályafenntartási szakszolgálat';
      soundEngine.playRelayClick();
      setFaults((prev) => ({
        ...prev,
        incidents: prev.incidents.map((item) =>
          item.id === incidentId ? { ...item, phase: 'CREW_DISPATCHED' as const } : item
        ),
      }));
      const msg = `${crewLabel} értesítve (${inc.label}) — kiérkezés ~${Math.ceil(inc.etaRemainingSec)} mp. Szükség esetén engedd be/ki a vonatot, majd zárd ki!`;
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'info', 'FAULT');
      captureSnapshot(`${crewLabel} hívva: ${inc.label}`);
    },
    [appendLog, captureSnapshot]
  );

  const handleToggleAutoFaults = useCallback(() => {
    soundEngine.playRelayClick();
    setAutoFaultsEnabled((prev) => {
      const next = !prev;
      if (next) {
        nextAutoFaultSecRef.current = simElapsedRef.current + 900;
      }
      const msg = next
        ? 'Automata random meghibásodás-generátor bekapcsolva.'
        : 'Automata random meghibásodás-generátor kikapcsolva.';
      setStatusBanner(msg);
      appendLog(simElapsedRef.current, msg, 'info', 'SYSTEM');
      return next;
    });
  }, [appendLog]);

  // Helyi <-> KÖFI mode toggle
  const handleToggleControlMode = useCallback(
    (targetMode: ControlMode) => {
      requestSecurityAction({
        title:
          targetMode === 'KOFI'
            ? 'Kezelési jog átadása KÖFI központnak'
            : 'Helyi (EBO 2) kezelési jog visszavétele',
        targetLabel: 'Székesfehérvár EBO 2 ↔ KÖFI',
        description:
          targetMode === 'KOFI'
            ? 'KÖFI távvezérlési módban a berendezés automatikusan beállítja a normál menetrendi bejárati és kijárati vágányutakat.'
            : 'Visszatérés helyi forgalmi szolgálattevői kezelésre: minden vágányutat a pultkezelő állít be.',
        consequence:
          'Zavar vagy vágánykizárás esetén a KÖFI automatika megáll, és továbbra is kézi beavatkozás szükséges.',
        confirmLabel:
          targetMode === 'KOFI' ? 'Átadás KÖFI-nek' : 'Visszavétel helyibe',
        tone: 'info',
        onConfirm: () => {
          const cnt = securityCounterRef.current;
          setControlMode(targetMode);
          controlModeRef.current = targetMode;
          soundEngine.playRouteLocked();
          const msg =
            targetMode === 'KOFI'
              ? 'Kezelési jog átadva: KÖFI automatikus forgalomirányítás aktív.'
              : 'Helyi kezelési jog visszavéve (EBO 2).';
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'info', 'SECURITY', cnt);
        },
      });
    },
    [appendLog, requestSecurityAction]
  );

  const handleToggleAuxSystem = useCallback(
    (key: keyof AuxiliarySystemsState) => {
      soundEngine.playRelayClick();
      setAuxSystems((prev) => {
        const nextVal = !prev[key];
        const msg =
          key === 'switchHeating'
            ? `Váltófűtés ${nextVal ? 'bekapcsolva' : 'kikapcsolva'}.`
            : `Peron- és térvilágítás ${nextVal ? 'bekapcsolva' : 'kikapcsolva'}.`;
        setStatusBanner(msg);
        appendLog(simElapsedRef.current, msg, 'info', 'SYSTEM');
        return { ...prev, [key]: nextVal };
      });
    },
    [appendLog]
  );

  // Random Fault Generator (both resolvable from desk and unresolvable crew-assisted incidents)
  const triggerRandomFault = useCallback(
    (mode: 'ANY' | 'RESOLVABLE' | 'UNRESOLVABLE' = 'ANY', silentIfFull = false) => {
      const { blockedEdgeIds } = getLockMaps(activeRoutesRef.current, trainsRef.current);
      const pickRandom = <T,>(arr: T[]): T | null =>
        arr.length > 0 ? arr[Math.floor(Math.random() * arr.length)] : null;

      const actions: Array<() => boolean> = [];

      if (mode !== 'RESOLVABLE') {
        // Unresolvable 1: Felsővezeték-szakadás (Catenary Break)
        actions.push(() => {
          const existingCat = faultsRef.current.incidents.filter(
            (i) => i.kind === 'CATENARY_BREAK'
          ).length;
          if (existingCat >= 2) return false;
          const electrifiedCandidates = STATION_TRACKS.filter(
            (t) =>
              !t.isSiding &&
              t.id !== 'T07' &&
              t.id !== 'T08' &&
              t.id !== 'T10' &&
              !exclusionsRef.current.tracks.includes(t.id) &&
              !faultsRef.current.incidents.some(
                (i) => i.targetType === 'TRACK' && i.targetId === t.id
              )
          );
          if (electrifiedCandidates.length <= 4) return false;
          const target = pickRandom(electrifiedCandidates);
          if (!target) return false;
          const inc: FieldIncident = {
            id: `INC_CAT_${target.id}_${Date.now()}`,
            kind: 'CATENARY_BREAK',
            crewType: 'FELSOVEZETEK',
            targetType: 'TRACK',
            targetId: target.id,
            edgeId: target.edgeId,
            label: `${target.code}. vágány`,
            f1SignalCode: 'F.1. Áramszedőt leengedni! + Villamos járművel tilos',
            f1Instruction:
              '1. Hívd a felsővezetéki szakszolgálatot · 2. Engedd be/ki a közlekedő vonatot · 3. Zárd ki a vágányt · 4. Javítás után nyisd meg újra!',
            phase: 'REPORTED',
            createdAtSec: simElapsedRef.current,
            etaRemainingSec: 16,
            repairRemainingSec: 28,
          };
          setFaults((prev) => ({ ...prev, incidents: [...prev.incidents, inc] }));
          soundEngine.playFaultAlarm();
          const msg = `FELSŐVEZETÉK-SZAKADÁS: ${target.code}. vágány! Hívd a felsővezetéki szakszolgálatot, kezeld az érkező vonatot, majd zárd ki a vágányt!`;
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'error', 'FAULT');
          captureSnapshot(`Felsővezeték-szakadás: ${target.code}. vág.`);
          return true;
        });

        // Unresolvable 2: Váltómechanikai sérülés (Switch Damage)
        actions.push(() => {
          const lockedSw = new Set(
            activeRoutesRef.current.flatMap((r) => r.switchReqs.map((q) => q.switchId))
          );
          const candidateSwitches = ['35', '45', '47', '49', '51', '53', '55', '61', '29', '31'].filter(
            (swId) =>
              !lockedSw.has(swId) &&
              !exclusionsRef.current.switches.includes(swId) &&
              !faultsRef.current.incidents.some(
                (i) => i.targetType === 'SWITCH' && i.targetId === swId
              )
          );
          const targetSw = pickRandom(candidateSwitches);
          if (!targetSw) return false;
          const inc: FieldIncident = {
            id: `INC_SW_${targetSw}_${Date.now()}`,
            kind: 'SWITCH_DAMAGE',
            crewType: 'BIZTBER',
            targetType: 'SWITCH',
            targetId: targetSw,
            label: `${targetSw}. váltó`,
            f1SignalCode: 'F.1. Vágányzáró jelző (Megállj!)',
            f1Instruction:
              'A váltó nem állítható! 1. Hívd a biztber szakszolgálatot · 2. Zárd ki a váltót · 3. Javítás után oldd fel a kizárást!',
            phase: 'REPORTED',
            createdAtSec: simElapsedRef.current,
            etaRemainingSec: 15,
            repairRemainingSec: 25,
          };
          setFaults((prev) => ({ ...prev, incidents: [...prev.incidents, inc] }));
          soundEngine.playFaultAlarm();
          const msg = `VÁLTÓMECHANIKAI SÉRÜLÉS: ${targetSw}. váltó! Zárd ki a váltót és hívd a biztber szakszolgálatot!`;
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'error', 'FAULT');
          captureSnapshot(`Váltósérülés: ${targetSw}. váltó`);
          return true;
        });

        // Unresolvable 3: Pályahiba / Sínhiba — F.1. Lassújel 20 km/h
        actions.push(() => {
          const trackCandidates = STATION_TRACKS.filter(
            (t) =>
              !t.isSiding &&
              t.id !== 'T07' &&
              t.id !== 'T08' &&
              !exclusionsRef.current.tracks.includes(t.id) &&
              !faultsRef.current.incidents.some(
                (i) => i.targetType === 'TRACK' && i.targetId === t.id
              )
          );
          const target = pickRandom(trackCandidates);
          if (!target) return false;
          const inc: FieldIncident = {
            id: `INC_SLOW_${target.id}_${Date.now()}`,
            kind: 'TRACK_SLOW_ORDER',
            crewType: 'PALYAFENNTARTAS',
            targetType: 'TRACK',
            targetId: target.id,
            edgeId: target.edgeId,
            label: `${target.code}. vágány`,
            f1SignalCode: 'F.1. Lassújel (20 km/h lassúmenet)',
            f1Instruction:
              'Pályahiba miatt 20 km/h lassúmenet! Hívd a pályafenntartást, majd szabad vágány esetén zárd ki a javításhoz!',
            phase: 'REPORTED',
            createdAtSec: simElapsedRef.current,
            etaRemainingSec: 14,
            repairRemainingSec: 24,
          };
          setFaults((prev) => ({ ...prev, incidents: [...prev.incidents, inc] }));
          soundEngine.playFaultAlarm();
          const msg = `PÁLYAHIBA (F.1. Lassújel 20): ${target.code}. vágány! Lassúmenet érvényes, javításhoz hívd a pályafenntartást és zárd ki a vágányt!`;
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'warning', 'FAULT');
          captureSnapshot(`Pályahiba (Lassújel 20): ${target.code}. vág.`);
          return true;
        });
      }

      if (mode !== 'UNRESOLVABLE') {
        // Resolvable 1: Tengelyszámláló-zavar
        actions.push(() => {
          if (faultsRef.current.axleCounterEdges.length >= 2) return false;
          const candidates = STATION_TRACKS.filter(
            (t) =>
              !t.isSiding &&
              !blockedEdgeIds.has(t.edgeId) &&
              !faultsRef.current.axleCounterEdges.includes(t.edgeId) &&
              !exclusionsRef.current.tracks.includes(t.id) &&
              t.id !== 'T07' &&
              t.id !== 'T08'
          );
          const candidateTrack = pickRandom(candidates);
          if (!candidateTrack) return false;
          setFaults((prev) => ({
            ...prev,
            axleCounterEdges: [...prev.axleCounterEdges, candidateTrack.edgeId],
          }));
          soundEngine.playFaultAlarm();
          const msg = `Tengelyszámláló-zavar lépett fel: ${candidateTrack.code}. vágány! Ellenőrizd a szabadonlétet, majd állítsd alaphelyzetbe.`;
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'error', 'FAULT');
          captureSnapshot(`TSZ-zavar: ${candidateTrack.code}. vág.`);
          return true;
        });

        // Resolvable 2: Jelzőzavar
        actions.push(() => {
          if (faultsRef.current.signals.length >= 2) return false;
          const activeSigIds = new Set(activeRoutesRef.current.map((r) => r.signalIdToClear));
          const candidates = SIGNALS.filter(
            (s) =>
              (s.kind === 'ENTRY' ||
                s.kind === 'EXIT' ||
                (s.kind === 'BLOCK' && !s.unusedBranchSignal)) &&
              !activeSigIds.has(s.id) &&
              !faultsRef.current.signals.includes(s.id) &&
              !exclusionsRef.current.signals.includes(s.id)
          );
          const candidateSig = pickRandom(candidates);
          if (!candidateSig) return false;
          setFaults((prev) => ({
            ...prev,
            signals: [...prev.signals, candidateSig.id],
          }));
          soundEngine.playFaultAlarm();
          const msg = `Jelzőzavar (F.1. Használhatatlan főjelző): ${candidateSig.label} jelző! Javítsd a pultról vagy adj hívójelzést.`;
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'error', 'FAULT');
          captureSnapshot(`Jelzőzavar: ${candidateSig.label}`);
          return true;
        });

        // Resolvable 3: Sorompózavar
        actions.push(() => {
          const candidates = LEVEL_CROSSINGS.filter(
            (lc) => !crossingsRef.current[lc.id]?.faulty
          );
          const candidateCrossing = pickRandom(candidates);
          if (!candidateCrossing) return false;
          setCrossings((prev) => ({
            ...prev,
            [candidateCrossing.id]: {
              id: candidateCrossing.id,
              manualClosed: prev[candidateCrossing.id]?.manualClosed ?? false,
              faulty: true,
            },
          }));
          soundEngine.playFaultAlarm();
          const msg = `Sorompózavar (F.1. Útátjáró fedezése): ${candidateCrossing.code} (${candidateCrossing.name})! Nyugtázd és zárd le a sorompót!`;
          setStatusBanner(msg);
          appendLog(simElapsedRef.current, msg, 'error', 'FAULT');
          captureSnapshot(`Sorompózavar: ${candidateCrossing.code}`);
          return true;
        });
      }

      // Shuffle and run first valid candidate
      const shuffled = [...actions].sort(() => Math.random() - 0.5);
      for (const act of shuffled) {
        if (act()) return true;
      }

      if (!silentIfFull) {
        soundEngine.playRelayClick();
        setStatusBanner('Minden próbapont zavarjelzése már aktív — előbb állítsd helyre őket!');
      }
      return false;
    },
    [appendLog, captureSnapshot, getLockMaps]
  );

  const handleSimulateFault = useCallback(
    (mode: 'ANY' | 'RESOLVABLE' | 'UNRESOLVABLE' = 'ANY') => {
      triggerRandomFault(mode, false);
    },
    [triggerRandomFault]
  );

  // Main Simulation Loop (60 FPS requestAnimationFrame + continuous multi-edge traversal)
  useEffect(() => {
    if (phase !== 'PLAYING') return;

    let rafId = 0;
    let lastFrameMs = performance.now();
    let lastUiSyncMs = lastFrameMs;

    const stepFrame = (now: number) => {
      const realDt = Math.min(0.05, Math.max(0, (now - lastFrameMs) / 1000));
      lastFrameMs = now;

      if (realDt > 0) {
        const rate =
          simSpeed === 1
            ? 2
            : simSpeed === 2
            ? 5
            : simSpeed === 4
            ? 12
            : 24;
        const simDelta = realDt * rate;
        const nextElapsed = simElapsedRef.current + simDelta;
        simElapsedRef.current = nextElapsed;

        const prevTrains = trainsRef.current;
        const routesSnapshot = activeRoutesRef.current;
        const routesById = new Map(routesSnapshot.map((r) => [r.id, r]));
        const routesToRemove = new Set<string>();
        const routeSwitchUpdates = new Map<string, ComputedRoute['switchReqs']>();
        const extraSwitchThrows: Array<{ switchId: string; position: 'N' | 'R' }> = [];
        const coupledPairs: Array<{ reserveId: string; targetId: string }> = [];
        let anyBell = false;
        let discreteChanged = false;
        let anyVisualMotion = false;
        const newLogMessages: Array<{
          msg: string;
          sev: LogEntry['severity'];
          cat?: LogEntry['category'];
        }> = [];

        // Anti-overlap occupancy & route-claim snapshots for this frame
        const claimedRouteIds = new Set<string>();
        const occupiedCounts = new Map<string, number>();
        const firstApproachingByPortal = new Map<string, string>();

        const sortedApproaching = prevTrains
          .filter((t) => t.status === 'APPROACHING')
          .sort((a, b) => a.approachTimeSec - b.approachTimeSec);

        for (const t of sortedApproaching) {
          if (!firstApproachingByPortal.has(t.originPortalId)) {
            firstApproachingByPortal.set(t.originPortalId, t.id);
          }
        }

        for (const t of prevTrains) {
          if (t.activeRouteId) {
            claimedRouteIds.add(t.activeRouteId);
          }
          let occEdge: string | null = null;
          if (
            t.currentEdgeId &&
            (t.status === 'ENTERING' ||
              t.status === 'DEPARTING' ||
              t.status === 'SHUNTING' ||
              t.status === 'AT_STATION' ||
              t.status === 'READY_TO_DEPART' ||
              t.status === 'STABLED')
          ) {
            occEdge = t.currentEdgeId;
          } else if (
            t.assignedTrackId &&
            (t.status === 'AT_STATION' ||
              t.status === 'READY_TO_DEPART' ||
              t.status === 'STABLED')
          ) {
            const st = STATION_TRACKS_MAP.get(t.assignedTrackId);
            if (st) occEdge = st.edgeId;
          }
          if (occEdge) {
            incEdgeOcc(occupiedCounts, occEdge);
          }
        }

        // Check emergency releases (kényszeroldás) whose timer completed and have no active train
        for (const rt of routesSnapshot) {
          if (
            rt.emergencyReleaseEndsAt !== undefined &&
            nextElapsed >= rt.emergencyReleaseEndsAt &&
            !claimedRouteIds.has(rt.id)
          ) {
            routesToRemove.add(rt.id);
            discreteChanged = true;
            const sigLbl =
              SIGNALS_MAP.get(rt.signalIdToClear)?.label ?? rt.fromId;
            newLogMessages.push({
              msg: `Kényszeroldás befejezve (${sigLbl}): a váltókörzet felszabadult.`,
              sev: 'success',
              cat: 'SECURITY',
            });
          }
        }

        const slowEdgeSet = new Set(
          faultsRef.current.incidents
            .filter((i) => i.kind === 'TRACK_SLOW_ORDER' && i.edgeId)
            .map((i) => i.edgeId!)
        );
        const catenaryBreakEdgeSet = new Set(
          faultsRef.current.incidents
            .filter((i) => i.kind === 'CATENARY_BREAK' && i.edgeId)
            .map((i) => i.edgeId!)
        );

        const findExitRouteForTrain = (tr: ActiveTrain) => {
          const st = tr.assignedTrackId
            ? STATION_TRACKS_MAP.get(tr.assignedTrackId)
            : undefined;
          if (!st) return undefined;
          return routesSnapshot.find(
            (rt) =>
              rt.routeKind !== 'SHUNT' &&
              rt.emergencyReleaseEndsAt === undefined &&
              !claimedRouteIds.has(rt.id) &&
              (rt.targetPortalId === tr.destPortalId ||
                (rt.targetBlockSignalId &&
                  SIGNALS_MAP.get(rt.targetBlockSignalId)?.portalId ===
                    tr.destPortalId)) &&
              (rt.fromId === st.westSignalId || rt.fromId === st.eastSignalId)
          );
        };

        // Jegyvizsgáló (Train Conductors, excluding G43 which runs KN without conductor)
        const prevCondByTrain = new Map(
          conductorStateRef.current.map((c) => [c.trainId, c])
        );
        const nextConductors: TrainConductorUnit[] = [];
        const conductorReadyTrainIds = new Set<string>();

        for (const tr of prevTrains) {
          if (!trainHasConductor(tr)) continue;
          if (tr.status !== 'AT_STATION' && tr.status !== 'READY_TO_DEPART') {
            continue;
          }
          if (!tr.assignedTrackId) continue;
          const st = STATION_TRACKS_MAP.get(tr.assignedTrackId);
          if (!st || st.isSiding || !st.hasPlatform) continue;
          if (tr.needsRefuel && !tr.refueled) continue;
          if (tr.surplusFlirtUnits && !tr.splitDone) continue;

          const timeToDep = tr.schedDepartureSec - nextElapsed;
          const nearDeparture = timeToDep <= 12 || tr.dwellRemainingSec <= 12;
          if (!nearDeparture) continue;

          const prevCond = prevCondByTrain.get(tr.id);
          const exitRtPre = findExitRouteForTrain(tr);
          const dirPre =
            exitRtPre?.direction ??
            PORTALS_MAP.get(tr.destPortalId)?.directionOut ??
            'EAST';
          const spot = getConductorPlatformTarget(tr.assignedTrackId, dirPre);
          const readyAt2s = nextElapsed >= tr.schedDepartureSec - 2;
          const shouldGiveReadySignal =
            readyAt2s &&
            (tr.status === 'READY_TO_DEPART' || tr.dwellRemainingSec <= 2.5);

          const nextPhase: TrainConductorUnit['phase'] = shouldGiveReadySignal
            ? 'READY_SIGNAL'
            : 'BOARDING_CHECK';
          const nextPhaseSec =
            prevCond && prevCond.phase === nextPhase
              ? prevCond.phaseElapsedSec + simDelta
              : 0;

          if (
            nextPhase === 'READY_SIGNAL' &&
            (nextPhaseSec >= 0.4 || nextElapsed >= tr.schedDepartureSec - 1.2)
          ) {
            conductorReadyTrainIds.add(tr.id);
          }

          nextConductors.push({
            trainId: tr.id,
            trackId: tr.assignedTrackId,
            trackCode: spot.trackCode,
            phase: nextPhase,
            x: spot.x,
            y: spot.y,
            phaseElapsedSec: nextPhaseSec,
          });
        }

        const conductorsChanged =
          nextConductors.length !== conductorStateRef.current.length ||
          nextConductors.some((c, idx) => {
            const p = conductorStateRef.current[idx];
            return (
              !p ||
              p.trainId !== c.trainId ||
              p.phase !== c.phase ||
              Math.abs(p.x - c.x) > 0.2 ||
              Math.abs(p.y - c.y) > 0.2
            );
          });

        // Külsős FSZT (3 External Station Dispatchers) candidate detection & pre-step state machine

        interface FsztCandidate {
          tr: ActiveTrain;
          trackId: string;
          exitRt: ComputedRoute | undefined;
          hasReadyExitRoute: boolean;
          isReadyNow: boolean;
          spot: { x: number; y: number; trackCode: string };
        }

        const fsztCandidates: FsztCandidate[] = prevTrains
          .map((tr): FsztCandidate | null => {
            if (isFreightTrain(tr)) return null;
            if (tr.status !== 'AT_STATION' && tr.status !== 'READY_TO_DEPART') {
              return null;
            }
            if (!tr.assignedTrackId) return null;
            const st = STATION_TRACKS_MAP.get(tr.assignedTrackId);
            if (!st || st.isSiding) return null;
            // Do not walk out yet if train still has pending pre-departure shunting (fuel/split)
            if (tr.needsRefuel && !tr.refueled) return null;
            if (tr.surplusFlirtUnits && !tr.splitDone) return null;
            const timeToDep = tr.schedDepartureSec - nextElapsed;
            if (timeToDep > FSZT_EARLY_ARRIVAL_LEAD_SEC) return null;
            if (tr.shouldStableIfIdle && timeToDep > 90) return null;

            const exitRt = findExitRouteForTrain(tr);
            const hasReadyExitRoute = Boolean(
              exitRt &&
                exitRt.edgeIds.length > 0 &&
                (occupiedCounts.get(exitRt.edgeIds[0]) ?? 0) === 0
            );
            const isReadyNow = tr.status === 'READY_TO_DEPART';
            const dir =
              exitRt?.direction ??
              PORTALS_MAP.get(tr.destPortalId)?.directionOut ??
              'EAST';
            const spot = getFsztPlatformTarget(tr.assignedTrackId, dir);
            return {
              tr,
              trackId: tr.assignedTrackId,
              exitRt,
              hasReadyExitRoute,
              isReadyNow,
              spot,
            };
          })
          .filter((c): c is FsztCandidate => Boolean(c))
          .sort((a, b) => {
            if (a.isReadyNow !== b.isReadyNow) return a.isReadyNow ? -1 : 1;
            return a.tr.schedDepartureSec - b.tr.schedDepartureSec;
          });

        const candidateByTrainId = new Map(
          fsztCandidates.map((c) => [c.tr.id, c])
        );

        let nextFsztUnits: ExternalFsztUnit[] = fsztStateRef.current.map((u) => ({
          ...u,
          waypoints: u.waypoints.map((p) => ({ ...p })),
        }));
        const authorizedFsztTrainIds = new Set<string>();
        let anyDispatchWhistle = false;
        let fsztChanged = false;
        const stepPx = FSZT_WALK_SPEED_PX_PER_SEC * simDelta;

        // Track trains already claimed by active FSZT units (walking, waiting, dispatching, observing)
        const claimedTrainIds = new Set<string>();
        for (const u of nextFsztUnits) {
          if (
            u.targetTrainId &&
            (u.phase === 'WALKING_TO_TRAIN' ||
              u.phase === 'WAITING_AT_TRAIN' ||
              u.phase === 'DISPATCHING' ||
              u.phase === 'OBSERVING_DEPARTURE')
          ) {
            // Verify target still exists & is relevant for this unit
            if (
              u.phase === 'OBSERVING_DEPARTURE' ||
              candidateByTrainId.has(u.targetTrainId) ||
              (u.phase === 'DISPATCHING' &&
                prevTrains.some(
                  (t) => t.id === u.targetTrainId && t.status === 'DEPARTING'
                ))
            ) {
              claimedTrainIds.add(u.targetTrainId);
            }
          }
        }

        // Assign unassigned candidate trains to available IDLE or RETURNING FSZT units (nearest path)
        for (const cand of fsztCandidates) {
          if (claimedTrainIds.has(cand.tr.id)) continue;
          let bestIdx = -1;
          let bestDist = Infinity;
          for (let i = 0; i < nextFsztUnits.length; i++) {
            const u = nextFsztUnits[i];
            if (u.phase !== 'IDLE' && u.phase !== 'RETURNING') continue;
            const d = estimateFsztPathDistance(u.x, u.y, cand.spot.x, cand.spot.y);
            if (d < bestDist) {
              bestDist = d;
              bestIdx = i;
            }
          }
          if (bestIdx >= 0) {
            const u = nextFsztUnits[bestIdx];
            const path = findFsztPath(u.x, u.y, cand.spot.x, cand.spot.y);
            nextFsztUnits[bestIdx] = {
              ...u,
              phase: 'WALKING_TO_TRAIN',
              targetX: cand.spot.x,
              targetY: cand.spot.y,
              waypoints: path,
              targetTrainId: cand.tr.id,
              targetTrackCode: cand.spot.trackCode,
              phaseElapsedSec: 0,
              trainMovedConfirmed: false,
            };
            claimedTrainIds.add(cand.tr.id);
            fsztChanged = true;
          }
        }

        // Step each of the 3 external FSZT units independently
        nextFsztUnits = nextFsztUnits.map((unit) => {
          if (unit.phase === 'IDLE') {
            return unit;
          }

          if (unit.phase === 'DISPATCHING') {
            const cand = unit.targetTrainId
              ? candidateByTrainId.get(unit.targetTrainId)
              : undefined;
            const liveTr = unit.targetTrainId
              ? prevTrains.find((t) => t.id === unit.targetTrainId)
              : undefined;

            // Train already departing -> keep moving paddle vertically until confirmed rolling
            if (liveTr && liveTr.status === 'DEPARTING') {
              const nextPhaseSec = unit.phaseElapsedSec + simDelta;
              fsztChanged = true;
              return {
                ...unit,
                phaseElapsedSec: nextPhaseSec,
                trainMovedConfirmed: true,
              };
            }

            // Still waiting to trigger READY_TO_DEPART -> DEPARTING, verify route wasn't cancelled
            if (
              !cand ||
              !cand.isReadyNow ||
              !cand.hasReadyExitRoute ||
              nextElapsed < cand.tr.schedDepartureSec
            ) {
              fsztChanged = true;
              if (cand) {
                return {
                  ...unit,
                  phase: 'WAITING_AT_TRAIN' as const,
                  phaseElapsedSec: 0,
                  trainMovedConfirmed: false,
                };
              }
              return {
                ...unit,
                phase: 'RETURNING' as const,
                targetX: unit.homeX,
                targetY: unit.homeY,
                waypoints: findFsztPath(unit.x, unit.y, unit.homeX, unit.homeY),
                targetTrainId: null,
                targetTrackCode: null,
                phaseElapsedSec: 0,
                trainMovedConfirmed: false,
              };
            }

            const nextPhaseSec = unit.phaseElapsedSec + simDelta;
            fsztChanged = true;
            if (nextPhaseSec >= FSZT_DISPATCH_TO_MOVE_SEC) {
              authorizedFsztTrainIds.add(cand.tr.id);
            }
            return {
              ...unit,
              phaseElapsedSec: nextPhaseSec,
            };
          }

          if (unit.phase === 'OBSERVING_DEPARTURE') {
            const liveTr = unit.targetTrainId
              ? prevTrains.find((t) => t.id === unit.targetTrainId)
              : undefined;
            const trackEdgeId = liveTr?.pathHistory?.[0]?.edgeId;
            const stillOnPlatformEdge =
              Boolean(liveTr) &&
              liveTr!.status === 'DEPARTING' &&
              (!trackEdgeId || liveTr!.currentEdgeId === trackEdgeId);
            const nextPhaseSec = unit.phaseElapsedSec + simDelta;
            fsztChanged = true;

            if (stillOnPlatformEdge && nextPhaseSec < FSZT_OBSERVE_MAX_SEC) {
              return {
                ...unit,
                phaseElapsedSec: nextPhaseSec,
              };
            }

            // Train rolled out cleanly -> return to Állomásépület (reassignment runs next tick or post-step)
            return {
              ...unit,
              phase: 'RETURNING' as const,
              targetX: unit.homeX,
              targetY: unit.homeY,
              waypoints: findFsztPath(unit.x, unit.y, unit.homeX, unit.homeY),
              targetTrainId: null,
              targetTrackCode: null,
              phaseElapsedSec: 0,
              trainMovedConfirmed: false,
            };
          }

          if (unit.phase === 'WAITING_AT_TRAIN' || unit.phase === 'WALKING_TO_TRAIN') {
            const cand = unit.targetTrainId
              ? candidateByTrainId.get(unit.targetTrainId)
              : undefined;
            if (!cand) {
              fsztChanged = true;
              return {
                ...unit,
                phase: 'RETURNING' as const,
                targetX: unit.homeX,
                targetY: unit.homeY,
                waypoints: findFsztPath(unit.x, unit.y, unit.homeX, unit.homeY),
                targetTrainId: null,
                targetTrackCode: null,
                phaseElapsedSec: 0,
                trainMovedConfirmed: false,
              };
            }

            // Re-path only if platform target shifted (e.g., player changed exit route direction)
            const targetShifted =
              Math.hypot(cand.spot.x - unit.targetX, cand.spot.y - unit.targetY) > 2;
            const activeWaypoints = targetShifted
              ? findFsztPath(unit.x, unit.y, cand.spot.x, cand.spot.y)
              : unit.waypoints;

            if (unit.phase === 'WALKING_TO_TRAIN') {
              const adv = advanceAlongWaypoints(
                unit.x,
                unit.y,
                activeWaypoints.length > 0
                  ? activeWaypoints
                  : [{ x: cand.spot.x, y: cand.spot.y }],
                stepPx
              );
              fsztChanged = true;
              if (adv.arrived) {
                const condOk =
                  !trainHasConductor(cand.tr) ||
                  conductorReadyTrainIds.has(cand.tr.id);
                const canDispatchNow =
                  cand.isReadyNow &&
                  cand.hasReadyExitRoute &&
                  condOk &&
                  nextElapsed >= cand.tr.schedDepartureSec;
                if (canDispatchNow) {
                  anyDispatchWhistle = true;
                  return {
                    ...unit,
                    phase: 'DISPATCHING' as const,
                    x: cand.spot.x,
                    y: cand.spot.y,
                    targetX: cand.spot.x,
                    targetY: cand.spot.y,
                    waypoints: [],
                    targetTrackCode: cand.spot.trackCode,
                    phaseElapsedSec: 0,
                    trainMovedConfirmed: false,
                  };
                }
                return {
                  ...unit,
                  phase: 'WAITING_AT_TRAIN' as const,
                  x: cand.spot.x,
                  y: cand.spot.y,
                  targetX: cand.spot.x,
                  targetY: cand.spot.y,
                  waypoints: [],
                  targetTrackCode: cand.spot.trackCode,
                  phaseElapsedSec: 0,
                  trainMovedConfirmed: false,
                };
              }
              return {
                ...unit,
                x: adv.x,
                y: adv.y,
                targetX: cand.spot.x,
                targetY: cand.spot.y,
                waypoints: adv.remaining,
                targetTrackCode: cand.spot.trackCode,
              };
            }

            // WAITING_AT_TRAIN
            if (targetShifted) {
              fsztChanged = true;
              return {
                ...unit,
                phase: 'WALKING_TO_TRAIN' as const,
                targetX: cand.spot.x,
                targetY: cand.spot.y,
                waypoints: activeWaypoints,
                targetTrackCode: cand.spot.trackCode,
                phaseElapsedSec: 0,
              };
            }

            const condOk =
              !trainHasConductor(cand.tr) ||
              conductorReadyTrainIds.has(cand.tr.id);
            const canDispatchNow =
              cand.isReadyNow &&
              cand.hasReadyExitRoute &&
              condOk &&
              nextElapsed >= cand.tr.schedDepartureSec;
            if (canDispatchNow) {
              fsztChanged = true;
              anyDispatchWhistle = true;
              return {
                ...unit,
                phase: 'DISPATCHING' as const,
                phaseElapsedSec: 0,
                trainMovedConfirmed: false,
              };
            }
            return {
              ...unit,
              phaseElapsedSec: unit.phaseElapsedSec + simDelta,
            };
          }

          // RETURNING -> follow pedestrian path back to homeX, homeY
          const returnPath =
            unit.waypoints.length > 0
              ? unit.waypoints
              : findFsztPath(unit.x, unit.y, unit.homeX, unit.homeY);
          const adv = advanceAlongWaypoints(unit.x, unit.y, returnPath, stepPx);
          fsztChanged = true;
          if (adv.arrived) {
            return {
              ...unit,
              phase: 'IDLE' as const,
              x: unit.homeX,
              y: unit.homeY,
              targetX: unit.homeX,
              targetY: unit.homeY,
              waypoints: [],
              targetTrainId: null,
              targetTrackCode: null,
              phaseElapsedSec: 0,
              trainMovedConfirmed: false,
            };
          }
          return {
            ...unit,
            x: adv.x,
            y: adv.y,
            waypoints: adv.remaining,
          };
        });

        let stepRefuelsDone = 0;
        let stepShuntsDone = 0;
        const stepCompletedTrains: Array<{
          onTime: boolean;
          isFreight: boolean;
          isPeak: boolean;
        }> = [];

        const mappedTrains = prevTrains.map((tr) => {
          // 1. SCHEDULED -> APPROACHING
          if (tr.status === 'SCHEDULED' && nextElapsed >= tr.approachTimeSec) {
            anyBell = true;
            discreteChanged = true;
            const portal = PORTALS_MAP.get(tr.originPortalId);
            newLogMessages.push({
              msg: `${tr.number} (${tr.name}) megérkezett a(z) ${portal?.code} bejárati előjelzőhöz.`,
              sev: 'info',
            });
            return { ...tr, status: 'APPROACHING' as const };
          }

          // 2. APPROACHING -> Enter if route is active and NOT under emergency release
          if (tr.status === 'APPROACHING') {
            const portal = PORTALS_MAP.get(tr.originPortalId);
            const isHeadOfQueue =
              firstApproachingByPortal.get(tr.originPortalId) === tr.id;
            const matchingRoute = isHeadOfQueue
              ? routesSnapshot.find(
                  (rt) =>
                    rt.routeKind !== 'SHUNT' &&
                    rt.signalIdToClear === portal?.entrySignalId &&
                    rt.emergencyReleaseEndsAt === undefined &&
                    !claimedRouteIds.has(rt.id) &&
                    (!rt.targetPortalId ||
                      Boolean(rt.targetTrackId) ||
                      (rt.targetPortalId === tr.destPortalId &&
                        (Boolean(tr.isThrough) || tr.dwellSec === 0)))
                )
              : undefined;

            if (matchingRoute) {
              const firstEdge = matchingRoute.edgeIds[0];
              const restEdges = matchingRoute.edgeIds.slice(1);
              if ((occupiedCounts.get(firstEdge) ?? 0) === 0) {
                claimedRouteIds.add(matchingRoute.id);
                incEdgeOcc(occupiedCounts, firstEdge);
                discreteChanged = true;
                anyVisualMotion = true;
                return {
                  ...tr,
                  status: 'ENTERING' as const,
                  activeRouteId: matchingRoute.id,
                  holdingAtSignalId: null,
                  assignedTrackId: matchingRoute.targetTrackId ?? null,
                  currentEdgeId: firstEdge,
                  remainingEdgeIds: restEdges,
                  travelDirection: matchingRoute.direction,
                  edgeProgress: matchingRoute.direction === 'EAST' ? 0 : 1,
                  pathHistory: [{ edgeId: firstEdge, dir: matchingRoute.direction }],
                };
              }
            }

            const lateDelta =
              nextElapsed > tr.schedArrivalSec - 35 ? simDelta : 0;
            return lateDelta > 0
              ? { ...tr, delaySec: tr.delaySec + lateDelta }
              : tr;
          }

          // 3. ENTERING -> Continuous multi-edge advancement toward target station track or intermediate BLOCK signal
          if (tr.status === 'ENTERING' && tr.currentEdgeId) {
            if (tr.holdingAtSignalId && !tr.activeRouteId) {
              const nextRt = routesSnapshot.find(
                (rt) =>
                  rt.routeKind !== 'SHUNT' &&
                  rt.signalIdToClear === tr.holdingAtSignalId &&
                  rt.emergencyReleaseEndsAt === undefined &&
                  !claimedRouteIds.has(rt.id)
              );
              if (nextRt && nextRt.edgeIds.length > 0) {
                const firstEdge = nextRt.edgeIds[0];
                const edgeFree =
                  firstEdge === tr.currentEdgeId ||
                  (occupiedCounts.get(firstEdge) ?? 0) === 0;
                if (edgeFree) {
                  claimedRouteIds.add(nextRt.id);
                  if (firstEdge !== tr.currentEdgeId) {
                    decEdgeOcc(occupiedCounts, tr.currentEdgeId);
                    incEdgeOcc(occupiedCounts, firstEdge);
                  }
                  discreteChanged = true;
                  anyVisualMotion = true;
                  return {
                    ...tr,
                    activeRouteId: nextRt.id,
                    holdingAtSignalId: null,
                    assignedTrackId: nextRt.targetTrackId ?? tr.assignedTrackId,
                    currentEdgeId: firstEdge,
                    remainingEdgeIds: nextRt.edgeIds.slice(1),
                    travelDirection: nextRt.direction,
                    edgeProgress: nextRt.direction === 'EAST' ? 0 : 1,
                    pathHistory: [{ edgeId: firstEdge, dir: nextRt.direction }],
                  };
                }
              }
              const lateDelta =
                nextElapsed > tr.schedArrivalSec - 35 ? simDelta : 0;
              return lateDelta > 0
                ? { ...tr, delaySec: tr.delaySec + lateDelta }
                : tr;
            }

            const activeRt = tr.activeRouteId ? routesById.get(tr.activeRouteId) : undefined;
            const speedMult = activeRt?.routeKind === 'CALL_ON' ? 0.55 : 1;
            const f1Penalty = slowEdgeSet.has(tr.currentEdgeId)
              ? 0.38
              : catenaryBreakEdgeSet.has(tr.currentEdgeId) && tr.propulsion !== 'DIESEL'
              ? 0.5
              : 1;
            const distPx = tr.speedMetersPerSec * 1.15 * speedMult * f1Penalty * simDelta;

            const isThroughLeg = Boolean(
              activeRt && !activeRt.targetTrackId && activeRt.targetPortalId
            );
            const isBlockLeg = Boolean(
              activeRt && !activeRt.targetTrackId && activeRt.targetBlockSignalId
            );
            const trackObj = tr.assignedTrackId
              ? STATION_TRACKS_MAP.get(tr.assignedTrackId)
              : undefined;
            const finalEdgeId = trackObj?.edgeId ?? tr.currentEdgeId;
            const stopProg = computeCenteredStopProgress(
              finalEdgeId,
              tr.travelDirection,
              getTrainScaleLengthPx(tr)
            );

            const adv = advanceTrainAlongEdges({
              currentEdgeId: tr.currentEdgeId,
              edgeProgress: tr.edgeProgress,
              travelDirection: tr.travelDirection,
              remainingEdgeIds: tr.remainingEdgeIds,
              pathHistory: tr.pathHistory ?? [],
              distPx,
              occupiedCounts,
              stopTarget:
                isBlockLeg || isThroughLeg ? null : { edgeId: finalEdgeId, stopProg },
            });

            if (
              adv.currentEdgeId !== tr.currentEdgeId ||
              Math.abs(adv.edgeProgress - tr.edgeProgress) > 1e-5
            ) {
              anyVisualMotion = true;
            }

            const passArrivalSec =
              isThroughLeg &&
              tr.actualArrivalSec === null &&
              adv.currentEdgeId.startsWith('E_T')
                ? nextElapsed
                : tr.actualArrivalSec;

            if (isThroughLeg && adv.reachedRouteEnd) {
              discreteChanged = true;
              if (tr.activeRouteId) {
                routesToRemove.add(tr.activeRouteId);
              }
              decEdgeOcc(occupiedCounts, adv.currentEdgeId);
              if (!tr.detachedFromTrainId) {
                stepCompletedTrains.push({
                  onTime: tr.delaySec <= 60,
                  isFreight: isFreightTrain(tr),
                  isPeak:
                    getPassengerTrafficRegime(
                      activeShift.startTimeSec + nextElapsed
                    ).kind === 'PEAK',
                });
              }
              const destCode = PORTALS_MAP.get(tr.destPortalId)?.code ?? '';
              newLogMessages.push({
                msg: `${tr.number} áthaladt az állomáson (${destCode} irányába).`,
                sev: 'success',
              });
              return {
                ...tr,
                status: 'COMPLETED' as const,
                activeRouteId: null,
                holdingAtSignalId: null,
                assignedTrackId: null,
                currentEdgeId: null,
                remainingEdgeIds: [],
                pathHistory: [],
                actualArrivalSec: passArrivalSec ?? nextElapsed,
                actualDepartureSec: nextElapsed,
              };
            }

            if (isBlockLeg && adv.reachedRouteEnd && activeRt?.targetBlockSignalId) {
              discreteChanged = true;
              if (tr.activeRouteId) {
                routesToRemove.add(tr.activeRouteId);
              }
              const sigLbl =
                SIGNALS_MAP.get(activeRt.targetBlockSignalId)?.label ??
                activeRt.targetBlockSignalId.replace('SIG_', '');
              newLogMessages.push({
                msg: `${tr.number} megállt a(z) ${sigLbl} főjelző előtt (Megállj!).`,
                sev: 'info',
              });
              return {
                ...tr,
                activeRouteId: null,
                holdingAtSignalId: activeRt.targetBlockSignalId,
                currentEdgeId: adv.currentEdgeId,
                remainingEdgeIds: [],
                edgeProgress: tr.travelDirection === 'EAST' ? 0.96 : 0.04,
                pathHistory: adv.pathHistory,
              };
            }

            if (!isBlockLeg && !isThroughLeg && adv.arrivedAtStop) {
              discreteChanged = true;
              if (tr.activeRouteId) {
                routesToRemove.add(tr.activeRouteId);
              }
              newLogMessages.push({
                msg: `${tr.number} megérkezett a(z) ${trackObj?.code ?? ''}. vágányra.`,
                sev: 'success',
              });
              return {
                ...tr,
                status: 'AT_STATION' as const,
                activeRouteId: null,
                holdingAtSignalId: null,
                currentEdgeId: finalEdgeId,
                remainingEdgeIds: [],
                edgeProgress: stopProg,
                pathHistory: adv.pathHistory,
                actualArrivalSec: nextElapsed,
              };
            }

            return {
              ...tr,
              actualArrivalSec: passArrivalSec,
              currentEdgeId: adv.currentEdgeId,
              remainingEdgeIds: adv.remainingEdgeIds,
              edgeProgress: adv.edgeProgress,
              pathHistory: adv.pathHistory,
            };
          }

          // 4. AT_STATION -> Dwell countdown, TKUT refueling & multi-route turnaround flip
          if (tr.status === 'AT_STATION') {
            let nextTr = tr;

            // Refueling on Üzemanyagkút (TKUT)
            if (tr.assignedTrackId === 'TKUT' && !tr.refueled) {
              const startRem = tr.refuelRemainingSec ?? 25;
              const remFuel = Math.max(0, startRem - simDelta);
              if (remFuel <= 0) {
                discreteChanged = true;
                stepRefuelsDone += 1;
                newLogMessages.push({
                  msg: `${tr.number} tankolása befejeződött az Üzemanyagkúton (+40 pont).`,
                  sev: 'success',
                });
                nextTr = { ...nextTr, refueled: true, refuelRemainingSec: 0 };
              } else {
                nextTr = { ...nextTr, refuelRemainingSec: remFuel };
              }
            }

            const nextDwell = Math.max(0, nextTr.dwellRemainingSec - simDelta);
            nextTr = { ...nextTr, dwellRemainingSec: nextDwell };

            // Turnaround ("beforgás"): flip train service number, name & category promptly after arrival
            if (
              nextTr.nextServiceNumber &&
              (nextTr.dwellSec - nextDwell >= 30 ||
                nextDwell <= Math.min(180, nextTr.dwellSec * 0.35) ||
                nextElapsed >= nextTr.schedDepartureSec - 60)
            ) {
              discreteChanged = true;
              const prevNum = nextTr.number;
              const newNum = nextTr.nextServiceNumber;
              const newName = nextTr.nextServiceName ?? nextTr.name;
              const newCategory = nextTr.nextServiceCategory ?? nextTr.category;
              newLogMessages.push({
                msg: `Forduló: ${prevNum} beforgott → ${newNum} (${newName}).`,
                sev: 'info',
              });
              nextTr = {
                ...nextTr,
                number: newNum,
                name: newName,
                category: newCategory,
                nextServiceNumber: undefined,
                nextServiceName: undefined,
                nextServiceCategory: undefined,
              };
            }

            const stObj = nextTr.assignedTrackId
              ? STATION_TRACKS_MAP.get(nextTr.assignedTrackId)
              : undefined;
            if (
              !stObj?.isSiding &&
              nextDwell <= 0 &&
              (nextTr.isThrough || nextElapsed >= nextTr.schedDepartureSec - 15)
            ) {
              discreteChanged = true;
              newLogMessages.push({
                msg: `${nextTr.number} indulásra kész (${nextTr.assignedTrackId?.replace('T', '')}. vágány).`,
                sev: 'info',
              });
              return {
                ...nextTr,
                dwellRemainingSec: 0,
                status: 'READY_TO_DEPART' as const,
              };
            }
            return nextTr;
          }

          // 5. READY_TO_DEPART -> Never depart before scheduled departure time!
          // Non-freight trains wait for Külsős FSZT ("Felhívás az indításra"); freight trains depart directly.
          if (tr.status === 'READY_TO_DEPART') {
            if (tr.isThrough || nextElapsed >= tr.schedDepartureSec) {
              const st = tr.assignedTrackId
                ? STATION_TRACKS_MAP.get(tr.assignedTrackId)
                : undefined;
              const exitRoute = routesSnapshot.find(
                (rt) =>
                  rt.routeKind !== 'SHUNT' &&
                  rt.emergencyReleaseEndsAt === undefined &&
                  !claimedRouteIds.has(rt.id) &&
                  (rt.targetPortalId === tr.destPortalId ||
                    (rt.targetBlockSignalId &&
                      SIGNALS_MAP.get(rt.targetBlockSignalId)?.portalId ===
                        tr.destPortalId)) &&
                  (rt.fromId === st?.westSignalId ||
                    rt.fromId === st?.eastSignalId)
              );

              const fsztAuthorized =
                isFreightTrain(tr) || authorizedFsztTrainIds.has(tr.id);

              if (exitRoute && fsztAuthorized) {
                const firstRouteEdge = exitRoute.edgeIds[0];
                if ((occupiedCounts.get(firstRouteEdge) ?? 0) === 0) {
                  claimedRouteIds.add(exitRoute.id);
                  const startTrackEdgeId = st?.edgeId ?? tr.currentEdgeId;
                  if (startTrackEdgeId && startTrackEdgeId !== tr.currentEdgeId) {
                    incEdgeOcc(occupiedCounts, startTrackEdgeId);
                  }
                  const startProg =
                    exitRoute.direction === tr.travelDirection
                      ? tr.edgeProgress
                      : Math.max(0.05, Math.min(0.95, 1 - tr.edgeProgress));
                  discreteChanged = true;
                  anyVisualMotion = true;
                  const finalNum = tr.nextServiceNumber ?? tr.number;
                  const finalName = tr.nextServiceNumber ? (tr.nextServiceName ?? tr.name) : tr.name;
                  const finalCat = tr.nextServiceNumber ? (tr.nextServiceCategory ?? tr.category) : tr.category;
                  if (!isFreightTrain(tr)) {
                    const dispatchClockHour = Math.floor(
                      ((((activeShift.startTimeSec + nextElapsed) % 86400) + 86400) % 86400) /
                        3600
                    );
                    const dispatchNight = dispatchClockHour < 6 || dispatchClockHour >= 19;
                    newLogMessages.push({
                      msg: `Külsős FSZT menesztette („Felhívás az indításra” · ${
                        dispatchNight ? 'zöld kézilámpa' : 'menesztőtárcsa'
                      }): ${finalNum} (${st?.code ?? tr.assignedTrackId}. vágány).`,
                      sev: 'success',
                    });
                  }
                  return {
                    ...tr,
                    number: finalNum,
                    name: finalName,
                    category: finalCat,
                    nextServiceNumber: undefined,
                    nextServiceName: undefined,
                    nextServiceCategory: undefined,
                    status: 'DEPARTING' as const,
                    activeRouteId: exitRoute.id,
                    assignedTrackId: null,
                    currentEdgeId: startTrackEdgeId,
                    remainingEdgeIds: exitRoute.edgeIds,
                    travelDirection: exitRoute.direction,
                    edgeProgress: startProg,
                    pathHistory: startTrackEdgeId
                      ? [{ edgeId: startTrackEdgeId, dir: exitRoute.direction }]
                      : [],
                    actualDepartureSec: nextElapsed,
                  };
                }
              }
            }

            const lateDelta =
              nextElapsed > tr.schedDepartureSec ? simDelta : 0;
            return lateDelta > 0
              ? { ...tr, delaySec: tr.delaySec + lateDelta }
              : tr;
          }

          // 6. SHUNTING -> Move along 1-leg or 2-leg headshunt reversal route
          if (tr.status === 'SHUNTING' && tr.currentEdgeId) {
            const nextDwell = Math.max(0, tr.dwellRemainingSec - simDelta);

            if (tr.holdingAtSignalId && !tr.activeRouteId) {
              return { ...tr, dwellRemainingSec: nextDwell };
            }

            // Brief pause at reversal headshunt before throwing next-leg switches
            if ((tr.shuntPauseRemainingSec ?? 0) > 0) {
              const remPause = Math.max(0, (tr.shuntPauseRemainingSec ?? 0) - simDelta);
              if (remPause > 0) {
                return { ...tr, dwellRemainingSec: nextDwell, shuntPauseRemainingSec: remPause };
              }
              if (tr.shuntLegsPending && tr.shuntLegsPending.length > 0) {
                const [nextLeg, ...restLegs] = tr.shuntLegsPending;
                for (const req of nextLeg.switchReqs) {
                  extraSwitchThrows.push(req);
                }
                if (tr.activeRouteId) {
                  routeSwitchUpdates.set(tr.activeRouteId, nextLeg.switchReqs);
                }
                const firstNextEdge = nextLeg.edgeIds[0];
                const restNextEdges = nextLeg.edgeIds.slice(1);
                discreteChanged = true;
                anyVisualMotion = true;

                if (firstNextEdge === tr.currentEdgeId) {
                  return {
                    ...tr,
                    dwellRemainingSec: nextDwell,
                    travelDirection: nextLeg.direction,
                    remainingEdgeIds: restNextEdges,
                    edgeProgress: nextLeg.direction === 'EAST' ? 0.04 : 0.96,
                    pathHistory: [{ edgeId: firstNextEdge, dir: nextLeg.direction }],
                    shuntLegsPending: restLegs,
                    shuntPauseRemainingSec: 0,
                  };
                }
                if ((occupiedCounts.get(firstNextEdge) ?? 0) > 0) {
                  return { ...tr, dwellRemainingSec: nextDwell, shuntPauseRemainingSec: 0.5 };
                }
                decEdgeOcc(occupiedCounts, tr.currentEdgeId);
                incEdgeOcc(occupiedCounts, firstNextEdge);
                return {
                  ...tr,
                  dwellRemainingSec: nextDwell,
                  currentEdgeId: firstNextEdge,
                  travelDirection: nextLeg.direction,
                  remainingEdgeIds: restNextEdges,
                  edgeProgress: nextLeg.direction === 'EAST' ? 0 : 1,
                  pathHistory: [{ edgeId: firstNextEdge, dir: nextLeg.direction }],
                  shuntLegsPending: restLegs,
                  shuntPauseRemainingSec: 0,
                };
              }
            }

            const hasPendingLegs = Boolean(
              tr.shuntLegsPending && tr.shuntLegsPending.length > 0
            );
            const targetTrackId = tr.shuntTargetTrackId;
            const targetSignalId = tr.shuntTargetSignalId;
            const trackObj = targetTrackId
              ? STATION_TRACKS_MAP.get(targetTrackId)
              : undefined;
            const sigTargetObj = targetSignalId
              ? SIGNALS.find((s) => s.id === targetSignalId)
              : undefined;
            const finalEdgeId =
              trackObj?.edgeId ?? sigTargetObj?.governedEdgeId ?? tr.currentEdgeId;
            const stopProg = trackObj
              ? computeCenteredStopProgress(
                  finalEdgeId,
                  tr.travelDirection,
                  getTrainScaleLengthPx(tr)
                )
              : computeDwarfStopProgress(finalEdgeId, tr.travelDirection, sigTargetObj);
            const isTargetKerti =
              !hasPendingLegs &&
              (tr.shuntTargetTrackId === 'TK1' || tr.shuntTargetTrackId === 'TK2');

            const shuntF1Penalty = slowEdgeSet.has(tr.currentEdgeId)
              ? 0.45
              : catenaryBreakEdgeSet.has(tr.currentEdgeId) && tr.propulsion !== 'DIESEL'
              ? 0.55
              : 1;

            const adv = advanceTrainAlongEdges({
              currentEdgeId: tr.currentEdgeId,
              edgeProgress: tr.edgeProgress,
              travelDirection: tr.travelDirection,
              remainingEdgeIds: tr.remainingEdgeIds,
              pathHistory: tr.pathHistory ?? [],
              distPx: 14 * shuntF1Penalty * simDelta,
              occupiedCounts,
              stopTarget: hasPendingLegs ? null : { edgeId: finalEdgeId, stopProg },
              allowTargetEdgeOccupied: isTargetKerti || Boolean(tr.couplingTargetTrainId),
            });

            if (
              adv.currentEdgeId !== tr.currentEdgeId ||
              Math.abs(adv.edgeProgress - tr.edgeProgress) > 1e-5
            ) {
              anyVisualMotion = true;
            }

            if (!hasPendingLegs && adv.arrivedAtStop) {
              discreteChanged = true;
              stepShuntsDone += 1;
              if (tr.activeRouteId) {
                routesToRemove.add(tr.activeRouteId);
              }

              if (tr.couplingTargetTrainId) {
                coupledPairs.push({ reserveId: tr.id, targetId: tr.couplingTargetTrainId });
                newLogMessages.push({
                  msg: `${tr.number} rácsatolva a célvonatra (${trackObj?.code ?? ''}. vágány · +40 pont).`,
                  sev: 'success',
                });
                return {
                  ...tr,
                  status: 'COMPLETED' as const,
                  activeRouteId: null,
                  assignedTrackId: null,
                  shuntTargetTrackId: null,
                  shuntTargetSignalId: null,
                  shuntLegsPending: [],
                  shuntPauseRemainingSec: 0,
                  currentEdgeId: null,
                  remainingEdgeIds: [],
                  pathHistory: adv.pathHistory,
                };
              }

              if (targetSignalId && !targetTrackId) {
                newLogMessages.push({
                  msg: `${tr.number} megállt a(z) ${sigTargetObj?.label ?? targetSignalId} tolatásjelző előtt.`,
                  sev: 'info',
                });
                return {
                  ...tr,
                  dwellRemainingSec: nextDwell,
                  activeRouteId: null,
                  holdingAtSignalId: targetSignalId,
                  shuntTargetSignalId: null,
                  shuntLegsPending: [],
                  shuntPauseRemainingSec: 0,
                  currentEdgeId: finalEdgeId,
                  remainingEdgeIds: [],
                  edgeProgress: stopProg,
                  pathHistory: adv.pathHistory,
                };
              }

              if (tr.detachedFromTrainId) {
                newLogMessages.push({
                  msg: `${tr.number} tárolva a(z) ${trackObj?.code ?? ''} vágányon.`,
                  sev: 'success',
                });
                return {
                  ...tr,
                  status: 'STABLED' as const,
                  activeRouteId: null,
                  assignedTrackId: targetTrackId ?? null,
                  shuntTargetTrackId: null,
                  shuntTargetSignalId: null,
                  shuntLegsPending: [],
                  shuntPauseRemainingSec: 0,
                  currentEdgeId: finalEdgeId,
                  remainingEdgeIds: [],
                  edgeProgress: stopProg,
                  pathHistory: adv.pathHistory,
                };
              }

              const isFuelArrival = targetTrackId === 'TKUT' && !tr.refueled;
              const readyNow =
                !trackObj?.isSiding &&
                nextDwell <= 0 &&
                nextElapsed >= tr.schedDepartureSec - 15;
              newLogMessages.push({
                msg: isFuelArrival
                  ? `${tr.number} beállt az Üzemanyagkútra — tankolás folyamatban.`
                  : `${tr.number} tolatással megérkezett a(z) ${trackObj?.code ?? ''} vágányra.`,
                sev: 'success',
              });
              return {
                ...tr,
                dwellRemainingSec: nextDwell,
                status: readyNow ? ('READY_TO_DEPART' as const) : ('AT_STATION' as const),
                activeRouteId: null,
                assignedTrackId: targetTrackId ?? null,
                shuntTargetTrackId: null,
                shuntTargetSignalId: null,
                shuntLegsPending: [],
                shuntPauseRemainingSec: 0,
                currentEdgeId: finalEdgeId,
                remainingEdgeIds: [],
                edgeProgress: stopProg,
                pathHistory: adv.pathHistory,
                refuelRemainingSec: isFuelArrival ? 25 : tr.refuelRemainingSec,
              };
            }

            if (hasPendingLegs && adv.reachedRouteEnd) {
              discreteChanged = true;
              return {
                ...tr,
                dwellRemainingSec: nextDwell,
                currentEdgeId: adv.currentEdgeId,
                remainingEdgeIds: [],
                edgeProgress: tr.travelDirection === 'EAST' ? 0.96 : 0.04,
                pathHistory: adv.pathHistory,
                shuntPauseRemainingSec: 1.8,
              };
            }

            return {
              ...tr,
              dwellRemainingSec: nextDwell,
              currentEdgeId: adv.currentEdgeId,
              remainingEdgeIds: adv.remainingEdgeIds,
              edgeProgress: adv.edgeProgress,
              pathHistory: adv.pathHistory,
            };
          }

          // 7. DEPARTING -> Continuous multi-edge advancement along exit route to block signal or portal
          if (tr.status === 'DEPARTING' && tr.currentEdgeId) {
            if (tr.holdingAtSignalId && !tr.activeRouteId) {
              const nextRt = routesSnapshot.find(
                (rt) =>
                  rt.routeKind !== 'SHUNT' &&
                  rt.signalIdToClear === tr.holdingAtSignalId &&
                  rt.emergencyReleaseEndsAt === undefined &&
                  !claimedRouteIds.has(rt.id)
              );
              if (nextRt && nextRt.edgeIds.length > 0) {
                const firstEdge = nextRt.edgeIds[0];
                const edgeFree =
                  firstEdge === tr.currentEdgeId ||
                  (occupiedCounts.get(firstEdge) ?? 0) === 0;
                if (edgeFree) {
                  claimedRouteIds.add(nextRt.id);
                  if (firstEdge !== tr.currentEdgeId) {
                    decEdgeOcc(occupiedCounts, tr.currentEdgeId);
                    incEdgeOcc(occupiedCounts, firstEdge);
                  }
                  discreteChanged = true;
                  anyVisualMotion = true;
                  return {
                    ...tr,
                    activeRouteId: nextRt.id,
                    holdingAtSignalId: null,
                    currentEdgeId: firstEdge,
                    remainingEdgeIds: nextRt.edgeIds.slice(1),
                    travelDirection: nextRt.direction,
                    edgeProgress: nextRt.direction === 'EAST' ? 0 : 1,
                    pathHistory: [{ edgeId: firstEdge, dir: nextRt.direction }],
                  };
                }
              }
              return { ...tr, delaySec: tr.delaySec + simDelta };
            }

            const activeRt = tr.activeRouteId ? routesById.get(tr.activeRouteId) : undefined;
            const speedMult = activeRt?.routeKind === 'CALL_ON' ? 0.55 : 1;
            const f1Penalty = slowEdgeSet.has(tr.currentEdgeId)
              ? 0.38
              : catenaryBreakEdgeSet.has(tr.currentEdgeId) && tr.propulsion !== 'DIESEL'
              ? 0.5
              : 1;
            const distPx = tr.speedMetersPerSec * 1.35 * speedMult * f1Penalty * simDelta;

            const adv = advanceTrainAlongEdges({
              currentEdgeId: tr.currentEdgeId,
              edgeProgress: tr.edgeProgress,
              travelDirection: tr.travelDirection,
              remainingEdgeIds: tr.remainingEdgeIds,
              pathHistory: tr.pathHistory ?? [],
              distPx,
              occupiedCounts,
              stopTarget: null,
            });

            if (
              adv.currentEdgeId !== tr.currentEdgeId ||
              Math.abs(adv.edgeProgress - tr.edgeProgress) > 1e-5
            ) {
              anyVisualMotion = true;
            }

            if (adv.reachedRouteEnd) {
              discreteChanged = true;
              if (tr.activeRouteId) {
                routesToRemove.add(tr.activeRouteId);
              }
              if (activeRt?.targetBlockSignalId && !activeRt.targetPortalId) {
                const sigLbl =
                  SIGNALS_MAP.get(activeRt.targetBlockSignalId)?.label ??
                  activeRt.targetBlockSignalId.replace('SIG_', '');
                newLogMessages.push({
                  msg: `${tr.number} megállt a(z) ${sigLbl} kivezető főjelző előtt (Megállj!).`,
                  sev: 'info',
                });
                return {
                  ...tr,
                  activeRouteId: null,
                  holdingAtSignalId: activeRt.targetBlockSignalId,
                  currentEdgeId: adv.currentEdgeId,
                  remainingEdgeIds: [],
                  edgeProgress: tr.travelDirection === 'EAST' ? 0.96 : 0.04,
                  pathHistory: adv.pathHistory,
                };
              }
              decEdgeOcc(occupiedCounts, adv.currentEdgeId);
              if (!tr.detachedFromTrainId) {
                stepCompletedTrains.push({
                  onTime: tr.delaySec <= 60,
                  isFreight: isFreightTrain(tr),
                  isPeak:
                    getPassengerTrafficRegime(
                      activeShift.startTimeSec + nextElapsed
                    ).kind === 'PEAK',
                });
              }
              const destCode =
                PORTALS_MAP.get(tr.destPortalId)?.code ?? '';
              newLogMessages.push({
                msg: `${tr.number} kihaladt az állomásról (${destCode} irányába).`,
                sev: 'success',
              });
              return {
                ...tr,
                status: 'COMPLETED' as const,
                activeRouteId: null,
                holdingAtSignalId: null,
                currentEdgeId: null,
                remainingEdgeIds: [],
                pathHistory: [],
              };
            }

            return {
              ...tr,
              currentEdgeId: adv.currentEdgeId,
              remainingEdgeIds: adv.remainingEdgeIds,
              edgeProgress: adv.edgeProgress,
              pathHistory: adv.pathHistory,
            };
          }

          return tr;
        });

        let updatedTrains = mappedTrains;
        if (coupledPairs.length > 0) {
          const removeIds = new Set(coupledPairs.map((p) => p.reserveId));
          const targetIds = new Set(coupledPairs.map((p) => p.targetId));
          updatedTrains = mappedTrains
            .filter((t) => !removeIds.has(t.id))
            .map((t) => {
              if (!targetIds.has(t.id)) return t;
              const nextUnits = (t.unitCount ?? 2) + 1;
              return {
                ...t,
                unitCount: nextUnits,
                lengthMeters: t.lengthMeters + 77,
                name: t.name.includes('2× FLIRT')
                  ? t.name.replace('2× FLIRT', `${nextUnits}× FLIRT`)
                  : `${t.name} (${nextUnits}× FLIRT)`,
                coupleDone: true,
                needsFlirtCouple: false,
              };
            });
        }

        trainsRef.current = updatedTrains;

        // Transition DISPATCHING FSZT units to OBSERVING_DEPARTURE once the train has physically moved
        nextFsztUnits = nextFsztUnits.map((unit) => {
          if (unit.phase !== 'DISPATCHING' || !unit.targetTrainId) {
            return unit;
          }
          const updatedTr = updatedTrains.find((t) => t.id === unit.targetTrainId);
          if (!updatedTr) {
            fsztChanged = true;
            return {
              ...unit,
              phase: 'RETURNING' as const,
              targetX: unit.homeX,
              targetY: unit.homeY,
              waypoints: findFsztPath(unit.x, unit.y, unit.homeX, unit.homeY),
              targetTrainId: null,
              targetTrackCode: null,
              phaseElapsedSec: 0,
              trainMovedConfirmed: false,
            };
          }
          if (updatedTr.status === 'DEPARTING') {
            // Keep waving vertically up-and-down until train physically moves (rolling out >= 1.2s after authorization)
            const physMoved =
              unit.phaseElapsedSec >= FSZT_DISPATCH_HOLD_MOVING_SEC ||
              (updatedTr.pathHistory?.[0]?.edgeId &&
                updatedTr.currentEdgeId !== updatedTr.pathHistory[0].edgeId);
            if (physMoved) {
              fsztChanged = true;
              return {
                ...unit,
                phase: 'OBSERVING_DEPARTURE' as const,
                phaseElapsedSec: 0,
                trainMovedConfirmed: true,
              };
            }
            if (!unit.trainMovedConfirmed) {
              fsztChanged = true;
              return {
                ...unit,
                trainMovedConfirmed: true,
              };
            }
          }
          return unit;
        });

        if (fsztChanged) {
          fsztStateRef.current = nextFsztUnits;
          setFsztState(nextFsztUnits);
          anyVisualMotion = true;
        }

        if (conductorsChanged) {
          conductorStateRef.current = nextConductors;
          setConductorState(nextConductors);
          anyVisualMotion = true;
        }

        // Utasok (Passengers walking from Állomásépület via Aluljáró -> platform, arriving >= 5 min before departure)
        const trainByIdMap = new Map(updatedTrains.map((t) => [t.id, t]));
        const entryRouteByTrainId = new Map<string, ComputedRoute>();
        for (const t of updatedTrains) {
          if (t.activeRouteId) {
            const rt = routesById.get(t.activeRouteId);
            if (rt && rt.routeKind !== 'SHUNT' && rt.targetTrackId) {
              entryRouteByTrainId.set(t.id, rt);
            }
          }
        }
        const concurrentActive = updatedTrains.filter(
          (t) =>
            t.status === 'APPROACHING' ||
            t.status === 'ENTERING' ||
            t.status === 'AT_STATION' ||
            t.status === 'READY_TO_DEPART'
        ).length;
        const absClockSec = activeShift.startTimeSec + nextElapsed;
        let nextPassengers: PassengerUnit[] = [];
        let passengersChanged = false;

        // 1. Advance existing passengers, re-path if train routed to different platform, and board before departure
        for (const p of passengerStateRef.current) {
          const tr = trainByIdMap.get(p.trainId);
          if (
            !tr ||
            tr.status === 'DEPARTING' ||
            tr.status === 'COMPLETED' ||
            tr.status === 'TERMINATED' ||
            tr.status === 'STABLED'
          ) {
            passengersChanged = true;
            continue;
          }

          const currentTrack = resolvePassengerTrackId(
            tr,
            entryRouteByTrainId.get(tr.id)
          );
          let pax = p;

          // Dynamic platform announcement change -> re-route passenger via Aluljáró
          if (currentTrack !== pax.targetTrackId) {
            const s = hashSeed(pax.id);
            const newSpot = getPassengerWaitSpot(currentTrack, s % 8, 8, s);
            pax = {
              ...pax,
              targetTrackId: currentTrack,
              waitX: newSpot.x,
              waitY: newSpot.y,
              phase: 'WALKING_TO_PLATFORM',
              waypoints: findPassengerPath(
                pax.x,
                pax.y,
                newSpot.x,
                newSpot.y
              ),
            };
            passengersChanged = true;
          }

          const trainAtTargetPlatform =
            (tr.status === 'AT_STATION' || tr.status === 'READY_TO_DEPART') &&
            tr.assignedTrackId === pax.targetTrackId;

          const stopSec = tr.actualArrivalSec ?? nextElapsed;
          const stopWindow = Math.max(
            4,
            tr.schedDepartureSec - 4 - stopSec,
            Math.min(12, tr.dwellRemainingSec * 0.75)
          );
          const boardFrac = Math.max(0.03, Math.min(0.94, pax.boardAtOffsetSec / 100));
          const boardTriggerSec = stopSec + boardFrac * stopWindow;
          const readyToBoardNow =
            trainAtTargetPlatform &&
            (nextElapsed >= boardTriggerSec ||
              nextElapsed >= tr.schedDepartureSec - 4);

          if (pax.phase === 'BOARDING') {
            if (!trainAtTargetPlatform) {
              // Train left or shunted away; wait back on platform
              nextPassengers.push({
                ...pax,
                phase: 'WAITING_AT_PLATFORM',
                x: pax.waitX,
                y: pax.waitY,
              });
              passengersChanged = true;
              continue;
            }
            const stTrack = STATION_TRACKS_MAP.get(pax.targetTrackId);
            const doorY = stTrack?.y ?? pax.waitY;
            const doorX = stTrack
              ? Math.max(stTrack.xStart + 22, Math.min(stTrack.xEnd - 22, pax.waitX))
              : pax.waitX;
            const advDoor = advanceAlongWaypoints(
              pax.x,
              pax.y,
              [{ x: doorX, y: doorY }],
              Math.max(12, pax.speedPxPerSec * 0.8) * simDelta
            );
            passengersChanged = true;
            if (advDoor.arrived) {
              // Boarded into train
              continue;
            }
            nextPassengers.push({
              ...pax,
              x: advDoor.x,
              y: advDoor.y,
            });
            continue;
          }

          if (readyToBoardNow && pax.phase === 'WAITING_AT_PLATFORM') {
            passengersChanged = true;
            nextPassengers.push({
              ...pax,
              phase: 'BOARDING',
              waypoints: [],
            });
            continue;
          }

          if (pax.phase === 'WALKING_TO_PLATFORM') {
            const pathPts =
              pax.waypoints.length > 0
                ? pax.waypoints
                : findPassengerPath(pax.x, pax.y, pax.waitX, pax.waitY);
            const adv = advanceAlongWaypoints(
              pax.x,
              pax.y,
              pathPts,
              pax.speedPxPerSec * simDelta
            );
            passengersChanged = true;
            if (adv.arrived) {
              nextPassengers.push({
                ...pax,
                x: pax.waitX,
                y: pax.waitY,
                waypoints: [],
                phase: readyToBoardNow ? 'BOARDING' : 'WAITING_AT_PLATFORM',
              });
            } else {
              nextPassengers.push({
                ...pax,
                x: adv.x,
                y: adv.y,
                waypoints: adv.remaining,
              });
            }
          } else {
            nextPassengers.push(pax);
          }
        }

        // 2. Spawn passengers for upcoming passenger trains scaled clearly by traffic regime
        if (nextPassengers.length < 185) {
          for (const tr of updatedTrains) {
            if (isFreightTrain(tr)) continue;
            if (tr.detachedFromTrainId || tr.shouldStableIfIdle) continue;
            if (
              tr.status !== 'SCHEDULED' &&
              tr.status !== 'APPROACHING' &&
              tr.status !== 'ENTERING' &&
              tr.status !== 'AT_STATION' &&
              tr.status !== 'READY_TO_DEPART'
            ) {
              continue;
            }
            const timeToDep = tr.schedDepartureSec - nextElapsed;
            // Consider departures within next ~19 minutes so early passengers can already wait on the platform too
            if (timeToDep > 1140 || timeToDep < 18) continue;

            const count = getPassengerTargetCount(
              absClockSec,
              tr,
              concurrentActive
            );
            const regimeKind = getPassengerTrafficRegime(absClockSec).kind;
            const spawnStepSec = regimeKind === 'PEAK' ? 14 : 22;
            const targetTrack = resolvePassengerTrackId(
              tr,
              entryRouteByTrainId.get(tr.id)
            );

            for (let i = 0; i < count; i++) {
              if (nextPassengers.length >= 195) break;
              const paxKey = `${tr.id}#${i}`;
              if (spawnedPassengerKeysRef.current.has(paxKey)) continue;

              const seedVal = hashSeed(paxKey);
              const waitSpot = getPassengerWaitSpot(
                targetTrack,
                i,
                count,
                seedVal
              );
              const speed = 17.5 + (seedVal % 5); // 17.5..21.5 px/s
              // Spawn inside Állomásépület hall (Track 1: doors x=640..705; Aluljáró tracks: underpass entry x=680..692)
              const startX =
                targetTrack === 'T01'
                  ? 640 + (seedVal % 65)
                  : 680 + (seedVal % 12);
              const startY = 826;
              const waypoints = findPassengerPath(
                startX,
                startY,
                waitSpot.x,
                waitSpot.y
              );
              const dist = computeWaypointsLength(startX, startY, waypoints);
              const walkSec = dist / speed;
              // Some early passengers already wait on the platform; others walk from Állomásépület via Aluljáró arriving >= 5 min early
              const isEarlyWaiter = i % 3 === 0;
              const arrivalLead = isEarlyWaiter
                ? 520 + (seedVal % 360)
                : 308 + ((count - 1 - i) * spawnStepSec + (seedVal % 14));
              const spawnSec = isEarlyWaiter
                ? tr.schedDepartureSec - arrivalLead
                : tr.schedDepartureSec - (arrivalLead + walkSec);

              if (nextElapsed < spawnSec) continue;

              spawnedPassengerKeysRef.current.add(paxKey);
              passengersChanged = true;

              const boardFracPct = 3 + ((seedVal + i * 19) % 90);
              const trainAtPlatformNow =
                (tr.status === 'AT_STATION' || tr.status === 'READY_TO_DEPART') &&
                tr.assignedTrackId === targetTrack;
              const stopSecNow = tr.actualArrivalSec ?? nextElapsed;
              const stopWindowNow = Math.max(
                4,
                tr.schedDepartureSec - 4 - stopSecNow,
                Math.min(12, tr.dwellRemainingSec * 0.75)
              );
              const alreadyBoarded =
                trainAtPlatformNow &&
                nextElapsed >=
                  stopSecNow + (boardFracPct / 100) * stopWindowNow + 4;
              if (alreadyBoarded) continue;

              // Early platform waiters or time-skipped trains start waiting directly on the platform
              const alreadyOnPlatform =
                isEarlyWaiter || nextElapsed >= tr.schedDepartureSec - 300;
              nextPassengers.push({
                id: paxKey,
                trainId: tr.id,
                targetTrackId: targetTrack,
                phase: alreadyOnPlatform
                  ? 'WAITING_AT_PLATFORM'
                  : 'WALKING_TO_PLATFORM',
                x: alreadyOnPlatform ? waitSpot.x : startX,
                y: alreadyOnPlatform ? waitSpot.y : startY,
                waitX: waitSpot.x,
                waitY: waitSpot.y,
                waypoints: alreadyOnPlatform ? [] : waypoints,
                speedPxPerSec: speed,
                coatColor:
                  PASSENGER_COAT_COLORS[seedVal % PASSENGER_COAT_COLORS.length],
                hasBag: seedVal % 3 === 0,
                boardAtOffsetSec: boardFracPct,
              });
            }
          }
        }

        if (passengersChanged) {
          passengerStateRef.current = nextPassengers;
          setPassengerState(nextPassengers);
          anyVisualMotion = true;
        }

        if (anyVisualMotion || discreteChanged) {
          setTrains(updatedTrains);
        }

        if (extraSwitchThrows.length > 0) {
          setSwitchPositions((prevSw) => {
            const nextSw = { ...prevSw };
            for (const req of extraSwitchThrows) {
              nextSw[req.switchId] = req.position;
            }
            switchPositionsRef.current = nextSw;
            return nextSw;
          });
        }

        if (routesToRemove.size > 0 || routeSwitchUpdates.size > 0) {
          setActiveRoutes((prevRoutes) => {
            const filtered = prevRoutes
              .filter((rt) => !routesToRemove.has(rt.id))
              .map((rt) => {
                const swUpd = routeSwitchUpdates.get(rt.id);
                return swUpd ? { ...rt, switchReqs: swUpd } : rt;
              });
            activeRoutesRef.current = filtered;
            return filtered;
          });
        }

        if (anyBell) {
          soundEngine.playApproachBell();
        }
        if (anyDispatchWhistle) {
          soundEngine.playDispatchWhistle();
        }

        for (const item of newLogMessages) {
          appendLog(nextElapsed, item.msg, item.sev, item.cat ?? 'TRAFFIC');
        }

        if (
          stepRefuelsDone > 0 ||
          stepShuntsDone > 0 ||
          coupledPairs.length > 0 ||
          stepCompletedTrains.length > 0
        ) {
          recordAchievementRef.current((s) => {
            let streak = s.onTimeStreak;
            let bestStreak = s.bestOnTimeStreak;
            let freightAdd = 0;
            let peakAdd = 0;
            for (const c of stepCompletedTrains) {
              if (c.onTime) {
                streak += 1;
                if (streak > bestStreak) bestStreak = streak;
              } else {
                streak = 0;
              }
              if (c.isFreight) freightAdd += 1;
              if (c.isPeak) peakAdd += 1;
            }
            return {
              ...s,
              refuelsCompleted: s.refuelsCompleted + stepRefuelsDone,
              shuntsCompleted: s.shuntsCompleted + stepShuntsDone,
              flirtCouples: s.flirtCouples + coupledPairs.length,
              trainsDispatched: s.trainsDispatched + stepCompletedTrains.length,
              onTimeStreak: streak,
              bestOnTimeStreak: bestStreak,
              freightDispatched: s.freightDispatched + freightAdd,
              peakTrainsDispatched: s.peakTrainsDispatched + peakAdd,
            };
          });
        }

        if (discreteChanged) {
          const mainTrains = updatedTrains.filter((t) => !t.detachedFromTrainId);
          const allDone =
            mainTrains.length > 0 &&
            mainTrains.every(
              (t) =>
                t.status === 'COMPLETED' ||
                t.status === 'TERMINATED' ||
                t.status === 'STABLED'
            );
          if (allDone) {
            setPhase('SHIFT_COMPLETE');
          }
        }

        // Sync UI panels/clock at ~5 Hz or immediately on discrete state changes
        if (discreteChanged || now - lastUiSyncMs >= 200) {
          lastUiSyncMs = now;
          setSimElapsedSec(nextElapsed);
          setUiTrains(updatedTrains);
        }
      }

      rafId = window.requestAnimationFrame(stepFrame);
    };

    rafId = window.requestAnimationFrame(stepFrame);
    return () => window.cancelAnimationFrame(rafId);
  }, [phase, simSpeed, appendLog]);

  // Post-tick automation: Stored Routes + KÖFI auto-routing + periodic Replay Snapshots
  useEffect(() => {
    if (phase !== 'PLAYING') return;

    // 1. Periodic replay frame every 5 sim-seconds
    if (simElapsedSec - lastSnapshotSecRef.current >= 5) {
      captureSnapshot();
    }

    // 1b. Tick Specialist Crew ETA & Repair Timers + Auto Random Fault Generator
    const incDt = Math.max(0, simElapsedSec - lastIncidentTickSecRef.current);
    lastIncidentTickSecRef.current = simElapsedSec;
    if (incDt > 0 && faultsRef.current.incidents.length > 0) {
      let incChanged = false;
      const incLogs: Array<{ msg: string; sev: LogEntry['severity'] }> = [];
      let incBanner: string | null = null;
      let incBell = false;
      let incSuccess = false;

      const updatedIncidents = faultsRef.current.incidents.map((inc) => {
        const crewLabel =
          inc.crewType === 'FELSOVEZETEK'
            ? 'Felsővezetéki szakszolgálat'
            : inc.crewType === 'BIZTBER'
            ? 'Biztber szakszolgálat'
            : 'Pályafenntartási szakszolgálat';
        const isTargetExcluded =
          inc.targetType === 'TRACK'
            ? exclusionsRef.current.tracks.includes(inc.targetId)
            : exclusionsRef.current.switches.includes(inc.targetId);

        if (inc.phase === 'CREW_DISPATCHED') {
          incChanged = true;
          const nextEta = Math.max(0, inc.etaRemainingSec - incDt);
          if (nextEta <= 0) {
            if (isTargetExcluded) {
              incBell = true;
              const m = `${crewLabel} megérkezett (${inc.label}) és megkezdte a javítást!`;
              incLogs.push({ msg: m, sev: 'info' });
              incBanner = m;
              return { ...inc, etaRemainingSec: 0, phase: 'REPAIRING' as const };
            }
            incBell = true;
            const m = `${crewLabel} kiért (${inc.label}) — a javításhoz zárd ki a(z) ${inc.targetType === 'TRACK' ? 'vágányt' : 'váltót'}!`;
            incLogs.push({ msg: m, sev: 'warning' });
            incBanner = m;
            return { ...inc, etaRemainingSec: 0, phase: 'WAITING_EXCLUSION' as const };
          }
          return { ...inc, etaRemainingSec: nextEta };
        }

        if (inc.phase === 'WAITING_EXCLUSION' && isTargetExcluded) {
          incChanged = true;
          incBell = true;
          const m = `Kizárás megtörtént (${inc.label}) — a ${crewLabel.toLowerCase()} megkezdte a helyreállítást!`;
          incLogs.push({ msg: m, sev: 'info' });
          incBanner = m;
          return { ...inc, phase: 'REPAIRING' as const };
        }

        if (inc.phase === 'REPAIRING') {
          incChanged = true;
          if (!isTargetExcluded) {
            return { ...inc, phase: 'WAITING_EXCLUSION' as const };
          }
          const nextRep = Math.max(0, inc.repairRemainingSec - incDt);
          if (nextRep <= 0) {
            incSuccess = true;
            const m = `${crewLabel} végzett a(z) ${inc.label} javításával! Oldd fel a kizárást (nyisd meg újra)!`;
            incLogs.push({ msg: m, sev: 'success' });
            incBanner = m;
            return { ...inc, repairRemainingSec: 0, phase: 'REPAIRED' as const };
          }
          return { ...inc, repairRemainingSec: nextRep };
        }

        return inc;
      });

      if (incChanged) {
        setFaults((prev) => ({ ...prev, incidents: updatedIncidents }));
        if (incSuccess) soundEngine.playRouteLocked();
        else if (incBell) soundEngine.playApproachBell();
        if (incBanner) setStatusBanner(incBanner);
        for (const l of incLogs) {
          appendLog(simElapsedSec, l.msg, l.sev, 'FAULT');
        }
      }
    }

    if (autoFaultsEnabledRef.current && simElapsedSec >= nextAutoFaultSecRef.current) {
      nextAutoFaultSecRef.current = simElapsedSec + 900;
      const crossingFaultCount = Object.values(crossingsRef.current).filter((c) => c.faulty).length;
      const totalActive =
        faultsRef.current.axleCounterEdges.length +
        faultsRef.current.signals.length +
        faultsRef.current.incidents.length +
        crossingFaultCount;
      if (totalActive === 0) {
        triggerRandomFault('ANY', true);
      }
    }

    // 2. Stored routes (Vágányút-tárolás) FIFO activation
    if (storedRoutesRef.current.length > 0) {
      const fulfilledIds: string[] = [];
      for (const sr of storedRoutesRef.current) {
        const ok = attemptSetRoute(sr.fromSignalId, sr.toTargetId, {
          routeKind: sr.routeKind,
          silentIfBlocked: true,
        });
        if (ok) {
          fulfilledIds.push(sr.id);
        }
      }
      if (fulfilledIds.length > 0) {
        setStoredRoutes((prev) => prev.filter((sr) => !fulfilledIds.includes(sr.id)));
      }
    }

    // 3. KÖFI remote auto-dispatcher every ~2 sim-seconds
    if (
      controlModeRef.current === 'KOFI' &&
      simElapsedSec - lastKofiCheckSecRef.current >= 2
    ) {
      lastKofiCheckSecRef.current = simElapsedSec;
      const excludedTrackSet = new Set(exclusionsRef.current.tracks);
      const occupiedTracks = new Set(
        trainsRef.current
          .filter(
            (t) =>
              t.assignedTrackId &&
              (t.status === 'AT_STATION' ||
                t.status === 'READY_TO_DEPART' ||
                t.status === 'STABLED' ||
                t.status === 'ENTERING' ||
                t.status === 'SHUNTING')
          )
          .map((t) => t.assignedTrackId!)
      );

      // KÖFI Exit first (free up platform tracks & advance trains holding at EAST BLOCK signals)
      const holdingDepartures = trainsRef.current.filter(
        (t) => t.status === 'DEPARTING' && Boolean(t.holdingAtSignalId)
      );
      for (const tr of holdingDepartures) {
        if (!tr.holdingAtSignalId) continue;
        attemptSetRoute(tr.holdingAtSignalId, tr.destPortalId, {
          routeKind: 'TRAIN',
          silentIfBlocked: true,
        });
      }

      const readyDepartures = trainsRef.current.filter(
        (t) => t.status === 'READY_TO_DEPART' && t.assignedTrackId
      );
      for (const tr of readyDepartures) {
        const st = STATION_TRACKS.find((s) => s.id === tr.assignedTrackId);
        const destP = PORTALS.find((p) => p.id === tr.destPortalId);
        if (!st || !destP) continue;
        const exitSigId = destP.directionOut === 'WEST' ? st.westSignalId : st.eastSignalId;
        if (!exitSigId) continue;
        attemptSetRoute(exitSigId, tr.destPortalId, {
          routeKind: 'TRAIN',
          silentIfBlocked: true,
        });
      }

      // KÖFI Entry (includes APPROACHING trains + trains holding at WEST BLOCK signals + T07 88m)
      const seenPortals = new Set<string>();
      const approachingList = [...trainsRef.current]
        .filter(
          (t) =>
            t.status === 'APPROACHING' ||
            (t.status === 'ENTERING' && Boolean(t.holdingAtSignalId))
        )
        .sort((a, b) => a.approachTimeSec - b.approachTimeSec);

      for (const tr of approachingList) {
        const portal = PORTALS.find((p) => p.id === tr.originPortalId);
        if (!portal) continue;
        const entrySigId = tr.holdingAtSignalId ?? portal.entrySignalId;
        if (!tr.holdingAtSignalId) {
          if (seenPortals.has(tr.originPortalId)) continue;
          seenPortals.add(tr.originPortalId);
        }
        if (
          activeRoutesRef.current.some(
            (r) => r.signalIdToClear === entrySigId
          )
        ) {
          continue;
        }
        if (
          (tr.isThrough || (tr.dwellSec === 0 && tr.category === 'TEHER')) &&
          attemptSetRoute(entrySigId, tr.destPortalId, {
            routeKind: 'TRAIN',
            silentIfBlocked: true,
          })
        ) {
          continue;
        }
        const brokenCatenaryTracks = new Set(
          faultsRef.current.incidents
            .filter((i) => i.kind === 'CATENARY_BREAK')
            .map((i) => i.targetId)
        );
        const slowTracks = new Set(
          faultsRef.current.incidents
            .filter((i) => i.kind === 'TRACK_SLOW_ORDER')
            .map((i) => i.targetId)
        );

        const candidates = STATION_TRACKS.filter((st) => {
          if (st.isSiding || excludedTrackSet.has(st.id) || occupiedTracks.has(st.id)) {
            return false;
          }
          if (brokenCatenaryTracks.has(st.id) && tr.propulsion !== 'DIESEL') {
            return false;
          }
          if (tr.category !== 'TEHER' && !st.hasPlatform) return false;
          const effLen =
            tr.category !== 'TEHER' && st.passengerLength
              ? st.passengerLength
              : st.usableLength;
          return effLen >= tr.lengthMeters;
        }).sort((a, b) => {
          const aSlow = slowTracks.has(a.id) ? 1 : 0;
          const bSlow = slowTracks.has(b.id) ? 1 : 0;
          if (aSlow !== bSlow) return aSlow - bSlow;
          if (a.id === tr.preferredTrack) return -1;
          if (b.id === tr.preferredTrack) return 1;
          if (tr.category === 'TEHER') {
            return (a.passengerPreferred ? 1 : 0) - (b.passengerPreferred ? 1 : 0);
          }
          return (b.passengerPreferred ? 1 : 0) - (a.passengerPreferred ? 1 : 0);
        });
        for (const cand of candidates) {
          if (
            attemptSetRoute(entrySigId, cand.id, {
              routeKind: 'TRAIN',
              silentIfBlocked: true,
            })
          ) {
            occupiedTracks.add(cand.id);
            break;
          }
        }
      }

      // KÖFI Shunting: split surplus FLIRTs, refuel diesels at TKUT, stable idle units, recall to platform before departure
      let kofiShuntDispatched = false;
      const line6Active = isLine6FreightActiveNow(trainsRef.current, simElapsedSec);
      const standingAtStation = trainsRef.current.filter(
        (t) => t.status === 'AT_STATION' && t.assignedTrackId && !t.detachedFromTrainId
      );

      for (const tr of standingAtStation) {
        if (kofiShuntDispatched) break;
        const st = STATION_TRACKS.find((s) => s.id === tr.assignedTrackId);
        if (!st) continue;
        const timeToDep = tr.schedDepartureSec - simElapsedSec;

        // A. Recall from siding back to platform ~210s before departure
        if (st.isSiding && timeToDep <= 210) {
          if (st.id === 'TKUT' && !tr.refueled) continue;
          const platformTargets = STATION_TRACKS.filter((cand) => {
            if (cand.isSiding || !cand.hasPlatform) return false;
            if (excludedTrackSet.has(cand.id) || occupiedTracks.has(cand.id)) return false;
            const effLen = cand.passengerLength ?? cand.usableLength;
            return effLen >= tr.lengthMeters;
          }).sort((a, b) => {
            if (a.id === tr.preferredTrack) return -1;
            if (b.id === tr.preferredTrack) return 1;
            return (b.passengerPreferred ? 1 : 0) - (a.passengerPreferred ? 1 : 0);
          });
          for (const pt of platformTargets) {
            if (handleQuickShuntTrain(tr, pt.id, { silentIfBlocked: true })) {
              kofiShuntDispatched = true;
              break;
            }
          }
          continue;
        }

        // B. Couple +1x FLIRT reserve unit from Kerti 1/2 onto peak-start Z30
        if (
          !st.isSiding &&
          tr.needsFlirtCouple &&
          !tr.coupleDone &&
          handleCoupleFlirtUnit(tr, undefined, { silentIfBlocked: true })
        ) {
          kofiShuntDispatched = true;
          continue;
        }

        // B2. Split surplus FLIRT unit off multi-unit FLIRT train onto Kerti 1 / 2
        if (
          !st.isSiding &&
          tr.emuModel === 'FLIRT' &&
          (tr.unitCount ?? 1) >= 2 &&
          (tr.surplusFlirtUnits ?? 0) > 0 &&
          !tr.splitDone
        ) {
          for (const kid of ['TK1', 'TK2'] as const) {
            if (handleSplitFlirtUnit(tr, kid, { silentIfBlocked: true })) {
              kofiShuntDispatched = true;
              break;
            }
          }
          if (kofiShuntDispatched) continue;
        }

        // C. Send diesel DMUs needing refuel to Üzemanyagkút (TKUT) if enough layover
        if (
          !st.isSiding &&
          tr.propulsion === 'DIESEL' &&
          tr.needsRefuel &&
          !tr.refueled &&
          timeToDep > 220 &&
          !occupiedTracks.has('TKUT') &&
          !excludedTrackSet.has('TKUT')
        ) {
          if (handleQuickShuntTrain(tr, 'TKUT', { silentIfBlocked: true })) {
            kofiShuntDispatched = true;
            continue;
          }
        }

        // D. Stable idle/refueled EMUs & diesels off platforms onto sidings (TK1/TK2, T6K, T16..T25)
        const shouldMoveOffPlatformOrFuel =
          (st.id === 'TKUT' && Boolean(tr.refueled) && timeToDep > 160) ||
          (!st.isSiding && Boolean(tr.shouldStableIfIdle) && timeToDep > 280);

        if (shouldMoveOffPlatformOrFuel) {
          const sidingTargets: string[] = [];
          if (tr.propulsion === 'DIESEL') {
            if (
              !line6Active &&
              !occupiedTracks.has('T6K') &&
              !excludedTrackSet.has('T6K') &&
              (switchPositionsRef.current['Ks6K'] ?? 'N') === 'R'
            ) {
              sidingTargets.push('T6K');
            }
          }
          if (tr.rollingStock === 'EMU') {
            for (const kid of ['TK1', 'TK2'] as const) {
              if (!excludedTrackSet.has(kid) && canAcceptOnKerti(kid, tr, trainsRef.current).ok) {
                sidingTargets.push(kid);
              }
            }
          }
          for (const sid of STATION_TRACKS) {
            if (
              sid.isSiding &&
              !sid.isFuelDepot &&
              !sid.isDieselHoldTrack &&
              sid.id !== 'TK1' &&
              sid.id !== 'TK2' &&
              !occupiedTracks.has(sid.id) &&
              !excludedTrackSet.has(sid.id) &&
              sid.usableLength >= tr.lengthMeters
            ) {
              sidingTargets.push(sid.id);
            }
          }
          for (const targetId of sidingTargets) {
            if (handleQuickShuntTrain(tr, targetId, { silentIfBlocked: true })) {
              kofiShuntDispatched = true;
              break;
            }
          }
        }
      }
    }
  }, [
    phase,
    simElapsedSec,
    attemptSetRoute,
    captureSnapshot,
    handleQuickShuntTrain,
    handleSplitFlirtUnit,
    handleCoupleFlirtUnit,
  ]);

  // Score calculation & persistence on completion
  const shiftStats = useMemo(() => {
    const completed = uiTrains.filter(
      (t) =>
        !t.detachedFromTrainId &&
        (t.status === 'COMPLETED' || t.status === 'TERMINATED' || t.status === 'STABLED')
    );
    const totalDelaySec = uiTrains.reduce((acc, t) => acc + t.delaySec, 0);
    const totalDelayMin = Math.round(totalDelaySec / 60);
    const onTimeCount = completed.filter((t) => t.delaySec <= 90).length;
    const punctualityPct =
      completed.length > 0
        ? Math.round((onTimeCount / completed.length) * 100)
        : 100;

    let rawScore = 0;
    for (const t of completed) {
      const base = t.category === 'IC' ? 140 : 100;
      const bonus = t.delaySec <= 60 ? 30 : 0;
      const refuelBonus = t.refueled ? 40 : 0;
      const splitBonus = t.splitDone ? 40 : 0;
      const coupleBonus = t.coupleDone ? 40 : 0;
      const penalty = Math.min(90, Math.floor(t.delaySec / 30) * 10);
      rawScore += base + bonus + refuelBonus + splitBonus + coupleBonus - penalty;
    }

    const grade =
      punctualityPct >= 90
        ? 'Kiváló (I. osztályú)'
        : punctualityPct >= 75
        ? 'Megfelelő (II. osztályú)'
        : 'Gyakorlandó';

    return {
      completedCount: completed.length,
      totalDelayMin,
      punctualityPct,
      score: Math.max(0, rawScore + faultBonusScore),
      grade,
    };
  }, [uiTrains, faultBonusScore]);

  useEffect(() => {
    if (phase !== 'SHIFT_COMPLETE') return;
    if (!shiftAchievementRecordedRef.current) {
      shiftAchievementRecordedRef.current = true;
      recordAchievementEvent(
        (s) => ({
          ...s,
          gradeAShifts:
            s.gradeAShifts + (shiftStats.punctualityPct >= 90 ? 1 : 0),
          fullDayCompleted:
            s.fullDayCompleted +
            (activeShift.id === 'shift_full_day' ? 1 : 0),
        }),
        activeShift.id
      );
    }
    setRecords((prev) => {
      const existing = prev[activeShift.id];
      if (existing && existing.bestScore >= shiftStats.score) {
        return prev;
      }
      const updated: Record<string, ShiftRecord> = {
        ...prev,
        [activeShift.id]: {
          shiftId: activeShift.id,
          bestScore: shiftStats.score,
          bestPunctuality: shiftStats.punctualityPct,
          trainsCompleted: shiftStats.completedCount,
          grade: shiftStats.grade,
          achievedAt: new Date().toISOString(),
        },
      };
      saveRecords(updated);
      return updated;
    });
  }, [phase, activeShift.id, shiftStats, recordAchievementEvent]);

  const selectedTrain = useMemo(
    () => uiTrains.find((t) => t.id === selectedTrainId) ?? null,
    [uiTrains, selectedTrainId]
  );

  const nextScheduledTrain = useMemo(() => {
    const upcoming = uiTrains
      .filter((t) => t.status === 'SCHEDULED')
      .sort((a, b) => a.approachTimeSec - b.approachTimeSec);
    return upcoming[0] ?? null;
  }, [uiTrains]);

  const hasActiveTraffic = useMemo(
    () =>
      uiTrains.some(
        (t) =>
          t.status === 'APPROACHING' ||
          t.status === 'ENTERING' ||
          t.status === 'AT_STATION' ||
          t.status === 'READY_TO_DEPART' ||
          t.status === 'SHUNTING' ||
          t.status === 'DEPARTING'
      ),
    [uiTrains]
  );

  const canSkipIdleTime = Boolean(
    !hasActiveTraffic &&
      nextScheduledTrain &&
      nextScheduledTrain.approachTimeSec - simElapsedSec > 20
  );

  const handleSkipToNextTrain = useCallback(() => {
    if (!canSkipIdleTime || !nextScheduledTrain) return;
    const targetElapsed = Math.max(
      simElapsedRef.current,
      nextScheduledTrain.approachTimeSec - 8
    );
    const targetClock = formatClock(
      activeShift.startTimeSec + nextScheduledTrain.approachTimeSec
    );
    simElapsedRef.current = targetElapsed;
    setSimElapsedSec(targetElapsed);
    if (nextAutoFaultSecRef.current <= targetElapsed) {
      nextAutoFaultSecRef.current = targetElapsed + 900;
    }
    setPassengerState([]);
    passengerStateRef.current = [];
    setConductorState([]);
    conductorStateRef.current = [];
    spawnedPassengerKeysRef.current = new Set();
    soundEngine.playRelayClick();
    const msg = `Időátlépés: következő előjelző ${targetClock}-kor (${nextScheduledTrain.number}).`;
    setStatusBanner(msg);
    appendLog(targetElapsed, msg, 'info');
  }, [canSkipIdleTime, nextScheduledTrain, activeShift.startTimeSec, appendLog]);

  const handleSelectTrainFromUI = useCallback(
    (id: string) => {
      setSelectedTrainId(id);
      setSelectedCrossingId(null);
      setDesktopRailTab((prev) => (prev === 'TIMETABLE' ? 'INSPECTOR' : prev));
      setDesktopRailOpen(true);
      setTabletSheet('INSPECTOR');
      const tr = trainsRef.current.find((t) => t.id === id);
      if (tr?.status === 'APPROACHING') {
        const p = PORTALS_MAP.get(tr.originPortalId);
        if (p) setSelectedStartSignalId(p.entrySignalId);
      } else if (
        tr &&
        (tr.status === 'AT_STATION' || tr.status === 'READY_TO_DEPART') &&
        tr.assignedTrackId
      ) {
        const st = STATION_TRACKS_MAP.get(tr.assignedTrackId);
        const destP = PORTALS_MAP.get(tr.destPortalId);
        const sigId =
          destP?.directionOut === 'WEST' ? st?.westSignalId : st?.eastSignalId;
        if (sigId) setSelectedStartSignalId(sigId);
      } else if (tr && tr.status === 'SHUNTING' && !tr.activeRouteId) {
        const sigId =
          tr.holdingAtSignalId ??
          SIGNALS.find(
            (s) => s.kind === 'SHUNT' && s.governedEdgeId === tr.currentEdgeId
          )?.id;
        if (sigId) {
          setRouteMode('SHUNT');
          setSelectedStartSignalId(sigId);
        }
      }
    },
    []
  );

  const handleClearSelection = useCallback(() => {
    setSelectedStartSignalId(null);
    setSelectedSwitchId(null);
    setSelectedTrackId(null);
    setSelectedTrainId(null);
    setSelectedCrossingId(null);
    setTabletSheet('MAP');
  }, []);

  const handleSelectStartSignalById = useCallback(
    (sigId: string) => {
      const sig = SIGNALS_MAP.get(sigId);
      if (sig) handleSelectSignal(sig);
    },
    [handleSelectSignal]
  );

  const handleOpenReplay = useCallback(() => {
    setShowReplay(true);
  }, []);

  const isDark = theme === 'dark';
  const simClockHour = Math.floor(
    ((((activeShift.startTimeSec + simElapsedSec) % 86400) + 86400) % 86400) / 3600
  );
  const isNightDispatch = simClockHour < 6 || simClockHour >= 19;
  const totalFaultCount =
    faults.axleCounterEdges.length +
    faults.signals.length +
    faults.incidents.length +
    Object.values(crossings).filter((c) => c.faulty).length;
  const activeTrainCount = uiTrains.filter(
    (t) =>
      t.status !== 'COMPLETED' &&
      t.status !== 'TERMINATED' &&
      t.status !== 'STABLED'
  ).length;
  const hasAnySelection = Boolean(
    selectedStartSignalId ||
      selectedTrain ||
      selectedTrackId ||
      selectedSwitchId ||
      selectedCrossingId
  );

  const inspectorElement = (
    <InspectorPanel
      theme={theme}
      logs={logs}
      shiftStartSec={activeShift.startTimeSec}
      simElapsedSec={simElapsedSec}
      routeMode={routeMode}
      controlMode={controlMode}
      activeRoutes={activeRoutes}
      storedRoutes={storedRoutes}
      switchPositions={switchPositions}
      exclusions={exclusions}
      faults={faults}
      crossings={crossings}
      auxSystems={auxSystems}
      fsztState={fsztState}
      conductorState={conductorState}
      passengerState={passengerState}
      virAnnouncement={virAnnouncement}
      selectedTrain={selectedTrain}
      selectedStartSignalId={selectedStartSignalId}
      selectedTrackId={selectedTrackId}
      selectedSwitchId={selectedSwitchId}
      selectedCrossingId={selectedCrossingId}
      trains={uiTrains}
      onQuickRouteEntry={handleQuickRouteEntry}
      onQuickRouteThrough={handleQuickRouteThrough}
      onQuickRouteExit={handleQuickRouteExit}
      onQuickSignalRoute={(fromId, toId) =>
        attemptSetRoute(fromId, toId, { routeKind: 'TRAIN' })
      }
      onStoreRoute={handleStoreRoute}
      onCancelStoredRoute={handleCancelStoredRoute}
      onTriggerCallOn={handleTriggerCallOn}
      onQuickShuntTrain={handleQuickShuntTrain}
      onSplitFlirtUnit={handleSplitFlirtUnit}
      onCoupleFlirtUnit={handleCoupleFlirtUnit}
      onStartShuntFromTrack={handleStartShuntFromTrack}
      onToggleSwitch={handleToggleSwitch}
      onCancelRoute={handleCancelRoute}
      onSelectStartSignal={handleSelectStartSignalById}
      onToggleTrackExclusion={handleToggleTrackExclusion}
      onToggleSwitchExclusion={handleToggleSwitchExclusion}
      onToggleSignalExclusion={handleToggleSignalExclusion}
      onResetAxleCounterFault={handleResetAxleCounterFault}
      onAcknowledgeSignalFault={handleAcknowledgeSignalFault}
      onToggleCrossingManual={handleToggleCrossingManual}
      onAcknowledgeCrossingFault={handleAcknowledgeCrossingFault}
      onToggleControlMode={handleToggleControlMode}
      onToggleAuxSystem={handleToggleAuxSystem}
      autoFaultsEnabled={autoFaultsEnabled}
      onToggleAutoFaults={handleToggleAutoFaults}
      onSimulateFault={handleSimulateFault}
      onDispatchCrew={handleDispatchCrew}
      onClearSelection={handleClearSelection}
      onOpenReplay={handleOpenReplay}
    />
  );

  return (
    <div
      className={`h-dvh w-screen flex flex-col overflow-hidden ${
        isDark ? 'bg-[#0B1117] text-slate-100' : 'bg-[#ECE9E2] text-slate-900'
      }`}
    >
      {/* Top Bar Contract: [Brand title] — [4 nav links] — [1 primary action] */}
      <header
        className={`h-11 shrink-0 flex items-center justify-between gap-4 sm:gap-6 px-3 sm:px-5 border-b ${
          isDark
            ? 'bg-[#0F1720] border-slate-800 text-slate-100'
            : 'bg-[#F8F7F4] border-stone-300 text-slate-900'
        }`}
      >
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={() => setPhase('TITLE_MENU')}
          className="text-sm sm:text-base lg:text-lg font-bold tracking-tight font-display whitespace-nowrap shrink-0 hover:opacity-80 transition-opacity"
        >
          Dispatcher Simulator: Székesfehérvár
        </button>

        {/* Zone 2: Clean single-line text nav links */}
        <nav className="hidden md:flex items-center gap-4 lg:gap-5 text-xs sm:text-sm font-medium">
          <button
            type="button"
            onClick={() => setPhase('TITLE_MENU')}
            className={`whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4 ${
              phase === 'TITLE_MENU'
                ? isDark
                  ? 'text-white'
                  : 'text-slate-950'
                : isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Műszakválasztó
          </button>
          <button
            type="button"
            onClick={() => {
              if (phase === 'TITLE_MENU') startShift(activeShift);
            }}
            className={`whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4 ${
              phase !== 'TITLE_MENU'
                ? isDark
                  ? 'text-white'
                  : 'text-slate-950'
                : isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Forgalmi pult
          </button>
          <button
            type="button"
            onClick={() => setShowGuide(true)}
            className={`whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4 ${
              isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Útmutató
          </button>
          <button
            type="button"
            onClick={() => setShowRecords(true)}
            className={`whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4 ${
              isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rekordok
          </button>
          <button
            type="button"
            onClick={() => setShowAchievements(true)}
            className={`whitespace-nowrap shrink-0 transition-colors hover:underline underline-offset-4 ${
              isDark
                ? 'text-slate-400 hover:text-slate-200'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Teljesítmények
          </button>
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center shrink-0">
          {phase === 'TITLE_MENU' ? (
            <button
              type="button"
              onClick={() => startShift(activeShift)}
              className={`px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                isDark
                  ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                  : 'bg-emerald-700 text-white hover:bg-emerald-800'
              }`}
            >
              Műszak indítása
            </button>
          ) : (
            <button
              type="button"
              onClick={() =>
                setPhase((p) => (p === 'PLAYING' ? 'PAUSED' : 'PLAYING'))
              }
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                phase === 'PAUSED'
                  ? 'bg-amber-600 text-white hover:bg-amber-500'
                  : isDark
                  ? 'bg-slate-800 text-slate-100 hover:bg-slate-700'
                  : 'bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {phase === 'PAUSED' ? (
                <>
                  <Play className="w-3.5 h-3.5" />
                  <span>Folytatás</span>
                </>
              ) : (
                <>
                  <Pause className="w-3.5 h-3.5" />
                  <span>Szünet</span>
                </>
              )}
            </button>
          )}
        </div>
      </header>

      {/* Main Content */}
      {phase === 'TITLE_MENU' ? (
        <TitleMenu
          theme={theme}
          records={records}
          achievementsUnlockedCount={
            ACHIEVEMENTS.filter((a) => Boolean(achievementStore.unlocked[a.id]))
              .length
          }
          achievementsTotalCount={ACHIEVEMENTS.length}
          onStartShift={startShift}
          onOpenGuide={() => setShowGuide(true)}
          onOpenAchievements={() => setShowAchievements(true)}
        />
      ) : (
        <div className="flex-1 flex flex-col min-h-0">
          {/* Compact Single-Line Workspace Control Toolbar */}
          <div
            className={`shrink-0 h-10 flex items-center justify-between gap-2 px-2.5 sm:px-4 border-b text-xs overflow-x-auto ${
              isDark
                ? 'bg-[#111822] border-slate-800 text-slate-300'
                : 'bg-[#F3F1EC] border-stone-300 text-slate-700'
            }`}
          >
            {/* Left: Shift Clock & Stats */}
            <div className="flex items-center gap-2 whitespace-nowrap shrink-0">
              <span className="font-mono-tabular font-bold text-sm">
                {formatClock(activeShift.startTimeSec + simElapsedSec)}
              </span>
              <span aria-hidden="true" className="hidden xl:inline">·</span>
              <span className="font-medium hidden xl:inline">{activeShift.title}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {shiftStats.completedCount}/{uiTrains.filter((t) => !t.detachedFromTrainId).length}
              </span>
              <span aria-hidden="true" className="hidden sm:inline">·</span>
              <span className="font-mono-tabular hidden sm:inline">
                {shiftStats.punctualityPct}%
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular font-semibold">
                {shiftStats.score} pt
              </span>
              <span aria-hidden="true">·</span>
              <button
                type="button"
                onClick={() =>
                  handleToggleControlMode(controlMode === 'LOCAL' ? 'KOFI' : 'LOCAL')
                }
                className={`font-mono-tabular font-semibold px-2 py-1 rounded border transition-colors whitespace-nowrap shrink-0 ${
                  controlMode === 'KOFI'
                    ? 'bg-sky-700 border-sky-500 text-white hover:bg-sky-600'
                    : isDark
                    ? 'bg-slate-900 border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
                title="Kezelési jog átadása KÖFI központnak / visszavétel helyibe"
              >
                {controlMode === 'KOFI' ? 'KÖFI' : 'EBO'}
              </button>
            </div>

            {/* Right: Mode + Speed + Actions + Desktop Rail Toggle */}
            <div className="flex items-center gap-1.5 shrink-0">
              {/* Route Mode Segmented Switch: Vonatút | Tolatás */}
              <div
                className={`flex items-center gap-0.5 p-0.5 rounded-lg border ${
                  isDark
                    ? 'bg-slate-900 border-slate-700'
                    : 'bg-stone-200 border-stone-300'
                }`}
              >
                <button
                  type="button"
                  onClick={() => setRouteMode('TRAIN')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    routeMode === 'TRAIN'
                      ? 'bg-emerald-600 text-white'
                      : isDark
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Vonatút
                </button>
                <button
                  type="button"
                  onClick={() => setRouteMode('SHUNT')}
                  className={`px-2.5 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                    routeMode === 'SHUNT'
                      ? 'bg-blue-600 text-white'
                      : isDark
                      ? 'text-slate-400 hover:text-slate-200'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Tolatás
                </button>
              </div>

              {/* Simulation Speed */}
              <div
                className={`flex items-center gap-0.5 p-0.5 rounded-lg border ${
                  isDark
                    ? 'bg-slate-900 border-slate-700'
                    : 'bg-stone-200 border-stone-300'
                }`}
              >
                {([1, 2, 4, 8] as const).map((spd) => (
                  <button
                    key={spd}
                    type="button"
                    onClick={() => setSimSpeed(spd)}
                    className={`px-2 py-1 text-[11px] font-mono-tabular font-semibold rounded-md transition-colors whitespace-nowrap ${
                      simSpeed === spd
                        ? isDark
                          ? 'bg-slate-700 text-white'
                          : 'bg-white text-slate-900 shadow-sm'
                        : isDark
                        ? 'text-slate-400 hover:text-slate-200'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {spd}x
                  </button>
                ))}
              </div>

              {canSkipIdleTime && nextScheduledTrain && (
                <button
                  type="button"
                  onClick={handleSkipToNextTrain}
                  className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-mono-tabular font-semibold transition-colors whitespace-nowrap ${
                    isDark
                      ? 'border-emerald-700/70 bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/70'
                      : 'border-emerald-600/40 bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
                  }`}
                  title="Ugrás a következő vonat érkezése elé"
                >
                  <FastForward className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">
                    {formatClock(
                      activeShift.startTimeSec +
                        nextScheduledTrain.approachTimeSec
                    )}
                  </span>
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowReplay(true)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-colors whitespace-nowrap ${
                  isDark
                    ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    : 'border-stone-300 bg-white text-slate-800 hover:bg-stone-100'
                }`}
                title="Műveleti napló és visszajátszás"
                aria-label="Visszajátszás"
              >
                <History className="w-3.5 h-3.5" />
                <span className="hidden 2xl:inline">Visszajátszás</span>
              </button>

              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-colors whitespace-nowrap ${
                  isDark
                    ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    : 'border-stone-300 bg-white text-slate-800 hover:bg-stone-100'
                }`}
                title={soundEnabled ? 'Hang kikapcsolása' : 'Hang bekapcsolása'}
                aria-label="Hang"
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 opacity-60" />
                )}
              </button>

              <button
                type="button"
                onClick={() =>
                  setTheme((t) => (t === 'dark' ? 'light' : 'dark'))
                }
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-lg border transition-colors whitespace-nowrap ${
                  isDark
                    ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    : 'border-stone-300 bg-white text-slate-800 hover:bg-stone-100'
                }`}
                title={isDark ? 'Világos rajzolat' : 'Sötét pult'}
                aria-label="Téma váltása"
              >
                {isDark ? (
                  <Sun className="w-3.5 h-3.5" />
                ) : (
                  <Moon className="w-3.5 h-3.5" />
                )}
              </button>

              {/* Desktop Collapsible Panel Toggle (lg+) */}
              <button
                type="button"
                onClick={() => setDesktopRailOpen((o) => !o)}
                className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  desktopRailOpen
                    ? isDark
                      ? 'border-sky-700 bg-sky-950/70 text-sky-200 hover:bg-sky-900/70'
                      : 'border-sky-400 bg-sky-50 text-sky-900 hover:bg-sky-100'
                    : isDark
                    ? 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                    : 'border-stone-300 bg-white text-slate-800 hover:bg-stone-100'
                }`}
                title={desktopRailOpen ? 'Teljes térkép nézet' : 'Kezelőpult és menetrend megnyitása'}
              >
                {desktopRailOpen ? (
                  <PanelRightClose className="w-3.5 h-3.5" />
                ) : (
                  <PanelRightOpen className="w-3.5 h-3.5" />
                )}
                <span>Panel</span>
                {!desktopRailOpen && totalFaultCount > 0 && (
                  <span className="font-mono-tabular text-amber-400">
                    ({totalFaultCount})
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Map-First Main Workspace: Full-Height Schematic + Collapsible Right Rail (lg+) / Overlay Sheets (< lg) */}
          <div className="flex-1 flex min-h-0 relative overflow-hidden">
            {/* Dominant Focal Anchor: Full-Height Székesfehérvár Schematic Track Map */}
            <div className="relative flex-1 min-w-0 min-h-0">
              <StationSchematic
                theme={theme}
                routeMode={routeMode}
                trains={trains}
                activeRoutes={activeRoutes}
                storedRoutes={storedRoutes}
                switchPositions={switchPositions}
                exclusions={exclusions}
                faults={faults}
                crossings={crossings}
                auxSystems={auxSystems}
                fsztState={fsztState}
                conductorState={conductorState}
                passengerState={passengerState}
                isNightDispatch={isNightDispatch}
                selectedStartSignalId={selectedStartSignalId}
                selectedTrainId={selectedTrainId}
                selectedTrackId={selectedTrackId}
                selectedSwitchId={selectedSwitchId}
                selectedCrossingId={selectedCrossingId}
                onSelectSignal={handleSelectSignal}
                onSelectTrack={handleSelectTrack}
                onSelectPortal={handleSelectPortal}
                onSelectSwitch={handleSelectSwitch}
                onSelectCrossing={handleSelectCrossing}
                onSelectTrain={handleSelectTrainFromUI}
                onClearSelection={handleClearSelection}
              />

              {/* Non-Blocking Bottom-Left Live Status Feedback (zero vertical chrome eaten) */}
              <div className="absolute bottom-2 left-2 z-10 max-w-[min(92%,560px)] pointer-events-none">
                <div
                  className={`px-2.5 py-1 rounded-lg border text-[11px] truncate shadow-sm ${
                    isDark
                      ? 'bg-[#0F1720]/90 border-slate-700/80 text-sky-300'
                      : 'bg-white/92 border-stone-300 text-sky-900'
                  }`}
                >
                  {statusBanner}
                </div>
              </div>

              {/* Compact Floating Quick-Action Chip when Inspector is hidden (on Tablet Map or Collapsed PC Rail) */}
              {hasAnySelection && (
                <div
                  className={`absolute top-2 right-2 z-10 flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs shadow-sm ${
                    desktopRailOpen ? 'lg:hidden' : ''
                  } ${tabletSheet === 'INSPECTOR' ? 'max-lg:hidden' : ''} ${
                    isDark
                      ? 'bg-[#131C26]/95 border-slate-700 text-slate-100'
                      : 'bg-white/95 border-stone-300 text-slate-900'
                  }`}
                >
                  <span className="font-mono-tabular font-semibold truncate max-w-[170px]">
                    {selectedTrain
                      ? selectedTrain.number
                      : selectedStartSignalId
                      ? `${selectedStartSignalId.replace('SIG_', '')} jelző`
                      : selectedSwitchId
                      ? `${selectedSwitchId}. váltó`
                      : selectedTrackId
                      ? `${selectedTrackId} vágány`
                      : 'Kijelölve'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDesktopRailOpen(true);
                      setDesktopRailTab('INSPECTOR');
                      setTabletSheet('INSPECTOR');
                    }}
                    className="px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-semibold whitespace-nowrap shrink-0"
                  >
                    Biztber
                  </button>
                </div>
              )}

              {/* Subtle Paused Banner */}
              {phase === 'PAUSED' && (
                <div className="absolute bottom-10 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
                  <div
                    className={`px-4 py-1.5 rounded-lg border text-xs font-semibold shadow-sm ${
                      isDark
                        ? 'bg-amber-950/95 border-amber-700 text-amber-200'
                        : 'bg-amber-50/95 border-amber-400 text-amber-900'
                    }`}
                  >
                    Szimuláció szüneteltetve — a vágányutak továbbra is tervezhetők
                  </div>
                </div>
              )}

              {/* Tablet & Mobile Overlay Sheet (< lg): Slides over edge without shrinking the track map */}
              {tabletSheet !== 'MAP' && (
                <div
                  className={`lg:hidden absolute inset-x-0 bottom-0 h-[55dvh] md:inset-y-0 md:left-auto md:right-0 md:h-auto md:w-[400px] z-30 flex flex-col border-t md:border-t-0 md:border-l shadow-2xl ${
                    isDark
                      ? 'bg-[#111822] border-slate-700'
                      : 'bg-[#F8F7F4] border-stone-300'
                  }`}
                >
                  <div
                    className={`shrink-0 h-10 flex items-center justify-between px-3 border-b ${
                      isDark ? 'border-slate-800 bg-[#0F1720]' : 'border-stone-300 bg-[#EFECE6]'
                    }`}
                  >
                    <span className="text-xs font-semibold tracking-tight font-display">
                      {tabletSheet === 'TIMETABLE'
                        ? `Menetrend (${activeTrainCount} aktív)`
                        : 'Biztber kezelő és EBO 2'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setTabletSheet('MAP')}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors ${
                        isDark
                          ? 'bg-slate-800 text-slate-200 hover:bg-slate-700'
                          : 'bg-white border border-stone-300 text-slate-800 hover:bg-stone-100'
                      }`}
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Térkép</span>
                    </button>
                  </div>
                  <div className="flex-1 min-h-0 overflow-hidden">
                    {tabletSheet === 'TIMETABLE' ? (
                      <TimetablePanel
                        theme={theme}
                        trains={uiTrains}
                        shiftStartSec={activeShift.startTimeSec}
                        simElapsedSec={simElapsedSec}
                        selectedTrainId={selectedTrainId}
                        fsztState={fsztState}
                        conductorState={conductorState}
                        onSelectTrain={handleSelectTrainFromUI}
                        onClearSelection={handleClearSelection}
                        compact
                      />
                    ) : (
                      inspectorElement
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Desktop Collapsible Right Rail (lg+): Full-Height Map + Side Timetable / Biztber */}
            {desktopRailOpen && (
              <aside
                className={`hidden lg:flex flex-col w-[355px] xl:w-[390px] 2xl:w-[420px] shrink-0 h-full border-l ${
                  isDark
                    ? 'bg-[#111822] border-slate-800'
                    : 'bg-[#F8F7F4] border-stone-300'
                }`}
              >
                {/* Rail Header Tabs */}
                <div
                  className={`shrink-0 h-9 flex items-center justify-between gap-1.5 px-2 border-b ${
                    isDark
                      ? 'bg-[#0F1720] border-slate-800'
                      : 'bg-[#EFECE6] border-stone-300'
                  }`}
                >
                  <div
                    className={`flex items-center gap-0.5 p-0.5 rounded-lg border ${
                      isDark
                        ? 'bg-slate-900 border-slate-700'
                        : 'bg-stone-200 border-stone-300'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setDesktopRailTab('SPLIT')}
                      className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                        desktopRailTab === 'SPLIT'
                          ? isDark
                            ? 'bg-slate-700 text-white'
                            : 'bg-white text-slate-900 shadow-sm'
                          : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Osztott
                    </button>
                    <button
                      type="button"
                      onClick={() => setDesktopRailTab('INSPECTOR')}
                      className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                        desktopRailTab === 'INSPECTOR'
                          ? isDark
                            ? 'bg-slate-700 text-white'
                            : 'bg-white text-slate-900 shadow-sm'
                          : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Biztber
                      {totalFaultCount > 0 && (
                        <span className="ml-1 font-mono-tabular text-amber-400">
                          ({totalFaultCount})
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDesktopRailTab('TIMETABLE')}
                      className={`px-2 py-1 text-[11px] font-semibold rounded-md transition-colors whitespace-nowrap ${
                        desktopRailTab === 'TIMETABLE'
                          ? isDark
                            ? 'bg-slate-700 text-white'
                            : 'bg-white text-slate-900 shadow-sm'
                          : isDark
                          ? 'text-slate-400 hover:text-slate-200'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      Menetrend ({activeTrainCount})
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setDesktopRailOpen(false)}
                    className={`p-1.5 rounded-md transition-colors ${
                      isDark
                        ? 'text-slate-400 hover:bg-slate-800 hover:text-slate-100'
                        : 'text-slate-600 hover:bg-stone-200 hover:text-slate-900'
                    }`}
                    title="Panel elrejtése (teljes térkép)"
                    aria-label="Panel elrejtése"
                  >
                    <PanelRightClose className="w-4 h-4" />
                  </button>
                </div>

                {/* Rail Body */}
                <div className="flex-1 flex flex-col min-h-0 overflow-hidden">
                  {desktopRailTab === 'INSPECTOR' && (
                    <div className="flex-1 min-h-0 overflow-hidden">
                      {inspectorElement}
                    </div>
                  )}

                  {desktopRailTab === 'TIMETABLE' && (
                    <div className="flex-1 min-h-0 overflow-hidden">
                      <TimetablePanel
                        theme={theme}
                        trains={uiTrains}
                        shiftStartSec={activeShift.startTimeSec}
                        simElapsedSec={simElapsedSec}
                        selectedTrainId={selectedTrainId}
                        fsztState={fsztState}
                        conductorState={conductorState}
                        onSelectTrain={handleSelectTrainFromUI}
                        onClearSelection={handleClearSelection}
                        compact
                      />
                    </div>
                  )}

                  {desktopRailTab === 'SPLIT' && (
                    <>
                      <div
                        className={`flex-[1.2] min-h-0 overflow-hidden border-b ${
                          isDark ? 'border-slate-800' : 'border-stone-300'
                        }`}
                      >
                        {inspectorElement}
                      </div>
                      <div className="flex-1 min-h-0 overflow-hidden">
                        <TimetablePanel
                          theme={theme}
                          trains={uiTrains}
                          shiftStartSec={activeShift.startTimeSec}
                          simElapsedSec={simElapsedSec}
                          selectedTrainId={selectedTrainId}
                          fsztState={fsztState}
                          conductorState={conductorState}
                          onSelectTrain={handleSelectTrainFromUI}
                          onClearSelection={handleClearSelection}
                          compact
                        />
                      </div>
                    </>
                  )}
                </div>
              </aside>
            )}
          </div>

          {/* Slim Bottom Thumb Dock for Tablet & Mobile (< lg) */}
          <div
            className={`lg:hidden shrink-0 h-12 flex items-center justify-between gap-2 px-2.5 border-t ${
              isDark
                ? 'bg-[#0F1720] border-slate-800 text-slate-200'
                : 'bg-[#EFECE6] border-stone-300 text-slate-800'
            }`}
          >
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setTabletSheet('MAP')}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  tabletSheet === 'MAP'
                    ? isDark
                      ? 'bg-emerald-600 text-white'
                      : 'bg-emerald-700 text-white'
                    : isDark
                    ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                    : 'bg-white border border-stone-300 text-slate-700 hover:bg-stone-100'
                }`}
              >
                <MapIcon className="w-3.5 h-3.5" />
                <span>Térkép</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setTabletSheet((s) => (s === 'TIMETABLE' ? 'MAP' : 'TIMETABLE'))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  tabletSheet === 'TIMETABLE'
                    ? isDark
                      ? 'bg-sky-600 text-white'
                      : 'bg-sky-700 text-white'
                    : isDark
                    ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                    : 'bg-white border border-stone-300 text-slate-700 hover:bg-stone-100'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Menetrend ({activeTrainCount})</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setTabletSheet((s) => (s === 'INSPECTOR' ? 'MAP' : 'INSPECTOR'))
                }
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                  tabletSheet === 'INSPECTOR'
                    ? isDark
                      ? 'bg-sky-600 text-white'
                      : 'bg-sky-700 text-white'
                    : isDark
                    ? 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                    : 'bg-white border border-stone-300 text-slate-700 hover:bg-stone-100'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Biztber</span>
                {totalFaultCount > 0 && (
                  <span className="font-mono-tabular text-amber-300">
                    ({totalFaultCount})
                  </span>
                )}
              </button>
            </div>

            <span className={`hidden sm:inline text-[11px] truncate ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {selectedTrain
                ? `Kijelölve: ${selectedTrain.number}`
                : selectedStartSignalId
                ? `Jelző: ${selectedStartSignalId.replace('SIG_', '')}`
                : 'Húzás: mozgatás · 2 ujj: nagyítás'}
            </span>
          </div>
        </div>
      )}

      {/* Modals */}
      {showGuide && (
        <GuideModal theme={theme} onClose={() => setShowGuide(false)} />
      )}
      {showRecords && (
        <RecordsModal
          theme={theme}
          records={records}
          onClose={() => setShowRecords(false)}
        />
      )}
      {showAchievements && (
        <AchievementsModal
          theme={theme}
          store={achievementStore}
          onClose={() => setShowAchievements(false)}
        />
      )}
      {showReplay && (
        <ReplayModal
          theme={theme}
          snapshots={replaySnapshots}
          logs={logs}
          shiftStartSec={activeShift.startTimeSec}
          onClose={() => setShowReplay(false)}
        />
      )}
      {pendingConfirm && (
        <SecurityConfirmModal
          theme={theme}
          request={pendingConfirm}
          nextCounter={securityCounter + 1}
          onConfirm={handleConfirmSecurityModal}
          onCancel={() => setPendingConfirm(null)}
        />
      )}
      {phase === 'SHIFT_COMPLETE' && (
        <ShiftCompleteModal
          theme={theme}
          shift={activeShift}
          score={shiftStats.score}
          punctualityPct={shiftStats.punctualityPct}
          completedCount={shiftStats.completedCount}
          totalDelayMin={shiftStats.totalDelayMin}
          grade={shiftStats.grade}
          onOpenAchievements={() => setShowAchievements(true)}
          onRestart={() => startShift(activeShift)}
          onBackToMenu={() => setPhase('TITLE_MENU')}
        />
      )}

      {/* Achievement Unlock Toast */}
      {achievementToastQueue.length > 0 && (
        <div className="fixed bottom-4 left-4 z-40 max-w-sm pointer-events-auto">
          <div
            className={`rounded-xl border shadow-lg p-3.5 flex items-start gap-3 ${
              isDark
                ? 'bg-[#131C26] border-amber-500/50 text-slate-100'
                : 'bg-white border-amber-400 text-slate-900'
            }`}
          >
            <div
              className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                isDark
                  ? 'bg-amber-500/20 border-amber-500/40 text-amber-300'
                  : 'bg-amber-100 border-amber-300 text-amber-800'
              }`}
            >
              {renderAchievementIcon(
                achievementToastQueue[0].iconKey,
                'w-4 h-4'
              )}
            </div>
            <button
              type="button"
              onClick={() => {
                setShowAchievements(true);
                setAchievementToastQueue((prev) => prev.slice(1));
              }}
              className="flex-1 text-left min-w-0"
            >
              <div
                className={`text-[11px] font-medium flex items-center gap-1.5 ${
                  isDark ? 'text-amber-300' : 'text-amber-800'
                }`}
              >
                <Trophy className="w-3 h-3 shrink-0" />
                <span>Új teljesítmény feloldva</span>
              </div>
              <div className="text-sm font-bold font-display truncate mt-0.5">
                {achievementToastQueue[0].title}
              </div>
              <div
                className={`text-xs leading-snug mt-0.5 ${
                  isDark ? 'text-slate-300' : 'text-slate-600'
                }`}
              >
                {achievementToastQueue[0].description}
              </div>
            </button>
            <button
              type="button"
              onClick={() =>
                setAchievementToastQueue((prev) => prev.slice(1))
              }
              className="p-1 rounded hover:bg-slate-500/15 shrink-0"
              aria-label="Értesítés bezárása"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
