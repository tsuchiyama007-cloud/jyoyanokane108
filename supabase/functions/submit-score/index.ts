// Edge Function「submit-score」：ランキングへの記録の送信を受け付ける
import { supabaseDb } from '../_shared/db.ts';
import { CORS_HEADERS, json, readJson } from '../_shared/http.ts';
import { handleSubmit } from './handler.ts';

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS_HEADERS });
  if (req.method !== 'POST') return json(405, { ok: false, reason: 'method' });
  let body: unknown;
  try {
    body = await readJson(req);
  } catch {
    return json(400, { ok: false, reason: 'bad_format' });
  }
  try {
    const r = await handleSubmit(body, supabaseDb(), new Date());
    return json(r.status, r.body);
  } catch (e) {
    console.error('submit-score failed', e);
    return json(500, { ok: false, reason: 'server_error' });
  }
});
