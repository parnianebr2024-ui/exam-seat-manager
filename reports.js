/* reports.js — قالب‌های چاپ، خروجی HTML، PDF و Excel */
const RKIND_TITLE = { map: 'نقشه صندلی اتاق', list: 'فهرست صندلی دانش‌آموزان', attendance: 'برگه حضور و غیاب', consolidated: 'گزارش تلفیقی آزمون' };
const REPORT_PAGE = { w: 1120, h: 790 };
function reportMeta(rooms) {
  return { exam: S.exam || 'آزمون', date: S.date || '—', rooms: rooms.length === 1 ? rooms[0].name : 'همهٔ اتاق‌ها', at: new Date().toLocaleString('fa-IR') };
}
function reportRooms(kind) {
  if (!RKIND_TITLE[kind]) return null;
  if (kind === 'consolidated') {
    if (!(isAdmin() || isDeputy())) { setMsg('این گزارش فقط برای مدیر و معاون در دسترس است.', true); return null; }
    const rs = S.rooms.filter(r => studentsInRoom(S, r).length > 0);
    if (!rs.length) { setMsg('هیچ اتاقی دانش‌آموز ندارد.', true); return null; }
    return rs;
  }
  const r = curRoom();
  if (!r) { setMsg('اتاقی انتخاب نشده است.', true); return null; }
  if (!canViewRoom(r.id)) { setMsg('به این اتاق دسترسی ندارید.', true); return null; }
  if (kind === 'map' || kind === 'list') {
    if (!S.result?.maps?.[r.id]) { setMsg('برای این اتاق چیدمانی تولید نشده است.', true); return null; }
    const v = validateRoom(S, r.id);
    if (v.e.length) { setMsg('چیدمان این اتاق معتبر نیست: ' + v.e[0], true); return null; }
  }
  if (kind === 'attendance' && !studentsInRoom(S, r).length) { setMsg('دانش‌آموزی به این اتاق تخصیص نیافته است.', true); return null; }
  return [r];
}

