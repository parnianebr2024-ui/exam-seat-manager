/* app.js — کنش‌ها، رویدادها و اتصال بخش‌ها */
function guardEditRoom() {
  if (S.locked) { setMsg('چیدمان نهایی قفل است؛ مدیر باید ابتدا آن را باز کند.', true); return false; }
  return true;
}
function afterArrangementChange(fn, confirmText) {
  if (S.approved && !S.locked) ask(confirmText || 'چیدمان تأیید شده است. این تغییر، تأیید چیدمان را باطل می‌کند. ادامه می‌دهید؟', () => { fn(); render(); });
  else { fn(); render(); }
}
function invalidateArrangement() { S.result = null; S.approved = null; S.pend = null; }

function openStudentModal(rid, sid) {
  if (!canViewRoom(rid)) return;
  const r = roomOf(S, rid), s = studentOf(S, sid); if (!r || !s) return;
  modalOpenFor = { rid, sid };
  const map = S.result?.maps?.[rid] || {}, ent = Object.entries(map).find(([k, id]) => id === sid);
  const seat = ent ? seatNo(r, ent[0]) : null, rec = attRec(rid, sid), att = rec?.st || '';
  const canAtt = canRecordAttendance(rid);
  const body = `<dl class="kv"><dt>نام دانش‌آموز</dt><dd>${esc(nameOf(s))}</dd><dt>شماره دانش‌آموزی</dt><dd>${esc(s.no)}</dd><dt>پایه</dt><dd>${levelOf(s.g)}</dd><dt>رشته</dt><dd>${fieldOf(s.g)}</dd><dt>اتاق</dt><dd>${esc(r.name)}</dd><dt>صندلی</dt><dd>${seat != null ? 'صندلی ' + seat : 'بدون صندلی'}</dd><dt>چپ‌دست</dt><dd>${s.lh ? 'بله' : 'خیر'}</dd><dt>وضعیت حضور</dt><dd><span class="badge ${att || 'none'}">${att ? ATT_L[att] : 'ثبت نشده'}</span>${rec ? `<br><small>ثبت: ${esc(rec.byName || '')} — ${esc(new Date(rec.at).toLocaleString('fa-IR'))}</small>` : ''}${rec?.note ? `<br><small>توضیح: ${esc(rec.note)}</small>` : ''}</dd></dl>
    ${canAtt ? `<div class="sub">تغییر وضعیت حضور:</div><div class="attctl">${['present', 'absent', 'late'].map(k => `<button class="ab ${att === k ? 'on ' + k : ''}" data-a="att" data-id="${rid}|${sid}|${k}">${ATT_L[k]}</button>`).join('')}${att ? `<button class="ab clr" data-a="att" data-id="${rid}|${sid}|">حذف وضعیت</button>` : ''}</div>` : ''}`;
  showModal('اطلاعات دانش‌آموز', body, `<button data-a="modalClose">بستن</button>${isAdmin() ? `<button data-a="studentEdit" data-id="${sid}">ویرایش مشخصات</button>` : ''}`);
}
function openEditStudent(sid) {
  const s = studentOf(S, sid); if (!s || !isAdmin()) return;
  modalOpenFor = { type: 'edit', sid };
  const body = `<div class="fld"><label>نام و نام خانوادگی</label><input id="edName" value="${esc(s.name && s.name !== s.no ? s.name : '')}" placeholder="نام دانش‌آموز"></div>
    <div class="fld"><label>گروه (پایه و رشته)</label><select id="edG">${gopt(s.g)}</select></div>
    <div class="row"><label><input type="checkbox" id="edLh" ${s.lh ? 'checked' : ''}> چپ‌دست</label><label><input type="checkbox" id="edIn" ${s.in ? 'checked' : ''}> واجد شرایط آزمون</label></div>
    <small>شماره دانش‌آموزی: ${esc(s.no)}</small>`;
  showModal('ویرایش دانش‌آموز', body, `<button class="p" data-a="saveStudent" data-id="${sid}">ذخیره</button><button data-a="modalCancel">انصراف</button>`);
}

/* ---------- جابه‌جایی صندلی با اعتبارسنجی ---------- */
function trySwap(pickId, targetId) {
  if (!S.result || !canModifySeating()) { setMsg('شما مجوز تغییر چیدمان را ندارید.', true); return false; }
  const [ra, ka] = pickId.split('|'), [rb, kb] = targetId.split('|');
  for (const [r, k] of [[ra, ka], [rb, kb]]) {
    if (r === 'out') continue;
    const rr = roomOf(S, r);
    if (!rr || !keys(rr).includes(k)) { setMsg('صندلی انتخاب‌شده معتبر نیست.', true); return false; }
    if (rr.off[k]) { setMsg('صندلی غیرفعال (مانع) قابل انتخاب نیست.', true); return false; }
  }
  const rooms = S.result.maps || {}, tmp = JSON.parse(JSON.stringify(rooms));
  const x = ra === 'out' ? ka : (tmp[ra] ? tmp[ra][ka] : undefined);
  const y = rb === 'out' ? kb : (tmp[rb] ? tmp[rb][kb] : undefined);
  if (x === y) { setMsg('همان صندلی انتخاب شده است.', true); return false; }
  const put = (r, k, v) => { if (r === 'out') return; if (!tmp[r]) tmp[r] = {}; if (v) tmp[r][k] = v; else delete tmp[r][k]; };
  put(ra, ka, y); put(rb, kb, x);
  const newAssign = { ...S.assign };
  if (ra !== 'out' && y) newAssign[y] = ra;
  if (rb !== 'out' && x) newAssign[x] = rb;
  if (!isAdmin()) {
    for (const sid of [x, y]) if (sid && newAssign[sid] !== S.assign[sid]) { setMsg('جابه‌جایی بین اتاق‌ها فقط توسط مدیر مجاز است.', true); return false; }
  }
  const v = validateResult({ ...S, assign: newAssign, result: { ...S.result, maps: tmp } }, { allowUnseated: true });
  if (v.e.length) { setMsg('جابه‌جایی ممکن نیست: ' + v.e[0], true); return false; }
  const label = (r, k, sid) => { const rr = roomOf(S, r); return rr && sid ? `${rr.name} صندلی ${seatNo(rr, k)}` : (sid ? 'بدون صندلی' : ''); };
  const xs = x ? studentOf(S, x) : null, ys = y ? studentOf(S, y) : null;
  const desc = `${xs ? dispName(xs) : 'صندلی خالی'} (${label(ra, ka, x) || '—'}) ←← ${ys ? dispName(ys) : 'صندلی خالی'} (${label(rb, kb, y) || '—'})`;
  S.result = { ...S.result, maps: tmp }; S.assign = newAssign; S.approved = null; ui.pick = null;
  log('seat_move', 'جابه‌جایی صندلی: ' + desc, { prev: `${label(ra, ka, x)}: ${xs ? xs.no : 'خالی'}`, next: `${label(rb, kb, y)}: ${ys ? ys.no : 'خالی'}`, roomId: ra !== 'out' ? ra : (rb !== 'out' ? rb : ''), studentId: x || y || '' });
  setMsg('جابه‌جایی انجام شد و قواعد چیدمان بررسی شد.');
  return true;
}

