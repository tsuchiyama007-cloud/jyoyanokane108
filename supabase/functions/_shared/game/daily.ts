// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * デイリーチャレンジ（GAME_SPEC 13.2）。
 * - 日付（日本時間）がチャレンジID。シードは日付から決まる
 * - イベントの順番は、その日のシードで「予定表」を作って固定する（全員が同じ順番・同じ中身）
 * - 難易度の微調整はしない
 */
import { ENGINE } from './config.ts';
import { GameEngine, type PlanEntry } from './GameEngine.ts';
import { hashString } from './rng.ts';

/** 日本時間の日付 'YYYY-MM-DD' */
export function challengeIdFor(date: Date): string {
  return new Date(date.getTime() + 9 * 3600 * 1000).toISOString().slice(0, 10);
}

export function isChallengeId(text: unknown): text is string {
  return typeof text === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(text);
}

export function dailySeed(challengeId: string): number {
  return hashString(`joya108-daily:${challengeId}`);
}

/** 正しく叩き続ける自動プレイ（予定表づくり用） */
function playPerfectly(e: GameEngine): void {
  const step = ENGINE.stepMs;
  let guard = 0;
  while (!e.isOver && guard++ < 200000) {
    const bag = e.view().visuals.find((v) => v.kind === 'otoshidama');
    if (bag && bag.kind === 'otoshidama' && !bag.taken && bag.y > 0) e.tap(bag.x, bag.y);
    const target = e.beatTime;
    if (!Number.isFinite(target)) {
      e.update(step);
      continue;
    }
    while (e.time + step <= target && !e.isOver && e.beatTime === target) e.update(step);
    if (e.isOver) break;
    if (e.beatTime !== target) continue; // 打鐘が止められて飛ばされた
    const late = target - e.time;
    e.tap(e.bell.x(target), 250, late);
    if (e.beatTime === target) e.update(step); // 叩けなかったときも進める
  }
}

const planCache = new Map<number, PlanEntry[]>();

/** その日の予定表 */
export function makeDailyPlan(seed: number): PlanEntry[] {
  const cached = planCache.get(seed);
  if (cached) return cached;
  const e = new GameEngine({ seed, adaptive: false });
  playPerfectly(e);
  const plan = e.eventLog
    .map((x) => ({ id: x.id, atHits: x.startedAtHits }))
    .sort((a, b) => a.atHits - b.atHits);
  if (planCache.size > 8) planCache.clear();
  planCache.set(seed, plan);
  return plan;
}

/** デイリーチャレンジ用のゲーム */
export function createDailyEngine(challengeId: string): GameEngine {
  const seed = dailySeed(challengeId);
  return new GameEngine({ seed, adaptive: false, plan: makeDailyPlan(seed) });
}
