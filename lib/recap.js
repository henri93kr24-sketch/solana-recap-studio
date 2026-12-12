import { cg, pool, calls } from './cg.js';
import { buildInsights } from './insights.js';
import { buildThreads } from './thread.js';

// ---- Documented junk filters (all thresholds are exported in the response under "filters") ----
export const FILTERS = {
  movers:   { reserve_in_usd_min: 100000, h24_volume_usd_min: 250000, tx_count_min: 500, pool_created_hour_min: 48, note: 'Gainers/losers need >= $100k liquidity, >= $250k 24h volume, >= 500 txs and a pool older than 48h so the 24h % change is a full-day move, not a launch spike. One pool per token (deepest liquidity).' },
  trending: { reserve_in_usd_min: 50000, note: 'CoinGecko trending list, keeping pools with >= $50k liquidity.' },
  newPools: { pool_created_hour_max: 24, reserve_in_usd_min: 20000, h24_volume_usd_min: 50000, note: 'Pools created in the last 24h with >= $20k liquidity and >= $50k volume, ranked by 24h volume.' },
};
const STABLES = new Set(['USDC','USDT','SOL','WSOL','USDS','PYUSD','USD1','USDE','JUPSOL','JITOSOL','MSOL','BSOL','JLP']);
const num = v => (v === null || v === undefined || v === '' ? null : Number(v));
const clean = s => String(s ?? '').replace(/[^\p{L}\p{N} ._\-$]/gu, '').trim().slice(0, 18);

function kstDate(d = new Date()) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(d);
  const g = t => f.find(p => p.type === t).value;
  return { date: g('year') + '-' + g('month') + '-' + g('day'), time: g('hour').replace('24','00') + ':' + g('minute'), tz: 'KST (UTC+9)' };
}

function normPool(p, included) {
  const a = p.attributes, tok = id => included?.find(i => i.id === id)?.attributes;
  const base = tok(p.relationships?.base_token?.data?.id);
  const quoteSym = (a.name || '').split(' / ')[1]?.split(' ')[0] || '';
  const tx = a.transactions?.h24 || {};
  const created = a.pool_created_at ? new Date(a.pool_created_at) : null;
  return {
    pool: p.attributes.address,
    dex: p.relationships?.dex?.data?.id || null,
    symbol: clean(base?.symbol || (a.name || '').split(' / ')[0]),
    name: clean(base?.name || ''),
    token: base?.address || null,
    quote: clean(quoteSym),
    priceUsd: num(a.base_token_price_usd),
    fdvUsd: num(a.fdv_usd),
    liquidityUsd: num(a.reserve_in_usd),
    volume24hUsd: num(a.volume_usd?.h24),
    volume1hUsd: num(a.volume_usd?.h1),
    change: { h1: num(a.price_change_percentage?.h1), h6: num(a.price_change_percentage?.h6), h24: num(a.price_change_percentage?.h24) },
    buys24h: tx.buys ?? null, sells24h: tx.sells ?? null, buyers24h: tx.buyers ?? null, sellers24h: tx.sellers ?? null,
    createdAt: a.pool_created_at || null,
    ageHours: created ? Math.round((Date.now() - created) / 36e5 * 10) / 10 : null,
    url: 'https://www.geckoterminal.com/solana/pools/' + a.address,
  };
}

function dedupeByToken(list) {
  const best = new Map();
  for (const p of list) { const k = p.token || p.pool; if (!best.has(k) || (p.liquidityUsd || 0) > (best.get(k).liquidityUsd || 0)) best.set(k, p); }
  const keep = new Set([...best.values()].map(p => p.pool));
  return list.filter(p => keep.has(p.pool));
}

