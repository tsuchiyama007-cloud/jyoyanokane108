/**
 * 収集要素（GAME_SPEC 12）：住職・鐘・称号の一覧と解放条件。
 * 収集は見た目だけ（ゲームの性能は変わらない）。
 * 住職と称号の条件は GAME_SPEC 12.1・12.3 のとおり。鐘の条件と「隠し条件」「特別な高難度条件」は仮決め（SPEC_NOTES N-21）。
 */
import type { EventId } from '../game/events/types';
import type { SaveData } from '../save/saveData';

export type MonkId = 'normal' | 'muscle' | 'gold' | 'cat' | 'robo' | 'maou';
export type BellId = 'normal' | 'gold' | 'giant' | 'wood' | 'space' | 'plastic' | 'mame' | 'nigeru';
export type TitleId = 'mamire' | 'shoshinsha' | 'tatsujin' | 'hakaishin' | 'nebosuke' | 'mochi' | 'zero' | 'kami';

export interface Item<Id extends string> {
  id: Id;
  name: string;
  /** 解放条件の説明（隠し条件は未解放のあいだ「？？？」と表示する） */
  condition: string;
  hidden?: boolean;
  description: string;
  /** 解放されたか */
  check: (s: SaveData) => boolean;
  /** 進み具合 [いま, 目標]（表示用。なければ出さない） */
  progress?: (s: SaveData) => [number, number];
}

const ev = (s: SaveData, id: EventId) => s.eventStats[id] ?? { seen: 0, success: 0, fail: 0 };

export const MONKS: Item<MonkId>[] = [
  { id: 'normal', name: '普通の住職', condition: '最初から', description: 'いつもニコニコ、近所の和尚さん。', check: () => true },
  {
    id: 'muscle', name: '筋肉住職', condition: '50コンボを達成', description: '修行で鍛えた二の腕で、鐘もびっくり。',
    check: (s) => s.maxCombo >= 50, progress: (s) => [Math.min(s.maxCombo, 50), 50],
  },
  {
    id: 'gold', name: '金ピカ住職', condition: '累計 100,000点', description: '煩悩を集めすぎて金色に。ありがたい…？',
    check: (s) => s.totalScore >= 100000, progress: (s) => [Math.min(s.totalScore, 100000), 100000],
  },
  {
    id: 'cat', name: 'ネコ住職', condition: '「猫乱入」を10回攻略', description: '猫と仲良くなりすぎた住職。語尾がにゃ。',
    check: (s) => ev(s, 'E18').success >= 10, progress: (s) => [Math.min(ev(s, 'E18').success, 10), 10],
  },
  {
    id: 'robo', name: 'ロボ住職', condition: '108回クリアを10回', description: '正確無比。でも涙もろい。',
    check: (s) => s.totalClears >= 10, progress: (s) => [Math.min(s.totalClears, 10), 10],
  },
  {
    id: 'maou', name: '魔王住職', condition: '煩悩大王を3回撃破', hidden: true, description: '煩悩大王を倒し続けた結果、自分が大王に。',
    check: (s) => s.bossDefeats >= 3, progress: (s) => [Math.min(s.bossDefeats, 3), 3],
  },
];

