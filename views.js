/* views.js — نماها و اجزای رابط کاربری */
function seatGrid(r, map, o) {
  o = o || {}; const edit = !!o.edit;
  let h = `<div class="gridwrap"><div class="grid ${edit ? 'edit' : ''}" style="grid-template-columns:repeat(${r.cols},auto)">`;
  for (let x = 0; x < r.cols; x++) h += `<small class="colhead">ستون ${x + 1}</small>`;
  for (let y = 0; y < r.rows; y++) for (let x = 0; x < r.cols; x++) {
    const k = y + ',' + x;
    if (y >= r.caps[x]) { h += '<span class="void"></span>'; continue; }
    const off = !!r.off[k], id = r.id + '|' + k;
    if (edit) {
      const lbl = off ? `صندلی غیرفعال (مانع) در ستون ${x + 1} ردیف ${y + 1}` : `صندلی ${seatNo(r, k)}${r.left[k] ? ' چپ‌دست' : ''}`;
      h += `<button class="seat ${off ? 'off' : ''} ${r.left[k] ? 'lh' : ''}" data-a="cell" data-id="${id}" title="کلیک: عادی ← چپ‌دست ← غیرفعال" aria-label="${lbl}">${chair()}<span>${off ? '✕' : `ص ${seatNo(r, k)}${r.left[k] ? '<br>چپ' : ''}`}</span></button>`;
      continue;
    }
    const sid = map ? map[k] : null, s = sid ? studentOf(S, sid) : null, att = s ? attSt(r.id, s.id) : '';
    const cls = ['seat', off ? 'off' : '', r.left[k] ? 'lh' : '', s ? 'g' + s.g : '', att ? 'st-' + att : '', ui.pick === id ? 'sel' : ''].filter(Boolean).join(' ');
    const tip = off ? 'صندلی غیرفعال (مانع)' : `صندلی ${seatNo(r, k)}`;
    h += `<button class="${cls}" data-a="seat" data-id="${id}" title="${tip}" aria-label="${tip}">${chair()}<span class="sno">ص ${seatNo(r, k)}${r.left[k] ? ' چپ' : ''}</span>${off ? '<span class="empty-l">✕</span>' : s ? `<b class="no">${esc(s.no)}</b><span>${esc(nameOf(s))}</span><i class="stbar"></i>` : (map ? '<span class="empty-l">خالی</span>' : '')}</button>`;
  }
  return h + '</div></div>';
}
function legendHtml() {
  return `<div class="legend"><span><i style="background:#cfe3ff"></i>گروه ۱</span><span><i style="background:#ffd9cc"></i>گروه ۲</span><span><i style="background:#d8f0c8"></i>گروه ۳</span><span><i style="background:#eadcff"></i>گروه ۴</span><span><i style="background:#fff0b8"></i>گروه ۵</span><span><i style="background:#ffd3e6"></i>گروه ۶</span><span><i style="background:#fff"></i>صندلی خالی</span><span><i class="lhbar" style="background:#fff"></i>چپ‌دست</span><span><i style="background:#eee;border-style:dashed"></i>غیرفعال / مانع</span><span><i style="background:#2f9e5b"></i>حاضر</span><span><i style="background:#c94a40"></i>غایب</span><span><i style="background:#d18b1f"></i>تأخیرکرده</span><span><i style="background:#c3cfcf"></i>ثبت نشده</span></div>`;
}
function legendPrint() {
  return `<div class="rpmeta">راهنما: رنگ زمینه = گروه تحصیلی | نوار پایین سبز = حاضر، قرمز = غایب، نارنجی = تأخیر | قاب طلایی و نشان «(چپ)» = صندلی چپ‌دست | خاکستری = مانع | «—» = صندلی خالی</div>`;
}

/* ---------- دادهٔ جدول ---------- */
function tableRows(rid) {
  const r = roomOf(S, rid); if (!r) return [];
  const map = S.result?.maps?.[rid] || {}, byS = {};
  for (const [k, id] of Object.entries(map)) if (studentOf(S, id)) byS[id] = seatNo(r, k);
  return studentsInRoom(S, r).map(s => ({ s, seat: byS[s.id] ?? null, att: attSt(rid, s.id) }));
}
function roomRowsData(r) {
  const map = S.result?.maps?.[r.id] || {}, byS = {};
  for (const [k, id] of Object.entries(map)) if (studentOf(S, id)) byS[id] = { k, no: seatNo(r, k) };
  return studentsInRoom(S, r).map(s => ({ s, seat: byS[s.id]?.no ?? null, k: byS[s.id]?.k ?? null, att: attSt(r.id, s.id) }))
    .sort((a, b) => (a.seat ?? 9999) - (b.seat ?? 9999) || String(a.s.no).localeCompare(String(b.s.no)));
}