/* ---------- دادهٔ نمونه ---------- */
function runDemo() {
  S.examId = 'ex-' + uid();
  S.exam = 'آزمون نمونه'; S.date = new Date().toLocaleDateString('fa-IR');
  S.students = []; S.rooms = []; S.ranges = []; S.lhn = []; S.result = null; S.assign = {}; S.pend = null; S.skip = {};
  S.att = {}; S.requests = []; S.incidents = []; S.approved = null; S.locked = null; S.mode = 'normal';
  [[0, 1, 10], [1, 11, 20], [4, 21, 30]].forEach(([g, a, b]) => {
    S.ranges.push({ id: uid(), g, a, b });
    for (let i = a; i <= b; i++) { const lh = i % 9 === 0; addNo(S, i, g, lh); if (lh) S.lhn.push(i); }
  });
  const rA = addRoom(S, 'فضای A', [6, 6, 6, 6, 6, 6]), rB = addRoom(S, 'فضای B', [4, 5, 4, 5, 4]);
  const ksA = keys(rA); [ksA[2], ksA[6], ksA[14]].forEach(k => { if (k) rA.left[k] = 1; });
  rA.off['1,5'] = 1; rA.off['4,0'] = 1;
  const ksB = keys(rB); [ksB[1], ksB[9]].forEach(k => { if (k) rB.left[k] = 1; });
  const p1 = S.users.find(u => u.username === 'proctor1'), p2 = S.users.find(u => u.username === 'proctor2');
  if (p1) p1.rooms = [rA.id];
  if (p2) p2.rooms = [rB.id];
  const d = computeDistribution(S);
  if (!d.error) {
    S.assign = d.assign; S.result = { maps: d.maps, seed: '—', mode: 'order', at: new Date().toLocaleString('fa-IR') };
    S.mode = 'normal';
    const z = computeGenerate(S, null);
    if (!z.error) S.result = { maps: z.maps, seed: z.seed, mode: S.mode, at: new Date().toLocaleString('fa-IR') };
  }
  ui.cur = rA.id; ui.room = rA.id;
  log('settings', 'بارگذاری دادهٔ نمونه', {});
  setMsg('دادهٔ نمونه آماده است: دو اتاق با ظرفیت متفاوت، موانع، صندلی چپ‌دست و ۳۰ دانش‌آموز.');
}

/* ---------- ورود فایل Excel / CSV ---------- */
function cleanCell(v) { return fa(String(v ?? '')).replace(/\u200c/g, ' ').trim(); }
function rowsFromCSV(text) {
  const firstLine = (text.split(/\r?\n/).find(l => l.trim()) || '');
  const delim = [',', ';', '\t'].sort((a, b) => firstLine.split(b).length - firstLine.split(a).length)[0] || ',';
  const rows = []; let row = [], cur = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) { if (ch === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
    else if (ch === '"') q = true;
    else if (ch === delim) { row.push(cur); cur = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && text[i + 1] === '\n') i++; row.push(cur); cur = ''; if (row.some(c => String(c).trim() !== '')) rows.push(row); row = []; }
    else cur += ch;
  }
  row.push(cur); if (row.some(c => String(c).trim() !== '')) rows.push(row);
  return rows;
}
function interpretRows(rows) {
  if (!rows || !rows.length) return { items: [], errors: ['فایل خالی است.'] };
  const grid = rows.map(r => r.map(cleanCell)), header = grid[0];
  const hasHeader = header.some(c => /شماره|نام|پایه|رشته|گروه|چپ|student|name|grade/i.test(c));
  const m = { no: -1, name: -1, level: -1, field: -1, group: -1, lh: -1 };
  if (hasHeader) {
    header.forEach((c, i) => {
      if (m.no < 0 && /شماره|کد|student|^no$|^id$/i.test(c)) m.no = i;
      else if (m.name < 0 && /نام|name/i.test(c)) m.name = i;
      else if (m.level < 0 && /پایه|level/i.test(c)) m.level = i;
      else if (m.field < 0 && /رشته|field/i.test(c)) m.field = i;
      else if (m.group < 0 && /گروه|grade|group/i.test(c)) m.group = i;
      else if (m.lh < 0 && /چپ|left|^lh$/i.test(c)) m.lh = i;
    });
  } else { m.no = 0; m.name = 1; m.group = 2; m.lh = 3; }
  if (m.no < 0) m.no = 0;
  const body = hasHeader ? grid.slice(1) : grid, items = [], errors = [], seen = new Set();
  body.forEach((r, ri) => {
    const rowNo = ri + (hasHeader ? 2 : 1);
    const no = +fa(String(r[m.no] ?? '')).replace(/[^0-9]/g, '');
    if (!no) { errors.push(`ردیف ${rowNo}: شمارهٔ دانش‌آموزی نامعتبر`); return; }
    if (seen.has(no)) { errors.push(`ردیف ${rowNo}: شمارهٔ تکراری ${no}`); return; }
    let g = -1;
    const gv = m.group >= 0 ? String(r[m.group] ?? '') : '';
    if (gv) {
      if (/^[0-5]$/.test(gv)) g = +gv;
      else if (G.some(x => x.replace(/\s/g, '') === gv.replace(/\s/g, ''))) g = G.findIndex(x => x.replace(/\s/g, '') === gv.replace(/\s/g, ''));
      else { const lv = LEVEL_L.find(x => gv.includes(x)), fd = FIELD_L.find(x => gv.includes(x)); if (lv && fd) g = gradeIndexOf(lv, fd); }
    }
    if (g < 0 && m.level >= 0 && m.field >= 0) g = gradeIndexOf(r[m.level], r[m.field]);
    if (g < 0) { errors.push(`ردیف ${rowNo}: پایه یا گروه نامعتبر`); return; }
    const nameRaw = m.name >= 0 ? String(r[m.name] ?? '').trim() : '';
    const name = nameRaw === String(no) ? '' : nameRaw;
    const lhRaw = m.lh >= 0 ? String(r[m.lh] ?? '').trim() : '';
    const lh = /^(1|بله|بلی|true|yes|چپ|چپدست|آری|اره)$/i.test(lhRaw) || /چپ/.test(lhRaw);
    seen.add(no); items.push({ no: String(no), name, g, lh });
  });
  return { items, errors };
}
function applyImport(items) {
  let added = 0, updated = 0, structural = false;
  for (const it of items) {
    const ex = S.students.find(s => s.no === it.no);
    if (ex) {
      let ch = false;
      if (it.name && ex.name !== it.name) { ex.name = it.name; ch = true; }
      if (ex.g !== it.g) { ex.g = it.g; ch = true; structural = true; }
      if (!!ex.lh !== it.lh) { ex.lh = it.lh; ch = true; structural = true; }
      if (!ex.in) { ex.in = true; ch = true; structural = true; }
      if (ch) updated++;
    } else {
      const s = addNo(S, it.no, it.g, it.lh);
      if (s) { if (it.name) s.name = it.name; added++; structural = true; }
    }
  }
  if (structural) { invalidateArrangement(); }
  S.lhn = [...new Set([...(S.lhn || []), ...S.students.filter(s => s.lh).map(s => +s.no)])];
  log('student_import', `ورود فایل دانش‌آموزان: ${added} افزوده، ${updated} به‌روزرسانی`, { next: `+${added} / ~${updated}` });
  setMsg(`ورود انجام شد: ${added} دانش‌آموز جدید و ${updated} به‌روزرسانی.`);
}
async function handleImport(file) {
  if (!file || !isAdmin()) return;
  if (S.locked) { setMsg('چیدمان نهایی قفل است؛ ورود داده ممکن نیست.', true); render(); return; }
  try {
    let rows;
    const name = (file.name || '').toLowerCase();
    if (name.endsWith('.csv') || name.endsWith('.txt')) rows = rowsFromCSV(await file.text());
    else {
      if (!window.XLSX) { setMsg('کتابخانهٔ خواندن Excel بارگذاری نشد؛ فایل را با پسوند CSV ذخیره و دوباره وارد کنید.', true); render(); return; }
      const buf = await file.arrayBuffer(), wb = XLSX.read(buf, { type: 'array' });
      const ws = wb.Sheets[wb.SheetNames[0]];
      rows = XLSX.utils.sheet_to_json(ws, { header: 1, raw: false, defval: '' });
    }
    const z = interpretRows(rows);
    if (!z.items.length) { setMsg('دادهٔ معتبری پیدا نشد.' + (z.errors.length ? ' ' + z.errors[0] : ''), true); render(); return; }
    const errText = z.errors.length ? `\n${z.errors.length} ردیف نامعتبر رد شد (مثلاً: ${z.errors[0]}).` : '';
    ask(`${z.items.length} دانش‌آموز معتبر پیدا شد. دانش‌آموزان جدید اضافه و مشخصات موجود به‌روزرسانی می‌شود.${errText}`, () => { applyImport(z.items); render(); }, { title: 'تأیید ورود داده', ok: 'ورود داده' });
  } catch (e) { setMsg('خواندن فایل ناموفق بود: ' + (e.message || e), true); render(); }
}

