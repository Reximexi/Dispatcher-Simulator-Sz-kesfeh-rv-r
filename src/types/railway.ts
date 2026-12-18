export type ThemeMode = 'dark' | 'light';

export type GamePhase = 'TITLE_MENU' | 'PLAYING' | 'PAUSED' | 'SHIFT_COMPLETE';

export type Direction = 'EAST' | 'WEST';

export type RouteMode = 'TRAIN' | 'SHUNT';

export type RouteKind = 'TRAIN' | 'SHUNT' | 'CALL_ON';

export type ControlMode = 'LOCAL' | 'KOFI';

export type TrainCategory = 'IC' | 'SEBES' | 'IR' | 'Z30' | 'G43' | 'S30' | 'SZEMELY' | 'TEHER';

export type RollingStockKind = 'EMU' | 'LOCO_PASSENGER' | 'FREIGHT';

export type EmuModel = 'FLIRT' | 'KISS' | 'DESIRO' | 'UZSGYI';

export type PropulsionKind = 'ELECTRIC' | 'DIESEL';

export type TrainStatus =
  | 'SCHEDULED'       // Not yet on approach
  | 'APPROACHING'     // Waiting at or moving toward entry signal
  | 'ENTERING'        // Moving along entry route toward platform/yard track
  | 'AT_STATION'      // Stopped at station track (boarding / turnaround dwell)
  | 'READY_TO_DEPART' // Dwell complete, waiting for exit route
  | 'SHUNTING'        // Moving along shunting route between station tracks/sidings
  | 'DEPARTING'       // Moving along exit route toward exit portal
  | 'COMPLETED'       // Exited station safely
  | 'STABLED'         // Detached surplus unit stabled on Kerti 1/2
  | 'TERMINATED';     // Terminated and stabled

export interface TrackNode {
  id: string;
  x: number;
  y: number;
  kind: 'portal' | 'switch' | 'signal' | 'track_end' | 'junction' | 'buffer';
  label?: string;
}

export interface SwitchRequirement {
  switchId: string;
  position: 'N' | 'R'; // N = egyenes (normal), R = kitérő (reverse/diverging)
}

export interface TrackEdge {
  id: string;
  left: string;   // Node ID on the west (K) side
  right: string;  // Node ID on the east (V) side
  lengthMeters: number;
  trackId?: string; // If this edge IS the main body of a named station track (e.g., 'T04')
  switchReqs?: SwitchRequirement[];
  isMainline?: boolean;
  isVisualOnly?: boolean;
  points?: Array<[number, number]>;
}

export interface SwitchDef {
  id: string;
  nodeId: string;
  x: number;
  y: number;
  label: string;
  /** Direction the switch blade opens toward */
  facing: 'EAST' | 'WEST';
  /** Angle offset for visual blade indicator */
  branchSide: 'UP' | 'DOWN';
  /** True when this switch entry represents a derailer (kisiklasztó saru) */
  isDerailer?: boolean;
  /** Track ID protected/gated by this derailer (e.g., 'T6K') */
  derailerTrackId?: string;
  angleDeg?: number;
  labelDx?: number;
  labelDy?: number;
}

export interface SignalDef {
  id: string;
  nodeId: string;
  x: number;
  y: number;
  label: string;
  direction: Direction; // Direction of trains governed by this signal
  kind: 'ENTRY' | 'EXIT' | 'SHUNT' | 'BLOCK';
  /** Per MÁV F.1., every ENTRY and EXIT signal at Székesfehérvár is combined with a shunt signal */
  isCombinedShuntSignal?: boolean;
  /** Interlocked mast shunt signal (e.g., V6K from 6-K stub toward main tracks) */
  isMastShuntSignal?: boolean;
  /** Specific track/switch edge governed by a dwarf shunt signal (terelési irány) */
  governedEdgeId?: string;
  /** Associated switch label/id for switch-throat dwarf shunt signals */
  switchId?: string;
  trackId?: string;
  groupTrackIds?: string[];
  portalId?: string;
  lineLabel?: string;
  unusedBranchSignal?: boolean;
  angleDeg?: number;
  flipMastSide?: boolean;
  labelDx?: number;
  labelDy?: number;
}

