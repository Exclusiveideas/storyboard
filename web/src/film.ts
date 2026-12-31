import type { Drawn } from "./ink.ts";

// The film on the front page, "The last boat", drawn with the same three pencils
// that everyone gets.

export type Scene = { seconds: number; caption: string; lines: Drawn[] };

/** Straight lines from point to point. */
const straight = (tool: Drawn["tool"], ...points: number[]): Drawn => ({ tool, points });

/** A smooth curve through the points. */
function curve(tool: Drawn["tool"], ...p: number[]): Drawn {
  const at = (i: number, axis: number) => p[Math.max(0, Math.min(p.length / 2 - 1, i)) * 2 + axis]!;
  const points: number[] = [];
  for (let i = 0; i < p.length / 2 - 1; i++) {
    const steps = Math.max(2, Math.round(Math.hypot(at(i + 1, 0) - at(i, 0), at(i + 1, 1) - at(i, 1)) / 16));
    for (let s = 0; s < steps; s++) {
      const t = s / steps;
      for (const axis of [0, 1]) {
        const [a, b, c, d] = [at(i - 1, axis), at(i, axis), at(i + 1, axis), at(i + 2, axis)];
        points.push(Math.round((2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3) / 2));
      }
    }
  }
  return { tool, points: [...points, ...p.slice(-2)] };
}

/** A round shape that doesn't quite close, as a hand draws it. */
function round(tool: Drawn["tool"], x: number, y: number, rx: number, ry = rx, turn = 1.04): Drawn {
  const points: number[] = [];
  const steps = Math.max(12, Math.round(rx / 5));
  for (let i = 0; i <= steps; i++) {
    const a = -1.9 + (i / steps) * Math.PI * 2 * turn;
    const loose = 1 + (i / steps) * 0.02;
    points.push(Math.round(x + Math.cos(a) * rx * loose), Math.round(y + Math.sin(a) * ry * loose));
  }
  return { tool, points };
}

export const title = "The last boat";

