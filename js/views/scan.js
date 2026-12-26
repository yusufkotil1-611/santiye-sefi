/* Fatura Okut — karekod (kamera, fotoğraf, PDF, yapıştırma) ve e-fatura / e-irsaliye dosyası (XML, ZIP) → gider + stok girişi.
   Hiçbir dosya internete gönderilmez; okuma bu cihazda yapılır. */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;
  const S = (SS.scan = {}), n3 = (n) => U.num(n, Math.abs(n % 1) > 1e-9 ? (Math.abs((n * 10) % 1) > 1e-6 ? 2 : 1) : 0);

  SS.css(`
  .scan-v{position:relative;border-radius:16px;overflow:hidden;background:#000;aspect-ratio:4/3;max-height:56vh;width:100%}.scan-v video{width:100%;height:100%;object-fit:cover;display:block}
  .scan-f{position:absolute;inset:0;display:grid;place-items:center;pointer-events:none}.scan-f i{width:min(62%,300px);aspect-ratio:1;border:3px solid rgba(255,255,255,.92);border-radius:20px;box-shadow:0 0 0 2000px rgba(0,0,0,.34)}
  .scan-m{position:absolute;left:0;right:0;bottom:0;padding:10px 14px;color:#fff;font-size:13.5px;text-align:center;background:linear-gradient(transparent,rgba(0,0,0,.66))}
  .scan-o{display:grid;gap:10px}.scan-o button{display:flex;gap:12px;align-items:center;text-align:left;padding:14px;border:1px solid var(--line);border-radius:14px;background:var(--surface);cursor:pointer;color:var(--ink);font:inherit}.scan-o button:hover{border-color:var(--brand)}.scan-o b{display:block}.scan-o small{color:var(--muted);font-size:13px}.scan-o .kpi-ic{margin:0;flex:none}
  .inv-h{display:grid;gap:3px;padding:12px 14px;border:1px solid var(--line);border-radius:14px;background:var(--surface-2);font-size:14px}.inv-h b{font-size:15.5px}
  .iw{display:grid;gap:8px}.iw .banner{padding:10px 13px;font-size:13.5px}
  .il{display:grid;gap:8px}.il-r{display:grid;grid-template-columns:minmax(0,1.3fr) minmax(0,1.3fr) 150px;gap:10px;align-items:center;padding:10px 12px;border:1px solid var(--line);border-radius:12px}.il-r b{font-size:14px;font-weight:650}.il-r small{display:block;color:var(--muted);font-size:12.5px;margin-top:2px}.il-r small.wrn{color:var(--warn-text,var(--warn))}
  .il-q{display:flex;align-items:center;gap:6px}.il-q .input{min-width:0}.il-q span{color:var(--muted);font-size:13px;white-space:nowrap}
  @media(max-width:699px){.il-r{grid-template-columns:1fr}}
  `);

  /* ---------- dosya okuma ---------- */
  const textOf = (buf) => { const u = new Uint8Array(buf), head = new TextDecoder('latin1').decode(u.subarray(0, 200)), enc = (/encoding\s*=\s*["']([\w-]+)/i.exec(head) || [])[1] || (u[0] === 0xff && u[1] === 0xfe ? 'utf-16le' : 'utf-8'); try { return new TextDecoder(enc).decode(u); } catch (e) { return new TextDecoder('utf-8').decode(u); } };
  /* ZIP: yalnızca içindeki XML dosyaları açılır (en çok 200 dosya, dosya başına 20 MB) */
  S.unzip = async (buf) => {
    const v = new DataView(buf), out = []; let e = buf.byteLength - 22; while (e >= 0 && e > buf.byteLength - 65600 && v.getUint32(e, true) !== 0x06054b50) e--; if (e < 0 || v.getUint32(e, true) !== 0x06054b50) throw new Error('ZIP dosyası okunamadı');
    let p = v.getUint32(e + 16, true); const n = Math.min(200, v.getUint16(e + 10, true));
    for (let i = 0; i < n && v.getUint32(p, true) === 0x02014b50; i++) {
      const m = v.getUint16(p + 10, true), cs = v.getUint32(p + 20, true), us = v.getUint32(p + 24, true), nl = v.getUint16(p + 28, true), name = new TextDecoder().decode(new Uint8Array(buf, p + 46, nl)), lo = v.getUint32(p + 42, true); p += 46 + nl + v.getUint16(p + 30, true) + v.getUint16(p + 32, true);
      if (!/\.xml$/i.test(name) || us > 2e7) continue; const at = lo + 30 + v.getUint16(lo + 26, true) + v.getUint16(lo + 28, true), raw = new Uint8Array(buf, at, cs);
      if (m === 0) out.push({ name, buf: raw.slice().buffer }); else if (m === 8) { if (!window.DecompressionStream) throw new Error('Bu tarayıcı ZIP açamıyor; dosyayı açıp içindeki XML\'i seçin'); out.push({ name, buf: await new Response(new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer() }); }
    }
    return out;
  };
  const canvasOf = async (file) => { const im = await new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Görsel açılamadı')); i.src = URL.createObjectURL(file); }); const k = Math.min(1, 3000 / Math.max(im.naturalWidth, im.naturalHeight)), c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); URL.revokeObjectURL(im.src); return c; };
  const pdfQr = async (buf) => {
    const lib = await SS.cadLoad.pdfLib(); let doc; try { doc = await lib.getDocument({ data: new Uint8Array(buf), useSystemFonts: true }).promise; } catch (e) { throw new Error(e.name === 'PasswordException' ? 'PDF parola korumalı' : 'PDF okunamadı'); }
    try { let img = null; for (let i = 1; i <= Math.min(5, doc.numPages); i++) { const pg = await doc.getPage(i), v1 = pg.getViewport({ scale: 1 }), vp = pg.getViewport({ scale: 2400 / Math.max(v1.width, v1.height) }), c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height; await pg.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise; const t = await SS.qr.fromCanvas(c); if (t) return { t, img: await new Promise((r) => c.toBlob(r, 'image/jpeg', 0.8)) }; if (!img) img = c; } return null; } finally { doc.loadingTask.destroy(); }
  };
  const fromQr = (t) => { const v = C.parseInvoiceQr(t); if (!v) throw new Error('Karekod okundu ama fatura karekodu değil'); return v; };
  /* Dosyalar → [{ v, file }] ve hatalar */
  S.read = async (files, onP = () => {}) => {
    const out = [], errs = []; let i = 0;
    for (const f of files) {
      onP(++i, files.length, f.name);
      try {
        const xml = (buf, name) => { const v = C.parseUbl(textOf(buf)); if (!v) throw new Error('E-fatura veya e-irsaliye dosyası değil'); out.push({ v, file: new File([buf], name.split('/').pop(), { type: 'application/xml' }) }); };
        if (/\.xml$/i.test(f.name) || /xml$/.test(f.type)) xml(await f.arrayBuffer(), f.name);
        else if (/\.zip$/i.test(f.name)) { const l = await S.unzip(await f.arrayBuffer()); if (!l.length) throw new Error('İçinde XML dosyası yok'); l.forEach((x) => { try { xml(x.buf, x.name); } catch (e) { errs.push([x.name, e.message]); } }); }
        else if (/\.pdf$/i.test(f.name) || f.type === 'application/pdf') { const r = await pdfQr(await f.arrayBuffer()); if (!r) throw new Error('PDF içinde karekod bulunamadı'); out.push({ v: fromQr(r.t), photo: new File([r.img], f.name.replace(/\.pdf$/i, '.jpg'), { type: 'image/jpeg' }) }); }
        else if (f.type.startsWith('image/')) { const t = await SS.qr.fromCanvas(await canvasOf(f)); if (!t) throw new Error('Fotoğrafta karekod okunamadı. Karekodu yakından, düz ve net çekip tekrar deneyin'); out.push({ v: fromQr(t), photo: f }); }
        else throw new Error('Bu dosya türü desteklenmiyor');
      } catch (e) { errs.push([f.name, e.message]); }
    }
    return { out, errs };
  };

  /* ---------- giriş ekranı ---------- */
  const opt = (k, icon, tone, t, s) => `<button type="button" data-scan="${k}"><span class="kpi-ic tone-${tone}">${I(icon)}</span><span><b>${t}</b><small>${s}</small></span></button>`;
  const pick = async (accept, multi) => { const l = await ui.pickFiles(accept, multi); if (l.length) S.files(l); };
  SS.actions['scan.open'] = (el) => {
    if (!SS.D.projects.length) { ui.toast('Önce bir şantiye ekleyin', 'bad'); return; }
    const k = el && el.dataset && el.dataset.k; if (k === 'file') return pick('.xml,.zip,.pdf,image/*,application/xml,text/xml,application/pdf,application/zip', true);
    ui.sheet({ title: 'Fatura Okut', noFocus: true, body: `<div class="scan-o">
      ${opt('cam', 'camera', 'brand', 'Karekodu kamerayla okut', 'Faturanın üstündeki karekodu gösterin; tarih, tutar, KDV ve satıcı kendiliğinden dolar')}
      ${opt('photo', 'image', 'info', 'Fotoğraf çek veya seç', 'Fotoğraf fişe de eklenir')}
      ${opt('file', 'file', 'ok', 'Fatura dosyası seç (XML, ZIP, PDF)', 'XML dosyasında malzeme satırları da var: stok girişi de yapılır. Birden çok dosya seçebilirsiniz')}
      ${opt('text', 'copy', 'warn', 'Karekod metnini yapıştır', 'Başka bir okuyucuyla okuttuysanız')}</div>
      <p class="sub" style="margin-top:12px">Yazarkasa fişlerinde bu karekod bulunmaz. Dosyalarınız internete gönderilmez, bu cihazda okunur.</p>`,
      mount(b, api) { b.addEventListener('click', (e) => { const x = e.target.closest('[data-scan]'); if (!x) return; const m = x.dataset.scan; api.close(); if (m === 'cam') camera(); else if (m === 'photo') pick('image/*', true); else if (m === 'file') SS.actions['scan.open']({ dataset: { k: 'file' } }); else paste(); }); } });
  };
  function paste() {
    ui.form({ title: 'Karekod Metnini Yapıştır', cls: 'small', submit: 'Oku', values: {}, fields: [{ name: 'text', label: 'Karekodun içindeki metin', type: 'textarea', required: true, placeholder: '{"vkntckn":"…"' }],
      validate: (v) => (v.text && !C.parseInvoiceQr(v.text) ? 'Bu metin bir fatura karekodu değil' : ''), onSubmit(v) { S.queue([{ v: C.parseInvoiceQr(v.text) }]); } });
  }

  /* ---------- kamera ---------- */
  async function camera() {
    let stream = null, on = true, timer = 0;
    const noCam = (t) => { ui.toast(t + ' Fotoğraf çekerek de okutabilirsiniz.', 'bad', { action: { label: 'Fotoğraf çek', run: () => pick('image/*', false) }, ms: 9000 }); };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return pick('image/*', false);
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); }
    catch (e) { return noCam(e.name === 'NotAllowedError' ? 'Kamera izni verilmedi.' : 'Kamera açılamadı.'); }
    const track = stream.getVideoTracks()[0], caps = track.getCapabilities ? track.getCapabilities() : {}, stop = () => { on = false; clearTimeout(timer); stream.getTracks().forEach((t) => t.stop()); };
    const api = ui.sheet({ title: 'Karekodu Gösterin', noFocus: true, onClose: stop, body: `<div class="scan-v"><video playsinline muted autoplay></video><div class="scan-f"><i></i></div><div class="scan-m" data-msg>Karekodu çerçeveye sığdırın, elinizi sabit tutun</div></div>`,
      footer: `${caps.torch ? `<button class="btn left" data-torch>${I('sun')}Işık</button>` : ''}<button class="btn" data-shot>${I('image')}Fotoğraftan okut</button><button class="btn ghost" data-sheet-close>Vazgeç</button>` });
    const vid = api.el.querySelector('video'), msg = api.el.querySelector('[data-msg]'); vid.srcObject = stream; vid.play().catch(() => {}); if (caps.focusMode && caps.focusMode.includes('continuous')) track.applyConstraints({ advanced: [{ focusMode: 'continuous' }] }).catch(() => {});
    let lit = false; const tb = api.el.querySelector('[data-torch]'); if (tb) tb.onclick = () => { lit = !lit; track.applyConstraints({ advanced: [{ torch: lit }] }).catch(() => {}); };
    api.el.querySelector('[data-shot]').onclick = () => { api.close(); pick('image/*', false); };
    const t0 = Date.now(), cv = document.createElement('canvas'); let wrong = '';
    const tick = async () => {
      if (!on) return;
      if (vid.videoWidth) {
        const s = Math.min(vid.videoWidth, vid.videoHeight), sq = Math.round(s * 0.94), out = Math.min(1100, sq); cv.width = cv.height = out; cv.getContext('2d', { willReadFrequently: true }).drawImage(vid, (vid.videoWidth - sq) / 2, (vid.videoHeight - sq) / 2, sq, sq, 0, 0, out, out);
        let t = null; try { t = await SS.qr.fromCanvas(cv, true); } catch (e) { /* kare atlanır */ }
        if (!on) return;
        if (t) { const v = C.parseInvoiceQr(t); if (v) { if (navigator.vibrate) navigator.vibrate(60); SS.sound.ok(); api.close(); return S.queue([{ v }]); } if (t !== wrong) { wrong = t; msg.textContent = 'Bu bir fatura karekodu değil. Faturanın üstündekini gösterin.'; } }
        else if (Date.now() - t0 > 12000 && !wrong) msg.textContent = 'Okunmuyorsa biraz yaklaşın, ışığı artırın ya da "Fotoğraftan okut"u deneyin.';
      }
      timer = setTimeout(tick, 160);
    };
    tick();
  }

  /* ---------- sıra: birden çok belge peş peşe ---------- */
  S.files = async (files) => {
    const api = ui.sheet({ title: 'Okunuyor', cls: 'small', noFocus: true, body: '<p class="confirm-p" data-p>Dosyalar açılıyor…</p>' }), p = api.el.querySelector('[data-p]');
    await new Promise((r) => setTimeout(r, 60)); let r; try { r = await S.read(files, (i, n, name) => { p.textContent = `${i} / ${n} · ${name}`; }); } finally { api.close(); }
    if (r.errs.length) { if (files.length === 1 && !r.out.length) { ui.toast(r.errs[0][1], 'bad', { ms: 8000 }); return; } ui.sheet({ title: `${r.errs.length} dosya okunamadı`, noFocus: true, body: `<ul class="alist">${r.errs.map(([n, e]) => `<li><div class="a-t" style="padding:8px"><b>${esc(n)}</b><small>${esc(e)}</small></div></li>`).join('')}</ul>`, footer: `<button class="btn primary" data-sheet-close>${r.out.length ? `Okunan ${r.out.length} belgeyle devam et` : 'Tamam'}</button>`, onClose: () => S.queue(r.out) }); return; }
    S.queue(r.out);
  };
  S.queue = (list) => {
    const fresh = [], seen = new Set(); let dup = 0;
    list.forEach((x) => { const k = x.v.ettn || x.v.vkn + x.v.no; if (seen.has(k)) { dup++; return; } seen.add(k); fresh.push(x); });
    if (dup) ui.toast(`${dup} belge listede iki kez vardı, biri atlandı`, 'info'); let i = 0;
    const next = () => { if (i >= fresh.length) return; const x = fresh[i++]; review(x, fresh.length > 1 ? ` (${i}/${fresh.length})` : '', () => setTimeout(next, 260)); }; next();
  };

  /* ---------- kontrol ve kayıt ---------- */
  const kindName = (v) => (v.kind === 'irsaliye' ? 'E-irsaliye' : v.kind === 'smm' ? 'Serbest meslek makbuzu' : /EARSIV/i.test(v.scenario) ? 'E-arşiv fatura' : 'E-fatura');
  const warnBox = (l) => (l.length ? `<div class="iw">${l.map(([t, m]) => `<div class="banner ${t}">${I(t === 'info' ? 'info' : 'alert')}<span>${esc(m)}</span></div>`).join('')}</div>` : '');
  const saveFirm = (x, f, v) => {
    if (f) { if (x.vkn && !f.taxNo) f.taxNo = x.vkn; return f.id; }
    const nm = (v.firmName || '').trim(), same = nm && SS.D.firms.find((q) => U.norm(q.name) === U.norm(nm)); if (same) { if (x.vkn && !same.taxNo) same.taxNo = x.vkn; return same.id; }
    return nm ? SS.store.add('firms', { name: nm, type: 'Tedarikçi', phone: x.phone || '', contact: '', taxNo: x.vkn }, 'f').id : '';
  };

  function review({ v: x, photo, file }, count, next) {
    const stk = SS.can.write('movements'); if (x.kind === 'irsaliye' && !stk) { ui.toast('İrsaliyeyi stoğa depo sorumlusu, şantiye şefi ya da yönetici işler', 'info'); if (next) next(); return; }
    const isF = x.kind !== 'irsaliye', has = stk && !!(x.lines && x.lines.length), known = C.firmByVkn(x.vkn) || (x.seller ? SS.D.firms.find((f) => !f.taxNo && U.norm(f.name) === U.norm(x.seller)) : null), last = known && C.firmLast(known.id);
    const waybills = isF ? x.waybills || [] : [x.no], inDone = waybills.length && SS.D.movements.some((m) => m.type === 'giris' && m.waybill && waybills.includes(m.waybill)), warns = isF ? C.invWarn(x) : [];
    if (inDone) warns.push(['info', isF ? 'Bu faturanın irsaliyesi daha önce stoğa girilmiş. Aynı malzeme ikinci kez eklenmesin diye stok girişi kapalı geldi.' : 'Bu irsaliyenin stok girişi zaten yapılmış.']);
    if (!isF && !has) warns.push(['info', 'İrsaliyenin karekodunda malzeme satırları yoktur. İrsaliye no, tarih ve firma hazır; malzeme ve miktarı siz seçeceksiniz. XML dosyasını okutursanız satırlar da gelir.']);
    const pid0 = ui.pid(), head = `<div class="inv-h"><b>${kindName(x)} · ${esc(x.no || '—')}</b><span class="sub">${x.date ? U.fmtDate(x.date) : ''}${x.seller ? ' · ' + esc(x.seller) : ''} · VKN ${esc(x.vkn)}</span>${isF ? `<span class="sub">${x.net != null ? `KDV hariç ${U.money2(x.net)} · ` : ''}KDV ${U.money2(x.kdv || 0)} · toplam ${U.money2(x.gross ?? x.payable)}</span>` : ''}</div>`;
    let rows = [], pidNow = '';
    const build = (pid) => (x.lines || []).map((l) => { const m = C.matchMat(l.name, pid), q = m ? C.convQty(l.qty, l.unit, m.unit) : l.qty; return { l, mat: inDone ? '' : m ? m.id : 'new', qty: q == null ? '' : q, unitOff: m && q == null }; });
    const unitOf = (r) => { const m = SS.D.materials.find((q) => q.id === r.mat); return m ? m.unit : r.l.unit; };
    const note = (r) => {
      const m = SS.D.materials.find((q) => q.id === r.mat), out = []; if (!m) return ''; if (r.unitOff) out.push(`<small class="wrn">Belgede ${n3(r.l.qty)} ${esc(r.l.unit)} yazıyor; stok birimi ${esc(m.unit)}. Miktarı ${esc(m.unit)} olarak yazın.</small>`);
      const o = C.openOrderFor(m.id, known && known.id); if (o && r.qty > 0) { const d = Math.round((o.qty - r.qty) * 1000) / 1000; out.push(`<small class="${d > 0 ? 'wrn' : ''}">Sipariş ${esc(o.no || '')}: ${n3(o.qty)} ${esc(o.unit)} · ${d > 0 ? `${n3(d)} ${esc(o.unit)} eksik geldi` : d < 0 ? `${n3(-d)} ${esc(o.unit)} fazla geldi` : 'tam geldi'}</small>`); } return out.join('');
    };
    const lineHtml = (r, i, pid) => `<div class="il-r"><div><b>${esc(r.l.name)}</b><small>${n3(r.l.qty)} ${esc(r.l.unit)}${r.l.price ? ` × ${U.money2(r.l.price)}` : ''}${r.l.sum ? ` = ${U.money2(r.l.sum)}` : ''}</small></div><div><select class="input" data-lm="${i}" aria-label="Stok kartı">${ui.opts([['', 'Stoğa alma'], ['new', '+ Yeni malzeme olarak ekle'], ...SS.D.materials.filter((m) => m.projectId === pid).map((m) => [m.id, `${m.name} (${m.unit})`])], r.mat)}</select><div data-ln="${i}">${note(r)}</div></div><div class="il-q" ${r.mat ? '' : 'style="visibility:hidden"'}><input class="input" type="number" min="0" step="any" inputmode="decimal" data-lq="${i}" aria-label="Miktar" value="${r.qty}"><span>${esc(unitOf(r))}</span></div></div>`;
    const today = U.today(), short = () => rows.some((r) => { const o = r.mat && r.mat !== 'new' && C.openOrderFor(r.mat, known && known.id); return o && r.qty > 0 && r.qty < o.qty * 0.999; });
    const fields = [{ type: 'html', html: head }, ...(warns.length ? [{ type: 'html', html: warnBox(warns) }] : []),
      ...(known ? [{ name: 'firmId', label: 'Firma', type: 'select', options: ui.firmOpts() }] : [{ name: 'firmId', label: 'Firma', type: 'select', options: [['', '+ Yeni firma'], ...ui.firmOpts().slice(1)], hint: 'Bu vergi numarası ilk kez geliyor. Firmayı bir kez seçin ya da adını yazın; sonraki faturalarda kendiliğinden tanınır.' }, { name: 'firmName', label: 'Yeni firmanın adı', placeholder: 'ör. Akın Beton' }]),
      { name: 'projectId', label: 'Şantiye', type: 'select', options: ui.projOpts(), required: true }, { name: 'date', label: isF ? 'Fatura tarihi' : 'Teslim tarihi', type: 'date', required: true },
      ...(isF ? [{ name: 'category', label: 'Kategori', type: 'select', options: SS.C.cats, required: true }, { name: 'amount', label: 'Ödenecek tutar (₺)', type: 'money', required: true, min: 0.01 }, { name: 'desc', label: 'Açıklama', required: true }, { name: 'status', label: 'Ödeme durumu', type: 'seg', options: SS.C.expStatus }, { name: 'dueDate', label: 'Vade tarihi', type: 'date' }, ...(photo ? [] : [{ name: 'receipt', label: 'Fatura fotoğrafı (isteğe bağlı)', type: 'image' }])] : []),
      ...(has ? [{ type: 'html', html: `<div class="section-t" style="margin:4px 0 8px">Malzeme satırları → stok girişi</div><div class="il" data-il></div>` }] : []),
      ...(has ? [{ name: 'remind', type: 'check', label: 'Eksik teslim', text: 'İrsaliyeye itiraz için hatırlatma ekle (7 gün içinde)' }] : [])];
    const cat0 = (last && last.category) || (has ? C.matCat(C.matchMat(x.lines[0].name, pid0) || { category: C.guessMatCat(x.lines[0].name) }) : 'Kaba Malzeme');
    const late = last && last.status !== 'Ödendi' || (x.due && x.due > today) || /TICARI|TEMEL/i.test(x.scenario);
    let going = false; const go = () => { if (!going) { going = true; next && next(); } };
    ui.form({
      title: (isF ? 'Faturayı Kaydet' : 'İrsaliyeyi Kaydet') + count, wide: has, submit: !isF && !has ? 'Malzeme seçmeye geç' : 'Kaydet', onClose: go,
      values: { firmId: known ? known.id : '', firmName: x.seller || '', projectId: pid0, date: (isF ? x.date : x.shipDate || x.date) || today, category: cat0, amount: x.payable, desc: has ? `${x.lines[0].name}${x.lines.length > 1 ? ` ve ${x.lines.length - 1} kalem daha` : ''}` : `Fatura ${x.no}`, status: late ? 'Vadeli' : 'Ödendi', dueDate: x.due || U.addDays(x.date || today, 30), remind: false },
      fields,
      onInput(v, a) {
        const w = (n) => a.el.querySelector(`[data-fld="${n}"]`), show = (n, y) => { const q = w(n); if (q) q.style.display = y ? '' : 'none'; }; show('dueDate', v.status !== 'Ödendi'); show('firmName', !v.firmId); show('remind', has && short());
        if (has && v.projectId !== pidNow) { pidNow = v.projectId; rows = build(pidNow); a.el.querySelector('[data-il]').innerHTML = rows.map((r, i) => lineHtml(r, i, pidNow)).join(''); show('remind', short()); }
      },
      mount(el, a, form) {
        const box = el.querySelector('[data-il]'); if (!box) return; const poke = () => form.elements.date.dispatchEvent(new Event('input', { bubbles: true }));
        box.addEventListener('change', (e) => { const t = e.target.closest('[data-lm]'); if (!t) return; const i = +t.dataset.lm, r = rows[i], m = SS.D.materials.find((q) => q.id === t.value); r.mat = t.value; const q = m ? C.convQty(r.l.qty, r.l.unit, m.unit) : r.l.qty; r.unitOff = !!m && q == null; r.qty = q == null ? '' : q; t.closest('.il-r').outerHTML = lineHtml(r, i, pidNow); poke(); });
        box.addEventListener('input', (e) => { const t = e.target.closest('[data-lq]'); if (!t) return; const r = rows[+t.dataset.lq]; r.qty = parseFloat(t.value) || ''; r.unitOff = r.unitOff && !(r.qty > 0); box.querySelector(`[data-ln="${t.dataset.lq}"]`).innerHTML = note(r); });
      },
      validate(v) { return !v.firmId && !(v.firmName || '').trim() ? 'Firmayı seçin veya adını yazın' : rows.some((r) => r.mat && !(r.qty > 0)) ? 'Stoğa alınacak satırların miktarını yazın' : !isF && has && !rows.some((r) => r.mat) ? 'En az bir satırı stoğa alın' : ''; },
      async onSubmit(v, api) {
        const dup = isF && C.invDup(x); if (dup && !(await ui.confirm({ title: 'Bu fatura zaten girilmiş', text: `${U.fmtDate(dup.date)} · ${esc(dup.desc)} · ${U.money2(dup.amount)}<br>İkinci kez kaydedilsin mi?`, ok: 'Yine de kaydet' }))) return false;
        const firmId = saveFirm(x, v.firmId ? SS.store.find('firms', v.firmId) : null, v); let exp = null;
        if (!isF && !has) { going = true; setTimeout(() => SS.actions['stock.in']({ dataset: { preset: JSON.stringify({ waybill: x.no, date: v.date, firmId }) } }), 260); SS.store.save(); return; }
        if (isF) {
          const d = { projectId: v.projectId, date: v.date, category: v.category, amount: v.amount, desc: v.desc, firmId, status: v.status, source: 'fatura', inv: { no: x.no, ettn: x.ettn, vkn: x.vkn, buyer: x.buyer, net: x.net ?? 0, kdv: x.kdv || 0, gross: x.gross ?? x.payable, type: x.type } };
          if (v.status === 'Ödendi') d.paidDate = v.date; else { d.dueDate = v.dueDate || U.addDays(v.date, 30); d.paidDate = ''; }
          const pic = photo || (v.receipt || [])[0]; if (pic) d.receipt = await SS.blob.putImage(pic); if (file) d.docs = [await SS.blob.putFile(file)]; exp = SS.store.add('expenses', d, 'e');
        }
        let nIn = 0; const doneOrders = [], shorts = [];
        rows.filter((r) => r.mat && r.qty > 0).forEach((r) => {
          let m = SS.D.materials.find((q) => q.id === r.mat); const key = U.norm(r.l.name);
          if (!m) m = SS.D.materials.find((q) => q.projectId === v.projectId && U.norm(q.name) === key) || SS.store.add('materials', { name: r.l.name, unit: SS.C.units.includes(r.l.unit) ? r.l.unit : 'adet', category: C.guessMatCat(r.l.name), projectId: v.projectId, critical: 0, price: r.l.price || 0, opening: 0 }, 'g');
          else if (U.norm(m.name) !== key && !(m.aka || []).includes(key)) m.aka = (m.aka || []).concat(key).slice(-12);
          const price = r.l.sum ? U.round2(r.l.sum / r.qty) : r.l.price && r.qty === r.l.qty ? r.l.price : m.price || 0, o = C.openOrderFor(m.id, firmId);
          SS.store.add('movements', { materialId: m.id, projectId: m.projectId, type: 'giris', qty: r.qty, date: v.date, price, waybill: waybills[0] || x.no, firmId, area: '', expenseId: exp ? exp.id : '' }, 'm'); if (price > 0 && r.l.price) m.price = price; nIn++;
          if (o) { if (r.qty >= o.qty * 0.999) { o.status = 'Teslim'; o.deliveredDate = v.date; doneOrders.push(o.no); } else shorts.push(`${m.name}: ${n3(o.qty)} ${o.unit} sipariş, ${n3(r.qty)} geldi`); }
        });
        /* İrsaliyesi önce girilmiş fatura: stok tekrar artmaz, yalnızca o girişlerin fiyatı faturadakiyle güncellenir */
        let nPr = 0; if (isF && inDone && stk) (x.lines || []).forEach((l) => { const m = C.matchMat(l.name, v.projectId), mv = m && SS.D.movements.find((q) => q.type === 'giris' && q.materialId === m.id && waybills.includes(q.waybill)); if (!mv || !(l.sum > 0) || !(mv.qty > 0)) return; mv.price = U.round2(l.sum / (C.convQty(l.qty, l.unit, m.unit) || mv.qty)); mv.expenseId = exp.id; m.price = mv.price; nPr++; });
        if (v.remind && shorts.length) SS.store.add('todos', { title: `Eksik teslim: ${x.no} irsaliyesine itiraz edin`, note: shorts.join('\n'), due: U.addDays(x.date || v.date, 7), projectId: v.projectId, priority: 'Yüksek', status: 'Açık', created: U.today(), assignee: '' }, 'k');
        SS.store.save(); ui.rerender();
        ui.toast([isF && `Fatura kaydedildi · ${U.money(v.amount)}`, nIn && `${nIn} malzeme stoğa girdi`, nPr && `${nPr} malzemenin fiyatı güncellendi`, doneOrders.length && `${doneOrders.length} sipariş teslim alındı`].filter(Boolean).join(' · '));
      },
    });
  }
  S.review = review;
})();