/* ---------- کنش‌ها ---------- */
function applyAttendanceChange(rid, sid, st) {
  const wasOpen = modalOpenFor && modalOpenFor.rid === rid && modalOpenFor.sid === sid;
  applyAtt(rid, sid, st);
  render();
  if (wasOpen) openStudentModal(rid, sid);
}
const A = {
  login() {
    const u = ($('li-user')?.value || '').trim(), p = $('li-pass')?.value || '';
    const f = S.users.find(x => x.username.toLowerCase() === u.toLowerCase());
    if (!f || f.pw !== hashPw(p)) { ui.loginErr = 'نام کاربری یا رمز عبور درست نیست.'; ui.loginUser = u; render(); return false; }
    user = f; try { sessionStorage.setItem('seats_uid', f.id); } catch (e) { }
    tab = (NAV[f.role] || NAV.proctor)[0][0]; msg = ''; msgErr = false; ui.loginErr = ''; ui.loginUser = '';
    ui.room = null; ui.pick = null; ui.swapMode = false; ui.selStudent = null;
    render(); return false;
  },
  logout() { user = null; try { sessionStorage.removeItem('seats_uid'); } catch (e) { } msg = ''; ui.loginErr = ''; ui.loginUser = ''; ui.room = null; ui.pick = null; ui.swapMode = false; ui.selStudent = null; render(); return false; },
  modalOk() { const inp = $('modalInput'), val = inp ? inp.value : undefined, cb = modalCb; closeModal(); if (cb) cb(val); },
  modalCancel() { closeModal(); },
  modalClose() { closeModal(); },
  tab(k) {
    if (!(NAV[user.role] || []).some(x => x[0] === k)) return false;
    tab = k; msg = ''; msgErr = false; ui.pick = null; ui.swapMode = false; ui.page = 1; ui.q = ''; ui.sq = ''; ui.spage = 1; ui.auditType = ''; ui.selStudent = null;
  },
  cur(id) { if (!isAdmin() || !roomOf(S, id)) return; ui.cur = id; },

  /* --- اتاق‌ها --- */
  addRoom() {
    if (!isAdmin()) return;
    const name = valOf('rn'), caps = [...document.querySelectorAll('.nc')].map(i => +fa(i.value));
    if (!name || !caps.length || caps.some(v => !(Number.isInteger(v) && v >= 0 && v <= 100)) || !caps.some(v => v)) return setMsg('نام اتاق و ظرفیت ستون‌ها را درست وارد کنید.', true);
    const r = addRoom(S, name, caps); ui.cur = r.id;
    log('room_add', `افزودن اتاق «${name}»`, { roomId: r.id }); setMsg('اتاق اضافه شد.');
  },
  renameRoom(id) {
    if (!isAdmin() || !guardEditRoom()) return; const r = roomOf(S, id), name = valOf('rn2');
    if (!r || !name) return setMsg('نام اتاق را وارد کنید.', true);
    if (name !== r.name) { const prev = r.name; r.name = name; log('room_config', `تغییر نام اتاق: ${prev} ← ${name}`, { prev, next: name, roomId: id }); setMsg('نام اتاق تغییر کرد.'); }
  },
  delRoom(id) {
    if (!isAdmin() || !guardEditRoom()) return; const r = roomOf(S, id); if (!r) return;
    ask(`اتاق «${r.name}» و چیدمان آن حذف شود؟ دانش‌آموزان این اتاق بدون اتاق می‌شوند و وضعیت حضور آن‌ها پاک می‌شود.`, () => {
      const name = r.name;
      S.rooms = S.rooms.filter(x => x.id !== id);
      if (S.result?.maps) { delete S.result.maps[id]; if (!Object.keys(S.result.maps).length) S.result = null; }
      Object.keys(S.assign).forEach(sid => { if (S.assign[sid] === id) delete S.assign[sid]; });
      delete S.att[id];
      S.users.forEach(u => { if (u.rooms) u.rooms = u.rooms.filter(x => x !== id); });
      if (ui.cur === id) ui.cur = S.rooms[0]?.id || null;
      if (ui.room === id) ui.room = null;
      S.approved = null; S.pend = null;
      log('room_delete', `حذف اتاق «${name}»`, { roomId: id });
      setMsg('اتاق حذف شد.'); render();
    }, { title: 'حذف اتاق', ok: 'حذف' }); return false;
  },
  cell(id) {
    if (!isAdmin() || !guardEditRoom()) { render(); return; }
    const [rid, k] = id.split('|'), r = roomOf(S, rid); if (!r) return;
    afterArrangementChange(() => {
      const prev = r.off[k] ? 'غیرفعال (مانع)' : r.left[k] ? 'چپ‌دست' : 'عادی';
      if (r.off[k]) delete r.off[k]; else if (r.left[k]) { delete r.left[k]; r.off[k] = 1; } else r.left[k] = 1;
      const next = r.off[k] ? 'غیرفعال (مانع)' : r.left[k] ? 'چپ‌دست' : 'عادی';
      invalidateArrangement();
      log('room_config', `تغییر وضعیت صندلی در «${r.name}»: ${prev} ← ${next}`, { prev, next, roomId: rid });
      setMsg('تنظیمات اتاق تغییر کرد؛ چیدمان باید دوباره تولید شود.');
    });
  },

  /* --- دانش‌آموزان --- */
  addRange() {
    if (!isAdmin() || !guardEditRoom()) { render(); return; }
    const g = +valOf('rg'), a = +fa(valOf('ra')), b = +fa(valOf('rb'));
    if (!(a > 0 && b >= a && b - a < 2000)) return setMsg('بازهٔ شماره نادرست است.', true);
    if (S.ranges.some(r => a <= r.b && b >= r.a)) return setMsg('این بازه با بازهٔ دیگری هم‌پوشانی دارد.', true);
    afterArrangementChange(() => {
      const prev = S.students.length;
      S.ranges.push({ id: uid(), g, a, b });
      for (let i = a; i <= b; i++) addNo(S, i, g, (S.lhn || []).includes(i));
      invalidateArrangement();
      log('range_add', `افزودن بازهٔ ${G[g]}: ${a} تا ${b}`, { prev: String(prev), next: String(S.students.length) });
      setMsg('بازه اضافه شد.');
    });
  },
  delRange(id) {
    if (!isAdmin() || !guardEditRoom()) { render(); return; }
    const x = S.ranges.find(r => r.id === id); if (!x) return;
    ask(`بازهٔ «${G[x.g]}: ${x.a} تا ${x.b}» و دانش‌آموزان آن حذف شود؟`, () => {
      const dels = S.students.filter(s => +s.no >= x.a && +s.no <= x.b).map(s => s.id);
      S.students = S.students.filter(s => !dels.includes(s.id));
      S.ranges = S.ranges.filter(r => r.id !== id);
      dels.forEach(sid => { delete S.assign[sid]; });
      if (S.result?.maps) Object.values(S.result.maps).forEach(m => Object.keys(m).forEach(k => { if (dels.includes(m[k])) delete m[k]; }));
      cleanupAtt(dels); invalidateArrangement();
      S.lhn = (S.lhn || []).filter(n => !(n >= x.a && n <= x.b));
      log('range_delete', `حذف بازهٔ ${G[x.g]}: ${x.a} تا ${x.b}`, { prev: `بازهٔ ${x.a} تا ${x.b}`, next: 'حذف‌شده' });
      setMsg('بازه و دانش‌آموزان آن حذف شدند.'); render();
    }, { title: 'حذف بازه', ok: 'حذف' }); return false;
  },
  lhn() {
    if (!isAdmin() || !guardEditRoom()) { render(); return; }
    const n = +fa(valOf('ln')); if (!(n > 0)) return setMsg('شمارهٔ دانش‌آموز را درست وارد کنید.', true);
    afterArrangementChange(() => {
      const had = (S.lhn || []).includes(n);
      S.lhn = had ? S.lhn.filter(v => v !== n) : [...(S.lhn || []), n];
      const t = studentOf(S, 'n' + n); if (t) t.lh = !had;
      invalidateArrangement();
      log('lhn', `${had ? 'حذف' : 'افزودن'} دانش‌آموز چپ‌دست: ${n}`, { studentId: 'n' + n, prev: had ? 'چپ‌دست' : 'عادی', next: had ? 'عادی' : 'چپ‌دست' });
      setMsg('فهرست چپ‌دست‌ها به‌روزرسانی شد؛ چیدمان باید دوباره تولید شود.');
    });
  },
  editStudent(id) { if (isAdmin()) openEditStudent(id); return false; },
  saveStudent(id) {
    const s = studentOf(S, id); if (!s || !isAdmin()) return;
    const name = ($('edName')?.value || '').trim(), g = +($('edG')?.value), lh = !!$('edLh')?.checked, inn = !!$('edIn')?.checked;
    if (!(name.length <= 120) || !(g >= 0 && g < G.length)) return;
    const structural = g !== s.g || lh !== s.lh || inn !== s.in;
    if (structural && S.locked) { closeModal(); setMsg('چیدمان نهایی قفل است؛ تغییر گروه، چپ‌دست یا واجد شرایط بودن دانش‌آموز ممکن نیست.', true); return; }
    const prev = [nameOf(s), G[s.g], s.lh ? 'چپ‌دست' : 'عادی', s.in ? 'واجد شرایط' : 'غیرفعال'].join(' | ');
    s.name = name === s.no ? '' : name; s.g = g; s.lh = lh; s.in = inn;
    if (lh) { if (!(S.lhn || []).includes(+s.no)) S.lhn = [...(S.lhn || []), +s.no]; }
    else S.lhn = (S.lhn || []).filter(n => String(n) !== String(s.no));
    if (!inn) {
      if (S.result?.maps) Object.values(S.result.maps).forEach(m => Object.keys(m).forEach(k => { if (m[k] === id) delete m[k]; }));
      delete S.assign[id];
      /* Attendance records belong to this exam; eligibility changes never delete them. */
    }
    if (structural) invalidateArrangement();
    log('student_edit', `ویرایش دانش‌آموز ${s.no}`, { prev, next: [nameOf(s), G[s.g], s.lh ? 'چپ‌دست' : 'عادی', s.in ? 'واجد شرایط' : 'غیرفعال'].join(' | '), studentId: s.id });
    closeModal(); setMsg('مشخصات دانش‌آموز ذخیره شد.');
  },
  delStudent(id) {
    if (!isAdmin()) return; const s = studentOf(S, id); if (!s) return;
    if (S.locked) return setMsg('چیدمان نهایی قفل است؛ حذف دانش‌آموز ممکن نیست.', true);
    ask(`دانش‌آموز «${dispName(s)}» (شماره ${s.no}) حذف شود؟ صندلی و وضعیت حضور او هم حذف می‌شود.`, () => {
      S.students = S.students.filter(x => x.id !== id);
      delete S.assign[id];
      if (S.result?.maps) Object.values(S.result.maps).forEach(m => Object.keys(m).forEach(k => { if (m[k] === id) delete m[k]; }));
      cleanupAtt([id]); S.lhn = (S.lhn || []).filter(n => String(n) !== String(s.no));
      S.approved = null; S.pend = null;
      log('student_delete', `حذف دانش‌آموز ${s.no}`, { prev: nameOf(s) + ' | ' + G[s.g], next: 'حذف‌شده', studentId: id });
      setMsg('دانش‌آموز حذف شد.'); render();
    }, { title: 'حذف دانش‌آموز', ok: 'حذف' }); return false;
  },
  stpage(id) { ui.spage += id === 'next' ? 1 : -1; updateStudents(); return false; },

  /* --- تخصیص --- */
  dist() {
    if (!isAdmin() || !guardEditRoom()) { render(); return; }
    const z = computeDistribution(S);
    if (z.error) return setMsg(z.error, true);
    S.pend = { assign: z.assign, maps: z.maps }; setMsg('پیش‌نمایش آماده است؛ بررسی و تأیید کنید.');
  },
  cancel() { S.pend = null; setMsg(''); },
  ok() {
    if (!isAdmin() || !guardEditRoom()) { render(); return; }
    const P = S.pend; if (!P) return;
    const moved = eligible(S).filter(s => S.assign[s.id] && S.assign[s.id] !== P.assign[s.id]).map(s => s.id);
    S.assign = P.assign; S.result = { maps: P.maps, seed: '—', mode: 'order', at: new Date().toLocaleString('fa-IR') };
    S.mode = 'col'; S.pend = null; S.approved = null;
    /* Assignment changes keep attendance records (they belong to the exam, not the seat). */
    log('assign', 'اعمال توزیع خودکار دانش‌آموزان');
    log('arrangement_generated', 'ایجاد چیدمان مرتب اولیه', { next: 'مرتب' });
    setMsg('تأیید شد. چیدمان مرتب در «چیدمان صندلی» است؛ اکنون می‌توانید شافل عادی یا شطرنجی را اجرا کنید.');
  },
  bulk() {
    if (!isAdmin() || !guardEditRoom()) { render(); return; }
    const r = roomOf(S, valOf('mr')), g = +valOf('mg'); if (!r) return setMsg('اتاق را انتخاب کنید.', true);
    if (!r.use) return setMsg('این اتاق برای آزمون فعال نیست.', true);
    const mv = eligible(S).filter(s => s.g === g);
    if (studentsInRoom(S, r).filter(s => s.g !== g).length + mv.length > capacityOf(r)) return setMsg('ظرفیت اتاق انتخاب‌شده کافی نیست.', true);
    const moved = mv.filter(s => S.assign[s.id] && S.assign[s.id] !== r.id).map(s => s.id);
    mv.forEach(s => S.assign[s.id] = r.id);
    invalidateArrangement();
    log('assign', `انتقال گروه ${G[g]} به اتاق «${r.name}» (${mv.length} نفر)`, { roomId: r.id, prev: '', next: r.name });
    setMsg(`${mv.length} دانش‌آموز به اتاق «${r.name}» منتقل شدند؛ چیدمان باید دوباره تولید شود.`);
  },

  /* --- چیدمان --- */
  gen() {
    if (S.locked) return setMsg('چیدمان قفل شده است؛ مدیر باید ابتدا آن را باز کند.', true);
    if (!canModifySeating()) return setMsg('شما مجوز تولید یا تغییر چیدمان رسمی را ندارید.', true);
    const run = () => {
      const scope = isAdmin() || isDeputy() ? null : myRooms().filter(r => r.use).map(r => r.id);
      const z = computeGenerate(S, scope);
      if (z.error) return setMsg(z.error, true);
      const maps = scope ? { ...(S.result?.maps || {}), ...z.maps } : z.maps;
      S.result = { maps, seed: z.seed, mode: S.mode, at: new Date().toLocaleString('fa-IR') };
      S.pend = null; S.approved = null; ui.pick = null; ui.swapMode = false; ui.view = 'map';
      log('arrangement_generated', `تولید چیدمان (${MODE[S.mode]})`, { prev: '', next: MODE[S.mode], roomId: scope && scope.length === 1 ? scope[0] : '' });
      setMsg('چیدمان با موفقیت تولید شد.'); render();
    };
    if (S.result?.maps && Object.keys(S.result.maps).length) ask('با تولید دوباره، چیدمان فعلی جایگزین می‌شود. ادامه می‌دهید؟', run, { title: 'تولید دوبارهٔ چیدمان', ok: 'تولید دوباره' });
    else run();
    return false;
  },
  approve() {
    if (!isAdmin()) return; if (!S.result) return;
    const v = validateResult(S);
    if (v.e.length) return setMsg('چیدمان معتبر نیست: ' + v.e[0], true);
    ask('چیدمان رسمی تأیید شود؟ پس از تأیید، هر تغییر در چیدمان یا اتاق‌ها نیاز به تأیید دوباره دارد.', () => {
      S.approved = { by: user.id, byName: user.name, at: new Date().toISOString() };
      log('arrangement_approved', 'تأیید چیدمان رسمی', { next: 'تأییدشده توسط ' + user.name });
      setMsg('چیدمان رسمی تأیید شد.'); render();
    }, { title: 'تأیید چیدمان', ok: 'تأیید' }); return false;
  },
  lock() {
    if (!isAdmin()) return; if (!S.result) return;
    ask('چیدمان نهایی قفل شود؟ تا زمان بازکردن قفل، تغییر چیدمان، جابه‌جایی و تنظیمات اتاق ممکن نیست.', () => {
      if (!S.approved) S.approved = { by: user.id, byName: user.name, at: new Date().toISOString() };
      S.locked = { by: user.id, byName: user.name, at: new Date().toISOString() };
      S.pend = null; ui.pick = null; ui.swapMode = false;
      log('arrangement_locked', 'قفل چیدمان نهایی', { next: 'قفل‌شده توسط ' + user.name });
      setMsg('چیدمان نهایی قفل شد.'); render();
    }, { title: 'قفل چیدمان', ok: 'قفل کن' }); return false;
  },
  unlock() {
    if (!isAdmin()) return;
    ask('قفل چیدمان باز شود؟', () => {
      S.locked = null; log('arrangement_unlocked', 'بازکردن قفل چیدمان', { prev: 'قفل‌شده', next: 'باز' });
      setMsg('قفل چیدمان باز شد.'); render();
    }, { title: 'بازکردن قفل', ok: 'باز کن' }); return false;
  },
  viewmode(id) { ui.view = id === 'table' ? 'table' : 'map'; ui.pick = null; },
  swapmode() {
    if (!canModifySeating()) return setMsg('شما مجوز جابه‌جایی صندلی ندارید.', true);
    ui.swapMode = !ui.swapMode; ui.pick = null; ui.view = 'map';
  },
  seat(id) {
    if (!S.result) return false;
    if (ui.swapMode) {
      if (!canModifySeating()) { setMsg('شما مجوز جابه‌جایی صندلی ندارید.', true); return true; }
      if (!id.startsWith('out')) {
        const [r0, k0] = id.split('|'), rr0 = roomOf(S, r0);
        if (!rr0 || !keys(rr0).includes(k0) || rr0.off[k0]) { setMsg('صندلی غیرفعال (مانع) قابل انتخاب نیست.', true); return true; }
      }
      if (!ui.pick) { ui.pick = id; return true; }
      if (ui.pick === id) { ui.pick = null; return true; }
      const okS = trySwap(ui.pick, id); if (!okS) ui.pick = null; return true;
    }
    if (id.startsWith('out|')) { const sid = id.slice(4), rid = S.assign[sid]; if (rid && roomOf(S, rid)) openStudentModal(rid, sid); return false; }
    const [rid, k] = id.split('|'), rr = roomOf(S, rid), m = S.result.maps[rid] || {}, sid = m[k];
    if (rr && rr.off[k]) { setMsg('این صندلی غیرفعال است.', true); return true; }
    if (!sid) { setMsg('این صندلی خالی است.'); return true; }
    openStudentModal(rid, sid); return false;
  },
  clearSeat() {
    if (!canModifySeating()) return setMsg('شما مجوز تغییر چیدمان را ندارید.', true);
    if (!ui.pick || ui.pick.startsWith('out|')) return;
    const [rid, k] = ui.pick.split('|'), m = S.result?.maps?.[rid]; if (!m) return;
    const sid = m[k]; if (!sid) { ui.pick = null; return; }
    const tmp = JSON.parse(JSON.stringify(S.result.maps)); delete tmp[rid][k];
    const v = validateResult({ ...S, result: { ...S.result, maps: tmp } }, { allowUnseated: true });
    if (v.e.length) return setMsg('خالی‌کردن ممکن نیست: ' + v.e[0], true);
    const r = roomOf(S, rid), s = studentOf(S, sid);
    S.result = { ...S.result, maps: tmp }; S.approved = null; ui.pick = null;
    log('seat_cleared', `خالی‌کردن صندلی ${seatNo(r, k)} در «${r.name}» (${dispName(s)} / ${s.no})`, { prev: `صندلی ${seatNo(r, k)}: ${s.no}`, next: 'خالی', roomId: rid, studentId: sid });
    setMsg('صندلی خالی شد. تخصیص دانش‌آموز به اتاق و وضعیت حضورش حفظ شد.');
  },

  /* --- حضور و غیاب --- */
  att(id) {
    const [rid, sid, st] = id.split('|');
    if (!canRecordAttendance(rid)) return setMsg('شما اجازهٔ ثبت حضور این اتاق را ندارید.', true);
    const prev = attRec(rid, sid);
    if (!st) {
      if (!prev) return false;
      ask('وضعیت ثبت‌شدهٔ این دانش‌آموز حذف شود و به «ثبت نشده» برگردد؟', () => applyAttendanceChange(rid, sid, ''), { title: 'حذف وضعیت حضور', ok: 'حذف وضعیت' }); return false;
    }
    if (prev && prev.st !== st) {
      ask(`وضعیت فعلی «${ATT_L[prev.st]}» است. با تغییر به «${ATT_L[st]}» موافقت می‌کنید؟`, () => applyAttendanceChange(rid, sid, st), { title: 'تغییر وضعیت حضور', ok: 'تغییر وضعیت' }); return false;
    }
    applyAttendanceChange(rid, sid, st); return false;
  },
  row(id) {
    const [rid, sid] = id.split('|');
    if (!canViewRoom(rid)) return false;
    const rr = roomOf(S, rid), s = studentOf(S, sid);
    if (!rr || !s || !studentsInRoom(S, rr).some(x => x.id === sid)) return false;
    ui.selStudent = sid; openStudentModal(rid, sid); return false;
  },
  sort(id) { if (ui.sortK === id) ui.sortDir = -(ui.sortDir || 1); else { ui.sortK = id; ui.sortDir = 1; } ui.page = 1; updateTable(); return false; },
  page(id) { ui.page += id === 'next' ? 1 : -1; updateTable(); return false; },
  goatt(id) { if (!canViewRoom(id)) return false; ui.room = id; tab = 'attendance'; ui.page = 1; ui.q = ''; msg = ''; return; },
  gomap(id) { if (!canViewRoom(id)) return false; ui.room = id; tab = 'map'; ui.pick = null; ui.swapMode = false; msg = ''; return; },

  /* --- درخواست و مورد --- */
  submitReport() {
    if (!isProctor()) return;
    const roomId = valOf('rqRoom'), type = valOf('rqType'), title = valOf('rqTitle').slice(0, 200), desc = valOf('rqDesc').slice(0, 1000);
    if (!title) return setMsg('موضوع را وارد کنید.', true);
    if (roomId && !canViewRoom(roomId)) return setMsg('اتاق انتخاب‌شده در دسترس شما نیست.', true);
    const item = { id: uid(), at: new Date().toISOString(), roomId, userId: user.id, userName: user.name, title, desc, status: 'open' };
    if (type === 'incident') { S.incidents.unshift(item); log('incident', 'گزارش مورد: ' + title, { roomId, next: title }); setMsg('گزارش مورد ثبت شد و برای معاون ارسال گردید.'); }
    else { S.requests.unshift(item); log('request', 'ثبت درخواست: ' + title, { roomId, next: title }); setMsg('درخواست ثبت شد و برای معاون ارسال گردید.'); }
  },
  setReq(id) {
    if (!(isAdmin() || isDeputy())) return;
    const [kind, rid, st] = id.split('|'), arr = kind === 'inc' ? S.incidents : S.requests, it = arr.find(x => x.id === rid); if (!it) return;
    const prev = it.status; it.status = st;
    log(kind === 'inc' ? 'incident' : 'request', `تغییر وضعیت ${kind === 'inc' ? 'مورد' : 'درخواست'} «${it.title}»: ${st === 'closed' ? 'بسته' : 'باز'}`, { prev, next: st, roomId: it.roomId });
    setMsg('وضعیت به‌روزرسانی شد.');
  },

  /* --- کاربران --- */
  addUser() {
    if (!isAdmin()) return;
    const name = valOf('uName'), username = valOf('uUser'), pass = valOf('uPass'), role = valOf('uRole');
    if (!name || !username || pass.length < 3) return setMsg('نام، نام کاربری و رمز عبور (حداقل ۳ نویسه) را وارد کنید.', true);
    if (S.users.some(u => u.username.toLowerCase() === username.toLowerCase())) return setMsg('این نام کاربری قبلاً ثبت شده است.', true);
    if (!ROLE_L[role]) return;
    const u = { id: 'u-' + uid(), username, pw: hashPw(pass), name, role, rooms: [] };
    S.users.push(u); log('user_add', `افزودن کاربر «${username}» با نقش ${ROLE_L[role]}`, { next: name });
    setMsg('کاربر اضافه شد.');
  },
  delUser(id) {
    if (!isAdmin()) return; const u = S.users.find(x => x.id === id); if (!u) return;
    if (u.id === user.id) return setMsg('نمی‌توانید حساب خودتان را حذف کنید.', true);
    if (u.role === 'admin' && S.users.filter(x => x.role === 'admin').length <= 1) return setMsg('حداقل یک مدیر باید باقی بماند.', true);
    ask(`کاربر «${u.name}» (${u.username}) حذف شود؟`, () => {
      S.users = S.users.filter(x => x.id !== id);
      log('user_delete', `حذف کاربر «${u.username}»`, { prev: u.name + ' | ' + ROLE_L[u.role], next: 'حذف‌شده' });
      setMsg('کاربر حذف شد.'); render();
    }, { title: 'حذف کاربر', ok: 'حذف' }); return false;
  },
  resetPw(id) {
    if (!isAdmin()) return; const u = S.users.find(x => x.id === id); if (!u) return;
    askInput(`تغییر رمز عبور — ${u.name}`, 'رمز جدید (حداقل ۳ نویسه):', val => {
      if (!val || val.length < 3) { setMsg('رمز باید حداقل ۳ نویسه باشد.', true); render(); return; }
      u.pw = hashPw(val); log('user_edit', `تغییر رمز کاربر «${u.username}»`); setMsg('رمز عبور تغییر کرد.'); render();
    }); return false;
  },

  /* --- حساب کاربری --- */
  saveProfile() {
    const name = valOf('pfName'); if (!name) return setMsg('نام را وارد کنید.', true);
    const prev = user.name; user.name = name; log('user_edit', `تغییر نام نمایشی: ${prev} ← ${name}`, { prev, next: name }); setMsg('نام ذخیره شد.');
  },
  changePw() {
    const cur = valOf('pwCur'), nw = valOf('pwNew'), nw2 = valOf('pwNew2');
    if (user.pw !== hashPw(cur)) return setMsg('رمز فعلی درست نیست.', true);
    if (nw.length < 4) return setMsg('رمز جدید باید حداقل ۴ نویسه باشد.', true);
    if (nw !== nw2) return setMsg('تکرار رمز جدید مطابقت ندارد.', true);
    user.pw = hashPw(nw); log('user_edit', `تغییر رمز توسط «${user.username}»`); setMsg('رمز عبور تغییر کرد.');
  },
  backup() {
    if (!isAdmin()) return;
    const b = buildBackup();
    download('exam-backup.json', new Blob([JSON.stringify(b, null, 1)], { type: 'application/json' }));
    log('settings', 'دریافت نسخهٔ پشتیبان کامل', { next: 'دانلود فایل JSON' });
    setMsg('نسخهٔ پشتیبان کامل دانلود شد: دانش‌آموزان، اتاق‌ها و صندلی‌ها، تنظیمات آزمون، تخصیص‌ها، حضور و غیاب، کاربران، رویدادها و آزمون‌های بایگانی‌شده.');
  },
  newExam() {
    if (!isAdmin()) return;
    ask('آزمون فعلی بایگانی می‌شود و آزمون جدید شروع می‌شود. حضور و غیاب، تخصیص اتاق‌ها و چیدمان فعلی برای آزمون جدید خالی می‌شوند؛ دانش‌آموزان و اتاق‌ها باقی می‌مانند. حضور و غیاب و گزارش رویدادهای آزمون قبلی در تاریخچه حفظ می‌شود. ادامه می‌دهید؟', () => {
      const oldTitle = S.exam || 'آزمون';
      archiveCurrentExam();
      S.examId = 'ex-' + uid();
      S.exam = ''; S.date = ''; S.att = {}; S.assign = {}; S.result = null; S.approved = null; S.locked = null; S.pend = null;
      S.incidents = []; S.requests = []; S.skip = {}; S.mode = 'normal';
      ui.room = null; ui.pick = null; ui.swapMode = false; ui.selStudent = null; ui.page = 1;
      log('exam_new', `شروع آزمون جدید؛ آزمون «${oldTitle}» بایگانی شد`, { prev: oldTitle, next: 'آزمون جدید' });
      setMsg('آزمون جدید شروع شد. حضور و غیاب و رویدادهای آزمون قبلی در «آزمون‌های بایگانی‌شده» در تنظیمات حفظ شدند.');
      render();
    }, { title: 'پایان آزمون فعلی و شروع آزمون جدید', ok: 'بایگانی و شروع جدید' });
    return false;
  },
  demo() {
    if (!isAdmin()) return;
    ask('داده‌های فعلی دانش‌آموزان، اتاق‌ها، چیدمان، حضور و غیاب و درخواست‌ها با دادهٔ نمونه جایگزین می‌شوند. ادامه می‌دهید؟', () => { runDemo(); render(); }, { title: 'بارگذاری دادهٔ نمونه', ok: 'جایگزین کن' }); return false;
  },
  print(id) { doExport(id, 'print'); },
  html(id) { doExport(id, 'html'); },
  excel(id) { doExport(id, 'excel'); },
  pdf(id) { const rooms = reportRooms(id); if (!rooms) return false; if (!window.jspdf) { setMsg('کتابخانهٔ PDF بارگذاری نشد؛ اتصال اینترنت را بررسی کنید.', true); return true; } doPdf(id, rooms); return false; },
  pdftext(id) { const rooms = reportRooms(id); if (!rooms) return false; if (!window.jspdf) { setMsg('کتابخانهٔ PDF بارگذاری نشد؛ اتصال اینترنت را بررسی کنید.', true); return true; } doVectorPdf(id, rooms); return false; }
};

