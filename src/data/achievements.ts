export type AchievementId =
  | 'first_route'
  | 'smooth_dispatch_10'
  | 'veteran_dispatch_50'
  | 'punctual_streak_10'
  | 'shunt_master'
  | 'flirt_split'
  | 'flirt_couple'
  | 'diesel_refuel'
  | 'freight_corridor'
  | 'fault_responder'
  | 'call_on_pro'
  | 'peak_commander'
  | 'manual_shift_grade_a'
  | 'full_day_hero';

export type AchievementCategory = 'TRAFFIC' | 'SHUNT_TECH' | 'SAFETY' | 'MASTERY';

export interface AchievementDef {
  id: AchievementId;
  title: string;
  description: string;
  category: AchievementCategory;
  categoryLabel: string;
  target: number;
  iconKey:
    | 'route'
    | 'train'
    | 'trophy'
    | 'clock'
    | 'shunt'
    | 'split'
    | 'couple'
    | 'fuel'
    | 'freight'
    | 'wrench'
    | 'signal'
    | 'users'
    | 'award'
    | 'calendar';
}

export interface AchievementUnlockInfo {
  unlockedAt: string;
  shiftId?: string;
}

export interface AchievementStats {
  routesLocked: number;
  trainsDispatched: number;
  onTimeStreak: number;
  bestOnTimeStreak: number;
  shuntsCompleted: number;
  flirtSplits: number;
  flirtCouples: number;
  refuelsCompleted: number;
  freightDispatched: number;
  faultsResolved: number;
  callOnUsed: number;
  peakTrainsDispatched: number;
  gradeAShifts: number;
  fullDayCompleted: number;
}

export interface AchievementStore {
  unlocked: Partial<Record<AchievementId, AchievementUnlockInfo>>;
  stats: AchievementStats;
}

export const STORAGE_KEY_ACHIEVEMENTS = 'sfv_forgalmi_achievements_v1';

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first_route',
    title: 'Első vágányút',
    description: 'Állíts be és zárj le sikeresen egy vonat- vagy tolatási vágányutat.',
    category: 'TRAFFIC',
    categoryLabel: 'Forgalom',
    target: 1,
    iconKey: 'route',
  },
  {
    id: 'smooth_dispatch_10',
    title: 'Ütemes forgalomirányító',
    description: 'Közlekedtess át vagy indíts el sikeresen 10 vonatot.',
    category: 'TRAFFIC',
    categoryLabel: 'Forgalom',
    target: 10,
    iconKey: 'train',
  },
  {
    id: 'veteran_dispatch_50',
    title: 'Csomóponti veterán',
    description: 'Közlekedtess le sikeresen összesen 50 vonatot Székesfehérváron.',
    category: 'MASTERY',
    categoryLabel: 'Műszakok',
    target: 50,
    iconKey: 'trophy',
  },
  {
    id: 'punctual_streak_10',
    title: 'Menetrendi pontosság',
    description: 'Indíts vagy közlekedtess 10 vonatot egymás után 60 mp-en belüli késéssel.',
    category: 'TRAFFIC',
    categoryLabel: 'Forgalom',
    target: 10,
    iconKey: 'clock',
  },
  {
    id: 'peak_commander',
    title: 'Csúcsidős forgalmista',
    description: 'Kezelj le 8 vonatot csúcsidős utasforgalom (06–09 / 14–19 óra) alatt.',
    category: 'TRAFFIC',
    categoryLabel: 'Forgalom',
    target: 8,
    iconKey: 'users',
  },
  {
    id: 'shunt_master',
    title: 'Tolatásvezető',
    description: 'Hajts végre sikeresen 5 tolatási mozgást az állomási és mellékvágányokon.',
    category: 'SHUNT_TECH',
    categoryLabel: 'Tolatás és műszak',
    target: 5,
    iconKey: 'shunt',
  },
  {
    id: 'flirt_split',
    title: 'Egységbontás a Kertin',
    description: 'Kapcsolj le egy felesleges FLIRT egységet és tárold le a Kerti vágányra.',
    category: 'SHUNT_TECH',
    categoryLabel: 'Tolatás és műszak',
    target: 1,
    iconKey: 'split',
  },
  {
    id: 'flirt_couple',
    title: 'Csúcsidős rácsatolás',
    description: 'Csatolj rá egy tartalék FLIRT egységet egy induló motorvonatra.',
    category: 'SHUNT_TECH',
    categoryLabel: 'Tolatás és műszak',
    target: 1,
    iconKey: 'couple',
  },
  {
    id: 'diesel_refuel',
    title: 'Gázolaj-utánpótlás',
    description: 'Tankolj meg egy dízelmozdonyt vagy motorkocsit az Üzemanyagkúton (TKUT).',
    category: 'SHUNT_TECH',
    categoryLabel: 'Tolatás és műszak',
    target: 1,
    iconKey: 'fuel',
  },
  {
    id: 'freight_corridor',
    title: 'Teherforgalmi mester',
    description: 'Fogadj és indíts sikeresen 5 tehervonatot a tehervágányokon.',
    category: 'TRAFFIC',
    categoryLabel: 'Forgalom',
    target: 5,
    iconKey: 'freight',
  },
  {
    id: 'fault_responder',
    title: 'Üzemzavar-elhárító',
    description: 'Szüntess meg 3 zavart szakszolgálattal, TSZ-alaphelyzettel vagy sorompó-nyugtázással.',
    category: 'SAFETY',
    categoryLabel: 'Biztonság',
    target: 3,
    iconKey: 'wrench',
  },
  {
    id: 'call_on_pro',
    title: 'Hívójelzéses áthaladás',
    description: 'Használj biztonsági számlálós Hívójelzést jelzőzavar esetén.',
    category: 'SAFETY',
    categoryLabel: 'Biztonság',
    target: 1,
    iconKey: 'signal',
  },
  {
    id: 'manual_shift_grade_a',
    title: 'I. osztályú szolgálattevő',
    description: 'Zárj le egy teljes műszakot legalább 90%-os menetrendi pontossággal.',
    category: 'MASTERY',
    categoryLabel: 'Műszakok',
    target: 1,
    iconKey: 'award',
  },
  {
    id: 'full_day_hero',
    title: '24 órás őrség',
    description: 'Teljesítsd a teljes 24 órás székesfehérvári napi menetrendet.',
    category: 'MASTERY',
    categoryLabel: 'Műszakok',
    target: 1,
    iconKey: 'calendar',
  },
];

