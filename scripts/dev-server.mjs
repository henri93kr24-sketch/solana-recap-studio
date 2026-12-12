// Tiny local server that mimics Vercel: serves /public and routes /api/*.js (no dependencies).
import http from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
const root = fileURLToPath(new URL('..', import.meta.url));
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.ttf': 'font/ttf', '.png': 'image/png', '.json': 'application/json', '.svg': 'image/svg+xml' };
const port = Number(process.env.PORT) || 3000;
http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  try {
    if (url.pathname.startsWith('/api/')) {
      const name = url.pathname.slice(5).replace(/[^\w-]/g, '');
      const mod = await import(pathToFileURL(join(root, 'api', name + '.js')).href);
      return mod.default(req, res);
    }
    const rel = normalize(url.pathname === '/' ? '/index.html' : url.pathname).replace(/^(\.\.[/\\])+/, '');
    const body = await readFile(join(root, 'public', rel));
    res.setHeader('Content-Type', MIME[extname(rel)] || 'application/octet-stream');
    res.end(body);
  } catch (e) { res.statusCode = e.code === 'ENOENT' ? 404 : 500; res.end(e.code === 'ENOENT' ? 'Not found' : 'Server error'); }
}).listen(port, () => console.log('Solana Recap Studio dev server: http://localhost:' + port));
