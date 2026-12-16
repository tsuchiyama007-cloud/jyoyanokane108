import { FIELD } from '../src/game/config';
import { GameEngine } from '../src/game/GameEngine';

/** 時間を進める（細かい刻みで update を呼ぶ） */
export function advance(engine: GameEngine, ms: number, step = 4): void {
  let left = ms;
  while (left > 0 && !engine.isOver) {
    const dt = Math.min(step, left);
    engine.update(dt);
    left -= dt;
  }
}

/** イントロ（カウントダウン）を終わらせる */
export function skipIntro(engine: GameEngine): void {
  while (engine.status === 'intro') engine.update(10);
}

/** 次の打鐘の最適タイミングまで進める */
export function advanceToBeat(engine: GameEngine, offsetMs = 0): void {
  const target = engine.beatTime + offsetMs;
  while (engine.time + 4 <= target && !engine.isOver) engine.update(4);
  if (!engine.isOver && target > engine.time) engine.update(target - engine.time);
}

export function tapBell(engine: GameEngine, lateMs = 0) {
  return engine.tap(engine.bell.x(engine.time), FIELD.bellY, lateMs);
}

/** 緊急チャレンジの合図に合わせて叩く（ok=false ならわざと外す） */
export function playEmergency(engine: GameEngine, ok = true): void {
  while (engine.status === 'emergency') {
    const em = engine.emergency!;
    const target = em.signals[em.index] + (ok ? 0 : 400);
    while (engine.time + 4 <= target && engine.status === 'emergency') engine.update(4);
    if (engine.status !== 'emergency') break;
    engine.update(Math.max(0, target - engine.time));
    engine.tap(FIELD.centerX, FIELD.bellY);
  }
}

/** お年玉袋が出ていたら取る */
export function grabBonus(engine: GameEngine): void {
  const bag = engine.view().visuals.find((v) => v.kind === 'otoshidama');
  if (bag && bag.kind === 'otoshidama' && !bag.taken && bag.y > 0) engine.tap(bag.x, bag.y);
}

/**
 * 自動で遊ぶプログラム。
 * - missEvery：n 回に1回わざと叩かない（0 なら全部ちょうどで叩く）
 * - offsetMs：叩くタイミングのずれ
 */
export function autoPlay(engine: GameEngine, opts: { missEvery?: number; offsetMs?: number; maxMs?: number } = {}) {
  const { missEvery = 0, offsetMs = 0, maxMs = 10 * 60 * 1000 } = opts;
  skipIntro(engine);
  let count = 0;
  const start = engine.time;
  while (!engine.isOver && engine.time - start < maxMs) {
    if (engine.status === 'emergency') {
      playEmergency(engine);
      continue;
    }
    grabBonus(engine);
    const beat = engine.beatTime;
    advanceToBeat(engine, offsetMs);
    if (engine.isOver) break;
    // 進めている間に打鐘が飛ばされた（イベントで止まった）なら、やり直す
    if (engine.beatTime !== beat) continue;
    count++;
    if (missEvery > 0 && count % missEvery === 0) {
      advance(engine, 400); // 叩かずに見逃す
      continue;
    }
    tapBell(engine);
  }
  return engine.result();
}
