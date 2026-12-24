import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Modal,
  PanResponder,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import {
  ActivePiece,
  collides,
  computeClearReward,
  createEmptyGrid,
  createShuffledBag,
  detectTSpin,
  formatTetrisFt,
  getGhostY,
  getGravityIntervalSec,
  getHighestOccupiedRow,
  GridCell,
  makePiece,
  pieceHasGoldCell,
  QueueItem,
  TETRIS_BEST_KEY,
  TETRIS_COLS,
  TETRIS_PIECES,
  TETRIS_ROWS,
  TetrominoType,
  tryRotateWithKicks,
} from "../services/tetrisEngine";
import { KUPONGO_THEME } from "../theme/gta6Theme";
import { AppIcon } from "./AppIcon";
import { PressableScale } from "./AppleUI";

const CLEAR_ANIM_SEC = 0.145;
const DAS_DELAY_SEC = 0.12;
const ARR_RATE_SEC = 0.035;
const SOFT_RATE_SEC = 0.038;
const LOCK_DELAY_SEC = 0.5;
const PENTATONIC = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];

interface BeamTrail {
  id: number;
  xCol: number;
  wCols: number;
  y1Row: number;
  y2Row: number;
  color: string;
  life: number;
  maxLife: number;
}

interface SparkParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  life: number;
  maxLife: number;
}

interface FloatingPopup {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

interface LockFlash {
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface ToastState {
  text: string;
  tone: "tq" | "gold" | "pink";
  expiresAt: number;
}

interface EngineState {
  phase: "start" | "playing" | "paused" | "over";
  grid: Array<Array<GridCell | null>>;
  rowOffsets: number[];
  bag: TetrominoType[];
  queue: QueueItem[];
  active: ActivePiece | null;
  // Continuous 60fps visual coordinates (for silky Canvas2D on Web)
  visX: number;
  visY: number;
  rotAnim: number;
  scalePop: number;
  holdType: TetrominoType | null;
  holdGold: boolean;
  holdUsed: boolean;
  piecesQueued: number;
  score: number;
  lines: number;
  level: number;
  combo: number;
  b2b: boolean;
  goldCoupons: number;
  lastMoveWasRotate: boolean;
  dropTimer: number;
  lockTimer: number;
  isGrounded: boolean;
  lockMoves: number;
  clearingRows: number[];
  clearAnimTimer: number;
  clearPending: {
    fullRows: number[];
    goldCleared: number;
    tSpin: boolean;
  } | null;
  trails: BeamTrail[];
  lockFlashes: LockFlash[];
  particles: SparkParticle[];
  popups: FloatingPopup[];
  nextTrailId: number;
  toast: ToastState | null;
  isNewRecord: boolean;
  boardBounce: number;
  clock: number;
  stackVersion: number;
}

function createInitialEngine(): EngineState {
  return {
    phase: "start",
    grid: createEmptyGrid(),
    rowOffsets: Array<number>(TETRIS_ROWS).fill(0),
    bag: [],
    queue: [],
    active: null,
    visX: 0,
    visY: 0,
    rotAnim: 0,
    scalePop: 1,
    holdType: null,
    holdGold: false,
    holdUsed: false,
    piecesQueued: 0,
    score: 0,
    lines: 0,
    level: 1,
    combo: 0,
    b2b: false,
    goldCoupons: 0,
    lastMoveWasRotate: false,
    dropTimer: 0,
    lockTimer: 0,
    isGrounded: false,
    lockMoves: 0,
    clearingRows: [],
    clearAnimTimer: 0,
    clearPending: null,
    trails: [],
    lockFlashes: [],
    particles: [],
    popups: [],
    nextTrailId: 1,
    toast: null,
    isNewRecord: false,
    boardBounce: 0,
    clock: 0,
    stackVersion: 0,
  };
}

interface KupongoTetrisModalProps {
  visible: boolean;
  onClose: () => void;
  onBestScoreChange?: (score: number) => void;
}

function getNeighborFlags(matrix: number[][], r: number, c: number) {
  return {
    top: r > 0 && Boolean(matrix[r - 1][c]),
    bottom: r + 1 < matrix.length && Boolean(matrix[r + 1][c]),
    left: c > 0 && Boolean(matrix[r][c - 1]),
    right: c + 1 < matrix[r].length && Boolean(matrix[r][c + 1]),
  };
}

const MiniPiecePreview: React.FC<{
  type: TetrominoType | null;
  gold?: boolean;
  dimmed?: boolean;
  boxW: number;
  boxH: number;
}> = React.memo(({ type, gold = false, dimmed = false, boxW, boxH }) => {
  if (!type) {
    return (
      <View style={[styles.miniEmpty, { width: boxW, height: boxH }]}>
        <Text style={styles.miniEmptyText}>Üres</Text>
      </View>
    );
  }
  const def = TETRIS_PIECES[type];
  const matrix = gold ? makePiece(type, true).matrix : def.matrix;
  let minR = 99;
  let maxR = -1;
  let minC = 99;
  let maxC = -1;
  for (let r = 0; r < matrix.length; r++) {
    for (let c = 0; c < matrix[r].length; c++) {
      if (matrix[r][c]) {
        if (r < minR) minR = r;
        if (r > maxR) maxR = r;
        if (c < minC) minC = c;
        if (c > maxC) maxC = c;
      }
    }
  }
  const pw = maxC - minC + 1;
  const ph = maxR - minR + 1;
  const cell = Math.min(13, Math.floor(Math.min((boxW - 4) / pw, (boxH - 4) / ph)));
  const startX = (boxW - pw * cell) / 2;
  const startY = (boxH - ph * cell) / 2;
  const rad = Math.max(2, Math.round(cell * 0.25));
  const cells: React.ReactNode[] = [];
  for (let r = minR; r <= maxR; r++) {
    for (let c = minC; c <= maxC; c++) {
      const v = matrix[r][c];
      if (!v) continue;
      const isGoldCell = v === 2;
      const nb = getNeighborFlags(matrix, r, c);
      cells.push(
        <View
          key={`${r}-${c}`}
          style={{
            position: "absolute",
            left: startX + (c - minC) * cell + 0.5,
            top: startY + (r - minR) * cell + 0.5,
            width: cell - 1,
            height: cell - 1,
            borderTopLeftRadius: nb.top || nb.left ? 1.5 : rad,
            borderTopRightRadius: nb.top || nb.right ? 1.5 : rad,
            borderBottomRightRadius: nb.bottom || nb.right ? 1.5 : rad,
            borderBottomLeftRadius: nb.bottom || nb.left ? 1.5 : rad,
            backgroundColor: isGoldCell ? "#E0B866" : def.color,
            borderWidth: 0.8,
            borderColor: isGoldCell
              ? "rgba(255, 244, 204, 0.92)"
              : "rgba(255, 255, 255, 0.22)",
            opacity: dimmed ? 0.34 : 1,
          }}
        />
      );
    }
  }
  return <View style={{ width: boxW, height: boxH, position: "relative" }}>{cells}</View>;
});

// Memoized Native Dot-Grid (renders once per screen size)
const NativeDotGrid: React.FC<{ cell: number; boardW: number; boardH: number }> =
  React.memo(({ cell, boardW, boardH }) => {
    const dots = useMemo(() => {
      const list: React.ReactNode[] = [];
      for (let x = 1; x < TETRIS_COLS; x++) {
        for (let y = 1; y < TETRIS_ROWS; y++) {
          list.push(
            <View
              key={`${x}-${y}`}
              style={{
                position: "absolute",
                left: x * cell - 0.75,
                top: y * cell - 0.75,
                width: 1.5,
                height: 1.5,
                borderRadius: 1,
                backgroundColor: "rgba(255, 255, 255, 0.08)",
              }}
            />
          );
        }
      }
      return list;
    }, [cell]);
    return (
      <View
        pointerEvents="none"
        style={{ position: "absolute", left: 0, top: 0, width: boardW, height: boardH }}
      >
        {dots}
      </View>
    );
  });

// Memoized Native Placed Stack (ONLY re-renders when a piece locks!)
const NativePlacedStack: React.FC<{
  grid: Array<Array<GridCell | null>>;
  clearingRows: number[];
  cell: number;
  version: number;
}> = React.memo(
  ({ grid, clearingRows, cell }) => {
    const rad = Math.max(3, Math.round(cell * 0.25));
    return (
      <>
        {grid.map((row, y) =>
          row.map((cellObj, x) => {
            if (!cellObj) return null;
            const isClearing = clearingRows.includes(y);
            return (
              <LinearGradient
                key={`g-${y}-${x}`}
                colors={[cellObj.hi, cellObj.color, cellObj.lo]}
                locations={[0, 0.28, 1]}
                start={{ x: 0.1, y: 0 }}
                end={{ x: 0.4, y: 1 }}
                style={[
                  styles.blockCell,
                  {
                    left: x * cell + 0.8,
                    top: y * cell + 0.8,
                    width: cell - 1.6,
                    height: cell - 1.6,
                    borderRadius: rad,
                    borderColor: cellObj.gold
                      ? "rgba(255, 245, 208, 0.92)"
                      : "rgba(255, 255, 255, 0.16)",
                    borderWidth: cellObj.gold ? 1.4 : 0.9,
                    opacity: isClearing ? 0.82 : 1,
                  },
                ]}
              >
                <View style={styles.blockSpecular} />
                {cellObj.gold ? (
                  <Text
                    style={[
                      styles.goldSymbol,
                      { fontSize: Math.max(11, Math.round(cell * 0.5)) },
                    ]}
                  >
                    %
                  </Text>
                ) : null}
              </LinearGradient>
            );
          })
        )}
      </>
    );
  },
  (prev, next) =>
    prev.version === next.version &&
    prev.cell === next.cell &&
    prev.clearingRows.length === next.clearingRows.length
);

// Canvas2D helper for buttery 60fps Web rendering
function drawCanvasTile(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  hi: string,
  lo: string,
  isGold: boolean,
  alpha: number,
  shimmer: number,
  nb: { top: boolean; bottom: boolean; left: boolean; right: boolean } | null
) {
  const pad = nb ? 0.55 : 1.0;
  const rx = x + pad;
  const ry = y + pad;
  const s = size - pad * 2;
  const rad = Math.max(3, Math.round(size * 0.25));
  const rTL = nb && (nb.top || nb.left) ? 2 : rad;
  const rTR = nb && (nb.top || nb.right) ? 2 : rad;
  const rBR = nb && (nb.bottom || nb.right) ? 2 : rad;
  const rBL = nb && (nb.bottom || nb.left) ? 2 : rad;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(rx, ry, s, s, [rTL, rTR, rBR, rBL]);
  } else {
    ctx.rect(rx, ry, s, s);
  }
  const grad = ctx.createLinearGradient(rx, ry, rx + s * 0.35, ry + s);
  grad.addColorStop(0, hi);
  grad.addColorStop(0.28, color);
  grad.addColorStop(1, lo);
  ctx.fillStyle = grad;
  ctx.fill();