/* ---------- قالب HTML ---------- */
const PRINT_CSS = `@page{size:A4 landscape;margin:10mm}
*{box-sizing:border-box}
body{font-family:Vazirmatn,Tahoma,sans-serif;color:#111;margin:0;padding:14px 16px 46px;direction:rtl;background:#fff;font-size:12px}
h1{font-size:17px;margin:0 0 4px}h2{font-size:14px;margin:0 0 6px}
.rphead{display:flex;flex-wrap:wrap;gap:4px 18px;align-items:baseline;border-bottom:2px solid #222;padding-bottom:6px;margin-bottom:12px;font-size:12px}
.rphead b{font-size:16px}
.rp{break-after:page;page-break-after:always;margin-bottom:16px}.rp:last-of-type{break-after:auto;page-break-after:auto}
.rpmeta{margin:4px 0 8px;color:#333;font-size:11px}
table{border-collapse:collapse;width:100%;margin-bottom:10px}
th,td{border:1px solid #555;padding:3px 5px;text-align:center;font-size:11px;vertical-align:middle}
thead{display:table-header-group}tr{page-break-inside:avoid}
thead th{background:#eceff0;font-weight:700}
table.seatmap{table-layout:fixed}table.seatmap td{height:60px;padding:2px}
table.seatmap td.na{border:0;background:#fff}table.seatmap td.off{background:#e2e2e2;color:#666;font-size:10px}
table.seatmap td.seatc b{display:block;font-size:13px}table.seatmap td.seatc span{display:block;font-size:10px;overflow:hidden;white-space:nowrap;text-overflow:ellipsis}
table.seatmap td.seatc small{display:block;font-size:9px;color:#333}table.seatmap td.seatc i{display:block;font-style:normal;font-size:9px;font-weight:700}
table.seatmap td.st-present{border-bottom:4px solid #2f9e5b}table.seatmap td.st-absent{border-bottom:4px solid #c94a40}table.seatmap td.st-late{border-bottom:4px solid #d18b1f}
.printfoot{position:fixed;bottom:0;right:0;left:0;border-top:1px solid #888;padding:4px 6px;font-size:10px;color:#444;text-align:center;background:#fff}
@media print{body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.printfoot{position:fixed}button,input,select,.noprint{display:none !important}}`;
function rpHeader(title, meta) {
  return `<div class="rphead"><b>${esc(title)}</b><span>آزمون: ${esc(meta.exam)}</span><span>تاریخ آزمون: ${esc(meta.date)}</span><span>اتاق: ${esc(meta.rooms)}</span><span>زمان تولید: ${esc(meta.at)}</span></div>`;
}
function rpRoomMeta(r) {
  const m = S.result?.maps?.[r.id], mode = m ? (MODE[S.result.mode] || '') : 'بدون چیدمان';
  return `<div class="rpmeta">اتاق: <b>${esc(r.name)}</b> | ظرفیت: ${capacityOf(r)} | اشغال: ${occSeats(r)} | دانش‌آموز: ${studentsInRoom(S, r).length} | حالت چیدمان: ${esc(mode)} | ${attSummaryText(roomAttStats(r))}</div>`;
}
function mapSectionHtml(r) {
  const map = S.result?.maps?.[r.id] || {};
  let h = `<div class="rp"><h2>نقشه صندلی — ${esc(r.name)}</h2>${rpRoomMeta(r)}<table class="seatmap"><tbody>`;
  for (let y = 0; y < r.rows; y++) {
    h += '<tr>';
    for (let x = 0; x < r.cols; x++) {
      const k = y + ',' + x;
      if (y >= r.caps[x]) { h += '<td class="na"></td>'; continue; }
      if (r.off[k]) { h += '<td class="off">مانع</td>'; continue; }
      const sid = map[k], s = sid ? studentOf(S, sid) : null, att = s ? attSt(r.id, s.id) : '';
      h += `<td class="seatc ${att ? 'st-' + att : ''}" style="background:${s ? COL[s.g] : '#fff'}${r.left[k] ? ';outline:2px solid #d99000;outline-offset:-3px' : ''}"><small>صندلی ${seatNo(r, k)}${r.left[k] ? ' (چپ)' : ''}</small>${s ? `<b>${esc(s.no)}</b><span>${esc(nameOf(s))}</span><small>${esc(G[s.g])}</small>${att ? `<i>${ATT_L[att]}</i>` : ''}` : '<span>خالی</span>'}</td>`;
    }
    h += '</tr>';
  }
  h += `</tbody></table>${legendPrint()}</div>`;
  return h;
}
function listSectionHtml(r) {
  const rows = roomRowsData(r);
  let h = `<div class="rp"><h2>فهرست صندلی دانش‌آموزان — ${esc(r.name)}</h2>${rpRoomMeta(r)}<table class="data"><thead><tr><th>ردیف</th><th>صندلی</th><th>نام دانش‌آموز</th><th>شماره دانش‌آموزی</th><th>پایه</th><th>رشته</th><th>وضعیت حضور</th></tr></thead><tbody>`;
  rows.forEach(({ s, seat, att }, i) => { h += `<tr><td>${i + 1}</td><td>${seat ?? '—'}</td><td>${esc(nameOf(s))}</td><td>${esc(s.no)}</td><td>${levelOf(s.g)}</td><td>${fieldOf(s.g)}</td><td>${att ? ATT_L[att] : 'ثبت نشده'}</td></tr>`; });
  if (!rows.length) h += '<tr><td colspan="7">دانش‌آموزی ثبت نشده است.</td></tr>';
  return h + '</tbody></table></div>';
}
function attSectionHtml(r, forSign) {
  const rows = roomRowsData(r), st = roomAttStats(r);
  let h = `<div class="rp"><h2>برگه حضور و غیاب — ${esc(r.name)}</h2>${rpRoomMeta(r)}<div class="rpmeta">${attSummaryText(st)} | تاریخ آزمون: ${esc(S.date || '—')} | مراقب: ${esc(proctorForRoom(r))}</div><table class="data"><thead><tr><th>ردیف</th><th>صندلی</th><th>نام دانش‌آموز</th><th>شماره دانش‌آموزی</th><th>پایه</th><th>رشته</th><th>وضعیت حضور</th>${forSign ? '<th style="width:120px">امضا</th>' : ''}</tr></thead><tbody>`;
  rows.forEach(({ s, seat, att }, i) => {
    h += `<tr><td>${i + 1}</td><td>${seat ?? '—'}</td><td>${esc(nameOf(s))}</td><td>${esc(s.no)}</td><td>${levelOf(s.g)}</td><td>${fieldOf(s.g)}</td><td>${att ? ATT_L[att] : 'ثبت نشده'}</td>${forSign ? '<td style="height:22px"></td>' : ''}</tr>`;
  });
  if (!rows.length) h += `<tr><td colspan="${forSign ? 8 : 7}">دانش‌آموزی ثبت نشده است.</td></tr>`;
  return h + '</tbody></table></div>';
}
function consSummaryHtml(rooms) {
  let h = `<div class="rp"><h2>خلاصهٔ اتاق‌ها</h2><table class="data"><thead><tr><th>اتاق</th><th>ظرفیت</th><th>اشغال</th><th>خالی</th><th>دانش‌آموز</th><th>مراقب</th><th>حاضر</th><th>غایب</th><th>تأخیر</th><th>ثبت‌نشده</th><th>وضعیت حضور</th></tr></thead><tbody>`;
  let T = { p: 0, a: 0, l: 0, u: 0, total: 0 };
  rooms.forEach(r => {
    const cap = capacityOf(r), occ = occSeats(r), st = roomAttStats(r);
    T.p += st.p; T.a += st.a; T.l += st.l; T.u += st.u; T.total += st.total;
    h += `<tr><td>${esc(r.name)}</td><td>${cap}</td><td>${occ}</td><td>${cap - occ}</td><td>${st.total}</td><td>${esc(proctorForRoom(r))}</td><td>${st.p}</td><td>${st.a}</td><td>${st.l}</td><td>${st.u}</td><td>${attStatusText(st)}</td></tr>`;
  });
  h += `<tr><th>جمع کل</th><th></th><th></th><th></th><th>${T.total}</th><th></th><th>${T.p}</th><th>${T.a}</th><th>${T.l}</th><th>${T.u}</th><th>${attStatusText(T)}</th></tr>`;
  return h + '</tbody></table></div>';
}
function templateHtml(kind, rooms) {
  const meta = reportMeta(rooms), title = RKIND_TITLE[kind];
  let body = rpHeader(title, meta);
  if (kind === 'map') body += rooms.map(mapSectionHtml).join('');
  else if (kind === 'list') body += rooms.map(listSectionHtml).join('');
  else if (kind === 'attendance') body += rooms.map(r => attSectionHtml(r, true)).join('');
  else body += consSummaryHtml(rooms) + rooms.map(listSectionHtml).join('');
  const foot = `${esc(meta.exam)} | تاریخ آزمون: ${esc(meta.date)} | اتاق: ${esc(meta.rooms)} | زمان تولید: ${esc(meta.at)}`;
  return `<!doctype html><html lang="fa" dir="rtl"><head><meta charset="utf-8"><title>${esc(title)} — ${esc(meta.exam)}</title><link href="https://fonts.googleapis.com/css2?family=Vazirmatn:wght@400;700&display=swap" rel="stylesheet"><style>${PRINT_CSS}</style></head><body><div class="printfoot">${foot} — صفحهٔ چاپی از سامانه مدیریت آزمون</div>${body}</body></html>`;
}
function printHtml(html) {
  let f = $('printframe'); if (f) f.remove();
  f = document.createElement('iframe'); f.id = 'printframe'; f.title = 'پیش‌نمایش چاپ';
  f.style.cssText = 'position:fixed;width:0;height:0;border:0;right:0;bottom:0;visibility:hidden';
  document.body.appendChild(f);
  f.onload = () => {
    const w = f.contentWindow; if (!w) return;
    const cleanup = () => setTimeout(() => { if (f.parentNode) f.remove(); }, 300);
    try { w.addEventListener('afterprint', cleanup); } catch (e) { }
    setTimeout(() => { try { w.focus(); w.print(); } catch (e) { } }, 500);
  };
  f.srcdoc = html;
}
function download(filename, blob) {
  const a = document.createElement('a'), url = URL.createObjectURL(blob);
  a.href = url; a.download = filename; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 800);
}

