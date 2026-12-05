// Zero-dep headless Chrome driver over the DevTools protocol (Node 24 global WebSocket).
// CLI:
//   node cdp.mjs shot <url> <out.png> [width=1440] [height=900] [waitMs=1500] [fullPage=0] [mobile=0]
//   node cdp.mjs eval <url> <jsFile|-e:code> [waitMs=1500] [width] [height]
// Prints console errors / exceptions seen on the page.
import { spawn } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export async function launch({ port = 9333 + Math.floor(Math.random() * 500), extraArgs = [] } = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'cdp-'));
  const proc = spawn(CHROME, [
    '--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${dir}`,
    '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--mute-audio',
    '--autoplay-policy=no-user-gesture-required', '--hide-scrollbars', '--lang=en-US', ...extraArgs, 'about:blank',
  ], { stdio: 'ignore' });
  let ver;
  for (let i = 0; i < 60; i++) {
    try { ver = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); if (ver.length) break; } catch {}
    await sleep(250);
  }
  const page = ver.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  let id = 0; const pending = new Map(); const listeners = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id && pending.has(d.id)) { const { res, rej } = pending.get(d.id); pending.delete(d.id); d.error ? rej(new Error(JSON.stringify(d.error))) : res(d.result); }
    else listeners.forEach((f) => f(d));
  };
  const send = (method, params = {}) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params })); });
  const logs = [];
  listeners.push((d) => {
    if (d.method === 'Runtime.consoleAPICalled' && ['error', 'warning'].includes(d.params.type))
      logs.push(`[console.${d.params.type}] ` + d.params.args.map((a) => a.value ?? a.description ?? '').join(' '));
    if (d.method === 'Runtime.exceptionThrown') logs.push('[exception] ' + (d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text));
    if (d.method === 'Log.entryAdded' && d.params.entry.level === 'error') logs.push('[log.error] ' + d.params.entry.text + ' ' + (d.params.entry.url || ''));
  });
  await send('Page.enable'); await send('Runtime.enable'); await send('Log.enable');
  const api = {
    send, logs, on: (f) => listeners.push(f),
    async viewport(width, height, mobile = false, scale = 1) {
      await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
    },
    async goto(url, waitMs = 1500) {
      const loaded = new Promise((r) => { const f = (d) => { if (d.method === 'Page.loadEventFired') r(); }; listeners.push(f); });
      await send('Page.navigate', { url });
      await Promise.race([loaded, sleep(20000)]);
      await sleep(waitMs);
    },
    async eval(expr) {
      const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
      return r.result.value;
    },
    async shot(out, { fullPage = false, clip } = {}) {
      const p = { format: out.endsWith('.jpg') ? 'jpeg' : 'png', captureBeyondViewport: fullPage };
      if (out.endsWith('.jpg')) p.quality = 85;
      if (fullPage) {
        const m = await send('Page.getLayoutMetrics');
        p.clip = { x: 0, y: 0, width: m.cssContentSize.width, height: m.cssContentSize.height, scale: 1 };
      }
      if (clip) { p.clip = { scale: 1, ...clip }; p.captureBeyondViewport = true; }
      const { data } = await send('Page.captureScreenshot', p);
      writeFileSync(out, Buffer.from(data, 'base64'));
    },
    async close() { try { await send('Browser.close'); } catch {} proc.kill(); await sleep(300); try { rmSync(dir, { recursive: true, force: true }); } catch {} },
  };
  return api;
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  const [cmd, url, a, b, c, d, e, f] = process.argv.slice(2);
  const b0 = await launch();
  try {
    if (cmd === 'shot') {
      const w = +(b || 1440), h = +(c || 900);
      await b0.viewport(w, h, f === '1', 1);
      await b0.goto(url, +(d || 1500));
      await b0.shot(a, { fullPage: e === '1' });
      console.log('saved', a);
    } else if (cmd === 'eval') {
      if (c) await b0.viewport(+c, +(d || 900));
      await b0.goto(url, +(b || 1500));
      const code = a.startsWith('-e:') ? a.slice(3) : readFileSync(a, 'utf8');
      console.log(JSON.stringify(await b0.eval(code), null, 2));
    }
    if (b0.logs.length) console.log('PAGE LOGS:\n' + b0.logs.join('\n')); else console.log('no console errors');
  } finally { await b0.close(); }
}
