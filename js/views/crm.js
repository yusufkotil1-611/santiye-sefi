/* Müşteri & Servis — aday müşteri hunisi (sürükle-bırak pano), görüşme geçmişi, satış sonrası servis talepleri */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;
  const ST = SS.C.leadStages, TONE = { Yeni: 'info', Görüşüldü: 'brand', Randevu: 'brand', Teklif: 'warn', Kazanıldı: 'ok', Kaybedildi: 'muted' }, TT = { Açık: 'warn', Planlandı: 'info', 'Devam Ediyor': 'brand', Çözüldü: 'ok' }, PRI = { Düşük: 'muted', Orta: 'info', Yüksek: 'warn', Kritik: 'bad' };
  const V = () => ui.vs('crm', { tab: 'leads', q: '', src: '', ts: 'open' });
  const leads = () => { const s = V(); return C.scopeG('leads').filter((l) => U.match(s.q, l.name, l.phone, l.note, l.nextAction) && (!s.src || l.source === s.src)); };
  const due = (d) => (d ? `<span class="${d < U.today() ? 'neg strong' : d === U.today() ? 'wrn strong' : 'muted'}">${I('calendar')} ${U.fmtDateShort(d)}</span>` : '');

  function board() {
    const l = leads(), by = U.groupBy(l, (x) => x.stage), cut = U.addDays(U.today(), -60);
    if (!SS.D.leads.length) return `<div class="card pad">${ui.empty('phone', 'Henüz aday müşteri yok', 'Arayan, tabeladan gelen veya emlakçının getirdiği herkesi yazın; kimi ne zaman arayacağınızı uygulama hatırlatsın.', `<button class="btn primary" data-action="lead.new">${I('plus')}Aday Müşteri Ekle</button>`)}</div>`;
    return `<div class="lk">${ST.map((st) => { const a = (by[st] || []).filter((x) => C.leadOpen(x) || (x.closed || x.created || '') >= cut || V().q).sort((p, q) => (p.nextDate || '9').localeCompare(q.nextDate || '9')); return `<section class="lk-c" data-leaddrop="${st}"><header>${ui.badge(st, TONE[st])}<em>${a.length}${U.sum(a, (x) => x.budget) ? ' · ' + U.compact(U.sum(a, (x) => x.budget)) : ''}</em></header>
      ${a.map((x) => `<div class="lk-i" draggable="true" data-leaddrag="${x.id}" data-action="lead.open" data-id="${x.id}" tabindex="0" role="button"><b>${esc(x.name)}</b>${x.budget ? `<span>${U.money(x.budget)}</span>` : ''}<span class="muted">${esc([x.source, x.projectId ? ui.projectName(x.projectId) : ''].filter(Boolean).join(' · '))}</span>${C.leadOpen(x) && (x.nextDate || x.nextAction) ? `<span class="row between">${due(x.nextDate)}<small class="muted">${esc(x.nextAction || '')}</small></span>` : ''}</div>`).join('') || '<p class="sub" style="padding:8px 4px">Boş</p>'}</section>`; }).join('')}</div>`;
  }
  const tix = () => { const s = V(); return C.scopeG('tickets').filter((t) => (s.ts === 'all' || (s.ts === 'open' ? t.status !== 'Çözüldü' : t.status === 'Çözüldü')) && U.match(s.q, t.title, t.name, t.no, t.category)).sort((a, b) => (a.status === 'Çözüldü') - (b.status === 'Çözüldü') || (a.due || '9').localeCompare(b.due || '9')); };
  function tickets() {
    if (!SS.D.tickets.length) return `<div class="card pad">${ui.empty('wrench', 'Servis talebi yok', 'Teslim sonrası arıza ve eksikleri buradan takip edin: kim ilgileniyor, ne zaman gidilecek, çözüldü mü?', `<button class="btn primary" data-action="tkt.new">${I('plus')}Servis Talebi Aç</button>`)}</div>`;
    return `<div class="card">${ui.table({ rows: tix(), empty: 'Bu filtrede talep yok', cols: [
      { h: 'Talep', c: (t) => `<b>${esc(t.title)}</b><div class="sub">${esc(t.no)} · ${esc(t.category)}</div>` }, { h: 'Müşteri', c: (t) => `${esc(t.name || '—')}${t.unitId ? `<div class="sub">${esc((SS.D.units.find((u) => u.id === t.unitId) || {}).no || '')}</div>` : ''}` },
      { h: 'Öncelik', c: (t) => ui.badge(t.priority, PRI[t.priority]) }, { h: 'Termin', c: (t) => (t.status === 'Çözüldü' ? U.fmtDateShort(t.closed) : due(t.due) || '—') }, { h: 'İlgilenen', c: (t) => esc(t.firmId ? ui.firmName(t.firmId) : '—') }, { h: 'Durum', c: (t) => ui.badge(t.status, TT[t.status]) },
      { h: '', act: true, c: (t) => `${ui.telBtn(t.phone)}${t.status !== 'Çözüldü' ? ui.actBtn('tkt.appt', t.id, 'calendar', 'Servis randevusu ver') + ui.actBtn('tkt.done', t.id, 'check', 'Çözüldü') : ''}${ui.actBtn('tkt.edit', t.id, 'edit', 'Düzenle')}` }] })}</div>`;
  }
  function stats() {
    const l = C.scopeG('leads'), by = U.groupBy(l, (x) => x.source || 'Diğer'), rs = U.groupBy(l.filter((x) => x.stage === 'Kaybedildi' && x.lostReason), (x) => x.lostReason);
    const src = Object.entries(by).map(([k, a]) => { const w = a.filter((x) => x.stage === 'Kazanıldı').length, d = a.filter((x) => !C.leadOpen(x)).length; return { k, n: a.length, w, r: d ? (w / d) * 100 : null }; }).sort((a, b) => b.n - a.n);
    const reach = ST.slice(0, 5).map((s, i) => ({ label: s, value: l.filter((x) => (x.stage === 'Kaybedildi' ? (x.maxStage || 0) : ST.indexOf(x.stage)) >= i).length }));
    return `<div class="grid g-2"><div class="card pad stack"><h3>Satış hunisi</h3>${SS.charts.hbars(reach.map((r) => ({ label: r.label, value: r.value, color: 'var(--brand)' })), { fmt: (n) => U.num(n) })}<p class="sub">Her basamak, o aşamaya ulaşmış aday sayısıdır.</p></div>
      <div class="card pad stack"><h3>Kaynağa göre dönüşüm</h3>${ui.table({ rows: src, cols: [{ h: 'Kaynak', c: (r) => esc(r.k) }, { h: 'Aday', cls: 'num', c: (r) => r.n }, { h: 'Satış', cls: 'num', c: (r) => r.w }, { h: 'Oran', cls: 'num', c: (r) => (r.r == null ? '—' : U.pct(r.r)) }], empty: 'Aday yok' })}${Object.keys(rs).length ? `<h3>Kayıp nedenleri</h3><div class="row wrap">${Object.entries(rs).map(([k, a]) => ui.badge(`${k} · ${a.length}`)).join('')}</div>` : ''}</div></div>`;
  }

  SS.views.crm = {
    title: 'Müşteri & Servis',
    render() {
      const s = V(), st = C.leadStats(), tk = C.scopeG('tickets'), open = tk.filter((t) => t.status !== 'Çözüldü'), done = tk.filter((t) => t.closed && t.created), avg = done.length ? U.sum(done, (t) => U.diff(t.created, t.closed)) / done.length : null;
      const isT = s.tab === 'tickets';
      return `<div class="page">${ui.head({ title: 'Müşteri & Servis', sub: 'İlk telefondan satışa, satıştan servise kadar', actions: `${SS.exp.menu(isT ? 'tickets' : 'leads')}<button class="btn" data-action="tkt.new">${I('wrench')}Servis Talebi</button><button class="btn primary" data-action="lead.new">${I('plus')}Aday Müşteri</button>` })}
        <div class="grid g-4 kpis">${ui.kpi({ label: 'Açık aday', value: st.open, fmt: 'num', icon: 'users', tone: 'brand', sub: st.value ? `${U.compact(st.value)} potansiyel` : 'takipte' })}${ui.kpi({ label: 'Aranacak', value: st.due.length, fmt: 'num', icon: 'phone', tone: st.due.length ? 'warn' : 'ok', sub: 'tarihi gelen' })}${ui.kpi({ label: 'Satışa dönüş', raw: st.rate == null ? '—' : U.pct(st.rate), icon: 'trend', tone: 'ok', sub: `${st.won} kazanılan · ${st.lost} kaybedilen` })}${ui.kpi({ label: 'Açık servis', value: open.length, fmt: 'num', icon: 'wrench', tone: open.length ? 'info' : 'ok', sub: avg == null ? 'çözüm bekleyen' : `ort. ${U.num(avg, 1)} günde çözülüyor` })}</div>
        ${ui.tabs('crm', 'tab', [['leads', 'Aday müşteriler', st.open], ['tickets', 'Servis talepleri', open.length], ['stats', 'Analiz']], s.tab)}
        ${s.tab === 'stats' ? stats() : ui.toolbar({ view: 'crm', ph: isT ? 'Talep, müşteri veya no ara…' : 'Ad, telefon veya not ara…', upd: 'crm-b', filters: [isT ? { k: 'ts', label: 'Durum', opts: [['open', 'Açık'], ['done', 'Çözülen'], ['all', 'Tümü']] } : { k: 'src', label: 'Kaynak', opts: [['', 'Tümü'], ...SS.C.leadSources] }] }) + ui.region('crm-b', isT ? tickets : board)}</div>`;
    },
    mount(el, id) { if (id && SS.store.find('leads', id)) setTimeout(() => SS.actions['lead.open']({ dataset: { id } }), 80); },
  };

  /* ---------- aday ---------- */
  const setStage = (l, stage, extra) => { const max = Math.max(l.maxStage || 0, Math.min(4, stage === 'Kaybedildi' ? ST.indexOf(l.stage) : ST.indexOf(stage))); SS.store.upd('leads', l.id, Object.assign({ stage, maxStage: max, closed: ['Kazanıldı', 'Kaybedildi'].includes(stage) ? U.today() : '' }, extra)); };
  const log = (l, type, text) => { l.log = l.log || []; l.log.push({ id: U.id('g'), date: U.today(), type, text }); SS.store.save(); };
  function move(id, stage) {
    const l = SS.store.find('leads', id); if (!l || l.stage === stage) return;
    if (stage === 'Kaybedildi') return ui.form({ title: 'Neden kaybedildi?', cls: 'small', fields: [{ name: 'r', label: 'Neden', type: 'select', options: ['Fiyat yüksek', 'Ödeme koşulu', 'Konum uygun değil', 'Rakipten aldı', 'Vazgeçti', 'Ulaşılamadı', 'Diğer'] }], onSubmit(v) { log(l, 'Aşama', `Kaybedildi: ${v.r}`); setStage(l, stage, { lostReason: v.r }); ui.rerender(); ui.toast('Aday kapatıldı', 'info'); } });
    if (stage === 'Kazanıldı') return win(l);
    log(l, 'Aşama', `${l.stage} → ${stage}`); setStage(l, stage); ui.rerender(); ui.toast(`${esc(l.name)}: ${stage}`);
  }
  function win(l) {
    const has = SS.D.customers.find((c) => c.id === l.customerId || (l.phone && ui.waNumber(c.phone) && ui.waNumber(c.phone) === ui.waNumber(l.phone)));
    const c = has || SS.store.add('customers', { name: l.name, phone: l.phone || '', email: l.email || '', note: l.note || '' }, 'k');
    log(l, 'Aşama', 'Kazanıldı'); setStage(l, 'Kazanıldı', { customerId: c.id }); ui.rerender();
    ui.toast(`${esc(l.name)} müşterilere eklendi`, 'ok', { action: { label: 'Daire satışına geç', run: () => ui.go('sales') }, ms: 8000 });
  }
  function leadForm(l, preset) {
    ui.rec({ coll: 'leads', pre: 'ld', name: 'Aday müşteri', rec: l, preset: Object.assign({ source: 'Tabela / saha', stage: 'Yeni', nextDate: U.addDays(U.today(), 1), nextAction: 'Ara', projectId: C.active() !== 'all' ? C.active() : '', owner: SS.cfg.user }, preset),
      fields: [{ name: 'name', label: 'Ad soyad', required: true, half: true }, { name: 'phone', label: 'Telefon', type: 'tel' }, { name: 'email', label: 'E-posta', type: 'email', half: true }, { name: 'source', label: 'Kaynak', type: 'select', options: SS.C.leadSources }, ui.projFld(), { name: 'budget', label: 'Bütçe (₺)', type: 'money', min: 0 }, { name: 'nextDate', label: 'Sonraki temas', type: 'date' }, { name: 'nextAction', label: 'Yapılacak', type: 'list', half: true, options: ['Ara', 'Daire göster', 'Teklif gönder', 'Fiyat görüş'] }, { name: 'owner', label: 'Sorumlu', half: true }, { name: 'note', label: 'Not (ne arıyor?)', type: 'textarea', rows: 2 }],
      validate: (v) => { const d = !l && ui.waNumber(v.phone) && SS.D.leads.find((x) => ui.waNumber(x.phone) === ui.waNumber(v.phone) && C.leadOpen(x)); return d ? `Bu telefon zaten kayıtlı: ${d.name}` : ''; },
      data: (v) => (l ? v : Object.assign(v, { stage: 'Yeni', created: U.today(), log: [] })) });
  }
  function leadOpen(id) {
    const l = SS.store.find('leads', id); if (!l) return; const ps = { title: `${l.name} görüşmesi`, person: l.name, phone: l.phone || '', leadId: l.id, projectId: l.projectId || '', type: 'Daire gösterimi' };
    ui.sheet({ title: esc(l.name), side: true, noFocus: true, headExtra: `<button class="btn sm ghost" data-action="lead.edit" data-id="${l.id}" data-sheet-close>${I('edit')}Düzenle</button>`,
      body: `<div class="stack"><div class="row wrap">${ST.map((s) => `<button class="btn sm ${s === l.stage ? 'primary' : 'ghost'}" data-action="lead.stage" data-id="${l.id}" data-s="${s}" data-sheet-close>${s}</button>`).join('')}</div>
        <dl class="kv">${[['Telefon', l.phone], ['E-posta', l.email], ['Kaynak', l.source], ['Bütçe', l.budget ? U.money(l.budget) : ''], ['Şantiye', l.projectId ? ui.projectName(l.projectId) : ''], ['Sonraki temas', l.nextDate ? `${U.fmtDate(l.nextDate)} · ${l.nextAction || ''}` : ''], ['Kayıp nedeni', l.lostReason]].filter((x) => x[1]).map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${l.note ? `<p>${esc(l.note)}</p>` : ''}
        <div class="row wrap">${l.phone ? `<a class="btn" href="tel:${esc(l.phone.replace(/[^\d+]/g, ''))}">${I('phone')}Ara</a><button class="btn" data-action="lead.wa" data-id="${l.id}">${I('send')}WhatsApp</button>` : ''}<button class="btn" data-action="appt.new" ${ui.presetAttr(ps)} data-sheet-close>${I('calendar')}Randevu</button><button class="btn" data-action="quote.new" ${ui.presetAttr({ customerName: l.name, phone: l.phone || '', leadId: l.id, projectId: l.projectId || '' })} data-sheet-close>${I('file')}Teklif</button></div>
        <h4>Görüşme geçmişi</h4><ul class="tml">${(l.log || []).slice().reverse().map((g) => `<li><b>${esc(g.type)}</b> ${esc(g.text)}<small>${U.fmtDate(g.date)}</small></li>`).join('')}<li><b>Kayıt açıldı</b><small>${U.fmtDate(l.created)}</small></li></ul></div>`,
      footer: `<button class="btn primary" data-action="lead.log" data-id="${l.id}" data-sheet-close>${I('plus')}Görüşme Notu</button>` });
  }

  /* ---------- servis ---------- */
  const sold = () => SS.D.units.filter((u) => u.customerId && (C.active() === 'all' || u.projectId === C.active()));
  function tktForm(t, preset) {
    ui.rec({ coll: 'tickets', pre: 'sv', name: 'Servis talebi', rec: t, over: t ? { photos: null } : null, label: (r) => `${r.no} ${r.title}`, preset: Object.assign({ priority: 'Orta', category: 'Su / tesisat', due: U.addDays(U.today(), 3), projectId: C.active() !== 'all' ? C.active() : '' }, preset), onDel: (r) => (r.photos || []).forEach((p) => SS.blob.del(p.id)),
      fields: [{ name: 'unitId', label: 'Daire (satılanlar)', type: 'select', options: [['', '— Daire seçilmedi —'], ...sold().map((u) => [u.id, `${u.no} · ${(SS.D.customers.find((c) => c.id === u.customerId) || {}).name || ''}`])] }, { name: 'name', label: 'Müşteri', half: true, required: true }, { name: 'phone', label: 'Telefon', type: 'tel' }, { name: 'title', label: 'Sorun', required: true, placeholder: 'ör. Banyo lavabosu su kaçırıyor' }, { name: 'category', label: 'Tür', type: 'select', options: SS.C.ticketCats }, { name: 'priority', label: 'Öncelik', type: 'select', options: SS.C.priorities }, { name: 'due', label: 'Termin', type: 'date' }, { name: 'firmId', label: 'İlgilenecek firma', type: 'select', options: ui.firmOpts(['Taşeron', 'Tedarikçi']) }, ui.projFld(), t && { name: 'status', label: 'Durum', type: 'select', options: SS.C.ticketStatus }, { name: 'note', label: 'Not / yapılan iş', type: 'textarea', rows: 2 }, { name: 'photos', label: 'Fotoğraf ekle', type: 'image', multiple: true }], extra: t ? ui.pics(t.photos) : '',
      onInput(v, api, f) { if (v.unitId && v.unitId !== api._u) { const u = SS.D.units.find((x) => x.id === v.unitId), c = SS.D.customers.find((x) => x.id === u.customerId) || {}; f.elements.name.value = c.name || ''; f.elements.phone.value = c.phone || ''; f.elements.projectId.value = u.projectId; } api._u = v.unitId; },
      async data(v) { const u = SS.D.units.find((x) => x.id === v.unitId); v.photos = await ui.savePhotos(v.photos, t && t.photos); v.customerId = u ? u.customerId : ''; if (!t) Object.assign(v, { no: C.nextNo('tickets', 'SRV-'), status: 'Açık', created: U.today() }); else v.closed = v.status === 'Çözüldü' ? t.closed || U.today() : ''; return v; } });
  }
  Object.assign(SS.actions, {
    'lead.new': (el) => leadForm(null, ui.preset(el)), 'lead.open': (el) => leadOpen(el.dataset.id), 'lead.edit': (el) => leadForm(SS.store.find('leads', el.dataset.id)), 'lead.stage': (el) => move(el.dataset.id, el.dataset.s),
    'lead.wa': (el) => { const l = SS.store.find('leads', el.dataset.id); ui.share(`Merhaba ${l.name}, ${SS.cfg.company || 'şantiyemiz'} ile görüşmeniz hakkında yazıyorum. Uygun olduğunuz bir zamanda görüşebilir miyiz?`, l.phone); },
    'lead.log': (el) => { const l = SS.store.find('leads', el.dataset.id); ui.form({ title: `${esc(l.name)} · Görüşme notu`, fields: [{ name: 'type', label: 'Tür', type: 'seg', options: ['Telefon', 'Yüz yüze', 'WhatsApp'] }, { name: 'text', label: 'Not', type: 'textarea', rows: 3, required: true }, { name: 'nextDate', label: 'Sonraki temas', type: 'date', value: U.addDays(U.today(), 3) }, { name: 'nextAction', label: 'Yapılacak', value: 'Ara', half: true }], onSubmit(v) { log(l, v.type, v.text); if (l.stage === 'Yeni') setStage(l, 'Görüşüldü'); SS.store.upd('leads', l.id, { nextDate: v.nextDate, nextAction: v.nextAction }); ui.rerender(); ui.toast('Görüşme kaydedildi'); } }); },
    'tkt.new': (el) => tktForm(null, ui.preset(el)), 'tkt.edit': (el) => tktForm(SS.store.find('tickets', el.dataset.id)),
    'tkt.done': (el) => { const t = SS.store.find('tickets', el.dataset.id); SS.store.upd('tickets', t.id, { status: 'Çözüldü', closed: U.today() }); ui.rerender(); ui.toast('Talep çözüldü olarak kapatıldı', 'ok', t.phone ? { action: { label: 'Müşteriye bildir', run: () => ui.share(`Merhaba ${t.name}, "${t.title}" (${t.no}) talebiniz tamamlanmıştır. Sorun devam ederse bize yazabilirsiniz.\n${SS.cfg.company || ''}`, t.phone) }, ms: 7000 } : {}); },
    'tkt.appt': (el) => { const t = SS.store.find('tickets', el.dataset.id); SS.actions['appt.new']({ dataset: { preset: JSON.stringify({ title: `Servis: ${t.title}`, type: 'Servis / arıza', person: t.name, phone: t.phone || '', ticketId: t.id, projectId: t.projectId || '', place: (SS.D.units.find((u) => u.id === t.unitId) || {}).no || '' }) } }); },
  });
  let dg = null;
  document.addEventListener('dragstart', (e) => { const x = e.target.closest?.('[data-leaddrag]'); if (x) { dg = x.dataset.leaddrag; try { e.dataTransfer.setData('text/plain', dg); } catch (z) { /* */ } } });
  document.addEventListener('dragover', (e) => { if (!dg) return; const z = e.target.closest?.('[data-leaddrop]'); document.querySelectorAll('.lk-c.over').forEach((o) => o !== z && o.classList.remove('over')); if (z) { e.preventDefault(); z.classList.add('over'); } });
  document.addEventListener('drop', (e) => { const z = dg && e.target.closest?.('[data-leaddrop]'); if (z) { e.preventDefault(); move(dg, z.dataset.leaddrop); } });
  document.addEventListener('dragend', () => { dg = null; document.querySelectorAll('.lk-c.over').forEach((o) => o.classList.remove('over')); });

  const cols = (a) => a.map((h) => (Array.isArray(h) ? { h: h[0], money: true, num: true } : { h }));
  SS.reports.leads = () => { const l = C.scopeG('leads'), s = C.leadStats(); return { title: 'Aday Müşteri Listesi', project: ui.scopeName(), meta: [['Tarih', U.fmtDate(U.today())]], sections: [{ kpis: [['Açık aday', String(s.open)], ['Kazanılan', String(s.won)], ['Kaybedilen', String(s.lost)], ['Dönüşüm', s.rate == null ? '—' : U.pct(s.rate)]] }, { heading: 'Adaylar', cols: cols(['Ad', 'Telefon', 'Kaynak', 'Aşama', ['Bütçe'], 'Sonraki temas', 'Not']), rows: l.map((x) => [x.name, x.phone || '', x.source, x.stage, x.budget || 0, x.nextDate ? U.fmtDate(x.nextDate) : '', x.note || '']) }] }; };
  SS.reports.tickets = () => ({ title: 'Servis Talepleri', project: ui.scopeName(), meta: [['Tarih', U.fmtDate(U.today())]], sections: [{ heading: 'Talepler', cols: cols(['No', 'Sorun', 'Müşteri', 'Telefon', 'Öncelik', 'Termin', 'Firma', 'Durum']), rows: C.scopeG('tickets').map((t) => [t.no, t.title, t.name, t.phone || '', t.priority, t.due ? U.fmtDate(t.due) : '', t.firmId ? ui.firmName(t.firmId) : '', t.status]) }] });
})();
