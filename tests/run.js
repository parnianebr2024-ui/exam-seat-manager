/* تست‌های منطق خالص چیدمان (اجرا: node tests/run.js) */
const C = require('../core.js');
let pass = 0, fail = 0;
function check(name, cond, extra) {
  if (cond) { pass++; console.log('PASS', name); }
  else { fail++; console.log('FAIL', name, extra !== undefined ? extra : ''); }
}
function mkState(rooms, students, mode) {
  const S = { rooms: [], students: [], assign: {}, result: null, mode: mode || 'normal', skip: {}, roomsSpec: rooms };
  rooms.forEach(([name, caps]) => C.addRoom(S, name, caps));
  students.forEach(([no, g, lh]) => { const s = C.addNo(S, no, g, lh); if (s) s.name = 'دانش‌آموز ' + no; });
  return S;
}
function assignAll(S, plan) { Object.entries(plan).forEach(([no, rid]) => { S.assign['n' + no] = rid; }); }
function mapValues(m) { return Object.values(m); }

/* 1) ظرفیت، شماره‌گذاری ستونی و صندلی‌های غیرفعال با ظرفیت متفاوت ردیف‌ها */
{
  const S = mkState([['A', [5, 3, 4]]], []);
  const r = S.rooms[0];
  r.off['1,0'] = 1;
  const ks = C.keys(r);
  check('keys: تعداد صندلی فعال = مجموع ظرفیت منهای مانع', ks.length === 5 + 3 + 4 - 1, ks.length);
  check('keys: صندلی غیرفعال حذف شده', !ks.includes('1,0'));
  check('keys: ترتیب ستون به ستون (ستون اول کامل)', ks[0] === '0,0' && ks[1] === '2,0' && ks[3] === '4,0' && ks[4] === '0,1', ks.slice(0, 6));
  check('seatNo: شمارهٔ صندلی از start=1 و ستونی است', C.seatNo(r, '0,1') === 5 && C.seatNo(r, '0,2') === 8);
  check('isOff: ردیف بیش از ظرفیت ستون غیرفعال است', C.isOff(r, '3,1') === true && C.isOff(r, '2,1') === false);
  check('isOff: مانع غیرفعال است', C.isOff(r, '1,0') === true);
}

/* 2) شافل عادی: همه نشسته، تکراری نداریم، چپ‌دست‌ها در اولویت صندلی چپ‌دست */
{
  const S = mkState([['A', [4, 4, 4, 3]]], [[1, 0, false], [2, 1, false], [3, 2, false], [4, 3, false], [5, 4, true], [6, 5, false], [7, 0, false], [8, 1, false], [9, 2, true], [10, 3, false], [11, 4, false]]);
  const r = S.rooms[0]; r.left['0,0'] = 1; r.left['2,2'] = 1; r.off['1,3'] = 1;
  const list = S.students.map(s => s);
  const R = C.rng(12345);
  const z = C.seatNormal(r, list, R);
  const vals = mapValues(z.m);
  check('شافل عادی: تعداد نشسته = تعداد دانش‌آموز', vals.length === list.length, vals.length);
  check('شافل عادی: بدون تکرار', new Set(vals).size === vals.length);
  check('شافل عادی: بدون صندلی غیرفعال', Object.keys(z.m).every(k => !C.isOff(r, k)));
  const lhOk = list.filter(s => s.lh).every(s => { const k = Object.keys(z.m).find(k => z.m[k] === s.id); return r.left[k]; });
  check('شافل عادی: همهٔ چپ‌دست‌ها روی صندلی چپ‌دست', lhOk);
  check('شافل عادی: تکرارپذیری با بذر یکسان', JSON.stringify(C.seatNormal(r, list, C.rng(12345)).m) === JSON.stringify(z.m));
}

