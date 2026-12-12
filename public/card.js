// Share card renderer: 1200x675 canvas, Henri's brand theme (cyan-to-lime gradient, purple edge, neon orbit lines).
const W = 1200, H = 675, F = "'Gothic A1', sans-serif";
const usd = n => { if (n == null) return 'n/a'; const a = Math.abs(n); return a >= 1e12 ? '$' + (n / 1e12).toFixed(2) + 'T' : a >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : a >= 1e6 ? '$' + (n / 1e6).toFixed(a >= 1e7 ? 1 : 2) + 'M' : a >= 1e3 ? '$' + (n / 1e3).toFixed(a >= 1e5 ? 0 : 1) + 'K' : '$' + n.toFixed(2); };
const pct = n => { if (n == null) return 'n/a'; const a = Math.abs(n); return (n > 0 ? '+' : n < 0 ? '-' : '') + (a >= 1000 ? Math.round(a).toLocaleString('en-US') : a.toFixed(a < 10 ? 2 : 1)) + '%'; };
const FG = { extreme_fear: '극단적 공포', fear: '공포', neutral: '중립', greed: '탐욕', extreme_greed: '극단적 탐욕' };
const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect(x, y, w, h, r); };

export async function loadFonts() {
  await Promise.all([400, 700, 800].map(w => document.fonts.load(w + ' 20px "Gothic A1"')));
  await document.fonts.load('700 20px "Gothic A1"', '한국어');
}

