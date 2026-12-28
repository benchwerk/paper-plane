// Opens index.html in Chrome the way a player does, plays it at phone and laptop size, and saves pictures.
//   node test/play.mjs            full test, with speed
//   node test/play.mjs phone      only one size: phone or laptop
//   node test/play.mjs --no-gpu   for machines without a graphics chip: skips the speed limit
// Needs Node 22 or newer and Chrome, Edge or Chromium. Set CHROME to the program's path if it isn't found.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { spawn } from 'node:child_process'; import { fileURLToPath, pathToFileURL } from 'node:url';

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url))), out = path.join(root, 'test', 'pictures');
const noGpu = process.argv.includes('--no-gpu'), SLOWEST = 20; // ms per frame, the middle value
const sleep = ms => new Promise(r => setTimeout(r, ms));

function browser() {
  const e = process.env, win = [e.PROGRAMFILES, e['PROGRAMFILES(X86)'], e.LOCALAPPDATA].filter(Boolean);
  const list = [e.CHROME, '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge', '/Applications/Chromium.app/Contents/MacOS/Chromium',
    ...win.flatMap(d => [path.join(d, 'Google/Chrome/Application/chrome.exe'), path.join(d, 'Microsoft/Edge/Application/msedge.exe')]),
    ...['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'microsoft-edge'].flatMap(n => ['/usr/bin/', '/usr/local/bin/', '/snap/bin/'].map(d => d + n))];
  return list.find(f => f && fs.existsSync(f));
}
const bin = browser();
if (typeof WebSocket === 'undefined') { console.error('Node 22 or newer is needed.'); process.exit(1); }
if (!bin) { console.error('No Chrome, Edge or Chromium found. Set CHROME to its path.'); process.exit(1); }

const before = out + '-before';
if (fs.existsSync(out)) { fs.rmSync(before, { recursive: true, force: true }); fs.renameSync(out, before); }
fs.mkdirSync(out, { recursive: true });
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'paper-plane-'));
const chrome = spawn(bin, ['--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`, '--no-first-run', '--hide-scrollbars', '--mute-audio',
  ...(process.getuid?.() === 0 ? ['--no-sandbox'] : []), ...(noGpu ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader'] : []), 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
for (const [signal, code] of [['SIGINT', 130], ['SIGTERM', 143], ['SIGHUP', 129]]) process.on(signal, () => { chrome.kill(); process.exit(code); });
let failed = 0;
const check = (ok, what) => { if (!ok) failed++; console.log(`  ${ok ? 'ok  ' : 'FAIL'} ${what}`); };

async function play(port, name, width, height, scale, mobile) {
  console.log(`${name} ${width}x${height}`);
  const tab = await (await fetch(`http://127.0.0.1:${port}/json/new?about:blank`, { method: 'PUT' })).json();
  const ws = new WebSocket(tab.webSocketDebuggerUrl); await new Promise(r => { ws.onopen = r; });
  let id = 0; let skipping = false; const waiting = new Map(), errors = new Set(), web = new Set();
  ws.onmessage = e => {
    const m = JSON.parse(e.data), p = m.params;
    if (m.id) { waiting.get(m.id)?.(m); waiting.delete(m.id); }
    else if (m.method === 'Inspector.targetCrashed') for (const done of waiting.values()) done({ error: { message: 'the page crashed' } });
    else if (m.method === 'Runtime.exceptionThrown') errors.add(p.exceptionDetails.exception?.description || p.exceptionDetails.text);
    else if (m.method === 'Runtime.consoleAPICalled' && p.type === 'error') errors.add(p.args.map(a => a.value ?? a.description).join(' '));
    else if (m.method === 'Network.requestWillBeSent' && /^(https?|wss?):/.test(p.request.url)) web.add(p.request.url);
  };
  const send = (method, params = {}) => new Promise((ok, no) => {
    const me = ++id, late = setTimeout(() => { waiting.delete(me); no(new Error(`${method}: no answer for 60 s`)); }, 60000);
    waiting.set(me, m => { clearTimeout(late); if (m.error) no(new Error(`${method}: ${m.error.message}`)); else ok(m); });
    ws.send(JSON.stringify({ id: me, method, params }));
  });
  const get = async code => { const r = (await send('Runtime.evaluate', { expression: code, returnByValue: true, awaitPromise: true })).result;
    if (r?.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description); return r?.result?.value; };
  const until = async (code, seconds) => { for (const t = Date.now(); Date.now() - t < seconds * 1000; await sleep(30)) { if (await get(code)) return true; if (skipping) await get('__pp.skip(.25)'); } return false; };
  const picture = async label => { const r = await send('Page.captureScreenshot', { format: 'jpeg', quality: 90 }); fs.writeFileSync(path.join(out, `${name}-${label}.jpg`), Buffer.from(r.result.data, 'base64'));
    const [light, contrast, green] = await get(`(async () => { const i = new Image(); i.src = 'data:image/jpeg;base64,${r.result.data}'; await i.decode(); const c = document.createElement('canvas'); c.width = c.height = 48; const x = c.getContext('2d'); x.drawImage(i, 0, 0, 48, 48);
      const d = x.getImageData(0, 0, 48, 48).data, v = []; for (let k = 0; k < d.length; k += 4) v.push((d[k] + d[k + 1] + d[k + 2]) / 3); const m = v.reduce((a, b) => a + b) / v.length; c.width = 200; c.height = 400; x.drawImage(i, 0, 0, 200, 400); const e = x.getImageData(0, 0, 200, 400).data; let g = 0; for (let k = 0; k < e.length; k += 4) if (e[k + 1] > 150 && e[k + 1] - e[k] > 45 && e[k + 1] - e[k + 2] > 80) g++; return [m, Math.sqrt(v.reduce((a, b) => a + (b - m) ** 2, 0) / v.length), g]; })()`);
    if (light < 25 || contrast < 12) check(false, `picture ${label} is empty (light ${light.toFixed(0)}, contrast ${contrast.toFixed(0)})`); return green; };
  let down = false;
  const touch = (type, x, y) => send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x: width * x, y: height * y }] });
  const mouse = (type, x, y, more) => send('Input.dispatchMouseEvent', { type, x: width * x, y: height * y, button: 'none', ...more });
  const pointer = async (x, y) => { if (!mobile) return mouse('mouseMoved', x, y); await touch(down ? 'touchMove' : 'touchStart', x, y); down = true; };
  const lift = async () => { if (down) await touch('touchEnd'); down = false; };
  const tap = async () => { if (mobile) { await lift(); await touch('touchStart', .5, .45); await touch('touchEnd'); } else for (const type of ['mousePressed', 'mouseReleased']) await mouse(type, .5, .45, { button: 'left', clickCount: 1 }); };
  const url = pathToFileURL(path.join(root, 'index.html')).href, extra = noGpu ? 'q=0' : '';

  await send('Runtime.enable'); await send('Page.enable'); await send('Network.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: scale, mobile });
  if (mobile) await send('Emulation.setTouchEmulationEnabled', { enabled: true });

  // 1. The game flies itself.
  await send('Page.navigate', { url: `${url}#demo&${extra}` });
  const loaded = await until('window.__pp && __pp.S.mode === "fly" && __pp.S.t > 1', 60);
  check(loaded, 'the game loads');
  if (loaded) {
    await get('window.frames_ = []; (last => { const f = t => { if (last) frames_.push(t - last); last = t; requestAnimationFrame(f); }; requestAnimationFrame(f); })(0)');
    skipping = noGpu; // drawing is far too slow there, so most of the flight is played without it
    let green = 0; for (const n of [1, 5, 9]) if (await until(`__pp.S.score >= ${n}`, 20)) green += await picture(`flying-${n}-rings`);
    check(green > 25, `the rings show in the pictures (${green} green dots)`);
    check(await get('__pp.S.score') >= 9 && await get('__pp.S.mode') === 'fly', `flies through rings by itself (${await get('__pp.S.score')})`);
    const ms = await get('frames_.sort((a, b) => a - b)[frames_.length >> 1]') ?? 0;
    if (noGpu) console.log(`       ${ms.toFixed(0)} ms per frame, not judged`); else check(ms > 0 && ms <= SLOWEST, `speed: ${ms.toFixed(1)} ms per frame (limit ${SLOWEST}) at quality ${await get('__pp.info().tier')} of 4`);
  }

  // 2. Somebody plays it.
  skipping = false;
  await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: `${url}#${extra}` });
  check(await until('window.__pp && __pp.S.mode === "title" && document.getElementById("mid").className === "on"', 60), 'shows the title');
  await sleep(1500); await picture('title');
  await tap(); check(await until('__pp.S.mode === "fly"', 20), `a ${mobile ? 'tap' : 'click'} starts the flight`);
  check(await until('__pp.sound() === "running"', 10), 'the sound starts');
  await get('__pp.S.grace = 1e9'); // no crashes while the steering is measured
  const edge = '(() => { for (const o of [__pp.plane, __pp.cam]) o.updateMatrixWorld(); const q = [[-.46, .05, .64], [.46, .05, .64], [0, -.22, .64], [0, 0, -.78]].map(c => __pp.plane.position.clone().set(...c).applyMatrix4(__pp.plane.matrixWorld).project(__pp.cam)); return Math.max(...q.flatMap(v => [Math.abs(v.x), Math.abs(v.y)])); })()';
  const free = '(() => { const { S, W } = __pp, x = W.cx(S.z) + S.off; return W.wallGap(x, S.y, S.z) > .45 && W.obstacle(x, S.y, S.z) > .45; })()';
  let far = 0; const at = {};
  for (const [x, y, side] of [[.02, .5, 'left'], [.98, .5, 'right'], [.5, .04, 'up'], [.5, .98, 'down'], [.02, .02], [.98, .98], [.5, .5]]) {
    await pointer(x, y);
    await get('new Promise(r => requestAnimationFrame(() => requestAnimationFrame(() => r())))'); // browsers hand over moves once per frame
    for (let i = 0; i < 14; i++) { if (noGpu) await get('__pp.skip(.07)'); else await sleep(70); if (await get(free)) far = Math.max(far, await get(edge)); }
    if (side) at[side] = await get('({ x: __pp.S.off, y: __pp.S.y })');
  }
  const sideways = at.right.x - at.left.x, upwards = at.up.y - at.down.y;
  check(sideways > 10 && upwards > 8, `the plane goes where the ${mobile ? 'finger' : 'mouse'} points (${sideways.toFixed(0)} m sideways, ${upwards.toFixed(0)} m up)`);
  check(far > .3 && far <= 1, `the plane stays in the picture (${far.toFixed(2)} of 1)`);
  const rings = await get('__pp.S.score'), notes = await get('__pp.notes()'); await get(`location.hash = 'demo&${extra}'`); skipping = noGpu; // fly by itself for a moment, now with sound
  check(await until(`__pp.S.score > ${rings} && __pp.notes() > ${notes}`, 20), 'a caught ring plays its note');
  await get(`location.hash = '${extra}'`); skipping = false;
  await get('__pp.S.grace = 0'); await pointer(.99, .5); skipping = noGpu;
  check(await until('__pp.S.mode === "crash"', 20), 'hitting the rock ends the flight');
  skipping = false; await sleep(1700); await picture('crash'); skipping = noGpu; await until('__pp.S.crashT > 1', 20); skipping = false; await pointer(.5, .5);
  if (mobile) await tap(); else for (const type of ['keyDown', 'keyUp']) await send('Input.dispatchKeyEvent', { type, key: ' ', code: 'Space', windowsVirtualKeyCode: 32 });
  check(await until('__pp.S.mode === "fly"', 20), `${mobile ? 'a tap' : 'the space bar'} starts again`);

  // 3. The lowest quality, at full size: slow phones show this one.
  await send('Emulation.setDeviceMetricsOverride', { width: mobile ? 390 : 1280, height: mobile ? 844 : 720, deviceScaleFactor: 1, mobile });
  await send('Page.navigate', { url: 'about:blank' }); await send('Page.navigate', { url: `${url}#demo&q=0` });
  const low = await until('window.__pp && __pp.S.mode === "fly" && __pp.S.t > .1', 60); skipping = noGpu;
  check(low && await until('__pp.S.z < -112', 30), 'the lowest quality flies'); skipping = false; await picture('lowest-quality');
  check(web.size === 0, `loads nothing from the internet${web.size ? ': ' + [...web].join(', ') : ''}`);
  check(errors.size === 0, `no page errors${errors.size ? ': ' + [...errors].join(' | ').slice(0, 1500) : ''}`);
  ws.close(); await fetch(`http://127.0.0.1:${port}/json/close/${tab.id}`);
}

try {
  const port = await new Promise((ok, no) => { let text = ''; chrome.stderr.on('data', d => { text += d; const m = text.match(/127\.0\.0\.1:(\d+)/); if (m) ok(m[1]); }); chrome.on('error', no); chrome.on('exit', () => no(new Error('The browser stopped.\n' + text.slice(-1500)))); setTimeout(() => no(new Error('The browser did not start.\n' + text.slice(-1500))), 30000).unref(); });
  const s = noGpu ? .25 : 1;
  const only = process.argv.slice(2).find(a => a === 'phone' || a === 'laptop');
  if (only !== 'laptop') await play(port, 'phone', Math.round(390 * s), Math.round(844 * s), noGpu ? 1 : 2, true);
  if (only !== 'phone') await play(port, 'laptop', 1280 * s, 720 * s, 1, false);
} catch (e) { failed++; console.error(String(e?.stack || e)); }
chrome.kill(); await sleep(500);
try { fs.rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); } catch {}
console.log(failed ? `${failed} failed` : 'All checks passed. Now look at the pictures in test/pictures.');
process.exit(failed ? 1 : 0);
