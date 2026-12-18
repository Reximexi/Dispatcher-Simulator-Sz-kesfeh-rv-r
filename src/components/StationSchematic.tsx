import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Maximize2,
  Minus,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  DECORATIVE_TRACKS,
  EDGES,
  LEVEL_CROSSINGS,
  NODES,
  PORTALS,
  SIGNALS,
  STATION_TRACKS,
  SWITCHES,
} from '../data/stationTopology';
import {
  ActiveTrain,
  AuxiliarySystemsState,
  ComputedRoute,
  ExclusionState,
  ExternalFsztState,
  FaultState,
  FieldIncident,
  LevelCrossingState,
  PassengerState,
  RouteMode,
  SignalDef,
  StoredRouteRequest,
  ThemeMode,
  TrainConductorState,
} from '../types/railway';
import {
  PlacedVehicle,
  buildConsistSpecs,
  buildEdgePolyLengthMap,
  buildTrainPolyline,
  getTrainScaleLengthPx,
  sampleVehiclePlacements,
} from '../utils/trainGeometry';

const EDGES_MAP = new Map(EDGES.map((e) => [e.id, e]));
const STATION_TRACKS_MAP = new Map(STATION_TRACKS.map((t) => [t.id, t]));
const PORTALS_MAP = new Map(PORTALS.map((p) => [p.id, p]));
const SIGNALS_MAP = new Map(SIGNALS.map((s) => [s.id, s]));
const EDGE_POLY_LEN_MAP = buildEdgePolyLengthMap(EDGES, NODES);
const BUFFER_NODES = Object.values(NODES).filter((n) => n.kind === 'buffer');

interface StationSchematicProps {
  theme: ThemeMode;
  routeMode: RouteMode;
  trains: ActiveTrain[];
  activeRoutes: ComputedRoute[];
  storedRoutes: StoredRouteRequest[];
  switchPositions: Record<string, 'N' | 'R'>;
  exclusions: ExclusionState;
  faults: FaultState;
  crossings: Record<string, LevelCrossingState>;
  auxSystems: AuxiliarySystemsState;
  fsztState?: ExternalFsztState;
  conductorState?: TrainConductorState;
  passengerState?: PassengerState;
  isNightDispatch?: boolean;
  selectedStartSignalId: string | null;
  selectedTrainId: string | null;
  selectedTrackId: string | null;
  selectedSwitchId: string | null;
  selectedCrossingId: string | null;
  onSelectSignal: (signal: SignalDef) => void;
  onSelectTrack: (trackId: string) => void;
  onSelectPortal: (portalId: string) => void;
  onSelectSwitch: (switchId: string) => void;
  onSelectCrossing: (crossingId: string) => void;
  onSelectTrain: (trainId: string) => void;
  onClearSelection: () => void;
}

