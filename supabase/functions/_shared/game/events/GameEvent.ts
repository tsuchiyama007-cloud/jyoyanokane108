// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * イベント1回分の共通ライフサイクル（MASTER_PROMPT 5.6）。
 *   warning（予告）→ active（効果中）→ ended（終了）
 * 終了処理（finish）は何度呼ばれても1回しか実行されない。
 */
import type { Judgement } from '../scoring.ts';
import type { EventContext, EventDefinition, EventVisual, Interval, ObstacleHit } from './types.ts';

export type EventStatus = 'warning' | 'active' | 'ended';
export type EventOutcome = 'success' | 'partial' | 'fail';

export abstract class GameEvent {
  readonly def: EventDefinition;
  /** 予告が始まった時刻 */
  readonly startedAt: number;
  /** 効果が始まる時刻（予告の終わり） */
  readonly effectStart: number;
  /** 効果が終わる時刻。終わりが打鐘の数で決まるイベントは、決まるまで Infinity */
  effectEnd = Infinity;
  status: EventStatus = 'warning';
  /** 始まったときの成功回数（記録用） */
  startedAtHits = 0;
  /** 失敗したか（MISS・フライングなど） */
  failed = false;
  /** 終了の理由（クリアなどで打ち切られたときは 'interrupted'） */
  endReason: 'finished' | 'interrupted' | null = null;

  constructor(def: EventDefinition, ctx: EventContext) {
    this.def = def;
    this.startedAt = ctx.now;
    this.effectStart = ctx.now + def.warningMs;
  }

  /** 打鐘を止める時間帯（この間の打鐘はスキップされ、MISSにならない） */
  blocks(): Interval[] {
    return [];
  }

  /** 毎フレーム呼ばれる */
  update(_ctx: EventContext): void {}

  /** タップがイベントの物（餅・猫・偽物・お年玉）に当たったか */
  hitObstacle(_x: number, _y: number, _t: number): ObstacleHit | null {
    return null;
  }

  /** ボーナスの物を取ったとき */
  onBonus(_ctx: EventContext): void {}

  /**
   * 鐘を叩いてはいけない時間か。叩いてはいけないなら画面に出す言葉を返す
   * （例：住職が寝ている →「フライング！」、ボスのビーム →「被弾！」）。打鐘はしない
   */
  forbiddenTap(_t: number): string | null {
    return null;
  }

  /** 叩いてはいけない時間に叩かれたとき */
  onForbiddenTap(_t: number): void {
    this.failed = true;
  }

  /** 打鐘の間隔を変えるイベントは、時刻 t に予約する次の打鐘までの間隔を返す */
  intervalMs(_base: number, _t: number): number | null {
    return null;
  }

  /** 近づく輪っかを隠すか */
  hidesRing(_t: number): boolean {
    return false;
  }

  /** 打鐘1回の判定が終わったとき（PERFECT / GOOD / MISS） */
  onBeatResolved(_ctx: EventContext, _judgement: Judgement): void {}

  /** 結果 */
  outcome(): EventOutcome {
    return this.failed ? 'fail' : 'success';
  }

  /** 成功時の報酬 */
  rewardAmount(): number {
    return this.def.reward;
  }

  /** 終了時の後片付け（鐘の位置・予告表示を元に戻すなど） */
  dispose(_ctx: EventContext): void {}

  /** 画面に描くもの */
  visual(_t: number): EventVisual | null {
    return null;
  }

  /** 進行状況 0〜1（画面の残りゲージ用） */
  progress(t: number): number {
    if (t < this.effectStart) return 0;
    if (!Number.isFinite(this.effectEnd)) return 0;
    return Math.min(1, (t - this.effectStart) / Math.max(1, this.effectEnd - this.effectStart));
  }

  isEffectActive(t: number): boolean {
    return this.status !== 'ended' && t >= this.effectStart;
  }

  /** 終了処理。2回目以降は何もせず false を返す */
  finish(reason: 'finished' | 'interrupted', ctx: EventContext): boolean {
    if (this.status === 'ended') return false;
    this.status = 'ended';
    this.endReason = reason;
    this.dispose(ctx);
    return true;
  }
}

/**
 * 「打鐘 n 回分」続くイベントの共通部分。効果中に判定が終わった打鐘の数を数える。
 * 打鐘が止まっている間（餅・居眠りなど）は数が進まないので、重なっても長さが打鐘の数でそろう
 */
export abstract class BeatCountEvent extends GameEvent {
  protected resolved = 0;
  protected abstract readonly beats: number;

  onBeatResolved(ctx: EventContext, j: Judgement): void {
    if (ctx.now < this.effectStart || this.status === 'ended') return;
    this.resolved++;
    this.onCount(ctx, j);
    if (this.resolved >= this.beats && !Number.isFinite(this.effectEnd)) this.effectEnd = ctx.now;
  }

  /** 1回数えるたびに呼ばれる */
  protected onCount(_ctx: EventContext, _j: Judgement): void {}

  progress(t: number): number {
    if (t < this.effectStart) return 0;
    return Math.min(1, this.resolved / this.beats);
  }
}

/** 時刻 t が区間に入っているか */
export function inInterval(t: number, iv: Interval, margin = 0): boolean {
  return t >= iv.start - margin && t <= iv.end + margin;
}