/* 3) شافل شطرنجی: همسایه‌های افقی و عمودی نباید هم‌رشته یا هم‌پایه باشند */
{
  const S = mkState([['A', [3, 3, 3, 3]]], [[1, 0, false], [2, 0, false], [3, 0, false], [4, 0, false], [5, 0, false], [6, 0, false], [7, 4, false], [8, 4, false], [9, 4, false], [10, 4, false], [11, 4, false], [12, 4, false]]);
  const r = S.rooms[0];
  const z = C.seatChess(r, S.students, C.rng(77));
  check('شافل شطرنجی: چیدمان پیدا شد', !z.error && Object.keys(z.m).length === 12, z.error);
  if (!z.error) {
    let bad = 0;
    for (const [k, id] of Object.entries(z.m)) {
      const [y, x] = k.split(',').map(Number), s = C.studentOf(S, id);
      for (const n of [(y + 1) + ',' + x, y + ',' + (x + 1)]) {
        const t = z.m[n] ? C.studentOf(S, z.m[n]) : null;
        if (t && !C.ok(s.g, t.g)) bad++;
      }
    }
    check('شافل شطرنجی: هیچ همسایگی نامعتبری ندارد', bad === 0, bad);
  }
  check('شافل شطرنجی: ترکیب غیرممکن خطا می‌دهد نه چیدمان غلط', !!C.seatChess(mkState([['B', [2]]], [[1, 0, false], [2, 0, false]]).rooms[0], [{ id: 'n1', no: '1', g: 0 }, { id: 'n2', no: '2', g: 0 }], C.rng(9)).error);
  /* ظرفیت متفاوت + مانع + چپ‌دست در حالت شطرنجی: دو گروه سازگار (g0 و g4) */
  const S2 = mkState([['C', [5, 4, 4]]], [[1, 0, false], [2, 4, true], [3, 0, false], [4, 4, false], [5, 4, false], [6, 0, true], [7, 0, false], [8, 4, false], [9, 0, false], [10, 4, false], [11, 0, false], [12, 4, false]]);
  const r2 = S2.rooms[0]; r2.off['0,2'] = 1; r2.left['2,0'] = 1; r2.left['3,1'] = 1;
  const z2 = C.seatChess(r2, S2.students, C.rng(55));
  check('شافل شطرنجی: با ظرفیت متفاوت/مانع/چپ‌دست معتبر است', !z2.error && Object.values(z2.m).length === 12 && Object.keys(z2.m).every(k => !C.isOff(r2, k)), z2.error);
  if (!z2.error) {
    let bad2 = 0;
    for (const [k, id] of Object.entries(z2.m)) {
      const [y, x] = k.split(',').map(Number), s = C.studentOf(S2, id);
      for (const n of [(y + 1) + ',' + x, y + ',' + (x + 1)]) { const t = z2.m[n] ? C.studentOf(S2, z2.m[n]) : null; if (t && !C.ok(s.g, t.g)) bad2++; }
    }
    check('شافل شطرنجی: همسایگی‌ها با ظرفیت متفاوت/مانع معتبرند', bad2 === 0, bad2);
  }
}

/* 4) چند اتاق + توزیع خودکار + تولید عادی + اعتبارسنجی */
{
  const S = mkState([['A', [5, 5, 5, 5]], ['B', [3, 4, 3]]], [[1, 0, false], [2, 0, true], [3, 1, false], [4, 1, false], [5, 2, false], [6, 2, true], [7, 3, false], [8, 3, false], [9, 4, false], [10, 4, false], [11, 5, false], [12, 5, false]]);
  S.rooms[0].left['2,0'] = 1; S.rooms[1].left['1,1'] = 1;
  const d = C.computeDistribution(S);
  check('توزیع خودکار: بدون خطا', !d.error, d.error);
  check('توزیع خودکار: همهٔ دانش‌آموزان اتاق دارند', Object.keys(d.assign).length === 12 && S.students.every(s => d.assign[s.id]));
  check('توزیع خودکار: هر دو اتاق استفاده شده', new Set(Object.values(d.assign)).size === 2);
  const lhRoom = S.students.filter(s => s.lh).every(s => d.assign[s.id]);
  check('توزیع خودکار: ظرفیت اتاق‌ها رعایت شده', S.rooms.every(r => Object.values(d.assign).filter(x => x === r.id).length <= C.capacityOf(r)));
  S.assign = d.assign;
  const z = C.computeGenerate(S, null);
  check('تولید عادی چند اتاقه: بدون خطا', !z.error, z.error);
  S.result = { maps: z.maps, mode: 'normal' };
  const v = C.validateResult(S);
  check('اعتبارسنجی چیدمان عادی چند اتاقه: بدون خطا', v.e.length === 0, v.e[0]);
  /* حالت شطرنجی روی چند اتاق: A هشت نفری (۴ از هر گروه)، B چهار نفری (۲ از هر گروه) */
  const S3 = mkState([['A', [4, 4]], ['B', [2, 2]]], []);
  for (let i = 1; i <= 6; i++) C.addNo(S3, i, 0, false);
  for (let i = 7; i <= 12; i++) C.addNo(S3, i, 4, false);
  const aId = S3.rooms[0].id, bId = S3.rooms[1].id;
  [1, 2, 3, 4, 7, 8, 9, 10].forEach(no => S3.assign['n' + no] = aId);
  [5, 6, 11, 12].forEach(no => S3.assign['n' + no] = bId);
  S3.mode = 'chess';
  const z3 = C.computeGenerate(S3, null);
  check('تولید شطرنجی دو اتاقه: بدون خطا', !z3.error, z3.error);
  if (!z3.error) {
    S3.result = { maps: z3.maps, mode: 'chess' };
    const v3 = C.validateResult(S3);
    check('اعتبارسنجی شطرنجی دو اتاقه: بدون خطا', v3.e.length === 0, v3.e[0]);
  }
}

