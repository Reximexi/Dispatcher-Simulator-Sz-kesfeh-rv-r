import {
  ActiveTrain,
  Direction,
  PathHistorySegment,
  RollingStockKind,
  TrackEdge,
  TrackNode,
} from '../types/railway';

export const PX_PER_METER = 0.44;

export type VehicleVisualRole =
  | 'EMU_CAB_FRONT'
  | 'EMU_MID'
  | 'EMU_CAB_REAR'
  | 'KISS_CAB_FRONT'
  | 'KISS_MID'
  | 'KISS_CAB_REAR'
  | 'DMU_CAB_FRONT'
  | 'DMU_CAB_REAR'
  | 'LOCO_ELECTRIC'
  | 'LOCO_DIESEL'
  | 'PASSENGER_COACH'
  | 'FREIGHT_OPEN'
  | 'FREIGHT_TANK'
  | 'FREIGHT_COVERED';

export interface ConsistVehicleSpec {
  id: string;
  role: VehicleVisualRole;
  lengthPx: number;
  gapBeforePx: number;
  label?: string;
  isDoubleDeck?: boolean;
  isDiesel?: boolean;
  unitIndex?: number;
}

export interface PolyPoint {
  x: number;
  y: number;
}

export interface PlacedVehicle {
  spec: ConsistVehicleSpec;
  cx: number;
  cy: number;
  /** Direction vector angle in degrees (from rear toward head along track) */
  angleDeg: number;
  /** Upright text angle in (-90, 90] so labels never appear upside-down */
  textAngleDeg: number;
  /** True if vehicle points generally left-to-right (EAST) on screen */
  pointsRight: boolean;
}

export function getTrainScaleLengthPx(tr: {
  lengthMeters: number;
  rollingStock?: RollingStockKind;
  emuModel?: ActiveTrain['emuModel'];
  unitCount?: number;
}): number {
  const specs = buildConsistSpecs(tr);
  let total = 0;
  for (const s of specs) {
    total += s.lengthPx + s.gapBeforePx;
  }
  return Math.max(18, total);
}

