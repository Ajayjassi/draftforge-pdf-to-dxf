# Security

- The app is one static HTML file. It has no server, account, analytics or API key, and it makes no network request: PDFs are read and converted inside the browser tab.
- PDF.js runs with `isEvalSupported: false`. The bundled version is 3.11.174; [CVE-2024-4367](https://github.com/advisories/GHSA-wgrm-67xf-hhpq) (script execution from a crafted font) affects it when eval is enabled, so keep that option off if you change `src/app.js`.
- Drawings can be confidential. `.gitignore` blocks PDF, DWG and DXF files; do not attach customer drawings to issues.

Report issues through a GitHub issue (no confidential drawings in it).
