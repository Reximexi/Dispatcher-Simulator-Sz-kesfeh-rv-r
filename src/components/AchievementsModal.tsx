import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  CalendarCheck,
  Check,
  Clock,
  Fuel,
  GitFork,
  Link2,
  Package,
  Radio,
  Route,
  TrainFront,
  Trophy,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import {
  ACHIEVEMENTS,
  AchievementCategory,
  AchievementDef,
  AchievementStore,
  getAchievementProgressValue,
} from '../data/achievements';
import { ThemeMode } from '../types/railway';

interface AchievementsModalProps {
  theme: ThemeMode;
  store: AchievementStore;
  onClose: () => void;
}

type FilterKey = 'ALL' | 'UNLOCKED' | 'LOCKED' | AchievementCategory;

export function renderAchievementIcon(
  iconKey: AchievementDef['iconKey'],
  className = 'w-4 h-4'
): React.ReactNode {
  switch (iconKey) {
    case 'route':
      return <Route className={className} />;
    case 'train':
      return <TrainFront className={className} />;
    case 'trophy':
      return <Trophy className={className} />;
    case 'clock':
      return <Clock className={className} />;
    case 'shunt':
      return <ArrowLeftRight className={className} />;
    case 'split':
      return <GitFork className={className} />;
    case 'couple':
      return <Link2 className={className} />;
    case 'fuel':
      return <Fuel className={className} />;
    case 'freight':
      return <Package className={className} />;
    case 'wrench':
      return <Wrench className={className} />;
    case 'signal':
      return <Radio className={className} />;
    case 'users':
      return <Users className={className} />;
    case 'award':
      return <Award className={className} />;
    case 'calendar':
      return <CalendarCheck className={className} />;
  }
}

function formatUnlockDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString('hu-HU', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    });
  } catch {
    return '';
  }
}

