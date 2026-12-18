import { ShiftDefinition, TrainScheduleItem } from '../types/railway';

const BASE_CLOCK_OFFSET = 30 * 60; // 00:30:00 shift start for full 24h day

function atTime(hh: number, mm: number, ss = 0): number {
  return hh * 3600 + mm * 60 + ss;
}

/**
 * Teljes 24 órás valós MÁV-menetrendi törzs Székesfehérvár állomásra (00:32 – 23:48).
 * Minden időpont az adott napon belüli valós óra:perc (másodpercben tárolva éjféltől).
 */
interface MasterTrainSpec {
  id: string;
  number: string;
  name: string;
  category: TrainScheduleItem['category'];
  rollingStock: NonNullable<TrainScheduleItem['rollingStock']>;
  emuModel?: TrainScheduleItem['emuModel'];
  unitCount?: number;
  propulsion?: TrainScheduleItem['propulsion'];
  locoRear?: boolean;
  carTypes?: string[];
  lengthMeters: number;
  originPortalId: string;
  destPortalId: string;
  preferredTrack: string;
  approachClockSec: number;
  arrivalClockSec: number;
  dwellSec: number;
  departureClockSec: number;
  turnaroundInfo?: string;
  nextServiceNumber?: string;
  nextServiceName?: string;
  nextServiceCategory?: TrainScheduleItem['category'];
  needsRefuel?: boolean;
  surplusFlirtUnits?: number;
  needsFlirtCouple?: boolean;
  shouldStableIfIdle?: boolean;
  isThrough?: boolean;
  notes: string;
}

function getDefaultRollingStock(
  category: TrainScheduleItem['category'],
  freightIdx = 0
): {
  rollingStock: NonNullable<TrainScheduleItem['rollingStock']>;
  propulsion: NonNullable<TrainScheduleItem['propulsion']>;
  carTypes?: string[];
} {
  if (category === 'TEHER') {
    const sets = [
      ['Eas', 'Zaes', 'Habbins'],
      ['Sgnss', 'Eanos', 'Res'],
      ['Faccns', 'Zaes', 'Habis'],
    ];
    return {
      rollingStock: 'FREIGHT',
      propulsion: freightIdx % 2 === 0 ? 'ELECTRIC' : 'DIESEL',
      carTypes: sets[freightIdx % sets.length],
    };
  }
  if (category === 'IC') {
    return {
      rollingStock: 'LOCO_PASSENGER',
      propulsion: 'ELECTRIC',
      carTypes: ['Apee', 'Bpee', 'Bdmpee'],
    };
  }
  if (category === 'SEBES') {
    return {
      rollingStock: 'LOCO_PASSENGER',
      propulsion: 'ELECTRIC',
      carTypes: ['Byee', 'Bd', 'Bhv'],
    };
  }
  return { rollingStock: 'EMU', propulsion: 'ELECTRIC' };
}

