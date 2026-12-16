// Edge Function「delete-player」：ランキングのデータを削除する
import { supabaseDb } from '../_shared/db.ts';
import { CORS_HEADERS, json, readJson } from '../_shared/http.ts';
import { handleDelete } from './handler.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json(405, { ok: false, reason: 'method' });
  try {
    const r = await handleDelete(await readJson(req, 10_000), supabaseDb());
    return json(r.status, r.body);
  } catch (e) {
    console.error('delete-player failed', e);
    return json(500, { ok: false, reason: 'server_error' });
  }
});