export function buildConsistSpecs(tr: {
  lengthMeters: number;
  rollingStock?: RollingStockKind;
  emuModel?: ActiveTrain['emuModel'];
  unitCount?: number;
  propulsion?: ActiveTrain['propulsion'];
  locoRear?: boolean;
  carTypes?: string[];
  category?: ActiveTrain['category'];
}): ConsistVehicleSpec[] {
  const stockKind: RollingStockKind =
    tr.rollingStock ??
    (tr.category === 'TEHER'
      ? 'FREIGHT'
      : tr.category === 'IC' || tr.category === 'SEBES'
      ? 'LOCO_PASSENGER'
      : 'EMU');

  // 1. MOTORVONATOK (FLIRT 4 részes, KISS 6 részes emeletes, DESIRO/UZSGYI 2 részes dízel)
  if (stockKind === 'EMU') {
    const model = tr.emuModel ?? (tr.lengthMeters >= 150 && tr.lengthMeters !== 155 && tr.lengthMeters !== 232 ? 'KISS' : 'FLIRT');
    const units =
      tr.unitCount ??
      (model === 'KISS'
        ? Math.max(1, Math.round(tr.lengthMeters / 156))
        : model === 'DESIRO' || model === 'UZSGYI'
        ? Math.max(1, Math.round(tr.lengthMeters / 44))
        : Math.max(1, Math.round(tr.lengthMeters / 77)));

    const list: ConsistVehicleSpec[] = [];

    if (model === 'KISS') {
      // 6-car double-deck KISS unit (~156m * 0.44 = ~69px -> 6 cars)
      for (let u = 0; u < units; u++) {
        for (let c = 0; c < 6; c++) {
          list.push({
            id: `kiss_${u}_${c}`,
            role: c === 0 ? 'KISS_CAB_FRONT' : c === 5 ? 'KISS_CAB_REAR' : 'KISS_MID',
            lengthPx: c === 0 || c === 5 ? 11.4 : 10.4,
            gapBeforePx: c === 0 ? (u === 0 ? 0 : 2.0) : 0.7,
            isDoubleDeck: true,
            unitIndex: u,
          });
        }
      }
      return list;
    }

    if (model === 'DESIRO' || model === 'UZSGYI') {
      // 2-car diesel DMU (~44m * 0.44 = ~20px per unit)
      for (let u = 0; u < units; u++) {
        list.push(
          {
            id: `dmu_${u}_0`,
            role: 'DMU_CAB_FRONT',
            lengthPx: 9.4,
            gapBeforePx: u === 0 ? 0 : 1.8,
            isDiesel: true,
            unitIndex: u,
          },
          {
            id: `dmu_${u}_1`,
            role: 'DMU_CAB_REAR',
            lengthPx: 9.4,
            gapBeforePx: 0.7,
            isDiesel: true,
            unitIndex: u,
          }
        );
      }
      return list;
    }

    // Stadler FLIRT: 4 articulated cars (~77m * 0.44 = ~34px per unit)
    for (let u = 0; u < units; u++) {
      for (let c = 0; c < 4; c++) {
        list.push({
          id: `flirt_${u}_${c}`,
          role: c === 0 ? 'EMU_CAB_FRONT' : c === 3 ? 'EMU_CAB_REAR' : 'EMU_MID',
          lengthPx: c === 0 || c === 3 ? 8.6 : 7.8,
          gapBeforePx: c === 0 ? (u === 0 ? 0 : 1.8) : 0.6,
          unitIndex: u,
        });
      }
    }
    return list;
  }

  // 2. HAGYOMÁNYOS SZEMÉLYVONAT (Mozdony + MÁV személykocsik típusjelöléssel)
  if (stockKind === 'LOCO_PASSENGER') {
    const targetPx = Math.max(70, tr.lengthMeters * PX_PER_METER);
    const locoLen = 15.2;
    const coachLen = 18.2;
    const coachGap = 1.4;
    const coachCount = Math.max(3, Math.min(6, Math.round((targetPx - locoLen) / (coachLen + coachGap))));
    const types = tr.carTypes ?? ['Apee', 'Bpee', 'Bpee', 'Bdmpee'];

    const list: ConsistVehicleSpec[] = [
      {
        id: 'loco_0',
        role: tr.propulsion === 'DIESEL' ? 'LOCO_DIESEL' : 'LOCO_ELECTRIC',
        lengthPx: locoLen,
        gapBeforePx: 0,
      },
    ];
    for (let i = 0; i < coachCount; i++) {
      list.push({
        id: `coach_${i}`,
        role: 'PASSENGER_COACH',
        lengthPx: coachLen,
        gapBeforePx: coachGap,
        label: types[i % types.length],
      });
    }
    return list;
  }

  // 3. TEHERVONAT (Mozdony + UIC teherkocsik, visszafelé opcionálisan hátul tologató mozdonnyal)
  const targetPx = Math.max(64, tr.lengthMeters * PX_PER_METER);
  const locoLen = 16;
  const wagonLen = 19;
  const wagonGap = 1.3;
  const wagonCount = Math.max(3, Math.min(13, Math.round((targetPx - locoLen) / (wagonLen + wagonGap))));
  const freightTypes = tr.carTypes ?? ['Eas', 'Zaes', 'Habbins'];

  const locoSpec: ConsistVehicleSpec = {
    id: 'freight_loco',
    role: 'LOCO_DIESEL',
    lengthPx: locoLen,
    gapBeforePx: 0,
  };

  const wagons: ConsistVehicleSpec[] = [];
  for (let i = 0; i < wagonCount; i++) {
    const code = freightTypes[i % freightTypes.length];
    const role: VehicleVisualRole =
      code.startsWith('Z')
        ? 'FREIGHT_TANK'
        : code.startsWith('E') || code.startsWith('F') || code.startsWith('R') || code.startsWith('S')
        ? 'FREIGHT_OPEN'
        : 'FREIGHT_COVERED';
    wagons.push({
      id: `wagon_${i}`,
      role,
      lengthPx: wagonLen,
      gapBeforePx: wagonGap,
      label: code,
    });
  }

  if (tr.locoRear) {
    // Reversed consist: wagons lead, locomotive pushes at the rear!
    const reordered = wagons.map((w, idx) => ({
      ...w,
      gapBeforePx: idx === 0 ? 0 : wagonGap,
    }));
    reordered.push({ ...locoSpec, gapBeforePx: wagonGap });
    return reordered;
  }

  return [locoSpec, ...wagons];
}

