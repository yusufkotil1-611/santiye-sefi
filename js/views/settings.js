/* Ayarlar & Yedek */
(function () {
  const SS = window.SS, U = SS.U, ui = SS.ui, I = ui.icon, esc = U.esc;

  SS.views.settings = {
    title: 'Ayarlar & Yedek',
    mount(el) { const h = el.querySelector('#histBox'); if (SS.history && h) SS.history.panel(h); },
    render() {
      const c = SS.cfg, n = SS.store.COLLS.reduce((t, k) => t + SS.D[k].length, 0), cloud = !!(SS.cloud && SS.cloud.enabled), push = !!(SS.push && SS.push.configured()), ai = SS.aiCloud && SS.aiCloud.on() ? SS.aiCloud.state || {} : null;
      const f = (label, key, type = 'text', extra = '') => `<div class="fld"><label>${label}</label><input class="input" type="${type}" data-cfg="${key}" value="${esc(c[key])}" ${extra}></div>`;
      return `<div class="page">${ui.head({ title: 'Ayarlar & Yedek', sub: 'Firma bilgileri, tercihler ve veri yönetimi' })}
      <div class="grid g-2">
        <div class="card pad stack"><h3>Firma & Kullanıcı</h3><p class="muted">Bu bilgiler rapor başlıklarında ve menüde kullanılır.</p>
          ${f('Bana şöyle hitap edin', 'user', 'text', 'maxlength="30" placeholder="Adınız veya lakabınız"')}${f('Firma adı', 'company', 'text', 'placeholder="Raporlarda görünür"')}</div>
        <div class="card pad stack"><h3>Tercihler</h3>
          <label class="check"><input type="checkbox" data-cfg="sound" ${c.sound ? 'checked' : ''}><span>Ses efektleri (tık ve onay sesleri)</span></label>
          <div class="fld"><label>Görünüm (gece / gündüz)</label>${ui.seg('settings', 'theme', [['auto', 'Otomatik'], ['light', 'Gündüz'], ['dark', 'Gece']], c.theme)}</div>
          <div class="fgrid">${`<div class="fld half"><label>Motorin birim fiyatı (₺/lt)</label><input class="input" type="number" step="0.1" data-cfg="fuelPrice" data-num value="${c.fuelPrice}"></div><div class="fld half"><label>Fazla mesai çarpanı</label><input class="input" type="number" step="0.05" min="1" data-cfg="overtime" data-num value="${c.overtime}"></div>`}</div></div>
        <div class="card pad stack"><h3>Randevu ve Çalışma Saatleri</h3><p class="muted">Boş saat önerileri bu saatlere göre hesaplanır.</p>
          <div class="fgrid"><div class="fld half"><label>Başlangıç</label><input class="input" type="time" data-cfg="workStart" value="${esc(c.workStart)}"></div><div class="fld half"><label>Bitiş</label><input class="input" type="time" data-cfg="workEnd" value="${esc(c.workEnd)}"></div></div>
          <div class="fld"><label>Çalışma günleri</label><div class="row wrap">${[[1, 'Pzt'], [2, 'Sal'], [3, 'Çar'], [4, 'Per'], [5, 'Cum'], [6, 'Cmt'], [0, 'Paz']].map(([d, l]) => `<button class="btn sm ${(c.workDays || []).includes(d) ? 'primary' : 'ghost'}" aria-pressed="${(c.workDays || []).includes(d)}" data-action="set.day" data-d="${d}">${l}</button>`).join('')}</div></div>
          <div class="row wrap"><button class="btn" data-action="set.notify">${I('bell')}${push && SS.push.on ? 'Bu cihazda bildirimleri kapat' : 'Bildirimleri aç'}</button></div><p class="sub">${push ? 'Randevu hatırlatmaları ve sabah özeti, uygulama kapalıyken de bu cihaza gelir. iPhone’da önce uygulamayı ana ekrana ekleyin.' : 'Hatırlatmalar uygulama açıkken gelir. Kapalıyken de uyarı istiyorsanız randevuyu .ics ile telefon takviminize aktarın.'}</p></div>
        ${ai ? `<div class="card pad stack"><h3>Yapay Zekâ</h3><p class="muted">Cihazdaki asistanın çözemediği sorular, izninizle Claude’a sorulur. ${ai.consent ? 'İzin verdiniz; giden bilgiler izin ekranında yazar.' : 'Şu anda izin vermediniz; sorularınız cihazda kalır.'}${ai.limit ? ` Bu ay ${ai.used}/${ai.limit} soru kullanıldı.` : ''}</p><div class="row wrap"><button class="btn ${ai.consent ? 'danger-ghost' : ''}" data-action="set.aiConsent">${ai.consent ? 'İzni geri al' : 'Yapay zekâyı aç'}</button></div></div>` : ''}
        <div class="card pad stack"><h3>Menüde Görünen Sayfalar</h3><p class="muted">Kullanmadığınız sayfaları gizleyin. Kayıtlar silinmez, istediğinizde geri açabilirsiniz.</p>
          <div class="row wrap">${ui.NAV.flatMap((g) => g.items).filter((i) => !ui.LOCKED.includes(i.id)).map((i) => `<button class="btn sm ${ui.modOn(i) ? 'soft' : 'ghost'}" aria-pressed="${ui.modOn(i)}" data-action="set.mod" data-k="${i.id}">${I(ui.modOn(i) ? 'eye' : 'eyeOff')}${i.t}</button>`).join('')}</div></div>
        <div class="card pad stack"><h3>Hava Durumu</h3><p class="muted">Saha hava durumu ve iş uygunluğu için açık hava servisi (Open-Meteo) kullanılır. Etkinleştirince yalnızca şantiyenin <b>yer adı</b> gönderilir; başka veri gönderilmez. İnternet gerekir, son veri çevrimdışı da görünür.</p>
          <label class="check"><input type="checkbox" data-cfg="wxOn" ${c.wxOn ? 'checked' : ''}><span>Hava durumunu etkinleştir</span></label>
          ${f('Varsayılan yer adı (şantiyede konum yoksa)', 'city', 'text', 'placeholder="ör. Sakarya"')}
          <div class="row wrap"><button class="btn" data-action="wx.refresh">${I('refresh')}Şimdi güncelle</button>${c.wxOn ? `<button class="btn danger-ghost" data-action="wx.off">${I('trash')}Kapat ve önbelleği temizle</button>` : ''}</div></div>
        ${SS.can.manage() ? `<div class="card pad stack"><h3>Yedekleme</h3><p class="muted">${cloud ? `Verileriniz firmanızın bulutunda saklanır ve cihazlarınızla eşitlenir (${U.num(n)} kayıt). Yine de dışa aktarmak için yedek indirebilirsiniz.` : `Tüm kayıtlar bu cihazın tarayıcısında saklanır (${U.num(n)} kayıt). Düzenli olarak yedek alın; yedeği başka cihaza yükleyebilirsiniz.`}</p>${c.lastBackup ? `<p class="sub">Son yedek: ${U.fmtDate(c.lastBackup)}</p>` : cloud ? '' : '<p class="sub wrn">Henüz yedek almadınız.</p>'}
          <div class="row wrap"><button class="btn primary" data-action="set.backup">${I('download')}Yedek indir (.json)</button><button class="btn" data-action="set.restore">${I('upload')}Yedekten geri yükle</button></div></div>` : ''}
        ${SS.can.manage() ? `<div class="card pad stack"><div class="row between"><h3>Sürüm Geçmişi</h3><button class="btn sm" data-action="hist.snap">${I('download')}Şimdi kaydet</button></div><p class="muted">Kayıtlarınızın kopyası birkaç saatte bir bu cihazda otomatik saklanır. Yanlışlıkla silinen ya da bozulan bir şey olursa önceki bir ana dönebilirsiniz. Fotoğraf ve belgeler kendi deposunda durur.</p><div id="histBox"><p class="sub">Yükleniyor…</p></div></div>
` : ''}
        <div class="card pad stack"><h3>Veri Yönetimi</h3>${cloud ? '<p class="muted">Bulut kipinde veriler firmadaki herkesle ortaktır; bu yüzden "tüm verileri sil" kapalıdır. Bu cihazdaki yerel kopyayı temizlemek için Hesap & Lisans ekranından çıkış yapın.</p>' : '<p class="muted">Tüm kayıtları silip sıfırdan başlamak için kullanın. Kayıtlar silinmeden önce sürüm geçmişine kaydedilir; fotoğraf ve belgeler ise kalıcı olarak silinir, önce yedek alın.</p>'}
          <div class="row wrap">${SS.store.hasDemo() ? `<button class="btn" data-action="set.cleandemo">${I('trash')}Eski örnek verileri kaldır</button>` : ''}${cloud ? `<a class="btn" href="#/account">${I('users')}Hesap & Lisans</a>` : `<button class="btn danger-ghost" data-action="set.wipe">${I('trash')}Tüm verileri sil</button>`}</div></div>
      </div>
      ${SS.pwa && SS.pwa.can() ? `<div class="card pad row between wrap"><div><b>Uygulama olarak yükleyin</b><p class="muted">Ana ekrandan tek dokunuşla açılır, tam ekran ve internetsiz çalışır.</p></div><button class="btn primary" data-action="pwa.install">${I('download')}Yükle</button></div>` : ''}
      <div class="card pad"><div class="row"><span class="logo-sm">${ui.logoSvg()}</span><div><b>E-Sefim</b><p class="muted">${cloud ? 'Sürüm 3.0 · Çevrimdışı çalışır; verileriniz firmanıza ait bulutta saklanır ve cihazlarınızla eşitlenir.' : 'Sürüm 3.0 · Çevrimdışı çalışır, verileriniz cihazınızdan çıkmaz.'}</p></div></div></div></div>`;
    },
  };

  document.addEventListener('change', (e) => {
    const el = e.target.closest('[data-cfg]'); if (!el) return;
    const k = el.dataset.cfg;
    if (k === 'wxOn') { SS.cfg.wxOn = el.checked; SS.store.save(); if (el.checked && SS.wx) SS.wx.refresh(SS.wx.target(), true); ui.toast(el.checked ? 'Hava durumu etkinleştirildi' : 'Hava durumu kapatıldı', 'info'); return; }
    if (k === 'sound') { SS.sound.toggle(el.checked); return; }
    if ((k === 'workStart' && el.value >= SS.cfg.workEnd) || (k === 'workEnd' && el.value <= SS.cfg.workStart)) { el.value = SS.cfg[k]; return ui.toast('Bitiş saati başlangıçtan sonra olmalı', 'bad'); }
    SS.cfg[k] = el.hasAttribute('data-num') ? parseFloat(el.value) || 0 : el.value.trim();
    SS.store.save(); if (k === 'user' && !SS.cfg.user) SS.cfg.user = 'Şef'; if (k === 'user' || k === 'company') { ui.shell(); ui.route('quiet'); } ui.toast('Ayar kaydedildi');
  });
  const prevSet = SS.actions['vs.set'];
  SS.actions['vs.set'] = (el) => {
    if (el.dataset.view === 'settings') { SS.cfg.theme = el.dataset.val; SS.store.save(); ui.applyTheme(); ui.rerender(); return; }
    prevSet(el);
  };

  SS.actions['set.day'] = (el) => { const d = +el.dataset.d, w = SS.cfg.workDays || []; SS.cfg.workDays = w.includes(d) ? w.filter((x) => x !== d) : w.concat(d); SS.store.save(); ui.rerender(); };
  SS.actions['set.mod'] = (el) => { const k = el.dataset.k, h = SS.cfg.hiddenMods || []; SS.cfg.hiddenMods = h.includes(k) ? h.filter((x) => x !== k) : h.concat(k); SS.store.save(); ui.shell(); ui.route('quiet'); };
  SS.actions['set.notify'] = async () => { if (!('Notification' in window)) return ui.toast('Bu cihaz bildirim desteklemiyor; hatırlatmalar uygulama içinde görünür', 'info'); const r = await Notification.requestPermission(); ui.toast(r === 'granted' ? 'Bildirimler açık' : 'Bildirim izni verilmedi; hatırlatmalar uygulama içinde görünür', r === 'granted' ? 'ok' : 'info'); };
  SS.actions['set.backup'] = async () => {
    const blobs = await SS.blob.dump();
    ui.download(`e-sefim-yedek-${U.today()}.json`, new Blob([JSON.stringify({ app: 'santiye-sefi', v: 1, data: SS.D, blobs })], { type: 'application/json' }));
    SS.cfg.lastBackup = U.today(); SS.store.save(); ui.toast('Yedek dosyası indirildi'); ui.rerender();
  };
  SS.actions['set.restore'] = async () => {
    const [f] = await ui.pickFiles('.json,application/json'); if (!f) return;
    try {
      const j = JSON.parse(await f.text()); if (j.app !== 'santiye-sefi' || !j.data) throw new Error('Geçersiz yedek dosyası');
      const cl = !!(SS.cloud && SS.cloud.enabled);
      if (!(await ui.confirm({ title: 'Yedek geri yüklensin mi?', text: cl ? '<b>Dikkat:</b> yedekte olmayan kayıtlar <b>firmadaki herkesin verisinden de silinir</b>; bulut ve tüm cihazlar yedeğin durumuna döner. Emin değilseniz önce mevcut durumun yedeğini alın.' : 'Mevcut tüm kayıtların yerine yedekteki veriler gelecek.', ok: 'Geri yükle' }))) return;
      if (SS.history) await SS.history.take('Yedek yüklenmeden önce');
      SS.store.data = j.data; SS.store.ensure(); SS.store.flush(); await SS.blob.restore(j.blobs); location.reload();
    } catch (err) { ui.toast('Yedek okunamadı: ' + err.message, 'bad'); }
  };
  SS.actions['set.cleandemo'] = () => SS.welcome.offerDemoCleanup();
  SS.actions['set.wipe'] = async () => {
    if (SS.cloud && SS.cloud.enabled) { ui.toast('Bulut kipinde tüm verileri silme kapalı (firmadaki herkesi etkiler).', 'bad'); return; }
    if (!(await ui.confirm({ title: 'Tüm veriler silinsin mi?', text: 'Projeler, harcamalar, personel, stok, çizimler dahil <b>tüm kayıtlar kalıcı olarak silinir</b>. Önce yedek almanız önerilir.', ok: 'Her şeyi sil' }))) return;
    if (SS.history) await SS.history.take('Tüm veriler silinmeden önce');
    if (SS.undo) SS.undo.drop();
    await SS.blob.clear(); SS.store.fresh(); SS.store.flush(); location.hash = '#/dashboard'; location.reload();
  };
})();
