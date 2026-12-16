/**
 * セーブデータの形と、読み込み・移行・更新の処理（GAME_SPEC 14）。
 * ここは保存先（AsyncStorage）に触らない純粋な関数だけなので、テストしやすい。
 *
 * 版の履歴
 *   1：Phase 1（記録・設定）
 *   2：Phase 2（累計スコア・イベントごとの記録・収集・着せ替え・音量）
 *   3：Phase 3（デイリーチャレンジの挑戦回数・ランキングへの参加設定）
 */
import type { EventId } from '../game/events/types';
import type { GameResult } from '../game/GameEngine';
import { BELLS, evaluateUnlocks, MONKS, TITLES, type BellId, type MonkId, type TitleId, type Unlock } from '../collection/items';

export const SAVE_VERSION = 3;

export interface Settings {
  /** 振動（GAME_SPEC 15.2：OFF にできること） */
  vibration: boolean;
  /** 効果音の音量 0〜1 */
  volume: number;
  /** 画面のゆれ（MISS のとき） */
  shake: boolean;
  /** オンラインランキングに記録を送る */
  ranking: boolean;
}

export interface DailyState {
  /** 'YYYY-MM-DD'（日本時間） */
  challengeId: string;
  /** その日に始めた回数 */
  used: number;
  /** その日の最高スコア */
  best: number;
}

export interface EventStat {
  seen: number;
  success: number;
  fail: number;
}

export interface SaveData {
  version: number;
  /** 初回の遊び方表示を見たか */
  tutorialDone: boolean;
  totalPlays: number;
  totalClears: number;
  totalGameOvers: number;
  bestScore: number;
  /** 最速クリア（ミリ秒）。まだクリアしていなければ null */
  bestClearTimeMs: number | null;
  totalScore: number;
  totalPerfect: number;
  totalGood: number;
  totalMiss: number;
  maxCombo: number;
  /** 煩悩ゲージ100%になった回数 */
  fullGaugeCount: number;
  /** ノーミスクリアの回数 */
  noMissClears: number;
  /** 全部 PERFECT でクリアし、さらにボスを撃破した回数 */
  godClears: number;
  bossDefeats: number;
  eventStats: Partial<Record<EventId, EventStat>>;
  unlocked: { monks: MonkId[]; bells: BellId[]; titles: TitleId[] };
  selected: { monk: MonkId; bell: BellId };
  /** コレクション画面で見たもの（「NEW」表示を消すため）。'monk:muscle' 'event:E01' など */
  viewed: string[];
  daily: DailyState | null;
  settings: Settings;
}

export function defaultSave(): SaveData {
  return {
    version: SAVE_VERSION,
    tutorialDone: false,
    totalPlays: 0,
    totalClears: 0,
    totalGameOvers: 0,
    bestScore: 0,
    bestClearTimeMs: null,
    totalScore: 0,
    totalPerfect: 0,
    totalGood: 0,
    totalMiss: 0,
    maxCombo: 0,
    fullGaugeCount: 0,
    noMissClears: 0,
    godClears: 0,
    bossDefeats: 0,
    eventStats: {},
    unlocked: { monks: ['normal'], bells: ['normal'], titles: [] },
    selected: { monk: 'normal', bell: 'normal' },
    viewed: [],
    daily: null,
    settings: { vibration: true, volume: 0.7, shake: true, ranking: true },
  };
}

const num = (v: unknown, fallback: number) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 ? Math.floor(v) : fallback);
const obj = (v: unknown): Record<string, unknown> => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Record<string, unknown>) : {});
const ids = <T extends string>(v: unknown, allowed: readonly T[]): T[] =>
  Array.isArray(v) ? [...new Set(v.filter((x): x is T => typeof x === 'string' && (allowed as readonly string[]).includes(x)))] : [];

/**
 * 保存されていた文字列を SaveData にする。
 * 壊れている・形が違う・古い版などのときも、例外を出さずに使える値を返す（起動不能にしない）。
 * 古い版（1）のデータは、記録を引き継いだまま版2に移行する。
 */
