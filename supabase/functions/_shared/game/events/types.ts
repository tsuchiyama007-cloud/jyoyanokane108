// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * イベントの共通の形。
 * - EventDefinition：抽選に使う「データ」（GAME_SPEC 7.1 の属性）
 * - GameEvent（GameEvent.ts）：1回のイベントの「動き」（開始・継続・終了のライフサイクル）
 */
import type { Rng } from '../rng.ts';

export type EventId =
  | 'E01' | 'E02' | 'E03' | 'E04' | 'E05' | 'E06' | 'E07' | 'E08' | 'E09' | 'E10'
  | 'E11' | 'E12' | 'E13' | 'E14' | 'E15' | 'E16' | 'E17' | 'E18' | 'E19' | 'E20';
export type Intensity = 1 | 2 | 3; // 軽=1・中=2・重=3（GAME_SPEC 7.4）

/**
 * イベントの性質を表す札。どの札どうしが同時に起きてはいけないかは definitions.ts の CONFLICT_PAIRS に書く。
 * - bellMove：鐘（叩く位置）が動く      - bellAnchor：鐘の位置に何かが居座る
 * - rowSweep：鐘の列を何かが横切る      - blocker：打鐘が止まる（入力不能の時間がある）
 * - fakes：偽物のタップ対象が出る        - tempo：打鐘の間隔が変わる
 * - fast：間隔が短くなる（高速入力）     - visibility：鐘が見えにくくなる
 * - bellSize：鐘の大きさが変わる         - bonusTarget：ボーナスのタップ対象が出る
 * - bomb：爆弾                           - flip：画面の上下が逆になる（見た目だけ）
 * - cueHide：叩きどきの輪っかが消える    - monk：住職の見た目を使う
 * - boss：ボス（ほかのイベントと重ならない）
 */
export type EventTag =
  | 'bellMove' | 'bellAnchor' | 'rowSweep' | 'blocker' | 'fakes' | 'tempo' | 'fast' | 'visibility'
  | 'bellSize' | 'bonusTarget' | 'bomb' | 'flip' | 'cueHide' | 'monk' | 'boss';

export interface EventDefinition {
  id: EventId;
  /** 表示名 */
  name: string;
  /** 説明（図鑑用） */
  description: string;
  /** 予告で出す対処のヒント（短く） */
  hint: string;
  /** 解放されるフェーズ */
  phaseFrom: 1 | 2 | 3;
  /** 抽選の重み（0 なら抽選しない＝ボスのように特別な条件で出す） */
  weight: number;
  intensity: Intensity;
  /** 予告の長さ（ミリ秒） */
  warningMs: number;
  /** 目安の継続時間（ミリ秒。実際の長さは各イベントが決める） */
  approxDurationMs: number;
  tags: EventTag[];
  /** 入力方式への影響（説明用） */
  inputEffect: string;
  /** 成功条件（説明用） */
  successCondition: string;
  /** 失敗したときの煩悩ゲージ増加（%） */
  failGauge: number;
  /** 成功したときの煩悩ゲージ変化（%、回復イベントはマイナス） */
  successGauge: number;
  /** 成功報酬（点。コンボ倍率はかけない） */
  reward: number;
  /** 再び抽選されるまでの成功回数 */
  cooldownHits: number;
  /** ボーナスイベント（失敗してもペナルティなし。「取り逃し」と表示） */
  bonus?: boolean;
}

export interface Interval {
  start: number;
  end: number;
}

/** イベントが鐘を動かすための窓口（エンジンが用意する） */
export interface BellControl {
  /** 時刻 t の鐘の位置（当たり判定に使う） */
  x(t: number): number;
  /** 最終的に止まる位置 */
  targetX(): number;
  /** fromX を省くと、いまの位置から動かす */
  moveTo(x: number, t: number, fromX?: number): void;
  /** 移動先の予告（点線の鐘） */
  setGhost(x: number | null): void;
  /** 位置を関数で直接決める（逃げ回る鐘など）。null で解除 */
  setOverride(fn: ((t: number) => number) | null): void;
  /** 大きさ（当たり判定にも使う） */
  scale(): number;
  setScale(s: number): void;
}

export interface EventContext {
  now: number;
  rng: Rng;
  /** 通常の打鐘間隔 */
  intervalMs: number;
  /** 次の打鐘の最適タイミング */
  beatTime: number;
  bell: BellControl;
}

/** タップがイベントの物に当たったとき。miss は誤入力、bonus はボーナス獲得 */
export interface ObstacleHit {
  kind: 'miss' | 'bonus';
  label: string;
}

export interface FakeItem {
  x: number;
  y: number;
  r: number;
  type: 'cake' | 'game' | 'money' | 'futon';
  label: string;
}

/** 画面に描くもの（描画側はこれだけを見る） */
export type EventVisual =
  | { kind: 'mochi'; x: number; y: number; w: number; h: number; dir: 1 | -1; incoming: boolean }
  | { kind: 'cat'; x: number; y: number; w: number; h: number; pose: 'walk' | 'sleep' | 'twitch' | 'sit' | 'look'; flip: boolean }
  | { kind: 'fakes'; items: FakeItem[] }
  | { kind: 'sleep'; state: 'sleep' | 'wake' }
  | { kind: 'escape' }
  | { kind: 'space' }
  | { kind: 'flip' }
  | { kind: 'split'; fakeXs: number[] }
  | { kind: 'super' }
  | { kind: 'clear' }
  | { kind: 'slow' }
  | { kind: 'rush'; level: number }
  | { kind: 'giant' }
  | { kind: 'bomb'; x: number; y: number; left: number; need: number; exploded: boolean; defused: boolean }
  | { kind: 'otoshidama'; x: number; y: number; r: number; taken: boolean }
  | { kind: 'zoom' }
  | { kind: 'clones'; xs: number[]; real: number; count: string[] }
  | { kind: 'dark' }
  | { kind: 'crowd'; hits: number }
  | { kind: 'boss'; stage: number; hp: number; beam: 'none' | 'warn' | 'fire'; banner: string | null; defeated: boolean };