function getEdgePolyPoints(
  edge: TrackEdge,
  nodesMap: Record<string, TrackNode>
): PolyPoint[] {
  const left = nodesMap[edge.left];
  const right = nodesMap[edge.right];
  if (!left || !right) return [];
  const pts: PolyPoint[] = [{ x: left.x, y: left.y }];
  if (edge.points) {
    for (const [px, py] of edge.points) {
      pts.push({ x: px, y: py });
    }
  }
  pts.push({ x: right.x, y: right.y });
  return pts;
}

export function getEdgePolyLengthPx(
  edge: TrackEdge,
  nodesMap: Record<string, TrackNode>
): number {
  const pts = getEdgePolyPoints(edge, nodesMap);
  if (pts.length < 2) return 40;
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    total += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }
  return Math.max(12, total);
}

export function buildEdgePolyLengthMap(
  edges: TrackEdge[],
  nodesMap: Record<string, TrackNode>
): Map<string, number> {
  const map = new Map<string, number>();
  for (const edge of edges) {
    map.set(edge.id, getEdgePolyLengthPx(edge, nodesMap));
  }
  return map;
}

function interpolatePolylineAt(
  pts: PolyPoint[],
  progress: number
): { point: PolyPoint; segIndex: number } {
  if (pts.length === 0) return { point: { x: 0, y: 0 }, segIndex: 0 };
  if (pts.length === 1) return { point: pts[0], segIndex: 0 };

  const clamped = Math.max(0, Math.min(1, progress));
  const segLens: number[] = [];
  let total = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const l = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    segLens.push(l);
    total += l;
  }
  if (total < 0.001) return { point: pts[0], segIndex: 0 };

  let rem = clamped * total;
  for (let i = 0; i < segLens.length; i++) {
    const len = segLens[i];
    if (rem <= len || i === segLens.length - 1) {
      const t = len > 0.001 ? Math.min(1, Math.max(0, rem / len)) : 0;
      return {
        point: {
          x: pts[i].x + (pts[i + 1].x - pts[i].x) * t,
          y: pts[i].y + (pts[i + 1].y - pts[i].y) * t,
        },
        segIndex: i,
      };
    }
    rem -= len;
  }
  return { point: pts[pts.length - 1], segIndex: pts.length - 2 };
}

function pushUniquePoint(pts: PolyPoint[], p: PolyPoint) {
  const last = pts[pts.length - 1];
  if (!last || Math.hypot(p.x - last.x, p.y - last.y) > 0.5) {
    pts.push({ x: p.x, y: p.y });
  }
}

/**
 * Builds a continuous polyline starting at the train's HEAD (index 0)
 * and walking backwards toward the tail along traversed edges and waypoints.
 */
