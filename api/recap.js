import { buildRecap } from '../lib/recap.js';

let memo = null; // in-memory cache per warm instance; CDN caching is added via Cache-Control
const TTL = 5 * 60 * 1000;

export default async function handler(req, res) {
  try {
    if (!memo || Date.now() - memo.t > TTL || (req.url || '').includes('refresh=1') && Date.now() - memo.t > 30000) {
      memo = { t: Date.now(), v: await buildRecap() };
    }
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    const cc = 'public, s-maxage=300, stale-while-revalidate=600';
    res.setHeader('Cache-Control', cc);
    res.setHeader('CDN-Cache-Control', cc); // Vercel rewrites Cache-Control to plain 'public' otherwise
    res.setHeader('Vercel-CDN-Cache-Control', cc);
    res.statusCode = 200;
    res.end(JSON.stringify(memo.v));
  } catch (e) {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader('Cache-Control', 'no-store');
    res.statusCode = 502;
    res.end(JSON.stringify({ error: 'Could not build recap', detail: String(e.message || e).replace(/x-cg-[\w-]+/gi, '[redacted]') }));
  }
}
