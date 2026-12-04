/* Şantiye Şefi — güvenlik ağı
   1) Geri al: onaylı her silme/sıfırlama işleminden sonra 9 sn boyunca tek dokunuşla eski hâline döner (silinen fotoğraflar dahil).
   2) Sürüm geçmişi: kayıtların otomatik anlık görüntüleri bu cihazda (IndexedDB) saklanır; Ayarlar'dan herhangi bir ana geri dönülür.
   Fotoğraf / belge / çizim dosyaları anlık görüntüye girmez (kendi deposunda durur); kayıtlar girer. */
(function () {
  const SS = window.SS, U = SS.U, ui = SS.ui;

  /* ================= Geri al ================= */
  const blobDel = SS.blob.del.bind(SS.blob);
  const Z = (SS.undo = {
    snap: null, at: 0, attached: false, blobQ: [], timer: null, WINDOW: 9000,
    /* Onaylı tehlikeli işlemden hemen önce çağrılır (ui.confirm) */
    arm() {
      if (!SS.store.data || SS.store.frozen) return;
      this.commit();
      this.snap = JSON.stringify(SS.store.data); this.at = Date.now(); this.attached = false;
      clearTimeout(this.timer); this.timer = setTimeout(() => this.commit(), this.WINDOW);
      /* İşlem kendi bildirimini göstermediyse ve veri gerçekten değiştiyse "Geri al" bildirimi biz gösteririz */
      setTimeout(() => {
        if (!this.snap || this.attached) return;
        if (JSON.stringify(SS.store.data) === this.snap) { this.drop(); return; }
        ui.toast('Kayıt silindi', 'info');
      }, 450);
    },
    /* Süre doldu: ertelenen dosya silmelerini gerçekten yap */
    commit() { const q = this.blobQ; this.blobQ = []; this.snap = null; clearTimeout(this.timer); q.forEach((id) => blobDel(id)); },
    drop() { this.commit(); },
    restore() {
      if (!this.snap) return ui.toast('Geri alma süresi doldu', 'info');
      SS.store.data = JSON.parse(this.snap); SS.store.ensure(); this.snap = null; this.blobQ = []; clearTimeout(this.timer);
      SS.store.flush(); if (ui.fillProjSel) ui.fillProjSel(); ui.rerender(); ui.toast('Geri alındı', 'info');
    },
  });
  /* Geri alma penceresi açıkken dosya silmeleri bekletilir; geri alınırsa fotoğraflar kaybolmaz */
  SS.blob.del = (id) => { if (Z.snap) { Z.blobQ.push(id); return Promise.resolve(); } return blobDel(id); };
  window.addEventListener('pagehide', () => Z.commit());

  /* ================= Sürüm geçmişi (anlık görüntüler) ================= */
  const DB = 'santiyesefi-history', KEEP = 20, EVERY = 6 * 3600e3;
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res) => {
    try { const rq = indexedDB.open(DB, 1); rq.onupgradeneeded = () => rq.result.createObjectStore('s', { keyPath: 'id' }); rq.onsuccess = () => res(rq.result); rq.onerror = () => res(null); } catch (e) { res(null); }
  }));
  const tx = async (mode, fn) => { const db = await open(); if (!db) return null; return new Promise((res) => { const t = db.transaction('s', mode), r = fn(t.objectStore('s')); t.oncomplete = () => res(r && r.result); t.onerror = () => res(null); }); };
  const count = (d) => SS.store.COLLS.reduce((t, k) => t + ((d && d[k]) || []).length, 0);

  const H = (SS.history = {
    async list() { const all = (await tx('readonly', (s) => s.getAll())) || []; return all.filter((x) => x.key === SS.store.key).sort((a, b) => b.at - a.at); },
    /* reason: 'auto' | 'manual' | serbest metin ("Yedek yüklenmeden önce" gibi) */
    async take(reason = 'auto') {
      if (!SS.store.data || SS.store.frozen) return null;
      const json = JSON.stringify(SS.store.data), n = count(SS.store.data); if (!n) return null;
      const last = (await this.list())[0]; if (last && last.json === json) return last;   // değişiklik yoksa yeni kopya açma
      const rec = { id: U.id('h'), key: SS.store.key, at: Date.now(), reason, n, size: json.length, json };
      await tx('readwrite', (s) => s.put(rec));
      const all = await this.list(), keepManual = all.filter((x) => x.reason !== 'auto');
      const autos = all.filter((x) => x.reason === 'auto'), drop = autos.slice(KEEP).concat(keepManual.slice(KEEP));
      if (drop.length) await tx('readwrite', (s) => { drop.forEach((x) => s.delete(x.id)); });
      return rec;
    },
    async maybeAuto() { const last = (await this.list())[0]; if (!last || Date.now() - last.at > EVERY) return this.take('auto'); return null; },
    async restore(id) {
      const rec = (await this.list()).find((x) => x.id === id); if (!rec) return false;
      await this.take('Geri yüklemeden önce');
      SS.store.data = JSON.parse(rec.json); SS.store.ensure(); SS.store.flush();
      return true;
    },
    async remove(id) { await tx('readwrite', (s) => s.delete(id)); },
    label(r) { return r.reason === 'auto' ? 'Otomatik' : r.reason === 'manual' ? 'Elle kaydedildi' : r.reason; },
  });

  /* Açılışta ve uygulama arka plana alındığında (en çok 6 saatte bir) otomatik anlık görüntü */
  setTimeout(() => { H.maybeAuto().catch(() => {}); }, 4000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') H.maybeAuto().catch(() => {}); });

  /* ---------- Ayarlar ekranı: sürüm geçmişi ---------- */
  const fmtAt = (t) => { const d = new Date(t), day = U.iso(d), hm = d.toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' }); return `${day === U.today() ? 'Bugün' : day === U.addDays(U.today(), -1) ? 'Dün' : U.fmtDateShort(day)}, ${hm}`; };
  SS.css(`
  .tm{list-style:none;margin:4px 0 0;padding:0;position:relative}
  .tm:before{content:"";position:absolute;left:7px;top:10px;bottom:10px;width:2px;background:var(--line)}
  .tm li{display:grid;grid-template-columns:16px minmax(0,1fr) auto;gap:12px;align-items:center;padding:9px 0;position:relative}
  .tm li>i{width:16px;height:16px;border-radius:50%;background:var(--surface);border:2px solid var(--muted);z-index:1}
  .tm li.cur>i{border-color:var(--brand);background:var(--brand)}
  .tm li.man>i{border-color:var(--info)}
  .tm b{font-size:14px;display:block}.tm small{color:var(--muted);font-size:12.5px}
  .tm .btn{white-space:nowrap}
  `);
  SS.history.panel = async (box) => {
    if (!box) return;
    const list = await H.list(), curJ = JSON.stringify(SS.store.data);
    box.innerHTML = list.length ? `<ol class="tm">${list.slice(0, 12).map((r) => `<li class="${r.json === curJ ? 'cur' : r.reason !== 'auto' ? 'man' : ''}"><i></i><span><b>${fmtAt(r.at)}</b><small>${U.esc(H.label(r))} · ${U.num(r.n)} kayıt${r.json === curJ ? ' · şu anki durum' : ''}</small></span>${r.json === curJ ? '' : `<button class="btn sm" data-action="hist.restore" data-id="${r.id}">${ui.icon('refresh')}Bu ana dön</button>`}</li>`).join('')}</ol>`
      : '<p class="sub">Henüz kayıtlı sürüm yok. Uygulama kullanıldıkça birkaç saatte bir otomatik oluşur.</p>';
  };
  SS.actions['hist.snap'] = async () => { const r = await H.take('manual'); ui.toast(r ? 'Şu anki durum sürüm geçmişine kaydedildi' : 'Kaydedilecek kayıt yok', r ? 'ok' : 'info'); H.panel(document.getElementById('histBox')); };
  SS.actions['hist.restore'] = async (el) => {
    const r = (await H.list()).find((x) => x.id === el.dataset.id); if (!r) return;
    const cl = !!(SS.cloud && SS.cloud.enabled);
    if (!(await ui.confirm({ title: 'Bu ana dönülsün mü?', text: `Kayıtlar <b>${fmtAt(r.at)}</b> anındaki hâline döner (${U.num(r.n)} kayıt). Şu anki durum önce sürüm geçmişine kaydedilir; istediğinizde geri gelebilirsiniz.${cl ? '<br><b>Bulut kipi:</b> değişiklik firmadaki tüm cihazlara eşitlenir.' : ''}`, ok: 'Bu ana dön', danger: false }))) return;
    if (await H.restore(r.id)) { if (ui.fillProjSel) ui.fillProjSel(); ui.rerender(); ui.toast('Kayıtlar seçilen ana döndürüldü'); }
  };
})();
