import React from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  Clock,
  Flame,
  GitCommitHorizontal,
  History,
  Lightbulb,
  PlusCircle,
  Radio,
  RotateCcw,
  ShieldAlert,
  Shuffle,
  Wrench,
  XCircle,
  Zap,
} from 'lucide-react';
import {
  LEVEL_CROSSINGS,
  PORTALS,
  SIGNALS,
  STATION_TRACKS,
  SWITCHES,
} from '../data/stationTopology';
import {
  ActiveTrain,
  AuxiliarySystemsState,
  ComputedRoute,
  ControlMode,
  ExclusionState,
  ExternalFsztState,
  FaultState,
  FieldIncident,
  LevelCrossingState,
  LogEntry,
  PassengerState,
  RouteMode,
  StoredRouteRequest,
  ThemeMode,
  TrainConductorState,
} from '../types/railway';
import { formatClock } from './TimetablePanel';

type F1IconKind =
  | 'CATENARY'
  | 'SLOW_20'
  | 'STOP_DISC'
  | 'INVALID_SIGNAL'
  | 'CROSSING_COVER';

const F1SignIcon: React.FC<{ kind: F1IconKind; className?: string }> = ({
  kind,
  className = 'w-6 h-6 shrink-0',
}) => {
  if (kind === 'CATENARY') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-label="F.1. Áramszedőt leengedni">
        <polygon
          points="12,2 22,12 12,22 2,12"
          fill="#1D4ED8"
          stroke="#FFFFFF"
          strokeWidth="1.8"
        />
        <line x1="5.5" y1="12" x2="18.5" y2="12" stroke="#FFFFFF" strokeWidth="3" />
      </svg>
    );
  }
  if (kind === 'SLOW_20') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-label="F.1. Lassújel 20">
        <polygon
          points="2.5,4 21.5,4 12,21"
          fill="#FACC15"
          stroke="#0F172A"
          strokeWidth="1.8"
        />
        <text
          x="12"
          y="12.5"
          textAnchor="middle"
          fontSize="8.5"
          fontWeight="800"
          fill="#0F172A"
        >
          20
        </text>
      </svg>
    );
  }
  if (kind === 'STOP_DISC') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-label="F.1. Vágányzáró jelző">
        <circle cx="12" cy="12" r="9.5" fill="#FFFFFF" stroke="#0F172A" strokeWidth="2.2" />
        <line x1="3.5" y1="12" x2="20.5" y2="12" stroke="#0F172A" strokeWidth="3.4" />
      </svg>
    );
  }
  if (kind === 'INVALID_SIGNAL') {
    return (
      <svg viewBox="0 0 24 24" className={className} aria-label="F.1. Érvénytelen főjelző">
        <circle cx="12" cy="12" r="9.5" fill="#1E293B" stroke="#94A3B8" strokeWidth="1.5" />
        <line x1="6" y1="6" x2="18" y2="18" stroke="#0F172A" strokeWidth="4.2" strokeLinecap="round" />
        <line x1="6" y1="18" x2="18" y2="6" stroke="#0F172A" strokeWidth="4.2" strokeLinecap="round" />
        <line x1="6" y1="6" x2="18" y2="18" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
        <line x1="6" y1="18" x2="18" y2="6" stroke="#FACC15" strokeWidth="2.2" strokeLinecap="round" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className={className} aria-label="F.1. Fedező jelző">
      <rect x="2.5" y="4" width="19" height="16" rx="1.5" fill="#DC2626" stroke="#FFFFFF" strokeWidth="2" />
      <rect x="5" y="6.5" width="14" height="11" fill="none" stroke="#FFFFFF" strokeWidth="0.9" opacity="0.85" />
    </svg>
  );
};

interface InspectorPanelProps {
  theme: ThemeMode;
  logs: LogEntry[];
  shiftStartSec: number;
  simElapsedSec: number;
  routeMode: RouteMode;
  controlMode: ControlMode;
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
  virAnnouncement: string | null;
  selectedTrain: ActiveTrain | null;
  selectedStartSignalId: string | null;
  selectedTrackId: string | null;
  selectedSwitchId: string | null;
  selectedCrossingId: string | null;
  trains: ActiveTrain[];
  onQuickRouteEntry: (train: ActiveTrain, trackId: string) => void;
  onQuickRouteThrough?: (train: ActiveTrain) => void;
  onQuickRouteExit: (train: ActiveTrain, portalId: string) => void;
  onQuickSignalRoute: (fromSignalId: string, toTargetId: string) => void;
  onStoreRoute: (fromSignalId: string, toTargetId: string, kind: 'TRAIN' | 'SHUNT') => void;
  onCancelStoredRoute: (storedId: string) => void;
  onTriggerCallOn: (fromSignalId: string, toTargetId: string) => void;
  onQuickShuntTrain: (train: ActiveTrain, toTrackId: string) => void;
  onSplitFlirtUnit: (train: ActiveTrain, targetKertiId: 'TK1' | 'TK2') => void;
  onCoupleFlirtUnit: (targetTrain: ActiveTrain, sourceReserve?: ActiveTrain) => void;
  onStartShuntFromTrack: (trackId: string, side: 'WEST' | 'EAST') => void;
  onToggleSwitch: (switchId: string) => void;
  onCancelRoute: (routeId: string) => void;
  onSelectStartSignal: (signalId: string) => void;
  onToggleTrackExclusion: (trackId: string) => void;
  onToggleSwitchExclusion: (switchId: string) => void;
  onToggleSignalExclusion: (signalId: string) => void;
  onResetAxleCounterFault: (edgeId: string) => void;
  onAcknowledgeSignalFault: (signalId: string) => void;
  onToggleCrossingManual: (crossingId: string) => void;
  onAcknowledgeCrossingFault: (crossingId: string) => void;
  onToggleControlMode: (targetMode: ControlMode) => void;
  onToggleAuxSystem: (key: keyof AuxiliarySystemsState) => void;
  autoFaultsEnabled: boolean;
  onToggleAutoFaults: () => void;
  onSimulateFault: (mode?: 'ANY' | 'RESOLVABLE' | 'UNRESOLVABLE') => void;
  onDispatchCrew: (incidentId: string) => void;
  onClearSelection: () => void;
  onOpenReplay: () => void;
}

