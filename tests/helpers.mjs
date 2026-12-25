// Loads the same scripts the page loads, and runs the built-in sample PDF through them.
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = (p) => readFileSync(new URL('../' + p, import.meta.url), 'utf8');
const run = (p) => vm.runInThisContext(read(p), { filename: p });

globalThis.window = globalThis;
run('src/dxf-template.js');
run('vendor/pdf.min.js');
run('vendor/pdf.worker.min.js');
run('src/engine.js');

export const engine = globalThis.DFEngine;
engine.setTemplate(globalThis.DXF_TEMPLATE);

const app = read('src/app.js');
const start = app.indexOf('function buildSamplePdf(){');
const end = app.indexOf('\nconst S = {', start);
export const samplePdf = vm.runInThisContext(`(${app.slice(start, end).trim()})`);

export async function convertSample(opt = {}) {
  const pdfjs = globalThis.pdfjsLib;
  pdfjs.GlobalWorkerOptions.workerSrc = 'unused';
  const doc = await pdfjs.getDocument({ data: samplePdf(), isEvalSupported: false, verbosity: 0 }).promise;
  const pd = await engine.extractPage(await doc.getPage(1), pdfjs.OPS);
  const { ents, stats } = engine.buildEntities(pd, { tol: 0.02, cap: 0.72, textMode: 'exact' });
  const sheet = { width: pd.width, height: pd.height, ents };
  return { sheet, stats, dxf: engine.buildDxf([sheet], { units: 'in', ...opt }).dxf };
}
