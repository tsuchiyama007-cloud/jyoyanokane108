/**
 * オンライン（ランキング）の設定。値はビルドするときの環境変数から入る（ソースコードには書かない）。
 *   EXPO_PUBLIC_SUPABASE_URL        例：https://xxxx.supabase.co
 *   EXPO_PUBLIC_SUPABASE_ANON_KEY   Supabase の公開キー（publishable key または anon key）
 * 公開キーはアプリに入る前提のキー（RLS で守る）。秘密キー（secret / service_role）は絶対に入れない。
 * どちらかが空なら、オンライン機能は「未設定」として動かさない（通常モードはそのまま遊べる）。
 */
import appJson from '../../app.json';

export const ONLINE = {
  url: (process.env.EXPO_PUBLIC_SUPABASE_URL ?? '').replace(/\/+$/, ''),
  key: process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY ?? '',
};

export function isOnlineConfigured(): boolean {
  // 本番は https のみ。手元での確認用に http://localhost も許す
  const okUrl = ONLINE.url.startsWith('https://') || /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(ONLINE.url);
  return okUrl && ONLINE.key.length > 20;
}

export const APP_VERSION: string = appJson.expo.version;

/** デイリーチャレンジの1日の回数（GAME_SPEC 13.2 初期案） */
export const DAILY_ATTEMPTS = 3;