export interface StationTrackDef {
  id: string;
  code: string;
  name: string;
  edgeId: string;
  usableLength: number;
  passengerLength?: number;
  labelText: string;
  hasPlatform: boolean;
  passengerPreferred: boolean;
  isSiding?: boolean;
  isFuelDepot?: boolean;
  isDieselHoldTrack?: boolean;
  maxFlirtUnits?: number;
  maxKissUnits?: number;
  westSignalId?: string;
  eastSignalId?: string;
  y: number;
  yEnd?: number;
  xStart: number;
  xEnd: number;
  labelDx?: number;
  labelDy?: number;
}

export interface PortalDef {
  id: string;
  code: string;
  name: string;
  nodeId: string;
  directionIn: Direction;
  directionOut: Direction;
  entrySignalId: string;
  x: number;
  y: number;
  textAnchor?: 'start' | 'end' | 'middle';
}

export interface ShuntLeg {
  direction: Direction;
  edgeIds: string[];
  nodeIds: string[];
  switchReqs: SwitchRequirement[];
}

export interface ComputedRoute {
  id: string;
  fromId: string;
  toId: string;
  direction: Direction;
  routeKind: RouteKind;
  edgeIds: string[];
  nodeIds: string[];
  switchReqs: SwitchRequirement[];
  targetTrackId?: string;
  targetPortalId?: string;
  targetBlockSignalId?: string;
  signalIdToClear: string;
  hasDiverging: boolean;
  isCallOn?: boolean;
  emergencyReleaseEndsAt?: number;
  crossingIds?: string[];
  securityCounter?: number;
  legs?: ShuntLeg[];
}

export interface StoredRouteRequest {
  id: string;
  fromSignalId: string;
  toTargetId: string;
  routeKind: 'TRAIN' | 'SHUNT';
  createdAtSec: number;
  label: string;
}

export interface LevelCrossingDef {
  id: string;
  code: string;
  name: string;
  x: number;
  y: number;
  coveredEdgeIds: string[];
  angleDeg?: number;
}

export interface LevelCrossingState {
  id: string;
  manualClosed: boolean;
  faulty: boolean;
}

export interface ExclusionState {
  tracks: string[];
  switches: string[];
  signals: string[];
}

export type IncidentKind =
  | 'CATENARY_BREAK'
  | 'SWITCH_DAMAGE'
  | 'TRACK_SLOW_ORDER';

export type CrewServiceType =
  | 'FELSOVEZETEK'
  | 'BIZTBER'
  | 'PALYAFENNTARTAS';

export type IncidentPhase =
  | 'REPORTED'
  | 'CREW_DISPATCHED'
  | 'WAITING_EXCLUSION'
  | 'REPAIRING'
  | 'REPAIRED';

export interface FieldIncident {
  id: string;
  kind: IncidentKind;
  crewType: CrewServiceType;
  targetType: 'TRACK' | 'SWITCH';
  targetId: string;
  edgeId?: string;
  label: string;
  f1SignalCode: string;
  f1Instruction: string;
  phase: IncidentPhase;
  createdAtSec: number;
  etaRemainingSec: number;
  repairRemainingSec: number;
}

export interface FaultState {
  axleCounterEdges: string[];
  signals: string[];
  incidents: FieldIncident[];
}

export interface AuxiliarySystemsState {
  switchHeating: boolean;
  yardLighting: boolean;
}

export type ExternalFsztPhase =
  | 'IDLE'
  | 'WALKING_TO_TRAIN'
  | 'WAITING_AT_TRAIN'
  | 'DISPATCHING'
  | 'OBSERVING_DEPARTURE'
  | 'RETURNING';

export interface ExternalFsztPoint {
  x: number;
  y: number;
}

export interface ExternalFsztUnit {
  id: 'FSZT_1' | 'FSZT_2' | 'FSZT_3';
  label: string;
  phase: ExternalFsztPhase;
  x: number;
  y: number;
  homeX: number;
  homeY: number;
  targetX: number;
  targetY: number;
  waypoints: ExternalFsztPoint[];
  targetTrainId: string | null;
  targetTrackCode: string | null;
  /** Elapsed time in current phase (used for vertical paddle oscillation & observation) */
  phaseElapsedSec: number;
  /** True once the target train has physically started departing under this dispatch */
  trainMovedConfirmed: boolean;
}

export type ExternalFsztState = ExternalFsztUnit[];

export type TrainConductorPhase = 'BOARDING_CHECK' | 'READY_SIGNAL' | 'BOARDED';

