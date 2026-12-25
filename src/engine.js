
/* DRAFTFORGE engine — PDF operator list → CAD entities → AutoCAD DXF (R2010).
   Runs in the browser (window.DFEngine) and in Node (module.exports).
   Coordinates stay in PDF points (y up) until the DXF writer applies units and sheet offsets. */
(function (root) {
  'use strict';
  const TAU = Math.PI * 2, R2D = 180 / Math.PI;
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

  /* ---------- matrices: [a b c d e f], p' = (a x + c y + e, b x + d y + f) ---------- */
  const mmul = (a, b) => [a[0] * b[0] + a[2] * b[1], a[1] * b[0] + a[3] * b[1], a[0] * b[2] + a[2] * b[3],
    a[1] * b[2] + a[3] * b[3], a[0] * b[4] + a[2] * b[5] + a[4], a[1] * b[4] + a[3] * b[5] + a[5]];
  const mpt = (m, x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const mscale = (m) => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1e-9;
  const col255 = (a) => (a && a.length >= 3 ? [a[0] / 255, a[1] / 255, a[2] / 255] : [0, 0, 0]);
  const colInt = (c) => (Math.round(clamp(c[0], 0, 1) * 255) << 16) | (Math.round(clamp(c[1], 0, 1) * 255) << 8) | Math.round(clamp(c[2], 0, 1) * 255);

  /* ---------- geometry helpers ---------- */
  function bez(p0, c1, c2, p3, t) {
    const u = 1 - t, a = u * u * u, b = 3 * u * u * t, c = 3 * u * t * t, d = t * t * t;
    return [a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1]];
  }
  function flatBez(p0, c1, c2, p3, out, tol, dep) {
    dep = dep || 0;
    const dx = p3[0] - p0[0], dy = p3[1] - p0[1], L = Math.hypot(dx, dy);
    let flat;
    if (L < 1e-9) flat = Math.max(Math.hypot(c1[0] - p0[0], c1[1] - p0[1]), Math.hypot(c2[0] - p0[0], c2[1] - p0[1])) < tol;
    else flat = Math.max(Math.abs(dy * (c1[0] - p0[0]) - dx * (c1[1] - p0[1])), Math.abs(dy * (c2[0] - p0[0]) - dx * (c2[1] - p0[1]))) / L < tol;
    if (flat || dep >= 14) { out.push(p3); return; }
    const m = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const p01 = m(p0, c1), p12 = m(c1, c2), p23 = m(c2, p3), a = m(p01, p12), b = m(p12, p23), mid = m(a, b);
    flatBez(p0, p01, a, mid, out, tol, dep + 1); flatBez(mid, b, p23, p3, out, tol, dep + 1);
  }
  function circ3(a, b, c) {
    const d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (Math.abs(d) < 1e-12) return null;
    const a2 = a[0] * a[0] + a[1] * a[1], b2 = b[0] * b[0] + b[1] * b[1], c2 = c[0] * c[0] + c[1] * c[1];
    const ux = (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d;
    const uy = (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d;
    return { cx: ux, cy: uy, r: Math.hypot(a[0] - ux, a[1] - uy) };
  }
  const norm2pi = (a) => ((a % TAU) + TAU) % TAU;
  /* Is the cubic a true circular arc? returns {cx,cy,r,sweep(rad, +ccw)} or null */
  function bezArc(p0, c1, c2, p3, tol) {
    if (Math.hypot(p3[0] - p0[0], p3[1] - p0[1]) < 1e-6) return null;
    const pm = bez(p0, c1, c2, p3, 0.5), f = circ3(p0, pm, p3);
    if (!f || f.r > 1e5) return null;
    const t2 = tol + f.r * 6e-4;
    for (let i = 1; i < 10; i++) {
      const q = bez(p0, c1, c2, p3, i / 10);
      if (Math.abs(Math.hypot(q[0] - f.cx, q[1] - f.cy) - f.r) > t2) return null;
    }
    // control polygon must not bulge away (rejects S-curves that happen to pass 3 points)
    const a0 = Math.atan2(p0[1] - f.cy, p0[0] - f.cx), a1 = Math.atan2(p3[1] - f.cy, p3[0] - f.cx), am = Math.atan2(pm[1] - f.cy, pm[0] - f.cx);
    const s = norm2pi(a1 - a0), sm = norm2pi(am - a0);
    const sweep = sm < s ? s : -(TAU - s);
    if (Math.abs(sweep) < 1e-5 || Math.abs(sweep) > Math.PI * 1.02) return null;
    return { cx: f.cx, cy: f.cy, r: f.r, sweep };
  }
  function collinear(p0, c1, c2, p3, tol) {
    const dx = p3[0] - p0[0], dy = p3[1] - p0[1], L = Math.hypot(dx, dy);
    if (L < 1e-9) return false;
    for (const c of [c1, c2]) {
      if (Math.abs(dy * (c[0] - p0[0]) - dx * (c[1] - p0[1])) / L > tol) return false;
      const t = ((c[0] - p0[0]) * dx + (c[1] - p0[1]) * dy) / (L * L);
      if (t < -0.01 || t > 1.01) return false;
    }
    return true;
  }
  function polyArea(pts) { let a = 0; for (let i = 0, n = pts.length; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; }
  function inPoly(pt, pts) {
    let ins = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a[1] > pt[1]) !== (b[1] > pt[1]) && pt[0] < ((b[0] - a[0]) * (pt[1] - a[1])) / (b[1] - a[1]) + a[0]) ins = !ins;
    }
    return ins;
  }
  function winding(pt, pts) {
    let w = 0;
    for (let i = 0, n = pts.length; i < n; i++) {
      const a = pts[i], b = pts[(i + 1) % n];
      if (a[1] <= pt[1]) { if (b[1] > pt[1] && (b[0] - a[0]) * (pt[1] - a[1]) - (pt[0] - a[0]) * (b[1] - a[1]) > 0) w++; }
      else if (b[1] <= pt[1] && (b[0] - a[0]) * (pt[1] - a[1]) - (pt[0] - a[0]) * (b[1] - a[1]) < 0) w--;
    }
    return w;
  }
  const bboxOf = (pts) => { let x0 = 1e30, y0 = 1e30, x1 = -1e30, y1 = -1e30; for (const p of pts) { if (p[0] < x0) x0 = p[0]; if (p[0] > x1) x1 = p[0]; if (p[1] < y0) y0 = p[1]; if (p[1] > y1) y1 = p[1]; } return [x0, y0, x1, y1]; };

  /* ---------- subpath → flat points ---------- */
  function subPts(sub, tol) {
    const pts = [sub.start];
    let cur = sub.start;
    for (const s of sub.segs) {
      if (s.t === 'L') pts.push(s.p);
      else flatBez(cur, s.c1, s.c2, s.p, pts, tol);
      cur = s.p;
    }
    return dedupe(pts, sub.closed);
  }
  function dedupe(pts, closed) {
    const out = [];
    for (const q of pts) { const l = out[out.length - 1]; if (!l || Math.abs(q[0] - l[0]) > 1e-6 || Math.abs(q[1] - l[1]) > 1e-6) out.push(q); }
    if (closed && out.length > 2) { const a = out[0], b = out[out.length - 1]; if (Math.abs(a[0] - b[0]) < 1e-6 && Math.abs(a[1] - b[1]) < 1e-6) out.pop(); }
    return out;
  }
  /* subpath → vertices with bulges (true arcs kept), [{x,y,b}] ; info about arc-only paths */
  function subVerts(sub, tol) {
    const v = [{ x: sub.start[0], y: sub.start[1], b: 0 }];
    let cur = sub.start, arcs = [], allArc = sub.segs.length > 0;
    for (const s of sub.segs) {
      if (s.t === 'L') { v.push({ x: s.p[0], y: s.p[1], b: 0 }); allArc = false; }
      else if (collinear(cur, s.c1, s.c2, s.p, tol * 0.5)) { v.push({ x: s.p[0], y: s.p[1], b: 0 }); allArc = false; }
      else {
        const a = bezArc(cur, s.c1, s.c2, s.p, tol);
        if (a) { v[v.length - 1].b = Math.tan(a.sweep / 4); v.push({ x: s.p[0], y: s.p[1], b: 0 }); arcs.push(a); }
        else { const fp = []; flatBez(cur, s.c1, s.c2, s.p, fp, tol); for (const q of fp) v.push({ x: q[0], y: q[1], b: 0 }); allArc = false; }
      }
      cur = s.p;
    }
    // drop zero-length steps
    const out = [];
    for (const q of v) { const l = out[out.length - 1]; if (l && Math.abs(q.x - l.x) < 1e-6 && Math.abs(q.y - l.y) < 1e-6) { if (q.b) l.b = q.b; continue; } out.push(q); }
    let closed = !!sub.closed;
    if (out.length > 2) { const a = out[0], b = out[out.length - 1]; if (Math.abs(a.x - b.x) < 1e-6 && Math.abs(a.y - b.y) < 1e-6) { out.pop(); closed = true; } }
    return { v: out, closed, arcs: allArc ? arcs : null };
  }

  /* ---------- clipping ---------- */
  function makeClip(subs, eo, tol) {
    const loops = subs.map((s) => subPts({ start: s.start, segs: s.segs, closed: true }, tol)).filter((l) => l.length >= 3);
    if (!loops.length) return null;
    const all = [].concat(...loops), bb = bboxOf(all);
    let convex = false;
    if (loops.length === 1) {
      const L = loops[0]; let sgn = 0; convex = true;
      for (let i = 0, n = L.length; i < n && convex; i++) {
        const a = L[i], b = L[(i + 1) % n], c = L[(i + 2) % n];
        const cr = (b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]);
        if (Math.abs(cr) < 1e-9) continue;
        if (!sgn) sgn = Math.sign(cr); else if (Math.sign(cr) !== sgn) convex = false;
      }
      if (convex && polyArea(L) < 0) loops[0] = L.slice().reverse();
    }
    return { loops, eo, bb, convex };
  }
  const clipInside = (clip, p) => {
    if (p[0] < clip.bb[0] || p[0] > clip.bb[2] || p[1] < clip.bb[1] || p[1] > clip.bb[3]) return false;
    if (clip.eo) { let c = 0; for (const l of clip.loops) if (inPoly(p, l)) c++; return c % 2 === 1; }
    let w = 0; for (const l of clip.loops) w += winding(p, l); return w !== 0;
  };
  /* bbox relation to clip: 0 = fully inside (no clip needed), 1 = partial, 2 = fully outside */
  function clipRelation(clip, bb) {
    if (bb[2] < clip.bb[0] || bb[0] > clip.bb[2] || bb[3] < clip.bb[1] || bb[1] > clip.bb[3]) return 2;
    if (clip.convex) {
      const L = clip.loops[0];
      const corners = [[bb[0], bb[1]], [bb[2], bb[1]], [bb[2], bb[3]], [bb[0], bb[3]]];
      let ins = 0; for (const c of corners) if (inPoly(c, L)) ins++;
      if (ins === 4) return 0;
    }
    return 1;
  }
  function segHits(a, b, clip) {
    const ts = [];
    for (const L of clip.loops) for (let i = 0, n = L.length; i < n; i++) {
      const p = L[i], q = L[(i + 1) % n];
      const rx = b[0] - a[0], ry = b[1] - a[1], sx = q[0] - p[0], sy = q[1] - p[1];
      const den = rx * sy - ry * sx;
      if (Math.abs(den) < 1e-12) continue;
      const t = ((p[0] - a[0]) * sy - (p[1] - a[1]) * sx) / den, u = ((p[0] - a[0]) * ry - (p[1] - a[1]) * rx) / den;
      if (t > 1e-9 && t < 1 - 1e-9 && u >= -1e-9 && u <= 1 + 1e-9) ts.push(t);
    }
    return ts.sort((x, y) => x - y);
  }
  /* polyline → list of polylines inside clip */
  function clipPolyline(pts, closed, clip) {
    const P = closed ? pts.concat([pts[0]]) : pts, out = [];
    let run = null;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], ts = [0].concat(segHits(a, b, clip), [1]);
      for (let k = 0; k < ts.length - 1; k++) {
        const t0 = ts[k], t1 = ts[k + 1]; if (t1 - t0 < 1e-12) continue;
        const q0 = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], q1 = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
        const mid = [(q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2];
        if (clipInside(clip, mid)) { if (!run) run = [q0]; run.push(q1); }
        else if (run) { out.push(run); run = null; }
      }
    }
    if (run) out.push(run);
    if (closed && out.length > 1) { // join wrap-around piece
      const f = out[0], l = out[out.length - 1];
      if (Math.abs(f[0][0] - l[l.length - 1][0]) < 1e-9 && Math.abs(f[0][1] - l[l.length - 1][1]) < 1e-9 && Math.abs(pts[0][0] - f[0][0]) < 1e-9 && Math.abs(pts[0][1] - f[0][1]) < 1e-9) { out[0] = l.concat(f.slice(1)); out.pop(); }
    }
    return out;
  }
  function clipPolygonConvex(poly, clipLoop) {
    let out = poly;
    for (let i = 0, n = clipLoop.length; i < n && out.length; i++) {
      const A = clipLoop[i], B = clipLoop[(i + 1) % n], inp = out; out = [];
      const side = (p) => (B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0]);
      for (let j = 0; j < inp.length; j++) {
        const P = inp[j], Q = inp[(j + 1) % inp.length], sp = side(P), sq = side(Q);
        if (sp >= 0) out.push(P);
        if ((sp >= 0) !== (sq >= 0)) { const t = sp / (sp - sq); out.push([P[0] + (Q[0] - P[0]) * t, P[1] + (Q[1] - P[1]) * t]); }
      }
    }
    return out.length >= 3 ? out : null;
  }

  /* ---------- dashes ---------- */
  function dashSplit(pts, closed, pattern, phase) {
    const P = closed ? pts.concat([pts[0]]) : pts, segs = [];
    if (!pattern.length || pattern.reduce((s, v) => s + v, 0) <= 1e-9) return [P];
    let pi = 0, rem = pattern[0], on = true, d = phase || 0;
    const total = pattern.reduce((s, v) => s + v, 0) * (pattern.length % 2 ? 2 : 1);
    d = d % total;
    while (d > 1e-12) { if (d >= rem) { d -= rem; pi = (pi + 1) % pattern.length; rem = pattern[pi]; on = !on; } else { rem -= d; d = 0; } }
    let run = null;
    for (let i = 0; i < P.length - 1; i++) {
      const a = P[i], b = P[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L < 1e-12) continue;
      let t = 0;
      while (t < L - 1e-12) {
        const step = Math.min(rem, L - t), q1 = [a[0] + (b[0] - a[0]) * (t + step) / L, a[1] + (b[1] - a[1]) * (t + step) / L];
        if (on) { if (!run) run = [[a[0] + (b[0] - a[0]) * t / L, a[1] + (b[1] - a[1]) * t / L]]; run.push(q1); }
        t += step; rem -= step;
        if (rem <= 1e-12) { if (on && run) { segs.push(run); run = null; } pi = (pi + 1) % pattern.length; rem = pattern[pi]; on = !on; if (rem <= 1e-12 && on) { /* zero-length dash = dot */ } }
      }
    }
    if (run) segs.push(run);
    return segs;
  }

  /* ---------- operator-list interpreter ---------- */
  async function extractPage(page, OPS) {
    const vp = page.getViewport({ scale: 1 });
    const ops = await page.getOperatorList();
    const view = page.view; // [x0,y0,x1,y1]
    const base = [1, 0, 0, 1, -view[0], -view[1]];
    const rot = ((page.rotate || 0) % 360 + 360) % 360;
    let rm = [1, 0, 0, 1, 0, 0];
    const W0 = view[2] - view[0], H0 = view[3] - view[1];
    if (rot === 90) rm = [0, -1, 1, 0, 0, W0]; else if (rot === 180) rm = [-1, 0, 0, -1, W0, H0]; else if (rot === 270) rm = [0, 1, -1, 0, H0, 0];
    const fontInfo = (name) => { try { if (page.commonObjs.has(name)) return page.commonObjs.get(name); } catch (e) { /* not loaded */ } return null; };
    // the page edge clips like any clip path: geometry plotted beyond the sheet is invisible in the PDF
    const W = vp.width, H = vp.height;
    const pageClip = makeClip([{ start: [0, 0], segs: [{ t: 'L', p: [W, 0] }, { t: 'L', p: [W, H] }, { t: 'L', p: [0, H] }], closed: true }], false, 0.01);
    const res = interpretOps(ops, OPS, mmul(rm, base), fontInfo, pageClip);
    res.width = W; res.height = H;
    return res;
  }

  function interpretOps(ops, OPS, ctm0, fontInfo, pageClip) {
    const TOL = 0.01;
    let st = { ctm: ctm0.slice(), lw: 1, sc: [0, 0, 0], fc: [0, 0, 0], dash: null, clips: pageClip ? [pageClip] : [],
      font: null, fsize: 0, tc: 0, tw: 0, th: 1, tl: 0, trise: 0, tmode: 0 };
    const stack = [];
    let subs = [], cur = null, cpt = null, pendingClip = null;
    let tm = [1, 0, 0, 1, 0, 0], tx = 0, ty = 0, lx = 0, ly = 0;
    const paths = [], texts = [];
    let imgCount = 0, order = 0;
    const P = (x, y) => mpt(st.ctm, x, y);
    const copyState = () => Object.assign({}, st, { ctm: st.ctm.slice(), sc: st.sc.slice(), fc: st.fc.slice(), clips: st.clips.slice() });
    function moveTo(x, y) { cpt = P(x, y); cur = { start: cpt, segs: [], closed: false }; subs.push(cur); }
    function ensure(x, y) { if (cur) return; if (cpt) { cur = { start: cpt, segs: [], closed: false }; subs.push(cur); } else moveTo(x, y); }
    function finish(stroke, fill, eo) {
      if (subs.length && (stroke || fill)) {
        const s = mscale(st.ctm);
        paths.push({ subs: subs.filter((q) => q.segs.length), stroke, fill, eo,
          lw: st.lw * s, sc: st.sc.slice(), fc: st.fc.slice(), dash: st.dash ? { a: st.dash[0].map((v) => v * s), p: (st.dash[1] || 0) * s } : null,
          clips: st.clips.slice(), order: order++ });
      }
      if (pendingClip && subs.length) {
        const c = makeClip(subs, pendingClip === 'eo', TOL);
        if (c) st.clips = st.clips.concat([c]);
      }
      pendingClip = null; subs = []; cur = null; cpt = null;
    }
    function showText(glyphs) {
      const f = st.font ? fontInfo(st.font) : null;
      const fm = (f && f.fontMatrix) || [0.001, 0, 0, 0.001, 0, 0];
      const vertical = !!(f && f.vertical);
      const fname = (f && (f.name || f.loadedName)) || st.fontName || 'Helvetica';
      const size = st.fsize, wscale = size * fm[0], spacingDir = vertical ? 1 : -1;
      const runs = []; let run = null, x = 0;
      const flush = () => { if (run && run.str.trim()) runs.push(run); run = null; };
      for (const g of glyphs) {
        if (typeof g === 'number') {
          const dx = spacingDir * g * size / 1000;
          if (Math.abs(g) > 1500) flush();
          x += dx; continue;
        }
        const spacing = (g.isSpace ? st.tw : 0) + st.tc;
        const adv = (g.width || 0) * wscale + spacing;
        if (!run) run = { x0: x, str: '' };
        run.str += g.unicode || g.fontChar || '';
        x += adv; run.x1 = x;
      }
      flush();
      const M = mmul(st.ctm, tm);
      for (const r of runs) {
        const o = mpt(M, tx + r.x0 * st.th, ty + st.trise);
        const e = mpt(M, tx + r.x1 * st.th, ty + st.trise);
        const upv = [M[2], M[3]], up = Math.hypot(upv[0], upv[1]);
        const dirv = [e[0] - o[0], e[1] - o[1]];
        const rot = Math.atan2(M[1], M[0]) * R2D;
        const sx = Math.hypot(M[0], M[1]);
        texts.push({ str: r.str, x: o[0], y: o[1], size: size * up, rot, hscale: st.th * (sx / (up || 1)),
          adv: Math.hypot(dirv[0], dirv[1]), font: fname, mode: st.tmode, color: st.fc.slice(), clips: st.clips.slice(), order: order++,
          ux: upv[0] / (up || 1), uy: upv[1] / (up || 1) });
      }
      tx += x * st.th;
    }
    function handle(fn, a) {
      switch (fn) {
        case OPS.save: stack.push({ st: copyState(), tm: tm.slice() }); break;
        case OPS.restore: { const s = stack.pop(); if (s) st = s.st; break; }
        case OPS.transform: st.ctm = mmul(st.ctm, a); break;
        case OPS.paintFormXObjectBegin: stack.push({ st: copyState(), tm: tm.slice() }); if (a && a[0] && a[0].length === 6) st.ctm = mmul(st.ctm, a[0]); break;
        case OPS.paintFormXObjectEnd: { const s = stack.pop(); if (s) st = s.st; break; }
        case OPS.moveTo: moveTo(a[0], a[1]); break;
        case OPS.lineTo: ensure(a[0], a[1]); cpt = P(a[0], a[1]); cur.segs.push({ t: 'L', p: cpt }); break;
        case OPS.curveTo: ensure(a[0], a[1]); { const p = P(a[4], a[5]); cur.segs.push({ t: 'C', c1: P(a[0], a[1]), c2: P(a[2], a[3]), p }); cpt = p; } break;
        case OPS.curveTo2: ensure(a[0], a[1]); { const p = P(a[2], a[3]); cur.segs.push({ t: 'C', c1: cpt, c2: P(a[0], a[1]), p }); cpt = p; } break;
        case OPS.curveTo3: ensure(a[0], a[1]); { const p = P(a[2], a[3]); cur.segs.push({ t: 'C', c1: P(a[0], a[1]), c2: p, p }); cpt = p; } break;
        case OPS.rectangle: {
          const [x, y, w, h] = a; moveTo(x, y);
          cur.segs.push({ t: 'L', p: P(x + w, y) }, { t: 'L', p: P(x + w, y + h) }, { t: 'L', p: P(x, y + h) }, { t: 'L', p: P(x, y) });
          cur.closed = true; cpt = P(x, y); cur = null; break;
        }
        case OPS.closePath: if (cur) { cur.closed = true; cpt = cur.start; cur = null; } break;
        case OPS.stroke: finish(true, false, false); break;
        case OPS.closeStroke: if (cur) cur.closed = true; finish(true, false, false); break;
        case OPS.fill: finish(false, true, false); break;
        case OPS.eoFill: finish(false, true, true); break;
        case OPS.fillStroke: finish(true, true, false); break;
        case OPS.eoFillStroke: finish(true, true, true); break;
        case OPS.closeFillStroke: if (cur) cur.closed = true; finish(true, true, false); break;
        case OPS.closeEOFillStroke: if (cur) cur.closed = true; finish(true, true, true); break;
        case OPS.endPath: finish(false, false, false); break;
        case OPS.clip: pendingClip = 'nz'; break;
        case OPS.eoClip: pendingClip = 'eo'; break;
        case OPS.setLineWidth: st.lw = a[0]; break;
        case OPS.setDash: st.dash = a && a[0] && a[0].length ? [Array.from(a[0]), a[1] || 0] : null; break;
        case OPS.setGState:
          for (const [k, v] of a[0] || []) { if (k === 'LW') st.lw = v; else if (k === 'D') st.dash = v && v[0] && v[0].length ? [Array.from(v[0]), v[1] || 0] : null; }
          break;
        case OPS.setStrokeRGBColor: st.sc = col255(a); break;
        case OPS.setFillRGBColor: st.fc = col255(a); break;
        case OPS.beginText: tm = [1, 0, 0, 1, 0, 0]; tx = ty = lx = ly = 0; break;
        case OPS.setFont: st.font = a[0]; st.fsize = a[1]; if (st.fsize < 0) st.fsize = -st.fsize; break;
        case OPS.setCharSpacing: st.tc = a[0]; break;
        case OPS.setWordSpacing: st.tw = a[0]; break;
        case OPS.setHScale: st.th = a[0] / 100; break;
        case OPS.setLeading: st.tl = -a[0]; break;
        case OPS.setTextRise: st.trise = a[0]; break;
        case OPS.setTextRenderingMode: st.tmode = a[0]; break;
        case OPS.moveText: tx = lx += a[0]; ty = ly += a[1]; break;
        case OPS.setLeadingMoveText: st.tl = a[1]; tx = lx += a[0]; ty = ly += a[1]; break;
        case OPS.setTextMatrix: tm = [a[0], a[1], a[2], a[3], a[4], a[5]]; tx = lx = 0; ty = ly = 0; break;
        case OPS.nextLine: tx = lx += 0; ty = ly += st.tl; break;
        case OPS.showText: if (a && a[0]) showText(a[0]); break;
        case OPS.paintImageXObject: case OPS.paintInlineImageXObject: case OPS.paintImageMaskXObject: imgCount++; break;
        case OPS.constructPath: {
          const [codes, co] = a; let k = 0;
          for (const oc of codes) {
            if (oc === OPS.moveTo || oc === OPS.lineTo) handle(oc, [co[k++], co[k++]]);
            else if (oc === OPS.curveTo) handle(oc, [co[k++], co[k++], co[k++], co[k++], co[k++], co[k++]]);
            else if (oc === OPS.curveTo2 || oc === OPS.curveTo3) handle(oc, [co[k++], co[k++], co[k++], co[k++]]);
            else if (oc === OPS.rectangle) handle(oc, [co[k++], co[k++], co[k++], co[k++]]);
            else if (oc === OPS.closePath) handle(oc, []);
          }
          break;
        }
        default: break;
      }
    }
    for (let i = 0; i < ops.fnArray.length; i++) { try { handle(ops.fnArray[i], ops.argsArray[i]); } catch (e) { /* skip bad op */ } }
    return { paths, texts, imgCount };
  }

  /* ---------- paths + texts → entities ---------- */
  const LW_STD = [0, 5, 9, 13, 15, 18, 20, 25, 30, 35, 40, 50, 53, 60, 70, 80, 90, 100, 106, 120, 140, 158, 200, 211];
  function lwEnum(lwPt) {
    if (!(lwPt > 0)) return 0;
    const v = lwPt * 25.4 / 72 * 100; let best = 0, bd = 1e9;
    for (const s of LW_STD) { const d = Math.abs(s - v); if (d < bd) { bd = d; best = s; } }
    return best;
  }
  const lwLayer = (lw) => 'PDF-LW-' + (lw / 100).toFixed(2);

  /* oriented box of a hidden/visible text run, in page space */
  function textBox(t) {
    const ux = t.ux, uy = t.uy, dx = uy, dy = -ux; // baseline direction (perpendicular to up, right-handed)
    const r = (t.rot) / R2D, bx = Math.cos(r), by = Math.sin(r);
    const L = t.adv, h = t.size;
    return { o: [t.x, t.y], b: [bx, by], u: [ux, uy], L, h, dx, dy };
  }
  const inTextBox = (tb, p, padL, padH) => {
    const vx = p[0] - tb.o[0], vy = p[1] - tb.o[1];
    const s = vx * tb.b[0] + vy * tb.b[1], v = vx * tb.u[0] + vy * tb.u[1];
    return s >= -padL && s <= tb.L + padL && v >= -0.35 * tb.h - padH && v <= 1.05 * tb.h + padH;
  };

  function buildEntities(pd, opt) {
    const tol = opt.tol || 0.02;
    const ents = [];
    const stats = { LINE: 0, ARC: 0, CIRCLE: 0, LWPOLYLINE: 0, HATCH: 0, TEXT: 0 };
    const hidden = pd.texts.filter((t) => t.mode === 3 || t.mode === 7);
    const visible = pd.texts.filter((t) => !(t.mode === 3 || t.mode === 7));
    const tboxes = hidden.map(textBox);
    // spatial grid of hidden text boxes for glyph classification
    const G = 24, grid = new Map();
    tboxes.forEach((tb, i) => {
      const ex = [tb.o, [tb.o[0] + tb.b[0] * tb.L, tb.o[1] + tb.b[1] * tb.L], [tb.o[0] + tb.u[0] * tb.h, tb.o[1] + tb.u[1] * tb.h],
        [tb.o[0] + tb.b[0] * tb.L + tb.u[0] * tb.h, tb.o[1] + tb.b[1] * tb.L + tb.u[1] * tb.h]];
      const bb = bboxOf(ex);
      for (let gx = Math.floor((bb[0] - tb.h) / G); gx <= Math.floor((bb[2] + tb.h) / G); gx++)
        for (let gy = Math.floor((bb[1] - tb.h) / G); gy <= Math.floor((bb[3] + tb.h) / G); gy++) {
          const k = gx + ',' + gy; if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i);
        }
    });
    const findText = (bb) => {
      const c = [(bb[0] + bb[2]) / 2, (bb[1] + bb[3]) / 2], k = Math.floor(c[0] / G) + ',' + Math.floor(c[1] / G);
      for (const i of grid.get(k) || []) {
        const tb = tboxes[i];
        if (Math.max(bb[2] - bb[0], bb[3] - bb[1]) > tb.h * 2.2) continue;
        if (inTextBox(tb, c, tb.h * 0.6, tb.h * 0.15)) return i;
      }
      return -1;
    };
    const glyphsOf = new Map(); // hidden text index → glyph hatch entities

    const pathBBox = (subs) => { const pts = []; for (const s of subs) { pts.push(s.start); for (const g of s.segs) { pts.push(g.p); if (g.t === 'C') pts.push(g.c1, g.c2); } } return bboxOf(pts); };

    for (const p of pd.paths) {
      if (!p.subs.length) continue;
      const bb = pathBBox(p.subs);
      let needClip = [], dropped = false;
      for (const c of p.clips) { const r = clipRelation(c, bb); if (r === 2) { dropped = true; break; } if (r === 1) needClip.push(c); }
      if (dropped) continue;

      /* ----- fill → HATCH ----- */
      if (p.fill) {
        const color = colInt(p.fc);
        let loops; // [{v:[{x,y,b}], flat:[[x,y]]}]
        if (needClip.length) {
          loops = [];
          for (const s of p.subs) {
            let polys = [subPts(Object.assign({}, s, { closed: true }), tol * 0.5)];
            for (const c of needClip) {
              const nx = [];
              for (const poly of polys) {
                if (c.convex) { const r = clipPolygonConvex(poly, c.loops[0]); if (r) nx.push(r); }
                else { const bc = bboxOf(poly); if (clipInside(c, [(bc[0] + bc[2]) / 2, (bc[1] + bc[3]) / 2])) nx.push(poly); }
              }
              polys = nx;
            }
            for (const poly of polys) if (poly.length >= 3) loops.push({ v: poly.map((q) => ({ x: q[0], y: q[1], b: 0 })), flat: poly });
          }
        } else {
          loops = p.subs.map((s) => { const r = subVerts(Object.assign({}, s, { closed: true }), tol); return { v: r.v, flat: subPts(Object.assign({}, s, { closed: true }), tol) }; })
            .filter((l) => l.v.length >= 2 && l.flat.length >= 3);
        }
        loops = loops.filter((l) => Math.abs(polyArea(l.flat)) > 1e-7);
        if (loops.length) {
          const groups = p.eo || loops.length === 1 ? [loops] : nonzeroGroups(loops);
          for (const g of groups) {
            // classify each glyph hatch on its own box: one PDF fill path often carries a whole word
            const gbb = bboxOf([].concat(...g.map((l) => l.flat)));
            const ti = findText(gbb);
            const e = { t: 'HATCH', loops: g.map((l) => l.v), color, layer: ti >= 0 ? 'PDF-TEXT-GLYPHS' : 'PDF-FILL', order: p.order, bb: gbb };
            ents.push(e); stats.HATCH++;
            if (ti >= 0) { if (!glyphsOf.has(ti)) glyphsOf.set(ti, []); glyphsOf.get(ti).push(e); }
          }
        }
      }

      /* ----- stroke → LINE / ARC / CIRCLE / LWPOLYLINE ----- */
      if (p.stroke) {
        const color = colInt(p.sc), lw = lwEnum(p.lw), layer = lwLayer(lw);
        const base = { color, lw, layer, order: p.order };
        const dashed = p.dash && p.dash.a.length && p.dash.a.reduce((s, v) => s + v, 0) > 1e-6;
        for (const s of p.subs) {
          if (!dashed && !needClip.length) { emitVerts(subVerts(s, tol), base, ents, stats); continue; }
          let pieces = dashed ? dashSplit(subPts(s, tol * 0.5), s.closed, p.dash.a, p.dash.p) : [subPts(s, tol * 0.5)];
          let closedFlag = !dashed && s.closed;
          for (const c of needClip) { const nx = []; for (const pc of pieces) nx.push(...clipPolyline(pc, closedFlag, c)); pieces = nx; closedFlag = false; }
          for (const pc of pieces) {
            const pts = dedupe(pc, closedFlag);
            if (pts.length < 2) continue;
            emitVerts({ v: pts.map((q) => ({ x: q[0], y: q[1], b: 0 })), closed: closedFlag, arcs: null }, base, ents, stats);
          }
        }
      }
    }

    /* ----- text ----- */
    const cap = opt.cap || 0.72;
    const textEnt = (t, str, x, y, h, wf, font, layer, color) => {
      const fmeta = fontMeta(font);
      return { t: 'TEXT', text: str, x, y, h, rot: t.rot, w: clamp(wf, 0.05, 20), style: fmeta.styleKey, fontFile: fmeta.fontFile, family: fmeta.family,
        layer, color, order: t.order, size: t.size };
    };
    const clippedAway = (t) => {
      const tbb = bboxOf([[t.x, t.y], [t.x + t.ux * t.size, t.y + t.uy * t.size]]);
      for (const c of t.clips) if (clipRelation(c, tbb) === 2) return true;
      return false;
    };
    for (const t of visible) {
      if (clippedAway(t)) continue;
      ents.push(textEnt(t, t.str, t.x, t.y, t.size * cap, t.hscale, t.font, 'PDF-TEXT', colInt(t.color))); stats.TEXT++;
    }
    // hidden (searchable) text: either a layer that is OFF, or real editable TEXT replacing the glyph outlines
    hidden.forEach((t, i) => {
      if (clippedAway(t)) return;
      const glyphs = glyphsOf.get(i) || [];
      if (opt.textMode === 'editable' && glyphs.length) {
        for (const g of glyphs) g.dead = true;
        // cap height: dominant glyph height measured across the baseline
        const tb = tboxes[i], hs = [];
        let s0 = 1e30, s1 = -1e30, v0 = 1e30;
        for (const g of glyphs) for (const L of g.loops) for (const q of L) {
          const vx = q.x - tb.o[0], vy = q.y - tb.o[1], s = vx * tb.b[0] + vy * tb.b[1], v = vx * tb.u[0] + vy * tb.u[1];
          if (s < s0) s0 = s; if (s > s1) s1 = s; if (v < v0) v0 = v;
        }
        for (const g of glyphs) { let lo = 1e30, hi = -1e30; for (const L of g.loops) for (const q of L) { const v = (q.x - tb.o[0]) * tb.u[0] + (q.y - tb.o[1]) * tb.u[1]; if (v < lo) lo = v; if (v > hi) hi = v; } hs.push([hi, lo]); }
        hs.sort((a, b) => b[0] - a[0]);
        const top = hs[Math.min(hs.length - 1, Math.floor(hs.length * 0.3))][0];
        const H = Math.max(top, t.size * 0.3);
        const x = tb.o[0] + tb.b[0] * s0, y = tb.o[1] + tb.b[1] * s0;
        const target = Math.max(s1 - s0, 1e-6);
        const nat = (opt.measure && opt.measure(t.str, opt.editFontFamily || 'Century Gothic', H)) || t.adv / t.hscale * (H / (t.size * 0.718));
        const e = textEnt(t, t.str, x, y, H, target / nat, opt.editFont || 'CenturyGothic', 'PDF-TEXT', colInt(t.color));
        ents.push(e); stats.TEXT++;
      } else if (opt.hiddenText !== false) {
        ents.push(textEnt(t, t.str, t.x, t.y, t.size * 0.718, t.hscale, t.font, 'PDF-TEXT-HIDDEN', 0)); stats.TEXT++;
      }
    });
    const out = ents.filter((e) => !e.dead);
    if (opt.textMode === 'editable') stats.HATCH = out.filter((e) => e.t === 'HATCH').length;
    out.sort((a, b) => a.order - b.order);
    return { ents: out, stats };
  }

  function nonzeroGroups(loops) {
    // Nonzero fill rule → odd-parity HATCHes. For each loop, sample a point just inside it and evaluate the
    // nonzero winding of the whole path there: filled → the loop is an outer boundary; empty → it is a hole.
    // Each outer boundary becomes its own hatch with the holes it directly contains (overlaps then union correctly).
    const n = loops.length, areas = loops.map((l) => polyArea(l.flat)), bbs = loops.map((l) => bboxOf(l.flat));
    const insidePt = (i) => {
      const L = loops[i].flat, sgn = Math.sign(areas[i]) || 1;
      let best = 0, bl = -1;
      for (let j = 0; j < L.length; j++) { const a = L[j], b = L[(j + 1) % L.length], d = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d > bl) { bl = d; best = j; } }
      const a = L[best], b = L[(best + 1) % L.length], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      const eps = Math.max(1e-4, Math.min(bl * 0.01, 0.01));
      return [m[0] - sgn * (b[1] - a[1]) / bl * eps, m[1] + sgn * (b[0] - a[0]) / bl * eps];
    };
    const windAt = (pt) => { let w = 0; for (let j = 0; j < n; j++) { const bb = bbs[j]; if (pt[0] < bb[0] || pt[0] > bb[2] || pt[1] < bb[1] || pt[1] > bb[3]) continue; w += winding(pt, loops[j].flat); } return w; };
    const filled = loops.map((l, i) => windAt(insidePt(i)) !== 0);
    const outers = [], holes = [];
    for (let i = 0; i < n; i++) (filled[i] ? outers : holes).push(i);
    const groups = outers.map((i) => ({ i, a: Math.abs(areas[i]), list: [loops[i]] }));
    for (const h of holes) {
      const HL = loops[h].flat, hb = bbs[h], step = Math.max(1, Math.floor(HL.length / 16));
      let best = null;
      for (const g of groups) {
        if (g.a <= Math.abs(areas[h])) continue;
        const bb = bbs[g.i]; if (hb[0] < bb[0] || hb[2] > bb[2] || hb[1] < bb[1] || hb[3] > bb[3]) continue;
        let all = true; // the hole must lie wholly inside its outer (an overlapping slash or tail must not claim it)
        for (let q = 0; q < HL.length && all; q += step) if (!inPoly(HL[q], loops[g.i].flat)) all = false;
        if (all && (!best || g.a < best.a)) best = g;
      }
      if (best) best.list.push(loops[h]);
    }
    // a filled loop that sits inside another filled loop's hole region is already its own group (island)
    return groups.map((g) => g.list);
  }

  function emitVerts(r, base, ents, stats) {
    const v = r.v;
    if (v.length < 2) return;
    if (r.arcs && r.arcs.length) {
      const a0 = r.arcs[0];
      const same = r.arcs.every((a) => Math.abs(a.cx - a0.cx) < 0.02 + a0.r * 1e-3 && Math.abs(a.cy - a0.cy) < 0.02 + a0.r * 1e-3 && Math.abs(a.r - a0.r) < 0.02 + a0.r * 1e-3);
      if (same) {
        const tot = r.arcs.reduce((s, a) => s + a.sweep, 0);
        const cx = r.arcs.reduce((s, a) => s + a.cx, 0) / r.arcs.length, cy = r.arcs.reduce((s, a) => s + a.cy, 0) / r.arcs.length;
        const rr = r.arcs.reduce((s, a) => s + a.r, 0) / r.arcs.length;
        if (Math.abs(Math.abs(tot) - TAU) < 0.01) { ents.push(Object.assign({ t: 'CIRCLE', cx, cy, r: rr }, base)); stats.CIRCLE++; return; }
        if (!r.closed && Math.abs(tot) < TAU) {
          const s = v[0], e = v[v.length - 1];
          let as = Math.atan2(s.y - cy, s.x - cx) * R2D, ae = Math.atan2(e.y - cy, e.x - cx) * R2D;
          if (tot < 0) { const t = as; as = ae; ae = t; }
          as = (as + 360) % 360; ae = (ae + 360) % 360;
          ents.push(Object.assign({ t: 'ARC', cx, cy, r: rr, a0: as, a1: ae }, base)); stats.ARC++; return;
        }
      }
    }
    if (v.length === 2 && !r.closed && !v[0].b) { ents.push(Object.assign({ t: 'LINE', x1: v[0].x, y1: v[0].y, x2: v[1].x, y2: v[1].y }, base)); stats.LINE++; return; }
    const verts = v.map((q) => ({ x: q.x, y: q.y, b: q.b }));
    if (!r.closed) verts[verts.length - 1].b = 0;
    ents.push(Object.assign({ t: 'LWPOLYLINE', v: verts, closed: !!r.closed }, base)); stats.LWPOLYLINE++;
  }

  /* ---------- fonts ---------- */
  const FONT_FILE_MAP = { helvetica: ['ARIAL.TTF', 'Arial'], arial: ['ARIAL.TTF', 'Arial'], arialmt: ['ARIAL.TTF', 'Arial'], times: ['TIMES.TTF', 'Times New Roman'],
    timesnewroman: ['TIMES.TTF', 'Times New Roman'], timesroman: ['TIMES.TTF', 'Times New Roman'], courier: ['COUR.TTF', 'Courier New'], couriernew: ['COUR.TTF', 'Courier New'],
    centurygothic: ['GOTHIC.TTF', 'Century Gothic'], gothic: ['GOTHIC.TTF', 'Century Gothic'], calibri: ['CALIBRI.TTF', 'Calibri'], tahoma: ['TAHOMA.TTF', 'Tahoma'],
    verdana: ['VERDANA.TTF', 'Verdana'], symbol: ['SYMBOL.TTF', 'Symbol'], isocpeur: ['ISOCPEUR.TTF', 'ISOCPEUR'], romans: ['romans.shx', 'romans'] };
  function fontMeta(raw) {
    const nm = String(raw || 'Helvetica').replace(/^[A-Z]{6}\+/, '');
    const bold = /bold|black|heavy/i.test(nm), ital = /italic|oblique/i.test(nm);
    const base = nm.replace(/[-,]?(bold|italic|oblique|regular|black|heavy|light|medium|semibold|mt|ps)/gi, '').replace(/[-_\s]+$/, '') || nm;
    const lk = base.toLowerCase().replace(/[^a-z0-9]/g, '');
    const m = FONT_FILE_MAP[lk];
    let file = m ? m[0] : base.replace(/\s+/g, '').toUpperCase() + '.TTF', family = m ? m[1] : base;
    if (lk === 'centurygothic' || lk === 'gothic') file = bold ? (ital ? 'GOTHICBI.TTF' : 'GOTHICB.TTF') : (ital ? 'GOTHICI.TTF' : 'GOTHIC.TTF');
    else if (m && bold && file === 'ARIAL.TTF') file = ital ? 'ARIALBI.TTF' : 'ARIALBD.TTF';
    const key = ('PDF-' + family.replace(/[^A-Za-z0-9]/g, '') + (bold ? '-B' : '') + (ital ? '-I' : '')).toUpperCase().slice(0, 31);
    return { styleKey: key, fontFile: file, family, bold, ital };
  }

  /* ---------- DXF writer (structure copied from an ezdxf R2010 document) ---------- */
  let TEMPLATE = null;
  function setTemplate(s) { TEMPLATE = s.replace(/\r\n/g, '\n'); }
  const g = (code, val) => String(code).padStart(3, ' ') + '\n' + val + '\n';
  const num = (v) => { if (!Number.isFinite(v)) return '0.0'; const r = Math.round(v * 1e6) / 1e6; return Object.is(r, -0) ? '0.0' : (Number.isInteger(r) ? r.toFixed(1) : String(r)); };
  // control chars out; non-ASCII as \U+XXXX so no code-page/encoding mismatch can corrupt the file
  const sanitize = (s) => String(s).replace(/[\x00-\x1f\x7f]/g, ' ').replace(/[^\x00-\x7f]/g, (c) => (c.codePointAt(0) > 0xFFFF ? '?' : '\\U+' + c.charCodeAt(0).toString(16).toUpperCase().padStart(4, '0')));

  function buildDxf(sheets, opt) {
    if (!TEMPLATE) throw new Error('DXF template not loaded');
    const k = opt.units === 'mm' ? 25.4 / 72 : opt.units === 'pt' ? 1 : 1 / 72;
    let tpl = TEMPLATE;
    const seedM = tpl.match(/\$HANDSEED\n {2}5\n([0-9A-Fa-f]+)\n/);
    let h = parseInt(seedM[1], 16) + 16;
    const nh = () => (h++).toString(16).toUpperCase();
    const msr = tpl.match(/ {2}0\nBLOCK_RECORD\n {2}5\n([0-9A-F]+)\n330\n[0-9A-F]+\n100\nAcDbSymbolTableRecord\n100\nAcDbBlockTableRecord\n {2}2\n\*Model_Space\n/);
    const owner = msr[1];
    const lay0 = tpl.match(/ {2}0\nLAYER\n {2}5\n[0-9A-F]+\n330\n([0-9A-F]+)\n[\s\S]*?\n {2}2\n0\n[\s\S]*?390\n([0-9A-F]+)\n347\n([0-9A-F]+)\n/);
    const layerTable = lay0[1], plotStyle = lay0[2], material = lay0[3];
    const styleTable = tpl.match(/ {2}0\nTABLE\n {2}2\nSTYLE\n {2}5\n([0-9A-F]+)\n/)[1];

    const layers = new Map(), styles = new Map(), body = [];
    const useLayer = (name, lw) => { if (!layers.has(name)) layers.set(name, { lw: lw == null ? -3 : lw }); return name; };
    const off = new Set(opt.layersOff || []);
    off.add('PDF-TEXT-HIDDEN');
    if (opt.hiddenTextVisible) off.delete('PDF-TEXT-HIDDEN');
    const stats = { LINE: 0, ARC: 0, CIRCLE: 0, LWPOLYLINE: 0, HATCH: 0, TEXT: 0 };
    let ex0 = 1e30, ey0 = 1e30, ex1 = -1e30, ey1 = -1e30;
    const ext = (x, y) => { if (x < ex0) ex0 = x; if (x > ex1) ex1 = x; if (y < ey0) ey0 = y; if (y > ey1) ey1 = y; };
    const black = (c) => c === 0;
    const head = (type, e, lwOn) => {
      let s = g(0, type) + g(5, nh()) + g(330, owner) + g(100, 'AcDbEntity') + g(8, e.layer);
      if (!black(e.color) || opt.trueBlack) s += g(420, e.color);
      if (lwOn && e.lw != null) s += g(370, e.lw);
      return s;
    };
    let xoff = 0;
    sheets.forEach((pg, idx) => {
      const W = pg.width, H = pg.height, gap = opt.gap != null ? opt.gap : 72 * 2;
      const X = (x) => (x + xoff) * k, Y = (y) => y * k;
      ext(X(0), Y(0)); ext(X(W), Y(H));
      for (const e of pg.ents) {
        if (e.t === 'TEXT') {
          const sty = e.style; if (!styles.has(sty)) styles.set(sty, { file: e.fontFile, family: e.family });
          useLayer(e.layer);
          let s = head('TEXT', e, false) + g(100, 'AcDbText') + g(10, num(X(e.x))) + g(20, num(Y(e.y))) + g(30, '0.0') + g(40, num(e.h * k)) + g(1, sanitize(e.text));
          if (Math.abs(e.rot) > 1e-6) s += g(50, num(((e.rot % 360) + 360) % 360));
          if (Math.abs(e.w - 1) > 1e-4) s += g(41, num(e.w));
          s += g(7, sty) + g(100, 'AcDbText');
          body.push(s); stats.TEXT++; continue;
        }
        if (e.t === 'HATCH') {
          useLayer(e.layer);
          let s = head('HATCH', e, false) + g(100, 'AcDbHatch') + g(10, '0.0') + g(20, '0.0') + g(30, '0.0') + g(210, '0.0') + g(220, '0.0') + g(230, '1.0') +
            g(2, 'SOLID') + g(70, 1) + g(71, 0) + g(91, e.loops.length);
          for (const L of e.loops) {
            const hasB = L.some((q) => q.b);
            s += g(92, 3) + g(72, hasB ? 1 : 0) + g(73, 1) + g(93, L.length);
            for (const q of L) { s += g(10, num(X(q.x))) + g(20, num(Y(q.y))); if (hasB) s += g(42, num(q.b)); }
            s += g(97, 0);
          }
          s += g(75, 0) + g(76, 1) + g(98, 0);
          body.push(s); stats.HATCH++; continue;
        }
        useLayer(e.layer, e.lw);
        if (e.t === 'LINE') body.push(head('LINE', e, true) + g(100, 'AcDbLine') + g(10, num(X(e.x1))) + g(20, num(Y(e.y1))) + g(30, '0.0') + g(11, num(X(e.x2))) + g(21, num(Y(e.y2))) + g(31, '0.0'));
        else if (e.t === 'CIRCLE') body.push(head('CIRCLE', e, true) + g(100, 'AcDbCircle') + g(10, num(X(e.cx))) + g(20, num(Y(e.cy))) + g(30, '0.0') + g(40, num(e.r * k)));
        else if (e.t === 'ARC') body.push(head('ARC', e, true) + g(100, 'AcDbCircle') + g(10, num(X(e.cx))) + g(20, num(Y(e.cy))) + g(30, '0.0') + g(40, num(e.r * k)) + g(100, 'AcDbArc') + g(50, num(e.a0)) + g(51, num(e.a1)));
        else if (e.t === 'LWPOLYLINE') {
          let s = head('LWPOLYLINE', e, true) + g(100, 'AcDbPolyline') + g(90, e.v.length) + g(70, e.closed ? 1 : 0);
          for (const q of e.v) { s += g(10, num(X(q.x))) + g(20, num(Y(q.y))); if (q.b) s += g(42, num(q.b)); }
          body.push(s);
        } else continue;
        stats[e.t]++;
      }
      xoff += W + gap;
    });
    if (ex0 > ex1) { ex0 = ey0 = 0; ex1 = ey1 = 1; }

    // tables
    let lrec = '';
    for (const [name, d] of layers) {
      const offL = off.has(name);
      lrec += g(0, 'LAYER') + g(5, nh()) + g(330, layerTable) + g(100, 'AcDbSymbolTableRecord') + g(100, 'AcDbLayerTableRecord') + g(2, name) + g(70, 0) +
        g(62, offL ? -7 : 7) + g(6, 'Continuous') + (name === 'PDF-TEXT-HIDDEN' ? g(290, 0) : '') + g(370, d.lw) + g(390, plotStyle) + g(347, material);
    }
    let srec = '';
    for (const [name, d] of styles) {
      srec += g(0, 'STYLE') + g(5, nh()) + g(330, styleTable) + g(100, 'AcDbSymbolTableRecord') + g(100, 'AcDbTextStyleTableRecord') + g(2, name) + g(70, 0) +
        g(40, '0.0') + g(41, '1.0') + g(50, '0.0') + g(71, 0) + g(42, '0.2') + g(3, d.file) + g(4, '');
    }
    const insertBeforeEndtab = (src, tableName, rec, add) => {
      const start = src.indexOf('  0\nTABLE\n  2\n' + tableName + '\n');
      const end = src.indexOf('  0\nENDTAB\n', start);
      let head2 = src.slice(start, end).replace(/(100\nAcDbSymbolTable\n 70\n)(\d+)\n/, (m, a, n) => a + (parseInt(n, 10) + add) + '\n');
      return src.slice(0, start) + head2 + rec + src.slice(end);
    };
    tpl = insertBeforeEndtab(tpl, 'LAYER', lrec, layers.size);
    tpl = insertBeforeEndtab(tpl, 'STYLE', srec, styles.size);
    // header
    const setPt = (name, x, y) => { tpl = tpl.replace(new RegExp('(  9\\n\\' + name + '\\n 10\\n)[^\\n]*\\n( 20\\n)[^\\n]*\\n( 30\\n)[^\\n]*\\n'), (m, a, b, c) => a + num(x) + '\n' + b + num(y) + '\n' + c + '0.0\n'); };
    const setInt = (name, code, v) => { tpl = tpl.replace(new RegExp('(  9\\n\\' + name + '\\n' + String(code).padStart(3, ' ') + '\\n)[^\\n]*\\n'), (m, a) => a + v + '\n'); };
    setPt('$EXTMIN', ex0, ey0); setPt('$EXTMAX', ex1, ey1);
    setInt('$INSUNITS', 70, opt.units === 'mm' ? 4 : opt.units === 'pt' ? 0 : 1);
    setInt('$MEASUREMENT', 70, opt.units === 'mm' ? 1 : 0);
    setInt('$LWDISPLAY', 290, 1);
    tpl = tpl.replace(/(  9\n\$LASTSAVEDBY\n {2}1\n)[^\n]*\n/, '$1DRAFTFORGE\n');
    // active viewport → zoom extents
    const cx = (ex0 + ex1) / 2, cy = (ey0 + ey1) / 2, vh = (ey1 - ey0) * 1.08, asp = Math.max(1, (ex1 - ex0) / (ey1 - ey0) * 1.02);
    tpl = tpl.replace(/(\*Active\n[\s\S]*? 12\n)[^\n]*\n( 22\n)[^\n]*\n([\s\S]*? 40\n)[^\n]*\n( 41\n)[^\n]*\n/, (m, a, b, c, d) => a + num(cx) + '\n' + b + num(cy) + '\n' + c + num(vh) + '\n' + d + num(Math.min(asp, 40)) + '\n');
    // entities
    const es = tpl.indexOf('  2\nENTITIES\n') + '  2\nENTITIES\n'.length;
    tpl = tpl.slice(0, es) + body.join('') + tpl.slice(es);
    tpl = tpl.replace(/(\$HANDSEED\n {2}5\n)[0-9A-Fa-f]+\n/, '$1' + (h + 16).toString(16).toUpperCase() + '\n');
    tpl = tpl.replace(/\r?\n/g, '\r\n'); // AutoCAD itself writes CRLF
    tpl = tpl.replace(/\r?\n/g, '\r\n'); // AutoCAD itself writes CRLF
    return { dxf: tpl, stats };
  }

  /* ---------- ZIP (stored or deflate-raw) ---------- */
  let CRC_T = null;
  function crc32(buf) {
    if (!CRC_T) { CRC_T = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let i = 0; i < 8; i++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; CRC_T[n] = c >>> 0; } }
    let c = 0xFFFFFFFF; for (let i = 0; i < buf.length; i++) c = CRC_T[(c ^ buf[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0;
  }
  async function makeZip(files) {
    const enc = new TextEncoder(), parts = [], central = []; let offset = 0;
    const now = new Date(), dtime = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1),
      ddate = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    const canDef = typeof CompressionStream !== 'undefined';
    for (const f of files) {
      const name = enc.encode(f.name); let data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
      let comp = data, method = 0;
      if (canDef && data.length > 64) {
        try {
          const ab = await new Response(new Blob([data]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer();
          const u = new Uint8Array(ab); if (u.length < data.length) { comp = u; method = 8; }
        } catch (e) { /* store */ }
      }
      const crc = crc32(data);
      const lh = new DataView(new ArrayBuffer(30));
      lh.setUint32(0, 0x04034b50, true); lh.setUint16(4, 20, true); lh.setUint16(6, 0x0800, true); lh.setUint16(8, method, true);
      lh.setUint16(10, dtime, true); lh.setUint16(12, ddate, true); lh.setUint32(14, crc, true);
      lh.setUint32(18, comp.length, true); lh.setUint32(22, data.length, true); lh.setUint16(26, name.length, true);
      parts.push(new Uint8Array(lh.buffer), name, comp);
      const ch = new DataView(new ArrayBuffer(46));
      ch.setUint32(0, 0x02014b50, true); ch.setUint16(4, 20, true); ch.setUint16(6, 20, true); ch.setUint16(8, 0x0800, true); ch.setUint16(10, method, true);
      ch.setUint16(12, dtime, true); ch.setUint16(14, ddate, true); ch.setUint32(16, crc, true); ch.setUint32(20, comp.length, true); ch.setUint32(24, data.length, true);
      ch.setUint16(28, name.length, true); ch.setUint32(42, offset, true);
      central.push(new Uint8Array(ch.buffer), name);
      offset += 30 + name.length + comp.length;
    }
    let cd = 0; for (const c of central) cd += c.length;
    const eo = new DataView(new ArrayBuffer(22));
    eo.setUint32(0, 0x06054b50, true); eo.setUint16(8, files.length, true); eo.setUint16(10, files.length, true); eo.setUint32(12, cd, true); eo.setUint32(16, offset, true);
    return new Blob([...parts, ...central, new Uint8Array(eo.buffer)], { type: 'application/zip' });
  }

  const api = { extractPage, interpretOps, buildEntities, buildDxf, setTemplate, makeZip, fontMeta, lwEnum, bezArc, nonzeroGroups, subPts, subVerts, polyArea };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.DFEngine = api;
})(typeof window !== 'undefined' ? window : globalThis);