export const BELLS: Item<BellId>[] = [
  { id: 'normal', name: '普通の鐘', condition: '最初から', description: '由緒正しい青銅の鐘。', check: () => true },
  {
    id: 'gold', name: '金の鐘', condition: 'PERFECT 累計500回', description: 'まぶしすぎて煩悩も逃げ出す。',
    check: (s) => s.totalPerfect >= 500, progress: (s) => [Math.min(s.totalPerfect, 500), 500],
  },
  {
    id: 'giant', name: '巨大鐘', condition: '「鐘が巨大化」を5回攻略', description: 'ふつうより少し大きい（判定は同じ）。',
    check: (s) => ev(s, 'E12').success >= 5, progress: (s) => [Math.min(ev(s, 'E12').success, 5), 5],
  },
  {
    id: 'wood', name: '木製の鐘', condition: '10回プレイ', description: 'コーンと軽やかな音（の気持ち）。',
    check: (s) => s.totalPlays >= 10, progress: (s) => [Math.min(s.totalPlays, 10), 10],
  },
  {
    id: 'space', name: '宇宙鐘', condition: '「鐘が宇宙へ」を5回攻略', description: '一度宇宙へ行って帰ってきた鐘。',
    check: (s) => ev(s, 'E04').success >= 5, progress: (s) => [Math.min(ev(s, 'E04').success, 5), 5],
  },
  {
    id: 'plastic', name: 'プラスチック鐘', condition: 'ゲームオーバー5回', description: '落としても割れない、やさしい鐘。',
    check: (s) => s.totalGameOvers >= 5, progress: (s) => [Math.min(s.totalGameOvers, 5), 5],
  },
  {
    id: 'mame', name: '豆サイズの鐘', condition: '1分40秒以内にクリア', description: '小さく見えるけど判定は同じ。',
    check: (s) => s.bestClearTimeMs !== null && s.bestClearTimeMs <= 100000,
  },
  {
    id: 'nigeru', name: '逃げる鐘', condition: '「鐘が逃げる」「鐘が逃げ回る」を合わせて10回攻略', description: '足が生えた。たまに逃げたそう。',
    check: (s) => ev(s, 'E01').success + ev(s, 'E15').success >= 10,
    progress: (s) => [Math.min(ev(s, 'E01').success + ev(s, 'E15').success, 10), 10],
  },
];

export const TITLES: Item<TitleId>[] = [
  { id: 'mamire', name: '煩悩まみれ', condition: '初めてゲームオーバー', description: 'ここから始まる煩悩との戦い。', check: (s) => s.totalGameOvers >= 1 },
  { id: 'shoshinsha', name: '煩悩初心者', condition: '煩悩ゲージ100%に到達', description: '大爆発も経験のうち。', check: (s) => s.fullGaugeCount >= 1 },
  { id: 'tatsujin', name: '除夜の達人', condition: '108回クリア', description: '今年の煩悩、すべて消し去った！', check: (s) => s.totalClears >= 1 },
  {
    id: 'hakaishin', name: '鐘の破壊神', condition: 'PERFECT 累計100回', description: '鐘が心配になるレベル。',
    check: (s) => s.totalPerfect >= 100, progress: (s) => [Math.min(s.totalPerfect, 100), 100],
  },
  { id: 'nebosuke', name: '寝坊助住職', condition: '「住職居眠り」に失敗', description: '起きるまで待てなかった…。', check: (s) => ev(s, 'E03').fail >= 1 },
  {
    id: 'mochi', name: '餅の犠牲者', condition: '「巨大餅襲来」に累計10回失敗', description: '餅は友達。でも邪魔。',
    check: (s) => ev(s, 'E02').fail >= 10, progress: (s) => [Math.min(ev(s, 'E02').fail, 10), 10],
  },
  { id: 'zero', name: '煩悩ゼロ', condition: 'ノーミスでクリア', description: 'MISS 0回。煩悩、完全消滅。', check: (s) => s.noMissClears >= 1 },
  {
    id: 'kami', name: '神を超えし者', condition: '108回すべてPERFECTでクリアし、煩悩大王も撃破', hidden: true,
    description: '人の域を超えた鐘さばき。', check: (s) => s.godClears >= 1,
  },
];

export type Unlock = { kind: 'monk'; item: Item<MonkId> } | { kind: 'bell'; item: Item<BellId> } | { kind: 'title'; item: Item<TitleId> };

/** 条件を満たしたものを解放する。同じものは2回解放しない（GAME_SPEC 12.3「重複獲得を防ぐ」） */
export function evaluateUnlocks(s: SaveData): { data: SaveData; unlocks: Unlock[] } {
  const unlocks: Unlock[] = [];
  const monks = [...s.unlocked.monks];
  const bells = [...s.unlocked.bells];
  const titles = [...s.unlocked.titles];
  for (const m of MONKS) if (!monks.includes(m.id) && m.check(s)) { monks.push(m.id); unlocks.push({ kind: 'monk', item: m }); }
  for (const b of BELLS) if (!bells.includes(b.id) && b.check(s)) { bells.push(b.id); unlocks.push({ kind: 'bell', item: b }); }
  for (const t of TITLES) if (!titles.includes(t.id) && t.check(s)) { titles.push(t.id); unlocks.push({ kind: 'title', item: t }); }
  return { data: { ...s, unlocked: { monks, bells, titles } }, unlocks };
}
