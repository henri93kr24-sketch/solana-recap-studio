// End-to-end check against the running dev server: node scripts/selftest.mjs [baseUrl]
// Compares /api/recap numbers with CoinGecko directly and checks the thread drafts. Needs COINGECKO_API_KEY in env.
const base = process.argv[2] || 'http://localhost:3000'; let fail = 0;
const ok = (c, m) => { console.log((c ? 'PASS ' : 'FAIL ') + m); if (!c) fail++; };
const r = await (await fetch(base + '/api/recap')).json();
const cgj = await (await fetch('https://pro-api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=solana', { headers: { 'x-cg-pro-api-key': process.env.COINGECKO_API_KEY } })).json();
ok(Math.abs(r.sol.priceUsd / cgj[0].current_price - 1) < 0.01, 'SOL price in recap within 1% of live CoinGecko (' + r.sol.priceUsd.toFixed(2) + ' vs ' + cgj[0].current_price.toFixed(2) + ')');
ok(!JSON.stringify(r).includes(process.env.COINGECKO_API_KEY || '\u0000'), 'API key value never appears in the response');
for (const l of ['en', 'ko']) for (const t of r.thread[l]) ok(t.xLength <= 280, l + ' ' + t.id + ' fits 280 (' + t.xLength + ')');
for (const l of ['en', 'ko']) ok(r.thread[l].every(t => !/buy now|will (pump|moon)|price target/i.test(t.text)) && r.thread[l].at(-1).text.match(/NFA|Not financial advice/) && r.thread[l].at(-1).text.includes('Data: CoinGecko API'), l + ' thread has credit + NFA, no recommendations');
const gp = r.movers.gainers[0]; ok(r.thread.en.find(t => t.id === 'movers').text.includes(gp.label + ' +' ) || r.thread.en.find(t => t.id === 'movers').text.includes(gp.label), 'top gainer ' + gp.label + ' in movers tweet');
ok(r.movers.gainers.concat(r.movers.losers).every(p => p.liquidityUsd >= r.filters.movers.reserve_in_usd_min && p.volume24hUsd >= r.filters.movers.h24_volume_usd_min), 'all movers satisfy documented liquidity/volume thresholds');
ok(r.insights.length >= 6, r.insights.length + ' insights generated');
process.exit(fail ? 1 : 0);
