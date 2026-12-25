/* Damgalı fotoğraf + Şantiyem hazırlığı (resmî uygulamaya bağlanmaz; metni ve fotoğrafı hazırlar, süreyi sayar) */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;

  SS.css(`
  .sy-r{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:11px 18px;border-top:1px solid var(--line-2)}.sy-r>div{flex:1;min-width:170px}.sy-r .sub{margin-top:2px}
  .sy-p{display:grid;grid-template-columns:repeat(auto-fill,minmax(92px,1fr));gap:8px}.sy-p label{position:relative;display:block;margin:0!important;cursor:pointer}.sy-p img{width:100%;height:78px;object-fit:cover;border-radius:10px;border:2px solid var(--line);background:var(--surface-2);display:block}.sy-p input{position:absolute;top:6px;left:6px;width:20px;height:20px;accent-color:var(--brand)}.sy-p input:checked+img{border-color:var(--brand)}
  .sy-t{min-height:168px;line-height:1.5}
  `);

  /* ---------- fotoğraf damgası ---------- */
  let lastLoc = null;
  const locate = () => new Promise((ok) => {
    if (lastLoc && Date.now() - lastLoc.at < 120000) return ok(lastLoc); if (!navigator.geolocation) return ok(null);
    navigator.geolocation.getCurrentPosition((p) => ok((lastLoc = { lat: p.coords.latitude, lon: p.coords.longitude, acc: p.coords.accuracy, at: Date.now() })), () => ok(null), { enableHighAccuracy: true, timeout: 9000, maximumAge: 60000 });
  });
  const now = () => { const d = new Date(); return `${U.iso(d)}T${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  /* Forma eklenen iki seçenek; son tercih bu cihazda hatırlanır */
  ui.stampFlds = () => [
    { name: 'stamp', type: 'check', label: 'Fotoğraf damgası', text: 'Yeni fotoğrafların altına tarih, saat ve şantiye adını yaz', value: SS.cfg.photoStamp !== false },
    { name: 'stampLoc', type: 'check', label: '', text: 'Konumu da yaz (yalnızca şimdi çekilen fotoğrafa)', value: !!SS.cfg.photoLoc }];
  /* Form değerlerinden damga ayarını alır ve kayda gitmesin diye formdan siler */
  ui.stampOf = (v, projectId) => { const o = { on: !!v.stamp, loc: !!v.stampLoc, projectId: projectId || v.projectId }; delete v.stamp; delete v.stampLoc; if (SS.cfg.photoStamp !== o.on || !!SS.cfg.photoLoc !== o.loc) { SS.cfg.photoStamp = o.on; SS.cfg.photoLoc = o.loc; SS.store.save(); } return o; };
  ui.putPhoto = async (f, st) => {
    if (!st || !st.on || !/^image\/(?!svg)/.test(f.type)) return SS.blob.putImage(f);
    let taken = ''; try { taken = C.exifTime(await f.slice(0, 262144).arrayBuffer()); } catch (e) { /* okunamadı */ }
    const t = now(), at = taken || t, fresh = taken ? Math.abs(new Date(t) - new Date(taken)) < 20 * 60000 : Date.now() - (f.lastModified || 0) < 3 * 60000, loc = st.loc && fresh ? await locate() : null;
    return SS.blob.putImage(f, 1400, 0.78, C.stampLines({ at, taken: !!taken, project: st.projectId ? ui.projectName(st.projectId) : '', company: SS.cfg.company, loc }));
  };
  const plain = ui.savePhotos; ui.savePhotos = async (files, old, st) => { if (!st) return plain(files, old); const out = (old || []).slice(); for (const f of files || []) out.push(await ui.putPhoto(f, st)); return out; };

  /* ---------- Şantiyem ---------- */
  const chip = (e) => { const s = C.syState(e); return ui.badge(s.t, s.tone, s.k === 'done' ? 'check' : 'clock'); };
  const S = (SS.sy = {});
  S.badge = (e) => (C.syOn(e.projectId) && (e.sy && e.sy.done || C.syState(e).k === 'open') ? chip(e) : '');
  S.button = (e) => { const p = C.proj(e.projectId); if (!p) return ''; const late = C.syState(e).k === 'late'; return !p.syOn || late ? '' : `<button class="btn sm ${e.sy && e.sy.done ? 'ghost' : 'soft'}" data-action="sy.open" data-id="${esc(e.id)}">${I('clipboard')}Şantiyem'e hazırla</button>`; };
  S.card = () => {
    const ps = C.projects().filter((p) => p.status === 'active'); if (!ps.length) return '';
    const on = ps.filter((p) => p.syOn), l = C.syPending(), all = on.length > 1;
    if (!on.length) return SS.cfg.syHide ? '' : `<div class="card"><div class="card-h"><h3>Şantiyem kaydı</h3><button class="btn sm ghost" data-action="sy.hide" aria-label="Gizle">${I('x')}</button></div><div class="sy-r"><div>Şantiyenizin günlük kaydı devletin Şantiyem uygulamasına da giriliyor mu? Açarsanız metni ve fotoğrafları hazırlar, 7 günlük süreyi sayarız.</div>${ps.slice(0, 4).map((p) => `<button class="btn sm soft" data-action="sy.on" data-id="${esc(p.id)}">${I('check')}${ps.length > 1 ? esc(p.shortName || p.name) : 'Takibi aç'}</button>`).join('')}</div></div>`;
    const row = (x) => `<div class="sy-r"><div><b>${U.fmtDate(x.date)} ${U.dayName(x.date)}</b><div class="sub">${all ? esc(x.p.shortName || x.p.name) + ' · ' : ''}${x.e ? 'defter hazır' : 'defter yazılmamış'}</div></div>${ui.badge(x.left === 0 ? 'Bugün son gün' : `${x.left} gün kaldı`, x.left <= 2 ? 'bad' : x.left <= 4 ? 'warn' : 'info', 'clock')}${x.e ? `<button class="btn sm primary" data-action="sy.open" data-id="${esc(x.e.id)}">${I('clipboard')}Hazırla</button>` : `<button class="btn sm primary" data-action="diary.new" ${ui.presetAttr({ date: x.date, projectId: x.p.id })}>${I('plus')}Defteri yaz</button><button class="btn sm ghost" data-action="sy.off" data-pid="${esc(x.p.id)}" data-d="${x.date}">Listeden çıkar</button>`}</div>`;
    return `<div class="card"><div class="card-h"><h3>Şantiyem'e girilecek günler</h3><button class="btn sm ghost" data-action="sy.set">${I('gear')}Ayar</button></div>${l.length ? l.map(row).join('') : `<div class="sy-r"><div class="pos">Girilmeyi bekleyen gün yok.</div></div>`}<p class="sub" style="padding:10px 18px 14px">Kayıtları resmî uygulamaya siz girersiniz; E-Sefim oraya bağlı değildir. Çalışılmayan günü aynı gün girin: sonradan girilemiyor. Girdiğiniz kaydı da yalnızca o gün düzeltebilirsiniz.</p></div>`;
  };

  SS.actions['sy.hide'] = () => { SS.cfg.syHide = true; SS.store.save(); ui.rerender(); ui.toast('Kart gizlendi. Şantiye ayarından yeniden açabilirsiniz.', 'info'); };
  SS.actions['sy.on'] = (el) => { SS.store.upd('projects', el.dataset.id, { syOn: true, syFrom: U.today() }); ui.rerender(); ui.toast('Şantiyem takibi bugünden başladı'); };
  SS.actions['sy.off'] = (el) => { const p = C.proj(el.dataset.pid); SS.store.upd('projects', p.id, { syOff: (p.syOff || []).filter((o) => o.d >= U.addDays(U.today(), -15)).concat({ id: U.id('so'), d: el.dataset.d }) }); ui.rerender(); };
  SS.actions['sy.set'] = () => {
    const ps = C.projects().filter((p) => p.status === 'active');
    ui.form({ title: 'Şantiyem Takibi', cls: 'small', values: {}, fields: [{ type: 'html', html: '<p class="sub" style="margin:0">Hangi şantiyelerin kaydı Şantiyem\'e giriliyor? Kamu ihaleli işler kapsam dışı olabilir; emin değilseniz yapı denetim firmanıza sorun.</p>' }, ...ps.map((p, i) => ({ name: 'p' + i, type: 'check', label: '', text: p.shortName || p.name, value: !!p.syOn }))],
      onSubmit(v) { ps.forEach((p, i) => { if (!!p.syOn !== !!v['p' + i]) SS.store.upd('projects', p.id, v['p' + i] ? { syOn: true, syFrom: U.today() } : { syOn: false }); }); ui.rerender(); ui.toast('Takip ayarı kaydedildi'); } });
  };

  SS.actions['sy.open'] = (el) => {
    const e = SS.store.find('diary', el.dataset.id); if (!e) return; const s0 = e.sy || {}, st = C.syState(e), ph = e.photos || [], pick = new Set((s0.photos && s0.photos.filter((id) => ph.some((p) => p.id === id)).length ? s0.photos : ph.slice(0, 5).map((p) => p.id)));
    ui.form({
      title: `Şantiyem'e Hazırla · ${U.fmtDate(e.date)}`, wide: true, submit: s0.done ? 'Kaydet' : "Şantiyem'e girdim", values: { place: s0.place || '', pct: s0.pct || '', work: s0.work || e.work, block: s0.block || '' },
      fields: [{ type: 'html', html: `<div class="banner ${st.tone === 'ok' ? 'info' : st.tone}">${I('clock')}<span>${st.k === 'done' ? `Bu gün Şantiyem'e girildi olarak işaretli (${U.fmtDate(s0.done)}).` : st.k === 'late' ? 'Bu günün giriş süresi geçmiş görünüyor.' : `Son giriş günü ${U.fmtDate(C.syLast(e.date))}${st.n ? ` · ${st.n} gün kaldı` : ' · bugün'}.`}</span></div>` },
        { name: 'place', label: 'Mahal (blok, kat, kot)', placeholder: 'ör. A Blok 3. kat, +9,00 kotu', half: true }, { name: 'pct', label: 'İlerleme (%)', type: 'number', min: 0, max: 100, step: 'any' },
        { name: 'work', label: 'Yapılan iş', type: 'textarea', rows: 3, required: true }, { name: 'block', label: 'Engel / duraklama (varsa)', placeholder: e.stopped ? 'Boş bırakırsanız defterdeki durma bilgisi yazılır' : 'ör. Yağış nedeniyle dış cephe durdu' },
        { type: 'html', html: `<label for="syOut">Hazır metin</label><textarea class="input sy-t" id="syOut" data-out readonly></textarea><div class="row wrap" style="margin-top:8px"><button type="button" class="btn primary" data-copy>${I('copy')}Metni kopyala</button><span class="sub">Hava: ${esc(e.weather || '—')} · Sıcaklık: ${e.temp != null && e.temp !== '' ? U.num(e.temp) + ' °C' : '<b class="wrn">deftere yazılmamış</b>'}</span></div>` },
        { type: 'html', html: ph.length ? `<label>Fotoğraflar (1–5 tane seçin)</label><div class="sy-p">${ph.map((p) => `<label><input type="checkbox" data-ph="${esc(p.id)}" ${pick.has(p.id) ? 'checked' : ''} aria-label="Fotoğrafı seç"><img data-blob="${esc(p.id)}" alt=""></label>`).join('')}</div><div class="row wrap" style="margin-top:8px"><button type="button" class="btn" data-dl>${I('download')}Seçilenleri telefona indir</button></div>` : `<div class="banner warn">${I('camera')}<span>Bu günün defterinde fotoğraf yok. Şantiyem en az 1 fotoğraf istiyor.</span></div>` }],
      onInput(v, a, f) { f.querySelector('[data-out]').value = C.syText(e, v); },
      mount(b, a, f) {
        f.querySelector('[data-copy]').onclick = () => ui.copy(f.querySelector('[data-out]').value, "Metin kopyalandı. Şantiyem'e yapıştırabilirsiniz");
        f.addEventListener('change', (ev) => { const c = ev.target.closest('[data-ph]'); if (!c) return; if (c.checked && pick.size >= 5) { c.checked = false; ui.toast('En çok 5 fotoğraf seçilebilir', 'bad'); return; } c.checked ? pick.add(c.dataset.ph) : pick.delete(c.dataset.ph); });
        const dl = f.querySelector('[data-dl]'); if (dl) dl.onclick = async () => {
          const files = []; let i = 0; for (const p of ph.filter((x) => pick.has(x.id))) { const r = await SS.blob.get(p.id); if (r && r.value) files.push(new File([r.value], `santiye-${e.date}-${++i}.jpg`, { type: r.value.type || 'image/jpeg' })); }
          if (!files.length) return ui.toast('Fotoğraf seçin', 'bad');
          if (matchMedia('(pointer: coarse)').matches && navigator.canShare && navigator.canShare({ files })) { try { await navigator.share({ files }); } catch (x) { /* vazgeçildi */ } return; }
          files.forEach((x, k) => setTimeout(() => ui.download(x.name, x), k * 350));
        };
      },
      onSubmit(v) { SS.store.upd('diary', e.id, { sy: { done: s0.done || U.today(), place: v.place, pct: v.pct || 0, work: v.work, block: v.block, photos: [...pick] } }); ui.rerender(); ui.toast(s0.done ? 'Kaydedildi' : `${U.fmtDate(e.date)} girildi olarak işaretlendi`); },
      danger: s0.done ? { label: 'Girilmedi yap', onClick(a) { SS.store.upd('diary', e.id, { sy: Object.assign({}, e.sy, { done: '' }) }); a.close(); ui.rerender(); } } : null,
    });
  };
})();
