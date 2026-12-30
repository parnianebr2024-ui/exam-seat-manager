/* state.js — وضعیت، نقش‌ها، مجوزها، دسترسی به داده و توابع کمکی مشترک */
const STORE = 'seats2';
const ROLE_L = { admin: 'مدیر مدرسه', deputy: 'معاون مدرسه', proctor: 'مراقب آزمون' };
const ATT_L = { present: 'حاضر', absent: 'غایب', late: 'تأخیرکرده' };
const MODE = { col: 'ستونی', normal: 'عادی', chess: 'شطرنجی', order: 'مرتب' };
const COL = ['#cfe3ff', '#ffd9cc', '#d8f0c8', '#eadcff', '#fff0b8', '#ffd3e6'];
const ATT_COLOR = { present: '#1b7f3b', absent: '#b3261e', late: '#b26a00' };
const CH = [[3, 22, 12, 50, 6], [85, 22, 12, 50, 6], [13, 5, 74, 76, 16], [9, 83, 82, 14, 7]];
const NAV = {
  admin: [['overview', 'داشبورد'], ['rooms', 'اتاق‌های آزمون'], ['students', 'مدیریت دانش‌آموزان'], ['allocation', 'تخصیص به اتاق'], ['map', 'چیدمان صندلی'], ['attendance', 'حضور و غیاب'], ['reports', 'گزارش‌ها و خروجی'], ['users', 'کاربران و نقش‌ها'], ['audit', 'گزارش رویدادها'], ['settings', 'تنظیمات']],
  deputy: [['overview', 'داشبورد نظارت'], ['rooms', 'اتاق‌ها و حضور'], ['map', 'نقشه صندلی'], ['attendance', 'حضور و غیاب'], ['requests', 'درخواست‌ها و موارد'], ['reports', 'گزارش‌ها و خروجی'], ['audit', 'گزارش رویدادها'], ['settings', 'تنظیمات']],
  proctor: [['overview', 'اتاق من'], ['map', 'نقشه و فهرست صندلی'], ['attendance', 'حضور و غیاب'], ['reports', 'چاپ و خروجی'], ['request', 'گزارش مورد / درخواست'], ['settings', 'تنظیمات']]
};
const AUDIT_L = {
  attendance: 'تغییر حضور', seat_move: 'جابه‌جایی صندلی', seat_cleared: 'خالی‌کردن صندلی', arrangement_generated: 'تولید چیدمان',
  arrangement_approved: 'تأیید چیدمان', arrangement_locked: 'قفل چیدمان', arrangement_unlocked: 'بازکردن قفل', room_config: 'تغییر اتاق',
  room_add: 'افزودن اتاق', room_delete: 'حذف اتاق', student_import: 'ورود دانش‌آموز', student_edit: 'ویرایش دانش‌آموز', student_delete: 'حذف دانش‌آموز',
  range_add: 'افزودن بازه', range_delete: 'حذف بازه', assign: 'تخصیص اتاق', lhn: 'تغییر چپ‌دست', user_add: 'افزودن کاربر', user_edit: 'ویرایش کاربر',
  user_delete: 'حذف کاربر', settings: 'تنظیمات', incident: 'گزارش مورد', request: 'درخواست', exam_new: 'شروع آزمون جدید', backup_restore: 'بازیابی پشتیبان'
};
const BACKUP_FORMAT = 'exam-manager-backup';
const BACKUP_VERSION = 2;