  if (size >= 14) {
    ctx.fillStyle = "rgba(255,255,255,0.22)";
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(rx + 2, ry + 1.5, s - 4, Math.max(2, s * 0.16), 2);
    } else {
      ctx.rect(rx + 2, ry + 1.5, s - 4, Math.max(2, s * 0.16));
    }
    ctx.fill();
  }

  if (shimmer > 0) {
    ctx.fillStyle = `rgba(255,255,255,${(shimmer * 0.24).toFixed(3)})`;
    ctx.beginPath();
    if (typeof ctx.roundRect === "function") {
      ctx.roundRect(rx, ry, s, s, [rTL, rTR, rBR, rBL]);
    } else {
      ctx.rect(rx, ry, s, s);
    }
    ctx.fill();
  }

  ctx.strokeStyle = isGold ? "rgba(255, 245, 208, 0.92)" : "rgba(255, 255, 255, 0.16)";
  ctx.lineWidth = isGold ? 1.45 : 0.9;
  ctx.beginPath();
  if (typeof ctx.roundRect === "function") {
    ctx.roundRect(rx, ry, s, s, [rTL, rTR, rBR, rBL]);
  } else {
    ctx.rect(rx, ry, s, s);
  }
  ctx.stroke();

  if (isGold && size >= 17) {
    ctx.fillStyle = "#09090F";
    ctx.font = `800 ${Math.max(11, Math.round(size * 0.52))}px -apple-system, BlinkMacSystemFont, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("%", x + size / 2, y + size / 2 + 0.5);
  }
  ctx.restore();
}

export const KupongoTetrisModal: React.FC<KupongoTetrisModalProps> = ({
  visible,
  onClose,
  onBestScoreChange,
}) => {
  const { width: winWidth, height: winHeight } = useWindowDimensions();
  const isWeb = Platform.OS === "web";
  const engineRef = useRef<EngineState>(createInitialEngine());
  const bestScoreRef = useRef(0);
  const [bestScore, setBestScore] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const soundEnabledRef = useRef(true);
  const [copiedLabel, setCopiedLabel] = useState(false);
  const [, forceHudRender] = useState(0);

  // Web Canvas ref
  const webCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Native UI-thread Animated drivers (60–120Hz silky gliding on Android/iOS!)
  const nativeXAnim = useRef(new Animated.Value(0)).current;
  const nativeYAnim = useRef(new Animated.Value(0)).current;
  const nativeRotAnim = useRef(new Animated.Value(0)).current;
  const nativeScaleAnim = useRef(new Animated.Value(1)).current;
  const nativeBounceAnim = useRef(new Animated.Value(0)).current;

  const inputRef = useRef({
    left: false,
    right: false,
    down: false,
    horizDir: 0 as -1 | 0 | 1,
    dasTimer: 0,
    arrTimer: 0,
    softTimer: 0,
  });

  const audioCtxRef = useRef<AudioContext | null>(null);

  const renderHud = useCallback(() => {
    forceHudRender((v) => (v + 1) % 1000000);
  }, []);

  useEffect(() => {
    soundEnabledRef.current = soundEnabled;
  }, [soundEnabled]);

  useEffect(() => {
    if (!visible) return;
    AsyncStorage.getItem(TETRIS_BEST_KEY)
      .then((raw) => {
        const parsed = Number(raw || 0) || 0;
        bestScoreRef.current = parsed;
        setBestScore(parsed);
      })
      .catch(() => {});
  }, [visible]);

  const layoutMetrics = useMemo(() => {
    const shellW = Math.min(430, winWidth);
    const sideRailW = 86;
    const availW = Math.max(170, shellW - 24 - sideRailW - 10 - 4);
    const availH = Math.max(300, winHeight - 196);
    const cell = Math.max(
      15,
      Math.min(28, Math.floor(Math.min(availW / TETRIS_COLS, availH / TETRIS_ROWS)))
    );
    return {
      shellW,
      cell,
      boardW: cell * TETRIS_COLS,
      boardH: cell * TETRIS_ROWS,
      sideRailW,
    };
  }, [winWidth, winHeight]);

  const cellSizeRef = useRef(layoutMetrics.cell);
  cellSizeRef.current = layoutMetrics.cell;

  // Sync High-DPI Web Canvas size
  useEffect(() => {
    if (!isWeb || !visible) return;
    const canvas = webCanvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(typeof window !== "undefined" ? window.devicePixelRatio || 1 : 1, 2);
    canvas.width = Math.round(layoutMetrics.boardW * dpr);
    canvas.height = Math.round(layoutMetrics.boardH * dpr);
    canvas.style.width = `${layoutMetrics.boardW}px`;
    canvas.style.height = `${layoutMetrics.boardH}px`;
    const ctx = canvas.getContext("2d");
    if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }, [isWeb, visible, layoutMetrics.boardW, layoutMetrics.boardH]);

  // Native smooth animation helpers (no-op on Web where Canvas2D runs native 60fps lerp)
  const animateNativeSnap = useCallback(
    (piece: ActivePiece, pop = false) => {
      if (isWeb) return;
      const cs = cellSizeRef.current;
      nativeXAnim.setValue(piece.x * cs);
      nativeYAnim.setValue(piece.y * cs);
      nativeRotAnim.setValue(0);
      if (pop) {
        nativeScaleAnim.setValue(0.92);
        Animated.timing(nativeScaleAnim, {
          toValue: 1,
          duration: 110,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }).start();
      } else {
        nativeScaleAnim.setValue(1);
      }
    },
    [isWeb, nativeRotAnim, nativeScaleAnim, nativeXAnim, nativeYAnim]
  );

  const animateNativeMoveX = useCallback(
    (xCol: number) => {
      if (isWeb) return;
      Animated.timing(nativeXAnim, {
        toValue: xCol * cellSizeRef.current,
        duration: 52,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }).start();
    },
    [isWeb, nativeXAnim]
  );

  const animateNativeMoveY = useCallback(
    (yRow: number, durationMs: number) => {
      if (isWeb) return;
      Animated.timing(nativeYAnim, {
        toValue: yRow * cellSizeRef.current,
        duration: durationMs,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }).start();
    },
    [isWeb, nativeYAnim]
  );

  const animateNativeRotate = useCallback(
    (dir: 1 | -1) => {
      if (isWeb) return;
      nativeRotAnim.setValue(dir > 0 ? -0.7 : 0.7);
      nativeScaleAnim.setValue(1.05);
      Animated.parallel([
        Animated.timing(nativeRotAnim, {
          toValue: 0,
          duration: 85,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(nativeScaleAnim, {
          toValue: 1,
          duration: 100,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
      ]).start();
    },
    [isWeb, nativeRotAnim, nativeScaleAnim]
  );

  const animateNativeBounce = useCallback(() => {
    if (isWeb) return;
    nativeBounceAnim.setValue(0);
    Animated.sequence([
      Animated.timing(nativeBounceAnim, {
        toValue: 3.5,
        duration: 45,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
      Animated.timing(nativeBounceAnim, {
        toValue: 0,
        duration: 120,
        easing: Easing.out(Easing.cubic),
        useNativeDriver: true,
      }),
    ]).start();
  }, [isWeb, nativeBounceAnim]);

  const playWebTone = useCallback(
    (
      freq: number,
      dur: number,
      type: OscillatorType = "sine",
      vol = 0.05,
      delay = 0,
      freqEnd?: number
    ) => {
      if (!isWeb || !soundEnabledRef.current || typeof window === "undefined") return;
      try {
        const AudioCtor =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext?: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtor) return;
        if (!audioCtxRef.current) audioCtxRef.current = new AudioCtor();
        const ctx = audioCtxRef.current;
        if (ctx.state === "suspended") ctx.resume().catch(() => {});
        const t = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, t);
        if (freqEnd !== undefined) {
          osc.frequency.exponentialRampToValueAtTime(Math.max(30, freqEnd), t + dur);
        }
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(vol, t + 0.007);
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + dur + 0.02);
      } catch {
        // ignore audio errors
      }
    },
    [isWeb]
  );

  const feedback = useMemo(
    () => ({
      move: () => {
        playWebTone(360, 0.024, "sine", 0.022, 0, 310);
        if (!isWeb && soundEnabledRef.current) {
          Haptics.selectionAsync().catch(() => {});
        }
      },
      rotate: () => {
        playWebTone(500, 0.052, "sine", 0.036, 0, 640);
        if (!isWeb && soundEnabledRef.current) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
      },
      hold: () => {
        playWebTone(392, 0.055, "sine", 0.038, 0);
        playWebTone(523.25, 0.08, "sine", 0.04, 0.034);
        if (!isWeb && soundEnabledRef.current) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
        }
      },
      drop: () => {
        playWebTone(138, 0.1, "triangle", 0.085, 0, 52);
        playWebTone(460, 0.032, "sine", 0.028, 0, 260);
        if (!isWeb && soundEnabledRef.current) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => {});
        }
      },
      lock: () => {
        playWebTone(185, 0.04, "sine", 0.03, 0, 140);
      },
      clear: (linesCount: number, comboIdx: number, hasGold: boolean, tSpin: boolean) => {
        const root =
          PENTATONIC[Math.min(PENTATONIC.length - 1, Math.max(0, comboIdx - 1))];
        const ratios =
          linesCount >= 4
            ? [1, 1.25, 1.5, 2]
            : tSpin
              ? [1, 1.2, 1.5, 1.8]
              : linesCount === 3
                ? [1, 1.25, 1.5]
                : linesCount === 2
                  ? [1, 1.25]
                  : [1, 1.5];
        ratios.forEach((r, idx) =>
          playWebTone(root * r, 0.18, "triangle", 0.066, idx * 0.042)
        );
        if (hasGold) {
          playWebTone(1174.66, 0.22, "sine", 0.07, 0.13);
          playWebTone(1567.98, 0.26, "sine", 0.055, 0.19);
        }
        if (!isWeb && soundEnabledRef.current) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(
            () => {}
          );
        }
      },
      over: () => {
        playWebTone(280, 0.16, "triangle", 0.06, 0, 245);
        playWebTone(220, 0.18, "triangle", 0.06, 0.11, 190);
        playWebTone(165, 0.3, "sine", 0.065, 0.22, 128);
        if (!isWeb && soundEnabledRef.current) {
          Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning).catch(
            () => {}
          );
        }
      },
    }),
    [isWeb, playWebTone]
  );

  const resetInputs = useCallback(() => {
    inputRef.current.left = false;
    inputRef.current.right = false;
    inputRef.current.down = false;
    inputRef.current.horizDir = 0;
    inputRef.current.dasTimer = 0;
    inputRef.current.arrTimer = 0;
    inputRef.current.softTimer = 0;
  }, []);

  const pullQueueItem = useCallback((st: EngineState): QueueItem => {
    if (st.bag.length < 4) st.bag.push(...createShuffledBag());
    const type = st.bag.shift() ?? "T";
    st.piecesQueued += 1;
    return { type, gold: st.piecesQueued % 6 === 0 };
  }, []);

  const addWebPopup = useCallback((st: EngineState, gridX: number, gridY: number, text: string, color: string) => {
    const cs = cellSizeRef.current;
    st.popups.push({
      x: Math.max(52, Math.min(TETRIS_COLS * cs - 52, gridX * cs)),
      y: Math.max(28, gridY * cs),
      text,
      color,
      life: 0.95,
      maxLife: 0.95,
    });
  }, []);

  const spawnRowSparks = useCallback((st: EngineState, rowY: number, color: string, density = 2) => {
    if (!isWeb) return;
    const cs = cellSizeRef.current;
    for (let c = 0; c < TETRIS_COLS; c++) {
      for (let k = 0; k < density; k++) {
        st.particles.push({
          x: (c + 0.5) * cs,
          y: (rowY + 0.5) * cs,
          vx: (Math.random() - 0.5) * 170,
          vy: -38 - Math.random() * 115,
          r: 1.8 + Math.random() * 2.4,
          color,
          life: 0.45 + Math.random() * 0.22,
          maxLife: 0.67,
        });
      }
    }
  }, [isWeb]);

  const spawnLandingSparks = useCallback((st: EngineState, piece: ActivePiece, color: string) => {
    if (!isWeb) return;
    const cs = cellSizeRef.current;
    for (let r = 0; r < piece.matrix.length; r++) {
      for (let c = 0; c < piece.matrix[r].length; c++) {
        if (!piece.matrix[r][c]) continue;
        if (r + 1 < piece.matrix.length && piece.matrix[r + 1][c]) continue;
        const px = (piece.x + c + 0.5) * cs;
        const py = (piece.y + r + 1) * cs;
        for (let k = 0; k < 2; k++) {
          st.particles.push({
            x: px + (Math.random() - 0.5) * cs * 0.6,
            y: py,
            vx: (Math.random() - 0.5) * 80,
            vy: -20 - Math.random() * 50,
            r: 1.4 + Math.random() * 1.7,
            color,
            life: 0.24 + Math.random() * 0.14,
            maxLife: 0.38,
          });
        }
      }
    }
  }, [isWeb]);

  const triggerGameOver = useCallback(
    (st: EngineState) => {
      st.phase = "over";
      st.active = null;
      resetInputs();
      feedback.over();
      const isNew = st.score > bestScoreRef.current && st.score > 0;
      st.isNewRecord = isNew;
      if (isNew) {
        bestScoreRef.current = st.score;
        setBestScore(st.score);
        AsyncStorage.setItem(TETRIS_BEST_KEY, String(Math.round(st.score))).catch(
          () => {}
        );
        onBestScoreChange?.(st.score);
      }
      setCopiedLabel(false);
      renderHud();
    },
    [feedback, onBestScoreChange, renderHud, resetInputs]
  );

  const spawnNextPiece = useCallback(
    (st: EngineState) => {
      while (st.queue.length < 4) st.queue.push(pullQueueItem(st));
      const next = st.queue.shift() ?? pullQueueItem(st);
      st.queue.push(pullQueueItem(st));
      const piece = makePiece(next.type, next.gold);
      st.active = piece;
      st.holdUsed = false;
      st.lastMoveWasRotate = false;
      st.dropTimer = 0;
      st.lockTimer = 0;
      st.isGrounded = false;
      st.lockMoves = 0;
      st.visX = piece.x;
      st.visY = piece.y;
      st.rotAnim = 0;
      st.scalePop = 0.92;

      if (collides(st.grid, piece, 0, 0)) {
        if (!collides(st.grid, piece, 0, -1)) {
          piece.y -= 1;
          st.visY = piece.y;
        } else {
          triggerGameOver(st);
          return;
        }
      }
      animateNativeSnap(piece, true);
      renderHud();
    },
    [animateNativeSnap, pullQueueItem, renderHud, triggerGameOver]
  );

  const finishLineClear = useCallback(
    (st: EngineState) => {
      const pending = st.clearPending;
      st.clearingRows = [];
      st.clearPending = null;
      if (!pending) return;

      const { fullRows, goldCleared, tSpin } = pending;
      const remSet = new Set(fullRows);
      const nextGrid: Array<Array<GridCell | null>> = [];
      const nextOffsets: number[] = [];
      for (let y = 0; y < TETRIS_ROWS; y++) {
        if (remSet.has(y)) continue;
        let clearedBelow = 0;
        for (const cr of fullRows) if (cr > y) clearedBelow++;
        nextGrid.push(st.grid[y]);
        nextOffsets.push(-clearedBelow);
      }
      while (nextGrid.length < TETRIS_ROWS) {
        nextGrid.unshift(Array<GridCell | null>(TETRIS_COLS).fill(null));
        nextOffsets.unshift(0);
      }
      st.grid = nextGrid;
      st.rowOffsets = nextOffsets;
      st.stackVersion += 1;

      const isPerfectClear = st.grid.every((row) => row.every((c) => c === null));
      st.combo += 1;
      st.lines += fullRows.length;
      st.level = Math.floor(st.lines / 10) + 1;
      st.goldCoupons += goldCleared;

      const reward = computeClearReward({
        linesCleared: fullRows.length,
        level: st.level,
        combo: st.combo,
        goldCleared,
        tSpin,
        wasB2B: st.b2b,
        isPerfectClear,
      });

      st.b2b = reward.nextB2B;
      st.score += reward.totalGain;
      st.toast = {
        text: reward.label,
        tone: reward.tone,
        expiresAt: Date.now() + 1250,
      };
      const topY = Math.min(...fullRows);
      addWebPopup(
        st,
        5,
        Math.max(3, topY),
        reward.label.replace(" · ", " "),
        reward.tone === "gold" ? "#E0B866" : reward.tone === "pink" ? "#F89AC0" : "#36D5BE"
      );
      spawnNextPiece(st);
    },
    [addWebPopup, spawnNextPiece]
  );

  const lockActivePiece = useCallback(
    (st: EngineState) => {
      const p = st.active;
      if (!p) return;
      const def = TETRIS_PIECES[p.type];
      const tSpin = detectTSpin(st.grid, p, st.lastMoveWasRotate);

      for (let r = 0; r < p.matrix.length; r++) {
        for (let c = 0; c < p.matrix[r].length; c++) {
          const val = p.matrix[r][c];
          if (!val) continue;
          const gy = p.y + r;
          const gx = p.x + c;
          if (gy < 0) {
            triggerGameOver(st);
            return;
          }
          st.grid[gy][gx] = {
            color: val === 2 ? "#E0B866" : def.color,
            hi: val === 2 ? "#FAE4AC" : def.hi,
            lo: val === 2 ? "#9C7A32" : def.lo,
            gold: val === 2,
          };
          if (isWeb) {
            st.lockFlashes.push({ x: gx, y: gy, life: 0.16, maxLife: 0.16 });
          }
        }
      }
      st.stackVersion += 1;

      const fullRows: number[] = [];
      let goldCleared = 0;
      for (let y = TETRIS_ROWS - 1; y >= 0; y--) {
        if (st.grid[y].every((cell) => cell !== null)) {
          fullRows.push(y);
          for (const cell of st.grid[y]) if (cell?.gold) goldCleared += 1;
        }
      }

      if (fullRows.length > 0) {
        st.active = null;
        st.clearingRows = fullRows;
        st.clearAnimTimer = CLEAR_ANIM_SEC;
        st.clearPending = { fullRows, goldCleared, tSpin };
        const burstColor =
          fullRows.length >= 4
            ? "#36D5BE"
            : goldCleared > 0
              ? "#E0B866"
              : tSpin
                ? "#DC4E87"
                : "#F5F5F9";
        for (const rowY of fullRows) spawnRowSparks(st, rowY, burstColor, fullRows.length >= 4 ? 3 : 2);
        feedback.clear(fullRows.length, st.combo + 1, goldCleared > 0, tSpin);
        renderHud();
      } else {
        st.combo = 0;
        if (tSpin) {
          st.score += 400 * st.level;
          st.toast = {
            text: `T-SPIN! · +${formatTetrisFt(400 * st.level)}`,
            tone: "pink",
            expiresAt: Date.now() + 1100,
          };
          addWebPopup(st, p.x + 1.5, Math.max(2, p.y), "T-SPIN!", "#F89AC0");
        }
        feedback.lock();
        spawnNextPiece(st);
      }
    },
    [addWebPopup, feedback, isWeb, renderHud, spawnNextPiece, spawnRowSparks, triggerGameOver]
  );

  const movePiece = useCallback(
    (dx: number, dy: number, fromUser = false): boolean => {
      const st = engineRef.current;
      if (st.phase !== "playing" || !st.active || st.clearingRows.length > 0) return false;
      if (!collides(st.grid, st.active, dx, dy)) {
        st.active.x += dx;
        st.active.y += dy;
        if (dx !== 0 || dy !== 0) st.lastMoveWasRotate = false;
        if (dx !== 0) {
          animateNativeMoveX(st.active.x);
          if (fromUser) {
            feedback.move();
            if (st.isGrounded && st.lockMoves < 14) {
              st.lockTimer = 0;
              st.lockMoves += 1;
            }
          }
        }
        if (dy > 0) {
          animateNativeMoveY(st.active.y, fromUser ? 42 : 95);
          if (fromUser) {
            st.score += 10;
            st.dropTimer = 0;
          }
        }
        if (!isWeb || (dy > 0 && fromUser)) {
          renderHud();
        }
        return true;
      }
      return false;
    },
    [animateNativeMoveX, animateNativeMoveY, feedback, isWeb, renderHud]
  );

  const rotatePiece = useCallback(
    (dir: 1 | -1 = 1) => {
      const st = engineRef.current;
      if (st.phase !== "playing" || !st.active || st.clearingRows.length > 0) return;
      if (st.active.type === "O") {
        st.scalePop = 1.05;
        feedback.rotate();
        return;
      }
      const rotated = tryRotateWithKicks(st.grid, st.active, dir);
      if (!rotated) return;
      st.active = rotated;
      st.lastMoveWasRotate = true;
      st.rotAnim = (dir > 0 ? -Math.PI / 2 : Math.PI / 2) * 0.72;
      st.scalePop = 1.05;
      animateNativeMoveX(rotated.x);
      animateNativeMoveY(rotated.y, 45);
      animateNativeRotate(dir);
      feedback.rotate();
      if (st.isGrounded && st.lockMoves < 14) {
        st.lockTimer = 0;
        st.lockMoves += 1;
      }
      if (!isWeb) renderHud();
    },
    [animateNativeMoveX, animateNativeMoveY, animateNativeRotate, feedback, isWeb, renderHud]
  );

  const hardDrop = useCallback(() => {
    const st = engineRef.current;
    if (st.phase !== "playing" || !st.active || st.clearingRows.length > 0) return;
    const p = st.active;
    const startY = isWeb ? st.visY : p.y;
    const gy = getGhostY(st.grid, p);
    const dist = Math.max(0, gy - p.y);
    const def = TETRIS_PIECES[p.type];

    if (dist >= 1) {
      let minC = 99;
      let maxC = -1;
      let minR = 99;
      for (let r = 0; r < p.matrix.length; r++) {
        for (let c = 0; c < p.matrix[r].length; c++) {
          if (p.matrix[r][c]) {
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
            if (r < minR) minR = r;
          }
        }
      }
      if (maxC >= minC) {
        st.trails.push({
          id: st.nextTrailId++,
          xCol: p.x + minC,
          wCols: maxC - minC + 1,
          y1Row: Math.max(0, startY + minR),
          y2Row: gy + minR + 1,
          color: def.color,
          life: 0.185,
          maxLife: 0.185,
        });
      }
    }

    p.y = gy;
    st.visX = p.x;
    st.visY = gy;
    st.boardBounce = 1;
    animateNativeBounce();
    if (dist > 0) st.lastMoveWasRotate = false;
    st.score += dist * 25;
    spawnLandingSparks(st, p, def.hi);
    feedback.drop();
    lockActivePiece(st);
  }, [animateNativeBounce, feedback, isWeb, lockActivePiece, spawnLandingSparks]);

  const holdPiece = useCallback(() => {
    const st = engineRef.current;
    if (
      st.phase !== "playing" ||
      !st.active ||
      st.holdUsed ||
      st.clearingRows.length > 0
    ) {
      return;
    }
    const currentType = st.active.type;
    const currentGold = pieceHasGoldCell(st.active);
    if (!st.holdType) {
      st.holdType = currentType;
      st.holdGold = currentGold;
      spawnNextPiece(st);
    } else {
      const swapType = st.holdType;
      const swapGold = st.holdGold;
      st.holdType = currentType;
      st.holdGold = currentGold;
      st.active = makePiece(swapType, swapGold);
      st.lastMoveWasRotate = false;
      st.dropTimer = 0;
      st.lockTimer = 0;
      st.isGrounded = false;
      st.lockMoves = 0;
      if (collides(st.grid, st.active, 0, 0) && !collides(st.grid, st.active, 0, -1)) {
        st.active.y -= 1;
      }
      st.visX = st.active.x;
      st.visY = st.active.y;
      st.rotAnim = 0;
      st.scalePop = 0.92;
      animateNativeSnap(st.active, true);
    }
    st.holdUsed = true;
    feedback.hold();
    renderHud();
  }, [animateNativeSnap, feedback, renderHud, spawnNextPiece]);

  const startGame = useCallback(() => {
    resetInputs();
    const st = createInitialEngine();
    st.phase = "playing";
    st.bag = createShuffledBag();
    engineRef.current = st;
    spawnNextPiece(st);
    playWebTone(440, 0.08, "sine", 0.048, 0);
    playWebTone(659.25, 0.12, "sine", 0.048, 0.055);
  }, [playWebTone, resetInputs, spawnNextPiece]);

  const togglePause = useCallback(() => {
    const st = engineRef.current;
    if (st.phase === "playing") {
      st.phase = "paused";
      resetInputs();
      renderHud();
    } else if (st.phase === "paused") {
      st.phase = "playing";
      renderHud();
    }
  }, [renderHud, resetInputs]);

  const setDirInput = useCallback(
    (dir: -1 | 1, pressed: boolean) => {
      const inp = inputRef.current;
      if (dir === -1) inp.left = pressed;
      if (dir === 1) inp.right = pressed;
      if (pressed) {
        inp.horizDir = dir;
        inp.dasTimer = 0;
        inp.arrTimer = 0;
        movePiece(dir, 0, true);
      } else if (inp.horizDir === dir) {
        inp.horizDir = inp.left ? -1 : inp.right ? 1 : 0;
        inp.dasTimer = 0;
        inp.arrTimer = 0;
      }
    },
    [movePiece]
  );

  const setDownInput = useCallback(
    (pressed: boolean) => {
      const inp = inputRef.current;
      inp.down = pressed;
      if (pressed) {
        inp.softTimer = 0;
        movePiece(0, 1, true);
      }
    },
    [movePiece]
  );

  useEffect(() => {
    if (!visible) {
      resetInputs();
      if (engineRef.current.phase === "playing") {
        engineRef.current.phase = "paused";
      }
    }
  }, [visible, resetInputs]);

  // === High-FPS Canvas2D Drawer (Web) ===
  const drawWebCanvas = useCallback((st: EngineState) => {
    const canvas = webCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const cs = cellSizeRef.current;
    const bw = cs * TETRIS_COLS;
    const bh = cs * TETRIS_ROWS;

    ctx.clearRect(0, 0, bw, bh);
    ctx.save();

    if (st.boardBounce > 0) {
      ctx.translate(0, Math.sin(st.boardBounce * Math.PI) * 2.8);
    }

    // Soft ambient tint matching active piece
    if (st.active) {
      const def = TETRIS_PIECES[st.active.type];
      const amb = ctx.createRadialGradient(bw * 0.5, bh * 0.25, 10, bw * 0.5, bh * 0.35, bh * 0.65);
      amb.addColorStop(0, `${def.color}16`);
      amb.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = amb;
      ctx.fillRect(0, 0, bw, bh);
    }

    // Recessed dot-grid
    ctx.fillStyle = "rgba(255, 255, 255, 0.07)";
    for (let x = 1; x < TETRIS_COLS; x++) {
      for (let y = 1; y < TETRIS_ROWS; y++) {
        ctx.fillRect(x * cs - 0.5, y * cs - 0.5, 1.2, 1.2);
      }
    }

    // Aiming vertical spotlight column connecting active piece -> Ghost
    if (st.active) {
      const p = st.active;
      const def = TETRIS_PIECES[p.type];
      const gy = getGhostY(st.grid, p);
      let minC = 99;
      let maxC = -1;
      let minR = 99;
      let maxR = -1;
      for (let r = 0; r < p.matrix.length; r++) {
        for (let c = 0; c < p.matrix[r].length; c++) {
          if (p.matrix[r][c]) {
            if (c < minC) minC = c;
            if (c > maxC) maxC = c;
            if (r < minR) minR = r;
            if (r > maxR) maxR = r;
          }
        }
      }
      if (maxC >= minC && gy > p.y) {
        const colX = (st.visX + minC) * cs;
        const colW = (maxC - minC + 1) * cs;
        const colY1 = (st.visY + minR) * cs;
        const colY2 = (gy + maxR + 1) * cs;
        const colGrad = ctx.createLinearGradient(0, colY1, 0, colY2);
        colGrad.addColorStop(0, "rgba(255,255,255,0)");
        colGrad.addColorStop(0.65, `${def.color}0E`);
        colGrad.addColorStop(1, `${def.color}1C`);
        ctx.fillStyle = colGrad;
        ctx.fillRect(colX, colY1, colW, Math.max(0, colY2 - colY1));
      }
    }

    // Hard Drop luminous comet trails
    for (const tr of st.trails) {
      const ratio = Math.max(0, tr.life / tr.maxLife);
      const grad = ctx.createLinearGradient(0, tr.y1Row * cs, 0, tr.y2Row * cs);
      grad.addColorStop(0, "rgba(255,255,255,0)");
      grad.addColorStop(1, tr.color);
      ctx.save();
      ctx.globalAlpha = ratio * 0.28;
      ctx.fillStyle = grad;
      ctx.fillRect(tr.xCol * cs + 2, tr.y1Row * cs, tr.wCols * cs - 4, Math.max(0, (tr.y2Row - tr.y1Row) * cs));
      ctx.restore();
    }

    // Placed stack with smooth cascade drop offsets
    const goldPulse = (Math.sin(st.clock * 4.5) + 1) * 0.5;
    for (let y = 0; y < TETRIS_ROWS; y++) {
      const isClearing = st.clearingRows.includes(y);
      const dyPx = (st.rowOffsets[y] || 0) * cs;
      for (let x = 0; x < TETRIS_COLS; x++) {
        const cellObj = st.grid[y][x];
        if (!cellObj) continue;
        drawCanvasTile(
          ctx,
          x * cs,
          y * cs + dyPx,
          cs,
          cellObj.color,
          cellObj.hi,
          cellObj.lo,
          cellObj.gold,
          isClearing ? 0.85 : 1,
          cellObj.gold ? goldPulse * 0.45 : 0,
          null
        );
      }
    }

    // Lock-impact flashes
    for (const fl of st.lockFlashes) {
      const a = Math.max(0, fl.life / fl.maxLife) * 0.42;
      ctx.fillStyle = `rgba(255,255,255,${a.toFixed(3)})`;
      ctx.beginPath();
      if (typeof ctx.roundRect === "function") {
        ctx.roundRect(fl.x * cs + 1, fl.y * cs + 1, cs - 2, cs - 2, Math.max(3, Math.round(cs * 0.24)));
      } else {
        ctx.rect(fl.x * cs + 1, fl.y * cs + 1, cs - 2, cs - 2);
      }
      ctx.fill();
    }

    // Ghost + Smoothly gliding/spinning Active Piece
    if (st.active) {
      const p = st.active;
      const def = TETRIS_PIECES[p.type];
      const gy = getGhostY(st.grid, p);

      for (let r = 0; r < p.matrix.length; r++) {
        for (let col = 0; col < p.matrix[r].length; col++) {
          const v = p.matrix[r][col];
          if (!v) continue;
          const drawY = gy + r;
          if (drawY < 0) continue;
          const pad = 2;
          ctx.save();
          ctx.beginPath();
          if (typeof ctx.roundRect === "function") {
            ctx.roundRect((p.x + col) * cs + pad, drawY * cs + pad, cs - pad * 2, cs - pad * 2, Math.max(3, Math.round(cs * 0.24)));
          } else {
            ctx.rect((p.x + col) * cs + pad, drawY * cs + pad, cs - pad * 2, cs - pad * 2);
          }
          ctx.fillStyle = v === 2 ? "rgba(224, 184, 102, 0.12)" : "rgba(255, 255, 255, 0.055)";
          ctx.fill();
          ctx.strokeStyle = v === 2 ? "rgba(224, 184, 102, 0.78)" : `${def.color}88`;
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.restore();
        }
      }

      const lockRatio = st.isGrounded ? Math.min(1, st.lockTimer / LOCK_DELAY_SEC) : 0;
      const mLen = p.matrix.length;
      const pivotX = (st.visX + mLen / 2) * cs;
      const pivotY = (st.visY + mLen / 2) * cs;

      ctx.save();
      ctx.translate(pivotX, pivotY);
      if (Math.abs(st.rotAnim) > 0.002) ctx.rotate(st.rotAnim);
      if (Math.abs(st.scalePop - 1) > 0.002) ctx.scale(st.scalePop, st.scalePop);
      ctx.shadowColor = `${def.color}48`;
      ctx.shadowBlur = 12;

      for (let r = 0; r < mLen; r++) {
        for (let col = 0; col < p.matrix[r].length; col++) {
          const v = p.matrix[r][col];
          if (!v) continue;
          if (st.visY + r < -0.75) continue;
          const isGold = v === 2;
          drawCanvasTile(
            ctx,
            (col - mLen / 2) * cs,
            (r - mLen / 2) * cs,
            cs,
            isGold ? "#E0B866" : def.color,
            isGold ? "#FAE4AC" : def.hi,
            isGold ? "#9C7A32" : def.lo,
            isGold,
            1,
            lockRatio * 0.72 + (isGold ? goldPulse * 0.35 : 0),
            getNeighborFlags(p.matrix, r, col)
          );
        }
      }
      ctx.restore();
    }

    // Sweeping Line-Clear Wave
    if (st.clearingRows.length > 0) {
      const progress = 1 - Math.max(0, st.clearAnimTimer / CLEAR_ANIM_SEC);
      const sweepW = bw * Math.min(1, progress * 1.45);
      const sweepX = (bw - sweepW) / 2;
      const isQuad = st.clearingRows.length >= 4;
      for (const rowY of st.clearingRows) {
        ctx.save();
        const g = ctx.createLinearGradient(sweepX, 0, sweepX + sweepW, 0);
        g.addColorStop(0, "rgba(255,255,255,0)");
        g.addColorStop(0.5, isQuad ? "rgba(54, 213, 190, 0.94)" : "rgba(255, 255, 255, 0.9)");
        g.addColorStop(1, "rgba(255,255,255,0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, rowY * cs, bw, cs);
        ctx.restore();
      }
    }

    // Sparks
    for (const pt of st.particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
      ctx.fillStyle = pt.color;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Floating +Ft popups
    for (const pop of st.popups) {
      const ratio = Math.max(0, pop.life / pop.maxLife);
      ctx.save();
      ctx.globalAlpha = Math.min(1, ratio * 1.5);
      ctx.font = "800 13px -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.strokeStyle = "rgba(9, 9, 15, 0.9)";
      ctx.lineWidth = 4;
      ctx.strokeText(pop.text, pop.x, pop.y);
      ctx.fillStyle = pop.color;
      ctx.fillText(pop.text, pop.x, pop.y);
      ctx.restore();
    }

    ctx.restore();
  }, []);

  // === Main 60fps Loop ===
  useEffect(() => {
    if (!visible) return;
    let rafId = 0;
    let lastTs = Date.now();

    const step = () => {
      const now = Date.now();
      const dt = Math.min(0.05, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      const st = engineRef.current;
      st.clock += dt;
      let hudDirty = false;

      if (st.boardBounce > 0) st.boardBounce = Math.max(0, st.boardBounce - dt * 8.5);

      const rowDecay = Math.exp(-22 * dt);
      for (let y = 0; y < TETRIS_ROWS; y++) {
        if (Math.abs(st.rowOffsets[y]) > 0.004) st.rowOffsets[y] *= rowDecay;
        else st.rowOffsets[y] = 0;
      }

      if (st.toast && now >= st.toast.expiresAt) {
        st.toast = null;
        hudDirty = true;
      }

      if (st.trails.length > 0) {
        for (let i = st.trails.length - 1; i >= 0; i--) {
          st.trails[i].life -= dt;
          if (st.trails[i].life <= 0) st.trails.splice(i, 1);
        }
        if (!isWeb) hudDirty = true;
      }

      for (let i = st.lockFlashes.length - 1; i >= 0; i--) {
        st.lockFlashes[i].life -= dt;
        if (st.lockFlashes[i].life <= 0) st.lockFlashes.splice(i, 1);
      }
      for (let i = st.particles.length - 1; i >= 0; i--) {
        const pt = st.particles[i];
        pt.life -= dt;
        pt.x += pt.vx * dt;
        pt.y += pt.vy * dt;
        pt.vy += 280 * dt;
        if (pt.life <= 0) st.particles.splice(i, 1);
      }
      for (let i = st.popups.length - 1; i >= 0; i--) {
        const pop = st.popups[i];
        pop.life -= dt;
        pop.y -= 32 * dt;
        if (pop.life <= 0) st.popups.splice(i, 1);
      }

      if (st.phase === "playing") {
        if (st.clearingRows.length > 0) {
          st.clearAnimTimer -= dt;
          if (st.clearAnimTimer <= 0) {
            finishLineClear(st);
          } else if (!isWeb) {
            hudDirty = true;
          }
        } else {
          const inp = inputRef.current;
          if (inp.horizDir !== 0) {
            inp.dasTimer += dt;
            if (inp.dasTimer >= DAS_DELAY_SEC) {
              inp.arrTimer += dt;
              while (inp.arrTimer >= ARR_RATE_SEC) {
                inp.arrTimer -= ARR_RATE_SEC;
                if (!movePiece(inp.horizDir, 0, true)) break;
              }
            }
          }

          if (inp.down) {
            inp.softTimer += dt;
            while (inp.softTimer >= SOFT_RATE_SEC) {
              inp.softTimer -= SOFT_RATE_SEC;
              if (!movePiece(0, 1, true)) break;
            }
          }

          if (st.active) {
            const touchingFloor = collides(st.grid, st.active, 0, 1);
            if (touchingFloor !== st.isGrounded) {
              st.isGrounded = touchingFloor;
              if (!isWeb) hudDirty = true;
            }
            const interval = getGravityIntervalSec(st.level);
            if (touchingFloor) {
              st.dropTimer = 0;
              st.lockTimer += dt;
              if (st.lockTimer >= LOCK_DELAY_SEC) lockActivePiece(st);
            } else {
              st.lockTimer = 0;
              st.dropTimer += dt;
              if (st.dropTimer >= interval) {
                st.dropTimer -= interval;
                movePiece(0, 1, false);
              }
            }

            // Continuous liquid visual interpolation
            if (st.active) {
              const xBlend = 1 - Math.exp(-34 * dt);
              st.visX += (st.active.x - st.visX) * xBlend;
              const canGlideDown = !st.isGrounded && !collides(st.grid, st.active, 0, 1);
              const fracDown = canGlideDown ? Math.min(0.95, st.dropTimer / interval) : 0;
              const targetY = st.active.y + fracDown;
              const yBlend = 1 - Math.exp(-28 * dt);
              st.visY += (targetY - st.visY) * yBlend;
              st.rotAnim *= Math.exp(-32 * dt);
              st.scalePop += (1 - st.scalePop) * (1 - Math.exp(-26 * dt));
            }
          }
        }
      }

      if (isWeb) drawWebCanvas(st);
      if (hudDirty) renderHud();
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [visible, isWeb, drawWebCanvas, finishLineClear, lockActivePiece, movePiece, renderHud]);

  // Web keyboard support
  useEffect(() => {
    if (!visible || !isWeb || typeof window === "undefined") return;
    const onKeyDown = (ev: KeyboardEvent) => {
      const st = engineRef.current;
      if (st.phase === "start" || st.phase === "over") {
        if (ev.key === "Enter") { ev.preventDefault(); startGame(); }
        return;
      }
      if (ev.key === "p" || ev.key === "P" || ev.key === "Escape") { togglePause(); return; }
      if (st.phase !== "playing" || ev.repeat) return;
      if (ev.key === "ArrowLeft") { ev.preventDefault(); setDirInput(-1, true); }
      else if (ev.key === "ArrowRight") { ev.preventDefault(); setDirInput(1, true); }
      else if (ev.key === "ArrowDown") { ev.preventDefault(); setDownInput(true); }
      else if (ev.key === "ArrowUp" || ev.key === "x" || ev.key === "X") { ev.preventDefault(); rotatePiece(1); }
      else if (ev.key === "z" || ev.key === "Z") { ev.preventDefault(); rotatePiece(-1); }
      else if (ev.code === "Space") { ev.preventDefault(); hardDrop(); }
      else if (ev.key === "c" || ev.key === "C" || ev.key === "Shift") { ev.preventDefault(); holdPiece(); }
    };
    const onKeyUp = (ev: KeyboardEvent) => {
      if (ev.key === "ArrowLeft") setDirInput(-1, false);
      else if (ev.key === "ArrowRight") setDirInput(1, false);
      else if (ev.key === "ArrowDown") setDownInput(false);
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("keyup", onKeyUp);
    window.addEventListener("blur", resetInputs);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      window.removeEventListener("blur", resetInputs);
    };
  }, [visible, isWeb, hardDrop, holdPiece, resetInputs, rotatePiece, setDirInput, setDownInput, startGame, togglePause]);

  // Direct board touch gestures (tap=rotate, drag=move/soft, flick down=hard drop, flick up=Tárca!)
  const gestureRef = useRef({ lastDx: 0, lastDy: 0, startTime: 0, moved: false, swipedUp: false });

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => engineRef.current.phase === "playing",
        onMoveShouldSetPanResponder: () => engineRef.current.phase === "playing",
        onPanResponderGrant: () => {
          gestureRef.current = { lastDx: 0, lastDy: 0, startTime: Date.now(), moved: false, swipedUp: false };
        },
        onPanResponderMove: (_, gs) => {
          const g = gestureRef.current;
          const stepX = Math.max(16, cellSizeRef.current * 0.85);
          const stepY = Math.max(16, cellSizeRef.current * 0.82);

          if (!g.swipedUp && !g.moved && gs.dy < -44 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.45) {
            g.swipedUp = true;
            g.moved = true;
            holdPiece();
            return;
          }

          const deltaX = gs.dx - g.lastDx;
          if (Math.abs(deltaX) >= stepX) {
            const steps = Math.trunc(deltaX / stepX);
            const dir = steps > 0 ? 1 : -1;
            for (let i = 0; i < Math.abs(steps); i++) movePiece(dir, 0, true);
            g.lastDx += steps * stepX;
            g.moved = true;
          }

          const deltaY = gs.dy - g.lastDy;
          if (deltaY >= stepY) {
            const steps = Math.trunc(deltaY / stepY);
            for (let i = 0; i < steps; i++) movePiece(0, 1, true);
            g.lastDy += steps * stepY;
            g.moved = true;
          }
        },
        onPanResponderRelease: (_, gs) => {
          const g = gestureRef.current;
          if (g.swipedUp || engineRef.current.phase !== "playing") return;
          const elapsed = Date.now() - g.startTime;
          if (gs.dy > 54 && Math.abs(gs.dy) > Math.abs(gs.dx) * 1.35 && elapsed < 235) {
            hardDrop();
            return;
          }
          if (!g.moved && Math.hypot(gs.dx, gs.dy) < 14 && elapsed < 260) {
            rotatePiece(1);
          }
        },
      }),
    [hardDrop, holdPiece, movePiece, rotatePiece]
  );

  const handleCopyScore = async () => {
    const st = engineRef.current;
    const msg = `Kupongo Tetris: ${formatTetrisFt(st.score)} megtakarítás · ${st.lines} sor · ${st.level}. szint · ${st.goldCoupons} arany % bónusz!`;
    await Clipboard.setStringAsync(msg).catch(() => {});
    setCopiedLabel(true);
    playWebTone(660, 0.1, "sine", 0.05);
  };

  const st = engineRef.current;
  const { cell, boardW, boardH } = layoutMetrics;
  const highestRow = getHighestOccupiedRow(st.grid);
  const isDanger = st.phase === "playing" && highestRow <= 4;
  const isFlow = st.phase === "playing" && !isDanger && (st.combo >= 2 || st.b2b);
  const displayBest = Math.max(bestScore, st.score);
  const ghostY = !isWeb && st.active ? getGhostY(st.grid, st.active) : 0;

  const nativeRotDeg = nativeRotAnim.interpolate({
    inputRange: [-1, 0, 1],
    outputRange: ["-90deg", "0deg", "90deg"],
  });

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent={false}
      onRequestClose={onClose}
      statusBarTranslucent={Platform.OS === "android"}
    >
      <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
        <View style={[styles.shell, { maxWidth: 430 }]}>
          {/* Header */}
          <View style={styles.header}>
            <View style={styles.headerLeft}>
              <PressableScale
                haptic="selection"
                onPress={onClose}
                accessibilityLabel="Bezárás"
                contentStyle={styles.iconCircle}
              >
                <AppIcon name="chevron-left" size={18} color={KUPONGO_THEME.colors.textIvory} />
              </PressableScale>
              <View style={styles.brandTextWrap}>
                <Text style={styles.brandTitle} numberOfLines={1}>Kupongo</Text>
                <Text style={styles.brandSubtitle} numberOfLines={1}>Tetris</Text>
              </View>
            </View>

            <View style={styles.headerRight}>
              <View style={styles.scorePill}>
                <Text style={[styles.scorePillValue, KUPONGO_THEME.typography.tabular]} numberOfLines={1}>
                  {formatTetrisFt(st.score)}
                </Text>
                <View style={styles.scoreDivider} />
                <Text style={[styles.scorePillLevel, KUPONGO_THEME.typography.tabular]} numberOfLines={1}>
                  Sz. {st.level}
                </Text>
              </View>

              <PressableScale
                haptic="selection"
                onPress={togglePause}
                accessibilityLabel="Szünet"
                contentStyle={styles.iconCircle}
              >
                <AppIcon
                  name={st.phase === "paused" ? "play" : "pause"}
                  size={14}
                  color={KUPONGO_THEME.colors.textDusk}
                />
              </PressableScale>

              <PressableScale
                haptic="selection"
                onPress={() => setSoundEnabled((prev) => !prev)}
                accessibilityLabel="Hang és rezgés ki/be"
                contentStyle={styles.iconCircle}
              >
                <AppIcon
                  name={soundEnabled ? "volume-on" : "volume-off"}
                  size={15}
                  color={soundEnabled ? KUPONGO_THEME.colors.textDusk : KUPONGO_THEME.colors.textMuted}
                />
              </PressableScale>
            </View>
          </View>

          {/* Main Playfield + Side Rail */}
          <View style={styles.mainRow}>
            <View style={styles.boardWrap}>
              <Animated.View
                {...panResponder.panHandlers}
                style={[
                  styles.boardFrame,
                  { width: boardW + 2, height: boardH + 2 },
                  !isWeb && { transform: [{ translateY: nativeBounceAnim }] },
                  isFlow && styles.boardFrameFlow,
                  isDanger && styles.boardFrameDanger,
                ]}
              >
                {isWeb ? (
                  // True 60fps High-DPI Liquid-Smooth HTML5 Canvas on Web!
                  React.createElement("canvas", {
                    ref: webCanvasRef,
                    style: {
                      display: "block",
                      width: boardW,
                      height: boardH,
                      touchAction: "none",
                    },
                  })
                ) : (
                  // Native UI-thread Animated Smooth Board on Android/iOS!
                  <View
                    pointerEvents="none"
                    style={[styles.boardInner, { width: boardW, height: boardH }]}
                  >
                    <NativeDotGrid cell={cell} boardW={boardW} boardH={boardH} />

                    {/* Hard Drop Comet Trails */}
                    {st.trails.map((tr) => (
                      <LinearGradient
                        key={tr.id}
                        colors={["rgba(255,255,255,0)", tr.color]}
                        style={{
                          position: "absolute",
                          left: tr.xCol * cell + 2,
                          top: tr.y1Row * cell,
                          width: tr.wCols * cell - 4,
                          height: Math.max(0, (tr.y2Row - tr.y1Row) * cell),
                          opacity: Math.max(0, tr.life / tr.maxLife) * 0.28,
                        }}
                      />
                    ))}

                    <NativePlacedStack
                      grid={st.grid}
                      clearingRows={st.clearingRows}
                      cell={cell}
                      version={st.stackVersion}
                    />

                    {/* Translucent Ghost Landing Outline */}
                    {st.active
                      ? st.active.matrix.map((row, r) =>
                          row.map((v, c) => {
                            if (!v || !st.active) return null;
                            const drawY = ghostY + r;
                            if (drawY < 0) return null;
                            const def = TETRIS_PIECES[st.active.type];
                            const isGold = v === 2;
                            return (
                              <View
                                key={`gh-${r}-${c}`}
                                style={{
                                  position: "absolute",
                                  left: (st.active.x + c) * cell + 2,
                                  top: drawY * cell + 2,
                                  width: cell - 4,
                                  height: cell - 4,
                                  borderRadius: Math.max(3, Math.round(cell * 0.24)),
                                  backgroundColor: isGold
                                    ? "rgba(224, 184, 102, 0.12)"
                                    : "rgba(255, 255, 255, 0.055)",
                                  borderWidth: 1.25,
                                  borderColor: isGold
                                    ? "rgba(224, 184, 102, 0.78)"
                                    : `${def.color}88`,
                                }}
                              />
                            );
                          })
                        )
                      : null}

                    {/* Smoothly Animated Native Active Piece (UI-thread translateX/Y + spin!) */}
                    {st.active ? (
                      <Animated.View
                        style={{
                          position: "absolute",
                          left: 0,
                          top: 0,
                          width: st.active.matrix.length * cell,
                          height: st.active.matrix.length * cell,
                          transform: [
                            { translateX: nativeXAnim },
                            { translateY: nativeYAnim },
                            { rotate: nativeRotDeg },
                            { scale: nativeScaleAnim },
                          ],
                        }}
                      >
                        {st.active.matrix.map((row, r) =>
                          row.map((v, c) => {
                            if (!v || !st.active) return null;
                            const def = TETRIS_PIECES[st.active.type];
                            const isGold = v === 2;
                            const nb = getNeighborFlags(st.active.matrix, r, c);
                            const rad = Math.max(3, Math.round(cell * 0.25));
                            return (
                              <LinearGradient
                                key={`ac-${r}-${c}`}
                                colors={
                                  isGold
                                    ? ["#FAE4AC", "#E0B866", "#9C7A32"]
                                    : [def.hi, def.color, def.lo]
                                }
                                locations={[0, 0.28, 1]}
                                start={{ x: 0.1, y: 0 }}
                                end={{ x: 0.4, y: 1 }}
                                style={[
                                  styles.blockCell,
                                  {
                                    left: c * cell + 0.5,
                                    top: r * cell + 0.5,
                                    width: cell - 1,
                                    height: cell - 1,
                                    borderTopLeftRadius: nb.top || nb.left ? 2 : rad,
                                    borderTopRightRadius: nb.top || nb.right ? 2 : rad,
                                    borderBottomRightRadius: nb.bottom || nb.right ? 2 : rad,
                                    borderBottomLeftRadius: nb.bottom || nb.left ? 2 : rad,
                                    borderColor: isGold
                                      ? "rgba(255, 245, 208, 0.92)"
                                      : st.isGrounded
                                        ? "rgba(255, 255, 255, 0.48)"
                                        : "rgba(255, 255, 255, 0.22)",
                                    borderWidth: isGold ? 1.5 : 0.9,
                                  },
                                ]}
                              >
                                <View style={styles.blockSpecular} />
                                {isGold ? (
                                  <Text
                                    style={[
                                      styles.goldSymbol,
                                      { fontSize: Math.max(11, Math.round(cell * 0.5)) },
                                    ]}
                                  >
                                    %
                                  </Text>
                                ) : null}
                              </LinearGradient>
                            );
                          })
                        )}
                      </Animated.View>
                    ) : null}

                    {/* Sweeping Line-Clear Wave */}
                    {st.clearingRows.map((rowY) => (
                      <LinearGradient
                        key={`cl-${rowY}`}
                        colors={[
                          "rgba(255,255,255,0.08)",
                          st.clearingRows.length >= 4
                            ? "rgba(54, 213, 190, 0.94)"
                            : "rgba(255,255,255,0.9)",
                          "rgba(255,255,255,0.08)",
                        ]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={{
                          position: "absolute",
                          left: 0,
                          top: rowY * cell,
                          width: boardW,
                          height: cell,
                        }}
                      />
                    ))}
                  </View>
                )}

                {/* Unobtrusive Clear Toast */}
                {st.toast ? (
                  <View pointerEvents="none" style={styles.toastWrap}>
                    <View
                      style={[
                        styles.toastPill,
                        st.toast.tone === "gold"
                          ? styles.toastGold
                          : st.toast.tone === "pink"
                            ? styles.toastPink
                            : styles.toastTq,
                      ]}
                    >
                      <Text
                        style={[
                          styles.toastText,
                          st.toast.tone === "gold"
                            ? styles.toastTextGold
                            : st.toast.tone === "pink"
                              ? styles.toastTextPink
                              : styles.toastTextTq,
                        ]}
                        numberOfLines={1}
                      >
                        {st.toast.text}
                      </Text>
                    </View>
                  </View>
                ) : null}
              </Animated.View>
            </View>

            {/* Right Info Rail */}
            <View style={[styles.sideRail, { width: layoutMetrics.sideRailW }]}>
              <PressableScale
                haptic="selection"
                onPress={holdPiece}
                accessibilityLabel="Tárca csere"
                contentStyle={styles.railCard}
              >
                <Text style={[styles.railLabel, { color: KUPONGO_THEME.colors.turquoise }]}>
                  TÁRCA
                </Text>
                <MiniPiecePreview
                  type={st.holdType}
                  gold={st.holdGold}
                  dimmed={st.holdUsed}
                  boxW={64}
                  boxH={40}
                />
              </PressableScale>

              <View style={styles.railCard}>
                <Text style={styles.railLabel}>JÖN</Text>
                <View style={styles.nextList}>
                  {[0, 1, 2].map((idx) => (
                    <View key={idx} style={styles.nextSlot}>
                      {idx > 0 ? <View style={styles.railDivider} /> : null}
                      <MiniPiecePreview
                        type={st.queue[idx]?.type ?? null}
                        gold={Boolean(st.queue[idx]?.gold)}
                        boxW={64}
                        boxH={40}
                      />
                    </View>
                  ))}
                </View>
              </View>

              <View style={styles.railCard}>
                <Text style={styles.statLabel}>Sorok</Text>
                <Text style={[styles.statVal, KUPONGO_THEME.typography.tabular]}>{st.lines}</Text>
                <View style={styles.progressTrack}>
                  <View style={[styles.progressFill, { width: `${(st.lines % 10) * 10}%` }]} />
                </View>
                <View style={styles.railDivider} />
                <Text style={styles.statLabel}>Combo</Text>
                <Text
                  style={[
                    styles.statVal,
                    KUPONGO_THEME.typography.tabular,
                    { color: KUPONGO_THEME.colors.gold },
                  ]}
                >
                  ×{st.combo}
                </Text>
                <View style={styles.railDivider} />
                <Text style={styles.statLabel}>Rekord</Text>
                <Text style={[styles.bestRailVal, KUPONGO_THEME.typography.tabular]} numberOfLines={1}>
                  {formatTetrisFt(displayBest)}
                </Text>
              </View>
            </View>
          </View>

          {/* Bottom 5 Thumb Controls */}
          <View style={styles.controlsWrap}>
            <View style={styles.controlsRow}>
              <Pressable
                onPressIn={() => setDirInput(-1, true)}
                onPressOut={() => setDirInput(-1, false)}
                accessibilityLabel="Balra"
                style={({ pressed }) => [styles.ctrlBtn, pressed && styles.ctrlBtnPressed]}
              >
                <AppIcon name="chevron-left" size={22} color={KUPONGO_THEME.colors.textIvory} />
              </Pressable>

              <Pressable
                onPressIn={() => setDownInput(true)}
                onPressOut={() => setDownInput(false)}
                accessibilityLabel="Lassú ejtés"
                style={({ pressed }) => [styles.ctrlBtn, pressed && styles.ctrlBtnPressed]}
              >
                <AppIcon name="chevron-down" size={22} color={KUPONGO_THEME.colors.textIvory} />
              </Pressable>

              <Pressable
                onPressIn={() => setDirInput(1, true)}
                onPressOut={() => setDirInput(1, false)}
                accessibilityLabel="Jobbra"
                style={({ pressed }) => [styles.ctrlBtn, pressed && styles.ctrlBtnPressed]}
              >
                <AppIcon name="chevron-right" size={22} color={KUPONGO_THEME.colors.textIvory} />
              </Pressable>

              <Pressable
                onPressIn={() => rotatePiece(1)}
                accessibilityLabel="Forgatás"
                style={({ pressed }) => [styles.ctrlRotate, pressed && styles.ctrlRotatePressed]}
              >
                <AppIcon name="refresh" size={20} color="#F8A4C4" />
              </Pressable>

              <Pressable
                onPressIn={hardDrop}
                accessibilityLabel="Azonnali ejtés"
                style={({ pressed }) => [styles.ctrlDrop, pressed && styles.ctrlDropPressed]}
              >
                <AppIcon name="download" size={20} color="#09090F" />
              </Pressable>
            </View>

            <View style={styles.hintRow}>
              <Text style={styles.hintLeft} numberOfLines={1}>
                Húzd a táblán · fel = Tárca
              </Text>
              <Text style={styles.hintRight} numberOfLines={1}>
                % sor = +2 500 Ft
              </Text>
            </View>
          </View>

          {/* Start Overlay */}
          {st.phase === "start" ? (
            <View style={styles.overlayBackdrop}>
              <View style={styles.sheetCard}>
                <View style={styles.sheetHeader}>
                  <View style={styles.sheetBrandRow}>
                    <View style={styles.brandMark}>
                      <View style={styles.dotPink} />
                      <View style={styles.dotTurquoise} />
                    </View>
                    <View>
                      <Text style={styles.sheetEyebrow}>TESZTELŐI AJÁNDÉK</Text>
                      <Text style={styles.sheetTitle}>Kupongo Tetris</Text>
                    </View>
                  </View>
                  <View style={styles.bestBox}>
                    <Text style={styles.bestBoxLabel}>Rekord</Text>
                    <Text style={[styles.bestBoxVal, KUPONGO_THEME.typography.tabular]}>
                      {formatTetrisFt(bestScore)}
                    </Text>
                  </View>
                </View>

                <Text style={styles.sheetCopy}>
                  Selymesen sikló, reklámmentes 10×20-as Tetris: folyamatos mozgás, valódi forgás-animáció és extra arany % kuponbónuszok.
                </Text>

                <View style={styles.bulletList}>
                  <View style={styles.bulletItem}>
                    <View style={[styles.bulletBadge, { backgroundColor: "rgba(54,213,190,0.16)" }]}>
                      <Text style={[styles.bulletBadgeText, { color: KUPONGO_THEME.colors.turquoise }]}>↻</Text>
                    </View>
                    <Text style={styles.bulletText}>
                      Koppints a táblára forgatáshoz, húzd oldalra/lefelé, felfelé = Tárca.
                    </Text>
                  </View>
                  <View style={styles.bulletItem}>
                    <View style={[styles.bulletBadge, { backgroundColor: "rgba(224,184,102,0.16)" }]}>
                      <Text style={[styles.bulletBadgeText, { color: KUPONGO_THEME.colors.gold }]}>%</Text>
                    </View>
                    <Text style={styles.bulletText}>
                      Arany Kupon blokk: a Jön listában is látszik – ha kitisztítod a sorát, +2 500 Ft!
                    </Text>
                  </View>
                  <View style={styles.bulletItem}>
                    <View style={[styles.bulletBadge, { backgroundColor: "rgba(220,78,135,0.16)" }]}>
                      <Text style={[styles.bulletBadgeText, { color: KUPONGO_THEME.colors.magenta }]}>4×</Text>
                    </View>
                    <Text style={styles.bulletText}>
                      T-Spin, Back-to-Back és KUPONGO! (4 sor) extra szorzóval.
                    </Text>
                  </View>
                </View>

                <PressableScale haptic="light" onPress={startGame} contentStyle={styles.primaryCta}>
                  <Text style={styles.primaryCtaText}>Játék indítása</Text>
                </PressableScale>
              </View>
            </View>
          ) : null}

          {/* Pause Overlay */}
          {st.phase === "paused" ? (
            <View style={styles.overlayBackdrop}>
              <View style={[styles.sheetCard, { maxWidth: 320, alignItems: "center" }]}>
                <Text style={[styles.sheetEyebrow, { color: KUPONGO_THEME.colors.gold }]}>SZÜNET</Text>
                <Text style={[styles.sheetTitle, { marginBottom: 4 }]}>Kicsit megállt a sor</Text>
                <PressableScale haptic="light" onPress={togglePause} style={{ width: "100%" }} contentStyle={styles.primaryCta}>
                  <Text style={styles.primaryCtaText}>Folytatás</Text>
                </PressableScale>
                <PressableScale haptic="selection" onPress={startGame} style={{ width: "100%" }} contentStyle={styles.secondaryCta}>
                  <Text style={styles.secondaryCtaText}>Újrakezdés</Text>
                </PressableScale>
                <PressableScale haptic="selection" onPress={onClose} style={{ width: "100%" }} contentStyle={styles.secondaryCta}>
                  <Text style={styles.secondaryCtaText}>Vissza a Kupongóba</Text>
                </PressableScale>
              </View>
            </View>
          ) : null}

          {/* Game Over Overlay */}
          {st.phase === "over" ? (
            <View style={styles.overlayBackdrop}>
              <View style={styles.sheetCard}>
                <View style={styles.sheetHeader}>
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <Text style={[styles.sheetEyebrow, { color: KUPONGO_THEME.colors.hotPink }]}>
                      JÁTÉK VÉGE
                    </Text>
                    <Text style={styles.sheetTitle} numberOfLines={1}>
                      {st.score >= 50000
                        ? "Kupon Nagymester!"
                        : st.score >= 20000
                          ? "Profi menet!"
                          : "Szép menet!"}
                    </Text>
                  </View>
                  {st.isNewRecord ? (
                    <View style={styles.recordPill}>
                      <Text style={styles.recordPillText}>ÚJ REKORD</Text>
                    </View>
                  ) : null}
                </View>

                <View style={styles.overScoreBox}>
                  <Text style={styles.overScoreEyebrow}>ÖSSZES MEGTAKARÍTÁS</Text>
                  <Text style={[styles.overScoreNum, KUPONGO_THEME.typography.tabular]}>
                    {formatTetrisFt(st.score)}
                  </Text>
                </View>

                <View style={styles.overStatsRow}>
                  <View style={styles.overStatTile}>
                    <Text style={[styles.overStatVal, KUPONGO_THEME.typography.tabular]}>{st.lines}</Text>
                    <Text style={styles.overStatLabel}>Sorok</Text>
                  </View>
                  <View style={styles.overStatTile}>
                    <Text style={[styles.overStatVal, KUPONGO_THEME.typography.tabular, { color: KUPONGO_THEME.colors.gold }]}>
                      {st.level}
                    </Text>
                    <Text style={styles.overStatLabel}>Szint</Text>
                  </View>
                  <View style={styles.overStatTile}>
                    <Text style={[styles.overStatVal, KUPONGO_THEME.typography.tabular, { color: KUPONGO_THEME.colors.hotPink }]}>
                      {st.goldCoupons}
                    </Text>
                    <Text style={styles.overStatLabel}>% Bónusz</Text>
                  </View>
                </View>

                <PressableScale haptic="light" onPress={startGame} contentStyle={styles.primaryCta}>
                  <Text style={styles.primaryCtaText}>Új játék</Text>
                </PressableScale>
                <PressableScale haptic="selection" onPress={handleCopyScore} contentStyle={styles.secondaryCta}>
                  <Text style={styles.secondaryCtaText}>
                    {copiedLabel ? "Eredmény vágólapon!" : "Eredmény másolása"}
                  </Text>
                </PressableScale>
              </View>
            </View>
          ) : null}
        </View>
      </SafeAreaView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: KUPONGO_THEME.colors.bgMidnight,
    alignItems: "center",
  },
  shell: {
    flex: 1,
    width: "100%",
    backgroundColor: KUPONGO_THEME.colors.bgMidnight,
    position: "relative",
    overflow: "hidden",
  },
  header: {
    paddingHorizontal: 12,
    paddingTop: 8,
    paddingBottom: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: KUPONGO_THEME.colors.borderSubtle,
  },
  headerLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    minWidth: 0,
  },
  headerRight: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    flexShrink: 0,
  },
  brandTextWrap: { minWidth: 0 },
  brandTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "700",
    letterSpacing: -0.3,
    lineHeight: 18,
  },
  brandSubtitle: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "600",
    lineHeight: 14,
  },
  scorePill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  scorePillValue: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 13,
    fontWeight: "800",
  },
  scoreDivider: {
    width: 1,
    height: 12,
    backgroundColor: "rgba(255,255,255,0.12)",
  },
  scorePillLevel: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 12,
    fontWeight: "700",
  },
  iconCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
  },
  mainRow: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: 12,
    paddingVertical: 8,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  boardWrap: {
    flex: 1,
    minWidth: 0,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  boardFrame: {
    borderRadius: 18,
    backgroundColor: "#0B0C14",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.11)",
    overflow: "hidden",
    position: "relative",
  },
  boardFrameFlow: {
    borderColor: "rgba(54, 213, 190, 0.5)",
  },
  boardFrameDanger: {
    borderColor: "rgba(220, 78, 135, 0.55)",
  },
  boardInner: { position: "relative" },
  blockCell: {
    position: "absolute",
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
  },
  blockSpecular: {
    position: "absolute",
    top: 1,
    left: 2,
    right: 2,
    height: 3,
    borderRadius: 2,
    backgroundColor: "rgba(255, 255, 255, 0.24)",
  },
  goldSymbol: {
    color: "#09090F",
    fontWeight: "800",
  },
  toastWrap: {
    position: "absolute",
    top: 12,
    left: 8,
    right: 8,
    alignItems: "center",
  },
  toastPill: {
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 999,
    borderWidth: 1,
  },
  toastTq: {
    backgroundColor: "rgba(15, 38, 36, 0.95)",
    borderColor: "rgba(54, 213, 190, 0.55)",
  },
  toastGold: {
    backgroundColor: "rgba(42, 34, 17, 0.95)",
    borderColor: "rgba(224, 184, 102, 0.6)",
  },
  toastPink: {
    backgroundColor: "rgba(44, 19, 32, 0.95)",
    borderColor: "rgba(220, 78, 135, 0.6)",
  },
  toastText: { fontSize: 12, fontWeight: "800" },
  toastTextTq: { color: "#6AEAD6" },
  toastTextGold: { color: "#F7DDA0" },
  toastTextPink: { color: "#F89AC0" },
  sideRail: { gap: 8, justifyContent: "center" },
  railCard: {
    borderRadius: 15,
    backgroundColor: KUPONGO_THEME.colors.bgSurface,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    paddingVertical: 8,
    paddingHorizontal: 6,
    alignItems: "center",
    gap: 4,
  },
  railLabel: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 0.6,
  },
  miniEmpty: { alignItems: "center", justifyContent: "center" },
  miniEmptyText: {
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  nextList: { alignItems: "center", width: "100%" },
  nextSlot: { alignItems: "center", width: "100%" },
  railDivider: {
    height: 1,
    width: "85%",
    backgroundColor: "rgba(255, 255, 255, 0.07)",
    marginVertical: 4,
  },
  statLabel: {
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 12,
    fontWeight: "600",
  },
  statVal: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 15,
    fontWeight: "800",
  },
  bestRailVal: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "700",
  },
  progressTrack: {
    width: "88%",
    height: 5,
    borderRadius: 999,
    backgroundColor: "rgba(255, 255, 255, 0.08)",
    overflow: "hidden",
    marginTop: 2,
  },
  progressFill: {
    height: "100%",
    borderRadius: 999,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
  },
  controlsWrap: {
    paddingHorizontal: 12,
    paddingTop: 4,
    paddingBottom: 10,
    gap: 6,
  },
  controlsRow: { flexDirection: "row", gap: 8 },
  ctrlBtn: {
    flex: 1,
    height: 52,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1A1B28",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.1)",
  },
  ctrlBtnPressed: {
    backgroundColor: "#25273B",
    borderColor: "rgba(54, 213, 190, 0.5)",
    transform: [{ scale: 0.94 }],
  },
  ctrlRotate: {
    flex: 1,
    height: 52,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(220, 78, 135, 0.2)",
    borderWidth: 1,
    borderColor: "rgba(220, 78, 135, 0.45)",
  },
  ctrlRotatePressed: {
    backgroundColor: "rgba(220, 78, 135, 0.34)",
    transform: [{ scale: 0.94 }],
  },
  ctrlDrop: {
    flex: 1,
    height: 52,
    borderRadius: 15,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.24)",
  },
  ctrlDropPressed: {
    opacity: 0.9,
    transform: [{ scale: 0.94 }],
  },
  hintRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 4,
    gap: 8,
  },
  hintLeft: {
    color: KUPONGO_THEME.colors.textMuted,
    fontSize: 12,
    fontWeight: "500",
    flexShrink: 1,
  },
  hintRight: {
    color: KUPONGO_THEME.colors.gold,
    fontSize: 12,
    fontWeight: "600",
    flexShrink: 0,
  },
  overlayBackdrop: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: "rgba(6, 6, 11, 0.86)",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  sheetCard: {
    width: "100%",
    borderRadius: 26,
    backgroundColor: "#14141F",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.11)",
    padding: 20,
    gap: 12,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  sheetBrandRow: { flexDirection: "row", alignItems: "center", gap: 11 },
  brandMark: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 4,
  },
  dotPink: { width: 9, height: 9, borderRadius: 5, backgroundColor: KUPONGO_THEME.colors.hotPink },
  dotTurquoise: { width: 9, height: 9, borderRadius: 5, backgroundColor: KUPONGO_THEME.colors.turquoise },
  sheetEyebrow: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1.1,
  },
  sheetTitle: {
    color: KUPONGO_THEME.colors.textIvory,
    fontSize: 20,
    fontWeight: "800",
    letterSpacing: -0.4,
  },
  bestBox: { alignItems: "flex-end" },
  bestBoxLabel: { color: KUPONGO_THEME.colors.textMuted, fontSize: 12, fontWeight: "500" },
  bestBoxVal: { color: KUPONGO_THEME.colors.gold, fontSize: 14, fontWeight: "800" },
  sheetCopy: { color: KUPONGO_THEME.colors.textDusk, fontSize: 13.5, lineHeight: 20 },
  bulletList: { gap: 8 },
  bulletItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 11,
    paddingVertical: 9,
    borderRadius: 14,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
  },
  bulletBadge: {
    width: 26,
    height: 26,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  bulletBadgeText: { fontSize: 12, fontWeight: "800" },
  bulletText: { flex: 1, color: "#E6E6F0", fontSize: 13, lineHeight: 18 },
  primaryCta: {
    minHeight: 48,
    borderRadius: 15,
    backgroundColor: KUPONGO_THEME.colors.turquoise,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  primaryCtaText: { color: "#09090F", fontSize: 15, fontWeight: "800" },
  secondaryCta: {
    minHeight: 44,
    borderRadius: 14,
    backgroundColor: KUPONGO_THEME.colors.bgElevated,
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 16,
  },
  secondaryCtaText: { color: KUPONGO_THEME.colors.textIvory, fontSize: 14, fontWeight: "700" },
  recordPill: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: "rgba(224, 184, 102, 0.16)",
    borderWidth: 1,
    borderColor: "rgba(224, 184, 102, 0.45)",
  },
  recordPillText: { color: KUPONGO_THEME.colors.gold, fontSize: 12, fontWeight: "800" },
  overScoreBox: {
    borderRadius: 18,
    backgroundColor: "#0B0B13",
    borderWidth: 1,
    borderColor: KUPONGO_THEME.colors.borderSubtle,
    paddingVertical: 14,
    paddingHorizontal: 12,
    alignItems: "center",
  },
  overScoreEyebrow: {
    color: KUPONGO_THEME.colors.textDusk,
    fontSize: 12,
    fontWeight: "600",
    letterSpacing: 0.9,
  },
  overScoreNum: {
    color: KUPONGO_THEME.colors.turquoise,
    fontSize: 32,
    fontWeight: "800",
    marginTop: 4,
  },
  overStatsRow: { flexDirection: "row", gap: 8 },
  overStatTile: {
    flex: 1,
    borderRadius: 15,
    backgroundColor: "rgba(255, 255, 255, 0.04)",
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.07)",
    paddingVertical: 10,
    alignItems: "center",
  },
  overStatVal: { color: KUPONGO_THEME.colors.textIvory, fontSize: 17, fontWeight: "800" },
  overStatLabel: { color: KUPONGO_THEME.colors.textDusk, fontSize: 12, marginTop: 2 },
});