/* 5) شافل ستونی: فقط داخل ستون و ردیف‌های انتخاب‌شده */
{
  const S = mkState([['A', [4, 4]]], [[1, 0, false], [2, 1, false], [3, 2, false], [4, 3, false], [5, 4, true], [6, 5, false]]);
  const r = S.rooms[0]; r.left['0,0'] = 1;
  const base = C.ordered(r, S.students);
  const z = C.colShuffle(r, base, C.rng(3), [3], id => C.studentOf(S, id));
  let okCol = true, rowFixed = true;
  for (const k of Object.keys(base)) {
    const [y, x] = k.split(',').map(Number);
    const [ny, nx] = Object.keys(z).find(kk => z[kk] === base[k]).split(',').map(Number);
    if (x !== nx) okCol = false;
    if (y === 3 && base[k] !== z[k]) rowFixed = false;
  }
  check('شافل ستونی: هر دانش‌آموز در ستون خودش می‌ماند', okCol);
  check('شافل ستونی: ردیف کنارگذاشته‌شده جابه‌جا نمی‌شود', rowFixed);
  check('شافل ستونی: تعداد همان است', Object.keys(z).length === Object.keys(base).length);
}

/* 6) اعتبارسنجی خطاها: صندلی غیرفعال، تکراری، همسایگی شطرنجی */
{
  const S = mkState([['A', [2, 2]]], [[1, 0, false], [2, 4, false], [3, 0, false]]);
  const r = S.rooms[0]; r.off['0,0'] = 1;
  S.students.forEach(s => S.assign[s.id] = r.id);
  S.result = { mode: 'chess', maps: { [r.id]: { '0,0': 'n1', '1,0': 'n2', '0,1': 'n3' } } };
  const v = C.validateResult(S);
  check('اعتبارسنجی: صندلی غیرفعال خطا است', v.e.some(x => x.includes('غیرفعال')));
  S.result = { mode: 'normal', maps: { [r.id]: { '0,1': 'n1', '1,1': 'n1', '1,0': 'n2' } } };
  check('اعتبارسنجی: دانش‌آموز تکراری خطا است', C.validateResult(S).e.some(x => x.includes('دوبار')));
  check('اعتبارسنجی: دانش‌آموز بدون صندلی خطا است', C.validateResult(S).e.some(x => x.includes('صندلی ندارد')));
  check('اعتبارسنجی با allowUnseated: بدون صندلی خطا نیست', !C.validateResult(S, { allowUnseated: true }).e.some(x => x.includes('صندلی ندارد')));
  S.result = { mode: 'chess', maps: { [r.id]: { '0,1': 'n1', '1,1': 'n3' } } };
  check('اعتبارسنجی شطرنجی: همسایگی نامعتبر خطا است', C.validateResult(S, { allowUnseated: true }).e.some(x => x.includes('همسایگی')));
}

/* 7) دادهٔ نسخهٔ قبلی: name برابر شماره، بدون فیلدهای جدید */
{
  const S = mkState([['A', [2, 2]]], [[1, 0, false], [2, 1, false]]);
  S.students.forEach(s => s.name = s.no);
  S.students.forEach(s => S.assign[s.id] = S.rooms[0].id);
  S.result = { maps: { [S.rooms[0].id]: { '0,0': 'n1', '0,1': 'n2' } }, mode: 'normal' };
  check('سازگاری با دادهٔ قدیمی: اعتبارسنجی بدون خطا', C.validateResult(S).e.length === 0, C.validateResult(S).e[0]);
  check('سازگاری با دادهٔ قدیمی: map‌های {"y,x"} حفظ شده', S.result.maps[S.rooms[0].id]['0,0'] === 'n1');
}

console.log(`\n${pass} PASS / ${fail} FAIL`);
process.exit(fail ? 1 : 0);