// hourly OHLCV -> volume shift (last 24h vs previous 24h) + survival-ish signals.
// CoinGecko omits hours with no trades, so windows are cut by timestamp, not by row index.
async function hourly(p) {
  const j = await cg('/onchain/networks/solana/pools/' + p.pool + '/ohlcv/hour?aggregate=1&limit=72&currency=usd');
  const rows = (j.data?.attributes?.ohlcv_list || []).slice().sort((x, y) => y[0] - x[0]); // newest first: [ts,o,h,l,c,v]
  if (!rows.length) return null;
  const now = Math.floor(Date.now() / 1000), H = 3600;
  const vol = (fromH, toH) => rows.filter(r => r[0] > now - toH * H && r[0] <= now - fromH * H).reduce((s, r) => s + r[5], 0);
  const last24 = vol(0, 24), prev24 = vol(24, 48), last6 = vol(0, 6);
  const full = (p.ageHours ?? 0) >= 48; // previous-24h comparison only makes sense for pools older than 48h
  const oldest = rows[rows.length - 1], peak = Math.max(...rows.map(r => r[2])), cur = rows[0][4];
  return {
    volumeLast24h: last24, volumePrev24h: full ? prev24 : null,
    volumeShiftPct: full && prev24 > 0 ? (last24 / prev24 - 1) * 100 : null,
    last6hShareOfVolume: last24 > 0 ? last6 / last24 : null,
    hoursSinceLastTrade: Math.max(0, Math.round(((now - rows[0][0]) / H - 1) * 10) / 10),
    sinceFirstCandlePct: oldest[1] > 0 ? (cur / oldest[1] - 1) * 100 : null,
    fromPeakPct: peak > 0 ? (cur / peak - 1) * 100 : null,
  };
}

