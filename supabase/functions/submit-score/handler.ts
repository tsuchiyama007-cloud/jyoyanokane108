// 記録の受け付け（GAME_SPEC 13.3 不正対策）。
//   1. 形のチェック  2. 本人確認（合言葉）  3. 二重送信・送りすぎ・デイリーの回数の確認
//   4. プレイをサーバーで最初から再現して、申告と完全に一致するか確認  5. 再現した結果を保存
import type { Db, ScoreRow } from '../_shared/db.ts';
import { sha256Hex } from '../_shared/http.ts';
import { checkShape, verifySubmission } from '../_shared/game/verify.ts';
import { playerNameFor } from '../_shared/game/playerName.ts';

export const RATE_LIMIT_PER_HOUR = 60;
export const DAILY_ATTEMPTS = 3;

export interface Reply {
  status: number;
  body: Record<string, unknown>;
}

export async function handleSubmit(body: unknown, db: Db, now: Date): Promise<Reply> {
  if (!checkShape(body)) return { status: 400, body: { ok: false, reason: 'bad_format' } };
  const s = body;

  // 本人確認：初めてのIDなら登録、あれば合言葉のハッシュを照合
  const hash = await sha256Hex(s.secret);
  const player = await db.getPlayer(s.playerId);
  if (player && player.secret_hash !== hash) return { status: 403, body: { ok: false, reason: 'bad_secret' } };

  // 同じ記録の再送は、成功として返す（通信が切れて結果を受け取れなかった場合）
  const existing = await db.findSubmission(s.submissionId);
  if (existing) {
    if (existing.player_id !== s.playerId) return { status: 409, body: { ok: false, reason: 'conflict' } };
    return { status: 200, body: { ok: true, duplicate: true } };
  }

  if (player) {
    const recent = await db.countSince(s.playerId, new Date(now.getTime() - 3600_000).toISOString());
    if (recent >= RATE_LIMIT_PER_HOUR) return { status: 429, body: { ok: false, reason: 'rate_limited' } };
    if (s.mode === 'daily' && (await db.countDaily(s.playerId, s.challengeId!)) >= DAILY_ATTEMPTS) {
      return { status: 429, body: { ok: false, reason: 'daily_limit' } };
    }
  }

  const v = verifySubmission(s, now);
  if (!v.ok) return { status: 422, body: { ok: false, reason: v.reason } };

  if (!player) await db.createPlayer(s.playerId, hash, playerNameFor(s.playerId));

  const r = v.result;
  const row: ScoreRow = {
    submission_id: s.submissionId,
    player_id: s.playerId,
    mode: s.mode,
    challenge_id: v.challengeId,
    seed: s.mode === 'daily' ? 0 : s.seed,
    engine_version: s.engineVersion,
    score: r.score,
    cleared: r.cleared,
    // タップの時刻は 0.1ミリ秒単位なので、保存するときは整数（ミリ秒）にする
    clear_time_ms: r.clearTimeMs === null ? null : Math.max(1, Math.round(r.clearTimeMs)),
    hits: r.hits,
    perfect: r.perfect,
    good: r.good,
    miss: r.miss,
    max_combo: r.maxCombo,
    play_time_ms: Math.round(r.playTimeMs),
    pause_count: s.pauseCount,
    paused_ms: Math.round(s.pausedMs),
    app_version: s.appVersion,
    played_at: Number.isNaN(Date.parse(s.playedAt)) ? null : new Date(s.playedAt).toISOString(),
  };
  const inserted = await db.insertScore(row);
  const board = s.mode === 'daily' ? 'daily' : 'score';
  const rank = await db.myRank(s.playerId, board, s.mode === 'daily' ? 'all' : 'day', v.challengeId);
  return {
    status: 200,
    body: { ok: true, duplicate: inserted === 'duplicate', score: r.score, name: playerNameFor(s.playerId), rank: rank ? { board, ...rank } : null },
  };
}
