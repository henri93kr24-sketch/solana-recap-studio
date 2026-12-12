import { drawCard, loadFonts } from '/card.js';
const $ = s => document.querySelector(s);
const usd = n => { if (n == null) return 'n/a'; const a = Math.abs(n); return a >= 1e12 ? '$' + (n / 1e12).toFixed(2) + 'T' : a >= 1e9 ? '$' + (n / 1e9).toFixed(2) + 'B' : a >= 1e6 ? '$' + (n / 1e6).toFixed(2) + 'M' : a >= 1e3 ? '$' + (n / 1e3).toFixed(1) + 'K' : '$' + n.toFixed(2); };
const pct = n => { if (n == null) return 'n/a'; const a = Math.abs(n); return (n > 0 ? '+' : n < 0 ? '-' : '') + (a >= 1000 ? Math.round(a).toLocaleString('en-US') : a.toFixed(a < 10 ? 2 : 1)) + '%'; };
const cls = n => (n > 0 ? 'up' : n < 0 ? 'dn' : '');
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
let data = null, lang = localStorage.getItem('lang') || 'en';

async function load(refresh) {
  $('#err').hidden = true; $('#sub').textContent = 'Loading from CoinGecko...';
  try {
    const res = await fetch('/api/recap' + (refresh ? '?refresh=1' : ''));
    const j = await res.json(); if (!res.ok) throw new Error(j.detail || j.error);
    data = j; await loadFonts(); render();
  } catch (e) { $('#err').hidden = false; $('#err').textContent = 'Could not load the recap: ' + e.message; $('#sub').textContent = 'Error'; }
}