/* ---------- PDF ---------- */
function pdfHead(x, title, meta) {
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000';
  x.font = 'bold 16px Vazirmatn,Tahoma'; x.fillText(title, 560, 28, 1040);
  x.font = '10.5px Vazirmatn,Tahoma'; x.fillStyle = '#333';
  x.fillText(`آزمون: ${meta.exam} | تاریخ آزمون: ${meta.date} | اتاق: ${meta.rooms} | زمان تولید: ${meta.at}`, 560, 49, 1040);
}
function pdfTable(x, cols, rows, top) {
  const right = 1090, headH = 26, rowH = 22;
  x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineWidth = 1;
  let cx = right; const centers = [];
  for (const c of cols) { centers.push(cx - c.w / 2); cx -= c.w; }
  const left = cx;
  x.font = 'bold 11px Vazirmatn,Tahoma'; x.fillStyle = '#eef3f3'; x.fillRect(left, top, right - left, headH);
  x.strokeStyle = '#98a9aa'; let hx = right;
  cols.forEach((c, i) => { x.strokeRect(hx - c.w, top, c.w, headH); x.fillStyle = '#1d3336'; x.fillText(c.t, centers[i], top + headH / 2, c.w - 4); hx -= c.w; });
  x.font = '10.5px Vazirmatn,Tahoma';
  rows.forEach((r, ri) => {
    const y = top + headH + ri * rowH;
    if (ri % 2 === 0) { x.fillStyle = '#f6f8f8'; x.fillRect(left, y, right - left, rowH); }
    let rx = right;
    cols.forEach((c, i) => {
      x.strokeStyle = '#d5dedd'; x.strokeRect(rx - c.w, y, c.w, rowH);
      x.fillStyle = '#111'; x.fillText(String(r[i] ?? ''), centers[i], y + rowH / 2, c.w - 4); rx -= c.w;
    });
  });
}
const PDF_LIST_COLS = [{ t: 'ردیف', w: 55 }, { t: 'صندلی', w: 70 }, { t: 'نام دانش‌آموز', w: 260 }, { t: 'شماره', w: 110 }, { t: 'پایه', w: 90 }, { t: 'رشته', w: 90 }, { t: 'وضعیت حضور', w: 130 }];
const PDF_ATT_COLS = PDF_LIST_COLS.concat([{ t: 'امضا', w: 160 }]);
function pdfListCols(att) { return att ? PDF_ATT_COLS : PDF_LIST_COLS; }
function roomAoa(kind, r, meta) {
  const rows = roomRowsData(r);
  const head = [RKIND_TITLE[kind] + ' — ' + r.name], mline = [meta.exam, 'تاریخ آزمون: ' + meta.date, 'اتاق: ' + r.name, 'زمان تولید: ' + meta.at];
  if (kind === 'map') {
    const map = S.result?.maps?.[r.id] || {}, grid = [head, mline, []];
    for (let y = 0; y < r.rows; y++) {
      const line = [];
      for (let x = 0; x < r.cols; x++) {
        const k = y + ',' + x;
        if (y >= r.caps[x]) { line.push(''); continue; }
        if (r.off[k]) { line.push('مانع'); continue; }
        const sid = map[k], s = sid ? studentOf(S, sid) : null, att = s ? attSt(r.id, s.id) : '';
        line.push(`صندلی ${seatNo(r, k)}${r.left[k] ? ' (چپ)' : ''}: ` + (s ? `${s.no} | ${nameOf(s)} | ${G[s.g]} | ${att ? ATT_L[att] : 'ثبت نشده'}` : 'خالی'));
      }
      grid.push(line);
    }
    return grid;
  }
  const aoa = [head, mline, [], kind === 'attendance' ? ['ردیف', 'صندلی', 'نام دانش‌آموز', 'شماره دانش‌آموزی', 'پایه', 'رشته', 'وضعیت حضور', 'امضا'] : ['ردیف', 'صندلی', 'نام دانش‌آموز', 'شماره دانش‌آموزی', 'پایه', 'رشته', 'وضعیت حضور']];
  rows.forEach(({ s, seat, att }, i) => {
    const line = [i + 1, seat ?? '—', nameOf(s), s.no, levelOf(s.g), fieldOf(s.g), att ? ATT_L[att] : 'ثبت نشده'];
    if (kind === 'attendance') line.push('');
    aoa.push(line);
  });
  return aoa;
}
function pdfRoomPages(rooms, kind, pages, meta) {
  const title = RKIND_TITLE[kind], rowH = 22, top = 86, chunk = Math.floor((742 - top - 26) / rowH);
  rooms.forEach(r => {
    const rows = roomRowsData(r);
    if (!rows.length) {
      pages.push(x => { pdfHead(x, `${title} — ${r.name}`, meta); x.font = '12px Vazirmatn,Tahoma'; x.fillText('دانش‌آموزی ثبت نشده است.', 560, 400); });
      return;
    }
    for (let i = 0; i < rows.length; i += chunk) {
      const part = rows.slice(i, i + chunk);
      pages.push(x => {
        pdfHead(x, `${title} — ${r.name}`, meta);
        const data = part.map(({ s, seat, att }, j) => {
          const line = [i + j + 1, seat ?? '—', nameOf(s), s.no, levelOf(s.g), fieldOf(s.g), att ? ATT_L[att] : 'ثبت نشده'];
          if (kind === 'attendance') line.push('');
          return line;
        });
        pdfTable(x, pdfListCols(kind === 'attendance'), data, top);
        x.font = '10.5px Vazirmatn,Tahoma'; x.fillStyle = '#333'; x.textAlign = 'center'; x.textBaseline = 'middle';
        x.fillText(`${attSummaryText(roomAttStats(r))} | مراقب: ${proctorForRoom(r)}`, 560, 752, 1000);
      });
    }
  });
}
function pdfMapPages(rooms, pages, meta) {
  rooms.forEach(r => {
    pages.push(x => {
      pdfHead(x, `نقشه صندلی اتاق — ${r.name}`, meta);
      const map = S.result?.maps?.[r.id] || {}, cols = r.cols, rows = r.rows, top = 74, availW = 1040, availH = 636;
      const cw = Math.min(availW / cols, 190), ch = Math.min(availH / rows, 100);
      const fs = Math.max(5.5, Math.min(11, cw / 11, ch / 7));
      x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let y = 0; y < rows; y++) for (let i = 0; i < cols; i++) {
        const k = y + ',' + i; if (y >= r.caps[i]) continue;
        const px = 1090 - (i + 1) * cw, py = top + y * ch;
        if (r.off[k]) { x.fillStyle = '#e6e6e6'; x.fillRect(px + 1, py + 1, cw - 2, ch - 2); x.strokeStyle = '#999'; x.lineWidth = 1; x.strokeRect(px + 1, py + 1, cw - 2, ch - 2); x.fillStyle = '#666'; x.font = '9.5px Vazirmatn,Tahoma'; x.fillText('مانع', px + cw / 2, py + ch / 2); continue; }
        const sid = map[k], s = sid ? studentOf(S, sid) : null, att = s ? attSt(r.id, s.id) : '';
        x.fillStyle = s ? COL[s.g] : '#fff';
        x.strokeStyle = r.left[k] ? '#d99000' : (att ? ATT_COLOR[att] : '#555');
        x.lineWidth = r.left[k] || att ? 3 : 1;
        x.fillRect(px + 1, py + 1, cw - 2, ch - 2); x.strokeRect(px + 1, py + 1, cw - 2, ch - 2);
        x.fillStyle = '#000'; x.font = `${fs}px Vazirmatn,Tahoma`;
        const lines = [`ص ${seatNo(r, k)}${r.left[k] ? ' (چپ)' : ''}`];
        if (s) { lines.push(`ش ${s.no}`, nameOf(s), G[s.g]); if (att) lines.push(ATT_L[att]); } else lines.push('خالی');
        const lh = Math.min(ch / (lines.length + 0.8), fs * 1.55);
        lines.forEach((t, li) => x.fillText(t, px + cw / 2, py + ch / 2 + (li - (lines.length - 1) / 2) * lh, cw - 6));
      }
      x.fillStyle = '#333'; x.font = '9.5px Vazirmatn,Tahoma'; x.textAlign = 'center';
      x.fillText('راهنما: رنگ زمینه = گروه | قاب سبز = حاضر، قرمز = غایب، نارنجی = تأخیر | قاب طلایی = چپ‌دست | خاکستری = مانع | ' + attSummaryText(roomAttStats(r)), 560, 748, 1060);
    });
  });
}
function pdfConsSummary(rooms, pages, meta) {
  const cols = [{ t: 'اتاق', w: 140 }, { t: 'ظرفیت', w: 62 }, { t: 'اشغال', w: 62 }, { t: 'خالی', w: 62 }, { t: 'دانش‌آموز', w: 68 }, { t: 'مراقب', w: 150 }, { t: 'حاضر', w: 56 }, { t: 'غایب', w: 56 }, { t: 'تأخیر', w: 56 }, { t: 'ثبت‌نشده', w: 66 }, { t: 'وضعیت', w: 108 }];
  const all = rooms.map(r => {
    const st = roomAttStats(r), cap = capacityOf(r), occ = occSeats(r);
    return [r.name, cap, occ, cap - occ, st.total, proctorForRoom(r), st.p, st.a, st.l, st.u, attStatusText(st)];
  });
  const T = { p: 0, a: 0, l: 0, u: 0, total: 0 };
  rooms.forEach(r => { const st = roomAttStats(r); T.p += st.p; T.a += st.a; T.l += st.l; T.u += st.u; T.total += st.total; });
  all.push(['جمع کل', '', '', '', T.total, '', T.p, T.a, T.l, T.u, attStatusText(T)]);
  const rowH = 22, top = 86, chunk = Math.floor((742 - top - 26) / rowH);
  for (let i = 0; i < all.length; i += chunk) {
    const part = all.slice(i, i + chunk);
    pages.push(x => { pdfHead(x, 'گزارش تلفیقی آزمون — خلاصهٔ اتاق‌ها', meta); pdfTable(x, cols, part, top); });
  }
}
function pdfBuild(kind, rooms) {
  const meta = reportMeta(rooms), pages = [];
  if (kind === 'map') pdfMapPages(rooms, pages, meta);
  else if (kind === 'list' || kind === 'attendance') pdfRoomPages(rooms, kind, pages, meta);
  else { pdfConsSummary(rooms, pages, meta); pdfRoomPages(rooms, 'list', pages, meta); }
  const pdf = new window.jspdf.jsPDF({ orientation: 'l', unit: 'px', format: [REPORT_PAGE.w, REPORT_PAGE.h], hotfixes: ['px_scaling'] });
  pages.forEach((p, i) => {
    const c = document.createElement('canvas'); c.width = REPORT_PAGE.w; c.height = REPORT_PAGE.h;
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, REPORT_PAGE.w, REPORT_PAGE.h);
    x.direction = 'rtl'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = '#000'; p(x);
    x.strokeStyle = '#888'; x.lineWidth = 1; x.beginPath(); x.moveTo(30, 762); x.lineTo(1090, 762); x.stroke();
    x.fillStyle = '#333'; x.font = '10px Vazirmatn,Tahoma'; x.textBaseline = 'middle';
    x.textAlign = 'center'; x.fillText(`صفحه ${i + 1} از ${pages.length}`, 560, 775);
    x.textAlign = 'right'; x.fillText(meta.at, 1090, 775);
    x.textAlign = 'left'; x.fillText('سامانه مدیریت آزمون', 30, 775);
    if (i) pdf.addPage([REPORT_PAGE.w, REPORT_PAGE.h], 'l');
    pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', 0, 0, REPORT_PAGE.w, REPORT_PAGE.h);
  });
  return pdf.output('blob');
}

