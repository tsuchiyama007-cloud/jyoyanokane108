import { FIELD, TEMPO } from '../src/game/config';
import { GameEngine } from '../src/game/GameEngine';
import { BOSS_REWARDS, BossEvent } from '../src/game/events/boss';
import { RUSH_STEPS } from '../src/game/events/catalog';
import { canCoexist, EVENT_DEFINITIONS, EVENT_IDS } from '../src/game/events/definitions';
import { EventDirector, judgePressure, phaseForNextHit } from '../src/game/events/EventDirector';
import type { EventId } from '../src/game/events/types';
import { createRng } from '../src/game/rng';
import { advance, advanceToBeat, autoPlay, grabBonus, skipIntro, tapBell } from './helpers';

/** イベントを強制的に始める（自動抽選は止める） */
function withEvent(id: EventId, seed = 3) {
  const e = new GameEngine({ seed });
  const anyE = e as any;
  anyE.director.nextAt = Infinity;
  anyE.director.scheduleNext = () => {};
  anyE.director.bossStarted = true;
  skipIntro(e);
  advanceToBeat(e);
  tapBell(e);
  e.debugStartEvent(id);
  const ev = e.events.at(-1)!;
  return { e, ev };
}

/** 最適タイミングを過ぎたばかりの打鐘が残っていたら叩いておく */
function settle(e: GameEngine) {
  if (e.beatTime <= e.time) tapBell(e);
}

/** 正しく叩き続ける（打鐘が止まっているときは叩かない） */
function playThrough(e: GameEngine, ms: number, until?: () => boolean) {
  const end = e.time + ms;
  while (e.time < end && !e.isOver && !(until && until())) {
    grabBonus(e);
    const beat = e.beatTime;
    if (beat > end) {
      advance(e, Math.min(200, end - e.time));
      continue;
    }
    advanceToBeat(e);
    if (e.beatTime === beat) tapBell(e);
  }
}

const NORMAL_IDS = EVENT_IDS.filter((id) => id !== 'E20');