function buildMasterDailyTrains(): MasterTrainSpec[] {
  const list: MasterTrainSpec[] = [];
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}_${seq++}`;

  // 1. ÉJSZAKAI ÉS KORAI HAJNALI JÁRATOK (00:32 – 05:55)
  list.push(
    {
      id: nextId('N'),
      number: 'S30 4548',
      name: 'Éjszakai S30 (2× FLIRT)',
      category: 'S30',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 2,
      propulsion: 'ELECTRIC',
      lengthMeters: 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T02',
      approachClockSec: atTime(0, 30, 20),
      arrivalClockSec: atTime(0, 32),
      dwellSec: 180,
      departureClockSec: atTime(0, 39),
      notes: 'Az üzemkezdet első vonata: 00:32-kor érkezik Budapest-Déliről, forduló után visszatér.',
    },
    {
      id: nextId('F'),
      number: 'TEHER 44800',
      name: 'Éjszakai tehervonat',
      category: 'TEHER',
      ...getDefaultRollingStock('TEHER', 0),
      lengthMeters: 560,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_20V',
      preferredTrack: 'T11',
      approachClockSec: atTime(1, 52),
      arrivalClockSec: atTime(1, 55),
      dwellSec: 120,
      departureClockSec: atTime(2, 0),
      notes: 'Éjszakai tehervonat Ferencvárosból Veszprém (20-V) irányába.',
    },
    {
      id: nextId('E'),
      number: 'G44 4719',
      name: 'Hajnali személy (2× FLIRT)',
      category: 'SZEMELY',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 2,
      propulsion: 'ELECTRIC',
      lengthMeters: 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T02',
      approachClockSec: atTime(3, 7, 30),
      arrivalClockSec: atTime(3, 9),
      dwellSec: 120,
      departureClockSec: atTime(3, 14),
      notes: 'Első hajnali vonat Budapest-Déli felé: pontosan 03:14-kor indul.',
    },
    {
      id: nextId('E'),
      number: 'S30 4529',
      name: 'Hajnali S30 (KISS)',
      category: 'S30',
      rollingStock: 'EMU',
      emuModel: 'KISS',
      unitCount: 1,
      propulsion: 'ELECTRIC',
      lengthMeters: 156,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T03',
      approachClockSec: atTime(3, 37),
      arrivalClockSec: atTime(3, 39),
      dwellSec: 120,
      departureClockSec: atTime(3, 44),
      notes: 'Hajnali 6-részes emeletes KISS motorvonat Budapest-Déli felé 03:44-kor.',
    },
    {
      id: nextId('E'),
      number: 'G43 3517',
      name: 'G43 gyorsított (1× FLIRT)',
      category: 'G43',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 1,
      propulsion: 'ELECTRIC',
      lengthMeters: 77,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T01',
      approachClockSec: atTime(4, 7),
      arrivalClockSec: atTime(4, 9),
      dwellSec: 120,
      departureClockSec: atTime(4, 14),
      notes: 'Első G43 gyorsított személyvonat (1× FLIRT) Kőbánya-Kispest felé 04:14-kor.',
    },
    {
      id: nextId('KISZ6_RET'),
      number: 'KISZ 69403',
      name: '6-os vonali hajnali kiszolgáló',
      category: 'TEHER',
      rollingStock: 'FREIGHT',
      propulsion: 'DIESEL',
      locoRear: true,
      carTypes: ['Gbs', 'Eas', 'Res'],
      lengthMeters: 160,
      originPortalId: 'P_6K',
      destPortalId: 'P_30KB',
      preferredTrack: 'T11',
      approachClockSec: atTime(4, 25),
      arrivalClockSec: atTime(4, 28),
      dwellSec: 120,
      departureClockSec: atTime(4, 36),
      notes:
        'A 6-os vonalról kora hajnalban visszatérő kiszolgáló tehervonat: a szerelvény változatlan (Gbs, Eas, Res), visszafelé a mozdony hátul tol.',
    },
    {
      id: nextId('E'),
      number: 'Z30 4539',
      name: 'Z30 zónázó (2× FLIRT)',
      category: 'Z30',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 2,
      propulsion: 'ELECTRIC',
      lengthMeters: 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T02',
      approachClockSec: atTime(4, 41),
      arrivalClockSec: atTime(4, 43),
      dwellSec: 120,
      departureClockSec: atTime(4, 48),
      notes: 'Első Z30-as (2× FLIRT) zónázó Budapest-Déli felé 04:48-kor.',
    },
    {
      id: nextId('E'),
      number: 'S30 4510',
      name: 'Hajnali S30 (2× FLIRT)',
      category: 'S30',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 2,
      propulsion: 'ELECTRIC',
      lengthMeters: 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30VJ',
      preferredTrack: 'T03',
      approachClockSec: atTime(5, 7),
      arrivalClockSec: atTime(5, 9),
      dwellSec: 720,
      departureClockSec: atTime(5, 29),
      nextServiceNumber: 'S30 8510',
      nextServiceName: 'Személyvonat (Siófok)',
      nextServiceCategory: 'S30',
      turnaroundInfo: 'S30 4510 → 20 perc forduló → S30 8510 (Siófok)',
      shouldStableIfIdle: false,
      notes: 'Bp-Déliről 05:09-kor érkezik, 20 perces forduló után S30 8510 számon Siófokra közlekedik (30-V-jobb).',
    },
    {
      id: nextId('E'),
      number: 'G43 3519',
      name: 'G43 gyorsított (1× FLIRT)',
      category: 'G43',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 1,
      propulsion: 'ELECTRIC',
      lengthMeters: 77,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T01',
      approachClockSec: atTime(5, 7, 30),
      arrivalClockSec: atTime(5, 10),
      dwellSec: 120,
      departureClockSec: atTime(5, 14),
      notes: 'Hajnali G43 (1× FLIRT) Kőbánya-Kispest felé 05:14-kor.',
    },
    {
      id: nextId('E'),
      number: 'IC 868',
      name: 'Kora reggeli Balaton IC',
      category: 'IC',
      ...getDefaultRollingStock('IC'),
      lengthMeters: 210,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30VJ',
      preferredTrack: 'T05',
      approachClockSec: atTime(5, 18, 30),
      arrivalClockSec: atTime(5, 20),
      dwellSec: 40,
      departureClockSec: atTime(5, 21),
      notes: 'Keszthely felé 05:20/05:21-kor.',
    },
    {
      id: nextId('E'),
      number: 'Z30 4549',
      name: 'Z30 zónázó (2× FLIRT)',
      category: 'Z30',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 2,
      propulsion: 'ELECTRIC',
      lengthMeters: 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T02',
      approachClockSec: atTime(5, 37),
      arrivalClockSec: atTime(5, 39),
      dwellSec: 120,
      departureClockSec: atTime(5, 43),
      notes: 'Csúcsidő előtti 2× FLIRT Z30 zónázó Budapest-Déli felé 05:43-kor.',
    },
    {
      id: nextId('E'),
      number: 'IC 950',
      name: 'Göcsej IC',
      category: 'IC',
      ...getDefaultRollingStock('IC'),
      lengthMeters: 215,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_20V',
      preferredTrack: 'T04',
      approachClockSec: atTime(5, 43, 30),
      arrivalClockSec: atTime(5, 45),
      dwellSec: 40,
      departureClockSec: atTime(5, 46),
      notes: 'Zalaegerszeg felé Veszprémen át 05:45/05:46-kor.',
    }
  );

  // 2. ÜTEMES NAPPALI MENETREND (06:00 – 21:59) — Valós MÁV órás ütem + beforgó fordulók
  const icEast20Names: Record<number, { num: string; name: string }> = {
    6: { num: 'IC 900', name: 'Bakony IC' },
    7: { num: 'IC 919', name: 'Bakony IC' },
    8: { num: 'IC 959', name: 'Göcsej IC' },
    9: { num: 'IC 909', name: 'Bakony IC' },
    10: { num: 'IC 957', name: 'Göcsej IC' },
    11: { num: 'IC 907', name: 'Bakony IC' },
    12: { num: 'IC 953', name: 'Göcsej IC' },
    13: { num: 'IC 905', name: 'Bakony IC' },
    14: { num: 'IC 955', name: 'Göcsej IC' },
    15: { num: 'IC 903', name: 'Bakony IC' },
    16: { num: 'IC 951', name: 'Göcsej IC' },
    17: { num: 'IC 901', name: 'Bakony IC' },
    18: { num: 'IC 961', name: 'Göcsej IC' },
    19: { num: 'IC 911', name: 'Bakony IC' },
    20: { num: 'IC 963', name: 'Göcsej IC' },
    21: { num: 'IC 913', name: 'Bakony IC' },
  };

  const icWest20Names: Record<number, { num: string; name: string }> = {
    6: { num: 'IC 900', name: 'Bakony IC' },
    7: { num: 'IC 952', name: 'Göcsej IC' },
    8: { num: 'IC 902', name: 'Bakony IC' },
    9: { num: 'IC 954', name: 'Göcsej IC' },
    10: { num: 'IC 904', name: 'Bakony IC' },
    11: { num: 'IC 956', name: 'Göcsej IC' },
    12: { num: 'IC 906', name: 'Bakony IC' },
    13: { num: 'IC 958', name: 'Göcsej IC' },
    14: { num: 'IC 908', name: 'Bakony IC' },
    15: { num: 'IC 960', name: 'Göcsej IC' },
    16: { num: 'IC 910', name: 'Bakony IC' },
    17: { num: 'IC 962', name: 'Göcsej IC' },
    18: { num: 'IC 912', name: 'Bakony IC' },
    19: { num: 'IC 964', name: 'Göcsej IC' },
    20: { num: 'IC 914', name: 'Bakony IC' },
  };

  const balatonWestNames: Record<number, { num: string; name: string }> = {
    7: { num: 'IC 860', name: 'Balaton IC' },
    8: { num: 'IC 850', name: 'Tópart IC' },
    9: { num: 'IC 862', name: 'Balaton IC' },
    10: { num: 'IC 852', name: 'Tópart IC' },
    11: { num: 'IC 864', name: 'Balaton IC' },
    12: { num: 'IC 854', name: 'Tópart IC' },
    13: { num: 'IC 866', name: 'Balaton IC' },
    14: { num: 'IC 856', name: 'Tópart IC' },
    15: { num: 'IC 868', name: 'Balaton IC' },
    16: { num: 'IC 858', name: 'Tópart IC' },
    17: { num: 'IC 870', name: 'Balaton IC' },
    18: { num: 'IC 846', name: 'Tópart IC' },
    19: { num: 'IC 872', name: 'Balaton IC' },
    20: { num: 'IC 848', name: 'Tópart IC' },
  };

  const balatonEastNames: Record<number, { num: string; name: string }> = {
    7: { num: 'IC 849', name: 'Tópart IC' },
    8: { num: 'IC 867', name: 'Balaton IC' },
    9: { num: 'IC 859', name: 'Tópart IC' },
    10: { num: 'IC 857', name: 'Tópart IC' },
    11: { num: 'IC 869', name: 'Balaton IC' },
    12: { num: 'IC 865', name: 'Balaton IC' },
    13: { num: 'IC 853', name: 'Tópart IC' },
    14: { num: 'IC 863', name: 'Balaton IC' },
    15: { num: 'IC 855', name: 'Tópart IC' },
    16: { num: 'IC 861', name: 'Balaton IC' },
    17: { num: 'IC 847', name: 'Tópart IC' },
    18: { num: 'IC 877', name: 'Balaton IC' },
    19: { num: 'IC 845', name: 'Tópart IC' },
    20: { num: 'IC 875', name: 'Balaton IC' },
  };

  for (let h = 6; h <= 21; h++) {
    // :07/:08 — 29-es vonal Észak-Balaton -> Bp-Déli (páros órákban, 08:07–20:07)
    if (h % 2 === 0 && h >= 8 && h <= 20) {
      const sebesNum = 9715 - Math.floor((h - 8) / 2) * 2;
      const cat = h === 16 ? 'IC' : 'SEBES';
      list.push({
        id: nextId('N29E'),
        number: h === 14 ? 'SEBES 9705' : h === 18 ? 'SEBES 9703' : `SEBES ${sebesNum}`,
        name: h === 16 ? 'Kék Hullám IC' : 'Észak-balatoni sebes',
        category: cat,
        ...getDefaultRollingStock(cat),
        lengthMeters: 200,
        originPortalId: 'P_30VB',
        destPortalId: 'P_30KB',
        preferredTrack: 'T09',
        approachClockSec: atTime(h, 5, 30),
        arrivalClockSec: atTime(h, 7),
        dwellSec: 40,
        departureClockSec: atTime(h, 8),
        notes: `29-es vonal: Tapolca – Balatonfüred felől (30-V-bal) ${String(h).padStart(2, '0')}:07-kor érkezik a közös 06–09. peronra, tovább Bp-Déli felé.`,
      });
    }

    // :08 — 06:08 S150 34910 Székesfehérvár -> Komárom (Dízel Uzsgyi)
    if (h === 6) {
      list.push({
        id: nextId('S150'),
        number: 'S150 34910',
        name: 'Komáromi személy (Uzsgyi)',
        category: 'SZEMELY',
        rollingStock: 'EMU',
        emuModel: 'UZSGYI',
        unitCount: 2,
        propulsion: 'DIESEL',
        lengthMeters: 80,
        originPortalId: 'P_5V',
        destPortalId: 'P_5V',
        preferredTrack: 'T03',
        approachClockSec: atTime(6, 2),
        arrivalClockSec: atTime(6, 4),
        dwellSec: 120,
        departureClockSec: atTime(6, 8),
        notes: 'Valós 5-ös vonal (dízel Bzmot/Uzsgyi): 06:08-kor indul Székesfehérvárról Komáromba.',
      });
    }

    // :12/:14 — 20-as vonal Bakony / Göcsej IC -> Bp-Déli
    if (h >= 7 && icEast20Names[h]) {
      const meta = icEast20Names[h];
      list.push({
        id: nextId('IC20E'),
        number: meta.num,
        name: meta.name,
        category: 'IC',
        ...getDefaultRollingStock('IC'),
        lengthMeters: 215,
        originPortalId: 'P_20V',
        destPortalId: 'P_30KB',
        preferredTrack: 'T04',
        approachClockSec: atTime(h, 10, 30),
        arrivalClockSec: atTime(h, 12),
        dwellSec: 60,
        departureClockSec: atTime(h, 14),
        notes: `Valós 20-as vonal: Veszprém felől ${String(h).padStart(2, '0')}:12-kor érkezik, ${String(h).padStart(2, '0')}:14-kor indul Bp-Délire.`,
      });
    }

    // :11 — G43 Kőbánya-Kispestről: mindig 1× FLIRT! Páratlan órában Siófokra fordul (siófoki vonatszámmal), páros órában maradhat az érkezési vágányon vagy kiállítható Kerti 1/2-re
    const g43Num = h < 10 ? 3517 + (h - 6) * 10 : 3515 + (h - 10) * 10;
    const turnsToSiofok = h % 2 === 1; // Páratlan órában G43 (1× FLIRT) -> Siófoki S30 85xx; páros órában Székesfehérváron fordul G43-ként
    const depMinG43 = turnsToSiofok ? 31 : h === 16 ? 28 : 31;
    const dwellG43 = turnsToSiofok ? 1200 : h === 16 ? 1020 : 1200;
    const siofokOutNum = 8512 + Math.floor((h - 7) / 2) * 2;
    const s30TurnNum = `S30 ${siofokOutNum}`;
    const hhStr = String(h).padStart(2, '0');

    list.push({
      id: nextId('G43'),
      number: `G43 ${g43Num}`,
      name: 'G43 gyorsított (1× FLIRT)',
      category: 'G43',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 1,
      propulsion: 'ELECTRIC',
      lengthMeters: 77,
      originPortalId: 'P_30KJ',
      destPortalId: turnsToSiofok ? 'P_30VJ' : 'P_30KB',
      preferredTrack: 'T01',
      approachClockSec: atTime(h, 9, 30),
      arrivalClockSec: atTime(h, 11),
      dwellSec: dwellG43,
      departureClockSec: atTime(h, depMinG43),
      surplusFlirtUnits: 0,
      shouldStableIfIdle: !turnsToSiofok,
      nextServiceNumber: turnsToSiofok ? s30TurnNum : `G43 ${g43Num + 1}`,
      nextServiceName: turnsToSiofok ? 'Személyvonat (Siófok)' : 'G43 gyorsított (Kőbánya-Kispest)',
      nextServiceCategory: turnsToSiofok ? 'S30' : 'G43',
      turnaroundInfo: turnsToSiofok
        ? `Páratlan óra: G43 ${g43Num} (${hhStr}:11) → vonatszámváltás → ${s30TurnNum} Siófok (${hhStr}:${depMinG43})`
        : `Páros óra: G43 ${g43Num} (${hhStr}:11) → marad a vágányon vagy Kerti 1/2 tárolás → G43 ${g43Num + 1} (${hhStr}:${depMinG43})`,
      notes: turnsToSiofok
        ? `Páratlan órás G43 (1× FLIRT): ${hhStr}:11-kor érkezik, majd beforog és ${s30TurnNum} siófoki vonatszámmal indul tovább Siófok felé (30-V-jobb).`
        : `Páros órás G43 (1× FLIRT): ${hhStr}:11-kor érkezik, és G43 ${g43Num + 1} számon fordul vissza Kőbánya-Kispestre — közben az érkezési vágányon maradhat vagy kiállítható Kerti 1/2-re.`,
    });

    // :20/:21 — 30-as vonal Balaton / Tópart IC -> Keszthely / Nagykanizsa
    if (balatonWestNames[h]) {
      const meta = balatonWestNames[h];
      list.push({
        id: nextId('IC30W'),
        number: meta.num,
        name: meta.name,
        category: 'IC',
        ...getDefaultRollingStock('IC'),
        lengthMeters: 225,
        originPortalId: 'P_30KJ',
        destPortalId: 'P_30VJ',
        preferredTrack: 'T05',
        approachClockSec: atTime(h, 18, 30),
        arrivalClockSec: atTime(h, 20),
        dwellSec: 40,
        departureClockSec: atTime(h, 21),
        notes: `Valós 30-as vonal: Bp-Déliről ${String(h).padStart(2, '0')}:20-kor érkezik, tovább Dél-Balaton felé.`,
      });
    }

    // :31 — S150 Komárom -> Székesfehérvár (Dízel UZSGYI), hosszú fordulóval :26-os indulásra (+ tankolás a Kúton / tárolás)
    if (h % 2 === 1 && h >= 7 && h <= 21) {
      const s150In = 34919 - ((h - 7) / 2) * 2;
      const hasNextHourTurn = h <= 19;
      const nextOutNum = `S150 ${34912 + ((h + 1 - 8) / 2) * 2}`;
      const needsFuel = h === 7 || h === 13 || h === 19;

      list.push({
        id: nextId('S150E'),
        number: `S150 ${s150In > 34910 ? s150In : s150In + 20}`,
        name: 'Komáromi dízel (Uzsgyi)',
        category: 'SZEMELY',
        rollingStock: 'EMU',
        emuModel: 'UZSGYI',
        unitCount: 2,
        propulsion: 'DIESEL',
        lengthMeters: 80,
        originPortalId: 'P_5V',
        destPortalId: 'P_5V',
        preferredTrack: 'T03',
        approachClockSec: atTime(h, 29, 30),
        arrivalClockSec: atTime(h, 31),
        dwellSec: hasNextHourTurn ? 2700 : 240,
        departureClockSec: hasNextHourTurn ? atTime(h + 1, 26) : atTime(h, 39),
        needsRefuel: needsFuel,
        shouldStableIfIdle: hasNextHourTurn,
        nextServiceNumber: hasNextHourTurn ? nextOutNum : undefined,
        nextServiceName: hasNextHourTurn ? 'Komáromi személy (Uzsgyi)' : undefined,
        turnaroundInfo: hasNextHourTurn
          ? `${String(h).padStart(2, '0')}:31 érk. → ${needsFuel ? 'tankolás (Kút) / ' : ''}tárolás (6-K / mellékvg.) → ${nextOutNum} (${String(h + 1).padStart(2, '0')}:26)`
          : undefined,
        notes: hasNextHourTurn
          ? `5-ös vonali dízel motorvonat: ${String(h).padStart(2, '0')}:31-kor érkezik, hosszú (55 perces) fordulója miatt ${needsFuel ? 'előbb az Üzemanyagkútra tankolni, majd ' : ''}mellékvágányra vagy a 6-K kihúzóba tárolható a ${String(h + 1).padStart(2, '0')}:26-os indulásig.`
          : `Valós 5-ös vonal: Komárom felől ${String(h).padStart(2, '0')}:31-kor érkezik Székesfehérvárra.`,
      });
    }

    // :36/:37 — 30-as vonal Balaton / Tópart IC -> Bp-Déli
    if (balatonEastNames[h]) {
      const meta = balatonEastNames[h];
      list.push({
        id: nextId('IC30E'),
        number: meta.num,
        name: meta.name,
        category: 'IC',
        ...getDefaultRollingStock('IC'),
        lengthMeters: 225,
        originPortalId: 'P_30VB',
        destPortalId: 'P_30KB',
        preferredTrack: 'T06',
        approachClockSec: atTime(h, 34, 30),
        arrivalClockSec: atTime(h, 36),
        dwellSec: 40,
        departureClockSec: atTime(h, 37),
        notes: `Valós 30-as vonal: Siófok felől ${String(h).padStart(2, '0')}:36-kor érkezik, tovább Bp-Déli felé.`,
      });
    }

    // :38 — Páratlan órában Siófokról visszaérkező 1× FLIRT -> 20 perc várakozás után újra G43 Kőbánya-Kispestre fordul!
    if (h % 2 === 1 && h >= 7 && h <= 21) {
      const siofokInNum = 8511 + Math.floor((h - 7) / 2) * 2;
      const s30InNum = `S30 ${siofokInNum}`;
      const g43TurnNum = `G43 ${3528 + (h - 6)}`;
      list.push({
        id: nextId('S30G43'),
        number: s30InNum,
        name: 'Személyvonat Siófokról (1× FLIRT)',
        category: 'S30',
        rollingStock: 'EMU',
        emuModel: 'FLIRT',
        unitCount: 1,
        propulsion: 'ELECTRIC',
        lengthMeters: 77,
        originPortalId: 'P_30VB',
        destPortalId: 'P_30KB',
        preferredTrack: 'T02',
        approachClockSec: atTime(h, 36, 30),
        arrivalClockSec: atTime(h, 38),
        dwellSec: 1200,
        departureClockSec: atTime(h, 58),
        shouldStableIfIdle: false,
        nextServiceNumber: g43TurnNum,
        nextServiceName: 'G43 gyorsított (Kőbánya-Kispest)',
        nextServiceCategory: 'G43',
        turnaroundInfo: `${s30InNum} (Siófok) → vonatszámváltás → ${g43TurnNum} (Kőbánya-Kispest, ${hhStr}:58)`,
        notes: `Páratlan órás visszaforduló: a Siófokról ${hhStr}:38-kor visszaérkező 1× FLIRT egység 20 perc pihenő után újra ${g43TurnNum} járatként indul Kőbánya-Kispestre.`,
      });
    }

    // :45/:46 — 20-as vonal Bakony / Göcsej IC -> Veszprém (07:45 – 20:45)
    if (icWest20Names[h] && h >= 7) {
      const meta = icWest20Names[h];
      list.push({
        id: nextId('IC20W'),
        number: meta.num,
        name: meta.name,
        category: 'IC',
        ...getDefaultRollingStock('IC'),
        lengthMeters: 220,
        originPortalId: 'P_30KJ',
        destPortalId: 'P_20V',
        preferredTrack: 'T04',
        approachClockSec: atTime(h, 43, 30),
        arrivalClockSec: atTime(h, 45),
        dwellSec: 40,
        departureClockSec: atTime(h, 46),
        notes: `Valós 20-as vonal: Bp-Déliről ${String(h).padStart(2, '0')}:45-kor érkezik, tovább Veszprém felé.`,
      });
    }

    // :44 — Z30 Székesfehérvár – Budapest-Déli inga (soha nem megy a Balatonra!): csúcsidőben 3× FLIRT, csúcson kívül 2× FLIRT
    const z30Num = 4517 + ((h - 6) % 4) * 10 + Math.floor((h - 6) / 4) * 2;
    const isPeakStartCouple = h === 6 || h === 15;
    const isPeakEndSplit = h === 8 || h === 18;
    const isPeakSteady = h === 7 || h === 16 || h === 17;
    const z30ArrivalUnits = isPeakSteady || isPeakEndSplit ? 3 : 2;
    const z30DepMin = isPeakStartCouple ? 51 : isPeakEndSplit ? 52 : 48;
    const z30Dwell = isPeakStartCouple ? 420 : isPeakEndSplit ? 480 : 120;

    list.push({
      id: nextId('Z30'),
      number: `Z30 ${z30Num}`,
      name:
        z30ArrivalUnits === 3
          ? 'Z30 zónázó (3× FLIRT)'
          : 'Z30 zónázó (2× FLIRT)',
      category: 'Z30',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: z30ArrivalUnits,
      propulsion: 'ELECTRIC',
      lengthMeters: z30ArrivalUnits === 3 ? 232 : 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: z30ArrivalUnits === 3 || isPeakStartCouple ? 'T03' : 'T02',
      approachClockSec: atTime(h, 42, 20),
      arrivalClockSec: atTime(h, 44),
      dwellSec: z30Dwell,
      departureClockSec: atTime(h, z30DepMin),
      surplusFlirtUnits: isPeakEndSplit ? 1 : 0,
      needsFlirtCouple: isPeakStartCouple,
      turnaroundInfo: isPeakStartCouple
        ? `Csúcs kezdete: 2× FLIRT érk. → +1× FLIRT rácsatolása Kerti 1/2-ről → 3× FLIRT ind. Bp-Déli (${hhStr}:${z30DepMin})`
        : isPeakEndSplit
        ? `Csúcs vége: 3× FLIRT érk. → 1× FLIRT lecsatolása Kerti 1/2-re → 2× FLIRT ind. Bp-Déli (${hhStr}:${z30DepMin})`
        : undefined,
      notes: isPeakStartCouple
        ? `Csúcsidő kezdete (${hhStr}:44): 2× FLIRT érkezik Bp-Déliről — csatold rá tolatással a Kerti 1/2 vágányon álló tartalék FLIRT egységet, hogy 3× FLIRT-ként induljon vissza Bp-Délire!`
        : isPeakEndSplit
        ? `Csúcsidő vége (${hhStr}:44): 3× FLIRT érkezik Bp-Déliről — kapcsold le az 1× felesleges FLIRT egységet tolatással a Kerti 1/2 vágányra, majd 2× FLIRT-ként induljon vissza Bp-Délire!`
        : isPeakSteady
        ? `Csúcsidei 3× FLIRT Z30 (${hhStr}:48-kor indul vissza Budapest-Déli felé — 232 m hossz miatt a 03–06. vagy 09. vágányon fér el).`
        : `Csúcson kívüli Z30 (2× FLIRT): ${hhStr}:44-kor érkezik Bp-Déliről, és ${hhStr}:48-kor indul vissza Budapest-Déli felé.`,
    });

    // :51/:52 — 29-es vonal Tapolca / Balatonfüred felé (páratlan órák 07:51 – 19:51)
    if (h % 2 === 1 && h >= 7 && h <= 19) {
      const northNum = h === 7 ? 9702 : h === 11 ? 9704 : h === 15 ? 9706 : h === 19 ? 9708 : 1970 + h;
      const isIC = h === 9 || h === 13 || h === 17;
      const cat = isIC ? 'IC' : 'SEBES';
      list.push({
        id: nextId('N29W'),
        number: isIC ? `IC 197${h - 7}` : `SEBES ${northNum}`,
        name: isIC ? 'Kék Hullám IC' : 'Észak-balatoni sebes',
        category: cat,
        ...getDefaultRollingStock(cat),
        lengthMeters: 205,
        originPortalId: 'P_30KJ',
        destPortalId: 'P_30VJ',
        preferredTrack: 'T06',
        approachClockSec: atTime(h, 49, 30),
        arrivalClockSec: atTime(h, 51),
        dwellSec: 40,
        departureClockSec: atTime(h, 52),
        notes: `Valós 29-es vonal (:51-es ütem): Balatonfüred – Tapolca felé (30-V-jobb).`,
      });
    }

    // 45-ös vonal Gemenc IR (Desiro dízel, kötelezően 08. vágány!)
    if (h === 7 || h === 15 || h === 19) {
      list.push({
        id: nextId('GEMW'),
        number: `IR ${8312 + Math.floor((h - 7) / 4) * 2}`,
        name: 'Gemenc InterRégió (2× Desiro)',
        category: 'IR',
        rollingStock: 'EMU',
        emuModel: 'DESIRO',
        unitCount: 2,
        propulsion: 'DIESEL',
        lengthMeters: 88,
        originPortalId: 'P_45K',
        destPortalId: 'P_45K',
        preferredTrack: 'T08',
        approachClockSec: atTime(h, 52, 30),
        arrivalClockSec: atTime(h, 54),
        dwellSec: 120,
        departureClockSec: atTime(h, 58),
        notes: `Valós 45-ös vonal (08. vágány): ${String(h).padStart(2, '0')}:58-kor indul Sárbogárd – Szekszárd – Baja felé.`,
      });
    } else if (h === 11 || h === 13 || h === 17) {
      const longDieselTurn = h === 11 || h === 17;
      const nextIrNum = h === 11 ? 'IR 8314' : 'IR 8318';
      list.push({
        id: nextId('GEME'),
        number: h === 13 ? 'IR 8305' : h === 11 ? 'IR 8303' : 'IR 8307',
        name: 'Gemenc InterRégió (2× Desiro)',
        category: 'IR',
        rollingStock: 'EMU',
        emuModel: 'DESIRO',
        unitCount: 2,
        propulsion: 'DIESEL',
        lengthMeters: 88,
        originPortalId: 'P_45K',
        destPortalId: 'P_45K',
        preferredTrack: 'T08',
        approachClockSec: atTime(h, 55, 30),
        arrivalClockSec: atTime(h, 57),
        dwellSec: longDieselTurn ? 900 : 180,
        departureClockSec: longDieselTurn ? atTime(h + 1, 15) : atTime(h + 1, 4),
        needsRefuel: longDieselTurn,
        shouldStableIfIdle: longDieselTurn,
        nextServiceNumber: longDieselTurn ? nextIrNum : undefined,
        nextServiceName: longDieselTurn ? 'Gemenc IR (Baja felé)' : undefined,
        turnaroundInfo: longDieselTurn
          ? `Gemenc (${String(h).padStart(2, '0')}:57) → Kút tankolás / tárolás → ${nextIrNum} (${String(h + 1).padStart(2, '0')}:15)`
          : undefined,
        notes: longDieselTurn
          ? `Valós 45-ös vonal (08. vágány): Baja felől ${String(h).padStart(2, '0')}:57-kor érkezik, tankolás (Üzemanyagkút) és mellékvágányi tárolás után ${nextIrNum} járatként fordul vissza.`
          : `Valós 45-ös vonal (08. vágány): Baja – Sárbogárd felől ${String(h).padStart(2, '0')}:57-kor érkezik.`,
      });
    }

    // 44-es vonal S440 Pusztaszabolcs (Dízel Uzsgyi, kötelezően 07. csonka!)
    if (h === 8 || h === 12 || h === 16 || h === 20) {
      const longS440 = h === 12 || h === 20;
      const s440Num = `S440 ${34112 + ((h - 8) / 4) * 4}`;
      const nextS440Num = `S440 ${34113 + ((h - 8) / 4) * 4}`;
      list.push({
        id: nextId('S440'),
        number: s440Num,
        name: 'Pusztaszabolcsi személy (Uzsgyi)',
        category: 'SZEMELY',
        rollingStock: 'EMU',
        emuModel: 'UZSGYI',
        unitCount: 2,
        propulsion: 'DIESEL',
        lengthMeters: 80,
        originPortalId: 'P_45K',
        destPortalId: 'P_45K',
        preferredTrack: 'T07',
        approachClockSec: atTime(h, 34, 30),
        arrivalClockSec: atTime(h, 36),
        dwellSec: longS440 ? 900 : 210,
        departureClockSec: longS440 ? atTime(h, 54) : atTime(h, 46),
        needsRefuel: h === 12,
        shouldStableIfIdle: longS440,
        nextServiceNumber: longS440 ? nextS440Num : undefined,
        nextServiceName: longS440 ? 'S440 Pusztaszabolcs felé' : undefined,
        turnaroundInfo: longS440
          ? `${s440Num} (07 csonka) → ${h === 12 ? 'Kút tankolás / ' : ''}6-K tárolás → ${nextS440Num} (${String(h).padStart(2, '0')}:54)`
          : undefined,
        notes:
          'Valós 44-es vonal: Pusztaszabolcsról a 07. csonkavágányra érkezik (45-K) és onnan fordul vissza.',
      });
    }
  }

  // Nappali tehervonatok valós csomóponti résekben
  const freightSpecs: Array<{
    h: number;
    m: number;
    depM: number;
    num: string;
    len: number;
    orig: string;
    dest: string;
    track: string;
  }> = [
    { h: 6, m: 28, depM: 33, num: 'TEHER 44810', len: 540, orig: 'P_30KJ', dest: 'P_20V', track: 'T11' },
    { h: 9, m: 2, depM: 6, num: 'TEHER 62502', len: 590, orig: 'P_5V', dest: 'P_30KB', track: 'T12' },
    { h: 11, m: 28, depM: 33, num: 'TEHER 47210', len: 640, orig: 'P_30KJ', dest: 'P_5V', track: 'T11' },
    { h: 13, m: 25, depM: 30, num: 'TEHER 55108', len: 560, orig: 'P_20V', dest: 'P_30KB', track: 'T12' },
    { h: 16, m: 54, depM: 59, num: 'TEHER 44900', len: 620, orig: 'P_5V', dest: 'P_45K', track: 'T12' },
    { h: 19, m: 3, depM: 8, num: 'TEHER 52410', len: 575, orig: 'P_30KJ', dest: 'P_20V', track: 'T11' },
    { h: 21, m: 54, depM: 59, num: 'TEHER 64012', len: 520, orig: 'P_30VB', dest: 'P_45K', track: 'T13' },
  ];

  freightSpecs.forEach((fr, idx) => {
    list.push({
      id: nextId('FR'),
      number: fr.num,
      name: 'Tehervonat',
      category: 'TEHER',
      ...getDefaultRollingStock('TEHER', idx + 1),
      lengthMeters: fr.len,
      originPortalId: fr.orig,
      destPortalId: fr.dest,
      preferredTrack: fr.track,
      approachClockSec: atTime(fr.h, fr.m - 2),
      arrivalClockSec: atTime(fr.h, fr.m),
      dwellSec: 120,
      departureClockSec: atTime(fr.h, fr.depM),
      notes: `${fr.len} m hosszú tehervonat — csak megfelelő hosszúságú teher-/fővágányra fogadható.`,
    });
  });

  // Áthaladó (megállás nélküli) tehervonatok — egyben áthaladós vágányúttal is indíthatók (pl. B → 20-V)
  const throughFreightSpecs: Array<{
    h: number;
    m: number;
    num: string;
    len: number;
    orig: string;
    dest: string;
    track: string;
    propulsion?: 'ELECTRIC' | 'DIESEL';
  }> = [
    { h: 5, m: 38, num: 'TEHER 47206', len: 610, orig: 'P_30KJ', dest: 'P_5V', track: 'T11', propulsion: 'DIESEL' },
    { h: 7, m: 25, num: 'TEHER 44804', len: 580, orig: 'P_30KJ', dest: 'P_20V', track: 'T11', propulsion: 'ELECTRIC' },
    { h: 10, m: 25, num: 'TEHER 44816', len: 590, orig: 'P_30KJ', dest: 'P_20V', track: 'T11', propulsion: 'DIESEL' },
    { h: 12, m: 52, num: 'TEHER 62506', len: 550, orig: 'P_5V', dest: 'P_30KB', track: 'T12', propulsion: 'DIESEL' },
    { h: 15, m: 24, num: 'TEHER 55114', len: 570, orig: 'P_20V', dest: 'P_30KB', track: 'T12', propulsion: 'ELECTRIC' },
    { h: 17, m: 25, num: 'TEHER 44820', len: 620, orig: 'P_30KJ', dest: 'P_20V', track: 'T11', propulsion: 'ELECTRIC' },
    { h: 20, m: 24, num: 'TEHER 64020', len: 540, orig: 'P_30VB', dest: 'P_45K', track: 'T13', propulsion: 'DIESEL' },
  ];

  throughFreightSpecs.forEach((fr, idx) => {
    const baseStock = getDefaultRollingStock('TEHER', idx + 3);
    list.push({
      id: nextId('FRT'),
      number: fr.num,
      name: 'Áthaladó tehervonat',
      category: 'TEHER',
      ...baseStock,
      propulsion: fr.propulsion ?? baseStock.propulsion,
      lengthMeters: fr.len,
      originPortalId: fr.orig,
      destPortalId: fr.dest,
      preferredTrack: fr.track,
      approachClockSec: atTime(fr.h, fr.m - 2),
      arrivalClockSec: atTime(fr.h, fr.m),
      dwellSec: 0,
      departureClockSec: atTime(fr.h, fr.m),
      isThrough: true,
      notes: `Áthaladó tehervonat (${fr.len} m): megállás nélkül halad át — a bejárati jelzőtől a kimeneti vonal felé egyben áthaladó vágányút is állítható!`,
    });
  });

  // 30S-V sajátcélú iparvágány ritka kiszolgáló tehervonat (kiágazás a 30-V-balból az A/1 és A/2 váltókon)
  list.push(
    {
      id: nextId('KISZ30S_OUT'),
      number: 'KISZ 69412',
      name: '30S-V iparvágányi kiszolgáló',
      category: 'TEHER',
      rollingStock: 'FREIGHT',
      propulsion: 'DIESEL',
      locoRear: false,
      carTypes: ['Eanos', 'Shimmns', 'Gbs'],
      lengthMeters: 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30SV',
      preferredTrack: 'T11',
      approachClockSec: atTime(10, 12),
      arrivalClockSec: atTime(10, 14),
      dwellSec: 120,
      departureClockSec: atTime(10, 20),
      notes:
        'Ritka kiszolgáló tehervonat a 30S-V sajátcélú iparvágány felé (30-V-balról kiágazva az A/1–A/2 váltókon, KR kijárati jelző felé).',
    },
    {
      id: nextId('KISZ30S_RET'),
      number: 'KISZ 69413',
      name: '30S-V iparvágányról visszatérő',
      category: 'TEHER',
      rollingStock: 'FREIGHT',
      propulsion: 'DIESEL',
      locoRear: true,
      carTypes: ['Eanos', 'Shimmns', 'Gbs'],
      lengthMeters: 155,
      originPortalId: 'P_30SV',
      destPortalId: 'P_30KB',
      preferredTrack: 'T11',
      approachClockSec: atTime(14, 18),
      arrivalClockSec: atTime(14, 20),
      dwellSec: 120,
      departureClockSec: atTime(14, 26),
      notes:
        'A 30S-V sajátcélú vasútvonalról visszatérő ritka kiszolgáló tehervonat (KR jelzőn át az A/2–A/1 kitérőn bejárva).',
    }
  );

  // 3. KÉSŐ ESTI ÉS ZÁRÓ JÁRATOK (22:00 – 23:55)
  list.push(
    {
      id: nextId('L'),
      number: 'G43 3583',
      name: 'G43 gyorsított (1× FLIRT)',
      category: 'G43',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 1,
      propulsion: 'ELECTRIC',
      lengthMeters: 77,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T01',
      approachClockSec: atTime(22, 9, 30),
      arrivalClockSec: atTime(22, 11),
      dwellSec: 180,
      departureClockSec: atTime(22, 18),
      notes: 'Késő esti G43 (1× FLIRT) Kőbánya-Kispest felé 22:18-kor.',
    },
    {
      id: nextId('KISZ6_OUT'),
      number: 'KISZ 69402',
      name: '6-os vonali esti kiszolgáló',
      category: 'TEHER',
      rollingStock: 'FREIGHT',
      propulsion: 'DIESEL',
      locoRear: false,
      carTypes: ['Gbs', 'Eas', 'Res'],
      lengthMeters: 160,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_6K',
      preferredTrack: 'T11',
      approachClockSec: atTime(22, 24),
      arrivalClockSec: atTime(22, 26),
      dwellSec: 120,
      departureClockSec: atTime(22, 36),
      notes:
        'Késő esti kiszolgáló tehervonat a 6-os vonalra (6-K): azonos Gbs, Eas, Res szerelvénnyel, elöl haladó dízelmozdonnyal (kora hajnalban 69403-ként tér vissza).',
    },
    {
      id: nextId('L'),
      number: 'Z30 4583',
      name: 'Utolsó Z30 Bp-Déli felé (2× FLIRT)',
      category: 'Z30',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 2,
      propulsion: 'ELECTRIC',
      lengthMeters: 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30KB',
      preferredTrack: 'T02',
      approachClockSec: atTime(22, 42),
      arrivalClockSec: atTime(22, 44),
      dwellSec: 120,
      departureClockSec: atTime(22, 48),
      notes: 'Valós 30a menetrend: utolsó Z30-as (2× FLIRT) indulás Budapest-Déli felé 22:48-kor.',
    },
    {
      id: nextId('L'),
      number: 'S440 34138',
      name: 'Esti pusztaszabolcsi személy (Uzsgyi)',
      category: 'SZEMELY',
      rollingStock: 'EMU',
      emuModel: 'UZSGYI',
      unitCount: 2,
      propulsion: 'DIESEL',
      lengthMeters: 80,
      originPortalId: 'P_45K',
      destPortalId: 'P_45K',
      preferredTrack: 'T07',
      approachClockSec: atTime(23, 12, 30),
      arrivalClockSec: atTime(23, 14),
      dwellSec: 180,
      departureClockSec: atTime(23, 21),
      notes: 'Valós esti kapcsolat 23:14-kor a 45-K (Börgönd) vonalról a 07. csonkavágányra.',
    },
    {
      id: nextId('L'),
      number: 'SZ 9098',
      name: 'Esti veszprémi személy (FLIRT)',
      category: 'SZEMELY',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 1,
      propulsion: 'ELECTRIC',
      lengthMeters: 77,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_20V',
      preferredTrack: 'T04',
      approachClockSec: atTime(23, 38, 30),
      arrivalClockSec: atTime(23, 40),
      dwellSec: 60,
      departureClockSec: atTime(23, 42),
      notes: 'Valós utolsó esti indulás Veszprém (20-V) felé 23:42-kor.',
    },
    {
      id: nextId('L'),
      number: 'S30 4598',
      name: 'Éjféli S30 / Bagoly (2× FLIRT)',
      category: 'S30',
      rollingStock: 'EMU',
      emuModel: 'FLIRT',
      unitCount: 2,
      propulsion: 'ELECTRIC',
      lengthMeters: 155,
      originPortalId: 'P_30KJ',
      destPortalId: 'P_30VJ',
      preferredTrack: 'T05',
      approachClockSec: atTime(23, 44, 30),
      arrivalClockSec: atTime(23, 46),
      dwellSec: 60,
      departureClockSec: atTime(23, 48),
      notes: 'Napi záró járat 23:48-kor Siófok (30-V-jobb) irányába.',
    }
  );

  list.sort((a, b) => a.approachClockSec - b.approachClockSec);
  return list;
}

const MASTER_DAILY_TRAINS = buildMasterDailyTrains();

function sliceShiftTrains(
  startClockSec: number,
  endClockSec: number
): TrainScheduleItem[] {
  return MASTER_DAILY_TRAINS.filter(
    (t) => t.arrivalClockSec >= startClockSec && t.departureClockSec <= endClockSec
  ).map((t) => ({
    id: t.id,
    number: t.number,
    name: t.name,
    category: t.category,
    rollingStock: t.rollingStock,
    emuModel: t.emuModel,
    unitCount: t.unitCount,
    propulsion: t.propulsion,
    locoRear: t.locoRear,
    carTypes: t.carTypes,
    lengthMeters: t.lengthMeters,
    originPortalId: t.originPortalId,
    destPortalId: t.destPortalId,
    preferredTrack: t.preferredTrack,
    approachTimeSec: Math.max(5, t.approachClockSec - startClockSec),
    schedArrivalSec: t.arrivalClockSec - startClockSec,
    dwellSec: t.dwellSec,
    schedDepartureSec: t.departureClockSec - startClockSec,
    turnaroundInfo: t.turnaroundInfo,
    nextServiceNumber: t.nextServiceNumber,
    nextServiceName: t.nextServiceName,
    nextServiceCategory: t.nextServiceCategory,
    needsRefuel: t.needsRefuel,
    surplusFlirtUnits: t.surplusFlirtUnits,
    needsFlirtCouple: t.needsFlirtCouple,
    shouldStableIfIdle: t.shouldStableIfIdle,
    isThrough: t.isThrough,
    notes: t.notes,
  }));
}

const FULL_DAY_TRAINS = sliceShiftTrains(BASE_CLOCK_OFFSET, atTime(23, 55));
const EARLY_SHIFT_TRAINS = sliceShiftTrains(BASE_CLOCK_OFFSET, atTime(9, 0));
const DAY_SHIFT_TRAINS = sliceShiftTrains(atTime(9, 0), atTime(16, 30));
const EVENING_SHIFT_TRAINS = sliceShiftTrains(atTime(16, 30), atTime(23, 55));

export const SHIFTS: ShiftDefinition[] = [
  {
    id: 'shift_full_day',
    title: 'Teljes 24 órás napi menetrend (00:32 – 23:48)',
    subtitle: `00:30 – 23:55 · ${FULL_DAY_TRAINS.length} vonat · Összes napi járat`,
    difficulty: 'Nehéz',
    startTimeSec: BASE_CLOCK_OFFSET, // 00:30:00
    durationSec: atTime(23, 55) - BASE_CLOCK_OFFSET,
    description:
      'A teljes székesfehérvári napi forgalom minden járattal: a 00:32-kor érkező első S30-astól a 03:14–05:45-ös hajnali járatokon és az órás ütemes IC-, Z30-, G43-, S150-, Gemenc- és sebesvonatokon át egészen a 23:48-as záró vonatig. Használd az időátlépést az éjszakai szüneteknél!',
    trains: FULL_DAY_TRAINS,
  },
  {
    id: 'shift_morning',
    title: 'Éjszakai üzemkezdet és reggeli csúcs',
    subtitle: `00:30 – 09:00 · ${EARLY_SHIFT_TRAINS.length} vonat · 00:32-től`,
    difficulty: 'Könnyű',
    startTimeSec: BASE_CLOCK_OFFSET, // 00:30:00
    durationSec: atTime(9, 0) - BASE_CLOCK_OFFSET,
    description:
      'A 00:32-kor érkező éjszakai S30-assal induló szolgálat a 03:14–04:48 közötti első hajnali vonatokon keresztül egészen a sűrű reggeli csúcsforgalomig (Bakony, Göcsej, Balaton, Tópart IC, S150 és Gemenc IR).',
    trains: EARLY_SHIFT_TRAINS,
  },
  {
    id: 'shift_midday',
    title: 'Nappali ütemes csomóponti szolgálat',
    subtitle: `09:00 – 16:30 · ${DAY_SHIFT_TRAINS.length} vonat · Órás pók`,
    difficulty: 'Közepes',
    startTimeSec: atTime(9, 0),
    durationSec: atTime(16, 30) - atTime(9, 0),
    description:
      'Egész napos órás csomóponti pók: minden órában egyszerre futnak be és indulnak az észak- és dél-balatoni, veszprémi, budapesti, komáromi és sárbogárdi járatok tehervonatokkal kiegészítve.',
    trains: DAY_SHIFT_TRAINS,
  },
  {
    id: 'shift_summer',
    title: 'Délutáni csúcs és késő esti zárás',
    subtitle: `16:30 – 23:55 · ${EVENING_SHIFT_TRAINS.length} vonat · Esti csúcs`,
    difficulty: 'Nehéz',
    startTimeSec: atTime(16, 30),
    durationSec: atTime(23, 55) - atTime(16, 30),
    description:
      'A kora esti hazautazási csúcstól az utolsó 22:48-as Z30-ason és 23:42-es veszprémi járaton át egészen a 23:48-as záró balatoni vonatig.',
    trains: EVENING_SHIFT_TRAINS,
  },
];
