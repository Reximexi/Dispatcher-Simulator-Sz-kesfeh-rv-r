import {
  ComputedRoute,
  Direction,
  LevelCrossingDef,
  PortalDef,
  RouteKind,
  ShuntLeg,
  SignalDef,
  StationTrackDef,
  SwitchDef,
  SwitchRequirement,
  TrackEdge,
  TrackNode,
} from '../types/railway';

export const NODES: Record<string, TrackNode> = {
  // External Portals (Left / Kezdőpont - K)
  EXT_45K: { id: 'EXT_45K', x: 22, y: 476, kind: 'portal', label: '45-K' },
  EXT_30KB: { id: 'EXT_30KB', x: 22, y: 638, kind: 'portal', label: '30-K-bal' },
  EXT_30KJ: { id: 'EXT_30KJ', x: 22, y: 670, kind: 'portal', label: '30-K-jobb' },
  EXT_6K: { id: 'EXT_6K', x: 22, y: 702, kind: 'portal', label: '6-K' },

  // Left Entry Signals
  SIG_D: { id: 'SIG_D', x: 90, y: 544, kind: 'signal', label: 'D' },
  SIG_C: { id: 'SIG_C', x: 96, y: 638, kind: 'signal', label: 'C' },
  SIG_B: { id: 'SIG_B', x: 96, y: 670, kind: 'signal', label: 'B' },
  SIG_A: { id: 'SIG_A', x: 96, y: 702, kind: 'signal', label: 'A' },

  // Left Industrial / Auxiliary Spurs (45-K sidings + 6-K kihúzó)
  BUF_45M2: { id: 'BUF_45M2', x: 74, y: 414, kind: 'buffer' },
  SIG_V45M2: { id: 'SIG_V45M2', x: 102, y: 442, kind: 'signal', label: 'V45M2' },
  BUF_45M3: { id: 'BUF_45M3', x: 96, y: 386, kind: 'buffer' },
  SIG_V45M3: { id: 'SIG_V45M3', x: 128, y: 418, kind: 'signal', label: 'V45M3' },
  SW_2: { id: 'SW_2', x: 128, y: 468, kind: 'switch', label: '2' },
  SW_8: { id: 'SW_8', x: 162, y: 502, kind: 'switch', label: '8' },
  SIG_K45M1: { id: 'SIG_K45M1', x: 194, y: 502, kind: 'signal', label: 'K45M1' },
  BUF_45M1: { id: 'BUF_45M1', x: 304, y: 502, kind: 'buffer' },
  SW_10: { id: 'SW_10', x: 176, y: 702, kind: 'switch', label: '10' },
  SW_14: { id: 'SW_14', x: 216, y: 702, kind: 'switch', label: '14' },
  SW_4: { id: 'SW_4', x: 148, y: 742, kind: 'switch', label: '4' },
  SW_6: { id: 'SW_6', x: 196, y: 742, kind: 'switch', label: '6' },
  BUF_6K: { id: 'BUF_6K', x: 46, y: 742, kind: 'buffer' },
  SIG_V6K: { id: 'SIG_V6K', x: 128, y: 742, kind: 'signal', label: 'V6K' },
  AUX_6_SPUR2: { id: 'AUX_6_SPUR2', x: 96, y: 794, kind: 'buffer' },
  AUX_L_BOT2: { id: 'AUX_L_BOT2', x: 244, y: 790, kind: 'buffer' },

  // Left Throat Switches (K-oldal)
  SW_20: { id: 'SW_20', x: 232, y: 572, kind: 'switch', label: '20' },
  SW_26ab: { id: 'SW_26ab', x: 262, y: 602, kind: 'switch', label: '26ab' },
  SW_22: { id: 'SW_22', x: 278, y: 702, kind: 'switch', label: '22' },
  SW_28ab: { id: 'SW_28ab', x: 310, y: 670, kind: 'switch', label: '28ab' },
  SW_32ab: { id: 'SW_32ab', x: 298, y: 638, kind: 'switch', label: '32ab' },
  SW_30: { id: 'SW_30', x: 342, y: 638, kind: 'switch', label: '30' },
  SW_36ab: { id: 'SW_36ab', x: 378, y: 602, kind: 'switch', label: '36ab' },
  SW_34: { id: 'SW_34', x: 378, y: 670, kind: 'switch', label: '34' },
  SW_38: { id: 'SW_38', x: 396, y: 638, kind: 'switch', label: '38' },
  SW_46ab: { id: 'SW_46ab', x: 428, y: 670, kind: 'switch', label: '46ab' },
  SW_42: { id: 'SW_42', x: 410, y: 702, kind: 'switch', label: '42' },
  SW_52: { id: 'SW_52', x: 468, y: 670, kind: 'switch', label: '52' },
  SW_54: { id: 'SW_54', x: 460, y: 702, kind: 'switch', label: '54' },
  SW_62: { id: 'SW_62', x: 442, y: 734, kind: 'switch', label: '62' },
  SW_70ab: { id: 'SW_70ab', x: 474, y: 766, kind: 'switch', label: '70ab' },
  SW_76: { id: 'SW_76', x: 504, y: 796, kind: 'switch', label: '76' },
  AUX_BOT_STUB: { id: 'AUX_BOT_STUB', x: 388, y: 796, kind: 'buffer' },

  // Left Upper Ladder
  SW_44: { id: 'SW_44', x: 408, y: 572, kind: 'switch', label: '44' },
  AUX_44_STUB: { id: 'AUX_44_STUB', x: 346, y: 540, kind: 'buffer' },
  SW_50: { id: 'SW_50', x: 438, y: 572, kind: 'switch', label: '50' },
  SW_58: { id: 'SW_58', x: 482, y: 602, kind: 'switch', label: '58' },
  SW_60: { id: 'SW_60', x: 462, y: 572, kind: 'switch', label: '60' },
  SW_64ab: { id: 'SW_64ab', x: 494, y: 572, kind: 'switch', label: '64ab' },
  SW_66: { id: 'SW_66', x: 470, y: 540, kind: 'switch', label: '66' },
  SW_72: { id: 'SW_72', x: 526, y: 540, kind: 'switch', label: '72' },
  SIG_KCS: { id: 'SIG_KCS', x: 498, y: 512, kind: 'signal', label: 'KCS' },
  SW_74: { id: 'SW_74', x: 526, y: 484, kind: 'switch', label: '74' },
  SW_78: { id: 'SW_78', x: 554, y: 456, kind: 'switch', label: '78' },
  SW_80: { id: 'SW_80', x: 554, y: 512, kind: 'switch', label: '80' },
  SW_82: { id: 'SW_82', x: 582, y: 428, kind: 'switch', label: '82' },
  SW_84: { id: 'SW_84', x: 610, y: 400, kind: 'switch', label: '84' },
  SW_86: { id: 'SW_86', x: 638, y: 372, kind: 'switch', label: '86' },
  SW_88: { id: 'SW_88', x: 666, y: 372, kind: 'switch', label: '88' },
  SW_90: { id: 'SW_90', x: 526, y: 344, kind: 'switch', label: '90' },
  AUX_90_TOP: { id: 'AUX_90_TOP', x: 526, y: 232, kind: 'buffer' },

  // Yard Ladder Left (16..26)
  SW_112: { id: 'SW_112', x: 552, y: 318, kind: 'switch', label: '112' },
  SW_114: { id: 'SW_114', x: 694, y: 344, kind: 'switch', label: '114' },
  SW_116: { id: 'SW_116', x: 604, y: 266, kind: 'switch', label: '116' },
  SW_118: { id: 'SW_118', x: 578, y: 266, kind: 'switch', label: '118' },
  SW_120: { id: 'SW_120', x: 720, y: 318, kind: 'switch', label: '120' },
  SW_124: { id: 'SW_124', x: 656, y: 188, kind: 'switch', label: '124' },
  SW_126: { id: 'SW_126', x: 630, y: 214, kind: 'switch', label: '126' },
  SW_128: { id: 'SW_128', x: 630, y: 188, kind: 'switch', label: '128' },
  SW_130: { id: 'SW_130', x: 708, y: 136, kind: 'switch', label: '130' },

  // Siding Signals & Endpoints (16..26 + Kút + Kihúzó)
  SIG_K16: { id: 'SIG_K16', x: 734, y: 344, kind: 'signal', label: 'K16' },
  SIG_V16: { id: 'SIG_V16', x: 936, y: 344, kind: 'signal', label: 'V16' },
  SIG_K17: { id: 'SIG_K17', x: 756, y: 318, kind: 'signal', label: 'K17' },
  SIG_V17: { id: 'SIG_V17', x: 916, y: 318, kind: 'signal', label: 'V17' },
  SIG_K18: { id: 'SIG_K18', x: 756, y: 292, kind: 'signal', label: 'K18' },
  SIG_V18: { id: 'SIG_V18', x: 988, y: 292, kind: 'signal', label: 'V18' },
  SIG_K19: { id: 'SIG_K19', x: 650, y: 266, kind: 'signal', label: 'K19' },
  SIG_V19: { id: 'SIG_V19', x: 986, y: 266, kind: 'signal', label: 'V19' },
  SIG_K20: { id: 'SIG_K20', x: 650, y: 240, kind: 'signal', label: 'K20' },
  SIG_V20: { id: 'SIG_V20', x: 966, y: 240, kind: 'signal', label: 'V20' },
  SIG_K21: { id: 'SIG_K21', x: 680, y: 214, kind: 'signal', label: 'K21' },
  SIG_V21: { id: 'SIG_V21', x: 998, y: 214, kind: 'signal', label: 'V21' },
  SIG_K22: { id: 'SIG_K22', x: 700, y: 188, kind: 'signal', label: 'K22' },
  SIG_V22: { id: 'SIG_V22', x: 1004, y: 188, kind: 'signal', label: 'V22' },
  SIG_K23: { id: 'SIG_K23', x: 700, y: 162, kind: 'signal', label: 'K23' },
  SIG_V23: { id: 'SIG_V23', x: 980, y: 162, kind: 'signal', label: 'V23' },
  SIG_K24: { id: 'SIG_K24', x: 734, y: 136, kind: 'signal', label: 'K24' },
  SIG_V24: { id: 'SIG_V24', x: 1000, y: 136, kind: 'signal', label: 'V24' },
  SIG_K25: { id: 'SIG_K25', x: 740, y: 110, kind: 'signal', label: 'K25' },
  SIG_V25: { id: 'SIG_V25', x: 1000, y: 110, kind: 'signal', label: 'V25' },
  SIG_K26: { id: 'SIG_K26', x: 730, y: 84, kind: 'signal', label: 'K26' },
  SIG_V26: { id: 'SIG_V26', x: 885, y: 84, kind: 'signal', label: 'V26' },
  BUF_KUT: { id: 'BUF_KUT', x: 825, y: 52, kind: 'buffer' },
  SIG_VKUT: { id: 'SIG_VKUT', x: 905, y: 52, kind: 'signal', label: 'VKút' },
  BUF_KIH_N: { id: 'BUF_KIH_N', x: 935, y: 12, kind: 'buffer' },

  // Station Track West Signals (K-signals) & East Signals (V-signals)
  SIG_K1: { id: 'SIG_K1', x: 584, y: 796, kind: 'signal', label: 'K1' },
  SIG_V1: { id: 'SIG_V1', x: 800, y: 796, kind: 'signal', label: 'V1' },

  SIG_K2: { id: 'SIG_K2', x: 570, y: 766, kind: 'signal', label: 'K2' },
  SIG_V2: { id: 'SIG_V2', x: 800, y: 766, kind: 'signal', label: 'V2' },

  SIG_K3: { id: 'SIG_K3', x: 540, y: 734, kind: 'signal', label: 'K3' },
  SIG_V3: { id: 'SIG_V3', x: 890, y: 734, kind: 'signal', label: 'V3' },

  SIG_K4: { id: 'SIG_K4', x: 512, y: 702, kind: 'signal', label: 'K4' },
  SIG_V4: { id: 'SIG_V4', x: 922, y: 702, kind: 'signal', label: 'V4' },

  SIG_K5: { id: 'SIG_K5', x: 520, y: 670, kind: 'signal', label: 'K5' },
  SIG_V5: { id: 'SIG_V5', x: 978, y: 670, kind: 'signal', label: 'V5' },

  SIG_K6: { id: 'SIG_K6', x: 466, y: 638, kind: 'signal', label: 'K6' },
  SIG_V6: { id: 'SIG_V6', x: 986, y: 638, kind: 'signal', label: 'V6' },

  SIG_K7: { id: 'SIG_K7', x: 536, y: 602, kind: 'signal', label: 'K7' },
  BUF_07: { id: 'BUF_07', x: 718, y: 602, kind: 'buffer' },

  SIG_K8: { id: 'SIG_K8', x: 552, y: 572, kind: 'signal', label: 'K8' },
  SIG_V8: { id: 'SIG_V8', x: 704, y: 572, kind: 'signal', label: 'V8' },
  SW_104: { id: 'SW_104', x: 736, y: 540, kind: 'switch', label: '104' },

  SIG_K9a: { id: 'SIG_K9a', x: 584, y: 540, kind: 'signal', label: 'K9a' },
  SIG_V9a: { id: 'SIG_V9a', x: 696, y: 540, kind: 'signal', label: 'V9a' },
  SIG_K9: { id: 'SIG_K9', x: 764, y: 540, kind: 'signal', label: 'K9' },
  SIG_V9: { id: 'SIG_V9', x: 904, y: 540, kind: 'signal', label: 'V9' },

  SIG_K10: { id: 'SIG_K10', x: 590, y: 512, kind: 'signal', label: 'K10' },
  SIG_V10: { id: 'SIG_V10', x: 1114, y: 512, kind: 'signal', label: 'V10' },

  SIG_K11: { id: 'SIG_K11', x: 600, y: 484, kind: 'signal', label: 'K11' },
  SIG_V11: { id: 'SIG_V11', x: 1120, y: 484, kind: 'signal', label: 'V11' },

  SIG_K12: { id: 'SIG_K12', x: 630, y: 456, kind: 'signal', label: 'K12' },
  SIG_V12: { id: 'SIG_V12', x: 1106, y: 456, kind: 'signal', label: 'V12' },

  SIG_K13: { id: 'SIG_K13', x: 650, y: 428, kind: 'signal', label: 'K13' },
  SIG_V13: { id: 'SIG_V13', x: 1076, y: 428, kind: 'signal', label: 'V13' },

  SIG_K14: { id: 'SIG_K14', x: 680, y: 400, kind: 'signal', label: 'K14' },
  SIG_V14: { id: 'SIG_V14', x: 1054, y: 400, kind: 'signal', label: 'V14' },

  SIG_K15: { id: 'SIG_K15', x: 708, y: 372, kind: 'signal', label: 'K15' },
  SIG_V15: { id: 'SIG_V15', x: 1046, y: 372, kind: 'signal', label: 'V15' },

  // Right Throat Inner Switches (V-oldal)
  SW_69: { id: 'SW_69', x: 830, y: 766, kind: 'switch', label: '69' },
  SW_67: { id: 'SW_67', x: 860, y: 766, kind: 'switch', label: '67' },
  SW_65: { id: 'SW_65', x: 890, y: 796, kind: 'switch', label: '65' },
  SIG_KK2: { id: 'SIG_KK2', x: 924, y: 796, kind: 'signal', label: 'KK2' },
  SIG_VK2: { id: 'SIG_VK2', x: 1100, y: 796, kind: 'signal', label: 'VK2' },
  SIG_KK1: { id: 'SIG_KK1', x: 924, y: 824, kind: 'signal', label: 'KK1' },
  SIG_VK1: { id: 'SIG_VK1', x: 1100, y: 824, kind: 'signal', label: 'VK1' },
  SW_41: { id: 'SW_41', x: 1132, y: 796, kind: 'switch', label: '41' },
  SW_63: { id: 'SW_63', x: 890, y: 766, kind: 'switch', label: '63' },
  SW_35: { id: 'SW_35', x: 1162, y: 766, kind: 'switch', label: '35' },
  SW_55: { id: 'SW_55', x: 922, y: 734, kind: 'switch', label: '55' },
  SW_51: { id: 'SW_51', x: 954, y: 702, kind: 'switch', label: '51' },
  SW_49: { id: 'SW_49', x: 978, y: 702, kind: 'switch', label: '49' },
  SW_45: { id: 'SW_45', x: 1010, y: 670, kind: 'switch', label: '45' },
  SW_43ab: { id: 'SW_43ab', x: 1040, y: 670, kind: 'switch', label: '43ab' },
  SW_53: { id: 'SW_53', x: 1032, y: 638, kind: 'switch', label: '53' },
  SW_57: { id: 'SW_57', x: 1052, y: 638, kind: 'switch', label: '57' },
  SW_37ab: { id: 'SW_37ab', x: 1072, y: 638, kind: 'switch', label: '37ab' },
  SW_61: { id: 'SW_61', x: 934, y: 540, kind: 'switch', label: '61' },
  SW_29: { id: 'SW_29', x: 1170, y: 540, kind: 'switch', label: '29' },
  SW_31: { id: 'SW_31', x: 1176, y: 512, kind: 'switch', label: '31' },
  SW_33: { id: 'SW_33', x: 1152, y: 456, kind: 'switch', label: '33' },
  SW_47: { id: 'SW_47', x: 1096, y: 400, kind: 'switch', label: '47' },
  SW_39: { id: 'SW_39', x: 1124, y: 428, kind: 'switch', label: '39' },

  // Right Main Diagonal Ladder
  SW_27ab: { id: 'SW_27ab', x: 1204, y: 540, kind: 'switch', label: '27ab' },
  SW_23ab: { id: 'SW_23ab', x: 1236, y: 540, kind: 'switch', label: '23ab' },
  SW_21: { id: 'SW_21', x: 1302, y: 638, kind: 'switch', label: '21' },
  SW_19ab: { id: 'SW_19ab', x: 1334, y: 638, kind: 'switch', label: '19ab' },
  SW_25: { id: 'SW_25', x: 1260, y: 670, kind: 'switch', label: '25' },
  SW_17ab: { id: 'SW_17ab', x: 1366, y: 670, kind: 'switch', label: '17ab' },
  SW_15: { id: 'SW_15', x: 1280, y: 702, kind: 'switch', label: '15' },
  SW_13ab: { id: 'SW_13ab', x: 1398, y: 702, kind: 'switch', label: '13ab' },
  SW_9ab: { id: 'SW_9ab', x: 1430, y: 734, kind: 'switch', label: '9ab' },
  SW_7: { id: 'SW_7', x: 1462, y: 766, kind: 'switch', label: '7' },
  SW_5: { id: 'SW_5', x: 1504, y: 766, kind: 'switch', label: '5' },
  BUF_03_E: { id: 'BUF_03_E', x: 1545, y: 734, kind: 'buffer' },

  // Right Upper Yard (16..26 + Kút + Kihúzó 412 + East Kihúzó 3)
  SW_401: { id: 'SW_401', x: 1148, y: 400, kind: 'switch', label: '401' },
  SW_402: { id: 'SW_402', x: 1092, y: 344, kind: 'switch', label: '402' },
  SW_403: { id: 'SW_403', x: 1120, y: 278, kind: 'switch', label: '403' },
  SW_405: { id: 'SW_405', x: 1014, y: 266, kind: 'switch', label: '405' },
  SW_406: { id: 'SW_406', x: 1056, y: 214, kind: 'switch', label: '406' },
  SW_407: { id: 'SW_407', x: 1073, y: 188, kind: 'switch', label: '407' },
  SW_408: { id: 'SW_408', x: 1040, y: 292, kind: 'switch', label: '408' },
  SW_409: { id: 'SW_409', x: 1030, y: 188, kind: 'switch', label: '409' },
  SW_410: { id: 'SW_410', x: 966, y: 344, kind: 'switch', label: '410' },
  SW_411: { id: 'SW_411', x: 1033, y: 110, kind: 'switch', label: '411' },
  SW_412: { id: 'SW_412', x: 975, y: 52, kind: 'switch', label: '412' },
  SW_414: { id: 'SW_414', x: 935, y: 52, kind: 'switch', label: '414' },

  // East Kihúzó (Switch 3)
  SW_3: { id: 'SW_3', x: 1395, y: 512, kind: 'switch', label: '3' },
  BUF_3_E: { id: 'BUF_3_E', x: 1488, y: 512, kind: 'buffer' },

  // 30S-V Industrial Branch (kiágazás a 30-V-bal vágányból: A/1 -> A/2 -> KR -> 30S-V)
  BUF_30SV: { id: 'BUF_30SV', x: 1584, y: 461, kind: 'buffer' },
  SW_A1: { id: 'SW_A1', x: 1630, y: 473, kind: 'switch', label: 'A/1' },
  SW_A2: { id: 'SW_A2', x: 1630, y: 415, kind: 'switch', label: 'A/2' },
  SIG_KR: { id: 'SIG_KR', x: 1686, y: 359, kind: 'signal', label: 'KR' },
  EXT_30SV: { id: 'EXT_30SV', x: 1736, y: 309, kind: 'portal', label: '30S-V' },

  // 30-V-bal (Maroshegy mh. -> Siófok / Nagykanizsa / 29)
  SIG_Jh: { id: 'SIG_Jh', x: 1492, y: 611, kind: 'signal', label: 'Jh' },
  SIG_V6m: { id: 'SIG_V6m', x: 1532, y: 571, kind: 'signal', label: 'V6m' },
  SIG_Jm: { id: 'SIG_Jm', x: 1588, y: 515, kind: 'signal', label: 'Jm' },
  SIG_V6h: { id: 'SIG_V6h', x: 1680, y: 423, kind: 'signal', label: 'V6h' },
  SIG_J: { id: 'SIG_J', x: 1726, y: 377, kind: 'signal', label: 'J' },
  EXT_30VB: { id: 'EXT_30VB', x: 1782, y: 321, kind: 'portal', label: '30-V-bal' },

  // 30-V-jobb (Maroshegy mh. -> Siófok / Nagykanizsa / 29)
  SIG_Hh: { id: 'SIG_Hh', x: 1542, y: 642, kind: 'signal', label: 'Hh' },
  SIG_V5m: { id: 'SIG_V5m', x: 1582, y: 602, kind: 'signal', label: 'V5m' },
  SIG_Hm: { id: 'SIG_Hm', x: 1638, y: 546, kind: 'signal', label: 'Hm' },
  SIG_V5h: { id: 'SIG_V5h', x: 1730, y: 454, kind: 'signal', label: 'V5h' },
  SIG_H: { id: 'SIG_H', x: 1776, y: 408, kind: 'signal', label: 'H' },
  EXT_30VJ: { id: 'EXT_30VJ', x: 1832, y: 352, kind: 'portal', label: '30-V-jobb' },

  // 20-V (Veszprém)
  SIG_G: { id: 'SIG_G', x: 1596, y: 702, kind: 'signal', label: 'G' },
  EXT_20V: { id: 'EXT_20V', x: 1860, y: 702, kind: 'portal', label: '20-V' },

  // 5-V (Komárom) + 5/1 Csonka vágány (T5CS)
  SW_5_1: { id: 'SW_5_1', x: 1544, y: 806, kind: 'switch', label: '5/1' },
  SIG_K5CS: { id: 'SIG_K5CS', x: 1568, y: 830, kind: 'signal', label: 'K5cs' },
  BUF_5CS: { id: 'BUF_5CS', x: 1622, y: 884, kind: 'buffer' },
  BUF_5CS_S: { id: 'BUF_5CS_S', x: 1544, y: 892, kind: 'buffer' },
  SIG_Eh: { id: 'SIG_Eh', x: 1566, y: 766, kind: 'signal', label: 'Eh' },
  SIG_V2m: { id: 'SIG_V2m', x: 1628, y: 794, kind: 'signal', label: 'V2m' },
  SIG_Em: { id: 'SIG_Em', x: 1660, y: 826, kind: 'signal', label: 'Em' },
  SIG_V2h: { id: 'SIG_V2h', x: 1692, y: 858, kind: 'signal', label: 'V2h' },
  SW_6_1: { id: 'SW_6_1', x: 1714, y: 880, kind: 'switch', label: '6/1' },
  SW_6_2: { id: 'SW_6_2', x: 1756, y: 880, kind: 'switch', label: '6/2' },
  BUF_6_2: { id: 'BUF_6_2', x: 1724, y: 848, kind: 'buffer' },
  AUX_6_2_END: { id: 'AUX_6_2_END', x: 1812, y: 922, kind: 'buffer' },
  SIG_FJ1: { id: 'SIG_FJ1', x: 1742, y: 908, kind: 'signal', label: 'FJ1' },
  EXT_5V: { id: 'EXT_5V', x: 1774, y: 940, kind: 'portal', label: '5-V' },
};