describe('イベント単体', () => {
  test.each(NORMAL_IDS)('%s：正しく叩き続ければ攻略でき、終了後は通常に戻る', (id) => {
    const { e, ev } = withEvent(id);
    const before = e.score.score;
    playThrough(e, 20000, () => ev.status === 'ended');
    advance(e, 300);
    expect(ev.status).toBe('ended');
    expect(e.eventLog.at(-1)).toMatchObject({ id, result: 'success' });
    expect(e.events).toHaveLength(0);
    expect(e.bell.x(e.time)).toBe(FIELD.centerX);
    expect(e.bell.scale()).toBe(1);
    expect(e.bellGhostX).toBeNull();
    expect(e.currentInterval()).toBe(TEMPO.baseIntervalMs);
    expect(e.score.score - before).toBeGreaterThanOrEqual(EVENT_DEFINITIONS[id].reward);
  });

  test('予告がある（0.5〜1.2秒）', () => {
    for (const id of EVENT_IDS) {
      const w = EVENT_DEFINITIONS[id].warningMs;
      expect(w).toBeGreaterThanOrEqual(500);
      expect(w).toBeLessThanOrEqual(1200);
    }
  });

  test('E03：寝ている間に鐘を叩くとフライング → イベント失敗で煩悩+10%', () => {
    const { e, ev } = withEvent('E03');
    advance(e, ev.effectStart - e.time + 200);
    expect(tapBell(e)).toBe('flying');
    expect(e.score.miss).toBe(0);
    while (ev.status !== 'ended') {
      const b = e.beatTime;
      advanceToBeat(e);
      if ((ev.status as string) === 'ended') break;
      if (b === e.beatTime) tapBell(e);
    }
    expect(e.eventLog.at(-1)).toMatchObject({ id: 'E03', result: 'fail' });
    expect(e.score.gauge).toBe(10);
  });

  test('E18：鐘の前で寝ている猫をタップするとMISS', () => {
    const { e, ev } = withEvent('E18');
    advance(e, ev.effectStart - e.time + 1200);
    expect(e.tap(FIELD.centerX, FIELD.bellY + 40)).toBe('MISS');
  });

  test('E02：餅をタップするとMISS', () => {
    const { e, ev } = withEvent('E02');
    advance(e, ev.effectStart - e.time + 900);
    const v = e.view().visuals.find((x) => x.kind === 'mochi') as any;
    expect(e.tap(v.x, v.y)).toBe('MISS');
  });

  test('E05：誘惑アイテムをタップするとMISS。アイテムは鐘と重ならない', () => {
    const { e, ev } = withEvent('E05');
    advance(e, ev.effectStart - e.time + 50);
    for (let i = 0; i < 20; i++) {
      const v = e.view().visuals.find((x) => x.kind === 'fakes') as any;
      for (const it of v.items) for (const bx of FIELD.bellXs) expect(Math.hypot(it.x - bx, it.y - FIELD.bellY)).toBeGreaterThan(FIELD.bellHitRadius + it.r);
      (ev as any).shuffle((e as any).ctx(ev));
    }
    const v = e.view().visuals.find((x) => x.kind === 'fakes') as any;
    expect(e.tap(v.items[0].x, v.items[0].y)).toBe('MISS');
  });

  test('E01・E04：移動先は1打前から予告される', () => {
    for (const id of ['E01', 'E04'] as const) {
      const { e, ev } = withEvent(id);
      advance(e, ev.effectStart - e.time);
      advanceToBeat(e);
      tapBell(e);
      const ghost = e.bellGhostX;
      expect(ghost).not.toBeNull();
      expect(e.bell.targetX()).toBe(FIELD.centerX);
      advanceToBeat(e);
      tapBell(e);
      expect(e.bell.targetX()).toBe(ghost);
    }
  });

  test('E07：偽物の鐘をタップするとMISS、本物はPERFECT', () => {
    const { e, ev } = withEvent('E07');
    advance(e, ev.effectStart - e.time);
    advanceToBeat(e);
    const v = e.view().visuals.find((x) => x.kind === 'split') as any;
    expect(v.fakeXs).toHaveLength(2);
    expect(v.fakeXs).not.toContain(e.bell.targetX());
    expect(e.tap(v.fakeXs[0], FIELD.bellY)).toBe('MISS');
    advanceToBeat(e);
    expect(tapBell(e)).toBe('PERFECT');
  });

  test('E08・E10・E11・E19：テンポが変わり、下限0.45秒を下回らない', () => {
    const seen: Record<string, number[]> = {};
    for (const id of ['E08', 'E10', 'E11', 'E19'] as const) {
      const { e, ev } = withEvent(id);
      seen[id] = [];
      while (ev.status !== 'ended') {
        const b = e.beatTime;
        advanceToBeat(e);
        if (b === e.beatTime) tapBell(e);
        seen[id].push(e.beatGap);
      }
    }
    expect(Math.min(...seen.E08)).toBe(600);
    expect(Math.max(...seen.E10)).toBe(1300);
    expect(Math.min(...seen.E11)).toBe(RUSH_STEPS.at(-1));
    expect(Math.min(...seen.E19)).toBe(650);
    for (const list of Object.values(seen)) expect(Math.min(...list)).toBeGreaterThanOrEqual(TEMPO.minIntervalMs);
  });

  test('E12：巨大化中は当たり判定も広がる', () => {
    const { e, ev } = withEvent('E12');
    advance(e, ev.effectStart - e.time + 10);
    settle(e);
    advanceToBeat(e);
    expect(e.bell.scale()).toBe(1.6);
    expect(e.tap(FIELD.centerX + FIELD.bellHitRadius + 30, FIELD.bellY)).toBe('PERFECT');
  });

  test('E13：成功が足りないまま7打過ぎると爆発（失敗・煩悩+12%）', () => {
    const { e, ev } = withEvent('E13');
    advance(e, ev.effectStart - e.time);
    let n = 0;
    while (ev.status !== 'ended') {
      advanceToBeat(e);
      if (n++ % 2 === 0) tapBell(e); // 半分しか叩かない
      else advance(e, 300);
    }
    expect(e.eventLog.at(-1)).toMatchObject({ id: 'E13', result: 'fail' });
  });

  test('E14：お年玉を取ると煩悩が減る。取り逃してもペナルティなし', () => {
    const a = withEvent('E14');
    a.e.score.gauge = 40;
    advance(a.e, a.ev.effectStart - a.e.time + 600);
    const g = a.e.score.gauge;
    grabBonus(a.e);
    advance(a.e, 20);
    expect(a.e.eventLog.at(-1)).toMatchObject({ id: 'E14', result: 'success' });
    expect(a.e.score.gauge).toBe(g - 15);
    const b = withEvent('E14');
    b.e.score.gauge = 40;
    playThrough(b.e, 5000, () => b.ev.status === 'ended');
    // 取らなかった（playThrough は取る）ケース：直接確認
    const c = withEvent('E14');
    c.e.score.gauge = 40;
    while (c.ev.status !== 'ended') {
      const beat = c.e.beatTime;
      advanceToBeat(c.e);
      if (beat === c.e.beatTime) tapBell(c.e);
    }
    expect(c.e.eventLog.at(-1)).toMatchObject({ id: 'E14', result: 'fail' });
    expect(c.e.score.gauge).toBeLessThanOrEqual(40);
  });

  test('E15：判定の時間帯には、予告した場所で鐘が止まっている', () => {
    const { e, ev } = withEvent('E15');
    advance(e, ev.effectStart - e.time + 20);
    settle(e);
    for (let i = 0; i < 6; i++) {
      const stop = e.bellGhostX!;
      advanceToBeat(e, -180);
      expect(e.bell.x(e.time)).toBeCloseTo(stop, 5);
      advanceToBeat(e);
      expect(tapBell(e)).toBe('PERFECT');
    }
  });

  test('E16：輪っかが消え、住職のかけ声が合図になる', () => {
    const { e, ev } = withEvent('E16');
    advance(e, ev.effectStart - e.time + 10);
    advanceToBeat(e, -50);
    expect(e.view().ring).toBeNull();
    const v = e.view().visuals.find((x) => x.kind === 'clones') as any;
    expect(v.count[v.real]).toBe('ドン！');
    expect(v.count.filter((c: string) => c === 'ドン！')).toHaveLength(1);
  });
});

