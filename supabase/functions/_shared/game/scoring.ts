// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * タイミング判定とスコア計算。画面やアニメーションとは独立していて、単体テストできる。
 * 計算の順番は GAME_SPEC 5.4 のとおり。
 */
import { COMBO_MILESTONES, COMBO_MULTIPLIERS, GAUGE, JUDGE, POINTS } from './config.ts';

export type Judgement = 'PERFECT' | 'GOOD' | 'MISS';

/** 最適タイミングとの差（ミリ秒、負なら早い）から判定する（GAME_SPEC 4.2） */
export function judgeTiming(diffMs: number): Judgement {
  const d = Math.abs(diffMs);
  if (d <= JUDGE.perfectMs) return 'PERFECT';
  if (d <= JUDGE.goodMs) return 'GOOD';
  return 'MISS';
}

/** コンボ数に対する倍率（GAME_SPEC 5.2） */
export function comboMultiplier(combo: number): number {
  for (const row of COMBO_MULTIPLIERS) {
    if (combo >= row.from) return row.multiplier;
  }
  return 1;
}

/** 煩悩ゲージを 0〜100 に収める */
export function clampGauge(value: number): number {
  return Math.min(GAUGE.max, Math.max(0, value));
}

export interface ScoreState {
  score: number;
  hits: number;
  combo: number;
  maxCombo: number;
  gauge: number;
  perfect: number;
  good: number;
  miss: number;
  /** すでに受け取ったコンボ節目（同じ節目は1プレイ1回だけ） */
  milestonesTaken: number[];
}

export function createScoreState(): ScoreState {
  return { score: 0, hits: 0, combo: 0, maxCombo: 0, gauge: 0, perfect: 0, good: 0, miss: 0, milestonesTaken: [] };
}

export interface JudgementResult {
  judgement: Judgement;
  /** このタップで増えた点（コンボ倍率込みの基本点） */
  points: number;
  /** 受け取った節目報酬（なければ 0） */
  milestoneBonus: number;
  multiplier: number;
}

/**
 * 1回の判定をスコアに反映する（GAME_SPEC 5.4 の 3〜7）。
 * state を直接書き換える。クリア・失敗の確認（5.4 の 8）は呼び出し側で行う。
 */
export function applyJudgement(state: ScoreState, judgement: Judgement): JudgementResult {
  // 3. 成功回数・コンボを更新
  if (judgement === 'MISS') {
    state.combo = 0;
    state.miss++;
  } else {
    state.hits++;
    state.combo++;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    if (judgement === 'PERFECT') state.perfect++;
    else state.good++;
  }
  // 4. コンボ倍率を決定（更新後のコンボで決める：10回目の成功から ×1.2）
  const multiplier = judgement === 'MISS' ? 1 : comboMultiplier(state.combo);
  // 5. 基本点に倍率を適用して加点（整数にそろえる）
  const base = judgement === 'PERFECT' ? POINTS.perfect : judgement === 'GOOD' ? POINTS.good : POINTS.miss;
  const points = Math.round(base * multiplier);
  state.score += points;
  // 6. 煩悩ゲージを更新
  const delta = judgement === 'PERFECT' ? GAUGE.perfect : judgement === 'GOOD' ? GAUGE.good : GAUGE.miss;
  state.gauge = clampGauge(state.gauge + delta);
  // 7. 節目報酬（倍率はかけない）
  let milestoneBonus = 0;
  for (const m of COMBO_MILESTONES) {
    if (state.combo >= m.combo && !state.milestonesTaken.includes(m.combo)) {
      state.milestonesTaken.push(m.combo);
      milestoneBonus += m.bonus;
    }
  }
  state.score += milestoneBonus;
  return { judgement, points, milestoneBonus, multiplier };
}

/** イベント結果をスコアに反映する（報酬にコンボ倍率はかけない） */
export function applyEventResult(state: ScoreState, success: boolean, reward: number, gaugePenalty: number): void {
  if (success) state.score += reward;
  else state.gauge = clampGauge(state.gauge + gaugePenalty);
}