const $ = id => document.getElementById(id);
const chair = (attr = '') => `<svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true" ${attr}>${CH.map(([x, y, w, h, r]) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`).join('')}</svg>`;

function hashPw(s) {
  let h = 5381;
  for (const ch of String(s)) h = ((h << 5) + h + ch.codePointAt(0)) >>> 0;
  return 'h' + h.toString(16);
}
function defaultUsers() {
  return [
    { id: 'u-admin', username: 'admin', pw: hashPw('admin'), name: 'مدیر مدرسه', role: 'admin', rooms: [] },
    { id: 'u-deputy', username: 'deputy', pw: hashPw('deputy'), name: 'معاون مدرسه', role: 'deputy', rooms: [] },
    { id: 'u-proctor1', username: 'proctor1', pw: hashPw('proctor1'), name: 'مراقب یک', role: 'proctor', rooms: [] },
    { id: 'u-proctor2', username: 'proctor2', pw: hashPw('proctor2'), name: 'مراقب دو', role: 'proctor', rooms: [] }
  ];
}
function defaultState() {
  return {
    examId: 'ex-' + uid(), exam: 'آزمون', date: '', students: [], ranges: [], lhn: [], rooms: [], assign: {}, result: null, mode: 'normal',
    skip: {}, pend: null, att: {}, audit: [], incidents: [], requests: [], approved: null, locked: null, examHistory: [],
    users: defaultUsers(), settings: { allowDeputySeating: false, allowProctorSeating: false, cols: null }
  };
}
/* Normalizes old or partial state (old localStorage data and backups) without losing data. */
function normalizeState(raw) {
  const X = Object.assign(defaultState(), raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {});
  if (typeof X.examId !== 'string' || !X.examId.trim()) X.examId = 'ex-' + uid();
  if (typeof X.exam !== 'string') X.exam = 'آزمون';
  if (typeof X.date !== 'string') X.date = '';
  if (!Array.isArray(X.users)) X.users = [];
  X.users = X.users.filter(u => u && typeof u.username === 'string' && u.pw && ROLE_L[u.role]);
  if (!X.users.length) X.users = defaultUsers();
  if (!Array.isArray(X.rooms)) X.rooms = [];
  if (!Array.isArray(X.students)) X.students = [];
  if (!Array.isArray(X.ranges)) X.ranges = [];
  if (!Array.isArray(X.lhn)) X.lhn = [];
  if (!X.settings || typeof X.settings !== 'object' || Array.isArray(X.settings)) X.settings = { allowDeputySeating: false, allowProctorSeating: false, cols: null };
  if (!X.att || typeof X.att !== 'object' || Array.isArray(X.att)) X.att = {};
  if (!Array.isArray(X.audit)) X.audit = [];
  if (!Array.isArray(X.incidents)) X.incidents = [];
  if (!Array.isArray(X.requests)) X.requests = [];
  if (!X.skip || typeof X.skip !== 'object' || Array.isArray(X.skip)) X.skip = {};
  if (!X.assign || typeof X.assign !== 'object' || Array.isArray(X.assign)) X.assign = {};
  if (X.result != null && (typeof X.result !== 'object' || Array.isArray(X.result) || !X.result.maps || typeof X.result.maps !== 'object' || Array.isArray(X.result.maps))) X.result = null;
  if (!Array.isArray(X.examHistory)) X.examHistory = [];
  X.examHistory = X.examHistory.filter(h => h && typeof h === 'object' && !Array.isArray(h)).map(h => Object.assign({}, h, {
    att: h.att && typeof h.att === 'object' && !Array.isArray(h.att) ? h.att : {},
    audit: Array.isArray(h.audit) ? h.audit : [],
    rooms: Array.isArray(h.rooms) ? h.rooms : [],
    students: Array.isArray(h.students) ? h.students : [],
    incidents: Array.isArray(h.incidents) ? h.incidents : [],
    requests: Array.isArray(h.requests) ? h.requests : []
  }));
  X.rooms.forEach(r => { if (!r.caps || !Array.isArray(r.caps)) r.caps = []; if (!r.off) r.off = {}; if (!r.left) r.left = {}; if (r.start == null) r.start = 1; if (r.rows == null) r.rows = Math.max(1, ...r.caps); });
  X.students.forEach(s => { if (s.lh == null) s.lh = false; if (s.in == null) s.in = true; });
  return X;
}
let S = defaultState();
(function load() {
  try { S = normalizeState(JSON.parse(localStorage.getItem(STORE) || '{}')); }
  catch (e) { S = defaultState(); }
})();

/* ---------- نسخهٔ پشتیبان ---------- */
function summarizeState(st) {
  let attN = 0;
  for (const rid of Object.keys(st.att || {})) { const m = st.att[rid]; if (m && typeof m === 'object') attN += Object.keys(m).length; }
  const seats = (st.rooms || []).reduce((a, r) => a + capacityOf(r), 0);
  const seated = st.result && st.result.maps ? Object.values(st.result.maps).reduce((a, m) => a + (m ? Object.keys(m).length : 0), 0) : 0;
  return {
    exam: st.exam || '', date: st.date || '', examId: st.examId || '', students: (st.students || []).length, rooms: (st.rooms || []).length, seats,
    seated, allocated: Object.keys(st.assign || {}).length, attendance: attN, users: (st.users || []).length,
    audit: (st.audit || []).length, history: (st.examHistory || []).length
  };
}
function buildBackup() {
  return {
    format: BACKUP_FORMAT, version: BACKUP_VERSION, app: 'سامانه مدیریت آزمون', exportedAt: new Date().toISOString(),
    exportedBy: user ? { id: user.id, name: user.name, role: user.role } : null,
    data: JSON.parse(JSON.stringify(S))
  };
}
function validateBackup(input) {
  let root = input;
  try { if (typeof input === 'string') root = JSON.parse(input); }
  catch (e) { return { ok: false, error: 'فایل پشتیبان JSON معتبر نیست.' }; }
  if (!root || typeof root !== 'object' || Array.isArray(root)) return { ok: false, error: 'ساختار فایل پشتیبان معتبر نیست.' };
  const wrapped = root.format === BACKUP_FORMAT, bad = m => ({ ok: false, error: m });
  if (root.format && !wrapped) return bad('قالب فایل پشتیبان پشتیبانی نمی‌شود.');
  const raw = wrapped ? root.data : root;
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return bad('بخش داده در فایل پشتیبان معتبر نیست.');
  if (!Array.isArray(raw.students)) return bad('بخش دانش‌آموزان در فایل پشتیبان معتبر نیست.');
  if (!Array.isArray(raw.rooms)) return bad('بخش اتاق‌ها در فایل پشتیبان معتبر نیست.');
  if (!raw.rooms.every(r => r && typeof r === 'object' && typeof r.id === 'string' && typeof r.name === 'string' && Array.isArray(r.caps) && r.caps.every(n => Number.isInteger(n) && n >= 0 && n <= 100))) return bad('اطلاعات اتاق‌ها یا صندلی‌ها معتبر نیست.');
  if (!raw.students.every(s => s && typeof s === 'object' && typeof s.id === 'string' && s.no != null && s.no !== '' && Number.isFinite(+s.g))) return bad('اطلاعات دانش‌آموزان معتبر نیست.');
  if (!raw.assign || typeof raw.assign !== 'object' || Array.isArray(raw.assign)) return bad('بخش تخصیص اتاق‌ها معتبر نیست.');
  if (!raw.att || typeof raw.att !== 'object' || Array.isArray(raw.att)) return bad('بخش حضور و غیاب معتبر نیست.');
  for (const rid of Object.keys(raw.att)) {
    const m = raw.att[rid];
    if (!m || typeof m !== 'object' || Array.isArray(m)) return bad('ساختار حضور و غیاب معتبر نیست.');
    for (const sid of Object.keys(m)) { const rec = m[sid]; if (!rec || typeof rec !== 'object' || !ATT_L[rec.st]) return bad('وضعیت حضور نامعتبر در فایل پشتیبان وجود دارد.'); }
  }
  if (!raw.settings || typeof raw.settings !== 'object' || Array.isArray(raw.settings)) return bad('بخش تنظیمات آزمون معتبر نیست.');
  if (!Array.isArray(raw.users) || !raw.users.length) return bad('بخش کاربران و نقش‌ها در فایل پشتیبان وجود ندارد.');
  if (!raw.users.every(u => u && typeof u === 'object' && typeof u.username === 'string' && u.username && u.pw && ROLE_L[u.role])) return bad('اطلاعات کاربران یا نقش‌ها معتبر نیست.');
  if (!raw.users.some(u => u.role === 'admin')) return bad('فایل پشتیبان حداقل یک مدیر ندارد.');
  if (!Array.isArray(raw.audit)) return bad('بخش گزارش رویدادها (audit) معتبر نیست.');
  if (raw.result != null && (typeof raw.result !== 'object' || Array.isArray(raw.result) || !raw.result.maps || typeof raw.result.maps !== 'object' || Array.isArray(raw.result.maps))) return bad('بخش چیدمان صندلی‌ها معتبر نیست.');
  if (raw.examHistory != null && !Array.isArray(raw.examHistory)) return bad('بخش تاریخچهٔ آزمون‌ها معتبر نیست.');
  if (raw.examId != null && typeof raw.examId !== 'string') return bad('شناسهٔ آزمون معتبر نیست.');
  if (raw.lhn != null && !Array.isArray(raw.lhn)) return bad('فهرست چپ‌دست‌ها معتبر نیست.');
  if (raw.ranges != null && !Array.isArray(raw.ranges)) return bad('بازه‌های شماره معتبر نیست.');
  const state = normalizeState(raw);
  if (!state.users.some(u => u.role === 'admin')) return bad('فایل پشتیبان حداقل یک مدیر ندارد.');
  return { ok: true, state, summary: summarizeState(state), legacy: !wrapped };
}
let storeWarn = false;
function save() {
  try { localStorage.setItem(STORE, JSON.stringify(S)); storeWarn = false; return true; }
  catch (e) { storeWarn = true; return false; }
}
window.addEventListener('beforeunload', () => { save(); });

let user = null;
try { const uid0 = sessionStorage.getItem('seats_uid'); if (uid0) user = S.users.find(u => u.id === uid0) || null; } catch (e) { }

const ui = {
  cur: null, room: null, view: 'map', q: '', fLevel: '', fField: '', fAtt: '', sortK: 'seat', sortDir: 1, page: 1, pageSize: 25,
  cols: { row: true, seat: true, name: true, no: true, level: true, field: true, att: true }, pick: null, swapMode: false, selStudent: null,
  tableRoom: null, tableMode: 'list', sq: '', spage: 1, auditType: '', loginErr: '', loginUser: ''
};
if (S.settings.cols) ui.cols = Object.assign(ui.cols, S.settings.cols);

let tab = null, msg = '', msgErr = false;
if (user) tab = (NAV[user.role] || [['overview']])[0][0];
const setMsg = (t, err) => { msg = t; msgErr = !!err; };

/* ---------- نقش و مجوز ---------- */
const isAdmin = () => !!user && user.role === 'admin';
const isDeputy = () => !!user && user.role === 'deputy';
const isProctor = () => !!user && user.role === 'proctor';
function accessibleRooms() { if (isAdmin() || isDeputy()) return S.rooms; return S.rooms.filter(r => (user.rooms || []).includes(r.id)); }
function myRooms() { return isProctor() ? accessibleRooms() : S.rooms; }
function canViewRoom(rid) { if (isAdmin() || isDeputy()) return true; return !!user && (user.rooms || []).includes(rid); }
function canRecordAttendance(rid) { return !!user && canViewRoom(rid); }
function canModifySeating() {
  if (!user || S.locked) return false;
  if (isAdmin()) return true;
  if (isDeputy()) return !!S.settings.allowDeputySeating;
  if (isProctor()) return !!S.settings.allowProctorSeating;
  return false;
}
function curRoom() {
  const rooms = accessibleRooms();
  if (!rooms.length) return null;
  let r = rooms.find(x => x.id === ui.room);
  if (!r) r = rooms.find(x => S.result?.maps?.[x.id]) || rooms[0];
  ui.room = r.id; return r;
}

/* ---------- داده و نمایش ---------- */
const nameOf = s => { const n = String(s?.name ?? '').trim(); return n && n !== String(s.no) ? n : '—'; };
const dispName = s => nameOf(s) === '—' ? `شماره ${s.no}` : nameOf(s);
function proctorForRoom(r) {
  const ps = S.users.filter(u => u.role === 'proctor' && (u.rooms || []).includes(r.id)).map(u => u.name);
  return ps.length ? ps.join('، ') : '—';
}
const attRec = (rid, sid) => (S.att?.[rid]?.[sid]) || null;
const attSt = (rid, sid) => attRec(rid, sid)?.st || '';
function roomAttStats(r) {
  const list = studentsInRoom(S, r); let p = 0, a = 0, l = 0;
  for (const s of list) { const st = attSt(r.id, s.id); if (st === 'present') p++; else if (st === 'absent') a++; else if (st === 'late') l++; }
  return { total: list.length, p, a, l, u: list.length - p - a - l };
}
function occSeats(r) { const m = S.result?.maps?.[r.id] || {}; return Object.keys(m).filter(k => studentOf(S, m[k])).length; }
function globalStats() {
  const rooms = S.rooms, cap = rooms.reduce((a, r) => a + capacityOf(r), 0), el = eligible(S);
  const assigned = el.filter(s => S.assign[s.id] && roomOf(S, S.assign[s.id]));
  let occupied = 0, p = 0, a = 0, l = 0, unrec = 0, arranged = 0;
  for (const r of rooms) {
    const o = occSeats(r), st = roomAttStats(r);
    occupied += o; p += st.p; a += st.a; l += st.l; unrec += st.u; if (S.result?.maps?.[r.id]) arranged++;
  }
  const incomplete = rooms.filter(r => { const st = roomAttStats(r); return st.total > 0 && st.u > 0; });
  return { rooms: rooms.length, cap, eligible: el.length, assigned: assigned.length, occupied, empty: cap - occupied, present: p, absent: a, late: l, unrec, incomplete, arranged };
}
function attStatusText(st) { if (!st.total) return 'بدون دانش‌آموز'; if (st.u === 0) return 'کامل'; if (st.p + st.a + st.l === 0) return 'ثبت نشده'; return 'ناقص'; }
function attBadge(st) { const c = st.total === 0 ? 'neutral' : st.u === 0 ? 'ok' : 'warn'; return `<span class="pill ${c}">حضور: ${attStatusText(st)}</span>`; }
function attSummaryText(st) { return `حاضر ${st.p} | غایب ${st.a} | تأخیر ${st.l} | ثبت‌نشده ${st.u} | کل ${st.total}`; }
function attBar(st) {
  if (!st.total) return '';
  const pc = v => Math.round(v / st.total * 100) + '%';
  return `<div class="bar" title="${attSummaryText(st)}"><i class="bp" style="width:${pc(st.p)}"></i><i class="ba" style="width:${pc(st.a)}"></i><i class="bl" style="width:${pc(st.l)}"></i><i class="bu" style="width:${pc(st.u)}"></i></div>`;
}
function attTone(st) { if (!st.total) return 'neutral'; if (st.p + st.a + st.l === 0) return 'bad'; if (st.u === 0) return 'ok'; return 'warn'; }
function arrBadge() {
  if (S.locked) return '<span class="pill warn">چیدمان قفل شده</span>';
  if (S.approved) return '<span class="pill ok">چیدمان تأیید شده</span>';
  if (S.result) return '<span class="pill neutral">چیدمان تولید شده</span>';
  return '<span class="pill neutral">بدون چیدمان</span>';
}

/* ---------- گزارش رویداد ---------- */
function log(type, desc, extra) {
  if (!Array.isArray(S.audit)) S.audit = [];
  const e = Object.assign({ id: uid(), at: new Date().toISOString(), examId: S.examId || '', userId: user?.id || '', userName: user?.name || 'سیستم', role: user?.role || '', type, desc, prev: '', next: '', roomId: '', studentId: '' }, extra || {});
  S.audit.unshift(e);
  if (S.audit.length > 1000) S.audit.length = 1000;
}

/* ---------- حضور و غیاب ---------- */
function applyAtt(rid, sid, st, note) {
  if (!canRecordAttendance(rid)) return;
  if (st && !ATT_L[st]) return;
  const rec = attRec(rid, sid), prev = rec ? rec.st : '';
  if (!st) {
    if (rec) { delete S.att[rid][sid]; log('attendance', 'حذف وضعیت حضور', { prev: ATT_L[prev], next: 'ثبت نشده', roomId: rid, studentId: sid }); }
    return;
  }
  const nrec = { st, by: user.id, byName: user.name, at: new Date().toISOString(), note: note !== undefined ? note : (rec?.note || ''), examId: S.examId };
  if (!S.att[rid]) S.att[rid] = {};
  S.att[rid][sid] = nrec;
  if (!rec || prev !== st) log('attendance', `ثبت حضور: ${ATT_L[st]}`, { prev: prev ? ATT_L[prev] : 'ثبت نشده', next: ATT_L[st], roomId: rid, studentId: sid });
}
function setNote(rid, sid, note) {
  if (!canRecordAttendance(rid)) return;
  const rec = attRec(rid, sid); if (!rec) return;
  const prev = rec.note || ''; if (prev === note) return;
  rec.note = String(note || '').slice(0, 500); rec.by = user.id; rec.byName = user.name; rec.at = new Date().toISOString();
  log('attendance', `ویرایش توضیح حضور (${dispName(studentOf(S, sid))})`, { prev, next: rec.note, roomId: rid, studentId: sid });
  save();
}
function cleanupAtt(sids) {
  if (!sids.length) return;
  for (const rid of Object.keys(S.att)) for (const sid of sids) if (S.att[rid]) delete S.att[rid][sid];
}
/* Archives the current exam (attendance, seating, audit entries and related records) before a new exam starts. */
function archiveCurrentExam() {
  const clone = v => (v == null ? v : JSON.parse(JSON.stringify(v)));
  const snap = {
    id: S.examId, title: S.exam || 'آزمون', date: S.date || '', archivedAt: new Date().toISOString(),
    archivedBy: user ? { id: user.id, name: user.name, role: user.role } : null,
    rooms: clone(S.rooms || []), students: clone(S.students || []), assign: clone(S.assign || {}), result: clone(S.result),
    att: clone(S.att || {}), incidents: clone(S.incidents || []), requests: clone(S.requests || []),
    approved: clone(S.approved), locked: clone(S.locked),
    audit: (S.audit || []).filter(e => !e || !e.examId || e.examId === S.examId).map(e => clone(e))
  };
  if (!Array.isArray(S.examHistory)) S.examHistory = [];
  const i = S.examHistory.findIndex(h => h && h.id === snap.id);
  if (i >= 0) S.examHistory[i] = snap; else S.examHistory.unshift(snap);
  return snap;
}

/* ---------- مودال ---------- */
let modalCb = null, modalOpenFor = null;
function closeModal() { const m = $('modalRoot'); if (m) m.innerHTML = ''; modalCb = null; modalOpenFor = null; }
let modalSeq = 0;
function showModal(title, body, actions, okCb) {
  modalCb = okCb || null;
  const m = $('modalRoot'), hid = 'dlgTitle' + (++modalSeq);
  m.innerHTML = `<div class="modalwrap"><div class="backdrop" data-a="modalClose"></div><div class="dialog" role="dialog" aria-modal="true" aria-labelledby="${hid}" tabindex="-1"><h3 id="${hid}">${esc(title)}</h3><div class="dlgbody">${body}</div><div class="dlgactions">${actions}</div></div></div>`;
  const f = m.querySelector('input,select,textarea') || m.querySelector('.dialog'); if (f) f.focus();
}
function ask(text, cb, opts) {
  opts = opts || {}; modalOpenFor = null;
  showModal(opts.title || 'تأیید عملیات', `<p style="margin:0">${esc(text)}</p>`, `<button class="p" data-a="modalOk">${esc(opts.ok || 'تأیید')}</button><button data-a="modalCancel">انصراف</button>`);
  modalCb = cb || null;
}
function askInput(title, label, cb) {
  modalOpenFor = null;
  showModal(title, `<div class="fld"><label>${esc(label)}</label><input id="modalInput" type="text" autocomplete="off"></div>`, `<button class="p" data-a="modalOk">تأیید</button><button data-a="modalCancel">انصراف</button>`);
  modalCb = cb || null;
}
/* ---------- گزینه‌ها ---------- */
const opt = (a, v) => a.map(([k, l]) => `<option value="${k}" ${k == v ? 'selected' : ''}>${esc(l)}</option>`).join('');
const gopt = v => opt(G.map((l, i) => [i, l]), v);
const capInputs = (n, caps, id) => Array.from({ length: n }, (_, x) => `<label>ستون ${x + 1}<br><input type="text" inputmode="numeric" style="width:78px" ${id ? `data-c="cap" data-id="${id}|${x}"` : 'class="nc"'} value="${caps[x] ?? 5}"></label>`).join('');
const valOf = id => (($(id)?.value) || '').trim();
