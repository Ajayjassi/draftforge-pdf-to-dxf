
'use strict';
/* DRAFTFORGE app — UI around DFEngine. Everything runs in this tab; nothing is uploaded. */
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const TAU = Math.PI * 2, D2R = Math.PI / 180;
const debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
const hex6 = (n) => '#' + ((n >>> 0) & 0xffffff).toString(16).padStart(6, '0');
const E = window.DFEngine;
E.setTemplate(window.DXF_TEMPLATE);

function buildSamplePdf(){
  const K=0.5522847498;
  const circ=(cx,cy,r)=>{const k=K*r;return`${cx+r} ${cy} m ${cx+r} ${cy+k} ${cx+k} ${cy+r} ${cx} ${cy+r} c ${cx-k} ${cy+r} ${cx-r} ${cy+k} ${cx-r} ${cy} c ${cx-r} ${cy-k} ${cx-k} ${cy-r} ${cx} ${cy-r} c ${cx+k} ${cy-r} ${cx+r} ${cy-k} ${cx+r} ${cy} c h`};
  const txt=(f,s,x,y,str,rot)=>{const m=rot?`0 1 -1 0 ${x} ${y}`:`1 0 0 1 ${x} ${y}`;return`BT /${f} ${s} Tf ${m} Tm (${str.replace(/[()\\]/g,'\\$&')}) Tj ET`};
  const tri=(x1,y1,x2,y2,x3,y3)=>`${x1} ${y1} m ${x2} ${y2} l ${x3} ${y3} l h f`;
  let c='';
  c+='1.6 w 0 0 0 RG 18 18 1188 756 re S\n';
  c+='0.8 w 30 30 1164 732 re S\n';
  // title block
  c+='0.8 w 880 40 314 120 re S 880 80 m 1194 80 l S 880 120 m 1194 120 l S 1040 40 m 1040 120 l S\n';
  c+=txt('F2',14,892,132,'DRAFTFORGE SAMPLE')+'\n';
  c+=txt('F1',9,892,96,'BRACKET PLATE  BP-01')+'\n';
  c+=txt('F1',9,892,58,'UNITS: INCHES   SCALE 1:1')+'\n';
  c+=txt('F1',9,1052,96,'SHEET 1 OF 1')+'\n';
  c+=txt('F1',9,1052,58,'REV A   2026')+'\n';
  c+=txt('F1',8,892,170,'GENERATED IN-BROWSER - EXERCISES LINES, ARCS, CIRCLES, FILLS, DASHES, ROTATED TEXT')+'\n';
  // plate outline with filleted corners
  const x=150,y=330,w=430,h=270,r=26,k=K*r;
  c+=`1.4 w ${x+r} ${y} m ${x+w-r} ${y} l ${x+w-r+k} ${y} ${x+w} ${y+r-k} ${x+w} ${y+r} c ${x+w} ${y+h-r} l ${x+w} ${y+h-r+k} ${x+w-r+k} ${y+h} ${x+w-r} ${y+h} c ${x+r} ${y+h} l ${x+r-k} ${y+h} ${x} ${y+h-r+k} ${x} ${y+h-r} c ${x} ${y+r} l ${x} ${y+r-k} ${x+r-k} ${y} ${x+r} ${y} c h S\n`;
  // bolt circles + center bore
  c+='1 w ';
  for(const[bx,by]of[[x+48,y+48],[x+w-48,y+48],[x+48,y+h-48],[x+w-48,y+h-48]])c+=circ(bx,by,15)+' S ';
  c+='\n'+circ(x+w/2,y+h/2,62)+' S\n';
  c+='0.6 w '+circ(x+w/2,y+h/2,74)+' S\n';
  // dashed centerlines
  c+='0.6 w [14 5 3 5] 0 d '+`${x+w/2} ${y-24} m ${x+w/2} ${y+h+24} l S ${x-24} ${y+h/2} m ${x+w+24} ${y+h/2} l S\n`;
  c+='[] 0 d\n';
  // dimension line + arrows + label
  const dy=y-52;
  c+=`0.7 w ${x} ${y-8} m ${x} ${dy-8} l S ${x+w} ${y-8} m ${x+w} ${dy-8} l S ${x} ${dy} m ${x+w} ${dy} l S\n`;
  c+=tri(x,dy,x+13,dy+3.4,x+13,dy-3.4)+' '+tri(x+w,dy,x+w-13,dy+3.4,x+w-13,dy-3.4)+'\n';
  c+=txt('F1',10,x+w/2-22,dy+7,'10.000')+'\n';
  // rotated vertical dimension
  c+=`0.7 w ${x-40} ${y} m ${x-40} ${y+h} l S\n`+tri(x-40,y,x-36.6,y+13,x-43.4,y+13)+' '+tri(x-40,y+h,x-36.6,y+h-13,x-43.4,y+h-13)+'\n';
  c+=txt('F1',10,x-46,y+h/2-16,'6.500',true)+'\n';
  // color accents (Chase blue bore ring fill + acid tag)
  c+='0 0.467 0.784 rg '+circ(x+w/2,y+h/2,9)+' f\n';
  c+='0.592 0.843 0 rg 700 640 92 26 re f\n';
  c+='1 1 1 rg '+txt('F2',10,710,649,'ZONE B-2')+'\n';
  c+='0 0 0 rg\n';
  // notes
  c+=txt('F2',11,700,600,'NOTES:')+'\n';
  c+=txt('F1',9,700,582,'1. MATERIAL: 6061-T6 ALUMINUM, 0.250 THK')+'\n';
  c+=txt('F1',9,700,566,'2. DEBURR ALL EDGES 0.010 MAX')+'\n';
  c+=txt('F1',9,700,550,'3. FINISH: CLEAR ANODIZE MIL-A-8625 TY II')+'\n';
  c+=txt('F1',9,700,534,'4. BOLT PATTERN: 4X DIA 0.375 THRU')+'\n';
  c+=txt('F1',9,700,518,'5. CENTER BORE DIA 1.500 +/-0.002')+'\n';
  // section marker arrows
  c+=`1 w ${x+w/2-90} ${y+h+40} m ${x+w/2-90} ${y+h+16} l S\n`+tri(x+w/2-90,y+h+12,x+w/2-86,y+h+24,x+w/2-94,y+h+24)+'\n';
  c+=txt('F2',11,x+w/2-104,y+h+46,'A')+'\n';
  const content=c;
  const objs=[
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 1224 792] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>'];
  let pdf='%PDF-1.4\n';const offs=[];
  objs.forEach((o,i)=>{offs.push(pdf.length);pdf+=`${i+1} 0 obj\n${o}\nendobj\n`});
  const xref=pdf.length;
  pdf+=`xref\n0 ${objs.length+1}\n0000000000 65535 f \n`;
  for(const off of offs)pdf+=String(off).padStart(10,'0')+' 00000 n \n';
  pdf+=`trailer\n<< /Size ${objs.length+1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`;
  const u=new Uint8Array(pdf.length);for(let i=0;i<pdf.length;i++)u[i]=pdf.charCodeAt(i)&0xff;return u}


