// Dev helper: drive headless Chrome over CDP to save screenshots + the card PNG. Usage: node scripts/shoot.mjs [url]
import { spawn } from 'node:child_process'; import { writeFileSync } from 'node:fs';
const url = process.argv[2] || 'http://localhost:3111/'; const out = new URL('../docs/', import.meta.url).pathname;
const ch = spawn('google-chrome', ['--headless=new','--no-sandbox','--disable-gpu','--remote-debugging-port=9333','--window-size=' + (process.env.VW || '1280') + ',' + (process.env.VH || '900'),'about:blank'], { stdio: 'ignore' });
await new Promise(r => setTimeout(r, 2000));
const tabs = await (await fetch('http://localhost:9333/json')).json(); const ws = new WebSocket(tabs.find(t => t.type === 'page').webSocketDebuggerUrl);
await new Promise(r => ws.onopen = r); let id = 0; const pend = new Map();
ws.onmessage = e => { const m = JSON.parse(e.data); if (m.id && pend.has(m.id)) pend.get(m.id)(m.result); };
const send = (method, params = {}) => new Promise(r => { const i = ++id; pend.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async expr => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result?.value;
await send('Page.enable'); await send('Emulation.setDeviceMetricsOverride', { width: (+process.env.VW || 1280), height: (+process.env.VH || 900), deviceScaleFactor: 1, mobile: !!process.env.MOBILE });
await send('Page.navigate', { url }); await new Promise(r => setTimeout(r, 6000));
for (const lang of ['en', 'ko']) {
  await ev("document.querySelector('#l-" + lang + "').click()"); await new Promise(r => setTimeout(r, 800));
  const png = await ev("document.querySelector('#card').toDataURL('image/png')");
  writeFileSync(out + 'card-' + lang + '.png', Buffer.from(png.split(',')[1], 'base64'));
  const h = await ev('document.documentElement.scrollHeight'); await send('Emulation.setDeviceMetricsOverride', { width: (+process.env.VW || 1280), height: h, deviceScaleFactor: 1, mobile: !!process.env.MOBILE });
  const shot = await send('Page.captureScreenshot', { format: 'png' }); writeFileSync(out + (process.env.PREFIX || 'page-') + lang + '.png', Buffer.from(shot.data, 'base64'));
  await send('Emulation.setDeviceMetricsOverride', { width: (+process.env.VW || 1280), height: (+process.env.VH || 900), deviceScaleFactor: 1, mobile: !!process.env.MOBILE });
}
console.log('title:', await ev('document.title'), '| err hidden:', await ev("document.querySelector('#err').hidden"), '| tweets:', await ev("document.querySelectorAll('.tw').length"));
ws.close(); ch.kill();