export const PORTALS: PortalDef[] = [
  { id: 'P_45K', code: '45-K', name: 'Sárbogárd / Börgönd (45)', nodeId: 'EXT_45K', directionIn: 'EAST', directionOut: 'WEST', entrySignalId: 'SIG_D', x: 22, y: 476, textAnchor: 'start' },
  { id: 'P_30KB', code: '30-K-bal', name: 'Budapest-Déli felé/felől (bal)', nodeId: 'EXT_30KB', directionIn: 'EAST', directionOut: 'WEST', entrySignalId: 'SIG_C', x: 22, y: 638, textAnchor: 'start' },
  { id: 'P_30KJ', code: '30-K-jobb', name: 'Budapest-Déli felől (jobb)', nodeId: 'EXT_30KJ', directionIn: 'EAST', directionOut: 'WEST', entrySignalId: 'SIG_B', x: 22, y: 670, textAnchor: 'start' },
  { id: 'P_6K', code: '6-K', name: '6-os vonal (csak kiszolgáló menet)', nodeId: 'EXT_6K', directionIn: 'EAST', directionOut: 'WEST', entrySignalId: 'SIG_A', x: 22, y: 702, textAnchor: 'start' },
  { id: 'P_30SV', code: '30S-V', name: 'Sajátcélú vasútvonal / Iparvágány (30S-V)', nodeId: 'EXT_30SV', directionIn: 'WEST', directionOut: 'EAST', entrySignalId: 'SIG_KR', x: 1736, y: 309, textAnchor: 'start' },
  { id: 'P_30VB', code: '30-V-bal', name: 'Siófok / Tapolca felől (bal)', nodeId: 'EXT_30VB', directionIn: 'WEST', directionOut: 'EAST', entrySignalId: 'SIG_J', x: 1782, y: 321, textAnchor: 'start' },
  { id: 'P_30VJ', code: '30-V-jobb', name: 'Siófok / Tapolca felé (jobb)', nodeId: 'EXT_30VJ', directionIn: 'WEST', directionOut: 'EAST', entrySignalId: 'SIG_H', x: 1832, y: 352, textAnchor: 'start' },
  { id: 'P_20V', code: '20-V', name: 'Veszprém / Szombathely (20)', nodeId: 'EXT_20V', directionIn: 'WEST', directionOut: 'EAST', entrySignalId: 'SIG_G', x: 1860, y: 702, textAnchor: 'end' },
  { id: 'P_5V', code: '5-V', name: 'Komárom / Kisbér (5)', nodeId: 'EXT_5V', directionIn: 'WEST', directionOut: 'EAST', entrySignalId: 'SIG_FJ1', x: 1774, y: 940, textAnchor: 'start' },
];

export const LEVEL_CROSSINGS: LevelCrossingDef[] = [
  {
    id: 'SR_V5m',
    code: 'AS-V5m',
    name: 'Maroshegy I. közúti átjáró (V5m / V6m után)',
    x: 1585,
    y: 558,
    coveredEdgeIds: ['E_V5m_Hm', 'E_V6m_Jm'],
    angleDeg: -45,
  },
  {
    id: 'SR_V5h',
    code: 'AS-V5h',
    name: 'Maroshegy II. közúti átjáró (V5h / V6h után)',
    x: 1728,
    y: 415,
    coveredEdgeIds: ['E_V5h_H', 'E_V6h_J'],
    angleDeg: -45,
  },
];