export async function buildRecap() {
  const t0 = Date.now(); const startCalls = calls.n; const warnings = [];
  const mega = (q) => '/onchain/pools/megafilter?networks=solana&include=base_token&' + q;
  const mv = FILTERS.movers, np = FILTERS.newPools;
  const moverQ = 'reserve_in_usd_min=' + mv.reserve_in_usd_min + '&h24_volume_usd_min=' + mv.h24_volume_usd_min + '&tx_count_min=' + mv.tx_count_min + '&tx_count_duration=24h&pool_created_hour_min=' + mv.pool_created_hour_min;
  const safe = async (label, fn) => { try { return await fn(); } catch (e) { warnings.push(label + ': ' + e.message); return null; } };

  const [solMk, global, cats, solChart, up, down, trendRaw, newRaw] = await Promise.all([
    safe('sol market', () => cg('/coins/markets?vs_currency=usd&ids=solana&price_change_percentage=1h,24h,7d')),
    safe('global', () => cg('/global')),
    safe('categories', () => cg('/coins/categories')),
    safe('sol chart', () => cg('/coins/solana/market_chart?vs_currency=usd&days=2')),
    safe('gainers', () => cg(mega(moverQ + '&sort=h24_price_change_percentage_desc&page=1'))),
    safe('losers', () => cg(mega(moverQ + '&sort=h24_price_change_percentage_asc&page=1'))),
    safe('trending', () => cg('/onchain/networks/solana/trending_pools?include=base_token&duration=24h&page=1')),
    safe('new pools', () => cg(mega('pool_created_hour_max=' + np.pool_created_hour_max + '&reserve_in_usd_min=' + np.reserve_in_usd_min + '&h24_volume_usd_min=' + np.h24_volume_usd_min + '&sort=h24_volume_usd_desc&page=1'))),
  ]);

  const sol = solMk?.[0];
  let solVol = null;
  if (solChart?.total_volumes?.length) { // rolling-24h volume series: compare the latest point with the point ~24h earlier
    const v = solChart.total_volumes, last = v[v.length - 1], target = last[0] - 24 * 36e5;
    const prev = v.reduce((b, x) => Math.abs(x[0] - target) < Math.abs(b[0] - target) ? x : b, v[0]);
    if (Math.abs(prev[0] - target) < 3 * 36e5) solVol = { now: last[1], dayAgo: prev[1], shiftPct: (last[1] / prev[1] - 1) * 100 };
  }
  const eco = cats?.find(c => c.id === 'solana-meme-coins');
  const market = global?.data ? {
    totalMarketCapUsd: global.data.total_market_cap?.usd, marketCapChange24hPct: global.data.market_cap_change_percentage_24h_usd,
    totalVolume24hUsd: global.data.total_volume?.usd, btcDominancePct: global.data.market_cap_percentage?.btc, solDominancePct: global.data.market_cap_percentage?.sol ?? null,
    fearGreed: global.data.fear_and_greed_index ?? null,
  } : null;

  const movers = (res) => dedupeByToken((res?.data || []).map(p => normPool(p, res.included)))
    .filter(p => !STABLES.has(p.symbol.toUpperCase()) && p.change.h24 !== null);
  const gainers = movers(up).filter(p => p.change.h24 > 0).slice(0, 5);
  const losers = movers(down).filter(p => p.change.h24 < 0).slice(0, 5);

  const trending = (trendRaw?.data || []).map(p => normPool(p, trendRaw.included));
  const trendingKept = trending.filter(p => (p.liquidityUsd || 0) >= FILTERS.trending.reserve_in_usd_min);
  const trendingTop = dedupeByToken(trendingKept).slice(0, 5);
  const trendingNewShare = trending.length ? trending.filter(p => p.ageHours !== null && p.ageHours < 24 * 7).length / trending.length : null;

  const newPools = dedupeByToken((newRaw?.data || []).map(p => normPool(p, newRaw.included))).filter(p => !STABLES.has(p.symbol.toUpperCase())).slice(0, 5);

  // Hourly OHLCV for every pool we feature (volume shift + survival signals). Deduped; 4 at a time.
  const featured = [...new Map([...gainers.slice(0, 3), ...losers.slice(0, 3), ...trendingTop.slice(0, 3), ...newPools].map(p => [p.pool, p])).values()];
  const hs = await pool(featured, 4, hourly);
  const hmap = new Map(featured.map((p, i) => [p.pool, hs[i]]));
  for (const list of [gainers, losers, trendingTop, newPools]) for (const p of list) p.hourly = hmap.get(p.pool) || null;

  const allP = [...gainers, ...losers, ...trendingTop, ...newPools];
  const sym = new Map(); for (const p of allP) { const k = p.symbol.toUpperCase(); if (!sym.has(k)) sym.set(k, new Set()); sym.get(k).add(p.token || p.pool); }
  for (const p of allP) p.label = sym.get(p.symbol.toUpperCase()).size > 1 && p.token ? p.symbol + ' (' + p.token.slice(0, 4) + '..)' : p.symbol;

  const recap = {
    generatedAt: new Date().toISOString(),
    kst: kstDate(),
    network: 'solana',
    sol: sol ? { priceUsd: sol.current_price, change1hPct: sol.price_change_percentage_1h_in_currency, change24hPct: sol.price_change_percentage_24h_in_currency ?? sol.price_change_percentage_24h, change7dPct: sol.price_change_percentage_7d_in_currency, volume24hUsd: sol.total_volume, marketCapUsd: sol.market_cap, rank: sol.market_cap_rank, volumeShift: solVol } : null,
    market,
    memeCategory: eco && eco.market_cap_change_24h != null ? { id: 'solana-meme-coins', name: 'Solana Meme Coins', marketCapUsd: eco.market_cap, marketCapChange24hPct: eco.market_cap_change_24h, volume24hUsd: eco.volume_24h } : null,
    movers: { gainers, losers },
    trending: { top: trendingTop, listed: trending.length, listedAfterFilter: trendingKept.length, shareNewerThan7d: trendingNewShare },
    newPools,
    filters: FILTERS,
    source: { name: 'CoinGecko API', url: 'https://www.coingecko.com/en/api', network: 'solana' },
    meta: { upstreamCalls: calls.n - startCalls, ms: Date.now() - t0, warnings },
  };
  recap.insights = buildInsights(recap);
  recap.thread = buildThreads(recap);
  return recap;
}