export function drawCard(cv, r, lang = 'en') {
  const c = cv.getContext('2d'); const ko = lang === 'ko';
  // background gradient + purple edge
  const g = c.createLinearGradient(0, 0, W, H); g.addColorStop(0, '#19d3ff'); g.addColorStop(1, '#b6f23a');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const v = c.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, W * 0.75); v.addColorStop(0, 'rgba(122,60,255,0)'); v.addColorStop(1, 'rgba(122,60,255,.75)');
  c.fillStyle = v; c.fillRect(0, 0, W, H);
  // neon orbit lines
  c.save(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.85)'; c.shadowColor = '#7ff6ff'; c.shadowBlur = 16;
  [[1060, 90, 330, 90, -0.35], [120, 600, 360, 100, 0.28], [600, 340, 700, 250, -0.12]].forEach(([x, y, a, b, rot], i) => { c.globalAlpha = i === 2 ? .35 : .8; c.beginPath(); c.ellipse(x, y, a, b, rot, 0, Math.PI * 2); c.stroke(); });
  c.restore();
  c.strokeStyle = '#7a3cff'; c.lineWidth = 10; c.shadowColor = '#b58cff'; c.shadowBlur = 18; c.strokeRect(5, 5, W - 10, H - 10); c.shadowBlur = 0;

  const panel = (x, y, w, h) => { c.fillStyle = 'rgba(6,12,36,.86)'; rr(c, x, y, w, h, 20); c.fill(); c.strokeStyle = 'rgba(160,255,255,.35)'; c.lineWidth = 1.5; c.stroke(); };
  const txt = (s, x, y, size, color = '#fff', w = 700, align = 'left') => { c.font = w + ' ' + size + 'px ' + F; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); };
  const col = n => n > 0 ? '#4dffa0' : n < 0 ? '#ff7a8a' : '#fff';

  // title
  panel(36, 30, 1128, 92);
  txt(ko ? '솔라나 데일리 리캡' : 'Solana Daily Recap', 64, 90, 44, '#fff', 800);
  txt(r.kst.date + ' (KST)', 1136, 74, 26, '#aef6ff', 700, 'right');
  txt(ko ? '코인게코 API 온체인 데이터' : 'CoinGecko API onchain data', 1136, 105, 17, '#c8d4f2', 400, 'right');

  // stat tiles
  const s = r.sol, m = r.market, t = [];
  if (s) t.push([ 'SOL', '$' + s.priceUsd.toFixed(2), pct(s.change24hPct) + (ko ? ' (24시간)' : ' (24h)'), s.change24hPct ]);
  if (s?.volumeShift) t.push([ ko ? 'SOL 거래량 24h' : 'SOL volume 24h', usd(s.volumeShift.now), pct(s.volumeShift.shiftPct) + (ko ? ' (하루 전 대비)' : ' vs 24h ago'), s.volumeShift.shiftPct ]);
  if (m?.marketCapChange24hPct != null) t.push([ ko ? '전체 시총 24h' : 'Total mkt cap 24h', usd(m.totalMarketCapUsd), pct(m.marketCapChange24hPct), m.marketCapChange24hPct ]);
  if (m?.fearGreed?.value != null) t.push([ ko ? '공포·탐욕' : 'Fear & Greed', String(m.fearGreed.value), FG[m.fearGreed.sentiment] && ko ? FG[m.fearGreed.sentiment] : String(m.fearGreed.sentiment).replace(/_/g, ' '), 0 ]);
  const tw = (1128 - 3 * 14) / 4;
  t.slice(0, 4).forEach((x, i) => { const px = 36 + i * (tw + 14); panel(px, 138, tw, 112); txt(x[0], px + 20, 170, 17, '#9fb2e0', 400); txt(x[1], px + 20, 214, 38, '#fff', 800); txt(x[2], px + 20, 240, 17, x[3] ? col(x[3]) : '#e6efff', 700); });

  // lists
  const list = (x, y, w, title, rows) => {
    panel(x, y, w, 232); txt(title, x + 22, y + 38, 20, '#7ff6ff', 800);
    rows.slice(0, 5).forEach((q, i) => { const yy = y + 76 + i * 32; txt(q[0], x + 22, yy, 21, '#fff', 700); txt(q[1], x + w - 22, yy, 21, q[3] ? col(q[3]) : '#fff', 800, 'right'); txt(q[2], x + w - 128, yy, 15, '#9fb2e0', 400, 'right'); });
  };
  const G = r.movers.gainers, L = r.movers.losers, T = r.trending.top, N = r.newPools;
  const mv = [...G.slice(0, 3), ...L.slice(0, 2)].map(p => [p.label.replace(/ \((\w{4})\.\.\)/, '·$1').slice(0, 10), pct(p.change.h24), usd(p.volume24hUsd), p.change.h24]);
  const w3 = (1128 - 2 * 14) / 3;
  list(36, 266, w3, ko ? '24시간 상승·하락 상위' : 'Top movers (24h)', mv);
  list(36 + w3 + 14, 266, w3, ko ? '트렌딩 풀 (거래량)' : 'Trending pools (vol)', T.map(p => [p.label.replace(/ \((\w{4})\.\.\)/, '·$1').slice(0, 10), usd(p.volume24hUsd), p.buys24h && p.sells24h ? (ko ? '매수/매도 ' : 'B/S ') + (p.buys24h / p.sells24h).toFixed(2) : '', 0]));
  list(36 + 2 * (w3 + 14), 266, w3, ko ? '오늘 생긴 신규 풀' : 'New pools (<24h)', N.map(p => [p.label.replace(/ \((\w{4})\.\.\)/, '·$1').slice(0, 10), usd(p.volume24hUsd), (ko ? '유동성 ' : 'liq ') + usd(p.liquidityUsd), 0]));

  // insight strip (first sentence of the SOL insight, short)
  panel(36, 512, 1128, 66);
  const ins = r.insights.find(i => i.id === 'sol-vs-market') || r.insights[0];
  const words = (ins ? ins[lang] : '').split(' '); const lines = ['']; c.font = '700 19px ' + F;
  for (const w of words) { const t = (lines[lines.length - 1] + ' ' + w).trim(); if (c.measureText(t).width > 1070 && lines.length < 2) lines.push(w); else lines[lines.length - 1] = t; }
  lines.forEach((l, i) => txt(l, 62, 540 + i * 26, 19, '#fff', 700));
  // footer
  panel(36, 592, 1128, 54);
  txt('Data: CoinGecko API', 62, 626, 20, '#b6f23a', 800);
  txt('@HenriLee92', 600, 626, 20, '#fff', 800, 'center');
  txt(ko ? '투자 권유 아님 (NFA)' : 'Not financial advice', 1138, 626, 18, '#c8d4f2', 400, 'right');
}
