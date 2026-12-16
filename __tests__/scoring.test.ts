import { comboMultiplier, applyJudgement, createScoreState, judgeTiming, clampGauge, applyEventResult } from '../src/game/scoring';

describe('タイミング判定（GAME_SPEC 4.2）', () => {
  test('境界値', () => {
    expect(judgeTiming(0)).toBe('PERFECT');
    expect(judgeTiming(90)).toBe('PERFECT');
    expect(judgeTiming(-90)).toBe('PERFECT');
    expect(judgeTiming(90.5)).toBe('GOOD');
    expect(judgeTiming(180)).toBe('GOOD');
    expect(judgeTiming(-180)).toBe('GOOD');
    expect(judgeTiming(180.5)).toBe('MISS');
    expect(judgeTiming(-181)).toBe('MISS');
  });
});

describe('コンボ倍率（GAME_SPEC 5.2）', () => {
  test.each([
    [0, 1.0], [1, 1.0], [9, 1.0], [10, 1.2], [19, 1.2], [20, 1.5], [29, 1.5], [30, 2.0], [49, 2.0], [50, 3.0], [200, 3.0],
  ])('コンボ %i → ×%f', (combo, mult) => {
    expect(comboMultiplier(combo)).toBe(mult);
  });

  test('10回目の成功から ×1.2 がかかる', () => {
    const s = createScoreState();
    for (let i = 0; i < 9; i++) applyJudgement(s, 'PERFECT');
    expect(s.score).toBe(900);
    const r = applyJudgement(s, 'PERFECT');
    expect(r.points).toBe(120);
    expect(r.milestoneBonus).toBe(500);
    expect(s.score).toBe(900 + 120 + 500);
  });

  test('GOOD × 1.5 も整数になる', () => {
    const s = createScoreState();
    for (let i = 0; i < 19; i++) applyJudgement(s, 'PERFECT');
    expect(applyJudgement(s, 'GOOD').points).toBe(75);
  });
});

describe('成功回数・コンボ・節目報酬', () => {
  test('PERFECT / GOOD で1ずつ増え、MISS では増えない', () => {
    const s = createScoreState();
    applyJudgement(s, 'PERFECT');
    applyJudgement(s, 'GOOD');
    expect(s.hits).toBe(2);
    applyJudgement(s, 'MISS');
    expect(s.hits).toBe(2);
    expect(s.combo).toBe(0);
    expect(s.miss).toBe(1);
    expect(s.maxCombo).toBe(2);
  });

  test('同じ節目報酬は途切れた後に再到達しても1回だけ', () => {
    const s = createScoreState();
    let bonus = 0;
    for (let i = 0; i < 10; i++) bonus += applyJudgement(s, 'GOOD').milestoneBonus;
    applyJudgement(s, 'MISS');
    for (let i = 0; i < 10; i++) bonus += applyJudgement(s, 'GOOD').milestoneBonus;
    expect(bonus).toBe(500);
    for (let i = 0; i < 10; i++) bonus += applyJudgement(s, 'GOOD').milestoneBonus;
    expect(bonus).toBe(500 + 1500);
  });

  test('イベント報酬にはコンボ倍率をかけない', () => {
    const s = createScoreState();
    for (let i = 0; i < 50; i++) applyJudgement(s, 'PERFECT');
    const before = s.score;
    applyEventResult(s, true, 800, 8);
    expect(s.score - before).toBe(800);
  });
});

describe('煩悩ゲージ（GAME_SPEC 5.3）', () => {
  test('0〜100% に収まる', () => {
    const s = createScoreState();
    applyJudgement(s, 'PERFECT');
    expect(s.gauge).toBe(0);
    for (let i = 0; i < 30; i++) applyJudgement(s, 'MISS');
    expect(s.gauge).toBe(100);
    applyEventResult(s, false, 0, 15);
    expect(s.gauge).toBe(100);
    expect(clampGauge(-5)).toBe(0);
  });

  test('MISS +6、PERFECT -1、GOOD ±0', () => {
    const s = createScoreState();
    applyJudgement(s, 'MISS');
    expect(s.gauge).toBe(6);
    applyJudgement(s, 'PERFECT');
    expect(s.gauge).toBe(5);
    applyJudgement(s, 'GOOD');
    expect(s.gauge).toBe(5);
  });
});
