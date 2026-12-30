/* Node helper: rasterize generated PDFs with pdf.js in headless Chrome and write PNGs.
   Usage: node tests/pdf_render.js <dirWithPdfs> */
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const dir = process.argv[2];
if (!dir) { console.error('usage: node tests/pdf_render.js dir'); process.exit(2); }
const abs = path.resolve(dir);
const pdfs = fs.readdirSync(abs).filter(f => f.endsWith('.pdf'));
const payload = {};
for (const f of pdfs) payload[f] = fs.readFileSync(path.join(abs, f)).toString('base64');
const html = `<!doctype html><html><head><meta charset="utf-8"><title>pdf render</title></head><body>
<pre id="info">loading</pre><pre id="pdfout"></pre>
<script src="pdf.min.js"></script>
<script>
(async()=>{
  const out=[]; const pdfs=${JSON.stringify(payload)};
  try{
    pdfjsLib.GlobalWorkerOptions.workerSrc='pdf.worker.min.js';
    for(const name of Object.keys(pdfs)){
      const bin=atob(pdfs[name]); const u=new Uint8Array(bin.length);
      for(let i=0;i<bin.length;i++) u[i]=bin.charCodeAt(i);
      const doc=await pdfjsLib.getDocument({data:u}).promise;
      const pages=[];
      for(let p=1;p<=doc.numPages;p++){
        const pg=await doc.getPage(p), vp=pg.getViewport({scale:1.2});
        const c=document.createElement('canvas'); c.width=Math.ceil(vp.width); c.height=Math.ceil(vp.height);
        const ctx=c.getContext('2d'); ctx.fillStyle='#fff'; ctx.fillRect(0,0,c.width,c.height);
        await pg.render({canvasContext:ctx,viewport:vp}).promise;
        const d=ctx.getImageData(0,0,c.width,c.height).data; let nonWhite=0;
        for(let i=0;i<d.length;i+=4*17){ if(d[i]<245||d[i+1]<245||d[i+2]<245) nonWhite++; }
        pages.push({w:c.width,h:c.height,nonWhite,png:c.toDataURL('image/png').split(',')[1]});
      }
      out.push({name,pages});
    }
  }catch(e){ document.getElementById('info').textContent='ERR '+(e&&e.stack||e); return; }
  if (location.protocol.startsWith('http')) { try { await fetch('/save',{method:'POST',body:JSON.stringify(out)}); } catch(e) { document.getElementById('info').textContent='POSTERR '+e; } }
  document.getElementById('info').textContent='OK '+out.map(o=>o.name+':'+o.pages.length).join(' ');
  document.getElementById('pdfout').textContent=JSON.stringify(out);
})();
</script></body></html>`;
const htmlPath = path.join(abs, '_render.html');
fs.writeFileSync(htmlPath, html);
const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-chrome-'));
let dom = '';
try {
  if (process.env.QA_DOM) dom = fs.readFileSync(process.env.QA_DOM, 'utf8');
  else dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + tmp, '--virtual-time-budget=40000', '--dump-dom', 'file:///' + htmlPath.replace(/\\/g, '/')], { maxBuffer: 512 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
} finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {} }
const info = (dom.match(/<pre id="info">([\s\S]*?)<\/pre>/) || [])[1];
console.log('INFO:', info);
const raw = (dom.match(/<pre id="pdfout">([\s\S]*?)<\/pre>/) || [])[1] || '';
const txt = raw.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");
if (!txt.trim()) { console.error('no pdfout'); process.exit(1); }
const data = JSON.parse(txt);
const pngDir = path.join(abs, 'png'); fs.mkdirSync(pngDir, { recursive: true });
for (const doc of data) {
  doc.pages.forEach((pg, i) => {
    const fn = doc.name.replace(/\.pdf$/, '') + '_p' + (i + 1) + '.png';
    fs.writeFileSync(path.join(pngDir, fn), Buffer.from(pg.png, 'base64'));
    console.log(fn, pg.w + 'x' + pg.h, 'ink=' + pg.nonWhite);
  });
}
fs.rmSync(htmlPath, { force: true });
