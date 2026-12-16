// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * E20 ボスイベント：煩悩大王（GAME_SPEC 9）。第三部で1プレイ1回。3段階、全体で10〜15秒。
 *   第1段階「煩悩ビーム」 ：3打。途中2回、予告のあとビームが鐘を焼く。その瞬間は叩かない（叩くと被弾）
 *   第2段階「鐘シャッフル」：4打。2打ごとに鐘が移動（1打前に予告）
 *   第3段階「煩悩の嵐」   ：5打。打鐘の間隔が 0.6秒
 * 各段階は「MISS・被弾なし」で成功。3段階成功で撃破（5,000点）、2段階で部分報酬。全失敗でも煩悩 +10% だけ。
 */
import type { Judgement } from '../scoring.ts';
import { EVENT_DEFINITIONS } from './definitions.ts';
import { GameEvent, type EventOutcome } from './GameEvent.ts';
import { BellHopper } from './helpers.ts';
import type { EventContext, EventVisual, Interval } from './types.ts';

export const BOSS_STAGES = [
  { name: '煩悩ビーム', hint: 'ビームの瞬間は叩くな！', beats: 3 },
  { name: '鐘シャッフル', hint: '点線の場所へ移動するぞ', beats: 4 },
  { name: '煩悩の嵐', hint: '高速で叩け！', beats: 5 },
] as const;

/** 成功した段階の数 → 報酬 */
export const BOSS_REWARDS = [0, 500, 2000, 5000];

const BEAM_HALF = 230;

export class BossEvent extends GameEvent {
  stage = 0;
  private stageCount = 0;
  private stageStartAt: number;
  readonly results: boolean[] = [];
  private beams: number[] = [];
  private hop: BellHopper | null = null;

  constructor(ctx: EventContext) {
    super(EVENT_DEFINITIONS.E20, ctx);
    this.stageStartAt = this.effectStart;
  }

  get okCount(): number {
    return this.results.filter(Boolean).length;
  }

  blocks(): Interval[] {
    return this.beams.map((t) => ({ start: t - 10, end: t + 10 }));
  }

  forbiddenTap(t: number): string | null {
    return this.beams.some((b) => Math.abs(t - b) <= BEAM_HALF) ? '被弾！' : null;
  }

  intervalMs(_base: number, t: number): number | null {
    return t >= this.effectStart && this.stage === 2 && this.status !== 'ended' ? 600 : null;
  }

  onBeatResolved(ctx: EventContext, _j: Judgement): void {
    if (ctx.now < this.effectStart || this.status === 'ended' || this.stage >= BOSS_STAGES.length) return;
    this.stageCount++;
    if (this.stage === 0 && (this.stageCount === 1 || this.stageCount === 2)) {
      // 次の打鐘の時刻にビーム。その打鐘は止める（輪っかが出ない）
      this.beams.push(ctx.beatTime);
    }
    if (this.stage === 1) this.hop!.step(ctx);
    if (this.stageCount >= BOSS_STAGES[this.stage].beats && (this.stage !== 1 || this.hop!.done)) {
      this.results.push(!this.failed);
      this.failed = false;
      this.stage++;
      this.stageCount = 0;
      this.stageStartAt = ctx.now;
      if (this.stage === 1) this.hop = new BellHopper(2, 2);
      if (this.stage >= BOSS_STAGES.length) this.effectEnd = ctx.now;
    }
  }

  outcome(): EventOutcome {
    const ok = this.okCount;
    return ok === 3 ? 'success' : ok >= 1 ? 'partial' : 'fail';
  }

  rewardAmount(): number {
    return BOSS_REWARDS[this.okCount];
  }

  dispose(ctx: EventContext): void {
    this.hop?.reset(ctx);
  }

  progress(t: number): number {
    if (t < this.effectStart) return 0;
    return Math.min(1, this.stage / BOSS_STAGES.length);
  }

  visual(t: number): EventVisual {
    const beam = this.beams.find((b) => t >= b - 1000 && t <= b + 300);
    const state = beam === undefined ? 'none' : t >= beam - 150 ? 'fire' : 'warn';
    const banner =
      t >= this.effectStart && this.stage < BOSS_STAGES.length && t - this.stageStartAt < 1100
        ? `第${this.stage + 1}の攻撃「${BOSS_STAGES[this.stage].name}」`
        : null;
    return {
      kind: 'boss',
      stage: Math.min(this.stage, BOSS_STAGES.length - 1),
      hp: 3 - this.okCount,
      beam: state,
      banner,
      defeated: this.stage >= BOSS_STAGES.length && this.okCount === 3,
    };
  }
}
