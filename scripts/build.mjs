// Inlines src/ and vendor/ into the single-file app at dist/draftforge.html (not committed).
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = new URL('../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

export const build = () => read('src/template.html').replace(/\{\{((?:src|vendor)\/[\w.-]+)\}\}/g, (_, p) => read(p));

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const html = build();
  mkdirSync(new URL('dist/', root), { recursive: true });
  writeFileSync(new URL('dist/draftforge.html', root), html);
  console.log(`dist/draftforge.html written (${(Buffer.byteLength(html) / 1048576).toFixed(2)} MB)`);
}
