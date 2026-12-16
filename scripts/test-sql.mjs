/**
 * ランキング用 SQL（supabase/migrations）の自動テスト。
 * 本物の Postgres を WebAssembly で動かす PGlite を使うので、Supabase に接続しなくても確かめられる。
 * 使い方：npm run test:sql
 */
import { PGlite } from '@electric-sql/pglite';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';

const root = path.join(path.dirname(new URL(import.meta.url).pathname), '..');
const db = new PGlite();
let failed = 0;
const test = async (name, fn) => {
  try {
    await fn();
    console.log('OK  ' + name);
  } catch (e) {
    failed++;
    console.log('NG  ' + name + '\n    ' + (e.message || e));
  }
};

// Supabase にある役割を用意する
await db.exec(`create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
  grant usage on schema public to anon, authenticated, service_role;`);
for (const f of fs.readdirSync(path.join(root, 'supabase/migrations')).sort()) {
  await db.exec(fs.readFileSync(path.join(root, 'supabase/migrations', f), 'utf8'));
}

const P = (n) => `00000000-0000-4000-8000-00000000000${n}`;
const S = (n) => `10000000-0000-4000-8000-0000000000${String(n).padStart(2, '0')}`;
let sub = 0;
const addScore = (player, o) =>
  db.query(
    `insert into scores (submission_id, player_id, mode, challenge_id, seed, engine_version, score, cleared, clear_time_ms, hits, perfect, good, miss, max_combo, play_time_ms, created_at)
     values ($1,$2,$3,$4,1,3,$5,$6,$7,108,$8,0,0,108,100000, coalesce($9, now()))`,
    [S(++sub), player, o.mode ?? 'normal', o.challenge ?? null, o.score, o.cleared ?? true, o.time ?? null, o.perfect ?? 0, o.at ?? null],
  );

for (let i = 1; i <= 4; i++) await db.query('insert into players (id, secret_hash, name) values ($1, $2, $3)', [P(i), 'hash' + i, '名前' + i]);
await addScore(P(1), { score: 30000, time: 100000, perfect: 100 });
await addScore(P(1), { score: 45000, time: 110000, perfect: 90 });
await addScore(P(2), { score: 40000, time: 95000, perfect: 108 });
await addScore(P(3), { score: 50000, cleared: false, perfect: 50, at: '2020-01-01T00:00:00Z' });
await addScore(P(4), { score: 20000, mode: 'daily', challenge: '2026-12-16' });
await addScore(P(2), { score: 25000, mode: 'daily', challenge: '2026-12-16' });

const asAnon = async (sql, params) => {
  await db.exec('set role anon');
  try {
    return await db.query(sql, params);
  } finally {
    await db.exec('reset role');
  }
};

await test('アプリ（anon）はテーブルを直接読めない・書けない', async () => {
  await assert.rejects(asAnon('select * from scores'));
  await assert.rejects(asAnon('select * from players'));
  await assert.rejects(asAnon(`insert into players (id, secret_hash, name) values ('${P(9)}', 'x', 'x')`));
});

await test('総合スコア（歴代）：プレイヤーごとの最高点で並ぶ。名前・値・日時だけ返す', async () => {
  const r = await asAnon(`select * from get_ranking('score', 'all')`);
  assert.deepEqual(r.rows.map((x) => [Number(x.rank), x.name, x.value]), [[1, '名前3', 50000], [2, '名前1', 45000], [3, '名前2', 40000]]);
  assert.deepEqual(Object.keys(r.rows[0]).sort(), ['achieved_at', 'name', 'rank', 'value']);
});

await test('期間：今月・今週・今日には古い記録が入らない', async () => {
  for (const p of ['month', 'week', 'day']) {
    const r = await asAnon(`select * from get_ranking('score', '${p}')`);
    assert.deepEqual(r.rows.map((x) => x.name), ['名前1', '名前2'], p);
  }
});

await test('最速クリア：クリアした記録だけ、短い順', async () => {
  const r = await asAnon(`select * from get_ranking('time', 'all')`);
  assert.deepEqual(r.rows.map((x) => [x.name, x.value]), [['名前2', 95000], ['名前1', 100000]]);
});

await test('PERFECT最多', async () => {
  const r = await asAnon(`select * from get_ranking('perfect', 'all')`);
  assert.deepEqual(r.rows.map((x) => [x.name, x.value]), [['名前2', 108], ['名前1', 100], ['名前3', 50]]);
});

await test('デイリー：その日のデイリーの記録だけ', async () => {
  const r = await asAnon(`select * from get_ranking('daily', 'all', '2026-12-16')`);
  assert.deepEqual(r.rows.map((x) => [x.name, x.value]), [['名前2', 25000], ['名前4', 20000]]);
  const none = await asAnon(`select * from get_ranking('daily', 'all', '2026-12-17')`);
  assert.equal(none.rows.length, 0);
});

await test('自分の順位', async () => {
  const r = await asAnon(`select * from get_my_rank($1, 'score', 'all')`, [P(2)]);
  assert.deepEqual(r.rows.map((x) => [Number(x.rank), x.value, Number(x.total)]), [[3, 40000, 3]]);
  const none = await asAnon(`select * from get_my_rank($1, 'time', 'all')`, [P(4)]);
  assert.equal(none.rows.length, 0);
});

await test('おかしな引数はエラー', async () => {
  await assert.rejects(asAnon(`select * from get_ranking('hack', 'all')`));
  await assert.rejects(asAnon(`select * from get_ranking('daily', 'all', null)`));
  await assert.rejects(asAnon(`select * from get_ranking('score', 'year')`));
});

await test('同じ記録（submission_id）は2回入らない', async () => {
  await assert.rejects(db.query(`insert into scores (submission_id, player_id, mode, seed, engine_version, score, cleared, hits, perfect, good, miss, max_combo, play_time_ms) values ($1,$2,'normal',1,3,1,false,1,1,0,0,1,1)`, [S(1), P(1)]));
});

await test('プレイヤーを消すと記録も消える（データ削除）', async () => {
  await db.query('delete from players where id = $1', [P(1)]);
  const r = await db.query('select count(*)::int as n from scores where player_id = $1', [P(1)]);
  assert.equal(r.rows[0].n, 0);
});

await db.close();
if (failed) {
  console.log(`${failed} 件失敗`);
  process.exit(1);
}
console.log('SQL のテストはすべて成功');
