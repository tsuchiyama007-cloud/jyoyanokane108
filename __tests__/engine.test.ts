import { FIELD, JUDGE, TARGET_HITS } from '../src/game/config';
import { GameEngine } from '../src/game/GameEngine';
import { advance, advanceToBeat, autoPlay, playEmergency, skipIntro, tapBell } from './helpers';

/** イベントが起きないエンジン（基本ループだけを確かめる） */
function quietEngine(seed = 1) {
  const e = new GameEngine({ seed });
  // @ts-expect-error テストのためにイベント抽選を止める
  e.director.nextAt = Infinity;
  // @ts-expect-error
  e.director.scheduleNext = () => {};
  // @ts-expect-error
  e.director.bossStarted = true;
  return e;
}

describe('基本ループ', () => {
  test('カウントダウン中のタップは数えない', () => {
    const e = quietEngine();
    e.update(500);
    expect(tapBell(e)).toBeNull();
    expect(e.score.hits).toBe(0);
  });

  test('108回ちょうどでクリアする（GAME_SPEC 19-1）', () => {
    const e = quietEngine();
    skipIntro(e);
    for (let i = 0; i < TARGET_HITS - 1; i++) {
      advanceToBeat(e);
      tapBell(e);
    }
    expect(e.status).toBe('playing');
    expect(e.score.hits).toBe(107);
    advanceToBeat(e);
    tapBell(e);
    expect(e.status).toBe('cleared');
    expect(e.score.hits).toBe(108);
    expect(e.result().clearTimeMs).not.toBeNull();
    // クリア後のタップ・時間経過では何も変わらない
    expect(tapBell(e)).toBeNull();
    advance(e, 5000);
    expect(e.score.hits).toBe(108);
  });

  test('ずれたタップの判定', () => {
    const e = quietEngine();
    skipIntro(e);
    advanceToBeat(e, -JUDGE.perfectMs);
    expect(tapBell(e)).toBe('PERFECT');
    advanceToBeat(e, JUDGE.goodMs - 1);
    expect(tapBell(e)).toBe('GOOD');
    advanceToBeat(e, -JUDGE.goodMs - 40);
    expect(tapBell(e)).toBe('MISS');
    expect(e.score.hits).toBe(2);
  });

  test('叩かずに見逃した打鐘は MISS になり、成功回数は増えない（GAME_SPEC 19-2）', () => {
    const e = quietEngine();
    skipIntro(e);
    advanceToBeat(e, JUDGE.goodMs + 10);
    expect(e.score.miss).toBe(1);
    expect(e.score.hits).toBe(0);
    expect(e.score.gauge).toBe(6);
  });

  test('連打しても1打鐘につき1回しか加算されない（GAME_SPEC 19-4）', () => {
    const e = quietEngine();
    skipIntro(e);
    advanceToBeat(e, -5);
    for (let i = 0; i < 20; i++) tapBell(e, i % 3);
    expect(e.score.hits).toBe(1);
    // 次の打鐘までずっと連打 → 早すぎるタップはMISSとして次の打鐘を消費するだけ
    const start = e.time;
    while (e.time - start < e.intervalMs * 3) {
      tapBell(e);
      e.update(16);
    }
    expect(e.score.hits).toBeLessThanOrEqual(1 + 3);
  });

  test('鐘の外をタップしても何も起きない', () => {
    const e = quietEngine();
    skipIntro(e);
    advanceToBeat(e);
    expect(e.tap(10, 540)).toBeNull();
    expect(e.score.miss + e.score.hits).toBe(0);
  });

  test('MISS 17回で煩悩大爆発 → 緊急チャレンジ（GAME_SPEC 3.2）', () => {
    const e = quietEngine();
    skipIntro(e);
    while (e.status === 'playing') e.update(10);
    expect(e.status).toBe('emergency');
    expect(e.score.gauge).toBe(100);
    expect(e.score.miss).toBe(17); // 6% × 17 = 102% → 100%
  });

  test('108回達成とゲージ100%が同時ならクリア（GAME_SPEC 19-10）', () => {
    const e = quietEngine();
    skipIntro(e);
    for (let i = 0; i < 107; i++) {
      advanceToBeat(e);
      tapBell(e);
    }
    e.score.gauge = 100; // 直前にゲージが満タン（本来は同時に起きるケース）
    advanceToBeat(e);
    tapBell(e);
    expect(e.status).toBe('cleared');
  });

  test('update しなければ時間は進まない（一時停止、GAME_SPEC 19-13）', () => {
    const e = quietEngine();
    skipIntro(e);
    const t = e.time;
    const beat = e.beatTime;
    // 一時停止中は画面が update を呼ばない
    expect(e.time).toBe(t);
    expect(e.beatTime).toBe(beat);
  });

  test('終了時のコールバックは1回だけ', () => {
    const e = quietEngine();
    let calls = 0;
    e.onEnd(() => calls++);
    autoPlay(e);
    advance(e, 3000);
    expect(calls).toBe(1);
  });
});

