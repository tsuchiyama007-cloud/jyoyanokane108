/**
 * サーバー（Supabase）との通信。fetch だけを使う。公開キーは apikey ヘッダーに入れる
 * （Supabase の新しい公開キーは Authorization ヘッダーに入れてはいけない）。
 */
import type { Submission } from '../game/verify';
import { ONLINE } from './config';

export type Board = 'score' | 'time' | 'perfect' | 'daily';
export type Period = 'day' | 'week' | 'month' | 'all';

export interface RankingRow {
  rank: number;
  name: string;
  value: number;
  achievedAt: string;
}

export class NetworkError extends Error {}

async function post(path: string, body: unknown, timeoutMs = 10000): Promise<{ status: number; data: any }> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`${ONLINE.url}${path}`, {
      method: 'POST',
      headers: { apikey: ONLINE.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      signal: ctrl.signal,
    });
    let data: any = null;
    try {
      data = await res.json();
    } catch {
      data = null;
    }
    return { status: res.status, data };
  } catch (e) {
    throw new NetworkError(e instanceof Error ? e.message : 'network');
  } finally {
    clearTimeout(timer);
  }
}

export async function submitScore(sub: Submission) {
  return post('/functions/v1/submit-score', sub, 15000);
}

export async function deletePlayer(playerId: string, secret: string) {
  return post('/functions/v1/delete-player', { playerId, secret });
}

export async function fetchRanking(board: Board, period: Period, challengeId: string | null): Promise<RankingRow[]> {
  const r = await post('/rest/v1/rpc/get_ranking', { p_board: board, p_period: period, p_challenge: challengeId, p_limit: 50 });
  if (r.status !== 200 || !Array.isArray(r.data)) throw new NetworkError(`status ${r.status}`);
  return r.data.map((x: any) => ({ rank: Number(x.rank), name: String(x.name), value: Number(x.value), achievedAt: String(x.achieved_at) }));
}

export async function fetchMyRank(playerId: string, board: Board, period: Period, challengeId: string | null) {
  const r = await post('/rest/v1/rpc/get_my_rank', { p_player: playerId, p_board: board, p_period: period, p_challenge: challengeId });
  if (r.status !== 200 || !Array.isArray(r.data)) throw new NetworkError(`status ${r.status}`);
  const x = r.data[0];
  return x ? { rank: Number(x.rank), value: Number(x.value), total: Number(x.total) } : null;
}