const InspectorPanelComponent: React.FC<InspectorPanelProps> = ({
  theme,
  logs,
  shiftStartSec,
  simElapsedSec,
  routeMode,
  controlMode,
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
  virAnnouncement,
  selectedTrain,
  selectedStartSignalId,
  selectedTrackId,
  selectedSwitchId,
  selectedCrossingId,
  trains,
  onQuickRouteEntry,
  onQuickRouteThrough,
  onQuickRouteExit,
  onQuickSignalRoute,
  onStoreRoute,
  onCancelStoredRoute,
  onTriggerCallOn,
  onQuickShuntTrain,
  onSplitFlirtUnit,
  onCoupleFlirtUnit,
  onStartShuntFromTrack,
  onToggleSwitch,
  onCancelRoute,
  onSelectStartSignal,
  onToggleTrackExclusion,
  onToggleSwitchExclusion,
  onToggleSignalExclusion,
  onResetAxleCounterFault,
  onAcknowledgeSignalFault,
  onToggleCrossingManual,
  onAcknowledgeCrossingFault,
  onToggleControlMode,
  onToggleAuxSystem,
  autoFaultsEnabled,
  onToggleAutoFaults,
  onSimulateFault,
  onDispatchCrew,
  onClearSelection,
  onOpenReplay,
}) => {
  const isDark = theme === 'dark';

  const selectedSignal = selectedStartSignalId
    ? SIGNALS.find((s) => s.id === selectedStartSignalId) ?? null
    : null;

  const selectedTrack = selectedTrackId
    ? STATION_TRACKS.find((t) => t.id === selectedTrackId) ?? null
    : null;

  const selectedSwitch = selectedSwitchId
    ? SWITCHES.find((sw) => sw.id === selectedSwitchId) ?? null
    : null;

  const selectedCrossing = selectedCrossingId
    ? LEVEL_CROSSINGS.find((lc) => lc.id === selectedCrossingId) ?? null
    : null;

  const isSwitchLocked = selectedSwitch
    ? activeRoutes.some((rt) =>
        rt.switchReqs.some((req) => req.switchId === selectedSwitch.id)
      )
    : false;

  const occupiedTrackIds = new Set(
    trains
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

  const getKertiStats = (kertiId: 'TK1' | 'TK2') => {
    const onKerti = trains.filter(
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
      .reduce((acc, t) => acc + (t.unitCount ?? Math.max(1, Math.round(t.lengthMeters / 77))), 0);
    const kissUnits = onKerti
      .filter((t) => t.rollingStock === 'EMU' && t.emuModel === 'KISS')
      .reduce((acc, t) => acc + (t.unitCount ?? Math.max(1, Math.round(t.lengthMeters / 156))), 0);
    return { flirtUnits, kissUnits };
  };

  const canFitOnKerti = (
    kertiId: 'TK1' | 'TK2',
    emuModel: ActiveTrain['emuModel'],
    rollingStock: ActiveTrain['rollingStock'],
    unitCount: number
  ) => {
    if (rollingStock !== 'EMU') return false;
    const stats = getKertiStats(kertiId);
    if (emuModel === 'KISS') {
      return stats.flirtUnits === 0 && stats.kissUnits + unitCount <= 1;
    }
    return stats.kissUnits === 0 && stats.flirtUnits + unitCount <= 2;
  };

  const isLine6FreightActive = trains.some((t) => {
    const touchesLine6 = t.originPortalId === 'P_6K' || t.destPortalId === 'P_6K';
    if (!touchesLine6) return false;
    if (t.status === 'COMPLETED' || t.status === 'TERMINATED') return false;
    if (t.status !== 'SCHEDULED') return true;
    return t.approachTimeSec - simElapsedSec <= 900;
  });

  const excludedTrackSet = new Set(exclusions.tracks);
  const totalFaults =
    faults.axleCounterEdges.length +
    faults.signals.length +
    faults.incidents.length +
    Object.values(crossings).filter((c) => c.faulty).length;
  const totalExclusions =
    exclusions.tracks.length + exclusions.switches.length + exclusions.signals.length;

  const getCrewServiceLabel = (crewType: FieldIncident['crewType']) =>
    crewType === 'FELSOVEZETEK'
      ? 'Felsővezetéki szakszolgálat'
      : crewType === 'BIZTBER'
      ? 'Biztber szakszolgálat'
      : 'Pályafenntartási szakszolgálat';

  const getIncidentTitle = (inc: FieldIncident) =>
    inc.kind === 'CATENARY_BREAK'
      ? 'Felsővezeték-szakadás'
      : inc.kind === 'SWITCH_DAMAGE'
      ? 'Váltómechanikai sérülés'
      : 'Pályahiba (20 km/h lassúmenet)';

  const getIncidentIconKind = (inc: FieldIncident): F1IconKind =>
    inc.kind === 'CATENARY_BREAK'
      ? 'CATENARY'
      : inc.kind === 'SWITCH_DAMAGE'
      ? 'STOP_DISC'
      : 'SLOW_20';

  const getCandidateTracks = (tr: ActiveTrain) => {
    return STATION_TRACKS.filter((st) => {
      if (st.isSiding || excludedTrackSet.has(st.id) || occupiedTrackIds.has(st.id)) {
        return false;
      }
      if (tr.category !== 'TEHER' && !st.hasPlatform) return false;
      const effLen =
        tr.category !== 'TEHER' && st.passengerLength
          ? st.passengerLength
          : st.usableLength;
      return effLen >= tr.lengthMeters;
    }).sort((a, b) => {
      if (a.id === tr.preferredTrack) return -1;
      if (b.id === tr.preferredTrack) return 1;
      if (tr.category === 'TEHER') {
        return (a.passengerPreferred ? 1 : 0) - (b.passengerPreferred ? 1 : 0);
      }
      return (b.passengerPreferred ? 1 : 0) - (a.passengerPreferred ? 1 : 0);
    });
  };

  const getShuntTargetTracks = (tr: ActiveTrain) => {
    const unitCount =
      tr.unitCount ??
      (tr.emuModel === 'KISS'
        ? Math.max(1, Math.round(tr.lengthMeters / 156))
        : Math.max(1, Math.round(tr.lengthMeters / 77)));

    const allFree = STATION_TRACKS.filter((st) => {
      if (st.id === tr.assignedTrackId || excludedTrackSet.has(st.id)) return false;
      if (st.isFuelDepot && tr.propulsion !== 'DIESEL') return false;
      if (st.isDieselHoldTrack && (tr.propulsion !== 'DIESEL' || isLine6FreightActive)) {
        return false;
      }
      if (st.id === 'TK1' || st.id === 'TK2') {
        return canFitOnKerti(st.id, tr.emuModel, tr.rollingStock, unitCount);
      }
      if (occupiedTrackIds.has(st.id)) return false;
      const effLen =
        tr.category !== 'TEHER' && st.passengerLength
          ? st.passengerLength
          : st.usableLength;
      return effLen >= tr.lengthMeters;
    });

    const prioritySidings = allFree.filter(
      (st) =>
        st.isFuelDepot ||
        st.isDieselHoldTrack ||
        (st.id === 'T5CS' && tr.propulsion === 'DIESEL') ||
        st.id === 'TK1' ||
        st.id === 'TK2'
    );
    const priorityIds = new Set(prioritySidings.map((s) => s.id));
    const localSidings = allFree.filter(
      (st) =>
        st.isSiding &&
        !priorityIds.has(st.id) &&
        (st.id === 'T5CS' || st.id.startsWith('T45M'))
    );
    const localIds = new Set(localSidings.map((s) => s.id));
    const yardSidings = allFree.filter(
      (st) => st.isSiding && !priorityIds.has(st.id) && !localIds.has(st.id)
    );
    const currentAssigned = tr.assignedTrackId
      ? STATION_TRACKS.find((s) => s.id === tr.assignedTrackId)
      : undefined;

    const main = allFree
      .filter((st) => !st.isSiding && (tr.category === 'TEHER' || st.hasPlatform))
      .sort((a, b) => {
        if (a.id === tr.preferredTrack) return -1;
        if (b.id === tr.preferredTrack) return 1;
        return (b.passengerPreferred ? 1 : 0) - (a.passengerPreferred ? 1 : 0);
      })
      .slice(0, 4);

    if (currentAssigned?.isSiding && !tr.detachedFromTrainId) {
      return [...main, ...prioritySidings, ...localSidings, ...yardSidings.slice(0, 5)];
    }

    return [...prioritySidings, ...main, ...localSidings, ...yardSidings.slice(0, 5)];
  };

  const formatDurationShort = (sec: number) => {
    const s = Math.max(0, Math.ceil(sec));
    if (s >= 3600) {
      const h = Math.floor(s / 3600);
      const m = Math.floor((s % 3600) / 60);
      return `${h} ó ${m} p`;
    }
    if (s >= 60) {
      const m = Math.floor(s / 60);
      const rem = s % 60;
      return `${m} p ${String(rem).padStart(2, '0')} mp`;
    }
    return `${s} mp`;
  };

  const getNextMovementInfo = (
    tr: ActiveTrain
  ): {
    badge: string;
    tone: 'shunt' | 'exit' | 'reserve';
    title: string;
    detail: string;
    returnTimeText?: string;
    returnTrackText?: string;
  } | null => {
    const destPortalCode =
      PORTALS.find((p) => p.id === tr.destPortalId)?.code ?? tr.destPortalId;
    const currentTrack = tr.assignedTrackId
      ? STATION_TRACKS.find((t) => t.id === tr.assignedTrackId) ?? null
      : null;

    const preferredPlatformObj = tr.preferredTrack
      ? STATION_TRACKS.find(
          (t) => t.id === tr.preferredTrack && !t.isSiding && (tr.category === 'TEHER' || t.hasPlatform)
        )
      : undefined;
    const fallbackPlatformObj = STATION_TRACKS.find((t) => {
      if (t.isSiding || (tr.category !== 'TEHER' && !t.hasPlatform)) return false;
      const effLen =
        tr.category !== 'TEHER' && t.passengerLength
          ? t.passengerLength
          : t.usableLength;
      return effLen >= tr.lengthMeters;
    });
    const returnPlatformObj = preferredPlatformObj ?? fallbackPlatformObj;
    const returnPlatformLabel = returnPlatformObj
      ? `${returnPlatformObj.code}${returnPlatformObj.code.includes('csonka') ? '' : '. vágány'}`
      : 'szabad peronvágány';

    const timeToDep = tr.schedDepartureSec - simElapsedSec;
    const recallSec = Math.max(tr.schedArrivalSec, tr.schedDepartureSec - 210);
    const recallClock = formatClock(shiftStartSec + recallSec);
    const depClock = formatClock(shiftStartSec + tr.schedDepartureSec);
    const secUntilRecall = Math.max(0, Math.ceil(recallSec - simElapsedSec));
    const needsFlirtCouple = Boolean(tr.needsFlirtCouple && !tr.coupleDone);
    const needsFlirtSplit =
      tr.emuModel === 'FLIRT' &&
      (tr.unitCount ?? 1) >= 2 &&
      (tr.surplusFlirtUnits ?? 0) > 0 &&
      !tr.splitDone;
    const needsFuelShunt =
      tr.propulsion === 'DIESEL' && Boolean(tr.needsRefuel) && !tr.refueled;
    const suggestedSidingLabel =
      tr.propulsion === 'DIESEL'
        ? isLine6FreightActive
          ? 'mellékvágány (16–25 / 45-M)'
          : '6-K kihúzó / mellékvágány'
        : tr.rollingStock === 'EMU'
        ? 'Kerti 1/2 / tárolóvágány'
        : 'tárolóvágány';

    if (tr.detachedFromTrainId) {
      if (tr.status === 'SHUNTING' && tr.couplingTargetTrainId) {
        const targetTr = trains.find((x) => x.id === tr.couplingTargetTrainId);
        const shuntDest = tr.shuntTargetTrackId
          ? STATION_TRACKS.find((t) => t.id === tr.shuntTargetTrackId)
          : null;
        return {
          badge: 'RÁCSATOLÁS',
          tone: 'shunt',
          title: `Tolatás → ${targetTr?.number ?? 'Z30'} (${shuntDest?.code ?? ''}. vág.)`,
          detail: 'Tartalék 1× FLIRT felcsatolása csúcsidő kezdetén (3× FLIRT összeállítás).',
        };
      }
      if (tr.status === 'SHUNTING') {
        const shuntDest = tr.shuntTargetTrackId
          ? STATION_TRACKS.find((t) => t.id === tr.shuntTargetTrackId)
          : null;
        return {
          badge: 'TOLATÁS',
          tone: 'shunt',
          title: `Tolatás → ${shuntDest?.code ?? 'Kerti vágány'}`,
          detail: 'Felesleges FLIRT egység félreállítása tartalékba.',
          returnTimeText: 'Nincs menetrendi visszaindulás',
          returnTrackText: 'Tartalék szerelvény',
        };
      }
      const waitingCoupleTarget = trains.find(
        (t) =>
          t.needsFlirtCouple &&
          !t.coupleDone &&
          (t.status === 'AT_STATION' || t.status === 'READY_TO_DEPART') &&
          Boolean(t.assignedTrackId)
      );
      if (waitingCoupleTarget) {
        const tgtCode =
          STATION_TRACKS.find((s) => s.id === waitingCoupleTarget.assignedTrackId)?.code ?? '';
        return {
          badge: 'CSATOLÁSRA VÁR',
          tone: 'shunt',
          title: `Következő mozgás: Rácsatolás → ${waitingCoupleTarget.number} (${tgtCode}. vág.)`,
          detail: 'A peronon álló csúcsidei Z30 vonathoz csatolandó.',
        };
      }
      return {
        badge: 'TARTALÉK',
        tone: 'reserve',
        title: `Félretárolva (${currentTrack?.code ?? 'Kerti'})`,
        detail:
          'Tárolt 1× FLIRT tartalék — csúcsidő kezdetén a Z30 szerelvényhez csatolható.',
      };
    }

    if (tr.status === 'SHUNTING') {
      if (tr.holdingAtSignalId) {
        const holdSigLabel =
          SIGNALS.find((s) => s.id === tr.holdingAtSignalId)?.label ??
          tr.holdingAtSignalId.replace('SIG_', '');
        return {
          badge: 'TOLATÁS VÁRAKOZIK',
          tone: 'shunt',
          title: `Várakozás a(z) ${holdSigLabel} tolatásjelző előtt`,
          detail:
            'Kattints erre a tolatásjelzőre, majd egy szabad célvágányra vagy következő tolatásjelzőre a folytatáshoz.',
        };
      }
      if (tr.shuntTargetSignalId && !tr.shuntTargetTrackId) {
        const tgtSigLabel =
          SIGNALS.find((s) => s.id === tr.shuntTargetSignalId)?.label ??
          tr.shuntTargetSignalId.replace('SIG_', '');
        return {
          badge: 'TOLATÁS',
          tone: 'shunt',
          title: `Tolatás → ${tgtSigLabel} tolatásjelzőig`,
          detail: 'A szerelvény a váltókörzeti tolatásjelző előtt fog megállni.',
        };
      }
      const shuntDest = tr.shuntTargetTrackId
        ? STATION_TRACKS.find((t) => t.id === tr.shuntTargetTrackId)
        : null;
      const shuntDestLabel = shuntDest
        ? `${shuntDest.code}${shuntDest.isSiding ? '' : '. vágány'}`
        : 'célvágány';

      if (shuntDest?.isFuelDepot) {
        return {
          badge: 'TOLATÁS',
          tone: 'shunt',
          title: 'Tolatás → Üzemanyagkút (tankolás)',
          detail: 'A kúton kb. 25 mp tankolás következik, majd tárolás vagy visszahúzás.',
          returnTimeText:
            secUntilRecall > 0
              ? `legkésőbb ${recallClock} (${formatDurationShort(secUntilRecall)} múlva)`
              : `azonnal tankolás után (ind. ${depClock})`,
          returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
        };
      }

      if (shuntDest?.isSiding) {
        return {
          badge: 'TOLATÁS',
          tone: 'shunt',
          title: `Tolatás → ${shuntDestLabel} (félretárolás)`,
          detail: 'A szerelvény a fordulóidőre mellékvágányra áll.',
          returnTimeText:
            secUntilRecall > 0
              ? `${recallClock} (${formatDurationShort(secUntilRecall)} múlva)`
              : 'Azonnal esedékes',
          returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
        };
      }

      return {
        badge: 'VISSZATOLATÁS',
        tone: 'shunt',
        title: `Visszatolatás a peronra → ${shuntDestLabel}`,
        detail: `Beállás az utasforgalmi vágányra a(z) ${depClock}-os induláshoz.`,
        returnTimeText: `Indulás: ${depClock}`,
        returnTrackText: `${destPortalCode} irányába`,
      };
    }

    if (
      tr.status === 'AT_STATION' ||
      tr.status === 'READY_TO_DEPART' ||
      tr.status === 'STABLED'
    ) {
      if (currentTrack?.isSiding) {
        if (currentTrack.id === 'TKUT' && !tr.refueled) {
          return {
            badge: 'TANKOLÁS + TOLATÁS',
            tone: 'shunt',
            title: `Tankolás (${Math.ceil(tr.refuelRemainingSec ?? 0)} mp), utána tolatás`,
            detail:
              timeToDep > 160
                ? `Tankolás után félretárolás (${suggestedSidingLabel}), majd visszatolatás.`
                : 'Tankolás befejezése után azonnali visszatolatás a peronra.',
            returnTimeText:
              secUntilRecall > 0
                ? `${recallClock} (${formatDurationShort(secUntilRecall)} múlva)`
                : 'Tankolás után azonnal',
            returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
          };
        }

        if (currentTrack.id === 'TKUT' && tr.refueled && timeToDep > 160) {
          return {
            badge: 'TOLATÁS',
            tone: 'shunt',
            title: `Következő mozgás: Tolatás → ${suggestedSidingLabel}`,
            detail: 'A tankolás kész — tárolóvágányra állás a kút felszabadításához.',
            returnTimeText:
              secUntilRecall > 0
                ? `${recallClock} (${formatDurationShort(secUntilRecall)} múlva)`
                : 'Azonnal esedékes',
            returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
          };
        }

        return {
          badge: 'TOLATÁS (VISSZATÉRÉS)',
          tone: 'shunt',
          title: `Következő mozgás: Visszatolatás a(z) ${currentTrack.code} vágányról`,
          detail: 'Indulás előtt kb. 3,5 perccel vissza kell húzni utasforgalmi peronra.',
          returnTimeText:
            secUntilRecall > 0
              ? `${recallClock} (${formatDurationShort(secUntilRecall)} múlva)`
              : 'Azonnal esedékes!',
          returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
        };
      }

      if (needsFlirtCouple) {
        return {
          badge: 'RÁCSATOLÁS',
          tone: 'shunt',
          title: 'Következő mozgás: +1× FLIRT rácsatolása Kerti 1/2-ről',
          detail: `Csúcsidő kezdete: a Kerti 1/2-ről tolatással csatold fel a tartalék egységet (${depClock}-os indulás előtt).`,
        };
      }

      if (needsFlirtSplit) {
        const alsoStables = Boolean(tr.shouldStableIfIdle) && timeToDep > 280;
        return {
          badge: 'TOLATÁS',
          tone: 'shunt',
          title: 'Következő mozgás: Tolatás (1× FLIRT lekapcsolása → Kerti 1 / 2)',
          detail: alsoStables
            ? 'A felesleges egység lekapcsolása után a maradék szerelvény is félretárolásra kerül.'
            : `A maradék 2× FLIRT a peronon marad a(z) ${depClock}-os indulásig (${destPortalCode}).`,
          returnTimeText: alsoStables
            ? `${recallClock} (${formatDurationShort(secUntilRecall)} múlva)`
            : undefined,
          returnTrackText: alsoStables
            ? `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`
            : undefined,
        };
      }

      if (needsFuelShunt && timeToDep > 220) {
        return {
          badge: 'TOLATÁS',
          tone: 'shunt',
          title: 'Következő mozgás: Tolatás → Üzemanyagkút (tankolás)',
          detail: 'Hosszú forduló miatt tankolás a Kúton (~25 mp), szükség esetén tárolással.',
          returnTimeText:
            secUntilRecall > 0
              ? `${recallClock} (${formatDurationShort(secUntilRecall)} múlva)`
              : 'Hamarosan',
          returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
        };
      }

      if (tr.shouldStableIfIdle && timeToDep > 280) {
        const isG43Even = tr.number.startsWith('G43') && tr.destPortalId === 'P_30KB';
        return {
          badge: isG43Even ? 'KERTI / MARAD' : 'TOLATÁS',
          tone: 'shunt',
          title: isG43Even
            ? 'Következő mozgás: Kerti 1/2-re kiállítható vagy maradhat'
            : `Következő mozgás: Tolatás → ${suggestedSidingLabel}`,
          detail: isG43Even
            ? `Páros óra: a 1× FLIRT kiállítható Kerti 1/2 vágányra, vagy a vágányon maradhat (${depClock}).`
            : 'A hosszú várakozási idő miatt félreállítás mellékvágányra.',
          returnTimeText:
            secUntilRecall > 0
              ? `${recallClock} (${formatDurationShort(secUntilRecall)} múlva)`
              : 'Hamarosan',
          returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
        };
      }

      return {
        badge: 'KIJÁRAT',
        tone: 'exit',
        title: `Következő mozgás: Menetrendi indulás → ${destPortalCode}`,
        detail:
          timeToDep > 0
            ? `Nincs további tolatás — indulás ${depClock}-kor (${formatDurationShort(timeToDep)} múlva).`
            : `Nincs további tolatás — kijárati vágányút állítható (${depClock}).`,
      };
    }

    if (tr.status === 'APPROACHING' || tr.status === 'ENTERING') {
      const totalPlannedWait = tr.schedDepartureSec - tr.schedArrivalSec;
      if (needsFlirtCouple) {
        return {
          badge: 'BEJÁRÁS → CSATOLÁS',
          tone: 'shunt',
          title: 'Beérkezés után: +1× FLIRT rácsatolása Kerti 1/2-ről',
          detail: `Csúcsidő kezdete: fogadd ${returnPlatformLabel}-ra (3× FLIRT hosszigény 232 m), majd csatold fel a tartalékot!`,
        };
      }
      if (needsFlirtSplit) {
        const alsoStables = Boolean(tr.shouldStableIfIdle) && totalPlannedWait > 280;
        return {
          badge: 'BEJÁRÁS → TOLATÁS',
          tone: 'shunt',
          title: 'Beérkezés után: Tolatás (1× FLIRT lekapcsolása → Kerti 1 / 2)',
          detail: alsoStables
            ? 'Lekapcsolás után a fő szerelvény is félretárolásra kerül.'
            : `A felesleges egység lekapcsolása után továbbindulás ${depClock}-kor (${destPortalCode}).`,
          returnTimeText: alsoStables ? `${recallClock}` : undefined,
          returnTrackText: alsoStables ? `${returnPlatformLabel}` : undefined,
        };
      }
      if (needsFuelShunt && totalPlannedWait > 220) {
        return {
          badge: 'BEJÁRÁS → TOLATÁS',
          tone: 'shunt',
          title: 'Beérkezés után: Tolatás → Üzemanyagkút (tankolás)',
          detail: 'Tankolás és mellékvágányi tárolás után visszaállás induláshoz.',
          returnTimeText: `${recallClock}`,
          returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
        };
      }
      if (tr.shouldStableIfIdle && totalPlannedWait > 280) {
        const isG43Even = tr.number.startsWith('G43') && tr.destPortalId === 'P_30KB';
        return {
          badge: isG43Even ? 'KERTI / MARAD' : 'BEJÁRÁS → TOLATÁS',
          tone: 'shunt',
          title: isG43Even
            ? 'Beérkezés után: Kerti 1/2-re kiállítható vagy maradhat'
            : `Beérkezés után: Tolatás → ${suggestedSidingLabel}`,
          detail: isG43Even
            ? 'Páros óra: a szerelvény kiállítható Kerti 1/2 vágányra vagy a peronvágányon maradhat.'
            : 'Hosszú állás miatt mellékvágányra lesz félretárolva.',
          returnTimeText: `${recallClock}`,
          returnTrackText: `${returnPlatformLabel} (ind. ${depClock} → ${destPortalCode})`,
        };
      }
      if (tr.isThrough) {
        const origPortal = PORTALS.find((p) => p.id === tr.originPortalId);
        const entrySigLbl = origPortal?.entrySignalId.replace('SIG_', '') ?? '';
        return {
          badge: 'ÁTHALADÓ',
          tone: 'exit',
          title: `Megállás nélküli áthaladás → ${destPortalCode}`,
          detail: `Állíts egyben áthaladó vágányutat (${entrySigLbl} → ${destPortalCode}), vagy fogadd átmenő tehervágányra (${returnPlatformLabel}).`,
        };
      }
      return {
        badge: 'BEJÁRÁS → KIJÁRAT',
        tone: 'exit',
        title: `Beérkezés után: Közvetlen indulás → ${destPortalCode}`,
        detail: `Nincs tolatási igény — menetrendi indulás ${depClock}-kor.`,
      };
    }

    if (tr.status === 'DEPARTING') {
      return {
        badge: 'KIJÁRÁS',
        tone: 'exit',
        title: `Kijárás folyamatban → ${destPortalCode}`,
        detail: 'A szerelvény elhagyja Székesfehérvár állomást.',
      };
    }

    return null;
  };

  // Resolve signal target when clicking Hívójelzés on a selected signal
  const getCallOnTargetForSignal = (sigId: string): string | null => {
    const sig = SIGNALS.find((s) => s.id === sigId);
    if (!sig || sig.unusedBranchSignal) return null;
    if (sig.kind === 'ENTRY' || (sig.kind === 'BLOCK' && sig.direction === 'WEST')) {
      const waiting =
        trains.find((t) => t.holdingAtSignalId === sigId) ??
        trains
          .filter(
            (t) =>
              t.status === 'APPROACHING' &&
              (sig.kind === 'ENTRY'
                ? PORTALS.find((p) => p.id === t.originPortalId)?.entrySignalId === sigId
                : t.originPortalId === sig.portalId)
          )
          .sort((a, b) => a.approachTimeSec - b.approachTimeSec)[0];
      if (
        waiting?.preferredTrack &&
        !occupiedTrackIds.has(waiting.preferredTrack) &&
        !excludedTrackSet.has(waiting.preferredTrack)
      ) {
        return waiting.preferredTrack;
      }
      const fallback = STATION_TRACKS.find(
        (st) =>
          !st.isSiding &&
          !occupiedTrackIds.has(st.id) &&
          !excludedTrackSet.has(st.id) &&
          (!waiting ||
            ((waiting.category !== 'TEHER' && st.passengerLength
              ? st.passengerLength
              : st.usableLength) >= waiting.lengthMeters))
      );
      return fallback?.id ?? null;
    }
    if (sig.kind === 'BLOCK' && sig.direction === 'EAST') {
      return sig.portalId ?? null;
    }
    if (sig.kind === 'EXIT') {
      const candidateIds =
        sig.groupTrackIds && sig.groupTrackIds.length > 0
          ? sig.groupTrackIds
          : sig.trackId
          ? [sig.trackId]
          : [];
      const tr = trains.find(
        (t) =>
          t.assignedTrackId &&
          candidateIds.includes(t.assignedTrackId) &&
          (t.status === 'AT_STATION' || t.status === 'READY_TO_DEPART')
      );
      return tr?.destPortalId ?? null;
    }
    return null;
  };

  const hasSelection = Boolean(
    selectedTrain ||
      selectedSignal ||
      selectedSwitch ||
      selectedCrossing ||
      selectedTrack
  );

  const availableReserveFlirt = trains.find(
    (t) =>
      Boolean(t.detachedFromTrainId) &&
      t.emuModel === 'FLIRT' &&
      t.status === 'STABLED' &&
      Boolean(t.assignedTrackId) &&
      (t.unitCount ?? 1) === 1
  );

  const activeCoupleTargetTrain = trains.find(
    (t) =>
      Boolean(t.needsFlirtCouple) &&
      !t.coupleDone &&
      (t.status === 'AT_STATION' || t.status === 'READY_TO_DEPART') &&
      Boolean(t.assignedTrackId)
  );

  return (
    <div
      className={`flex flex-col h-full min-h-0 ${
        isDark
          ? 'bg-[#111822] text-slate-100'
          : 'bg-[#F8F7F4] text-slate-900'
      }`}
    >
      {/* Live VÍR Passenger Info Strip */}
      {virAnnouncement && (
        <div
          className={`px-3 py-1 border-b text-[11px] flex items-center gap-2 truncate shrink-0 ${
            isDark
              ? 'bg-sky-950/40 border-slate-800 text-sky-300'
              : 'bg-sky-50 border-stone-300 text-sky-900'
          }`}
          title={virAnnouncement}
        >
          <Radio className="w-3.5 h-3.5 shrink-0" />
          <span className="truncate font-medium">{virAnnouncement}</span>
        </div>
      )}

      {/* Context Action Box (Full scrollable height when inspecting an item, capped cleanly on EBO 2 home) */}
      <div
        className={`p-3 border-b ${
          hasSelection
            ? 'flex-1 min-h-0 overflow-y-auto'
            : 'max-h-[62%] min-h-0 overflow-y-auto shrink-0'
        } ${isDark ? 'border-slate-800' : 'border-stone-300'}`}
      >
        {selectedTrain ? (
          <div className="space-y-2">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <div className="text-sm font-semibold font-mono-tabular truncate">
                  {selectedTrain.number} · {selectedTrain.name}
                </div>
                <div className={`text-[11px] mt-0.5 ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                  Hossz: <span className="font-mono-tabular font-medium">{selectedTrain.lengthMeters} m</span>
                  {' · '}
                  Cél:{' '}
                  <span className="font-mono-tabular font-medium">
                    {PORTALS.find((p) => p.id === selectedTrain.destPortalId)?.code}
                  </span>
                  {' · '}
                  <span className="font-mono-tabular">
                    {selectedTrain.rollingStock === 'FREIGHT'
                      ? `${selectedTrain.locoRear ? 'toló + ' : ''}${selectedTrain.carTypes?.join(', ') ?? 'Eas, Zaes'}`
                      : selectedTrain.rollingStock === 'LOCO_PASSENGER'
                      ? `${selectedTrain.carTypes?.join(', ') ?? 'Apee, Bpee'}`
                      : selectedTrain.emuModel === 'KISS'
                      ? `${selectedTrain.unitCount ?? 1}× KISS`
                      : selectedTrain.emuModel === 'DESIRO'
                      ? `${selectedTrain.unitCount ?? 1}× Desiro`
                      : selectedTrain.emuModel === 'UZSGYI'
                      ? `${selectedTrain.unitCount ?? 1}× Uzsgyi`
                      : `${selectedTrain.unitCount ?? 1}× FLIRT`}
                  </span>
                  {selectedTrain.propulsion === 'DIESEL' && selectedTrain.rollingStock === 'EMU'
                    ? selectedTrain.refueled
                      ? ' · Tankolva'
                      : selectedTrain.needsRefuel
                      ? ' · Tankolás ajánlott'
                      : ''
                    : ''}
                </div>
                {selectedTrain.turnaroundInfo && (
                  <div className={`text-[11px] mt-0.5 ${isDark ? 'text-sky-300' : 'text-sky-700'}`}>
                    Forduló: {selectedTrain.turnaroundInfo}
                  </div>
                )}
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
                title="Vissza az állomási EBO 2 pult nézethez"
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Állomási pult</span>
              </button>
            </div>

            {selectedTrain.notes && (
              <p className={`text-[11px] leading-snug ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                {selectedTrain.notes}
              </p>
            )}

            {/* Next Movement & Siding Return Schedule */}
            {(() => {
              const nextMove = getNextMovementInfo(selectedTrain);
              if (!nextMove) return null;
              const isShuntTone = nextMove.tone === 'shunt';
              const isReserveTone = nextMove.tone === 'reserve';

              return (
                <div
                  className={`rounded border px-2.5 py-2 space-y-1 text-xs ${
                    isShuntTone
                      ? isDark
                        ? 'bg-blue-950/35 border-blue-800/80 text-blue-100'
                        : 'bg-blue-50/90 border-blue-300 text-blue-950'
                      : isReserveTone
                      ? isDark
                        ? 'bg-slate-800/70 border-slate-700 text-slate-200'
                        : 'bg-stone-100 border-stone-300 text-slate-800'
                      : isDark
                      ? 'bg-emerald-950/30 border-emerald-800/70 text-emerald-100'
                      : 'bg-emerald-50/80 border-emerald-300 text-emerald-950'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold">
                      {isShuntTone ? (
                        <Shuffle className="w-3.5 h-3.5 shrink-0 text-blue-400" />
                      ) : (
                        <Clock className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                      )}
                      <span>{nextMove.title}</span>
                    </span>
                    <span
                      className={`px-1.5 py-0.5 text-[10px] font-mono-tabular font-bold rounded shrink-0 ${
                        isShuntTone
                          ? isDark
                            ? 'bg-blue-900/90 text-blue-200'
                            : 'bg-blue-600 text-white'
                          : isReserveTone
                          ? isDark
                            ? 'bg-slate-700 text-slate-200'
                            : 'bg-stone-300 text-slate-800'
                          : isDark
                          ? 'bg-emerald-900/90 text-emerald-200'
                          : 'bg-emerald-700 text-white'
                      }`}
                    >
                      {nextMove.badge}
                    </span>
                  </div>
                  <p
                    className={`text-[11px] leading-snug ${
                      isDark ? 'text-slate-300' : 'text-slate-700'
                    }`}
                  >
                    {nextMove.detail}
                  </p>
                  {(nextMove.returnTimeText || nextMove.returnTrackText) && (
                    <div
                      className={`pt-1 mt-1 border-t grid grid-cols-1 gap-0.5 text-[11px] font-mono-tabular ${
                        isShuntTone
                          ? isDark
                            ? 'border-blue-800/60 text-blue-200'
                            : 'border-blue-200 text-blue-900'
                          : isDark
                          ? 'border-slate-700 text-slate-300'
                          : 'border-stone-300 text-slate-700'
                      }`}
                    >
                      {nextMove.returnTimeText && (
                        <div>
                          <span className="opacity-75">Visszatérés ideje: </span>
                          <span className="font-semibold">{nextMove.returnTimeText}</span>
                        </div>
                      )}
                      {nextMove.returnTrackText && (
                        <div>
                          <span className="opacity-75">Visszatérés helye: </span>
                          <span className="font-semibold">{nextMove.returnTrackText}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {/* Quick Route Actions for APPROACHING Train or Train holding at a WEST BLOCK Signal */}
            {(selectedTrain.status === 'APPROACHING' ||
              (selectedTrain.status === 'ENTERING' && Boolean(selectedTrain.holdingAtSignalId))) && (() => {
              const entryPortal = PORTALS.find((p) => p.id === selectedTrain.originPortalId);
              const destPortal = PORTALS.find((p) => p.id === selectedTrain.destPortalId);
              const entrySigId = selectedTrain.holdingAtSignalId ?? entryPortal?.entrySignalId ?? '';
              const isSigFaulty = faults.signals.includes(entrySigId);
              const prefTrack = selectedTrain.preferredTrack ?? getCandidateTracks(selectedTrain)[0]?.id;
              const canThroughRoute =
                Boolean(selectedTrain.isThrough || selectedTrain.dwellSec === 0) &&
                Boolean(destPortal) &&
                entryPortal?.directionIn === destPortal?.directionOut;

              return (
                <div className="space-y-2 pt-1">
                  {canThroughRoute && destPortal && onQuickRouteThrough && selectedTrain.status === 'APPROACHING' && (
                    <div className="space-y-1">
                      <div className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        Egybefüggő áthaladó vágányút:
                      </div>
                      <button
                        type="button"
                        onClick={() => onQuickRouteThrough(selectedTrain)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                          isDark
                            ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                            : 'bg-emerald-700 border-emerald-600 text-white hover:bg-emerald-800'
                        }`}
                      >
                        <span className="font-mono-tabular">
                          Áthaladás ({entrySigId.replace('SIG_', '')} → {destPortal.code})
                        </span>
                      </button>
                    </div>
                  )}
                  <div className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Bejárati vágányút ({entrySigId.replace('SIG_', '')} jelzőtől):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {getCandidateTracks(selectedTrain)
                      .slice(0, 5)
                      .map((st) => (
                        <button
                          key={st.id}
                          type="button"
                          onClick={() => onQuickRouteEntry(selectedTrain, st.id)}
                          className={`px-2.5 py-1 text-xs font-mono-tabular font-medium rounded border transition-colors ${
                            st.id === selectedTrain.preferredTrack
                              ? isDark
                                ? 'bg-emerald-950/70 border-emerald-600 text-emerald-300 hover:bg-emerald-900'
                                : 'bg-emerald-50 border-emerald-500 text-emerald-800 hover:bg-emerald-100'
                              : isDark
                              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                              : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                          }`}
                        >
                          {st.code}. vág. ({st.usableLength}m)
                        </button>
                      ))}
                  </div>
                  <div className="flex flex-wrap gap-1.5 pt-0.5">
                    {prefTrack && entrySigId && (
                      <button
                        type="button"
                        onClick={() => onStoreRoute(entrySigId, prefTrack, 'TRAIN')}
                        className={`px-2.5 py-1 text-[11px] font-medium rounded border transition-colors ${
                          isDark
                            ? 'bg-sky-950/60 border-sky-700 text-sky-300 hover:bg-sky-900'
                            : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
                        }`}
                      >
                        Vágányút tárolása ({STATION_TRACKS.find((t) => t.id === prefTrack)?.code}. vág.)
                      </button>
                    )}
                    {prefTrack && entrySigId && (
                      <button
                        type="button"
                        onClick={() => onTriggerCallOn(entrySigId, prefTrack)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded border transition-colors ${
                          isSigFaulty
                            ? 'bg-amber-600 border-amber-500 text-white hover:bg-amber-500'
                            : isDark
                            ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                            : 'bg-white border-stone-300 text-amber-800 hover:bg-amber-50'
                        }`}
                      >
                        <ShieldAlert className="w-3 h-3" />
                        <span>Hívójelzés ({entrySigId.replace('SIG_', '')})</span>
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Simultaneous Exit Route Pre-lock while APPROACHING (with entry locked) or ENTERING */}
            {(selectedTrain.status === 'APPROACHING' || selectedTrain.status === 'ENTERING') &&
              !selectedTrain.holdingAtSignalId && (() => {
                const entryPortal = PORTALS.find((p) => p.id === selectedTrain.originPortalId);
                const activeEntry =
                  selectedTrain.status === 'APPROACHING' && entryPortal
                    ? activeRoutes.find(
                        (rt) =>
                          rt.routeKind !== 'SHUNT' &&
                          rt.signalIdToClear === entryPortal.entrySignalId &&
                          Boolean(rt.targetTrackId)
                      )
                    : undefined;
                const targetTrackId =
                  selectedTrain.assignedTrackId ?? activeEntry?.targetTrackId ?? null;
                if (!targetTrackId) return null;
                const targetTrackObj = STATION_TRACKS.find((t) => t.id === targetTrackId);
                const destPortalObj = PORTALS.find((p) => p.id === selectedTrain.destPortalId);
                if (!targetTrackObj || targetTrackObj.isSiding || !destPortalObj) return null;
                const exitSigId =
                  destPortalObj.directionOut === 'WEST'
                    ? targetTrackObj.westSignalId
                    : targetTrackObj.eastSignalId;
                if (!exitSigId) return null;
                const existingExit = activeRoutes.find(
                  (rt) => rt.routeKind !== 'SHUNT' && rt.signalIdToClear === exitSigId
                );

                return (
                  <div className="space-y-1.5 pt-1">
                    <div className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                      Párhuzamos kijárati vágányút ({exitSigId.replace('SIG_', '')} → {destPortalObj.code}):
                    </div>
                    {existingExit ? (
                      <div
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-medium rounded border ${
                          isDark
                            ? 'bg-emerald-950/50 border-emerald-700 text-emerald-300'
                            : 'bg-emerald-50 border-emerald-400 text-emerald-800'
                        }`}
                      >
                        <span>Kijárati út már beállítva ({exitSigId.replace('SIG_', '')} → {destPortalObj.code})</span>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onQuickSignalRoute(exitSigId, selectedTrain.destPortalId)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                          isDark
                            ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                            : 'bg-emerald-700 border-emerald-600 text-white hover:bg-emerald-800'
                        }`}
                      >
                        <span>Kijárat előkészítése ({exitSigId.replace('SIG_', '')})</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                        <span className="font-mono-tabular">{destPortalObj.code}</span>
                      </button>
                    )}
                  </div>
                );
              })()}

            {/* Quick Continue Action for DEPARTING Train holding at an EAST BLOCK Signal */}
            {selectedTrain.status === 'DEPARTING' && selectedTrain.holdingAtSignalId && (
              <div className="space-y-1.5 pt-1">
                <div className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                  Kivezető vonali főjelző ({selectedTrain.holdingAtSignalId.replace('SIG_', '')}):
                </div>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      onQuickSignalRoute(
                        selectedTrain.holdingAtSignalId!,
                        selectedTrain.destPortalId
                      )
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                      isDark
                        ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                        : 'bg-emerald-700 border-emerald-600 text-white hover:bg-emerald-800'
                    }`}
                  >
                    <span>Továbbhaladás</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span className="font-mono-tabular">
                      {PORTALS.find((p) => p.id === selectedTrain.destPortalId)?.code}
                    </span>
                  </button>
                </div>
              </div>
            )}

            {/* Exit & Shunt Actions for Station-Stopped, Stabled, or Shunt-Holding Train */}
            {(selectedTrain.status === 'AT_STATION' ||
              selectedTrain.status === 'READY_TO_DEPART' ||
              selectedTrain.status === 'STABLED' ||
              (selectedTrain.status === 'SHUNTING' &&
                !selectedTrain.activeRouteId &&
                Boolean(selectedTrain.holdingAtSignalId || selectedTrain.currentEdgeId))) && (() => {
              const isStationOrStabled =
                selectedTrain.status === 'AT_STATION' ||
                selectedTrain.status === 'READY_TO_DEPART' ||
                selectedTrain.status === 'STABLED';
              const currentTrackObj = selectedTrain.assignedTrackId
                ? STATION_TRACKS.find((t) => t.id === selectedTrain.assignedTrackId)
                : undefined;
              const canDepartFromHere =
                isStationOrStabled &&
                !selectedTrain.detachedFromTrainId &&
                currentTrackObj &&
                !currentTrackObj.isSiding;

              return (
              <div className="space-y-2 pt-1">
                {canDepartFromHere && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      onQuickRouteExit(selectedTrain, selectedTrain.destPortalId)
                    }
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                      isDark
                        ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                        : 'bg-emerald-700 border-emerald-600 text-white hover:bg-emerald-800'
                    }`}
                  >
                    <span>Kijárat</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                    <span className="font-mono-tabular">
                      {PORTALS.find((p) => p.id === selectedTrain.destPortalId)?.code}
                    </span>
                  </button>
                  {selectedTrain.assignedTrackId && (() => {
                    const st = STATION_TRACKS.find((t) => t.id === selectedTrain.assignedTrackId);
                    const destP = PORTALS.find((p) => p.id === selectedTrain.destPortalId);
                    const exitSig = destP?.directionOut === 'WEST' ? st?.westSignalId : st?.eastSignalId;
                    if (!exitSig) return null;
                    return (
                      <button
                        type="button"
                        onClick={() => onStoreRoute(exitSig, selectedTrain.destPortalId, 'TRAIN')}
                        className={`px-2.5 py-1.5 text-[11px] font-medium rounded border transition-colors ${
                          isDark
                            ? 'bg-sky-950/60 border-sky-700 text-sky-300 hover:bg-sky-900'
                            : 'bg-sky-50 border-sky-300 text-sky-900 hover:bg-sky-100'
                        }`}
                      >
                        Kijárat tárolása
                      </button>
                    );
                  })()}
                </div>
                )}

                {/* Couple +1x FLIRT unit from Kerti 1 / 2 onto peak-start Z30 */}
                {isStationOrStabled &&
                  selectedTrain.needsFlirtCouple &&
                  !selectedTrain.coupleDone &&
                  !selectedTrain.detachedFromTrainId && (
                    <div className="space-y-1 pt-0.5">
                      <div className={`text-[11px] font-medium ${isDark ? 'text-cyan-300' : 'text-cyan-800'}`}>
                        Csúcsidő kezdete — tartalék FLIRT rácsatolása (2 → 3 egység, 232 m):
                      </div>
                      <button
                        type="button"
                        disabled={!availableReserveFlirt}
                        onClick={() => onCoupleFlirtUnit(selectedTrain)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tabular font-semibold rounded border transition-colors whitespace-nowrap shrink-0 ${
                          availableReserveFlirt
                            ? isDark
                              ? 'bg-cyan-950/70 border-cyan-600 text-cyan-200 hover:bg-cyan-900'
                              : 'bg-cyan-50 border-cyan-500 text-cyan-900 hover:bg-cyan-100'
                            : isDark
                            ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed'
                            : 'bg-stone-200 border-stone-300 text-stone-400 cursor-not-allowed'
                        }`}
                      >
                        <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {availableReserveFlirt
                            ? `+1× FLIRT rácsatolása (${
                                STATION_TRACKS.find((t) => t.id === availableReserveFlirt.assignedTrackId)?.code ?? 'Kerti'
                              } → ${currentTrackObj?.code ?? ''}. vág.)`
                            : 'Nincs szabad tartalék FLIRT a Kerti vágányokon'}
                        </span>
                      </button>
                    </div>
                  )}

                {/* When inspecting a stabled 1x FLIRT reserve unit, allow direct coupling onto waiting peak-start Z30 */}
                {isStationOrStabled &&
                  selectedTrain.detachedFromTrainId &&
                  selectedTrain.status === 'STABLED' &&
                  activeCoupleTargetTrain && (
                    <div className="space-y-1 pt-0.5">
                      <button
                        type="button"
                        onClick={() => onCoupleFlirtUnit(activeCoupleTargetTrain, selectedTrain)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-mono-tabular font-semibold rounded border transition-colors whitespace-nowrap shrink-0 ${
                          isDark
                            ? 'bg-cyan-950/70 border-cyan-600 text-cyan-200 hover:bg-cyan-900'
                            : 'bg-cyan-50 border-cyan-500 text-cyan-900 hover:bg-cyan-100'
                        }`}
                      >
                        <PlusCircle className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          Rácsatolás → {activeCoupleTargetTrain.number} (
                          {STATION_TRACKS.find((t) => t.id === activeCoupleTargetTrain.assignedTrackId)?.code}. vág.)
                        </span>
                      </button>
                    </div>
                  )}

                {/* Split Surplus FLIRT unit to Kerti 1 / 2 */}
                {isStationOrStabled &&
                  selectedTrain.emuModel === 'FLIRT' &&
                  (selectedTrain.unitCount ?? 1) >= 2 &&
                  (selectedTrain.surplusFlirtUnits ?? 0) > 0 &&
                  !selectedTrain.splitDone && (
                    <div className="space-y-1 pt-0.5">
                      <div className={`text-[11px] font-medium ${isDark ? 'text-amber-300' : 'text-amber-800'}`}>
                        Felesleges FLIRT egység lekapcsolása ({selectedTrain.unitCount} → {(selectedTrain.unitCount ?? 2) - 1} egység):
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {(['TK1', 'TK2'] as const).map((kid) => {
                          const canFit = canFitOnKerti(kid, 'FLIRT', 'EMU', 1);
                          return (
                            <button
                              key={kid}
                              type="button"
                              disabled={!canFit}
                              onClick={() => onSplitFlirtUnit(selectedTrain, kid)}
                              className={`px-2.5 py-1 text-[11px] font-mono-tabular font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                                canFit
                                  ? isDark
                                    ? 'bg-amber-950/60 border-amber-700 text-amber-200 hover:bg-amber-900'
                                    : 'bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100'
                                  : isDark
                                  ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed'
                                  : 'bg-stone-200 border-stone-300 text-stone-400 cursor-not-allowed'
                              }`}
                            >
                              1× FLIRT lekapcsolása → {kid === 'TK1' ? 'Kerti 1' : 'Kerti 2'}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                {/* Quick Shunt to another track */}
                <div className="space-y-1">
                  <div className={`text-[11px] flex items-center gap-1 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    <Shuffle className="w-3 h-3" />
                    <span>Átállítás tolatási vágányúttal:</span>
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {getShuntTargetTracks(selectedTrain).map((st) => (
                      <button
                        key={st.id}
                        type="button"
                        onClick={() => onQuickShuntTrain(selectedTrain, st.id)}
                        className={`px-2 py-0.5 text-[11px] font-mono-tabular rounded border transition-colors whitespace-nowrap shrink-0 ${
                          st.isFuelDepot
                            ? isDark
                              ? 'bg-amber-950/70 border-amber-700 text-amber-200 hover:bg-amber-900'
                              : 'bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100'
                            : st.isSiding
                            ? isDark
                              ? 'bg-slate-800 border-slate-600 text-sky-300 hover:bg-slate-700'
                              : 'bg-stone-100 border-stone-300 text-sky-900 hover:bg-stone-200'
                            : isDark
                            ? 'bg-blue-950/60 border-blue-800 text-blue-300 hover:bg-blue-900'
                            : 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                        }`}
                      >
                        → {st.code}{st.isSiding ? '' : '. vág.'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              );
            })()}
          </div>
        ) : selectedSignal ? (() => {
          const activeRouteForSelectedSignal = activeRoutes.find(
            (rt) =>
              rt.signalIdToClear === selectedSignal.id ||
              (selectedSignal.kind === 'EXIT' &&
                rt.direction === selectedSignal.direction &&
                rt.nodeIds.includes(selectedSignal.nodeId) &&
                rt.nodeIds[rt.nodeIds.length - 1] !== selectedSignal.nodeId &&
                !rt.targetTrackId)
          );
          const blockPortal = selectedSignal.portalId
            ? PORTALS.find((p) => p.id === selectedSignal.portalId)
            : undefined;
          const downstreamBlockSignals =
            selectedSignal.kind === 'BLOCK' &&
            !selectedSignal.unusedBranchSignal &&
            selectedSignal.portalId
              ? SIGNALS.filter(
                  (s) =>
                    s.kind === 'BLOCK' &&
                    !s.unusedBranchSignal &&
                    s.portalId === selectedSignal.portalId &&
                    s.direction === selectedSignal.direction &&
                    (selectedSignal.direction === 'EAST'
                      ? s.x > selectedSignal.x
                      : s.x < selectedSignal.x)
                )
              : [];
          const blockWaitingTrain =
            selectedSignal.kind === 'BLOCK' && selectedSignal.direction === 'WEST'
              ? trains.find((t) => t.holdingAtSignalId === selectedSignal.id) ??
                trains
                  .filter(
                    (t) =>
                      (t.status === 'APPROACHING' || t.status === 'ENTERING') &&
                      t.originPortalId === selectedSignal.portalId
                  )
                  .sort((a, b) => a.approachTimeSec - b.approachTimeSec)[0]
              : undefined;

          return (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <span className="text-sm font-semibold font-mono-tabular truncate">
                  {selectedSignal.label} jelző (
                  {selectedSignal.kind === 'ENTRY'
                    ? 'Bejárati'
                    : selectedSignal.isMastShuntSignal
                    ? 'Biztosított árbócos tolatásjelző'
                    : selectedSignal.kind === 'SHUNT'
                    ? selectedSignal.governedEdgeId
                      ? `Törpe tolatásjelző${selectedSignal.switchId ? ` · ${selectedSignal.switchId}. sz. váltó` : ''}`
                      : 'Tolató'
                    : selectedSignal.kind === 'BLOCK'
                    ? selectedSignal.direction === 'WEST'
                      ? 'Bevezető főjelző'
                      : 'Kivezető főjelző'
                    : 'Kijárati'}
                  )
                </span>
                {faults.signals.includes(selectedSignal.id) && (
                  <span className="text-[11px] font-semibold text-amber-500 shrink-0">Jelzőzavar</span>
                )}
                {exclusions.signals.includes(selectedSignal.id) && (
                  <span className="text-[11px] font-semibold text-purple-400 shrink-0">Kizárva</span>
                )}
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Állomási pult</span>
              </button>
            </div>
            <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
              {selectedSignal.kind === 'ENTRY'
                ? 'Bejárati vágányút: válassz állomási fővágányt (01–15), vagy áthaladó vágányúthoz közvetlenül egy kimeneti vonalat (pl. 20-V, 5-V, 30-V-jobb)! Tolatás módban (F.1. egyesített főjelző) az alsó fehér fény engedélyezi a tolatást.'
                : selectedSignal.isMastShuntSignal
                ? '6-K csonka felől a fővágányok felé mutató biztosított árbócos tolatásjelző (F.1.: kék = Tilos a tolatás, fehér = Szabad a tolatás). Válassz célvágányt vagy tolatásjelzőt!'
                : selectedSignal.kind === 'SHUNT'
                ? selectedSignal.governedEdgeId
                  ? 'Fővágányi váltókörzeti törpe tolatásjelző (F.1.: kék = Tilos a tolatás, fehér = Szabad a tolatás; vonatvágányútban kék marad). Kattints egy szabad célvágányra vagy tolatásjelzőre!'
                  : 'Kattints egy szabad állomási vagy mellékvágányra a tolatási vágányút beállításához!'
                : selectedSignal.kind === 'BLOCK'
                ? selectedSignal.direction === 'WEST'
                  ? `${selectedSignal.lineLabel ? `${selectedSignal.lineLabel} · ` : ''}Bevezető vonali főjelző: válassz állomási fővágányt (01–15) vagy közelebbi főjelzőt! A céljelző mindig vörös marad.`
                  : `${selectedSignal.lineLabel ? `${selectedSignal.lineLabel} · ` : ''}Kivezető vonali főjelző: válassz külső célvonalat vagy következő térközjelzőt! A céljelző mindig vörös marad.`
                : `${selectedSignal.lineLabel ? `${selectedSignal.lineLabel}. ` : ''}F.1. egyesített főjelző: válassz célvonalat vagy kivezető főjelzőt (Tolatás módban célvágányt vagy tolatásjelzőt)! A céljelző mindig vörös marad.`}
            </p>
            {(faults.signals.includes(selectedSignal.id) ||
              exclusions.signals.includes(selectedSignal.id)) && (
              <div
                className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-[11px] ${
                  isDark
                    ? 'bg-amber-950/35 border-amber-800/80 text-amber-200'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <F1SignIcon kind="INVALID_SIGNAL" className="w-5 h-5 shrink-0" />
                <span>
                  F.1. Érvénytelen / használhatatlan főjelző (sárga-fekete kereszt): javítsd a pultról vagy adj Hívójelzést!
                </span>
              </div>
            )}

            {/* Quick Through-Route targets for ENTRY signals */}
            {selectedSignal.kind === 'ENTRY' && routeMode === 'TRAIN' && (() => {
              const outboundPortals = PORTALS.filter(
                (p) => p.directionOut === selectedSignal.direction
              );
              const waitingThrough = trains
                .filter(
                  (t) =>
                    t.status === 'APPROACHING' &&
                    PORTALS.find((p) => p.id === t.originPortalId)?.entrySignalId ===
                      selectedSignal.id &&
                    Boolean(t.isThrough || t.dwellSec === 0)
                )
                .sort((a, b) => a.approachTimeSec - b.approachTimeSec)[0];
              if (outboundPortals.length === 0) return null;
              return (
                <div className="space-y-1.5">
                  <div className={`text-[11px] font-medium ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    Áthaladó vágányút közvetlenül ({selectedSignal.label} → kimeneti vonal):
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {outboundPortals.map((p) => {
                      const isMatch = waitingThrough?.destPortalId === p.id;
                      return (
                        <button
                          key={p.id}
                          type="button"
                          onClick={() => onQuickSignalRoute(selectedSignal.id, p.id)}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono-tabular font-medium rounded border transition-colors ${
                            isMatch
                              ? isDark
                                ? 'bg-emerald-950/70 border-emerald-600 text-emerald-300 hover:bg-emerald-900'
                                : 'bg-emerald-50 border-emerald-500 text-emerald-800 hover:bg-emerald-100'
                              : isDark
                              ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                              : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                          }`}
                        >
                          <ArrowRight className="w-3 h-3" />
                          <span>{p.code}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })()}

            {/* Quick BLOCK signal routing actions */}
            {selectedSignal.kind === 'BLOCK' && !selectedSignal.unusedBranchSignal && (
              <div className="space-y-1.5">
                {selectedSignal.direction === 'EAST' && blockPortal && (
                  <div className="flex flex-wrap gap-1.5">
                    {downstreamBlockSignals.map((ds) => (
                      <button
                        key={ds.id}
                        type="button"
                        onClick={() => onQuickSignalRoute(selectedSignal.id, ds.id)}
                        className={`px-2.5 py-1 text-xs font-mono-tabular font-medium rounded border transition-colors ${
                          isDark
                            ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                            : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                        }`}
                      >
                        → {ds.label} jelzőig
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => onQuickSignalRoute(selectedSignal.id, blockPortal.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-mono-tabular font-medium rounded border transition-colors ${
                        isDark
                          ? 'bg-emerald-950/70 border-emerald-600 text-emerald-300 hover:bg-emerald-900'
                          : 'bg-emerald-50 border-emerald-500 text-emerald-800 hover:bg-emerald-100'
                      }`}
                    >
                      <span>Tovább</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                      <span>{blockPortal.code}</span>
                    </button>
                  </div>
                )}
                {selectedSignal.direction === 'WEST' && (
                  <div className="flex flex-wrap gap-1.5">
                    {downstreamBlockSignals.map((ds) => (
                      <button
                        key={ds.id}
                        type="button"
                        onClick={() => onQuickSignalRoute(selectedSignal.id, ds.id)}
                        className={`px-2.5 py-1 text-xs font-mono-tabular font-medium rounded border transition-colors ${
                          isDark
                            ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                            : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                        }`}
                      >
                        → {ds.label} jelzőig
                      </button>
                    ))}
                    {blockWaitingTrain &&
                      getCandidateTracks(blockWaitingTrain)
                        .slice(0, 4)
                        .map((st) => (
                          <button
                            key={st.id}
                            type="button"
                            onClick={() => onQuickSignalRoute(selectedSignal.id, st.id)}
                            className={`px-2.5 py-1 text-xs font-mono-tabular font-medium rounded border transition-colors ${
                              st.id === blockWaitingTrain.preferredTrack
                                ? isDark
                                  ? 'bg-emerald-950/70 border-emerald-600 text-emerald-300 hover:bg-emerald-900'
                                  : 'bg-emerald-50 border-emerald-500 text-emerald-800 hover:bg-emerald-100'
                                : isDark
                                ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                                : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                            }`}
                          >
                            {st.code}. vág. ({blockWaitingTrain.number})
                          </button>
                        ))}
                  </div>
                )}
              </div>
            )}

            <div className="flex flex-wrap gap-1.5">
              {activeRouteForSelectedSignal && (
                <button
                  type="button"
                  onClick={() => onCancelRoute(activeRouteForSelectedSignal.id)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded border transition-colors ${
                    activeRouteForSelectedSignal.emergencyReleaseEndsAt !== undefined
                      ? 'bg-amber-600 border-amber-500 text-white'
                      : 'bg-red-700 border-red-500 text-white hover:bg-red-600'
                  }`}
                >
                  <XCircle className="w-3.5 h-3.5" />
                  <span>
                    {activeRouteForSelectedSignal.emergencyReleaseEndsAt !== undefined
                      ? 'Kényszeroldás folyamatban'
                      : 'Vágányút törlése'}
                  </span>
                </button>
              )}
              {(() => {
                const callOnTarget = getCallOnTargetForSignal(selectedSignal.id);
                if (!callOnTarget) return null;
                return (
                  <button
                    type="button"
                    onClick={() => onTriggerCallOn(selectedSignal.id, callOnTarget)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                      isDark
                        ? 'bg-amber-950/70 border-amber-700 text-amber-300 hover:bg-amber-900'
                        : 'bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100'
                    }`}
                  >
                    <ShieldAlert className="w-3.5 h-3.5" />
                    <span>Hívójelzés adása</span>
                  </button>
                );
              })()}
              {faults.signals.includes(selectedSignal.id) && (
                <button
                  type="button"
                  onClick={() => onAcknowledgeSignalFault(selectedSignal.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded bg-amber-600 text-white hover:bg-amber-500"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Jelzőzavar javítása</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => onToggleSignalExclusion(selectedSignal.id)}
                className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded border transition-colors ${
                  exclusions.signals.includes(selectedSignal.id)
                    ? 'bg-purple-700 border-purple-500 text-white hover:bg-purple-600'
                    : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
              >
                <Ban className="w-3.5 h-3.5" />
                <span>
                  {exclusions.signals.includes(selectedSignal.id)
                    ? 'Jelzőkizárás feloldása'
                    : 'Jelzőkizárás'}
                </span>
              </button>
            </div>
          </div>
          );
        })() : selectedSwitch ? (() => {
          const switchIncident = faults.incidents.find(
            (i) => i.targetType === 'SWITCH' && i.targetId === selectedSwitch.id
          );
          const isDamaged = Boolean(switchIncident && switchIncident.phase !== 'REPAIRED');
          const isSwitchExcluded = exclusions.switches.includes(selectedSwitch.id);
          const isDerailer = Boolean(selectedSwitch.isDerailer);
          const derailerOpen = (switchPositions[selectedSwitch.id] ?? 'N') === 'R';
          const derailerNeedsShuntMode = isDerailer && routeMode !== 'SHUNT';

          return (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <span className="text-sm font-semibold font-mono-tabular">
                    {isDerailer
                      ? `${selectedSwitch.label} kisiklasztó saru`
                      : `${selectedSwitch.label}. számú váltó`}
                  </span>
                  <span className={`ml-2 text-xs font-mono-tabular ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {isDerailer
                      ? derailerOpen
                        ? 'Lehajtva (Átjárható)'
                        : 'Vágányra téve (Védőállás)'
                      : (switchPositions[selectedSwitch.id] ?? 'N') === 'N'
                      ? 'Egyenes (+)'
                      : 'Kitérő (-)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClearSelection}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                      : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                  }`}
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Állomási pult</span>
                </button>
              </div>

              {isDerailer && (
                <p className={`text-xs ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                  A 6-K csonka és a 4-es váltó oldalvédelmére szolgáló kisiklasztó saru. Kizárólag{' '}
                  <span className="font-semibold">Tolatás módban</span> kapcsolható — felrakott (védő) állásban a 6-K csonkára vagy a V6K jelzőről nem állítható tolatási vágányút.
                </p>
              )}

              {switchIncident && (
                <div
                  className={`flex items-start gap-2 rounded border px-2.5 py-2 text-[11px] ${
                    switchIncident.phase === 'REPAIRED'
                      ? isDark
                        ? 'bg-emerald-950/40 border-emerald-700 text-emerald-200'
                        : 'bg-emerald-50 border-emerald-400 text-emerald-900'
                      : isDark
                      ? 'bg-amber-950/40 border-amber-700 text-amber-200'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                  }`}
                >
                  <F1SignIcon kind="STOP_DISC" className="w-5 h-5 shrink-0 mt-0.5" />
                  <div className="space-y-1 flex-1 min-w-0">
                    <div className="font-semibold">
                      {getIncidentTitle(switchIncident)} · {switchIncident.f1SignalCode}
                    </div>
                    <div className="opacity-85">
                      {switchIncident.phase === 'REPORTED'
                        ? 'Hívd a biztber szakszolgálatot és zárd ki a váltót!'
                        : switchIncident.phase === 'CREW_DISPATCHED'
                        ? `Biztber szakszolgálat úton (${Math.ceil(switchIncident.etaRemainingSec)} mp).`
                        : switchIncident.phase === 'WAITING_EXCLUSION'
                        ? 'Szakszolgálat a helyszínen — zárd ki a váltót a javításhoz!'
                        : switchIncident.phase === 'REPAIRING'
                        ? `Javítás folyamatban (${Math.ceil(switchIncident.repairRemainingSec)} mp)...`
                        : 'Javítás kész — oldd fel a váltókizárást!'}
                    </div>
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2">
                {switchIncident?.phase === 'REPORTED' && (
                  <button
                    type="button"
                    onClick={() => onDispatchCrew(switchIncident.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded bg-amber-600 text-white hover:bg-amber-500"
                  >
                    <Wrench className="w-3.5 h-3.5" />
                    <span>Biztber szakszolgálat hívása</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={isSwitchLocked || isSwitchExcluded || isDamaged || derailerNeedsShuntMode}
                  onClick={() => onToggleSwitch(selectedSwitch.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                    isSwitchLocked || isSwitchExcluded || isDamaged || derailerNeedsShuntMode
                      ? isDark
                        ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed'
                        : 'bg-stone-200 border-stone-300 text-stone-400 cursor-not-allowed'
                      : isDerailer
                      ? isDark
                        ? 'bg-blue-950/70 border-blue-700 text-blue-200 hover:bg-blue-900'
                        : 'bg-blue-50 border-blue-400 text-blue-900 hover:bg-blue-100'
                      : isDark
                      ? 'bg-slate-800 border-slate-600 text-slate-100 hover:bg-slate-700'
                      : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                  }`}
                >
                  <GitCommitHorizontal className="w-3.5 h-3.5" />
                  <span>
                    {isDamaged
                      ? 'Sérült (nem állítható)'
                      : isSwitchExcluded
                      ? 'Kizárva'
                      : isSwitchLocked
                      ? 'Vágányútban lezárva'
                      : derailerNeedsShuntMode
                      ? 'Csak Tolatás módban kapcsolható'
                      : isDerailer
                      ? derailerOpen
                        ? 'Kisiklasztó saru felrakása'
                        : 'Kisiklasztó saru lehajtása'
                      : 'Váltó átállítása'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={isSwitchLocked || switchIncident?.phase === 'REPAIRING'}
                  onClick={() => onToggleSwitchExclusion(selectedSwitch.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                    switchIncident?.phase === 'REPAIRING'
                      ? isDark
                        ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed'
                        : 'bg-stone-200 border-stone-300 text-stone-400 cursor-not-allowed'
                      : switchIncident?.phase === 'REPAIRED' && isSwitchExcluded
                      ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                      : isSwitchExcluded
                      ? 'bg-purple-700 border-purple-500 text-white hover:bg-purple-600'
                      : isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                      : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                  }`}
                >
                  <Ban className="w-3.5 h-3.5" />
                  <span>
                    {switchIncident?.phase === 'REPAIRING'
                      ? `Javítás alatt (${Math.ceil(switchIncident.repairRemainingSec)}s)`
                      : switchIncident?.phase === 'REPAIRED' && isSwitchExcluded
                      ? 'Váltó megnyitása (+60p)'
                      : isSwitchExcluded
                      ? 'Kizárás feloldása'
                      : isDerailer
                      ? 'Saru kizárása'
                      : 'Váltókizárás'}
                  </span>
                </button>
              </div>
            </div>
          );
        })() : selectedCrossing ? (() => {
          const lcState = crossings[selectedCrossing.id];
          const isAutoClosed = activeRoutes.some((rt) =>
            rt.crossingIds?.includes(selectedCrossing.id)
          );
          const isManual = lcState?.manualClosed ?? false;
          const isFaulty = lcState?.faulty ?? false;

          return (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-sm font-semibold font-mono-tabular truncate">
                    {selectedCrossing.code} Sorompó
                  </span>
                  <span
                    className={`text-xs font-semibold shrink-0 ${
                      isFaulty
                        ? 'text-amber-500'
                        : isAutoClosed || isManual
                        ? 'text-emerald-500'
                        : isDark
                        ? 'text-slate-400'
                        : 'text-slate-600'
                    }`}
                  >
                    {isFaulty
                      ? 'Sorompózavar'
                      : isAutoClosed
                      ? 'Lezárva'
                      : isManual
                      ? 'Kézzel lezárva'
                      : 'Nyitva'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={onClearSelection}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                      : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                  }`}
                >
                  <ArrowLeft className="w-3 h-3" />
                  <span>Állomási pult</span>
                </button>
              </div>
              <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {selectedCrossing.name}
              </div>
              {isFaulty && (
                <div
                  className={`flex items-center gap-2 rounded border px-2.5 py-1.5 text-[11px] ${
                    isDark
                      ? 'bg-amber-950/35 border-amber-800/80 text-amber-200'
                      : 'bg-amber-50 border-amber-300 text-amber-950'
                  }`}
                >
                  <F1SignIcon kind="CROSSING_COVER" className="w-5 h-5 shrink-0" />
                  <span>
                    F.1. Útátjáró fedezése (Fedező / Állj! tábla): nyugtázd a zavart és zárd le kézzel a sorompót!
                  </span>
                </div>
              )}
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => onToggleCrossingManual(selectedCrossing.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded border transition-colors ${
                    isManual
                      ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500'
                      : isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                      : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                  }`}
                >
                  {isManual ? 'Kézi zárás feloldása' : 'Sorompó kézi zárása'}
                </button>
                {isFaulty && (
                  <button
                    type="button"
                    onClick={() => onAcknowledgeCrossingFault(selectedCrossing.id)}
                    className="px-3 py-1.5 text-xs font-medium rounded bg-amber-600 text-white hover:bg-amber-500"
                  >
                    Sorompózavar nyugtázása
                  </button>
                )}
              </div>
            </div>
          );
        })() : selectedTrack ? (() => {
          const trackIncident = faults.incidents.find(
            (i) => i.targetType === 'TRACK' && i.targetId === selectedTrack.id
          );
          const isTrackExcluded = exclusions.tracks.includes(selectedTrack.id);

          return (
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <div className="text-sm font-semibold font-mono-tabular truncate">
                  {selectedTrack.name} · {selectedTrack.usableLength} m
                </div>
                {isTrackExcluded && (
                  <span className="text-xs font-semibold text-purple-400 shrink-0">Kizárva</span>
                )}
              </div>
              <button
                type="button"
                onClick={onClearSelection}
                className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
              >
                <ArrowLeft className="w-3 h-3" />
                <span>Állomási pult</span>
              </button>
            </div>
            <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {selectedTrack.isSiding
                ? 'Mellékvágány / tárolóvágány (csak tolatás)'
                : selectedTrack.id === 'T01'
                ? '1. vágányi peron (állomásépület mellett)'
                : selectedTrack.id === 'T02' || selectedTrack.id === 'T03'
                ? 'Peronos személyvágány (2–3. közös peron)'
                : selectedTrack.id === 'T04' || selectedTrack.id === 'T05'
                ? 'Peronos személyvágány (4–5. közös peron)'
                : selectedTrack.id === 'T07' || selectedTrack.id === 'T08'
                ? 'Peronos személyvágány (7–8. közös peron)'
                : selectedTrack.id === 'T06'
                ? 'Peronos személyvágány (6–9. közös peron, K6–V6 között)'
                : selectedTrack.id === 'T09'
                ? 'Peronos személyvágány (6–9. közös peron, K9–V9 között)'
                : selectedTrack.hasPlatform
                ? 'Peronos személyvágány'
                : 'Teher- és előző vágány'}
            </div>

            {trackIncident && (
              <div
                className={`flex items-start gap-2 rounded border px-2.5 py-2 text-[11px] ${
                  trackIncident.phase === 'REPAIRED'
                    ? isDark
                      ? 'bg-emerald-950/40 border-emerald-700 text-emerald-200'
                      : 'bg-emerald-50 border-emerald-400 text-emerald-900'
                    : isDark
                    ? 'bg-amber-950/40 border-amber-700 text-amber-200'
                    : 'bg-amber-50 border-amber-300 text-amber-950'
                }`}
              >
                <F1SignIcon
                  kind={getIncidentIconKind(trackIncident)}
                  className="w-5 h-5 shrink-0 mt-0.5"
                />
                <div className="space-y-0.5 flex-1 min-w-0">
                  <div className="font-semibold">
                    {getIncidentTitle(trackIncident)} · {trackIncident.f1SignalCode}
                  </div>
                  <div className="opacity-85">
                    {trackIncident.phase === 'REPORTED'
                      ? `Hívd a(z) ${getCrewServiceLabel(trackIncident.crewType).toLowerCase()}ot, kezeld a vonatot, majd zárd ki a vágányt!`
                      : trackIncident.phase === 'CREW_DISPATCHED'
                      ? `${getCrewServiceLabel(trackIncident.crewType)} úton (${Math.ceil(trackIncident.etaRemainingSec)} mp).`
                      : trackIncident.phase === 'WAITING_EXCLUSION'
                      ? 'A szakszolgálat megérkezett — zárd ki a vágányt (Vágánykizárás) a munkához!'
                      : trackIncident.phase === 'REPAIRING'
                      ? `Javítás folyamatban (${Math.ceil(trackIncident.repairRemainingSec)} mp)...`
                      : 'Javítás kész — nyisd meg újra a vágányt!'}
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
              {trackIncident?.phase === 'REPORTED' && (
                <button
                  type="button"
                  onClick={() => onDispatchCrew(trackIncident.id)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-amber-600 text-white hover:bg-amber-500"
                >
                  <Wrench className="w-3.5 h-3.5" />
                  <span>{getCrewServiceLabel(trackIncident.crewType)} hívása</span>
                </button>
              )}
              {selectedTrack.isSiding ? (
                <>
                  {selectedTrack.westSignalId && (
                    <button
                      type="button"
                      onClick={() => onStartShuntFromTrack(selectedTrack.id, 'WEST')}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-mono-tabular rounded border ${
                        isDark
                          ? 'bg-blue-950/60 border-blue-800 text-blue-300 hover:bg-blue-900'
                          : 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                      }`}
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>Tolatás balra ({selectedTrack.westSignalId.replace('SIG_', '')})</span>
                    </button>
                  )}
                  {selectedTrack.eastSignalId && (
                    <button
                      type="button"
                      onClick={() => onStartShuntFromTrack(selectedTrack.id, 'EAST')}
                      className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-mono-tabular rounded border ${
                        isDark
                          ? 'bg-blue-950/60 border-blue-800 text-blue-300 hover:bg-blue-900'
                          : 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                      }`}
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>Tolatás jobbra ({selectedTrack.eastSignalId.replace('SIG_', '')})</span>
                    </button>
                  )}
                </>
              ) : (
                <>
                  {selectedTrack.westSignalId && (
                    <button
                      type="button"
                      onClick={() => onSelectStartSignal(selectedTrack.westSignalId!)}
                      className={`px-2 py-1 text-xs font-mono-tabular rounded border ${
                        isDark
                          ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                          : 'bg-white border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      Kijárat balra ({selectedTrack.westSignalId.replace('SIG_', '')})
                    </button>
                  )}
                  {selectedTrack.eastSignalId && (
                    <button
                      type="button"
                      onClick={() => onSelectStartSignal(selectedTrack.eastSignalId!)}
                      className={`px-2 py-1 text-xs font-mono-tabular rounded border ${
                        isDark
                          ? 'bg-slate-800 border-slate-700 hover:bg-slate-700'
                          : 'bg-white border-stone-300 hover:bg-stone-100'
                      }`}
                    >
                      Kijárat jobbra ({selectedTrack.eastSignalId.replace('SIG_', '')})
                    </button>
                  )}
                  {(selectedTrack.westSignalId || selectedTrack.eastSignalId) && (
                    <button
                      type="button"
                      onClick={() =>
                        onStartShuntFromTrack(
                          selectedTrack.id,
                          selectedTrack.westSignalId ? 'WEST' : 'EAST'
                        )
                      }
                      className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded border ${
                        isDark
                          ? 'bg-blue-950/60 border-blue-800 text-blue-300 hover:bg-blue-900'
                          : 'bg-blue-50 border-blue-300 text-blue-900 hover:bg-blue-100'
                      }`}
                    >
                      <Shuffle className="w-3 h-3" />
                      <span>Tolatás</span>
                    </button>
                  )}
                </>
              )}
              <button
                type="button"
                disabled={trackIncident?.phase === 'REPAIRING'}
                onClick={() => onToggleTrackExclusion(selectedTrack.id)}
                className={`inline-flex items-center gap-1 px-2 py-1 text-xs rounded border ${
                  trackIncident?.phase === 'REPAIRING'
                    ? isDark
                      ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed'
                      : 'bg-stone-200 border-stone-300 text-stone-400 cursor-not-allowed'
                    : trackIncident?.phase === 'REPAIRED' && isTrackExcluded
                    ? 'bg-emerald-600 border-emerald-500 text-white hover:bg-emerald-500 font-semibold'
                    : isTrackExcluded
                    ? 'bg-purple-700 border-purple-500 text-white hover:bg-purple-600'
                    : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
              >
                <Ban className="w-3 h-3" />
                <span>
                  {trackIncident?.phase === 'REPAIRING'
                    ? `Javítás (${Math.ceil(trackIncident.repairRemainingSec)}s)`
                    : trackIncident?.phase === 'REPAIRED' && isTrackExcluded
                    ? 'Vágány megnyitása (+60p)'
                    : isTrackExcluded
                    ? 'Kizárás feloldása'
                    : 'Vágánykizárás'}
                </span>
              </button>
              {faults.axleCounterEdges.includes(selectedTrack.edgeId) && (
                <button
                  type="button"
                  onClick={() => onResetAxleCounterFault(selectedTrack.edgeId)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-semibold rounded bg-amber-600 text-white hover:bg-amber-500"
                >
                  <ShieldAlert className="w-3.5 h-3.5" />
                  <span>Tengelyszámláló alaphelyzet</span>
                </button>
              )}
            </div>
          </div>
          );
        })() : (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold">EBO 2 Kezelőpult</div>
              <div className="text-[11px] font-mono-tabular text-slate-400">
                {totalExclusions > 0 || totalFaults > 0
                  ? `${totalExclusions} kizárás · ${totalFaults} zavar`
                  : 'Üzemkész'}
              </div>
            </div>

            {fsztState && fsztState.length > 0 && (() => {
              const clockHour = Math.floor(
                ((((shiftStartSec + simElapsedSec) % 86400) + 86400) % 86400) /
                  3600
              );
              const isNightDispatch = clockHour < 6 || clockHour >= 19;
              return (
              <div
                className={`rounded border divide-y text-[11px] ${
                  isDark
                    ? 'bg-slate-900/70 border-slate-800 divide-slate-800/80'
                    : 'bg-white border-stone-300 divide-stone-200'
                }`}
              >
                <div
                  className={`px-2.5 py-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wide ${
                    isDark ? 'text-slate-400' : 'text-slate-500'
                  }`}
                >
                  <span>Külsős FSZT szolgálat (3 fő)</span>
                  <span className="normal-case font-normal">
                    {isNightDispatch
                      ? 'Éjszaka · zöld kézilámpa'
                      : 'Nappal · menesztőtárcsa'}
                  </span>
                </div>
                {fsztState.map((unit) => {
                  const statusLabel =
                    unit.phase === 'DISPATCHING'
                      ? `Meneszt (${unit.targetTrackCode}. vg.)`
                      : unit.phase === 'OBSERVING_DEPARTURE'
                      ? `Távozást figyel (${unit.targetTrackCode}. vg.)`
                      : unit.phase === 'WAITING_AT_TRAIN'
                      ? `Kint a vonatnál (${unit.targetTrackCode}. vg.)`
                      : unit.phase === 'WALKING_TO_TRAIN'
                      ? `Úton → ${unit.targetTrackCode}. vg.`
                      : unit.phase === 'RETURNING'
                      ? 'Visszatér a forgalmi irodához'
                      : 'Forgalmi iroda (készenlét)';
                  const toneClass =
                    unit.phase === 'DISPATCHING'
                      ? isDark
                        ? 'text-emerald-300 font-semibold'
                        : 'text-emerald-700 font-semibold'
                      : unit.phase === 'OBSERVING_DEPARTURE' ||
                        unit.phase === 'WAITING_AT_TRAIN' ||
                        unit.phase === 'WALKING_TO_TRAIN'
                      ? isDark
                        ? 'text-sky-300 font-medium'
                        : 'text-sky-700 font-medium'
                      : isDark
                      ? 'text-slate-400'
                      : 'text-slate-600';

                  return (
                    <div
                      key={unit.id}
                      className="px-2.5 py-1 flex items-center justify-between gap-2"
                    >
                      <span
                        className={`font-mono-tabular font-semibold shrink-0 ${
                          isDark ? 'text-slate-200' : 'text-slate-800'
                        }`}
                      >
                        {unit.label}
                      </span>
                      <span className={`font-mono-tabular truncate ${toneClass}`}>
                        {statusLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
              );
            })()}

            {(() => {
              const absHour = Math.floor(
                ((((shiftStartSec + simElapsedSec) % 86400) + 86400) % 86400) /
                  3600
              );
              const isPeak =
                (absHour >= 6 && absHour <= 8) ||
                (absHour >= 14 && absHour <= 18);
              const isDay = absHour >= 9 && absHour <= 13;
              const isEvening =
                absHour === 5 || (absHour >= 19 && absHour <= 21);
              const paxLabel = isPeak
                ? 'Csúcsidő (sűrű forgalom)'
                : isDay
                ? 'Napközben (élénk ütem)'
                : isEvening
                ? 'Esti / hajnali (mérsékelt)'
                : 'Éjszakai (gyér)';
              const paxCount = passengerState?.length ?? 0;
              const readyConductors =
                conductorState?.filter((c) => c.phase === 'READY_SIGNAL') ?? [];
              return (
                <div
                  className={`rounded border px-2.5 py-1.5 text-[11px] space-y-1 ${
                    isDark
                      ? 'bg-slate-900/70 border-slate-800 text-slate-300'
                      : 'bg-white border-stone-300 text-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold">Utasforgalom</span>
                    <span className="font-mono-tabular">
                      {paxLabel} · {paxCount} fő kint
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                      Vezető jegyvizsgáló (VJV · G43: KN)
                    </span>
                    <span className="font-mono-tabular">
                      {readyConductors.length > 0
                        ? `Indulásra kész (${readyConductors
                            .map((c) => `${c.trackCode}. vg.`)
                            .join(', ')})`
                        : conductorState && conductorState.length > 0
                        ? `Ajtóellenőrzés (${conductorState.length})`
                        : 'Készenlét'}
                    </span>
                  </div>
                </div>
              );
            })()}

            {/* EBO 2 Quick System Controls */}
            <div className="grid grid-cols-2 gap-1.5">
              <button
                type="button"
                onClick={() =>
                  onToggleControlMode(controlMode === 'LOCAL' ? 'KOFI' : 'LOCAL')
                }
                className={`px-2.5 py-1.5 text-[11px] font-medium rounded border text-left transition-colors ${
                  controlMode === 'KOFI'
                    ? 'bg-sky-700 border-sky-500 text-white hover:bg-sky-600'
                    : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
              >
                Kezelés: {controlMode === 'KOFI' ? 'KÖFI távvez.' : 'EBO Helyi'}
              </button>

              <button
                type="button"
                onClick={() => onToggleAuxSystem('switchHeating')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded border transition-colors ${
                  auxSystems.switchHeating
                    ? 'bg-amber-700 border-amber-500 text-white hover:bg-amber-600'
                    : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
              >
                <Flame className="w-3.5 h-3.5 shrink-0" />
                <span>Váltófűtés: {auxSystems.switchHeating ? 'Be' : 'Ki'}</span>
              </button>

              <button
                type="button"
                onClick={() => onToggleAuxSystem('yardLighting')}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded border transition-colors ${
                  auxSystems.yardLighting
                    ? isDark
                      ? 'bg-emerald-800 border-emerald-600 text-white hover:bg-emerald-700'
                      : 'bg-emerald-700 border-emerald-600 text-white hover:bg-emerald-800'
                    : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
              >
                <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                <span>Térvilágítás: {auxSystems.yardLighting ? 'Be' : 'Ki'}</span>
              </button>

              <button
                type="button"
                onClick={onToggleAutoFaults}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium rounded border transition-colors ${
                  autoFaultsEnabled
                    ? isDark
                      ? 'bg-amber-950/60 border-amber-700 text-amber-300 hover:bg-amber-900/70'
                      : 'bg-amber-50 border-amber-400 text-amber-900 hover:bg-amber-100'
                    : isDark
                    ? 'bg-slate-800 border-slate-700 text-slate-400 hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-600 hover:bg-stone-100'
                }`}
                title="Véletlenszerű menet közbeni meghibásodások kapcsolása (15 percenként)"
              >
                <Zap className="w-3.5 h-3.5 shrink-0" />
                <span>Random zavar: {autoFaultsEnabled ? 'Be' : 'Ki'}</span>
              </button>
            </div>

            {/* Dedicated Route Cancellation & Fault Generator Controls */}
            <div className="space-y-1.5">
              {(() => {
                const cancellableRoute =
                  activeRoutes.find((r) => r.emergencyReleaseEndsAt === undefined) ??
                  activeRoutes[0];
                return (
                  <button
                    type="button"
                    disabled={!cancellableRoute}
                    onClick={() => cancellableRoute && onCancelRoute(cancellableRoute.id)}
                    className={`w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold rounded border transition-colors ${
                      cancellableRoute
                        ? cancellableRoute.emergencyReleaseEndsAt !== undefined
                          ? 'bg-amber-600 border-amber-500 text-white hover:bg-amber-500'
                          : isDark
                          ? 'bg-red-950/75 border-red-700 text-red-200 hover:bg-red-900'
                          : 'bg-red-50 border-red-400 text-red-900 hover:bg-red-100'
                        : isDark
                        ? 'bg-slate-800/50 border-slate-700 text-slate-500 cursor-not-allowed'
                        : 'bg-stone-200 border-stone-300 text-stone-400 cursor-not-allowed'
                    }`}
                    title="Aktív vágányút normál feloldása vagy számlált kényszeroldása"
                  >
                    <XCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {cancellableRoute
                        ? `Vágányút törlése (${cancellableRoute.fromId.replace('SIG_', '')} → ${
                            cancellableRoute.targetTrackId
                              ? `${STATION_TRACKS.find((t) => t.id === cancellableRoute.targetTrackId)?.code}. vág.`
                              : cancellableRoute.targetBlockSignalId
                              ? `${SIGNALS.find((s) => s.id === cancellableRoute.targetBlockSignalId)?.label ?? cancellableRoute.targetBlockSignalId.replace('SIG_', '')} jelző`
                              : cancellableRoute.toId.startsWith('SIG_')
                              ? `${SIGNALS.find((s) => s.id === cancellableRoute.toId)?.label ?? cancellableRoute.toId.replace('SIG_', '')} jelző`
                              : PORTALS.find((p) => p.id === cancellableRoute.targetPortalId)?.code ?? cancellableRoute.toId
                          })`
                        : 'Vágányút törlése (nincs aktív)'}
                    </span>
                  </button>
                );
              })()}

              {/* Random Fault Generator Manual Triggers */}
              <div className="grid grid-cols-3 gap-1">
                <button
                  type="button"
                  onClick={() => onSimulateFault('ANY')}
                  className={`inline-flex items-center justify-center gap-1 px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-amber-300 hover:bg-slate-700'
                      : 'bg-white border-stone-300 text-amber-800 hover:bg-amber-50'
                  }`}
                >
                  <AlertTriangle className="w-3 h-3 shrink-0" />
                  <span>Véletlen hiba</span>
                </button>
                <button
                  type="button"
                  onClick={() => onSimulateFault('RESOLVABLE')}
                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-slate-200 hover:bg-slate-700'
                      : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                  }`}
                  title="Pultról elhárítható hiba (TSZ, Jelző, Sorompó)"
                >
                  Elhárítható
                </button>
                <button
                  type="button"
                  onClick={() => onSimulateFault('UNRESOLVABLE')}
                  className={`px-2 py-1 text-[11px] font-medium rounded border transition-colors ${
                    isDark
                      ? 'bg-slate-800 border-slate-700 text-orange-300 hover:bg-slate-700'
                      : 'bg-white border-stone-300 text-orange-800 hover:bg-orange-50'
                  }`}
                  title="Szakszolgálati beavatkozást igénylő hiba (Felsővezeték, Váltó, Lassújel)"
                >
                  Szakszolgálati
                </button>
              </div>
            </div>

            {/* Unresolvable / Crew-Assisted Incidents (Felsővezeték, Váltósérülés, Lassújel 20) */}
            {faults.incidents.length > 0 && (
              <div className="space-y-1.5 pt-0.5">
                {faults.incidents.map((inc) => {
                  const isExcludedTarget =
                    inc.targetType === 'TRACK'
                      ? exclusions.tracks.includes(inc.targetId)
                      : exclusions.switches.includes(inc.targetId);

                  return (
                    <div
                      key={inc.id}
                      className={`rounded border p-2 text-[11px] space-y-1.5 ${
                        inc.phase === 'REPAIRED'
                          ? isDark
                            ? 'bg-emerald-950/35 border-emerald-700 text-emerald-100'
                            : 'bg-emerald-50 border-emerald-400 text-emerald-950'
                          : isDark
                          ? 'bg-amber-950/30 border-amber-700/80 text-amber-100'
                          : 'bg-amber-50/90 border-amber-300 text-amber-950'
                      }`}
                    >
                      <div className="flex items-start gap-2">
                        <F1SignIcon
                          kind={getIncidentIconKind(inc)}
                          className="w-6 h-6 shrink-0 mt-0.5"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-1 font-semibold">
                            <span className="truncate">
                              {getIncidentTitle(inc)} · {inc.label}
                            </span>
                            <span className="font-mono-tabular shrink-0 text-[10px] opacity-90">
                              {inc.phase === 'REPORTED'
                                ? 'Új hiba'
                                : inc.phase === 'CREW_DISPATCHED'
                                ? `Úton ${Math.ceil(inc.etaRemainingSec)}s`
                                : inc.phase === 'WAITING_EXCLUSION'
                                ? 'Kizárásra vár'
                                : inc.phase === 'REPAIRING'
                                ? `Javítás ${Math.ceil(inc.repairRemainingSec)}s`
                                : 'Javítás kész'}
                            </span>
                          </div>
                          <div className={`text-[10px] mt-0.5 ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                            {inc.f1SignalCode}
                          </div>
                          <div className="text-[10px] opacity-80 leading-snug mt-0.5">
                            {inc.f1Instruction}
                          </div>
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5">
                        {inc.phase === 'REPORTED' && (
                          <button
                            type="button"
                            onClick={() => onDispatchCrew(inc.id)}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded bg-amber-600 text-white hover:bg-amber-500"
                          >
                            <Wrench className="w-3 h-3" />
                            <span>{getCrewServiceLabel(inc.crewType)} hívása</span>
                          </button>
                        )}
                        {(inc.phase === 'WAITING_EXCLUSION' ||
                          (inc.phase === 'CREW_DISPATCHED' && !isExcludedTarget)) && (
                          <button
                            type="button"
                            onClick={() =>
                              inc.targetType === 'TRACK'
                                ? onToggleTrackExclusion(inc.targetId)
                                : onToggleSwitchExclusion(inc.targetId)
                            }
                            className={`inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold rounded ${
                              inc.phase === 'WAITING_EXCLUSION'
                                ? 'bg-purple-700 text-white hover:bg-purple-600'
                                : isDark
                                ? 'bg-slate-800 border border-slate-600 text-slate-200 hover:bg-slate-700'
                                : 'bg-white border border-stone-300 text-slate-800 hover:bg-stone-100'
                            }`}
                          >
                            <Ban className="w-3 h-3" />
                            <span>
                              {inc.targetType === 'TRACK' ? 'Vágánykizárás' : 'Váltókizárás'}
                            </span>
                          </button>
                        )}
                        {inc.phase === 'REPAIRED' && (
                          <button
                            type="button"
                            onClick={() =>
                              inc.targetType === 'TRACK'
                                ? onToggleTrackExclusion(inc.targetId)
                                : onToggleSwitchExclusion(inc.targetId)
                            }
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold rounded bg-emerald-600 text-white hover:bg-emerald-500"
                          >
                            <span>
                              {inc.targetType === 'TRACK'
                                ? 'Vágány megnyitása (+60 pont)'
                                : 'Váltókizárás feloldása (+60 pont)'}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Resolvable Fault Quick Reset Chips */}
            {(faults.axleCounterEdges.length > 0 ||
              faults.signals.length > 0 ||
              Object.entries(crossings).some(([, c]) => c.faulty)) && (
              <div className="flex flex-wrap gap-1.5 pt-0.5">
                {faults.axleCounterEdges.map((eid) => {
                  const st = STATION_TRACKS.find((t) => t.edgeId === eid);
                  return (
                    <button
                      key={eid}
                      type="button"
                      onClick={() => onResetAxleCounterFault(eid)}
                      className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-mono-tabular font-semibold rounded bg-amber-600 text-white hover:bg-amber-500"
                    >
                      <span>Tengely alaphelyzet ({st ? `${st.code}. vág.` : eid})</span>
                    </button>
                  );
                })}
                {faults.signals.map((sid) => (
                  <button
                    key={sid}
                    type="button"
                    onClick={() => onAcknowledgeSignalFault(sid)}
                    className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-mono-tabular font-semibold rounded bg-amber-600 text-white hover:bg-amber-500"
                  >
                    <F1SignIcon kind="INVALID_SIGNAL" className="w-4 h-4" />
                    <span>Jelzőzavar javítása ({sid.replace('SIG_', '')})</span>
                  </button>
                ))}
                {Object.entries(crossings)
                  .filter(([, c]) => c.faulty)
                  .map(([cid]) => (
                    <button
                      key={cid}
                      type="button"
                      onClick={() => onAcknowledgeCrossingFault(cid)}
                      className="inline-flex items-center gap-1.5 px-2 py-1 text-[11px] font-mono-tabular font-semibold rounded bg-amber-600 text-white hover:bg-amber-500"
                    >
                      <F1SignIcon kind="CROSSING_COVER" className="w-4 h-4" />
                      <span>Sorompó nyugtázás ({LEVEL_CROSSINGS.find((l) => l.id === cid)?.code})</span>
                    </button>
                  ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Active Locked Routes Strip */}
      {activeRoutes.length > 0 && (
        <div
          className={`px-3 py-1.5 border-b space-y-1 shrink-0 ${
            hasSelection ? 'max-h-[72px] overflow-y-auto' : ''
          } ${
            isDark ? 'border-slate-800 bg-emerald-950/20' : 'border-stone-300 bg-emerald-50/70'
          }`}
        >
          <div className={`text-[11px] font-semibold ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
            Lezárt vágányutak ({activeRoutes.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {activeRoutes.map((rt) => {
              const fromLbl = rt.fromId.replace('SIG_', '');
              const toLbl = rt.targetTrackId
                ? STATION_TRACKS.find((t) => t.id === rt.targetTrackId)?.code + '. vág.'
                : rt.targetBlockSignalId
                ? `${
                    SIGNALS.find((s) => s.id === rt.targetBlockSignalId)?.label ??
                    rt.targetBlockSignalId.replace('SIG_', '')
                  } jelző`
                : rt.toId.startsWith('SIG_')
                ? `${
                    SIGNALS.find((s) => s.id === rt.toId)?.label ??
                    rt.toId.replace('SIG_', '')
                  } jelző`
                : PORTALS.find((p) => p.id === rt.targetPortalId)?.code ?? rt.toId;
              const isReleasing = rt.emergencyReleaseEndsAt !== undefined;
              const remSec = isReleasing
                ? Math.max(0, Math.ceil((rt.emergencyReleaseEndsAt ?? 0) - simElapsedSec))
                : 0;

              return (
                <button
                  key={rt.id}
                  type="button"
                  onClick={() => onCancelRoute(rt.id)}
                  title="Vágányút törlése / Kényszeroldás"
                  className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono-tabular rounded border transition-colors whitespace-nowrap shrink-0 ${
                    isReleasing
                      ? 'bg-amber-600 border-amber-500 text-white'
                      : rt.routeKind === 'SHUNT'
                      ? isDark
                        ? 'bg-blue-950/70 border-blue-700 text-blue-200 hover:bg-red-950 hover:border-red-700 hover:text-red-200'
                        : 'bg-blue-50 border-blue-400 text-blue-900 hover:bg-red-50 hover:border-red-400 hover:text-red-800'
                      : rt.routeKind === 'CALL_ON'
                      ? isDark
                        ? 'bg-cyan-950/70 border-cyan-700 text-cyan-200 hover:bg-red-950 hover:border-red-700 hover:text-red-200'
                        : 'bg-cyan-50 border-cyan-400 text-cyan-900 hover:bg-red-50 hover:border-red-400 hover:text-red-800'
                      : isDark
                      ? 'bg-emerald-950/70 border-emerald-700 text-emerald-200 hover:bg-red-950 hover:border-red-700 hover:text-red-200'
                      : 'bg-white border-emerald-400 text-emerald-900 hover:bg-red-50 hover:border-red-400 hover:text-red-800'
                  }`}
                >
                  <span>
                    {rt.routeKind === 'SHUNT'
                      ? 'TOL '
                      : rt.routeKind === 'CALL_ON'
                      ? 'HÍV '
                      : ''}
                    {fromLbl} → {toLbl}
                    {isReleasing ? ` (${remSec}s)` : ' · Törlés'}
                  </span>
                  {!isReleasing && <XCircle className="w-3 h-3 opacity-80" />}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Stored / Pre-selected Routes Strip (Vágányút-tárolás) */}
      {storedRoutes.length > 0 && (
        <div
          className={`px-3 py-1.5 border-b space-y-1 shrink-0 ${
            hasSelection ? 'max-h-[64px] overflow-y-auto' : ''
          } ${
            isDark ? 'border-slate-800 bg-sky-950/20' : 'border-stone-300 bg-sky-50/70'
          }`}
        >
          <div className={`text-[11px] font-semibold ${isDark ? 'text-sky-400' : 'text-sky-800'}`}>
            Tárolt vágányutak ({storedRoutes.length})
          </div>
          <div className="flex flex-wrap gap-1.5">
            {storedRoutes.map((sr) => (
              <button
                key={sr.id}
                type="button"
                onClick={() => onCancelStoredRoute(sr.id)}
                title="Tárolt vágányút törlése"
                className={`inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-mono-tabular rounded border transition-colors whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'bg-sky-950/70 border-sky-700 text-sky-200 hover:bg-red-950 hover:border-red-700'
                    : 'bg-white border-sky-400 text-sky-900 hover:bg-red-50 hover:border-red-400'
                }`}
              >
                <span>{sr.label}</span>
                <XCircle className="w-3 h-3 opacity-75" />
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Chronological Dispatcher Log (full on Station Panel, compact bar when inspecting) */}
      {hasSelection ? (
        <div
          className={`px-3 py-1.5 flex items-center justify-between gap-2 text-[11px] shrink-0 ${
            isDark ? 'bg-[#0E141D] text-slate-400' : 'bg-[#EFEDE7] text-slate-600'
          }`}
        >
          <span className="truncate">
            {logs[0]
              ? `${formatClock(shiftStartSec + logs[0].timeSec)} · ${logs[0].message}`
              : 'Forgalmi napló kész'}
          </span>
          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenReplay}
              className={`inline-flex items-center gap-1 font-medium hover:underline underline-offset-2 whitespace-nowrap ${
                isDark ? 'text-sky-400' : 'text-sky-700'
              }`}
            >
              <History className="w-3 h-3" />
              <span>Visszajátszás</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="flex-1 min-h-[64px] overflow-y-auto px-3 py-2 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <div className={`text-[11px] font-semibold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
              Forgalmi és EBO napló
            </div>
            <button
              type="button"
              onClick={onOpenReplay}
              className={`inline-flex items-center gap-1 text-[11px] font-medium hover:underline underline-offset-2 whitespace-nowrap ${
                isDark ? 'text-sky-400' : 'text-sky-700'
              }`}
            >
              <History className="w-3 h-3" />
              <span>Visszajátszás</span>
            </button>
          </div>
          {logs.length === 0 ? (
            <div className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
              A műszak eseményei itt jelennek meg.
            </div>
          ) : (
            <ul className="space-y-1 text-xs">
              {logs.map((entry) => (
                <li key={entry.id} className="flex items-start gap-2 leading-snug">
                  <span className={`font-mono-tabular text-[11px] shrink-0 mt-0.5 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                    {formatClock(shiftStartSec + entry.timeSec)}
                  </span>
                  <span
                    className={
                      entry.severity === 'error'
                        ? isDark
                          ? 'text-red-400'
                          : 'text-red-700'
                        : entry.severity === 'warning'
                        ? isDark
                          ? 'text-amber-300'
                          : 'text-amber-800'
                        : entry.severity === 'success'
                        ? isDark
                          ? 'text-emerald-400'
                          : 'text-emerald-700'
                        : isDark
                        ? 'text-slate-300'
                        : 'text-slate-700'
                    }
                  >
                    {entry.securityCounter !== undefined && (
                      <span className="font-mono-tabular font-semibold mr-1">
                        #{String(entry.securityCounter).padStart(4, '0')}
                      </span>
                    )}
                    {entry.severity === 'error' && (
                      <AlertTriangle className="inline w-3 h-3 mr-1 -mt-0.5" />
                    )}
                    {entry.message}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
};

export const InspectorPanel = React.memo(InspectorPanelComponent);
