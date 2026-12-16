import { ENGINE, FIELD } from '../src/game/config';
import { challengeIdFor, createDailyEngine, dailySeed, makeDailyPlan } from '../src/game/daily';
import { GameEngine } from '../src/game/GameEngine';
import { playerNameFor } from '../src/game/playerName';
import { createRng } from '../src/game/rng';
import { maxTapsPerSecond, replay, SUBMISSION_FORMAT, verifySubmission, type Submission } from '../src/game/verify';

/**
 * 実機に近い遊び方：フレームの間隔はばらばら（8〜25ms）、タップのタイミングも少しずれる。
 * missEvery 回に1回は叩かない
 */
function realisticPlay(e: GameEngine, seed: number, missEvery = 0) {
  const r = createRng(seed);
  let lastBeat = -1;
  let n = 0;
  let guard = 0;
  while (!e.isOver && guard++ < 100000) {
    e.update(8 + r.next() * 17);
    if (e.status === 'emergency' && e.emergency) {
      const sig = e.emergency.signals[e.emergency.index];
      if (e.time + e.pendingMs >= sig - 10) e.tap(FIELD.centerX, FIELD.bellY, r.next() * 5);
      continue;
    }
    if (e.status !== 'playing') continue;
    const bag = e.view().visuals.find((v) => v.kind === 'otoshidama');
    if (bag && bag.kind === 'otoshidama' && !bag.taken && bag.y > 60 && r.next() < 0.3) e.tap(bag.x, bag.y, 2);
    const now = e.time + e.pendingMs;
    if (e.beatTime !== lastBeat && now >= e.beatTime - 30 - r.next() * 40) {
      lastBeat = e.beatTime;
      if (missEvery && ++n % missEvery === 0) continue;
      e.tap(e.bell.x(e.time) + (r.next() - 0.5) * 30, FIELD.bellY + (r.next() - 0.5) * 30, r.next() * 12);
    }
  }
  return e.result();
}

function submissionFrom(e: GameEngine, over: Partial<Submission> = {}): Submission {
  const r = e.result();
  return {
    format: SUBMISSION_FORMAT,
    engineVersion: ENGINE.version,
    submissionId: '11111111-2222-4333-8444-555555555555',
    playerId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    secret: 'x'.repeat(48),
    mode: 'normal',
    challengeId: null,
    seed: e.seed,
    inputs: [...e.inputs],
    claimed: { score: r.score, hits: r.hits, perfect: r.perfect, good: r.good, miss: r.miss, maxCombo: r.maxCombo, cleared: r.cleared, clearTimeMs: r.clearTimeMs },
    pauseCount: 0,
    pausedMs: 0,
    appVersion: '0.3.0',
    playedAt: new Date().toISOString(),
    ...over,
  };
}

describe('同じ入力なら同じ結果（サーバーでの再現）', () => {
  test.each([
    [1, 0],
    [2, 0],
    [3, 7],
    [4, 3],
    [5, 2],
  ])('シード %i・%i回に1回ミス：フレーム間隔がばらばらでも、記録した入力で完全に再現できる', (seed, missEvery) => {
    const live = new GameEngine({ seed });
    const r = realisticPlay(live, seed * 31, missEvery);
    const again = replay('normal', seed, null, live.inputs);
    expect(again.finished).toBe(true);
    const { finished, ...rest } = again;
    void finished;
    expect(rest).toEqual(r);
  });

  test('緊急チャレンジを含むプレイも再現できる', () => {
    let found = false;
    for (let seed = 10; seed < 30 && !found; seed++) {
      const live = new GameEngine({ seed });
      const r = realisticPlay(live, seed, 3);
      if (r.emergency === 'none') continue;
      found = true;
      const again = replay('normal', seed, null, live.inputs);
      expect(again.emergency).toBe(r.emergency);
      expect(again.score).toBe(r.score);
    }
    expect(found).toBe(true);
  });
});

describe('デイリーチャレンジ（GAME_SPEC 13.2）', () => {
  test('日付（日本時間）とシード', () => {
    expect(challengeIdFor(new Date('2026-12-31T14:59:59Z'))).toBe('2026-12-31');
    expect(challengeIdFor(new Date('2026-12-31T15:00:00Z'))).toBe('2027-01-01');
    expect(dailySeed('2026-12-31')).toBe(dailySeed('2026-12-31'));
    expect(dailySeed('2026-12-31')).not.toBe(dailySeed('2027-01-01'));
  });

  test('予定表にはボスが1回入り、イベントは8回以上', () => {
    for (const id of ['2026-12-16', '2026-12-31', '2027-01-01']) {
      const plan = makeDailyPlan(dailySeed(id));
      expect(plan.filter((p) => p.id === 'E20')).toHaveLength(1);
      expect(plan.length).toBeGreaterThanOrEqual(8);
    }
  });

  test('ミスの仕方が違っても、イベントの順番は全員同じ', () => {
    const order = (missEvery: number) => {
      const e = createDailyEngine('2026-12-16');
      realisticPlay(e, 99 + missEvery, missEvery);
      return e.eventLog
        .slice()
        .sort((a, b) => a.startedAtHits - b.startedAtHits)
        .map((x) => x.id);
    };
    const plan = makeDailyPlan(dailySeed('2026-12-16')).map((p) => p.id);
    const a = order(0);
    const b = order(9);
    expect(a).toEqual(plan);
    expect(plan.slice(0, b.length)).toEqual(b);
    expect(b.length).toBeGreaterThan(4);
  });

  test('デイリーでは難易度の微調整をしない', () => {
    const e = createDailyEngine('2026-12-16');
    expect((e as any).director.adaptive).toBe(false);
  });
});