function render() {
  const r = data, ko = lang === 'ko';
  $('#l-en').classList.toggle('on', !ko); $('#l-ko').classList.toggle('on', ko);
  $('#sub').textContent = (ko ? '솔라나 데일리 리캡 | ' : 'Solana network recap | ') + r.kst.date + ' ' + r.kst.time + ' ' + r.kst.tz;
  const s = r.sol, m = r.market, st = [];
  if (s) st.push([ 'SOL', '$' + s.priceUsd.toFixed(2), '<i class="' + cls(s.change24hPct) + '">' + pct(s.change24hPct) + ' 24h</i> <i class="' + cls(s.change7dPct) + '">' + pct(s.change7dPct) + ' 7d</i>' ]);
  if (s?.volumeShift) st.push([ ko ? 'SOL 거래량(24h)' : 'SOL 24h volume', usd(s.volumeShift.now), '<i class="' + cls(s.volumeShift.shiftPct) + '">' + pct(s.volumeShift.shiftPct) + '</i> ' + (ko ? '하루 전 대비' : 'vs 24h ago') ]);
  if (m) st.push([ ko ? '전체 시총' : 'Total market cap', usd(m.totalMarketCapUsd), '<i class="' + cls(m.marketCapChange24hPct) + '">' + pct(m.marketCapChange24hPct) + ' 24h</i>' ]);
  if (m?.fearGreed) st.push([ ko ? '공포·탐욕' : 'Fear & Greed', String(m.fearGreed.value), esc(String(m.fearGreed.sentiment).replace(/_/g, ' ')) ]);
  $('#stats').innerHTML = st.map(x => '<div class="stat"><span>' + x[0] + '</span><b>' + x[1] + '</b>' + x[2] + '</div>').join('');
  $('#insights').innerHTML = r.insights.map(i => '<li>' + esc(i[lang]) + '</li>').join('');
  const th = r.thread[lang]; $('#tl').textContent = (ko ? '한국어 (~해요 톤)' : 'English') + ' | ' + th.length + ' posts';
  $('#thread').innerHTML = th.map((t, i) => '<li class="tw"><pre>' + esc(t.text) + '</pre><div class="m"><span>' + (i + 1) + '/' + th.length + ' | ' + t.xLength + '/280 ' + (ko ? '(한글=2)' : '') + '</span><button data-i="' + i + '">Copy</button></div></li>').join('');
  $('#thread').querySelectorAll('button').forEach(b => b.onclick = () => copy(th[b.dataset.i].text, b));
  $('#copyall').onclick = e => copy(th.map((t, i) => t.text + (th.length > 1 ? '\n(' + (i + 1) + '/' + th.length + ')' : '')).join('\n\n'), e.target);
  drawCard($('#card'), r, lang);
  const row = (p, x) => '<tr><td><a href="' + p.url + '" target="_blank" rel="noopener">' + esc(p.label) + '/' + esc(p.quote) + '</a></td>' + x.map(v => '<td>' + v + '</td>').join('') + '</tr>';
  const tbl = (title, head, rows) => '<h3>' + title + '</h3><div class="tw-wrap"><table><tr>' + head.map(h => '<th>' + h + '</th>').join('') + '</tr>' + rows.join('') + '</table></div>';
  const ch = p => '<span class="' + cls(p.change.h24) + '">' + pct(p.change.h24) + '</span>';
  const vs = p => p.hourly?.volumeShiftPct != null ? '<span class="' + cls(p.hourly.volumeShiftPct) + '">' + pct(p.hourly.volumeShiftPct) + '</span>' : '-';
  const mvRows = [...r.movers.gainers, ...r.movers.losers].map(p => row(p, [ch(p), usd(p.volume24hUsd), usd(p.liquidityUsd), vs(p)]));
  $('#tables').innerHTML =
    tbl(ko ? '24시간 상승·하락 (필터 통과)' : 'Movers (filtered)', ['Pool', '24h', 'Volume', 'Liquidity', 'Vol vs prev 24h'], mvRows) +
    tbl(ko ? '트렌딩 풀' : 'Trending', ['Pool', '24h', 'Volume', 'Liquidity', 'Buys/Sells'], r.trending.top.map(p => row(p, [ch(p), usd(p.volume24hUsd), usd(p.liquidityUsd), p.buys24h + '/' + p.sells24h]))) +
    tbl(ko ? '신규 풀 (24시간 미만)' : 'New pools (<24h)', ['Pool', 'Age', 'Volume', 'Liquidity', 'Last-6h share', 'Idle (h)'], r.newPools.map(p => row(p, [p.ageHours + 'h', usd(p.volume24hUsd), usd(p.liquidityUsd), p.hourly?.last6hShareOfVolume != null ? Math.round(p.hourly.last6hShareOfVolume * 100) + '%' : '-', p.hourly ? p.hourly.hoursSinceLastTrade : '-'])));
  const f = r.filters;
  $('#filters').innerHTML = '<ul><li><b>Movers:</b> ' + esc(f.movers.note) + '</li><li><b>Trending:</b> ' + esc(f.trending.note) + '</li><li><b>New pools:</b> ' + esc(f.newPools.note) + ' "Last-6h share" and "idle hours" come from hourly OHLCV: they show whether trading survived after launch.</li><li>Insights and drafts are generated by fixed rules from the API numbers (no LLM, no predictions). Duplicate symbols are shown with a token-address prefix.</li><li>Built from ' + r.meta.upstreamCalls + ' CoinGecko API calls in ' + r.meta.ms + ' ms, cached for 5 minutes. Generated ' + esc(r.generatedAt) + '.</li></ul>';
}
function copy(text, btn) { navigator.clipboard.writeText(text).then(() => { const o = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => btn.textContent = o, 1200); }); }
$('#l-en').onclick = () => { lang = 'en'; localStorage.setItem('lang', lang); render(); };
$('#l-ko').onclick = () => { lang = 'ko'; localStorage.setItem('lang', lang); render(); };
$('#refresh').onclick = () => load(true);
$('#dl').onclick = () => { $('#card').toBlob(b => { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = 'solana-recap-' + data.kst.date + (lang === 'ko' ? '-ko' : '') + '.png'; a.click(); $('#dlmsg').textContent = 'Saved ' + a.download; }, 'image/png'); };
load();
