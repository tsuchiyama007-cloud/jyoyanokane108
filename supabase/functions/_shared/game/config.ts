// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * ゲームの数値はすべてここに集める（GAME_SPEC.md の値をそのまま使う）。
 * 値を変えるときは、先に SPEC_NOTES.md に理由を書いて承認をもらうこと。
 */

/**
 * ゲームの計算のしくみ。
 * version は、ルール・数値・イベントの動きを変えたら必ず1増やす（サーバーは同じ版の記録だけを検証して受け付ける）
 */
export const ENGINE = {
  version: 3,
  /** 1回に進める時間（ミリ秒） */
  stepMs: 5,
} as const;

/** クリアに必要な成功回数（GAME_SPEC 3.1） */
export const TARGET_HITS = 108;

/** タイミング判定の幅（ミリ秒、GAME_SPEC 4.2） */
export const JUDGE = {
  perfectMs: 90,
  goodMs: 180,
} as const;

/** 打鐘テンポ（ミリ秒、GAME_SPEC 4.3） */
export const TEMPO = {
  /** 通常時の打鐘間隔 */
  baseIntervalMs: 850,
  /** 高速イベントでの下限（Phase 2 で使う） */
  minIntervalMs: 450,
} as const;

/** 基本点（GAME_SPEC 5.1） */
export const POINTS = {
  perfect: 100,
  good: 50,
  miss: 0,
  clearBonus: 10000,
} as const;

/** コンボ節目報酬（GAME_SPEC 5.1）。1プレイで各節目1回だけ */
export const COMBO_MILESTONES: ReadonlyArray<{ combo: number; bonus: number }> = [
  { combo: 10, bonus: 500 },
  { combo: 20, bonus: 1500 },
];

/** コンボ倍率（GAME_SPEC 5.2）。from 以上のとき multiplier */
export const COMBO_MULTIPLIERS: ReadonlyArray<{ from: number; multiplier: number }> = [
  { from: 50, multiplier: 3.0 },
  { from: 30, multiplier: 2.0 },
  { from: 20, multiplier: 1.5 },
  { from: 10, multiplier: 1.2 },
  { from: 0, multiplier: 1.0 },
];

/** 煩悩ゲージ（%、GAME_SPEC 5.3） */
export const GAUGE = {
  max: 100,
  miss: 6,
  perfect: -1,
  good: 0,
} as const;

/** フェーズの区切り（「次に鳴らす鐘が何回目か」で決める、GAME_SPEC 6） */
export const PHASES = [
  { phase: 1, lastHit: 30, maxEvents: 1, budget: 1 },
  { phase: 2, lastHit: 75, maxEvents: 2, budget: 3 },
  { phase: 3, lastHit: 108, maxEvents: 2, budget: 4 },
] as const;

/** イベントの発生間隔（成功回数で数える）。GAME_SPEC 7.3 の回数の目安に合わせた値 */
export const EVENT_SCHEDULE = {
  /** 最初のイベントが起きる成功回数 */
  firstAt: { min: 7, max: 10 },
  /** 次のイベントまでの成功回数（フェーズ別） */
  gap: {
    1: { min: 9, max: 11 },
    2: { min: 11, max: 14 },
    3: { min: 6, max: 8 },
  } as Record<1 | 2 | 3, { min: number; max: number }>,
  /** 第二部・第三部で、イベント中に次のイベントを早めに重ねる確率と、その間隔 */
  overlapChance: 0.3,
  overlapGap: { min: 2, max: 4 },
  /** 終盤この成功回数を過ぎたら新しいイベントを始めない（すぐクリアで打ち切られるため） */
  lastStartHits: 102,
  /** そのフェーズで新しく解禁されたイベントの重みを何倍にするか（新しいイベントに出会いやすく） */
  newEventWeightBoost: 3,
  /** 予告の長さ（GAME_SPEC 7.3：0.5〜1.2秒） */
  warningMs: 1000,
} as const;

/** ゲーム開始前のカウントダウン */
export const INTRO_MS = 2400;

/** ゲーム画面の論理座標（この大きさで計算し、画面に合わせて拡大縮小する） */
export const FIELD = {
  width: 360,
  height: 560,
  bellY: 250,
  bellRadius: 72,
  /** タップの当たり判定は見た目より少し広くする（指で押しやすく） */
  bellHitRadius: 86,
  bellXs: [80, 180, 280] as const,
  centerX: 180,
} as const;

/** 緊急チャレンジ（GAME_SPEC 10） */
export const EMERGENCY = {
  /** 制限時間 */
  limitMs: 5000,
  /** 合図の時刻（開始からのミリ秒）。3回連続で叩く */
  signalsMs: [1700, 2700, 3700] as const,
  /** 合図の輪っかが出始める時間 */
  approachMs: 850,
  /** 成功したら煩悩ゲージをこの値に戻す */
  gaugeAfter: 50,
  /** 復帰後、最初の打鐘までの時間 */
  resumeDelayMs: 1400,
} as const;

/** ボス（GAME_SPEC 9）。第三部のこの成功回数のあたりで出す */
export const BOSS = {
  atMin: 80,
  atMax: 83,
  /** ボスの前のこの回数分は、ふつうのイベントを始めない（ボスが待たされないように） */
  quietBefore: 3,
  /** この回数までに出せなければ、代わりの終盤イベントにする */
  giveUpAt: 90,
} as const;

/** 難易度の微調整（GAME_SPEC 6.1）。デイリーチャレンジでは使わない */
export const DIFFICULTY = {
  /** 直近何打のMISS率を見るか */
  recentBeats: 20,
  /** 苦戦中とみなす：ゲージがこれ以上、またはMISS率がこれ以上、またはイベント2連続失敗 */
  struggleGauge: 60,
  struggleMissRate: 0.3,
  /** 苦戦中：次のイベントまでの間隔を増やし、強度予算を1減らし、重ねない */
  struggleExtraGap: 3,
  /** 好調：ゲージがこれ以下・MISSなし → 間隔を少し縮める */
  cruiseGauge: 10,
  cruiseGapCut: 1,
} as const;