/* ---------- PDF متنی (قابل انتخاب و جستجو) ---------- */
const PDF_FONT = 'Vazirmatn';
function registerPdfFonts(doc) {
  const f = window.PDF_FONTS || {};
  doc.addFileToVFS('Vazirmatn-Regular.ttf', f.regular);
  doc.addFont('Vazirmatn-Regular.ttf', PDF_FONT, 'normal');
  if (f.bold) { doc.addFileToVFS('Vazirmatn-Bold.ttf', f.bold); doc.addFont('Vazirmatn-Bold.ttf', PDF_FONT, 'bold'); }
}
/* jsPDF writes Arabic presentation-form codepoints to the ToUnicode map; map them back to base letters so text search works. */
function fixPdfToUnicode(doc, style) {
  let font; try { font = doc.internal.getFont(PDF_FONT, style); } catch (e) { return; }
  const tu = font && font.metadata && font.metadata.toUnicode; if (!tu) return;
  for (const k of Object.keys(tu)) {
    const v = tu[k];
    if (v >= 0xFB50 && v <= 0xFEFF) {
      const n = String.fromCharCode(v).normalize('NFKC');
      if (!n) continue;
      if (n.length > 1) tu[k] = (v === 0xFEFB || v === 0xFEFC) ? 0xE000 : n.codePointAt(0);
      else tu[k] = n.codePointAt(0);
    }
  }
}
/* jsPDF ToUnicode entries hold one code unit; lam-alef ligatures expand to two letters. Patch the CMap stream directly. */
function patchPdfLigatureUnicode(buf) {
  const u = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000));
  const edits = [];
  let pos = 0;
  while (true) {
    const idx = s.indexOf('beginbfchar', pos); if (idx < 0) break;
    const st = s.lastIndexOf('stream', idx), dictStart = s.lastIndexOf('<<', st), cs = s.indexOf('\n', st) + 1, en = s.indexOf('endstream', idx);
    if (st < 0 || dictStart < 0 || cs <= 0 || en < 0) { pos = idx + 10; continue; }
    const oldBlock = s.slice(cs, en);
    const newBlock = oldBlock.replace(/<([0-9a-f]{4})><e000>/gi, (m, g) => `<${g}><06440627>`);
    if (newBlock !== oldBlock) {
      const delta = newBlock.length - oldBlock.length;
      const dict = s.slice(dictStart, st);
      const re = /\/Length1?\s+(\d+)/g; let m;
      while ((m = re.exec(dict))) {
        const numStart = dictStart + m.index + m[0].length - m[1].length;
        edits.push({ start: numStart, end: numStart + m[1].length, text: String(+m[1] + delta) });
      }
      edits.push({ start: cs, end: en, text: newBlock });
    }
    pos = en;
  }
  edits.sort((a, b) => b.start - a.start);
  for (const e of edits) s = s.slice(0, e.start) + e.text + s.slice(e.end);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i) & 0xff;
  return out;
}
/* Canvas-like adapter so the same page drawing functions can write vector PDF text and shapes. */
function pdfVectorAdapter(doc) {
  const rgb = c => {
    if (typeof c !== 'string') return [0, 0, 0];
    c = c.trim();
    let m = /^#([0-9a-f]{3})$/i.exec(c);
    if (m) return m[1].split('').map(x => parseInt(x + x, 16));
    m = /^#([0-9a-f]{6})$/i.exec(c);
    if (m) return [parseInt(m[1].slice(0, 2), 16), parseInt(m[1].slice(2, 4), 16), parseInt(m[1].slice(4, 6), 16)];
    return [0, 0, 0];
  };
  const st = { fillStyle: '#000', strokeStyle: '#000', lineWidth: 1, textAlign: 'center', textBaseline: 'middle', font: '10px Vazirmatn,Tahoma' };
  let fpx = 10, fbold = false, lx = 0, ly = 0;
  return {
    get fillStyle() { return st.fillStyle; }, set fillStyle(v) { st.fillStyle = v; },
    get strokeStyle() { return st.strokeStyle; }, set strokeStyle(v) { st.strokeStyle = v; },
    get lineWidth() { return st.lineWidth; }, set lineWidth(v) { st.lineWidth = v; },
    get textAlign() { return st.textAlign; }, set textAlign(v) { st.textAlign = v; },
    get textBaseline() { return st.textBaseline; }, set textBaseline(v) { st.textBaseline = v; },
    get direction() { return 'rtl'; }, set direction(v) { },
    get font() { return st.font; },
    set font(v) { st.font = v; const m = /(bold)?\s*([\d.]+)px/.exec(String(v)); if (m) { fbold = !!m[1]; fpx = +m[2]; } },
    fillRect(x, y, w, h) { doc.setFillColor(...rgb(st.fillStyle)); doc.rect(x, y, w, h, 'F'); },
    strokeRect(x, y, w, h) { doc.setDrawColor(...rgb(st.strokeStyle)); doc.setLineWidth(st.lineWidth); doc.rect(x, y, w, h, 'S'); },
    beginPath() { lx = 0; ly = 0; },
    moveTo(x, y) { lx = x; ly = y; },
    lineTo(x, y) { doc.setDrawColor(...rgb(st.strokeStyle)); doc.setLineWidth(st.lineWidth); doc.line(lx, ly, x, y); lx = x; ly = y; },
    stroke() { },
    fillText(text, x, y, maxWidth) {
      const style = (fbold && window.PDF_FONTS && window.PDF_FONTS.bold) ? 'bold' : 'normal';
      doc.setFont(PDF_FONT, style);
      let str = String(text == null ? '' : text), size = fpx;
      doc.setFontSize(size);
      const mw = Number(maxWidth) || 0;
      if (mw > 0) {
        while (size > 5.5 && doc.getTextWidth(str) > mw) { size = Math.max(5.5, size - 0.5); doc.setFontSize(size); }
        if (doc.getTextWidth(str) > mw) {
          while (str.length > 1 && doc.getTextWidth(str) > mw) str = str.slice(0, -1);
          str = str.replace(/\s+$/, '') + '…';
        }
      }
      doc.setTextColor(...rgb(st.fillStyle));
      doc.text(str, x, y, {
        baseline: st.textBaseline === 'middle' ? 'middle' : st.textBaseline,
        align: st.textAlign === 'right' ? 'right' : (st.textAlign === 'left' ? 'left' : 'center')
      });
    }
  };
}
function pdfVectorBuild(kind, rooms) {
  if (!window.jspdf) throw new Error('کتابخانهٔ PDF بارگذاری نشد؛ اتصال اینترنت را بررسی کنید.');
  if (!window.PDF_FONTS || !window.PDF_FONTS.regular) throw new Error('قلم فارسی برای PDF متنی بارگذاری نشد.');
  const meta = reportMeta(rooms), pages = [];
  if (kind === 'map') pdfMapPages(rooms, pages, meta);
  else if (kind === 'list' || kind === 'attendance') pdfRoomPages(rooms, kind, pages, meta);
  else { pdfConsSummary(rooms, pages, meta); pdfRoomPages(rooms, 'list', pages, meta); }
  const pdf = new window.jspdf.jsPDF({ orientation: 'l', unit: 'px', format: [REPORT_PAGE.w, REPORT_PAGE.h], hotfixes: ['px_scaling'] });
  registerPdfFonts(pdf);
  const x = pdfVectorAdapter(pdf);
  pages.forEach((p, i) => {
    if (i) pdf.addPage([REPORT_PAGE.w, REPORT_PAGE.h], 'l');
    x.fillStyle = '#fff'; x.fillRect(0, 0, REPORT_PAGE.w, REPORT_PAGE.h);
    p(x);
    x.strokeStyle = '#888'; x.lineWidth = 1; x.beginPath(); x.moveTo(30, 762); x.lineTo(1090, 762); x.stroke();
    x.fillStyle = '#333'; x.font = '10px Vazirmatn,Tahoma'; x.textBaseline = 'middle';
    x.textAlign = 'center'; x.fillText(`صفحه ${i + 1} از ${pages.length}`, 560, 775);
    x.textAlign = 'right'; x.fillText(meta.at, 1090, 775);
    x.textAlign = 'left'; x.fillText('سامانه مدیریت آزمون', 30, 775);
  });
  fixPdfToUnicode(pdf, 'normal'); fixPdfToUnicode(pdf, 'bold');
  return new Blob([patchPdfLigatureUnicode(pdf.output('arraybuffer'))], { type: 'application/pdf' });
}