const S = {
  doc: null, bytes: null, fileName: '—', fileSize: 0, isSample: false, numPages: 0, pages: [], sheet: 0,
  view: { cx: 612, cy: 396, z: 1 }, fitZ: 1, mode: 'cad', split: 0.5,
  set: { units: 'in', scope: 'all', textMode: 'exact', tol: 0.02, cap: 0.72, lwScale: 1, colorMode: 'original', bg: 'carbon', strokes: true, fills: true, text: true, grid: true },
  layerOff: new Set(['PDF-TEXT-HIDDEN']), busy: false, sound: true, dirty: true, producer: '—',
};
try { S.sound = localStorage.getItem('df_sound') !== '0'; } catch (e) { /* storage blocked */ }
const sig = () => [S.set.tol, S.set.cap, S.set.textMode].join('|');

/* ---------- log / toast / status ---------- */
const logBody = $('logBody'); let logN = 0; const logLines = [];
function log(msg, level) {
  level = level || 'info'; const t = new Date();
  const ts = [t.getHours(), t.getMinutes(), t.getSeconds()].map((v) => String(v).padStart(2, '0')).join(':');
  const div = document.createElement('div'); div.className = 'logline ' + level;
  div.innerHTML = '<span class="ts"></span><span class="msg"></span>';
  div.querySelector('.ts').textContent = ts; div.querySelector('.msg').textContent = msg;
  logBody.appendChild(div); logLines.push(ts + ' [' + level.toUpperCase() + '] ' + msg);
  while (logBody.children.length > 400) logBody.removeChild(logBody.firstChild);
  logBody.scrollTop = logBody.scrollHeight; $('logCount').textContent = ++logN;
}
function toast(msg, kind) {
  const t = document.createElement('div'); t.className = 'toast ' + (kind || 'info'); t.textContent = msg;
  $('toasts').appendChild(t); setTimeout(() => { t.classList.add('out'); setTimeout(() => t.remove(), 350); }, 3600);
}
function setStatus(txt, cls) { $('statusTxt').textContent = txt; $('statusLed').className = cls || ''; }
function showLoad(stage, pct) { $('loadOverlay').classList.add('show'); $('loadStage').textContent = stage; $('loadBar').style.width = pct + '%'; $('loadPct').textContent = Math.round(pct) + '%'; }
function hideLoad() { $('loadOverlay').classList.remove('show'); }
const tick0 = () => new Promise((r) => setTimeout(r, 0));

/* ---------- sound ---------- */
let AC = null;
function beep(f, d, type, gain) {
  if (!S.sound) return;
  try {
    AC = AC || new (window.AudioContext || window.webkitAudioContext)(); if (AC.state === 'suspended') AC.resume();
    const o = AC.createOscillator(), gn = AC.createGain(); o.type = type || 'sine'; o.frequency.value = f;
    gn.gain.setValueAtTime(0.0001, AC.currentTime); gn.gain.exponentialRampToValueAtTime(gain || 0.05, AC.currentTime + 0.012);
    gn.gain.exponentialRampToValueAtTime(0.0001, AC.currentTime + d); o.connect(gn).connect(AC.destination); o.start(); o.stop(AC.currentTime + d + 0.02);
  } catch (e) { /* no audio */ }
}
const sndDrop = () => beep(196, 0.16, 'triangle', 0.06);
const sndDone = () => { beep(660, 0.1, 'sine', 0.045); setTimeout(() => beep(880, 0.14, 'sine', 0.045), 90); };
const sndExport = () => beep(1318, 0.07, 'square', 0.03);
const sndErr = () => beep(110, 0.25, 'sawtooth', 0.05);
function paintSound() {
  $('btnSound').style.color = S.sound ? 'var(--cyan)' : 'var(--dim)';
  $('sndPath').setAttribute('d', S.sound ? 'M11 5 6 9H2v6h4l5 4V5z M15.5 8.5a5 5 0 0 1 0 7 M18.5 5.5a9 9 0 0 1 0 13' : 'M11 5 6 9H2v6h4l5 4V5z M22 9l-6 6 M16 9l6 6');
}

/* ---------- text width measurement for editable TEXT (uses the installed font when available) ---------- */
const mCtx = document.createElement('canvas').getContext('2d');
const capCache = {};
function measureNat(str, family, H) {
  try {
    if (!document.fonts || !document.fonts.check('16px "' + family + '"')) return null;
    mCtx.font = '200px "' + family + '"';
    if (!capCache[family]) { const m = mCtx.measureText('H'); capCache[family] = (m.actualBoundingBoxAscent || 143) / 200; }
    return mCtx.measureText(str).width / 200 * (H / capCache[family]);
  } catch (e) { return null; }
}
function fontAvailable(f) { try { return document.fonts && document.fonts.check('16px "' + f + '"') && mCtx.measureText && (() => { mCtx.font = '40px "' + f + '", monospace'; const a = mCtx.measureText('WiQ1/').width; mCtx.font = '40px monospace'; return Math.abs(a - mCtx.measureText('WiQ1/').width) > 0.5; })(); } catch (e) { return false; } }