/* ---------- بازیابی نسخهٔ پشتیبان ---------- */
function applyRestoreState(state) {
  const keepId = user && user.id;
  S = normalizeState(state);
  const kept = keepId ? S.users.find(x => x.id === keepId) : null;
  if (kept) {
    user = kept;
    try { sessionStorage.setItem('seats_uid', kept.id); } catch (e) { }
    if (!(NAV[kept.role] || []).some(n => n[0] === tab)) tab = (NAV[kept.role] || [['overview']])[0][0];
  } else {
    user = null;
    try { sessionStorage.removeItem('seats_uid'); } catch (e) { }
    tab = null;
  }
  ui.room = null; ui.cur = null; ui.pick = null; ui.swapMode = false; ui.selStudent = null; ui.page = 1; ui.spage = 1; ui.auditType = '';
  log('backup_restore', 'بازیابی کامل داده‌ها از نسخهٔ پشتیبان', { prev: 'داده‌های فعلی', next: 'نسخهٔ پشتیبان' });
  const ok = save();
  setMsg(ok ? 'داده‌ها از نسخهٔ پشتیبان بازیابی شد.' : 'داده‌ها بازیابی شد اما ذخیره‌سازی در حافظهٔ مرورگر ناموفق بود.', !ok);
  render();
}
function prepareRestore(text) {
  if (!isAdmin()) return false;
  const z = validateBackup(text);
  if (!z.ok) { setMsg('نسخهٔ پشتیبان معتبر نیست: ' + z.error, true); render(); return false; }
  const s = z.summary, cur = summarizeState(S);
  const info = o => `آزمون «${o.exam || '—'}»؛ دانش‌آموز ${o.students}، اتاق ${o.rooms}، صندلی ${o.seats}، تخصیص ${o.allocated}، حضور ثبت‌شده ${o.attendance}، کاربر ${o.users}، رویداد ${o.audit}، آزمون بایگانی‌شده ${o.history}`;
  ask(`هشدار: بازیابی، همهٔ داده‌های فعلی این مرورگر را حذف و با محتوای نسخهٔ پشتیبان جایگزین می‌کند. این کار قابل بازگشت نیست. داده‌های فعلی: ${info(cur)}. داده‌های پشتیبان: ${info(s)}.${z.legacy ? ' این فایل قالب قدیمی دارد و در صورت تأیید با فیلدهای جدید تکمیل می‌شود.' : ''}`, () => applyRestoreState(z.state), { title: 'بازیابی پشتیبان — عملیات خطرناک', ok: 'جایگزینی کامل داده‌ها' });
  return false;
}
async function handleRestoreFile(file) {
  if (!file || !isAdmin()) return;
  try {
    const text = await file.text();
    if (!prepareRestore(text) && !$('modalRoot')?.innerHTML) render();
  } catch (e) { setMsg('خواندن فایل پشتیبان ناموفق بود: ' + (e.message || e), true); render(); }
}

