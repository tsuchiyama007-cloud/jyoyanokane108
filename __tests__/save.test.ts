import { applyResult, dailyFor, defaultSave, parseSave, SAVE_VERSION } from '../src/save/saveData';
import type { GameResult } from '../src/game/GameEngine';

const result = (over: Partial<GameResult> = {}): GameResult => ({
  cleared: true,
  score: 30000,
  hits: 108,
  perfect: 100,
  good: 8,
  miss: 2,
  maxCombo: 60,
  clearTimeMs: 100000,
  playTimeMs: 100000,
  events: [],
  reachedFullGauge: false,
  emergency: 'none',
  bossStages: null,
  ...over,
});

describe('セーブデータ（GAME_SPEC 14）', () => {
  test('セーブがない初回起動は初期データ（GAME_SPEC 19-15）', () => {
    expect(parseSave(null)).toEqual({ data: defaultSave(), recovered: false });
  });

  test.each(['{壊れた', '[]', '42', 'null', '"text"', '{"totalPlays":"abc","bestScore":-5,"settings":7}'])(
    '壊れたデータ %s でも例外を出さない（GAME_SPEC 19-16）',
    (raw) => {
      const { data } = parseSave(raw);
      expect(data.version).toBe(SAVE_VERSION);
      expect(data.totalPlays).toBe(0);
      expect(data.bestScore).toBe(0);
      expect(data.settings.vibration).toBe(true);
    },
  );

  test('書いて読むと同じになる（再起動後も記録が残る）', () => {
    const { data } = applyResult(defaultSave(), result());
    const saved = { ...data, daily: { challengeId: '2026-12-16', used: 2, best: 30000 }, settings: { vibration: false, volume: 0.35, shake: false, ranking: false } };
    expect(parseSave(JSON.stringify(saved)).data).toEqual(saved);
  });

  test('自己ベストと最速クリアの更新', () => {
    let s = defaultSave();
    let u = applyResult(s, result({ score: 20000, clearTimeMs: 120000 }));
    expect(u.newBestScore).toBe(true);
    expect(u.newBestTime).toBe(true);
    s = u.data;
    u = applyResult(s, result({ score: 10000, clearTimeMs: 110000 }));
    expect(u.newBestScore).toBe(false);
    expect(u.newBestTime).toBe(true);
    s = u.data;
    u = applyResult(s, result({ cleared: false, score: 50000, clearTimeMs: null }));
    expect(u.newBestScore).toBe(true);
    expect(u.newBestTime).toBe(false);
    expect(u.data).toMatchObject({ totalPlays: 3, totalClears: 2, bestScore: 50000, bestClearTimeMs: 110000 });
  });
});

describe('セーブデータ 版2・収集（GAME_SPEC 12・14）', () => {
  test('デイリーの回数は日付が変わると0から', () => {
    const s = { ...defaultSave(), daily: { challengeId: '2026-12-16', used: 3, best: 1 } };
    expect(dailyFor(s, '2026-12-16').used).toBe(3);
    expect(dailyFor(s, '2026-12-17')).toEqual({ challengeId: '2026-12-17', used: 0, best: 0 });
    expect(parseSave(JSON.stringify({ daily: { challengeId: 'x', used: 2 } })).data.daily).toBeNull();
  });

  test('版1のデータを記録を引き継いで版2に移行し、条件を満たすものは解放する', () => {
    const v1 = JSON.stringify({ version: 1, tutorialDone: true, totalPlays: 12, totalClears: 3, bestScore: 52000, bestClearTimeMs: 98000, totalPerfect: 150, totalGood: 20, totalMiss: 40, maxCombo: 60, settings: { vibration: false } });
    const { data } = parseSave(v1);
    expect(data.version).toBe(3);
    expect(data).toMatchObject({ totalPlays: 12, totalClears: 3, totalGameOvers: 9, bestScore: 52000, maxCombo: 60 });
    expect(data.settings).toEqual({ vibration: false, volume: 0.7, shake: true, ranking: true });
    expect(data.unlocked.monks).toEqual(expect.arrayContaining(['normal', 'muscle']));
    expect(data.unlocked.bells).toEqual(expect.arrayContaining(['normal', 'wood', 'mame']));
    expect(data.unlocked.titles).toEqual(expect.arrayContaining(['mamire', 'tatsujin', 'hakaishin']));
  });

  test('解放していない着せ替えは選べない（壊れたデータ対策）', () => {
    const { data } = parseSave(JSON.stringify({ selected: { monk: 'maou', bell: 'gold' }, unlocked: { monks: ['normal', 'hacker'] } }));
    expect(data.selected).toEqual({ monk: 'normal', bell: 'normal' });
    expect(data.unlocked.monks).toEqual(['normal']);
  });

  test('プレイ結果で解放され、同じものは2回通知されない', () => {
    const r = result({ cleared: true, miss: 0, perfect: 108, good: 0, maxCombo: 108, bossStages: 3, events: [{ id: 'E03', name: '', startedAtHits: 9, result: 'fail' }] });
    const first = applyResult(defaultSave(), r);
    const names = first.unlocks.map((u) => u.item.name);
    expect(names).toEqual(expect.arrayContaining(['筋肉住職', '除夜の達人', '煩悩ゼロ', '神を超えし者', '寝坊助住職']));
    expect(first.data.eventStats.E03).toEqual({ seen: 1, success: 0, fail: 1 });
    const second = applyResult(first.data, r);
    expect(second.unlocks.map((u) => u.item.name)).not.toContain('除夜の達人');
    expect(new Set(second.data.unlocked.titles).size).toBe(second.data.unlocked.titles.length);
  });

  test('累計で解放されるもの（金ピカ住職・ロボ住職・ネコ住職）', () => {
    let s = defaultSave();
    const cat = { id: 'E18' as const, name: '', startedAtHits: 1, result: 'success' as const };
    for (let i = 0; i < 10; i++) s = applyResult(s, result({ score: 12000, events: [cat] })).data;
    expect(s.unlocked.monks).toEqual(expect.arrayContaining(['gold', 'robo', 'cat']));
    expect(s.totalScore).toBe(120000);
  });
});