/* ---------- document loading ---------- */
async function loadDocument(bytes, name, isSample) {
  if (S.busy) return; S.busy = true; setStatus('LOADING', 'work'); showLoad('OPENING DOCUMENT', 4);
  try {
    if (S.doc) { try { S.doc.destroy(); } catch (e) { /* ignore */ } }
    S.bytes = bytes;
    S.doc = await pdfjsLib.getDocument({ data: bytes.slice(0), isEvalSupported: false }).promise;
    S.fileName = name; S.fileSize = bytes.length; S.isSample = !!isSample; S.numPages = S.doc.numPages;
    S.pages = new Array(S.numPages).fill(null); S.sheet = 0;
    let meta = null; try { meta = await S.doc.getMetadata(); } catch (e) { /* none */ }
    S.producer = (meta && meta.info && (meta.info.Producer || meta.info.Creator)) || '—';
    $('fileName').textContent = name; $('fileName').title = name;
    $('fileBadge').style.display = isSample ? '' : 'none';
    $('filePages').textContent = S.numPages + ' pg';
    $('metaPages').textContent = S.numPages; $('metaSize').textContent = (bytes.length / 1024).toFixed(1) + ' KB';
    $('metaProducer').textContent = S.producer; $('metaProducer').title = S.producer; $('warnBox').style.display = 'none';
    log(`Opened "${name}" — ${S.numPages} page(s), ${(bytes.length / 1024).toFixed(1)} KB`, 'sys');
    buildSheetList();
    await processPage(0, true);
    await selectSheet(0, true);
    setStatus('READY', ''); sndDone();
    log('Ready. Check the preview (SPLIT compares against the PDF), then export.', 'ok');
  } catch (e) {
    console.error(e);
    const msg = e && e.name === 'PasswordException' ? 'Password-protected PDFs are not supported.' : 'Could not open PDF: ' + ((e && e.message) || e);
    log(msg, 'err'); toast(msg, 'err'); sndErr(); setStatus('ERROR', 'err');
  } finally { S.busy = false; hideLoad(); }
}

function convertPage(pg) {
  const { ents, stats } = E.buildEntities(pg.pd, { tol: S.set.tol, cap: S.set.cap, textMode: S.set.textMode, measure: measureNat, editFontFamily: 'Century Gothic', editFont: 'CenturyGothic' });
  pg.ents = ents; pg.counts = stats; pg.sig = sig();
  pg.layerReg = new Map();
  for (const e of ents) {
    const L = pg.layerReg.get(e.layer) || { color: e.color, lw: e.lw || 0, count: 0, kind: e.t === 'TEXT' ? 'text' : e.t === 'HATCH' ? 'fill' : 'stroke' };
    L.count++; pg.layerReg.set(e.layer, L);
  }
}

async function processPage(i, withOverlay) {
  if (S.pages[i] && S.pages[i].processed) return S.pages[i];
  const page = await S.doc.getPage(i + 1);
  if (withOverlay) showLoad('READING VECTOR OPS · SHEET ' + (i + 1), 18);
  await tick0();
  const pd = await E.extractPage(page, pdfjsLib.OPS);
  if (withOverlay) showLoad('RENDERING SOURCE · SHEET ' + (i + 1), 48);
  let pdfBmp = null;
  try {
    const scale = Math.min(3, 2600 / pd.width); const vp = page.getViewport({ scale });
    const c = document.createElement('canvas'); c.width = Math.ceil(vp.width); c.height = Math.ceil(vp.height);
    await page.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; pdfBmp = c;
  } catch (e) { /* preview only */ }
  if (withOverlay) showLoad('FITTING ARCS · FILLS · TEXT · SHEET ' + (i + 1), 76);
  await tick0();
  const pg = { processed: true, width: pd.width, height: pd.height, pd, pdfBmp, thumb: null };
  convertPage(pg);
  S.pages[i] = pg;
  buildBatches(pg); buildThumb(pg, i);
  const c = pg.counts, hidden = pd.texts.filter((t) => t.mode === 3 || t.mode === 7).length;
  log(`Sheet ${i + 1}: ${pd.paths.length} paths → ${c.LINE} lines · ${c.ARC} arcs · ${c.CIRCLE} circles · ${c.LWPOLYLINE} polylines · ${c.HATCH} fills · ${c.TEXT} text` + (hidden ? ` (${hidden} invisible search strings)` : '') + (pd.imgCount ? ` · ${pd.imgCount} raster images` : ''), 'ok');
  if (pd.paths.length < 8 && pd.imgCount > 0) {
    const wb = $('warnBox'); wb.style.display = 'block';
    wb.textContent = '⚠ This sheet is a scanned image — it has no vector lines to convert. Use a PDF plotted from CAD.';
    log('Warning: sheet ' + (i + 1) + ' looks raster-only.', 'warn');
  }
  const glyph = pg.layerReg.get('PDF-TEXT-GLYPHS');
  $('metaVector').textContent = pd.paths.length > 8 ? 'YES · ' + pd.paths.length + ' paths' : pd.imgCount ? 'RASTER' : 'SPARSE';
  $('metaText').textContent = glyph ? 'OUTLINES · ' + glyph.count + ' fills' : (c.TEXT ? 'LIVE TEXT' : '—');
  updateSheetRow(i);
  return pg;
}
function refitPage(i) {
  const pg = S.pages[i]; if (!pg || !pg.processed) return;
  convertPage(pg); buildBatches(pg); buildThumb(pg, i); updateSheetRow(i);
  if (i === S.sheet) { renderStats(); renderLayers(); S.dirty = true; }
}
const refitCurrent = debounce(() => { if (!S.busy) { refitPage(S.sheet); log('Re-converted sheet ' + (S.sheet + 1) + ' (tol ' + S.set.tol.toFixed(3) + ' pt, text ' + S.set.textMode + ')', 'sys'); } }, 260);

