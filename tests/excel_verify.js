/* Parse dumped DOM from tests/excel_reopen.html and validate reopened workbooks.
   Usage: node tests/excel_verify.js dom.html */
const fs = require('fs');
const dom = fs.readFileSync(process.argv[2], 'utf8');
const raw = (dom.match(/<pre id="out">([\s\S]*?)<\/pre>/) || [])[1] || '';
const txt = raw.replace(/&quot;/g, '"').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&#39;/g, "'");
const data = JSON.parse(txt);
let pass = 0, fail = 0;
const T = (name, cond, extra) => { if (cond) { pass++; console.log('PASS', name); } else { fail++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); } };
const nums = rows => rows.map(r => String(r[0]));
for (const wb of data) {
  if (wb.error) { T(wb.file + ' parsed', false, wb.error); continue; }
  T(wb.file + ' reopened with sheets=' + wb.names.join('|'), wb.names.length >= 1);
  T(wb.file + ' workbook RTL view', wb.wbRTL === true);
  if (wb.file === 'exam-map.xlsx') {
    const s = wb.sheets[wb.names[0]];
    const flat = s.rows.map(r => r.join(' | ')).join('\n');
    T('map lists seats + students + obstacles', flat.includes('صندلی 1:') && flat.includes('مانع') && !flat.includes('undefined'));
  }
  if (wb.file === 'exam-list.xlsx') {
    const s = wb.sheets[wb.names[0]];
    T('list header row Persian', s.rows[3][0] === 'ردیف' && s.rows[3][2] === 'نام دانش‌آموز' && s.rows[3][6] === 'وضعیت حضور', s.rows[3]);
    const body = s.rows.slice(4).filter(r => r.some(c => String(c).trim() !== ''));
    T('list has student rows', body.length > 0 && body.length <= 30, body.length);
    global.listCount = body.length;
    T('list has no duplicate student numbers', new Set(body.map(r => r[3])).size === body.length);
    T('list attendance statuses present', body.some(r => r[6] === 'حاضر') && body.some(r => r[6] === 'غایب') && body.some(r => r[6] === 'تأخیرکرده') && body.some(r => r[6] === 'ثبت نشده'));
    T('list seat numbers unique & complete', new Set(body.map(r => r[1])).size === body.length && body.every(r => +r[1] > 0));
  }
  if (wb.file === 'exam-attendance.xlsx') {
    const s = wb.sheets[wb.names[0]];
    T('attendance has signature column', s.rows[3][7] === 'امضا', s.rows[3]);
    const body = s.rows.slice(4).filter(r => r.some(c => String(c).trim() !== ''));
    T('attendance rows match list rows', body.length === global.listCount, body.length);
    T('attendance no duplicate rows', new Set(body.map(r => r[3])).size === body.length);
  }
  if (wb.file === 'exam-consolidated.xlsx') {
    T('consolidated sheets = summary + 3 rooms', wb.names.length === 4 && wb.names[0] === 'خلاصه' && wb.names[1] === 'فضای A', wb.names);
    const sum = wb.sheets['خلاصه'].rows;
    const total = sum.find(r => String(r[0]).includes('جمع کل'));
    T('consolidated summary has total row', !!total, sum.map(r => r[0]));
    T('consolidated summary total = 30 students', total && total[4] === 30, total);
    const roomRows = wb.names.slice(1).map((n, i) => ({ name: n, rows: wb.sheets[n].rows.slice(4).filter(r => r.some(c => String(c).trim() !== '')) }));
    const counts = roomRows.map(x => x.rows.length);
    T('consolidated room rows sum to total', counts.reduce((a, b) => a + b, 0) === 30, counts);
    const all = roomRows.flatMap(x => x.rows.map(r => String(r[3])));
    T('consolidated no duplicates across rooms', new Set(all).size === 30, new Set(all).size);
    T('consolidated room A rows match single-room list', counts[0] === global.listCount, [counts[0], global.listCount]);
  }
}
console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
