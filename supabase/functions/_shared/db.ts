// データベースの操作。本番は Supabase（service_role で RLS を通らずに書き込む）、テストは偽物に差し替える
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';

export interface ScoreRow {
  submission_id: string;
  player_id: string;
  mode: 'normal' | 'daily';
  challenge_id: string | null;
  seed: number;
  engine_version: number;
  score: number;
  cleared: boolean;
  clear_time_ms: number | null;
  hits: number;
  perfect: number;
  good: number;
  miss: number;
  max_combo: number;
  play_time_ms: number;
  pause_count: number;
  paused_ms: number;
  app_version: string;
  played_at: string | null;
}

export interface Db {
  getPlayer(id: string): Promise<{ secret_hash: string; name: string } | null>;
  createPlayer(id: string, secretHash: string, name: string): Promise<void>;
  deletePlayer(id: string): Promise<void>;
  findSubmission(submissionId: string): Promise<{ player_id: string } | null>;
  countSince(playerId: string, sinceIso: string): Promise<number>;
  countDaily(playerId: string, challengeId: string): Promise<number>;
  insertScore(row: ScoreRow): Promise<'inserted' | 'duplicate'>;
  myRank(playerId: string, board: string, period: string, challengeId: string | null): Promise<{ rank: number; total: number } | null>;
}

export function supabaseDb(): Db {
  const url = Deno.env.get('SUPABASE_URL');
  // 新しい形式の秘密キー（SUPABASE_SECRET_KEYS）があればそれを、なければ従来の service_role キーを使う
  let key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (typeof keys.default === 'string') key = keys.default;
  } catch {
    // 形式が違えば従来のキーを使う
  }
  if (!url || !key) throw new Error('SUPABASE_URL と秘密キーがありません');
  const c: SupabaseClient = createClient(url, key, { auth: { persistSession: false } });
  const must = <T>(r: { data: T; error: unknown }): T => {
    if (r.error) throw r.error;
    return r.data;
  };
  return {
    async getPlayer(id) {
      const rows = must(await c.from('players').select('secret_hash, name').eq('id', id).limit(1));
      return rows?.[0] ?? null;
    },
    async createPlayer(id, secretHash, name) {
      must(await c.from('players').insert({ id, secret_hash: secretHash, name }));
    },
    async deletePlayer(id) {
      must(await c.from('players').delete().eq('id', id));
    },
    async findSubmission(submissionId) {
      const rows = must(await c.from('scores').select('player_id').eq('submission_id', submissionId).limit(1));
      return rows?.[0] ?? null;
    },
    async countSince(playerId, sinceIso) {
      const r = await c.from('scores').select('id', { count: 'exact', head: true }).eq('player_id', playerId).gte('created_at', sinceIso);
      if (r.error) throw r.error;
      return r.count ?? 0;
    },
    async countDaily(playerId, challengeId) {
      const r = await c.from('scores').select('id', { count: 'exact', head: true }).eq('player_id', playerId).eq('challenge_id', challengeId);
      if (r.error) throw r.error;
      return r.count ?? 0;
    },
    async insertScore(row) {
      const data = must(await c.from('scores').upsert(row, { onConflict: 'submission_id', ignoreDuplicates: true }).select('id'));
      return data && data.length > 0 ? 'inserted' : 'duplicate';
    },
    async myRank(playerId, board, period, challengeId) {
      const rows = must(await c.rpc('get_my_rank', { p_player: playerId, p_board: board, p_period: period, p_challenge: challengeId }));
      const r = (rows as { rank: number; total: number }[] | null)?.[0];
      return r ? { rank: Number(r.rank), total: Number(r.total) } : null;
    },
  };
}
