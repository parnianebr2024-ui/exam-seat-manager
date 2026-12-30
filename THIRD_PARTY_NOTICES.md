# Third-Party Notices

The MIT license in `LICENSE` covers the original application code in this
repository (Exam Management Dashboard / Exam Seat Manager) only. This project
is independent; its code and license are separate from any other project. The
MIT license does not cover the third-party assets listed here, which keep their
own licenses. This project does not claim ownership of these assets.

## Bundled asset

### Vazirmatn font (`pdf-font.js`)

- Copyright 2015 The Vazirmatn Project Authors
  (https://github.com/rastikerdar/vazirmatn)
- License: SIL Open Font License, Version 1.1
- The TTF font is embedded as base64 inside `pdf-font.js` for text-based PDF
  export. The full license text is in `licenses/OFL-Vazirmatn.txt`.
- The font is used unmodified apart from its base64 encoding for embedding.
  The font itself is not sold, and it remains under the OFL.
- Upstream Vazirmatn notes that its glyph sources include DejaVu 2.35 and
  Latin glyphs from Roboto. See the upstream repository for their notices.
- The Google Fonts stylesheet for Vazirmatn is loaded at runtime from
  Google's CDN. It is not copied into this repository.

## Runtime CDN libraries (not bundled)

These libraries are loaded from cdnjs at runtime. They are not distributed
with this repository, but they are required for PDF and Excel export.

| Library | Version | License | Use |
|---|---|---|---|
| jsPDF | 2.5.1 | MIT | Raster and text-based PDF export |
| SheetJS Community Edition (`xlsx`) | 0.18.5 | Apache-2.0 | Excel import and export |

If you vendor or bundle these libraries later, include their license texts.

## Development-only tools

Test helper scripts in `tests/` expect Node.js and a local Chrome browser.
Those tools are not part of this project and are not distributed here.
