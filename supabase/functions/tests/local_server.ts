// 手元で動かすランキングサーバー（確認用）。本物の SQL（PGlite）と本物の受付処理を使い、Supabase と同じ URL で応答する。
// 使い方：npm run server:local  → http://localhost:54321
//   アプリ側は EXPO_PUBLIC_SUPABASE_URL=http://localhost:54321 EXPO_PUBLIC_SUPABASE_ANON_KEY=local-dev-key-0000000000 で起動する
import { PGlite } from 'npm:@electric-sql/pglite@0.6';
import type { Db } from '../_shared/db.ts';
import { CORS_HEADERS, json } from '../_shared/http.ts';
import { handleSubmit } from '../submit-score/handler.ts';
import { handleDelete } from '../delete-player/handler.ts';

const pg = new PGlite();
await pg.exec(`create role anon nologin; create role authenticated nologin; grant usage on schema public to anon, authenticated;`);
const dir = new URL('../../migrations/', import.meta.url);
for (const e of [...Deno.readDirSync(dir)].map((x) => x.name).sort()) await pg.exec(Deno.readTextFileSync(new URL(e, dir)));

// にぎやかしの記録（他のプレイヤー）
const names = ['元気な小坊主#0001', 'はらぺこ猫#0420', 'さすらいの鐘つき#1080'];
for (let i = 0; i < names.length; i++) {
  const id = `00000000-0000-4000-8000-00000000000${i + 1}`;
  await pg.query('insert into players (id, secret_hash, name) values ($1, $2, $3)', [id, 'x', names[i]]);
  await pg.query(
    `insert into scores (submission_id, player_id, mode, challenge_id, seed, engine_version, score, cleared, clear_time_ms, hits, perfect, good, miss, max_combo, play_time_ms)
     values (gen_random_uuid(), $1, 'normal', null, 1, 3, $2, true, $3, 108, $4, 0, 0, 108, $3)`,
    [id, 30000 + i * 6000, 115000 - i * 5000, 90 + i * 5],
  );
}

const one = async <T>(sql: string, p: unknown[]) => ((await pg.query(sql, p)).rows[0] as T) ?? null;
const db: Db = {
  getPlayer: (id) => one('select secret_hash, name from players where id = $1', [id]),
  createPlayer: async (id, h, n) => void (await pg.query('insert into players (id, secret_hash, name) values ($1,$2,$3)', [id, h, n])),
  deletePlayer: async (id) => void (await pg.query('delete from players where id = $1', [id])),
  findSubmission: (sid) => one('select player_id from scores where submission_id = $1', [sid]),
  countSince: async (pid, since) => (await one<{ n: number }>('select count(*)::int as n from scores where player_id = $1 and created_at >= $2', [pid, since]))!.n,
  countDaily: async (pid, cid) => (await one<{ n: number }>('select count(*)::int as n from scores where player_id = $1 and challenge_id = $2', [pid, cid]))!.n,
  insertScore: async (row) => {
    const cols = Object.keys(row);
    const r = await pg.query(
      `insert into scores (${cols.join(',')}) values (${cols.map((_, i) => `$${i + 1}`).join(',')}) on conflict (submission_id) do nothing returning id`,
      Object.values(row),
    );
    return r.rows.length ? 'inserted' : 'duplicate';
  },
  myRank: async (pid, board, period, ch) => {
    const r = await one<{ rank: number; total: number }>('select rank, total from get_my_rank($1,$2,$3,$4)', [pid, board, period, ch]);
    return r ? { rank: Number(r.rank), total: Number(r.total) } : null;
  },
};

async function rpc(name: string, args: Record<string, unknown>) {
  await pg.exec('set role anon');
  try {
    if (name === 'get_ranking') return (await pg.query('select * from get_ranking($1,$2,$3,$4)', [args.p_board, args.p_period, args.p_challenge, args.p_limit])).rows;
    if (name === 'get_my_rank') return (await pg.query('select * from get_my_rank($1,$2,$3,$4)', [args.p_player, args.p_board, args.p_period, args.p_challenge])).rows;
    throw new Error('unknown rpc');
  } finally {
    await pg.exec('reset role');
  }
}

const port = Number(Deno.env.get('PORT') ?? 54321);
Deno.serve({ port }, async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  const path = new URL(req.url).pathname;
  if (!req.headers.get('apikey')) return json(401, { message: 'no apikey' });
  try {
    const body = await req.json().catch(() => null);
    if (path === '/functions/v1/submit-score') {
      const r = await handleSubmit(body, db, new Date());
      return json(r.status, r.body);
    }
    if (path === '/functions/v1/delete-player') {
      const r = await handleDelete(body, db);
      return json(r.status, r.body);
    }
    const m = path.match(/^\/rest\/v1\/rpc\/(\w+)$/);
    if (m) return json(200, (await rpc(m[1], body ?? {})).map((r) => ({ ...r, rank: Number(r.rank), total: r.total === undefined ? undefined : Number(r.total) })));
    return json(404, { message: 'not found' });
  } catch (e) {
    console.error(e);
    return json(400, { message: String(e) });
  }
});
console.log(`ローカルのランキングサーバー：http://localhost:${port}`);