/* ---------- preview geometry ---------- */
function bulgeTo(path, a, b, bulge) {
  const th = 4 * Math.atan(bulge), dx = b.x - a.x, dy = b.y - a.y, c = Math.hypot(dx, dy);
  if (c < 1e-9) return;
  const r = c / (2 * Math.sin(th / 2)), h = r * Math.cos(th / 2);
  const cx = (a.x + b.x) / 2 - (dy / c) * h, cy = (a.y + b.y) / 2 + (dx / c) * h;
  path.arc(cx, cy, Math.abs(r), Math.atan2(a.y - cy, a.x - cx), Math.atan2(b.y - cy, b.x - cx), th < 0);
}
function addVerts(path, v, closed) {
  if (!v.length) return;
  path.moveTo(v[0].x, v[0].y);
  const n = v.length, segs = closed ? n : n - 1;
  for (let i = 0; i < segs; i++) { const a = v[i], b = v[(i + 1) % n]; if (a.b) bulgeTo(path, a, b, a.b); else path.lineTo(b.x, b.y); }
  if (closed) path.closePath();
}
function buildBatches(pg) {
  const strokes = new Map(), hatches = [], texts = [];
  const cm = S.set.colorMode, mapCol = (c) => (cm === 'mono' ? 0 : cm === 'blueprint' ? 0xffffff : c);
  for (const e of pg.ents) {
    if (S.layerOff.has(e.layer)) continue;
    if (e.t === 'TEXT') { if (S.set.text) texts.push(e); continue; }
    if (e.t === 'HATCH') {
      if (!S.set.fills) continue;
      const p = new Path2D(); for (const L of e.loops) addVerts(p, L, true);
      hatches.push({ path: p, color: mapCol(e.color) }); continue;
    }
    if (!S.set.strokes) continue;
    const lw = e.lw > 0 ? e.lw * 72 / 2540 : 0, key = mapCol(e.color) + '|' + lw.toFixed(3);
    let b = strokes.get(key); if (!b) { b = { path: new Path2D(), color: mapCol(e.color), lw }; strokes.set(key, b); }
    if (e.t === 'LINE') { b.path.moveTo(e.x1, e.y1); b.path.lineTo(e.x2, e.y2); }
    else if (e.t === 'CIRCLE') { b.path.moveTo(e.cx + e.r, e.cy); b.path.arc(e.cx, e.cy, e.r, 0, TAU, false); }
    else if (e.t === 'ARC') { const a0 = e.a0 * D2R, a1 = e.a1 * D2R; b.path.moveTo(e.cx + e.r * Math.cos(a0), e.cy + e.r * Math.sin(a0)); b.path.arc(e.cx, e.cy, e.r, a0, a1, false); }
    else if (e.t === 'LWPOLYLINE') addVerts(b.path, e.v, e.closed);
  }
  pg.batches = { strokes, hatches, texts };
}
function buildThumb(pg, i) {
  const c = document.createElement('canvas'); c.width = 192; c.height = Math.max(60, Math.round(192 * pg.height / pg.width));
  const x = c.getContext('2d'); x.fillStyle = '#0a1424'; x.fillRect(0, 0, c.width, c.height);
  const z = Math.min(c.width / pg.width, c.height / pg.height) * 0.94;
  x.setTransform(z, 0, 0, -z, (c.width - pg.width * z) / 2, (c.height + pg.height * z) / 2);
  x.strokeStyle = '#7fc4ff'; x.lineWidth = 0.6 / z;
  for (const [, b] of pg.batches.strokes) x.stroke(b.path);
  x.fillStyle = 'rgba(127,196,255,.7)'; for (const h of pg.batches.hatches) x.fill(h.path, 'evenodd');
  pg.thumb = c.toDataURL(); updateSheetRow(i);
}

