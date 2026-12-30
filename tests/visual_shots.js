/* Visual QA helper: drive headless Chrome over CDP, seed demo data, capture screenshots + layout metrics.
   Usage: node tests/visual_shots.js <baseUrl> <outDir> */
const { spawn } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');

const base = (process.argv[2] || 'http://127.0.0.1:8772/index.html').replace(/\/index\.html$/, '');
const outDir = process.argv[3] || 'qa-screenshots';
const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const port = 9333 + Math.floor(Math.random() * 300);
const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-cdp-'));
fs.mkdirSync(outDir, { recursive: true });
const child = spawn(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--remote-debugging-port=' + port, '--user-data-dir=' + profile, 'about:blank'], { stdio: 'ignore' });
const sleep = ms => new Promise(r => setTimeout(r, ms));

(async () => {
  let wsUrl = null;
  for (let i = 0; i < 60 && !wsUrl; i++) {
    try { const list = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json(); const pg = list.find(x => x.type === 'page'); if (pg) wsUrl = pg.webSocketDebuggerUrl; } catch (e) {}
    if (!wsUrl) await sleep(250);
  }
  if (!wsUrl) throw new Error('Chrome CDP not ready');
  const ws = new WebSocket(wsUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  let id = 0; const pending = new Map(); const events = [];
  ws.onmessage = ev => {
    const m = JSON.parse(ev.data);
    if (m.id && pending.has(m.id)) { const p = pending.get(m.id); pending.delete(m.id); m.error ? p.rej(new Error(JSON.stringify(m.error))) : p.res(m.result); }
    else if (m.method) events.push(m);
  };
  const send = (method, params) => new Promise((res, rej) => { const i = ++id; pending.set(i, { res, rej }); ws.send(JSON.stringify({ id: i, method, params: params || {} })); });
  const evalJs = async expr => {
    const r = await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error((r.exceptionDetails.exception && r.exceptionDetails.exception.description) || r.exceptionDetails.text);
    return r.result.value;
  };
  const setViewport = (width, height, mobile) => send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: !!mobile });
  const shot = async name => {
    const r = await send('Page.captureScreenshot', { format: 'png', captureBeyondViewport: false });
    fs.writeFileSync(path.join(outDir, name), Buffer.from(r.data, 'base64'));
    console.log('SHOT', name);
  };
  const metrics = async label => {
    const m = await evalJs(`(()=>{const bad=[...document.querySelectorAll('body *')].filter(e=>{const r=e.getBoundingClientRect();return r.right>innerWidth+1||r.left<-1; }).filter(e=>!e.closest('.gridwrap')&&!e.closest('.sc')&&!e.closest('.nav')).slice(0,5).map(e=>e.tagName+'.'+e.className); return {label:${JSON.stringify(label)},w:innerWidth,h:innerHeight,docW:document.documentElement.scrollWidth,docH:document.documentElement.scrollHeight,overflowX:document.documentElement.scrollWidth>innerWidth,outside:bad};})()`);
    console.log('METRIC', JSON.stringify(m));
    return m;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Log.enable');
  await setViewport(1440, 900, false);
  await send('Page.navigate', { url: base + '/index.html' });
  await sleep(2500);
  // login + demo + attendance
  const setup = await evalJs(`(()=>{
    const u=document.getElementById('li-user'), p=document.getElementById('li-pass');
    u.value='admin'; p.value='admin'; A.login();
    runDemo();
    const r=S.rooms[0], ls=studentsInRoom(S,r);
    ls.slice(0,6).forEach(s=>applyAtt(r.id,s.id,'present'));
    ls.slice(6,8).forEach(s=>applyAtt(r.id,s.id,'absent'));
    ls.slice(8,10).forEach(s=>applyAtt(r.id,s.id,'late'));
    const r2=S.rooms[1]; studentsInRoom(S,r2).slice(0,4).forEach(s=>applyAtt(r2.id,s.id,'present'));
    render();
    return {user:user&&user.role, rooms:S.rooms.length, students:S.students.length, valid:validateResult(S).e.length};
  })()`);
  console.log('SETUP', JSON.stringify(setup));
  const font = await evalJs(`(async()=>{try{await document.fonts.ready; return document.fonts.check('13px Vazirmatn');}catch(e){return String(e)}})()`);
  console.log('FONT Vazirmatn loaded:', font);

  const views = {
    dashboard: `A.tab('overview'); render(); window.scrollTo(0,0);`,
    map: `A.tab('map'); ui.room=S.rooms[0].id; ui.view='map'; render(); window.scrollTo(0,0);`,
    table: `A.tab('map'); ui.room=S.rooms[0].id; ui.view='table'; render(); window.scrollTo(0,0);`,
    attendance: `A.tab('attendance'); ui.room=S.rooms[0].id; render(); window.scrollTo(0,0);`
  };
  const vps = [
    ['desktop', 1440, 900, false, ['dashboard', 'map', 'table']],
    ['tablet', 768, 1024, false, ['dashboard', 'map', 'table']],
    ['mobile', 390, 844, false, ['dashboard', 'map', 'table', 'attendance']]
  ];
  for (const [vp, w, h, mobile, names] of vps) {
    await setViewport(w, h, mobile); await sleep(300);
    for (const n of names) {
      await evalJs(views[n]); await sleep(250);
      await metrics(vp + '-' + n);
      await shot(vp + '-' + n + '.png');
    }
  }
  // live app in print media mode: UI chrome must be hidden, only content printed
  await setViewport(1120, 800, false); await sleep(200);
  await evalJs(`A.tab('map'); ui.room=S.rooms[0].id; ui.view='table'; render(); window.scrollTo(0,0);`);
  await send('Emulation.setEmulatedMedia', { media: 'print' }); await sleep(300);
  const pr = await evalJs(`(()=>{const vis=s=>{const e=document.querySelector(s); if(!e) return 'missing'; const st=getComputedStyle(e); return st.display!=='none'&&st.visibility!=='hidden';}; return {side:vis('.side'),topbar:vis('.topbar'),nav:vis('.nav'),tools:vis('.tools'),buttons:[...document.querySelectorAll('main button')].filter(b=>getComputedStyle(b).display!=='none').length, tableRows:document.querySelectorAll('main table tbody tr').length, docW:document.documentElement.scrollWidth, innerW:innerWidth};})()`);
  console.log('PRINT_MEDIA', JSON.stringify(pr));
  const thInfo = await evalJs(`(()=>{const th=document.querySelector('main table thead th'); if(!th) return null; const r=th.getBoundingClientRect(); const cs=getComputedStyle(th); return {text:th.innerText, x:r.x,y:r.y,w:r.width,h:r.height,color:cs.color,bg:cs.backgroundColor,display:cs.display,vis:cs.visibility,fs:cs.fontSize};})()`);
  console.log('PRINT_TH', JSON.stringify(thInfo));
  const pdf = await send('Page.printToPDF', { landscape: true, printBackground: true, paperWidth: 11.69, paperHeight: 8.27, marginTop: 0.4, marginBottom: 0.4, marginLeft: 0.4, marginRight: 0.4 });
  fs.writeFileSync(path.join(outDir, 'print-app-live.pdf'), Buffer.from(pdf.data, 'base64'));
  console.log('PRINT_PDF_SAVED print-app-live.pdf');
  await shot('print-app-table.png');
  await evalJs(`A.tab('map'); ui.room=S.rooms[0].id; ui.view='map'; render(); window.scrollTo(0,0);`); await sleep(300);
  const pm = await evalJs(`(()=>{const seats=[...document.querySelectorAll('.seat')]; return {seats:seats.length, visible:seats.filter(s=>{const r=s.getBoundingClientRect(); return r.width>0&&r.height>0&&getComputedStyle(s).display!=='none';}).length, docW:document.documentElement.scrollWidth};})()`);
  console.log('PRINT_MEDIA_MAP', JSON.stringify(pm));
  await shot('print-app-map.png');
  await send('Emulation.setEmulatedMedia', { media: '' });
  // modal positioning on mobile
  await setViewport(390, 844, false); await sleep(200);
  await evalJs(`A.tab('map'); ui.room=S.rooms[0].id; ui.view='map'; ui.swapMode=false; render();`);
  await evalJs(`(()=>{const s=[...document.querySelectorAll('.seat')].find(b=>b.querySelector('b')); if(s){s.click();} return true;})()`);
  const modalBox = await evalJs(`(()=>{const d=document.querySelector('.dialog'); if(!d) return null; const r=d.getBoundingClientRect(); return {x:r.x,y:r.y,w:r.width,h:r.height, fits:r.left>=0&&r.right<=innerWidth&&r.top>=0&&r.bottom<=innerHeight};})()`);
  console.log('MOBILE_MODAL', JSON.stringify(modalBox)); await shot('mobile-modal.png');
  await evalJs(`if(document.getElementById('modalRoot').innerHTML) closeModal(); ui.swapMode=false; A.tab('overview'); render();`);
  // print preview template (desktop landscape report)
  await setViewport(1120, 790, false); await sleep(200);
  const pp = process.env.PRINT_URL || '';
  if (pp) {
    await send('Page.navigate', { url: pp }); await sleep(2500);
    console.log('PRINT FONT loaded:', await evalJs(`(async()=>{try{await document.fonts.ready; return document.fonts.check('13px Vazirmatn');}catch(e){return String(e)}})()`));
    await shot('print-preview-map.png');
  }
  // console errors
  const errs = events.filter(e => e.method === 'Runtime.exceptionThrown' || (e.method === 'Log.entryAdded' && e.params.entry.level === 'error')).map(e => JSON.stringify(e.params).slice(0, 300));
  console.log('JS_ERRORS', errs.length, errs.slice(0, 5));
  ws.close(); child.kill();
  try { fs.rmSync(profile, { recursive: true, force: true }); } catch (e) {}
})().catch(e => { console.error('FAIL', e); try { child.kill(); } catch (x) {} process.exit(1); });
