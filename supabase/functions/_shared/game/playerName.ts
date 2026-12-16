// 自動生成ファイル（scripts/sync-server.js）。編集しないでください。元は src/game/ にあります。
/**
 * ランキングに出す名前。プレイヤーIDから自動で決める（自由入力にしない）。
 * 自由入力の名前は、不適切な言葉の監視・通報の仕組みが必要になるため（ストアの審査対策と個人情報の保護）。
 * アプリとサーバーで同じ名前になる。
 */
const A = ['ねむい', '元気な', '煩悩まみれの', '金ピカの', 'さすらいの', 'はらぺこ', 'ほがらかな', 'ふしぎな', '無心の', 'のんびり', '108回目の', '雪国の'];
const B = ['住職', '小坊主', '鐘つき', '参拝客', '猫', '鏡餅', 'おばけ', '雪だるま', 'みかん', '提灯', '狸', 'ふくろう'];

export function playerNameFor(playerId: string): string {
  const hex = playerId.replace(/-/g, '');
  const n = (i: number) => parseInt(hex.slice(i, i + 4), 16) || 0;
  return `${A[n(0) % A.length]}${B[n(4) % B.length]}#${String(n(8) % 10000).padStart(4, '0')}`;
}