/* ---------- rendering ---------- */
const view = $('view'), ctx = view.getContext('2d');
let DPR = 1, VW = 0, VH = 0;
function resize() {
  const r = $('viewport').getBoundingClientRect(); DPR = Math.min(window.devicePixelRatio || 1, 2);
  VW = Math.max(50, r.width); VH = Math.max(50, r.height); view.width = Math.round(VW * DPR); view.height = Math.round(VH * DPR); S.dirty = true;
}
new ResizeObserver(resize).observe($('viewport'));
const BG = {
  carbon: { bg: '#0a1220', grid: 'rgba(46,155,255,.10)', grid2: 'rgba(46,155,255,.20)', ink: '#e9f1fb' },
  blueprint: { bg: '#0d3b7a', grid: 'rgba(255,255,255,.10)', grid2: 'rgba(255,255,255,.22)', ink: '#ffffff' },
  paper: { bg: '#ffffff', grid: 'rgba(26,34,51,.07)', grid2: 'rgba(26,34,51,.15)', ink: '#000000' },
};
const inkFor = (c) => (c === 0 ? BG[S.set.bg].ink : hex6(c)); // black = ACI 7: white on dark, black on paper (as AutoCAD shows it)
function w2s(x, y) { const v = S.view; return [(x - v.cx) * v.z + VW / 2, VH / 2 - (y - v.cy) * v.z]; }
function s2w(sx, sy) { const v = S.view; return [(sx - VW / 2) / v.z + v.cx, v.cy - (sy - VH / 2) / v.z]; }
function fitView() {
  const pg = S.pages[S.sheet]; if (!pg) return;
  S.view.z = Math.min(VW / pg.width, VH / pg.height) * 0.94; S.fitZ = S.view.z; S.view.cx = pg.width / 2; S.view.cy = pg.height / 2; S.dirty = true; syncZoomUI();
}
const zoomRange = () => ({ min: S.fitZ * 0.05, max: S.fitZ * 120 });
function setZoom(z, ax, ay) {
  const r = zoomRange(); z = clamp(z, r.min, r.max);
  if (ax !== undefined) { const [wx, wy] = s2w(ax, ay); S.view.z = z; const [sx2, sy2] = w2s(wx, wy); S.view.cx += (sx2 - ax) / z; S.view.cy -= (sy2 - ay) / z; } else S.view.z = z;
  S.dirty = true; syncZoomUI();
}
const unitK = () => (S.set.units === 'mm' ? 25.4 / 72 : 1 / 72);
function syncZoomUI() {
  const pct = Math.round(S.view.z / S.fitZ * 100); $('zoomPct').textContent = pct + '%'; $('valZoom').textContent = pct + '%';
  const r = zoomRange(); $('rngZoom').value = clamp(Math.log(S.view.z / r.min) / Math.log(r.max / r.min) * 100, 0, 100);
  const k = unitK(), worldU = 90 / S.view.z * k, pow = Math.pow(10, Math.floor(Math.log10(worldU || 1)));
  let nice = pow; for (const m of [1, 2, 5, 10]) if (m * pow <= worldU * 1.2) nice = m * pow;
  $('scaleBar').style.width = Math.max(20, nice / k * S.view.z) + 'px'; $('scaleLbl').textContent = (nice >= 1 ? nice : +nice.toFixed(3)) + ' ' + S.set.units;
}
function drawGrid() {
  const g = BG[S.set.bg], v = S.view; let step = 10;
  if (step * v.z < 7) step = 50; if (step * v.z < 7) step = 100; if (step * v.z > 140) step = 5; if (step * v.z > 140) step = 1;
  const [wx0, wy0] = s2w(0, VH), [wx1, wy1] = s2w(VW, 0); ctx.lineWidth = 1;
  for (let gx = Math.floor(wx0 / step) * step; gx <= wx1; gx += step) { const [sx] = w2s(gx, 0); ctx.strokeStyle = Math.round(gx / step) % 5 === 0 ? g.grid2 : g.grid; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, VH); ctx.stroke(); }
  for (let gy = Math.floor(wy0 / step) * step; gy <= wy1; gy += step) { const [, sy] = w2s(0, gy); ctx.strokeStyle = Math.round(gy / step) % 5 === 0 ? g.grid2 : g.grid; ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(VW, sy); ctx.stroke(); }
}
function draw() {
  const pg = S.pages[S.sheet], g = BG[S.set.bg];
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.fillStyle = g.bg; ctx.fillRect(0, 0, VW, VH);
  if (!pg) return;
  if (S.set.grid) drawGrid();
  const v = S.view;
  const worldT = () => ctx.setTransform(DPR * v.z, 0, 0, -DPR * v.z, DPR * (VW / 2 - v.cx * v.z), DPR * (VH / 2 + v.cy * v.z));
  const drawPdf = () => {
    if (!pg.pdfBmp) return; ctx.save(); worldT(); ctx.translate(0, pg.height); ctx.scale(1, -1);
    ctx.imageSmoothingEnabled = true; ctx.drawImage(pg.pdfBmp, 0, 0, pg.width, pg.height); ctx.restore();
  };
  const drawCad = () => {
    ctx.save(); worldT(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    const minLw = 0.7 / v.z;
    for (const h of pg.batches.hatches) { ctx.fillStyle = inkFor(h.color); ctx.fill(h.path, 'evenodd'); }
    for (const [, b] of pg.batches.strokes) { ctx.strokeStyle = inkFor(b.color); ctx.lineWidth = Math.max(b.lw * S.set.lwScale, minLw); ctx.stroke(b.path); }
    ctx.restore();
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0); ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
    for (const t of pg.batches.texts) {
      const px = t.h / 0.72 * v.z; if (px < 2) continue;
      const [sx, sy] = w2s(t.x, t.y); if (sx < -600 || sx > VW + 600 || sy < -80 || sy > VH + 80) continue;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-t.rot * D2R); ctx.scale(t.w, 1);
      ctx.fillStyle = t.layer === 'PDF-TEXT-HIDDEN' ? 'rgba(255,79,163,.9)' : inkFor(t.color);
      ctx.font = px + 'px "' + (t.family || 'Arial') + '", Arial, sans-serif'; ctx.fillText(t.text, 0, 0); ctx.restore();
    }
  };
  const splitX = Math.round(VW * S.split);
  if (S.mode === 'pdf') drawPdf();
  else if (S.mode === 'cad') drawCad();
  else {
    ctx.save(); ctx.beginPath(); ctx.rect(splitX, 0, VW - splitX, VH); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(splitX, 0, VW - splitX, VH); drawPdf(); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, splitX, VH); ctx.clip(); drawCad(); ctx.restore();
  }
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  const [fx, fy] = w2s(0, pg.height); ctx.strokeStyle = 'rgba(57,213,255,.25)'; ctx.lineWidth = 1; ctx.strokeRect(fx, fy, pg.width * v.z, pg.height * v.z);
}
function tick() { if (S.dirty) { S.dirty = false; draw(); } requestAnimationFrame(tick); }
requestAnimationFrame(tick);