export const AchievementsModal: React.FC<AchievementsModalProps> = ({
  theme,
  store,
  onClose,
}) => {
  const isDark = theme === 'dark';
  const [filter, setFilter] = useState<FilterKey>('ALL');

  const unlockedCount = useMemo(
    () => ACHIEVEMENTS.filter((a) => Boolean(store.unlocked[a.id])).length,
    [store.unlocked]
  );
  const completionPct = Math.round((unlockedCount / ACHIEVEMENTS.length) * 100);

  const visibleAchievements = useMemo(() => {
    return ACHIEVEMENTS.filter((a) => {
      const isUnlocked = Boolean(store.unlocked[a.id]);
      if (filter === 'UNLOCKED') return isUnlocked;
      if (filter === 'LOCKED') return !isUnlocked;
      if (
        filter === 'TRAFFIC' ||
        filter === 'SHUNT_TECH' ||
        filter === 'SAFETY' ||
        filter === 'MASTERY'
      ) {
        return a.category === filter;
      }
      return true;
    });
  }, [filter, store.unlocked]);

  const filterButtons: Array<{ key: FilterKey; label: string }> = [
    { key: 'ALL', label: 'Összes' },
    { key: 'UNLOCKED', label: 'Feloldva' },
    { key: 'LOCKED', label: 'Hátralévő' },
    { key: 'TRAFFIC', label: 'Forgalom' },
    { key: 'SHUNT_TECH', label: 'Tolatás' },
    { key: 'SAFETY', label: 'Biztonság' },
    { key: 'MASTERY', label: 'Műszakok' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        className={`w-full max-w-3xl max-h-[88vh] flex flex-col rounded-xl border overflow-hidden ${
          isDark
            ? 'bg-[#131C26] border-slate-700 text-slate-100'
            : 'bg-[#F8F7F4] border-stone-300 text-slate-900'
        }`}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-500/20 shrink-0">
          <div className="flex items-center gap-2.5">
            <Trophy className="w-5 h-5 text-amber-500 shrink-0" />
            <div>
              <h2 className="text-lg font-bold font-display">
                Szolgálati teljesítmények
              </h2>
              <p
                className={`text-xs font-mono-tabular ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                {unlockedCount} / {ACHIEVEMENTS.length} teljesítve · {completionPct}% · Összes lekezelt vonat: {store.stats.trainsDispatched}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-500/15 transition-colors"
            aria-label="Bezárás"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Overall Progress + Filter Bar */}
        <div className="px-6 pt-4 pb-3 space-y-3 border-b border-slate-500/15 shrink-0">
          <div
            className={`w-full h-2 rounded-full overflow-hidden ${
              isDark ? 'bg-slate-800' : 'bg-stone-200'
            }`}
          >
            <div
              className="h-full bg-emerald-600 transition-all duration-300"
              style={{ width: `${completionPct}%` }}
            />
          </div>

          <div
            className={`flex flex-wrap items-center gap-1 p-1 rounded-lg border ${
              isDark
                ? 'bg-slate-900/70 border-slate-800'
                : 'bg-stone-200/70 border-stone-300'
            }`}
          >
            {filterButtons.map((btn) => (
              <button
                key={btn.key}
                type="button"
                onClick={() => setFilter(btn.key)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  filter === btn.key
                    ? isDark
                      ? 'bg-slate-700 text-white'
                      : 'bg-white text-slate-900 shadow-xs'
                    : isDark
                    ? 'text-slate-400 hover:text-slate-200'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {btn.label}
              </button>
            ))}
          </div>
        </div>

        {/* List */}
        <div className="flex-1 overflow-auto p-6">
          {visibleAchievements.length === 0 ? (
            <div
              className={`text-center py-10 text-sm ${
                isDark ? 'text-slate-400' : 'text-slate-500'
              }`}
            >
              Ebben a szűrésben jelenleg nincs megjeleníthető teljesítmény.
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              {visibleAchievements.map((def) => {
                const unlock = store.unlocked[def.id];
                const isUnlocked = Boolean(unlock);
                const rawVal = getAchievementProgressValue(def.id, store.stats);
                const cappedVal = isUnlocked
                  ? def.target
                  : Math.min(def.target, rawVal);
                const pct = Math.min(
                  100,
                  Math.round((cappedVal / def.target) * 100)
                );

                return (
                  <div
                    key={def.id}
                    className={`rounded-lg border p-4 flex flex-col justify-between gap-3 transition-colors ${
                      isUnlocked
                        ? isDark
                          ? 'bg-emerald-950/25 border-emerald-700/60'
                          : 'bg-emerald-50/70 border-emerald-300'
                        : isDark
                        ? 'bg-slate-900/50 border-slate-800'
                        : 'bg-white border-stone-300'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <div
                        className={`w-9 h-9 rounded-lg flex items-center justify-center shrink-0 border ${
                          isUnlocked
                            ? isDark
                              ? 'bg-emerald-600/20 border-emerald-500/40 text-emerald-300'
                              : 'bg-emerald-100 border-emerald-300 text-emerald-800'
                            : isDark
                            ? 'bg-slate-800 border-slate-700 text-slate-400'
                            : 'bg-stone-100 border-stone-300 text-slate-500'
                        }`}
                      >
                        {renderAchievementIcon(def.iconKey, 'w-4 h-4')}
                      </div>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-sm font-bold font-display truncate">
                            {def.title}
                          </h3>
                          {isUnlocked && (
                            <Check
                              className={`w-4 h-4 shrink-0 ${
                                isDark ? 'text-emerald-400' : 'text-emerald-700'
                              }`}
                              aria-label="Teljesítve"
                            />
                          )}
                        </div>
                        <p
                          className={`text-xs leading-relaxed ${
                            isDark ? 'text-slate-300' : 'text-slate-600'
                          }`}
                        >
                          {def.description}
                        </p>
                      </div>
                    </div>

                    <div className="space-y-1.5 pt-1">
                      <div
                        className={`flex items-center justify-between text-[11px] font-mono-tabular ${
                          isDark ? 'text-slate-400' : 'text-slate-500'
                        }`}
                      >
                        <span>{def.categoryLabel}</span>
                        <span>
                          {isUnlocked && unlock
                            ? `Teljesítve · ${formatUnlockDate(unlock.unlockedAt)}`
                            : `${cappedVal} / ${def.target}`}
                        </span>
                      </div>
                      {!isUnlocked && def.target > 1 && (
                        <div
                          className={`w-full h-1.5 rounded-full overflow-hidden ${
                            isDark ? 'bg-slate-800' : 'bg-stone-200'
                          }`}
                        >
                          <div
                            className="h-full bg-amber-500 transition-all duration-300"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
