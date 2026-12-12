// Minimal CoinGecko Pro API client. The key is read ONLY from process.env on the server.
const BASE = process.env.COINGECKO_API_BASE || 'https://pro-api.coingecko.com/api/v3';
const cache = new Map(); // in-memory cache (per warm serverless instance)
export const TTL_MS = 5 * 60 * 1000;
export const calls = { n: 0 }; // counts upstream calls for transparency

export async function cg(path, { ttl = TTL_MS, retries = 2 } = {}) {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error('COINGECKO_API_KEY is not set on the server');
  const hit = cache.get(path);
  if (hit && Date.now() - hit.t < ttl) return hit.v;
  for (let a = 0; ; a++) {
    calls.n++;
    const r = await fetch(BASE + path, { headers: { 'x-cg-pro-api-key': key, accept: 'application/json' }, signal: AbortSignal.timeout(15000) });
    if (r.status === 429 && a < retries) { await new Promise(s => setTimeout(s, 1200 * (a + 1))); continue; }
    if (!r.ok) throw new Error('CoinGecko ' + r.status + ' for ' + path.split('?')[0]);
    const v = await r.json();
    cache.set(path, { t: Date.now(), v });
    return v;
  }
}

export async function pool(items, n, fn) { // tiny concurrency limiter
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) { const k = i++; try { out[k] = await fn(items[k], k); } catch (e) { out[k] = null; } }
  }));
  return out;
}
