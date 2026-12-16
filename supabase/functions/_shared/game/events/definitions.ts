// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * イベント20種類のデータ（GAME_SPEC 8）。
 * 強度・重み・報酬・ペナルティは GAME_SPEC の範囲内で仮に決めた値（SPEC_NOTES.md の N-06）。
 */
import { EVENT_SCHEDULE } from '../config.ts';
import type { EventDefinition, EventId, EventTag } from './types.ts';

const W = EVENT_SCHEDULE.warningMs;

type Def = Omit<EventDefinition, 'id' | 'warningMs' | 'cooldownHits' | 'successGauge'> &
  Partial<Pick<EventDefinition, 'warningMs' | 'cooldownHits' | 'successGauge'>>;

const RAW: Record<EventId, Def> = {
  E01: {
    name: '鐘が逃げる', description: '鐘が左右にぴょんぴょん逃げる。', hint: '点線の場所へ逃げるぞ！',
    phaseFrom: 1, weight: 10, intensity: 1, approxDurationMs: 7000, tags: ['bellMove'],
    inputEffect: 'タップする位置が変わる（移動先は1打前に点線で予告）', successCondition: 'イベント中にMISSしない',
    failGauge: 8, reward: 800,
  },
  E02: {
    name: '巨大餅襲来', description: '巨大な鏡餅が横切って、鐘をふさぐ。', hint: '餅は叩かず、通り過ぎてから！',
    phaseFrom: 2, weight: 8, intensity: 2, approxDurationMs: 5000, tags: ['rowSweep', 'blocker'],
    inputEffect: '餅が重なっている間は打鐘なし。餅をタップするとMISS', successCondition: 'イベント中にMISSしない',
    failGauge: 8, reward: 1000,
  },
  E03: {
    name: '住職居眠り', description: '住職がこっくりこっくり。起きるまで鐘は鳴らない。', hint: '「!」で起きてから叩こう',
    phaseFrom: 1, weight: 9, intensity: 1, approxDurationMs: 4000, tags: ['blocker', 'monk'],
    inputEffect: '眠っている間は打鐘なし。眠っている間に鐘を叩くとフライング', successCondition: 'フライングせず、起きた後もMISSしない',
    failGauge: 10, reward: 500,
  },
  E04: {
    name: '鐘が宇宙へ', description: '鐘がロケットで宇宙へ！ 地面に落ちる影が目印。', hint: '影（着地点）を叩け！',
    phaseFrom: 2, weight: 8, intensity: 2, approxDurationMs: 6000, tags: ['bellMove'],
    inputEffect: '鐘は空の上。影の場所をタップする（影の移動先は1打前に予告）', successCondition: 'イベント中にMISSしない',
    failGauge: 8, reward: 1000,
  },
  E05: {
    name: '煩悩の誘惑', description: 'ケーキやゲーム機が「タップして〜」と誘ってくる。', hint: '鐘以外はさわらない！',
    phaseFrom: 2, weight: 8, intensity: 2, approxDurationMs: 6000, tags: ['fakes'],
    inputEffect: '偽物のタップ対象が出る。タップするとMISS', successCondition: 'イベント中にMISSしない',
    failGauge: 10, reward: 1200,
  },
  E06: {
    name: '上下逆転', description: '寺も住職も逆さまに！ でも鐘は元の場所。', hint: '光る枠の鐘を叩けばOK',
    phaseFrom: 1, weight: 7, intensity: 1, approxDurationMs: 6000, tags: ['flip'],
    inputEffect: '背景と演出が上下反転（鐘の位置と判定は変わらない）', successCondition: 'イベント中にMISSしない',
    failGauge: 5, reward: 600,
  },
  E07: {
    name: '鐘が分裂', description: '鐘が3つに！ 本物には★の印。', hint: '★の付いた本物だけ叩け！',
    phaseFrom: 2, weight: 8, intensity: 2, approxDurationMs: 6500, tags: ['bellMove', 'fakes'],
    inputEffect: '偽物の鐘をタップするとMISS。本物の移動先は1打前に★で予告', successCondition: 'イベント中にMISSしない',
    failGauge: 10, reward: 1200,
  },
  E08: {
    name: '住職スーパー化', description: '住職が金色に輝き、テンポアップを要求してくる。', hint: 'テンポUP！ 輪っかに合わせろ',
    phaseFrom: 2, weight: 7, intensity: 2, approxDurationMs: 5000, tags: ['tempo', 'fast', 'monk'],
    inputEffect: '打鐘の間隔が 0.85秒 → 0.6秒', successCondition: 'イベント中にMISSしない',
    failGauge: 8, reward: 1200,
  },
  E09: {
    name: '鐘が透明化', description: '鐘がすーっと透けていく。輪郭だけが頼り。', hint: '輪郭と影を目印に！',
    phaseFrom: 1, weight: 7, intensity: 1, approxDurationMs: 6000, tags: ['visibility'],
    inputEffect: '鐘が薄くなる（輪郭・影・輪っかは残る）', successCondition: 'イベント中にMISSしない',
    failGauge: 6, reward: 700,
  },
  E10: {
    name: '超スローモーション', description: '時間がゆ〜っくり流れる。', hint: 'ゆっくりの輪っかに合わせて',
    phaseFrom: 1, weight: 7, intensity: 1, approxDurationMs: 6500, tags: ['tempo'],
    inputEffect: '打鐘の間隔が 0.85秒 → 1.3秒', successCondition: 'イベント中にMISSしない',
    failGauge: 6, reward: 600,
  },
  E11: {
    name: '高速108連打', description: '煩悩が鐘をあおる。どんどん速くなる！（108回が増えるわけではない）', hint: 'だんだん速くなるぞ！',
    phaseFrom: 3, weight: 8, intensity: 3, approxDurationMs: 7500, tags: ['tempo', 'fast'],
    inputEffect: '打鐘の間隔が 0.7 → 0.62 → 0.54 → 0.48秒と短くなる', successCondition: 'イベント中にMISSしない',
    failGauge: 12, reward: 2000,
  },
  E12: {
    name: '鐘が巨大化', description: '鐘がむくむく巨大化！ 画面いっぱいに。', hint: 'でかくてもタイミングはいつも通り',
    phaseFrom: 1, weight: 7, intensity: 1, approxDurationMs: 5000, tags: ['bellSize'],
    inputEffect: '鐘が大きくなる（当たり判定も広がる）', successCondition: 'イベント中にMISSしない',
    failGauge: 5, reward: 600,
  },
  E13: {
    name: '煩悩爆弾', description: '煩悩が爆弾をしかけた！ 導火線が燃え尽きる前に鐘を鳴らせ。', hint: '爆発前に5回鳴らせ！',
    phaseFrom: 2, weight: 8, intensity: 2, approxDurationMs: 6000, tags: ['bomb'],
    inputEffect: '7打のうちに5回成功させる', successCondition: '爆発前に5回成功',
    failGauge: 12, reward: 1500,
  },
  E14: {
    name: 'お年玉降臨', description: '空からお年玉袋が！ 取ると煩悩も少し減る。', hint: 'お年玉袋をタップ！',
    phaseFrom: 1, weight: 5, intensity: 1, approxDurationMs: 2800, tags: ['bonusTarget'],
    inputEffect: 'お年玉袋をタップするとボーナス（鐘とは別に数える）', successCondition: '消える前にお年玉袋をタップ',
    failGauge: 0, successGauge: -15, reward: 1000, bonus: true,
  },
  E15: {
    name: '鐘が逃げ回る', description: '鐘がビュンビュン逃げ回る。止まる場所は予告される。', hint: '「とまる」の場所を狙え！',
    phaseFrom: 3, weight: 7, intensity: 3, approxDurationMs: 7000, tags: ['bellMove'],
    inputEffect: '鐘が動き回り、打鐘の直前に予告した場所で止まる', successCondition: 'イベント中にMISSしない',
    failGauge: 12, reward: 2000,
  },
  E16: {
    name: '住職分身', description: '住職が3人に！ 本物の「せーの」を見て叩こう。', hint: '数珠が光るのが本物！',
    phaseFrom: 3, weight: 7, intensity: 2, approxDurationMs: 6000, tags: ['cueHide', 'monk'],
    inputEffect: '輪っかが消える。本物の住職のかけ声が合図（偽物はずれたかけ声）', successCondition: 'イベント中にMISSしない',
    failGauge: 10, reward: 1500,
  },
  E17: {
    name: '画面真っ暗', description: '停電！ 鐘の輪郭だけがぼんやり光る。', hint: '光る輪郭を頼りに！',
    phaseFrom: 2, weight: 7, intensity: 1, approxDurationMs: 6000, tags: ['visibility'],
    inputEffect: '背景が暗くなる（鐘の輪郭・輪っか・目印は残る）', successCondition: 'イベント中にMISSしない',
    failGauge: 6, reward: 800,
  },
  E18: {
    name: '猫乱入', description: '猫が鐘の前で寝てしまう。ときどき場所を空けてくれる。', hint: '猫がどいた隙に叩こう',
    phaseFrom: 1, weight: 9, intensity: 1, approxDurationMs: 8000, tags: ['blocker', 'bellAnchor'],
    inputEffect: '猫が鐘の前にいる間は打鐘なし。猫をタップするとMISS', successCondition: 'イベント中にMISSしない',
    failGauge: 8, reward: 800,
  },
  E19: {
    name: '全員で鐘を叩く', description: '参拝客もいっしょに！ 連打ボーナスタイム。', hint: 'みんなのテンポに合わせて！',
    phaseFrom: 2, weight: 5, intensity: 1, approxDurationMs: 6500, tags: ['tempo', 'fast'],
    inputEffect: '打鐘の間隔が 0.65秒。成功1回ごとにボーナス', successCondition: '成功した回数だけボーナス（ペナルティなし）',
    failGauge: 0, reward: 150, bonus: true,
  },
  E20: {
    name: '煩悩大王', description: '煩悩の親玉。3段階の攻撃をしかけてくる終盤のボス。', hint: '攻撃の予告をよく見ろ！',
    phaseFrom: 3, weight: 0, intensity: 3, approxDurationMs: 14000, tags: ['boss'], warningMs: 1200, cooldownHits: 999,
    inputEffect: 'ビーム中は叩かない／鐘のシャッフル／高速連打の3段階', successCondition: '3段階すべて成功で撃破（2段階で部分報酬）',
    failGauge: 10, reward: 5000,
  },
};