export const ACHIEVEMENTS_MAP = new Map(ACHIEVEMENTS.map((a) => [a.id, a]));

export function createEmptyAchievementStore(): AchievementStore {
  return {
    unlocked: {},
    stats: {
      routesLocked: 0,
      trainsDispatched: 0,
      onTimeStreak: 0,
      bestOnTimeStreak: 0,
      shuntsCompleted: 0,
      flirtSplits: 0,
      flirtCouples: 0,
      refuelsCompleted: 0,
      freightDispatched: 0,
      faultsResolved: 0,
      callOnUsed: 0,
      peakTrainsDispatched: 0,
      gradeAShifts: 0,
      fullDayCompleted: 0,
    },
  };
}

export function loadAchievements(): AchievementStore {
  const fallback = createEmptyAchievementStore();
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ACHIEVEMENTS);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<AchievementStore>;
    return {
      unlocked: parsed.unlocked ?? {},
      stats: {
        ...fallback.stats,
        ...(parsed.stats ?? {}),
      },
    };
  } catch {
    return fallback;
  }
}

export function saveAchievements(store: AchievementStore): void {
  try {
    localStorage.setItem(STORAGE_KEY_ACHIEVEMENTS, JSON.stringify(store));
  } catch {
    // Ignore storage quota errors
  }
}

export function getAchievementProgressValue(
  id: AchievementId,
  stats: AchievementStats
): number {
  switch (id) {
    case 'first_route':
      return stats.routesLocked;
    case 'smooth_dispatch_10':
    case 'veteran_dispatch_50':
      return stats.trainsDispatched;
    case 'punctual_streak_10':
      return stats.bestOnTimeStreak;
    case 'peak_commander':
      return stats.peakTrainsDispatched;
    case 'shunt_master':
      return stats.shuntsCompleted;
    case 'flirt_split':
      return stats.flirtSplits;
    case 'flirt_couple':
      return stats.flirtCouples;
    case 'diesel_refuel':
      return stats.refuelsCompleted;
    case 'freight_corridor':
      return stats.freightDispatched;
    case 'fault_responder':
      return stats.faultsResolved;
    case 'call_on_pro':
      return stats.callOnUsed;
    case 'manual_shift_grade_a':
      return stats.gradeAShifts;
    case 'full_day_hero':
      return stats.fullDayCompleted;
  }
}

export function evaluateAchievements(
  prevStore: AchievementStore,
  patchStats: (prev: AchievementStats) => AchievementStats,
  shiftId?: string
): {
  nextStore: AchievementStore;
  newlyUnlocked: AchievementDef[];
} {
  const nextStats = patchStats(prevStore.stats);
  const nextUnlocked = { ...prevStore.unlocked };
  const newlyUnlocked: AchievementDef[] = [];
  const nowIso = new Date().toISOString();

  for (const def of ACHIEVEMENTS) {
    if (nextUnlocked[def.id]) continue;
    const progress = getAchievementProgressValue(def.id, nextStats);
    if (progress >= def.target) {
      nextUnlocked[def.id] = {
        unlockedAt: nowIso,
        shiftId,
      };
      newlyUnlocked.push(def);
    }
  }

  return {
    nextStore: {
      unlocked: nextUnlocked,
      stats: nextStats,
    },
    newlyUnlocked,
  };
}