/* ---------- Excel ---------- */
function exportExcel(kind, rooms) {
  if (!window.XLSX) { setMsg('کتابخانهٔ اکسل بارگذاری نشد؛ اتصال اینترنت را بررسی کنید.', true); return; }
  const meta = reportMeta(rooms), wb = XLSX.utils.book_new(), used = new Set();
  wb.Workbook = { Views: [{ RTL: true }] };
  const addSheet = (name, aoa) => {
    let base = String(name).replace(/[\\/?*\[\]:]/g, ' ').trim().slice(0, 28) || 'Sheet';
    let n = base, i = 2; while (used.has(n)) n = (base.slice(0, 25) + ' ' + i++);
    used.add(n);
    const ws = XLSX.utils.aoa_to_sheet(aoa); ws['!views'] = [{ RTL: true }];
    const widths = [];
    aoa.forEach(row => (row || []).forEach((cell, ci) => {
      const len = String(cell ?? '').length;
      if (len > (widths[ci] || 0)) widths[ci] = len;
    }));
    ws['!cols'] = widths.map(w => ({ wch: Math.min(45, Math.max(8, w + 2)) }));
    XLSX.utils.book_append_sheet(wb, ws, n);
  };
  const sName = (r, i) => r.name || ('اتاق ' + (i + 1));
  if (kind === 'consolidated') {
    const aoa = [['گزارش تلفیقی آزمون'], [meta.exam, 'تاریخ آزمون: ' + meta.date, 'زمان تولید: ' + meta.at], [],
      ['اتاق', 'ظرفیت', 'اشغال', 'خالی', 'دانش‌آموز', 'مراقب', 'حاضر', 'غایب', 'تأخیر', 'ثبت‌نشده', 'وضعیت حضور']];
    const T = { p: 0, a: 0, l: 0, u: 0, total: 0 };
    rooms.forEach(r => {
      const st = roomAttStats(r), cap = capacityOf(r), occ = occSeats(r);
      T.p += st.p; T.a += st.a; T.l += st.l; T.u += st.u; T.total += st.total;
      aoa.push([r.name, cap, occ, cap - occ, st.total, proctorForRoom(r), st.p, st.a, st.l, st.u, attStatusText(st)]);
    });
    aoa.push(['جمع کل', '', '', '', T.total, '', T.p, T.a, T.l, T.u, attStatusText(T)]);
    addSheet('خلاصه', aoa);
    rooms.forEach((r, i) => addSheet(sName(r, i), roomAoa('list', r, meta)));
  } else rooms.forEach((r, i) => addSheet(rooms.length > 1 ? sName(r, i) : RKIND_TITLE[kind], roomAoa(kind, r, meta)));
  try { XLSX.writeFile(wb, `exam-${kind}.xlsx`); }
  catch (e) { setMsg('ساخت فایل اکسل ناموفق بود: ' + (e.message || e), true); return; }
  setMsg('فایل اکسل آماده شد و دانلود گردید.');
}