export function buildTrainPolyline(
  currentEdgeId: string,
  edgeProgress: number,
  travelDirection: Direction,
  pathHistory: PathHistorySegment[],
  nodesMap: Record<string, TrackNode>,
  edgesMap: Map<string, TrackEdge>,
  minTotalPx: number
): PolyPoint[] {
  const currEdge = edgesMap.get(currentEdgeId);
  if (!currEdge) return [];
  const currPoly = getEdgePolyPoints(currEdge, nodesMap);
  if (currPoly.length < 2) return [];

  const left = currPoly[0];
  const right = currPoly[currPoly.length - 1];
  const { point: headPt, segIndex } = interpolatePolylineAt(currPoly, edgeProgress);

  const pts: PolyPoint[] = [headPt];

  // Walk backwards along current edge's intermediate waypoints toward entry node
  if (travelDirection === 'EAST') {
    for (let i = segIndex; i >= 0; i--) {
      pushUniquePoint(pts, currPoly[i]);
    }
  } else {
    for (let i = segIndex + 1; i < currPoly.length; i++) {
      pushUniquePoint(pts, currPoly[i]);
    }
  }

  // Walk backwards through prior segments in pathHistory
  const historyTail =
    pathHistory.length > 0 && pathHistory[pathHistory.length - 1].edgeId === currentEdgeId
      ? pathHistory.slice(0, -1)
      : pathHistory;

  for (let i = historyTail.length - 1; i >= 0; i--) {
    const seg = historyTail[i];
    const e = edgesMap.get(seg.edgeId);
    if (!e) continue;
    const segPoly = getEdgePolyPoints(e, nodesMap);
    if (segPoly.length < 2) continue;

    if (seg.dir === 'EAST') {
      for (let k = segPoly.length - 2; k >= 0; k--) {
        pushUniquePoint(pts, segPoly[k]);
      }
    } else {
      for (let k = 1; k < segPoly.length; k++) {
        pushUniquePoint(pts, segPoly[k]);
      }
    }
  }

  // Measure accumulated length; extend backwards along tail vector if needed
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    totalLen += Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
  }

  if (totalLen < minTotalPx + 20) {
    let bx = travelDirection === 'EAST' ? left.x - right.x : right.x - left.x;
    let by = travelDirection === 'EAST' ? left.y - right.y : right.y - left.y;
    if (pts.length >= 2) {
      const a = pts[pts.length - 2];
      const b = pts[pts.length - 1];
      bx = b.x - a.x;
      by = b.y - a.y;
    }
    const blen = Math.hypot(bx, by) || 1;
    const last = pts[pts.length - 1];
    const need = minTotalPx + 25 - totalLen;
    pts.push({
      x: last.x + (bx / blen) * need,
      y: last.y + (by / blen) * need,
    });
  }

  return pts;
}

/**
 * Samples exact (cx, cy, angleDeg) for each individual car along the head-to-tail polyline.
 */
export function sampleVehiclePlacements(
  polyline: PolyPoint[],
  vehicles: ConsistVehicleSpec[]
): PlacedVehicle[] {
  if (polyline.length < 2 || vehicles.length === 0) return [];

  const segLens: number[] = [];
  for (let i = 0; i < polyline.length - 1; i++) {
    segLens.push(
      Math.hypot(polyline[i + 1].x - polyline[i].x, polyline[i + 1].y - polyline[i].y)
    );
  }

  const sampleAtArc = (distPx: number): { x: number; y: number; angleDeg: number } => {
    let rem = Math.max(0, distPx);
    for (let i = 0; i < segLens.length; i++) {
      const len = segLens[i];
      if (len < 0.001) continue;
      if (rem <= len || i === segLens.length - 1) {
        const t = Math.min(1, rem / len);
        const pHead = polyline[i];
        const pTail = polyline[i + 1];
        const x = pHead.x + (pTail.x - pHead.x) * t;
        const y = pHead.y + (pTail.y - pHead.y) * t;
        // Angle points from tail toward head (travel direction!)
        const angleDeg = (Math.atan2(pHead.y - pTail.y, pHead.x - pTail.x) * 180) / Math.PI;
        return { x, y, angleDeg };
      }
      rem -= len;
    }
    const last = polyline[polyline.length - 1];
    const prev = polyline[polyline.length - 2];
    return {
      x: last.x,
      y: last.y,
      angleDeg: (Math.atan2(prev.y - last.y, prev.x - last.x) * 180) / Math.PI,
    };
  };

  const placements: PlacedVehicle[] = [];
  let cursor = 0;
  for (const spec of vehicles) {
    cursor += spec.gapBeforePx;
    const centerDist = cursor + spec.lengthPx / 2;
    const s = sampleAtArc(centerDist);
    let textAngle = s.angleDeg;
    if (textAngle > 90) textAngle -= 180;
    if (textAngle <= -90) textAngle += 180;
    const pointsRight = s.angleDeg > -90 && s.angleDeg <= 90;

    placements.push({
      spec,
      cx: s.x,
      cy: s.y,
      angleDeg: s.angleDeg,
      textAngleDeg: textAngle,
      pointsRight,
    });
    cursor += spec.lengthPx;
  }

  return placements;
}
