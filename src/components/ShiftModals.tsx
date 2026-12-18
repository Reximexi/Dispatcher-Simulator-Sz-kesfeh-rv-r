import React from 'react';
import {
  Award,
  BookOpen,
  Play,
  RotateCcw,
  TrainFront,
  Trophy,
  X,
} from 'lucide-react';
import { SHIFTS } from '../data/timetables';
import { ShiftDefinition, ShiftRecord, ThemeMode } from '../types/railway';

interface TitleMenuProps {
  theme: ThemeMode;
  records: Record<string, ShiftRecord>;
  achievementsUnlockedCount?: number;
  achievementsTotalCount?: number;
  onStartShift: (shift: ShiftDefinition) => void;
  onOpenGuide: () => void;
  onOpenAchievements?: () => void;
}

export const TitleMenu: React.FC<TitleMenuProps> = ({
  theme,
  records,
  achievementsUnlockedCount = 0,
  achievementsTotalCount = 14,
  onStartShift,
  onOpenGuide,
  onOpenAchievements,
}) => {
  const isDark = theme === 'dark';

  return (
    <div
      className={`flex-1 overflow-auto px-6 py-10 ${
        isDark ? 'bg-[#0B1117] text-slate-100' : 'bg-[#ECE9E2] text-slate-900'
      }`}
    >
      <div className="max-w-5xl mx-auto space-y-10">
        {/* Hero Intro */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
            <div className="space-y-3">
              <div className={`text-xs font-medium tracking-wide ${isDark ? 'text-emerald-400' : 'text-emerald-800'}`}>
                Valós MÁV-menetrend alapú forgalmi szolgálattevő játék · Vonalak: 5 · 6 · 20 · 29 · 30 · 44 · 45
              </div>
              <h1 className="text-3xl sm:text-4xl font-bold tracking-tight font-display [text-wrap:balance]">
                Dispatcher Simulator: Székesfehérvár
              </h1>
              <p className={`text-base leading-relaxed max-w-2xl ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                Irányítsd a Dunántúl egyik legforgalmasabb vasúti csomópontját valósághű torzított helyszínrajzon! Állíts bejárati és kijárati vágányutakat, figyelj a vágányok hasznos hosszára, és tartsd a menetrendet a főváros, a Balaton két partja, Veszprém, Komárom és Sárbogárd között.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onStartShift(SHIFTS[0])}
                className={`inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                    : 'bg-emerald-700 text-white hover:bg-emerald-800'
                }`}
              >
                <Play className="w-4 h-4" />
                <span>Azonnali műszak indítása</span>
              </button>
              <button
                type="button"
                onClick={onOpenGuide}
                className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  isDark
                    ? 'bg-[#131C26] border-slate-700 text-slate-200 hover:bg-slate-800'
                    : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                }`}
              >
                <BookOpen className="w-4 h-4" />
                <span>Kezelési útmutató</span>
              </button>
              {onOpenAchievements && (
                <button
                  type="button"
                  onClick={onOpenAchievements}
                  className={`inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                    isDark
                      ? 'bg-[#131C26] border-slate-700 text-slate-200 hover:bg-slate-800'
                      : 'bg-white border-stone-300 text-slate-800 hover:bg-stone-100'
                  }`}
                >
                  <Trophy className="w-4 h-4 text-amber-500" />
                  <span>
                    Teljesítmények ({achievementsUnlockedCount}/{achievementsTotalCount})
                  </span>
                </button>
              )}
            </div>
          </div>

          {/* Reference Map Preview Card */}
          <div
            className={`lg:col-span-5 rounded-xl border overflow-hidden flex flex-col ${
              isDark ? 'bg-[#131C26] border-slate-800' : 'bg-[#F8F7F4] border-stone-300'
            }`}
          >
            <div className="relative h-48 lg:h-full min-h-[190px] bg-[#ECE9E2]">
              <img
                src="/assets/aistudio/sfv1_74741a0c.png"
                alt="Székesfehérvár vasútállomás torzított helyszínrajza"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover object-center"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent flex items-end p-4">
                <div className="text-white">
                  <div className="text-xs font-mono-tabular text-emerald-300">
                    01–26. vágány · Maroshegy mh. · Kerti vágányok
                  </div>
                  <div className="text-sm font-semibold font-display mt-0.5">
                    Teljes torzított vágányhálózat
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Shift Selection Grid */}
        <div className="space-y-4">
          <div className="flex items-baseline justify-between border-b pb-2 border-slate-500/20">
            <h2 className="text-lg font-semibold font-display">Választható szolgálati műszakok</h2>
            <span className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
              {SHIFTS.length} menetrendi forgatókönyv
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {SHIFTS.map((shift) => {
              const rec = records[shift.id];
              return (
                <div
                  key={shift.id}
                  className={`rounded-xl border p-5 flex flex-col justify-between gap-4 transition-colors ${
                    isDark
                      ? 'bg-[#131C26] border-slate-800 hover:border-slate-700'
                      : 'bg-[#F8F7F4] border-stone-300 hover:border-stone-400'
                  }`}
                >
                  <div className="space-y-2.5">
                    <div className={`text-xs font-medium ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      <span
                        className={
                          shift.difficulty === 'Nehéz'
                            ? isDark
                              ? 'text-red-400 font-semibold'
                              : 'text-red-700 font-semibold'
                            : shift.difficulty === 'Közepes'
                            ? isDark
                              ? 'text-amber-400 font-semibold'
                              : 'text-amber-800 font-semibold'
                            : isDark
                            ? 'text-emerald-400 font-semibold'
                            : 'text-emerald-700 font-semibold'
                        }
                      >
                        {shift.difficulty}
                      </span>
                      {' · '}
                      <span className="font-mono-tabular">{shift.subtitle}</span>
                    </div>

                    <h3 className="text-base font-bold font-display">{shift.title}</h3>

                    <p className={`text-xs leading-relaxed ${isDark ? 'text-slate-300' : 'text-slate-600'}`}>
                      {shift.description}
                    </p>
                  </div>

                  <div className="space-y-3 pt-2 border-t border-slate-500/15">
                    {rec ? (
                      <div className={`text-xs font-mono-tabular ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
                        Rekord: {rec.bestScore} pont · {rec.bestPunctuality}% pontosság ({rec.grade})
                      </div>
                    ) : (
                      <div className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-500'}`}>
                        Még nincs teljesített eredmény
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={() => onStartShift(shift)}
                      className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
                        isDark
                          ? 'bg-slate-800 text-white hover:bg-emerald-600'
                          : 'bg-slate-900 text-white hover:bg-emerald-700'
                      }`}
                    >
                      <TrainFront className="w-3.5 h-3.5" />
                      <span>Műszak indítása</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
};

interface GuideModalProps {
  theme: ThemeMode;
  onClose: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({ theme, onClose }) => {
  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        className={`w-full max-w-3xl max-h-[88vh] overflow-auto rounded-xl border p-6 space-y-5 ${
          isDark
            ? 'bg-[#131C26] border-slate-700 text-slate-100'
            : 'bg-[#F8F7F4] border-stone-300 text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between border-b pb-3 border-slate-500/20">
          <h2 className="text-xl font-bold font-display">Forgalmi szolgálattevői útmutató</h2>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-slate-500/15"
            aria-label="Bezárás"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="space-y-4 text-sm leading-relaxed">
          <div className="space-y-1.5">
            <h3 className="font-semibold font-display text-base">1. Vágányutak állítása (Kezdőpont → Végpont)</h3>
            <p className={isDark ? 'text-slate-300' : 'text-slate-700'}>
              Kattints egy bejárati jelzőre (<strong>A, B, C, D, KR, J, H, G, FJ1</strong>) a térképen, majd kattints a kívánt fogadó vágányra (<strong>01–15</strong>). A biztosítóberendezés automatikusan átállítja és lezárja a szükséges váltókat (zöld vágányút), és szabadra állítja a jelzőt.
            </p>
            <p className={isDark ? 'text-slate-300' : 'text-slate-700'}>
              Kijárathoz kattints az állomási kijárati jelzőre (<strong>K1–K15, K9a, KCS</strong> balra, vagy <strong>V1–V15, V9a</strong> jobbra), majd kattints a cél vonal végpontjára (pl. <strong>30-K-bal, 30-V-jobb, 30S-V, 20-V, 5-V, 45-K</strong>). Áthaladó tehervonathoz a bejárati jelzőtől (pl. <strong>B</strong>) közvetlenül a távozás vonalára (pl. <strong>20-V</strong>) kattintva egyben áthaladó vágányút is létrehozható. A menetrendi táblázat egy sorára kattintva a jobb oldali kezelőpanelen egyetlen gombnyomással is beállíthatod a javasolt vágányutat.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-semibold font-display text-base">2. Vágányhossz és peronok szabálya</h3>
            <p className={isDark ? 'text-slate-300' : 'text-slate-700'}>
              A hosszú tehervonatok (500–640 m) csak a hosszú vágányokon (<strong>10–15</strong> vagy szükség esetén <strong>04–06</strong>) férnek el. A <strong>07. (164 m)</strong> és a <strong>08. (115 m)</strong> vágány kivételével az állomás minden vágánya képes befogadni akár <strong>3 csatolt FLIRT (232 m)</strong> vagy <strong>2 csatolt KISS (312 m)</strong> motorvonatot is; a <strong>06.</strong> és a <strong>09.</strong> vágány közös peronnal rendelkezik.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-semibold font-display text-base">3. Kétvágányú pályák és helyes vágány</h3>
            <p className={isDark ? 'text-slate-300' : 'text-slate-700'}>
              Magyarországon jobb oldali közlekedés van érvényben: Budapest felől a <strong>30-K-jobb (B)</strong> ágon érkeznek és a <strong>30-K-bal</strong> ágon indulnak a vonatok. Siófok/Maroshegy felől a <strong>30-V-bal (J)</strong> vágányon érkeznek, és a <strong>30-V-jobb</strong> vágányon indulnak.
            </p>
          </div>

          <div className="space-y-1.5">
            <h3 className="font-semibold font-display text-base">4. Elektra-2 / EBO 2 elektronikus biztosítóberendezési funkciók</h3>
            <p className={isDark ? 'text-slate-300' : 'text-slate-700'}>
              <strong>Tolatási vágányút (kék):</strong> Tolatás módban vagy az állomáson álló vonatra kattintva a szerelvények kétirányú kihúzással átállíthatók másik vágányra. <strong>Vágányút-tárolás:</strong> Foglalt útvonal esetén előválasztható a következő menet, amely szabaddá váláskor automatikusan beáll.
            </p>
            <p className={isDark ? 'text-slate-300' : 'text-slate-700'}>
              <strong>Biztonságkritikus parancsok (#számlálóval):</strong> Jelző- vagy tengelyszámláló-zavar esetén <strong>Hívójelzéssel</strong> (villogó fehér fény) vagy <strong>Tengelyszámláló alaphelyzetbe állítással</strong> biztosítható a forgalom. Lezárt vágányút menet közbeni visszavonásához számlált, időzített <strong>Kényszeroldás</strong> indítható. A vágányok, váltók és jelzők szoftveresen <strong>kizárhatók</strong>, a maroshegyi <strong>AS-V5m / AS-V5h útátjáró sorompók</strong> automatikusan vagy kézzel zárhatók, a <strong>KÖFI távvezérlés</strong> és a <strong>Visszajátszás</strong> pedig bármikor elérhető a kezelőpultról.
            </p>
          </div>

          <div className="space-y-2 pt-1">
            <h3 className="font-semibold font-display text-base">Eredeti referencia helyszínrajz</h3>
            <div className="rounded-lg border border-slate-500/25 overflow-hidden bg-[#ECE9E2]">
              <img
                src="/assets/aistudio/sfv1_74741a0c.png"
                alt="Székesfehérvár referencia torzított helyszínrajz"
                referrerPolicy="no-referrer"
                className="w-full h-auto"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

interface RecordsModalProps {
  theme: ThemeMode;
  records: Record<string, ShiftRecord>;
  onClose: () => void;
}

export const RecordsModal: React.FC<RecordsModalProps> = ({
  theme,
  records,
  onClose,
}) => {
  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div
        className={`w-full max-w-xl rounded-xl border p-6 space-y-5 ${
          isDark
            ? 'bg-[#131C26] border-slate-700 text-slate-100'
            : 'bg-[#F8F7F4] border-stone-300 text-slate-900'
        }`}
      >
        <div className="flex items-center justify-between border-b pb-3 border-slate-500/20">
          <div className="flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-500" />
            <h2 className="text-lg font-bold font-display">Szolgálati rekordok</h2>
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

        <div className="space-y-3">
          {SHIFTS.map((shift) => {
            const rec = records[shift.id];
            return (
              <div
                key={shift.id}
                className={`p-3.5 rounded-lg border flex items-center justify-between gap-4 ${
                  isDark ? 'border-slate-800 bg-slate-900/50' : 'border-stone-300 bg-white'
                }`}
              >
                <div>
                  <div className="font-semibold text-sm font-display">{shift.title}</div>
                  <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>
                    {shift.difficulty} · {shift.trains.length} vonat
                  </div>
                </div>
                {rec ? (
                  <div className="text-right font-mono-tabular">
                    <div className="text-sm font-bold text-emerald-500">{rec.bestScore} pont</div>
                    <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-600'}`}>
                      {rec.bestPunctuality}% · {rec.grade}
                    </div>
                  </div>
                ) : (
                  <div className={`text-xs ${isDark ? 'text-slate-500' : 'text-slate-400'}`}>
                    Nincs eredmény
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

interface ShiftCompleteModalProps {
  theme: ThemeMode;
  shift: ShiftDefinition;
  score: number;
  punctualityPct: number;
  completedCount: number;
  totalDelayMin: number;
  grade: string;
  onOpenAchievements?: () => void;
  onRestart: () => void;
  onBackToMenu: () => void;
}

export const ShiftCompleteModal: React.FC<ShiftCompleteModalProps> = ({
  theme,
  shift,
  score,
  punctualityPct,
  completedCount,
  totalDelayMin,
  grade,
  onOpenAchievements,
  onRestart,
  onBackToMenu,
}) => {
  const isDark = theme === 'dark';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4">
      <div
        className={`w-full max-w-lg rounded-xl border p-6 space-y-6 ${
          isDark
            ? 'bg-[#131C26] border-slate-700 text-slate-100'
            : 'bg-[#F8F7F4] border-stone-300 text-slate-900'
        }`}
      >
        <div className="space-y-1">
          <div className={`text-xs font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>
            Műszak lezárva · {shift.title}
          </div>
          <h2 className="text-2xl font-bold font-display">Szolgálati értékelés: {grade}</h2>
        </div>

        <div className="grid grid-cols-2 gap-3 font-mono-tabular">
          <div className={`p-3.5 rounded-lg border ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-stone-300 bg-white'}`}>
            <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Összpontszám</div>
            <div className="text-2xl font-bold mt-1">{score}</div>
          </div>
          <div className={`p-3.5 rounded-lg border ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-stone-300 bg-white'}`}>
            <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Pontosság</div>
            <div className="text-2xl font-bold mt-1 text-emerald-500">{punctualityPct}%</div>
          </div>
          <div className={`p-3.5 rounded-lg border ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-stone-300 bg-white'}`}>
            <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Közlekedett vonat</div>
            <div className="text-xl font-bold mt-1">
              {completedCount} / {shift.trains.length}
            </div>
          </div>
          <div className={`p-3.5 rounded-lg border ${isDark ? 'border-slate-800 bg-slate-900/60' : 'border-stone-300 bg-white'}`}>
            <div className={`text-xs ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Összes késés</div>
            <div className="text-xl font-bold mt-1">{totalDelayMin} perc</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {onOpenAchievements && (
            <button
              type="button"
              onClick={onOpenAchievements}
              className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap mr-auto ${
                isDark
                  ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                  : 'border-stone-300 text-slate-800 hover:bg-stone-200'
              }`}
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>Teljesítmények</span>
            </button>
          )}
          <button
            type="button"
            onClick={onBackToMenu}
            className={`px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
              isDark
                ? 'border-slate-700 text-slate-200 hover:bg-slate-800'
                : 'border-stone-300 text-slate-800 hover:bg-stone-200'
            }`}
          >
            Műszakválasztó
          </button>
          <button
            type="button"
            onClick={onRestart}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              isDark
                ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                : 'bg-emerald-700 text-white hover:bg-emerald-800'
            }`}
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Műszak újraindítása</span>
          </button>
        </div>
      </div>
    </div>
  );
};
