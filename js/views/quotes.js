/* Teklif & Keşif — müşteriye verilen teklif (maliyet/kâr takibiyle) ve tedarikçilerden alınan tekliflerin kalem bazında karşılaştırması */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;
  const QT = { Taslak: 'muted', Gönderildi: 'info', Kabul: 'ok', Red: 'bad', 'Süresi doldu': 'warn' }, KDV = [[0, 'KDV yok'], [1, '%1'], [10, '%10'], [20, '%20']];
  const V = () => ui.vs('quotes', { tab: 'quotes', q: '', st: '' }), n = (v) => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : 0; };
  SS.css(`
  .qi{display:flex;flex-direction:column;gap:8px}.qi-r{display:grid;grid-template-columns:minmax(0,3fr) 84px 84px 116px 116px 110px 36px;gap:6px;align-items:center}.qi-r.bid{grid-template-columns:minmax(0,1fr) 100px 100px 36px}.qi-r .input{min-height:42px;padding:8px 10px}.qi-r output{text-align:right;font-weight:700;font-variant-numeric:tabular-nums;font-size:13.5px}.qi-f{display:block;min-width:0}.qi-f .input{width:100%}.qi-f small{display:none;font-size:11.5px;color:var(--muted);margin:0 0 3px 2px}.qi-h{font-size:11.5px;color:var(--muted);font-weight:650;text-transform:uppercase;letter-spacing:.04em}
  .qt{margin-left:auto;min-width:260px;display:grid;grid-template-columns:1fr auto;gap:5px 18px;font-size:14px}.qt b{text-align:right;font-variant-numeric:tabular-nums}.qt .big{font-size:18px;font-weight:750;border-top:1px solid var(--line);padding-top:6px}
  .cmp{width:100%;border-collapse:collapse;font-size:14px;min-width:560px}.cmp th,.cmp td{padding:9px 10px;border-bottom:1px solid var(--line-2);text-align:left}.cmp th{font-size:12.5px;color:var(--muted)}.cmp .num{text-align:right;font-variant-numeric:tabular-nums}
  .cmp td.low{background:var(--ok-soft,color-mix(in srgb,var(--ok) 14%,var(--surface)));font-weight:700}.cmp th.best{color:var(--ok)}
  @media(max-width:699px){.qi-h{display:none}.qi-f small{display:block}.qi-f:first-child small{display:none}.qi-r{align-items:end}.qi-r{grid-template-columns:1fr 1fr 1fr;border:1px solid var(--line);border-radius:14px;padding:10px}.qi-r>:first-child{grid-column:1/-1}.qi-r.bid{grid-template-columns:1fr 1fr auto}.qt{min-width:0;width:100%}}
  `);

  function qBody() {
    const s = V(), l = C.scopeG('quotes').filter((q) => U.match(s.q, q.title, q.no, q.customerName) && (!s.st || C.quoteStatus(q) === s.st)).sort((a, b) => b.date.localeCompare(a.date) || b.no.localeCompare(a.no));
    if (!SS.D.quotes.length) return `<div class="card pad">${ui.empty('file', 'Henüz teklif yok', 'Kalemleri, maliyetinizi ve satış fiyatınızı girin; kârınızı görün, antetli PDF olarak gönderin. Kabul edilince tek dokunuşla sözleşmeye çevirin.', `<button class="btn primary" data-action="quote.new">${I('plus')}Teklif Hazırla</button>`)}</div>`;
    return `<div class="card">${ui.table({ rows: l, cols: [
      { h: 'Teklif', c: (q) => `<b>${esc(q.title)}</b><div class="sub">${esc(q.no)} · ${U.fmtDate(q.date)}</div>` }, { h: 'Müşteri', c: (q) => esc(q.customerName || '—') }, { h: 'Tutar', cls: 'num', c: (q) => U.money(C.quoteCalc(q).total) },
      { h: 'Kâr', cls: 'num', c: (q) => { const c = C.quoteCalc(q); return c.margin == null ? '<span class="muted" title="Maliyeti girilmemiş kalem var">—</span>' : `<span class="${c.profit < 0 ? 'neg' : 'pos'}">${U.pct(c.margin)}</span>`; } }, { h: 'Durum', c: (q) => ui.badge(C.quoteStatus(q), QT[C.quoteStatus(q)]) },
      { h: '', act: true, c: (q) => `${ui.actBtn('quote.pdf', q.id, 'printer', 'PDF')}${ui.actBtn('quote.send', q.id, 'send', 'WhatsApp ile gönder')}${ui.actBtn('quote.more', q.id, 'chevD', 'Diğer işlemler')}${ui.actBtn('quote.edit', q.id, 'edit', 'Düzenle')}` }] })}</div>`;
  }
  function bBody() {
    const s = V(), l = C.scopeG('bids').filter((b) => U.match(s.q, b.title));
    if (!SS.D.bids.length) return `<div class="card pad">${ui.empty('target', 'Teklif karşılaştırması yok', 'İhtiyaç listesini bir kez yazın, tedarikçilerin fiyatlarını yan yana görün. Eksik kalem veren firma “en ucuz” sayılmaz.', `<button class="btn primary" data-action="bid.new">${I('plus')}Karşılaştırma Başlat</button>`)}</div>`;
    return `<div class="mgrid">${l.map((b) => { const c = C.bidCompare(b); return `<button class="card mcard link" data-action="bid.open" data-id="${b.id}"><div class="row between">${ui.badge(b.status || 'Açık', b.status === 'Sipariş verildi' ? 'ok' : 'info')}<span class="sub">${b.needBy ? U.fmtDateShort(b.needBy) : ''}</span></div><h4>${esc(b.title)}</h4><span class="muted">${(b.items || []).length} kalem · ${(b.offers || []).length} teklif</span>${c.best ? `<span>En uygun: <b>${esc(oname(c.best.o))}</b> · ${U.money(c.best.total)}</span>` : '<span class="muted">Tam teklif bekleniyor</span>'}${c.spread ? `<span class="pos">Fark ${U.money(c.spread)}</span>` : ''}</button>`; }).join('')}</div>`;
  }
  const oname = (o) => o.name || ui.firmName(o.firmId);

  SS.views.quotes = {
    title: 'Teklif & Keşif',
    render() {
      const s = V(), qs = SS.can.read('quotes'), bs = SS.can.read('bids'); if (!bs) s.tab = 'quotes'; else if (!qs) s.tab = 'bids';
      const l = C.scopeG('quotes'), sent = l.filter((q) => C.quoteStatus(q) === 'Gönderildi'), acc = l.filter((q) => q.status === 'Kabul'), dec = acc.length + l.filter((q) => ['Red', 'Süresi doldu'].includes(C.quoteStatus(q))).length, b = s.tab === 'bids', save = U.sum(C.scopeG('bids'), (x) => C.bidCompare(x).spread);
      return `<div class="page">${ui.head({ title: 'Teklif & Keşif', sub: 'Verdiğiniz teklifler ve aldığınız fiyatlar', actions: `${b ? '' : SS.exp.menu('quotes')}<button class="btn ${b ? '' : 'primary'}" data-action="quote.new">${I('plus')}Teklif Hazırla</button><button class="btn ${b ? 'primary' : ''}" data-action="bid.new">${I('target')}Fiyat Karşılaştır</button>` })}
        <div class="grid g-4 kpis">${!qs ? '' : ui.kpi({ label: 'Cevap bekleyen', value: U.sum(sent, (q) => C.quoteCalc(q).total), fmt: 'money', icon: 'send', tone: 'info', sub: `${sent.length} teklif` })}${ui.kpi({ label: 'Kabul edilen', value: U.sum(acc, (q) => C.quoteCalc(q).total), icon: 'check', tone: 'ok', sub: `${acc.length} teklif` })}${ui.kpi({ label: 'Kabul oranı', raw: dec ? U.pct((acc.length / dec) * 100) : '—', icon: 'trend', tone: 'brand', sub: 'sonuçlanan tekliflerde' })}${!bs ? '' : ui.kpi({ label: 'Karşılaştırma farkı', value: save, icon: 'target', tone: 'ok', sub: 'en pahalı ile en ucuz arası' })}</div>
        ${ui.tabs('quotes', 'tab', [...(qs ? [['quotes', 'Verdiğimiz teklifler', l.length]] : []), ...(bs ? [['bids', 'Aldığımız teklifler', C.scopeG('bids').length]] : [])], s.tab)}
        ${ui.toolbar({ view: 'quotes', ph: 'Teklif veya müşteri ara…', upd: 'q-b', filters: b ? [] : [{ k: 'st', label: 'Durum', opts: [['', 'Tümü'], ...Object.keys(QT)] }] })}${ui.region('q-b', b ? bBody : qBody)}</div>`;
    },
  };

  /* ---------- kalem düzenleyici (iki formda ortak) ---------- */
  const lib = () => { const m = new Map(); SS.D.quotes.forEach((q) => (q.items || []).forEach((i) => m.set(i.name, { unit: i.unit, cost: i.cost, price: i.price }))); SS.D.materials.forEach((x) => { if (!m.has(x.name)) m.set(x.name, { unit: x.unit, cost: x.price || 0 }); }); return m; };
  function rows(box, items, bid, onCh) {
    const L = lib(), lid = U.id('dl'), blank = () => ({ id: U.id('i'), name: '', unit: 'adet', qty: 1, cost: 0, price: 0 });
    if (!items.length) items.push(blank());
    const draw = () => {
      box.innerHTML = `<datalist id="${lid}">${[...L.keys()].map((k) => `<option value="${esc(k)}">`).join('')}</datalist><div class="qi"><div class="qi-r qi-h ${bid ? 'bid' : ''}"><span>Kalem</span><span>Birim</span><span>Miktar</span>${bid ? '' : '<span>Maliyet</span><span>Birim fiyat</span><span style="text-align:right">Tutar</span>'}<span></span></div>
        ${items.map((i, k) => { const f = (key, ph, v, t = 'number') => `<label class="qi-f"><small>${ph}</small><input class="input" data-i="${k}" data-k="${key}" ${t === 'number' ? 'type="number" inputmode="decimal" min="0" step="any"' : 'type="text"'} ${key === 'name' ? `list="${lid}"` : ''} placeholder="${ph}" aria-label="${ph}" value="${esc(v || '')}"></label>`; return `<div class="qi-r ${bid ? 'bid' : ''}">${f('name', 'Kalem / iş tanımı', i.name, 'text')}<label class="qi-f"><small>Birim</small><select class="input" data-i="${k}" data-k="unit" aria-label="Birim">${ui.opts(U.uniq([...SS.C.units, 'saat', 'gün', 'takım', 'götürü', i.unit].filter(Boolean)), i.unit)}</select></label>${f('qty', 'Miktar', i.qty)}${bid ? '' : f('cost', 'Maliyet', i.cost) + f('price', 'Fiyat', i.price) + `<output data-o="${k}">${U.money(i.qty * i.price)}</output>`}<button type="button" class="icon-btn" data-rm="${k}" aria-label="Kalemi sil">${I('x')}</button></div>`; }).join('')}</div><button type="button" class="btn sm soft" data-addrow style="margin-top:10px">${I('plus')}Kalem ekle</button>`;
    };
    draw(); onCh();
    box.addEventListener('input', (e) => { const t = e.target.closest('[data-k]'); if (!t) return; const i = items[+t.dataset.i], k = t.dataset.k; i[k] = ['name', 'unit'].includes(k) ? t.value : n(t.value);
      if (k === 'name' && L.has(t.value)) { const x = L.get(t.value); if (x.unit) i.unit = x.unit; if (!i.cost && x.cost) i.cost = x.cost; if (!i.price && x.price) i.price = x.price; draw(); box.querySelector(`[data-i="${t.dataset.i}"][data-k="qty"]`).focus(); }
      const o = box.querySelector(`[data-o="${t.dataset.i}"]`); if (o) o.textContent = U.money(i.qty * i.price); onCh(); });
    box.addEventListener('click', (e) => { const r = e.target.closest('[data-rm]'); if (r) { items.splice(+r.dataset.rm, 1); if (!items.length) items.push(blank()); draw(); onCh(); } else if (e.target.closest('[data-addrow]')) { items.push(blank()); draw(); box.querySelector(`[data-i="${items.length - 1}"]`).focus(); } });
    return draw;
  }
  const clean = (a) => a.filter((i) => i.name.trim() && i.qty > 0);

  function qForm(q, preset) {
    const items = JSON.parse(JSON.stringify((q || preset || {}).items || [])); let upd = () => {}, redraw;
    ui.rec({ coll: 'quotes', pre: 'q', name: 'Teklif', rec: q, preset: Object.assign({ date: U.today(), validUntil: U.addDays(U.today(), 15), kdv: 20, discount: 0, projectId: C.active() !== 'all' ? C.active() : '', terms: 'Ödeme: %40 sipariş, %60 iş bitiminde.\nTeklif, geçerlilik tarihine kadar bağlayıcıdır.' }, preset),
      fields: [{ name: 'title', label: 'Teklif konusu', required: true, placeholder: 'ör. 120 m² daire komple tadilat' }, { name: 'customerName', label: 'Müşteri', type: 'list', required: true, half: true, options: U.uniq([...SS.D.customers, ...SS.D.leads, ...SS.D.firms.filter((f) => f.type === 'Müşteri')].map((x) => x.name)) }, { name: 'phone', label: 'Telefon', type: 'tel' }, { name: 'date', label: 'Tarih', type: 'date', required: true }, { name: 'validUntil', label: 'Geçerlilik', type: 'date' }, ui.projFld(), q && { name: 'status', label: 'Durum', type: 'select', options: ['Taslak', 'Gönderildi', 'Kabul', 'Red'] },
        { type: 'html', name: '_i', html: '<div class="row between wrap" style="margin-bottom:8px"><b>Kalemler</b><span class="row"><input class="input" data-mk type="number" min="0" max="500" placeholder="Kâr %" aria-label="Kâr yüzdesi" style="width:92px;min-height:38px"><button type="button" class="btn sm" data-mkb>Maliyete uygula</button></span></div><div data-items></div>' },
        { name: 'discount', label: 'İskonto (%)', type: 'number', min: 0, max: 100 }, { name: 'kdv', label: 'KDV', type: 'select', options: KDV }, { type: 'html', name: '_t', html: '<div class="qt" data-tot></div>' }, { name: 'terms', label: 'Koşullar (PDF’te görünür)', type: 'textarea', rows: 3 }],
      onInput: () => upd(),
      mount(el, api, f) {
        upd = () => { const c = C.quoteCalc({ items, discount: n(f.elements.discount.value), kdv: n(f.elements.kdv.value) }); f.querySelector('[data-tot]').innerHTML = `<span>Ara toplam</span><b>${U.money2(c.sub)}</b>${c.disc ? `<span>İskonto</span><b>−${U.money2(c.disc)}</b>` : ''}<span>KDV</span><b>${U.money2(c.kdv)}</b><span class="big">Genel toplam</span><b class="big">${U.money2(c.total)}</b><span class="muted">Kârınız (müşteri görmez)</span><b class="${(c.profit || 0) < 0 ? 'neg' : 'pos'}">${c.profit == null ? 'maliyet eksik' : `${U.money(c.profit)} · ${U.pct(c.margin)}`}</b>`; };
        redraw = rows(f.querySelector('[data-items]'), items, false, () => upd());
        f.querySelector('[data-mkb]').addEventListener('click', () => { const m = parseFloat(f.querySelector('[data-mk]').value); if (!(m >= 0)) return ui.toast('Önce kâr yüzdesi yazın', 'info'); items.forEach((i) => { if (i.cost > 0) i.price = U.round2(i.cost * (1 + m / 100)); }); redraw(); upd(); });
      },
      validate: () => (clean(items).length ? '' : 'En az bir kalem girin'),
      data: (v) => { const d = Object.assign(v, { kdv: +v.kdv, discount: v.discount || 0, items: clean(items) }); if (!q) { Object.assign(d, { no: C.nextNo('quotes', `TKF-${U.today().slice(0, 4)}-`), status: 'Taslak' }); ['leadId', 'customerId'].forEach((k) => { if (preset && preset[k]) d[k] = preset[k]; }); } return d; },
      after(x, isNew) { const l = isNew && x.leadId && SS.store.find('leads', x.leadId); if (l) { (l.log = l.log || []).push({ id: U.id('g'), date: U.today(), type: 'Teklif', text: `${x.no} · ${U.money(C.quoteCalc(x).total)}` }); if (C.leadOpen(l)) { l.stage = 'Teklif'; l.maxStage = Math.max(l.maxStage || 0, 3); } SS.store.save(); } } });
  }
  const T = (h) => ({ h }), N = (h) => ({ h, num: true }), M = (h) => ({ h, num: true, money: true });
  const qDef = (q) => { const c = C.quoteCalc(q); return { title: 'Fiyat Teklifi', project: q.title, meta: [['Teklif no', q.no], ['Müşteri', q.customerName], ['Tarih', U.fmtDate(q.date)], ['Geçerlilik', q.validUntil ? U.fmtDate(q.validUntil) : '—']],
    sections: [{ heading: 'Kalemler', cols: [T('#'), T('Açıklama'), T('Birim'), N('Miktar'), M('Birim fiyat'), M('Tutar')], rows: q.items.map((i, k) => [k + 1, i.name, i.unit, i.qty, i.price, U.round2(i.qty * i.price)]) },
      { heading: 'Toplam', cols: [T(''), M('Tutar')], rows: [['Ara toplam', c.sub], ...(c.disc ? [[`İskonto (%${q.discount})`, -c.disc]] : []), [`KDV (%${q.kdv})`, c.kdv]], totals: ['Genel toplam', c.total] }, ...(q.terms ? [{ heading: 'Koşullar', note: q.terms }] : []), { signs: [{ label: 'Teklifi veren', name: SS.cfg.company || SS.cfg.user || '' }, { label: 'Onaylayan', name: q.customerName }] }] }; };
  const qText = (q) => { const c = C.quoteCalc(q); return `Merhaba ${q.customerName},\n\n"${q.title}" için teklifimiz (${q.no}):\n${q.items.map((i) => `• ${i.name}: ${U.num(i.qty, i.qty % 1 ? 2 : 0)} ${i.unit} × ${U.money(i.price)}`).join('\n')}\n\nGenel toplam: ${U.money(c.total)}${q.kdv ? ` (%${q.kdv} KDV dahil)` : ''}${q.validUntil ? `\nGeçerlilik: ${U.fmtDate(q.validUntil)}` : ''}\n\n${[SS.cfg.user, SS.cfg.company].filter(Boolean).join(' · ')}`; };
  const Q = (el) => SS.store.find('quotes', el.dataset.id);
  Object.assign(SS.actions, {
    'quote.new': (el) => qForm(null, ui.preset(el)), 'quote.edit': (el) => qForm(Q(el)), 'quote.pdf': (el) => SS.exp.save(qDef(Q(el)), 'pdf'),
    'quote.send': (el) => { const q = Q(el); ui.share(qText(q), q.phone); if (q.status === 'Taslak') { SS.store.upd('quotes', q.id, { status: 'Gönderildi' }); ui.rerender(); } },
    'quote.more': (el) => { const q = Q(el), b = (a, i, t) => `<button class="btn" data-action="${a}" data-id="${q.id}" data-sheet-close>${I(i)}${t}</button>`; ui.sheet({ title: esc(q.no), cls: 'small', noFocus: true, body: `<div class="stack">${b('quote.ok', 'check', 'Kabul edildi')}${b('quote.no', 'x', 'Reddedildi')}${b('quote.copy', 'copy', 'Kopyasını oluştur (revizyon)')}${q.contractId ? '<p class="sub">Bu teklif sözleşmeye çevrildi.</p>' : b('quote.contract', 'file', 'Sözleşmeye çevir')}${b('quote.xlsx', 'sheet', 'Excel olarak indir')}</div>` }); },
    'quote.ok': (el) => { SS.store.upd('quotes', el.dataset.id, { status: 'Kabul' }); ui.rerender(); ui.toast('Teklif kabul edildi', 'ok', !SS.can.action('quote.contract') ? {} : { action: { label: 'Sözleşmeye çevir', run: () => SS.actions['quote.contract'](el) }, ms: 7000 }); },
    'quote.no': (el) => { SS.store.upd('quotes', el.dataset.id, { status: 'Red' }); ui.rerender(); ui.toast('Teklif reddedildi olarak işaretlendi', 'info'); },
    'quote.xlsx': (el) => SS.exp.save(qDef(Q(el)), 'xlsx'),
    'quote.copy': (el) => { const q = Q(el); qForm(null, { title: q.title + ' (Rev.)', customerName: q.customerName, phone: q.phone, projectId: q.projectId, leadId: q.leadId, kdv: q.kdv, discount: q.discount, terms: q.terms, items: q.items }); },
    'quote.contract': (el) => {
      const q = Q(el), c = C.quoteCalc(q); if (q.contractId && SS.store.find('contracts', q.contractId)) return ui.toast('Bu teklif zaten sözleşmeye çevrilmiş', 'info');
      if (!SS.D.projects.length) return ui.toast('Önce bir şantiye ekleyin', 'info');
      ui.form({ title: 'Sözleşmeye çevir', submit: 'Sözleşme Oluştur', values: { projectId: q.projectId || ui.pid(), base: 'net', start: U.today(), end: U.addMonths(U.today(), 3), retention: 0 }, fields: [ui.projFld(false), { name: 'base', label: 'Sözleşme tutarı', type: 'seg', options: [['net', `KDV hariç ${U.money(c.net)}`], ['total', `KDV dahil ${U.money(c.total)}`]] }, { name: 'start', label: 'Başlangıç', type: 'date', required: true }, { name: 'end', label: 'Bitiş', type: 'date', required: true }, { name: 'retention', label: 'Teminat (%)', type: 'number', min: 0, max: 100, full: true }], validate: (v) => (v.end < v.start ? 'Bitiş başlangıçtan önce olamaz' : ''),
        onSubmit(v) { const f = SS.D.firms.find((x) => U.norm(x.name) === U.norm(q.customerName)) || SS.store.add('firms', { name: q.customerName, type: 'Müşteri', phone: q.phone || '', contact: '', taxNo: '' }, 'f'); const ct = SS.store.add('contracts', { title: q.title, projectId: v.projectId, firmId: f.id, kind: 'Müşteri', dir: 'gelir', amount: c[v.base], retention: v.retention || 0, start: v.start, end: v.end, cat: SS.C.cats[6], status: 'Aktif', terms: `${q.no} numaralı teklif.\n${q.terms || ''}`, docs: [], progress: 0, advance: 0 }, 'c'); SS.store.upd('quotes', q.id, { status: 'Kabul', contractId: ct.id }); ui.go('contracts'); ui.toast('Sözleşme oluşturuldu'); } });
    },
  });
  SS.reports.quotes = () => ({ title: 'Teklif Listesi', project: ui.scopeName(), meta: [['Tarih', U.fmtDate(U.today())]], sections: [{ heading: 'Teklifler', cols: [T('No'), T('Konu'), T('Müşteri'), T('Tarih'), T('Durum'), M('Toplam')], rows: C.scopeG('quotes').map((q) => [q.no, q.title, q.customerName, U.fmtDate(q.date), C.quoteStatus(q), C.quoteCalc(q).total]) }] });

  /* ---------- alınan teklifler ---------- */
  function bForm(b, preset) {
    const items = JSON.parse(JSON.stringify((b || preset || {}).items || []));
    ui.rec({ coll: 'bids', pre: 'bd', name: 'Karşılaştırma', rec: b, preset: Object.assign({ projectId: ui.pid(), needBy: U.addDays(U.today(), 10), kdv: 20 }, preset), fields: [{ name: 'title', label: 'Başlık', required: true, placeholder: 'ör. 2. kat demir ve beton alımı' }, ui.projFld(false), { name: 'needBy', label: 'İhtiyaç tarihi', type: 'date' }, { name: 'kdv', label: 'KDV oranı', type: 'select', options: KDV }, { type: 'html', name: '_i', html: '<div data-items></div>' }],
      mount: (el, api, f) => { rows(f.querySelector('[data-items]'), items, true, () => {}); }, validate: () => (clean(items).length ? '' : 'En az bir kalem girin'),
      data: (v) => Object.assign(v, { kdv: +v.kdv, items: clean(items).map((i) => ({ id: i.id, name: i.name, unit: i.unit, qty: i.qty })) }, b ? {} : { status: 'Açık', offers: [] }), after: (x, isNew) => { if (isNew) setTimeout(() => bOpen(x.id), 60); } });
  }
  function bOpen(id) {
    const b = SS.store.find('bids', id); if (!b) return; const c = C.bidCompare(b);
    ui.sheet({ title: esc(b.title), wide: true, noFocus: true, headExtra: `<button class="btn sm ghost" data-action="bid.edit" data-id="${id}" data-sheet-close>${I('edit')}Düzenle</button>`,
      body: `<div class="stack">${c.offers.length ? `<div class="tbl-wrap"><table class="cmp"><thead><tr><th>Kalem</th><th class="num">Miktar</th>${c.offers.map((x) => `<th class="num ${c.best === x ? 'best' : ''}">${esc(oname(x.o))}${c.best === x ? ' ★' : ''}</th>`).join('')}</tr></thead><tbody>${b.items.map((i) => `<tr><td>${esc(i.name)}</td><td class="num">${U.num(i.qty, i.qty % 1 ? 2 : 0)} ${esc(i.unit)}</td>${c.offers.map((x) => { const u = x.unit(i.id); return `<td class="num ${u != null && u === c.low[i.id] && c.offers.length > 1 ? 'low' : ''}">${u == null ? '<span class="neg">yok</span>' : U.money2(u)}</td>`; }).join('')}</tr>`).join('')}
        <tr><td>Nakliye</td><td></td>${c.offers.map((x) => `<td class="num">${x.o.freight ? U.money(x.o.freight) : '—'}</td>`).join('')}</tr><tr><td><b>Toplam (KDV hariç)</b></td><td></td>${c.offers.map((x) => `<td class="num"><b>${U.money(x.total)}</b>${x.miss ? `<div class="sub neg">${x.miss} kalem eksik</div>` : ''}</td>`).join('')}</tr><tr><td>Vade / teslim</td><td></td>${c.offers.map((x) => `<td class="num sub">${esc([x.o.payTerm, x.o.delivery].filter(Boolean).join(' · ') || '—')}</td>`).join('')}</tr>
        <tr><td></td><td></td>${c.offers.map((x) => `<td class="num"><button class="btn sm ghost" data-action="bid.offer" data-id="${id}" data-o="${x.o.id}" data-sheet-close aria-label="Teklifi düzenle">${I('edit')}</button><button class="btn sm soft" data-action="bid.win" data-id="${id}" data-o="${x.o.id}" data-sheet-close>Seç</button></td>`).join('')}</tr></tbody></table></div>
        ${c.mix != null && c.best && c.mix < c.best.total && c.offers.length > 1 ? `<p class="sub">Her kalemi en ucuz firmadan alırsanız nakliye hariç ${U.money(c.mix)} tutar.</p>` : ''}` : ui.empty('target', 'Henüz fiyat girilmedi', 'Firmalara listeyi gönderin, gelen fiyatları girin.')}</div>`,
      footer: `<button class="btn left" data-action="bid.ask" data-id="${id}">${I('send')}Fiyat iste</button><button class="btn primary" data-action="bid.offer" data-id="${id}" data-sheet-close>${I('plus')}Firma Fiyatı Gir</button>` });
  }
  Object.assign(SS.actions, {
    'bid.new': (el) => bForm(null, ui.preset(el)), 'bid.edit': (el) => bForm(SS.store.find('bids', el.dataset.id)), 'bid.open': (el) => bOpen(el.dataset.id),
    'bid.ask': (el) => { const b = SS.store.find('bids', el.dataset.id); ui.share(`Merhaba, aşağıdaki malzemeler için birim fiyat, nakliye, teslim süresi ve vade bilgisi rica ederiz:\n\n${b.items.map((i, k) => `${k + 1}. ${i.name} – ${U.num(i.qty, i.qty % 1 ? 2 : 0)} ${i.unit}`).join('\n')}\n\nTeslim yeri: ${(C.proj(b.projectId) || {}).location || ui.projectName(b.projectId)}${b.needBy ? `\nİhtiyaç tarihi: ${U.fmtDate(b.needBy)}` : ''}\n${SS.cfg.company || ''}`); },
    'bid.offer': (el) => {
      const b = SS.store.find('bids', el.dataset.id), o = (b.offers || []).find((x) => x.id === el.dataset.o), back = () => setTimeout(() => bOpen(b.id), 60);
      ui.form({ title: o ? 'Teklifi düzenle' : 'Firma fiyatı gir', wide: true, values: o ? Object.assign({}, o, { kdvIncl: !!o.kdvIncl }, Object.fromEntries(b.items.map((i) => ['p_' + i.id, (o.prices || {})[i.id]]))) : {}, fields: [{ name: 'firmId', label: 'Kayıtlı firma', type: 'select', options: ui.firmOpts(['Tedarikçi', 'Taşeron']) }, { name: 'name', label: 'veya firma adı', half: true }, ...b.items.map((i) => ({ name: 'p_' + i.id, label: `${esc(i.name)} — birim fiyat (₺/${esc(i.unit)})`, type: 'money', min: 0 })), { name: 'freight', label: 'Nakliye (₺)', type: 'money', min: 0 }, { name: 'payTerm', label: 'Vade', half: true, placeholder: 'ör. 60 gün' }, { name: 'delivery', label: 'Teslim süresi', half: true, placeholder: 'ör. 3 gün' }, { name: 'kdvIncl', label: '', type: 'check', text: 'Yazılan birim fiyatlara KDV dahil' }],
        validate: (v) => (!v.firmId && !v.name ? 'Firma seçin veya adını yazın' : ''), danger: o ? { label: 'Sil', onClick: (api) => { SS.store.upd('bids', b.id, { offers: b.offers.filter((x) => x.id !== o.id) }); api.close(); ui.rerender(); back(); } } : null,
        onSubmit(v) { const d = { id: o ? o.id : U.id('of'), firmId: v.firmId, name: v.firmId ? '' : v.name, freight: v.freight || 0, payTerm: v.payTerm, delivery: v.delivery, kdvIncl: v.kdvIncl, prices: Object.fromEntries(b.items.map((i) => [i.id, v['p_' + i.id] || 0])) }; SS.store.upd('bids', b.id, { offers: o ? b.offers.map((x) => (x.id === o.id ? d : x)) : (b.offers || []).concat(d) }); ui.rerender(); ui.toast('Fiyat kaydedildi'); back(); } });
    },
    'bid.win': async (el) => {
      const b = SS.store.find('bids', el.dataset.id), x = C.bidCompare(b).offers.find((y) => y.o.id === el.dataset.o), ok = b.items.filter((i) => x.unit(i.id) != null);
      if (!(await ui.confirm({ title: 'Sipariş talebi oluşturulsun mu?', text: `<b>${esc(oname(x.o))}</b> için ${ok.length} kalem Satın Alma sayfasına eklenir.${b.status === 'Sipariş verildi' ? '<br>Bu karşılaştırmadan daha önce sipariş oluşturulmuş.' : ''}`, ok: 'Oluştur', danger: false }))) return;
      let fid = x.o.firmId; if (!fid) { const f = SS.D.firms.find((y) => U.norm(y.name) === U.norm(x.o.name)) || SS.store.add('firms', { name: x.o.name, type: 'Tedarikçi', phone: '', contact: '', taxNo: '' }, 'f'); fid = f.id; }
      ok.forEach((i) => { const m = SS.D.materials.find((y) => y.projectId === b.projectId && U.norm(y.name) === U.norm(i.name)); SS.store.add('orders', { projectId: b.projectId, no: C.nextOrderNo(), item: i.name, materialId: m ? m.id : '', qty: i.qty, unit: i.unit, firmId: fid, price: x.unit(i.id), needBy: b.needBy || '', status: 'Talep', priority: 'Orta', requestedBy: SS.cfg.user, date: U.today(), note: `Teklif karşılaştırması: ${b.title}` }, 'o'); });
      SS.store.upd('bids', b.id, { status: 'Sipariş verildi', winner: x.o.id }); ui.go('orders'); ui.toast(`${ok.length} sipariş talebi oluşturuldu`);
    },
  });
})();