const StationSchematicComponent: React.FC<StationSchematicProps> = ({
  theme,
  routeMode,
  trains,
  activeRoutes,
  storedRoutes,
  switchPositions,
  exclusions,
  faults,
  crossings,
  auxSystems,
  fsztState,
  conductorState,
  passengerState,
  isNightDispatch = false,
  selectedStartSignalId,
  selectedTrainId,
  selectedTrackId,
  selectedSwitchId,
  selectedCrossingId,
  onSelectSignal,
  onSelectTrack,
  onSelectPortal,
  onSelectSwitch,
  onSelectCrossing,
  onSelectTrain,
  onClearSelection,
}) => {
  const isDark = theme === 'dark';

  // Pan & Zoom state (with multi-touch pinch-to-zoom + touch/mouse drag panning)
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const zoomRef = useRef(1);
  const panRef = useRef({ x: 0, y: 0 });
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const gestureRef = useRef<{
    mode: 'none' | 'pan' | 'pinch';
    startX: number;
    startY: number;
    startPanX: number;
    startPanY: number;
    prevDist: number;
    prevMidX: number;
    prevMidY: number;
  }>({
    mode: 'none',
    startX: 0,
    startY: 0,
    startPanX: 0,
    startPanY: 0,
    prevDist: 0,
    prevMidX: 0,
    prevMidY: 0,
  });
  const didPanDragRef = useRef(false);
  const dragResetTimerRef = useRef<number | null>(null);
  const svgContainerRef = useRef<HTMLDivElement>(null);

  const clampPan = useCallback((px: number, py: number, z: number) => {
    const rect = svgContainerRef.current?.getBoundingClientRect();
    const maxX = rect ? Math.max(240, rect.width * z * 0.85) : 1400;
    const maxY = rect ? Math.max(180, rect.height * z * 0.85) : 900;
    return {
      x: Math.max(-maxX, Math.min(maxX, px)),
      y: Math.max(-maxY, Math.min(maxY, py)),
    };
  }, []);

  const applyView = useCallback(
    (nextZoom: number, nextPan: { x: number; y: number }) => {
      const clampedZoom = Math.min(3.5, Math.max(0.65, +nextZoom.toFixed(3)));
      const clampedPan = clampPan(nextPan.x, nextPan.y, clampedZoom);
      zoomRef.current = clampedZoom;
      panRef.current = clampedPan;
      setZoom(clampedZoom);
      setPan(clampedPan);
    },
    [clampPan]
  );

  useEffect(() => {
    const el = svgContainerRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const prevZ = zoomRef.current;
      const factor = e.ctrlKey ? Math.exp(-e.deltaY * 0.01) : e.deltaY < 0 ? 1.12 : 1 / 1.12;
      const nextZ = Math.min(3.5, Math.max(0.65, prevZ * factor));
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const vx = e.clientX - cx;
      const vy = e.clientY - cy;
      const scaleRatio = nextZ / prevZ;
      applyView(nextZ, {
        x: vx - scaleRatio * (vx - panRef.current.x),
        y: vy - scaleRatio * (vy - panRef.current.y),
      });
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [applyView]);

  const handlePointerDown = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as HTMLElement).closest('[data-map-hud="true"]')) return;

    if (dragResetTimerRef.current !== null) {
      window.clearTimeout(dragResetTimerRef.current);
      dragResetTimerRef.current = null;
    }

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size === 1) {
      didPanDragRef.current = false;
      gestureRef.current = {
        mode: 'pan',
        startX: e.clientX,
        startY: e.clientY,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        prevDist: 0,
        prevMidX: 0,
        prevMidY: 0,
      };
    } else if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;
      didPanDragRef.current = true;
      setIsDragging(true);
      gestureRef.current = {
        mode: 'pinch',
        startX: midX,
        startY: midY,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        prevDist: dist,
        prevMidX: midX,
        prevMidY: midY,
      };
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!activePointersRef.current.has(e.pointerId)) return;
    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const p1 = pts[0];
      const p2 = pts[1];
      const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const midX = (p1.x + p2.x) / 2;
      const midY = (p1.y + p2.y) / 2;

      if (gestureRef.current.mode !== 'pinch' || gestureRef.current.prevDist <= 0) {
        gestureRef.current.mode = 'pinch';
        gestureRef.current.prevDist = dist;
        gestureRef.current.prevMidX = midX;
        gestureRef.current.prevMidY = midY;
        return;
      }

      const prevZ = zoomRef.current;
      const ratio = dist / Math.max(1, gestureRef.current.prevDist);
      const nextZ = Math.min(3.5, Math.max(0.65, prevZ * ratio));
      const rect = svgContainerRef.current?.getBoundingClientRect();
      const cx = rect ? rect.left + rect.width / 2 : midX;
      const cy = rect ? rect.top + rect.height / 2 : midY;
      const vxPrev = gestureRef.current.prevMidX - cx;
      const vyPrev = gestureRef.current.prevMidY - cy;
      const vxCurr = midX - cx;
      const vyCurr = midY - cy;
      const scaleRatio = nextZ / prevZ;

      applyView(nextZ, {
        x: vxCurr - scaleRatio * (vxPrev - panRef.current.x),
        y: vyCurr - scaleRatio * (vyPrev - panRef.current.y),
      });

      gestureRef.current.prevDist = dist;
      gestureRef.current.prevMidX = midX;
      gestureRef.current.prevMidY = midY;
      didPanDragRef.current = true;
      setIsDragging(true);
      return;
    }

    if (gestureRef.current.mode === 'pan') {
      const dx = e.clientX - gestureRef.current.startX;
      const dy = e.clientY - gestureRef.current.startY;
      if (!didPanDragRef.current && Math.hypot(dx, dy) > 6) {
        didPanDragRef.current = true;
        setIsDragging(true);
        try {
          svgContainerRef.current?.setPointerCapture(e.pointerId);
        } catch {
          // Ignore if browser rejects synthetic pointer capture
        }
      }
      if (didPanDragRef.current) {
        applyView(zoomRef.current, {
          x: gestureRef.current.startPanX + dx,
          y: gestureRef.current.startPanY + dy,
        });
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent) => {
    activePointersRef.current.delete(e.pointerId);
    try {
      if (svgContainerRef.current?.hasPointerCapture?.(e.pointerId)) {
        svgContainerRef.current.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore capture release failures
    }

    if (activePointersRef.current.size === 1) {
      const remaining = Array.from(activePointersRef.current.values())[0];
      gestureRef.current = {
        mode: 'pan',
        startX: remaining.x,
        startY: remaining.y,
        startPanX: panRef.current.x,
        startPanY: panRef.current.y,
        prevDist: 0,
        prevMidX: 0,
        prevMidY: 0,
      };
      return;
    }

    gestureRef.current.mode = 'none';
    setIsDragging(false);
    if (didPanDragRef.current) {
      dragResetTimerRef.current = window.setTimeout(() => {
        didPanDragRef.current = false;
        dragResetTimerRef.current = null;
      }, 60);
    }
  };

  const resetView = () => {
    applyView(1, { x: 0, y: 0 });
  };

  // Compute edge occupancy, route locking, shunt, call-on, faults, and exclusions
  const lockedEdgeIds = new Set<string>();
  const shuntLockedEdgeIds = new Set<string>();
  const callOnLockedEdgeIds = new Set<string>();
  const emergencyReleaseEdgeIds = new Set<string>();
  const clearedSignalAspects = new Map<
    string,
    'GREEN' | 'YELLOW_GREEN' | 'SHUNT_WHITE' | 'CALL_ON'
  >();
  const lockedSwitchIds = new Set<string>();
  const autoClosedCrossingIds = new Set<string>();

  for (const rt of activeRoutes) {
    const isReleasing = rt.emergencyReleaseEndsAt !== undefined;
    for (const eid of rt.edgeIds) {
      if (isReleasing) emergencyReleaseEdgeIds.add(eid);
      else if (rt.routeKind === 'SHUNT') shuntLockedEdgeIds.add(eid);
      else if (rt.routeKind === 'CALL_ON') callOnLockedEdgeIds.add(eid);
      else lockedEdgeIds.add(eid);
    }
    for (const sw of rt.switchReqs) {
      lockedSwitchIds.add(sw.switchId);
    }
    for (const cid of rt.crossingIds ?? []) {
      autoClosedCrossingIds.add(cid);
    }

    // Signal immediately drops to Red when under emergency release (kényszeroldás)!
    if (!isReleasing) {
      const aspect =
        rt.routeKind === 'SHUNT'
          ? 'SHUNT_WHITE'
          : rt.routeKind === 'CALL_ON'
          ? 'CALL_ON'
          : rt.hasDiverging
          ? 'YELLOW_GREEN'
          : 'GREEN';

      if (rt.routeKind !== 'SHUNT') {
        clearedSignalAspects.set(rt.signalIdToClear, aspect);
        const endNodeId = rt.nodeIds[rt.nodeIds.length - 1];
        for (const sig of SIGNALS) {
          if (sig.unusedBranchSignal) continue;
          if (sig.direction !== rt.direction) continue;
          // Target/destination signal (célként megadott második jelző) always shows Red!
          if (sig.nodeId === endNodeId) continue;
          if (rt.targetBlockSignalId === sig.id) continue;
          if (
            (sig.kind === 'BLOCK' ||
              (sig.kind === 'EXIT' &&
                (Boolean(sig.groupTrackIds?.length) || !rt.targetTrackId))) &&
            rt.nodeIds.includes(sig.nodeId)
          ) {
            clearedSignalAspects.set(sig.id, aspect);
          }
        }
      } else {
        const shuntTr = trains.find((t) => t.activeRouteId === rt.id);
        if (shuntTr) {
          const isPaused = (shuntTr.shuntPauseRemainingSec ?? 0) > 0;
          if (!isPaused) {
            const totalLegs = rt.legs?.length ?? 1;
            const pendingCount = shuntTr.shuntLegsPending?.length ?? 0;
            const isLeg1 = totalLegs <= 1 || pendingCount === totalLegs - 1;
            if (isLeg1) {
              clearedSignalAspects.set(rt.signalIdToClear, 'SHUNT_WHITE');
            }
            const activeLegEdges = new Set<string>(
              [shuntTr.currentEdgeId, ...shuntTr.remainingEdgeIds].filter(
                (id): id is string => Boolean(id)
              )
            );
            for (const sig of SIGNALS) {
              if (
                sig.kind === 'SHUNT' &&
                sig.governedEdgeId &&
                sig.id !== rt.toId &&
                sig.direction === shuntTr.travelDirection &&
                activeLegEdges.has(sig.governedEdgeId) &&
                !exclusions.signals.includes(sig.id) &&
                !faults.signals.includes(sig.id)
              ) {
                clearedSignalAspects.set(sig.id, 'SHUNT_WHITE');
              }
            }
          }
        } else {
          clearedSignalAspects.set(rt.signalIdToClear, 'SHUNT_WHITE');
          const leg1 = rt.legs?.[0];
          const leg1Edges = new Set(leg1 ? leg1.edgeIds : rt.edgeIds);
          const leg1Dir = leg1 ? leg1.direction : rt.direction;
          for (const sig of SIGNALS) {
            if (
              sig.kind === 'SHUNT' &&
              sig.governedEdgeId &&
              sig.id !== rt.toId &&
              sig.direction === leg1Dir &&
              leg1Edges.has(sig.governedEdgeId) &&
              !exclusions.signals.includes(sig.id) &&
              !faults.signals.includes(sig.id)
            ) {
              clearedSignalAspects.set(sig.id, 'SHUNT_WHITE');
            }
          }
        }
      }
    }
  }

  const excludedTrackSet = new Set(exclusions.tracks);
  const excludedSwitchSet = new Set(exclusions.switches);
  const excludedSignalSet = new Set(exclusions.signals);
  const faultyEdgeSet = new Set(faults.axleCounterEdges);
  const faultySignalSet = new Set(faults.signals);
  const catenaryEdgeMap = new Map<string, FieldIncident>();
  const slowOrderEdgeMap = new Map<string, FieldIncident>();
  const incidentByTrackId = new Map<string, FieldIncident>();
  const damagedSwitchMap = new Map<string, FieldIncident>();
  for (const inc of faults.incidents) {
    if (inc.targetType === 'TRACK') {
      incidentByTrackId.set(inc.targetId, inc);
      if (inc.edgeId) {
        if (inc.kind === 'CATENARY_BREAK') catenaryEdgeMap.set(inc.edgeId, inc);
        else if (inc.kind === 'TRACK_SLOW_ORDER') slowOrderEdgeMap.set(inc.edgeId, inc);
      }
    } else if (inc.targetType === 'SWITCH') {
      damagedSwitchMap.set(inc.targetId, inc);
    }
  }
  const storedTargetTrackSet = new Set(
    storedRoutes.filter((sr) => sr.toTargetId.startsWith('T')).map((sr) => sr.toTargetId)
  );

  const occupiedEdgeIds = new Set<string>();
  const trackTrainMap = new Map<string, ActiveTrain>();
  const trackTrainListMap = new Map<string, ActiveTrain[]>();
  const approachingTrainsByPortal = new Map<string, ActiveTrain[]>();
  const holdingShuntSignalIds = new Set<string>();
  const holdingShuntEdgeIds = new Set<string>();

  for (const tr of trains) {
    if (tr.status === 'COMPLETED' || tr.status === 'TERMINATED' || tr.status === 'SCHEDULED') {
      continue;
    }
    if (tr.currentEdgeId) {
      occupiedEdgeIds.add(tr.currentEdgeId);
    }
    if (tr.status === 'SHUNTING' && !tr.activeRouteId) {
      if (tr.holdingAtSignalId) holdingShuntSignalIds.add(tr.holdingAtSignalId);
      if (tr.currentEdgeId) holdingShuntEdgeIds.add(tr.currentEdgeId);
    }
    if (
      tr.assignedTrackId &&
      (tr.status === 'AT_STATION' || tr.status === 'READY_TO_DEPART' || tr.status === 'STABLED')
    ) {
      if (!trackTrainMap.has(tr.assignedTrackId)) {
        trackTrainMap.set(tr.assignedTrackId, tr);
      }
      const list = trackTrainListMap.get(tr.assignedTrackId) ?? [];
      list.push(tr);
      trackTrainListMap.set(tr.assignedTrackId, list);
      const st = STATION_TRACKS_MAP.get(tr.assignedTrackId);
      if (st) occupiedEdgeIds.add(st.edgeId);
    }
    if (tr.status === 'APPROACHING') {
      const list = approachingTrainsByPortal.get(tr.originPortalId) ?? [];
      list.push(tr);
      approachingTrainsByPortal.set(tr.originPortalId, list);
    }
  }

  // Selected signal context for visual affordance
  const startSignalObj = selectedStartSignalId
    ? SIGNALS_MAP.get(selectedStartSignalId) ?? null
    : null;

  const selectedTrainObj = selectedTrainId
    ? trains.find((t) => t.id === selectedTrainId) ?? null
    : null;

  // Color palette tokens
  const colors = useMemo(
    () =>
      isDark
        ? {
            canvasBg: '#0B1117',
            gridLine: '#141E29',
            trackFree: '#64748B',
            trackDecorative: '#334155',
            trackLocked: '#10B981',
            trackOccupied: '#EF4444',
            platformFill: '#1A2432',
            platformStroke: '#293548',
            labelText: '#CBD5E1',
            labelMuted: '#64748B',
            switchFill: '#1E293B',
            switchStroke: '#94A3B8',
            switchLocked: '#10B981',
            signalMast: '#94A3B8',
            signalHeadBg: '#0F172A',
          }
        : {
            canvasBg: '#ECE9E2',
            gridLine: '#E2DED5',
            trackFree: '#1E293B',
            trackDecorative: '#475569',
            trackLocked: '#059669',
            trackOccupied: '#DC2626',
            platformFill: '#DFDBD1',
            platformStroke: '#C8C2B4',
            labelText: '#0F172A',
            labelMuted: '#475569',
            switchFill: '#0F172A',
            switchStroke: '#0F172A',
            switchLocked: '#059669',
            signalMast: '#1E293B',
            signalHeadBg: '#FFFFFF',
          },
    [isDark]
  );

  const staticDecorSvg = useMemo(
    () => (
      <>
        {/* Subtle technical grid + Station Building exclusion clipPath */}
        <defs>
          <pattern id="techGrid" width="60" height="60" patternUnits="userSpaceOnUse">
            <path
              d="M 60 0 L 0 0 0 60"
              fill="none"
              stroke={colors.gridLine}
              strokeWidth="0.7"
            />
          </pattern>
          <clipPath id="outside-station-building-clip" clipPathUnits="userSpaceOnUse">
            <path
              clipRule="evenodd"
              d="M -200 -200 H 2100 V 1200 H -200 Z M 596 817 H 786 V 837 H 596 Z"
            />
          </clipPath>
        </defs>
        <rect x="-50" y="-10" width="1960" height="975" fill="url(#techGrid)" />

        {/* Station Header Stamp matching reference schematic (clear of Kút & 412 kihúzó) */}
        <text
          x={1160}
          y={26}
          textAnchor="middle"
          fontSize={16}
          fontWeight={700}
          letterSpacing="0.06em"
          fill={colors.labelText}
          className="font-display select-none"
        >
          SZÉKESFEHÉRVÁR
        </text>

        {/* Station Center Axis Line (as in reference drawing) */}
        <line
          x1={890}
          y1={350}
          x2={890}
          y2={812}
          stroke={colors.labelMuted}
          strokeWidth={1}
          strokeDasharray="4 4"
          opacity={0.55}
        />

        {/* Pedestrian Aluljáró (underpass x=685: connects 1, 2-3, 4-5, 6-9; 7-8 has NO aluljáró) & Szolgálati átjárók */}
        <g opacity={0.85} className="select-none pointer-events-none">
          {/* Aluljáró shaft connecting 1. peron .. 6-9. közös peron from Állomásépület (x=685) */}
          <rect
            x={679}
            y={615}
            width={12}
            height={201}
            rx={1.5}
            fill={isDark ? '#0F172A' : '#E2E8F0'}
            stroke={isDark ? '#475569' : '#94A3B8'}
            strokeWidth={0.75}
            strokeDasharray="2.5 2"
          />
          <text
            x={685}
            y={782}
            textAnchor="middle"
            fontSize={5.5}
            fontWeight={700}
            fill={isDark ? '#94A3B8' : '#475569'}
            className="font-mono-tabular"
            transform="rotate(-90 685 782)"
          >
            ALULJÁRÓ
          </text>

          {/* Paved walkway extensions on 1. peron & 2-3. közös peron up to 1-2 service crossing (before SW_69) */}
          <rect
            x={784}
            y={808}
            width={34}
            height={6}
            rx={1}
            fill={isDark && auxSystems.yardLighting ? '#253345' : colors.platformFill}
            stroke={isDark && auxSystems.yardLighting ? '#475569' : colors.platformStroke}
            strokeWidth={0.7}
          />
          <rect
            x={790}
            y={747}
            width={28}
            height={6}
            rx={1}
            fill={isDark && auxSystems.yardLighting ? '#253345' : colors.platformFill}
            stroke={isDark && auxSystems.yardLighting ? '#475569' : colors.platformStroke}
            strokeWidth={0.7}
          />

          {/* Szolgálati átjárók: 1-2 after V1/V2 & before SW69 (x=814); V-side first third (x=744, x=838) */}
          {[
            { x: 814, y1: 750, y2: 811, label: '1–2 ÁTJ.' },
            { x: 744, y1: 686, y2: 750, label: 'ÁTJ.' },
            { x: 838, y1: 617, y2: 686, label: 'ÁTJ.' },
          ].map((c, idx) => (
            <g key={idx}>
              <rect
                x={c.x - 4}
                y={c.y1}
                width={8}
                height={c.y2 - c.y1}
                rx={1}
                fill={isDark ? '#334155' : '#D6D3CD'}
                stroke={isDark ? '#64748B' : '#78716C'}
                strokeWidth={0.7}
                strokeDasharray="2 1.5"
              />
              <text
                x={c.x + 6}
                y={(c.y1 + c.y2) / 2 + 2}
                fontSize={5.2}
                fontWeight={600}
                fill={isDark ? '#94A3B8' : '#57534E'}
                className="font-mono-tabular"
              >
                {c.label}
              </text>
            </g>
          ))}
        </g>

        {/* Passenger Platforms (Peronok: 1. vg állomásépület, 2-3, 4-5) */}
        {[
          { y: 811, x1: 596, x2: 786, label: '1. peron' },
          { y: 750, x1: 576, x2: 792, label: '2–3. közös peron' },
          { y: 686, x1: 532, x2: 908, label: '4–5. közös peron' },
        ].map((p, idx) => (
          <g key={idx}>
            <rect
              x={p.x1}
              y={p.y - 6}
              width={p.x2 - p.x1}
              height={12}
              rx={2}
              fill={isDark && auxSystems.yardLighting ? '#253345' : colors.platformFill}
              stroke={isDark && auxSystems.yardLighting ? '#475569' : colors.platformStroke}
              strokeWidth={0.8}
            />
            <text
              x={p.x1 + 6}
              y={p.y + 2.5}
              textAnchor="start"
              fontSize={7.5}
              fontWeight={600}
              fill={isDark && auxSystems.yardLighting ? '#CBD5E1' : colors.labelMuted}
              opacity={0.9}
              className="font-mono-tabular select-none pointer-events-none"
            >
              {p.label}
            </text>
          </g>
        ))}

        {/* Station Building (Állomásépület: exact length of 1. peron 596..786) with Forgalmi iroda on V1 end */}
        <g>
          <rect
            x={596}
            y={817}
            width={190}
            height={20}
            rx={2}
            fill={isDark ? '#1E293B' : '#D6D0C4'}
            stroke={isDark ? '#475569' : '#9E9689'}
            strokeWidth={1}
          />
          {/* Forgalmi iroda (V1-closest east wing: x=734..786) */}
          <rect
            x={734}
            y={817}
            width={52}
            height={20}
            rx={1.5}
            fill={isDark ? '#17253B' : '#E5DEC9'}
            stroke={isDark ? '#38BDF8' : '#78716C'}
            strokeWidth={0.9}
          />
          {/* Exit threshold onto 1. peron from Forgalmi iroda */}
          <rect
            x={753}
            y={816.2}
            width={14}
            height={1.8}
            rx={0.5}
            fill={isDark ? '#38BDF8' : '#475569'}
          />
          <text
            x={665}
            y={830}
            textAnchor="middle"
            fontSize={8}
            fontWeight={700}
            fill={isDark ? '#E2E8F0' : '#334155'}
            className="font-mono-tabular select-none pointer-events-none"
          >
            ÁLLOMÁSÉPÜLET
          </text>
          <text
            x={760}
            y={825.5}
            textAnchor="middle"
            fontSize={5.8}
            fontWeight={700}
            fill={isDark ? '#BAE6FD' : '#1E293B'}
            className="font-mono-tabular select-none pointer-events-none"
          >
            FORGALMI
          </text>
          <text
            x={760}
            y={833}
            textAnchor="middle"
            fontSize={5.8}
            fontWeight={700}
            fill={isDark ? '#BAE6FD' : '#1E293B'}
            className="font-mono-tabular select-none pointer-events-none"
          >
            IRODA
          </text>
        </g>

        {/* Unified Shared Platform: 6–9. közös peron + 7–8. közös peron filled behind 7-es csonka (BUF_07) */}
        <g>
          <path
            d="M 758 547 L 904 547 L 904 613 L 986 613 L 986 622 L 466 622 L 466 613 L 725 613 L 725 593 L 560 593 L 560 581 L 758 581 Z"
            fill={isDark && auxSystems.yardLighting ? '#253345' : colors.platformFill}
            stroke={isDark && auxSystems.yardLighting ? '#475569' : colors.platformStroke}
            strokeWidth={0.9}
            strokeLinejoin="round"
          />
          <text
            x={632}
            y={589.5}
            textAnchor="middle"
            fontSize={7.5}
            fontWeight={600}
            fill={isDark && auxSystems.yardLighting ? '#CBD5E1' : colors.labelMuted}
            opacity={0.9}
            className="font-mono-tabular select-none pointer-events-none"
          >
            7–8. közös peron
          </text>
          <text
            x={831}
            y={581}
            textAnchor="middle"
            fontSize={8.5}
            fontWeight={600}
            fill={isDark && auxSystems.yardLighting ? '#CBD5E1' : colors.labelMuted}
            opacity={0.92}
            className="font-mono-tabular select-none pointer-events-none"
          >
            <tspan x={831} dy={0}>6–9. közös peron</tspan>
            <tspan x={831} dy={11} fontSize={7.2}>(06: K6–V6 · 09: K9–V9)</tspan>
          </text>
        </g>

        {/* Maroshegy mh. (Székesfehérvár) Station Labels */}
        <g transform="translate(1635, 425) rotate(-45)">
          <text
            x={0}
            y={0}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={600}
            fill={colors.labelMuted}
            className="select-none"
          >
            Maroshegy mh.
          </text>
        </g>
        <g transform="translate(1660, 480) rotate(-45)">
          <text
            x={0}
            y={0}
            textAnchor="middle"
            fontSize={9.5}
            fontWeight={600}
            fill={colors.labelMuted}
            className="select-none"
          >
            Maroshegy mh.
          </text>
        </g>

        {/* Track 26 Weighbridge (vágánymérleg) Icon */}
        <g transform="translate(712, 84)" opacity={0.8}>
          <rect
            x={-11}
            y={-15}
            width={22}
            height={11}
            fill="none"
            stroke={colors.trackDecorative}
            strokeWidth={1.3}
          />
          <line x1={-6} y1={-4} x2={-11} y2={0} stroke={colors.trackDecorative} strokeWidth={1.2} />
          <line x1={6} y1={-4} x2={11} y2={0} stroke={colors.trackDecorative} strokeWidth={1.2} />
        </g>

        {/* Diesel Üzemanyagkút (Fuel Pump) Icon at TKUT */}
        <g transform="translate(802, 52)" opacity={0.95}>
          <rect
            x={-8}
            y={-10}
            width={11}
            height={15}
            rx={1.5}
            fill={isDark ? '#1E293B' : '#F8FAFC'}
            stroke="#F59E0B"
            strokeWidth={1.2}
          />
          <rect x={-6} y={-8} width={7} height={4.5} rx={0.6} fill="#FDE68A" />
          <path
            d="M 3 -6 L 6.5 -6 L 6.5 2.5 L 4.5 2.5"
            fill="none"
            stroke="#F59E0B"
            strokeWidth={1.2}
          />
          <text
            x={-13}
            y={3}
            textAnchor="end"
            fontSize={7.5}
            fontWeight={700}
            fill="#F59E0B"
            className="font-mono-tabular select-none"
          >
            ÜZEMANYAGKÚT
          </text>
        </g>

        {/* Decorative Freight/Garden Sidings (if any) */}
        {DECORATIVE_TRACKS.map((dt) => (
          <g key={dt.label}>
            <line
              x1={dt.x1}
              y1={dt.y}
              x2={dt.x2}
              y2={dt.y}
              stroke={colors.trackDecorative}
              strokeWidth={2}
              strokeLinecap="round"
            />
            <text
              x={(dt.x1 + dt.x2) / 2}
              y={dt.y - 6}
              textAnchor="middle"
              fontSize={9.5}
              fill={colors.labelMuted}
              className="font-mono-tabular select-none"
            >
              {dt.label}
            </text>
          </g>
        ))}
      </>
    ),
    [auxSystems.yardLighting, colors, isDark]
  );

  const bufferStopsSvg = useMemo(
    () =>
      BUFFER_NODES.map((buf) => {
        let angleDeg = 0;
        const connEdge = EDGES.find((e) => e.left === buf.id || e.right === buf.id);
        if (connEdge) {
          let adjX: number | undefined;
          let adjY: number | undefined;
          if (connEdge.left === buf.id) {
            if (connEdge.points && connEdge.points.length > 0) {
              [adjX, adjY] = connEdge.points[0];
            } else if (NODES[connEdge.right]) {
              adjX = NODES[connEdge.right].x;
              adjY = NODES[connEdge.right].y;
            }
          } else {
            if (connEdge.points && connEdge.points.length > 0) {
              [adjX, adjY] = connEdge.points[connEdge.points.length - 1];
            } else if (NODES[connEdge.left]) {
              adjX = NODES[connEdge.left].x;
              adjY = NODES[connEdge.left].y;
            }
          }
          if (adjX !== undefined && adjY !== undefined) {
            const dx = buf.x - adjX;
            const dy = buf.y - adjY;
            if (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
              angleDeg = (Math.atan2(dy, dx) * 180) / Math.PI;
            }
          }
        }
        return (
          <g key={buf.id} transform={`translate(${buf.x}, ${buf.y}) rotate(${angleDeg.toFixed(1)})`}>
            <line
              x1={0}
              y1={-6}
              x2={0}
              y2={6}
              stroke={colors.trackFree}
              strokeWidth={2.5}
            />
            <line
              x1={-3}
              y1={-6}
              x2={3}
              y2={-6}
              stroke={colors.trackFree}
              strokeWidth={1.6}
            />
            <line
              x1={-3}
              y1={6}
              x2={3}
              y2={6}
              stroke={colors.trackFree}
              strokeWidth={1.6}
            />
          </g>
        );
      }),
    [colors.trackFree]
  );

  const renderSignalMarker = (sig: SignalDef) => {
    const aspect = clearedSignalAspects.get(sig.id);
    const isExcluded = excludedSignalSet.has(sig.id);
    const isFaulty = faultySignalSet.has(sig.id);
    const isSelected = selectedStartSignalId === sig.id;
    const isApproachTarget =
      selectedTrainObj &&
      ((selectedTrainObj.status === 'APPROACHING' &&
        PORTALS_MAP.get(selectedTrainObj.originPortalId)?.entrySignalId === sig.id) ||
        selectedTrainObj.holdingAtSignalId === sig.id ||
        (selectedTrainObj.status === 'SHUNTING' &&
          !selectedTrainObj.activeRouteId &&
          Boolean(sig.governedEdgeId) &&
          selectedTrainObj.currentEdgeId === sig.governedEdgeId));

    const isBlockRouteTarget =
      routeMode === 'TRAIN' &&
      startSignalObj !== null &&
      sig.id !== startSignalObj.id &&
      sig.kind === 'BLOCK' &&
      !sig.unusedBranchSignal &&
      sig.direction === startSignalObj.direction &&
      (startSignalObj.kind === 'ENTRY' ||
        startSignalObj.kind === 'EXIT' ||
        startSignalObj.kind === 'BLOCK') &&
      (!startSignalObj.portalId || sig.portalId === startSignalObj.portalId);

    const targetTrackForSig = sig.trackId ? STATION_TRACKS_MAP.get(sig.trackId) : undefined;
    const isExitSignalTargetForEntry =
      routeMode === 'TRAIN' &&
      startSignalObj !== null &&
      (startSignalObj.kind === 'ENTRY' ||
        (startSignalObj.kind === 'BLOCK' && startSignalObj.direction === 'WEST')) &&
      sig.kind === 'EXIT' &&
      !sig.groupTrackIds?.length &&
      Boolean(targetTrackForSig) &&
      !targetTrackForSig!.isSiding &&
      sig.direction === startSignalObj.direction &&
      !sig.unusedBranchSignal &&
      !excludedSignalSet.has(sig.id) &&
      !excludedTrackSet.has(targetTrackForSig!.id) &&
      !trackTrainMap.has(targetTrackForSig!.id) &&
      !occupiedEdgeIds.has(targetTrackForSig!.edgeId) &&
      !activeRoutes.some((rt) => rt.targetTrackId === targetTrackForSig!.id);

    const targetPortalForSig =
      sig.kind === 'ENTRY' && sig.portalId ? PORTALS_MAP.get(sig.portalId) : undefined;
    const isPortalDestSignalTarget =
      routeMode === 'TRAIN' &&
      startSignalObj !== null &&
      sig.id !== startSignalObj.id &&
      Boolean(targetPortalForSig) &&
      (startSignalObj.kind === 'EXIT' ||
        startSignalObj.kind === 'ENTRY' ||
        startSignalObj.kind === 'BLOCK') &&
      targetPortalForSig!.directionOut === startSignalObj.direction &&
      (!startSignalObj.portalId ||
        startSignalObj.kind === 'ENTRY' ||
        startSignalObj.portalId === targetPortalForSig!.id);

    // Direction offsets for schematic signal symbol
    const dirMult = sig.direction === 'EAST' ? 1 : -1;
    const headRotateTransform =
      [
        sig.angleDeg ? `rotate(${sig.angleDeg})` : '',
        sig.flipMastSide ? 'scale(1, -1)' : '',
      ]
        .filter(Boolean)
        .join(' ') || undefined;

    const isShuntSig = sig.kind === 'SHUNT';
    const isMastShunt = Boolean(sig.isMastShuntSignal);
    const isSwitchDwarfShunt = isShuntSig && !isMastShunt && Boolean(sig.governedEdgeId);
    const isShuntRouteTarget =
      routeMode === 'SHUNT' &&
      startSignalObj !== null &&
      sig.id !== startSignalObj.id &&
      (startSignalObj.kind === 'EXIT' || startSignalObj.kind === 'SHUNT') &&
      isSwitchDwarfShunt &&
      !isExcluded &&
      !isFaulty;

    const isShuntVisible =
      !isShuntSig ||
      isMastShunt ||
      isSwitchDwarfShunt ||
      routeMode === 'SHUNT' ||
      isSelected ||
      Boolean(aspect) ||
      isExcluded ||
      isFaulty;

    if (!isShuntVisible) {
      return null;
    }

    const hasWaitingShuntTrain =
      isShuntSig &&
      (holdingShuntSignalIds.has(sig.id) ||
        (sig.governedEdgeId ? holdingShuntEdgeIds.has(sig.governedEdgeId) : false));

    // Keep signal click targets comfortable; exclude unused branch signals from mainline interaction
    const isMainInteractive =
      sig.kind === 'ENTRY' ||
      sig.kind === 'EXIT' ||
      (sig.kind === 'BLOCK' && !sig.unusedBranchSignal) ||
      isMastShunt ||
      hasWaitingShuntTrain ||
      (routeMode === 'SHUNT' && sig.kind === 'SHUNT');

    const lampColor = isExcluded
      ? '#6B21A8'
      : aspect === 'GREEN'
      ? '#10B981'
      : aspect === 'YELLOW_GREEN'
      ? '#F59E0B'
      : aspect === 'SHUNT_WHITE' || aspect === 'CALL_ON'
      ? '#FFFFFF'
      : isFaulty
      ? '#F59E0B'
      : sig.kind === 'SHUNT'
      ? '#3B82F6'
      : '#EF4444';

    const defaultLabelY = sig.direction === 'EAST' ? 13 : -7;
    const labelX = sig.labelDx ?? 0;
    const labelY = sig.labelDy ?? defaultLabelY;

    if (isShuntSig) {
      if (isMastShunt) {
        return (
          <g
            key={sig.id}
            transform={`translate(${sig.x}, ${sig.y})`}
            data-interactive={isMainInteractive ? 'true' : undefined}
            onClick={(e) => {
              if (!isMainInteractive) return;
              e.stopPropagation();
              onSelectSignal(sig);
            }}
            className={isMainInteractive ? 'cursor-pointer group' : ''}
          >
            {isMainInteractive && <circle r={12} fill="transparent" />}
            {(isSelected || isApproachTarget) && (
              <circle
                r={11.5}
                fill="none"
                stroke={isSelected ? '#38BDF8' : '#F59E0B'}
                strokeWidth={1.8}
                strokeDasharray={isSelected ? undefined : '3 2'}
              />
            )}
            <g transform={headRotateTransform}>
              {/* Mast base circle */}
              <circle
                cx={-5 * dirMult}
                cy={-7 * dirMult}
                r={2.3}
                fill={colors.signalHeadBg}
                stroke={colors.signalMast}
                strokeWidth={1.2}
              />
              {/* Mast stem */}
              <line
                x1={-2.7 * dirMult}
                y1={-7 * dirMult}
                x2={5.5 * dirMult}
                y2={-7 * dirMult}
                stroke={colors.signalMast}
                strokeWidth={1.5}
              />
              {/* Interlocked mast shunt signal blue-white mast bands */}
              <line
                x1={-1.5 * dirMult}
                y1={-7 * dirMult}
                x2={1.2 * dirMult}
                y2={-7 * dirMult}
                stroke="#2563EB"
                strokeWidth={2.3}
              />
              <line
                x1={1.2 * dirMult}
                y1={-7 * dirMult}
                x2={3.6 * dirMult}
                y2={-7 * dirMult}
                stroke="#FFFFFF"
                strokeWidth={2.0}
              />
              {/* Mast Shunt Head (Kék / Fehér) */}
              <rect
                x={dirMult > 0 ? 4 : -12.5}
                y={dirMult > 0 ? -10.5 : 3.5}
                width={8.5}
                height={7}
                rx={3.5}
                fill={lampColor}
                stroke={isSelected ? '#38BDF8' : colors.signalMast}
                strokeWidth={isSelected ? 1.7 : 1.1}
              />
              {aspect === 'SHUNT_WHITE' && (
                <circle
                  cx={dirMult > 0 ? 8.25 : -8.25}
                  cy={dirMult > 0 ? -7 : 7}
                  r={4.7}
                  fill="none"
                  stroke="#3B82F6"
                  strokeWidth={1.3}
                />
              )}
              {(isFaulty || isExcluded) && (
                <g
                  transform={`translate(${dirMult > 0 ? 8.25 : -8.25}, ${
                    dirMult > 0 ? -7 : 7
                  })`}
                >
                  <line x1={-4.8} y1={-4.8} x2={4.8} y2={4.8} stroke="#0F172A" strokeWidth={2.4} strokeLinecap="round" />
                  <line x1={-4.8} y1={4.8} x2={4.8} y2={-4.8} stroke="#0F172A" strokeWidth={2.4} strokeLinecap="round" />
                  <line x1={-4.8} y1={-4.8} x2={4.8} y2={4.8} stroke="#FACC15" strokeWidth={1.3} strokeLinecap="round" />
                  <line x1={-4.8} y1={4.8} x2={4.8} y2={-4.8} stroke="#FACC15" strokeWidth={1.3} strokeLinecap="round" />
                </g>
              )}
            </g>
            <text
              x={sig.labelDx ?? 0}
              y={sig.labelDy ?? 14}
              textAnchor="middle"
              fontSize={9}
              fontWeight={700}
              fill={
                isExcluded
                  ? '#C084FC'
                  : isSelected
                  ? '#38BDF8'
                  : aspect
                  ? '#60A5FA'
                  : isFaulty
                  ? '#F59E0B'
                  : colors.labelText
              }
              className="font-mono-tabular select-none pointer-events-none"
            >
              {sig.label}
            </text>
          </g>
        );
      }

      const dwarfOffsetY = isSwitchDwarfShunt ? -4.8 * dirMult : 0;
      return (
        <g
          key={sig.id}
          transform={`translate(${sig.x}, ${sig.y})`}
          data-interactive={isMainInteractive ? 'true' : undefined}
          onClick={(e) => {
            if (!isMainInteractive) return;
            e.stopPropagation();
            onSelectSignal(sig);
          }}
          className={isMainInteractive ? 'cursor-pointer group' : ''}
        >
          {isMainInteractive && <circle r={8} fill="transparent" />}
          <g transform={headRotateTransform}>
            <g transform={dwarfOffsetY !== 0 ? `translate(0, ${dwarfOffsetY})` : undefined}>
              {(isSelected || isApproachTarget || isShuntRouteTarget) && (
                <circle
                  r={7.5}
                  fill="none"
                  stroke={
                    isSelected
                      ? '#38BDF8'
                      : isApproachTarget
                      ? '#F59E0B'
                      : '#60A5FA'
                  }
                  strokeWidth={1.5}
                  strokeDasharray={isSelected ? undefined : '2.5 1.5'}
                />
              )}
              {/* Directional Dwarf Shunt Rear Mast Base */}
              <line
                x1={-3.4 * dirMult}
                y1={-3.5}
                x2={-3.4 * dirMult}
                y2={3.5}
                stroke={colors.signalMast}
                strokeWidth={1.5}
              />
              {/* Directional D-shaped Dwarf Shunt Housing */}
              <path
                d={
                  dirMult > 0
                    ? 'M -3.2 -3.1 L 1.1 -3.1 A 3.1 3.1 0 0 1 1.1 3.1 L -3.2 3.1 Z'
                    : 'M 3.2 -3.1 L -1.1 -3.1 A 3.1 3.1 0 0 0 -1.1 3.1 L 3.2 3.1 Z'
                }
                fill={lampColor}
                stroke={isSelected ? '#38BDF8' : colors.signalMast}
                strokeWidth={isSelected ? 1.4 : 0.9}
              />
              {aspect === 'SHUNT_WHITE' && (
                <circle
                  cx={1.1 * dirMult}
                  cy={0}
                  r={4.5}
                  fill="none"
                  stroke="#3B82F6"
                  strokeWidth={1.15}
                />
              )}
              {(isFaulty || isExcluded) && (
                <g transform={`translate(${0.8 * dirMult}, 0)`}>
                  <line x1={-3.4} y1={-3.4} x2={3.4} y2={3.4} stroke="#0F172A" strokeWidth={2} strokeLinecap="round" />
                  <line x1={-3.4} y1={3.4} x2={3.4} y2={-3.4} stroke="#0F172A" strokeWidth={2} strokeLinecap="round" />
                  <line x1={-3.4} y1={-3.4} x2={3.4} y2={3.4} stroke="#FACC15" strokeWidth={1.1} strokeLinecap="round" />
                  <line x1={-3.4} y1={3.4} x2={3.4} y2={-3.4} stroke="#FACC15" strokeWidth={1.1} strokeLinecap="round" />
                </g>
              )}
            </g>
          </g>
          {(routeMode === 'SHUNT' || isSelected || isExcluded || isFaulty) && (
            <text
              x={sig.labelDx ?? 0}
              y={sig.labelDy ?? (dirMult > 0 ? -9.5 : 13.5)}
              textAnchor="middle"
              fontSize={7.2}
              fontWeight={700}
              fill={
                isExcluded
                  ? '#C084FC'
                  : isSelected
                  ? '#38BDF8'
                  : aspect
                  ? '#60A5FA'
                  : isFaulty
                  ? '#F59E0B'
                  : colors.labelMuted
              }
              className="font-mono-tabular select-none pointer-events-none"
            >
              {sig.label}
            </text>
          )}
        </g>
      );
    }

    return (
      <g
        key={sig.id}
        transform={`translate(${sig.x}, ${sig.y})`}
        data-interactive={isMainInteractive ? 'true' : undefined}
        onClick={(e) => {
          if (!isMainInteractive) return;
          e.stopPropagation();
          onSelectSignal(sig);
        }}
        className={isMainInteractive ? 'cursor-pointer group' : ''}
      >
        {/* Invisible comfortable click target */}
        {isMainInteractive && (
          <circle r={15} fill="transparent" />
        )}

        {/* Selection or Target highlight ring */}
        {(isSelected ||
          isApproachTarget ||
          isBlockRouteTarget ||
          isExitSignalTargetForEntry ||
          isPortalDestSignalTarget) && (
          <circle
            r={12}
            fill="none"
            stroke={
              isSelected
                ? '#38BDF8'
                : isBlockRouteTarget ||
                  isExitSignalTargetForEntry ||
                  isPortalDestSignalTarget
                ? '#10B981'
                : '#F59E0B'
            }
            strokeWidth={2}
            strokeDasharray={isSelected ? undefined : '3 2'}
          />
        )}

        {/* Signal Mast & Head (MÁV F.1. tolatásjelzővel egyesített fényfőjelző support) */}
        <g transform={headRotateTransform}>
          {/* Mast base circle */}
          <circle
            cx={-5 * dirMult}
            cy={-7 * dirMult}
            r={2.5}
            fill={colors.signalHeadBg}
            stroke={colors.signalMast}
            strokeWidth={1.3}
          />
          {/* Mast stem */}
          <line
            x1={-2.5 * dirMult}
            y1={-7 * dirMult}
            x2={6 * dirMult}
            y2={-7 * dirMult}
            stroke={colors.signalMast}
            strokeWidth={1.5}
          />
          {/* F.1. combined main+shunt mast stripes (piros-fehér, átlós kék csíkkal) */}
          {sig.isCombinedShuntSignal && (
            <>
              <line
                x1={-1.5 * dirMult}
                y1={-7 * dirMult}
                x2={2.5 * dirMult}
                y2={-7 * dirMult}
                stroke="#EF4444"
                strokeWidth={2.2}
              />
              <line
                x1={0.3 * dirMult}
                y1={-8.2 * dirMult}
                x2={1.7 * dirMult}
                y2={-5.8 * dirMult}
                stroke="#3B82F6"
                strokeWidth={1.3}
              />
            </>
          )}

          {/* Upper Main Signal Lamp Housing: dark (#1E293B) on SHUNT_WHITE per MÁV F.1. */}
          {(() => {
            const upperHeadColor =
              sig.isCombinedShuntSignal && aspect === 'SHUNT_WHITE' && !isExcluded
                ? '#1E293B'
                : sig.isCombinedShuntSignal && aspect === 'CALL_ON' && !isExcluded
                ? '#EF4444'
                : lampColor;
            const upperHeadStroke =
              isSelected
                ? '#38BDF8'
                : sig.isCombinedShuntSignal && aspect === 'SHUNT_WHITE'
                ? '#64748B'
                : colors.signalMast;

            return (
              <rect
                x={dirMult > 0 ? 4 : -13}
                y={dirMult > 0 ? -10.5 : 3.5}
                width={9}
                height={7}
                rx={3.5}
                fill={upperHeadColor}
                stroke={upperHeadStroke}
                strokeWidth={isSelected ? 1.8 : 1.1}
              />
            );
          })()}

          {/* Lower Auxiliary Shunt Head on combined F.1. signals */}
          {sig.isCombinedShuntSignal && (
            <rect
              x={dirMult > 0 ? -0.5 : -6.5}
              y={dirMult > 0 ? -4.2 : 0.2}
              width={5.8}
              height={4.4}
              rx={2}
              fill={
                aspect === 'SHUNT_WHITE' || aspect === 'CALL_ON'
                  ? '#FFFFFF'
                  : '#1E293B'
              }
              stroke={
                aspect === 'SHUNT_WHITE'
                  ? '#3B82F6'
                  : aspect === 'CALL_ON'
                  ? '#06B6D4'
                  : colors.signalMast
              }
              strokeWidth={aspect === 'SHUNT_WHITE' || aspect === 'CALL_ON' ? 1.25 : 0.85}
            />
          )}

          {/* Second subtle yellow/green aspect indicator if diverging */}
          {aspect === 'YELLOW_GREEN' && (
            <circle
              cx={dirMult > 0 ? 11 : -11}
              cy={dirMult > 0 ? -7 : 7}
              r={2.1}
              fill="#10B981"
            />
          )}
          {/* Call-on flashing white ring indicator */}
          {aspect === 'CALL_ON' && (
            <circle
              cx={
                sig.isCombinedShuntSignal
                  ? dirMult > 0
                    ? 2.4
                    : -3.6
                  : dirMult > 0
                  ? 8.5
                  : -8.5
              }
              cy={
                sig.isCombinedShuntSignal
                  ? dirMult > 0
                    ? -2
                    : 2.4
                  : dirMult > 0
                  ? -7
                  : 7
              }
              r={4.2}
              fill="none"
              stroke="#06B6D4"
              strokeWidth={1.3}
              strokeDasharray="2 1.5"
            />
          )}
          {/* Shunt blue halo around lower auxiliary white light */}
          {aspect === 'SHUNT_WHITE' && (
            <circle
              cx={
                sig.isCombinedShuntSignal
                  ? dirMult > 0
                    ? 2.4
                    : -3.6
                  : dirMult > 0
                  ? 8.5
                  : -8.5
              }
              cy={
                sig.isCombinedShuntSignal
                  ? dirMult > 0
                    ? -2
                    : 2.4
                  : dirMult > 0
                  ? -7
                  : 7
              }
              r={4.3}
              fill="none"
              stroke="#3B82F6"
              strokeWidth={1.3}
            />
          )}
          {/* F.1. Érvénytelen / Használhatatlan főjelző sárga-fekete ferde kereszt (×) */}
          {(isFaulty || isExcluded) && (
            <g
              transform={`translate(${dirMult > 0 ? 8.5 : -8.5}, ${
                dirMult > 0 ? -7 : 7
              })`}
            >
              <line
                x1={-5.5}
                y1={-5.5}
                x2={5.5}
                y2={5.5}
                stroke="#0F172A"
                strokeWidth={2.8}
                strokeLinecap="round"
              />
              <line
                x1={-5.5}
                y1={5.5}
                x2={5.5}
                y2={-5.5}
                stroke="#0F172A"
                strokeWidth={2.8}
                strokeLinecap="round"
              />
              <line
                x1={-5.5}
                y1={-5.5}
                x2={5.5}
                y2={5.5}
                stroke="#FACC15"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
              <line
                x1={-5.5}
                y1={5.5}
                x2={5.5}
                y2={-5.5}
                stroke="#FACC15"
                strokeWidth={1.5}
                strokeLinecap="round"
              />
            </g>
          )}
        </g>

        {/* Fault or Exclusion badge on signal */}
        {isFaulty && (
          <text
            x={10}
            y={-12}
            fontSize={9}
            fontWeight={800}
            fill="#F59E0B"
            className="font-mono-tabular select-none pointer-events-none"
          >
            !ZAV
          </text>
        )}
        {isExcluded && (
          <text
            x={0}
            y={-14}
            textAnchor="middle"
            fontSize={7.5}
            fontWeight={700}
            fill="#C084FC"
            className="font-mono-tabular select-none pointer-events-none"
          >
            ZÁR
          </text>
        )}

        {/* Signal Name Label */}
        <text
          x={labelX}
          y={labelY}
          textAnchor="middle"
          className="font-mono-tabular select-none pointer-events-none"
          fontSize={isMainInteractive ? 10 : 8.5}
          fontWeight={isSelected || isMainInteractive ? 700 : 500}
          fill={
            isExcluded
              ? '#C084FC'
              : isSelected
              ? '#38BDF8'
              : aspect === 'SHUNT_WHITE'
              ? '#60A5FA'
              : aspect === 'CALL_ON'
              ? '#22D3EE'
              : aspect
              ? '#10B981'
              : isFaulty
              ? '#F59E0B'
              : colors.labelText
          }
        >
          {sig.label}
        </text>
      </g>
    );
  };

  return (
    <div
      ref={svgContainerRef}
      className={`relative w-full h-full overflow-hidden select-none touch-none ${
        isDark ? 'bg-[#0B1117]' : 'bg-[#ECE9E2]'
      } ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* Top-Left Zoom & Selection Controls */}
      <div
        data-map-hud="true"
        className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 z-10 flex flex-wrap items-center gap-1.5 pointer-events-auto"
      >
        <div
          className={`flex items-center gap-0.5 rounded-lg border px-1 py-0.5 text-xs ${
            isDark
              ? 'bg-[#131C26]/95 border-slate-700/80 text-slate-200'
              : 'bg-white/90 border-stone-300 text-slate-800'
          }`}
        >
          <button
            type="button"
            onClick={() => applyView(zoomRef.current + 0.2, panRef.current)}
            className="p-2 sm:p-1.5 rounded hover:bg-slate-500/15 transition-colors"
            title="Nagyítás"
            aria-label="Nagyítás"
          >
            <Plus className="w-3.5 h-3.5" />
          </button>
          <span className="font-mono-tabular px-1.5 text-[11px] font-semibold">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => applyView(zoomRef.current - 0.2, panRef.current)}
            className="p-2 sm:p-1.5 rounded hover:bg-slate-500/15 transition-colors"
            title="Kicsinyítés"
            aria-label="Kicsinyítés"
          >
            <Minus className="w-3.5 h-3.5" />
          </button>
          <div className={`w-px h-4 mx-0.5 ${isDark ? 'bg-slate-700' : 'bg-stone-300'}`} />
          <button
            type="button"
            onClick={resetView}
            className="p-2 sm:p-1.5 rounded hover:bg-slate-500/15 transition-colors flex items-center gap-1"
            title="Nézet alaphelyzetbe"
            aria-label="Nézet alaphelyzetbe"
          >
            <Maximize2 className="w-3.5 h-3.5" />
          </button>
        </div>

        {(selectedStartSignalId ||
          selectedTrainId ||
          selectedTrackId ||
          selectedSwitchId ||
          selectedCrossingId) && (
          <button
            type="button"
            onClick={onClearSelection}
            className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              isDark
                ? 'bg-sky-950/90 border-sky-700 text-sky-200 hover:bg-sky-900'
                : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>
              Kijelölés törlése
              {startSignalObj
                ? ` (${startSignalObj.label})`
                : selectedTrainObj
                ? ` (${selectedTrainObj.number})`
                : ' · Állomási pult'}
            </span>
          </button>
        )}
      </div>

      {/* Bottom-Right Compact Schematic Key (clear of tracks & top signals) */}
      <div
        className={`absolute bottom-2 right-2 z-10 hidden lg:flex items-center gap-3 rounded-lg border px-2.5 py-1 text-[11px] pointer-events-none ${
          isDark
            ? 'bg-[#131C26]/90 border-slate-700/80 text-slate-300'
            : 'bg-white/90 border-stone-300 text-slate-700'
        }`}
      >
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-1 rounded-full bg-slate-500" />
          Szabad
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-1 rounded-full bg-emerald-500" />
          Vonatút
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-1 rounded-full bg-blue-500" />
          Tolatás
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-1 rounded-full bg-red-500" />
          Foglalt
        </span>
        <span className="flex items-center gap-1.5">
          <span className="inline-block w-3 h-1 rounded-full bg-amber-500" />
          Zavar / Hívó
        </span>
      </div>

      {/* Interactive SVG Canvas */}
      <svg
        viewBox="-50 -10 1960 975"
        className="w-full h-full touch-none"
        style={{
          transform: `translate(${pan.x}px, ${pan.y}px) scale(${zoom})`,
          transformOrigin: 'center center',
          transition: isDragging ? 'none' : 'transform 120ms ease-out',
        }}
        onClickCapture={(e) => {
          if (didPanDragRef.current) {
            e.stopPropagation();
            e.preventDefault();
            didPanDragRef.current = false;
          }
        }}
        onClick={(e) => {
          if (didPanDragRef.current) {
            didPanDragRef.current = false;
            return;
          }
          if (!(e.target as HTMLElement).closest('[data-interactive="true"]')) {
            onClearSelection();
          }
        }}
      >
        {staticDecorSvg}

        {/* Track Edges (Base Layer) */}
        {EDGES.map((edge) => {
          const left = NODES[edge.left];
          const right = NODES[edge.right];
          if (!left || !right) return null;

          const isFaulty = faultyEdgeSet.has(edge.id);
          const catenaryInc = catenaryEdgeMap.get(edge.id);
          const slowInc = slowOrderEdgeMap.get(edge.id);
          const isCatenaryBroken = Boolean(catenaryInc && catenaryInc.phase !== 'REPAIRED');
          const isSlowOrder = Boolean(slowInc && slowInc.phase !== 'REPAIRED');
          const isTrackExcluded = edge.trackId ? excludedTrackSet.has(edge.trackId) : false;
          const isOccupied = occupiedEdgeIds.has(edge.id);
          const isReleasing = emergencyReleaseEdgeIds.has(edge.id);
          const isShuntLocked = shuntLockedEdgeIds.has(edge.id);
          const isCallOnLocked = callOnLockedEdgeIds.has(edge.id);
          const isLocked = lockedEdgeIds.has(edge.id);

          const strokeColor = isFaulty
            ? '#F59E0B'
            : isTrackExcluded
            ? '#A855F7'
            : isCatenaryBroken
            ? '#F97316'
            : isSlowOrder
            ? '#EAB308'
            : isReleasing
            ? '#F97316'
            : isOccupied
            ? colors.trackOccupied
            : isShuntLocked
            ? '#3B82F6'
            : isCallOnLocked
            ? '#06B6D4'
            : isLocked
            ? colors.trackLocked
            : edge.isVisualOnly
            ? colors.trackDecorative
            : colors.trackFree;

          const strokeWidth =
            isOccupied ||
            isLocked ||
            isShuntLocked ||
            isCallOnLocked ||
            isReleasing ||
            isFaulty ||
            isCatenaryBroken ||
            isSlowOrder
              ? 4.4
              : edge.isVisualOnly
              ? 1.8
              : 2.6;

          const dashArray = isFaulty
            ? '7 4'
            : isTrackExcluded
            ? '5 4'
            : isCatenaryBroken
            ? '8 3'
            : isSlowOrder
            ? '10 3'
            : isCallOnLocked
            ? '8 4'
            : isReleasing
            ? '6 3'
            : undefined;

          const polyPoints =
            edge.points && edge.points.length > 0
              ? [
                  `${left.x},${left.y}`,
                  ...edge.points.map(([px, py]) => `${px},${py}`),
                  `${right.x},${right.y}`,
                ].join(' ')
              : null;

          return (
            <g key={edge.id}>
              {polyPoints ? (
                <polyline
                  points={polyPoints}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  opacity={edge.isVisualOnly ? 0.65 : 1}
                />
              ) : (
                <line
                  x1={left.x}
                  y1={left.y}
                  x2={right.x}
                  y2={right.y}
                  stroke={strokeColor}
                  strokeWidth={strokeWidth}
                  strokeDasharray={dashArray}
                  strokeLinecap="round"
                  opacity={edge.isVisualOnly ? 0.65 : 1}
                />
              )}
              {isFaulty && (
                <text
                  x={(left.x + right.x) / 2}
                  y={(left.y + right.y) / 2 + 12}
                  textAnchor="middle"
                  fontSize={8.5}
                  fontWeight={800}
                  fill="#F59E0B"
                  className="font-mono-tabular select-none pointer-events-none"
                >
                  TENG.ZAVAR
                </text>
              )}
            </g>
          );
        })}

        {/* Buffer Stops (Ütközőbakok) */}
        {bufferStopsSvg}

        {/* Interactive Level Crossings (Maroshegy: AS-V5m, AS-V5h) */}
        {LEVEL_CROSSINGS.map((lc) => {
          const st = crossings[lc.id];
          const isAutoClosed = autoClosedCrossingIds.has(lc.id);
          const isManualClosed = st?.manualClosed ?? false;
          const isFaulty = st?.faulty ?? false;
          const isClosed = isAutoClosed || isManualClosed;
          const isSelected = selectedCrossingId === lc.id;

          const statusStroke = isFaulty
            ? '#F59E0B'
            : isClosed
            ? '#10B981'
            : '#94A3B8';

          return (
            <g
              key={lc.id}
              transform={`translate(${lc.x}, ${lc.y})`}
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                onSelectCrossing(lc.id);
              }}
              className="cursor-pointer"
            >
              <g transform={lc.angleDeg ? `rotate(${lc.angleDeg})` : undefined}>
                <rect x={-16} y={-44} width={32} height={88} fill="transparent" />
                {/* Road corridor line perpendicular to diagonal track */}
                <line
                  x1={0}
                  y1={-40}
                  x2={0}
                  y2={40}
                  stroke={isDark ? 'rgba(148,163,184,0.22)' : 'rgba(71,85,105,0.22)'}
                  strokeWidth={8}
                  strokeLinecap="round"
                />
                {/* Barrier bar */}
                <line
                  x1={0}
                  y1={-38}
                  x2={isClosed ? 0 : 12}
                  y2={isClosed ? 38 : -24}
                  stroke={statusStroke}
                  strokeWidth={2.4}
                  strokeDasharray={isClosed ? '6 4' : undefined}
                />
                {/* Selection ring */}
                {isSelected && (
                  <rect
                    x={-14}
                    y={-46}
                    width={28}
                    height={92}
                    rx={4}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth={1.6}
                  />
                )}
              </g>
              {/* Upright Crossing Badge placed clear of Maroshegy signal labels */}
              <g transform="translate(34, 42)">
                {isFaulty && (
                  <g transform="translate(-39, -1)" aria-label="F.1. Fedező jelző">
                    <rect
                      x={-7}
                      y={-6.5}
                      width={14}
                      height={12}
                      rx={1}
                      fill="#DC2626"
                      stroke="#FFFFFF"
                      strokeWidth={1.4}
                    />
                    <rect
                      x={-5.2}
                      y={-4.7}
                      width={10.4}
                      height={8.4}
                      fill="none"
                      stroke="#FFFFFF"
                      strokeWidth={0.6}
                      opacity={0.8}
                    />
                  </g>
                )}
                <rect
                  x={-28}
                  y={-9}
                  width={56}
                  height={15}
                  rx={3}
                  fill={isDark ? '#0F172A' : '#FFFFFF'}
                  stroke={statusStroke}
                  strokeWidth={1.1}
                />
                <text
                  x={0}
                  y={1.5}
                  textAnchor="middle"
                  fontSize={7.8}
                  fontWeight={700}
                  fill={isFaulty ? '#F59E0B' : isClosed ? '#10B981' : colors.labelText}
                  className="font-mono-tabular select-none"
                >
                  {lc.code} {isFaulty ? 'F.1.!' : isClosed ? 'Z' : 'NY'}
                </text>
              </g>
            </g>
          );
        })}

        {/* Interactive Station Track Hit Zones & Labels (01..26, Kerti 1..2) */}
        {STATION_TRACKS.map((st) => {
          const isSelected = selectedTrackId === st.id;
          const isExcluded = excludedTrackSet.has(st.id);
          const isStoredTarget = storedTargetTrackSet.has(st.id);
          const isShuntMode =
            routeMode === 'SHUNT' &&
            startSignalObj !== null &&
            (startSignalObj.kind === 'ENTRY' ||
              startSignalObj.kind === 'EXIT' ||
              startSignalObj.kind === 'SHUNT');
          const isEntryTargetMode =
            routeMode === 'TRAIN' &&
            startSignalObj !== null &&
            (startSignalObj.kind === 'ENTRY' ||
              (startSignalObj.kind === 'BLOCK' && startSignalObj.direction === 'WEST')) &&
            !st.isSiding;
          const isRouteTargetMode = isEntryTargetMode || isShuntMode;
          const trainsOnTrack = trackTrainListMap.get(st.id) ?? [];
          const trainOnTrack = trackTrainMap.get(st.id);
          const kertiFlirtUnits = trainsOnTrack
            .filter((t) => t.rollingStock === 'EMU' && t.emuModel !== 'KISS')
            .reduce((acc, t) => acc + (t.unitCount ?? Math.max(1, Math.round(t.lengthMeters / 77))), 0);
          const kertiKissUnits = trainsOnTrack
            .filter((t) => t.rollingStock === 'EMU' && t.emuModel === 'KISS')
            .reduce((acc, t) => acc + (t.unitCount ?? Math.max(1, Math.round(t.lengthMeters / 156))), 0);
          const isTrackFull =
            st.id === 'TK1' || st.id === 'TK2'
              ? kertiKissUnits >= 1 || kertiFlirtUnits >= 2
              : Boolean(trainOnTrack);

          const isPreferredForSelectedTrain =
            selectedTrainObj?.preferredTrack === st.id;
          const effTrackLength =
            selectedTrainObj && selectedTrainObj.category !== 'TEHER' && st.passengerLength
              ? st.passengerLength
              : st.usableLength;
          const isTooShort =
            selectedTrainObj ? selectedTrainObj.lengthMeters > effTrackLength : false;

          const y2 = st.yEnd ?? st.y;
          const isDiag = st.yEnd !== undefined && st.yEnd !== st.y;
          const centerX = (st.xStart + st.xEnd) / 2;
          const centerY = (st.y + y2) / 2;
          const segLen = Math.hypot(st.xEnd - st.xStart, y2 - st.y);
          const diagAngle = isDiag
            ? (Math.atan2(y2 - st.y, st.xEnd - st.xStart) * 180) / Math.PI
            : 0;
          const ringWidth = Math.min(132, Math.max(52, segLen - 18));

          return (
            <g
              key={st.id}
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                onSelectTrack(st.id);
              }}
              className="cursor-pointer group"
            >
              <g
                transform={`translate(${centerX}, ${centerY})${
                  isDiag ? ` rotate(${diagAngle.toFixed(2)})` : ''
                }`}
              >
                {/* Wide click target along the track */}
                <rect
                  x={-Math.max(40, segLen - 24) / 2}
                  y={-12}
                  width={Math.max(40, segLen - 24)}
                  height={24}
                  fill="transparent"
                />

                {/* Route Target Affordance Ring when Signal is selected */}
                {isRouteTargetMode && !isTrackFull && !isExcluded && (
                  <rect
                    x={-ringWidth / 2}
                    y={-11}
                    width={ringWidth}
                    height={22}
                    rx={4}
                    fill={
                      isShuntMode
                        ? isDark
                          ? 'rgba(59, 130, 246, 0.16)'
                          : 'rgba(37, 99, 235, 0.12)'
                        : isDark
                        ? 'rgba(16, 185, 129, 0.14)'
                        : 'rgba(5, 150, 105, 0.12)'
                    }
                    stroke={isTooShort ? '#EF4444' : isShuntMode ? '#3B82F6' : '#10B981'}
                    strokeWidth={isPreferredForSelectedTrain ? 1.8 : 1}
                    strokeDasharray={isPreferredForSelectedTrain ? undefined : '3 2'}
                  />
                )}

                {/* Stored Route Pre-selection Ring */}
                {isStoredTarget && (
                  <rect
                    x={-(ringWidth + 4) / 2}
                    y={-12}
                    width={ringWidth + 4}
                    height={24}
                    rx={4}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth={1.3}
                    strokeDasharray="4 3"
                  />
                )}

                {/* Selected Track Highlight */}
                {isSelected && (
                  <rect
                    x={-Math.max(40, segLen - 28) / 2}
                    y={-11}
                    width={Math.max(40, segLen - 28)}
                    height={22}
                    rx={4}
                    fill="none"
                    stroke="#38BDF8"
                    strokeWidth={1.6}
                  />
                )}
              </g>

              {/* MÁV F.1. Warning Signs along Track */}
              {(() => {
                const trackInc = incidentByTrackId.get(st.id);
                const westSignX = st.xStart + 26;
                const eastSignX = st.xEnd - 26;
                const westSignY = st.y;
                const eastSignY = st.yEnd ?? st.y;

                return (
                  <>
                    {/* F.1. Vágányzáró jelző (Megállj!) fehér kör fekete vízszintes sávval */}
                    {isExcluded && (
                      <>
                        <g transform={`translate(${westSignX}, ${westSignY})`}>
                          <circle
                            r={6.2}
                            fill="#FFFFFF"
                            stroke="#0F172A"
                            strokeWidth={1.5}
                          />
                          <line
                            x1={-5.4}
                            y1={0}
                            x2={5.4}
                            y2={0}
                            stroke="#0F172A"
                            strokeWidth={2.2}
                          />
                        </g>
                        <g transform={`translate(${eastSignX}, ${eastSignY})`}>
                          <circle
                            r={6.2}
                            fill="#FFFFFF"
                            stroke="#0F172A"
                            strokeWidth={1.5}
                          />
                          <line
                            x1={-5.4}
                            y1={0}
                            x2={5.4}
                            y2={0}
                            stroke="#0F172A"
                            strokeWidth={2.2}
                          />
                        </g>
                      </>
                    )}

                    {/* F.1. Áramszedőt leengedni! + Villamos járművel továbbhaladni tilos */}
                    {trackInc?.kind === 'CATENARY_BREAK' && trackInc.phase !== 'REPAIRED' && (
                      <>
                        {/* West end: Áramszedőt leengedni! (kék rombusz vízszintes fehér csíkkal) */}
                        <g transform={`translate(${westSignX}, ${westSignY - 11})`}>
                          <polygon
                            points="0,-7 7,0 0,7 -7,0"
                            fill="#1D4ED8"
                            stroke="#FFFFFF"
                            strokeWidth={1.3}
                          />
                          <line
                            x1={-4.6}
                            y1={0}
                            x2={4.6}
                            y2={0}
                            stroke="#FFFFFF"
                            strokeWidth={2.1}
                          />
                        </g>
                        {/* East end: Tilos a továbbhaladás villamos járművel (kék rombusz belső fehér rombusszal) */}
                        <g transform={`translate(${eastSignX}, ${eastSignY - 11})`}>
                          <polygon
                            points="0,-7 7,0 0,7 -7,0"
                            fill="#1D4ED8"
                            stroke="#FFFFFF"
                            strokeWidth={1.3}
                          />
                          <polygon points="0,-3.3 3.3,0 0,3.3 -3.3,0" fill="#FFFFFF" />
                        </g>
                      </>
                    )}

                    {/* F.1. Lassújel 20 (sárga háromszög fekete szegéllyel és 20 számmal) */}
                    {trackInc?.kind === 'TRACK_SLOW_ORDER' && trackInc.phase !== 'REPAIRED' && (
                      <>
                        <g transform={`translate(${westSignX}, ${westSignY - 11})`}>
                          <polygon
                            points="-7.5,-6 7.5,-6 0,7"
                            fill="#FACC15"
                            stroke="#0F172A"
                            strokeWidth={1.3}
                          />
                          <text
                            x={0}
                            y={0}
                            textAnchor="middle"
                            fontSize={6.5}
                            fontWeight={800}
                            fill="#0F172A"
                            className="font-mono-tabular select-none pointer-events-none"
                          >
                            20
                          </text>
                        </g>
                        <g transform={`translate(${eastSignX}, ${eastSignY - 11})`}>
                          <polygon
                            points="-7.5,-6 7.5,-6 0,7"
                            fill="#FACC15"
                            stroke="#0F172A"
                            strokeWidth={1.3}
                          />
                          <text
                            x={0}
                            y={0}
                            textAnchor="middle"
                            fontSize={6.5}
                            fontWeight={800}
                            fill="#0F172A"
                            className="font-mono-tabular select-none pointer-events-none"
                          >
                            20
                          </text>
                        </g>
                      </>
                    )}

                    {/* Track Name & Length / F.1. Incident Label */}
                    <text
                      x={centerX + (st.labelDx ?? 0)}
                      y={centerY + (st.labelDy ?? -7)}
                      textAnchor={st.labelDx ? (st.labelDx < 0 ? 'end' : 'start') : 'middle'}
                      fontSize={10}
                      fontWeight={
                        isPreferredForSelectedTrain || isExcluded || Boolean(trackInc)
                          ? 700
                          : 600
                      }
                      fill={
                        trackInc?.phase === 'REPAIRED'
                          ? '#10B981'
                          : isExcluded
                          ? '#C084FC'
                          : trackInc?.kind === 'CATENARY_BREAK'
                          ? '#F97316'
                          : trackInc?.kind === 'TRACK_SLOW_ORDER'
                          ? '#EAB308'
                          : isPreferredForSelectedTrain
                          ? '#F59E0B'
                          : isSelected
                          ? '#38BDF8'
                          : colors.labelText
                      }
                      className="font-mono-tabular select-none"
                    >
                      {trackInc
                        ? trackInc.phase === 'REPAIRED'
                          ? `${st.code} [JAVÍTVA — NYITHATÓ]`
                          : trackInc.phase === 'REPAIRING'
                          ? `${st.code} [ZÁRVA · JAVÍTÁS ${Math.ceil(trackInc.repairRemainingSec)}s]`
                          : isExcluded
                          ? `${st.code} [ZÁRVA]`
                          : trackInc.kind === 'CATENARY_BREAK'
                          ? `${st.code} [F.1. ÁRAMSZEDŐT LE!${
                              trackInc.phase === 'CREW_DISPATCHED'
                                ? ` · ÚTON ${Math.ceil(trackInc.etaRemainingSec)}s`
                                : ''
                            }]`
                          : `${st.code} [F.1. LASSÚJEL 20${
                              trackInc.phase === 'CREW_DISPATCHED'
                                ? ` · ÚTON ${Math.ceil(trackInc.etaRemainingSec)}s`
                                : ''
                            }]`
                        : isExcluded
                        ? `${st.code} [ZÁRVA]`
                        : st.labelText}
                    </text>
                  </>
                );
              })()}
            </g>
          );
        })}

        {/* Switches (Váltók) */}
        {SWITCHES.map((sw) => {
          const pos = switchPositions[sw.id] ?? 'N';
          const isLocked = lockedSwitchIds.has(sw.id);
          const isExcluded = excludedSwitchSet.has(sw.id);
          const switchInc = damagedSwitchMap.get(sw.id);
          const isDamaged = Boolean(switchInc && switchInc.phase !== 'REPAIRED');
          const isSelected = selectedSwitchId === sw.id;
          const dir = sw.facing === 'EAST' ? 1 : -1;
          const yDir = sw.branchSide === 'UP' ? -1 : 1;
          const labelYPos = sw.labelDy ?? (sw.branchSide === 'UP' ? 12 : -7);
          const signOffsetY = labelYPos > 0 ? -12 : 12;

          if (sw.isDerailer) {
            const isOpen = pos === 'R';
            return (
              <g
                key={sw.id}
                transform={`translate(${sw.x}, ${sw.y})`}
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectSwitch(sw.id);
                }}
                className="cursor-pointer"
              >
                <circle r={9.5} fill="transparent" />
                {(isSelected || (routeMode === 'SHUNT' && !isExcluded && !isDamaged)) && (
                  <circle
                    r={8.5}
                    fill="none"
                    stroke={isSelected ? '#38BDF8' : '#60A5FA'}
                    strokeWidth={isSelected ? 1.5 : 1}
                    strokeDasharray={isSelected ? undefined : '2.5 1.5'}
                  />
                )}
                {isExcluded && (
                  <circle
                    r={9}
                    fill="none"
                    stroke="#C084FC"
                    strokeWidth={1.3}
                    strokeDasharray="2 2"
                  />
                )}
                {(isExcluded || isDamaged) && (
                  <g transform={`translate(0, -11)`}>
                    <circle r={4.8} fill="#FFFFFF" stroke="#0F172A" strokeWidth={1.3} />
                    <line x1={-4} y1={0} x2={4} y2={0} stroke="#0F172A" strokeWidth={1.8} />
                  </g>
                )}
                {isOpen ? (
                  <g>
                    {/* Derailer retracted/dropped clear off the rail */}
                    <polygon
                      points="-3.5,-3.8 4,-3.8 3,-7.6 -2.5,-7.6"
                      fill={isLocked ? colors.switchLocked : '#10B981'}
                      stroke={isSelected ? '#38BDF8' : colors.switchStroke}
                      strokeWidth={0.9}
                    />
                  </g>
                ) : (
                  <g>
                    {/* Derailer ON the rail (kisiklasztó saru védőállásban) */}
                    <line
                      x1={-4}
                      y1={4.2}
                      x2={4.5}
                      y2={-4.8}
                      stroke="#0F172A"
                      strokeWidth={2.4}
                      strokeLinecap="round"
                    />
                    <polygon
                      points="-3.8,3.6 -0.2,-4.2 4.6,-4.2 1.2,3.6"
                      fill={isExcluded ? '#A855F7' : '#F59E0B'}
                      stroke={isSelected ? '#38BDF8' : '#0F172A'}
                      strokeWidth={0.95}
                    />
                  </g>
                )}
                <text
                  x={sw.labelDx ?? 0}
                  y={sw.labelDy ?? 14}
                  textAnchor="middle"
                  fontSize={7.8}
                  fontWeight={isSelected || !isOpen ? 700 : 600}
                  fill={
                    isExcluded
                      ? '#C084FC'
                      : isSelected
                      ? '#38BDF8'
                      : isLocked
                      ? '#10B981'
                      : !isOpen
                      ? '#F59E0B'
                      : '#10B981'
                  }
                  className="font-mono-tabular select-none"
                >
                  {sw.label}
                </text>
              </g>
            );
          }

          // Classic railway schematic turnout triangle
          const triPoints =
            pos === 'N'
              ? `0,0 ${10 * dir},0 ${7 * dir},${4.5 * yDir}`
              : `0,0 ${9 * dir},${6 * yDir} ${10 * dir},0`;

          return (
            <g
              key={sw.id}
              transform={`translate(${sw.x}, ${sw.y})`}
              data-interactive="true"
              onClick={(e) => {
                e.stopPropagation();
                onSelectSwitch(sw.id);
              }}
              className="cursor-pointer"
            >
              <circle r={11} fill="transparent" />
              {auxSystems.switchHeating && (
                <circle r={5.5} fill="rgba(245, 158, 11, 0.22)" />
              )}
              {isSelected && (
                <circle
                  r={10}
                  fill="none"
                  stroke="#38BDF8"
                  strokeWidth={1.6}
                />
              )}
              {switchInc && (
                <circle
                  r={10.5}
                  fill="none"
                  stroke={switchInc.phase === 'REPAIRED' ? '#10B981' : '#F59E0B'}
                  strokeWidth={1.6}
                  strokeDasharray="3 2"
                />
              )}
              {isExcluded && (
                <circle
                  r={8.5}
                  fill="none"
                  stroke="#C084FC"
                  strokeWidth={1.3}
                  strokeDasharray="2 2"
                />
              )}
              {(isExcluded || isDamaged) && (
                <g transform={`translate(0, ${signOffsetY})`}>
                  <circle
                    r={5.2}
                    fill="#FFFFFF"
                    stroke="#0F172A"
                    strokeWidth={1.4}
                  />
                  <line
                    x1={-4.5}
                    y1={0}
                    x2={4.5}
                    y2={0}
                    stroke="#0F172A"
                    strokeWidth={1.9}
                  />
                </g>
              )}
              <g transform={sw.angleDeg ? `rotate(${sw.angleDeg})` : undefined}>
                <polygon
                  points={triPoints}
                  fill={
                    isDamaged
                      ? '#F59E0B'
                      : isExcluded
                      ? '#A855F7'
                      : isLocked
                      ? colors.switchLocked
                      : pos === 'R'
                      ? '#F59E0B'
                      : colors.switchFill
                  }
                  stroke={isSelected ? '#38BDF8' : colors.switchStroke}
                  strokeWidth={0.8}
                />
              </g>
              <text
                x={sw.labelDx ?? 0}
                y={labelYPos}
                textAnchor="middle"
                fontSize={8.5}
                fontWeight={isSelected || isDamaged ? 700 : 500}
                fill={
                  switchInc?.phase === 'REPAIRED'
                    ? '#10B981'
                    : isDamaged
                    ? '#F59E0B'
                    : isExcluded
                    ? '#C084FC'
                    : isSelected
                    ? '#38BDF8'
                    : isLocked
                    ? '#10B981'
                    : colors.labelMuted
                }
                className="font-mono-tabular select-none"
              >
                {sw.label}
                {isDamaged ? '!' : ''}
              </text>
            </g>
          );
        })}

        {/* External Portals (Exit Targets & Line Labels) */}
        {PORTALS.map((p) => {
          const isExitTargetMode =
            startSignalObj !== null &&
            ((startSignalObj.kind === 'EXIT' && p.directionOut === startSignalObj.direction) ||
              (routeMode === 'TRAIN' &&
                (startSignalObj.kind === 'ENTRY' ||
                  (startSignalObj.kind === 'BLOCK' && startSignalObj.direction === 'WEST')) &&
                p.directionOut === startSignalObj.direction) ||
              (startSignalObj.kind === 'BLOCK' &&
                startSignalObj.direction === 'EAST' &&
                (!startSignalObj.portalId || startSignalObj.portalId === p.id)));
          const isDestForSelectedTrain =
            selectedTrainObj?.destPortalId === p.id;
          const approachingHere = [...(approachingTrainsByPortal.get(p.id) ?? [])].sort(
            (a, b) => a.approachTimeSec - b.approachTimeSec
          );
          const portalNode = NODES[p.nodeId];
          const entrySig = SIGNALS_MAP.get(p.entrySignalId);
          const sigNode = entrySig ? NODES[entrySig.nodeId] : undefined;

          // Compute unit vector pointing outward from entry signal toward portal
          let ux = p.directionIn === 'EAST' ? -1 : 1;
          let uy = 0;
          if (portalNode && sigNode) {
            const dx = portalNode.x - sigNode.x;
            const dy = portalNode.y - sigNode.y;
            const len = Math.hypot(dx, dy) || 1;
            ux = dx / len;
            uy = dy / len;
          }

          // Check if an entering train is still clearing the entry signal block
          const hasTrainClearingSignal =
            sigNode !== undefined &&
            trains.some((other) => {
              if (
                other.status !== 'ENTERING' ||
                other.originPortalId !== p.id ||
                !other.currentEdgeId
              ) {
                return false;
              }
              const e = EDGES_MAP.get(other.currentEdgeId);
              if (!e) return false;
              const l = NODES[e.left];
              const r = NODES[e.right];
              if (!l || !r) return false;
              const ox = l.x + (r.x - l.x) * other.edgeProgress;
              const oy = l.y + (r.y - l.y) * other.edgeProgress;
              return Math.hypot(ox - sigNode.x, oy - sigNode.y) < 46;
            });

          const baseQueueOffset = hasTrainClearingSignal ? 128 : 82;

          // Keep portal code labels clear of track-aligned approaching train bubbles
          let labelX = p.x < 200 ? -2 : p.textAnchor === 'end' ? -10 : 10;
          let labelY = p.x < 200 ? -12 : 4;
          let labelAnchor: 'start' | 'end' | 'middle' =
            p.x < 200 ? 'start' : p.textAnchor ?? 'start';

          if (p.id === 'P_45K') {
            labelX = -6;
            labelY = -16;
            labelAnchor = 'start';
          } else if (p.id === 'P_30SV') {
            labelX = 10;
            labelY = -8;
            labelAnchor = 'start';
          } else if (p.id === 'P_30VB' || p.id === 'P_30VJ') {
            labelX = 12;
            labelY = 14;
            labelAnchor = 'start';
          } else if (p.id === 'P_20V') {
            labelX = 0;
            labelY = -12;
            labelAnchor = 'end';
          } else if (p.id === 'P_5V') {
            labelX = -10;
            labelY = 16;
            labelAnchor = 'end';
          }

          return (
            <g key={p.id}>
              {/* Subtle approach track extension if multiple trains are queued */}
              {portalNode && sigNode && approachingHere.length > 1 && (
                <line
                  x1={portalNode.x}
                  y1={portalNode.y}
                  x2={sigNode.x + ux * (baseQueueOffset + (approachingHere.length - 1) * 154 + 75)}
                  y2={sigNode.y + uy * (baseQueueOffset + (approachingHere.length - 1) * 154 + 75)}
                  stroke={colors.trackFree}
                  strokeWidth={2.2}
                  strokeDasharray="5 4"
                  opacity={0.5}
                />
              )}

              <g
                transform={`translate(${p.x}, ${p.y})`}
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectPortal(p.id);
                }}
                className="cursor-pointer"
              >
                <circle
                  r={isExitTargetMode ? 9 : 4.5}
                  fill={
                    isExitTargetMode
                      ? isDark
                        ? 'rgba(16,185,129,0.25)'
                        : 'rgba(5,150,105,0.2)'
                      : isDark
                      ? '#0B1117'
                      : '#ECE9E2'
                  }
                  stroke={
                    isDestForSelectedTrain
                      ? '#F59E0B'
                      : isExitTargetMode
                      ? '#10B981'
                      : colors.trackFree
                  }
                  strokeWidth={isExitTargetMode || isDestForSelectedTrain ? 2 : 1.5}
                />

                {/* Portal Line Code */}
                <text
                  x={labelX}
                  y={labelY}
                  textAnchor={labelAnchor}
                  fontSize={11}
                  fontWeight={700}
                  fill={
                    isDestForSelectedTrain
                      ? '#F59E0B'
                      : isExitTargetMode
                      ? '#10B981'
                      : colors.labelText
                  }
                  className="font-mono-tabular select-none"
                >
                  {p.code}
                </text>
              </g>
            </g>
          );
        })}

        {/* All Visible Trains — Scale-Accurate Articulated Per-Vehicle Rendering along Track Polylines */}
        {(() => {
          const renderVehicleUnit = (
            tr: ActiveTrain,
            pv: PlacedVehicle,
            isFirst: boolean,
            isLast: boolean,
            statusColor: string,
            strokeColor: string,
            isTrSelected: boolean,
            isMoving: boolean
          ) => {
            const { spec, cx, cy, angleDeg, textAngleDeg } = pv;
            const halfW = spec.lengthPx / 2;
            const relTextRot = textAngleDeg - angleDeg;

            // Double-deck 6-car KISS
            if (
              spec.role === 'KISS_CAB_FRONT' ||
              spec.role === 'KISS_MID' ||
              spec.role === 'KISS_CAB_REAR'
            ) {
              const halfH = 5.0;
              const isFront = spec.role === 'KISS_CAB_FRONT';
              const isRear = spec.role === 'KISS_CAB_REAR';
              const bodyPath = isFront
                ? `M ${-halfW} ${-halfH} L ${halfW - 2.5} ${-halfH} L ${halfW + 1.1} -1.4 Q ${halfW + 1.5} 0 ${halfW + 1.1} 1.4 L ${halfW - 2.5} ${halfH} L ${-halfW} ${halfH} Z`
                : isRear
                ? `M ${-halfW + 2.5} ${-halfH} L ${halfW} ${-halfH} L ${halfW} ${halfH} L ${-halfW + 2.5} ${halfH} L ${-halfW - 1.1} 1.4 Q ${-halfW - 1.5} 0 ${-halfW - 1.1} -1.4 Z`
                : `M ${-halfW} ${-halfH} L ${halfW} ${-halfH} L ${halfW} ${halfH} L ${-halfW} ${halfH} Z`;

              return (
                <g
                  key={spec.id}
                  transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`}
                >
                  <rect x={-halfW} y={-halfH - 1.2} width={spec.lengthPx} height={halfH * 2 + 2.4} fill="transparent" />
                  <path
                    d={bodyPath}
                    fill={isTrSelected ? '#0284C7' : '#1D4ED8'}
                    stroke={isTrSelected ? '#7DD3FC' : '#93C5FD'}
                    strokeWidth={isTrSelected ? 1.5 : 0.85}
                  />
                  {/* Double-deck upper & lower MÁV KISS window bands */}
                  <rect
                    x={-halfW + (isRear ? 3 : 0.8)}
                    y={-3.8}
                    width={Math.max(3.2, spec.lengthPx - (isFront || isRear ? 4 : 1.6))}
                    height={1.7}
                    rx={0.4}
                    fill="#DBEAFE"
                    opacity={0.92}
                  />
                  <rect
                    x={-halfW + (isRear ? 3 : 0.8)}
                    y={2.0}
                    width={Math.max(3.2, spec.lengthPx - (isFront || isRear ? 4 : 1.6))}
                    height={1.7}
                    rx={0.4}
                    fill="#DBEAFE"
                    opacity={0.92}
                  />
                  {/* Yellow KISS nose trim */}
                  {isFront && (
                    <line
                      x1={halfW - 1.6}
                      y1={-2.8}
                      x2={halfW - 1.6}
                      y2={2.8}
                      stroke="#FACC15"
                      strokeWidth={1.2}
                    />
                  )}
                  {isRear && (
                    <line
                      x1={-halfW + 1.6}
                      y1={-2.8}
                      x2={-halfW + 1.6}
                      y2={2.8}
                      stroke="#FACC15"
                      strokeWidth={1.2}
                    />
                  )}
                  {isMoving && isFirst && (
                    <circle cx={halfW + 1.1} cy={0} r={1.3} fill="#FEF08A" />
                  )}
                </g>
              );
            }

            // Articulated 4-car FLIRT EMU
            if (
              spec.role === 'EMU_CAB_FRONT' ||
              spec.role === 'EMU_MID' ||
              spec.role === 'EMU_CAB_REAR'
            ) {
              const halfH = 4.4;
              const isFront = spec.role === 'EMU_CAB_FRONT';
              const isRear = spec.role === 'EMU_CAB_REAR';
              const bodyPath = isFront
                ? `M ${-halfW} ${-halfH} L ${halfW - 2.1} ${-halfH} L ${halfW + 1.0} -1.2 Q ${halfW + 1.4} 0 ${halfW + 1.0} 1.2 L ${halfW - 2.1} ${halfH} L ${-halfW} ${halfH} Z`
                : isRear
                ? `M ${-halfW + 2.1} ${-halfH} L ${halfW} ${-halfH} L ${halfW} ${halfH} L ${-halfW + 2.1} ${halfH} L ${-halfW - 1.0} 1.2 Q ${-halfW - 1.4} 0 ${-halfW - 1.0} -1.2 Z`
                : `M ${-halfW} ${-halfH} L ${halfW} ${-halfH} L ${halfW} ${halfH} L ${-halfW} ${halfH} Z`;

              return (
                <g
                  key={spec.id}
                  transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`}
                >
                  <rect x={-halfW} y={-halfH - 1.2} width={spec.lengthPx} height={halfH * 2 + 2.4} fill="transparent" />
                  <path
                    d={bodyPath}
                    fill={statusColor}
                    stroke={strokeColor}
                    strokeWidth={isTrSelected ? 1.4 : 0.8}
                  />
                  <rect
                    x={-halfW + (isRear ? 2.4 : 0.7)}
                    y={-1.6}
                    width={Math.max(2.8, spec.lengthPx - (isFront || isRear ? 3.5 : 1.4))}
                    height={3.2}
                    rx={0.6}
                    fill="#CCFBF1"
                    opacity={0.72}
                  />
                  {isMoving && isFirst && (
                    <circle cx={halfW + 1.0} cy={0} r={1.2} fill="#FEF08A" />
                  )}
                </g>
              );
            }

            // Diesel DMU (DESIRO / UZSGYI) — red MÁV livery
            if (spec.role === 'DMU_CAB_FRONT' || spec.role === 'DMU_CAB_REAR') {
              const halfH = 4.4;
              const isFront = spec.role === 'DMU_CAB_FRONT';
              const bodyPath = isFront
                ? `M ${-halfW} ${-halfH} L ${halfW - 2.1} ${-halfH} L ${halfW + 1.0} -1.2 L ${halfW + 1.0} 1.2 L ${halfW - 2.1} ${halfH} L ${-halfW} ${halfH} Z`
                : `M ${-halfW + 2.1} ${-halfH} L ${halfW} ${-halfH} L ${halfW} ${halfH} L ${-halfW + 2.1} ${halfH} L ${-halfW - 1.0} 1.2 L ${-halfW - 1.0} -1.2 Z`;

              return (
                <g
                  key={spec.id}
                  transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`}
                >
                  <rect x={-halfW} y={-halfH - 1.2} width={spec.lengthPx} height={halfH * 2 + 2.4} fill="transparent" />
                  <path
                    d={bodyPath}
                    fill={isTrSelected ? '#0284C7' : '#B91C1C'}
                    stroke={isTrSelected ? '#7DD3FC' : '#FCA5A5'}
                    strokeWidth={isTrSelected ? 1.4 : 0.85}
                  />
                  <rect
                    x={-halfW + (isFront ? 0.8 : 2.4)}
                    y={-1.6}
                    width={Math.max(2.8, spec.lengthPx - 3.3)}
                    height={3.2}
                    rx={0.6}
                    fill="#FEE2E2"
                    opacity={0.85}
                  />
                  {isMoving && isFirst && (
                    <circle cx={halfW + 1.0} cy={0} r={1.2} fill="#FEF08A" />
                  )}
                </g>
              );
            }

            // Electric / Diesel Locomotive
            if (spec.role === 'LOCO_ELECTRIC' || spec.role === 'LOCO_DIESEL') {
              const halfH = 4.8;
              const isLocoDiesel = spec.role === 'LOCO_DIESEL';
              const locoFill = isTrSelected
                ? '#0284C7'
                : isLocoDiesel
                ? '#991B1B'
                : '#1E3A8A';
              const locoStroke = isTrSelected
                ? '#7DD3FC'
                : isLocoDiesel
                ? '#FDBA74'
                : '#93C5FD';
              const locoPath = `M ${-halfW} ${-halfH} L ${halfW - 2.4} ${-halfH} L ${halfW + 1.2} -1.6 L ${halfW + 1.2} 1.6 L ${halfW - 2.4} ${halfH} L ${-halfW} ${halfH} Z`;

              return (
                <g
                  key={spec.id}
                  transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`}
                >
                  <rect x={-halfW} y={-halfH - 1.2} width={spec.lengthPx} height={halfH * 2 + 2.4} fill="transparent" />
                  <path
                    d={locoPath}
                    fill={locoFill}
                    stroke={locoStroke}
                    strokeWidth={isTrSelected ? 1.4 : 0.9}
                  />
                  <line
                    x1={halfW - 1.6}
                    y1={-2.8}
                    x2={halfW - 1.6}
                    y2={2.8}
                    stroke="#FACC15"
                    strokeWidth={1.3}
                  />
                  {!isLocoDiesel && (
                    <line
                      x1={-3.2}
                      y1={-halfH - 1.0}
                      x2={3.2}
                      y2={-halfH - 1.0}
                      stroke={locoStroke}
                      strokeWidth={0.9}
                    />
                  )}
                  {isMoving && (isFirst || isLast) && (
                    <circle
                      cx={tr.locoRear ? -halfW - 0.8 : halfW + 1.2}
                      cy={0}
                      r={1.2}
                      fill="#FEF08A"
                    />
                  )}
                </g>
              );
            }

            // Traditional Passenger Coach with upright MÁV type label (Apee, Bpee, Bdmpee, etc.)
            if (spec.role === 'PASSENGER_COACH') {
              const halfH = 4.5;
              return (
                <g
                  key={spec.id}
                  transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`}
                >
                  <rect x={-halfW} y={-halfH - 1.2} width={spec.lengthPx} height={halfH * 2 + 2.4} fill="transparent" />
                  <rect
                    x={-halfW}
                    y={-halfH}
                    width={spec.lengthPx}
                    height={halfH * 2}
                    rx={1.2}
                    fill={isTrSelected ? '#0284C7' : '#1D4ED8'}
                    stroke={isTrSelected ? '#7DD3FC' : '#93C5FD'}
                    strokeWidth={isTrSelected ? 1.3 : 0.8}
                  />
                  <rect
                    x={-halfW + 0.8}
                    y={-halfH + 0.8}
                    width={spec.lengthPx - 1.6}
                    height={1.6}
                    rx={0.4}
                    fill="#DBEAFE"
                    opacity={0.9}
                  />
                  {spec.label && (
                    <text
                      x={0}
                      y={2.4}
                      textAnchor="middle"
                      transform={`rotate(${relTextRot.toFixed(2)})`}
                      fontSize={spec.label.length > 5 ? 4.4 : 4.9}
                      fontWeight={700}
                      fill="#FFFFFF"
                      className="font-mono-tabular select-none pointer-events-none"
                    >
                      {spec.label}
                    </text>
                  )}
                </g>
              );
            }

            // Freight Wagons with upright UIC codes (Eas, Zaes, Habbins, Gbs, Res...)
            const halfH = 4.4;
            const isTank = spec.role === 'FREIGHT_TANK';
            const isOpen = spec.role === 'FREIGHT_OPEN';
            const wagonFill = isTank ? '#334155' : isOpen ? '#9A3412' : '#B45309';

            return (
              <g
                key={spec.id}
                transform={`translate(${cx.toFixed(2)}, ${cy.toFixed(2)}) rotate(${angleDeg.toFixed(2)})`}
              >
                <rect x={-halfW} y={-halfH - 1.2} width={spec.lengthPx} height={halfH * 2 + 2.4} fill="transparent" />
                <rect
                  x={-halfW}
                  y={-halfH}
                  width={spec.lengthPx}
                  height={halfH * 2}
                  rx={isTank ? 3.5 : 0.9}
                  fill={wagonFill}
                  stroke={isTrSelected ? '#7DD3FC' : '#FDBA74'}
                  strokeWidth={isTrSelected ? 1.3 : 0.8}
                />
                {isOpen && (
                  <line
                    x1={-halfW + 1.2}
                    y1={-halfH + 1.1}
                    x2={halfW - 1.2}
                    y2={-halfH + 1.1}
                    stroke="#FED7AA"
                    strokeWidth={0.75}
                    opacity={0.6}
                  />
                )}
                {spec.label && (
                  <text
                    x={0}
                    y={2.0}
                    textAnchor="middle"
                    transform={`rotate(${relTextRot.toFixed(2)})`}
                    fontSize={spec.label.length > 5 ? 4.3 : 4.8}
                    fontWeight={700}
                    fill="#FFFFFF"
                    className="font-mono-tabular select-none pointer-events-none"
                  >
                    {spec.label}
                  </text>
                )}
              </g>
            );
          };

          const renderArticulatedConsist = ({
            tr,
            poly,
            isApproaching,
            isReady,
            isMoving,
          }: {
            tr: ActiveTrain;
            poly: Array<{ x: number; y: number }>;
            isApproaching: boolean;
            isReady: boolean;
            isMoving: boolean;
          }) => {
            if (poly.length < 2) return null;
            const specs = buildConsistSpecs(tr);
            const placed = sampleVehiclePlacements(poly, specs);
            if (placed.length === 0) return null;

            const isTrSelected = selectedTrainId === tr.id;
            const isStabled = tr.status === 'STABLED';
            const isRefueling = tr.assignedTrackId === 'TKUT' && !tr.refueled;
            const stockKind =
              tr.rollingStock ??
              (tr.category === 'TEHER'
                ? 'FREIGHT'
                : tr.category === 'IC' || tr.category === 'SEBES'
                ? 'LOCO_PASSENGER'
                : 'EMU');

            const statusColor = isTrSelected
              ? '#0284C7'
              : isApproaching
              ? '#D97706'
              : isStabled
              ? '#475569'
              : isReady
              ? '#059669'
              : stockKind === 'EMU'
              ? '#0F766E'
              : stockKind === 'FREIGHT'
              ? '#7C2D12'
              : '#1E3A8A';

            const strokeColor = isTrSelected
              ? '#7DD3FC'
              : isApproaching
              ? '#FDE68A'
              : isStabled
              ? '#94A3B8'
              : isReady
              ? '#6EE7B7'
              : stockKind === 'EMU'
              ? '#5EEAD4'
              : stockKind === 'FREIGHT'
              ? '#FDBA74'
              : '#93C5FD';

            const midCar = placed[Math.floor(placed.length / 2)];
            const badgeText = isReady
              ? `${tr.number} · KÉSZ`
              : isRefueling
              ? `${tr.number} · TANK`
              : isStabled
              ? `${tr.number} · TÁR`
              : tr.number;
            const badgeWidth = Math.max(40, badgeText.length * 5.6 + 8);

            return (
              <g
                key={tr.id}
                data-interactive="true"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectTrain(tr.id);
                }}
                className="cursor-pointer"
              >
                {/* Coupler spine following the track polyline */}
                <polyline
                  points={
                    poly
                      .slice(0, -1)
                      .map((p) => `${p.x.toFixed(2)},${p.y.toFixed(2)}`)
                      .join(' ') ||
                    `${poly[0].x.toFixed(2)},${poly[0].y.toFixed(2)} ${placed[placed.length - 1].cx.toFixed(2)},${placed[placed.length - 1].cy.toFixed(2)}`
                  }
                  fill="none"
                  stroke="#334155"
                  strokeWidth={1.6}
                  opacity={0.75}
                />

                {/* Individual vehicles along polyline */}
                {placed.map((pv, idx) =>
                  renderVehicleUnit(
                    tr,
                    pv,
                    idx === 0,
                    idx === placed.length - 1,
                    statusColor,
                    strokeColor,
                    isTrSelected,
                    isMoving
                  )
                )}

                {/* Compact Train Number Tag above Consist Center */}
                <g transform={`translate(${midCar.cx.toFixed(2)}, ${(midCar.cy - 11.5).toFixed(2)})`}>
                  <rect
                    x={-badgeWidth / 2}
                    y={-6.5}
                    width={badgeWidth}
                    height={11.5}
                    rx={3}
                    fill={
                      isTrSelected
                        ? '#0284C7'
                        : isApproaching
                        ? '#B45309'
                        : isReady
                        ? '#059669'
                        : isRefueling
                        ? '#D97706'
                        : isStabled
                        ? '#334155'
                        : isDark
                        ? '#0F172A'
                        : '#1E293B'
                    }
                    stroke={strokeColor}
                    strokeWidth={0.85}
                    opacity={0.95}
                  />
                  <text
                    x={0}
                    y={1.8}
                    textAnchor="middle"
                    fontSize={7.2}
                    fontWeight={700}
                    fill="#FFFFFF"
                    className="font-mono-tabular select-none pointer-events-none"
                  >
                    {badgeText}
                  </text>
                </g>
              </g>
            );
          };

          const renderedApproaching = Array.from(approachingTrainsByPortal.entries()).flatMap(
            ([portalId, list]) => {
              const portal = PORTALS_MAP.get(portalId);
              const entrySig = portal
                ? SIGNALS_MAP.get(portal.entrySignalId)
                : undefined;
              const portalNode = portal ? NODES[portal.nodeId] : undefined;
              const sigNode = entrySig ? NODES[entrySig.nodeId] : undefined;
              if (!portal || !portalNode || !sigNode) return [];

              const dx = portalNode.x - sigNode.x;
              const dy = portalNode.y - sigNode.y;
              const len = Math.hypot(dx, dy) || 1;
              const ux = dx / len;
              const uy = dy / len;

              const hasTrainClearingSignal = trains.some((other) => {
                if (
                  other.status !== 'ENTERING' ||
                  other.originPortalId !== portal.id ||
                  !other.currentEdgeId
                ) {
                  return false;
                }
                const e = EDGES_MAP.get(other.currentEdgeId);
                if (!e) return false;
                const l = NODES[e.left];
                const r = NODES[e.right];
                if (!l || !r) return false;
                const ox = l.x + (r.x - l.x) * other.edgeProgress;
                const oy = l.y + (r.y - l.y) * other.edgeProgress;
                return Math.hypot(ox - sigNode.x, oy - sigNode.y) < 46;
              });

              let cursorDist = hasTrainClearingSignal ? 64 : 26;
              const sortedQueue = [...list].sort(
                (a, b) => a.approachTimeSec - b.approachTimeSec
              );

              return sortedQueue.map((tr) => {
                const totalPx = getTrainScaleLengthPx(tr);
                const hx = sigNode.x + ux * cursorDist;
                const hy = sigNode.y + uy * cursorDist;
                const poly = [
                  { x: hx, y: hy },
                  { x: hx + ux * (totalPx + 22), y: hy + uy * (totalPx + 22) },
                ];
                cursorDist += totalPx + 30;
                return renderArticulatedConsist({
                  tr,
                  poly,
                  isApproaching: true,
                  isReady: false,
                  isMoving: false,
                });
              });
            }
          );

          const renderedOnTracks = trains
            .filter(
              (tr) =>
                tr.status === 'ENTERING' ||
                tr.status === 'AT_STATION' ||
                tr.status === 'READY_TO_DEPART' ||
                tr.status === 'SHUNTING' ||
                tr.status === 'DEPARTING' ||
                tr.status === 'STABLED'
            )
            .map((tr) => {
              const totalPx = getTrainScaleLengthPx(tr);
              const isStopped =
                tr.status === 'AT_STATION' ||
                tr.status === 'READY_TO_DEPART' ||
                tr.status === 'STABLED';

              let edgeId = tr.currentEdgeId;
              let headProg = tr.edgeProgress;
              const dir = tr.travelDirection;

              if (!edgeId && tr.assignedTrackId) {
                const st = STATION_TRACKS_MAP.get(tr.assignedTrackId);
                if (st) edgeId = st.edgeId;
              }
              if (!edgeId) return null;

              // Side-by-side placement when 2 FLIRTs occupy Kerti 1 or Kerti 2
              if (
                isStopped &&
                tr.assignedTrackId &&
                (tr.assignedTrackId === 'TK1' || tr.assignedTrackId === 'TK2')
              ) {
                const siblings = trackTrainListMap.get(tr.assignedTrackId) ?? [];
                if (siblings.length >= 2) {
                  const idxInTrack = siblings.findIndex((s) => s.id === tr.id);
                  if (idxInTrack >= 0) {
                    const edgePx = Math.max(20, EDGE_POLY_LEN_MAP.get(edgeId) ?? 180);
                    const centerTarget = idxInTrack === 0 ? 0.27 : 0.73;
                    const halfSpanProg = (totalPx * 0.5) / edgePx;
                    headProg =
                      dir === 'EAST'
                        ? Math.min(0.96, centerTarget + halfSpanProg)
                        : Math.max(0.04, centerTarget - halfSpanProg);
                  }
                }
              }

              const poly = buildTrainPolyline(
                edgeId,
                headProg,
                dir,
                tr.pathHistory ?? [],
                NODES,
                EDGES_MAP,
                totalPx
              );

              return renderArticulatedConsist({
                tr,
                poly,
                isApproaching: false,
                isReady: tr.status === 'READY_TO_DEPART',
                isMoving:
                  tr.status === 'ENTERING' ||
                  tr.status === 'DEPARTING' ||
                  tr.status === 'SHUNTING',
              });
            });

          return (
            <>
              {renderedApproaching}
              {renderedOnTracks}
            </>
          );
        })()}

        {/* Signals rendered above trains so clicking dwarf signals never collides with train hitboxes */}
        {SIGNALS.map(renderSignalMarker)}

        {/* Pedestrian & Railway Staff Layer (strictly clipped outside Állomásépület & Forgalmi iroda) */}
        <g clipPath="url(#outside-station-building-clip)" className="pointer-events-none select-none">
          {/* Utasok (Passengers walking via Aluljáró & waiting at platforms) */}
          {passengerState &&
            passengerState.map((pax) => {
              if (
                pax.x >= 596 &&
                pax.x <= 786 &&
                pax.y >= 816.8 &&
                pax.y <= 837.5
              ) {
                return null;
              }
              const strideY =
                pax.phase === 'WALKING_TO_PLATFORM' || pax.phase === 'BOARDING'
                  ? Math.sin((pax.x + pax.y) * 0.45) * 0.7
                  : 0;
              return (
                <g
                  key={pax.id}
                  transform={`translate(${pax.x.toFixed(1)}, ${(pax.y + strideY).toFixed(1)})`}
                >
                  <ellipse
                    cx={0}
                    cy={2.6}
                    rx={2.2}
                    ry={0.95}
                    fill={isDark ? '#020617' : '#334155'}
                    opacity={0.38}
                  />
                  <path
                    d="M -1.8 2.4 L -1.5 -0.4 Q 0 -1.2 1.5 -0.4 L 1.8 2.4 Z"
                    fill={pax.coatColor}
                    stroke={isDark ? '#0F172A' : '#1E293B'}
                    strokeWidth={0.45}
                  />
                  <circle
                    cx={0}
                    cy={-2.0}
                    r={1.3}
                    fill="#FED7AA"
                    stroke="#0F172A"
                    strokeWidth={0.4}
                  />
                  {pax.hasBag && (
                    <rect
                      x={1.4}
                      y={0.4}
                      width={1.6}
                      height={1.8}
                      rx={0.4}
                      fill={isDark ? '#CBD5E1' : '#475569'}
                      stroke="#0F172A"
                      strokeWidth={0.35}
                    />
                  )}
                </g>
              );
            })}

          {/* Jegyvizsgálók (Conductors giving "Indulásra készen" at T-30s; excluded on G43 KN) */}
          {conductorState &&
            conductorState.map((cond) => {
              if (
                cond.x >= 596 &&
                cond.x <= 786 &&
                cond.y >= 816.8 &&
                cond.y <= 837.5
              ) {
                return null;
              }
              return (
                <g
                  key={`COND_${cond.trainId}`}
                  transform={`translate(${cond.x.toFixed(1)}, ${cond.y.toFixed(1)})`}
                >
                  {cond.phase === 'READY_SIGNAL' && (
                    <circle
                      cx={0}
                      cy={-2.5}
                      r={9.5}
                      fill="#10B981"
                      opacity={0.2}
                    />
                  )}
                  <ellipse
                    cx={0}
                    cy={4.2}
                    rx={4.1}
                    ry={1.7}
                    fill={isDark ? '#020617' : '#334155'}
                    opacity={0.42}
                  />
                  {/* Conductor Dark Navy Uniform */}
                  <path
                    d="M -3.1 3.7 L -2.7 -1.0 Q 0 -2.3 2.7 -1.0 L 3.1 3.7 Z"
                    fill="#0F172A"
                    stroke={isDark ? '#60A5FA' : '#334155'}
                    strokeWidth={0.65}
                  />
                  {/* Conductor Silver/Cyan Tie Stripe */}
                  <line
                    x1={0}
                    y1={-1.3}
                    x2={0}
                    y2={2.2}
                    stroke="#38BDF8"
                    strokeWidth={0.95}
                  />
                  {/* Head */}
                  <circle
                    cx={0}
                    cy={-3.9}
                    r={2.15}
                    fill="#FDBA74"
                    stroke="#0F172A"
                    strokeWidth={0.55}
                  />
                  {/* Dark Navy MÁV Conductor Cap (distinct from FSZT red cap) */}
                  <path
                    d="M -2.4 -4.8 Q 0 -6.9 2.4 -4.8 Z"
                    fill="#1E3A8A"
                    stroke="#0F172A"
                    strokeWidth={0.5}
                  />
                  <line
                    x1={-2.5}
                    y1={-4.7}
                    x2={2.5}
                    y2={-4.7}
                    stroke="#E2E8F0"
                    strokeWidth={0.75}
                  />

                  {/* "Indulásra készen" signal: day white-rimmed green disc, night green lamp */}
                  {cond.phase === 'READY_SIGNAL' && (
                    <g>
                      <line
                        x1={2.5}
                        y1={-0.6}
                        x2={7.4}
                        y2={-7.8}
                        stroke="#1E3A8A"
                        strokeWidth={1.35}
                        strokeLinecap="round"
                      />
                      <g transform="translate(7.8, -9.2)">
                        {isNightDispatch ? (
                          <>
                            <circle
                              cx={0}
                              cy={0.4}
                              r={7.0}
                              fill="#22C55E"
                              opacity={0.34}
                            />
                            <rect
                              x={-2.0}
                              y={-3.0}
                              width={4.0}
                              height={1.4}
                              rx={0.5}
                              fill="#0F172A"
                              stroke="#64748B"
                              strokeWidth={0.45}
                            />
                            <rect
                              x={-1.8}
                              y={-1.7}
                              width={3.6}
                              height={4.1}
                              rx={0.7}
                              fill="#1E293B"
                              stroke="#94A3B8"
                              strokeWidth={0.45}
                            />
                            <circle
                              cx={0}
                              cy={0.4}
                              r={1.5}
                              fill="#4ADE80"
                              stroke="#DCFCE7"
                              strokeWidth={0.45}
                            />
                          </>
                        ) : (
                          <>
                            <circle
                              cx={0}
                              cy={0}
                              r={3.7}
                              fill="#FFFFFF"
                              stroke="#0F172A"
                              strokeWidth={0.55}
                            />
                            <circle cx={0} cy={0} r={2.15} fill="#10B981" />
                          </>
                        )}
                      </g>
                    </g>
                  )}

                  {cond.phase === 'READY_SIGNAL' ? (
                    <g transform="translate(0, -15.5)">
                      <rect
                        x={-27}
                        y={-5.5}
                        width={54}
                        height={9.5}
                        rx={2.2}
                        fill="#047857"
                        stroke="#A7F3D0"
                        strokeWidth={0.65}
                      />
                      <text
                        x={0}
                        y={1.3}
                        textAnchor="middle"
                        fontSize={6.0}
                        fontWeight={800}
                        fill="#FFFFFF"
                        className="font-mono-tabular"
                      >
                        VJV · KÉSZ
                      </text>
                    </g>
                  ) : (
                    <text
                      x={0}
                      y={-8.8}
                      textAnchor="middle"
                      fontSize={5.8}
                      fontWeight={700}
                      fill={isDark ? '#93C5FD' : '#1E3A8A'}
                      className="font-mono-tabular"
                    >
                      VJV
                    </text>
                  )}
                </g>
              );
            })}

        {/* Külsős FSZT 1–3 (3 External Station Dispatchers with red MÁV caps, vertical dispatch paddle & departure observation) */}
        {fsztState &&
          fsztState.map((unit) => {
            if (
              unit.x >= 596 &&
              unit.x <= 786 &&
              unit.y >= 816.8 &&
              unit.y <= 837.5
            ) {
              return null;
            }
            const paddleOffsetY =
              unit.phase === 'DISPATCHING'
                ? Math.sin(unit.phaseElapsedSec * 12) * 5.2
                : 0;
            const showRoutePolyline =
              (unit.phase === 'WALKING_TO_TRAIN' || unit.phase === 'RETURNING') &&
              unit.waypoints.length > 0;
            const polylinePoints = showRoutePolyline
              ? [
                  `${unit.x.toFixed(1)},${unit.y.toFixed(1)}`,
                  ...unit.waypoints.map(
                    (pt) => `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`
                  ),
                ].join(' ')
              : '';
            const shortBadge = unit.label.replace('FSZT ', 'F');

            return (
              <g key={unit.id} className="pointer-events-none select-none">
                {showRoutePolyline && (
                  <polyline
                    points={polylinePoints}
                    fill="none"
                    stroke={
                      unit.phase === 'WALKING_TO_TRAIN'
                        ? '#10B981'
                        : isDark
                        ? '#64748B'
                        : '#94A3B8'
                    }
                    strokeWidth={1.15}
                    strokeDasharray="3 2.5"
                    strokeLinejoin="round"
                    opacity={0.78}
                  />
                )}

                <g
                  transform={`translate(${unit.x.toFixed(1)}, ${unit.y.toFixed(1)})`}
                >
                  {/* Dispatch Signal Aura when giving "Felhívás az indításra" */}
                  {unit.phase === 'DISPATCHING' && (
                    <circle
                      cx={0}
                      cy={-3}
                      r={11.5}
                      fill="#10B981"
                      opacity={0.24}
                    />
                  )}
                  {unit.phase === 'OBSERVING_DEPARTURE' && (
                    <circle
                      cx={0}
                      cy={-3}
                      r={9.5}
                      fill="#0EA5E9"
                      opacity={0.18}
                    />
                  )}

                  {/* Ground shadow / platform halo */}
                  <ellipse
                    cx={0}
                    cy={4.5}
                    rx={4.6}
                    ry={1.9}
                    fill={isDark ? '#020617' : '#334155'}
                    opacity={0.45}
                  />

                  {/* Uniform Coat & Shoulders */}
                  <path
                    d="M -3.5 4 L -3.1 -1.2 Q 0 -2.6 3.1 -1.2 L 3.5 4 Z"
                    fill="#1E3A8A"
                    stroke={isDark ? '#93C5FD' : '#0F172A'}
                    strokeWidth={0.7}
                  />
                  {/* Reflective safety stripe on coat */}
                  <line
                    x1={-2.7}
                    y1={1.6}
                    x2={2.7}
                    y2={1.6}
                    stroke="#FACC15"
                    strokeWidth={0.9}
                  />

                  {/* Head */}
                  <circle
                    cx={0}
                    cy={-4.2}
                    r={2.35}
                    fill="#FDBA74"
                    stroke="#0F172A"
                    strokeWidth={0.6}
                  />

                  {/* Iconic MÁV Red Service Cap (piros sapka) */}
                  <path
                    d="M -2.6 -5.2 Q 0 -7.5 2.6 -5.2 Z"
                    fill="#DC2626"
                    stroke="#7F1D1D"
                    strokeWidth={0.55}
                  />
                  <line
                    x1={-2.8}
                    y1={-5.1}
                    x2={2.8}
                    y2={-5.1}
                    stroke="#0F172A"
                    strokeWidth={0.9}
                  />

                  {/* Vertically moving arm + Time-of-day "Felhívás az indításra" signal tool (day: menesztőtárcsa, night: zöld kézilámpa) */}
                  {unit.phase === 'DISPATCHING' && (
                    <g>
                      <line
                        x1={2.8}
                        y1={-0.6}
                        x2={8.0}
                        y2={(-7.6 + paddleOffsetY).toFixed(2)}
                        stroke="#1E3A8A"
                        strokeWidth={1.5}
                        strokeLinecap="round"
                      />
                      <g
                        transform={`translate(8.4, ${(-8.8 + paddleOffsetY).toFixed(2)})`}
                      >
                        {isNightDispatch ? (
                          <>
                            <circle
                              cx={0}
                              cy={0.5}
                              r={7.5}
                              fill="#22C55E"
                              opacity={0.34}
                            />
                            <rect
                              x={-2.2}
                              y={-3.2}
                              width={4.4}
                              height={1.5}
                              rx={0.6}
                              fill="#0F172A"
                              stroke="#64748B"
                              strokeWidth={0.45}
                            />
                            <rect
                              x={-2.0}
                              y={-1.8}
                              width={4.0}
                              height={4.4}
                              rx={0.8}
                              fill="#1E293B"
                              stroke="#94A3B8"
                              strokeWidth={0.5}
                            />
                            <circle
                              cx={0}
                              cy={0.4}
                              r={1.55}
                              fill="#4ADE80"
                              stroke="#DCFCE7"
                              strokeWidth={0.45}
                            />
                          </>
                        ) : (
                          <>
                            <circle
                              cx={0}
                              cy={0}
                              r={3.6}
                              fill="#FFFFFF"
                              stroke="#059669"
                              strokeWidth={1.8}
                            />
                            <circle cx={0} cy={0} r={1.6} fill="#10B981" />
                          </>
                        )}
                      </g>
                    </g>
                  )}

                  {/* Lowered signal tool held beside body while observing train departure */}
                  {unit.phase === 'OBSERVING_DEPARTURE' && (
                    <g>
                      <line
                        x1={2.8}
                        y1={-0.2}
                        x2={5.8}
                        y2={3.2}
                        stroke="#1E3A8A"
                        strokeWidth={1.3}
                        strokeLinecap="round"
                      />
                      {isNightDispatch ? (
                        <g transform="translate(6.1, 4.0)">
                          <rect
                            x={-1.4}
                            y={-1.6}
                            width={2.8}
                            height={3.2}
                            rx={0.6}
                            fill="#1E293B"
                            stroke="#64748B"
                            strokeWidth={0.45}
                          />
                          <circle cx={0} cy={0.1} r={1.05} fill="#22C55E" />
                        </g>
                      ) : (
                        <circle
                          cx={6.2}
                          cy={4.0}
                          r={2.1}
                          fill="#FFFFFF"
                          stroke="#059669"
                          strokeWidth={1.1}
                        />
                      )}
                    </g>
                  )}

                  {/* Compact Label / Status Callout */}
                  {unit.phase === 'DISPATCHING' ? (
                    <g transform="translate(0, -17)">
                      <rect
                        x={-37}
                        y={-6.5}
                        width={74}
                        height={10.5}
                        rx={2.5}
                        fill="#059669"
                        stroke="#A7F3D0"
                        strokeWidth={0.7}
                      />
                      <text
                        x={0}
                        y={1.2}
                        textAnchor="middle"
                        fontSize={6.5}
                        fontWeight={800}
                        fill="#FFFFFF"
                        className="font-mono-tabular"
                      >
                        {unit.label} · INDÍTÁS
                      </text>
                    </g>
                  ) : unit.phase === 'OBSERVING_DEPARTURE' ? (
                    <g transform="translate(0, -15)">
                      <rect
                        x={-34}
                        y={-6}
                        width={68}
                        height={10}
                        rx={2.5}
                        fill={isDark ? '#0C4A6E' : '#0369A1'}
                        stroke="#7DD3FC"
                        strokeWidth={0.7}
                      />
                      <text
                        x={0}
                        y={1.4}
                        textAnchor="middle"
                        fontSize={6.4}
                        fontWeight={700}
                        fill="#E0F2FE"
                        className="font-mono-tabular"
                      >
                        {unit.label} · FIGYEL
                      </text>
                    </g>
                  ) : unit.phase === 'WAITING_AT_TRAIN' ? (
                    <g transform="translate(0, -14)">
                      <rect
                        x={-31}
                        y={-5.5}
                        width={62}
                        height={9.5}
                        rx={2.5}
                        fill={isDark ? '#0F172A' : '#1E293B'}
                        stroke="#38BDF8"
                        strokeWidth={0.7}
                      />
                      <text
                        x={0}
                        y={1.4}
                        textAnchor="middle"
                        fontSize={6.4}
                        fontWeight={700}
                        fill="#7DD3FC"
                        className="font-mono-tabular"
                      >
                        {unit.label} · {unit.targetTrackCode}
                      </text>
                    </g>
                  ) : unit.phase === 'WALKING_TO_TRAIN' ? (
                    <g transform="translate(0, -14)">
                      <rect
                        x={-28}
                        y={-5.5}
                        width={56}
                        height={9.5}
                        rx={2.5}
                        fill={isDark ? '#0F172A' : '#1E293B'}
                        stroke="#10B981"
                        strokeWidth={0.7}
                      />
                      <text
                        x={0}
                        y={1.4}
                        textAnchor="middle"
                        fontSize={6.4}
                        fontWeight={700}
                        fill="#6EE7B7"
                        className="font-mono-tabular"
                      >
                        {unit.label} → {unit.targetTrackCode}
                      </text>
                    </g>
                  ) : (
                    <text
                      x={0}
                      y={-9.2}
                      textAnchor="middle"
                      fontSize={6.0}
                      fontWeight={700}
                      fill={isDark ? '#FCA5A5' : '#991B1B'}
                      className="font-mono-tabular"
                    >
                      {shortBadge}
                    </text>
                  )}
                </g>
              </g>
            );
          })}
        </g>
      </svg>
    </div>
  );
};

export const StationSchematic = React.memo(StationSchematicComponent);