describe('ボス：煩悩大王（GAME_SPEC 9）', () => {
  function playBoss(opts: { hitBeam?: boolean } = {}) {
    const { e, ev } = withEvent('E20');
    const boss = ev as BossEvent;
    const start = e.time;
    let beamHit = false;
    while (boss.status !== 'ended') {
      const b = e.beatTime;
      if (opts.hitBeam && !beamHit && boss.stage === 0) {
        const beam = (boss as any).beams[0];
        if (beam !== undefined && e.time < beam) {
          advance(e, beam - e.time);
          expect(tapBell(e)).toBe('flying');
          beamHit = true;
          continue;
        }
      }
      advanceToBeat(e);
      if (b === e.beatTime) tapBell(e);
    }
    return { e, boss, ms: e.time - start };
  }

  test('3段階すべて成功で撃破（+5,000）。全体で10〜15秒', () => {
    const before = withEvent('E20').e.score.score;
    const { e, boss, ms } = playBoss();
    expect(boss.okCount).toBe(3);
    expect(e.eventLog.at(-1)).toMatchObject({ id: 'E20', result: 'success' });
    expect(e.score.score - before).toBeGreaterThanOrEqual(5000);
    expect(ms).toBeGreaterThanOrEqual(10000);
    expect(ms).toBeLessThanOrEqual(15000);
    expect(e.result().bossStages).toBe(3);
  });

  test('ビームの瞬間に叩くと被弾 → その段階は失敗。2段階成功で部分報酬', () => {
    const { e, boss } = playBoss({ hitBeam: true });
    expect(boss.okCount).toBe(2);
    expect(boss.results[0]).toBe(false);
    expect(e.eventLog.at(-1)).toMatchObject({ id: 'E20', result: 'partial' });
    expect(BOSS_REWARDS[2]).toBe(2000);
    expect(e.score.gauge).toBe(0); // 部分報酬では煩悩は増えない
  });

  test('通しプレイで第三部に1回だけ出る', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const r = autoPlay(new GameEngine({ seed }));
      const boss = r.events.filter((x) => x.id === 'E20');
      expect(boss).toHaveLength(1);
      expect(boss[0].startedAtHits).toBeGreaterThanOrEqual(75);
      expect(r.bossStages).toBe(3);
    }
  });
});