/* ---------- interaction ---------- */
const vp = $('viewport'); const pointers = new Map(); let pinchD = 0;
vp.addEventListener('pointerdown', (e) => {
  if (e.target.closest('#splitHandle') || e.target.closest('.hud')) return;
  vp.setPointerCapture(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]); vp.classList.add('grabbing');
  if (pointers.size === 2) { const a = [...pointers.values()]; pinchD = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); }
});
vp.addEventListener('pointermove', (e) => {
  const r = vp.getBoundingClientRect(), [wx, wy] = s2w(e.clientX - r.left, e.clientY - r.top), k = unitK();
  $('coordX').textContent = (wx * k).toFixed(S.set.units === 'mm' ? 1 : 3); $('coordY').textContent = (wy * k).toFixed(S.set.units === 'mm' ? 1 : 3);
  if (!pointers.has(e.pointerId)) return;
  const prev = pointers.get(e.pointerId); pointers.set(e.pointerId, [e.clientX, e.clientY]);
  if (pointers.size === 1) { S.view.cx -= (e.clientX - prev[0]) / S.view.z; S.view.cy += (e.clientY - prev[1]) / S.view.z; S.dirty = true; }
  else if (pointers.size === 2) {
    const a = [...pointers.values()], d = Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]);
    if (pinchD > 0) setZoom(S.view.z * d / pinchD, (a[0][0] + a[1][0]) / 2 - r.left, (a[0][1] + a[1][1]) / 2 - r.top); pinchD = d;
  }
});
const endP = (e) => { pointers.delete(e.pointerId); pinchD = 0; if (!pointers.size) vp.classList.remove('grabbing'); };
vp.addEventListener('pointerup', endP); vp.addEventListener('pointercancel', endP);
vp.addEventListener('wheel', (e) => { e.preventDefault(); const r = vp.getBoundingClientRect(); setZoom(S.view.z * Math.pow(1.0015, -e.deltaY), e.clientX - r.left, e.clientY - r.top); }, { passive: false });
vp.addEventListener('dblclick', () => fitView());
const sh = $('splitHandle'); let dragSplit = false;
sh.addEventListener('pointerdown', (e) => { dragSplit = true; sh.setPointerCapture(e.pointerId); e.stopPropagation(); });
sh.addEventListener('pointermove', (e) => { if (!dragSplit) return; const r = vp.getBoundingClientRect(); S.split = clamp((e.clientX - r.left) / r.width, 0.06, 0.94); placeSplit(); S.dirty = true; });
sh.addEventListener('pointerup', () => (dragSplit = false));
function placeSplit() {
  sh.style.left = S.split * 100 + '%'; const on = S.mode === 'split';
  sh.style.display = on ? 'block' : 'none'; $('splitTagL').style.display = on ? 'block' : 'none'; $('splitTagR').style.display = on ? 'block' : 'none';
}
function setMode(m) { S.mode = m; placeSplit(); S.dirty = true; $('hudMode').textContent = m.toUpperCase(); for (const b of $('modeSeg').children) b.classList.toggle('on', b.dataset.mode === m); }
$('modeSeg').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) setMode(b.dataset.mode); });
$('zoomIn').onclick = () => setZoom(S.view.z * 1.25, VW / 2, VH / 2);
$('zoomOut').onclick = () => setZoom(S.view.z / 1.25, VW / 2, VH / 2);
$('btnFit').onclick = fitView; $('btnResetView').onclick = fitView;
$('btn11').onclick = () => setZoom(96 / 72, VW / 2, VH / 2); // paper size on a 96-dpi screen
$('rngZoom').addEventListener('input', (e) => { const r = zoomRange(); setZoom(r.min * Math.pow(r.max / r.min, e.target.value / 100), VW / 2, VH / 2); });
window.addEventListener('keydown', (e) => {
  if (e.target.matches('input,select,textarea')) return;
  const pan = 60 / S.view.z;
  if (e.key === '+' || e.key === '=') setZoom(S.view.z * 1.2, VW / 2, VH / 2);
  else if (e.key === '-') setZoom(S.view.z / 1.2, VW / 2, VH / 2);
  else if (e.key === '0' || e.key === 'f' || e.key === 'F') fitView();
  else if (e.key === 'g' || e.key === 'G') { $('tgGrid').checked = !$('tgGrid').checked; S.set.grid = $('tgGrid').checked; paintGridBtn(); S.dirty = true; }
  else if (e.key === 'ArrowLeft') { S.view.cx -= pan; S.dirty = true; } else if (e.key === 'ArrowRight') { S.view.cx += pan; S.dirty = true; }
  else if (e.key === 'ArrowUp') { S.view.cy += pan; S.dirty = true; } else if (e.key === 'ArrowDown') { S.view.cy -= pan; S.dirty = true; }
  else if (e.key === '[') selectSheet(Math.max(0, S.sheet - 1)); else if (e.key === ']') selectSheet(Math.min(S.numPages - 1, S.sheet + 1));
  else if (e.key === '1') setMode('cad'); else if (e.key === '2') setMode('split'); else if (e.key === '3') setMode('pdf');
});

/* ---------- sheets / layers / stats ---------- */
function buildSheetList() {
  const L = $('sheetList'); L.innerHTML = '';
  for (let i = 0; i < S.numPages; i++) {
    const b = document.createElement('button'); b.className = 'sheet-row'; b.dataset.i = i;
    b.innerHTML = `<span class="th"><span>${i + 1}</span></span><span><span class="nm">SHEET ${i + 1}</span><span class="ct" style="display:block">not processed</span></span>`;
    b.onclick = () => selectSheet(i); L.appendChild(b);
  }
}
function updateSheetRow(i) {
  const b = $('sheetList').children[i], pg = S.pages[i]; if (!b || !pg) return;
  if (pg.thumb) b.querySelector('.th').innerHTML = `<img src="${pg.thumb}" alt="sheet ${i + 1}">`;
  b.querySelector('.ct').textContent = pg.ents.length.toLocaleString() + ' entities';
}
async function selectSheet(i, force) {
  if (i === S.sheet && !force && S.pages[i]) return;
  if (S.busy && !force) return;
  S.sheet = i; [...$('sheetList').children].forEach((b, j) => b.classList.toggle('on', j === i));
  if (!S.pages[i] || !S.pages[i].processed) {
    const own = !S.busy; if (own) { S.busy = true; setStatus('PROCESSING', 'work'); }
    try { await processPage(i, true); } catch (e) { log('Sheet ' + (i + 1) + ' failed: ' + e.message, 'err'); }
    finally { if (own) { S.busy = false; setStatus('READY', ''); } hideLoad(); }
  } else if (S.pages[i].sig !== sig()) refitPage(i);
  $('hudSheet').textContent = 'SHEET ' + (i + 1) + ' / ' + S.numPages;
  renderStats(); renderLayers(); fitView(); S.dirty = true;
}
function renderStats() {
  const pg = S.pages[S.sheet], C = $('statChips'); C.innerHTML = ''; if (!pg) return;
  const defs = [['LINE', 'LINE', '#2e9bff'], ['ARC', 'ARC', '#39d5ff'], ['CIRCLE', 'CIRCLE', '#97d700'], ['LWPOLYLINE', 'PLINE', '#ffb020'], ['HATCH', 'HATCH', '#ff4fa3'], ['TEXT', 'TEXT', '#e9f1fb']];
  for (const [k, label, col] of defs) {
    const d = document.createElement('span'); d.className = 'chip';
    d.innerHTML = `<i style="background:${col}"></i>${label} <b>${(pg.counts[k] || 0).toLocaleString()}</b>`; C.appendChild(d);
  }
}
function renderLayers() {
  const pg = S.pages[S.sheet], L = $('layerList'); L.innerHTML = ''; if (!pg) return;
  const entries = [...pg.layerReg.entries()].sort((a, b) => a[0].localeCompare(b[0]));
  for (const [name, info] of entries) {
    const row = document.createElement('div'); row.className = 'layer-row' + (S.layerOff.has(name) ? ' off' : '');
    const sw = document.createElement('span'); sw.className = 'sw'; sw.style.background = info.color === 0 ? '#e9f1fb' : hex6(info.color);
    const ln = document.createElement('span'); ln.className = 'ln'; ln.textContent = name; ln.title = name + (name === 'PDF-TEXT-HIDDEN' ? ' — the PDF\'s invisible search text; exported as an OFF, non-plotting layer' : '');
    const lc = document.createElement('span'); lc.className = 'lc'; lc.textContent = info.count;
    const eye = document.createElement('button'); eye.className = 'eye'; eye.title = 'Show / hide (exported as layer ON / OFF)'; eye.textContent = S.layerOff.has(name) ? '◌' : '◉';
    eye.onclick = () => {
      if (S.layerOff.has(name)) S.layerOff.delete(name); else S.layerOff.add(name);
      for (const p of S.pages) if (p && p.processed) buildBatches(p);
      buildThumb(pg, S.sheet); renderLayers(); S.dirty = true; log((S.layerOff.has(name) ? 'Layer OFF: ' : 'Layer ON: ') + name, 'sys');
    };
    row.append(eye, sw, ln, lc); L.appendChild(row);
  }
}