const TCOLS = [['row', 'ردیف'], ['seat', 'صندلی'], ['name', 'نام دانش‌آموز'], ['no', 'شماره دانش‌آموزی'], ['level', 'پایه'], ['field', 'رشته'], ['att', 'وضعیت حضور']];
const SORTABLE = { seat: 1, name: 1, no: 1, level: 1, field: 1, att: 1 };
function tableTools() {
  const c = ui.cols;
  return `<div class="tools">
    <input type="search" id="tq" data-c="tq" value="${esc(ui.q)}" placeholder="جستجو با نام یا شمارهٔ دانش‌آموزی" aria-label="جستجوی دانش‌آموز">
    <select data-c="flevel" aria-label="فیلتر پایه"><option value="">همهٔ پایه‌ها</option>${LEVEL_L.map((l, i) => `<option value="${i}" ${ui.fLevel == String(i) ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select data-c="ffield" aria-label="فیلتر رشته"><option value="">همهٔ رشته‌ها</option>${FIELD_L.map((l, i) => `<option value="${i}" ${ui.fField == String(i) ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <select data-c="fatt" aria-label="فیلتر وضعیت حضور"><option value="">همهٔ وضعیت‌ها</option><option value="present" ${ui.fAtt == 'present' ? 'selected' : ''}>حاضر</option><option value="absent" ${ui.fAtt == 'absent' ? 'selected' : ''}>غایب</option><option value="late" ${ui.fAtt == 'late' ? 'selected' : ''}>تأخیرکرده</option><option value="none" ${ui.fAtt == 'none' ? 'selected' : ''}>ثبت نشده</option></select>
    <details><summary>ستون‌های نمایش</summary><div class="colmenu">${TCOLS.map(([k, l]) => `<label><input type="checkbox" data-c="colvis" data-id="${k}" ${c[k] !== false ? 'checked' : ''}> ${l}</label>`).join('')}</div></details>
    <span class="spacer"></span>
    <select data-c="psize" aria-label="تعداد ردیف در صفحه">${[25, 50, 100].map(n => `<option value="${n}" ${ui.pageSize == n ? 'selected' : ''}>${n} ردیف</option>`).join('')}</select>
  </div>`;
}
function tableInner(rid, mode) {
  const r = roomOf(S, rid); if (!r) return '<div class="empty">اتاقی انتخاب نشده است.</div>';
  let rows = tableRows(rid); const total = rows.length;
  const q = ui.q.trim(), qfa = fa(ui.q).trim();
  rows = rows.filter(({ s, att }) => {
    if (q && !(String(s.no).includes(qfa) || String(s.no).includes(q) || nameOf(s).includes(q))) return false;
    if (ui.fLevel !== '' && String(Y(s.g)) !== ui.fLevel) return false;
    if (ui.fField !== '' && String(F(s.g)) !== ui.fField) return false;
    if (ui.fAtt === 'none') { if (att) return false; } else if (ui.fAtt && att !== ui.fAtt) return false;
    return true;
  });
  const keyf = { seat: ({ seat }) => seat ?? 1e9, name: ({ s }) => nameOf(s), no: ({ s }) => (+s.no || 0), level: ({ s }) => Y(s.g), field: ({ s }) => F(s.g), att: ({ att }) => att ? ['present', 'late', 'absent'].indexOf(att) : 9 };
  const kf = keyf[ui.sortK] || keyf.seat, dir = ui.sortDir || 1;
  rows.sort((a, b) => {
    const va = kf(a), vb = kf(b), c = typeof va === 'string' ? va.localeCompare(vb, 'fa') : (va - vb);
    return dir * c || ((a.seat ?? 1e9) - (b.seat ?? 1e9)) || String(a.s.no).localeCompare(String(b.s.no));
  });
  const filtered = rows.length, pages = Math.max(1, Math.ceil(filtered / ui.pageSize));
  if (ui.page > pages) ui.page = pages; if (ui.page < 1) ui.page = 1;
  const start = (ui.page - 1) * ui.pageSize, pageRows = rows.slice(start, start + ui.pageSize), c = ui.cols;
  const vis = k => c[k] !== false;
  const ncol = TCOLS.filter(([k]) => vis(k)).length || 1;
  let h = '<div class="sc"><table><thead><tr>';
  for (const [k, l] of TCOLS) {
    if (!vis(k)) continue;
    h += SORTABLE[k] ? `<th><button class="thbtn" data-a="sort" data-id="${k}">${l}${ui.sortK === k ? (dir > 0 ? ' ▲' : ' ▼') : ''}</button></th>` : `<th>${l}</th>`;
  }
  h += '</tr></thead><tbody>';
  if (!total) h += `<tr><td colspan="${ncol}"><div class="empty">هنوز دانش‌آموزی به این اتاق تخصیص نیافته است.</div></td></tr>`;
  else if (!filtered) h += `<tr><td colspan="${ncol}"><div class="empty">نتیجه‌ای مطابق با فیلترها پیدا نشد. فیلترها را پاک کنید.</div></td></tr>`;
  else pageRows.forEach((row, idx) => {
    const { s, seat, att } = row, rec = attRec(rid, s.id);
    h += `<tr class="${ui.selStudent === s.id ? 'selrow' : ''}" data-a="row" data-id="${rid}|${s.id}">`;
    if (vis('row')) h += `<td>${start + idx + 1}</td>`;
    if (vis('seat')) h += `<td>${seat ?? '—'}</td>`;
    if (vis('name')) h += `<td><b>${esc(nameOf(s))}</b></td>`;
    if (vis('no')) h += `<td>${esc(s.no)}</td>`;
    if (vis('level')) h += `<td>${levelOf(s.g)}</td>`;
    if (vis('field')) h += `<td>${fieldOf(s.g)}</td>`;
    if (vis('att')) {
      if (mode === 'attendance') {
        h += `<td><div class="attctl">${['present', 'absent', 'late'].map(k => `<button class="ab ${att === k ? 'on ' + k : ''}" data-a="att" data-id="${rid}|${s.id}|${k}">${ATT_L[k]}</button>`).join('')}${att ? `<button class="ab clr" data-a="att" data-id="${rid}|${s.id}|" title="حذف وضعیت ثبت‌شده">×</button>` : ''}<input class="note" data-c="attnote" data-id="${rid}|${s.id}" value="${esc(rec?.note || '')}" placeholder="توضیح (اختیاری)" aria-label="توضیح حضور"></div></td>`;
      } else h += `<td><span class="badge ${att || 'none'}">${att ? ATT_L[att] : 'ثبت نشده'}</span></td>`;
    }
    h += '</tr>';
  });
  h += '</tbody></table></div>';
  h += `<div class="tblfoot"><span>نمایش ${filtered ? (start + 1) + ' تا ' + Math.min(start + ui.pageSize, filtered) : '۰'} از ${filtered} ردیف — کل دانش‌آموزان اتاق: ${total}</span>`;
  if (pages > 1) h += `<div class="pager"><button class="sm" data-a="page" data-id="prev" ${ui.page <= 1 ? 'disabled' : ''}>قبلی</button><span>صفحه ${ui.page} از ${pages}</span><button class="sm" data-a="page" data-id="next" ${ui.page >= pages ? 'disabled' : ''}>بعدی</button></div>`;
  return h + '</div>';
}
function tableView(rid, mode) {
  ui.tableRoom = rid; ui.tableMode = mode;
  return tableTools() + `<div id="tblwrap">${tableInner(rid, mode)}</div>`;
}
function updateTable() { const w = $('tblwrap'); if (w) w.innerHTML = tableInner(ui.tableRoom, ui.tableMode); }
function updateStudents() { const w = $('stblwrap'); if (w) w.innerHTML = studentsInner(); }

/* ---------- داشبورد ---------- */
function roomSummaryTable(link) {
  if (!S.rooms.length) return '<div class="empty">هنوز اتاقی تعریف نشده است.</div>';
  let h = '<div class="sc"><table><thead><tr><th>اتاق</th><th>ظرفیت</th><th>اشغال</th><th>خالی</th><th>دانش‌آموز</th><th>مراقب</th><th>حاضر</th><th>غایب</th><th>تأخیر</th><th>ثبت‌نشده</th><th>حضور</th><th>چیدمان</th>' + (link ? '<th></th>' : '') + '</tr></thead><tbody>';
  S.rooms.forEach(r => {
    const cap = capacityOf(r), occ = occSeats(r), st = roomAttStats(r);
    const arr = S.locked ? 'قفل شده' : S.approved ? 'تأییدشده' : S.result?.maps?.[r.id] ? 'تولیدشده' : '—';
    h += `<tr><td><b>${esc(r.name)}</b></td><td>${cap}</td><td>${occ}</td><td>${cap - occ}</td><td>${st.total}</td><td>${esc(proctorForRoom(r))}</td><td>${st.p}</td><td>${st.a}</td><td>${st.l}</td><td>${st.u}</td><td><span class="pill ${attTone(st)}">${attStatusText(st)}</span></td><td>${arr}</td>`;
    if (link) h += `<td><button class="sm" data-a="gomap" data-id="${r.id}">نقشه</button> <button class="sm" data-a="goatt" data-id="${r.id}">حضور</button></td>`;
    h += '</tr>';
  });
  return h + '</tbody></table></div>';
}
function statCard(l, v, c) { return `<div class="stat ${c || ''}"><div class="l">${l}</div><div class="v">${v}</div></div>`; }
function proctorOverview() {
  const rooms = myRooms();
  if (!rooms.length) return `<section class="card"><div class="empty">هیچ اتاقی به شما تخصیص نیافته است. برای تخصیص اتاق با مدیر مدرسه تماس بگیرید.</div></section>`;
  let h = `<section class="card"><h3>اتاق‌های من</h3><p class="sub">شما فقط به اتاق‌های تخصیصی دسترسی دارید.</p><div class="roomcards">`;
  rooms.forEach(r => {
    const cap = capacityOf(r), occ = occSeats(r), st = roomAttStats(r);
    h += `<div class="roomcard"><h4>${esc(r.name)} ${attBadge(st)}</h4><div class="meta">ظرفیت ${cap} | اشغال ${occ} | دانش‌آموز ${st.total} | چیدمان: ${S.result?.maps?.[r.id] ? MODE[S.result.mode] : 'تولید نشده'}</div>${attBar(st)}<div class="row"><button class="sm p" data-a="gomap" data-id="${r.id}">نقشه و فهرست</button><button class="sm" data-a="goatt" data-id="${r.id}">حضور و غیاب</button></div></div>`;
  });
  return h + '</div></section>';
}
function overviewView() {
  if (isProctor()) return proctorOverview();
  const g = globalStats();
  let h = '<div class="cards">' +
    statCard('تعداد اتاق‌ها', g.rooms) + statCard('ظرفیت کل', g.cap) + statCard('دانش‌آموزان واجد شرایط', g.eligible) +
    statCard('تخصیص‌یافته به اتاق', g.assigned) + statCard('صندلی‌های اشغال', g.occupied) + statCard('صندلی‌های خالی', g.empty) +
    statCard('حاضر', g.present, 'ok') + statCard('غایب', g.absent, 'bad') + statCard('تأخیرکرده', g.late, 'warn') +
    statCard('حضور ثبت‌نشده', g.unrec, g.unrec ? 'warn' : '') + statCard('اتاق با حضور ناقص', g.incomplete.length, g.incomplete.length ? 'warn' : 'ok') +
    '</div>';
  h += `<section class="card"><h3>خلاصهٔ اتاق‌ها</h3>${roomSummaryTable(true)}</section>`;
  if (isDeputy()) {
    const openR = S.requests.filter(x => x.status !== 'closed').length, openI = S.incidents.filter(x => x.status !== 'closed').length;
    h += `<section class="card"><h3>درخواست‌ها و موارد باز</h3><div class="row"><span class="pill ${openR ? 'warn' : 'neutral'}">درخواست باز: ${openR}</span><span class="pill ${openI ? 'bad' : 'neutral'}">مورد گزارش‌شدهٔ باز: ${openI}</span><span class="pill ${g.incomplete.length ? 'warn' : 'ok'}">اتاق با حضور ناقص: ${g.incomplete.length}</span><button class="sm" data-a="tab" data-id="requests">مشاهده</button></div>${g.incomplete.length ? `<div class="sub" style="margin-top:8px">اتاق‌های با حضور ناقص: ${g.incomplete.map(r => `<button class="sm" data-a="goatt" data-id="${r.id}">${esc(r.name)}</button>`).join(' ')}</div>` : ''}</section>`;
  }
  if (isAdmin()) {
    h += `<section class="card"><h3>وضعیت چیدمان و دسترسی سریع</h3><div class="row">${arrBadge()}<span class="pill neutral">حالت تولید: ${MODE[S.mode] || MODE.normal}</span></div><div class="row"><button class="sm" data-a="tab" data-id="allocation">تخصیص به اتاق</button><button class="sm" data-a="tab" data-id="map">چیدمان صندلی</button><button class="sm" data-a="tab" data-id="attendance">حضور و غیاب</button><button class="sm" data-a="tab" data-id="reports">گزارش‌ها</button><button class="sm" data-a="tab" data-id="users">کاربران</button></div></section>`;
  }
  return h;
}

/* ---------- اتاق‌ها ---------- */
function roomsView() {
  if (!isAdmin()) return `<section class="card"><h3>نمای کلی اتاق‌ها</h3>${roomSummaryTable(true)}</section>`;
  let h = `<section class="card"><h3>افزودن اتاق جدید</h3><div class="row"><input id="rn" placeholder="نام اتاق (مثلاً فضای A)">تعداد ستون<input id="rc" type="number" min="1" max="30" value="4" style="width:80px"></div><p class="sub">ظرفیت هر ستون (تعداد صندلی). ستون ۱ سمت راست است.</p><div class="row" id="caps">${capInputs(4, [])}</div><button class="p" data-a="addRoom">افزودن اتاق</button></section>`;
  if (S.locked) h += `<div class="notice">چیدمان نهایی قفل است. برای تغییر تنظیمات اتاق‌ها، مدیر باید قفل را باز کند.</div>`;
  if (S.rooms.length) {
    const r = roomOf(S, ui.cur) || S.rooms[0]; ui.cur = r.id;
    h += `<section class="card"><h3>اتاق‌های موجود</h3><div class="row">${S.rooms.map(x => `<button class="${x.id === r.id ? 'p' : ''}" data-a="cur" data-id="${x.id}">${esc(x.name)}</button>`).join('')}</div>`;
    h += `<div class="row"><label>نام اتاق <input id="rn2" value="${esc(r.name)}"></label><button data-a="renameRoom" data-id="${r.id}">تغییر نام</button><span class="pill neutral">ظرفیت ${capacityOf(r)}</span>${r.use ? '<span class="pill ok">فعال در توزیع</span>' : '<span class="pill neutral">غیرفعال در توزیع</span>'}<span class="spacer"></span><button class="d sm" data-a="delRoom" data-id="${r.id}">حذف اتاق</button></div>`;
    h += `<div class="row">ظرفیت هر ستون: ${capInputs(r.cols, r.caps, r.id)}</div>`;
    h += `<p class="sub">هر کلیک روی صندلی: عادی ← چپ‌دست ← غیرفعال (مانع). مراقب: ${esc(proctorForRoom(r))}</p>${seatGrid(r, null, { edit: true })}${legendHtml()}</section>`;
  }
  return h;
}

/* ---------- دانش‌آموزان ---------- */
function studentsInner() {
  const q = ui.sq.trim(), qfa = fa(ui.sq).trim();
  let rows = S.students.filter(s => !q || String(s.no).includes(qfa) || String(s.no).includes(q) || nameOf(s).includes(q));
  const total = rows.length, size = 50, pages = Math.max(1, Math.ceil(total / size));
  if (ui.spage > pages) ui.spage = pages; if (ui.spage < 1) ui.spage = 1;
  const start = (ui.spage - 1) * size, part = rows.slice(start, start + size);
  let h = '<div class="sc"><table><thead><tr><th>ردیف</th><th>شماره</th><th>نام</th><th>پایه</th><th>رشته</th><th>چپ‌دست</th><th>واجد شرایط</th><th>صندلی</th><th>عملیات</th></tr></thead><tbody>';
  if (!total) h += '<tr><td colspan="9"><div class="empty">دانش‌آموزی ثبت نشده است. بازهٔ شماره اضافه کنید یا فایل Excel/CSV وارد کنید.</div></td></tr>';
  part.forEach((s, i) => {
    let seat = '—';
    if (S.result) for (const [rid, m] of Object.entries(S.result.maps || {})) for (const [k, sid] of Object.entries(m)) if (sid === s.id) { const rr = roomOf(S, rid); if (rr) seat = `${rr.name} — ص ${seatNo(rr, k)}`; }
    h += `<tr><td>${start + i + 1}</td><td>${esc(s.no)}</td><td><b>${esc(nameOf(s))}</b></td><td>${levelOf(s.g)}</td><td>${fieldOf(s.g)}</td><td>${s.lh ? 'بله' : 'خیر'}</td><td>${s.in ? 'بله' : 'خیر'}</td><td>${esc(seat)}</td><td><button class="sm" data-a="studentEdit" data-id="${s.id}">ویرایش</button> <button class="sm d" data-a="delStudent" data-id="${s.id}">حذف</button></td></tr>`;
  });
  h += '</tbody></table></div>';
  h += `<div class="tblfoot"><span>نمایش ${total ? (start + 1) + ' تا ' + Math.min(start + size, total) : '۰'} از ${total} دانش‌آموز</span>`;
  if (pages > 1) h += `<div class="pager"><button class="sm" data-a="stpage" data-id="prev" ${ui.spage <= 1 ? 'disabled' : ''}>قبلی</button><span>صفحه ${ui.spage} از ${pages}</span><button class="sm" data-a="stpage" data-id="next" ${ui.spage >= pages ? 'disabled' : ''}>بعدی</button></div>`;
  return h + '</div>';
}
function studentsView() {
  if (!isAdmin()) return '<section class="card"><div class="empty">این بخش فقط برای مدیر مدرسه در دسترس است.</div></section>';
  const el = eligible(S);
  let h = `<section class="card"><h3>بازه‌های شمارهٔ دانش‌آموزی</h3>
    <div class="row"><select id="rg" aria-label="گروه">${gopt('')}</select>از<input id="ra" inputmode="numeric" style="width:80px" aria-label="از شماره">تا<input id="rb" inputmode="numeric" style="width:80px" aria-label="تا شماره"><button class="p" data-a="addRange">افزودن بازه</button></div>
    <div class="row">${S.ranges.map(x => `<span class="chip g${x.g}">${G[x.g]}: ${x.a} تا ${x.b} <button class="sm d" data-a="delRange" data-id="${x.id}">حذف</button></span>`).join('') || '<small>بازه‌ای ثبت نشده است.</small>'}</div>
    <div class="row">چپ‌دست‌ها (شماره):<input id="ln" inputmode="numeric" style="width:80px" aria-label="شماره دانش‌آموز چپ‌دست"><button data-a="lhn">افزودن / حذف</button><span>${S.lhn && S.lhn.length ? S.lhn.join('، ') : '—'}</span></div>
  </section>
  <section class="card"><h3>ورود از Excel / CSV</h3><div class="row"><input type="file" id="imp" data-c="import" accept=".xlsx,.xls,.csv,.txt"><span class="sub">ستون‌ها: شماره دانش‌آموزی، نام، پایه/گروه (یا پایه و رشته)، چپ‌دست. ردیف اول می‌تواند عنوان ستون باشد.</span></div></section>
  <section class="card"><h3>فهرست دانش‌آموزان</h3>
    <div class="row"><input type="search" id="sq" data-c="sq" value="${esc(ui.sq)}" placeholder="جستجو با نام یا شماره" aria-label="جستجوی دانش‌آموز"><span class="pill neutral">کل: ${S.students.length}</span><span class="pill neutral">واجد شرایط: ${el.length}</span></div>
    <div id="stblwrap">${studentsInner()}</div>
  </section>`;
  return h;
}

/* ---------- تخصیص به اتاق ---------- */
function allocationView() {
  if (!isAdmin()) return '<section class="card"><div class="empty">این بخش فقط برای مدیر مدرسه در دسترس است.</div></section>';
  const rs = S.rooms.filter(r => r.use), ro = v => '<option value="">—</option>' + opt(rs.map(r => [r.id, r.name]), v || '');
  let h = '';
  if (S.locked) h += `<div class="notice">چیدمان نهایی قفل است؛ تخصیص و توزیع تا بازکردن قفل ممکن نیست.</div>`;
  h += `<section class="card"><h3>۱. اتاق‌های آزمون</h3><div class="row">${S.rooms.map(r => `<label><input type="checkbox" data-c="use" data-id="${r.id}" ${r.use ? 'checked' : ''}> ${esc(r.name)} (${inLen(r)}/${capacityOf(r)})</label>`).join('') || 'ابتدا از «اتاق‌های آزمون» اتاق بسازید.'}</div></section>`;
  h += `<section class="card"><h3>۲. توزیع خودکار به اتاق‌ها</h3><div class="row"><button class="p" data-a="dist">توزیع خودکار تصادفی</button><small>دانش‌آموزان چپ‌دست در اولویت اتاق‌های دارای صندلی چپ‌دست قرار می‌گیرند.</small></div>`;
  if (S.pend) {
    h += `<div><b>پیش‌نمایش توزیع (هنوز اعمال نشده)</b>${S.rooms.filter(r => S.pend.maps[r.id]).map(r => `<h3 style="margin-top:10px">${esc(r.name)}: ${Object.keys(S.pend.maps[r.id]).length} نفر</h3>${seatGrid(r, S.pend.maps[r.id])}`).join('')}<div class="row" style="margin-top:10px"><button class="p" data-a="ok">تأیید و اعمال</button><button data-a="dist">توزیع دوباره</button><button data-a="cancel">لغو</button></div></div>`;
  }
  h += '</section>';
  h += `<section class="card"><h3>۳. تخصیص دستی</h3><div class="row">انتقال گروه <select id="mg" aria-label="گروه">${gopt('')}</select> به <select id="mr" aria-label="اتاق">${ro()}</select><button data-a="bulk">انتقال گروه</button></div>
    <div class="sc"><table><thead><tr><th>شماره</th><th>نام</th><th>گروه</th><th>اتاق</th></tr></thead><tbody>${eligible(S).map(s => `<tr><td>${esc(s.no)}</td><td>${esc(nameOf(s))}</td><td>${G[s.g]}</td><td><select data-c="as" data-id="${s.id}" aria-label="اتاق دانش‌آموز">${ro(S.assign[s.id])}</select></td></tr>`).join('') || '<tr><td colspan="4"><div class="empty">دانش‌آموزی وجود ندارد.</div></td></tr>'}</tbody></table></div></section>`;
  return h;
}
const inLen = r => studentsInRoom(S, r).length;

/* ---------- نقشهٔ چیدمان ---------- */
function pickLabel(id) {
  if (!id) return '';
  const [r, k] = id.split('|');
  if (r === 'out') { const s = studentOf(S, k); return s ? `دانش‌آموز بدون صندلی: ${dispName(s)} (${s.no})` : ''; }
  const rr = roomOf(S, r); return rr ? `اتاق ${rr.name} — صندلی ${seatNo(rr, k)}` : '';
}
function mapView() {
  const rooms = accessibleRooms(), r = curRoom();
  if (!rooms.length) return `<section class="card"><div class="empty">اتاقی در دسترس شما نیست.</div></section>`;
  const canEdit = canModifySeating(), hasMap = !!(r && S.result?.maps?.[r.id]);
  let h = `<section class="card toolbar-card"><div class="row"><label>اتاق: <select data-c="room" aria-label="انتخاب اتاق">${rooms.map(x => `<option value="${x.id}" ${r && x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>${r ? `<span class="pill neutral">ظرفیت ${capacityOf(r)}</span>${attBadge(roomAttStats(r))}` : ''}<span class="spacer"></span><button class="${ui.view === 'map' ? 'p' : ''}" data-a="viewmode" data-id="map">نمای نقشه</button><button class="${ui.view === 'table' ? 'p' : ''}" data-a="viewmode" data-id="table">نمای فهرست</button></div>
  <div class="row">
    ${canEdit && hasMap ? `<button class="${ui.swapMode ? 'p' : ''}" data-a="swapmode">${ui.swapMode ? 'پایان جابه‌جایی' : 'جابه‌جایی صندلی'}</button>` : ''}
    ${ui.pick && canEdit ? `<button class="d" data-a="clearSeat">خالی‌کردن صندلی انتخاب‌شده</button><small>انتخاب‌شده: ${esc(pickLabel(ui.pick))}</small>` : ''}
    ${canEdit ? `<span class="spacer"></span><select data-c="mode" aria-label="حالت تولید چیدمان">${opt([['normal', 'شافل عادی'], ['chess', 'شافل شطرنجی'], ['col', 'شافل ستونی']], S.mode)}</select><button class="${hasMap ? '' : 'p'}" data-a="gen">${hasMap ? 'تولید دوبارهٔ چیدمان' : 'تولید چیدمان'}</button>` : ''}
    ${isAdmin() && hasMap && !S.locked ? `<button class="p" data-a="approve" ${S.approved ? 'disabled' : ''}>${S.approved ? 'تأییدشده ✓' : 'تأیید چیدمان'}</button>` : ''}
    ${isAdmin() && hasMap && S.approved && !S.locked ? `<button data-a="lock">قفل نهایی</button>` : ''}
    ${isAdmin() && S.locked ? `<button class="d" data-a="unlock">بازکردن قفل</button>` : ''}
  </div></section>`;
  if (!r) return h;
  if (S.locked) h += `<div class="notice" style="margin-bottom:12px">چیدمان نهایی قفل شده است${S.locked.byName ? ' (توسط ' + esc(S.locked.byName) + ')' : ''}. تغییر چیدمان و تنظیمات اتاق ممکن نیست.</div>`;
  if (!hasMap) {
    h += `<section class="card"><div class="empty">${isProctor() ? 'چیدمان رسمی این اتاق هنوز ثبت نشده است.' : 'برای این اتاق هنوز چیدمانی تولید نشده است. برای شروع، «تولید چیدمان» را بزنید.'}</div></section>`;
    if (ui.view === 'table') h += `<section class="card">${tableView(r.id, 'list')}</section>`;
    return h;
  }
  const v = validateRoom(S, r.id);
  h += `<section class="card"><div class="row"><small>حالت: ${MODE[S.result.mode] || ''}${isAdmin() ? ` | بذر تولید: ${esc(S.result.seed)}` : ''}${S.approved ? ` | تأیید: ${esc(S.approved.byName)} — ${esc(new Date(S.approved.at).toLocaleString('fa-IR'))}` : ''}</small></div>`;
  if (v.e.length) h += `<div class="err">${v.e.slice(0, 5).map(esc).join('<br>')}${v.e.length > 5 ? '<br>…' : ''}</div>`;
  if (v.w.length) h += `<div class="warn">⚠ ${v.w.slice(0, 5).map(esc).join(' | ')}</div>`;
  if (ui.view === 'table') h += tableView(r.id, 'list');
  else {
    h += seatGrid(r, S.result.maps[r.id]) + legendHtml();
    if (ui.swapMode && canEdit) {
      const seated = new Set(); Object.values(S.result.maps).forEach(m => Object.values(m).forEach(id => seated.add(id)));
      const out = eligible(S).filter(s => !seated.has(s.id));
      h += `<div style="margin-top:12px"><div class="sub">${ui.pick ? 'اکنون صندلی دوم را انتخاب کنید تا جابه‌جایی انجام و قواعد چیدمان بررسی شود.' : 'برای جابه‌جایی، دو صندلی را پشت‌سرهم انتخاب کنید. دانش‌آموزان بدون صندلی:'}</div><div class="outlist">${out.map(s => `<button class="sm ${ui.pick === 'out|' + s.id ? 'sel' : ''}" data-a="seat" data-id="out|${s.id}">${esc(s.no)} — ${esc(nameOf(s))}</button>`).join('') || '<small>همهٔ دانش‌آموزان صندلی دارند.</small>'}</div></div>`;
    }
  }
  return h + '</section>';
}

/* ---------- حضور و غیاب ---------- */
function attendanceView() {
  const rooms = accessibleRooms(), r = curRoom();
  if (!rooms.length) return `<section class="card"><div class="empty">اتاقی در دسترس شما نیست.</div></section>`;
  if (!r) return '';
  const st = roomAttStats(r);
  let h = `<section class="card toolbar-card"><div class="row"><label>اتاق: <select data-c="room" aria-label="انتخاب اتاق">${rooms.map(x => `<option value="${x.id}" ${x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></label>${attBadge(st)}<span class="spacer"></span><small>وضعیت حضور از چیدمان صندلی جداست؛ ثبت غیبت صندلی را حذف نمی‌کند.</small></div>
  <div class="cards" style="margin-bottom:0">${statCard('کل دانش‌آموزان', st.total)}${statCard('حاضر', st.p, 'ok')}${statCard('غایب', st.a, 'bad')}${statCard('تأخیرکرده', st.l, 'warn')}${statCard('ثبت نشده', st.u, st.u ? 'warn' : '')}</div></section>`;
  h += `<section class="card"><h3>ثبت و اصلاح حضور و غیاب — ${esc(r.name)}</h3><p class="sub">برای تغییر وضعیت، دکمهٔ مربوط را بزنید. اگر وضعیتی قبلاً ثبت شده باشد، تغییر آن تأیید می‌خواهد و در گزارش رویدادها ثبت می‌شود.</p>${tableView(r.id, 'attendance')}</section>`;
  return h;
}

/* ---------- درخواست‌ها و موارد ---------- */
function requestsView() {
  if (!(isAdmin() || isDeputy())) return '<section class="card"><div class="empty">دسترسی ندارید.</div></section>';
  const block = (title, arr, kind) => {
    let h = `<section class="card"><h3>${title}</h3><div class="sc"><table><thead><tr><th>زمان</th><th>اتاق</th><th>فرستنده</th><th>موضوع</th><th>شرح</th><th>وضعیت</th><th></th></tr></thead><tbody>`;
    if (!arr.length) h += '<tr><td colspan="7"><div class="empty">موردی ثبت نشده است.</div></td></tr>';
    arr.forEach(x => {
      const open = x.status !== 'closed', r = roomOf(S, x.roomId);
      h += `<tr><td>${esc(new Date(x.at).toLocaleString('fa-IR'))}</td><td>${r ? esc(r.name) : '—'}</td><td>${esc(x.userName)}</td><td class="wrap">${esc(x.title)}</td><td class="wrap">${esc(x.desc || '')}</td><td><span class="pill ${open ? 'warn' : 'ok'}">${open ? 'باز' : 'بسته'}</span></td><td><button class="sm" data-a="setReq" data-id="${kind}|${x.id}|${open ? 'closed' : 'open'}">${open ? 'بستن' : 'بازکردن'}</button></td></tr>`;
    });
    return h + '</tbody></table></div></section>';
  };
  return block('درخواست‌های مراقبان', S.requests, 'req') + block('موارد گزارش‌شده (حوادث آزمون)', S.incidents, 'inc');
}
function requestView() {
  if (!isProctor()) return '<section class="card"><div class="empty">این بخش برای مراقبان آزمون است.</div></section>';
  const rooms = myRooms();
  let h = `<section class="card"><h3>ارسال درخواست یا گزارش مورد</h3><div class="row"><label>اتاق <select id="rqRoom" aria-label="اتاق">${rooms.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select></label><label>نوع <select id="rqType"><option value="request">درخواست به معاون</option><option value="incident">گزارش مورد/تخلف</option></select></label></div><div class="row"><input id="rqTitle" placeholder="موضوع" style="flex:1;min-width:180px"></div><div class="row"><input id="rqDesc" placeholder="توضیح (اختیاری)" style="flex:1;min-width:220px"><button class="p" data-a="submitReport">ارسال</button></div></section>`;
  const mine = arr => arr.filter(x => x.userId === user.id);
  const list = (title, arr) => `<section class="card"><h3>${title}</h3><div class="sc"><table><thead><tr><th>زمان</th><th>اتاق</th><th>موضوع</th><th>وضعیت</th></tr></thead><tbody>${arr.length ? arr.map(x => { const r = roomOf(S, x.roomId); return `<tr><td>${esc(new Date(x.at).toLocaleString('fa-IR'))}</td><td>${r ? esc(r.name) : '—'}</td><td class="wrap">${esc(x.title)}</td><td><span class="pill ${x.status === 'closed' ? 'ok' : 'warn'}">${x.status === 'closed' ? 'بررسی‌شده' : 'در انتظار بررسی'}</span></td></tr>`; }).join('') : '<tr><td colspan="4"><div class="empty">موردی ثبت نکرده‌اید.</div></td></tr>'}</tbody></table></div></section>`;
  return h + list('درخواست‌های من', mine(S.requests)) + list('موارد گزارش‌شدهٔ من', mine(S.incidents));
}

/* ---------- کاربران ---------- */
function usersView() {
  if (!isAdmin()) return '<section class="card"><div class="empty">دسترسی ندارید.</div></section>';
  let h = `<section class="card"><h3>افزودن کاربر</h3><div class="row"><input id="uName" placeholder="نام و نام خانوادگی"><input id="uUser" placeholder="نام کاربری"><input id="uPass" type="text" placeholder="رمز عبور"><select id="uRole" aria-label="نقش">${opt([['proctor', 'مراقب آزمون'], ['deputy', 'معاون مدرسه'], ['admin', 'مدیر مدرسه']], 'proctor')}</select><button class="p" data-a="addUser">افزودن کاربر</button></div></section>`;
  h += `<section class="card"><h3>کاربران و نقش‌ها</h3><div class="sc"><table><thead><tr><th>نام</th><th>نام کاربری</th><th>نقش</th><th>اتاق‌های تخصیصی (برای مراقب)</th><th>عملیات</th></tr></thead><tbody>`;
  S.users.forEach(u => {
    h += `<tr><td>${esc(u.name)}${u.id === user.id ? ' <span class="pill ok">شما</span>' : ''}</td><td>${esc(u.username)}</td><td><select data-c="urole" data-id="${u.id}" aria-label="نقش کاربر">${opt([['proctor', 'مراقب آزمون'], ['deputy', 'معاون مدرسه'], ['admin', 'مدیر مدرسه']], u.role)}</select></td><td class="wrap">${u.role === 'proctor' ? (S.rooms.length ? S.rooms.map(r => `<label style="display:block"><input type="checkbox" data-c="urooms" data-id="${u.id}|${r.id}" ${(u.rooms || []).includes(r.id) ? 'checked' : ''}> ${esc(r.name)}</label>`).join('') : '<small>اتاقی تعریف نشده است.</small>') : '<small>دسترسی کامل به همهٔ اتاق‌ها</small>'}</td><td><button class="sm" data-a="resetPw" data-id="${u.id}">تغییر رمز</button> ${u.id !== user.id ? `<button class="sm d" data-a="delUser" data-id="${u.id}">حذف</button>` : ''}</td></tr>`;
  });
  return h + '</tbody></table></div></section>';
}

/* ---------- گزارش رویدادها ---------- */
function auditView() {
  const list = S.audit.filter(x => !ui.auditType || x.type === ui.auditType).slice(0, 300);
  let h = `<section class="card"><div class="row"><label>نوع رویداد: <select data-c="audittype" aria-label="فیلتر نوع رویداد"><option value="">همه</option>${Object.keys(AUDIT_L).map(k => `<option value="${k}" ${ui.auditType === k ? 'selected' : ''}>${AUDIT_L[k]}</option>`).join('')}</select></label><span class="pill neutral">${list.length} رویداد از ${S.audit.length}</span></div>`;
  h += `<div class="sc"><table><thead><tr><th>زمان</th><th>کاربر</th><th>نقش</th><th>نوع</th><th>شرح</th><th>مقدار قبلی</th><th>مقدار جدید</th><th>اتاق / دانش‌آموز</th></tr></thead><tbody>`;
  if (!list.length) h += '<tr><td colspan="8"><div class="empty">رویدادی ثبت نشده است.</div></td></tr>';
  list.forEach(e => {
    const r = e.roomId ? roomOf(S, e.roomId) : null, s = e.studentId ? studentOf(S, e.studentId) : null;
    h += `<tr><td>${esc(new Date(e.at).toLocaleString('fa-IR'))}</td><td>${esc(e.userName)}</td><td>${ROLE_L[e.role] || '—'}</td><td>${esc(AUDIT_L[e.type] || e.type)}</td><td class="wrap">${esc(e.desc || '')}</td><td class="wrap">${esc(e.prev || '')}</td><td class="wrap">${esc(e.next || '')}</td><td>${r ? esc(r.name) : ''}${s ? (r ? ' / ' : '') + esc(s.no) : ''}</td></tr>`;
  });
  return h + '</tbody></table></div></section>';
}

/* ---------- تنظیمات ---------- */
function settingsView() {
  let h = `<section class="card"><h3>حساب کاربری</h3><div class="row"><label>نام نمایشی <input id="pfName" value="${esc(user.name)}"></label><button class="p" data-a="saveProfile">ذخیرهٔ نام</button></div>
  <div class="row"><label>رمز فعلی <input id="pwCur" type="password" autocomplete="current-password"></label><label>رمز جدید <input id="pwNew" type="password" autocomplete="new-password"></label><label>تکرار رمز جدید <input id="pwNew2" type="password" autocomplete="new-password"></label><button data-a="changePw">تغییر رمز</button></div></section>`;
  if (isAdmin()) {
    h += `<section class="card"><h3>تنظیمات آزمون</h3><div class="row"><label>عنوان آزمون <input data-c="exam" value="${esc(S.exam)}"></label><label>تاریخ آزمون <input data-c="date" value="${esc(S.date)}" placeholder="مثلاً ۱۴۰۵/۱۰/۱۰"></label></div><div class="row"><button data-a="demo">بارگذاری دادهٔ نمونه</button><button data-a="newExam">پایان آزمون فعلی و شروع آزمون جدید (بایگانی)</button></div><p class="sub">با شروع آزمون جدید، حضور و غیاب، تخصیص‌ها و چیدمان فعلی پاک می‌شود اما دانش‌آموزان و اتاق‌ها می‌مانند. حضور و غیاب و گزارش رویدادهای آزمون قبلی در تاریخچه حفظ می‌شود و تغییر واجد شرایط بودن دانش‌آموزان در آزمون جدید به آن آسیب نمی‌زند.</p></section>`;
    h += `<section class="card"><h3>پشتیبان‌گیری و بازیابی</h3><p class="sub">نسخهٔ پشتیبان شامل دانش‌آموزان، اتاق‌ها و صندلی‌ها، تنظیمات آزمون، تخصیص‌ها، حضور و غیاب، کاربران و نقش‌ها، گزارش رویدادها و آزمون‌های بایگانی‌شده است.</p><div class="row"><button data-a="backup">دریافت نسخهٔ پشتیبان (JSON)</button><label>بازیابی از فایل پشتیبان <input type="file" id="restoreFile" data-c="restore" accept=".json,application/json"></label></div><div class="notice">هشدار: بازیابی، همهٔ داده‌های فعلی این مرورگر را جایگزین می‌کند. پس از انتخاب فایل، خلاصهٔ آن نمایش داده می‌شود و تا تأیید شما هیچ داده‌ای تغییر نمی‌کند.</div></section>`;
    if (S.examHistory && S.examHistory.length) {
      h += `<section class="card"><h3>آزمون‌های بایگانی‌شده</h3><div class="sc"><table><thead><tr><th>عنوان آزمون</th><th>تاریخ آزمون</th><th>زمان بایگانی</th><th>بایگانی توسط</th><th>دانش‌آموز</th><th>حضور ثبت‌شده</th><th>رویدادها</th></tr></thead><tbody>`;
      S.examHistory.forEach(x => {
        let n = 0; for (const rid of Object.keys(x.att || {})) { const m = x.att[rid]; if (m && typeof m === 'object') n += Object.keys(m).length; }
        h += `<tr><td><b>${esc(x.title || '—')}</b></td><td>${esc(x.date || '—')}</td><td>${esc(x.archivedAt ? new Date(x.archivedAt).toLocaleString('fa-IR') : '—')}</td><td>${esc(x.archivedBy?.name || '—')}</td><td>${(x.students || []).length}</td><td>${n}</td><td>${(x.audit || []).length}</td></tr>`;
      });
      h += `</tbody></table></div></section>`;
    }
    h += `<section class="card"><h3>مجوزهای نقش‌ها</h3><p class="sub">مراقب و معاون به‌طور پیش‌فرض نمی‌توانند چیدمان رسمی را تغییر دهند. این گزینه‌ها فقط برای حالت اضطراری است و قفل چیدمان همیشه بر آن‌ها مقدم است.</p>
      <div class="row"><label><input type="checkbox" data-c="setting" data-id="allowDeputySeating" ${S.settings.allowDeputySeating ? 'checked' : ''}> معاون اجازهٔ تغییر چیدمان (تولید دوباره و جابه‌جایی) داشته باشد</label></div>
      <div class="row"><label><input type="checkbox" data-c="setting" data-id="allowProctorSeating" ${S.settings.allowProctorSeating ? 'checked' : ''}> مراقب اجازهٔ تولید و تغییر چیدمان اتاق‌های خود داشته باشد</label></div></section>`;
  }
  h += `<section class="card"><h3>ذخیره‌سازی داده</h3><div class="notice">داده‌های این نسخه در حافظهٔ محلی همین مرورگر (localStorage) ذخیره می‌شود و بین چند کاربر یا چند دستگاه هم‌زمان به اشتراک گذاشته نمی‌شود. برای استفادهٔ چندنفره در مدرسه، یک سرور مرکزی و پایگاه داده لازم است؛ مسیر پیشنهادی مهاجرت در فایل README آمده است. حساب‌ها در این نسخهٔ نمایشی هستند و امنیت واقعی ندارند.</div></section>`;
  return h;
}

/* ---------- گزارش‌ها و خروجی ---------- */
function reportsView() {
  const r = curRoom(), rooms = accessibleRooms();
  const roomOk = !!(r && S.result?.maps?.[r.id] && !validateRoom(S, r.id).e.length);
  const attOk = !!(r && studentsInRoom(S, r).length);
  const consOk = (isAdmin() || isDeputy()) && S.rooms.some(x => studentsInRoom(S, x).length > 0);
  let h = `<section class="card"><h3>اطلاعات آزمون</h3><div class="row"><label>عنوان آزمون <input data-c="exam" value="${esc(S.exam)}" ${isAdmin() ? '' : 'disabled'} placeholder="نام آزمون"></label><label>تاریخ آزمون <input data-c="date" value="${esc(S.date)}" ${isAdmin() ? '' : 'disabled'} placeholder="مثلاً ۱۴۰۵/۱۰/۱۰"></label></div><p class="sub">این اطلاعات در سربرگ همهٔ خروجی‌ها و برگه‌های چاپی می‌آید${isAdmin() ? '' : ' (فقط مدیر می‌تواند آن را تغییر دهد).'}</p></section>`;
  h += `<section class="card"><div class="row"><label>اتاق برای گزارش تک‌اتاقی: <select data-c="room" aria-label="اتاق گزارش">${rooms.map(x => `<option value="${x.id}" ${r && x.id === r.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('') || '<option value="">—</option>'}</select></label>${r ? attBadge(roomAttStats(r)) : ''}</div></section>`;
  h += `<section class="card"><h3>قالب‌های چاپ و خروجی</h3><p class="sub">PDF تصویری ظاهر دقیق و ثابت دارد، اما متن آن قابل انتخاب و جستجو نیست. PDF متنی متن قابل انتخاب و جستجو دارد و ظاهر ساده‌تری دارد.</p><div class="card-grid">`;
  let cards = [
    ['map', 'نقشه صندلی اتاق', 'نمای گرافیکی صندلی‌ها، موانع، چپ‌دست‌ها و وضعیت حضور', roomOk],
    ['list', 'فهرست صندلی دانش‌آموزان', 'جدول دانش‌آموزان به ترتیب صندلی با وضعیت حضور', roomOk],
    ['attendance', 'برگه حضور و غیاب', 'برگهٔ چاپی با ستون امضا برای ثبت دستی', attOk],
    ['consolidated', 'گزارش تلفیقی آزمون', 'خلاصهٔ همهٔ اتاق‌ها و فهرست دانش‌آموزان', consOk]
  ];
  if (isProctor()) cards = cards.slice(0, 3);
  cards.forEach(([k, t, d, ok]) => {
    h += `<div class="repcard"><h4>${t}</h4><p>${d}</p><div class="row"><button class="p sm" data-a="print" data-id="${k}" ${ok ? '' : 'disabled'}>چاپ</button><button class="sm" data-a="html" data-id="${k}" ${ok ? '' : 'disabled'}>HTML</button><button class="sm" data-a="pdf" data-id="${k}" title="ظاهر دقیق و ثابت؛ متن قابل انتخاب و جستجو نیست" ${ok ? '' : 'disabled'}>PDF تصویری</button><button class="sm" data-a="pdftext" data-id="${k}" title="متن قابل انتخاب و جستجو؛ ظاهر ساده‌تر" ${ok ? '' : 'disabled'}>PDF متنی</button><button class="sm" data-a="excel" data-id="${k}" ${ok ? '' : 'disabled'}>Excel</button></div>${ok ? '' : '<small>برای این قالب، چیدمان معتبر یا دانش‌آموز لازم است.</small>'}</div>`;
  });
  return h + '</div></section>';
}

/* ---------- ورود ---------- */
function loginView() {
  return `<div class="loginwrap"><form class="login" id="loginForm">
    <div class="brand"><span class="logo">آ</span><div><b>سامانه مدیریت آزمون</b><small>چیدمان صندلی، حضور و غیاب و گزارش</small></div></div>
    <h2>ورود به سامانه</h2>
    ${ui.loginErr ? `<div class="err" role="alert">${esc(ui.loginErr)}</div>` : ''}
    <label class="fld">نام کاربری<input id="li-user" autocomplete="username" value="${esc(ui.loginUser || '')}" required></label>
    <label class="fld">رمز عبور<input id="li-pass" type="password" autocomplete="current-password" required></label>
    <button class="p" style="width:100%" type="submit">ورود</button>
    <div class="hint">حساب‌های پیش‌فرض نسخهٔ نمایشی:<br>مدیر: <code>admin / admin</code> — معاون: <code>deputy / deputy</code><br>مراقب: <code>proctor1 / proctor1</code> و <code>proctor2 / proctor2</code></div>
  </form></div>`;
}

/* ---------- رندر ---------- */
function viewHtml() {
  switch (tab) {
    case 'overview': return overviewView();
    case 'rooms': return roomsView();
    case 'students': return studentsView();
    case 'allocation': return allocationView();
    case 'map': return mapView();
    case 'attendance': return attendanceView();
    case 'reports': return reportsView();
    case 'requests': return requestsView();
    case 'request': return requestView();
    case 'users': return usersView();
    case 'audit': return auditView();
    case 'settings': return settingsView();
    default: return overviewView();
  }
}
function render() {
  const root = $('root'); if (!root) return;
  if (!user) { root.innerHTML = loginView(); return; }
  const navItems = NAV[user.role] || NAV.proctor;
  if (!navItems.some(n => n[0] === tab)) tab = navItems[0][0];
  const title = (navItems.find(n => n[0] === tab) || ['', ''])[1];
  root.innerHTML = `<div class="app">
    <aside class="side">
      <div class="brand"><span class="logo">آ</span><div><b>سامانه مدیریت آزمون</b><small>${esc(S.exam || 'آزمون')}${S.locked ? ' — قفل‌شده' : ''}</small></div></div>
      <nav class="nav" aria-label="منوی اصلی">${navItems.map(([k, l]) => `<button class="${k === tab ? 'on' : ''}" data-a="tab" data-id="${k}">${l}</button>`).join('')}</nav>
      <div class="userbox"><div><b>${esc(user.name)}</b> <span class="role">${ROLE_L[user.role]}</span></div><button data-a="logout">خروج</button></div>
    </aside>
    <div class="content">
      <header class="topbar"><h1>${esc(title)}</h1>${arrBadge()}</header>
      <main>${storeWarn ? `<div class="msg err" role="alert">ذخیره‌سازی در حافظهٔ مرورگر ناموفق بود (حافظه پر است یا مسدود شده). تغییرات آخر ممکن است ذخیره نشوند؛ از «نسخهٔ پشتیبان» استفاده کنید.</div>` : ''}${msg ? `<div class="msg ${msgErr ? 'err' : ''}" role="status">${esc(msg)}</div>` : ''}${viewHtml()}</main>
    </div>
  </div>`;
  save();
}
