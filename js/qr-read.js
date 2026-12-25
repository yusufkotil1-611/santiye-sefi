/* E-Sefim — karekod (QR) okuyucu. Kendi yazdığımız, bağımlılıksız çözücü; DOM'suz çekirdek Node'da test edilir.
   SS.qr.decode(rgba, w, h) → metin | null.  Tarayıcıda hazır okuyucu varsa (BarcodeDetector) önce o denenir, yoksa (iPhone) bu çalışır.
   Adımlar: gri ton → yerel eşik → üç köşe deseni → hizalama desenleri → örnekleme → hata düzeltme (Reed–Solomon) → metin. */
(function (root) {
  'use strict';
  const SS = (root.SS = root.SS || {}), Q = (SS.qr = {});

  /* ---------- tablolar (ISO/IEC 18004) ---------- */
  const ECW = ['7,10,15,20,26,18,20,24,30,18,20,24,26,30,22,24,28,30,28,28,28,28,30,30,26,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30', '10,16,26,18,24,16,18,22,22,26,30,22,22,24,24,28,28,26,26,26,26,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28,28', '13,22,18,26,18,24,18,22,20,24,28,26,24,20,30,24,28,28,26,30,28,30,30,30,30,28,30,30,30,30,30,30,30,30,30,30,30,30,30,30', '17,28,22,16,22,28,26,26,24,28,24,28,22,24,24,30,28,28,26,28,30,24,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30,30'].map((s) => s.split(',').map(Number));
  const ECB = ['1,1,1,1,1,2,2,2,2,4,4,4,4,4,6,6,6,6,7,8,8,9,9,10,12,12,12,13,14,15,16,17,18,19,19,20,21,22,24,25', '1,1,1,2,2,4,4,4,5,5,5,8,9,9,10,10,11,13,14,16,17,17,18,20,21,23,25,26,28,29,31,33,35,37,38,40,43,45,47,49', '1,1,2,2,4,4,6,6,8,8,8,10,12,16,12,17,16,18,21,20,23,23,25,27,29,34,34,35,38,40,43,45,48,51,53,56,59,62,65,68', '1,1,2,4,4,4,5,6,8,8,11,11,16,16,18,16,19,21,25,25,25,34,30,32,35,37,40,42,45,48,51,54,57,60,63,66,70,74,77,81'].map((s) => s.split(',').map(Number));
  const LEVEL = { 1: 0, 0: 1, 3: 2, 2: 3 };   // biçim bitleri → L M Q H
  const alignPos = (v) => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, step = Math.floor((v * 8 + n * 3 + 5) / (n * 4 - 4)) * 2, out = [6]; for (let p = v * 4 + 10, i = 0; i < n - 1; i++, p -= step) out.splice(1, 0, p); return out; };
  const rawBits = (v) => { let r = (16 * v + 128) * v + 64; if (v >= 2) { const n = Math.floor(v / 7) + 2; r -= (25 * n - 10) * n - 55; if (v >= 7) r -= 36; } return r; };
  const bch = (d, g, n) => { let r = d; for (let i = 0; i < n; i++) r = (r << 1) ^ ((r >>> (n - 1)) * g); return (d << n) | r; };
  const FORMATS = Array.from({ length: 32 }, (_, d) => bch(d, 0x537, 10) ^ 0x5412), VERSIONS = Array.from({ length: 34 }, (_, i) => bch(i + 7, 0x1f25, 12));
  const dist = (a, b) => { let x = a ^ b, n = 0; while (x) { x &= x - 1; n++; } return n; };
  const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, (x) => x % 3, (x, y) => (x + y) % 3, (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2, (x, y) => ((x * y) % 2) + ((x * y) % 3), (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2];

  /* ---------- Reed–Solomon (GF 256, 0x11d) ---------- */
  const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
  for (let i = 0, x = 1; i < 255; i++) { EXP[i] = EXP[i + 255] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
  const mul = (a, b) => (a && b ? EXP[LOG[a] + LOG[b]] : 0), inv = (a) => EXP[255 - LOG[a]];
  const evalP = (p, x) => { let y = 0; for (let i = p.length - 1; i >= 0; i--) y = mul(y, x) ^ p[i]; return y; };   // p[0] sabit terim
  function rsFix(cw, ne) {
    const n = cw.length, S = new Uint8Array(ne); let ok = true;
    for (let i = 0; i < ne; i++) { let s = 0; for (let k = 0; k < n; k++) s = mul(s, EXP[i]) ^ cw[k]; S[i] = s; if (s) ok = false; }
    if (ok) return true;
    let C = [1], B = [1], L = 0, m = 1, b = 1;   // Berlekamp–Massey
    for (let i = 0; i < ne; i++) {
      let d = S[i]; for (let k = 1; k <= L; k++) d ^= mul(C[k] || 0, S[i - k]);
      if (!d) { m++; continue; }
      const T = C.slice(), k = mul(d, inv(b)); for (let j = 0; j < B.length; j++) C[j + m] = (C[j + m] || 0) ^ mul(k, B[j]);
      for (let j = 0; j < C.length; j++) C[j] = C[j] || 0;
      if (2 * L <= i) { L = i + 1 - L; B = T; b = d; m = 1; } else m++;
    }
    while (C.length > 1 && !C[C.length - 1]) C.pop();
    if (L * 2 > ne || C.length - 1 !== L) return false;
    const O = new Array(ne).fill(0); for (let i = 0; i < ne; i++) for (let k = 0; k <= Math.min(i, C.length - 1); k++) O[i] ^= mul(C[k], S[i - k]);
    let found = 0;
    for (let p = 0; p < n; p++) {
      const e = n - 1 - p, xi = EXP[(255 - (e % 255)) % 255]; if (evalP(C, xi)) continue;
      let dd = 0; for (let k = 1; k < C.length; k += 2) dd ^= mul(C[k], k === 1 ? 1 : EXP[(LOG[xi] * (k - 1)) % 255]);
      if (!dd) return false; cw[p] ^= mul(EXP[e % 255], mul(evalP(O, xi), inv(dd))); found++;
    }
    if (found !== L) return false;
    for (let i = 0; i < ne; i++) { let s = 0; for (let k = 0; k < n; k++) s = mul(s, EXP[i]) ^ cw[k]; if (s) return false; }
    return true;
  }

  /* ---------- modül tablosu → metin ---------- */
  function funcMap(v, n) {
    const f = new Uint8Array(n * n), box = (x, y, w, h) => { for (let j = Math.max(0, y); j < Math.min(n, y + h); j++) for (let i = Math.max(0, x); i < Math.min(n, x + w); i++) f[j * n + i] = 1; };
    box(0, 0, 9, 9); box(n - 8, 0, 8, 9); box(0, n - 8, 9, 8); box(6, 0, 1, n); box(0, 6, n, 1);
    const a = alignPos(v), l = a.length - 1; a.forEach((x, i) => a.forEach((y, j) => { if ((i === 0 && j === 0) || (i === l && j === 0) || (i === 0 && j === l)) return; box(x - 2, y - 2, 5, 5); }));
    if (v >= 7) { box(n - 11, 0, 3, 6); box(0, n - 11, 6, 3); } return f;
  }
  function bitsToText(data, v) {
    let p = 0; const total = data.length * 8, get = (n) => { let r = 0; for (let i = 0; i < n; i++, p++) r = (r << 1) | (p < total ? (data[p >> 3] >> (7 - (p & 7))) & 1 : 0); return r >>> 0; };
    const cc = (a) => a[v < 10 ? 0 : v < 27 ? 1 : 2], AN = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:', out = []; let bytes = [];
    const flush = () => { if (!bytes.length) return; const u = new Uint8Array(bytes); bytes = []; let s; try { s = new TextDecoder('utf-8', { fatal: true }).decode(u); } catch (e) { try { s = new TextDecoder('windows-1254').decode(u); } catch (e2) { s = Array.from(u, (c) => String.fromCharCode(c)).join(''); } } out.push(s); };
    while (total - p >= 4) {
      const m = get(4); if (!m) break;
      if (m === 4) { const n = get(cc([8, 16, 16])); if (n * 8 > total - p) return null; for (let i = 0; i < n; i++) bytes.push(get(8)); }
      else if (m === 1) { flush(); let n = get(cc([10, 12, 14])), s = ''; while (n >= 3) { s += String(get(10)).padStart(3, '0'); n -= 3; } if (n === 2) s += String(get(7)).padStart(2, '0'); else if (n === 1) s += get(4); out.push(s); }
      else if (m === 2) { flush(); let n = get(cc([9, 11, 13])), s = ''; while (n >= 2) { const x = get(11); s += (AN[Math.floor(x / 45)] || '') + (AN[x % 45] || ''); n -= 2; } if (n) s += AN[get(6)] || ''; out.push(s); }
      else if (m === 7) { const b = get(8); if ((b & 0xc0) === 0x80) get(8); else if ((b & 0xe0) === 0xc0) get(16); }
      else if (m === 3) get(16); else if (m === 5 || m === 9) { if (m === 9) get(8); } else return null;
    }
    flush(); return out.join('');
  }
  /* m: n×n, 1 = koyu */
  Q.fromMatrix = (m, n) => {
    const v = (n - 17) / 4; if (v < 1 || v > 40 || v % 1) return null; const g = (x, y) => m[y * n + x]; let f1 = 0, f2 = 0;
    for (let i = 0; i < 6; i++) f1 |= g(8, i) << i; f1 |= (g(8, 7) << 6) | (g(8, 8) << 7) | (g(7, 8) << 8); for (let i = 9; i < 15; i++) f1 |= g(14 - i, 8) << i;
    for (let i = 0; i < 8; i++) f2 |= g(n - 1 - i, 8) << i; for (let i = 8; i < 15; i++) f2 |= g(8, n - 15 + i) << i;
    const cand = FORMATS.map((c, d) => ({ d, e: Math.min(dist(c, f1), dist(c, f2)) })).filter((c) => c.e <= 3).sort((a, b) => a.e - b.e); if (!cand.length) return null;
    const lv = LEVEL[cand[0].d >> 3], mask = MASK[cand[0].d & 7], fn = funcMap(v, n), raw = new Uint8Array(rawBits(v) >> 3); let i = 0;
    for (let r = n - 1; r >= 1; r -= 2) { if (r === 6) r = 5; for (let k = 0; k < n; k++) for (let j = 0; j < 2; j++) { const x = r - j, y = ((r + 1) & 2) === 0 ? n - 1 - k : k; if (fn[y * n + x] || i >= raw.length * 8) continue; if (g(x, y) ^ (mask(x, y) === 0 ? 1 : 0)) raw[i >> 3] |= 128 >> (i & 7); i++; } }
    const nb = ECB[lv][v - 1], ne = ECW[lv][v - 1], short = nb - (raw.length % nb), sl = Math.floor(raw.length / nb), bl = Array.from({ length: nb }, (_, b) => new Uint8Array(sl + (b < short ? 0 : 1))); let p = 0;
    for (let k = 0; k < sl + 1 - ne; k++) for (let b = 0; b < nb; b++) if (k < bl[b].length - ne) bl[b][k] = raw[p++];
    for (let k = 0; k < ne; k++) for (let b = 0; b < nb; b++) bl[b][bl[b].length - ne + k] = raw[p++];
    const data = []; for (const b of bl) { if (!rsFix(b, ne)) return null; for (let k = 0; k < b.length - ne; k++) data.push(b[k]); }
    return bitsToText(Uint8Array.from(data), v);
  };

  /* ---------- görüntü → ikili ---------- */
  function toGray(rgba, w, h) { const g = new Uint8Array(w * h); for (let i = 0, j = 0; i < g.length; i++, j += 4) g[i] = (rgba[j] * 77 + rgba[j + 1] * 151 + rgba[j + 2] * 28) >> 8; return g; }
  /* Yerel ortalamaya göre eşik: gölgeli ve buruşuk kâğıtta da çalışır */
  function binarize(g, w, h, win, bias) {
    const W = w + 1, S = new Uint32Array(W * (h + 1)); for (let y = 0; y < h; y++) { let r = 0; for (let x = 0; x < w; x++) { r += g[y * w + x]; S[(y + 1) * W + x + 1] = S[y * W + x + 1] + r; } }
    const b = new Uint8Array(w * h), R = Math.max(4, win >> 1);
    for (let y = 0; y < h; y++) { const y0 = Math.max(0, y - R), y1 = Math.min(h, y + R + 1); for (let x = 0; x < w; x++) { const x0 = Math.max(0, x - R), x1 = Math.min(w, x + R + 1), s = S[y1 * W + x1] - S[y0 * W + x1] - S[y1 * W + x0] + S[y0 * W + x0]; b[y * w + x] = g[y * w + x] * (x1 - x0) * (y1 - y0) < s * bias ? 1 : 0; } }
    return b;
  }

  /* ---------- köşe desenleri (1:1:3:1:1) ---------- */
  const ratio = (c, tol = 0.55) => { const t = c[0] + c[1] + c[2] + c[3] + c[4]; if (t < 7) return 0; const m = t / 7, d = m * tol + 0.6; return Math.abs(c[0] - m) < d && Math.abs(c[1] - m) < d && Math.abs(c[2] - 3 * m) < 3 * d && Math.abs(c[3] - m) < d && Math.abs(c[4] - m) < d ? m : 0; };
  function cross(b, w, h, x, y, dx, dy, max) {
    const at = (k) => { const X = Math.round(x + dx * k), Y = Math.round(y + dy * k); return X < 0 || Y < 0 || X >= w || Y >= h ? -1 : b[Y * w + X]; }, c = [0, 0, 0, 0, 0]; if (at(0) !== 1) return null; let k = 0;
    while (at(k) === 1) { c[2]++; k++; } const a1 = k; while (at(k) === 0 && c[3] < max) { c[3]++; k++; } while (at(k) === 1 && c[4] < max) { c[4]++; k++; }
    k = -1; while (at(k) === 1) { c[2]++; k--; } const a0 = k; while (at(k) === 0 && c[1] < max) { c[1]++; k--; } while (at(k) === 1 && c[0] < max) { c[0]++; k--; }
    const m = ratio(c); return m ? { m, off: (a1 + a0) / 2 } : null;
  }
  function finders(b, w, h) {
    const F = [];
    for (let y = 0; y < h; y++) {
      const c = [0, 0, 0, 0, 0]; let st = 0;
      const test = (end) => {
        const m = ratio(c); if (!m) return; let cx = end - c[4] - c[3] - c[2] / 2 - 0.5, cy = y; const mx = Math.ceil(m * 4) + 4;
        const v = cross(b, w, h, cx, cy, 0, 1, mx); if (!v || v.m > m * 2.2 || v.m < m / 2.2) return; cy += v.off;
        const u = cross(b, w, h, cx, cy, 1, 0, mx); if (!u) return; cx += u.off; const M = (u.m + v.m) / 2;
        const f = F.find((q) => Math.abs(q.x - cx) < M * 2 && Math.abs(q.y - cy) < M * 2);
        if (f) { f.x = (f.x * f.n + cx) / (f.n + 1); f.y = (f.y * f.n + cy) / (f.n + 1); f.m = (f.m * f.n + M) / (f.n + 1); f.n++; } else F.push({ x: cx, y: cy, m: M, n: 1 });
      };
      for (let x = 0; x < w; x++) {
        if (b[y * w + x]) { if (st & 1) st++; c[st]++; }
        else if (st & 1) c[st]++;
        else if (st === 4) { test(x); c[0] = c[2]; c[1] = c[3]; c[2] = c[4]; c[3] = 1; c[4] = 0; st = 3; }
        else if (c[0]) { st++; c[st]++; }
      }
      if (st === 4) test(w);
    }
    return F.filter((f) => f.n > 1).sort((a, b) => b.n * b.m - a.n * a.m).slice(0, 14);
  }
  /* Dik açılı ikizkenar üçgene en yakın üçlüler */
  function triples(F) {
    const out = [], d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
    for (let i = 0; i < F.length; i++) for (let j = i + 1; j < F.length; j++) for (let k = j + 1; k < F.length; k++) {
      const t = [F[i], F[j], F[k]], s = t.map((a, q) => d(t[(q + 1) % 3], t[(q + 2) % 3])), z = s.indexOf(Math.max(...s)), A = t[z], p = t[(z + 1) % 3], q = t[(z + 2) % 3], a = d(A, p), c = d(A, q), hy = s[z];
      const mm = Math.max(...t.map((x) => x.m)) / Math.min(...t.map((x) => x.m)); if (mm > 1.9 || Math.min(a, c) < 12 * A.m * 0.7) continue;
      const e = Math.abs(1 - a / c) + Math.abs(1 - Math.hypot(a, c) / hy) * 2 + (mm - 1) * 0.6; if (e > 1.1) continue;
      const cr = (p.x - A.x) * (q.y - A.y) - (p.y - A.y) * (q.x - A.x); out.push({ e, tl: A, tr: cr > 0 ? p : q, bl: cr > 0 ? q : p });
    }
    return out.sort((x, y) => x.e - y.e).slice(0, 6);
  }

  /* ---------- izdüşüm ---------- */
  function homography(src, dst) {
    const A = []; src.forEach(([x, y], i) => { const [u, v] = dst[i]; A.push([x, y, 1, 0, 0, 0, -u * x, -u * y, u], [0, 0, 0, x, y, 1, -v * x, -v * y, v]); });
    for (let c = 0; c < 8; c++) { let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; if (Math.abs(A[p][c]) < 1e-9) return null; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < 8; r++) if (r !== c) { const f = A[r][c] / A[c][c]; if (f) for (let k = c; k < 9; k++) A[r][k] -= f * A[c][k]; } }
    const H = A.map((r, i) => r[8] / r[i]); return (x, y) => { const z = H[6] * x + H[7] * y + 1; return [(H[0] * x + H[1] * y + H[2]) / z, (H[3] * x + H[4] * y + H[5]) / z]; };
  }
  /* Tahmin edilen yerin çevresinde 5×5 hizalama desenini arar (merkez koyu, halka açık, dış halka koyu) */
  const RING = []; for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) RING.push([i, j, Math.max(Math.abs(i), Math.abs(j)) === 1 ? 0 : 1]);
  function findAlign(b, w, h, map, mx, my, reach) {
    const [px, py] = map(mx, my), [ax, ay] = map(mx + 1, my), [bx, by] = map(mx, my + 1), ux = ax - px, uy = ay - py, vx = bx - px, vy = by - py; let top = 0, X = 0, Y = 0, n = 0; const st = Math.max(0.34, 1 / Math.max(1, Math.hypot(ux, uy)));
    for (let j = -reach; j <= reach; j += st) for (let i = -reach; i <= reach; i += st) {
      const cx = px + ux * i + vx * j, cy = py + uy * i + vy * j; let s = 0;
      for (const [p, q, d] of RING) { const x = Math.round(cx + ux * p + vx * q), y = Math.round(cy + uy * p + vy * q); if (x < 0 || y < 0 || x >= w || y >= h) { s = -99; break; } if (b[y * w + x] === d) s++; }
      s -= Math.hypot(i, j) * 0.05; if (s > top + 0.3) { top = s; X = cx; Y = cy; n = 1; } else if (s > top - 0.3 && n && Math.hypot(cx - X / n, cy - Y / n) < Math.hypot(ux, uy)) { X += cx; Y += cy; n++; }
    }
    return top >= 21 ? { x: X / n, y: Y / n, s: top } : null;
  }

  function sample(b, w, h, n, map) {
    const m = new Uint8Array(n * n), [x0, y0] = map(n / 2, n / 2), [x1, y1] = map(n / 2 + 1, n / 2), r = Math.hypot(x1 - x0, y1 - y0) >= 2.6 ? 0.22 : 0;
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const at = (dx, dy) => { const [X, Y] = map(x + 0.5 + dx, y + 0.5 + dy), i = Math.round(X), j = Math.round(Y); return i < 0 || j < 0 || i >= w || j >= h ? 0 : b[j * w + i]; };
      m[y * n + x] = r ? (at(0, 0) * 2 + at(r, 0) + at(-r, 0) + at(0, r) + at(0, -r) >= 3 ? 1 : 0) : at(0, 0);
    }
    return m;
  }
  /* Sürüm 7 ve üstünde sürüm numarası karekodun içinde de yazılıdır */
  function readVersion(m, n) { let a = 0, c = 0; for (let i = 0; i < 18; i++) { const p = n - 11 + (i % 3), q = Math.floor(i / 3); a |= m[q * n + p] << i; c |= m[p * n + q] << i; } let best = 0, e = 4; VERSIONS.forEach((v, i) => { const x = Math.min(dist(v, a), dist(v, c)); if (x < e) { e = x; best = i + 7; } }); return best; }

  /* Okunamayan (yırtık, bulanık) kodda telefon donmasın diye süre sınırı */
  let stop = Infinity; const late = () => Date.now() > stop;
  function tryTriple(b, w, h, t) {
    const d = (a, c) => Math.hypot(a.x - c.x, a.y - c.y), M = (t.tl.m + t.tr.m + t.bl.m) / 3, est = Math.round(((d(t.tl, t.tr) + d(t.tl, t.bl)) / 2 / M + 7 - 17) / 4), seen = new Set(), order = [0, -1, 1, -2, 2, -3, 3].map((k) => est + k);
    for (let q = 0; q < order.length && !late(); q++) {
      const v = order[q]; if (v < 1 || v > 40 || seen.has(v)) continue; seen.add(v); const n = 17 + 4 * v, e = n - 3.5;
      const flat = homography([[3.5, 3.5], [e, 3.5], [3.5, e], [e, e]], [[t.tl.x, t.tl.y], [t.tr.x, t.tr.y], [t.bl.x, t.bl.y], [t.tr.x + t.bl.x - t.tl.x, t.tr.y + t.bl.y - t.tl.y]]); if (!flat) continue;
      if (v >= 7) { const rv = readVersion(sample(b, w, h, n, flat), n); if (rv && rv !== v && !seen.has(rv)) { order.splice(q + 1, 0, rv); } }
      const maps = [], pos = alignPos(v), z = n - 6.5;
      if (v >= 2) {
        const a = [3, 6, 10].map((r) => findAlign(b, w, h, flat, z, z, r)).find(Boolean);
        if (a) { const H = homography([[3.5, 3.5], [e, 3.5], [3.5, e], [z, z]], [[t.tl.x, t.tl.y], [t.tr.x, t.tr.y], [t.bl.x, t.bl.y], [a.x, a.y]]); if (H) maps.push(H); }
      }
      maps.push(flat);
      for (const H of maps) {
        if (late()) return null;
        const r = Q.fromMatrix(sample(b, w, h, n, H), n); if (r != null && r !== '') return r;
        if (v < 7) continue;
        /* Kıvrık kâğıt: bütün hizalama desenlerini bul, aradaki kaymayı noktalar arasında yay */
        const L = pos.length, D = pos.map(() => pos.map(() => null)); let hit = 0;
        pos.forEach((py, j) => pos.forEach((px, i) => { if ((i === 0 && j === 0) || (i === L - 1 && j === 0) || (i === 0 && j === L - 1)) { D[j][i] = [0, 0]; return; } const a = findAlign(b, w, h, H, px + 0.5, py + 0.5, 2.6); if (a) { const [X, Y] = H(px + 0.5, py + 0.5); D[j][i] = [a.x - X, a.y - Y]; hit++; } }));
        if (hit < 2) continue;
        for (let pass = 0; pass < L; pass++) D.forEach((row, j) => row.forEach((c, i) => { if (c) return; const nb = [[0, 1], [0, -1], [1, 0], [-1, 0]].map(([p, s]) => D[j + p] && D[j + p][i + s]).filter(Boolean); if (nb.length) row[i] = [nb.reduce((s, x) => s + x[0], 0) / nb.length, nb.reduce((s, x) => s + x[1], 0) / nb.length]; }));
        const cell = (x) => { let i = 0; while (i < L - 2 && x > pos[i + 1] + 0.5) i++; return [i, Math.max(-0.3, Math.min(1.3, (x - pos[i] - 0.5) / (pos[i + 1] - pos[i])))]; };
        const warp = (x, y) => { const [i, fx] = cell(x), [j, fy] = cell(y), [X, Y] = H(x, y), A = D[j][i] || [0, 0], B = D[j][i + 1] || A, C = D[j + 1][i] || A, E = D[j + 1][i + 1] || C, k = (o) => (A[o] * (1 - fx) + B[o] * fx) * (1 - fy) + (C[o] * (1 - fx) + E[o] * fx) * fy; return [X + k(0), Y + k(1)]; };
        const r2 = Q.fromMatrix(sample(b, w, h, n, warp), n); if (r2 != null && r2 !== '') return r2;
      }
    }
    return null;
  }

  Q.decodeGray = (g, w, h, quick, ms = quick ? 700 : 3000) => {
    stop = Date.now() + ms;
    const s = Math.min(w, h), tries = quick ? [[s / 12, 0.92]] : [[s / 12, 0.92], [s / 24, 0.94], [s / 5, 0.9], [s / 40, 0.97]];
    for (const [win, bias] of tries) { const b = binarize(g, w, h, Math.max(16, Math.round(win)), bias), F = finders(b, w, h); if (F.length < 3) { if (late()) return null; continue; } for (const t of triples(F)) { if (late()) return null; const r = tryTriple(b, w, h, t); if (r) return r; } }
    return null;
  };
  Q.decode = (rgba, w, h, quick, ms) => Q.decodeGray(toGray(rgba, w, h), w, h, quick, ms);

  /* ---------- tarayıcı yardımcıları ---------- */
  let det;
  const native = async () => { if (det !== undefined) return det; det = null; try { if (root.BarcodeDetector && (await root.BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new root.BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { /* desteklenmiyor */ } return det; };
  /* Tuvaldeki karekodu okur; küçük ve büyük ölçekte dener */
  Q.fromCanvas = async (cv, quick) => {
    const d = await native(); if (d) { try { const r = await d.detect(cv); if (r.length && r[0].rawValue) return r[0].rawValue; } catch (e) { /* aşağıdaki çözücüye geç */ } }
    const W = cv.width, H = cv.height, sizes = quick ? [1100] : [1100, 1800, 700, 2600];
    for (const mx of sizes) {
      const k = mx / Math.max(W, H); if (k > 1.6 && mx !== sizes[0]) continue; const c = document.createElement('canvas'), s = Math.min(2, k); c.width = Math.round(W * s); c.height = Math.round(H * s);
      const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(cv, 0, 0, c.width, c.height); const r = Q.decode(x.getImageData(0, 0, c.width, c.height).data, c.width, c.height, quick); if (r) return r;
      if (!quick) await new Promise((q) => setTimeout(q));
    }
    return null;
  };
})(typeof window !== 'undefined' ? window : globalThis);
