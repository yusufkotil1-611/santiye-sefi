/* Taşeronun aylık evrakı (Belge & İzin sekmesi) ve SGK işçilik sayacı (proje sekmesi) */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;

  SS.css(`
  .sd-r{display:flex;align-items:center;gap:10px;flex-wrap:wrap;padding:11px 0;border-top:1px solid var(--line-2)}.sd-r>div{flex:1;min-width:170px}
  .lb-b{height:16px;border-radius:99px;background:var(--surface-2);border:1px solid var(--line);position:relative;overflow:hidden}.lb-b i{position:absolute;inset:0 auto 0 0;background:var(--ok);border-radius:99px}.lb-b u{position:absolute;top:0;bottom:0;width:3px;background:var(--ink)}
  .lb-s{display:grid;gap:7px;font-size:14px}.lb-s div{display:flex;justify-content:space-between;gap:14px}.lb-s b{font-variant-numeric:tabular-nums;white-space:nowrap}
  `);

  /* ---------- taşeron evrakı ---------- */
  const CT = { ok: ['ok', 'Tamam'], bad: ['bad', 'Eksik'], wait: ['warn', 'Bekleniyor'], none: ['none', '—'] }, SD = (SS.subdocs = {});
  SD.count = () => C.subFirms().filter((f) => C.subMissing(f.id).length).length;
  SD.tab = () => {
    const fs = C.subFirms(), ms = C.subMonths(6);
    if (!fs.length) return `<div class="card pad">${ui.empty('shield', 'Aktif taşeron sözleşmesi yok', 'Türü "Taşeron" olan aktif bir sözleşme ekleyince, o firmanın aylık evrakını burada izlersiniz.', `<a class="btn primary" href="#/contracts">Sözleşmelere git</a>`)}</div>`;
    return `<div class="card" style="overflow:auto"><table class="dm"><thead><tr><th>Taşeron</th>${ms.map((m) => `<th>${U.monthLabel(m)}</th>`).join('')}</tr></thead><tbody>${fs.map((f) => `<tr><td><b>${esc(f.name)}</b><div class="sub">${esc(f.phone || '')}</div></td>${ms.map((m) => { const c = C.subCell(f.id, m), t = CT[c.state]; return `<td>${c.before ? '<span class="muted">—</span>' : `<button class="${t[0]}" data-action="sub.month" data-id="${esc(f.id)}" data-m="${m}" aria-label="${esc(`${f.name} ${U.monthLabel(m)}`)}">${c.na ? 'Gerekmiyor' : c.missing.length ? `${c.have.length}/${SS.C.subDocs.length}` : 'Tamam'}</button>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>
      <p class="sub">Her ay üç belge beklenir: ${SS.C.subDocs.map(esc).join(', ')}. Bir ayın belgesi ertesi ayın sonuna kadar gelmezse kırmızı olur; o firmaya hakediş öderken uyarı çıkar, ödeme engellenmez. Taşeronun ödemediği ücret ve primden siz de sorumlu tutulabilirsiniz.</p>`;
  };
  const monthSheet = (fid, m, back) => {
    const f = C.firm(fid), ro = () => {
      const c = C.subCell(fid, m);
      return `<label class="check" style="margin-bottom:6px"><input type="checkbox" data-na ${c.na ? 'checked' : ''}><span>Bu ay evrak gerekmiyor (sahada çalışmadı)</span></label>${SS.C.subDocs.map((t, i) => { const d = c.docs.filter((x) => x.type === t); return `<div class="sd-r"><div><b>${esc(t)}</b><div class="sub">${d.length ? d.map((x) => `${U.fmtDate(x.date)} eklendi`).join(', ') : c.na ? 'gerekmiyor' : 'gelmedi'}</div></div>${d.map((x) => (x.file ? ui.fileChip(x.file) : ui.badge('Görüldü', 'ok', 'check')) + `<button class="btn sm ghost" data-rm="${esc(x.id)}" aria-label="Kaldır">${I('trash')}</button>`).join('')}${d.length || c.na ? '' : `<button class="btn sm soft" data-up="${i}">${I('file')}Dosya ekle</button><button class="btn sm ghost" data-seen="${i}">${I('check')}Gördüm</button>`}</div>`; }).join('')}
        <p class="sub" style="margin-top:12px">Son gün: ${U.fmtDate(c.due)}</p>`;
    };
    const api = ui.sheet({ title: `${esc(f.name)} · ${U.monthLabel(m)}`, noFocus: true, body: ro(), onClose: () => { ui.rerender(); if (back) back(); },
      footer: `<button class="btn left" data-ask>${I('send')}Belgeleri iste</button><button class="btn primary" data-sheet-close>Tamam</button>` });
    const add = (type, file) => { SS.store.add('firmDocs', { firmId: fid, month: m, type, file: file || null, date: U.today(), note: '' }, 'fd'); api.set(ro()); };
    api.el.querySelector('[data-ask]').onclick = () => { const c = C.subCell(fid, m), l = c.missing; if (!l.length) { ui.toast('Bu ayın eksiği yok'); return; } ui.share(`Merhaba, ${U.monthLabel(m)} ayı için şu belgeleri gönderir misiniz?\n${l.map((t) => '- ' + t).join('\n')}\n\n${SS.cfg.company || ''}`.trim(), f.phone); };
    api.body.addEventListener('change', (e) => { if (!e.target.matches('[data-na]')) return; if (e.target.checked) add('*'); else { SS.D.firmDocs.filter((d) => d.firmId === fid && d.month === m && d.type === '*').forEach((d) => SS.store.del('firmDocs', d.id)); api.set(ro()); } });
    api.body.addEventListener('click', async (e) => {
      const u = e.target.closest('[data-up]'), s = e.target.closest('[data-seen]'), r = e.target.closest('[data-rm]');
      if (u) { const l = await ui.pickFiles('image/*,application/pdf', false); if (l[0]) add(SS.C.subDocs[+u.dataset.up], await SS.blob.putFile(l[0])); }
      else if (s) add(SS.C.subDocs[+s.dataset.seen]);
      else if (r) { const d = SS.store.find('firmDocs', r.dataset.rm); if (d && (!d.file || await ui.confirm({ title: 'Belge kaldırılsın mı?', text: esc(d.type) }))) { if (d.file) SS.blob.del(d.file.id); SS.store.del('firmDocs', d.id); api.set(ro()); } }
    });
  };
  SS.actions['sub.month'] = (el) => monthSheet(el.dataset.id, el.dataset.m);
  SS.actions['sub.open'] = (el) => {
    const f = C.firm(el.dataset.id), html = () => C.subMonths(6).slice().reverse().map((m) => { const c = C.subCell(f.id, m); return c.before ? '' : `<div class="sd-r"><div><b>${U.monthLabel(m)}</b><div class="sub">${c.na ? 'gerekmiyor' : c.missing.length ? `eksik: ${c.missing.map(esc).join(', ')}` : 'tamam'}</div></div>${ui.badge(CT[c.state][1], CT[c.state][0])}<button class="btn sm" data-m="${m}">Aç</button></div>`; }).join('') || '<p class="muted">Bu firma için beklenen evrak yok.</p>';
    const api = ui.sheet({ title: `${esc(f.name)} · aylık evrak`, noFocus: true, body: html() }); api.body.addEventListener('click', (e) => { const b = e.target.closest('[data-m]'); if (b) monthSheet(f.id, b.dataset.m, () => { if (!api.closed) api.set(html()); }); });
  };

  /* ---------- SGK işçilik sayacı ---------- */
  const LB = (SS.labor = {});
  LB.tab = (p) => {
    const r = C.laborCalc(p), s = p.sgk || {}, decl = (s.decl || []).slice().sort((a, b) => b.m.localeCompare(a.m)), L = (t, v, c = '') => `<div><span>${t}</span><b class="${c}">${v}</b></div>`;
    if (!r.m2) return `<div class="card pad">${ui.empty('calculator', 'İnşaat alanı girilmemiş', 'SGK işçilik tahmini için toplam inşaat alanını (m²) girin.', `<button class="btn primary" data-action="lb.set" data-id="${p.id}">${I('edit')}Bilgileri gir</button>`)}</div>`;
    const w = (v) => Math.min(100, r.need ? (v / r.need) * 100 : 0);
    return `${r.unknown.length ? `<div class="banner warn">${I('alert')}<span>${r.unknown.join(', ')} yılının m² birim maliyeti girilmemiş; hesap yalnızca bilinen yılla yapıldı.</span><button class="btn sm" data-action="lb.set" data-id="${p.id}">Gir</button></div>` : ''}
      <div class="grid g-3 kpis">${ui.kpi({ label: 'Beklenen işçilik', value: r.need, fmt: 'compact', icon: 'calculator', tone: 'info', sub: `${U.num(r.m2)} m² · tahmin` })}${ui.kpi({ label: 'Bildirilen işçilik', value: r.declared, fmt: 'compact', icon: 'check', tone: 'ok', sub: `beklenenin %${U.num(r.pct, 0)}'i` })}${ui.kpi({ label: 'Bugün bitse çıkacak prim', value: r.debt, fmt: 'compact', icon: 'alert', tone: r.debt > 0 ? 'warn' : 'ok', sub: r.gap > 0 ? `${U.compact(r.gap)} eksik işçilik` : 'eksik yok' })}</div>
      <div class="grid g-21"><div class="card"><div class="card-h"><h3>Gidiş</h3>${ui.badge(r.behind > r.need * 0.05 ? 'İlerlemenin gerisinde' : 'İlerlemeyle uyumlu', r.behind > r.need * 0.05 ? 'warn' : 'ok')}</div><div class="card-b">
        <div class="lb-b" role="img" aria-label="Bildirilen işçilik yüzde ${U.num(r.pct, 0)}"><i style="width:${w(r.declared)}%"></i><u style="left:${w(r.soFar)}%"></u></div><p class="sub" style="margin:8px 0 14px">Yeşil: SGK'ya bildirilen. Dik çizgi: işin %${U.num(r.prog, 0)} ilerlemesine göre bugün olması gereken.${r.behind > 0 ? ` Fark ${U.money(r.behind)}.` : ''}</p>
        <div class="lb-s">${L('İnşaat alanı', `${U.num(r.m2)} m²`)}${L(`Birim maliyet${r.years.length > 1 ? ' (yılların ortalaması)' : ''}`, U.money2(r.cost) + '/m²')}${L('Yaklaşık maliyet', U.money(r.value))}${L(`İşçilik oranı %${U.num(r.rate, 1)}, %25 indirimle`, `%${U.num(r.rate * 0.75, 2)}`)}${L('Beklenen işçilik', U.money(r.need))}${L('Bildirilen', '−' + U.money(r.declared))}${L('Eksik işçilik', U.money(r.gap), r.gap ? 'neg' : 'pos')}${L(`Prim karşılığı (%${U.num(r.prem, 2)})`, U.money(r.debt), r.debt ? 'neg' : 'pos')}</div></div></div>
      <div class="card"><div class="card-h"><h3>Aylık bildirimler</h3><button class="btn sm primary" data-action="lb.add" data-id="${p.id}">${I('plus')}Ay ekle</button></div>${decl.length ? decl.map((d) => `<div class="sd-r" style="padding:11px 18px"><div><b>${U.monthLabel(d.m)}</b>${d.note ? `<div class="sub">${esc(d.note)}</div>` : ''}</div><b>${U.money(d.amt)}</b><button class="btn sm ghost" data-action="lb.add" data-id="${p.id}" data-d="${esc(d.id)}" aria-label="Düzenle">${I('edit')}</button></div>`).join('') : '<p class="muted" style="padding:4px 18px 16px">Her ay SGK\'ya bildirilen prime esas kazanç toplamını (kendi işçiniz ve taşeronlar) buraya yazın.</p>'}</div></div>
      <div class="row wrap"><button class="btn" data-action="lb.set" data-id="${p.id}">${I('gear')}Hesap bilgileri</button>${SS.exp.menu('labor')}</div>
      <p class="sub">Bu bir tahmindir, resmî hesap değildir. Kesin tutarı SGK belirler; yapı sınıfını, birim maliyeti ve oranları mali müşavirinize doğrulatın. Program 2026 için III-B sınıfı ${U.money(C.LABOR.cost2026)}/m² ve betonarme yapı oranı %${C.LABOR.rate} ile başlar.</p>`;
  };
  SS.actions['lb.set'] = (el) => {
    const p = C.proj(el.dataset.id), s = p.sgk || {}, r = C.laborCalc(p);
    ui.form({ title: 'SGK Hesap Bilgileri', values: Object.assign({ m2: r.m2 || '', rate: r.rate, prem: r.prem }, Object.fromEntries(r.costs.map((c) => ['c' + c.y, c.v || '']))),
      fields: [{ name: 'm2', label: 'İnşaat alanı (m²)', type: 'number', min: 1, step: 'any', required: true, hint: 'Ruhsattaki toplam alan' }, { name: 'rate', label: 'İşçilik oranı (%)', type: 'number', min: 0.1, max: 100, step: 'any', required: true, hint: 'Betonarme bina %9' }, ...r.costs.map((c) => ({ name: 'c' + c.y, label: `${c.y} birim maliyeti (₺/m²)`, type: 'money', min: 0, hint: c.y === 2026 ? 'III-B sınıfı 21.050 TL; sizin sınıfınız farklı olabilir' : 'O yılın yapı yaklaşık birim maliyeti' })), { name: 'prem', label: 'Prim oranı (%)', type: 'number', min: 1, max: 100, step: 'any', required: true }],
      onSubmit(v) { SS.store.upd('projects', p.id, { sgk: Object.assign({}, s, { m2: v.m2, rate: v.rate, prem: v.prem, costs: r.costs.map((c) => ({ id: 'y' + c.y, y: c.y, v: v['c' + c.y] || 0 })) }) }); ui.rerender(); ui.toast('Hesap güncellendi'); } });
  };
  SS.actions['lb.add'] = (el) => {
    const p = C.proj(el.dataset.id), s = p.sgk || {}, l = s.decl || [], d = l.find((x) => x.id === el.dataset.d), put = (decl) => SS.store.upd('projects', p.id, { sgk: Object.assign({}, p.sgk, { decl }) });

    ui.form({ title: d ? 'Bildirimi Düzenle' : 'Aylık İşçilik Bildirimi', cls: 'small', values: d ? { m: d.m, amt: d.amt, note: d.note } : { m: U.monthKey(U.addMonths(U.today().slice(0, 7) + '-01', -1)) },
      fields: [{ name: 'm', label: 'Ay', type: 'select', options: U.monthsBack(36).reverse().map((m) => [m, U.monthLabel(m)]), required: true }, { name: 'amt', label: 'Prime esas kazanç toplamı (₺)', type: 'money', required: true, min: 0.01, hint: 'SGK hizmet dökümündeki toplam; taşeron bildirimleri dahil' }, { name: 'note', label: 'Not', placeholder: 'ör. kendi işçimiz + kalıpçı' }],
      validate: (v) => (l.some((x) => x.m === v.m && x !== d) ? 'Bu ay zaten girilmiş; listeden düzenleyin' : ''),
      danger: d ? { label: 'Sil', onClick(a) { put(l.filter((x) => x.id !== d.id)); a.close(); ui.rerender(); } } : null,
      onSubmit(v) { const n = { id: d ? d.id : U.id('lb'), m: v.m, amt: v.amt, note: v.note }; put(d ? l.map((x) => (x.id === d.id ? n : x)) : l.concat(n)); ui.rerender(); ui.toast('Bildirim kaydedildi'); } });
  };
  SS.reports.labor = () => {
    const id = (location.hash.split('/')[2] || '').split('?')[0], p = C.proj(id) || C.proj(ui.pid()), r = C.laborCalc(p), M = (h) => ({ h, num: true, money: true });
    return { title: 'SGK İşçilik Tahmini', project: p.name, meta: [['Tarih', U.fmtDate(U.today())]], sections: [{ heading: 'Hesap', cols: [{ h: 'Kalem' }, { h: 'Değer' }], rows: [['İnşaat alanı', `${U.num(r.m2)} m²`], ['Birim maliyet', U.money2(r.cost)], ['Yaklaşık maliyet', U.money2(r.value)], ['İşçilik oranı', `%${U.num(r.rate, 2)} (%25 indirimle %${U.num(r.rate * 0.75, 2)})`], ['Beklenen işçilik', U.money2(r.need)], ['Bildirilen', U.money2(r.declared)], ['Eksik işçilik', U.money2(r.gap)], [`Prim karşılığı (%${U.num(r.prem, 2)})`, U.money2(r.debt)]], note: 'Tahmindir. Kesin tutarı SGK belirler; mali müşavirinize doğrulatın.' }, { heading: 'Aylık bildirimler', cols: [{ h: 'Ay' }, { h: 'Not' }, M('Tutar')], rows: ((p.sgk || {}).decl || []).slice().sort((a, b) => a.m.localeCompare(b.m)).map((d) => [U.monthLabel(d.m), d.note || '', d.amt]), totals: ['Toplam', '', r.declared] }] };
  };
})();
