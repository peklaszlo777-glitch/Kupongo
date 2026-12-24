export const TETRIS_COLS = 10;
export const TETRIS_ROWS = 20;
export const TETRIS_BEST_KEY = "kupongo.tetris.best.v1";

export type TetrominoType = "I" | "O" | "T" | "S" | "Z" | "J" | "L";

export interface PieceDef {
  color: string;
  hi: string;
  lo: string;
  matrix: number[][];
}

export interface GridCell {
  color: string;
  hi: string;
  lo: string;
  gold: boolean;
}

export interface QueueItem {
  type: TetrominoType;
  gold: boolean;
}

export interface ActivePiece {
  type: TetrominoType;
  matrix: number[][];
  x: number;
  y: number;
}

export const TETRIS_PIECES: Record<TetrominoType, PieceDef> = {
  I: {
    color: "#36D5BE",
    hi: "#8AF4E4",
    lo: "#1B8576",
    matrix: [
      [0, 0, 0, 0],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [0, 0, 0, 0],
    ],
  },
  O: {
    color: "#E0B866",
    hi: "#F7DFA8",
    lo: "#997630",
    matrix: [
      [1, 1],
      [1, 1],
    ],
  },
  T: {
    color: "#DC4E87",
    hi: "#F596BC",
    lo: "#912752",
    matrix: [
      [0, 1, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  S: {
    color: "#4CC38A",
    hi: "#92E7BD",
    lo: "#277A52",
    matrix: [
      [0, 1, 1],
      [1, 1, 0],
      [0, 0, 0],
    ],
  },
  Z: {
    color: "#E56E6E",
    hi: "#F7AEAE",
    lo: "#993A3A",
    matrix: [
      [1, 1, 0],
      [0, 1, 1],
      [0, 0, 0],
    ],
  },
  J: {
    color: "#4E8EEB",
    hi: "#9AC2FC",
    lo: "#29569B",
    matrix: [
      [1, 0, 0],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
  L: {
    color: "#E59A54",
    hi: "#F7C796",
    lo: "#9A5C24",
    matrix: [
      [0, 0, 1],
      [1, 1, 1],
      [0, 0, 0],
    ],
  },
};

export const TETRIS_PIECE_KEYS: TetrominoType[] = [
  "I",
  "O",
  "T",
  "S",
  "Z",
  "J",
  "L",
];

export function formatTetrisFt(value: number): string {
  const rounded = Math.max(0, Math.round(value));
  return `${rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, " ")}\u00A0Ft`;
}

export function createEmptyGrid(): Array<Array<GridCell | null>> {
  return Array.from({ length: TETRIS_ROWS }, () =>
    Array<GridCell | null>(TETRIS_COLS).fill(null)
  );
}

export function createShuffledBag(rng: () => number = Math.random): TetrominoType[] {
  const bag = [...TETRIS_PIECE_KEYS];
  for (let i = bag.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [bag[i], bag[j]] = [bag[j], bag[i]];
  }
  return bag;
}

export function cloneMatrix(m: number[][]): number[][] {
  return m.map((row) => [...row]);
}

export function rotateMatrixCW(m: number[][]): number[][] {
  const n = m.length;
  const out = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[c][n - 1 - r] = m[r][c];
    }
  }
  return out;
}

export function rotateMatrixCCW(m: number[][]): number[][] {
  const n = m.length;
  const out = Array.from({ length: n }, () => Array<number>(n).fill(0));
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      out[n - 1 - c][r] = m[r][c];
    }
  }
  return out;
}

export function makePiece(type: TetrominoType, withGold = false): ActivePiece {
  const base = cloneMatrix(TETRIS_PIECES[type].matrix);
  if (withGold) {
    const cells: Array<[number, number]> = [];
    for (let r = 0; r < base.length; r++) {
      for (let c = 0; c < base[r].length; c++) {
        if (base[r][c]) cells.push([r, c]);
      }
    }
    if (cells.length > 0) {
      const [gr, gc] = cells[Math.floor(cells.length / 2)];
      base[gr][gc] = 2;
    }
  }
  return {
    type,
    matrix: base,
    x: Math.floor((TETRIS_COLS - base[0].length) / 2),
    y: type === "I" ? -1 : 0,
  };
}

export function pieceHasGoldCell(piece: ActivePiece): boolean {
  return piece.matrix.some((row) => row.includes(2));
}

export function collides(
  grid: Array<Array<GridCell | null>>,
  piece: ActivePiece,
  dx = 0,
  dy = 0,
  testMatrix: number[][] = piece.matrix
): boolean {
  for (let r = 0; r < testMatrix.length; r++) {
    for (let c = 0; c < testMatrix[r].length; c++) {
      if (!testMatrix[r][c]) continue;
      const nx = piece.x + c + dx;
      const ny = piece.y + r + dy;
      if (nx < 0 || nx >= TETRIS_COLS || ny >= TETRIS_ROWS) return true;
      if (ny >= 0 && grid[ny][nx] !== null) return true;
    }
  }
  return false;
}

export function getGhostY(
  grid: Array<Array<GridCell | null>>,
  piece: ActivePiece
): number {
  let gy = piece.y;
  while (!collides(grid, piece, 0, gy - piece.y + 1)) {
    gy += 1;
  }
  return gy;
}

export function tryRotateWithKicks(
  grid: Array<Array<GridCell | null>>,
  piece: ActivePiece,
  dir: 1 | -1 = 1
): ActivePiece | null {
  if (piece.type === "O") return piece;
  const rotated =
    dir > 0 ? rotateMatrixCW(piece.matrix) : rotateMatrixCCW(piece.matrix);
  const kicks: Array<[number, number]> =
    piece.type === "I"
      ? [
          [0, 0],
          [-1, 0],
          [1, 0],
          [-2, 0],
          [2, 0],
          [0, -1],
          [0, -2],
          [0, 1],
        ]
      : [
          [0, 0],
          [-1, 0],
          [1, 0],
          [0, -1],
          [-1, -1],
          [1, -1],
          [0, 1],
          [-1, 1],
          [1, 1],
        ];

  for (const [kx, ky] of kicks) {
    if (!collides(grid, piece, kx, ky, rotated)) {
      return {
        ...piece,
        matrix: rotated,
        x: piece.x + kx,
        y: piece.y + ky,
      };
    }
  }
  return null;
}

export function detectTSpin(
  grid: Array<Array<GridCell | null>>,
  piece: ActivePiece,
  lastMoveWasRotate: boolean
): boolean {
  if (piece.type !== "T" || !lastMoveWasRotate) return false;
  const cx = piece.x + 1;
  const cy = piece.y + 1;
  const corners: Array<[number, number]> = [
    [cx - 1, cy - 1],
    [cx + 1, cy - 1],
    [cx - 1, cy + 1],
    [cx + 1, cy + 1],
  ];
  let blocked = 0;
  for (const [x, y] of corners) {
    if (
      x < 0 ||
      x >= TETRIS_COLS ||
      y >= TETRIS_ROWS ||
      (y >= 0 && grid[y][x] !== null)
    ) {
      blocked += 1;
    }
  }
  return blocked >= 3;
}

export function getGravityIntervalSec(level: number): number {
  return Math.max(0.075, 0.78 * Math.pow(0.84, Math.max(0, level - 1)));
}

export interface ClearScoreInput {
  linesCleared: number;
  level: number;
  combo: number; // new combo count (>= 1)
  goldCleared: number;
  tSpin: boolean;
  wasB2B: boolean;
  isPerfectClear: boolean;
}

export interface ClearScoreResult {
  totalGain: number;
  nextB2B: boolean;
  b2bApplied: boolean;
  label: string;
  tone: "tq" | "gold" | "pink";
}

export function computeClearReward(input: ClearScoreInput): ClearScoreResult {
  const {
    linesCleared,
    level,
    combo,
    goldCleared,
    tSpin,
    wasB2B,
    isPerfectClear,
  } = input;
  const isDifficult = linesCleared >= 4 || tSpin;
  const b2bApplied = isDifficult && wasB2B;
  const baseTable = [0, 1000, 3000, 5000, 8000];
  let lineBonus = (baseTable[Math.min(4, linesCleared)] ?? 8000) * level;
  if (tSpin) lineBonus = Math.round(lineBonus * 1.6);
  if (b2bApplied) lineBonus = Math.round(lineBonus * 1.5);

  const comboBonus = combo > 1 ? (combo - 1) * 600 : 0;
  const goldBonus = goldCleared * 2500;
  const pcBonus = isPerfectClear ? 15000 : 0;
  const totalGain = lineBonus + comboBonus + goldBonus + pcBonus;

  const amt = formatTetrisFt(totalGain);
  if (isPerfectClear) {
    return {
      totalGain,
      nextB2B: isDifficult,
      b2bApplied,
      label: `TISZTA TÁBLA! · +${amt}`,
      tone: "gold",
    };
  }
  if (linesCleared >= 4) {
    return {
      totalGain,
      nextB2B: isDifficult,
      b2bApplied,
      label: `${b2bApplied ? "B2B " : ""}KUPONGO! · +${amt}`,
      tone: "tq",
    };
  }
  if (tSpin) {
    return {
      totalGain,
      nextB2B: isDifficult,
      b2bApplied,
      label: `${b2bApplied ? "B2B " : ""}T-SPIN! · +${amt}`,
      tone: "pink",
    };
  }
  if (goldCleared > 0) {
    return {
      totalGain,
      nextB2B: isDifficult,
      b2bApplied,
      label: `% KUPON · +${amt}`,
      tone: "gold",
    };
  }
  if (linesCleared === 3) {
    return {
      totalGain,
      nextB2B: isDifficult,
      b2bApplied,
      label: `Tripla · +${amt}`,
      tone: "pink",
    };
  }
  if (linesCleared === 2) {
    return {
      totalGain,
      nextB2B: isDifficult,
      b2bApplied,
      label: `Dupla · +${amt}`,
      tone: "tq",
    };
  }
  if (combo >= 2) {
    return {
      totalGain,
      nextB2B: isDifficult,
      b2bApplied,
      label: `Combo ×${combo} · +${amt}`,
      tone: "gold",
    };
  }
  return {
    totalGain,
    nextB2B: isDifficult,
    b2bApplied,
    label: `+${amt}`,
    tone: "tq",
  };
}

export function getHighestOccupiedRow(
  grid: Array<Array<GridCell | null>>
): number {
  for (let y = 0; y < TETRIS_ROWS; y++) {
    if (grid[y].some((cell) => cell !== null)) return y;
  }
  return TETRIS_ROWS;
}