/* ---------- controls ---------- */
function paintGridBtn() { $('btnGrid').classList.toggle('on', S.set.grid); }
$('selUnits').onchange = (e) => { S.set.units = e.target.value; $('coordU').textContent = e.target.value; syncZoomUI(); log('Drawing units → ' + e.target.value, 'sys'); };
$('selScope').onchange = (e) => { S.set.scope = e.target.value; };
$('selText').onchange = (e) => {
  S.set.textMode = e.target.value;
  if (S.set.textMode === 'editable' && !fontAvailable('Century Gothic')) log('Century Gothic is not installed in this browser — editable text widths are estimated. AutoCAD will still use GOTHIC.TTF.', 'warn');
  refitCurrent(); log('Text output → ' + (S.set.textMode === 'exact' ? 'exact outlines (100% match)' : 'editable TEXT (Century Gothic)'), 'sys');
};
$('rngTol').addEventListener('input', (e) => { S.set.tol = +e.target.value; $('valTol').textContent = S.set.tol.toFixed(3) + ' pt'; refitCurrent(); });
$('rngCap').addEventListener('input', (e) => { S.set.cap = +e.target.value; $('valCap').textContent = S.set.cap.toFixed(2); refitCurrent(); });
$('rngLw').addEventListener('input', (e) => { S.set.lwScale = +e.target.value; $('valLw').textContent = S.set.lwScale.toFixed(2) + '×'; S.dirty = true; });
$('segColor').addEventListener('click', (e) => {
  const b = e.target.closest('button'); if (!b) return;
  S.set.colorMode = b.dataset.c; [...$('segColor').children].forEach((x) => x.classList.toggle('on', x === b));
  const pg = S.pages[S.sheet]; if (pg) { buildBatches(pg); S.dirty = true; }
});
$('selBg').onchange = (e) => { S.set.bg = e.target.value; S.dirty = true; };
for (const [id, key] of [['tgStrokes', 'strokes'], ['tgFills', 'fills'], ['tgText', 'text'], ['tgGrid', 'grid']]) {
  $(id).addEventListener('change', (e) => { S.set[key] = e.target.checked; if (key === 'grid') paintGridBtn(); else { const pg = S.pages[S.sheet]; if (pg) buildBatches(pg); } S.dirty = true; });
}
$('btnGrid').onclick = () => { $('tgGrid').checked = !$('tgGrid').checked; S.set.grid = $('tgGrid').checked; paintGridBtn(); S.dirty = true; };
$('btnReconvert').onclick = () => { refitPage(S.sheet); log('Re-converted sheet ' + (S.sheet + 1), 'ok'); sndExport(); };
$('btnResetSettings').onclick = () => {
  Object.assign(S.set, { tol: 0.02, cap: 0.72, lwScale: 1, colorMode: 'original', bg: 'carbon', strokes: true, fills: true, text: true, grid: true, units: 'in', scope: 'all', textMode: 'exact' });
  $('rngTol').value = 0.02; $('valTol').textContent = '0.020 pt'; $('rngCap').value = 0.72; $('valCap').textContent = '0.72';
  $('rngLw').value = 1; $('valLw').textContent = '1.00×'; $('selUnits').value = 'in'; $('selScope').value = 'all'; $('selText').value = 'exact';
  $('selBg').value = 'carbon'; $('coordU').textContent = 'in';
  for (const id of ['tgStrokes', 'tgFills', 'tgText', 'tgGrid']) $(id).checked = true;
  [...$('segColor').children].forEach((x) => x.classList.toggle('on', x.dataset.c === 'original'));
  S.layerOff = new Set(['PDF-TEXT-HIDDEN']); paintGridBtn(); refitPage(S.sheet); log('Settings reset to defaults', 'sys');
};
$('btnSound').onclick = () => { S.sound = !S.sound; try { localStorage.setItem('df_sound', S.sound ? '1' : '0'); } catch (e) { /* blocked */ } paintSound(); if (S.sound) sndExport(); };
$('btnLogClear').onclick = () => { logBody.innerHTML = ''; logLines.length = 0; $('logCount').textContent = '0'; logN = 0; };
$('btnLogCopy').onclick = async () => { try { await navigator.clipboard.writeText(logLines.join('\n')); toast('Log copied', 'ok'); } catch (e) { toast('Clipboard blocked', 'err'); } };
$('btnAbout').onclick = () => $('modalAbout').classList.add('show');
$('btnAboutClose').onclick = $('btnAboutOk').onclick = () => $('modalAbout').classList.remove('show');
$('btnDwgClose').onclick = () => $('modalDwg').classList.remove('show');
for (const m of document.querySelectorAll('.modal')) m.addEventListener('click', (e) => { if (e.target === m) m.classList.remove('show'); });

/* ---------- file intake ---------- */
function intake(file) {
  if (!file) return;
  if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') { toast('Please choose a PDF file', 'err'); sndErr(); return; }
  if (file.size > 200 * 1024 * 1024) { toast('File too large (>200 MB)', 'err'); return; }
  sndDrop(); log('Loading "' + file.name + '" …', 'sys');
  const rd = new FileReader();
  rd.onload = () => loadDocument(new Uint8Array(rd.result), file.name, false);
  rd.onerror = () => { toast('Could not read file', 'err'); sndErr(); };
  rd.readAsArrayBuffer(file);
}
$('btnOpen').onclick = () => $('fileInput').click();
$('dropzone').onclick = () => $('fileInput').click();
$('dropzone').addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') $('fileInput').click(); });
$('fileInput').onchange = (e) => { intake(e.target.files[0]); e.target.value = ''; };
for (const el of [$('dropzone'), vp]) {
  el.addEventListener('dragover', (e) => { e.preventDefault(); $('dropzone').classList.add('over'); });
  el.addEventListener('dragleave', () => $('dropzone').classList.remove('over'));
  el.addEventListener('drop', (e) => { e.preventDefault(); $('dropzone').classList.remove('over'); intake(e.dataTransfer.files && e.dataTransfer.files[0]); });
}

