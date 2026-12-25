/* Ek İş — sözleşme dışı istenen işin kaydı, bedeli, süreye etkisi, onayı ve hakedişe aktarımı */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc, T = SS.C.extraTone;
  const V = () => ui.vs('extras', { q: '', st: '', dir: '' }), con = (id) => SS.D.contracts.find((c) => c.id === id);
  const who = (x) => { const c = con(x.contractId); return c ? ui.firmName(c.firmId) : x.approver || '—'; };

  function body() {
    const s = V(), l = C.scope('extras').filter((x) => (!s.st || x.status === s.st) && (!s.dir || x.dir === s.dir) && U.match(s.q, x.title, x.desc, x.no, who(x))).sort((a, b) => C.extraOpen(b) - C.extraOpen(a) || b.date.localeCompare(a.date));
    if (!C.scope('extras').length) return `<div class="card pad">${ui.empty('pen', 'Ek iş kaydı yok', 'Sözleşmede olmayan bir iş istendiğinde yapmadan önce buraya yazın, bedelini ve onayını kaydedin. Sonradan "biz öyle konuşmadık" tartışması kalmaz.', `<button class="btn primary" data-action="extra.new">${I('plus')}Ek İş Ekle</button>`)}</div>`;
    return `<div class="card">${ui.table({ rows: l, empty: 'Ek iş bulunamadı', cols: [
      { h: 'Ek iş', c: (x) => `<div class="t-main">${esc(x.no)} · ${esc(x.title)}</div><div class="t-sub">${esc(who(x))}${C.active() === 'all' ? ' · ' + esc(ui.projectName(x.projectId)) : ''}</div>` }, { h: 'Tarih', c: (x) => U.fmtDate(x.date) },
      { h: 'Yön', c: (x) => ui.badge(x.dir === 'gelir' ? 'Alacağımız' : 'Ödeyeceğimiz', x.dir === 'gelir' ? 'ok' : 'warn') }, { h: 'Bedel', cls: 'num', c: (x) => `<b>${U.money(x.amount)}</b><div class="t-sub">+ KDV</div>` }, { h: 'Süre', cls: 'num', c: (x) => (x.days ? `+${U.num(x.days)} gün` : '—') },
      { h: 'Durum', c: (x) => `${ui.badge(x.status, T[x.status])}${x.hakedisId ? '<div class="t-sub">hakedişe girdi</div>' : x.status === 'Onay bekliyor' ? `<div class="t-sub">${U.diff(x.date, U.today())} gündür</div>` : ''}` },
      { h: '', act: true, c: (x) => `${C.extraOpen(x) ? ui.actBtn('extra.ok', x.id, 'check', 'Onayla', 'ok') : ''}${ui.actBtn('extra.send', x.id, 'send', 'Onay iste')}${ui.actBtn('extra.pdf', x.id, 'printer', 'Tutanak')}${ui.actBtn('extra.edit', x.id, 'edit', 'Düzenle')}` }] })}</div>`;
  }
  SS.views.extras = {
    title: 'Ek İşler',
    render() {
      const s = C.extraStats();
      return `<div class="page">${ui.head({ title: 'Ek İşler', sub: 'Sözleşme dışı işler: bedeli, süreye etkisi ve onayı', actions: `${SS.exp.menu('extras')}<button class="btn primary" data-action="extra.new">${I('plus')}Ek İş Ekle</button>` })}
        <div class="grid g-4 kpis">${ui.kpi({ label: 'Onay bekleyen', value: s.waitSum, fmt: 'compact', icon: 'clock', tone: s.wait.length ? 'warn' : 'ok', sub: `${s.wait.length} kayıt` })}${ui.kpi({ label: 'Onaylı alacağımız', value: s.okIn, fmt: 'compact', icon: 'trend', tone: 'ok', sub: 'işverenden' })}${ui.kpi({ label: 'Onaylı borcumuz', value: s.okOut, fmt: 'compact', icon: 'wallet', tone: 'brand', sub: 'taşerona' })}${ui.kpi({ label: 'Hakedişe girmeyen', value: s.unbilled.length, fmt: 'num', icon: 'clipboard', tone: s.unbilled.length ? 'warn' : 'ok', sub: s.days ? `onaylı süre uzatımı ${U.num(s.days)} gün` : 'onaylı ek iş' })}</div>
        ${ui.toolbar({ view: 'extras', ph: 'Ek iş, firma veya numara ara…', upd: 'extras-b', filters: [{ k: 'st', label: 'Durum', opts: [['', 'Tümü'], ...SS.C.extraStatus] }, { k: 'dir', label: 'Yön', opts: [['', 'Tümü'], ['gelir', 'Alacağımız'], ['gider', 'Ödeyeceğimiz']] }] })}${ui.region('extras-b', body)}</div>`;
    },
  };

  const cOpts = (dir, pid) => [['', '— Sözleşme yok —'], ...SS.D.contracts.filter((c) => c.projectId === pid && (c.dir === 'gelir') === (dir === 'gelir')).map((c) => [c.id, `${c.title} · ${ui.firmName(c.firmId)}`])];
  function extraForm(x, preset) {
    const p0 = Object.assign({ dir: 'gelir', projectId: ui.pid(), date: U.today(), days: 0, status: 'Taslak' }, preset); if (!x && p0.contractId) { const c = con(p0.contractId); if (c) Object.assign(p0, { dir: c.dir === 'gelir' ? 'gelir' : 'gider', projectId: c.projectId }); }
    const locked = x && x.hakedisId, cur = x || p0; let key = '';
    ui.rec({ coll: 'extras', pre: 'ek', name: 'Ek iş', rec: x, title: 'Yeni Ek İş', preset: p0, over: x ? { photos: null } : null, noDel: !!locked, onDel: (r) => (r.photos || []).forEach((p) => SS.blob.del(p.id)), extra: x ? ui.pics(x.photos) : '',
      fields: [locked && { type: 'html', html: `<div class="banner info">${I('info')}<span>Bu ek iş bir hakedişe girdi; tutarı ve sözleşmesi değiştirilemez.</span></div>` },
        { name: 'dir', label: 'Kim ödeyecek?', type: 'seg', options: [['gelir', 'İşveren bize öder'], ['gider', 'Biz taşerona öderiz']] }, { name: 'title', label: 'Ek iş', required: true, placeholder: 'ör. Bodrum kata ilave bölme duvar' }, ui.projFld(false), { name: 'contractId', label: 'Bağlı sözleşme', type: 'select', options: cOpts(cur.dir, cur.projectId), hint: 'Seçerseniz onaydan sonra o sözleşmenin hakedişine eklenebilir' },
        { name: 'desc', label: 'Ayrıntı (kim istedi, neresi, ne kadar)', type: 'textarea', rows: 3 }, { name: 'amount', label: 'Bedel (₺, KDV hariç)', type: 'money', required: true, min: 0.01 }, { name: 'days', label: 'İş süresine etkisi (gün)', type: 'number', min: 0, step: 1 }, { name: 'date', label: 'İstendiği tarih', type: 'date', required: true }, { name: 'approver', label: 'Onaylayacak kişi', half: true },
        { name: 'photos', label: 'Fotoğraflar', type: 'image', multiple: true }, ...ui.stampFlds()],
      onInput(v, a, f) { const k = v.dir + v.projectId; if (k !== key) { if (key) f.elements.contractId.innerHTML = ui.opts(cOpts(v.dir, v.projectId), v.contractId); key = k; } if (locked) ['dir', 'projectId', 'contractId', 'amount'].forEach((n) => { const e = f.elements[n]; (e.length && !e.options ? [...e] : [e]).forEach((q) => { q.style.pointerEvents = 'none'; q.tabIndex = -1; }); const w = f.querySelector(`[data-fld="${n}"]`); if (w) { w.style.opacity = 0.55; w.style.pointerEvents = 'none'; } }); },
      async data(v) { const st = ui.stampOf(v); v.photos = await ui.savePhotos(v.photos, x && x.photos, st); v.days = v.days || 0; if (!x) Object.assign(v, { no: C.nextNo('extras', 'EK-'), status: 'Taslak', hakedisId: '' }); else if (locked) ['dir', 'projectId', 'contractId', 'amount'].forEach((k) => { v[k] = x[k]; }); return v; },
      done: (r, n) => (n ? `${r.no} kaydedildi. Şimdi onayını isteyin` : 'Kayıt güncellendi') });
  }
  const text = (x) => [`${x.no} numaralı ek iş için onayınızı rica ederiz.`, '', `Şantiye: ${ui.projectName(x.projectId)}`, `İş: ${x.title}`, x.desc && `Ayrıntı: ${x.desc}`, `Bedel: ${U.money2(x.amount)} + KDV`, x.days ? `Süreye etkisi: ${U.num(x.days)} gün` : 'Süreye etkisi: yok', '', 'Onaylıyorsanız "Onaylıyorum" yazmanız yeterlidir.', SS.cfg.company || ''].filter((l) => l !== false && l !== undefined && l !== null).join('\n').trim();

  Object.assign(SS.actions, {
    'extra.new': (el) => extraForm(null, el && el.dataset ? ui.preset(el) : null), 'extra.edit': (el) => extraForm(SS.store.find('extras', el.dataset.id)), 'extra.pdf': (el) => SS.exp.save(SS.reports.extraSlip(el.dataset.id), 'pdf'),
    'extra.send': (el) => {
      const x = SS.store.find('extras', el.dataset.id), c = con(x.contractId), f = c && C.firm(c.firmId);
      ui.form({ title: `Onay İste · ${esc(x.no)}`, submit: 'WhatsApp ile gönder', values: { phone: (f && f.phone) || '', text: text(x) }, fields: [{ name: 'phone', label: 'Telefon', type: 'tel' }, { name: 'text', label: 'Mesaj', type: 'textarea', rows: 10, required: true }, { type: 'html', html: `<p class="sub" style="margin:0">Gelen onay mesajının ekran görüntüsünü "Onayla" adımında ekleyin. Tutarı büyük işlerde imzalı tutanak daha güvenlidir.</p>` }],
        onSubmit(v) { if (x.status === 'Taslak') SS.store.upd('extras', x.id, { status: 'Onay bekliyor', date: x.date }); ui.share(v.text, v.phone); ui.rerender(); } });
    },
    'extra.ok': (el) => {
      const x = SS.store.find('extras', el.dataset.id);
      ui.form({ title: `Onay Kaydı · ${esc(x.no)}`, submit: 'Kaydet', values: { status: 'Onaylandı', approver: x.approver || '', approvedDate: U.today(), how: SS.C.extraHow[0] },
        fields: [{ type: 'html', html: `<div class="ins"><span><b>${esc(x.title)}</b><small>${U.money2(x.amount)} + KDV${x.days ? ` · ${U.num(x.days)} gün` : ''}</small></span></div>` }, { name: 'status', label: 'Karar', type: 'seg', options: ['Onaylandı', 'Reddedildi'] }, { name: 'approver', label: 'Onaylayan', half: true, required: true }, { name: 'approvedDate', label: 'Tarih', type: 'date', required: true }, { name: 'how', label: 'Nasıl onaylandı?', type: 'select', options: SS.C.extraHow }, { name: 'doc', label: 'Onay belgesi / ekran görüntüsü', type: 'file', accept: 'image/*,application/pdf' }, { name: 'sign', label: 'İmza (yanınızdaysa)', type: 'sign' }],
        async onSubmit(v) { const d = { status: v.status, approver: v.approver, approvedDate: v.approvedDate, how: v.how, sign: v.sign || '' }; if (v.doc && v.doc[0]) { if (x.approvalDoc) SS.blob.del(x.approvalDoc.id); d.approvalDoc = await SS.blob.putFile(v.doc[0]); } SS.store.upd('extras', x.id, d); ui.rerender(); ui.toast(v.status === 'Onaylandı' ? (x.contractId ? 'Onaylandı. Hakediş yazarken listede çıkacak' : 'Onaylandı') : 'Reddedildi olarak kaydedildi'); } });
    },
  });

  const M = (h) => ({ h, num: true, money: true });
  SS.reports.extraSlip = (id) => {
    const x = SS.store.find('extras', id), c = con(x.contractId), me = SS.cfg.company || 'Yüklenici', other = c ? ui.firmName(c.firmId) : x.approver || '';
    return { title: `Ek İş Tutanağı ${x.no}`, project: ui.projectName(x.projectId), meta: [['Tarih', U.fmtDate(x.date)], ['Durum', x.status]], sections: [{ heading: 'Ek iş', cols: [{ h: 'Alan' }, { h: 'Bilgi' }], rows: [['İş', x.title], ['Ayrıntı', x.desc || '—'], ...(c ? [['Bağlı sözleşme', c.title]] : []), ['Bedel (KDV hariç)', U.money2(x.amount)], ['İş süresine etkisi', x.days ? `${U.num(x.days)} gün uzatır` : 'Yok'], ...(x.status === 'Onaylandı' ? [['Onay', `${x.approver || '—'} · ${U.fmtDate(x.approvedDate)} · ${x.how || ''}`]] : [])], note: 'Yukarıdaki iş sözleşme kapsamı dışındadır; bedeli ve süresi taraflarca kabul edilmiştir.' }, { heading: 'İmzalar', signs: x.dir === 'gelir' ? [{ label: 'Yüklenici', name: me }, { label: 'İşveren', name: x.approver || other, path: x.sign }] : [{ label: 'Yüklenici', name: me }, { label: 'Taşeron', name: x.approver || other, path: x.sign }] }] };
  };
  SS.reports.extras = () => { const l = C.scope('extras').slice().sort((a, b) => a.date.localeCompare(b.date)); return { title: 'Ek İş Listesi', project: ui.scopeName(), meta: [['Tarih', U.fmtDate(U.today())]], sections: [{ heading: 'Ek işler', cols: [{ h: 'No' }, { h: 'Ek iş' }, { h: 'Firma' }, { h: 'Tarih' }, { h: 'Yön' }, { h: 'Gün', num: true }, M('Bedel'), { h: 'Durum' }, { h: 'Hakediş' }], rows: l.map((x) => [x.no, x.title, who(x), U.fmtDate(x.date), x.dir === 'gelir' ? 'Alacak' : 'Borç', x.days || 0, x.amount, x.status, x.hakedisId ? 'Girdi' : '']) }] }; };
})();
