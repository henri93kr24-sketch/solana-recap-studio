export const usd = n => {
  if (n === null || n === undefined || !isFinite(n)) return 'n/a';
  const a = Math.abs(n);
  if (a >= 1e12) return '$' + (n / 1e12).toFixed(2) + 'T';
  if (a >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
  if (a >= 1e6) return '$' + (n / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'M';
  if (a >= 1e3) return '$' + (n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K';
  return '$' + n.toFixed(2);
};
export const price = n => (n >= 1 ? '$' + n.toFixed(2) : '$' + Number(n).toPrecision(3));
export const pct = n => {
  if (n === null || n === undefined || !isFinite(n)) return 'n/a';
  const a = Math.abs(n), s = n > 0 ? '+' : n < 0 ? '-' : '';
  if (a >= 1000) return s + Math.round(a).toLocaleString('en-US') + '%';
  return s + a.toFixed(a < 10 ? 2 : 1) + '%';
};
export const pp = n => Math.abs(n).toFixed(2) + '%p';
export const hours = h => (h < 1 ? Math.round(h * 60) + 'm' : h < 48 ? h.toFixed(0) + 'h' : (h / 24).toFixed(0) + 'd');
// X weighted length: CJK / most non-Latin chars count 2, URLs would count 23 (none are used in drafts)
export const xLen = s => { let n = 0; for (const ch of s) { const c = ch.codePointAt(0); n += (c <= 4351 || (c >= 8192 && c <= 8205) || (c >= 8208 && c <= 8223) || (c >= 8242 && c <= 8247)) ? 1 : 2; } return n; };
export const hoursKo = h => (h < 1 ? Math.round(h * 60) + '분' : h < 48 ? h.toFixed(0) + '시간' : (h / 24).toFixed(0) + '일');