export interface TrainConductorUnit {
  trainId: string;
  trackId: string;
  trackCode: string;
  phase: TrainConductorPhase;
  x: number;
  y: number;
  phaseElapsedSec: number;
}

export type TrainConductorState = TrainConductorUnit[];

export type PassengerPhase = 'WALKING_TO_PLATFORM' | 'WAITING_AT_PLATFORM' | 'BOARDING';

export interface PassengerUnit {
  id: string;
  trainId: string;
  targetTrackId: string;
  phase: PassengerPhase;
  x: number;
  y: number;
  waitX: number;
  waitY: number;
  waypoints: ExternalFsztPoint[];
  speedPxPerSec: number;
  coatColor: string;
  hasBag: boolean;
  boardAtOffsetSec: number;
}

export type PassengerState = PassengerUnit[];

export interface TrainScheduleItem {
  id: string;
  number: string;
  name: string;
  category: TrainCategory;
  rollingStock?: RollingStockKind;
  emuModel?: EmuModel;
  unitCount?: number;
  propulsion?: PropulsionKind;
  locoRear?: boolean;
  carTypes?: string[];
  lengthMeters: number;
  originPortalId: string;
  destPortalId: string;
  preferredTrack?: string;
  approachTimeSec: number;
  schedArrivalSec: number;
  dwellSec: number;
  schedDepartureSec: number;
  turnaroundInfo?: string;
  nextServiceNumber?: string;
  nextServiceName?: string;
  nextServiceCategory?: TrainCategory;
  needsRefuel?: boolean;
  surplusFlirtUnits?: number;
  needsFlirtCouple?: boolean;
  shouldStableIfIdle?: boolean;
  isThrough?: boolean;
  notes?: string;
}

export interface PathHistorySegment {
  edgeId: string;
  dir: Direction;
}

export interface ActiveTrain extends TrainScheduleItem {
  status: TrainStatus;
  currentEdgeId: string | null;
  edgeProgress: number; // 0..1 along currentEdge (0 = left, 1 = right)
  travelDirection: Direction;
  pathHistory: PathHistorySegment[];
  assignedTrackId: string | null;
  activeRouteId: string | null;
  holdingAtSignalId?: string | null;
  remainingEdgeIds: string[];
  shuntLegsPending?: ShuntLeg[];
  shuntTargetTrackId?: string | null;
  shuntTargetSignalId?: string | null;
  shuntPauseRemainingSec?: number;
  dwellRemainingSec: number;
  actualArrivalSec: number | null;
  actualDepartureSec: number | null;
  delaySec: number;
  entryDelayPenaltyGiven: boolean;
  speedMetersPerSec: number;
  refueled?: boolean;
  refuelRemainingSec?: number;
  splitDone?: boolean;
  coupleDone?: boolean;
  couplingTargetTrainId?: string;
  detachedFromTrainId?: string;
}

export interface ShiftDefinition {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Könnyű' | 'Közepes' | 'Nehéz';
  startTimeSec: number;
  durationSec: number;
  description: string;
  trains: TrainScheduleItem[];
}

export interface LogEntry {
  id: string;
  timeSec: number;
  message: string;
  severity: 'info' | 'success' | 'warning' | 'error';
  category?: 'TRAFFIC' | 'SECURITY' | 'FAULT' | 'SYSTEM';
  securityCounter?: number;
}

export interface ReplaySnapshot {
  timeSec: number;
  trains: Array<{
    id: string;
    number: string;
    status: TrainStatus;
    currentEdgeId: string | null;
    edgeProgress: number;
    travelDirection: Direction;
    assignedTrackId: string | null;
    originPortalId: string;
    destPortalId: string;
    category: TrainCategory;
    rollingStock?: RollingStockKind;
    emuModel?: EmuModel;
    unitCount?: number;
    locoRear?: boolean;
    lengthMeters?: number;
    carTypes?: string[];
  }>;
  activeRoutes: Array<{
    id: string;
    edgeIds: string[];
    routeKind: RouteKind;
    signalIdToClear: string;
    hasDiverging: boolean;
    emergencyReleaseEndsAt?: number;
  }>;
  switchPositions: Record<string, 'N' | 'R'>;
  excludedTracks: string[];
  faultyEdges: string[];
  label?: string;
}

export interface ShiftRecord {
  shiftId: string;
  bestScore: number;
  bestPunctuality: number;
  trainsCompleted: number;
  grade: string;
  achievedAt: string;
}
