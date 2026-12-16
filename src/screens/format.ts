/** 1分23.45秒 のように表示する */
export function formatTime(ms: number): string {
  const total = Math.max(0, ms) / 1000;
  const m = Math.floor(total / 60);
  const s = total - m * 60;
  const ss = s.toFixed(2).padStart(5, '0');
  return m > 0 ? `${m}分${ss}秒` : `${s.toFixed(2)}秒`;
}