/* ---------- رویدادها ---------- */
document.addEventListener('submit', e => { if (e.target && e.target.id === 'loginForm') { e.preventDefault(); A.login(); } });
document.addEventListener('keydown', e => { if (e.key === 'Escape') { const m = $('modalRoot'); if (m && m.innerHTML) closeModal(); } });
document.onclick = e => {
  if (e.target.closest('input,select,textarea,label,summary')) return;
  const b = e.target.closest('[data-a]'); if (!b) return;
  const a = b.dataset.a, id = b.dataset.id || '';
  if (a === 'modalOk') return A.modalOk();
  if (a === 'modalCancel') return A.modalCancel();
  if (a === 'modalClose') return A.modalClose();
  if (!user) return;
  if (a === 'logout') return A.logout();
  const fn = A[a]; if (typeof fn !== 'function') return;
  const res = fn(id);
  if (res !== false) render();
};
document.oninput = e => {
  if (!user) return;
  const t = e.target, c = t.dataset ? t.dataset.c : '';
  if (t.id === 'rc') {
    const n = Math.min(30, Math.max(0, +fa(t.value) || 0)), old = [...document.querySelectorAll('.nc')].map(i => i.value), caps = $('caps');
    if (caps) caps.innerHTML = capInputs(n, old); return;
  }
  if (c === 'tq') { ui.q = t.value; ui.page = 1; updateTable(); return; }
  if (c === 'sq') { ui.sq = t.value; ui.spage = 1; updateStudents(); return; }
};
document.onchange = e => {
  const t = e.target, c = t.dataset ? t.dataset.c : '', id = t.dataset ? (t.dataset.id || '') : '';
  if (c === 'import') { const f = t.files && t.files[0]; t.value = ''; handleImport(f); return; }
  if (c === 'restore') { const f = t.files && t.files[0]; t.value = ''; handleRestoreFile(f); return; }
  if (!c || !user) return;
  const v = t.type === 'checkbox' ? t.checked : t.value;
  if (c === 'room') { if (!canViewRoom(v)) return; ui.room = v; ui.page = 1; ui.q = ''; ui.pick = null; ui.swapMode = false; render(); return; }
  if (c === 'exam') { if (!isAdmin()) return; S.exam = v; render(); return; }
  if (c === 'date') { if (!isAdmin()) return; S.date = v; render(); return; }
  if (c === 'mode') { if (!isAdmin() && !isDeputy()) return; if (S.locked) { setMsg('چیدمان قفل است.', true); render(); return; } S.mode = v; render(); return; }
  if (c === 'flevel' || c === 'ffield' || c === 'fatt') { ui[c] = v; ui.page = 1; updateTable(); return; }
  if (c === 'psize') { ui.pageSize = +v || 25; ui.page = 1; updateTable(); return; }
  if (c === 'colvis') { ui.cols[id] = v; S.settings.cols = { ...ui.cols }; updateTable(); return; }
  if (c === 'attnote') { const [rid, sid] = id.split('|'); setNote(rid, sid, v); return; }
  if (c === 'audittype') { if (!(isAdmin() || isDeputy())) return; ui.auditType = v; render(); return; }
  if (c === 'setting') { if (!isAdmin()) return; S.settings[id] = !!v; log('settings', `تغییر مجوز ${id === 'allowDeputySeating' ? 'معاون' : 'مراقب'}: ${v ? 'فعال' : 'غیرفعال'}`, { next: v ? 'فعال' : 'غیرفعال' }); render(); return; }
  if (c === 'urole') {
    if (!isAdmin()) return; const u = S.users.find(x => x.id === id); if (!u || !ROLE_L[v]) return;
    if (u.role === 'admin' && v !== 'admin' && S.users.filter(x => x.role === 'admin').length <= 1) { setMsg('حداقل یک مدیر باید باقی بماند.', true); render(); return; }
    const prev = u.role; u.role = v; if (v !== 'proctor') u.rooms = [];
    log('user_edit', `تغییر نقش «${u.username}»: ${ROLE_L[prev]} ← ${ROLE_L[v]}`, { prev: ROLE_L[prev], next: ROLE_L[v] }); setMsg('نقش کاربر تغییر کرد.'); render(); return;
  }
  if (c === 'urooms') {
    if (!isAdmin()) return; const [uid0, rid] = id.split('|'), u = S.users.find(x => x.id === uid0), r = roomOf(S, rid); if (!u || !r) return;
    u.rooms = u.rooms || [];
    if (v) { if (!u.rooms.includes(rid)) u.rooms.push(rid); } else u.rooms = u.rooms.filter(x => x !== rid);
    log('user_edit', `تخصیص اتاق «${r.name}» به «${u.username}»: ${v ? 'افزوده شد' : 'حذف شد'}`, { roomId: rid, next: v ? 'تخصیص' : 'عدم تخصیص' }); setMsg('تخصیص اتاق به‌روزرسانی شد.'); render(); return;
  }
  if (c === 'cap') {
    if (!isAdmin()) return;
    if (S.locked) { setMsg('چیدمان نهایی قفل است؛ تغییر ظرفیت ممکن نیست.', true); render(); return; }
    const [rid, x] = id.split('|'), r = roomOf(S, rid), n = +fa(v);
    if (!r || !(Number.isInteger(n) && n >= 0 && n <= 100)) { render(); return; }
    if (n === r.caps[+x]) return;
    afterArrangementChange(() => {
      const prev = r.caps[+x]; r.caps[+x] = n; r.rows = Math.max(1, ...r.caps);
      Object.keys(r.off).forEach(k => { const [yy, xx] = k.split(',').map(Number); if (xx === +x && yy >= n) delete r.off[k]; });
      Object.keys(r.left).forEach(k => { const [yy, xx] = k.split(',').map(Number); if (xx === +x && yy >= n) delete r.left[k]; });
      invalidateArrangement();
      log('room_config', `تغییر ظرفیت ستون ${+x + 1} اتاق «${r.name}»: ${prev} ← ${n}`, { prev: String(prev), next: String(n), roomId: rid });
      setMsg('ظرفیت تغییر کرد؛ چیدمان باید دوباره تولید شود.');
    });
    return;
  }
  if (c === 'use') {
    if (!isAdmin()) return;
    if (S.locked) { setMsg('چیدمان نهایی قفل است.', true); render(); return; }
    const r = roomOf(S, id); if (!r) return;
    afterArrangementChange(() => { r.use = !!v; invalidateArrangement(); log('room_config', `اتاق «${r.name}» ${v ? 'فعال' : 'غیرفعال'} شد`, { roomId: id, prev: v ? 'غیرفعال' : 'فعال', next: v ? 'فعال' : 'غیرفعال' }); setMsg('وضعیت اتاق در توزیع تغییر کرد؛ چیدمان باید دوباره تولید شود.'); });
    return;
  }
  if (c === 'as') {
    if (!isAdmin()) return;
    if (S.locked) { setMsg('چیدمان نهایی قفل است.', true); render(); return; }
    const s = studentOf(S, id), r = v ? roomOf(S, v) : null; if (!s) return;
    if ((r ? r.id : '') === (S.assign[id] || '')) return;
    if (r) { if (!r.use) { setMsg('این اتاق برای آزمون فعال نیست.', true); render(); return; } if (studentsInRoom(S, r).length >= capacityOf(r)) { setMsg('ظرفیت اتاق انتخاب‌شده پر است.', true); render(); return; } }
    const prev = roomOf(S, S.assign[id])?.name || '—';
    if (r) S.assign[id] = r.id; else delete S.assign[id];
    invalidateArrangement();
    log('assign', `تخصیص دانش‌آموز ${s.no} به اتاق «${r ? r.name : '—'}»`, { prev, next: r ? r.name : '—', roomId: v, studentId: id });
    setMsg('تخصیص دانش‌آموز تغییر کرد؛ چیدمان باید دوباره تولید شود.'); render(); return;
  }
};

render();
