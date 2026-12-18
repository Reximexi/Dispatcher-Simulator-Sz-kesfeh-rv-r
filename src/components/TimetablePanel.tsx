import React, { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { PORTALS, STATION_TRACKS } from '../data/stationTopology';
import {
  ActiveTrain,
  ExternalFsztState,
  ThemeMode,
  TrainConductorState,
} from '../types/railway';

interface TimetablePanelProps {
  theme: ThemeMode;
  trains: ActiveTrain[];
  shiftStartSec: number;
  simElapsedSec: number;
  selectedTrainId: string | null;
  fsztState?: ExternalFsztState;
  conductorState?: TrainConductorState;
  onSelectTrain: (trainId: string) => void;
  onClearSelection?: () => void;
  compact?: boolean;
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hh = Math.floor(s / 3600) % 24;
  const mm = Math.floor((s % 3600) / 60);
  const ss = s % 60;
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`;
}

export function formatShortTime(totalSec: number): string {
  const s = Math.max(0, Math.floor(totalSec));
  const hh = Math.floor(s / 3600) % 24;
  const mm = Math.floor((s % 3600) / 60);
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
}

const TimetablePanelComponent: React.FC<TimetablePanelProps> = ({
  theme,
  trains,
  shiftStartSec,
  simElapsedSec,
  selectedTrainId,
  fsztState,
  conductorState,
  onSelectTrain,
  onClearSelection,
  compact = false,
}) => {
  const [filter, setFilter] = useState<'active' | 'all' | 'done'>('active');
  const isDark = theme === 'dark';

  const filteredTrains = trains.filter((t) => {
    if (filter === 'active') {
      return t.status !== 'COMPLETED' && t.status !== 'TERMINATED' && t.status !== 'STABLED';
    }
    if (filter === 'done') {
      return t.status === 'COMPLETED' || t.status === 'TERMINATED' || t.status === 'STABLED';
    }
    return true;
  });

  const getPortalCode = (pid: string) =>
    PORTALS.find((p) => p.id === pid)?.code ?? pid;

  const getStatusDisplay = (tr: ActiveTrain) => {
    const portal = PORTALS.find((p) => p.id === tr.originPortalId);
    const sigLabel = portal?.entrySignalId.replace('SIG_', '') ?? '';
    const trackCode = tr.assignedTrackId
      ? STATION_TRACKS.find((t) => t.id === tr.assignedTrackId)?.code ?? ''
      : '';

    const assignedFszt = fsztState?.find((u) => u.targetTrainId === tr.id);
    const assignedCond = conductorState?.find((c) => c.trainId === tr.id);
    const isKnG43 = (tr.nextServiceCategory ?? tr.category) === 'G43';

    switch (tr.status) {
      case 'SCHEDULED':
        return { text: 'Érkezés előtt', tone: isDark ? 'text-slate-400' : 'text-slate-500' };
      case 'APPROACHING':
        return {
          text: tr.isThrough ? `Áthaladásra vár (${sigLabel})` : `Bejáratra vár (${sigLabel})`,
          tone: isDark ? 'text-amber-400 font-semibold' : 'text-amber-700 font-semibold',
        };
      case 'ENTERING':
        return {
          text: trackCode
            ? tr.isThrough
              ? `Áthalad (${trackCode})`
              : `Bejár (${trackCode})`
            : 'Áthalad (egybefüggő)',
          tone: isDark ? 'text-emerald-400 font-medium' : 'text-emerald-700 font-medium',
        };
      case 'AT_STATION': {
        const fsztSuffix =
          assignedFszt?.phase === 'WALKING_TO_TRAIN'
            ? ' · FSZT úton'
            : assignedFszt?.phase === 'WAITING_AT_TRAIN'
            ? ' · FSZT kint'
            : '';
        const jvSuffix =
          assignedCond?.phase === 'READY_SIGNAL' ? ' · VJV kész' : '';
        return {
          text:
            tr.assignedTrackId === 'TKUT' && !tr.refueled
              ? `Tankol (Kút) · ${Math.ceil(tr.refuelRemainingSec ?? 0)} mp`
              : `Állomáson (${trackCode}) · ${Math.ceil(tr.dwellRemainingSec)} mp${fsztSuffix}${jvSuffix}`,
          tone: isDark ? 'text-sky-400 font-medium' : 'text-sky-700 font-medium',
        };
      }
      case 'READY_TO_DEPART': {
        const waitSec = Math.ceil(tr.schedDepartureSec - simElapsedSec);
        const jvTag = isKnG43
          ? ' · KN'
          : assignedCond?.phase === 'READY_SIGNAL'
          ? ' · VJV kész'
          : '';
        if (assignedFszt) {
          if (assignedFszt.phase === 'DISPATCHING') {
            return {
              text: `${assignedFszt.label} meneszt (${trackCode})`,
              tone: isDark ? 'text-emerald-300 font-semibold' : 'text-emerald-700 font-semibold',
            };
          }
          if (assignedFszt.phase === 'WAITING_AT_TRAIN') {
            return {
              text:
                waitSec > 0
                  ? `${assignedFszt.label} kint (${trackCode}) · ${waitSec} mp${jvTag}`
                  : `${assignedFszt.label} kint (${trackCode})${jvTag}`,
              tone: isDark ? 'text-sky-300 font-semibold' : 'text-sky-700 font-semibold',
            };
          }
          if (assignedFszt.phase === 'WALKING_TO_TRAIN') {
            return {
              text: `${assignedFszt.label} úton (${trackCode})${jvTag}`,
              tone: isDark ? 'text-sky-300 font-semibold' : 'text-sky-700 font-semibold',
            };
          }
        }
        return {
          text:
            waitSec > 0
              ? `Indulásra kész (${trackCode}) · Ind: ${waitSec} mp${jvTag}`
              : `Indulásra kész (${trackCode})${jvTag}`,
          tone: isDark ? 'text-emerald-400 font-semibold' : 'text-emerald-700 font-semibold',
        };
      }
      case 'SHUNTING': {
        const shuntDestCode = tr.shuntTargetTrackId
          ? STATION_TRACKS.find((t) => t.id === tr.shuntTargetTrackId)?.code ?? ''
          : '';
        return {
          text: `Tolat (${shuntDestCode ? `→ ${shuntDestCode}` : 'állomás'})`,
          tone: isDark ? 'text-blue-400 font-semibold' : 'text-blue-700 font-semibold',
        };
      }
      case 'DEPARTING':
        return {
          text:
            assignedFszt?.phase === 'OBSERVING_DEPARTURE' ||
            assignedFszt?.phase === 'DISPATCHING'
              ? `Kijár (${getPortalCode(tr.destPortalId)}) · FSZT figyel`
              : `Kijár (${getPortalCode(tr.destPortalId)})`,
          tone: isDark ? 'text-emerald-300' : 'text-emerald-700',
        };
      case 'STABLED':
        return {
          text: `Tárolva (${trackCode || 'Kerti'})`,
          tone: isDark ? 'text-cyan-400 font-medium' : 'text-cyan-700 font-medium',
        };
      case 'COMPLETED':
      case 'TERMINATED':
        return { text: 'Közlekedett', tone: isDark ? 'text-slate-500' : 'text-slate-400' };
    }
  };

  return (
    <div
      className={`flex flex-col h-full min-h-0 ${
        isDark ? 'bg-[#111822] text-slate-100' : 'bg-[#F8F7F4] text-slate-900'
      }`}
    >
      {/* Header Row */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClearSelection?.();
        }}
        className={`shrink-0 flex items-center justify-between gap-2 px-3 py-1.5 border-b ${
          isDark ? 'border-slate-800' : 'border-stone-300'
        }`}
      >
        <div className="flex items-baseline gap-2 min-w-0">
          <h2 className="text-xs sm:text-sm font-semibold tracking-tight font-display truncate">
            {compact ? 'Menetrend' : 'Menetrend és vonatforgalom'}
          </h2>
          <span className={`text-[11px] font-mono-tabular shrink-0 ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
            {filteredTrains.length} járat
          </span>
        </div>

        {/* Segmented Filter Tabs */}
        <div
          className={`flex items-center gap-0.5 p-0.5 rounded-lg shrink-0 ${
            isDark ? 'bg-slate-800/80' : 'bg-stone-200/80'
          }`}
        >
          {(
            [
              { id: 'active', label: 'Aktív' },
              { id: 'all', label: 'Összes' },
              { id: 'done', label: compact ? 'Kész' : 'Teljesített' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`px-2 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? isDark
                    ? 'bg-slate-950 text-white shadow-sm'
                    : 'bg-white text-slate-900 shadow-sm'
                  : isDark
                  ? 'text-slate-400 hover:text-slate-200'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Timetable Content */}
      <div
        onClick={(e) => {
          if (e.target === e.currentTarget) onClearSelection?.();
        }}
        className="flex-1 min-h-0 overflow-y-auto overflow-x-auto"
      >
        {filteredTrains.length === 0 ? (
          <div
            onClick={() => onClearSelection?.()}
            className={`flex items-center justify-center h-full min-h-[88px] text-xs ${
              isDark ? 'text-slate-500' : 'text-slate-500'
            }`}
          >
            Nincs megjeleníthető vonat ebben a nézetben.
          </div>
        ) : compact ? (
          <div className={`divide-y ${isDark ? 'divide-slate-800/70' : 'divide-stone-200'}`}>
            {filteredTrains.map((tr) => {
              const isSelected = selectedTrainId === tr.id;
              const statusInfo = getStatusDisplay(tr);
              const delayMin = Math.floor(tr.delaySec / 60);
              const prefCode = tr.preferredTrack
                ? STATION_TRACKS.find((t) => t.id === tr.preferredTrack)?.code
                : '—';
              const assignedCode = tr.assignedTrackId
                ? STATION_TRACKS.find((t) => t.id === tr.assignedTrackId)?.code
                : null;

              return (
                <button
                  key={tr.id}
                  type="button"
                  onClick={() => onSelectTrain(tr.id)}
                  className={`w-full text-left px-3 py-2 transition-colors flex flex-col gap-0.5 ${
                    isSelected
                      ? isDark
                        ? 'bg-sky-950/65'
                        : 'bg-sky-50'
                      : isDark
                      ? 'hover:bg-slate-800/45'
                      : 'hover:bg-stone-200/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <span className="font-mono-tabular font-bold shrink-0">
                        {tr.number}
                      </span>
                      {tr.nextServiceNumber && (
                        <span
                          className={`font-mono-tabular text-[11px] font-medium shrink-0 ${
                            isDark ? 'text-sky-400' : 'text-sky-700'
                          }`}
                        >
                          → {tr.nextServiceNumber}
                        </span>
                      )}
                      <span
                        className={`truncate text-[11px] ${
                          isDark ? 'text-slate-300' : 'text-slate-700'
                        }`}
                      >
                        {tr.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0 font-mono-tabular text-[11px]">
                      <span
                        className={
                          assignedCode
                            ? 'font-semibold'
                            : isDark
                            ? 'text-slate-400'
                            : 'text-slate-500'
                        }
                      >
                        {assignedCode ?? `(${prefCode})`}
                      </span>
                      <span
                        className={
                          delayMin >= 3
                            ? isDark
                              ? 'text-red-400 font-semibold'
                              : 'text-red-600 font-semibold'
                            : delayMin >= 1
                            ? isDark
                              ? 'text-amber-400'
                              : 'text-amber-700'
                            : isDark
                            ? 'text-slate-400'
                            : 'text-slate-500'
                        }
                      >
                        {delayMin > 0 ? `+${delayMin}p` : '0p'}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <div
                      className={`flex items-center gap-1.5 font-mono-tabular shrink-0 ${
                        isDark ? 'text-slate-400' : 'text-slate-500'
                      }`}
                    >
                      <span className="inline-flex items-center gap-0.5">
                        <span>{getPortalCode(tr.originPortalId)}</span>
                        <ArrowRight className="w-2.5 h-2.5 opacity-60" />
                        <span>{getPortalCode(tr.destPortalId)}</span>
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {tr.isThrough
                          ? `${formatShortTime(shiftStartSec + tr.schedArrivalSec)} (áth.)`
                          : `${formatShortTime(shiftStartSec + tr.schedArrivalSec)}/${formatShortTime(
                              shiftStartSec + tr.schedDepartureSec
                            )}`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span
                        className={
                          tr.category === 'TEHER'
                            ? isDark
                              ? 'text-amber-300 font-semibold'
                              : 'text-amber-800 font-semibold'
                            : ''
                        }
                      >
                        {tr.lengthMeters}m
                      </span>
                    </div>
                    <span className={`truncate text-right ${statusInfo.tone}`}>
                      {statusInfo.text}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <table className="w-full text-left border-collapse text-xs">
            <thead
              className={`sticky top-0 z-10 text-[11px] font-semibold border-b ${
                isDark
                  ? 'bg-[#151F2B] text-slate-400 border-slate-800'
                  : 'bg-[#EFEDE7] text-slate-600 border-stone-300'
              }`}
            >
              <tr>
                <th className="py-1.5 pl-3.5 pr-2 font-medium">Vonat</th>
                <th className="py-1.5 px-2 font-medium">Viszonylat</th>
                <th className="py-1.5 px-2 font-medium text-right">Hossz</th>
                <th className="py-1.5 px-2 font-medium">Érk. / Ind.</th>
                <th className="py-1.5 px-2 font-medium text-center">Vágány</th>
                <th className="py-1.5 px-2 font-medium">Állapot</th>
                <th className="py-1.5 pl-2 pr-3.5 font-medium text-right">Késés</th>
              </tr>
            </thead>
            <tbody className={`divide-y ${isDark ? 'divide-slate-800/70' : 'divide-stone-200'}`}>
              {filteredTrains.map((tr) => {
                const isSelected = selectedTrainId === tr.id;
                const statusInfo = getStatusDisplay(tr);
                const delayMin = Math.floor(tr.delaySec / 60);
                const prefCode = tr.preferredTrack
                  ? STATION_TRACKS.find((t) => t.id === tr.preferredTrack)?.code
                  : '—';
                const assignedCode = tr.assignedTrackId
                  ? STATION_TRACKS.find((t) => t.id === tr.assignedTrackId)?.code
                  : null;

                return (
                  <tr
                    key={tr.id}
                    onClick={() => onSelectTrain(tr.id)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? isDark
                          ? 'bg-sky-950/60'
                          : 'bg-sky-50'
                        : isDark
                        ? 'hover:bg-slate-800/40'
                        : 'hover:bg-stone-200/50'
                    }`}
                  >
                    <td className="py-1.5 pl-3.5 pr-2 whitespace-nowrap">
                      <div className="font-mono-tabular font-semibold leading-tight flex items-center gap-1">
                        <span>{tr.number}</span>
                        {tr.nextServiceNumber && (
                          <span className={isDark ? 'text-sky-400 font-medium' : 'text-sky-700 font-medium'}>
                            → {tr.nextServiceNumber}
                          </span>
                        )}
                      </div>
                      <div className={`text-[11px] leading-tight ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                        {tr.name}
                      </div>
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap font-mono-tabular">
                      <span className="inline-flex items-center gap-1">
                        <span>{getPortalCode(tr.originPortalId)}</span>
                        <ArrowRight className="w-3 h-3 opacity-60" />
                        <span>{getPortalCode(tr.destPortalId)}</span>
                      </span>
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap text-right font-mono-tabular">
                      <span
                        className={
                          tr.category === 'TEHER'
                            ? isDark
                              ? 'text-amber-300 font-semibold'
                              : 'text-amber-800 font-semibold'
                            : ''
                        }
                      >
                        {tr.lengthMeters} m
                      </span>
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap font-mono-tabular">
                      {tr.isThrough ? (
                        <span>
                          {formatShortTime(shiftStartSec + tr.schedArrivalSec)}{' '}
                          <span className="opacity-65">(áthalad)</span>
                        </span>
                      ) : (
                        <>
                          {formatShortTime(shiftStartSec + tr.schedArrivalSec)}
                          <span className="opacity-40 mx-1">/</span>
                          {formatShortTime(shiftStartSec + tr.schedDepartureSec)}
                        </>
                      )}
                    </td>
                    <td className="py-1.5 px-2 whitespace-nowrap text-center font-mono-tabular">
                      {assignedCode ? (
                        <span className="font-semibold">{assignedCode}</span>
                      ) : (
                        <span className={isDark ? 'text-slate-400' : 'text-slate-500'}>
                          ({prefCode})
                        </span>
                      )}
                    </td>
                    <td className={`py-1.5 px-2 whitespace-nowrap ${statusInfo.tone}`}>
                      {statusInfo.text}
                    </td>
                    <td className="py-1.5 pl-2 pr-3.5 whitespace-nowrap text-right font-mono-tabular">
                      <span
                        className={
                          delayMin >= 3
                            ? isDark
                              ? 'text-red-400 font-semibold'
                              : 'text-red-600 font-semibold'
                            : delayMin >= 1
                            ? isDark
                              ? 'text-amber-400'
                              : 'text-amber-700'
                            : isDark
                            ? 'text-slate-400'
                            : 'text-slate-500'
                        }
                      >
                        {delayMin > 0 ? `+${delayMin} p` : '0 p'}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export const TimetablePanel = React.memo(TimetablePanelComponent);
