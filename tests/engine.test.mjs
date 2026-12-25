import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { build } from '../scripts/build.mjs';
import { convertSample, engine } from './helpers.mjs';

const pairs = (dxf) => {
  const l = dxf.split('\r\n'); const out = [];
  for (let i = 0; i + 1 < l.length; i += 2) out.push([Number(l[i]), l[i + 1]]);
  return out;
};
const header = (dxf, name) => { const p = pairs(dxf); return p[p.findIndex(([, v]) => v === name) + 1][1]; };

test('build inlines every source file', () => {
  const html = build();
  assert.doesNotMatch(html, /\{\{(src|vendor)\//);
  for (const f of ['src/style.css', 'src/engine.js', 'src/app.js', 'vendor/pdf.min.js']) {
    assert.ok(html.includes(readFileSync(new URL('../' + f, import.meta.url), 'utf8')), f);
  }
});

test('sample sheet keeps its size and entity types', async () => {
  const { sheet, stats } = await convertSample();
  assert.deepEqual([sheet.width, sheet.height], [1224, 792]);
  assert.equal(stats.CIRCLE, 6, '4 bolt holes, bore and outer ring are true circles');
  assert.ok(stats.LINE > 0 && stats.HATCH > 0 && stats.TEXT > 0);
});

test('DXF is AutoCAD 2010 at 1:1 paper size', async () => {
  const inch = (await convertSample()).dxf, mm = (await convertSample({ units: 'mm' })).dxf;
  assert.equal(header(inch, '$ACADVER'), 'AC1024');
  assert.equal(header(inch, '$INSUNITS'), '1');
  assert.equal(header(mm, '$INSUNITS'), '4');
  const max = (d) => { const p = pairs(d); const i = p.findIndex(([, v]) => v === '$EXTMAX'); return [Number(p[i + 1][1]), Number(p[i + 2][1])]; };
  assert.deepEqual(max(inch), [17, 11]);
  assert.deepEqual(max(mm).map((v) => Math.round(v * 10) / 10), [431.8, 279.4]);
});

// AutoCAD rejects a LAYER record that has no plot style handle (group 390).
test('every layer has a plot style handle, and handles are unique', async () => {
  const { dxf } = await convertSample();
  const recs = []; for (const p of pairs(dxf)) { if (p[0] === 0) recs.push([]); recs.at(-1)?.push(p); }
  const layers = recs.filter((r) => r[0][1] === 'LAYER');
  assert.ok(layers.length > 2);
  for (const r of layers) assert.ok(r.some(([c, v]) => c === 390 && /^[0-9A-F]+$/.test(v)), 'group 390 missing');
  const handles = recs.flatMap((r) => r.filter(([c]) => c === (r[0][1] === 'DIMSTYLE' ? 105 : 5)).slice(0, 1).map(([, v]) => v));
  assert.equal(new Set(handles).size, handles.length);
});

test('cubic Bezier quarter circle is recognised as an arc', () => {
  const k = 0.5522847498;
  const arc = engine.bezArc([1, 0], [1, k], [k, 1], [0, 1], 0.001);
  assert.ok(Math.abs(arc.r - 1) < 1e-3 && Math.abs(arc.sweep - Math.PI / 2) < 1e-3);
  assert.equal(engine.bezArc([0, 0], [1, 2], [2, -2], [3, 0], 0.001), null);
});