describe('抽選ルール（GAME_SPEC 7.2・7.4）', () => {
  test('フェーズの区切り', () => {
    expect(phaseForNextHit(0)).toBe(1);
    expect(phaseForNextHit(29)).toBe(1);
    expect(phaseForNextHit(30)).toBe(2);
    expect(phaseForNextHit(74)).toBe(2);
    expect(phaseForNextHit(75)).toBe(3);
  });

  test('第一部は軽いイベントだけ・1つまで', () => {
    const d = new EventDirector(createRng(1));
    const c = d.candidates({ phase: 1, hits: 10, active: [] });
    expect(c.length).toBeGreaterThanOrEqual(5);
    expect(c.every((x) => x.intensity === 1 && x.phaseFrom === 1)).toBe(true);
    expect(d.candidates({ phase: 1, hits: 10, active: [EVENT_DEFINITIONS.E01] })).toEqual([]);
  });

  test('ボスは抽選されない', () => {
    const d = new EventDirector(createRng(1));
    expect(d.candidates({ phase: 3, hits: 80, active: [] }).map((x) => x.id)).not.toContain('E20');
  });

  test('同時発生禁止・強度予算・同じイベントの連続禁止・クールダウン', () => {
    const d = new EventDirector(createRng(1));
    const withSleep = d.candidates({ phase: 2, hits: 40, active: [EVENT_DEFINITIONS.E03] }).map((x) => x.id);
    expect(withSleep).not.toContain('E02');
    expect(withSleep).not.toContain('E18');
    expect(withSleep).not.toContain('E08'); // 入力不能 × 高速
    expect(withSleep).toContain('E05');
    d.markStarted('E05', 40);
    expect(d.candidates({ phase: 3, hits: 50, active: [] }).map((x) => x.id)).not.toContain('E05');
    d.markStarted('E01', 51);
    expect(d.candidates({ phase: 3, hits: 54, active: [] }).map((x) => x.id)).not.toContain('E05');
    expect(d.candidates({ phase: 3, hits: 56, active: [] }).map((x) => x.id)).toContain('E05');
    const d2 = new EventDirector(createRng(2));
    expect(d2.candidates({ phase: 2, hits: 40, active: [EVENT_DEFINITIONS.E05] }).map((x) => x.intensity)).not.toContain(2);
  });

  test('候補が0件ならイベントなし（クラッシュしない）', () => {
    const d = new EventDirector(createRng(1));
    expect(d.draw({ phase: 1, hits: 10, active: [EVENT_DEFINITIONS.E18] })).toBeNull();
  });

  test('公平性：入力不能と高速入力は重ならない。重イベントには見た目だけのイベントしか重ならない', () => {
    const defs = EVENT_IDS.map((id) => EVENT_DEFINITIONS[id]);
    for (const a of defs)
      for (const b of defs) {
        if (!canCoexist(a, b)) continue;
        expect(a.tags.includes('blocker') && b.tags.includes('fast')).toBe(false);
        if (a.intensity === 3) expect(b.tags.every((t) => t === 'flip' || t === 'visibility')).toBe(true);
        expect(a.tags.includes('boss') || b.tags.includes('boss')).toBe(false);
        expect(a.tags.includes('visibility') && b.tags.includes('visibility')).toBe(false);
      }
  });

  test('通しプレイ中、禁止の組み合わせ・上限・予算を一度も破らない（GAME_SPEC 19-11）', () => {
    let overlaps = 0;
    for (let seed = 1; seed <= 40; seed++) {
      const e = new GameEngine({ seed });
      const orig = e.update.bind(e);
      e.update = (dt: number) => {
        orig(dt);
        const act = e.events.filter((x) => x.status !== 'ended').map((x) => x.def);
        if (act.length >= 2) overlaps++;
        expect(act.length).toBeLessThanOrEqual(2);
        if (act.length === 2) {
          expect(canCoexist(act[0], act[1])).toBe(true);
          expect(act[0].intensity + act[1].intensity).toBeLessThanOrEqual(4);
        }
      };
      expect(autoPlay(e).cleared).toBe(true);
    }
    expect(overlaps).toBeGreaterThan(0);
  });

  test('20種類すべてが、いずれかのプレイで出る', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) autoPlay(new GameEngine({ seed })).events.forEach((x) => seen.add(x.id));
    expect([...seen].sort()).toEqual([...EVENT_IDS].sort());
  });
});