export function parseSave(raw: string | null | undefined): { data: SaveData; recovered: boolean } {
  const base = defaultSave();
  if (raw == null || raw === '') return { data: base, recovered: false };
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { data: base, recovered: true };
  }
  if (typeof parsed !== 'object' || parsed === null || Array.isArray(parsed)) return { data: base, recovered: true };
  const o = parsed as Record<string, unknown>;
  const settings = obj(o.settings);
  const unlocked = obj(o.unlocked);
  const selected = obj(o.selected);
  const stats: SaveData['eventStats'] = {};
  for (const [k, v] of Object.entries(obj(o.eventStats))) {
    if (!/^E(0[1-9]|1\d|20)$/.test(k)) continue;
    const s = obj(v);
    stats[k as EventId] = { seen: num(s.seen, 0), success: num(s.success, 0), fail: num(s.fail, 0) };
  }
  const monks = ids(unlocked.monks, MONKS.map((m) => m.id));
  const bells = ids(unlocked.bells, BELLS.map((b) => b.id));
  const data: SaveData = {
    version: SAVE_VERSION,
    tutorialDone: o.tutorialDone === true,
    totalPlays: num(o.totalPlays, 0),
    totalClears: num(o.totalClears, 0),
    // 版1には無い：クリアしなかったプレイはゲームオーバーとして数える
    totalGameOvers: num(o.totalGameOvers, Math.max(0, num(o.totalPlays, 0) - num(o.totalClears, 0))),
    bestScore: num(o.bestScore, 0),
    bestClearTimeMs: o.bestClearTimeMs == null ? null : num(o.bestClearTimeMs, 0) || null,
    // 版1には無い：分からないので自己ベストを下限として入れる
    totalScore: num(o.totalScore, num(o.bestScore, 0)),
    totalPerfect: num(o.totalPerfect, 0),
    totalGood: num(o.totalGood, 0),
    totalMiss: num(o.totalMiss, 0),
    maxCombo: num(o.maxCombo, 0),
    fullGaugeCount: num(o.fullGaugeCount, 0),
    noMissClears: num(o.noMissClears, 0),
    godClears: num(o.godClears, 0),
    bossDefeats: num(o.bossDefeats, 0),
    eventStats: stats,
    unlocked: {
      monks: monks.includes('normal') ? monks : ['normal', ...monks],
      bells: bells.includes('normal') ? bells : ['normal', ...bells],
      titles: ids(unlocked.titles, TITLES.map((t) => t.id)),
    },
    selected: { monk: 'normal', bell: 'normal' },
    viewed: Array.isArray(o.viewed) ? o.viewed.filter((x): x is string => typeof x === 'string').slice(0, 500) : [],
    daily: parseDaily(o.daily),
    settings: {
      vibration: typeof settings.vibration === 'boolean' ? settings.vibration : true,
      volume: typeof settings.volume === 'number' && settings.volume >= 0 && settings.volume <= 1 ? settings.volume : 0.7,
      shake: typeof settings.shake === 'boolean' ? settings.shake : true,
      ranking: typeof settings.ranking === 'boolean' ? settings.ranking : true,
    },
  };
  // 選んでいた着せ替えが解放済みでなければ、ふつうに戻す
  if (typeof selected.monk === 'string' && data.unlocked.monks.includes(selected.monk as MonkId)) data.selected.monk = selected.monk as MonkId;
  if (typeof selected.bell === 'string' && data.unlocked.bells.includes(selected.bell as BellId)) data.selected.bell = selected.bell as BellId;
  // 版1からの移行：条件を満たしているものは解放しておく
  const { data: withUnlocks } = evaluateUnlocks(data);
  return { data: withUnlocks, recovered: false };
}

function parseDaily(v: unknown): DailyState | null {
  const d = obj(v);
  if (typeof d.challengeId !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(d.challengeId)) return null;
  return { challengeId: d.challengeId, used: Math.min(num(d.used, 0), 99), best: num(d.best, 0) };
}

/** その日のデイリーチャレンジの状態（日付が変わっていれば0回から） */
export function dailyFor(save: SaveData, challengeId: string): DailyState {
  return save.daily && save.daily.challengeId === challengeId ? save.daily : { challengeId, used: 0, best: 0 };
}

export interface RecordUpdate {
  data: SaveData;
  newBestScore: boolean;
  newBestTime: boolean;
  /** このプレイで新しく解放されたもの（リザルトで通知する） */
  unlocks: Unlock[];
}

/** 1プレイの結果を記録に足し、解放を判定する */
export function applyResult(save: SaveData, r: GameResult): RecordUpdate {
  const newBestScore = r.score > save.bestScore;
  const newBestTime = r.cleared && r.clearTimeMs !== null && (save.bestClearTimeMs === null || r.clearTimeMs < save.bestClearTimeMs);
  const eventStats: SaveData['eventStats'] = { ...save.eventStats };
  for (const ev of r.events) {
    const s = { ...(eventStats[ev.id] ?? { seen: 0, success: 0, fail: 0 }) };
    s.seen++;
    if (ev.result === 'success' || ev.result === 'partial') s.success++;
    if (ev.result === 'fail') s.fail++;
    eventStats[ev.id] = s;
  }
  const bossDefeated = r.bossStages === 3;
  const next: SaveData = {
    ...save,
    totalPlays: save.totalPlays + 1,
    totalClears: save.totalClears + (r.cleared ? 1 : 0),
    totalGameOvers: save.totalGameOvers + (r.cleared ? 0 : 1),
    bestScore: Math.max(save.bestScore, r.score),
    bestClearTimeMs: newBestTime ? r.clearTimeMs : save.bestClearTimeMs,
    totalScore: save.totalScore + r.score,
    totalPerfect: save.totalPerfect + r.perfect,
    totalGood: save.totalGood + r.good,
    totalMiss: save.totalMiss + r.miss,
    maxCombo: Math.max(save.maxCombo, r.maxCombo),
    fullGaugeCount: save.fullGaugeCount + (r.reachedFullGauge ? 1 : 0),
    noMissClears: save.noMissClears + (r.cleared && r.miss === 0 ? 1 : 0),
    godClears: save.godClears + (r.cleared && r.perfect === 108 && r.good === 0 && r.miss === 0 && bossDefeated ? 1 : 0),
    bossDefeats: save.bossDefeats + (bossDefeated ? 1 : 0),
    eventStats,
  };
  const { data, unlocks } = evaluateUnlocks(next);
  return { data, newBestScore, newBestTime, unlocks };
}
