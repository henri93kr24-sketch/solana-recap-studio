import { usd, pct, pp, hours, hoursKo } from './fmt.js';

// Deterministic, rule-based insights. Every number comes from the recap object; nothing is predicted or recommended.
export function buildInsights(r) {
  const out = []; const add = (id, en, ko, data) => out.push({ id, en, ko, data });
  const s = r.sol, m = r.market;

  if (s && s.change24hPct != null) {
    let en = 'SOL trades at $' + s.priceUsd.toFixed(2) + ' (' + pct(s.change24hPct) + ' in 24h, ' + pct(s.change7dPct) + ' in 7d).';
    let ko = 'SOL은 $' + s.priceUsd.toFixed(2) + '예요 (24시간 ' + pct(s.change24hPct) + ', 7일 ' + pct(s.change7dPct) + ').';
    if (m?.marketCapChange24hPct != null) {
      const d = s.change24hPct - m.marketCapChange24hPct;
      if (Math.abs(d) >= 0.25) {
        en += ' The total crypto market cap moved ' + pct(m.marketCapChange24hPct) + ', so SOL ' + (d > 0 ? 'outperformed' : 'lagged') + ' by ' + pp(d) + '.';
        ko += ' 같은 기간 전체 시총은 ' + pct(m.marketCapChange24hPct) + '라서 SOL이 ' + pp(d) + ' ' + (d > 0 ? '더 강했어요.' : '더 약했어요.');
      } else {
        en += ' That is in line with the total market (' + pct(m.marketCapChange24hPct) + ').';
        ko += ' 전체 시장(' + pct(m.marketCapChange24hPct) + ')과 비슷하게 움직였어요.';
      }
    }
    add('sol-vs-market', en, ko, { sol24h: s.change24hPct, market24h: m?.marketCapChange24hPct });
  }

  const v = s?.volumeShift;
  if (v) {
    const up = v.shiftPct >= 0;
    add('sol-volume-shift',
      'SOL 24h volume is ' + usd(v.now) + ', ' + (Math.abs(v.shiftPct) < 3 ? 'about flat vs' : (up ? 'up ' : 'down ') + Math.abs(v.shiftPct).toFixed(0) + '% from') + ' ' + usd(v.dayAgo) + ' a day earlier.',
      'SOL 24시간 거래량은 ' + usd(v.now) + '예요. 하루 전(' + usd(v.dayAgo) + ')보다 ' + (Math.abs(v.shiftPct) < 3 ? '거의 같아요.' : Math.abs(v.shiftPct).toFixed(0) + '% ' + (up ? '늘었어요.' : '줄었어요.')), v);
  }

  if (r.memeCategory && m?.marketCapChange24hPct != null) {
    const e = r.memeCategory.marketCapChange24hPct, d = e - m.marketCapChange24hPct;
    add('meme-vs-market',
      'CoinGecko\'s Solana Meme Coins category (' + usd(r.memeCategory.marketCapUsd) + ' market cap) moved ' + pct(e) + ' in 24h vs ' + pct(m.marketCapChange24hPct) + ' for the whole market (' + (Math.abs(d) < 0.25 ? 'in line' : (d > 0 ? 'ahead by ' : 'behind by ') + pp(d)) + ').',
      '코인게코 솔라나 밈코인 카테고리(시총 ' + usd(r.memeCategory.marketCapUsd) + ')는 24시간 ' + pct(e) + ', 전체 시장은 ' + pct(m.marketCapChange24hPct) + '였어요 (' + (Math.abs(d) < 0.25 ? '비슷해요' : d > 0 ? pp(d) + ' 앞섰어요' : pp(d) + ' 뒤처졌어요') + ').', { e, mkt: m.marketCapChange24hPct });
  }
  if (m?.fearGreed?.value != null) {
    const sent = String(m.fearGreed.sentiment || '').replace(/_/g, ' ');
    add('fear-greed', 'CoinGecko\'s Fear & Greed reading for the overall crypto market is ' + m.fearGreed.value + ' (' + sent + ').', '코인게코 공포·탐욕 지수는 ' + m.fearGreed.value + '(' + sent + ')예요. 코인 전체 시장 기준이에요.', m.fearGreed);
  }

  const g = r.movers.gainers[0], l = r.movers.losers[0];
  if (g) add('top-gainer',
    'Top gainer among pools passing the liquidity filter: ' + g.label + ' ' + pct(g.change.h24) + ' (24h volume ' + usd(g.volume24hUsd) + ', liquidity ' + usd(g.liquidityUsd) + ').',
    '유동성 필터를 통과한 풀 중 24시간 최대 상승은 ' + g.label + ' ' + pct(g.change.h24) + '예요 (거래량 ' + usd(g.volume24hUsd) + ', 유동성 ' + usd(g.liquidityUsd) + ').', g);
  if (l) add('top-loser',
    'Biggest drop among filtered pools: ' + l.label + ' ' + pct(l.change.h24) + ' (24h volume ' + usd(l.volume24hUsd) + ', liquidity ' + usd(l.liquidityUsd) + ').',
    '필터를 통과한 풀 중 24시간 최대 하락은 ' + l.label + ' ' + pct(l.change.h24) + '예요 (거래량 ' + usd(l.volume24hUsd) + ', 유동성 ' + usd(l.liquidityUsd) + ').', l);

  const t = r.trending.top[0];
  if (t && t.buys24h != null && t.sells24h) {
    const ratio = t.buys24h / t.sells24h;
    add('trending-flow',
      'Most-trending pool: ' + t.label + '/' + t.quote + ' with ' + usd(t.volume24hUsd) + ' volume in 24h and ' + t.buys24h.toLocaleString('en-US') + ' buys vs ' + t.sells24h.toLocaleString('en-US') + ' sells (' + ratio.toFixed(2) + ' buys per sell). Buy/sell counts describe activity, not direction.',
      '가장 많이 주목받은 풀은 ' + t.label + '/' + t.quote + '예요. 24시간 거래량 ' + usd(t.volume24hUsd) + ', 매수 ' + t.buys24h.toLocaleString('en-US') + '건 대 매도 ' + t.sells24h.toLocaleString('en-US') + '건(매도 1건당 매수 ' + ratio.toFixed(2) + '건)이에요. 매수/매도 건수는 활동량일 뿐 방향을 말해주진 않아요.', t);
  }
  if (r.trending.shareNewerThan7d != null && r.trending.listed) {
    const n = Math.round(r.trending.shareNewerThan7d * r.trending.listed);
    add('trending-freshness',
      n + ' of the ' + r.trending.listed + ' trending Solana pools are less than 7 days old' + (n / r.trending.listed >= 0.5 ? ' - attention is concentrated on very new tokens.' : '.'),
      '트렌딩 솔라나 풀 ' + r.trending.listed + '개 중 ' + n + '개가 생성 7일 미만이에요' + (n / r.trending.listed >= 0.5 ? ' - 관심이 아주 새 토큰에 몰려 있어요.' : '.'), { n, total: r.trending.listed });
  }

  const np = r.newPools.find(p => p.hourly && p.hourly.hoursSinceLastTrade < 3) || r.newPools.find(p => p.hourly) || r.newPools[0];
  if (np) {
    const h = np.hourly; let tail = '', tailKo = '';
    if (h?.hoursSinceLastTrade >= 3) {
      tail = ' No trades have printed for ' + Math.round(h.hoursSinceLastTrade) + 'h: the pool has gone quiet.';
      tailKo = ' ' + Math.round(h.hoursSinceLastTrade) + '시간째 체결이 없어서 풀이 잠잠해졌어요.';
    } else if (h?.last6hShareOfVolume != null) {
      const sh = h.last6hShareOfVolume, pctSh = Math.round(sh * 100);
      tail = ' ' + pctSh + '% of its 24h volume came in the last 6h' + (sh >= 0.25 ? ' (still actively traded)' : sh < 0.1 ? ' (activity has faded)' : '') + (h.fromPeakPct != null ? ', and price sits ' + pct(h.fromPeakPct) + ' from its hourly high' : '') + '.';
      tailKo = ' 24시간 거래량의 ' + pctSh + '%가 최근 6시간에 나왔어요' + (sh >= 0.25 ? '(아직 활발해요)' : sh < 0.1 ? '(열기가 식었어요)' : '') + (h.fromPeakPct != null ? '. 가격은 시간봉 고점 대비 ' + pct(h.fromPeakPct) + '예요' : '') + '.';
    }
    add('new-pool-survival',
      'Busiest new pool: ' + np.label + '/' + np.quote + ', ' + hours(np.ageHours) + ' old, ' + usd(np.volume24hUsd) + ' volume on ' + usd(np.liquidityUsd) + ' liquidity.' + tail,
      '가장 거래가 많은 신규 풀은 ' + np.label + '/' + np.quote + '예요. 생성 ' + hoursKo(np.ageHours) + ', 유동성 ' + usd(np.liquidityUsd) + '에 거래량 ' + usd(np.volume24hUsd) + '이에요.' + tailKo, np);
  }

  const all = [...r.movers.gainers, ...r.trending.top, ...r.newPools].filter(p => p.liquidityUsd > 0 && p.volume24hUsd);
  const hot = all.sort((a, b) => b.volume24hUsd / b.liquidityUsd - a.volume24hUsd / a.liquidityUsd)[0];
  if (hot && hot.volume24hUsd / hot.liquidityUsd >= 10) {
    const x = hot.volume24hUsd / hot.liquidityUsd;
    add('turnover',
      hot.label + ' traded ' + x.toFixed(0) + 'x its pool liquidity in 24h (' + usd(hot.volume24hUsd) + ' vs ' + usd(hot.liquidityUsd) + '). High turnover on thin liquidity means prices can swing a lot on single trades.',
      hot.label + '은 24시간 동안 풀 유동성의 ' + x.toFixed(0) + '배(' + usd(hot.volume24hUsd) + ' 대 ' + usd(hot.liquidityUsd) + ')가 거래됐어요. 유동성이 얇은데 회전율이 높으면 거래 한 건에도 가격이 크게 움직일 수 있어요.', { x });
  }

  const gv = r.movers.gainers.find(p => p.hourly?.volumeShiftPct != null);
  if (gv) add('mover-volume-shift',
    gv.label + ' volume ' + (gv.hourly.volumeShiftPct >= 0 ? 'rose ' : 'fell ') + Math.abs(gv.hourly.volumeShiftPct).toFixed(0) + '% vs the previous 24h (' + usd(gv.hourly.volumeLast24h) + ' vs ' + usd(gv.hourly.volumePrev24h) + ') while price moved ' + pct(gv.change.h24) + '.',
    gv.label + ' 거래량은 직전 24시간 대비 ' + Math.abs(gv.hourly.volumeShiftPct).toFixed(0) + '% ' + (gv.hourly.volumeShiftPct >= 0 ? '늘었어요' : '줄었어요') + ' (' + usd(gv.hourly.volumeLast24h) + ' 대 ' + usd(gv.hourly.volumePrev24h) + '). 같은 기간 가격은 ' + pct(gv.change.h24) + ' 움직였어요.', gv.hourly);
  return out;
}
