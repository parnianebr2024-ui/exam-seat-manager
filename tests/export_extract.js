/* Node helper: run a headless-Chrome QA page and write its @@FILE payloads to a folder.
   Usage: node tests/export_extract.js <page.html> <outDir> */
const { execFileSync } = require('child_process');
const fs = require('fs'), os = require('os'), path = require('path');
const page = process.argv[2], outDir = process.argv[3];
if (!page || !outDir) { console.error('usage: node tests/export_extract.js page.html outDir'); process.exit(2); }
const chrome = process.env.CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-chrome-'));
const url = 'file:///' + path.resolve(page).replace(/\\/g, '/');
let dom = '';
try {
  if (process.env.QA_DOM) dom = fs.readFileSync(process.env.QA_DOM, 'utf8');
  else dom = execFileSync(chrome, ['--headless=new', '--disable-gpu', '--no-first-run', '--user-data-dir=' + tmp, '--virtual-time-budget=25000', '--dump-dom', url], { maxBuffer: 128 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }).toString('utf8');
} finally {
  try { fs.rmSync(tmp, { recursive: true, force: true }); } catch (e) {}
}
const m = dom.match(/<pre id="qaout">([\s\S]*?)<\/pre>/);
if (!m) { console.error('QA block not found'); process.exit(1); }
const text = m[1].replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
fs.mkdirSync(outDir, { recursive: true });
for (const line of text.split('\n')) {
  if (line.startsWith('PASS ') || line.startsWith('FAIL ')) console.log(line);
  if (!line.startsWith('@@FILE ')) continue;
  const rest = line.slice(7), sp1 = rest.indexOf(' '), sp2 = rest.indexOf(' ', sp1 + 1);
  const name = rest.slice(0, sp1), kind = rest.slice(sp1 + 1, sp2), data = rest.slice(sp2 + 1);
  const buf = kind === 'b64' ? Buffer.from(data, 'base64') : Buffer.from(data, 'utf8');
  fs.writeFileSync(path.join(outDir, name), buf);
  console.log('WROTE', name, buf.length + ' bytes');
}