describe('難易度の微調整（GAME_SPEC 6.1）', () => {
  test('調子の判定', () => {
    expect(judgePressure({ gauge: 70, recentMissRate: 0, eventFailStreak: 0 })).toBe('struggling');
    expect(judgePressure({ gauge: 10, recentMissRate: 0.5, eventFailStreak: 0 })).toBe('struggling');
    expect(judgePressure({ gauge: 10, recentMissRate: 0, eventFailStreak: 2 })).toBe('struggling');
    expect(judgePressure({ gauge: 5, recentMissRate: 0, eventFailStreak: 0 })).toBe('cruising');
    expect(judgePressure({ gauge: 30, recentMissRate: 0.1, eventFailStreak: 0 })).toBe('normal');
  });

  test('苦戦中は次のイベントまでの間が空き、予算が減る', () => {
    const a = new EventDirector(createRng(7));
    const b = new EventDirector(createRng(7));
    a.setCondition({ gauge: 30, recentMissRate: 0.1, eventFailStreak: 0 });
    b.setCondition({ gauge: 80, recentMissRate: 0.1, eventFailStreak: 0 });
    a.scheduleNext(40, 2, false);
    b.scheduleNext(40, 2, false);
    expect(b.nextAt - a.nextAt).toBe(3);
    // 第二部の予算3 → 2：軽(1)が出ている間に中(2)は重ならない
    const withLight = b.candidates({ phase: 2, hits: 40, active: [EVENT_DEFINITIONS.E06], budgetPenalty: 1 });
    expect(withLight.some((x) => x.intensity === 2)).toBe(false);
    expect(a.candidates({ phase: 2, hits: 40, active: [EVENT_DEFINITIONS.E06] }).some((x) => x.intensity === 2)).toBe(true);
  });

  test('デイリーチャレンジ用（adaptive: false）では調子による補正をしない。同じ入力なら同じ展開', () => {
    const d = new EventDirector(createRng(1), false);
    d.setCondition({ gauge: 90, recentMissRate: 0.8, eventFailStreak: 3 });
    expect(d.pressure).toBe('normal');
    const run = () => autoPlay(new GameEngine({ seed: 31, adaptive: false }), { missEvery: 7 });
    expect(run()).toEqual(run());
  });
});
