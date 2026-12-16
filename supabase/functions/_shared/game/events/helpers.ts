// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/** イベントで共通に使う小さな道具 */
import { FIELD } from '../config.ts';
import type { EventContext } from './types.ts';

export const inRect = (x: number, y: number, cx: number, cy: number, w: number, h: number) =>
  Math.abs(x - cx) <= w / 2 && Math.abs(y - cy) <= h / 2;

export const lerp = (a: number, b: number, k: number) => a + (b - a) * Math.min(1, Math.max(0, k));

/**
 * 距離。Math.hypot は端末（JS エンジン）によって最後の桁が違うことがあるので、
 * 結果が必ず同じになる平方根（IEEE で正確に丸められる）で計算する。サーバーでの再現（不正対策）のため
 */
export const dist = (x1: number, y1: number, x2: number, y2: number) => Math.sqrt((x1 - x2) * (x1 - x2) + (y1 - y2) * (y1 - y2));

/**
 * -1〜1 を行き来する三角波（周期 period ミリ秒）。Math.sin の代わりに使う
 * （sin は端末によって最後の桁が違うことがあり、当たり判定が端末ごとにずれるのを防ぐ）
 */
export const wave = (t: number, period: number) => {
  const p = (((t / period) % 1) + 1) % 1;
  return p < 0.5 ? 4 * p - 1 : 3 - 4 * p;
};

/**
 * 「n 打ごとに鐘を移動させる」動き（鐘が逃げる・宇宙へ・分裂・ボスのシャッフルで共通）。
 * 移動先は、移動する1打前から点線（ゴースト）で予告する。最後の移動は中央へ戻る。
 */
export class BellHopper {
  private resolved = 0;
  private pendingX: number | null = null;
  done = false;

  constructor(
    private readonly moves: number,
    private readonly every = 2,
  ) {}

  get count(): number {
    return this.resolved;
  }

  get total(): number {
    return this.moves * this.every;
  }

  /** 打鐘の判定が1回終わるたびに呼ぶ */
  step(ctx: EventContext): void {
    if (this.done) return;
    this.resolved++;
    if (this.pendingX !== null) {
      ctx.bell.moveTo(this.pendingX, ctx.now);
      ctx.bell.setGhost(null);
      this.pendingX = null;
    }
    const movesDone = Math.floor(this.resolved / this.every);
    if (this.resolved % this.every === this.every - 1 && movesDone < this.moves) {
      const current = ctx.bell.targetX();
      const last = movesDone === this.moves - 1;
      const next = last ? FIELD.centerX : ctx.rng.pick(FIELD.bellXs.filter((x) => x !== current));
      if (next !== current) {
        this.pendingX = next;
        ctx.bell.setGhost(next);
      }
    }
    if (movesDone >= this.moves && this.pendingX === null) this.done = true;
  }

  /** 後片付け：予告を消して中央へ戻す */
  reset(ctx: EventContext): void {
    ctx.bell.setGhost(null);
    if (ctx.bell.targetX() !== FIELD.centerX) ctx.bell.moveTo(FIELD.centerX, ctx.now);
  }
}