export const EVENT_DEFINITIONS = Object.fromEntries(
  (Object.keys(RAW) as EventId[]).map((id) => [
    id,
    { id, warningMs: W, cooldownHits: 15, successGauge: 0, ...RAW[id] } satisfies EventDefinition,
  ]),
) as Record<EventId, EventDefinition>;

export const EVENT_IDS = Object.keys(EVENT_DEFINITIONS) as EventId[];

/** 同時に起きてはいけない札の組み合わせ（GAME_SPEC 7.1「同時発生禁止グループ」、7.5「公平性ルール」） */
export const CONFLICT_PAIRS: ReadonlyArray<[EventTag, EventTag, string]> = [
  ['blocker', 'blocker', '打鐘が止まる時間が長くなりすぎる'],
  ['blocker', 'fast', '入力不能と高速入力を同時にしない（GAME_SPEC 7.5）'],
  ['blocker', 'cueHide', '合図が見えないまま打鐘が止まると分かりにくい'],
  ['tempo', 'tempo', 'テンポの変化が重なる'],
  ['fast', 'cueHide', '高速で合図だけを見るのは難しすぎる'],
  ['bellMove', 'bellMove', '鐘の位置を決めるイベントが2つになる'],
  ['bellMove', 'bellAnchor', '動く鐘と、鐘の前に居座るものが合わない'],
  ['bellMove', 'rowSweep', '動く鐘と、餅の通り道が合わない'],
  ['bellMove', 'bellSize', '巨大な鐘が動くと画面外に出る'],
  ['fakes', 'fakes', '偽物が多すぎて見分けられない'],
  ['fakes', 'rowSweep', '偽物と餅が重なって見分けにくい'],
  ['fakes', 'bellAnchor', '偽物と猫が重なって見分けにくい'],
  ['fakes', 'bellSize', '巨大な鐘が偽物と重なる'],
  ['fakes', 'bonusTarget', '偽物とお年玉が紛らわしい'],
  ['visibility', 'visibility', '見えにくさが重なると鐘を見失う（GAME_SPEC 7.5）'],
  ['visibility', 'cueHide', '鐘も合図も見えにくくなる'],
  ['bellSize', 'rowSweep', '巨大な鐘と餅が重なる'],
  ['bellSize', 'bellAnchor', '巨大な鐘と猫が重なる'],
  ['bellSize', 'bonusTarget', '巨大な鐘がお年玉袋を隠す'],
  ['monk', 'monk', '住職の見た目を使うイベントが2つになる'],
  ['bomb', 'bomb', '爆弾は1つまで'],
];

/** 重イベントと重ねてよい札（同時操作が増えない、見た目だけのもの：GAME_SPEC 7.4） */
const HEAVY_COMPANIONS: ReadonlyArray<EventTag> = ['flip', 'visibility'];

/** 2つのイベントが同時に起きてもよいか */
export function canCoexist(a: EventDefinition, b: EventDefinition): boolean {
  if (a.id === b.id) return false;
  if (a.tags.includes('boss') || b.tags.includes('boss')) return false;
  if (a.intensity === 3 && !b.tags.every((t) => HEAVY_COMPANIONS.includes(t))) return false;
  if (b.intensity === 3 && !a.tags.every((t) => HEAVY_COMPANIONS.includes(t))) return false;
  for (const [x, y] of CONFLICT_PAIRS) {
    if ((a.tags.includes(x) && b.tags.includes(y)) || (a.tags.includes(y) && b.tags.includes(x))) return false;
  }
  return true;
}