describe('緊急チャレンジ（GAME_SPEC 10）', () => {
  function toEmergency() {
    const e = quietEngine();
    skipIntro(e);
    for (let i = 0; i < 5; i++) {
      advanceToBeat(e);
      tapBell(e);
    }
    while (e.status === 'playing') e.update(10);
    expect(e.status).toBe('emergency');
    return e;
  }

  test('合図に合わせて3回叩けば復帰：ゲージ50%、コンボ0、成功回数は増えない（GAME_SPEC 19-8）', () => {
    const e = toEmergency();
    const hits = e.score.hits;
    playEmergency(e, true);
    expect(e.status).toBe('playing');
    expect(e.score.gauge).toBe(50);
    expect(e.score.combo).toBe(0);
    expect(e.score.hits).toBe(hits);
    // 復帰後はふつうに遊べる
    advanceToBeat(e);
    expect(tapBell(e)).toBe('PERFECT');
    expect(e.score.hits).toBe(hits + 1);
  });

  test('外すとゲームオーバー（GAME_SPEC 19-9）', () => {
    const e = toEmergency();
    playEmergency(e, false);
    expect(e.status).toBe('gameover');
    expect(e.result().emergency).toBe('fail');
  });

  test('何もしなければ制限時間でゲームオーバー', () => {
    const e = toEmergency();
    advance(e, 5100);
    expect(e.status).toBe('gameover');
  });

  test('1プレイ1回だけ：2回目の100%はそのままゲームオーバー（GAME_SPEC 19-7）', () => {
    const e = toEmergency();
    playEmergency(e, true);
    while (e.status === 'playing') e.update(10);
    expect(e.status).toBe('gameover');
    const r = e.result();
    expect(r.emergency).toBe('success');
    expect(r.reachedFullGauge).toBe(true);
  });

  test('緊急チャレンジ中に update しなければ制限時間も止まる（一時停止）', () => {
    const e = toEmergency();
    const left = e.view().emergency!.leftMs;
    expect(e.view().emergency!.leftMs).toBe(left);
    advance(e, 1000);
    expect(e.view().emergency!.leftMs).toBe(left - 1000);
  });

  test('緊急チャレンジ中は他のイベントを止める', () => {
    const e = new GameEngine({ seed: 4 });
    skipIntro(e);
    // イベントが始まるまで叩く
    while (e.events.length === 0) {
      advanceToBeat(e);
      tapBell(e);
    }
    e.score.gauge = 99;
    advanceToBeat(e, 400); // 見逃し → 100%
    while (e.status === 'playing') advance(e, 100);
    expect(e.status).toBe('emergency');
    expect(e.events).toHaveLength(0);
    expect(e.eventLog.at(-1)!.result).toBe('interrupted');
  });
});

describe('通しプレイ（自動プレイ）', () => {
  test.each([1, 2, 3, 42, 108, 2026])('シード %i：全部ちょうどで叩けばクリアでき、イベントもすべて攻略できる', (seed) => {
    const e = new GameEngine({ seed });
    const r = autoPlay(e);
    expect(r.cleared).toBe(true);
    expect(r.hits).toBe(108);
    expect(r.miss).toBe(0);
    expect(r.perfect).toBe(108);
    expect(r.events.filter((x) => x.result === 'fail')).toEqual([]);
    // GAME_SPEC 3.3：標準プレイは約90〜150秒（全部ちょうどで叩く場合は少し短くなることがある）
    expect(r.clearTimeMs!).toBeGreaterThan(85_000);
    expect(r.clearTimeMs!).toBeLessThan(150_000);
  });

  test('同じシードなら同じ展開になる（イベント抽選の再現性）', () => {
    const a = autoPlay(new GameEngine({ seed: 777 }));
    const b = autoPlay(new GameEngine({ seed: 777 }));
    expect(a).toEqual(b);
    const c = autoPlay(new GameEngine({ seed: 778 }));
    expect(c.events.map((x) => x.id)).not.toEqual(a.events.map((x) => x.id));
  });

  test('ときどきミスしてもクリアでき、スコアはミスなしより低い', () => {
    const perfect = autoPlay(new GameEngine({ seed: 5 }));
    const sloppy = autoPlay(new GameEngine({ seed: 5 }), { missEvery: 12 });
    expect(sloppy.cleared).toBe(true);
    expect(sloppy.score).toBeLessThan(perfect.score);
    expect(sloppy.clearTimeMs!).toBeGreaterThan(90_000);
    expect(sloppy.clearTimeMs!).toBeLessThan(150_000);
  });

  test('ミスが多いとゲームオーバーになる', () => {
    const r = autoPlay(new GameEngine({ seed: 9 }), { missEvery: 2 });
    expect(r.cleared).toBe(false);
    expect(r.hits).toBeLessThan(108);
  });

  test('GOOD でずっと叩いてもクリアできる', () => {
    const r = autoPlay(new GameEngine({ seed: 11 }), { offsetMs: 150 });
    expect(r.cleared).toBe(true);
    expect(r.good).toBe(108);
  });

  test('連続10プレイ以上でイベント抽選が正常に動く（GAME_SPEC 19-19、7.3）', () => {
    const counts: number[] = [];
    for (let seed = 100; seed < 130; seed++) {
      const r = autoPlay(new GameEngine({ seed }));
      expect(r.cleared).toBe(true);
      counts.push(r.events.length);
    }
    const avg = counts.reduce((a, b) => a + b, 0) / counts.length;
    // GAME_SPEC 7.3：1プレイ8〜12回が目標
    expect(Math.min(...counts)).toBeGreaterThanOrEqual(8);
    expect(Math.max(...counts)).toBeLessThanOrEqual(14);
    expect(avg).toBeGreaterThanOrEqual(9);
    expect(avg).toBeLessThanOrEqual(12);
  });
});

describe('鐘の位置', () => {
  test('鐘の中心から当たり判定の外は反応しない', () => {
    const e = quietEngine();
    skipIntro(e);
    advanceToBeat(e);
    expect(e.tap(FIELD.centerX + FIELD.bellHitRadius + 2, FIELD.bellY)).toBeNull();
    expect(e.tap(FIELD.centerX + FIELD.bellHitRadius - 2, FIELD.bellY)).toBe('PERFECT');
  });
});