export const STATION_TRACKS: StationTrackDef[] = [
  { id: 'T01', code: '01', name: '01. vágány', edgeId: 'E_T01', usableLength: 320, labelText: '01 (230m/174m)', hasPlatform: true, passengerPreferred: true, westSignalId: 'SIG_K1', eastSignalId: 'SIG_V1', y: 796, xStart: 584, xEnd: 800 },
  { id: 'T02', code: '02', name: '02. vágány', edgeId: 'E_T02', usableLength: 320, labelText: '02 (230m/223m)', hasPlatform: true, passengerPreferred: true, westSignalId: 'SIG_K2', eastSignalId: 'SIG_V2', y: 766, xStart: 570, xEnd: 800 },
  { id: 'T03', code: '03', name: '03. vágány', edgeId: 'E_T03', usableLength: 470, labelText: '03 (470m/295m)', hasPlatform: true, passengerPreferred: true, westSignalId: 'SIG_K3', eastSignalId: 'SIG_V3', y: 734, xStart: 540, xEnd: 890 },
  { id: 'T04', code: '04', name: '04. vágány', edgeId: 'E_T04', usableLength: 618, labelText: '04 (618m/303m)', hasPlatform: true, passengerPreferred: true, westSignalId: 'SIG_K4', eastSignalId: 'SIG_V4', y: 702, xStart: 512, xEnd: 922 },
  { id: 'T05', code: '05', name: '05. vágány', edgeId: 'E_T05', usableLength: 635, labelText: '05 (635m/375m)', hasPlatform: true, passengerPreferred: true, westSignalId: 'SIG_K5', eastSignalId: 'SIG_V5', y: 670, xStart: 520, xEnd: 978 },
  { id: 'T06', code: '06', name: '06. vágány', edgeId: 'E_T06', usableLength: 687, labelText: '06 (687m/461m)', hasPlatform: true, passengerPreferred: true, westSignalId: 'SIG_K6', eastSignalId: 'SIG_V6', y: 638, xStart: 466, xEnd: 986 },
  { id: 'T07', code: '07', name: '07. csonka', edgeId: 'E_T07', usableLength: 164, passengerLength: 88, labelText: '07 csonka (164m/88m)', hasPlatform: true, passengerPreferred: true, isSiding: false, westSignalId: 'SIG_K7', y: 602, xStart: 536, xEnd: 718 },
  { id: 'T08', code: '08', name: '08. vágány', edgeId: 'E_T08', usableLength: 115, labelText: '08 (115m)', hasPlatform: true, passengerPreferred: true, westSignalId: 'SIG_K8', eastSignalId: 'SIG_V8', y: 572, xStart: 552, xEnd: 704 },
  { id: 'T09', code: '09', name: '09. vágány', edgeId: 'E_T09', usableLength: 340, labelText: '09 (340m)', hasPlatform: true, passengerPreferred: true, westSignalId: 'SIG_K9', eastSignalId: 'SIG_V9', y: 540, xStart: 764, xEnd: 904 },
  { id: 'T10', code: '10', name: '10. vágány', edgeId: 'E_T10', usableLength: 714, labelText: '10 (714m)', hasPlatform: false, passengerPreferred: false, westSignalId: 'SIG_K10', eastSignalId: 'SIG_V10', y: 512, xStart: 590, xEnd: 1114 },
  { id: 'T11', code: '11', name: '11. vágány', edgeId: 'E_T11', usableLength: 718, labelText: '11 (718m)', hasPlatform: false, passengerPreferred: false, westSignalId: 'SIG_K11', eastSignalId: 'SIG_V11', y: 484, xStart: 600, xEnd: 1120 },
  { id: 'T12', code: '12', name: '12. vágány', edgeId: 'E_T12', usableLength: 898, labelText: '12 (898m)', hasPlatform: false, passengerPreferred: false, westSignalId: 'SIG_K12', eastSignalId: 'SIG_V12', y: 456, xStart: 630, xEnd: 1106 },
  { id: 'T13', code: '13', name: '13. vágány', edgeId: 'E_T13', usableLength: 653, labelText: '13 (653m)', hasPlatform: false, passengerPreferred: false, westSignalId: 'SIG_K13', eastSignalId: 'SIG_V13', y: 428, xStart: 650, xEnd: 1076 },
  { id: 'T14', code: '14', name: '14. vágány', edgeId: 'E_T14', usableLength: 583, labelText: '14 (583m)', hasPlatform: false, passengerPreferred: false, westSignalId: 'SIG_K14', eastSignalId: 'SIG_V14', y: 400, xStart: 680, xEnd: 1054 },
  { id: 'T15', code: '15', name: '15. vágány', edgeId: 'E_T15', usableLength: 552, labelText: '15 (552m)', hasPlatform: false, passengerPreferred: false, westSignalId: 'SIG_K15', eastSignalId: 'SIG_V15', y: 372, xStart: 708, xEnd: 1046 },
  // Mellékvágányok (16..26, Kerti 1 & 2, Üzemanyagkút, 6-K kihúzó, 5-V csonka)
  { id: 'T16', code: '16', name: '16. tárolóvágány', edgeId: 'E_T16', usableLength: 590, labelText: '16 (590m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K16', eastSignalId: 'SIG_V16', y: 344, xStart: 734, xEnd: 936 },
  { id: 'T17', code: '17', name: '17. tárolóvágány', edgeId: 'E_T17', usableLength: 560, labelText: '17 (560m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K17', eastSignalId: 'SIG_V17', y: 318, xStart: 756, xEnd: 916 },
  { id: 'T18', code: '18', name: '18. tárolóvágány', edgeId: 'E_T18', usableLength: 560, labelText: '18 (560m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K18', eastSignalId: 'SIG_V18', y: 292, xStart: 756, xEnd: 988 },
  { id: 'T19', code: '19', name: '19. tárolóvágány', edgeId: 'E_T19', usableLength: 560, labelText: '19 (560m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K19', eastSignalId: 'SIG_V19', y: 266, xStart: 650, xEnd: 986 },
  { id: 'T20', code: '20', name: '20. tárolóvágány', edgeId: 'E_T20', usableLength: 590, labelText: '20 (590m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K20', eastSignalId: 'SIG_V20', y: 240, xStart: 650, xEnd: 966 },
  { id: 'T21', code: '21', name: '21. tárolóvágány', edgeId: 'E_T21', usableLength: 520, labelText: '21 (520m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K21', eastSignalId: 'SIG_V21', y: 214, xStart: 680, xEnd: 998 },
  { id: 'T22', code: '22', name: '22. tárolóvágány', edgeId: 'E_T22', usableLength: 500, labelText: '22 (500m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K22', eastSignalId: 'SIG_V22', y: 188, xStart: 700, xEnd: 1004 },
  { id: 'T23', code: '23', name: '23. tárolóvágány', edgeId: 'E_T23', usableLength: 520, labelText: '23 (520m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K23', eastSignalId: 'SIG_V23', y: 162, xStart: 700, xEnd: 980 },
  { id: 'T24', code: '24', name: '24. tárolóvágány', edgeId: 'E_T24', usableLength: 510, labelText: '24 (510m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K24', eastSignalId: 'SIG_V24', y: 136, xStart: 734, xEnd: 1000 },
  { id: 'T25', code: '25', name: '25. tárolóvágány', edgeId: 'E_T25', usableLength: 455, labelText: '25 (455m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K25', eastSignalId: 'SIG_V25', y: 110, xStart: 740, xEnd: 1000 },
  { id: 'T26', code: '26', name: '26. tároló (mérleg)', edgeId: 'E_T26', usableLength: 400, labelText: '26 (400m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K26', eastSignalId: 'SIG_V26', y: 84, xStart: 730, xEnd: 885 },
  { id: 'TKUT', code: 'Kút', name: 'Üzemanyagkút (dízel)', edgeId: 'E_TKUT', usableLength: 160, labelText: 'Kút (160m)', hasPlatform: false, passengerPreferred: false, isSiding: true, isFuelDepot: true, eastSignalId: 'SIG_VKUT', y: 52, xStart: 825, xEnd: 905 },
  { id: 'TK2', code: 'Kerti 2', name: 'Kerti 2. vágány', edgeId: 'E_TK2', usableLength: 292, labelText: 'Kerti 2. (292m)', hasPlatform: false, passengerPreferred: false, isSiding: true, maxFlirtUnits: 2, maxKissUnits: 1, westSignalId: 'SIG_KK2', eastSignalId: 'SIG_VK2', y: 796, xStart: 924, xEnd: 1100 },
  { id: 'TK1', code: 'Kerti 1', name: 'Kerti 1. vágány', edgeId: 'E_TK1', usableLength: 292, labelText: 'Kerti 1. (292m)', hasPlatform: false, passengerPreferred: false, isSiding: true, maxFlirtUnits: 2, maxKissUnits: 1, westSignalId: 'SIG_KK1', eastSignalId: 'SIG_VK1', y: 824, xStart: 924, xEnd: 1100 },
  { id: 'T6K', code: '6-K kihúzó', name: '6-os vonali dízel tároló', edgeId: 'E_T6K', usableLength: 210, labelText: '6-K kihúzó (210m)', hasPlatform: false, passengerPreferred: false, isSiding: true, isDieselHoldTrack: true, eastSignalId: 'SIG_V6K', y: 742, xStart: 46, xEnd: 128, labelDy: -14 },
  { id: 'T5CS', code: '5-V csonka', name: '5-ös vonali kihúzó csonka (5/1)', edgeId: 'E_T5CS', usableLength: 160, labelText: '5-V csonka', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K5CS', y: 830, yEnd: 884, xStart: 1568, xEnd: 1622, labelDx: 14, labelDy: -8 },
  { id: 'T45M1', code: '45M-1', name: '45-ös vonali 1. mellékvágány', edgeId: 'E_T45M1', usableLength: 160, labelText: '45M-1 (160m)', hasPlatform: false, passengerPreferred: false, isSiding: true, westSignalId: 'SIG_K45M1', y: 502, xStart: 194, xEnd: 304 },
  { id: 'T45M2', code: '45M-2', name: '45-ös vonali 2. csonkavágány', edgeId: 'E_T45M2', usableLength: 120, labelText: '45M-2 (120m)', hasPlatform: false, passengerPreferred: false, isSiding: true, eastSignalId: 'SIG_V45M2', y: 414, yEnd: 442, xStart: 74, xEnd: 102, labelDx: -14, labelDy: 16 },
  { id: 'T45M3', code: '45M-3', name: '45-ös vonali 3. csonkavágány', edgeId: 'E_T45M3', usableLength: 140, labelText: '45M-3 (140m)', hasPlatform: false, passengerPreferred: false, isSiding: true, eastSignalId: 'SIG_V45M3', y: 386, yEnd: 418, xStart: 96, xEnd: 128, labelDx: 10, labelDy: -7 },
];

export const DECORATIVE_TRACKS: Array<{ label: string; x1: number; x2: number; y: number }> = [];

export const SIGNALS: SignalDef[] = [
  // Left Entry Signals (MÁV F.1. tolatásjelzővel egyesített fényfőjelzők)
  { id: 'SIG_D', nodeId: 'SIG_D', x: 90, y: 544, label: 'D', direction: 'EAST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_45K', lineLabel: '45-K', angleDeg: 45, labelDx: -11, labelDy: 14 },
  { id: 'SIG_C', nodeId: 'SIG_C', x: 96, y: 638, label: 'C', direction: 'EAST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_30KB', lineLabel: '30-K-bal', labelDy: 15 },
  { id: 'SIG_B', nodeId: 'SIG_B', x: 96, y: 670, label: 'B', direction: 'EAST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_30KJ', lineLabel: '30-K-jobb', labelDy: 15 },
  { id: 'SIG_A', nodeId: 'SIG_A', x: 96, y: 702, label: 'A', direction: 'EAST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_6K', lineLabel: '6-K', labelDy: 15 },

  // Right Entry Signals (MÁV F.1. tolatásjelzővel egyesített fényfőjelzők)
  { id: 'SIG_KR', nodeId: 'SIG_KR', x: 1686, y: 359, label: 'KR', direction: 'WEST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_30SV', lineLabel: '30S-V', angleDeg: -45, labelDx: -11, labelDy: -9 },
  { id: 'SIG_J', nodeId: 'SIG_J', x: 1726, y: 377, label: 'J', direction: 'WEST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_30VB', lineLabel: '30-V-bal', angleDeg: -45, labelDx: -11, labelDy: -9 },
  { id: 'SIG_H', nodeId: 'SIG_H', x: 1776, y: 408, label: 'H', direction: 'WEST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_30VJ', lineLabel: '30-V-jobb', angleDeg: -45, labelDx: -11, labelDy: -9 },
  { id: 'SIG_G', nodeId: 'SIG_G', x: 1596, y: 702, label: 'G', direction: 'WEST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_20V', lineLabel: '20-V', labelDy: -7 },
  { id: 'SIG_FJ1', nodeId: 'SIG_FJ1', x: 1742, y: 908, label: 'FJ1', direction: 'WEST', kind: 'ENTRY', isCombinedShuntSignal: true, portalId: 'P_5V', lineLabel: '5-V', angleDeg: 45, labelDx: 12, labelDy: -8 },

  // Station Westbound Exit Signals (K1..K15) — egyesített főjelzők
  { id: 'SIG_K1', nodeId: 'SIG_K1', x: 584, y: 796, label: 'K1', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T01' },
  { id: 'SIG_K2', nodeId: 'SIG_K2', x: 570, y: 766, label: 'K2', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T02' },
  { id: 'SIG_K3', nodeId: 'SIG_K3', x: 540, y: 734, label: 'K3', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T03' },
  { id: 'SIG_K4', nodeId: 'SIG_K4', x: 512, y: 702, label: 'K4', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T04' },
  { id: 'SIG_K5', nodeId: 'SIG_K5', x: 520, y: 670, label: 'K5', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T05' },
  { id: 'SIG_K6', nodeId: 'SIG_K6', x: 466, y: 638, label: 'K6', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T06' },
  { id: 'SIG_K7', nodeId: 'SIG_K7', x: 536, y: 602, label: 'K7', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T07' },
  { id: 'SIG_K8', nodeId: 'SIG_K8', x: 552, y: 572, label: 'K8', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T08' },
  { id: 'SIG_K9', nodeId: 'SIG_K9', x: 764, y: 540, label: 'K9', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T09' },
  { id: 'SIG_K10', nodeId: 'SIG_K10', x: 590, y: 512, label: 'K10', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T10' },
  { id: 'SIG_K11', nodeId: 'SIG_K11', x: 600, y: 484, label: 'K11', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T11' },
  { id: 'SIG_K12', nodeId: 'SIG_K12', x: 630, y: 456, label: 'K12', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T12' },
  { id: 'SIG_K13', nodeId: 'SIG_K13', x: 650, y: 428, label: 'K13', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T13' },
  { id: 'SIG_K14', nodeId: 'SIG_K14', x: 680, y: 400, label: 'K14', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T14' },
  { id: 'SIG_K15', nodeId: 'SIG_K15', x: 708, y: 372, label: 'K15', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T15' },

  // Station Eastbound Exit Signals (V1..V15) — egyesített főjelzők
  { id: 'SIG_V1', nodeId: 'SIG_V1', x: 800, y: 796, label: 'V1', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T01', labelDy: 12 },
  { id: 'SIG_V2', nodeId: 'SIG_V2', x: 800, y: 766, label: 'V2', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T02', labelDy: 11 },
  { id: 'SIG_V3', nodeId: 'SIG_V3', x: 890, y: 734, label: 'V3', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T03', labelDx: -12, labelDy: 11 },
  { id: 'SIG_V4', nodeId: 'SIG_V4', x: 922, y: 702, label: 'V4', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T04', labelDx: -11, labelDy: 11 },
  { id: 'SIG_V5', nodeId: 'SIG_V5', x: 978, y: 670, label: 'V5', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T05', labelDy: 11 },
  { id: 'SIG_V6', nodeId: 'SIG_V6', x: 986, y: 638, label: 'V6', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T06', labelDy: 11 },
  { id: 'SIG_V8', nodeId: 'SIG_V8', x: 704, y: 572, label: 'V8', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T08', labelDy: 11 },
  { id: 'SIG_V9', nodeId: 'SIG_V9', x: 904, y: 540, label: 'V9', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T09', labelDy: -8 },
  { id: 'SIG_V10', nodeId: 'SIG_V10', x: 1114, y: 512, label: 'V10', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T10', labelDy: 11 },
  { id: 'SIG_V11', nodeId: 'SIG_V11', x: 1120, y: 484, label: 'V11', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T11', labelDy: 11 },
  { id: 'SIG_V12', nodeId: 'SIG_V12', x: 1106, y: 456, label: 'V12', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T12', labelDy: 11 },
  { id: 'SIG_V13', nodeId: 'SIG_V13', x: 1076, y: 428, label: 'V13', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T13', labelDy: 11 },
  { id: 'SIG_V14', nodeId: 'SIG_V14', x: 1054, y: 400, label: 'V14', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T14', labelDy: 11 },
  { id: 'SIG_V15', nodeId: 'SIG_V15', x: 1046, y: 372, label: 'V15', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T15', labelDy: 11 },

  // Group & Advance Exit Signals (KCS, K9a) + Intermediate Block Signals
  { id: 'SIG_KCS', nodeId: 'SIG_KCS', x: 498, y: 512, label: 'KCS', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, groupTrackIds: ['T10', 'T11', 'T12', 'T13', 'T14', 'T15'], lineLabel: '10–15. vg. csoportkijárat', angleDeg: -45, labelDx: -14, labelDy: -7 },
  { id: 'SIG_K9a', nodeId: 'SIG_K9a', x: 584, y: 540, label: 'K9a', direction: 'WEST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T09', groupTrackIds: ['T09'], lineLabel: '09. vágány kijárat', labelDy: -7 },
  { id: 'SIG_V9a', nodeId: 'SIG_V9a', x: 696, y: 540, label: 'V9a', direction: 'EAST', kind: 'EXIT', isCombinedShuntSignal: true, trackId: 'T09', groupTrackIds: ['T09'], lineLabel: '09a. vágány (104-es váltó egyenes)', flipMastSide: true, labelDy: 19 },
  { id: 'SIG_Jh', nodeId: 'SIG_Jh', x: 1492, y: 611, label: 'Jh', direction: 'WEST', kind: 'BLOCK', portalId: 'P_30VB', lineLabel: '30-V-bal (Maroshegy)', angleDeg: -45, labelDx: -10, labelDy: -9 },
  { id: 'SIG_V6m', nodeId: 'SIG_V6m', x: 1532, y: 571, label: 'V6m', direction: 'EAST', kind: 'BLOCK', portalId: 'P_30VB', lineLabel: '30-V-bal (Maroshegy)', angleDeg: -45, labelDx: 12, labelDy: 12 },
  { id: 'SIG_Jm', nodeId: 'SIG_Jm', x: 1588, y: 515, label: 'Jm', direction: 'WEST', kind: 'BLOCK', portalId: 'P_30VB', lineLabel: '30-V-bal (Maroshegy)', angleDeg: -45, labelDx: -10, labelDy: -9 },
  { id: 'SIG_V6h', nodeId: 'SIG_V6h', x: 1680, y: 423, label: 'V6h', direction: 'EAST', kind: 'BLOCK', portalId: 'P_30VB', lineLabel: '30-V-bal (Maroshegy)', angleDeg: -45, labelDx: 12, labelDy: 12 },
  { id: 'SIG_Hh', nodeId: 'SIG_Hh', x: 1542, y: 642, label: 'Hh', direction: 'WEST', kind: 'BLOCK', portalId: 'P_30VJ', lineLabel: '30-V-jobb (Maroshegy)', angleDeg: -45, labelDx: -10, labelDy: -9 },
  { id: 'SIG_V5m', nodeId: 'SIG_V5m', x: 1582, y: 602, label: 'V5m', direction: 'EAST', kind: 'BLOCK', portalId: 'P_30VJ', lineLabel: '30-V-jobb (Maroshegy)', angleDeg: -45, labelDx: 12, labelDy: 12 },
  { id: 'SIG_Hm', nodeId: 'SIG_Hm', x: 1638, y: 546, label: 'Hm', direction: 'WEST', kind: 'BLOCK', portalId: 'P_30VJ', lineLabel: '30-V-jobb (Maroshegy)', angleDeg: -45, labelDx: -10, labelDy: -9 },
  { id: 'SIG_V5h', nodeId: 'SIG_V5h', x: 1730, y: 454, label: 'V5h', direction: 'EAST', kind: 'BLOCK', portalId: 'P_30VJ', lineLabel: '30-V-jobb (Maroshegy)', angleDeg: -45, labelDx: 12, labelDy: 12 },
  { id: 'SIG_Eh', nodeId: 'SIG_Eh', x: 1566, y: 766, label: 'Eh', direction: 'WEST', kind: 'BLOCK', portalId: 'P_5V', lineLabel: '5-V (Komárom)', labelDy: -7 },
  { id: 'SIG_V2m', nodeId: 'SIG_V2m', x: 1628, y: 794, label: 'V2m', direction: 'EAST', kind: 'BLOCK', portalId: 'P_5V', lineLabel: '5-V (Komárom)', angleDeg: 45, labelDx: -12, labelDy: 12 },
  { id: 'SIG_Em', nodeId: 'SIG_Em', x: 1660, y: 826, label: 'Em', direction: 'WEST', kind: 'BLOCK', portalId: 'P_5V', lineLabel: '5-V (Komárom)', angleDeg: 45, labelDx: 12, labelDy: -7 },
  { id: 'SIG_V2h', nodeId: 'SIG_V2h', x: 1692, y: 858, label: 'V2h', direction: 'EAST', kind: 'BLOCK', portalId: 'P_5V', lineLabel: '5-V (Komárom)', angleDeg: 45, labelDx: -12, labelDy: 12 },

  // Siding Dwarf Shunt Signals (16..26, Kerti 1..2, Kút, 6-K, 5-V csonka)
  { id: 'SIG_K16', nodeId: 'SIG_K16', x: 734, y: 344, label: 'K16', direction: 'WEST', kind: 'SHUNT', trackId: 'T16' },
  { id: 'SIG_V16', nodeId: 'SIG_V16', x: 936, y: 344, label: 'V16', direction: 'EAST', kind: 'SHUNT', trackId: 'T16' },
  { id: 'SIG_K17', nodeId: 'SIG_K17', x: 756, y: 318, label: 'K17', direction: 'WEST', kind: 'SHUNT', trackId: 'T17' },
  { id: 'SIG_V17', nodeId: 'SIG_V17', x: 916, y: 318, label: 'V17', direction: 'EAST', kind: 'SHUNT', trackId: 'T17' },
  { id: 'SIG_K18', nodeId: 'SIG_K18', x: 756, y: 292, label: 'K18', direction: 'WEST', kind: 'SHUNT', trackId: 'T18' },
  { id: 'SIG_V18', nodeId: 'SIG_V18', x: 988, y: 292, label: 'V18', direction: 'EAST', kind: 'SHUNT', trackId: 'T18' },
  { id: 'SIG_K19', nodeId: 'SIG_K19', x: 650, y: 266, label: 'K19', direction: 'WEST', kind: 'SHUNT', trackId: 'T19' },
  { id: 'SIG_V19', nodeId: 'SIG_V19', x: 986, y: 266, label: 'V19', direction: 'EAST', kind: 'SHUNT', trackId: 'T19' },
  { id: 'SIG_K20', nodeId: 'SIG_K20', x: 650, y: 240, label: 'K20', direction: 'WEST', kind: 'SHUNT', trackId: 'T20' },
  { id: 'SIG_V20', nodeId: 'SIG_V20', x: 966, y: 240, label: 'V20', direction: 'EAST', kind: 'SHUNT', trackId: 'T20' },
  { id: 'SIG_K21', nodeId: 'SIG_K21', x: 680, y: 214, label: 'K21', direction: 'WEST', kind: 'SHUNT', trackId: 'T21' },
  { id: 'SIG_V21', nodeId: 'SIG_V21', x: 998, y: 214, label: 'V21', direction: 'EAST', kind: 'SHUNT', trackId: 'T21' },
  { id: 'SIG_K22', nodeId: 'SIG_K22', x: 700, y: 188, label: 'K22', direction: 'WEST', kind: 'SHUNT', trackId: 'T22' },
  { id: 'SIG_V22', nodeId: 'SIG_V22', x: 1004, y: 188, label: 'V22', direction: 'EAST', kind: 'SHUNT', trackId: 'T22' },
  { id: 'SIG_K23', nodeId: 'SIG_K23', x: 700, y: 162, label: 'K23', direction: 'WEST', kind: 'SHUNT', trackId: 'T23' },
  { id: 'SIG_V23', nodeId: 'SIG_V23', x: 980, y: 162, label: 'V23', direction: 'EAST', kind: 'SHUNT', trackId: 'T23' },
  { id: 'SIG_K24', nodeId: 'SIG_K24', x: 734, y: 136, label: 'K24', direction: 'WEST', kind: 'SHUNT', trackId: 'T24' },
  { id: 'SIG_V24', nodeId: 'SIG_V24', x: 1000, y: 136, label: 'V24', direction: 'EAST', kind: 'SHUNT', trackId: 'T24' },
  { id: 'SIG_K25', nodeId: 'SIG_K25', x: 740, y: 110, label: 'K25', direction: 'WEST', kind: 'SHUNT', trackId: 'T25' },
  { id: 'SIG_V25', nodeId: 'SIG_V25', x: 1000, y: 110, label: 'V25', direction: 'EAST', kind: 'SHUNT', trackId: 'T25' },
  { id: 'SIG_K26', nodeId: 'SIG_K26', x: 730, y: 84, label: 'K26', direction: 'WEST', kind: 'SHUNT', trackId: 'T26' },
  { id: 'SIG_V26', nodeId: 'SIG_V26', x: 885, y: 84, label: 'V26', direction: 'EAST', kind: 'SHUNT', trackId: 'T26' },
  { id: 'SIG_VKUT', nodeId: 'SIG_VKUT', x: 905, y: 52, label: 'VKút', direction: 'EAST', kind: 'SHUNT', trackId: 'TKUT' },
  { id: 'SIG_KK2', nodeId: 'SIG_KK2', x: 924, y: 796, label: 'KK2', direction: 'WEST', kind: 'SHUNT', trackId: 'TK2' },
  { id: 'SIG_VK2', nodeId: 'SIG_VK2', x: 1100, y: 796, label: 'VK2', direction: 'EAST', kind: 'SHUNT', trackId: 'TK2' },
  { id: 'SIG_KK1', nodeId: 'SIG_KK1', x: 924, y: 824, label: 'KK1', direction: 'WEST', kind: 'SHUNT', trackId: 'TK1' },
  { id: 'SIG_VK1', nodeId: 'SIG_VK1', x: 1100, y: 824, label: 'VK1', direction: 'EAST', kind: 'SHUNT', trackId: 'TK1' },
  { id: 'SIG_V6K', nodeId: 'SIG_V6K', x: 128, y: 742, label: 'V6K', direction: 'EAST', kind: 'SHUNT', isMastShuntSignal: true, trackId: 'T6K', governedEdgeId: 'E_V6K_4', lineLabel: '6-K csonka → fővágányok', labelDy: 14 },
  { id: 'SIG_K5CS', nodeId: 'SIG_K5CS', x: 1568, y: 830, label: 'K5cs', direction: 'WEST', kind: 'SHUNT', trackId: 'T5CS', angleDeg: 45, labelDx: -13, labelDy: 12 },
  { id: 'SIG_K45M1', nodeId: 'SIG_K45M1', x: 194, y: 502, label: 'K45M1', direction: 'WEST', kind: 'SHUNT', trackId: 'T45M1', labelDy: -8 },
  { id: 'SIG_V45M2', nodeId: 'SIG_V45M2', x: 102, y: 442, label: 'V45M2', direction: 'EAST', kind: 'SHUNT', trackId: 'T45M2', angleDeg: 45, labelDx: -16, labelDy: 12 },
  { id: 'SIG_V45M3', nodeId: 'SIG_V45M3', x: 128, y: 418, label: 'V45M3', direction: 'EAST', kind: 'SHUNT', trackId: 'T45M3', labelDx: 18, labelDy: 4 },

  // Main-track Switch Dwarf Shunt Signals — K-oldal (terelési irányok szerint)
  { id: 'SIG_To10V', nodeId: 'SW_10', governedEdgeId: 'E_10_14', switchId: '10', x: 196, y: 702, label: 'To10', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To14K', nodeId: 'SW_22', governedEdgeId: 'E_14_22', switchId: '22', x: 248, y: 702, label: 'To14', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To22N', nodeId: 'SW_22', governedEdgeId: 'E_22_42', switchId: '22', x: 304, y: 702, label: 'To22a', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To22R', nodeId: 'SW_22', governedEdgeId: 'E_22_28ab', switchId: '22', x: 294, y: 686, label: 'To22b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: -13, labelDy: -7 },
  { id: 'SIG_To20K', nodeId: 'SW_20', governedEdgeId: 'E_8_20', switchId: '20', x: 204, y: 544, label: 'To20a', direction: 'EAST', kind: 'SHUNT', angleDeg: 45, labelDx: -12, labelDy: -8 },
  { id: 'SIG_To20V', nodeId: 'SW_20', governedEdgeId: 'E_20_44', switchId: '20', x: 264, y: 572, label: 'To20b', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To26K', nodeId: 'SW_26ab', governedEdgeId: 'E_D_26ab', switchId: '26ab', x: 232, y: 602, label: 'To26a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To26V', nodeId: 'SW_26ab', governedEdgeId: 'E_26ab_36ab', switchId: '26ab', x: 288, y: 602, label: 'To26b', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To32K', nodeId: 'SW_32ab', governedEdgeId: 'E_C_32ab', switchId: '32ab', x: 270, y: 638, label: 'To32a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To32KR', nodeId: 'SW_32ab', governedEdgeId: 'E_26ab_32ab', switchId: '32ab', x: 280, y: 620, label: 'To32b', direction: 'EAST', kind: 'SHUNT', angleDeg: 45, labelDx: 12, labelDy: -8 },
  { id: 'SIG_To32V', nodeId: 'SW_32ab', governedEdgeId: 'E_32ab_30', switchId: '32ab', x: 318, y: 638, label: 'To32c', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To28K', nodeId: 'SW_28ab', governedEdgeId: 'E_B_28ab', switchId: '28ab', x: 276, y: 670, label: 'To28a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To28V', nodeId: 'SW_28ab', governedEdgeId: 'E_28ab_34', switchId: '28ab', x: 336, y: 670, label: 'To28b', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To28VR', nodeId: 'SW_28ab', governedEdgeId: 'E_28ab_30', switchId: '28ab', x: 326, y: 654, label: 'To28c', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: -12, labelDy: -7 },
  { id: 'SIG_To30V', nodeId: 'SW_30', governedEdgeId: 'E_30_38', switchId: '30', x: 370, y: 638, label: 'To30a', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To30U', nodeId: 'SW_30', governedEdgeId: 'E_30_36ab', switchId: '30', x: 360, y: 620, label: 'To30b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: -12, labelDy: -8 },
  { id: 'SIG_To30D', nodeId: 'SW_30', governedEdgeId: 'E_30_34', switchId: '30', x: 360, y: 654, label: 'To30c', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: -12, labelDy: 12 },
  { id: 'SIG_To36K', nodeId: 'SW_36ab', governedEdgeId: 'E_26ab_36ab', switchId: '36ab', x: 354, y: 602, label: 'To36a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To36V', nodeId: 'SW_36ab', governedEdgeId: 'E_36ab_44', switchId: '36ab', x: 393, y: 587, label: 'To36b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: 12, labelDy: 10 },
  { id: 'SIG_To38V', nodeId: 'SW_38', governedEdgeId: 'E_38_46ab', switchId: '38', x: 412, y: 654, label: 'To38', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 12, labelDy: -6 },
  { id: 'SIG_To34V', nodeId: 'SW_34', governedEdgeId: 'E_34_42', switchId: '34', x: 394, y: 686, label: 'To34', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 12, labelDy: -6 },
  { id: 'SIG_To42K', nodeId: 'SW_42', governedEdgeId: 'E_22_42', switchId: '42', x: 382, y: 702, label: 'To42a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To42V', nodeId: 'SW_42', governedEdgeId: 'E_42_62', switchId: '42', x: 426, y: 718, label: 'To42b', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 12, labelDy: -6 },
  { id: 'SIG_To62V', nodeId: 'SW_62', governedEdgeId: 'E_62_70ab', switchId: '62', x: 458, y: 750, label: 'To62', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 12, labelDy: -6 },
  { id: 'SIG_To70V', nodeId: 'SW_70ab', governedEdgeId: 'E_70ab_76', switchId: '70ab', x: 489, y: 781, label: 'To70', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 12, labelDy: -6 },
  { id: 'SIG_To44K', nodeId: 'SW_44', governedEdgeId: 'E_20_44', switchId: '44', x: 382, y: 572, label: 'To44a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To44V', nodeId: 'SW_44', governedEdgeId: 'E_44_66', switchId: '44', x: 442, y: 554, label: 'To44b', direction: 'WEST', kind: 'SHUNT', angleDeg: -27, labelDx: 10, labelDy: 12 },
  { id: 'SIG_To66V', nodeId: 'SW_66', governedEdgeId: 'E_66_KCS', switchId: '66', x: 484, y: 526, label: 'To66', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: -12, labelDy: -6 },
  { id: 'SIG_To72V', nodeId: 'SW_72', governedEdgeId: 'E_72_80', switchId: '72', x: 540, y: 526, label: 'To72', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: 12, labelDy: 10 },
  { id: 'SIG_To74K', nodeId: 'SW_74', governedEdgeId: 'E_KCS_74', switchId: '74', x: 512, y: 498, label: 'To74a', direction: 'EAST', kind: 'SHUNT', angleDeg: -45, labelDx: -12, labelDy: -7 },
  { id: 'SIG_To74V', nodeId: 'SW_74', governedEdgeId: 'E_74_78', switchId: '74', x: 540, y: 470, label: 'To74b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: 12, labelDy: 10 },
  { id: 'SIG_To90V', nodeId: 'SW_90', governedEdgeId: 'E_74_90', switchId: '90', x: 526, y: 374, label: 'To90a', direction: 'EAST', kind: 'SHUNT', angleDeg: -90, labelDx: -18, labelDy: 3 },
  { id: 'SIG_To90K', nodeId: 'SW_90', governedEdgeId: 'E_90_TOP', switchId: '90', x: 526, y: 285, label: 'To90b', direction: 'WEST', kind: 'SHUNT', angleDeg: -90, labelDx: 18, labelDy: 3 },

  // Main-track Switch Dwarf Shunt Signals — V-oldal (terelési irányok szerint)
  { id: 'SIG_To69V', nodeId: 'SW_69', governedEdgeId: 'E_69_67', switchId: '69', x: 845, y: 766, label: 'To69', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To67R', nodeId: 'SW_67', governedEdgeId: 'E_67_65', switchId: '67', x: 875, y: 781, label: 'To67', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: -13, labelDy: 11 },
  { id: 'SIG_To63K', nodeId: 'SW_63', governedEdgeId: 'E_63_35', switchId: '63', x: 922, y: 766, label: 'To63a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To63R', nodeId: 'SW_63', governedEdgeId: 'E_63_55', switchId: '63', x: 906, y: 750, label: 'To63b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: -12, labelDy: -7 },
  { id: 'SIG_To55K', nodeId: 'SW_55', governedEdgeId: 'E_55_9ab', switchId: '55', x: 954, y: 734, label: 'To55a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To55V', nodeId: 'SW_55', governedEdgeId: 'E_55_51', switchId: '55', x: 938, y: 718, label: 'To55b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: -12, labelDy: -7 },
  { id: 'SIG_To49K', nodeId: 'SW_49', governedEdgeId: 'E_49_15', switchId: '49', x: 1010, y: 702, label: 'To49a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To49V', nodeId: 'SW_49', governedEdgeId: 'E_49_45', switchId: '49', x: 994, y: 686, label: 'To49b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: -12, labelDy: -7 },
  { id: 'SIG_To43K', nodeId: 'SW_43ab', governedEdgeId: 'E_43ab_25', switchId: '43ab', x: 1072, y: 670, label: 'To43a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To43V', nodeId: 'SW_43ab', governedEdgeId: 'E_43ab_37ab', switchId: '43ab', x: 1056, y: 654, label: 'To43b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: -12, labelDy: -7 },
  { id: 'SIG_To61K', nodeId: 'SW_61', governedEdgeId: 'E_61_29', switchId: '61', x: 966, y: 540, label: 'To61a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To61V', nodeId: 'SW_61', governedEdgeId: 'E_61_53', switchId: '61', x: 985, y: 591, label: 'To61b', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: -12, labelDy: 11 },
  { id: 'SIG_To37K', nodeId: 'SW_37ab', governedEdgeId: 'E_37ab_21', switchId: '37ab', x: 1104, y: 638, label: 'To37a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To37VR', nodeId: 'SW_37ab', governedEdgeId: 'E_37ab_29', switchId: '37ab', x: 1120, y: 590, label: 'To37b', direction: 'WEST', kind: 'SHUNT', angleDeg: -45, labelDx: 12, labelDy: 10 },
  { id: 'SIG_To35V', nodeId: 'SW_35', governedEdgeId: 'E_63_35', switchId: '35', x: 1126, y: 766, label: 'To35a', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To35R', nodeId: 'SW_35', governedEdgeId: 'E_41_35', switchId: '35', x: 1147, y: 781, label: 'To35b', direction: 'EAST', kind: 'SHUNT', angleDeg: -45, labelDx: 12, labelDy: 10 },
  { id: 'SIG_To35K', nodeId: 'SW_35', governedEdgeId: 'E_35_7', switchId: '35', x: 1194, y: 766, label: 'To35c', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To29V', nodeId: 'SW_29', governedEdgeId: 'E_61_29', switchId: '29', x: 1138, y: 540, label: 'To29', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To31V', nodeId: 'SW_31', governedEdgeId: 'E_31_27ab', switchId: '31', x: 1190, y: 526, label: 'To31', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 12, labelDy: -7 },
  { id: 'SIG_To33V', nodeId: 'SW_33', governedEdgeId: 'E_33_23ab', switchId: '33', x: 1194, y: 498, label: 'To33', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 12, labelDy: -7 },
  { id: 'SIG_To27K', nodeId: 'SW_27ab', governedEdgeId: 'E_27ab_21', switchId: '27ab', x: 1252, y: 588, label: 'To27a', direction: 'EAST', kind: 'SHUNT', angleDeg: 45, labelDx: -13, labelDy: 10 },
  { id: 'SIG_To27V', nodeId: 'SW_27ab', governedEdgeId: 'E_27ab_21', switchId: '27ab', x: 1278, y: 614, label: 'To27b', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 13, labelDy: -7 },
  { id: 'SIG_To23K', nodeId: 'SW_23ab', governedEdgeId: 'E_23ab_3', switchId: '23ab', x: 1274, y: 540, label: 'To23a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To23V', nodeId: 'SW_23ab', governedEdgeId: 'E_23ab_3', switchId: '23ab', x: 1344, y: 540, label: 'To23b', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To23R', nodeId: 'SW_23ab', governedEdgeId: 'E_23ab_19ab', switchId: '23ab', x: 1270, y: 574, label: 'To23c', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: 13, labelDy: -7 },
  { id: 'SIG_To3V', nodeId: 'SW_3', governedEdgeId: 'E_3_BUF3', switchId: '3', x: 1430, y: 512, label: 'To3', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To401K', nodeId: 'SW_3', governedEdgeId: 'E_401_3', switchId: '3', x: 1320, y: 512, label: 'To401', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To21V', nodeId: 'SW_21', governedEdgeId: 'E_37ab_21', switchId: '21', x: 1270, y: 638, label: 'To21', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To19K', nodeId: 'SW_19ab', governedEdgeId: 'E_23ab_19ab', switchId: '19ab', x: 1304, y: 608, label: 'To19a', direction: 'EAST', kind: 'SHUNT', angleDeg: 45, labelDx: -13, labelDy: 10 },
  { id: 'SIG_To19V', nodeId: 'SW_19ab', governedEdgeId: 'E_19ab_Jh', switchId: '19ab', x: 1368, y: 638, label: 'To19b', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To19R', nodeId: 'SW_19ab', governedEdgeId: 'E_19ab_17ab', switchId: '19ab', x: 1350, y: 654, label: 'To19c', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: -13, labelDy: 10 },
  { id: 'SIG_To25V', nodeId: 'SW_25', governedEdgeId: 'E_25_17ab', switchId: '25', x: 1332, y: 670, label: 'To25', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To17V', nodeId: 'SW_17ab', governedEdgeId: 'E_17ab_Hh', switchId: '17ab', x: 1400, y: 670, label: 'To17a', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To17R', nodeId: 'SW_17ab', governedEdgeId: 'E_17ab_13ab', switchId: '17ab', x: 1382, y: 686, label: 'To17b', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: -13, labelDy: 10 },
  { id: 'SIG_To15V', nodeId: 'SW_15', governedEdgeId: 'E_15_13ab', switchId: '15', x: 1364, y: 702, label: 'To15', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To13V', nodeId: 'SW_13ab', governedEdgeId: 'E_13ab_G', switchId: '13ab', x: 1432, y: 702, label: 'To13a', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To13R', nodeId: 'SW_13ab', governedEdgeId: 'E_13ab_9ab', switchId: '13ab', x: 1414, y: 718, label: 'To13b', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: -13, labelDy: 10 },
  { id: 'SIG_To9K', nodeId: 'SW_9ab', governedEdgeId: 'E_55_9ab', switchId: '9ab', x: 1394, y: 734, label: 'To9a', direction: 'EAST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: -11 },
  { id: 'SIG_To9V', nodeId: 'SW_9ab', governedEdgeId: 'E_9ab_BUF3', switchId: '9ab', x: 1464, y: 734, label: 'To9b', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To9R', nodeId: 'SW_9ab', governedEdgeId: 'E_9ab_7', switchId: '9ab', x: 1446, y: 750, label: 'To9c', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: -13, labelDy: 10 },
  { id: 'SIG_To7V', nodeId: 'SW_7', governedEdgeId: 'E_35_7', switchId: '7', x: 1428, y: 766, label: 'To7', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To5V', nodeId: 'SW_5', governedEdgeId: 'E_5_Eh', switchId: '5', x: 1532, y: 766, label: 'To5a', direction: 'WEST', kind: 'SHUNT', angleDeg: 0, labelDx: 0, labelDy: 14 },
  { id: 'SIG_To5R', nodeId: 'SW_5', governedEdgeId: 'E_5_5_1', switchId: '5', x: 1524, y: 786, label: 'To5b', direction: 'WEST', kind: 'SHUNT', angleDeg: 45, labelDx: -13, labelDy: 10 },
];

export const SWITCHES: SwitchDef[] = [
  { id: '2', nodeId: 'SW_2', x: 128, y: 468, label: '2', facing: 'WEST', branchSide: 'UP', angleDeg: 45, labelDx: -11, labelDy: 10 },
  { id: '8', nodeId: 'SW_8', x: 162, y: 502, label: '8', facing: 'EAST', branchSide: 'UP', angleDeg: 45, labelDx: -10, labelDy: 11 },
  { id: '4', nodeId: 'SW_4', x: 148, y: 742, label: '4', facing: 'EAST', branchSide: 'UP', labelDy: -7 },
  { id: 'Ks6K', nodeId: 'SIG_V6K', x: 107, y: 742, label: 'Ks6K', facing: 'EAST', branchSide: 'UP', isDerailer: true, derailerTrackId: 'T6K', labelDx: -3, labelDy: 14 },
  { id: '10', nodeId: 'SW_10', x: 176, y: 702, label: '10', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },
  { id: '14', nodeId: 'SW_14', x: 216, y: 702, label: '14', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },
  { id: '20', nodeId: 'SW_20', x: 232, y: 572, label: '20', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '26ab', nodeId: 'SW_26ab', x: 262, y: 602, label: '26ab', facing: 'EAST', branchSide: 'DOWN', labelDx: -4, labelDy: 12 },
  { id: '22', nodeId: 'SW_22', x: 278, y: 702, label: '22', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '28ab', nodeId: 'SW_28ab', x: 310, y: 670, label: '28ab', facing: 'EAST', branchSide: 'UP', labelDx: 6, labelDy: 12 },
  { id: '32ab', nodeId: 'SW_32ab', x: 298, y: 638, label: '32ab', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },
  { id: '30', nodeId: 'SW_30', x: 342, y: 638, label: '30', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '36ab', nodeId: 'SW_36ab', x: 378, y: 602, label: '36ab', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '34', nodeId: 'SW_34', x: 378, y: 670, label: '34', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '38', nodeId: 'SW_38', x: 396, y: 638, label: '38', facing: 'WEST', branchSide: 'UP', labelDy: -7 },
  { id: '46ab', nodeId: 'SW_46ab', x: 428, y: 670, label: '46ab', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '42', nodeId: 'SW_42', x: 410, y: 702, label: '42', facing: 'EAST', branchSide: 'DOWN', labelDy: 12 },
  { id: '52', nodeId: 'SW_52', x: 468, y: 670, label: '52', facing: 'WEST', branchSide: 'UP', labelDy: -7 },
  { id: '54', nodeId: 'SW_54', x: 460, y: 702, label: '54', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '62', nodeId: 'SW_62', x: 442, y: 734, label: '62', facing: 'EAST', branchSide: 'DOWN', labelDy: 12 },
  { id: '70ab', nodeId: 'SW_70ab', x: 474, y: 766, label: '70ab', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '76', nodeId: 'SW_76', x: 504, y: 796, label: '76', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '44', nodeId: 'SW_44', x: 408, y: 572, label: '44', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '50', nodeId: 'SW_50', x: 438, y: 572, label: '50', facing: 'EAST', branchSide: 'DOWN', labelDy: 12 },
  { id: '58', nodeId: 'SW_58', x: 482, y: 602, label: '58', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '60', nodeId: 'SW_60', x: 462, y: 572, label: '60', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '64ab', nodeId: 'SW_64ab', x: 494, y: 572, label: '64ab', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '66', nodeId: 'SW_66', x: 470, y: 540, label: '66', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '72', nodeId: 'SW_72', x: 526, y: 540, label: '72', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '74', nodeId: 'SW_74', x: 526, y: 484, label: '74', facing: 'EAST', branchSide: 'UP', angleDeg: -45, labelDx: -11, labelDy: -4 },
  { id: '78', nodeId: 'SW_78', x: 554, y: 456, label: '78', facing: 'EAST', branchSide: 'UP', angleDeg: -45, labelDx: -11, labelDy: -4 },
  { id: '80', nodeId: 'SW_80', x: 554, y: 512, label: '80', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '82', nodeId: 'SW_82', x: 582, y: 428, label: '82', facing: 'EAST', branchSide: 'UP', angleDeg: -45, labelDx: -11, labelDy: -4 },
  { id: '84', nodeId: 'SW_84', x: 610, y: 400, label: '84', facing: 'EAST', branchSide: 'UP', angleDeg: -45, labelDx: -11, labelDy: -4 },
  { id: '86', nodeId: 'SW_86', x: 638, y: 372, label: '86', facing: 'EAST', branchSide: 'UP', angleDeg: -45, labelDx: -11, labelDy: -4 },
  { id: '88', nodeId: 'SW_88', x: 666, y: 372, label: '88', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '104', nodeId: 'SW_104', x: 736, y: 540, label: '104', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },

  // Right Throat Switches
  { id: '69', nodeId: 'SW_69', x: 830, y: 766, label: '69', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },
  { id: '67', nodeId: 'SW_67', x: 860, y: 766, label: '67', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '63', nodeId: 'SW_63', x: 890, y: 766, label: '63', facing: 'EAST', branchSide: 'UP', labelDy: -7 },
  { id: '35', nodeId: 'SW_35', x: 1162, y: 766, label: '35', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '55', nodeId: 'SW_55', x: 922, y: 734, label: '55', facing: 'EAST', branchSide: 'UP', labelDy: -7 },
  { id: '51', nodeId: 'SW_51', x: 954, y: 702, label: '51', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },
  { id: '49', nodeId: 'SW_49', x: 978, y: 702, label: '49', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '45', nodeId: 'SW_45', x: 1010, y: 670, label: '45', facing: 'WEST', branchSide: 'DOWN', labelDy: 12 },
  { id: '43ab', nodeId: 'SW_43ab', x: 1040, y: 670, label: '43ab', facing: 'EAST', branchSide: 'UP', labelDy: -7 },
  { id: '53', nodeId: 'SW_53', x: 1032, y: 638, label: '53', facing: 'WEST', branchSide: 'UP', labelDy: -7 },
  { id: '57', nodeId: 'SW_57', x: 1052, y: 638, label: '57', facing: 'WEST', branchSide: 'DOWN', labelDy: 12 },
  { id: '37ab', nodeId: 'SW_37ab', x: 1072, y: 638, label: '37ab', facing: 'EAST', branchSide: 'UP', labelDy: -7 },
  { id: '61', nodeId: 'SW_61', x: 934, y: 540, label: '61', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '29', nodeId: 'SW_29', x: 1170, y: 540, label: '29', facing: 'WEST', branchSide: 'UP', labelDy: -7 },
  { id: '31', nodeId: 'SW_31', x: 1176, y: 512, label: '31', facing: 'WEST', branchSide: 'UP', labelDy: -7 },
  { id: '33', nodeId: 'SW_33', x: 1152, y: 456, label: '33', facing: 'WEST', branchSide: 'UP', labelDx: 12, labelDy: -4 },
  { id: '47', nodeId: 'SW_47', x: 1096, y: 400, label: '47', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '39', nodeId: 'SW_39', x: 1124, y: 428, label: '39', facing: 'WEST', branchSide: 'UP', labelDx: 11, labelDy: -4 },
  { id: '27ab', nodeId: 'SW_27ab', x: 1204, y: 540, label: '27ab', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '23ab', nodeId: 'SW_23ab', x: 1236, y: 540, label: '23ab', facing: 'EAST', branchSide: 'DOWN', labelDx: 8, labelDy: -7 },
  { id: '21', nodeId: 'SW_21', x: 1302, y: 638, label: '21', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '19ab', nodeId: 'SW_19ab', x: 1334, y: 638, label: '19ab', facing: 'EAST', branchSide: 'DOWN', labelDx: 10, labelDy: -6 },
  { id: '25', nodeId: 'SW_25', x: 1260, y: 670, label: '25', facing: 'WEST', branchSide: 'UP', labelDy: -7 },
  { id: '17ab', nodeId: 'SW_17ab', x: 1366, y: 670, label: '17ab', facing: 'EAST', branchSide: 'DOWN', labelDx: 10, labelDy: -6 },
  { id: '15', nodeId: 'SW_15', x: 1280, y: 702, label: '15', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '13ab', nodeId: 'SW_13ab', x: 1398, y: 702, label: '13ab', facing: 'EAST', branchSide: 'DOWN', labelDx: 10, labelDy: -6 },
  { id: '9ab', nodeId: 'SW_9ab', x: 1430, y: 734, label: '9ab', facing: 'EAST', branchSide: 'DOWN', labelDx: 10, labelDy: -6 },
  { id: '7', nodeId: 'SW_7', x: 1462, y: 766, label: '7', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '5', nodeId: 'SW_5', x: 1504, y: 766, label: '5', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '5/1', nodeId: 'SW_5_1', x: 1544, y: 806, label: '5/1', facing: 'EAST', branchSide: 'DOWN', angleDeg: 45, labelDx: 12, labelDy: -6 },
  { id: '3', nodeId: 'SW_3', x: 1395, y: 512, label: '3', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },
  { id: 'A/1', nodeId: 'SW_A1', x: 1630, y: 473, label: 'A/1', facing: 'WEST', branchSide: 'UP', angleDeg: -45, labelDx: 11, labelDy: 10 },
  { id: 'A/2', nodeId: 'SW_A2', x: 1630, y: 415, label: 'A/2', facing: 'EAST', branchSide: 'DOWN', angleDeg: -45, labelDx: -12, labelDy: -5 },

  // Siding Yard & Kerti Switches
  { id: '90', nodeId: 'SW_90', x: 526, y: 344, label: '90', facing: 'EAST', branchSide: 'UP', labelDx: -11, labelDy: 4 },
  { id: '112', nodeId: 'SW_112', x: 552, y: 318, label: '112', facing: 'EAST', branchSide: 'UP', labelDx: -6, labelDy: 12 },
  { id: '114', nodeId: 'SW_114', x: 694, y: 344, label: '114', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '116', nodeId: 'SW_116', x: 604, y: 266, label: '116', facing: 'EAST', branchSide: 'UP', labelDy: 12 },
  { id: '118', nodeId: 'SW_118', x: 578, y: 266, label: '118', facing: 'EAST', branchSide: 'UP', labelDx: -10, labelDy: -5 },
  { id: '120', nodeId: 'SW_120', x: 720, y: 318, label: '120', facing: 'EAST', branchSide: 'UP', labelDy: -7 },
  { id: '124', nodeId: 'SW_124', x: 656, y: 188, label: '124', facing: 'EAST', branchSide: 'UP', labelDx: 8, labelDy: 12 },
  { id: '126', nodeId: 'SW_126', x: 630, y: 214, label: '126', facing: 'EAST', branchSide: 'UP', labelDx: -6, labelDy: 12 },
  { id: '128', nodeId: 'SW_128', x: 630, y: 188, label: '128', facing: 'EAST', branchSide: 'UP', labelDx: -12, labelDy: -5 },
  { id: '130', nodeId: 'SW_130', x: 708, y: 136, label: '130', facing: 'EAST', branchSide: 'UP', labelDx: -8, labelDy: -6 },
  { id: '65', nodeId: 'SW_65', x: 890, y: 796, label: '65', facing: 'EAST', branchSide: 'DOWN', labelDy: -7 },
  { id: '41', nodeId: 'SW_41', x: 1132, y: 796, label: '41', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },
  { id: '401', nodeId: 'SW_401', x: 1148, y: 400, label: '401', facing: 'WEST', branchSide: 'UP', labelDx: 12, labelDy: 3 },
  { id: '402', nodeId: 'SW_402', x: 1092, y: 344, label: '402', facing: 'WEST', branchSide: 'UP', labelDx: 11, labelDy: 10 },
  { id: '403', nodeId: 'SW_403', x: 1120, y: 278, label: '403', facing: 'WEST', branchSide: 'UP', labelDx: 12, labelDy: 3 },
  { id: '405', nodeId: 'SW_405', x: 1014, y: 266, label: '405', facing: 'WEST', branchSide: 'UP', labelDx: 11, labelDy: -4 },
  { id: '406', nodeId: 'SW_406', x: 1056, y: 214, label: '406', facing: 'WEST', branchSide: 'UP', labelDx: 12, labelDy: -4 },
  { id: '407', nodeId: 'SW_407', x: 1073, y: 188, label: '407', facing: 'WEST', branchSide: 'UP', labelDx: 12, labelDy: 3 },
  { id: '408', nodeId: 'SW_408', x: 1040, y: 292, label: '408', facing: 'WEST', branchSide: 'UP', labelDx: 11, labelDy: -4 },
  { id: '409', nodeId: 'SW_409', x: 1030, y: 188, label: '409', facing: 'WEST', branchSide: 'UP', labelDx: 11, labelDy: -4 },
  { id: '410', nodeId: 'SW_410', x: 966, y: 344, label: '410', facing: 'WEST', branchSide: 'UP', labelDy: 12 },
  { id: '411', nodeId: 'SW_411', x: 1033, y: 110, label: '411', facing: 'WEST', branchSide: 'UP', labelDx: 12, labelDy: -4 },
  { id: '412', nodeId: 'SW_412', x: 975, y: 52, label: '412', facing: 'WEST', branchSide: 'UP', labelDx: 10, labelDy: -6 },
  { id: '414', nodeId: 'SW_414', x: 935, y: 52, label: '414', facing: 'WEST', branchSide: 'DOWN', labelDy: -7 },
];

export const EDGES: TrackEdge[] = [
  // Left Approach Lines
  { id: 'E_45K_APP', left: 'EXT_45K', right: 'SIG_D', lengthMeters: 400, isMainline: true },
  { id: 'E_D_26ab', left: 'SIG_D', right: 'SW_26ab', lengthMeters: 220, isMainline: true, switchReqs: [{ switchId: '26ab_W', position: 'N' }], points: [[148, 602]] },
  { id: 'E_30KB_APP', left: 'EXT_30KB', right: 'SIG_C', lengthMeters: 400, isMainline: true },
  { id: 'E_C_32ab', left: 'SIG_C', right: 'SW_32ab', lengthMeters: 180, isMainline: true, switchReqs: [{ switchId: '32ab_W', position: 'N' }] },
  { id: 'E_30KJ_APP', left: 'EXT_30KJ', right: 'SIG_B', lengthMeters: 400, isMainline: true },
  { id: 'E_B_28ab', left: 'SIG_B', right: 'SW_28ab', lengthMeters: 200, isMainline: true, switchReqs: [{ switchId: '28ab_W', position: 'N' }] },
  { id: 'E_6K_APP', left: 'EXT_6K', right: 'SIG_A', lengthMeters: 400, isMainline: true },
  { id: 'E_A_10', left: 'SIG_A', right: 'SW_10', lengthMeters: 90, isMainline: true, switchReqs: [{ switchId: '10', position: 'N' }] },
  { id: 'E_10_14', left: 'SW_10', right: 'SW_14', lengthMeters: 60, isMainline: true, switchReqs: [{ switchId: '14', position: 'N' }] },
  { id: 'E_14_22', left: 'SW_14', right: 'SW_22', lengthMeters: 60, isMainline: true },

  // 6-K kihúzó (Routable diesel hold spur)
  { id: 'E_T6K', left: 'BUF_6K', right: 'SIG_V6K', lengthMeters: 210, trackId: 'T6K' },
  { id: 'E_V6K_4', left: 'SIG_V6K', right: 'SW_4', lengthMeters: 30 },
  { id: 'E_4_10', left: 'SW_4', right: 'SW_10', lengthMeters: 60, switchReqs: [{ switchId: '10', position: 'R' }, { switchId: '4', position: 'R' }] },

  // 45-K melletti mellékvágányok (2-es és 8-as váltókörzet, tolatásra járható)
  { id: 'E_T45M2', left: 'BUF_45M2', right: 'SIG_V45M2', lengthMeters: 120, trackId: 'T45M2' },
  { id: 'E_V45M2_2', left: 'SIG_V45M2', right: 'SW_2', lengthMeters: 35, switchReqs: [{ switchId: '2', position: 'N' }] },
  { id: 'E_T45M3', left: 'BUF_45M3', right: 'SIG_V45M3', lengthMeters: 140, trackId: 'T45M3' },
  { id: 'E_V45M3_2', left: 'SIG_V45M3', right: 'SW_2', lengthMeters: 45, switchReqs: [{ switchId: '2', position: 'R' }] },
  { id: 'E_2_8', left: 'SW_2', right: 'SW_8', lengthMeters: 60 },
  { id: 'E_8_K45M1', left: 'SW_8', right: 'SIG_K45M1', lengthMeters: 35, switchReqs: [{ switchId: '8', position: 'R' }] },
  { id: 'E_T45M1', left: 'SIG_K45M1', right: 'BUF_45M1', lengthMeters: 160, trackId: 'T45M1' },
  { id: 'E_8_20', left: 'SW_8', right: 'SW_20', lengthMeters: 120, switchReqs: [{ switchId: '8', position: 'N' }] },
  { id: 'E_20_44', left: 'SW_20', right: 'SW_44', lengthMeters: 140, switchReqs: [{ switchId: '20', position: 'R' }, { switchId: '44_W', position: 'N' }] },

  // Left Visual Spurs (6-K lower industrial stubs)
  { id: 'E_VIS_L8', left: 'SW_4', right: 'SW_6', lengthMeters: 60, isVisualOnly: true },
  { id: 'E_VIS_L9', left: 'SW_6', right: 'SW_14', lengthMeters: 60, isVisualOnly: true },
  { id: 'E_VIS_L10', left: 'AUX_6_SPUR2', right: 'SW_4', lengthMeters: 60, isVisualOnly: true },
  { id: 'E_VIS_L11', left: 'SW_6', right: 'AUX_L_BOT2', lengthMeters: 60, isVisualOnly: true },

  // Left Throat Interconnections
  { id: 'E_20_26ab', left: 'SW_20', right: 'SW_26ab', lengthMeters: 65, switchReqs: [{ switchId: '20', position: 'N' }, { switchId: '26ab_W', position: 'R' }] },
  { id: 'E_26ab_32ab', left: 'SW_26ab', right: 'SW_32ab', lengthMeters: 65, switchReqs: [{ switchId: '26ab_E', position: 'R' }, { switchId: '32ab_W', position: 'R' }] },
  { id: 'E_26ab_36ab', left: 'SW_26ab', right: 'SW_36ab', lengthMeters: 95, switchReqs: [{ switchId: '26ab_E', position: 'N' }, { switchId: '36ab_W', position: 'N' }] },
  { id: 'E_22_28ab', left: 'SW_22', right: 'SW_28ab', lengthMeters: 60, switchReqs: [{ switchId: '22', position: 'R' }, { switchId: '28ab_W', position: 'R' }] },
  { id: 'E_22_42', left: 'SW_22', right: 'SW_42', lengthMeters: 140, switchReqs: [{ switchId: '22', position: 'N' }, { switchId: '42_W', position: 'N' }] },
  { id: 'E_28ab_30', left: 'SW_28ab', right: 'SW_30', lengthMeters: 50, switchReqs: [{ switchId: '28ab_E', position: 'R' }, { switchId: '30_W', position: 'R' }] },
  { id: 'E_28ab_34', left: 'SW_28ab', right: 'SW_34', lengthMeters: 65, switchReqs: [{ switchId: '28ab_E', position: 'N' }, { switchId: '34_W', position: 'N' }] },
  { id: 'E_32ab_30', left: 'SW_32ab', right: 'SW_30', lengthMeters: 50, switchReqs: [{ switchId: '32ab_E', position: 'N' }, { switchId: '30_W', position: 'N' }] },
  { id: 'E_30_36ab', left: 'SW_30', right: 'SW_36ab', lengthMeters: 60, switchReqs: [{ switchId: '30_E', position: 'R' }, { switchId: '36ab_W', position: 'R' }] },
  { id: 'E_30_38', left: 'SW_30', right: 'SW_38', lengthMeters: 60, switchReqs: [{ switchId: '30_E', position: 'N' }, { switchId: '38_W', position: 'N' }] },
  { id: 'E_30_34', left: 'SW_30', right: 'SW_34', lengthMeters: 55, switchReqs: [{ switchId: '30_E', position: 'R' }, { switchId: '34_W', position: 'R' }] },
  { id: 'E_34_42', left: 'SW_34', right: 'SW_42', lengthMeters: 60, switchReqs: [{ switchId: '34_E', position: 'R' }, { switchId: '42_W', position: 'R' }] },
  { id: 'E_34_46ab', left: 'SW_34', right: 'SW_46ab', lengthMeters: 55, switchReqs: [{ switchId: '34_E', position: 'N' }, { switchId: '46ab_W', position: 'N' }] },
  { id: 'E_36ab_44', left: 'SW_36ab', right: 'SW_44', lengthMeters: 60, switchReqs: [{ switchId: '36ab_E', position: 'R' }, { switchId: '44_W', position: 'R' }] },
  { id: 'E_36ab_58', left: 'SW_36ab', right: 'SW_58', lengthMeters: 100, switchReqs: [{ switchId: '36ab_E', position: 'N' }, { switchId: '58_W', position: 'N' }] },
  { id: 'E_38_K6', left: 'SW_38', right: 'SIG_K6', lengthMeters: 60, switchReqs: [{ switchId: '38_E', position: 'N' }] },
  { id: 'E_38_46ab', left: 'SW_38', right: 'SW_46ab', lengthMeters: 55, switchReqs: [{ switchId: '38_E', position: 'R' }, { switchId: '46ab_W', position: 'R' }] },
  { id: 'E_46ab_52', left: 'SW_46ab', right: 'SW_52', lengthMeters: 55, switchReqs: [{ switchId: '46ab_E', position: 'N' }, { switchId: '52', position: 'N' }] },
  { id: 'E_46ab_54', left: 'SW_46ab', right: 'SW_54', lengthMeters: 60, switchReqs: [{ switchId: '46ab_E', position: 'R' }, { switchId: '54', position: 'R' }] },
  { id: 'E_52_K5', left: 'SW_52', right: 'SIG_K5', lengthMeters: 60 },
  { id: 'E_42_54', left: 'SW_42', right: 'SW_54', lengthMeters: 60, switchReqs: [{ switchId: '42_E', position: 'N' }, { switchId: '54', position: 'N' }] },
  { id: 'E_42_62', left: 'SW_42', right: 'SW_62', lengthMeters: 70, switchReqs: [{ switchId: '42_E', position: 'R' }] },
  { id: 'E_54_K4', left: 'SW_54', right: 'SIG_K4', lengthMeters: 60 },
  { id: 'E_62_K3', left: 'SW_62', right: 'SIG_K3', lengthMeters: 80, switchReqs: [{ switchId: '62', position: 'N' }] },
  { id: 'E_62_70ab', left: 'SW_62', right: 'SW_70ab', lengthMeters: 65, switchReqs: [{ switchId: '62', position: 'R' }] },
  { id: 'E_70ab_K2', left: 'SW_70ab', right: 'SIG_K2', lengthMeters: 75, switchReqs: [{ switchId: '70ab', position: 'N' }] },
  { id: 'E_70ab_76', left: 'SW_70ab', right: 'SW_76', lengthMeters: 65, switchReqs: [{ switchId: '70ab', position: 'R' }, { switchId: '76', position: 'R' }] },
  { id: 'E_76_K1', left: 'SW_76', right: 'SIG_K1', lengthMeters: 60 },
  { id: 'E_VIS_BOT_STUB', left: 'AUX_BOT_STUB', right: 'SW_76', lengthMeters: 100, isVisualOnly: true },

  // Left Upper Ladder (07..15 + KCS)
  { id: 'E_VIS_44_STUB', left: 'AUX_44_STUB', right: 'SW_50', lengthMeters: 80, isVisualOnly: true, points: [[406, 540]] },
  { id: 'E_44_50', left: 'SW_44', right: 'SW_50', lengthMeters: 50, switchReqs: [{ switchId: '44_E', position: 'N' }] },
  { id: 'E_44_66', left: 'SW_44', right: 'SW_66', lengthMeters: 75, switchReqs: [{ switchId: '44_E', position: 'R' }, { switchId: '66_W', position: 'R' }] },
  { id: 'E_50_58', left: 'SW_50', right: 'SW_58', lengthMeters: 55, switchReqs: [{ switchId: '50', position: 'R' }, { switchId: '58_W', position: 'R' }] },
  { id: 'E_58_K7', left: 'SW_58', right: 'SIG_K7', lengthMeters: 55 },
  { id: 'E_50_60', left: 'SW_50', right: 'SW_60', lengthMeters: 50, switchReqs: [{ switchId: '50', position: 'N' }] },
  { id: 'E_60_64ab', left: 'SW_60', right: 'SW_64ab', lengthMeters: 50, switchReqs: [{ switchId: '60', position: 'N' }] },
  { id: 'E_60_66', left: 'SW_60', right: 'SW_66', lengthMeters: 55, switchReqs: [{ switchId: '60', position: 'R' }, { switchId: '66_W', position: 'R' }] },
  { id: 'E_64ab_K8', left: 'SW_64ab', right: 'SIG_K8', lengthMeters: 50, switchReqs: [{ switchId: '64ab', position: 'N' }] },
  { id: 'E_64ab_72', left: 'SW_64ab', right: 'SW_72', lengthMeters: 50, switchReqs: [{ switchId: '64ab', position: 'R' }, { switchId: '72_W', position: 'R' }] },
  { id: 'E_66_72', left: 'SW_66', right: 'SW_72', lengthMeters: 50, switchReqs: [{ switchId: '66_E', position: 'N' }, { switchId: '72_W', position: 'N' }] },
  { id: 'E_66_KCS', left: 'SW_66', right: 'SIG_KCS', lengthMeters: 60, switchReqs: [{ switchId: '66_E', position: 'R' }] },
  { id: 'E_72_K9a', left: 'SW_72', right: 'SIG_K9a', lengthMeters: 45, switchReqs: [{ switchId: '72_E', position: 'N' }] },
  { id: 'E_K9a_V9a', left: 'SIG_K9a', right: 'SIG_V9a', lengthMeters: 75 },
  { id: 'E_V9a_104', left: 'SIG_V9a', right: 'SW_104', lengthMeters: 25, switchReqs: [{ switchId: '104', position: 'N' }] },
  { id: 'E_V8_104', left: 'SIG_V8', right: 'SW_104', lengthMeters: 45, switchReqs: [{ switchId: '104', position: 'R' }] },
  { id: 'E_104_K9', left: 'SW_104', right: 'SIG_K9', lengthMeters: 40 },
  { id: 'E_72_80', left: 'SW_72', right: 'SW_80', lengthMeters: 50, switchReqs: [{ switchId: '72_E', position: 'R' }, { switchId: '80', position: 'N' }] },
  { id: 'E_KCS_74', left: 'SIG_KCS', right: 'SW_74', lengthMeters: 55 },
  { id: 'E_74_80', left: 'SW_74', right: 'SW_80', lengthMeters: 50, switchReqs: [{ switchId: '74', position: 'N' }, { switchId: '80', position: 'R' }] },
  { id: 'E_80_K10', left: 'SW_80', right: 'SIG_K10', lengthMeters: 60 },
  { id: 'E_74_78', left: 'SW_74', right: 'SW_78', lengthMeters: 50, switchReqs: [{ switchId: '74', position: 'R' }] },
  { id: 'E_78_K11', left: 'SW_78', right: 'SIG_K11', lengthMeters: 55, switchReqs: [{ switchId: '78', position: 'N' }], points: [[582, 484]] },
  { id: 'E_78_82', left: 'SW_78', right: 'SW_82', lengthMeters: 50, switchReqs: [{ switchId: '78', position: 'R' }] },
  { id: 'E_82_K12', left: 'SW_82', right: 'SIG_K12', lengthMeters: 55, switchReqs: [{ switchId: '82', position: 'N' }], points: [[610, 456]] },
  { id: 'E_82_84', left: 'SW_82', right: 'SW_84', lengthMeters: 50, switchReqs: [{ switchId: '82', position: 'R' }] },
  { id: 'E_84_K13', left: 'SW_84', right: 'SIG_K13', lengthMeters: 55, switchReqs: [{ switchId: '84', position: 'N' }], points: [[638, 428]] },
  { id: 'E_84_86', left: 'SW_84', right: 'SW_86', lengthMeters: 50, switchReqs: [{ switchId: '84', position: 'R' }] },
  { id: 'E_86_K14', left: 'SW_86', right: 'SIG_K14', lengthMeters: 55, switchReqs: [{ switchId: '86', position: 'N' }], points: [[666, 400]] },
  { id: 'E_86_88', left: 'SW_86', right: 'SW_88', lengthMeters: 50, switchReqs: [{ switchId: '86', position: 'R' }] },
  { id: 'E_88_K15', left: 'SW_88', right: 'SIG_K15', lengthMeters: 55, switchReqs: [{ switchId: '88', position: 'N' }] },

  // Routable Upper Yard Left Connections & Sidings (16..26, 90 kihúzó)
  { id: 'E_74_90', left: 'SW_74', right: 'SW_90', lengthMeters: 80, switchReqs: [{ switchId: '74', position: 'R' }] },
  { id: 'E_90_TOP', left: 'SW_90', right: 'AUX_90_TOP', lengthMeters: 70, switchReqs: [{ switchId: '90', position: 'N' }] },
  { id: 'E_90_112', left: 'SW_90', right: 'SW_112', lengthMeters: 45, switchReqs: [{ switchId: '90', position: 'R' }] },
  { id: 'E_112_116', left: 'SW_112', right: 'SW_116', lengthMeters: 65, switchReqs: [{ switchId: '112', position: 'R' }] },
  { id: 'E_112_118', left: 'SW_112', right: 'SW_118', lengthMeters: 65, switchReqs: [{ switchId: '112', position: 'N' }], points: [[552, 292]] },
  { id: 'E_116_K19', left: 'SW_116', right: 'SIG_K19', lengthMeters: 45, switchReqs: [{ switchId: '116', position: 'N' }] },
  { id: 'E_116_K20', left: 'SW_116', right: 'SIG_K20', lengthMeters: 55, switchReqs: [{ switchId: '116', position: 'R' }], points: [[630, 240]] },
  { id: 'E_118_126', left: 'SW_118', right: 'SW_126', lengthMeters: 60, switchReqs: [{ switchId: '118', position: 'R' }] },
  { id: 'E_118_128', left: 'SW_118', right: 'SW_128', lengthMeters: 60, switchReqs: [{ switchId: '118', position: 'N' }], points: [[578, 240]] },
  { id: 'E_126_K21', left: 'SW_126', right: 'SIG_K21', lengthMeters: 45, switchReqs: [{ switchId: '126', position: 'N' }] },
  { id: 'E_126_124', left: 'SW_126', right: 'SW_124', lengthMeters: 45, switchReqs: [{ switchId: '126', position: 'R' }] },
  { id: 'E_124_K22', left: 'SW_124', right: 'SIG_K22', lengthMeters: 45, switchReqs: [{ switchId: '124', position: 'N' }] },
  { id: 'E_124_K23', left: 'SW_124', right: 'SIG_K23', lengthMeters: 50, switchReqs: [{ switchId: '124', position: 'R' }], points: [[682, 162]] },
  { id: 'E_128_130', left: 'SW_128', right: 'SW_130', lengthMeters: 75, switchReqs: [{ switchId: '128', position: 'N' }], points: [[682, 136]] },
  { id: 'E_128_K26', left: 'SW_128', right: 'SIG_K26', lengthMeters: 105, switchReqs: [{ switchId: '128', position: 'R' }], points: [[630, 136], [682, 84]] },
  { id: 'E_130_K24', left: 'SW_130', right: 'SIG_K24', lengthMeters: 45, switchReqs: [{ switchId: '130', position: 'N' }] },
  { id: 'E_130_K25', left: 'SW_130', right: 'SIG_K25', lengthMeters: 50, switchReqs: [{ switchId: '130', position: 'R' }], points: [[734, 110]] },
  { id: 'E_88_114', left: 'SW_88', right: 'SW_114', lengthMeters: 45, switchReqs: [{ switchId: '88', position: 'R' }] },
  { id: 'E_114_K16', left: 'SW_114', right: 'SIG_K16', lengthMeters: 45, switchReqs: [{ switchId: '114', position: 'N' }] },
  { id: 'E_114_120', left: 'SW_114', right: 'SW_120', lengthMeters: 45, switchReqs: [{ switchId: '114', position: 'R' }] },
  { id: 'E_120_K17', left: 'SW_120', right: 'SIG_K17', lengthMeters: 45, switchReqs: [{ switchId: '120', position: 'N' }] },
  { id: 'E_120_K18', left: 'SW_120', right: 'SIG_K18', lengthMeters: 45, switchReqs: [{ switchId: '120', position: 'R' }], points: [[746, 292]] },

  // Main Station Tracks (01..15)
  { id: 'E_T01', left: 'SIG_K1', right: 'SIG_V1', lengthMeters: 230, trackId: 'T01' },
  { id: 'E_T02', left: 'SIG_K2', right: 'SIG_V2', lengthMeters: 230, trackId: 'T02' },
  { id: 'E_T03', left: 'SIG_K3', right: 'SIG_V3', lengthMeters: 470, trackId: 'T03' },
  { id: 'E_T04', left: 'SIG_K4', right: 'SIG_V4', lengthMeters: 618, trackId: 'T04' },
  { id: 'E_T05', left: 'SIG_K5', right: 'SIG_V5', lengthMeters: 635, trackId: 'T05' },
  { id: 'E_T06', left: 'SIG_K6', right: 'SIG_V6', lengthMeters: 687, trackId: 'T06' },
  { id: 'E_T07', left: 'SIG_K7', right: 'BUF_07', lengthMeters: 164, trackId: 'T07' },
  { id: 'E_T08', left: 'SIG_K8', right: 'SIG_V8', lengthMeters: 115, trackId: 'T08' },
  { id: 'E_T09', left: 'SIG_K9', right: 'SIG_V9', lengthMeters: 340, trackId: 'T09' },
  { id: 'E_T10', left: 'SIG_K10', right: 'SIG_V10', lengthMeters: 714, trackId: 'T10' },
  { id: 'E_T11', left: 'SIG_K11', right: 'SIG_V11', lengthMeters: 718, trackId: 'T11' },
  { id: 'E_T12', left: 'SIG_K12', right: 'SIG_V12', lengthMeters: 898, trackId: 'T12' },
  { id: 'E_T13', left: 'SIG_K13', right: 'SIG_V13', lengthMeters: 653, trackId: 'T13' },
  { id: 'E_T14', left: 'SIG_K14', right: 'SIG_V14', lengthMeters: 583, trackId: 'T14' },
  { id: 'E_T15', left: 'SIG_K15', right: 'SIG_V15', lengthMeters: 552, trackId: 'T15' },

  // Siding Tracks (16..26, Kerti 1..2, Kút)
  { id: 'E_T16', left: 'SIG_K16', right: 'SIG_V16', lengthMeters: 590, trackId: 'T16' },
  { id: 'E_T17', left: 'SIG_K17', right: 'SIG_V17', lengthMeters: 560, trackId: 'T17' },
  { id: 'E_T18', left: 'SIG_K18', right: 'SIG_V18', lengthMeters: 560, trackId: 'T18' },
  { id: 'E_T19', left: 'SIG_K19', right: 'SIG_V19', lengthMeters: 560, trackId: 'T19' },
  { id: 'E_T20', left: 'SIG_K20', right: 'SIG_V20', lengthMeters: 590, trackId: 'T20' },
  { id: 'E_T21', left: 'SIG_K21', right: 'SIG_V21', lengthMeters: 520, trackId: 'T21' },
  { id: 'E_T22', left: 'SIG_K22', right: 'SIG_V22', lengthMeters: 500, trackId: 'T22' },
  { id: 'E_T23', left: 'SIG_K23', right: 'SIG_V23', lengthMeters: 520, trackId: 'T23' },
  { id: 'E_T24', left: 'SIG_K24', right: 'SIG_V24', lengthMeters: 510, trackId: 'T24' },
  { id: 'E_T25', left: 'SIG_K25', right: 'SIG_V25', lengthMeters: 455, trackId: 'T25' },
  { id: 'E_T26', left: 'SIG_K26', right: 'SIG_V26', lengthMeters: 400, trackId: 'T26' },
  { id: 'E_TKUT', left: 'BUF_KUT', right: 'SIG_VKUT', lengthMeters: 160, trackId: 'TKUT' },
  { id: 'E_TK2', left: 'SIG_KK2', right: 'SIG_VK2', lengthMeters: 292, trackId: 'TK2' },
  { id: 'E_TK1', left: 'SIG_KK1', right: 'SIG_VK1', lengthMeters: 292, trackId: 'TK1' },

  // Right Throat Inner Connections & Kerti Connections
  { id: 'E_V1_69', left: 'SIG_V1', right: 'SW_69', lengthMeters: 55, switchReqs: [{ switchId: '69', position: 'R' }] },
  { id: 'E_V2_69', left: 'SIG_V2', right: 'SW_69', lengthMeters: 55, switchReqs: [{ switchId: '69', position: 'N' }] },
  { id: 'E_69_67', left: 'SW_69', right: 'SW_67', lengthMeters: 45 },
  { id: 'E_67_63', left: 'SW_67', right: 'SW_63', lengthMeters: 65, switchReqs: [{ switchId: '67', position: 'N' }] },
  { id: 'E_67_65', left: 'SW_67', right: 'SW_65', lengthMeters: 50, switchReqs: [{ switchId: '67', position: 'R' }] },
  { id: 'E_65_KK2', left: 'SW_65', right: 'SIG_KK2', lengthMeters: 45, switchReqs: [{ switchId: '65', position: 'N' }] },
  { id: 'E_65_KK1', left: 'SW_65', right: 'SIG_KK1', lengthMeters: 45, switchReqs: [{ switchId: '65', position: 'R' }], points: [[918, 824]] },
  { id: 'E_VK2_41', left: 'SIG_VK2', right: 'SW_41', lengthMeters: 45, switchReqs: [{ switchId: '41', position: 'N' }] },
  { id: 'E_VK1_41', left: 'SIG_VK1', right: 'SW_41', lengthMeters: 50, switchReqs: [{ switchId: '41', position: 'R' }], points: [[1104, 824]] },
  { id: 'E_41_35', left: 'SW_41', right: 'SW_35', lengthMeters: 50, switchReqs: [{ switchId: '35', position: 'R' }] },

  { id: 'E_63_35', left: 'SW_63', right: 'SW_35', lengthMeters: 220, switchReqs: [{ switchId: '63', position: 'N' }, { switchId: '35', position: 'N' }] },
  { id: 'E_35_7', left: 'SW_35', right: 'SW_7', lengthMeters: 200, switchReqs: [{ switchId: '7', position: 'N' }] },
  { id: 'E_63_55', left: 'SW_63', right: 'SW_55', lengthMeters: 55, switchReqs: [{ switchId: '63', position: 'R' }, { switchId: '55_W', position: 'R' }] },
  { id: 'E_V3_55', left: 'SIG_V3', right: 'SW_55', lengthMeters: 85, switchReqs: [{ switchId: '55_W', position: 'N' }] },
  { id: 'E_55_9ab', left: 'SW_55', right: 'SW_9ab', lengthMeters: 340, switchReqs: [{ switchId: '55_E', position: 'N' }, { switchId: '9ab_W', position: 'N' }] },
  { id: 'E_55_51', left: 'SW_55', right: 'SW_51', lengthMeters: 55, switchReqs: [{ switchId: '55_E', position: 'R' }, { switchId: '51', position: 'R' }] },
  { id: 'E_V4_51', left: 'SIG_V4', right: 'SW_51', lengthMeters: 60, switchReqs: [{ switchId: '51', position: 'N' }] },
  { id: 'E_51_49', left: 'SW_51', right: 'SW_49', lengthMeters: 45 },
  { id: 'E_49_15', left: 'SW_49', right: 'SW_15', lengthMeters: 230, switchReqs: [{ switchId: '49', position: 'N' }, { switchId: '15', position: 'N' }] },
  { id: 'E_15_13ab', left: 'SW_15', right: 'SW_13ab', lengthMeters: 75, switchReqs: [{ switchId: '13ab_W', position: 'N' }] },
  { id: 'E_49_45', left: 'SW_49', right: 'SW_45', lengthMeters: 45, switchReqs: [{ switchId: '49', position: 'R' }, { switchId: '45', position: 'R' }] },
  { id: 'E_V5_45', left: 'SIG_V5', right: 'SW_45', lengthMeters: 50, switchReqs: [{ switchId: '45', position: 'N' }] },
  { id: 'E_45_43ab', left: 'SW_45', right: 'SW_43ab', lengthMeters: 45 },
  { id: 'E_43ab_25', left: 'SW_43ab', right: 'SW_25', lengthMeters: 200, switchReqs: [{ switchId: '43ab', position: 'N' }, { switchId: '25', position: 'N' }] },
  { id: 'E_25_17ab', left: 'SW_25', right: 'SW_17ab', lengthMeters: 60, switchReqs: [{ switchId: '17ab_W', position: 'N' }] },
  { id: 'E_43ab_37ab', left: 'SW_43ab', right: 'SW_37ab', lengthMeters: 50, switchReqs: [{ switchId: '43ab', position: 'R' }, { switchId: '37ab_W', position: 'R' }] },

  { id: 'E_V6_53', left: 'SIG_V6', right: 'SW_53', lengthMeters: 55, switchReqs: [{ switchId: '53', position: 'N' }] },
  { id: 'E_53_57', left: 'SW_53', right: 'SW_57', lengthMeters: 45 },
  { id: 'E_57_37ab', left: 'SW_57', right: 'SW_37ab', lengthMeters: 50, switchReqs: [{ switchId: '57', position: 'N' }, { switchId: '37ab_W', position: 'N' }] },
  { id: 'E_37ab_21', left: 'SW_37ab', right: 'SW_21', lengthMeters: 160, switchReqs: [{ switchId: '37ab', position: 'N' }, { switchId: '21', position: 'N' }] },
  { id: 'E_21_19ab', left: 'SW_21', right: 'SW_19ab', lengthMeters: 50, switchReqs: [{ switchId: '19ab_W', position: 'N' }] },
  { id: 'E_37ab_29', left: 'SW_37ab', right: 'SW_29', lengthMeters: 95, switchReqs: [{ switchId: '37ab', position: 'R' }, { switchId: '29_W', position: 'R' }] },

  { id: 'E_V9_61', left: 'SIG_V9', right: 'SW_61', lengthMeters: 50 },
  { id: 'E_61_53', left: 'SW_61', right: 'SW_53', lengthMeters: 95, switchReqs: [{ switchId: '61', position: 'R' }, { switchId: '53', position: 'R' }] },
  { id: 'E_61_29', left: 'SW_61', right: 'SW_29', lengthMeters: 185, switchReqs: [{ switchId: '61', position: 'N' }, { switchId: '29_W', position: 'N' }] },
  { id: 'E_29_27ab', left: 'SW_29', right: 'SW_27ab', lengthMeters: 65, switchReqs: [{ switchId: '27ab_W', position: 'N' }] },

  // Track 10..15 Right Ladder
  { id: 'E_V10_31', left: 'SIG_V10', right: 'SW_31', lengthMeters: 65, switchReqs: [{ switchId: '31', position: 'N' }] },
  { id: 'E_31_27ab', left: 'SW_31', right: 'SW_27ab', lengthMeters: 55, switchReqs: [{ switchId: '27ab_W', position: 'R' }] },
  { id: 'E_V11_31', left: 'SIG_V11', right: 'SW_31', lengthMeters: 60, switchReqs: [{ switchId: '31', position: 'R' }], points: [[1148, 484]] },
  { id: 'E_V12_33', left: 'SIG_V12', right: 'SW_33', lengthMeters: 45, switchReqs: [{ switchId: '33', position: 'N' }] },
  { id: 'E_33_23ab', left: 'SW_33', right: 'SW_23ab', lengthMeters: 95, switchReqs: [{ switchId: '23ab_W', position: 'R' }] },
  { id: 'E_V13_39', left: 'SIG_V13', right: 'SW_39', lengthMeters: 50, switchReqs: [{ switchId: '39', position: 'N' }] },
  { id: 'E_39_33', left: 'SW_39', right: 'SW_33', lengthMeters: 45, switchReqs: [{ switchId: '33', position: 'R' }] },
  { id: 'E_V14_47', left: 'SIG_V14', right: 'SW_47', lengthMeters: 50, switchReqs: [{ switchId: '47', position: 'N' }] },
  { id: 'E_47_39', left: 'SW_47', right: 'SW_39', lengthMeters: 45, switchReqs: [{ switchId: '39', position: 'R' }] },
  { id: 'E_V15_47', left: 'SIG_V15', right: 'SW_47', lengthMeters: 65, switchReqs: [{ switchId: '47', position: 'R' }], points: [[1068, 372]] },

  // Routable Upper Yard Right Ladder (16..26 & Kút & 412 -> 401 -> 3-as kihúzó)
  { id: 'E_V16_410', left: 'SIG_V16', right: 'SW_410', lengthMeters: 40, switchReqs: [{ switchId: '410', position: 'N' }] },
  { id: 'E_V17_410', left: 'SIG_V17', right: 'SW_410', lengthMeters: 45, switchReqs: [{ switchId: '410', position: 'R' }], points: [[940, 318]] },
  { id: 'E_410_402', left: 'SW_410', right: 'SW_402', lengthMeters: 85, switchReqs: [{ switchId: '402', position: 'N' }] },
  { id: 'E_V18_408', left: 'SIG_V18', right: 'SW_408', lengthMeters: 50, switchReqs: [{ switchId: '408', position: 'N' }] },
  { id: 'E_V19_405', left: 'SIG_V19', right: 'SW_405', lengthMeters: 40, switchReqs: [{ switchId: '405', position: 'N' }] },
  { id: 'E_V20_405', left: 'SIG_V20', right: 'SW_405', lengthMeters: 45, switchReqs: [{ switchId: '405', position: 'R' }], points: [[988, 240]] },
  { id: 'E_405_408', left: 'SW_405', right: 'SW_408', lengthMeters: 45, switchReqs: [{ switchId: '408', position: 'R' }] },
  { id: 'E_408_402', left: 'SW_408', right: 'SW_402', lengthMeters: 65, switchReqs: [{ switchId: '402', position: 'R' }] },
  { id: 'E_402_401', left: 'SW_402', right: 'SW_401', lengthMeters: 75, switchReqs: [{ switchId: '401', position: 'N' }] },

  { id: 'E_V21_406', left: 'SIG_V21', right: 'SW_406', lengthMeters: 50, switchReqs: [{ switchId: '406', position: 'N' }] },
  { id: 'E_V22_409', left: 'SIG_V22', right: 'SW_409', lengthMeters: 40, switchReqs: [{ switchId: '409', position: 'N' }] },
  { id: 'E_V23_409', left: 'SIG_V23', right: 'SW_409', lengthMeters: 45, switchReqs: [{ switchId: '409', position: 'R' }], points: [[1004, 162]] },
  { id: 'E_409_406', left: 'SW_409', right: 'SW_406', lengthMeters: 45, switchReqs: [{ switchId: '406', position: 'R' }] },
  { id: 'E_406_403', left: 'SW_406', right: 'SW_403', lengthMeters: 70, switchReqs: [{ switchId: '403', position: 'N' }] },
  { id: 'E_V24_407', left: 'SIG_V24', right: 'SW_407', lengthMeters: 60, switchReqs: [{ switchId: '407', position: 'R' }], points: [[1021, 136]] },
  { id: 'E_V25_411', left: 'SIG_V25', right: 'SW_411', lengthMeters: 40, switchReqs: [{ switchId: '411', position: 'N' }] },
  { id: 'E_V26_414', left: 'SIG_V26', right: 'SW_414', lengthMeters: 40, switchReqs: [{ switchId: '414', position: 'R' }], points: [[903, 84]] },
  { id: 'E_VKUT_414', left: 'SIG_VKUT', right: 'SW_414', lengthMeters: 35, switchReqs: [{ switchId: '414', position: 'N' }] },
  { id: 'E_414_412', left: 'SW_414', right: 'SW_412', lengthMeters: 50, switchReqs: [{ switchId: '412', position: 'N' }] },
  { id: 'E_KIHN_412', left: 'BUF_KIH_N', right: 'SW_412', lengthMeters: 75, switchReqs: [{ switchId: '412', position: 'R' }] },
  { id: 'E_412_411', left: 'SW_412', right: 'SW_411', lengthMeters: 65, switchReqs: [{ switchId: '411', position: 'R' }] },
  { id: 'E_411_407', left: 'SW_411', right: 'SW_407', lengthMeters: 65, switchReqs: [{ switchId: '407', position: 'N' }], points: [[1073, 150]] },
  { id: 'E_407_403', left: 'SW_407', right: 'SW_403', lengthMeters: 95, switchReqs: [{ switchId: '403', position: 'R' }], points: [[1120, 235]] },
  { id: 'E_403_401', left: 'SW_403', right: 'SW_401', lengthMeters: 110, switchReqs: [{ switchId: '401', position: 'R' }], points: [[1148, 306]] },
  { id: 'E_401_3', left: 'SW_401', right: 'SW_3', lengthMeters: 195, switchReqs: [{ switchId: '3', position: 'N' }], points: [[1260, 512]] },

  // Main Right Diagonal Spine (27ab -> 23ab -> 19ab -> 17ab -> 13ab -> 9ab -> 7 -> 5) & Parallel 27ab -> 21
  { id: 'E_27ab_23ab', left: 'SW_27ab', right: 'SW_23ab', lengthMeters: 50, switchReqs: [{ switchId: '27ab_E', position: 'N' }, { switchId: '23ab_W', position: 'N' }] },
  { id: 'E_27ab_21', left: 'SW_27ab', right: 'SW_21', lengthMeters: 135, switchReqs: [{ switchId: '27ab_E', position: 'R' }, { switchId: '21', position: 'R' }] },
  { id: 'E_23ab_19ab', left: 'SW_23ab', right: 'SW_19ab', lengthMeters: 120, switchReqs: [{ switchId: '23ab_E', position: 'R' }, { switchId: '19ab_W', position: 'R' }] },
  { id: 'E_19ab_17ab', left: 'SW_19ab', right: 'SW_17ab', lengthMeters: 50, switchReqs: [{ switchId: '19ab_E', position: 'R' }, { switchId: '17ab_W', position: 'R' }] },
  { id: 'E_17ab_13ab', left: 'SW_17ab', right: 'SW_13ab', lengthMeters: 50, switchReqs: [{ switchId: '17ab_E', position: 'R' }, { switchId: '13ab_W', position: 'R' }] },
  { id: 'E_13ab_9ab', left: 'SW_13ab', right: 'SW_9ab', lengthMeters: 50, switchReqs: [{ switchId: '13ab_E', position: 'R' }, { switchId: '9ab_W', position: 'R' }] },
  { id: 'E_9ab_7', left: 'SW_9ab', right: 'SW_7', lengthMeters: 50, switchReqs: [{ switchId: '9ab_E', position: 'R' }, { switchId: '7', position: 'R' }] },
  { id: 'E_9ab_BUF3', left: 'SW_9ab', right: 'BUF_03_E', lengthMeters: 90, switchReqs: [{ switchId: '9ab_E', position: 'N' }] },

  // East Kihúzó (SW_23ab -> SW_3 -> BUF_3_E) required for diesels reaching Üzemanyagkút
  { id: 'E_23ab_3', left: 'SW_23ab', right: 'SW_3', lengthMeters: 155, switchReqs: [{ switchId: '23ab_E', position: 'N' }, { switchId: '3', position: 'R' }], points: [[1367, 540]] },
  { id: 'E_3_BUF3', left: 'SW_3', right: 'BUF_3_E', lengthMeters: 120 },

  // 30S-V Industrial Branch (sajátcélú vasútvonal kiágazás 30-V-balról: A/1 -> A/2 -> KR -> 30S-V)
  { id: 'E_BUF30SV_A2', left: 'BUF_30SV', right: 'SW_A2', lengthMeters: 70, switchReqs: [{ switchId: 'A/2', position: 'N' }] },
  { id: 'E_A1_A2', left: 'SW_A1', right: 'SW_A2', lengthMeters: 65, isMainline: true, switchReqs: [{ switchId: 'A/1', position: 'R' }, { switchId: 'A/2', position: 'R' }] },
  { id: 'E_A2_KR', left: 'SW_A2', right: 'SIG_KR', lengthMeters: 75, isMainline: true },
  { id: 'E_KR_30SV', left: 'SIG_KR', right: 'EXT_30SV', lengthMeters: 350, isMainline: true },

  // 30-V-bal Branch (Maroshegy mh. -> Siófok / Balatonfüred)
  { id: 'E_19ab_Jh', left: 'SW_19ab', right: 'SIG_Jh', lengthMeters: 155, isMainline: true, switchReqs: [{ switchId: '19ab_E', position: 'N' }], points: [[1465, 638]] },
  { id: 'E_Jh_V6m', left: 'SIG_Jh', right: 'SIG_V6m', lengthMeters: 80, isMainline: true },
  { id: 'E_V6m_Jm', left: 'SIG_V6m', right: 'SIG_Jm', lengthMeters: 120, isMainline: true },
  { id: 'E_Jm_A1', left: 'SIG_Jm', right: 'SW_A1', lengthMeters: 70, isMainline: true },
  { id: 'E_A1_V6h', left: 'SW_A1', right: 'SIG_V6h', lengthMeters: 65, isMainline: true, switchReqs: [{ switchId: 'A/1', position: 'N' }] },
  { id: 'E_V6h_J', left: 'SIG_V6h', right: 'SIG_J', lengthMeters: 110, isMainline: true },
  { id: 'E_J_30VB', left: 'SIG_J', right: 'EXT_30VB', lengthMeters: 350, isMainline: true },

  // 30-V-jobb Branch (Maroshegy mh. -> Siófok / Balatonfüred)
  { id: 'E_17ab_Hh', left: 'SW_17ab', right: 'SIG_Hh', lengthMeters: 155, isMainline: true, switchReqs: [{ switchId: '17ab_E', position: 'N' }], points: [[1514, 670]] },
  { id: 'E_Hh_V5m', left: 'SIG_Hh', right: 'SIG_V5m', lengthMeters: 80, isMainline: true },
  { id: 'E_V5m_Hm', left: 'SIG_V5m', right: 'SIG_Hm', lengthMeters: 120, isMainline: true },
  { id: 'E_Hm_V5h', left: 'SIG_Hm', right: 'SIG_V5h', lengthMeters: 135, isMainline: true },
  { id: 'E_V5h_H', left: 'SIG_V5h', right: 'SIG_H', lengthMeters: 95, isMainline: true },
  { id: 'E_H_30VJ', left: 'SIG_H', right: 'EXT_30VJ', lengthMeters: 350, isMainline: true },

  // 20-V Branch (Veszprém)
  { id: 'E_13ab_G', left: 'SW_13ab', right: 'SIG_G', lengthMeters: 220, isMainline: true, switchReqs: [{ switchId: '13ab_E', position: 'N' }] },
  { id: 'E_G_20V', left: 'SIG_G', right: 'EXT_20V', lengthMeters: 380, isMainline: true },

  // 5-V Branch (Komárom) + 5/1 Routable Csonka (T5CS)
  { id: 'E_7_5', left: 'SW_7', right: 'SW_5', lengthMeters: 45, isMainline: true },
  { id: 'E_5_5_1', left: 'SW_5', right: 'SW_5_1', lengthMeters: 55, switchReqs: [{ switchId: '5', position: 'R' }] },
  { id: 'E_5_1_K5CS', left: 'SW_5_1', right: 'SIG_K5CS', lengthMeters: 35, switchReqs: [{ switchId: '5/1', position: 'N' }] },
  { id: 'E_T5CS', left: 'SIG_K5CS', right: 'BUF_5CS', lengthMeters: 160, trackId: 'T5CS' },
  { id: 'E_VIS_5_1_S', left: 'SW_5_1', right: 'BUF_5CS_S', lengthMeters: 75, isVisualOnly: true },
  { id: 'E_5_Eh', left: 'SW_5', right: 'SIG_Eh', lengthMeters: 85, isMainline: true, switchReqs: [{ switchId: '5', position: 'N' }] },
  { id: 'E_Eh_V2m', left: 'SIG_Eh', right: 'SIG_V2m', lengthMeters: 90, isMainline: true, points: [[1600, 766]] },
  { id: 'E_V2m_Em', left: 'SIG_V2m', right: 'SIG_Em', lengthMeters: 90, isMainline: true },
  { id: 'E_Em_V2h', left: 'SIG_Em', right: 'SIG_V2h', lengthMeters: 90, isMainline: true },
  { id: 'E_V2h_6_1', left: 'SIG_V2h', right: 'SW_6_1', lengthMeters: 40, isMainline: true },
  { id: 'E_6_1_FJ1', left: 'SW_6_1', right: 'SIG_FJ1', lengthMeters: 50, isMainline: true },
  { id: 'E_FJ1_5V', left: 'SIG_FJ1', right: 'EXT_5V', lengthMeters: 350, isMainline: true },
  { id: 'E_VIS_6_1_2', left: 'SW_6_1', right: 'SW_6_2', lengthMeters: 45, isVisualOnly: true },
  { id: 'E_VIS_6_2_BUF', left: 'BUF_6_2', right: 'SW_6_2', lengthMeters: 40, isVisualOnly: true },
  { id: 'E_VIS_6_2_END', left: 'SW_6_2', right: 'AUX_6_2_END', lengthMeters: 60, isVisualOnly: true, points: [[1798, 922]] },
];

// Helper to normalize sub-switch IDs like '28ab_W' -> '28ab' for UI/locking
export function normalizeSwitchId(rawId: string): string {
  return rawId.replace(/_(W|E)$/, '');
}

// Build adjacency lookup once
const eastAdj = new Map<string, TrackEdge[]>();
const westAdj = new Map<string, TrackEdge[]>();

for (const edge of EDGES) {
  if (edge.isVisualOnly) continue;
  if (!eastAdj.has(edge.left)) eastAdj.set(edge.left, []);
  eastAdj.get(edge.left)!.push(edge);
  if (!westAdj.has(edge.right)) westAdj.set(edge.right, []);
  westAdj.get(edge.right)!.push(edge);
}

export function getCrossingsForEdges(edgeIds: string[]): string[] {
  const edgeSet = new Set(edgeIds);
  return LEVEL_CROSSINGS.filter((lc) =>
    lc.coveredEdgeIds.some((eid) => edgeSet.has(eid))
  ).map((lc) => lc.id);
}

function collapseSwitchReqs(raw: Map<string, 'N' | 'R'>): SwitchRequirement[] {
  const collapsed = new Map<string, 'N' | 'R'>();
  for (const [rawId, pos] of raw.entries()) {
    const normId = normalizeSwitchId(rawId);
    const prev = collapsed.get(normId);
    if (!prev || pos === 'R') {
      collapsed.set(normId, pos);
    }
  }
  return Array.from(collapsed.entries()).map(([switchId, position]) => ({
    switchId,
    position,
  }));
}

/**
 * Finds a valid directional route from a starting signal/node to a destination track/signal/portal.
 * Supports Elektra-2 / EBO 2 exclusions, axle-counter faults, signal faults, and Call-On (Hívójelzés).
 */
export function findRoute(params: {
  fromSignalId: string;
  toTargetId: string; // StationTrack ID ('T04'), Signal ID ('SIG_V4'), or Portal ID ('P_30VJ')
  blockedEdgeIds: Set<string>;
  lockedSwitchPositions: Map<string, 'N' | 'R'>;
  blockedNodeIds?: Set<string>;
  mustPassNodeId?: string;
  routeKind?: RouteKind;
  excludedTrackIds?: Set<string>;
  excludedSwitchIds?: Set<string>;
  excludedSignalIds?: Set<string>;
  faultyEdgeIds?: Set<string>;
  faultySignalIds?: Set<string>;
  allowCallOn?: boolean;
  allowedThroughTrackIds?: Set<string>;
  preferredThroughTrackId?: string;
  preferFreightTracks?: boolean;
}): { route: ComputedRoute | null; error?: string } {
  const {
    fromSignalId,
    toTargetId,
    blockedEdgeIds,
    lockedSwitchPositions,
    blockedNodeIds,
    mustPassNodeId,
    routeKind = 'TRAIN',
    excludedTrackIds,
    excludedSwitchIds,
    excludedSignalIds,
    faultyEdgeIds,
    faultySignalIds,
    allowCallOn = false,
    allowedThroughTrackIds,
    preferredThroughTrackId,
    preferFreightTracks = false,
  } = params;

  const startSignal = SIGNALS.find((s) => s.id === fromSignalId);
  if (!startSignal) {
    return { route: null, error: 'Ismeretlen kezdő jelző.' };
  }

  if (startSignal.unusedBranchSignal) {
    return {
      route: null,
      error: `A(z) ${startSignal.label} jelző forgalom nélküli kiágazásra mutat, fővágányi közlekedésre nem használható!`,
    };
  }

  if (excludedSignalIds?.has(fromSignalId)) {
    return {
      route: null,
      error: `Jelzőkizárás aktív: a(z) ${startSignal.label} jelző üzemen kívül van helyezve!`,
    };
  }

  if (faultySignalIds?.has(fromSignalId) && !allowCallOn) {
    return {
      route: null,
      error: `Jelzőzavar (${startSignal.label}): a főjelző nem állítható szabadra! Használj hívójelzést vagy nyugtázd a zavart.`,
    };
  }

  const direction: Direction = startSignal.direction;

  let targetNodeId: string | null = null;
  let targetTrackId: string | undefined;
  let targetPortalId: string | undefined;
  let targetBlockSignalId: string | undefined;

  const targetTrack = STATION_TRACKS.find((t) => t.id === toTargetId);
  if (targetTrack) {
    if (targetTrack.isSiding && routeKind === 'TRAIN') {
      return {
        route: null,
        error: `Mellékvágányra (${targetTrack.code}) csak Tolatás módban lehet vágányutat állítani!`,
      };
    }
    targetTrackId = targetTrack.id;
    if (excludedTrackIds?.has(targetTrack.id)) {
      return {
        route: null,
        error: `Vágánykizárás aktív: a(z) ${targetTrack.code}. vágány le van zárva!`,
      };
    }
    const trackEdge = EDGES.find((e) => e.id === targetTrack.edgeId);
    if (!trackEdge) return { route: null, error: 'Vágány nincs bekötve.' };
    targetNodeId = direction === 'EAST' ? trackEdge.right : trackEdge.left;
  } else {
    const targetPortal = PORTALS.find((p) => p.id === toTargetId);
    if (targetPortal) {
      if (targetPortal.directionOut !== direction) {
        return {
          route: null,
          error: `Irányhiba: ${startSignal.label} jelzőről nem állítható vágányút ${targetPortal.code} irányába!`,
        };
      }
      targetPortalId = targetPortal.id;
      targetNodeId = targetPortal.nodeId;
    } else {
      const targetSig = SIGNALS.find((s) => s.id === toTargetId);
      if (targetSig) {
        if (targetSig.unusedBranchSignal) {
          return {
            route: null,
            error: `A(z) ${targetSig.label} jelző forgalom nélküli kiágazásra mutat, nem választható céljelzőnek!`,
          };
        }
        if (targetSig.kind === 'BLOCK') {
          if (targetSig.direction !== direction) {
            return {
              route: null,
              error: `Irányhiba: ${startSignal.label} és ${targetSig.label} ellentétes irányú főjelzők!`,
            };
          }
          targetBlockSignalId = targetSig.id;
          targetNodeId = targetSig.nodeId;
        } else if (targetSig.trackId) {
          const st = STATION_TRACKS.find((t) => t.id === targetSig.trackId);
          if (st) {
            targetTrackId = st.id;
            const te = EDGES.find((e) => e.id === st.edgeId);
            if (te) {
              targetNodeId = direction === 'EAST' ? te.right : te.left;
            }
          }
        } else if (targetSig.portalId) {
          const p = PORTALS.find((pt) => pt.id === targetSig.portalId);
          if (p) {
            if (p.directionOut !== direction) {
              return {
                route: null,
                error: `Irányhiba: ${startSignal.label} jelzőről nem állítható vágányút ${p.code} irányába!`,
              };
            }
            targetPortalId = p.id;
            targetNodeId = p.nodeId;
          }
        } else {
          targetNodeId = targetSig.nodeId;
        }
      }
    }
  }

  if (!targetNodeId) {
    return { route: null, error: 'Érvénytelen célállomás.' };
  }

  const isInboundOrigin =
    startSignal.kind === 'ENTRY' ||
    (startSignal.kind === 'BLOCK' && startSignal.direction === 'WEST');
  const isThroughRoute =
    isInboundOrigin &&
    !targetTrackId &&
    Boolean(targetPortalId || targetBlockSignalId);

  interface SearchState {
    nodeId: string;
    edgeIds: string[];
    nodeIds: string[];
    switchReqs: Map<string, 'N' | 'R'>;
    passedStationTrackId: string | null;
    cost: number;
  }

  const queue: SearchState[] = [
    {
      nodeId: startSignal.nodeId,
      edgeIds: [],
      nodeIds: [startSignal.nodeId],
      switchReqs: new Map(),
      passedStationTrackId: null,
      cost: 0,
    },
  ];

  const runSearch = (checkConflicts: boolean): SearchState | null => {
    const q: SearchState[] = [...queue];
    const visited = new Map<string, number>();
    const startPassedMust = !mustPassNodeId || startSignal.nodeId === mustPassNodeId;
    visited.set(`${startSignal.nodeId}_${startPassedMust ? 1 : 0}_0`, 0);
    let bestSolution: SearchState | null = null;

    while (q.length > 0) {
      q.sort((a, b) => a.cost - b.cost);
      const curr: SearchState = q.shift()!;

      if (bestSolution && curr.cost >= bestSolution.cost) continue;

      if (curr.nodeId === targetNodeId && curr.edgeIds.length > 0) {
        if (mustPassNodeId && !curr.nodeIds.includes(mustPassNodeId)) continue;
        if (targetTrackId) {
          const st = STATION_TRACKS.find((t) => t.id === targetTrackId)!;
          if (!curr.edgeIds.includes(st.edgeId)) continue;
        }
        if (isThroughRoute && targetPortalId && !curr.passedStationTrackId) {
          continue;
        }
        bestSolution = curr;
        continue;
      }

      const adj: TrackEdge[] | undefined =
        direction === 'EAST' ? eastAdj.get(curr.nodeId) : westAdj.get(curr.nodeId);
      if (!adj) continue;

      for (const edge of adj) {
        if (checkConflicts) {
          if (blockedEdgeIds.has(edge.id)) continue;
          if (edge.trackId && excludedTrackIds?.has(edge.trackId)) continue;
          if (!allowCallOn && faultyEdgeIds?.has(edge.id)) continue;
        }

        const nextNode: string = direction === 'EAST' ? edge.right : edge.left;
        if (curr.nodeIds.includes(nextNode)) continue;
        if (checkConflicts && blockedNodeIds?.has(nextNode)) continue;
        if (checkConflicts && nextNode !== targetNodeId) {
          const passSig = SIGNALS.find(
            (s) =>
              s.nodeId === nextNode &&
              s.direction === direction &&
              s.kind !== 'SHUNT' &&
              !s.unusedBranchSignal
          );
          if (passSig) {
            if (excludedSignalIds?.has(passSig.id)) continue;
            if (!allowCallOn && faultySignalIds?.has(passSig.id)) continue;
          }
        }

        let nextPassedTrackId = curr.passedStationTrackId;
        if (edge.trackId) {
          if (isThroughRoute) {
            const st = STATION_TRACKS.find((t) => t.id === edge.trackId);
            if (!st || st.isSiding) continue;
            if (
              checkConflicts &&
              allowedThroughTrackIds &&
              !allowedThroughTrackIds.has(st.id)
            ) {
              continue;
            }
            if (
              curr.passedStationTrackId &&
              curr.passedStationTrackId !== edge.trackId
            ) {
              continue;
            }
            nextPassedTrackId = edge.trackId;
          } else if (edge.trackId !== targetTrackId) {
            const isT08ExitThroughT09 = startSignal.id === 'SIG_V8' && edge.trackId === 'T09';
            const isT08EntryThroughT09 =
              targetTrackId === 'T08' && direction === 'WEST' && edge.trackId === 'T09';
            if (
              edge.trackId !== startSignal.trackId &&
              !isT08ExitThroughT09 &&
              !isT08EntryThroughT09
            ) {
              continue;
            }
          }
        }

        const nextSwitchReqs = new Map(curr.switchReqs);
        let switchConflict = false;
        let divergingCount = 0;

        if (edge.switchReqs) {
          for (const req of edge.switchReqs) {
            const existing = nextSwitchReqs.get(req.switchId);
            if (existing && existing !== req.position) {
              switchConflict = true;
              break;
            }
            const normId = normalizeSwitchId(req.switchId);
            if (checkConflicts) {
              if (excludedSwitchIds?.has(normId)) {
                switchConflict = true;
                break;
              }
              const locked = lockedSwitchPositions.get(normId);
              if (locked && locked !== req.position) {
                switchConflict = true;
                break;
              }
            }
            nextSwitchReqs.set(req.switchId, req.position);
            if (req.position === 'R') divergingCount++;
          }
        }

        if (switchConflict) continue;

        let trackPreferencePenalty = 0;
        if (isThroughRoute && edge.trackId) {
          const st = STATION_TRACKS.find((t) => t.id === edge.trackId);
          if (preferredThroughTrackId && edge.trackId !== preferredThroughTrackId) {
            trackPreferencePenalty += 12;
          }
          if (preferFreightTracks && st?.passengerPreferred) {
            trackPreferencePenalty += 8;
          } else if (!preferFreightTracks && st && !st.passengerPreferred) {
            trackPreferencePenalty += 8;
          }
        }

        const stepCost = 1 + divergingCount * 2 + trackPreferencePenalty;
        const nextCost = curr.cost + stepCost;
        const passedMust = !mustPassNodeId || curr.nodeIds.includes(mustPassNodeId) || nextNode === mustPassNodeId;
        const visitKey = `${nextNode}_${passedMust ? 1 : 0}_${nextPassedTrackId ? 1 : 0}`;
        const prevBest = visited.get(visitKey);
        if (prevBest !== undefined && prevBest <= nextCost) continue;

        visited.set(visitKey, nextCost);
        q.push({
          nodeId: nextNode,
          edgeIds: [...curr.edgeIds, edge.id],
          nodeIds: [...curr.nodeIds, nextNode],
          switchReqs: nextSwitchReqs,
          passedStationTrackId: nextPassedTrackId,
          cost: nextCost,
        });
      }
    }

    return bestSolution;
  };

  const valid = runSearch(true);
  if (!valid) {
    const physical = runSearch(false);
    if (!physical) {
      return {
        route: null,
        error: `Nincs közvetlen vágányút ${startSignal.label} jelzőtől a kijelölt cél felé.`,
      };
    }

    for (const eid of physical.edgeIds) {
      const edgeObj = EDGES.find((e) => e.id === eid);
      if (edgeObj?.trackId && excludedTrackIds?.has(edgeObj.trackId)) {
        const st = STATION_TRACKS.find((t) => t.id === edgeObj.trackId);
        return {
          route: null,
          error: `Vágánykizárás aktív: a(z) ${st?.name ?? eid} vágány le van zárva!`,
        };
      }
      if (!allowCallOn && faultyEdgeIds?.has(eid)) {
        const trackName = edgeObj?.trackId
          ? STATION_TRACKS.find((t) => t.id === edgeObj.trackId)?.name
          : 'váltókörzeti szakasz';
        return {
          route: null,
          error: `Tengelyszámláló-zavar (${trackName}): normál vágányút nem állítható! Állítsd alaphelyzetbe vagy használj hívójelzést.`,
        };
      }
      if (blockedEdgeIds.has(eid)) {
        const trackName = edgeObj?.trackId
          ? STATION_TRACKS.find((t) => t.id === edgeObj.trackId)?.name
          : 'váltókörzet';
        return {
          route: null,
          error: `Vágányút kizárás: a ${trackName ?? 'szakasz'} jelenleg foglalt vagy lezárt vágányút része!`,
        };
      }
    }
    for (const [swId, pos] of physical.switchReqs.entries()) {
      const normId = normalizeSwitchId(swId);
      if (excludedSwitchIds?.has(normId)) {
        return {
          route: null,
          error: `Váltókizárás aktív: a(z) ${normId}. számú váltó üzemen kívül van!`,
        };
      }
      const locked = lockedSwitchPositions.get(normId);
      if (locked && locked !== pos) {
        return {
          route: null,
          error: `Vágányút ütközés: a ${normId}. számú váltó egy másik vágányútban le van zárva!`,
        };
      }
    }
    if (blockedNodeIds) {
      for (const nid of physical.nodeIds) {
        if (blockedNodeIds.has(nid)) {
          const sw = SWITCHES.find((s) => s.nodeId === nid);
          return {
            route: null,
            error: sw
              ? `Vágányút ütközés: a ${sw.label}. számú váltókörzet jelenleg foglalt!`
              : 'Vágányút ütközés: a kijelölt útvonal keresztez egy aktív vágányutat!',
          };
        }
      }
    }

    for (const nid of physical.nodeIds) {
      if (nid === startSignal.nodeId || nid === targetNodeId) continue;
      const passSig = SIGNALS.find(
        (s) =>
          s.nodeId === nid &&
          s.direction === direction &&
          s.kind !== 'SHUNT' &&
          !s.unusedBranchSignal
      );
      if (passSig) {
        if (excludedSignalIds?.has(passSig.id)) {
          return {
            route: null,
            error: `Jelzőkizárás aktív az útvonalon: a(z) ${passSig.label} jelző üzemen kívül van helyezve!`,
          };
        }
        if (!allowCallOn && faultySignalIds?.has(passSig.id)) {
          return {
            route: null,
            error: `Jelzőzavar az útvonalon (${passSig.label}): a közbenső főjelző nem állítható szabadra! Javítsd a zavart vagy használj hívójelzést.`,
          };
        }
      }
    }

    return { route: null, error: 'A vágányút jelenleg nem állítható be (ütköző forgalom).' };
  }

  const switchReqsArr = collapseSwitchReqs(valid.switchReqs);
  const hasDiverging = switchReqsArr.some((s) => s.position === 'R');
  const resolvedKind: RouteKind = allowCallOn ? 'CALL_ON' : routeKind;

  const route: ComputedRoute = {
    id: `RT_${fromSignalId}_${toTargetId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    fromId: fromSignalId,
    toId: toTargetId,
    direction,
    routeKind: resolvedKind,
    edgeIds: valid.edgeIds,
    nodeIds: valid.nodeIds,
    switchReqs: switchReqsArr,
    targetTrackId,
    targetPortalId,
    targetBlockSignalId,
    signalIdToClear: fromSignalId,
    hasDiverging,
    isCallOn: allowCallOn,
    crossingIds: getCrossingsForEdges(valid.edgeIds),
  };

  return { route };
}

/**
 * Finds a 1-leg or 2-leg headshunt reversal shunting route (Tolatási vágányút)
 * between two station tracks via the west or east station throat.
 */
export function findShuntRoute(params: {
  fromSignalId: string;
  toTrackId?: string;
  toSignalId?: string;
  startEdgeId?: string;
  blockedEdgeIds: Set<string>;
  lockedSwitchPositions: Map<string, 'N' | 'R'>;
  blockedNodeIds?: Set<string>;
  excludedTrackIds?: Set<string>;
  excludedSwitchIds?: Set<string>;
  excludedSignalIds?: Set<string>;
  faultySignalIds?: Set<string>;
  faultyEdgeIds?: Set<string>;
}): { route: ComputedRoute | null; error?: string } {
  const {
    fromSignalId,
    toTrackId,
    toSignalId,
    startEdgeId,
    blockedEdgeIds,
    lockedSwitchPositions,
    blockedNodeIds,
    excludedTrackIds,
    excludedSwitchIds,
    excludedSignalIds,
    faultySignalIds,
    faultyEdgeIds,
  } = params;

  const startSignal = SIGNALS.find((s) => s.id === fromSignalId);
  if (!startSignal) {
    return { route: null, error: 'Ismeretlen tolatási kezdőjelző.' };
  }
  if (excludedSignalIds?.has(fromSignalId)) {
    return {
      route: null,
      error: `Jelzőkizárás: a(z) ${startSignal.label} jelző ki van zárva!`,
    };
  }
  if (faultySignalIds?.has(fromSignalId)) {
    return {
      route: null,
      error: `Jelzőzavar: a(z) ${startSignal.label} tolatásjelző nem állítható szabadra!`,
    };
  }

  const targetTrack = toTrackId
    ? STATION_TRACKS.find((t) => t.id === toTrackId)
    : undefined;
  const targetSignal = toSignalId
    ? SIGNALS.find((s) => s.id === toSignalId)
    : undefined;

  if (toTrackId && !targetTrack) {
    return { route: null, error: 'Érvénytelen célvágány tolatáshoz.' };
  }
  if (!targetTrack && !targetSignal) {
    return { route: null, error: 'Érvénytelen tolatási cél.' };
  }

  if (targetTrack) {
    if (excludedTrackIds?.has(targetTrack.id)) {
      return {
        route: null,
        error: `Vágánykizárás aktív: a(z) ${targetTrack.code}. vágányra nem lehet tolatni!`,
      };
    }
    if (blockedEdgeIds.has(targetTrack.edgeId)) {
      return {
        route: null,
        error: `A(z) ${targetTrack.code}. vágány jelenleg foglalt vagy lezárt!`,
      };
    }
    if (faultyEdgeIds?.has(targetTrack.edgeId)) {
      return {
        route: null,
        error: `Tengelyszámláló-zavar a(z) ${targetTrack.code}. vágányon!`,
      };
    }
  }

  if (targetSignal) {
    if (excludedSignalIds?.has(targetSignal.id)) {
      return {
        route: null,
        error: `Jelzőkizárás aktív: a(z) ${targetSignal.label} jelző ki van zárva!`,
      };
    }
    if (targetSignal.governedEdgeId && blockedEdgeIds.has(targetSignal.governedEdgeId)) {
      return {
        route: null,
        error: `A(z) ${targetSignal.label} jelző előtti szakasz jelenleg foglalt vagy lezárt!`,
      };
    }
  }

  // First try direct 1-leg shunt when targeting a station track from a standard node
  if (targetTrack && !startEdgeId) {
    const direct = findRoute({
      fromSignalId,
      toTargetId: targetTrack.id,
      blockedEdgeIds,
      lockedSwitchPositions,
      blockedNodeIds,
      routeKind: 'SHUNT',
      excludedTrackIds,
      excludedSwitchIds,
      excludedSignalIds,
      faultyEdgeIds,
    });
    if (direct.route) {
      return direct;
    }
  }

  // Explore 1-leg or multi-leg headshunt reversal routes
  const leg1Dir = startSignal.direction;
  const leg2Dir: Direction = leg1Dir === 'EAST' ? 'WEST' : 'EAST';

  const targetEdgeId = targetTrack
    ? targetTrack.edgeId
    : targetSignal?.governedEdgeId;
  const targetEdge = targetEdgeId
    ? EDGES.find((e) => e.id === targetEdgeId)
    : undefined;
  if (!targetEdge) {
    return { route: null, error: 'A célvágány vagy céljelző nincs bekötve.' };
  }

  const targetNodeId = targetTrack
    ? leg2Dir === 'EAST'
      ? targetEdge.right
      : targetEdge.left
    : targetSignal!.direction === 'EAST'
    ? targetEdge.right
    : targetEdge.left;

  const isEdgeAllowed = (edge: TrackEdge, dir: Direction) => {
    if (blockedEdgeIds.has(edge.id)) return false;
    if (edge.trackId && excludedTrackIds?.has(edge.trackId)) return false;
    if (faultyEdgeIds?.has(edge.id)) return false;
    if (
      SIGNALS.some(
        (s) =>
          s.kind === 'SHUNT' &&
          s.governedEdgeId === edge.id &&
          s.direction === dir &&
          (excludedSignalIds?.has(s.id) || faultySignalIds?.has(s.id))
      )
    ) {
      return false;
    }
    if (edge.switchReqs) {
      for (const req of edge.switchReqs) {
        const normId = normalizeSwitchId(req.switchId);
        if (excludedSwitchIds?.has(normId)) return false;
        const locked = lockedSwitchPositions.get(normId);
        if (locked && locked !== req.position) return false;
      }
    }
    return true;
  };

  interface PathNode {
    nodeId: string;
    edgeIds: string[];
    nodeIds: string[];
    switchReqs: Map<string, 'N' | 'R'>;
    cost: number;
  }

  const bfsLeg = (
    startNode: string,
    dir: Direction,
    allowedTrackId?: string,
    allowThroughStationTracks = false,
    initialReqs?: Map<string, 'N' | 'R'>
  ): Map<string, PathNode> => {
    const bestByNode = new Map<string, PathNode>();
    const q: PathNode[] = [
      {
        nodeId: startNode,
        edgeIds: [],
        nodeIds: [startNode],
        switchReqs: new Map(initialReqs ?? []),
        cost: 0,
      },
    ];
    bestByNode.set(startNode, q[0]);

    while (q.length > 0) {
      q.sort((a, b) => a.cost - b.cost);
      const curr = q.shift()!;
      if (curr.edgeIds.length > 34) continue;

      const adj = dir === 'EAST' ? eastAdj.get(curr.nodeId) : westAdj.get(curr.nodeId);
      if (!adj) continue;

      for (const edge of adj) {
        if (!isEdgeAllowed(edge, dir)) continue;
        const allowT09Pass =
          edge.trackId === 'T09' &&
          (((startSignal.id === 'SIG_V8' || startSignal.id === 'SIG_V9a') &&
            allowedTrackId === undefined) ||
            (allowedTrackId === 'T08' && dir === 'WEST'));
        const isPassTrackAllowed =
          allowThroughStationTracks &&
          Boolean(edge.trackId) &&
          !STATION_TRACKS.find((t) => t.id === edge.trackId)?.isSiding;
        if (
          edge.trackId &&
          edge.trackId !== allowedTrackId &&
          !allowT09Pass &&
          !isPassTrackAllowed
        ) {
          continue;
        }

        const nextNode = dir === 'EAST' ? edge.right : edge.left;
        if (curr.nodeIds.includes(nextNode)) continue;
        if (blockedNodeIds?.has(nextNode)) continue;

        const nextReqs = new Map(curr.switchReqs);
        let conflict = false;
        if (edge.switchReqs) {
          for (const req of edge.switchReqs) {
            const ex = nextReqs.get(req.switchId);
            if (ex && ex !== req.position) {
              conflict = true;
              break;
            }
            nextReqs.set(req.switchId, req.position);
          }
        }
        if (conflict) continue;

        const nextCost = curr.cost + (edge.trackId && edge.trackId !== allowedTrackId ? 4 : 1);
        const prev = bestByNode.get(nextNode);
        if (prev && prev.cost <= nextCost) continue;

        const nextState: PathNode = {
          nodeId: nextNode,
          edgeIds: [...curr.edgeIds, edge.id],
          nodeIds: [...curr.nodeIds, nextNode],
          switchReqs: nextReqs,
          cost: nextCost,
        };
        bestByNode.set(nextNode, nextState);
        q.push(nextState);
      }
    }
    return bestByNode;
  };

  const canReverseAt = (revNode: string, legA: PathNode, legB: PathNode): boolean => {
    const nodeObj = NODES[revNode];
    if (!nodeObj || nodeObj.kind === 'portal') return false;
    if (legA.edgeIds.length === 0 || legB.edgeIds.length === 0) return false;
    // Physically clear switch blades onto shared stem/headshunt edge before throwing switch to reverse
    if (nodeObj.kind === 'switch') {
      const lastEdgeId = legA.edgeIds[legA.edgeIds.length - 1];
      const firstEdgeId = legB.edgeIds[0];
      if (lastEdgeId !== firstEdgeId) return false;
    }
    return true;
  };

  const startEdgeObj = startEdgeId ? EDGES.find((e) => e.id === startEdgeId) : undefined;

  const getStartExitState = (
    dir: Direction
  ): { startNode: string; initialReqs: Map<string, 'N' | 'R'> } | null => {
    if (!startEdgeObj) {
      return { startNode: startSignal.nodeId, initialReqs: new Map() };
    }
    const exitNode = dir === 'EAST' ? startEdgeObj.right : startEdgeObj.left;
    if (blockedNodeIds?.has(exitNode)) return null;
    const exitNodeObj = NODES[exitNode];
    const exitLabel = exitNodeObj?.kind === 'switch' ? exitNodeObj.label : null;
    const initialReqs = new Map<string, 'N' | 'R'>();
    if (startEdgeObj.switchReqs && exitLabel) {
      for (const req of startEdgeObj.switchReqs) {
        const normId = normalizeSwitchId(req.switchId);
        if (normId !== exitLabel) continue;
        if (excludedSwitchIds?.has(normId)) return null;
        const locked = lockedSwitchPositions.get(normId);
        if (locked && locked !== req.position) return null;
        initialReqs.set(req.switchId, req.position);
      }
    }
    return { startNode: exitNode, initialReqs };
  };

  const solveForStartDir = (
    d1: Direction
  ): Array<{ dir: Direction; path: PathNode }> | null => {
    const exitState = getStartExitState(d1);
    if (!exitState) return null;
    const { startNode: initStartNode, initialReqs } = exitState;
    const d2: Direction = d1 === 'EAST' ? 'WEST' : 'EAST';
    const d2TargetNodeId = targetTrack
      ? d2 === 'EAST'
        ? targetEdge.right
        : targetEdge.left
      : targetNodeId;
    const d1TargetNodeId = targetTrack
      ? d1 === 'EAST'
        ? targetEdge.right
        : targetEdge.left
      : targetNodeId;

    // 1-leg direct to dwarf shunt signal in same direction
    if (targetSignal && targetSignal.direction === d1) {
      const directSigMap = bfsLeg(initStartNode, d1, undefined, false, initialReqs);
      const directSigPath = directSigMap.get(d1TargetNodeId);
      if (directSigPath && directSigPath.edgeIds.includes(targetEdge.id)) {
        return [{ dir: d1, path: directSigPath }];
      }
    }

    // 1-leg direct from throat holding edge into targetTrack
    if (targetTrack && startEdgeObj) {
      const directFromHold = bfsLeg(initStartNode, d1, targetTrack.id, false, initialReqs);
      const directPath = directFromHold.get(d1TargetNodeId);
      if (directPath && directPath.edgeIds.includes(targetTrack.edgeId)) {
        return [{ dir: d1, path: directPath }];
      }
    }

    const l1Map = bfsLeg(initStartNode, d1, undefined, false, initialReqs);

    // 2-leg headshunt reversal route
    if (targetTrack || (targetSignal && targetSignal.direction === d2)) {
      let best2Leg: {
        leg1: PathNode;
        leg2: PathNode;
        totalCost: number;
      } | null = null;

      for (const [revNode, leg1Path] of l1Map.entries()) {
        if (leg1Path.edgeIds.length === 0) continue;
        const nodeObj = NODES[revNode];
        if (!nodeObj || nodeObj.kind === 'portal') continue;

        const leg2Map = bfsLeg(revNode, d2, targetTrack?.id);
        const leg2Path = leg2Map.get(d2TargetNodeId);
        if (!leg2Path || !leg2Path.edgeIds.includes(targetEdge.id)) continue;
        if (!canReverseAt(revNode, leg1Path, leg2Path)) continue;

        const totalCost = leg1Path.cost + leg2Path.cost;
        if (!best2Leg || totalCost < best2Leg.totalCost) {
          best2Leg = { leg1: leg1Path, leg2: leg2Path, totalCost };
        }
      }

      if (best2Leg) {
        return [
          { dir: d1, path: best2Leg.leg1 },
          { dir: d2, path: best2Leg.leg2 },
        ];
      }
    }

    // Fallback A0: 1-leg cross-station shunt through free main track
    if (targetTrack) {
      const cross1Map = bfsLeg(initStartNode, d1, targetTrack.id, true, initialReqs);
      const cross1Path = cross1Map.get(d1TargetNodeId);
      if (cross1Path && cross1Path.edgeIds.includes(targetTrack.edgeId)) {
        return [{ dir: d1, path: cross1Path }];
      }
    }

    // Fallback A: 2-leg cross-station shunt
    if (targetTrack) {
      let bestCross2Leg: {
        leg1: PathNode;
        leg2: PathNode;
        totalCost: number;
      } | null = null;

      const tryCross2Leg = (crossOnLeg1: boolean) => {
        const map1 = bfsLeg(initStartNode, d1, undefined, crossOnLeg1, initialReqs);
        for (const [revNode, leg1Path] of map1.entries()) {
          if (leg1Path.edgeIds.length === 0) continue;
          const nodeObj = NODES[revNode];
          if (!nodeObj || nodeObj.kind === 'portal') continue;

          const map2 = bfsLeg(revNode, d2, targetTrack.id, !crossOnLeg1);
          const leg2Path = map2.get(d2TargetNodeId);
          if (!leg2Path || !leg2Path.edgeIds.includes(targetTrack.edgeId)) continue;
          if (!canReverseAt(revNode, leg1Path, leg2Path)) continue;

          const totalCost = leg1Path.cost + leg2Path.cost;
          if (!bestCross2Leg || totalCost < bestCross2Leg.totalCost) {
            bestCross2Leg = { leg1: leg1Path, leg2: leg2Path, totalCost };
          }
        }
      };

      tryCross2Leg(true);
      tryCross2Leg(false);

      if (bestCross2Leg) {
        const found = bestCross2Leg as { leg1: PathNode; leg2: PathNode; totalCost: number };
        return [
          { dir: d1, path: found.leg1 },
          { dir: d2, path: found.leg2 },
        ];
      }
    }

    // Fallback B: 3-leg shunt
    if (targetTrack) {
      let best3Leg: {
        leg1: PathNode;
        leg2: PathNode;
        leg3: PathNode;
        totalCost: number;
      } | null = null;

      for (const [rev1, leg1Path] of l1Map.entries()) {
        if (leg1Path.edgeIds.length === 0) continue;
        const n1 = NODES[rev1];
        if (!n1 || n1.kind === 'portal') continue;

        const leg2Map = bfsLeg(rev1, d2, undefined, true);
        for (const [rev2, leg2Path] of leg2Map.entries()) {
          if (leg2Path.edgeIds.length === 0) continue;
          if (!canReverseAt(rev1, leg1Path, leg2Path)) continue;

          const leg3Map = bfsLeg(rev2, d1, targetTrack.id);
          const leg3Path = leg3Map.get(d1TargetNodeId);
          if (!leg3Path || !leg3Path.edgeIds.includes(targetTrack.edgeId)) continue;
          if (!canReverseAt(rev2, leg2Path, leg3Path)) continue;

          const totalCost = leg1Path.cost + leg2Path.cost + leg3Path.cost;
          if (!best3Leg || totalCost < best3Leg.totalCost) {
            best3Leg = { leg1: leg1Path, leg2: leg2Path, leg3: leg3Path, totalCost };
          }
        }
      }

      if (best3Leg) {
        return [
          { dir: d1, path: best3Leg.leg1 },
          { dir: d2, path: best3Leg.leg2 },
          { dir: d1, path: best3Leg.leg3 },
        ];
      }
    }

    return null;
  };

  let chosenLegs = solveForStartDir(leg1Dir);
  if (startEdgeObj) {
    const oppLegs = solveForStartDir(leg2Dir);
    if (oppLegs) {
      if (!chosenLegs) {
        chosenLegs = oppLegs;
      } else {
        const primaryCost = chosenLegs.reduce((acc, l) => acc + l.path.cost, 0);
        const oppCost = oppLegs.reduce((acc, l) => acc + l.path.cost, 0);
        if (
          oppLegs.length < chosenLegs.length ||
          (oppLegs.length === chosenLegs.length && oppCost < primaryCost)
        ) {
          chosenLegs = oppLegs;
        }
      }
    }
  }

  if (!chosenLegs) {
    const destDesc = targetTrack
      ? `${targetTrack.code}. vágányra`
      : `${targetSignal?.label ?? ''} tolatásjelzőig`;
    return {
      route: null,
      error: `Tolatási vágányút nem állítható be ${startSignal.label} jelzőtől a(z) ${destDesc} (foglalt vagy elzárt váltókörzet).`,
    };
  }

  const shuntLegs: ShuntLeg[] = chosenLegs.map((item) => ({
    direction: item.dir,
    edgeIds: item.path.edgeIds,
    nodeIds: item.path.nodeIds,
    switchReqs: collapseSwitchReqs(item.path.switchReqs),
  }));

  const combinedEdges = Array.from(new Set(shuntLegs.flatMap((l) => l.edgeIds)));
  const combinedNodes = Array.from(new Set(shuntLegs.flatMap((l) => l.nodeIds)));
  const destId = targetTrack ? targetTrack.id : targetSignal!.id;

  const route: ComputedRoute = {
    id: `SHUNT_${fromSignalId}_${destId}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    fromId: fromSignalId,
    toId: destId,
    direction: shuntLegs[0].direction,
    routeKind: 'SHUNT',
    edgeIds: combinedEdges,
    nodeIds: combinedNodes,
    switchReqs: shuntLegs[0].switchReqs, // Leg 1 switches lock first; subsequent legs throw on reversal
    targetTrackId: targetTrack?.id,
    signalIdToClear: fromSignalId,
    hasDiverging: false,
    crossingIds: getCrossingsForEdges(combinedEdges),
    legs: shuntLegs,
  };

  return { route };
}

