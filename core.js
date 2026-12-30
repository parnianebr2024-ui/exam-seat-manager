/* core.js — منطق خالص سامانه چیدمان صندلی (بدون وابستگی به DOM)
   در مرورگر به صورت اسکریپت معمولی و در تست‌ها با require بارگذاری می‌شود. */
const G = ['ریاضی دهم', 'ریاضی یازدهم', 'ریاضی دوازدهم', 'تجربی دهم', 'تجربی یازدهم', 'تجربی دوازدهم'];
const FIELD_L = ['ریاضی', 'تجربی'], LEVEL_L = ['دهم', 'یازدهم', 'دوازدهم'];
const F = g => g < 3 ? 0 : 1, Y = g => g % 3;
const fieldOf = g => FIELD_L[F(g)] || '';
const levelOf = g => LEVEL_L[Y(g)] || '';
const gradeIndexOf = (level, field) => {
  const y = LEVEL_L.indexOf(String(level || '').trim());
  const f = FIELD_L.indexOf(String(field || '').trim());
  return (y < 0 || f < 0) ? -1 : f * 3 + y;
};
const uid = () => Math.random().toString(36).slice(2, 9);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const fa = s => String(s).replace(/[۰-۹]/g, d => d.charCodeAt(0) - 1776).replace(/[٠-٩]/g, d => d.charCodeAt(0) - 1632);

