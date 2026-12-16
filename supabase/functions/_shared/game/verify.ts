// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * ランキングに送る記録の形と、その検証（GAME_SPEC 13.3 不正対策）。
 * サーバー（supabase/functions）は、このファイルを含む src/game をそのまま使う（scripts/sync-server.js でコピー）。
 *
 * 検証のしかた：送られてきた「入力の記録」で、同じシードのゲームをサーバーで最初から再現し、
 * 再現した結果と申告された結果が完全に一致したときだけ受け付ける。点数は再現した値を使う（申告値は信用しない）。
 */
import { ENGINE } from './config.ts';
import { challengeIdFor, createDailyEngine, isChallengeId } from './daily.ts';
import { GameEngine, type GameResult } from './GameEngine.ts';

export const SUBMISSION_FORMAT = 1;

export type GameMode = 'normal' | 'daily';

/** 申告された結果（サーバーで再現した結果と比べる） */
export interface Claimed {
  score: number;
  hits: number;
  perfect: number;
  good: number;
  miss: number;
  maxCombo: number;
  cleared: boolean;
  clearTimeMs: number | null;
}

export interface Submission {
  format: number;
  engineVersion: number;
  /** 同じ記録を2回送っても1回分になるようにする ID */
  submissionId: string;
  playerId: string;
  /** 端末だけが知っている合言葉（他人のIDで送れないように） */
  secret: string;
  mode: GameMode;
  challengeId: string | null;
  seed: number;
  inputs: number[];
  claimed: Claimed;
  pauseCount: number;
  pausedMs: number;
  appVersion: string;
  playedAt: string;
}

export const LIMITS = {
  maxInputs: 1500,
  /** 1秒あたりのタップの上限（これを超える連打は人の操作と見なさない） */
  maxTapsPerSecond: 16,
  /** クリアタイムの下限（これより速いクリアは不可能） */
  minClearTimeMs: 50000,
  maxPlayTimeMs: 30 * 60 * 1000,
  maxPausedMs: 6 * 60 * 60 * 1000,
  maxPauseCount: 500,
  /** デイリーチャレンジは、その日と次の日まで受け付ける（電波がなくて後から送る場合のため） */
  dailyGraceDays: 1,
} as const;

export type Rejection =
  | 'bad_format'
  | 'old_version'
  | 'bad_challenge'
  | 'too_fast_input'
  | 'not_finished'
  | 'mismatch'
  | 'impossible';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const isInt = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max;
const isNum = (v: unknown, min: number, max: number) => typeof v === 'number' && Number.isFinite(v) && v >= min && v <= max;

/** 形のチェック（壊れた・悪意のあるデータを先にはじく） */
export function checkShape(s: unknown): s is Submission {
  if (typeof s !== 'object' || s === null) return false;
  const o = s as Record<string, unknown>;
  const c = o.claimed as Record<string, unknown> | undefined;
  if (!c || typeof c !== 'object') return false;
  if (!isInt(o.format, 0, 1000) || !isInt(o.engineVersion, 0, 1000)) return false;
  if (typeof o.submissionId !== 'string' || !UUID.test(o.submissionId)) return false;
  if (typeof o.playerId !== 'string' || !UUID.test(o.playerId)) return false;
  if (typeof o.secret !== 'string' || o.secret.length < 32 || o.secret.length > 128) return false;
  if (o.mode !== 'normal' && o.mode !== 'daily') return false;
  if (o.mode === 'daily' && !isChallengeId(o.challengeId)) return false;
  if (o.mode === 'normal' && o.challengeId !== null) return false;
  if (!isInt(o.seed, 0, 0xffffffff)) return false;
  if (!Array.isArray(o.inputs) || o.inputs.length % 4 !== 0 || o.inputs.length > LIMITS.maxInputs * 4) return false;
  if (!isInt(o.pauseCount, 0, LIMITS.maxPauseCount) || !isNum(o.pausedMs, 0, LIMITS.maxPausedMs)) return false;
  if (typeof o.appVersion !== 'string' || o.appVersion.length > 20) return false;
  if (typeof o.playedAt !== 'string' || o.playedAt.length > 40) return false;
  for (const k of ['score', 'hits', 'perfect', 'good', 'miss', 'maxCombo'] as const) if (!isInt(c[k], 0, 10_000_000)) return false;
  if (typeof c.cleared !== 'boolean' || !(c.clearTimeMs === null || isNum(c.clearTimeMs, 0, LIMITS.maxPlayTimeMs))) return false;
  // 入力：step は増えていく整数、d は 0〜50、x・y は画面の範囲
  let last = -1;
  for (let i = 0; i < o.inputs.length; i += 4) {
    const [st, d, x, y] = o.inputs.slice(i, i + 4) as unknown[];
    if (!isInt(st, 0, LIMITS.maxPlayTimeMs / ENGINE.stepMs + 2000) || (st as number) < last) return false;
    if (!isNum(d, 0, 50) || !isNum(x, -100, 500) || !isNum(y, -100, 700)) return false;
    last = st as number;
  }
  return true;
}

