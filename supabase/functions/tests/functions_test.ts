// Edge Functions のテスト（Deno）。データベースは偽物（メモリの中）を使う。
// 使い方：npm run test:server
import { deepStrictEqual as assertEquals } from 'node:assert';
import type { Db, ScoreRow } from '../_shared/db.ts';
import { handleSubmit } from '../submit-score/handler.ts';
import { handleDelete } from '../delete-player/handler.ts';
import { GameEngine } from '../_shared/game/GameEngine.ts';
import { createDailyEngine } from '../_shared/game/daily.ts';
import { ENGINE } from '../_shared/game/config.ts';
import { SUBMISSION_FORMAT, type Submission } from '../_shared/game/verify.ts';

function fakeDb() {
  const players = new Map<string, { secret_hash: string; name: string }>();
  const scores: (ScoreRow & { created_at: string })[] = [];
  const db: Db = {
    getPlayer: async (id) => players.get(id) ?? null,
    createPlayer: async (id, h, name) => void players.set(id, { secret_hash: h, name }),
    deletePlayer: async (id) => {
      players.delete(id);
      for (let i = scores.length - 1; i >= 0; i--) if (scores[i].player_id === id) scores.splice(i, 1);
    },
    findSubmission: async (sid) => scores.find((s) => s.submission_id === sid) ?? null,
    countSince: async (pid, since) => scores.filter((s) => s.player_id === pid && s.created_at >= since).length,
    countDaily: async (pid, cid) => scores.filter((s) => s.player_id === pid && s.challenge_id === cid).length,
    insertScore: async (row) => {
      if (scores.some((s) => s.submission_id === row.submission_id)) return 'duplicate';
      scores.push({ ...row, created_at: new Date().toISOString() });
      return 'inserted';
    },
    myRank: async (pid) => (scores.some((s) => s.player_id === pid) ? { rank: 1, total: 1 } : null),
  };
  return { db, players, scores };
}

/** 正しく叩き続ける */
function play(e: GameEngine) {
  while (!e.isOver) {
    e.update(16);
    if (e.status === 'playing' && e.time + e.pendingMs >= e.beatTime - 10) e.tap(e.bell.x(e.time), 250, 3);
  }
}

let n = 0;
function submission(e: GameEngine, over: Partial<Submission> = {}): Submission {
  const r = e.result();
  return {
    format: SUBMISSION_FORMAT,
    engineVersion: ENGINE.version,
    submissionId: `11111111-2222-4333-8444-${String(++n).padStart(12, '0')}`,
    playerId: 'aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee',
    secret: 's'.repeat(48),
    mode: 'normal',
    challengeId: null,
    seed: e.seed,
    inputs: [...e.inputs],
    claimed: { score: r.score, hits: r.hits, perfect: r.perfect, good: r.good, miss: r.miss, maxCombo: r.maxCombo, cleared: r.cleared, clearTimeMs: r.clearTimeMs },
    pauseCount: 1,
    pausedMs: 1200,
    appVersion: '0.3.0',
    playedAt: new Date().toISOString(),
    ...over,
  };
}

const now = new Date('2026-12-16T05:00:00Z');

Deno.test('正しい記録を受け付け、プレイヤーを登録する（名前は自動）', async () => {
  const { db, players, scores } = fakeDb();
  const e = new GameEngine({ seed: 5 });
  play(e);
  const r = await handleSubmit(submission(e), db, now);
  assertEquals(r.status, 200);
  assertEquals(r.body.ok, true);
  assertEquals(scores.length, 1);
  assertEquals(scores[0].score, e.result().score);
  // データベースの列は整数なので、小数のクリアタイムは丸めて保存する
  assertEquals(Number.isInteger(scores[0].clear_time_ms), true);
  assertEquals(players.size, 1);
  assertEquals(typeof players.get('aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee')!.secret_hash, 'string');
});

Deno.test('同じ記録の再送は1回分だけ。合言葉が違えば拒否', async () => {
  const { db, scores } = fakeDb();
  const e = new GameEngine({ seed: 6 });
  play(e);
  const s = submission(e);
  assertEquals((await handleSubmit(s, db, now)).status, 200);
  const again = await handleSubmit(s, db, now);
  assertEquals([again.status, again.body.duplicate], [200, true]);
  assertEquals(scores.length, 1);
  const other = await handleSubmit({ ...submission(e), secret: 't'.repeat(48) }, db, now);
  assertEquals([other.status, other.body.reason], [403, 'bad_secret']);
});

Deno.test('書き換えた記録は拒否し、保存しない', async () => {
  const { db, scores, players } = fakeDb();
  const e = new GameEngine({ seed: 7 });
  play(e);
  const s = submission(e);
  s.claimed.score += 500;
  const r = await handleSubmit(s, db, now);
  assertEquals([r.status, r.body.reason], [422, 'mismatch']);
  assertEquals(scores.length, 0);
  assertEquals(players.size, 0);
});

Deno.test('デイリーは1日3回まで', async () => {
  const { db } = fakeDb();
  const results: number[] = [];
  for (let i = 0; i < 4; i++) {
    const e = createDailyEngine('2026-12-16');
    play(e);
    results.push((await handleSubmit(submission(e, { mode: 'daily', challengeId: '2026-12-16', seed: 0 }), db, now)).status);
  }
  assertEquals(results, [200, 200, 200, 429]);
});

Deno.test('形の壊れた記録は 400', async () => {
  const { db } = fakeDb();
  assertEquals((await handleSubmit({ nope: true }, db, now)).status, 400);
  assertEquals((await handleSubmit(null, db, now)).status, 400);
});

Deno.test('データ削除：合言葉が合えば消える', async () => {
  const { db, players, scores } = fakeDb();
  const e = new GameEngine({ seed: 8 });
  play(e);
  const s = submission(e);
  await handleSubmit(s, db, now);
  assertEquals((await handleDelete({ playerId: s.playerId, secret: 'x'.repeat(48) }, db)).status, 403);
  const ok = await handleDelete({ playerId: s.playerId, secret: s.secret }, db);
  assertEquals([ok.status, ok.body.deleted], [200, true]);
  assertEquals([players.size, scores.length], [0, 0]);
});
