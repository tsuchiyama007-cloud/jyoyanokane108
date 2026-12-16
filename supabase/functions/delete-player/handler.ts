// プレイヤーのデータ削除（アプリの設定画面から）。合言葉が合えば、プレイヤーと全記録を消す
import type { Db } from '../_shared/db.ts';
import { sha256Hex } from '../_shared/http.ts';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function handleDelete(body: unknown, db: Db): Promise<{ status: number; body: Record<string, unknown> }> {
  const o = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;
  if (typeof o.playerId !== 'string' || !UUID.test(o.playerId) || typeof o.secret !== 'string' || o.secret.length < 32 || o.secret.length > 128) {
    return { status: 400, body: { ok: false, reason: 'bad_format' } };
  }
  const player = await db.getPlayer(o.playerId);
  if (!player) return { status: 200, body: { ok: true, deleted: false } }; // もともと無い
  if (player.secret_hash !== (await sha256Hex(o.secret))) return { status: 403, body: { ok: false, reason: 'bad_secret' } };
  await db.deletePlayer(o.playerId);
  return { status: 200, body: { ok: true, deleted: true } };
}