function rng(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
function shuffle(a, R) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(R() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
const ok = (a, b) => F(a) != F(b) && Y(a) != Y(b);
const isOff = (r, k) => { const [y, x] = k.split(',').map(Number); return y >= r.caps[x] || !!r.off[k]; };
// صندلی‌ها ستون به ستون شماره‌گذاری می‌شوند (حفظ رفتار نسخهٔ قبلی)
const keys = r => {
  const a = [];
  for (let x = 0; x < r.cols; x++) for (let y = 0; y < r.caps[x]; y++) if (!r.off[y + ',' + x]) a.push(y + ',' + x);
  return a;
};
const seatNo = (r, k) => keys(r).indexOf(k) + r.start;
const capacityOf = r => keys(r).length;

function eligible(S) { return S.students.filter(s => s.in); }
function roomOf(S, id) { return S.rooms.find(r => r.id == id); }
function studentOf(S, id) { return S.students.find(s => s.id == id); }
function studentsInRoom(S, r) { return eligible(S).filter(s => S.assign[s.id] == r.id); }

function seatNormal(r, list, R) {
  const ks = shuffle(keys(r), R), L = ks.filter(k => r.left[k]), O = ks.filter(k => !r.left[k]), m = {};
  const st = shuffle(list, R);
  for (const s of [...st.filter(s => s.lh), ...st.filter(s => !s.lh)]) {
    const k = s.lh ? (L.pop() ?? O.pop()) : (O.pop() ?? L.pop());
    m[k] = s.id;
  }
  return { m };
}

// backtracking over seats; each seat gets a group (or stays empty)
function solveGroups(ks, count, empty, R) {
  const at = {}, out = []; let n = 0, limit = false;
  function go(i) {
    if (i == ks.length) return true;
    if (++n > 60000) { limit = true; return false; }
    const [y, x] = ks[i].split(',').map(Number);
    const nb = [at[(y - 1) + ',' + x], at[y + ',' + (x - 1)]].filter(v => v >= 0);
    const c = count.map((v, g) => [g, v]).filter(([g, v]) => v && nb.every(h => ok(g, h))).map(([g, v]) => [g, R() ** (1 / v)]);
    if (empty) c.push([-1, R() ** (1 / empty)]);
    c.sort((a, b) => b[1] - a[1]);
    for (const [g] of c) {
      g < 0 ? empty-- : count[g]--; at[ks[i]] = g; out[i] = g;
      if (go(i + 1)) return true;
      g < 0 ? empty++ : count[g]++; delete at[ks[i]];
      if (limit) return false;
    }
    return false;
  }
  return { found: go(0), out, limit };
}

function seatChess(r, list, R) {
  const ks = keys(r); let best = null, limit = false;
  for (let t = 0; t < 25; t++) {
    const count = G.map((_, g) => list.filter(s => s.g == g).length);
    const z = solveGroups(ks, count, ks.length - list.length, R);
    if (!z.found) { limit = z.limit; if (!limit) break; continue; }
    const m = {}; let hit = 0;
    G.forEach((_, g) => {
      const seats = shuffle(ks.filter((k, i) => z.out[i] == g), R);
      const L = seats.filter(k => r.left[k]), O = seats.filter(k => !r.left[k]), st = shuffle(list.filter(s => s.g == g), R);
      for (const s of [...st.filter(s => s.lh), ...st.filter(s => !s.lh)]) {
        const k = s.lh ? (L.pop() ?? O.pop()) : (O.pop() ?? L.pop());
        m[k] = s.id; if (s.lh && r.left[k]) hit++;
      }
    });
    if (!best || hit > best.hit) best = { m, hit };
    if (hit == list.filter(s => s.lh).length) break;
  }
  return best || { error: limit ? 'در سقف جست‌وجو چیدمانی پیدا نشد؛ دوباره تلاش کنید.' : 'هیچ چیدمان شطرنجی معتبری وجود ندارد (مشکل ترکیب گروه‌ها یا همسایگی، نه ظرفیت). ترکیب دانش‌آموزان فضا یا چیدمان صندلی را تغییر دهید.' };
}

// numbers in order, column by column
function ordered(r, list) {
  const st = [...list].sort((a, b) => a.no - b.no), ks = keys(r), m = {};
  const L = ks.filter(k => r.left[k]);
  for (const s of st.filter(s => s.lh)) { const k = L.shift(); if (k) m[k] = s.id; }
  const used = new Set(Object.values(m)), free = ks.filter(k => !m[k]);
  st.filter(s => !used.has(s.id)).forEach((s, i) => { if (free[i] != null) m[free[i]] = s.id; });
  return m;
}

// permute only inside each column, only rows not in skip; empty seats stay put
function colShuffle(r, base, R, skip, stuFn) {
  const m = { ...base }; skip = skip || [];
  for (let x = 0; x < r.cols; x++) {
    const ks = Object.keys(base).filter(k => { const [y, c] = k.split(',').map(Number); return c == x && !skip.includes(y); });
    if (ks.length < 2) continue;
    const ids = ks.map(k => base[k]); let out;
    for (let t = 0; t < 20; t++) {
      const q = shuffle(ids, R), L = shuffle(ks.filter(k => r.left[k]), R), O = shuffle(ks.filter(k => !r.left[k]), R); out = {};
      for (const id of [...q.filter(i => stuFn(i).lh), ...q.filter(i => !stuFn(i).lh)]) {
        const k = stuFn(id).lh ? (L.pop() ?? O.pop()) : (O.pop() ?? L.pop()); out[k] = id;
      }
      if (ks.some(k => out[k] != base[k])) break;
    }
    Object.assign(m, out);
  }
  return m;
}

function addRoom(S, name, caps) {
  const r = { id: uid(), name, cols: caps.length, caps, rows: Math.max(1, ...caps), off: {}, left: {}, start: 1, use: true };
  S.rooms.push(r); return r;
}

function addNo(S, n, g, lh) {
  const no = String(n);
  if (S.students.some(s => s.no == no)) return null;
  const s = { id: 'n' + no, name: '', no, g: +g, lh: !!lh, in: true };
  S.students.push(s); return s;
}

// توزیع خودکار تصادفی بین اتاق‌های انتخاب‌شده (رفتار نسخهٔ قبلی حفظ شده است)
function computeDistribution(S) {
  const rs = S.rooms.filter(r => r.use), el = eligible(S), cap = rs.reduce((a, r) => a + capacityOf(r), 0);
  if (el.length > cap) return { error: `ظرفیت فضای انتخاب‌شده کافی نیست. (${el.length} نفر، ${cap} صندلی)` };
  if (!rs.length || !el.length) return { error: 'ابتدا فضا و شماره‌ها را مشخص کنید.' };
  const R = rng(Date.now() || 1), a = {}, n = {}, l = {};
  rs.forEach(r => { n[r.id] = 0; l[r.id] = keys(r).filter(k => r.left[k]).length; });
  const mix = shuffle(el, R).sort((x, y) => (y.lh - x.lh) || x.g - y.g); let i = 0;
  for (const s of mix) {
    let r = s.lh && rs.find(r => l[r.id] > 0 && n[r.id] < keys(r).length);
    if (r) l[r.id]--; else do r = rs[i++ % rs.length]; while (n[r.id] >= keys(r).length);
    a[s.id] = r.id; n[r.id]++;
  }
  const maps = {};
  rs.forEach(r => { maps[r.id] = ordered(r, el.filter(s => a[s.id] == r.id)); });
  return { assign: a, maps };
}

// تولید چیدمان. scope=null یعنی همهٔ اتاق‌های فعال؛ در غیر این صورت فقط اتاق‌های مجاز
function computeGenerate(S, scope) {
  const el = eligible(S), rs = S.rooms.filter(r => r.use && (!scope || scope.includes(r.id)));
  if (!el.length) return { error: 'ابتدا شماره‌ها را وارد کنید.' };
  if (!scope) {
    const loose = el.filter(s => !S.rooms.some(r => r.use && r.id == S.assign[s.id]));
    if (loose.length) return { error: `${loose.length} شماره هنوز فضا ندارد.` };
  }
  if (!rs.length) return { error: 'هیچ اتاق فعالی برای تولید چیدمان وجود ندارد.' };
  let seed;
  try { seed = crypto.getRandomValues(new Uint32Array(1))[0]; } catch (e) { seed = Math.floor(Math.random() * 1e9); }
  const R = rng(seed), maps = {};
  for (const r of rs) {
    const list = studentsInRoom(S, r);
    if (list.length > capacityOf(r)) return { error: `ظرفیت «${r.name}» کافی نیست.` };
    let z;
    if (S.mode == 'col') {
      let b = S.result?.maps?.[r.id]; const ids = b ? Object.values(b) : [];
      if (!b || ids.length != list.length || !list.every(s => ids.includes(s.id))) b = ordered(r, list);
      z = { m: colShuffle(r, b, R, S.skip?.[r.id] || [], id => studentOf(S, id)) };
    } else z = (S.mode == 'chess' ? seatChess : seatNormal)(r, list, R);
    if (z.error) return { error: `چیدمان ${S.mode == 'chess' ? 'شطرنجی ' : ''}معتبر تولید نشد — ${r.name}: ${z.error}` };
    maps[r.id] = z.m;
  }
  return { maps, seed };
}

// اعتبارسنجی کل چیدمان. allowUnseated برای جابه‌جایی دستی (دانش‌آموز بدون صندلی مجاز است)
function validateResult(S, opt) {
  opt = opt || {};
  const allowUnseated = !!opt.allowUnseated, only = opt.roomId || null;
  const e = [], w = [], seen = {};
  if (!S.result) return { e, w };
  for (const [rid, m] of Object.entries(S.result.maps || {})) {
    if (only && rid != only) continue;
    const r = roomOf(S, rid); if (!r) { e.push('فضایی حذف شده است؛ دوباره تولید کنید.'); continue; }
    const ks = keys(r);
    for (const [k, id] of Object.entries(m)) {
      const s = studentOf(S, id), [y, x] = k.split(',').map(Number);
      if (!s || !s.in) { e.push('دانش‌آموز غیرمجاز در ' + r.name); continue; }
      if (!ks.includes(k)) e.push(`${s.name || s.no} روی صندلی غیرفعال است`);
      if (seen[id]) e.push(`${s.name || s.no} دوبار نشسته است`); seen[id] = 1;
      if (S.assign[id] != rid) e.push(`${s.name || s.no} متعلق به فضای دیگری است`);
      if (s.lh && !r.left[k]) w.push(`${s.name || s.no} (چپ‌دست) روی صندلی معمولی است`);
      if (S.result.mode == 'chess') for (const n of [(y + 1) + ',' + x, y + ',' + (x + 1)]) {
        const t = studentOf(S, m[n]); if (t && !ok(s.g, t.g)) e.push(`همسایگی نامعتبر در ${r.name}: ${s.name || s.no} و ${t.name || t.no}`);
      }
    }
  }
  if (!only && !allowUnseated) eligible(S).forEach(s => { if (!seen[s.id]) e.push((s.name || s.no) + ' صندلی ندارد'); });
  return { e, w };
}

// اعتبارسنجی یک اتاق برای خروجی همان اتاق
function validateRoom(S, rid) {
  const r = roomOf(S, rid); if (!r) return { e: ['اتاق پیدا نشد.'], w: [] };
  if (!S.result?.maps?.[rid]) return { e: ['چیدمانی برای این اتاق تولید نشده است.'], w: [] };
  return validateResult(S, { roomId: rid, allowUnseated: true });
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { G, FIELD_L, LEVEL_L, F, Y, fieldOf, levelOf, gradeIndexOf, uid, esc, fa, rng, shuffle, ok, isOff, keys, seatNo, capacityOf, eligible, roomOf, studentOf, studentsInRoom, seatNormal, solveGroups, seatChess, ordered, colShuffle, addRoom, addNo, computeDistribution, computeGenerate, validateResult, validateRoom };
}