/* ---------- export ---------- */
function download(blob, name) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000);
}
async function gatherPages(idxs) {
  const out = [];
  for (let j = 0; j < idxs.length; j++) {
    const i = idxs[j]; showLoad('PREPARING SHEET ' + (i + 1) + ' OF ' + S.numPages, 6 + 80 * j / idxs.length); await tick0();
    if (!S.pages[i] || !S.pages[i].processed) await processPage(i, false);
    else if (S.pages[i].sig !== sig()) { convertPage(S.pages[i]); buildBatches(S.pages[i]); }
    out.push(S.pages[i]);
  }
  return out;
}
const dxfOpts = () => ({ units: S.set.units, layersOff: [...S.layerOff], hiddenTextVisible: !S.layerOff.has('PDF-TEXT-HIDDEN') });
const HOWDWG = `HOW TO GET THE .DWG
===================
Browsers cannot write Autodesk's binary DWG format, so DRAFTFORGE writes AutoCAD's own
exchange format (DXF, AutoCAD 2010). Converting it is one lossless step:

AutoCAD / AutoCAD LT / BricsCAD / ZWCAD / DraftSight
  1. File > Open  →  set "Files of type" to DXF  →  open {FILE}.dxf
  2. File > Save As  →  "AutoCAD 2018 Drawing (*.dwg)"  →  Save
  Geometry, fills, colors, lineweights and layers carry over unchanged.

No CAD program on this PC
  Free "ODA File Converter" (opendesign.com) converts DXF → DWG offline, in batches.

Layers in the file
  PDF-LW-x.xx       lines/arcs/circles/polylines, grouped by plotted lineweight (mm)
  PDF-FILL          solid fills (arrowheads, logo, poché)
  PDF-TEXT-GLYPHS   the drawing's text, as exact outline fills of the original font
  PDF-TEXT          live TEXT (only when the PDF had real text, or "Editable TEXT" was chosen)
  PDF-TEXT-HIDDEN   OFF and non-plotting: the PDF's invisible search strings, kept so the
                    words stay findable (FIND) and copyable. Leave it off for an exact match.

Each sheet is drawn 1:1 at paper size in Model space, side by side, left to right.
`;
async function doExport(kind) {
  if (S.busy || !S.doc) { toast(S.busy ? 'Busy — try again in a moment' : 'Load a PDF first', 'err'); return; }
  S.busy = true; setStatus('EXPORTING', 'work');
  try {
    const all = [...Array(S.numPages).keys()];
    const idxs = S.set.scope === 'cur' ? [S.sheet] : all;
    const pgs = await gatherPages(idxs);
    const base = S.fileName.replace(/\.pdf$/i, '') || 'drawing';
    const files = [];
    if (S.set.scope === 'per') {
      for (let j = 0; j < pgs.length; j++) {
        showLoad('WRITING DXF ' + (j + 1) + ' / ' + pgs.length, 86 + 10 * j / pgs.length); await tick0();
        const { dxf } = E.buildDxf([pgs[j]], dxfOpts());
        files.push({ name: `${base}-SH${String(idxs[j] + 1).padStart(2, '0')}.dxf`, data: dxf });
      }
    } else {
      showLoad('WRITING DXF', 90); await tick0();
      const { dxf, stats } = E.buildDxf(pgs, dxfOpts());
      const total = Object.values(stats).reduce((a, b) => a + b, 0);
      log(`DXF built: ${total.toLocaleString()} entities · ${(dxf.length / 1048576).toFixed(1)} MB · ${pgs.length} sheet(s) · units ${S.set.units}`, 'ok');
      files.push({ name: base + (S.set.scope === 'cur' ? '-SH' + String(S.sheet + 1).padStart(2, '0') : '') + '.dxf', data: dxf });
    }
    if (kind === 'dxf' && files.length === 1) {
      download(new Blob([files[0].data], { type: 'application/dxf' }), files[0].name);
      toast('DXF saved — open it in AutoCAD, then Save As DWG', 'ok');
    } else {
      showLoad('PACKAGING ZIP', 97); await tick0();
      if (kind === 'kit') files.push({ name: 'HOW-TO-DWG.txt', data: HOWDWG.replace('{FILE}', base) });
      const zip = await E.makeZip(files);
      download(zip, base + (kind === 'kit' ? '-DWG-kit' : '-sheets') + '.zip');
      toast('ZIP saved (' + files.length + ' files)', 'ok'); log('ZIP: ' + files.map((f) => f.name).join(', '), 'sys');
    }
    sndDone(); setStatus('READY', '');
  } catch (e) { console.error(e); log('Export failed: ' + ((e && e.message) || e), 'err'); toast('Export failed — see log', 'err'); sndErr(); setStatus('ERROR', 'err'); }
  finally { S.busy = false; hideLoad(); }
}
$('btnExportDxf').onclick = () => doExport('dxf');
$('btnExportDwg').onclick = () => { if (!S.doc) { toast('Load a PDF first', 'err'); return; } $('modalDwg').classList.add('show'); };
$('btnDwgGo').onclick = () => { $('modalDwg').classList.remove('show'); doExport('kit'); };

window.addEventListener('error', (e) => { try { log('Runtime: ' + (e.message || 'error'), 'warn'); } catch (_) { /* ignore */ } });

/* ---------- boot ---------- */
(function boot() {
  paintSound(); paintGridBtn(); placeSplit(); resize();
  if (typeof pdfjsLib === 'undefined') { $('engineErr').classList.add('show'); setStatus('ENGINE ERROR', 'err'); return; }
  pdfjsLib.GlobalWorkerOptions.workerSrc = 'pdf.worker.inline.js'; // unused: the inlined worker (globalThis.pdfjsWorker) runs in-page
  log('DRAFTFORGE v2 — offline · PDF.js 3.11 built in · writes AutoCAD 2010 DXF', 'sys');
  log('Loading the built-in sample through the real pipeline… drop your PDF any time.', 'sys');
  loadDocument(buildSamplePdf(), 'sample-bracket-plate.pdf', true);
})();