describe('不正対策：記録の検証（GAME_SPEC 13.3）', () => {
  const now = new Date('2026-12-16T05:00:00Z');

  test('正しい記録は受け付け、点数は再現した値を使う', () => {
    const e = new GameEngine({ seed: 7 });
    realisticPlay(e, 7);
    const v = verifySubmission(submissionFrom(e), now);
    expect(v.ok).toBe(true);
    if (v.ok) expect(v.result.score).toBe(e.result().score);
  });

  test('点数を書き換えた記録は受け付けない', () => {
    const e = new GameEngine({ seed: 7 });
    realisticPlay(e, 7);
    const s = submissionFrom(e);
    s.claimed.score += 1000;
    expect(verifySubmission(s, now)).toMatchObject({ ok: false, reason: 'mismatch' });
  });

  test('入力を書き換えた記録（タップのタイミングをずらす・消す）は受け付けない', () => {
    const e = new GameEngine({ seed: 8 });
    realisticPlay(e, 8, 5);
    const shifted = submissionFrom(e);
    shifted.inputs = [...shifted.inputs];
    shifted.inputs[20 * 4] += 40; // 20回目のタップを 200ms 遅らせる
    expect(verifySubmission(shifted, now)).toMatchObject({ ok: false, reason: 'mismatch' });
    const removed = submissionFrom(e);
    removed.inputs = [...removed.inputs.slice(0, 30 * 4), ...removed.inputs.slice(31 * 4)];
    expect(verifySubmission(removed, now).ok).toBe(false);
  });

  test('途中で終わった記録は受け付けない', () => {
    const e = new GameEngine({ seed: 9 });
    realisticPlay(e, 9);
    const s = submissionFrom(e);
    s.inputs = s.inputs.slice(0, 40 * 4);
    const v = verifySubmission(s, now);
    expect(v.ok).toBe(false);
  });

  test('人間には無理な連打は受け付けない', () => {
    const inputs: number[] = [];
    for (let i = 0; i < 40; i++) inputs.push(600 + i * 10, 0, 180, 250); // 50ms ごと
    expect(maxTapsPerSecond(inputs)).toBe(20);
    const e = new GameEngine({ seed: 1 });
    realisticPlay(e, 1);
    const s = submissionFrom(e, { inputs: [...inputs, ...e.inputs.filter((_, i) => false)] });
    expect(verifySubmission(s, now)).toMatchObject({ ok: false, reason: 'too_fast_input' });
  });

  test('形の壊れた記録・古い版は受け付けない', () => {
    expect(verifySubmission({ hello: 1 }, now)).toMatchObject({ ok: false, reason: 'bad_format' });
    const e = new GameEngine({ seed: 7 });
    realisticPlay(e, 7);
    expect(verifySubmission(submissionFrom(e, { engineVersion: ENGINE.version - 1 }), now)).toMatchObject({ ok: false, reason: 'old_version' });
    expect(verifySubmission(submissionFrom(e, { playerId: 'not-a-uuid' }), now)).toMatchObject({ ok: false, reason: 'bad_format' });
  });

  test('デイリー：その日（と次の日まで）のチャレンジだけ受け付ける。シードはサーバーが決める', () => {
    const e = createDailyEngine('2026-12-16');
    realisticPlay(e, 5);
    const s = submissionFrom(e, { mode: 'daily', challengeId: '2026-12-16', seed: 12345 });
    expect(verifySubmission(s, now).ok).toBe(true);
    expect(verifySubmission(s, new Date('2026-12-17T10:00:00Z')).ok).toBe(true);
    expect(verifySubmission(s, new Date('2026-12-19T10:00:00Z'))).toMatchObject({ ok: false, reason: 'bad_challenge' });
    expect(verifySubmission({ ...s, challengeId: '2026-12-15' }, now).ok).toBe(false);
  });
});

test('ランキングの名前はIDから自動で決まる', () => {
  const n = playerNameFor('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee');
  expect(n).toMatch(/^.+#\d{4}$/);
  expect(playerNameFor('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee')).toBe(n);
});

test('サーバー用のゲームのコピーが最新（npm run sync:server を忘れていない）', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { check } = require('../scripts/sync-server.js');
  expect(check()).toEqual([]);
});
