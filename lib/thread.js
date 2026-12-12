import { usd, pct, hours, hoursKo, xLen } from './fmt.js';

const LIMIT = 280;
// choose the first candidate (richest first) that fits X's weighted length limit
const fit = (cands) => cands.find(c => xLen(c) <= LIMIT) || cands[cands.length - 1];
const list = (arr, f, n) => arr.slice(0, n).map(f);

export function buildThreads(r) {
  const d = r.kst.date, s = r.sol, m = r.market;
  const G = r.movers.gainers, L = r.movers.losers, T = r.trending.top, N = r.newPools;
  const mk = (id, text) => ({ id, text, xLength: xLen(text) });
  const en = [], ko = [];

  // 1 - headline
  if (s) {
    const mk24 = m?.marketCapChange24hPct != null ? ' Total crypto market cap: ' + pct(m.marketCapChange24hPct) + '.' : '';
    const vs = s.volumeShift ? ' Volume ' + usd(s.volumeShift.now) + ' (' + pct(s.volumeShift.shiftPct) + ' vs 24h ago).' : '';
    en.push(mk('hook', fit([
      'Solana Daily Recap | ' + d + ' (KST)\n\nSOL $' + s.priceUsd.toFixed(2) + ': ' + pct(s.change24hPct) + ' 24h, ' + pct(s.change7dPct) + ' 7d.' + mk24 + vs + '\n\nWhat moved on Solana today? Thread',
      'Solana Daily Recap | ' + d + ' (KST)\n\nSOL $' + s.priceUsd.toFixed(2) + ': ' + pct(s.change24hPct) + ' 24h, ' + pct(s.change7dPct) + ' 7d.' + mk24 + '\n\nThread',
    ])));
    const mk24k = m?.marketCapChange24hPct != null ? ' 전체 시총은 ' + pct(m.marketCapChange24hPct) + '예요.' : '';
    const vsk = s.volumeShift ? ' 거래량 ' + usd(s.volumeShift.now) + '(하루 전 대비 ' + pct(s.volumeShift.shiftPct) + ').' : '';
    ko.push(mk('hook', fit([
      '솔라나 데일리 리캡 | ' + d + ' (KST)\n\nSOL $' + s.priceUsd.toFixed(2) + ': 24시간 ' + pct(s.change24hPct) + ', 7일 ' + pct(s.change7dPct) + '.' + mk24k + vsk + ' 🧵',
      '솔라나 데일리 리캡 | ' + d + ' (KST)\n\nSOL $' + s.priceUsd.toFixed(2) + ': 24시간 ' + pct(s.change24hPct) + ', 7일 ' + pct(s.change7dPct) + '.' + mk24k + ' 🧵',
      '솔라나 데일리 리캡 | ' + d + ' (KST)\nSOL $' + s.priceUsd.toFixed(2) + ' 24시간 ' + pct(s.change24hPct) + ' 🧵',
    ])));
  }

  // 2 - movers
  if (G.length || L.length) {
    const g = n => list(G, p => p.label + ' ' + pct(p.change.h24) + ' (vol ' + usd(p.volume24hUsd) + ')', n).join('\n');
    const l = n => list(L, p => p.label + ' ' + pct(p.change.h24) + ' (vol ' + usd(p.volume24hUsd) + ')', n).join('\n');
    en.push(mk('movers', fit([3, 2, 1].map(n => 'Biggest 24h movers (liquidity >= $100k, volume >= $250k, pool older than 48h):\n\nUp\n' + g(n) + '\n\nDown\n' + l(n)))));
    const gk = n => list(G, p => p.label + ' ' + pct(p.change.h24) + ' (거래량 ' + usd(p.volume24hUsd) + ')', n).join('\n');
    const lk = n => list(L, p => p.label + ' ' + pct(p.change.h24) + ' (거래량 ' + usd(p.volume24hUsd) + ')', n).join('\n');
    ko.push(mk('movers', fit([3, 2, 1].map(n => '24시간 상승·하락 상위 (유동성 $100k↑, 거래량 $250k↑, 생성 48시간↑ 풀):\n\n상승\n' + gk(n) + '\n\n하락\n' + lk(n)))));
  }

  // 3 - trending
  if (T.length) {
    const f = (n, k) => list(T, p => p.label + ' ' + usd(p.volume24hUsd) + (p.buys24h && p.sells24h ? (k ? ' 매수/매도 ' : ' buys/sells ') + (p.buys24h / p.sells24h).toFixed(2) : ''), n).join('\n');
    en.push(mk('trending', fit([3, 2, 1].map(n => 'Trending Solana pools by CoinGecko (24h volume, buys per sell):\n\n' + f(n, 0) + '\n\nBuy/sell counts show activity, not direction.'))));
    ko.push(mk('trending', fit([3, 2, 1].map(n => '코인게코 기준 솔라나 트렌딩 풀 (24시간 거래량, 매도 1건당 매수):\n\n' + f(n, 1) + '\n\n매수/매도 건수는 활동량일 뿐 방향이 아니에요.'))));
  }

  // 4 - new pools
  if (N.length) {
    const f = (n, k) => list(N, p => p.label + ' ' + (k ? hoursKo(p.ageHours) + ' 전' : hours(p.ageHours) + ' old') + ', ' + usd(p.volume24hUsd) + (k ? ' 거래량' : ' vol') + ' / ' + usd(p.liquidityUsd) + (k ? ' 유동성' : ' liq') + (p.hourly?.hoursSinceLastTrade >= 3 ? (k ? ', ' + Math.round(p.hourly.hoursSinceLastTrade) + '시간째 체결 없음' : ', quiet ' + Math.round(p.hourly.hoursSinceLastTrade) + 'h') : p.hourly?.last6hShareOfVolume != null ? (k ? ', 최근6h ' : ', last-6h ') + Math.round(p.hourly.last6hShareOfVolume * 100) + '%' : ''), n).join('\n');
    en.push(mk('new-pools', fit([3, 2, 1].map(n => 'Busiest new pools (< 24h old):\n\n' + f(n, 0) + '\n\n"last-6h" = share of 24h volume in the latest 6 hours: a quick look at whether activity survived.'))));
    ko.push(mk('new-pools', fit([3, 2, 1].map(n => '오늘 생긴 신규 풀 중 거래 상위:\n\n' + f(n, 1) + '\n\n"최근6h"는 24시간 거래량 중 최근 6시간 비중이에요. 열기가 이어졌는지 보는 지표예요.'))));
  }

  // 5 - methods + credit
  en.push(mk('outro', fit([
    'How this recap is made: CoinGecko API onchain data (network: solana) + market data, filtered for liquidity, with every sentence generated from the numbers. No predictions.\n\nData: CoinGecko API @coingecko_api\nBuilt by @HenriLee92 for the Long Tail hackathon @superteam\nNot financial advice.',
    'Every line here is computed from CoinGecko API data (network: solana). No predictions.\n\nData: CoinGecko API @coingecko_api\nBy @HenriLee92 | Long Tail hackathon @superteam\nNFA',
  ])));
  ko.push(mk('outro', fit([
    '이 리캡은 코인게코 API 온체인 데이터(solana)로 만들었고, 문장은 모두 수치에서 계산해요. 예측은 없어요.\n\nData: CoinGecko API @coingecko_api\n@HenriLee92 | Long Tail 해커톤 @superteam\n투자 권유 아님(NFA)',
    '모든 문장은 코인게코 API(solana) 수치로 계산했어요.\n\nData: CoinGecko API @coingecko_api\n@HenriLee92 | 해커톤 @superteam\nNFA',
  ])));
  return { en, ko, limit: LIMIT, note: 'Korean characters count as 2 in X weighted length.' };
}
