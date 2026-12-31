# Exam Management Dashboard (سامانه مدیریت آزمون)

A Persian right-to-left (RTL) web app for managing school exams: rooms, student
rosters, randomized seating, attendance, reports, and exports. It runs entirely
in the browser with no build step and no server.

**Release:** [Exam Seat Manager v1.0.0](https://github.com/parnianebr2024-ui/exam-seat-manager/releases/tag/v1.0.0)

## Problem statement

Schools that run paper exams need a simple way to:

- split students across rooms with different capacities, obstacles, and
  left-handed seats;
- create fair seating arrangements (random, checkerboard, or column shuffle);
- record attendance per room and keep it separate from seating;
- keep old exam attendance intact when students become ineligible or move rooms;
- produce printable seating maps, attendance sheets, and reports.

This project upgrades an earlier single-file seat manager into a maintained
pilot build. It keeps the original data model, seat numbering, and shuffle
algorithms, and adds exam-scoped attendance, exam archiving, validated
backup/restore, role-based views, and PDF/Excel/HTML exports.

> **Security note:** This is a browser-only pilot build. It has no server, no
> real authentication, and no multi-user synchronization. Demo passwords use a
> simple non-cryptographic hash, and roles are enforced only in browser
> JavaScript. **It is not production-secure.** See
> [Security disclaimer](#security-disclaimer) and
> [Roadmap](#current-limitations-and-backend-roadmap).

## Screenshots

All screenshots and sample reports in this repository use fictional
demonstration data created for this project:

- Student names are intentionally blank. The app displays `—` when no name is
  available and never invents one.
- Student numbers are sequential demo numbers, not real student identifiers.
- No real student records or personal information are included.

The screenshots use the built-in demo data (`admin` account).

| Dashboard | Seating map |
|---|---|
| ![Dashboard](docs/screenshots/dashboard.png) | ![Seating map](docs/screenshots/seating-map.png) |

**Report preview (print layout):**

![Seating map report preview](docs/screenshots/report-preview.png)

## Key features

- **Persian RTL interface** with responsive layout for desktop, tablet, and
  mobile, plus print styles.
- **Three roles** with permission checks in data helpers and action handlers:
  administrator (مدیر), deputy (معاون), and proctor (مراقب).
- **Rooms and seats**: column capacities, obstacles, left-handed seats,
  active/inactive rooms, column-by-column seat numbers.
- **Students**: number ranges, manual/Excel/CSV import, left-handed flag,
  eligibility flag.
- **Allocation and seating**: automatic distribution, normal shuffle,
  checkerboard shuffle (no same-grade neighbors), column shuffle, manual seat
  swaps with validation, approval, and final lock.
- **Attendance**: present / absent / late / unrecorded with notes, per room.
  Attendance is separate from seating and never removes a seat.
- **Exam-scoped attendance and exam history**: every attendance record and audit
  entry has an exam id. **تنظیمات ← پایان آزمون فعلی و شروع آزمون جدید**
  archives the current exam and starts a new one. Later roster or eligibility
  changes never change archived attendance or audit history.
- **Audit log**: who, what, when, previous value, new value, room/student, and
  exam id.
- **Reports**: room seating map, seating list, attendance sheet with signature
  column, and consolidated exam report. Output: browser print, downloadable
  HTML, raster PDF, text-based PDF (selectable Persian text), and Excel with
  RTL workbook view.
- **Backup and restore**: single JSON backup, validation before restore, data
  summary, and an explicit destructive-confirmation dialog before any overwrite.
- **Legacy data compatibility**: data stays in localStorage key `seats2`. Old
  data loads with safe defaults, preserving existing students, rooms, seating,
  attendance, and audit entries.

## Technical architecture

The app is plain HTML, CSS, and JavaScript. There is no framework, bundler, or
build step. Files load in a fixed order from `index.html`:

```
index.html
  └─ core.js      pure seating logic (no DOM, no storage)
  └─ state.js     state, storage, migration, permissions, backup, archive
  └─ views.js     HTML rendering for each page
  └─ pdf-font.js  embedded Vazirmatn TTF (base64)
  └─ reports.js   print/HTML/PDF/Excel builders
  └─ app.js       actions, event handlers, restore flow, demo data
```

Design points:

- **State** lives in one object (`S`) saved to localStorage under `seats2`.
  `normalizeState()` upgrades old data and fills missing fields.
- **Permissions** are checked in data helpers (`canViewRoom`,
  `canRecordAttendance`, `canModifySeating`, `reportRooms`) and in action
  handlers, not only by hiding buttons. This prevents accidental misuse, not
  tampering.
- **Seating algorithms** are pure functions in `core.js`, tested directly in
  Node.
- **Exams** are isolated by `examId`. `archiveCurrentExam()` moves a snapshot
  into `examHistory[]` so later changes cannot affect archived attendance.
- **Backup format** is `{ format: 'exam-manager-backup', version: 2, app,
  exportedAt, exportedBy, data: S }`. Restore validates first and accepts old
  raw state backups.
- **Vector PDF** reuses the print page draw functions through a canvas-like
  adapter over jsPDF. `pdf-font.js` embeds the Vazirmatn font, and the PDF
  text map is patched so Persian text extracts as standard Unicode letters.
- **No production backend**: all data access is local. A future backend is
  described in the roadmap.

## Technology stack

- HTML5, CSS3, vanilla JavaScript (ES2020 browser features), no framework
- localStorage for persistence
- Node.js (v24 tested) for the pure-logic test runner
- Headless Chrome for browser regression tests (manual run)
- jsPDF 2.5.1 (CDN) for raster and vector PDF export
- SheetJS `xlsx` 0.18.5 (CDN) for Excel import/export
- Vazirmatn font: Google Fonts CSS in the UI, embedded TTF in `pdf-font.js`
  for vector PDF

## Project structure

```
.
├── index.html            App shell and script order
├── styles.css            Responsive RTL design and print rules
├── core.js               Pure seating logic and validation
├── state.js              State, storage, migration, permissions, backup, archive
├── views.js              Page rendering
├── reports.js            Print, HTML, PDF, and Excel builders
├── pdf-font.js           Embedded Vazirmatn TTF (generated, base64)
├── app.js                Actions, events, restore flow, demo data
├── tests/
│   ├── run.js            Node tests for seating logic
│   ├── smoke.html        Browser smoke tests (UI and roles)
│   ├── data.html         Storage, attendance, backup, restore tests
│   ├── export.html       PDF/Excel/HTML builder checks
│   ├── export_full.html  Full export generation checks
│   └── *.js              Helper scripts for export and visual QA
├── qa-screenshots/       Original QA captures (kept as evidence)
├── docs/screenshots/     Screenshots used in this README
├── licenses/OFL-Vazirmatn.txt
├── THIRD_PARTY_NOTICES.md
├── LICENSE
├── .gitignore
├── .gitattributes
└── README.md
```

## Installation and running

No install or build step is needed.

1. Download or clone the repository.
2. Open `index.html` in a modern browser, or serve the folder with any static
   server, for example:

   ```
   python -m http.server 8080
   ```

   Then open `http://127.0.0.1:8080/index.html`.

The internet connection is needed for the CDN libraries (jsPDF, XLSX) and the
Vazirmatn web font. Without internet, the UI, printing, and HTML export still
work, but PDF and Excel export are unavailable.

### Demo accounts (demo only)

| Role | Username | Password |
|---|---|---|
| Administrator (مدیر مدرسه) | `admin` | `admin` |
| Deputy (معاون مدرسه) | `deputy` | `deputy` |
| Proctor (مراقب آزمون) | `proctor1` / `proctor2` | same as username |

After first login as `admin`, use **تنظیمات ← بارگذاری دادهٔ نمونه** to load two
demo rooms and 30 students, then assign rooms to proctors in
**کاربران و نقش‌ها**.

## Testing

Run the pure seating-logic tests with Node:

```
node tests/run.js
```

Open the browser tests in Chrome (normal or headless):

- `tests/smoke.html` — UI flow and role permissions.
- `tests/data.html` — old localStorage compatibility, exam-scoped attendance
  retention, backup validation, and safe restore.
- `tests/export.html`, `tests/export_full.html` — PDF (raster and text),
  Excel, and HTML generation. These need internet for the CDN libraries.

Latest recorded results: `tests/run.js` 34 pass; `smoke.html` 39 pass;
`data.html` 49 pass; `export.html` 11 pass; `export_full.html` 20 pass.
`tests/excel_verify.js` and the export helper scripts in `tests/` are optional
checks that need a local Chrome browser.

## Current capabilities and data model

- `att[roomId][studentId] = { st, by, byName, at, note, examId }` — attendance
  for the current exam, separate from seating.
- `examHistory[]` — archived exams with room/student/assignment snapshots,
  attendance, incidents, requests, approval/lock state, and that exam's audit
  entries.
- `audit[]` — current log (max 1000 entries) with exam id; archived exams keep
  their own audit copy.
- `users[]`, `settings{ allowDeputySeating, allowProctorSeating, cols }`.
- `students[]`, `rooms[]`, `assign{}`, `result{maps, mode, seed, at}`.

## Backup and restore

Open **تنظیمات ← پشتیبان‌گیری و بازیابی** as administrator.

- **Backup:** click **دریافت نسخهٔ پشتیبان (JSON)**. The file
  `exam-backup.json` downloads. It contains student names and numbers, so treat
  it as confidential and never commit it.
- **Restore:** click **بازیابی از فایل پشتیبان** and choose a backup file. The
  app validates the file, shows a destructive warning and a data summary, and
  changes nothing until you press **جایگزینی کامل داده‌ها**. Restore replaces
  the whole local data set; it does not merge.

## Current limitations and backend roadmap

### Current limitations (browser-only)

- Data lives in one browser profile on one device. Other devices or browsers do
  not see it.
- No server, no real multi-user concurrency, no live sync. Simultaneous edits
  overwrite each other (last write wins).
- No real authentication or authorization boundary (see the security
  disclaimer).
- Clearing browser data, using private windows, changing profiles, or losing
  the device deletes records unless you have a backup file.
- Backup restore replaces the whole data set in this browser only.
- PDF and Excel export depend on CDN libraries. Without internet, they are
  unavailable.
- Browser-printed HTML has no page numbers in Chromium; PDF exports do.
- Text-based PDF has a simpler layout than raster PDF. Very long text may be
  shrunk or cut to fit table cells.
- localStorage has a browser quota; use backups and keep exports safe.
- Very tall rooms, unusual screen readers, physical printers, touch hardware,
  and Microsoft Excel / LibreOffice have not been verified in this build. Test
  them before a real pilot.
- Student full names are optional. If a name is missing, the UI shows `—` and
  never invents one.

### Backend roadmap

Complete these items before real multi-user school use:

1. **Server API**: move state behind a REST/JSON API. Replace `load()`/`save()`
   with authenticated calls and optimistic locking.
2. **Authentication and sessions**: server-side login with bcrypt/argon2,
   HTTP-only secure cookies or tokens, CSRF protection, login rate limiting,
   and password reset policy.
3. **Server-side authorization**: enforce every action on the server with the
   logged-in user's role and room assignments. Do not trust client role values.
4. **Database**: transactional database with tables for exams, rooms, students,
   assignments, seating versions, attendance (unique on exam + room + student),
   exam archive, users, user_rooms, incidents, requests, and append-only audit.
5. **Exam isolation**: keep attendance and audit rows tied to an exam id, with
   role-based read access to archived exams.
6. **Transactions and validation**: wrap allocation, shuffle save, approval,
   lock, swap, restore, and archive in transactions. Reuse `core.js` validation
   on both client and server.
7. **Concurrency**: arrangement versions and row-level checks so a proctor
   cannot overwrite an approved arrangement.
8. **Files and exports**: generate exports on the server or keep them as
   read-only client views. Do not put student names or numbers in URLs. Protect
   exports as confidential data.
9. **Backup and recovery**: scheduled encrypted database backups, tested
   restore drills, retention policy, and access control.
10. **Deployment**: HTTPS, secure headers, logging/monitoring, least-privilege
    service accounts, and a documented incident/rollback plan.

## Security disclaimer

This build is a demonstration and pilot tool, not a secure system:

- Default accounts (`admin/admin`, `deputy/deputy`, `proctor1`, `proctor2`) are
  public demo credentials. Change them in **تنظیمات**, but understand that the
  change does not make the app secure.
- Passwords are stored in localStorage with a simple non-cryptographic hash.
  Anyone with access to the browser or developer tools can read or change all
  data.
- Role checks run in browser JavaScript only. A user can bypass them with
  developer tools.
- There is no encryption at rest, no server-side access control, and no audit
  protection against tampering.
- Backup files and exports contain student personal data. Store them securely
  and do not commit them to Git.

Do not use this build as the only record for high-stakes exams until the
backend roadmap is complete.

## License

The original application code in this repository (Exam Management Dashboard /
Exam Seat Manager) is released under the MIT License. See [LICENSE](LICENSE).
This is an independent project. Its code and license are separate from any
other project.

Third-party assets keep their own licenses:

- Vazirmatn font, bundled in `pdf-font.js`: SIL Open Font License 1.1. See
  [licenses/OFL-Vazirmatn.txt](licenses/OFL-Vazirmatn.txt).
- jsPDF (MIT) and SheetJS `xlsx` (Apache-2.0) are loaded from CDN and are not
  bundled here.

See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for details. This project
does not claim ownership of third-party assets.