/* ---------- عملیات خروجی ---------- */
function doExport(kind, fmt) {
  const rooms = reportRooms(kind); if (!rooms) return;
  if (fmt === 'print') { printHtml(templateHtml(kind, rooms)); setMsg('پیش‌نمایش چاپ باز شد. در پنجرهٔ چاپ، «ذخیره به PDF» یا چاپگر را انتخاب کنید.'); return; }
  if (fmt === 'html') { download(`exam-${kind}.html`, new Blob([templateHtml(kind, rooms)], { type: 'text/html;charset=utf-8' })); setMsg('فایل HTML آماده شد و دانلود گردید.'); return; }
  if (fmt === 'excel') { exportExcel(kind, rooms); return; }
  if (fmt === 'pdf') {
    if (!window.jspdf) { setMsg('کتابخانهٔ PDF بارگذاری نشد؛ اتصال اینترنت را بررسی کنید.', true); return; }
    doPdf(kind, rooms); return;
  }
  if (fmt === 'pdftext') {
    if (!window.jspdf) { setMsg('کتابخانهٔ PDF بارگذاری نشد؛ اتصال اینترنت را بررسی کنید.', true); return; }
    doVectorPdf(kind, rooms); return;
  }
}
async function doVectorPdf(kind, rooms) {
  try {
    const blob = pdfVectorBuild(kind, rooms);
    download(`exam-${kind}-text.pdf`, blob);
    setMsg('فایل PDF متنی (قابل انتخاب و جستجو) آماده شد و دانلود گردید.');
  } catch (e) { setMsg('خروجی PDF متنی ساخته نشد: ' + (e.message || e), true); }
  render();
}
async function doPdf(kind, rooms) {
  try {
    if (document.fonts && document.fonts.ready) await document.fonts.ready;
    try { if (document.fonts && document.fonts.load) await document.fonts.load('12px Vazirmatn'); } catch (e) { }
    const blob = pdfBuild(kind, rooms);
    download(`exam-${kind}.pdf`, blob);
    setMsg('فایل PDF آماده شد و دانلود گردید.');
  } catch (e) { setMsg('خروجی PDF ساخته نشد: ' + (e.message || e), true); }
  render();
}
