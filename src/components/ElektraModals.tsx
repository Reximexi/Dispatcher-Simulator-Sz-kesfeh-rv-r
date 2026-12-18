import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  History,
  Pause,
  Play,
  ShieldAlert,
  X,
} from 'lucide-react';
import { EDGES, NODES, STATION_TRACKS } from '../data/stationTopology';
import { LogEntry, ReplaySnapshot, ThemeMode } from '../types/railway';
import { formatClock } from './TimetablePanel';

export interface SecurityConfirmRequest {
  title: string;
  targetLabel: string;
  description: string;
  consequence: string;
  confirmLabel: string;
  tone: 'warning' | 'danger' | 'info';
  onConfirm: () => void;
}

interface SecurityConfirmModalProps {
  theme: ThemeMode;
  request: SecurityConfirmRequest;
  nextCounter: number;
  onConfirm: () => void;
  onCancel: () => void;
}

export const SecurityConfirmModal: React.FC<SecurityConfirmModalProps> = ({
  theme,
  request,
  nextCounter,
  onConfirm,
  onCancel,
}) => {
  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        className={`w-full max-w-md rounded-xl border p-6 space-y-5 shadow-xl ${
          isDark
            ? 'bg-[#131C26] border-slate-700 text-slate-100'
            : 'bg-[#F8F7F4] border-stone-300 text-slate-900'
        }`}
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div
              className={`p-2 rounded-lg shrink-0 ${
                request.tone === 'danger'
                  ? isDark
                    ? 'bg-red-950 text-red-400'
                    : 'bg-red-100 text-red-700'
                  : request.tone === 'warning'
                  ? isDark
                    ? 'bg-amber-950 text-amber-400'
                    : 'bg-amber-100 text-amber-800'
                  : isDark
                  ? 'bg-sky-950 text-sky-400'
                  : 'bg-sky-100 text-sky-800'
              }`}
            >
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <div className={`text-xs font-mono-tabular ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                EBO 2 Biztonságkritikus parancs · Számláló #{String(nextCounter).padStart(4, '0')}
              </div>
              <h2 className="text-lg font-bold font-display mt-0.5">
                {request.title}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded-lg hover:bg-slate-500/15"
            aria-label="Bezárás"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div
          className={`p-3.5 rounded-lg border space-y-2 text-xs leading-relaxed ${
            isDark
              ? 'bg-slate-900/70 border-slate-800 text-slate-300'
              : 'bg-white border-stone-300 text-slate-700'
          }`}
        >
          <div className="font-mono-tabular font-semibold text-sm">
            Érintett elem: {request.targetLabel}
          </div>
          <p>{request.description}</p>
          <div
            className={`pt-1.5 border-t font-medium ${
              isDark
                ? 'border-slate-800 text-amber-300'
                : 'border-stone-200 text-amber-800'
            }`}
          >
            <AlertTriangle className="inline w-3.5 h-3.5 mr-1 -mt-0.5" />
            {request.consequence}
          </div>
        </div>

        <div className="flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              isDark
                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'border-stone-300 text-slate-800 hover:bg-stone-200'
            }`}
          >
            Mégse
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className={`px-4 py-2 text-xs font-semibold rounded-lg text-white transition-colors whitespace-nowrap ${
              request.tone === 'danger'
                ? 'bg-red-600 hover:bg-red-500'
                : request.tone === 'warning'
                ? 'bg-amber-600 hover:bg-amber-500'
                : 'bg-sky-600 hover:bg-sky-500'
            }`}
          >
            {request.confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
};

interface ReplayModalProps {
  theme: ThemeMode;
  snapshots: ReplaySnapshot[];
  logs: LogEntry[];
  shiftStartSec: number;
  onClose: () => void;
}

export const ReplayModal: React.FC<ReplayModalProps> = ({
  theme,
  snapshots,
  logs,
  shiftStartSec,
  onClose,
}) => {
  const isDark = theme === 'dark';
  const [frameIdx, setFrameIdx] = useState(Math.max(0, snapshots.length - 1));
  const [isPlaying, setIsPlaying] = useState(false);
  const [logFilter, setLogFilter] = useState<'ALL' | 'SECURITY' | 'FAULT' | 'TRAFFIC'>('ALL');

  useEffect(() => {
    if (!isPlaying || snapshots.length <= 1) return;
    const timer = window.setInterval(() => {
      setFrameIdx((prev) => {
        if (prev >= snapshots.length - 1) {
          setIsPlaying(false);
          return prev;
        }
        return prev + 1;
      });
    }, 350);
    return () => window.clearInterval(timer);
  }, [isPlaying, snapshots.length]);

  const currentFrame = snapshots[Math.min(frameIdx, Math.max(0, snapshots.length - 1))];

  const filteredLogs = logs.filter((entry) => {
    if (logFilter === 'ALL') return true;
    return entry.category === logFilter;
  });

  const lockedEdgeSet = new Set<string>();
  const shuntEdgeSet = new Set<string>();
  const callOnEdgeSet = new Set<string>();

  if (currentFrame) {
    for (const rt of currentFrame.activeRoutes) {
      for (const eid of rt.edgeIds) {
        if (rt.routeKind === 'SHUNT') shuntEdgeSet.add(eid);
        else if (rt.routeKind === 'CALL_ON') callOnEdgeSet.add(eid);
        else lockedEdgeSet.add(eid);
      }
    }
  }

  const occupiedEdgeSet = new Set<string>();
  if (currentFrame) {
    for (const tr of currentFrame.trains) {
      if (tr.currentEdgeId && tr.status !== 'COMPLETED' && tr.status !== 'SCHEDULED') {
        occupiedEdgeSet.add(tr.currentEdgeId);
      }
      if (
        tr.assignedTrackId &&
        (tr.status === 'AT_STATION' ||
          tr.status === 'READY_TO_DEPART' ||
          tr.status === 'STABLED')
      ) {
        const st = STATION_TRACKS.find((s) => s.id === tr.assignedTrackId);
        if (st) occupiedEdgeSet.add(st.edgeId);
      }
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div
        className={`w-full max-w-5xl max-h-[90vh] flex flex-col rounded-xl border overflow-hidden shadow-xl ${
          isDark
            ? 'bg-[#111822] border-slate-700 text-slate-100'
            : 'bg-[#F8F7F4] border-stone-300 text-slate-900'
        }`}
      >
        <div
          className={`flex items-center justify-between px-5 py-3.5 border-b ${
            isDark ? 'border-slate-800' : 'border-stone-300'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-sky-500" />
            <div>
              <h2 className="text-base font-bold font-display">
                Eseménynapló és műszaki visszajátszás
              </h2>
              <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                {snapshots.length} rögzített állapot · {logs.length} naplóbejegyzés
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-500/15"
            aria-label="Bezárás"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 min-h-0 overflow-hidden">
          {/* Left: Playback Schematic & Timeline Scrubber */}
          <div className="lg:col-span-7 flex flex-col p-4 gap-3 min-h-0">
            <div
              className={`flex-1 min-h-[260px] rounded-lg border overflow-hidden relative ${
                isDark ? 'bg-[#0B1117] border-slate-800' : 'bg-[#ECE9E2] border-stone-300'
              }`}
            >
              {currentFrame ? (
                <svg viewBox="-50 -10 1960 975" className="w-full h-full">
                  {EDGES.map((edge) => {
                    const left = NODES[edge.left];
                    const right = NODES[edge.right];
                    if (!left || !right) return null;
                    const isFaulty = currentFrame.faultyEdges.includes(edge.id);
                    const isExcluded =
                      edge.trackId && currentFrame.excludedTracks.includes(edge.trackId);
                    const isOccupied = occupiedEdgeSet.has(edge.id);
                    const isShunt = shuntEdgeSet.has(edge.id);
                    const isCallOn = callOnEdgeSet.has(edge.id);
                    const isLocked = lockedEdgeSet.has(edge.id);

                    const color = isFaulty
                      ? '#F59E0B'
                      : isExcluded
                      ? '#A855F7'
                      : isOccupied
                      ? '#EF4444'
                      : isShunt
                      ? '#3B82F6'
                      : isCallOn
                      ? '#06B6D4'
                      : isLocked
                      ? '#10B981'
                      : edge.isVisualOnly
                      ? isDark
                        ? '#334155'
                        : '#94A3B8'
                      : isDark
                      ? '#64748B'
                      : '#1E293B';

                    const width = isOccupied || isLocked || isShunt || isFaulty ? 4.5 : 2.2;
                    const dash = isExcluded || isCallOn ? '6 4' : undefined;

                    if (edge.points && edge.points.length > 0) {
                      const pts = [
                        `${left.x},${left.y}`,
                        ...edge.points.map(([px, py]) => `${px},${py}`),
                        `${right.x},${right.y}`,
                      ].join(' ');
                      return (
                        <polyline
                          key={edge.id}
                          points={pts}
                          fill="none"
                          stroke={color}
                          strokeWidth={width}
                          strokeDasharray={dash}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      );
                    }

                    return (
                      <line
                        key={edge.id}
                        x1={left.x}
                        y1={left.y}
                        x2={right.x}
                        y2={right.y}
                        stroke={color}
                        strokeWidth={width}
                        strokeDasharray={dash}
                        strokeLinecap="round"
                      />
                    );
                  })}

                  {currentFrame.trains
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
                      let cx = 0;
                      let cy = 0;
                      if (tr.currentEdgeId) {
                        const edge = EDGES.find((e) => e.id === tr.currentEdgeId);
                        if (edge) {
                          const l = NODES[edge.left];
                          const r = NODES[edge.right];
                          if (l && r) {
                            if (edge.points && edge.points.length > 0) {
                              const pts = [
                                [l.x, l.y],
                                ...edge.points,
                                [r.x, r.y],
                              ];
                              const segLens = pts.slice(0, -1).map((p, idx) =>
                                Math.hypot(pts[idx + 1][0] - p[0], pts[idx + 1][1] - p[1])
                              );
                              const total = segLens.reduce((a, b) => a + b, 0) || 1;
                              let target = Math.max(0, Math.min(1, tr.edgeProgress)) * total;
                              let found = false;
                              for (let i = 0; i < segLens.length; i++) {
                                if (target <= segLens[i] || i === segLens.length - 1) {
                                  const ratio = segLens[i] > 0 ? target / segLens[i] : 0;
                                  cx = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * ratio;
                                  cy = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * ratio;
                                  found = true;
                                  break;
                                }
                                target -= segLens[i];
                              }
                              if (!found) {
                                cx = r.x;
                                cy = r.y;
                              }
                            } else {
                              cx = l.x + (r.x - l.x) * tr.edgeProgress;
                              cy = l.y + (r.y - l.y) * tr.edgeProgress;
                            }
                          }
                        }
                      } else if (tr.assignedTrackId) {
                        const st = STATION_TRACKS.find((s) => s.id === tr.assignedTrackId);
                        if (st) {
                          cx = (st.xStart + st.xEnd) / 2;
                          cy = (st.y + (st.yEnd ?? st.y)) / 2;
                        }
                      }
                      if (cx === 0 && cy === 0) return null;
                      return (
                        <g key={tr.id} transform={`translate(${cx}, ${cy})`}>
                          <rect
                            x={-34}
                            y={-9}
                            width={68}
                            height={18}
                            rx={4}
                            fill={tr.status === 'SHUNTING' ? '#2563EB' : '#0F766E'}
                            stroke="#FFFFFF"
                            strokeWidth={1}
                          />
                          <text
                            x={0}
                            y={3.5}
                            textAnchor="middle"
                            fontSize={9}
                            fontWeight={700}
                            fill="#FFFFFF"
                            className="font-mono-tabular"
                          >
                            {tr.number}
                          </text>
                        </g>
                      );
                    })}
                </svg>
              ) : (
                <div className="flex items-center justify-center h-full text-xs text-slate-500">
                  Még nincs rögzített állapotkép.
                </div>
              )}

              {currentFrame && (
                <div
                  className={`absolute top-2.5 left-2.5 px-2.5 py-1 rounded border text-xs font-mono-tabular font-semibold ${
                    isDark
                      ? 'bg-slate-900/90 border-slate-700 text-slate-100'
                      : 'bg-white/90 border-stone-300 text-slate-900'
                  }`}
                >
                  {formatClock(shiftStartSec + currentFrame.timeSec)}
                  {currentFrame.label ? ` · ${currentFrame.label}` : ''}
                </div>
              )}
            </div>

            {/* Scrubber Bar */}
            <div className="flex items-center gap-3">
              <button
                type="button"
                disabled={snapshots.length <= 1}
                onClick={() => {
                  if (frameIdx >= snapshots.length - 1) setFrameIdx(0);
                  setIsPlaying((p) => !p);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap ${
                  isDark
                    ? 'bg-slate-800 border-slate-700 text-white hover:bg-slate-700'
                    : 'bg-white border-stone-300 text-slate-900 hover:bg-stone-100'
                }`}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Szünet' : 'Lejátszás'}</span>
              </button>

              <input
                type="range"
                min={0}
                max={Math.max(0, snapshots.length - 1)}
                value={frameIdx}
                onChange={(e) => {
                  setIsPlaying(false);
                  setFrameIdx(Number(e.target.value));
                }}
                className="flex-1 accent-emerald-600 cursor-pointer"
                aria-label="Idővonal"
              />

              <span className="font-mono-tabular text-xs shrink-0">
                {frameIdx + 1} / {Math.max(1, snapshots.length)}
              </span>
            </div>
          </div>

          {/* Right: Filterable EBO Event & Audit Log */}
          <div
            className={`lg:col-span-5 flex flex-col border-t lg:border-t-0 lg:border-l min-h-0 ${
              isDark ? 'border-slate-800' : 'border-stone-300'
            }`}
          >
            <div
              className={`flex items-center justify-between px-4 py-2.5 border-b ${
                isDark ? 'border-slate-800' : 'border-stone-300'
              }`}
            >
              <span className="text-xs font-semibold">Műveleti és biztonsági napló</span>
              <div className="flex items-center gap-1">
                {(
                  [
                    { id: 'ALL', label: 'Összes' },
                    { id: 'SECURITY', label: 'Biztonsági' },
                    { id: 'FAULT', label: 'Zavar' },
                    { id: 'TRAFFIC', label: 'Forgalom' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLogFilter(tab.id)}
                    className={`px-2 py-0.5 text-[11px] font-medium rounded transition-colors ${
                      logFilter === tab.id
                        ? isDark
                          ? 'bg-slate-700 text-white'
                          : 'bg-slate-900 text-white'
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

            <div className="flex-1 overflow-auto p-3.5 space-y-2 text-xs">
              {filteredLogs.length === 0 ? (
                <div className={isDark ? 'text-slate-500' : 'text-slate-400'}>
                  Nincs bejegyzés ebben a szűrőben.
                </div>
              ) : (
                filteredLogs.map((entry) => (
                  <div
                    key={entry.id}
                    className={`flex items-start gap-2 pb-1.5 border-b last:border-b-0 ${
                      isDark ? 'border-slate-800/70' : 'border-stone-200'
                    }`}
                  >
                    <span className={`font-mono-tabular text-[11px] shrink-0 ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                      {formatClock(shiftStartSec + entry.timeSec)}
                    </span>
                    <div className="flex-1 leading-snug">
                      {entry.securityCounter !== undefined && (
                        <span className="font-mono-tabular font-semibold text-amber-500 mr-1.5">
                          #{String(entry.securityCounter).padStart(4, '0')}
                        </span>
                      )}
                      <span>{entry.message}</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
