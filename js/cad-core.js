/* Çizim çekirdeği — DOM'suz: sahne kurucu, uzamsal dizin, yakalama (snap), oda bulma, ölçüm, karşılaştırma, etiket çözümleme.
   Tarayıcıda, Web Worker'da (js/vendor/cad-reader.js içine gömülür) ve Node testlerinde aynı dosya çalışır.
   Sahne (scene): geometri `origin`e göre float32; dünya koordinatı = origin + yerel.
     seg  : ArrayBuffer, parça başına 32 bayt → f32 x0,y0,x1,y1 | u32 renk | u16 katman, u8 çizgi tipi, u8 kalınlık | f32 faz | u32 nesne
     tri  : ArrayBuffer, köşe başına 16 bayt → f32 x,y | u32 renk | u32 katman
     renk : 0xAARRGGBB; AA = 0..127 saydamlık, 128 biti "zemin rengine göre siyah/beyaz" */
(function (G) {
  'use strict';
  const T = { LINE: 1, PLINE: 2, CIRCLE: 3, ARC: 4, ELLIPSE: 5, SPLINE: 6, HATCH: 7, SOLID: 8, TEXT: 9, DIM: 10, OTHER: 11 };
  const TN = { 1: 'Çizgi', 2: 'Çoklu çizgi', 3: 'Daire', 4: 'Yay', 5: 'Elips', 6: 'Eğri', 7: 'Tarama', 8: 'Dolgu', 9: 'Yazı', 10: 'Ölçü', 11: 'Diğer' };
  const CURVE = (t) => t === T.CIRCLE || t === T.ARC || t === T.ELLIPSE || t === T.SPLINE;
  const FG = 0x80000000, OPAQUE = 0x7f000000;
  const TAU = Math.PI * 2;

  class Grow {   // büyüyen tipli dizi
    constructor(C, n = 1024) { this.a = new C(n); this.n = 0; }
    need(k) { if (this.n + k > this.a.length) { const b = new this.a.constructor(Math.max(this.a.length * 2, this.n + k)); b.set(this.a); this.a = b; } }
    push(v) { this.need(1); this.a[this.n++] = v; }
    done() { return this.a.slice(0, this.n); }
  }

  /* ================= sahne kurucu ================= */
  const MAX_SEG = 5e6;
  class Builder {
    constructor() {
      this.buf = new ArrayBuffer(32 * 65536); this._views(); this.ns = 0; this.tb = new Grow(Float32Array, 6 * 4096); this.tc = new Grow(Uint32Array, 4096 * 2);
      this.org = null; this.layers = []; this.lmap = new Map(); this.lts = [[1, 0, 0, 0]]; this.ltm = new Map(); this.texts = []; this.skipped = {}; this.over = false;
      this.eT = new Grow(Uint8Array); this.eL = new Grow(Uint16Array); this.eS = new Grow(Uint32Array); this.eN = new Grow(Uint32Array); this.eLen = new Grow(Float64Array); this.eA = new Grow(Float64Array); this.eB = new Grow(Int32Array);
      this.circ = []; this.blocks = []; this.bmap = new Map(); this.ins = []; this.cur = -1; this.top = -1;
      this.x0 = this.y0 = Infinity; this.x1 = this.y1 = -Infinity;
    }
    _views() { this.f = new Float32Array(this.buf); this.u = new Uint32Array(this.buf); }
    layer(name, o = {}) {
      name = name == null ? '0' : String(name); let i = this.lmap.get(name);
      if (i == null) { i = this.layers.length; this.layers.push({ name, col: o.col == null ? FG | OPAQUE | 0xffffff : o.col, on: o.on !== false, count: 0 }); this.lmap.set(name, i); }
      return i;
    }
    lineType(key, pat) {   // [çizgi, boşluk, çizgi, boşluk] dünya birimi
      if (!pat || this.lts.length > 60) return 0; let i = this.ltm.get(key); if (i == null) { i = this.lts.length; this.lts.push(pat); this.ltm.set(key, i); } return i;
    }
    block(name) { let i = this.bmap.get(name); if (i == null) { i = this.blocks.length; this.blocks.push(name); this.bmap.set(name, i); } return i; }
    ent(type, lay, len = 0, area = 0) {
      this.cur = this.eT.n; this.eT.push(type); this.eL.push(lay); this.eS.push(this.ns); this.eN.push(0); this.eLen.push(len); this.eA.push(area); this.eB.push(this.top); this.layers[lay].count++; return this.cur;
    }
    _o(x, y) { if (!this.org) this.org = [Math.round(x), Math.round(y)]; }
    _ex(x, y) { if (x < this.x0) this.x0 = x; if (x > this.x1) this.x1 = x; if (y < this.y0) this.y0 = y; if (y > this.y1) this.y1 = y; }
    seg(ax, ay, bx, by, col, lt = 0, lw = 0, phase = 0) {
      if (!(Number.isFinite(ax) && Number.isFinite(ay) && Number.isFinite(bx) && Number.isFinite(by))) return;
      if (this.ns >= MAX_SEG) { this.over = true; return; }
      if ((this.ns + 1) * 32 > this.buf.byteLength) { const b = new ArrayBuffer(this.buf.byteLength * 2); new Uint8Array(b).set(new Uint8Array(this.buf)); this.buf = b; this._views(); }
      this._o(ax, ay); this._ex(ax, ay); this._ex(bx, by); const i = this.ns * 8, f = this.f, u = this.u, [ox, oy] = this.org;
      f[i] = ax - ox; f[i + 1] = ay - oy; f[i + 2] = bx - ox; f[i + 3] = by - oy; u[i + 4] = col; u[i + 5] = this.eL.a[this.cur] | (lt << 16) | (lw << 24); f[i + 6] = phase; u[i + 7] = this.cur; this.ns++; this.eN.a[this.cur]++;
    }
    path(p, closed, col, lt = 0, lw = 0) {   // p: [[x,y],…]
      let ph = 0; const n = p.length, m = closed ? n : n - 1;
      for (let i = 0; i < m; i++) { const a = p[i], b = p[(i + 1) % n]; this.seg(a[0], a[1], b[0], b[1], col, lt, lw, ph); if (lt) ph += Math.hypot(b[0] - a[0], b[1] - a[1]); }
    }
    tri(a, b, c, col) {
      const lay = this.eL.a[this.cur]; for (const p of [a, b, c]) { if (!Number.isFinite(p[0]) || !Number.isFinite(p[1])) return; }
      this._o(a[0], a[1]); for (const p of [a, b, c]) { this._ex(p[0], p[1]); this.tb.push(p[0] - this.org[0]); this.tb.push(p[1] - this.org[1]); this.tc.push(col); this.tc.push(lay); }
    }
    fill(loops, col) { fillLoops(loops, (a, b, c) => this.tri(a, b, c, col)); }
    text(o) { if (!o.s || !Number.isFinite(o.x) || !Number.isFinite(o.y) || !(o.h > 0)) return; this._o(o.x, o.y); this._ex(o.x, o.y); o.e = this.cur; this.texts.push(o); }
    circle(cx, cy, r, a0, a1) { this.circ.push(this.cur, cx, cy, r, a0, a1); }
    skip(k) { this.skipped[k] = (this.skipped[k] || 0) + 1; }
    finish(o = {}) {
      const nt = this.tc.n / 2, tri = new ArrayBuffer(nt * 16), tf = new Float32Array(tri), tu = new Uint32Array(tri);
      for (let i = 0; i < nt; i++) { tf[i * 4] = this.tb.a[i * 2]; tf[i * 4 + 1] = this.tb.a[i * 2 + 1]; tu[i * 4 + 2] = this.tc.a[i * 2]; tu[i * 4 + 3] = this.tc.a[i * 2 + 1]; }
      const empty = !Number.isFinite(this.x0);
      const sc = { v: 3, origin: this.org || [0, 0], seg: this.buf.slice(0, this.ns * 32), ns: this.ns, tri, nt, layers: this.layers, lts: this.lts, texts: this.texts,
        ents: { t: this.eT.done(), l: this.eL.done(), s: this.eS.done(), n: this.eN.done(), len: this.eLen.done(), a: this.eA.done(), b: this.eB.done() }, circ: Float64Array.from(this.circ), blocks: this.blocks, ins: this.ins,
        bbox: empty ? [0, 0, 100, 100] : [this.x0, this.y0, this.x1, this.y1], skipped: this.skipped, over: this.over, unitToM: null, unitsGuessed: true };
      Object.assign(sc, o); sc.view = mainBox(sc); sc.grid = buildGrid(sc); return sc;
    }
  }

  /* Çok uzağa kaçmış birkaç nesne yüzünden çizimin nokta gibi görünmesini önler: çoğunluğun bulunduğu kutu */
  function mainBox(sc) {
    const n = sc.ns; if (n < 200) return sc.bbox; const f = new Float32Array(sc.seg), xs = [], ys = [], st = Math.max(1, Math.floor(n / 20000));
    for (let i = 0; i < n; i += st) { xs.push(f[i * 8]); ys.push(f[i * 8 + 1]); } xs.sort((a, b) => a - b); ys.sort((a, b) => a - b);
    const q = (a, k) => a[Math.min(a.length - 1, Math.max(0, Math.floor(a.length * k)))], x0 = q(xs, 0.002), x1 = q(xs, 0.998), y0 = q(ys, 0.002), y1 = q(ys, 0.998), px = (x1 - x0) * 0.1, py = (y1 - y0) * 0.1, [ox, oy] = sc.origin, b = sc.bbox;
    const r = [Math.max(b[0], x0 - px + ox), Math.max(b[1], y0 - py + oy), Math.min(b[2], x1 + px + ox), Math.min(b[3], y1 + py + oy)];
    return (b[2] - b[0]) * (b[3] - b[1]) > 4 * (r[2] - r[0]) * (r[3] - r[1]) && r[2] > r[0] && r[3] > r[1] ? r : b;
  }

  /* ---------- dolgu: çift-tek kuralıyla yatay yamuklara bölme (delikli ve içbükey sınırlar için sağlam) ---------- */
  function fillLoops(loops, emit) {
    const E = [], Y = []; let n = 0;
    for (const p of loops) for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; Y.push(a[1]); if (a[1] !== b[1]) E.push(a[1] < b[1] ? [a[0], a[1], b[0], b[1]] : [b[0], b[1], a[0], a[1]]); if (++n > 4000) return; }
    if (E.length < 2) return; if (loops.length === 1 && loops[0].length === 3) { emit(loops[0][0], loops[0][1], loops[0][2]); return; }
    Y.sort((a, b) => a - b); const span = Y[Y.length - 1] - Y[0], eps = span * 1e-9, ys = [Y[0]]; for (const y of Y) if (y - ys[ys.length - 1] > eps) ys.push(y);
    E.sort((a, b) => a[1] - b[1]); let act = [], k = 0;
    for (let i = 0; i + 1 < ys.length; i++) {
      const y0 = ys[i], y1 = ys[i + 1], ym = (y0 + y1) / 2; while (k < E.length && E[k][1] <= ym) act.push(E[k++]); act = act.filter((e) => e[3] > ym);
      const X = act.map((e) => { const s = (e[2] - e[0]) / (e[3] - e[1]); return [e[0] + s * (ym - e[1]), e[0] + s * (y0 - e[1]), e[0] + s * (y1 - e[1])]; }).sort((a, b) => a[0] - b[0]);
      for (let j = 0; j + 1 < X.length; j += 2) { const a = X[j], b = X[j + 1]; emit([a[1], y0], [b[1], y0], [b[2], y1]); emit([a[1], y0], [b[2], y1], [a[2], y1]); }
    }
  }
  /* Tarama deseni: her çizgi ailesini sınırla kesiştirip parça üretir. Çok sıksa false döner (çağıran soluk dolgu yapar). */
  function hatchLines(loops, lines, emit, max = 2500) {
    const E = []; for (const p of loops) for (let i = 0; i < p.length; i++) E.push([p[i], p[(i + 1) % p.length]]); if (!E.length) return true; const jobs = [];
    let total = 0;
    for (const l of lines) {
      const c = Math.cos(l.angle), s = Math.sin(l.angle), dv = Math.abs(-s * l.dx + c * l.dy), du = c * l.dx + s * l.dy, sg = Math.sign(-s * l.dx + c * l.dy) || 1; if (!(dv > 1e-9)) continue;
      const U = (p) => c * p[0] + s * p[1], W = (p) => -s * p[0] + c * p[1]; let w0 = Infinity, w1 = -Infinity; for (const [a] of E) { const w = W(a); if (w < w0) w0 = w; if (w > w1) w1 = w; }
      const bw = W([l.x, l.y]), bu = U([l.x, l.y]), k0 = Math.ceil((w0 - bw) / dv), k1 = Math.floor((w1 - bw) / dv); total += Math.max(0, k1 - k0 + 1); if (total > max) return false; jobs.push({ l, c, s, dv, du: du * sg, U, W, bw, bu, k0, k1 });
    }
    for (const J of jobs) {
      const uv = E.map(([a, b]) => [J.U(a), J.W(a), J.U(b), J.W(b)]), dash = (J.l.dash || []).filter((d) => Number.isFinite(d)), per = dash.reduce((a, d) => a + Math.abs(d), 0);
      for (let k = J.k0; k <= J.k1; k++) {
        const w = J.bw + k * J.dv, xs = []; for (const e of uv) if ((e[1] <= w && e[3] > w) || (e[3] <= w && e[1] > w)) xs.push(e[0] + ((w - e[1]) / (e[3] - e[1])) * (e[2] - e[0])); xs.sort((a, b) => a - b);
        const out = (a, b) => emit([J.c * a - J.s * w, J.s * a + J.c * w], [J.c * b - J.s * w, J.s * b + J.c * w]);
        for (let i = 0; i + 1 < xs.length; i += 2) {
          const a = xs[i], b = xs[i + 1]; if (!per || (b - a) / per > 200) { out(a, b); continue; }
          let u = J.bu + k * J.du; u += Math.floor((a - u) / per) * per; let guard = 0; while (u < b && guard++ < 900) { for (const d of dash) { const v = u + Math.abs(d); if (d >= 0) { const p = Math.max(u, a), q = Math.min(Math.max(v, u + per * 0.02), b); if (q > p) out(p, q); } u = v; } }
        }
      }
    }
    return true;
  }

  /* ---------- geometri yardımcıları ---------- */
  const arcPts = (cx, cy, r, a0, a1, big) => { const sw = a1 - a0, n = Math.max(2, Math.ceil((Math.abs(sw) / TAU) * (big ? 128 : 48))), o = []; for (let i = 0; i <= n; i++) { const a = a0 + (sw * i) / n; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; };
  /* LWPOLYLINE köşeleri + bulge → nokta dizisi */
  function bulgePath(v, closed) {
    const o = []; const n = v.length;
    for (let i = 0; i < n; i++) {
      const a = v[i]; o.push([a[0], a[1]]); const b = v[(i + 1) % n], k = a[2]; if (!k || (!closed && i === n - 1)) continue;
      const th = 4 * Math.atan(k), dx = b[0] - a[0], dy = b[1] - a[1], ch = Math.hypot(dx, dy); if (ch < 1e-12) continue;
      const r = ch / 2 / Math.sin(th / 2), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2, h = r * Math.cos(th / 2), cx = mx - (dy / ch) * h, cy = my + (dx / ch) * h, s = Math.atan2(a[1] - cy, a[0] - cx), m = Math.max(2, Math.ceil(Math.abs(th) / 0.2));
      for (let j = 1; j < m; j++) { const t = s + (th * j) / m; o.push([cx + Math.abs(r) * Math.cos(t), cy + Math.abs(r) * Math.sin(t)]); }
    }
    return o;
  }
  const polyLen = (p, closed) => { let s = 0; for (let i = 0; i < p.length - (closed ? 0 : 1); i++) { const a = p[i], b = p[(i + 1) % p.length]; s += Math.hypot(b[0] - a[0], b[1] - a[1]); } return s; };
  const signed = (p) => { if (!p.length) return 0; let s = 0; const [ox, oy] = p[0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; s += (a[0] - ox) * (b[1] - oy) - (b[0] - ox) * (a[1] - oy); } return s / 2; };
  const polyArea = (p) => Math.abs(signed(p));
  const centroid = (p) => { const A = signed(p); if (Math.abs(A) < 1e-12) return [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length]; let x = 0, y = 0; const [ox, oy] = p[0]; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length], ax = a[0] - ox, ay = a[1] - oy, bx = b[0] - ox, by = b[1] - oy, k = ax * by - bx * ay; x += (ax + bx) * k; y += (ay + by) * k; } return [x / (6 * A) + ox, y / (6 * A) + oy]; };
  const inside = (x, y, p) => { let c = false; for (let i = 0, j = p.length - 1; i < p.length; j = i++) { const a = p[i], b = p[j]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) c = !c; } return c; };
  /* Alanın içinde, etiket koymaya uygun bir nokta (L biçimli odada ağırlık merkezi dışarı düşebilir) */
  function labelPoint(p) {
    const c = centroid(p); if (inside(c[0], c[1], p)) return c; const xs = []; for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; if (a[1] > c[1] !== b[1] > c[1]) xs.push(a[0] + ((c[1] - a[1]) / (b[1] - a[1])) * (b[0] - a[0])); }
    xs.sort((a, b) => a - b); let best = c, w = 0; for (let i = 0; i + 1 < xs.length; i += 2) if (xs[i + 1] - xs[i] > w) { w = xs[i + 1] - xs[i]; best = [(xs[i] + xs[i + 1]) / 2, c[1]]; } return best;
  }
  const segDist = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; let t = L ? ((x - ax) * dx + (y - ay) * dy) / L : 0; t = t < 0 ? 0 : t > 1 ? 1 : t; const px = ax + dx * t, py = ay + dy * t; return [Math.hypot(x - px, y - py), px, py, t]; };

  /* ================= uzamsal dizin (CSR ızgara) ================= */
  function buildGrid(sc) {
    const n = sc.ns, b = sc.view || sc.bbox, [ox, oy] = sc.origin, w = Math.max(b[2] - b[0], 1e-9), h = Math.max(b[3] - b[1], 1e-9), N = Math.min(262144, Math.max(64, n / 3)), cs = Math.max(Math.sqrt((w * h) / N), Math.max(w, h) / 2000), nx = Math.max(1, Math.ceil(w / cs)), ny = Math.max(1, Math.ceil(h / cs));
    const g = { x: b[0] - ox, y: b[1] - oy, cs, nx, ny }, f = new Float32Array(sc.seg), cnt = new Uint32Array(nx * ny + 1);
    for (let i = 0; i < n; i++) walk(g, f[i * 8], f[i * 8 + 1], f[i * 8 + 2], f[i * 8 + 3], (c) => cnt[c + 1]++);
    for (let i = 1; i < cnt.length; i++) cnt[i] += cnt[i - 1]; const idx = new Uint32Array(cnt[nx * ny]), pos = cnt.slice(0, nx * ny);
    for (let i = 0; i < n; i++) walk(g, f[i * 8], f[i * 8 + 1], f[i * 8 + 2], f[i * 8 + 3], (c) => { idx[pos[c]++] = i; });
    g.start = cnt; g.idx = idx; return g;
  }
  function walk(g, x0, y0, x1, y1, cb) {   // parçanın geçtiği hücreler (satır satır)
    const cl = (v, m) => (v < 0 ? 0 : v >= m ? m - 1 : v), cs = g.cs; if (y0 > y1) { let t = y0; y0 = y1; y1 = t; t = x0; x0 = x1; x1 = t; }
    const r0 = cl(Math.floor((y0 - g.y) / cs), g.ny), r1 = cl(Math.floor((y1 - g.y) / cs), g.ny), s = y1 > y0 ? (x1 - x0) / (y1 - y0) : 0;
    for (let r = r0; r <= r1; r++) {
      let a = x0, b = x1; if (r1 > r0) { const ya = Math.max(y0, g.y + r * cs), yb = Math.min(y1, g.y + (r + 1) * cs); a = x0 + s * (ya - y0); b = x0 + s * (yb - y0); if (r === r0) a = x0; if (r === r1) b = x1; }
      if (a > b) { const t = a; a = b; b = t; } const c0 = cl(Math.floor((a - g.x) / cs), g.nx), c1 = cl(Math.floor((b - g.x) / cs), g.nx); for (let c = c0; c <= c1; c++) cb(r * g.nx + c);
    }
  }
  /* Dünya kutusuna değen parçalar; katmanı kapalı olanlar atlanır. cb(i, x0,y0,x1,y1) dünya koordinatı; true dönerse durur */
  function query(sc, bx, vis, cb) {
    const g = sc.grid, f = sc._f || (sc._f = new Float32Array(sc.seg)), u = sc._u || (sc._u = new Uint32Array(sc.seg)), [ox, oy] = sc.origin, st = sc._st || (sc._st = new Uint32Array(sc.ns)); sc._sn = (sc._sn || 0) + 1; if (!sc.ns) return;
    const X0 = bx[0] - ox, Y0 = bx[1] - oy, X1 = bx[2] - ox, Y1 = bx[3] - oy, cl = (v, m) => (v < 0 ? 0 : v >= m ? m - 1 : v), c0 = cl(Math.floor((X0 - g.x) / g.cs), g.nx), c1 = cl(Math.floor((X1 - g.x) / g.cs), g.nx), r0 = cl(Math.floor((Y0 - g.y) / g.cs), g.ny), r1 = cl(Math.floor((Y1 - g.y) / g.cs), g.ny);
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) {
      const k = r * g.nx + c; for (let q = g.start[k]; q < g.start[k + 1]; q++) {
        const i = g.idx[q]; if (st[i] === sc._sn) continue; st[i] = sc._sn; const j = i * 8; if (vis && !vis[u[j + 5] & 0xffff]) continue;
        const a = f[j], b = f[j + 1], d = f[j + 2], e = f[j + 3]; if ((a < X0 && d < X0) || (a > X1 && d > X1) || (b < Y0 && e < Y0) || (b > Y1 && e > Y1)) continue; if (cb(i, a + ox, b + oy, d + ox, e + oy)) return;
      }
    }
  }

  /* ================= yakalama ve seçme ================= */
  const cross = (ax, ay, bx, by, cx, cy, dx, dy) => { const d = (bx - ax) * (dy - cy) - (by - ay) * (dx - cx); if (Math.abs(d) < 1e-12) return null; const t = ((cx - ax) * (dy - cy) - (cy - ay) * (dx - cx)) / d, s = ((cx - ax) * (by - ay) - (cy - ay) * (bx - ax)) / d; return t >= -1e-9 && t <= 1 + 1e-9 && s >= -1e-9 && s <= 1 + 1e-9 ? [ax + (bx - ax) * t, ay + (by - ay) * t] : null; };
  function snap(sc, x, y, tol, vis, from, o = {}) {
    const near = [], E = sc.ents, u = () => sc._u; let best = null, bs = Infinity; const put = (k, px, py, w) => { const d = Math.hypot(px - x, py - y); if (d <= tol && d * w < bs) { bs = d * w; best = { x: px, y: py, k }; } };
    query(sc, [x - tol, y - tol, x + tol, y + tol], vis, (i, a, b, c, d) => {
      const [q, px, py] = segDist(x, y, a, b, c, d); if (q > tol) return; const e = u()[i * 8 + 7], cur = CURVE(E.t[e]), s = E.s[e], n = E.n[e];
      if (near.length < 60) near.push([a, b, c, d, e, cur]);
      if (!cur) { put('end', a, b, 1); put('end', c, d, 1); put('mid', (a + c) / 2, (b + d) / 2, 1.35); if (from) { const p = segDistInf(from[0], from[1], a, b, c, d); if (p) put('perp', p[0], p[1], 1.3); } }
      else { if (E.t[e] !== T.CIRCLE) { if (i === s) put('end', a, b, 1); if (i === s + n - 1) put('end', c, d, 1); } }
      if (o.near !== false) { const dd = q * 4 + tol * 1.6; if (dd < bs) { bs = dd; best = { x: px, y: py, k: 'near' }; } }
    });
    for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { if (near[i][4] === near[j][4] && near[i][5]) continue; const p = cross(...near[i].slice(0, 4), ...near[j].slice(0, 4)); if (p) put('int', p[0], p[1], 0.95); }
    const C = sc.circ; for (let i = 0; i < C.length; i += 6) { if (Math.abs(C[i + 1] - x) <= tol && Math.abs(C[i + 2] - y) <= tol && C[i + 3] > tol * 0.6 && (!vis || vis[E.l[C[i]]])) put('cen', C[i + 1], C[i + 2], 0.9); }
    return best;
  }
  const segDistInf = (x, y, ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, L = dx * dx + dy * dy; if (!L) return null; const t = ((x - ax) * dx + (y - ay) * dy) / L; return t < 0 || t > 1 ? null : [ax + dx * t, ay + dy * t]; };
  const textBox = (t) => { const L = t.lines || [t.s], w = Math.max(...L.map((s) => s.length)) * t.h * 0.62 * (t.w || 1), h = t.h * (1 + (L.length - 1) * 1.6), ax = t.ha === 1 ? -w / 2 : t.ha === 2 ? -w : 0, ay = t.va === 3 ? -h : t.va === 2 ? -h / 2 : 0; return [ax, ay, w, h]; };
  const inText = (t, x, y, pad = 0) => { const c = Math.cos(-(t.r || 0)), s = Math.sin(-(t.r || 0)), dx = x - t.x, dy = y - t.y, u = c * dx - s * dy, v = s * dx + c * dy, [bx, by, w, h] = textBox(t); return u >= bx - pad && u <= bx + w + pad && v >= by - pad && v <= by + h + pad; };
  function pick(sc, x, y, tol, vis) {
    let e = -1, d = tol; query(sc, [x - tol, y - tol, x + tol, y + tol], vis, (i, a, b, c, g) => { const q = segDist(x, y, a, b, c, g)[0]; if (q < d) { d = q; e = sc._u[i * 8 + 7]; } });
    if (e >= 0) return info(sc, e); const t = sc.texts.find((q) => (!vis || vis[q.l]) && inText(q, x, y, tol * 0.4)); return t ? { type: T.TEXT, name: TN[T.TEXT], layer: sc.layers[t.l].name, text: t.s, t, e: -1 } : null;
  }
  function info(sc, e) {
    const E = sc.ents, o = { e, type: E.t[e], name: TN[E.t[e]], layer: sc.layers[E.l[e]].name, len: E.len[e], area: E.a[e], block: E.b[e] >= 0 ? sc.blocks[E.b[e]] : '' }; const C = sc.circ; if (o.type === T.CIRCLE || o.type === T.ARC) for (let i = 0; i < C.length; i += 6) if (C[i] === e) { Object.assign(o, { cx: C[i + 1], cy: C[i + 2], r: C[i + 3], a0: C[i + 4], a1: C[i + 5] }); break; }
    return o;
  }
  const entSegs = (sc, e) => { const f = sc._f || (sc._f = new Float32Array(sc.seg)), [ox, oy] = sc.origin, E = sc.ents, o = []; for (let i = E.s[e]; i < E.s[e] + E.n[e]; i++) o.push([f[i * 8] + ox, f[i * 8 + 1] + oy, f[i * 8 + 2] + ox, f[i * 8 + 3] + oy]); return o; };
  /* Pencereyle seçim: tamamı kutu içinde kalan nesneler → katman bazında adet, uzunluk, alan */
  function windowSum(sc, bx, vis) {
    const cnt = new Map(); query(sc, bx, vis, (i, a, b, c, d) => { if (a >= bx[0] && a <= bx[2] && c >= bx[0] && c <= bx[2] && b >= bx[1] && b <= bx[3] && d >= bx[1] && d <= bx[3]) { const e = sc._u[i * 8 + 7]; cnt.set(e, (cnt.get(e) || 0) + 1); } });
    const L = {}, ents = []; cnt.forEach((n, e) => { if (n < sc.ents.n[e]) return; ents.push(e); const t = sc.ents.t[e], k = sc.layers[sc.ents.l[e]].name, o = (L[k] = L[k] || { layer: k, n: 0, len: 0, area: 0 }); o.n++; if (t !== T.HATCH && t !== T.SOLID) o.len += sc.ents.len[e]; o.area += sc.ents.a[e]; });
    const blocks = {}; sc.ins.forEach((q) => { if (q.x >= bx[0] && q.x <= bx[2] && q.y >= bx[1] && q.y <= bx[3] && (!vis || vis[q.l])) blocks[sc.blocks[q.b]] = (blocks[sc.blocks[q.b]] || 0) + 1; });
    return { ents, layers: Object.values(L).sort((a, b) => b.len - a.len), blocks };
  }
  function layerSum(sc, li) { const E = sc.ents; let n = 0, len = 0, area = 0; for (let e = 0; e < E.t.length; e++) if (E.l[e] === li) { n++; if (E.t[e] !== T.HATCH && E.t[e] !== T.SOLID) len += E.len[e]; area += E.a[e]; } return { n, len, area }; }

  /* ================= oda bulma: tıklanan noktayı çevreleyen en küçük kapalı alan ================= */
  function region(sc, x, y, size, vis, o = {}) {
    const max = o.max || 30000; let last = 'open';
    for (const k of [0.3, 0.7, 1.5, 3]) {
      const w = size * k, S = []; let many = false;
      query(sc, [x - w, y - w, x + w, y + w], vis, (i, a, b, c, d) => { const t = sc.ents.t[sc._u[i * 8 + 7]]; if (t === T.HATCH || t === T.DIM) return false; S.push([a, b, c, d]); if (S.length > max) { many = true; return true; } return false; });
      if (many) return { err: 'many' }; if (S.length < 3) continue;
      for (const gap of [w * 1e-6].concat(o.gaps || [])) { const r = face(S, x, y, gap); if (r && r.pts.every((p) => Math.abs(p[0] - x) <= w && Math.abs(p[1] - y) <= w)) { r.gap = gap > w * 2e-6 ? gap : 0; return r; } }
      last = 'open';
    }
    return { err: last };
  }
  function face(S, x, y, eps) {
    const n = S.length; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const s of S) { x0 = Math.min(x0, s[0], s[2]); x1 = Math.max(x1, s[0], s[2]); y0 = Math.min(y0, s[1], s[3]); y1 = Math.max(y1, s[1], s[3]); }
    const cs = Math.max((x1 - x0) / Math.max(4, Math.sqrt(n)), (y1 - y0) / Math.max(4, Math.sqrt(n)), eps * 2, 1e-9), g = { x: x0, y: y0, cs, nx: Math.floor((x1 - x0) / cs) + 1, ny: Math.floor((y1 - y0) / cs) + 1 }, cells = new Map();
    const cut = S.map(() => [0, 1]), pad = (s) => { const L = Math.hypot(s[2] - s[0], s[3] - s[1]) || 1, ux = ((s[2] - s[0]) / L) * eps, uy = ((s[3] - s[1]) / L) * eps; return [s[0] - ux, s[1] - uy, s[2] + ux, s[3] + uy]; };
    S.forEach((s, i) => { const q = pad(s); const put = (c) => { let a = cells.get(c); if (!a) cells.set(c, (a = [])); if (a[a.length - 1] !== i) a.push(i); }; walk(g, q[0], q[1], q[2], q[3], put); if (eps > cs * 0.05) { walk(g, q[0], q[1] - eps, q[2], q[3] - eps, put); walk(g, q[0], q[1] + eps, q[2], q[3] + eps, put); } });
    const done = new Set();
    cells.forEach((a) => { for (let p = 0; p < a.length; p++) for (let q = p + 1; q < a.length; q++) {
      const i = Math.min(a[p], a[q]), j = Math.max(a[p], a[q]), key = i * n + j; if (i === j || done.has(key)) continue; done.add(key); const s = S[i], r = S[j], c = cross(s[0], s[1], s[2], s[3], r[0], r[1], r[2], r[3]);
      if (c) { cut[i].push(par(s, c)); cut[j].push(par(r, c)); }
      for (const [A, B, ii] of [[s, r, i], [r, s, j]]) for (const e of [0, 2]) { const [d, , , t] = segDist(B[e], B[e + 1], A[0], A[1], A[2], A[3]); if (d <= eps && t > 0 && t < 1) cut[ii].push(t); }
    } });
    /* düğümler: eps içinde birleşir */
    const nodes = [], nh = new Map(), q = Math.max(eps, 1e-9) * 2, node = (px, py) => { const cx = Math.floor(px / q), cy = Math.floor(py / q); let b = -1, bd = q * 0.75; for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const l = nh.get(cx + u + ':' + (cy + v)); if (l) for (const k of l) { const d = Math.hypot(nodes[k][0] - px, nodes[k][1] - py); if (d < bd) { bd = d; b = k; } } } if (b >= 0) return b; nodes.push([px, py]); const k = cx + ':' + cy; (nh.get(k) || nh.set(k, []).get(k)).push(nodes.length - 1); return nodes.length - 1; };
    const adj = [], edges = [], seen = new Set(), up = []; const find = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
    const link = (a, b) => { if (a === b) return; const k = Math.min(a, b) + ':' + Math.max(a, b); if (seen.has(k)) return; seen.add(k); for (const v of [a, b]) { adj[v] = adj[v] || []; if (up[v] == null) up[v] = v; } adj[a].push(b); adj[b].push(a); edges.push([a, b]); up[find(a)] = find(b); };
    S.forEach((s, i) => { const t = cut[i].sort((a, b) => a - b); let p = node(s[0], s[1]); for (const k of t) { const r = node(s[0] + (s[2] - s[0]) * k, s[1] + (s[3] - s[1]) * k); link(p, r); p = r; } });
    adj.forEach((l, v) => l && l.sort((a, b) => Math.atan2(nodes[a][1] - nodes[v][1], nodes[a][0] - nodes[v][0]) - Math.atan2(nodes[b][1] - nodes[v][1], nodes[b][0] - nodes[v][0])));
    /* noktadan sağa ışın: en yakın kenardan başlayıp yüzü dolaş; ada (kolon, mobilya) çıkarsa atla */
    const hits = []; for (const [a, b] of edges) { const A = nodes[a], B = nodes[b]; if (A[1] > y === B[1] > y) continue; const hx = A[0] + ((y - A[1]) / (B[1] - A[1])) * (B[0] - A[0]); if (hx > x) hits.push([hx, a, b]); } hits.sort((a, b) => a[0] - b[0]);
    const bad = new Set(); let isl = 0;
    for (const [, a, b] of hits) {
      if (bad.has(find(a))) continue; let u = nodes[a][1] < nodes[b][1] ? a : b, v = u === a ? b : a; const su = u, sv = v, path = [u]; let ok = false;   // P solda kalsın: kenar yukarı doğru
      for (let k = 0; k < edges.length * 2 + 4; k++) { const l = adj[v], w = l[(l.indexOf(u) - 1 + l.length) % l.length]; u = v; v = w; if (u === su && v === sv) { ok = true; break; } path.push(u); }
      if (!ok) return null; const pts = clean(path.map((k) => nodes[k])); if (pts.length >= 3 && signed(pts) > 0 && inside(x, y, pts)) return { pts, area: polyArea(pts), per: polyLen(pts, true), islands: isl }; bad.add(find(a)); isl++;
    }
    return null;
  }
  const par = (s, c) => { const dx = s[2] - s[0], dy = s[3] - s[1]; return Math.abs(dx) > Math.abs(dy) ? (c[0] - s[0]) / dx : dy ? (c[1] - s[1]) / dy : 0; };
  function clean(p) {   // gidip dönen kılçıkları ve doğrusal ara noktaları at
    const o = p.slice(); let ch = true;
    while (ch && o.length > 3) { ch = false; for (let i = 0; i < o.length && o.length > 3; i++) { const a = o[(i - 1 + o.length) % o.length], b = o[i], c = o[(i + 1) % o.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]), k = Math.abs((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])), m = Math.hypot(b[0] - a[0], b[1] - a[1]) + Math.hypot(c[0] - b[0], c[1] - b[1]); if (L < 1e-9) { o.splice(i, 1); o.splice(i % o.length, 1); ch = true; i--; } else if (k / m < m * 1e-6) { o.splice(i, 1); ch = true; i--; } } }
    return o;
  }

  /* ================= iki çizimi karşılaştırma ================= */
  function diff(A, B) {
    const tol = Math.max(A.bbox[2] - A.bbox[0], B.bbox[2] - B.bbox[0]) * 2e-6 || 1e-6, sh = shiftOf(A, B, tol), mix = (h, v) => { h = Math.imul(h ^ v, 0x5bd1e995); return h ^ (h >>> 15); };
    const key = (a, b, c, d) => { let p = Math.round(a / tol), q = Math.round(b / tol), r = Math.round(c / tol), s = Math.round(d / tol), t; if (p > r || (p === r && q > s)) { t = p; p = r; r = t; t = q; q = s; s = t; } return (mix(mix(mix(mix(17, p), q), r), s) >>> 0) * 2097152 + (mix(mix(mix(mix(91, s), r), q), p) >>> 11); };
    const each = (sc, cb) => { const f = new Float32Array(sc.seg), dx = sc.origin[0] + (sc === B ? sh[0] : 0), dy = sc.origin[1] + (sc === B ? sh[1] : 0); for (let i = 0; i < sc.ns; i++) cb(f[i * 8] + dx, f[i * 8 + 1] + dy, f[i * 8 + 2] + dx, f[i * 8 + 3] + dy); };
    const near = (set, a, b, c, d) => { if (set.has(key(a, b, c, d))) return true; const h = tol * 0.5; for (const [u, v] of [[h, h], [-h, -h], [h, -h], [-h, h], [h, 0], [-h, 0], [0, h], [0, -h]]) if (set.has(key(a + u, b + v, c + u, d + v))) return true; return false; };
    const sa = new Set(), sb = new Set(); each(A, (a, b, c, d) => sa.add(key(a, b, c, d))); each(B, (a, b, c, d) => sb.add(key(a, b, c, d)));
    const R = new Builder(), l0 = R.layer('Değişmeyen', { col: OPAQUE | 0x7c8694 }), l1 = R.layer('Kaldırılan', { col: OPAQUE | 0xff4d4d }), l2 = R.layer('Eklenen', { col: OPAQUE | 0x22c55e }), chg = []; let rem = 0, add = 0, same = 0;
    each(A, (a, b, c, d) => { if (near(sb, a, b, c, d)) return; R.ent(T.LINE, l1, Math.hypot(c - a, d - b)); R.seg(a, b, c, d, OPAQUE | 0xff4d4d, 0, 40); chg.push([(a + c) / 2, (b + d) / 2]); rem++; });
    each(B, (a, b, c, d) => { const s = near(sa, a, b, c, d); R.ent(T.LINE, s ? l0 : l2, Math.hypot(c - a, d - b)); R.seg(a, b, c, d, OPAQUE | (s ? 0x7c8694 : 0x22c55e), 0, s ? 0 : 40); if (s) same++; else { add++; chg.push([(a + c) / 2, (b + d) / 2]); } });
    const BT = sh[0] || sh[1] ? B.texts.map((t) => Object.assign({}, t, { x: t.x + sh[0], y: t.y + sh[1] })) : B.texts, ta = new Set(A.texts.map((t) => t.s + '|' + Math.round(t.x / t.h) + '|' + Math.round(t.y / t.h))), tb = new Set(BT.map((t) => t.s + '|' + Math.round(t.x / t.h) + '|' + Math.round(t.y / t.h))), texts = { rem: [], add: [] };
    const tx = (t, l, col) => { R.ent(T.TEXT, l); R.text(Object.assign({}, t, { l, c: OPAQUE | col })); };
    A.texts.forEach((t) => { if (!tb.has(t.s + '|' + Math.round(t.x / t.h) + '|' + Math.round(t.y / t.h))) { tx(t, l1, 0xff4d4d); texts.rem.push(t); chg.push([t.x, t.y]); } });
    BT.forEach((t) => { const s = ta.has(t.s + '|' + Math.round(t.x / t.h) + '|' + Math.round(t.y / t.h)); tx(t, s ? l0 : l2, s ? 0x7c8694 : 0x22c55e); if (!s) { texts.add.push(t); chg.push([t.x, t.y]); } });
    const sc = R.finish({ unitToM: B.unitToM, unitsGuessed: false }); sc.diff = { rem, add, same, texts, shift: sh, zones: cluster(chg, Math.max(sc.view[2] - sc.view[0], sc.view[3] - sc.view[1]) / 40) }; return sc;
  }
  /* Yeni sürüm başka yere taşınmışsa: iki dosyada da tek geçen yazıların ortak kayması bulunur */
  function shiftOf(A, B, tol) {
    const uniq = (sc) => { const m = new Map(); sc.texts.forEach((t) => m.set(t.s, m.has(t.s) ? null : t)); return m; }, a = uniq(A), b = uniq(B), v = new Map(); let n = 0;
    a.forEach((t, s) => { const q = t && b.get(s); if (!q) return; n++; const k = Math.round((t.x - q.x) / (tol * 20)) + ':' + Math.round((t.y - q.y) / (tol * 20)), o = v.get(k) || { n: 0, d: [t.x - q.x, t.y - q.y] }; o.n++; v.set(k, o); });
    const z = [...v.values()].sort((x, y) => y.n - x.n)[0]; return z && z.n >= 3 && z.n > n * 0.4 && Math.hypot(...z.d) > tol * 20 ? z.d : [0, 0];
  }
  /* Yakın noktaları öbekler → [{box,n}] */
  function cluster(P, r) {
    const cells = new Map(); P.forEach((p) => { const k = Math.floor(p[0] / r) + ':' + Math.floor(p[1] / r); (cells.get(k) || cells.set(k, []).get(k)).push(p); }); const seen = new Set(), out = [];
    cells.forEach((_, k0) => { if (seen.has(k0)) return; const st = [k0], b = [Infinity, Infinity, -Infinity, -Infinity]; let n = 0; seen.add(k0); while (st.length) { const k = st.pop(), [cx, cy] = k.split(':').map(Number); for (const p of cells.get(k)) { n++; b[0] = Math.min(b[0], p[0]); b[1] = Math.min(b[1], p[1]); b[2] = Math.max(b[2], p[0]); b[3] = Math.max(b[3], p[1]); } for (let u = -1; u <= 1; u++) for (let v = -1; v <= 1; v++) { const q = cx + u + ':' + (cy + v); if (cells.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } } } out.push({ box: b, n }); });
    return out.sort((a, b) => b.n - a.n);
  }

  /* ================= etiket çözümleme (asistanın gözü) ================= */
  const up = (s) => String(s).toLocaleUpperCase('tr').replace(/\s+/g, ' ').trim();
  const RE = {
    elem: /^((?:TK|[SPKD])[A-ZÇĞİÖŞÜ]?-?\d{1,4}[A-Z]?)\b\s*(.*)$/, size: /\(?\s*(\d{2,4})\s*[\/xX×*]\s*(\d{2,4})\s*\)?/, sizeOnly: /^\(?\s*(\d{2,4})\s*[\/xX×*]\s*(\d{2,4})\s*\)?$/,
    rebar: /(\d+)\s*(?:[xX×]\s*(\d+)\s*)?[ΦØøφ⌀]\s*(\d{1,2})(?!\d)(?:\s*\/\s*(\d{1,3}(?:\/\d{1,3})*))?/g, len: /L\s*=\s*(\d+(?:[.,]\d+)?)/, scale: /(?:ÖLÇEK|ÖLCEK|OLCEK|SCALE)?\s*:?\s*1\s*[\/:]\s*(\d{1,4})\b/, conc: /\bC\s?(\d{2})(?:\s*\/\s*(\d{2}))?(?!\d)/, steel: /\b([BS]\s?[45]\d0\s?[A-Ca-c]?)\b/,
    sheet: /(PLANI|PLÂNI|DETAYI|DETAYLARI|AÇILIM|KESİTİ|KESİT\s|GÖRÜNÜŞ|VAZİYET|APLİKASYON|CEPHE)/, m2: /(\d+(?:[.,]\d+)?)\s*[mM]\s*[²2]/,
    room: /\b(SALON|OTURMA|MUTFAK|YATAK|EBEVEYN|ÇOCUK|BANYO|WC|W\.C|TUVALET|LAVABO|DUŞ|HOL|ANTRE|KORİDOR|GİRİŞ|BALKON|TERAS|KİLER|GİYİNME|DEPO|OFİS|TOPLANTI|MESCİT|SIĞINAK|KAZAN DAİRESİ|KAPICI|DÜKKAN|DÜKKÂN|OTOPARK|ÇAMAŞIR|ODA|ODASI|LOBİ|RESEPSİYON|SINIF|ATÖLYE|ARŞİV)\b/,
  };
  const KIND = { S: 'Kolon', P: 'Perde', K: 'Kiriş', D: 'Döşeme', TK: 'Temel kirişi' };
  function floorOf(name) { const m = name.match(/^(TK|[SPKD])([A-ZÇĞİÖŞÜ]?)-?(\d+)/); if (!m) return ''; if (m[2] === 'B') return 'Bodrum'; if (m[2] === 'Z') return 'Zemin'; if (m[2] === 'A') return 'Asma kat'; if (m[2] === 'Ç') return 'Çatı'; return m[3].length >= 3 ? `${+m[3].slice(0, -2)}. kat` : ''; }
  function analyze(sc) {
    const TX = sc.texts.map((t) => ({ t, s: up(t.s) })).filter((q) => q.s), el = new Map(), sheets = [], rooms = [], rebar = {}, conc = {}, steel = {}, axes = []; let rn = 0, rl = 0;
    const cell = 1, gh = medianH(sc) * 8 || cell, G = new Map(); TX.forEach((q, i) => { const k = Math.floor(q.t.x / gh) + ':' + Math.floor(q.t.y / gh); (G.get(k) || G.set(k, []).get(k)).push(i); });
    const near = (t, test, r) => { let b = null, bd = r; const cx = Math.floor(t.x / gh), cy = Math.floor(t.y / gh), n = Math.min(4, Math.ceil(r / gh)); for (let u = -n; u <= n; u++) for (let v = -n; v <= n; v++) for (const i of G.get(cx + u + ':' + (cy + v)) || []) { const q = TX[i]; if (q.t === t) continue; const d = Math.hypot(q.t.x - t.x, q.t.y - t.y); if (d < bd && test(q)) { bd = d; b = q; } } return b; };
    const ang = (a, b) => Math.abs(Math.sin((a.r || 0) - (b.r || 0))) < 0.1;
    for (const q of TX) {
      const { t, s } = q; let m;
      if (s.length < 40 && (m = s.match(RE.elem)) && (!m[2] || RE.size.test(m[2]) || /^[HD]\s*=/.test(m[2]) || /^\d/.test(m[2]))) {
        const name = m[1].replace('-', ''), pre = name.startsWith('TK') ? 'TK' : name[0]; let z = m[2].match(RE.size); if (!z && !m[2] && pre !== 'D') { const w = near(t, (p) => RE.sizeOnly.test(p.s) && ang(p.t, t), t.h * 5); if (w) z = w.s.match(RE.size); }
        const h = m[2].match(/[HD]\s*=\s*(\d+)/); let e = el.get(name); if (!e) el.set(name, (e = { name, kind: KIND[pre], pre, floor: floorOf(name), a: 0, b: 0, n: 0, at: [], sizes: {} }));
        if (e.n || z || h || name.length > 2) { e.n++; e.at.push(t); if (z) { const k = z[1] + '/' + z[2]; e.sizes[k] = (e.sizes[k] || 0) + 1; } if (h) e.h = +h[1]; }
      }
      RE.rebar.lastIndex = 0; let r, hit = false; while ((r = RE.rebar.exec(s))) { const d = +r[3]; if (d < 6 || d > 40) continue; hit = true; const n = +r[1] * (+r[2] || 1), o = (rebar[d] = rebar[d] || { d, labels: 0, n: 0, len: 0, withLen: 0 }); if (n > 5000) continue; o.labels++; o.n += n; rn++; let L = s.match(RE.len); if (!L) { const w = near(t, (p) => /^L\s*=\s*\d+$/.test(p.s) && ang(p.t, t), t.h * 7); L = w && w.s.match(RE.len); } if (L) { o.len += n * parseFloat(L[1].replace(',', '.')); o.withLen++; rl++; } }
      if (!hit) { if ((m = s.match(RE.conc)) && +m[1] >= 14 && +m[1] <= 60) { const k = 'C' + m[1] + (m[2] ? '/' + m[2] : ''); (conc[k] = conc[k] || []).push(t); } if ((m = s.match(RE.steel))) { const k = m[1].replace(/\s/g, ''); (steel[k] = steel[k] || []).push(t); } }
      if (s.length > 6 && s.length < 220 && RE.sheet.test(s) && !/NOT[: ]|ALINMAYAN|TARAFINDAK/.test(s) && !/^KESİT\s+\S+$/.test(s)) { const k = s.match(RE.scale); if (k || t.h >= medianH(sc) * 1.7) sheets.push({ title: titleOf(t.s), scale: k ? +k[1] : 0, conc: (s.match(RE.conc) || [])[0] || '', t }); }
      if (s.length < 34 && RE.room.test(s) && !RE.sheet.test(s) && !/BACA|MENFEZ|ŞAFT|YÖNETMEL|MÜH|KATSAYI|SİCİL|KAYITLI|HESA[BP]|ODASI NO/.test(s)) { const own = s.match(RE.m2), w = own ? null : near(t, (p) => RE.m2.test(p.s) && p.s.length < 24, t.h * 6), a = own || (w && w.s.match(RE.m2)); rooms.push({ name: titleOf(t.s).replace(RE.m2, '').trim(), text: a ? parseFloat(a[1].replace(',', '.')) : 0, t }); }
      if (s.length <= 3 && /^([A-ZÇĞİÖŞÜ]'?|\d{1,2}'?)$/.test(s) && /AKS|AXIS|GRID/.test(up(sc.layers[t.l].name))) axes.push({ s, t });
    }
    el.forEach((e, k) => { const all = Object.entries(e.sizes).sort((a, b) => b[1] - a[1]), z = (e.pre === 'P' && all.find((q) => Math.min(...q[0].split('/').map(Number)) <= 60)) || all[0]; if (z) { [e.a, e.b] = z[0].split('/').map(Number); } if (!z && (e.pre !== 'D' || !e.h) && (e.n < 2 || k.length < 4)) el.delete(k); });
    const A = { elems: [...el.values()].sort((a, b) => a.name.localeCompare(b.name, 'tr', { numeric: true })), sheets: dedupe(sheets, sc), rooms, rebar: Object.values(rebar).sort((a, b) => a.d - b.d), rebarCover: rn ? rl / rn : 0, conc, steel, axes };
    A.kind = A.elems.filter((e) => e.pre !== 'D').length > 8 || rn > 40 ? 'Statik' : rooms.length > 3 ? 'Mimari' : /TESİSAT|SIHHİ|MEKANİK/.test(sc.layers.map((l) => up(l.name)).join(' ')) ? 'Tesisat' : ''; A.unit = guessUnit(sc, A); return A;
  }
  const medianH = (sc) => { if (sc._mh != null) return sc._mh; const h = sc.texts.map((t) => t.h).sort((a, b) => a - b); return (sc._mh = h[h.length >> 1] || 0); };
  const titleOf = (s) => String(s).replace(/\s+/g, ' ').trim();
  /* Pafta kutusu: başlığın içinde ya da en yakınında olduğu çizim adası */
  function dedupe(l, sc) {
    if (!l.length) return []; const V = sc.view, W = Math.max(V[2] - V[0], V[3] - V[1]), f = new Float32Array(sc.seg), [ox, oy] = sc.origin, P = [], st = Math.max(1, Math.floor(sc.ns / 150000)); for (let i = 0; i < sc.ns; i += st) P.push([(f[i * 8] + f[i * 8 + 2]) / 2 + ox, (f[i * 8 + 1] + f[i * 8 + 3]) / 2 + oy]);
    const dist = (b, t) => Math.hypot(Math.max(b[0] - t.x, 0, t.x - b[2]), Math.max(b[1] - t.y, 0, t.y - b[3])), big = l.filter((q) => q.scale), lv = [160, 260, 420, 700, 1100, 1700, 2600].map((k) => cluster(P, W / k).filter((c) => c.n > 25));
    /* Ölçeği yazan paftalar: küçük adaların her biri en yakın başlığa verilir */
    const near1 = new Map(); if (big.length > 1) { const st = Math.max(1, Math.floor(P.length / 60000)); for (let i = 0; i < P.length; i += st) { const x = P[i][0], y = P[i][1]; let b = null, bd = Infinity; for (const q of big) { const d = Math.hypot(q.t.x - x, q.t.y - y); if (d < bd) { bd = d; b = q; } } (near1.get(b) || near1.set(b, []).get(b)).push([x, y, bd]); } }
    const own = new Map(); if (big.length > 1) cluster(P, W / 1100).forEach((c) => { if (c.n < 6) return; const x = (c.box[0] + c.box[2]) / 2, y = (c.box[1] + c.box[3]) / 2; let b = null, bd = Infinity; big.forEach((q) => { const d = Math.hypot(q.t.x - x, q.t.y - y); if (d < bd) { bd = d; b = q; } }); (own.get(b) || own.set(b, []).get(b)).push([bd, c.box]); });
    /* Paftalar birbirine yakınsa kaba öbekleme hepsini birleştirir: komşu başlığa taşmayan en geniş ada seçilir */
    l.forEach((s) => {
      const peers = (s.scale ? big : l).filter((q) => q !== s && q.title !== s.title), o = peers.map((q) => Math.hypot(q.t.x - s.t.x, q.t.y - s.t.y)).sort((a, b) => a - b)[0] || W; let box = null;
      for (const isl of lv) { const near = isl.map((q) => ({ q, d: dist(q.box, s.t), w: Math.max(q.box[2] - q.box[0], q.box[3] - q.box[1]) })).filter((c) => c.d < o * 0.35 && c.w > s.t.h * 8 && !peers.some((p) => dist(c.q.box, p.t) <= Math.max(c.d * 1.3, s.t.h * 6))).sort((a, b) => b.q.n / (1 + b.d / o * 3) - a.q.n / (1 + a.d / o * 3))[0]; if (near) { box = near.q.box.slice(); break; } }
      const w = (own.get(s) || []).filter(([d]) => d < o * 1.6).map((q) => q[1]); let u = null; if (w.length) { u = [Math.min(...w.map((q) => q[0])), Math.min(...w.map((q) => q[1])), Math.max(...w.map((q) => q[2])), Math.max(...w.map((q) => q[3]))]; if (Math.max(u[2] - u[0], u[3] - u[1]) >= o * 2.6) u = null; }
      if (s.scale && big.length > 1) { const v = near1.get(s) || [], xs = v.filter((q) => q[2] < o * 0.95); if (xs.length > 60) { const X = xs.map((q) => q[0]).sort((a, b) => a - b), Y = xs.map((q) => q[1]).sort((a, b) => a - b), a = Math.floor(X.length * 0.01), z = X.length - 1 - a, r = [X[a], Y[a], X[z], Y[z]], A = (q) => (q[2] - q[0]) * (q[3] - q[1]); if (!u || A(u) < A(r) * 0.5) u = r; } }
      if (u) box = u;
      const h = Math.min(o * 0.6, W * 0.3), pad = box ? Math.max(box[2] - box[0], box[3] - box[1]) * 0.04 : 0, tw = s.t.s.length * s.t.h * 0.6; s.box = box ? [Math.min(box[0], s.t.x) - pad, Math.min(box[1], s.t.y) - pad, Math.max(box[2], s.t.ha === 0 ? Math.min(s.t.x + tw, box[2] + tw * 0.3) : box[2]) + pad, Math.max(box[3], s.t.y) + pad] : [s.t.x - h, s.t.y - h, s.t.x + h, s.t.y + h];
    });
    const seen = new Set(); return l.filter((s) => { const k = up(s.title) + '|' + Math.round(s.t.x / (W / 60)) + '|' + Math.round(s.t.y / (W / 60)); if (seen.has(k)) return false; seen.add(k); return true; }).sort((a, b) => a.title.localeCompare(b.title, 'tr', { numeric: true }));
  }
  /* Birim denetimi: "S101 (80/40)" etiketinin yakınındaki 80×40 dikdörtgen kaç çizim birimi? Dosyanın beyan ettiği birim yanlış olabiliyor. */
  function guessUnit(sc, A) {
    const vote = {}, E = sc.ents, OK = new Set([T.HATCH, T.SOLID, T.PLINE]); let n = 0, all = 0;
    for (const e of A.elems) {
      if (!e.a || (e.pre !== 'S' && e.pre !== 'P') || Math.min(e.a, e.b) > 60 || n > 500) continue;
      for (const t of e.at.slice(0, 7)) { n++; const r = Math.max(t.h * 10, 1), seen = new Set(), got = new Set(); query(sc, [t.x - r, t.y - r, t.x + r, t.y + r], null, (i) => { const k = sc._u[i * 8 + 7]; if (seen.has(k)) return; seen.add(k); if (!OK.has(E.t[k]) || !(E.a[k] > 0)) return; const u = Math.sqrt(E.a[k] / (e.a * e.b)), z = [0.01, 0.1, 1, 10].find((v) => Math.abs(u / v - 1) < 0.01); if (z) got.add(z); }); got.forEach((z) => { vote[z] = (vote[z] || 0) + 1; all++; }); }
    }
    const b = Object.entries(vote).sort((x, y) => y[1] - x[1])[0]; return b && b[1] >= 4 && b[1] > all * 0.7 ? { unitToM: 0.01 / +b[0], votes: b[1] } : null;   // etiketler cm kabul edilir
  }
  const KGM = (d) => (d * d) / 162;

  /* Eski sürümde kaydedilmiş DXF sahnesi (ents listesi) → yeni sahne */
  function fromLegacy(old) {
    const B = new Builder(), hex = (h) => { const v = parseInt(String(h || '').replace('#', '').replace(/^(.)(.)(.)$/, '$1$1$2$2$3$3'), 16); return Number.isFinite(v) ? OPAQUE | v | (v === 0xffffff ? FG : 0) : FG | OPAQUE | 0xffffff; };
    const L = {}; Object.entries(old.layers || {}).forEach(([k, l]) => { L[k] = [B.layer(l.n || k, { col: hex(l.c) }), hex(l.c), l.dash ? B.lineType(k, l.dash.concat(0, 0).slice(0, 4).map((x) => x * 2)) : 0, l.w > 1.5 ? 50 : 0]; });
    (old.ents || []).forEach((e) => {
      const [li, lc, lt, lw] = L[e.l] || (L[e.l] = [B.layer(e.l), FG | OPAQUE | 0xffffff, 0, 0]), c = e.col ? hex(e.col[0]) : lc;
      if (e.t === 'l') { B.ent(T.LINE, li, Math.hypot(e.p[2] - e.p[0], e.p[3] - e.p[1])); B.seg(e.p[0], e.p[1], e.p[2], e.p[3], c, lt, lw); }
      else if (e.t === 'p' && e.p.length > 1) { B.ent(e.f ? T.SOLID : T.PLINE, li, polyLen(e.p, e.c), e.c ? polyArea(e.p) : 0); if (e.f) B.fill([e.p], c); B.path(e.p, e.c, c, lt, lw); }
      else if (e.t === 'c') { B.ent(T.CIRCLE, li, TAU * e.r, Math.PI * e.r * e.r); B.circle(e.x, e.y, e.r, 0, TAU); if (e.f) B.fill([arcPts(e.x, e.y, e.r, 0, TAU).slice(0, -1)], c); B.path(arcPts(e.x, e.y, e.r, 0, TAU), false, c, lt, lw); }
      else if (e.t === 'a') { B.ent(T.ARC, li, Math.abs(e.a1 - e.a0) * e.r); B.circle(e.x, e.y, e.r, e.a0, e.a1); B.path(arcPts(e.x, e.y, e.r, e.a0, e.a1), false, c, lt, lw); }
      else if (e.t === 't') { B.ent(T.TEXT, li); B.text({ x: e.x, y: e.y, h: e.h * (old.v ? 1 : 0.75), s: e.s, r: 0, ha: e.a === 'r' ? 2 : e.a === 'l' ? 0 : 1, va: 2, w: 1, l: li, c }); }
    });
    return B.finish({ unitToM: old.unitToM || null, unitsGuessed: !!old.unitsGuessed });
  }

  /* /i bayrağı ı–I ve i–İ eşlemez: hem özgün ada hem Türkçe büyük harfe bakılır */
  const like = (re, s) => re.test(s) || re.test(up(s));
  G.SSCad = { like, T, TN, FG, OPAQUE, TAU, Builder, fillLoops, hatchLines, arcPts, bulgePath, polyLen, polyArea, signed, centroid, labelPoint, inside, segDist, buildGrid, query, snap, pick, info, entSegs, windowSum, layerSum, region, face, diff, cluster, analyze, floorOf, KIND, KGM, RE, up, fromLegacy, medianH, textBox };
})(typeof globalThis !== 'undefined' ? globalThis : self);