export const film: Scene[] = [
  {
    seconds: 4,
    caption: "The last boat leaves at six.",
    lines: [
      curve("pencil", 30, 478, 420, 474, 900, 480, 1570, 474), // where the sea ends
      curve("pencil", 700, 560, 760, 650, 900, 668, 1120, 660, 1200, 556), // the boat
      curve("pencil", 700, 560, 940, 578, 1200, 556),
      straight("pencil", 938, 572, 934, 120),
      curve("pencil", 956, 150, 1090, 320, 1170, 516),
      straight("pencil", 1170, 516, 956, 530, 956, 150),
      curve("pencil", 914, 190, 820, 360, 748, 512),
      straight("pencil", 748, 512, 916, 528),
      straight("pencil", 934, 120, 874, 140, 934, 162),
      straight("pencil", 20, 690, 470, 668), // the pier
      straight("pencil", 20, 742, 474, 712, 470, 668),
      straight("pencil", 110, 740, 110, 880),
      straight("pencil", 146, 738, 146, 880),
      straight("pencil", 384, 720, 384, 868),
      straight("pencil", 418, 718, 418, 868),
      round("pencil", 268, 430, 27), // someone running
      curve("pencil", 262, 460, 244, 520, 232, 566),
      curve("pencil", 256, 486, 300, 508, 334, 478),
      curve("pencil", 254, 488, 214, 512, 190, 552),
      curve("pencil", 232, 566, 286, 590, 290, 676),
      curve("pencil", 232, 566, 204, 624, 142, 626),
      curve("pencil", 560, 740, 640, 722, 720, 742, 800, 724),
      curve("pencil", 900, 790, 990, 770, 1080, 792, 1170, 772),
      curve("pencil", 1270, 690, 1350, 672, 1430, 692, 1510, 674),
      curve("tone", 560, 830, 900, 846, 1240, 826, 1560, 840),
      curve("tone", 740, 700, 960, 712, 1210, 700),
      straight("tone", 1010, 300, 1040, 480),
      curve("red", 1250, 600, 1370, 588, 1490, 560),
      straight("red", 1440, 530, 1494, 560, 1452, 606),
    ],
  },
  {
    seconds: 3,
    caption: "Sade’s watch still says five.",
    lines: [
      round("pencil", 800, 440, 260),
      round("pencil", 800, 440, 222),
      curve("pencil", 640, 236, 650, 120, 668, 10),
      curve("pencil", 960, 236, 950, 120, 932, 10),
      curve("pencil", 640, 646, 650, 770, 668, 890),
      curve("pencil", 960, 646, 950, 770, 932, 890),
      straight("pencil", 1062, 418, 1092, 416, 1092, 464, 1062, 462),
      straight("pencil", 800, 240, 800, 276),
      straight("pencil", 1000, 440, 964, 440),
      straight("pencil", 800, 640, 800, 604),
      straight("pencil", 600, 440, 636, 440),
      straight("pencil", 900, 267, 886, 291),
      straight("pencil", 973, 340, 949, 354),
      straight("pencil", 973, 540, 949, 526),
      straight("pencil", 900, 613, 886, 589),
      straight("pencil", 700, 613, 714, 589),
      straight("pencil", 627, 540, 651, 526),
      straight("pencil", 627, 340, 651, 354),
      straight("pencil", 700, 267, 714, 291),
      straight("pencil", 800, 440, 866, 554),
      straight("pencil", 806, 440, 872, 550),
      straight("pencil", 800, 440, 802, 278),
      round("pencil", 800, 440, 12),
      curve("pencil", 30, 250, 260, 230, 560, 250),
      curve("pencil", 30, 700, 280, 716, 590, 632),
      curve("pencil", 1044, 252, 1300, 224, 1570, 250),
      curve("pencil", 1010, 632, 1300, 690, 1570, 676),
      curve("tone", 40, 650, 280, 664, 540, 600),
      curve("tone", 1060, 600, 1300, 640, 1560, 626),
      straight("tone", 800, 80, 800, 130),
      straight("tone", 800, 740, 800, 850),
      round("red", 806, 262, 58, 52),
    ],
  },
  {
    seconds: 3,
    caption: "She is one song too late.",
    lines: [
      curve("pencil", 30, 330, 500, 326, 1100, 332, 1570, 328),
      straight("pencil", 520, 890, 742, 400, 858, 400, 1080, 890),
      straight("pencil", 716, 458, 884, 458),
      straight("pencil", 684, 528, 916, 528),
      straight("pencil", 642, 620, 958, 620),
      straight("pencil", 590, 736, 1010, 736),
      round("pencil", 800, 306, 32),
      curve("pencil", 776, 286, 790, 262, 820, 264, 836, 292, 838, 336),
      curve("pencil", 780, 340, 756, 400, 744, 486),
      curve("pencil", 820, 340, 844, 400, 856, 486),
      curve("pencil", 744, 486, 800, 498, 856, 486),
      curve("pencil", 774, 356, 736, 410, 732, 462),
      curve("pencil", 826, 356, 864, 410, 868, 462),
      straight("pencil", 782, 494, 780, 584, 764, 588),
      straight("pencil", 818, 494, 820, 584, 836, 588),
      curve("pencil", 1210, 316, 1226, 334, 1282, 334, 1300, 314),
      straight("pencil", 1210, 316, 1300, 314),
      straight("pencil", 1252, 314, 1252, 226, 1290, 302, 1252, 304),
      straight("pencil", 1246, 240, 1218, 302, 1246, 304),
      curve("pencil", 120, 470, 200, 454, 280, 472, 360, 456),
      curve("pencil", 1140, 520, 1220, 504, 1300, 522, 1380, 506),
      curve("pencil", 200, 680, 300, 660, 400, 682),
      curve("tone", 40, 380, 360, 386, 690, 380),
      curve("tone", 910, 380, 1200, 386, 1560, 380),
      curve("tone", 744, 860, 770, 740, 780, 640),
      curve("red", 1330, 262, 1430, 252, 1520, 262),
      straight("red", 1474, 226, 1524, 262, 1480, 298),
    ],
  },
  {
    seconds: 4,
    caption: "So she borrows a smaller one.",
    lines: [
      round("pencil", 1270, 190, 92),
      curve("pencil", 430, 600, 500, 706, 720, 732, 950, 706, 1040, 590),
      curve("pencil", 430, 600, 720, 640, 1040, 590),
      round("pencil", 716, 366, 40),
      curve("pencil", 684, 344, 700, 312, 744, 318, 762, 354),
      curve("pencil", 704, 408, 660, 500, 668, 616),
      curve("pencil", 734, 406, 770, 480, 764, 618),
      curve("pencil", 728, 436, 800, 480, 876, 498),
      curve("pencil", 706, 440, 770, 506, 866, 512),
      straight("pencil", 880, 500, 566, 806),
      straight("pencil", 890, 510, 578, 816),
      curve("pencil", 566, 806, 520, 836, 506, 870, 540, 862, 578, 816),
      curve("pencil", 60, 560, 180, 540, 300, 562),
      curve("pencil", 1130, 640, 1240, 622, 1360, 642),
      curve("pencil", 130, 740, 240, 722, 350, 742),
      curve("pencil", 1000, 800, 1110, 782, 1230, 802),
      curve("pencil", 1200, 420, 1270, 408, 1340, 420),
      curve("pencil", 1180, 480, 1270, 466, 1370, 480),
      curve("tone", 40, 90, 400, 70, 760, 96, 1120, 80),
      curve("tone", 40, 170, 400, 156, 760, 176, 1130, 164),
      curve("tone", 40, 250, 300, 240, 640, 254),
      curve("tone", 800, 254, 960, 246, 1140, 250),
      curve("tone", 1420, 90, 1500, 84, 1560, 90),
      curve("tone", 1420, 210, 1500, 204, 1560, 210),
      curve("tone", 490, 660, 740, 690, 1000, 656),
      curve("red", 1110, 560, 1250, 540, 1390, 548),
      straight("red", 1342, 510, 1396, 548, 1346, 592),
    ],
  },
  {
    seconds: 5,
    caption: "Someone on board throws a rope.",
    lines: [
      curve("pencil", 1580, 150, 1270, 176, 980, 150), // the big boat
      curve("pencil", 980, 150, 1050, 420, 1130, 660),
      curve("pencil", 1000, 220, 1270, 244, 1580, 222),
      round("pencil", 1230, 340, 36),
      round("pencil", 1430, 344, 36),
      round("pencil", 1090, 44, 30),
      curve("pencil", 1072, 76, 1060, 110, 1062, 152),
      curve("pencil", 1112, 74, 1128, 110, 1130, 154),
      curve("pencil", 1076, 86, 1020, 96, 966, 70),
      curve("pencil", 1078, 100, 1024, 122, 974, 92),
      curve("pencil", 150, 640, 210, 730, 370, 752, 540, 730, 606, 634), // the small one
      curve("pencil", 150, 640, 370, 670, 606, 634),
      round("pencil", 392, 400, 36),
      curve("pencil", 364, 378, 378, 350, 418, 354, 432, 390),
      curve("pencil", 380, 438, 352, 530, 356, 654),
      curve("pencil", 408, 436, 434, 530, 428, 654),
      curve("pencil", 404, 456, 480, 420, 534, 346),
      curve("pencil", 400, 472, 492, 440, 548, 362),
      curve("red", 966, 78, 860, 40, 740, 90, 660, 190, 610, 230, 570, 270), // the rope
      straight("red", 622, 268, 566, 274, 578, 218),
      curve("pencil", 660, 800, 780, 780, 900, 802, 1020, 784),
      curve("pencil", 60, 830, 170, 812, 280, 832),
      curve("pencil", 1150, 740, 1300, 722, 1440, 744, 1570, 726),
      curve("tone", 1070, 300, 1130, 304, 1180, 300),
      curve("tone", 1100, 440, 1320, 456, 1560, 440),
      curve("tone", 1130, 520, 1340, 536, 1560, 520),
      curve("tone", 1160, 600, 1350, 616, 1560, 600),
      curve("tone", 210, 694, 380, 712, 560, 690),
    ],
  },
];