/** 入力の記録からゲームを再現する */
export function replay(mode: GameMode, seed: number, challengeId: string | null, inputs: readonly number[]): GameResult & { finished: boolean } {
  const e = mode === 'daily' ? createDailyEngine(challengeId!) : new GameEngine({ seed });
  for (let i = 0; i < inputs.length && !e.isOver; i += 4) e.replayInput(inputs[i], inputs[i + 1], inputs[i + 2], inputs[i + 3]);
  // 最後の入力のあとも、終わるまで進める（見逃しでのゲームオーバーなど）
  const lastStep = inputs.length ? inputs[inputs.length - 4] : 0;
  e.replayIdle(lastStep * ENGINE.stepMs + 5 * 60 * 1000);
  return { ...e.result(), finished: e.isOver };
}

/** 1秒間のタップ数の最大 */
export function maxTapsPerSecond(inputs: readonly number[]): number {
  const times: number[] = [];
  for (let i = 0; i < inputs.length; i += 4) times.push(inputs[i] * ENGINE.stepMs + inputs[i + 1]);
  let max = 0;
  let j = 0;
  for (let i = 0; i < times.length; i++) {
    while (times[i] - times[j] >= 1000) j++;
    max = Math.max(max, i - j + 1);
  }
  return max;
}

export type Verdict =
  | { ok: true; result: GameResult; seed: number; challengeId: string | null }
  | { ok: false; reason: Rejection; detail?: string };

/**
 * 記録を検証する。now はサーバーの現在時刻（デイリーチャレンジの日付の確認に使う）
 */
export function verifySubmission(s: unknown, now: Date): Verdict {
  if (!checkShape(s)) return { ok: false, reason: 'bad_format' };
  if (s.format !== SUBMISSION_FORMAT || s.engineVersion !== ENGINE.version) return { ok: false, reason: 'old_version' };

  let seed = s.seed;
  if (s.mode === 'daily') {
    // チャレンジの日付は「今日」か、受付期間内の過去の日だけ。シードはサーバーで決める（申告値は使わない）
    const ok: string[] = [];
    for (let d = 0; d <= LIMITS.dailyGraceDays; d++) ok.push(challengeIdFor(new Date(now.getTime() - d * 86400000)));
    if (!ok.includes(s.challengeId!)) return { ok: false, reason: 'bad_challenge' };
    seed = 0;
  }

  if (maxTapsPerSecond(s.inputs) > LIMITS.maxTapsPerSecond) return { ok: false, reason: 'too_fast_input' };

  const r = replay(s.mode, seed, s.challengeId, s.inputs);
  if (!r.finished) return { ok: false, reason: 'not_finished' };

  const c = s.claimed;
  const same =
    r.score === c.score &&
    r.hits === c.hits &&
    r.perfect === c.perfect &&
    r.good === c.good &&
    r.miss === c.miss &&
    r.maxCombo === c.maxCombo &&
    r.cleared === c.cleared &&
    (r.clearTimeMs ?? null) === (c.clearTimeMs ?? null);
  if (!same) return { ok: false, reason: 'mismatch', detail: `replayed score ${r.score} / claimed ${c.score}` };

  if (r.cleared && (r.clearTimeMs ?? 0) < LIMITS.minClearTimeMs) return { ok: false, reason: 'impossible' };
  if (r.playTimeMs > LIMITS.maxPlayTimeMs) return { ok: false, reason: 'impossible' };
  return { ok: true, result: r, seed: s.mode === 'daily' ? 0 : seed, challengeId: s.challengeId };
}
