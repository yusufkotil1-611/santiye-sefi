/* Hakediş Takibi — fiziki ilerlemeye göre otomatik hakediş hesaplama motoru */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;

  SS.css(`
  .hl{display:flex;flex-direction:column;gap:8px}.hl-r{display:grid;grid-template-columns:minmax(0,3fr) 84px 92px 104px 92px 92px 108px 36px;gap:6px;align-items:center}
  .hl-r .input{min-height:42px;padding:8px 10px;width:100%}.hl-r output{text-align:right;font-weight:700;font-variant-numeric:tabular-nums;font-size:13.5px}.hl-r label{display:block;min-width:0}.hl-r label small{display:none;font-size:11.5px;color:var(--muted);margin:0 0 3px 2px}
  .hl-h{font-size:11.5px;color:var(--muted);font-weight:650;text-transform:uppercase;letter-spacing:.04em}.hl-over .input[data-k="cur"]{border-color:var(--warn)}
  .hx{display:flex;flex-direction:column;gap:6px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface-2)}
  .wh-r{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:12px 18px;border-top:1px solid var(--line-2)}.wh-r>div{flex:1;min-width:190px}
  @media(max-width:899px){.hl-h{display:none}.hl-r{grid-template-columns:repeat(6,minmax(0,1fr));padding:10px;border:1px solid var(--line);border-radius:12px}.hl-r label{grid-column:span 2}.hl-r label:first-child{grid-column:1/-1}.hl-r label small{display:block}.hl-r output{grid-column:span 3;text-align:left}.hl-r .icon-btn{grid-column:span 1;justify-self:end}}
  `);

  const contractOf = (h) => SS.D.contracts.find((c) => c.id === h.contractId) || {};
  const stTone = { Taslak: 'muted', Onaylandı: 'info', Ödendi: 'ok' };
  function status(h) { const c = contractOf(h), left = h.total - (h.paidAmount || 0); if (h.status === 'Ödendi') return ['Ödendi', 'ok']; if (h.status === 'Onaylandı' && h.paidAmount > 0) return [c.dir === 'gelir' ? 'Kısmi tahsil' : 'Kısmi ödendi', 'warn']; return [h.status, stTone[h.status]]; }

  function rows() {
    const st = ui.vs('hakedis', { q: '', dir: '', status: '', from: '', to: '' });
    return C.scope('hakedis').filter((h) => { const c = contractOf(h); return (!st.dir || c.dir === st.dir) && (!st.status || h.status === st.status) && C.inRange(h.date, st.from, st.to) && U.match(st.q, c.title, ui.firmName(c.firmId), 'no' + h.no, ui.projectName(h.projectId)); })
      .sort((a, b) => b.date.localeCompare(a.date) || b.no - a.no);
  }

  function body() {
    const list = rows(), all = C.active() === 'all';
    const apr = list.filter((h) => h.status !== 'Taslak');
    const gider = apr.filter((h) => contractOf(h).dir !== 'gelir'), gelir = apr.filter((h) => contractOf(h).dir === 'gelir');
    const cols = [
      { h: 'No', c: (h) => `<b>#${h.no}</b>` },
      { h: 'Sözleşme / Firma', c: (h) => { const c = contractOf(h); return `<div style="min-width:210px"><div class="t-main">${esc(c.title || '—')}</div><div class="t-sub">${esc(ui.firmName(c.firmId))}${all ? ' · ' + esc(ui.projectName(h.projectId)) : ''} · ${U.fmtDate(h.date)}</div></div>`; } },
      { h: 'Yön', c: (h) => (contractOf(h).dir === 'gelir' ? ui.badge('Tahsilat', 'ok', 'arrowDown') : ui.badge('Ödeme', 'warn', 'arrowUp')) },
      { h: 'Kümülatif', c: (h) => `<div style="min-width:96px"><b>%${U.num(h.cumPct, 1)}</b>${ui.bar(h.cumPct, 'brand', 'sm')}</div>` },
      { h: 'Brüt', cls: 'num', c: (h) => U.money(h.gross) },
      { h: 'Kesinti', cls: 'num', c: (h) => `<span class="neg">−${U.money(h.retention + h.stamp + h.advance + h.other + (h.tevk || 0) + (h.stopaj || 0))}</span>${h.tevk || h.stopaj ? `<div class="t-sub">${[h.tevk && 'tevkifat', h.stopaj && 'stopaj'].filter(Boolean).join(' + ')} dahil</div>` : ''}` },
      { h: 'KDV', cls: 'num', c: (h) => U.money(h.kdv) },
      { h: 'Net tutar', cls: 'num', c: (h) => `<b>${U.money(h.total)}</b>${h.paidAmount ? `<div class="t-sub">${contractOf(h).dir === 'gelir' ? 'tahsil' : 'ödenen'}: ${U.money(h.paidAmount)}</div>` : ''}` },
      { h: 'Durum', c: (h) => ui.badge(...status(h)) },
      { h: '', act: true, c: (h) => { const c = contractOf(h), left = h.total - (h.paidAmount || 0); return `${h.status === 'Taslak' ? `<button class="btn sm primary" data-action="hk.approve" data-id="${h.id}">${I('check')}Onayla</button>` : left > 0.5 ? `<button class="btn sm ok" data-action="hk.pay" data-id="${h.id}">${I('wallet')}${c.dir === 'gelir' ? 'Tahsil et' : 'Öde'}</button>` : ''}<button class="btn sm ghost" data-action="hk.print" data-id="${h.id}" aria-label="Hakediş raporu">${I('printer')}</button><button class="btn sm ghost" data-action="hk.edit" data-id="${h.id}" aria-label="Düzenle">${I('edit')}</button>`; } },
    ];
    return `<div class="grid g-4 kpis">
      ${ui.kpi({ label: 'Onaylanan hakediş', value: U.sum(apr, (h) => h.total), fmt: 'compact', icon: 'clipboard', tone: 'brand', sub: `${apr.length} onaylı kayıt` })}
      ${ui.kpi({ label: 'Ödenen / tahsil edilen', value: U.sum(apr, (h) => h.paidAmount || 0), fmt: 'compact', icon: 'check', tone: 'ok' })}
      ${ui.kpi({ label: 'Kalan borç (taşeron)', value: U.sum(gider, (h) => h.total - (h.paidAmount || 0)), fmt: 'compact', icon: 'arrowUp', tone: 'warn', sub: 'ödenecek hakediş' })}
      ${ui.kpi({ label: 'Kalan alacak (işveren)', value: U.sum(gelir, (h) => h.total - (h.paidAmount || 0)), fmt: 'compact', icon: 'arrowDown', tone: 'info', sub: 'tahsil edilecek hakediş' })}</div>
      ${withheldCard()}<div class="card">${ui.table({ cols, rows: list, empty: 'Hakediş kaydı bulunamadı' })}</div>`;
  }
  /* Taşerondan kesilen KDV tevkifatı ve stopaj bizim borcumuzdur; unutulmasın diye ay ay gösterilir */
  function withheldCard() {
    const l = C.withheld().filter((x) => x.left > 0.5); if (!l.length) return '';
    return `<div class="card"><div class="card-h"><h3>Devlete yatırılacak kesintiler</h3><b>${U.money(U.sum(l, (x) => x.left))}</b></div>${l.map((x) => `<div class="wh-r"><div><b>${U.monthLabel(x.month)}</b><div class="sub">${C.active() === 'all' ? esc(ui.projectName(x.projectId)) + ' · ' : ''}${[x.tevk && `KDV tevkifatı ${U.money(x.tevk)}`, x.stopaj && `stopaj ${U.money(x.stopaj)}`].filter(Boolean).join(' · ')}</div></div><b>${U.money(x.left)}</b><button class="btn sm" data-action="hk.tax" data-pid="${esc(x.projectId)}" data-m="${x.month}">${I('wallet')}Gidere işle</button></div>`).join('')}<p class="sub" style="padding:0 18px 14px">Taşerondan kestiniz, devlete siz yatıracaksınız. Beyan ve son ödeme gününü mali müşavirinize sorun.</p></div>`;
  }

  SS.views.hakedis = {
    title: 'Hakediş Takibi',
    render() {
      return `<div class="page">${ui.head({ title: 'Hakediş Takibi', sub: 'Fiziki ilerlemeye göre hakediş hesabı, kesintiler ve ödeme / tahsilat durumu', actions: `${SS.exp.menu('hakedis')}<button class="btn primary" data-action="hk.new">${I('plus')}Yeni Hakediş</button>` })}
      ${ui.toolbar({ view: 'hakedis', ph: 'Sözleşme, firma veya hakediş no ara…', upd: 'hakedis-body', filters: [{ k: 'dir', label: 'Yön', opts: [['', 'Tümü'], ['gider', 'Ödeme (taşeron/tedarikçi)'], ['gelir', 'Tahsilat (işveren)']] }, { k: 'status', label: 'Durum', opts: [['', 'Tümü'], 'Taslak', 'Onaylandı', 'Ödendi'] }, { k: 'from', label: 'Başlangıç', type: 'date' }, { k: 'to', label: 'Bitiş', type: 'date' }] })}
      ${ui.region('hakedis-body', body)}</div>`;
    },
  };

  /* ---------------- hesaplayıcı formu ---------------- */
  function syncContract(cid) {
    const c = SS.store.find('contracts', cid); if (!c) return;
    const ap = SS.D.hakedis.filter((h) => h.contractId === cid && h.status !== 'Taslak'); c.progress = ap.length ? Math.max(...ap.map((h) => h.cumPct)) : 0; SS.store.save();
  }
  function hkForm(h, presetContract) {
    const cons = C.scope('contracts').filter((c) => c.status !== 'Feshedildi');
    if (!cons.length) { ui.toast('Önce bir sözleşme ekleyin', 'bad'); ui.go('contracts'); return; }
    const first = (h && contractOf(h)) || cons.find((c) => c.id === presetContract) || cons[0];
    const prevOf = (cid) => { const l = SS.D.hakedis.filter((x) => x.contractId === cid && (!h || x.id !== h.id)); return l.length ? Math.max(...l.map((x) => x.cumPct)) : 0; };
    const nextNo = (cid) => { const l = SS.D.hakedis.filter((x) => x.contractId === cid); return l.length ? Math.max(...l.map((x) => x.no)) + 1 : 1; };
    const lastOf = (cid) => SS.D.hakedis.filter((x) => x.contractId === cid && (!h || x.id !== h.id)).sort((a, b) => b.no - a.no)[0];
    const tax = (c) => { const l = lastOf(c.id) || c; return { tevkifat: String(l.tevkifat || 0), stopajPct: l.stopajPct || 0 }; };
    const blank = () => ({ id: U.id('hl'), name: '', unit: 'm²', price: 0, plan: 0, prev: 0, cur: 0 });
    let lines = h && h.lines ? h.lines.map((l) => Object.assign({}, l)) : C.nextLines(first.id), picked = new Set((h && h.extraIds) || []), redraw = () => {};
    const sugg = (c) => (c.dir === 'gelir' ? C.progress(C.proj(c.projectId) || {}) : c.progress || 0);
    const values = h ? Object.assign({}, h) : { contractId: first.id, no: nextNo(first.id), date: U.today(), cumPct: Math.min(100, Math.max(prevOf(first.id), Math.round(sugg(first)))), retentionPct: first.retention, kdvPct: 20, stampOn: first.dir === 'gider', advance: 0, other: 0, status: 'Taslak', mode: lines.length ? 'lines' : 'pct', ...tax(first) };
    if (h) Object.assign(values, { mode: h.lines && h.lines.length ? 'lines' : 'pct', tevkifat: String(h.tevkifat || 0), stopajPct: h.stopajPct || 0 });
    const xs = (cid) => C.extrasFor(cid, h && h.id), extraAmt = (cid) => U.sum(xs(cid).filter((x) => picked.has(x.id)), (x) => x.amount);
    const used = () => lines.filter((l) => l.name.trim() && (l.cur > 0 || l.prev > 0 || l.plan > 0 || l.price > 0));
    const prevFor = (v) => (h && v.contractId === h.contractId ? h.prevPct : prevOf(v.contractId));
    const opts = (c, v, prev) => ({ cumPct: v.cumPct || 0, prevPct: prev, lines: v.mode === 'lines' ? used() : null, extraAmt: extraAmt(v.contractId), retentionPct: v.retentionPct || 0, advance: v.advance || 0, stampOn: v.stampOn, other: v.other || 0, kdvPct: +v.kdvPct, tevkifat: +v.tevkifat || 0, stopajPct: +v.stopajPct || 0 });
    let lastC = values.contractId;
    const live = (v, a) => {
      const c = SS.store.find('contracts', v.contractId); if (!c) return;
      const form = a.el.querySelector('form'); const prev = prevFor(v), L = v.mode === 'lines';
      form.querySelectorAll('[data-pct]').forEach((x) => { x.closest('.fld').style.display = L ? 'none' : ''; }); form.elements.cumPct.closest('.fld').style.display = L ? 'none' : ''; form.querySelector('[data-lines]').closest('.fld').style.display = L ? '' : 'none';
      if (v.contractId !== lastC) { lastC = v.contractId; lines = h && h.lines && v.contractId === h.contractId ? h.lines.map((l) => Object.assign({}, l)) : C.nextLines(v.contractId); picked = new Set(); const t = tax(c); form.elements.tevkifat.value = t.tevkifat; form.elements.stopajPct.value = t.stopajPct; redraw(); form.elements.no.value = nextNo(v.contractId); form.elements.retentionPct.value = c.retention; form.elements.stampOn.checked = c.dir === 'gider'; form.elements.cumPct.value = Math.max(prev, Math.round(sugg(c))); form.elements.cumPct.dispatchEvent(new Event('input', { bubbles: true })); return; }
      const calc = C.hakedisCalc(c, opts(c, v, prev)), cum = L ? C.linesCum(c, prev, used()) : v.cumPct || 0, over = L && c.amount > 0 && (prev / 100) * c.amount + C.linesTotal(used()) > c.amount * 1.0001;
      const box = a.el.querySelector('[data-live]'); if (!box) return;
      const R = (l, val, neg, cls = '') => `<div class="live-row ${cls}"><span>${l}</span><span class="${neg ? 'neg' : ''}">${neg ? '−' : ''}${U.money2(val)}</span></div>`;
      box.innerHTML = `<div class="live-row"><span>Sözleşme tutarı</span><span>${U.money2(c.amount)}</span></div><div class="live-row"><span>Önceki kümülatif → bu hakediş</span><span>%${U.num(prev, 1)} → %${U.num(cum, 1)}</span></div>
        ${R(L ? 'Bu dönem hakediş (kalemler)' : `Bu dönem hakediş (%${U.num(cum - prev, 1)})`, U.round2(calc.gross - calc.extraAmt))}${calc.extraAmt ? R('Ek işler', calc.extraAmt) : ''}${R('Teminat kesintisi', calc.retention, true)}${calc.stamp ? R('Damga vergisi (‰9,48)', calc.stamp, true) : ''}${calc.advance ? R('Avans mahsubu', calc.advance, true) : ''}${calc.other ? R('Diğer kesinti', calc.other, true) : ''}${calc.stopaj ? R(`Stopaj (%${U.num(+v.stopajPct, 1)})`, calc.stopaj, true) : ''}${R(`KDV (%${v.kdvPct})`, calc.kdv)}${calc.tevk ? R(`KDV tevkifatı (${v.tevkifat}/10)`, calc.tevk, true) : ''}${R(c.dir === 'gelir' ? 'Tahsil edilecek net tutar' : 'Ödenecek net tutar', calc.total, false, 'total')}${over ? '<p class="wrn" style="margin-top:8px;font-size:13px">Kalemlerin toplamı sözleşme tutarını aşıyor. Fazlası için ek iş kaydı açmanız iyi olur.</p>' : ''}${calc.tevk && c.dir !== 'gelir' ? `<p class="sub" style="margin-top:8px">${U.money2(calc.tevk + calc.stopaj)} taşerona değil, devlete ödenir.</p>` : ''}${C.tevkifatHint(c, v.kdvPct, v.tevkifat) ? '<p class="wrn" style="margin-top:8px;font-size:13px">Bu sözleşme KDV dahil 5 milyon TL\'yi geçiyor. KDV tevkifatı gerekebilir; mali müşavirinize sorun.</p>' : ''}`;
    };
    /* Kalem tablosu ve ek iş seçimi */
    const num = (v) => { const x = parseFloat(String(v).replace(',', '.')); return isFinite(x) && x > 0 ? x : 0; };
    const mount = (el, a, form) => {
      const box = form.querySelector('[data-lines]'), xb = form.querySelector('[data-extras]'), fire = () => form.elements.no.dispatchEvent(new Event('input', { bubbles: true }));
      const amt = (l) => U.money2(U.round2((l.cur || 0) * (l.price || 0))), over = (l) => l.plan > 0 && (l.prev || 0) + (l.cur || 0) > l.plan * 1.0001;
      redraw = () => {
        if (!lines.length) lines.push(blank());
        const f = (i, k, ph, v, t = 'number') => `<label><small>${ph}</small><input class="input" data-i="${i}" data-k="${k}" ${t === 'number' ? 'type="number" inputmode="decimal" min="0" step="any"' : 'type="text"'} placeholder="${ph}" aria-label="${ph}" value="${esc(v || '')}"></label>`;
        box.innerHTML = `<div class="hl"><div class="hl-r hl-h"><span>İş kalemi</span><span>Birim</span><span>Söz. miktarı</span><span>Birim fiyat</span><span>Önceki</span><span>Bu dönem</span><span style="text-align:right">Tutar</span><span></span></div>${lines.map((l, i) => `<div class="hl-r ${over(l) ? 'hl-over' : ''}">${f(i, 'name', 'İş kalemi', l.name, 'text')}<label><small>Birim</small><select class="input" data-i="${i}" data-k="unit" aria-label="Birim">${ui.opts(U.uniq([...SS.C.units, 'saat', 'gün', 'takım', 'götürü', l.unit].filter(Boolean)), l.unit)}</select></label>${f(i, 'plan', 'Söz. miktarı', l.plan)}${f(i, 'price', 'Birim fiyat', l.price)}${f(i, 'prev', 'Önceki', l.prev)}${f(i, 'cur', 'Bu dönem', l.cur)}<output data-o="${i}">${amt(l)}</output><button type="button" class="icon-btn" data-rm="${i}" aria-label="Kalemi sil">${I('x')}</button></div>`).join('')}</div>
          <div class="row wrap" style="margin-top:10px"><button type="button" class="btn sm soft" data-addrow>${I('plus')}Kalem ekle</button>${ui.paste ? `<button type="button" class="btn sm" data-paste>${I('sheet')}Excel'den yapıştır</button>` : ''}</div>`;
        const cid = form.elements.contractId.value, list = xs(cid);
        xb.closest('.fld').style.display = list.length ? '' : 'none';
        xb.innerHTML = `<b style="font-size:13.5px">Onaylı ek işler</b>${list.map((x) => `<label class="check"><input type="checkbox" data-ex="${esc(x.id)}" ${picked.has(x.id) ? 'checked' : ''}><span>${esc(x.no || '')} ${esc(x.title)} · <b>${U.money2(x.amount)}</b></span></label>`).join('')}<small class="hint">İşaretledikleriniz bu hakedişe eklenir (KDV hariç).</small>`;
      };
      redraw(); fire();
      box.addEventListener('input', (e) => { const t = e.target.closest('[data-k]'); if (!t) return; const l = lines[+t.dataset.i], k = t.dataset.k; l[k] = k === 'name' || k === 'unit' ? t.value : num(t.value); box.querySelector(`[data-o="${t.dataset.i}"]`).textContent = amt(l); t.closest('.hl-r').classList.toggle('hl-over', over(l)); });
      box.addEventListener('click', (e) => {
        const rm = e.target.closest('[data-rm]');
        if (rm) { lines.splice(+rm.dataset.rm, 1); redraw(); fire(); }
        else if (e.target.closest('[data-addrow]')) { lines.push(blank()); redraw(); box.querySelector(`[data-i="${lines.length - 1}"]`).focus(); }
        else if (e.target.closest('[data-paste]')) ui.paste('lines', { done(rows) { lines = lines.filter((l) => l.name.trim()).concat(rows.map((d) => Object.assign(blank(), d))); redraw(); fire(); } });
      });
      xb.addEventListener('change', (e) => { const c = e.target.closest('[data-ex]'); if (!c) return; c.checked ? picked.add(c.dataset.ex) : picked.delete(c.dataset.ex); fire(); });
    };
    ui.form({
      title: h ? `Hakediş #${h.no} — Düzenle` : 'Yeni Hakediş', wide: true, values, mount,
      fields: [
        { name: 'contractId', label: 'Sözleşme', type: 'select', required: true, options: cons.map((c) => [c.id, `${ui.firmName(c.firmId)} — ${c.title}`]) },
        { name: 'no', label: 'Hakediş no', type: 'number', required: true, min: 1, step: 1 }, { name: 'date', label: 'Tarih', type: 'date', required: true },
        { name: 'mode', label: 'Hesap şekli', type: 'seg', options: [['pct', 'Yüzde ile'], ['lines', 'Kalem kalem (metraj)']] },
        { name: 'cumPct', label: 'Kümülatif fiziki ilerleme (%)', type: 'number', required: true, min: 0, max: 100, step: 0.5, hint: 'Sahadaki fiziksel ilerlemeye göre; önceki hakedişlerin üzerinde olmalı.' },
        { type: 'html', html: `<button type="button" class="btn sm soft" data-pct data-action="hk.useProg" style="margin-top:22px">${I('building')}Sahadaki ilerlemeyi kullan</button>` },
        { type: 'html', html: '<div data-lines></div>' }, { type: 'html', html: '<div class="hx" data-extras></div>' },
        { name: 'retentionPct', label: 'Teminat kesintisi (%)', type: 'number', min: 0, max: 100, step: 0.5 }, { name: 'kdvPct', label: 'KDV oranı', type: 'select', options: [['0', '%0'], ['10', '%10'], ['20', '%20']] },
        { name: 'tevkifat', label: 'KDV tevkifatı', type: 'select', options: SS.C.tevkifat, hint: 'KDV\'nin bir kısmını siz kesip devlete yatırırsınız. Oranı mali müşavirinize doğrulatın.' }, { name: 'stopajPct', label: 'Stopaj (%)', type: 'number', min: 0, max: 100, step: 0.5, hint: 'Birden çok yıla yayılan işlerde genelde %5. Yoksa 0 bırakın.' },
        { name: 'advance', label: 'Avans mahsubu (₺)', type: 'money', min: 0 }, { name: 'other', label: 'Diğer kesintiler (₺)', type: 'money', min: 0 },
        { name: 'stampOn', type: 'check', label: 'Damga vergisi', text: 'Damga vergisi kes (‰9,48)' },
        { name: 'status', label: 'Durum', type: 'select', options: ['Taslak', 'Onaylandı'].concat(h && h.status === 'Ödendi' ? ['Ödendi'] : []) },
        { name: 'note', label: 'Not', type: 'textarea', rows: 2 },
      ],
      extra: '<div class="live-box" data-live></div>', onInput: live,
      validate(v) {
        const prev = prevFor(v), ex = extraAmt(v.contractId) > 0;
        if (v.mode === 'lines') { const bad = lines.find((l) => !l.name.trim() && l.cur > 0); return bad ? 'Miktar girilen kalemin adını yazın' : !(C.linesTotal(used()) > 0) && !ex ? 'En az bir kaleme bu dönem miktarı ve birim fiyat girin' : ''; }
        return v.cumPct < prev || (v.cumPct <= prev && !ex) ? `Kümülatif ilerleme önceki hakedişin (%${U.num(prev, 1)}) üzerinde olmalı` : '';
      },
      danger: h ? { label: 'Sil', onClick: async (a) => { if (await ui.confirm({ title: 'Hakediş silinsin mi?', text: `#${h.no} numaralı hakediş ve bağlı ödeme kayıtları silinir.` })) { SS.D.expenses = SS.D.expenses.filter((e) => e.hakedisId !== h.id); SS.D.extras.forEach((x) => { if (x.hakedisId === h.id) x.hakedisId = ''; }); SS.store.del('hakedis', h.id); syncContract(h.contractId); a.close(); ui.rerender(); } } } : null,
      onSubmit(v) {
        const c = SS.store.find('contracts', v.contractId), prev = prevFor(v), L = v.mode === 'lines', calc = C.hakedisCalc(c, opts(c, v, prev));
        const d = Object.assign({ projectId: c.projectId, contractId: c.id, no: v.no, date: v.date, cumPct: L ? C.linesCum(c, prev, used()) : v.cumPct, prevPct: prev, retentionPct: v.retentionPct || 0, kdvPct: +v.kdvPct, tevkifat: +v.tevkifat || 0, stopajPct: +v.stopajPct || 0, stampOn: v.stampOn, status: v.status, note: v.note, lines: L ? used().map((l) => ({ id: l.id, name: l.name.trim(), unit: l.unit, plan: l.plan || 0, price: l.price || 0, prev: l.prev || 0, cur: l.cur || 0 })) : [], extraIds: xs(c.id).filter((x) => picked.has(x.id)).map((x) => x.id) }, calc);
        let id = h && h.id; if (h) { if (h.status === 'Ödendi') d.status = 'Ödendi'; SS.store.upd('hakedis', h.id, d); } else id = SS.store.add('hakedis', Object.assign(d, { paidAmount: 0, payments: [] }), 'h').id;
        SS.D.extras.forEach((x) => { if (d.extraIds.includes(x.id)) x.hakedisId = id; else if (x.hakedisId === id) x.hakedisId = ''; });
        syncContract(c.id); ui.rerender(); ui.toast(`Hakediş #${v.no} kaydedildi · ${U.money(calc.total)}`);
      },
    });
  }
  SS.actions['hk.new'] = (el) => hkForm(null, el && el.dataset && el.dataset.cid);
  SS.actions['hk.edit'] = (el) => hkForm(SS.store.find('hakedis', el.dataset.id));
  SS.actions['hk.useProg'] = (el) => {
    const form = el.closest('form'), c = SS.store.find('contracts', form.elements.contractId.value); const v = c.dir === 'gelir' ? C.progress(C.proj(c.projectId)) : c.progress || 0;
    form.elements.cumPct.value = Math.round(v * 2) / 2; form.elements.cumPct.dispatchEvent(new Event('input', { bubbles: true })); ui.toast(`İlerleme %${U.num(v, 1)} olarak uygulandı`, 'info');
  };
  SS.actions['hk.approve'] = (el) => { SS.store.upd('hakedis', el.dataset.id, { status: 'Onaylandı' }); syncContract(SS.store.find('hakedis', el.dataset.id).contractId); ui.rerender(); ui.toast('Hakediş onaylandı'); };
  SS.actions['hk.tax'] = (el) => {
    const x = C.withheld().find((w) => w.projectId === el.dataset.pid && w.month === el.dataset.m); if (!x) return;
    ui.form({ title: 'Kesintiyi Gidere İşle', cls: 'small', values: { amount: x.left, status: 'Vadeli', dueDate: '' },
      fields: [{ type: 'html', html: `<div class="ins"><span><b>${U.monthLabel(x.month)} · ${esc(ui.projectName(x.projectId))}</b><small>KDV tevkifatı ${U.money2(x.tevk)} · stopaj ${U.money2(x.stopaj)}</small></span></div>` }, { name: 'amount', label: 'Tutar (₺)', type: 'money', required: true, min: 0.01 }, { name: 'status', label: 'Ödeme durumu', type: 'seg', options: ['Vadeli', 'Ödendi'] }, { name: 'dueDate', label: 'Son ödeme / ödeme günü', type: 'date', required: true }],
      onSubmit(v) { SS.store.add('expenses', { projectId: x.projectId, date: U.today(), category: 'İşçilik', desc: `${U.monthLabel(x.month)} KDV tevkifatı ve stopaj ödemesi`, firmId: '', amount: v.amount, status: v.status, dueDate: v.status === 'Vadeli' ? v.dueDate : '', paidDate: v.status === 'Ödendi' ? v.dueDate : '', source: 'kesinti', taxMonth: x.month }, 'e'); ui.rerender(); ui.toast('Kesinti gidere işlendi'); } });
  };
  SS.actions['hk.print'] = (el) => SS.exp.save(SS.reports.hakedisSlip(el.dataset.id), 'pdf');

  SS.actions['hk.pay'] = (el) => {
    const h = SS.store.find('hakedis', el.dataset.id), c = contractOf(h), left = U.round2(h.total - (h.paidAmount || 0)), gelir = c.dir === 'gelir', miss = !gelir && c.kind === 'Taşeron' ? C.subMissing(c.firmId) : [];
    const warn = miss.length ? `<div class="banner warn">${I('shield')}<span><b>Taşeronun evrakı eksik:</b> ${miss.map((m) => `${U.monthLabel(m.month)} (${m.missing.length === SS.C.subDocs.length ? 'hiç belge gelmedi' : m.missing.map((t) => t.toLocaleLowerCase('tr').replace('sgk', 'SGK')).join(', ')})`).join('; ')}. İşçisine ödemediği ücret ve primden siz de sorumlu olabilirsiniz. <button type="button" class="btn sm" data-action="sub.open" data-id="${esc(c.firmId)}">Evrakları aç</button></span></div>` : '';
    ui.form({
      title: gelir ? 'Tahsilat Kaydet' : 'Ödeme Kaydet', cls: 'small', values: { amount: left, date: U.today() },
      fields: [...(warn ? [{ type: 'html', html: warn }] : []), { type: 'html', html: `<div class="ins"><span><b>${esc(c.title)}</b><small>Hakediş #${h.no} · kalan ${U.money2(left)}</small></span></div>` }, { name: 'amount', label: 'Tutar (₺)', type: 'money', required: true, min: 0.01, max: left }, { name: 'date', label: 'Tarih', type: 'date', required: true }],
      submit: miss.length ? 'Yine de öde' : undefined,
      onSubmit(v) {
        h.payments = (h.payments || []).concat({ date: v.date, amount: v.amount }); h.paidAmount = U.round2((h.paidAmount || 0) + v.amount);
        if (h.paidAmount >= h.total - 0.5) h.status = 'Ödendi';
        if (!gelir) SS.store.add('expenses', { projectId: h.projectId, date: v.date, category: c.cat || 'İşçilik', desc: `Hakediş No:${h.no} ödemesi – ${c.title}`, firmId: c.firmId, amount: v.amount, status: 'Ödendi', paidDate: v.date, source: 'hakedis', hakedisId: h.id }, 'e');
        SS.store.save(); ui.rerender(); ui.toast(gelir ? `Tahsilat kaydedildi · ${U.money(v.amount)}` : `Ödeme kaydedildi · ${U.money(v.amount)}`);
      },
    });
  };
})();
