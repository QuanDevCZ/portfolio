// Render one mockup to an image. Serve the portfolio folder first:
//   node mockups/tools/static.mjs . 4392
//   node mockups/tools/render.mjs mockups/out/name.jpg "style=2&phone=screens/ticket-phone.png"
// Query params are documented at the top of mockups/studio.html.
import { launch } from './cdp.mjs';
const [out, query = 'style=1'] = process.argv.slice(2);
const b = await launch({ extraArgs: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const p = new URLSearchParams(query);
await b.viewport(+(p.get('w') || 1600), +(p.get('h') || 1200));
await b.goto('http://127.0.0.1:4392/mockups/studio.html?' + query, 500);
for (let i = 0; i < 240; i++) {
  const s = await b.eval('window.__ready ? "ok" : window.__error || ""');
  if (s) { if (s !== 'ok') console.error('render error:', s); break; }
  await new Promise((r) => setTimeout(r, 250));
}
await b.shot(out);
console.log('saved', out);
await b.close();
