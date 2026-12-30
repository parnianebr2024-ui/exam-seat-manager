/* Temporary QA helper: serve a folder and accept POST /save {name,pages:[{w,h,nonWhite,png}]} -> png/*.png */
const http = require('http'), fs = require('fs'), path = require('path');
const dir = path.resolve(process.argv[2]), port = +process.argv[3] || 8766, outDir = path.resolve(process.argv[4] || dir);
const pngDir = path.join(outDir, 'png'); fs.mkdirSync(pngDir, { recursive: true });
fs.mkdirSync(outDir, { recursive: true });
const types = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'application/javascript; charset=utf-8', '.pdf': 'application/pdf', '.png': 'image/png', '.xlsx': 'application/octet-stream', '.json': 'application/json; charset=utf-8' };
http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  if (req.method === 'POST' && u.pathname === '/savefiles') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const files = JSON.parse(body);
        for (const f of files) {
          const buf = f.base64 ? Buffer.from(f.data, 'base64') : Buffer.from(f.data, 'utf8');
          fs.writeFileSync(path.join(outDir, f.name), buf);
          console.log('SAVEDFILE', f.name, buf.length);
        }
        res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok');
      } catch (e) { res.writeHead(500); res.end(String(e)); }
    });
    return;
  }
  if (req.method === 'POST' && u.pathname === '/save') {
    let body = '';
    req.on('data', c => body += c);
    req.on('end', () => {
      try {
        const data = JSON.parse(body);
        for (const doc of data) doc.pages.forEach((pg, i) => {
          const fn = doc.name.replace(/\.pdf$/, '') + '_p' + (i + 1) + '.png';
          fs.writeFileSync(path.join(pngDir, fn), Buffer.from(pg.png, 'base64'));
          console.log('SAVED', fn, pg.w + 'x' + pg.h, 'ink=' + pg.nonWhite);
        });
        res.writeHead(200, { 'content-type': 'text/plain' }); res.end('ok');
      } catch (e) { res.writeHead(500); res.end(String(e)); }
    });
    return;
  }
  const rel = decodeURIComponent(u.pathname === '/' ? '/_render.html' : u.pathname);
  const fp = path.join(dir, rel);
  if (!fp.startsWith(dir) || !fs.existsSync(fp) || fs.statSync(fp).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'content-type': types[path.extname(fp)] || 'application/octet-stream' });
  fs.createReadStream(fp).pipe(res);
}).listen(port, '127.0.0.1', () => console.log('ready', port));
