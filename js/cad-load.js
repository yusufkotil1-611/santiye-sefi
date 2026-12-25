/* Çizim yükleyici — DWG/DXF (Web Worker), PDF (pdf.js), görsel, eski kayıtlar ve örnek çizimler → sahne.
   Büyük okuyucular yalnızca çizim açılınca yüklenir. Okunan DWG sahnesi yalnızca bu cihazda önbelleklenir; buluta özgün dosya gider. */
(function () {
  const SS = window.SS, U = SS.U, K = window.SSCad, BASE = document.currentScript.src.replace(/cad-load\.js.*$/, '');
  const L = (SS.cadLoad = {}), scripts = {}, VER = 6;
  const script = (n) => scripts[n] || (scripts[n] = new Promise((ok, no) => { const s = document.createElement('script'); s.src = BASE + 'vendor/' + n; s.onload = ok; s.onerror = () => { delete scripts[n]; no(new Error('Çizim okuyucu yüklenemedi (internet bağlantısını denetleyin)')); }; document.head.appendChild(s); }));

  /* ---------- DWG / DXF ---------- */
  async function parse(buf, onP) {
    let w; try { if (location.protocol !== 'file:') w = new Worker(BASE + 'vendor/cad-reader.js'); } catch (e) { /* çift tıklanarak açılan sayfada Worker yok */ }
    if (w) return new Promise((ok, no) => { const end = (f, v) => { w.terminate(); f(v); }; w.onmessage = (e) => { const m = e.data; if (m.p) onP(m.p); else if (m.sc) end(ok, m.sc); else end(no, new Error(m.err || 'Dosya okunamadı')); }; w.onerror = (e) => end(no, new Error(/memory|allocation/i.test(e.message || '') ? 'Dosya bu cihazın belleği için çok büyük. Bilgisayarda açmayı deneyin.' : 'Dosya okunamadı: ' + (e.message || 'okuyucu başlatılamadı'))); w.postMessage({ buf }, [buf]); });
    await script('cad-reader.js'); await new Promise((r) => setTimeout(r, 30)); return globalThis.SSCadRead(buf, onP);
  }
  L.parse = parse;

  /* ---------- cihaz içi sahne önbelleği (eşitlenmez, yedeğe girmez) ---------- */
  const DB = () => SS.blob.dbName + '-cad';
  const db = () => new Promise((res) => { try { const r = indexedDB.open(DB(), 1); r.onupgradeneeded = () => r.result.createObjectStore('s', { keyPath: 'id' }); r.onsuccess = () => res(r.result); r.onerror = () => res(null); } catch (e) { res(null); } });
  const rq = (r) => new Promise((res) => { r.onsuccess = () => res(r.result); r.onerror = () => res(null); });
  async function cGet(id) { const d = await db(); if (!d) return null; const r = await rq(d.transaction('s').objectStore('s').get(id)); d.close(); return r && r.v === VER ? r.sc : null; }
  async function cPut(id, sc) { const d = await db(); if (!d) return; try { const all = (await rq(d.transaction('s').objectStore('s').getAllKeys())) || [], t = d.transaction('s', 'readwrite'), s = t.objectStore('s'); all.filter((k) => k !== id && !String(k).startsWith('mem:')).slice(0, Math.max(0, all.length - 3)).forEach((k) => s.delete(k)); const c = {}; for (const k in sc) if (k[0] !== '_') c[k] = sc[k]; s.put({ id, v: VER, sc: c }); await new Promise((r) => { t.oncomplete = t.onerror = t.onabort = r; }); } catch (e) { /* yer yoksa önbelleksiz sürer */ } d.close(); }
  L.forget = async (id) => { const d = await db(); if (!d) return; try { d.transaction('s', 'readwrite').objectStore('s').delete(id); } catch (e) { /* */ } d.close(); };

  /* asistanın hafızası: çizim başına sohbet ve çizim özeti (aynı cihaz içi depo; hesaptan çıkınca birlikte silinir) */
  L.memGet = async (id) => { const d = await db(); if (!d) return null; let r = null; try { r = await rq(d.transaction('s').objectStore('s').get('mem:' + id)); } catch (e) { /* */ } d.close(); return r; };
  L.memPut = async (id, v) => { const d = await db(); if (!d) return; try { d.transaction('s', 'readwrite').objectStore('s').put(Object.assign({ id: 'mem:' + id }, v)); } catch (e) { /* depo dolu olabilir */ } d.close(); };
  L.memAll = async () => { const d = await db(); if (!d) return []; let r = []; try { r = (await rq(d.transaction('s').objectStore('s').getAll(IDBKeyRange.bound('mem:', 'mem:\uffff')))) || []; } catch (e) { /* */ } d.close(); return r.map((x) => Object.assign(x, { key: x.id.slice(4) })); };

  /* ---------- PDF ---------- */
  const pdfs = new Map();
  L.pdfLib = async () => { await script('pdf.js'); const lib = window.pdfjsLib; if (location.protocol === 'file:') await script('pdf.worker.js'); lib.GlobalWorkerOptions.workerSrc = BASE + 'vendor/pdf.worker.js'; return lib; };
  async function pdfDoc(blobId) {
    if (pdfs.has(blobId)) return pdfs.get(blobId); await script('pdf.js'); const lib = window.pdfjsLib; if (location.protocol === 'file:') await script('pdf.worker.js'); lib.GlobalWorkerOptions.workerSrc = BASE + 'vendor/pdf.worker.js';
    const r = await SS.blob.get(blobId); if (!r) return null; let doc; try { doc = await lib.getDocument({ data: new Uint8Array(await r.value.arrayBuffer()), useSystemFonts: true, wasmUrl: BASE + 'vendor/pdf-wasm/' }).promise; } catch (e) { throw new Error(e.name === 'PasswordException' ? 'PDF parola korumalı; parolasız kopyasını yükleyin.' : 'PDF okunamadı.'); }
    pdfs.forEach((d) => d.loadingTask.destroy()); pdfs.clear(); pdfs.set(blobId, doc); return doc;
  }
  const mul = (m, n) => [m[0] * n[0] + m[2] * n[1], m[1] * n[0] + m[3] * n[1], m[0] * n[2] + m[2] * n[3], m[1] * n[2] + m[3] * n[3], m[0] * n[4] + m[2] * n[5] + m[4], m[1] * n[4] + m[3] * n[5] + m[5]];
  /* PDF sayfasındaki vektör çizgiler ve yazılar da sahneye alınır: köşeye yapışma, oda alanı, arama ve asistan PDF'te de çalışır */
  async function pdfScene(blobId, pageNo) {
    const doc = await pdfDoc(blobId); if (!doc) return null; const page = await doc.getPage(Math.min(doc.numPages, Math.max(1, pageNo || 1))), vp = page.getViewport({ scale: 1 }), H = vp.height, B = new K.Builder(), l = B.layer('PDF'), O = window.pdfjsLib.OPS, col = (K.OPAQUE | 0x888888) >>> 0;
    B._ex(0, 0); B._ex(vp.width, H); B.org = [0, 0]; const base = mul([1, 0, 0, -1, 0, H], vp.transform);
    try {
      const ops = await page.getOperatorList(); let m = base; const st = [];
      for (let i = 0; i < ops.fnArray.length && B.ns < 1.5e6; i++) {
        const f = ops.fnArray[i], a = ops.argsArray[i]; if (f === O.save) st.push(m); else if (f === O.restore) m = st.pop() || base; else if (f === O.transform) m = mul(m, a); else if (f === O.paintFormXObjectBegin) { st.push(m); if (a && a[0]) m = mul(m, a[0]); } else if (f === O.paintFormXObjectEnd) m = st.pop() || base;
        else if (f === O.constructPath && a[0] !== O.endPath) {
          const d = a[1] && a[1][0]; if (!d || !d.length) continue; let p = []; const P = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]], flush = (c) => { if (p.length > 1) { B.ent(K.T.PLINE, l, K.polyLen(p, c), c ? K.polyArea(p) : 0); B.path(p, c, col); } p = []; };
          for (let q = 0; q < d.length;) { const o = d[q++]; if (o === 0) { flush(false); p.push(P(d[q], d[q + 1])); q += 2; } else if (o === 1) { p.push(P(d[q], d[q + 1])); q += 2; } else if (o === 2 || o === 3) { const s = p[p.length - 1] || P(d[q], d[q + 1]), c1 = P(d[q], d[q + 1]), c2 = o === 2 ? P(d[q + 2], d[q + 3]) : c1, e = o === 2 ? P(d[q + 4], d[q + 5]) : P(d[q + 2], d[q + 3]); q += o === 2 ? 6 : 4; for (let t = 1; t <= 8; t++) { const u = t / 8, v = 1 - u; p.push([v * v * v * s[0] + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u * u * u * e[0], v * v * v * s[1] + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u * u * u * e[1]]); } } else if (o === 4) { const c = p.length > 2; if (c && Math.hypot(p[0][0] - p[p.length - 1][0], p[0][1] - p[p.length - 1][1]) < 1e-3) p.pop(); flush(c); } else break; }
          flush(false);
        }
      }
      for (const t of (await page.getTextContent()).items) { if (!t.str || !t.str.trim()) continue; const q = mul(base, t.transform), h = Math.hypot(q[2], q[3]); B.ent(K.T.TEXT, l); B.text({ x: q[4], y: q[5], h: h * 0.72, s: t.str.replace(/\s+/g, ' ').trim(), r: Math.atan2(q[1], q[0]), ha: 0, va: 0, w: 1, l, c: col }); }
    } catch (e) { console.warn('PDF vektörleri okunamadı', e); }
    const sc = B.finish({ unitToM: null }); sc.bbox = sc.view = [0, 0, vp.width, H]; sc.grid = K.buildGrid(sc); sc.ghost = true; sc.pages = doc.numPages; sc.pdf = { page, w: vp.width, h: H }; return sc;
  }

  /* ---------- görsel ---------- */
  async function image(id) { const u = await SS.blob.url(id); if (!u) return null; const img = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Görsel açılamadı')); i.src = u; }), sc = new K.Builder().finish(); sc.img = img; sc.bbox = sc.view = [0, 0, img.naturalWidth, img.naturalHeight]; sc.ghost = true; return sc; }

  /* ---------- hepsi ---------- */
  const mem = new Map();
  L.key = (d, page) => d.id + (d.kind === 'pdf' ? ':' + (page || 1) : '');
  L.scene = async (d, page, onP = () => {}) => {
    const k = L.key(d, page); if (mem.has(k)) { const s = mem.get(k); mem.delete(k); mem.set(k, s); return s; } let sc = null;
    if (d.kind === 'builtin') sc = K.fromLegacy(SS.cadSample(d.builtin));
    else if (d.kind === 'image') sc = await image(d.blobId); else if (d.kind === 'pdf') sc = await pdfScene(d.blobId, page);
    else if (d.kind === 'dxf') { const r = await SS.blob.get(d.blobId); sc = r && r.value && r.value.ents ? K.fromLegacy(r.value) : null; }
    else { sc = await cGet(d.blobId); if (!sc) { const r = await SS.blob.get(d.blobId); if (r) { sc = await parse(await r.value.arrayBuffer(), onP); cPut(d.blobId, sc); } } }
    if (sc) L.keep(k, sc); return sc;
  };
  L.keep = (k, sc) => { mem.set(k, sc); while (mem.size > 2) mem.delete(mem.keys().next().value); };
  L.store = (blobId, sc) => cPut(blobId, sc);
  L.drop = (id) => { [...mem.keys()].forEach((k) => (k === id || k.startsWith(id + ':')) && mem.delete(k)); };
})();
