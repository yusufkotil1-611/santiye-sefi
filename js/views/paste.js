/* Excel'den yapıştırarak toplu giriş: personel, malzeme, daire, firma, hakediş kalemi.
   Yapıştır → sütunlar tanınır → önizleme → onaydan sonra kaydedilir. */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;

  SS.css(`
  .px-t{overflow:auto;max-height:46vh;border:1px solid var(--line);border-radius:12px}.px-t table{border-collapse:collapse;width:100%;font-size:13.5px}.px-t th,.px-t td{padding:7px 9px;border-bottom:1px solid var(--line-2);text-align:left;vertical-align:top}.px-t thead th{position:sticky;top:0;background:var(--surface-2);z-index:1}
  .px-t th select{min-width:128px;min-height:36px;padding:5px 8px;font-size:13px}.px-t tr.off td{opacity:.45;text-decoration:line-through}.px-t tr.off td:last-child,.px-t tr.off td:first-child{text-decoration:none;opacity:1}.px-t small{color:var(--warn-text,var(--warn));display:block}.px-t small.bad{color:var(--bad-text)}.px-t td.skip{color:var(--muted)}
  .px-a{min-height:190px;font-family:ui-monospace,Consolas,monospace;font-size:13px;white-space:pre;overflow:auto}
  `);
  const TITLE = { workers: 'Personel Listesini Yapıştır', materials: 'Malzeme Listesini Yapıştır', units: 'Daire Listesini Yapıştır', firms: 'Firma Listesini Yapıştır', lines: 'Hakediş Kalemlerini Yapıştır' };
  const EX = { workers: 'Ad Soyad\tGörev\tYevmiye\tTelefon\nAli Demir\tUsta\t2.500\t0532 000 00 00', materials: 'Malzeme\tBirim\tMiktar\tBirim Fiyat\nÇimento 42,5\ttorba\t120\t185', units: 'Daire No\tBlok\tKat\tTip\tBrüt m²\tFiyat\n1\tA\t1\t3+1\t125\t6.500.000', firms: 'Firma\tTür\tTelefon\tVergi No\nÖrnek Beton\tTedarikçi\t0312 000 00 00\t1234567890', lines: 'İş kalemi\tBirim\tBirim Fiyat\tBu dönem\nTuğla duvar\tm²\t450\t320' };

  const SAVE = {
    workers: (d, pid) => SS.store.add('workers', { name: d.name, role: d.role || 'Düz İşçi', wage: d.wage || 0, headcount: Math.max(1, Math.round(d.headcount || 1)), phone: d.phone || '', projectId: pid, start: d.start || U.today(), note: d.note || '', active: true }, 'w'),
    materials: (d, pid) => SS.store.add('materials', { name: d.name, unit: SS.C.units.includes(d.unit) ? d.unit : 'adet', category: d.category || 'Kaba Malzeme', projectId: pid, critical: d.critical || 0, price: d.price || 0, opening: d.opening || 0 }, 'g'),
    units: (d, pid) => SS.store.add('units', { projectId: pid, block: d.block || 'A', floor: Math.round(d.floor || 0), no: d.no, type: d.type || '', m2: d.m2 || 0, listPrice: d.listPrice || 0, status: 'Müsait', plan: [] }, 'u'),
    firms: (d) => SS.store.add('firms', { name: d.name, type: d.type || 'Tedarikçi', phone: d.phone || '', contact: d.contact || '', taxNo: d.taxNo || '' }, 'f'),
  };

  /* ui.paste(tür, { done(rows) }) — done verilirse kaydetmez, satırları geri verir (hakediş kalemi) */
  ui.paste = (kind, o = {}) => {
    const P = C.PASTE[kind], needP = !!P.coll && kind !== 'firms'; if (needP && !SS.D.projects.length) { ui.toast('Önce bir şantiye ekleyin', 'bad'); return; }
    let rows = [], g = { header: false, map: [] }, off = new Set(), pid = o.projectId || ui.pid(), block = '';
    const api = ui.sheet({ title: TITLE[kind], wide: true, body: '', noFocus: true, footer: ' ' }), foot = api.el.querySelector('.sheet-f');
    const res = () => C.pasteRows(rows, g.map, kind, { header: g.header, projectId: pid, block });
    const take = () => res().filter((r, i) => !r.errs.length && !off.has(i));
    const step1 = (text = '') => {
      api.set(`<p style="margin:0 0 10px">Excel'de başlık satırıyla birlikte alanı seçip kopyalayın (Ctrl+C), sonra aşağıya yapıştırın (Ctrl+V). Sütunların sırası önemli değil.</p>
        <textarea class="input px-a" data-t placeholder="${esc(EX[kind])}" aria-label="Yapıştırma alanı">${esc(text)}</textarea><p class="sub" style="margin-top:8px">Tanınan sütunlar: ${P.cols.map((c) => esc(c.l)).join(', ')}. Yalnızca "${esc(P.cols.find((c) => c.req).l)}" zorunlu.</p>`);
      foot.innerHTML = `<button class="btn ghost" data-sheet-close>Vazgeç</button><button class="btn primary" data-go>Önizle</button>`;
      const t = api.body.querySelector('[data-t]'), go = () => { rows = C.parseTable(t.value).slice(0, 2000); if (!rows.length) { ui.toast('Önce listeyi yapıştırın', 'bad'); return; } g = C.guessCols(rows, kind); off = new Set(); const r = res(); r.forEach((x, i) => { if (x.dup) off.add(i); }); step2(t.value); };
      foot.querySelector('[data-go]').onclick = go; t.addEventListener('paste', () => setTimeout(go, 30)); if (matchMedia('(pointer:fine)').matches) setTimeout(() => t.focus(), 150);
    };
    const step2 = (text) => {
      const r = res(), w = rows[0].length, ok = take().length, bad = r.filter((x) => x.errs.length).length, dup = r.filter((x) => x.dup).length, req = P.cols.find((c) => c.req), noMain = !g.map.includes(req.k);
      const top = api.body.querySelector('.px-t') ? [api.body.querySelector('.px-t').scrollTop, api.body.querySelector('.px-t').scrollLeft] : [0, 0];
      const src = rows.slice(g.header ? 1 : 0);
      api.set(`${needP ? `<div class="row wrap" style="gap:10px;margin-bottom:12px"><label class="filt"><span>Şantiye</span><select class="select" data-p>${ui.opts(ui.projOpts(), pid)}</select></label>${kind === 'units' && !g.map.includes('block') ? `<label class="filt"><span>Blok</span><input class="select" data-b value="${esc(block)}" placeholder="A" style="width:80px"></label>` : ''}</div>` : ''}
        ${noMain ? `<div class="banner bad" style="margin-bottom:10px">${I('alert')}<span>"${esc(req.l)}" sütununu bulamadım. Tablonun üstünden hangi sütun olduğunu seçin.</span></div>` : ''}
        <label class="check" style="margin-bottom:10px"><input type="checkbox" data-h ${g.header ? 'checked' : ''}><span>İlk satır başlık</span></label>
        <div class="px-t"><table><thead><tr><th></th>${Array.from({ length: w }, (_, i) => `<th>${g.header ? `<div class="sub">${esc(rows[0][i])}</div>` : ''}<select class="input" data-c="${i}" aria-label="${i + 1}. sütun">${ui.opts([['', 'Alma'], ...P.cols.map((c) => [c.k, c.l])], g.map[i])}</select></th>`).join('')}<th></th></tr></thead>
        <tbody>${r.slice(0, 300).map((x, i) => `<tr class="${x.errs.length || off.has(i) ? 'off' : ''}"><td><input type="checkbox" data-r="${i}" ${x.errs.length ? 'disabled' : off.has(i) ? '' : 'checked'} aria-label="${i + 1}. satırı al"></td>${src[i].map((v, k) => `<td class="${g.map[k] ? '' : 'skip'}">${esc(v)}</td>`).join('')}<td>${x.errs.map((e) => `<small class="bad">${esc(e)}</small>`).join('')}${x.dup ? '<small>zaten kayıtlı</small>' : ''}${x.notes.map((e) => `<small>${esc(e)}</small>`).join('')}</td></tr>`).join('')}</tbody></table></div>
        <p class="sub" style="margin-top:10px">${ok} satır alınacak${bad ? ` · ${bad} satır eksik bilgi yüzünden alınmaz` : ''}${dup ? ` · ${dup} satır zaten kayıtlı, kapalı geldi` : ''}${r.length > 300 ? ` · ilk 300 satır gösteriliyor, hepsi alınır` : ''}</p>`);
      const box = api.body.querySelector('.px-t'); box.scrollTop = top[0]; box.scrollLeft = top[1];
      foot.innerHTML = `<button class="btn ghost left" data-back>Geri</button><button class="btn ghost" data-sheet-close>Vazgeç</button><button class="btn primary" data-save ${ok && !noMain ? '' : 'disabled'}>${o.done ? `${ok} kalemi ekle` : `${ok} kaydı ekle`}</button>`;
      foot.querySelector('[data-back]').onclick = () => step1(text);
      foot.querySelector('[data-save]').onclick = (e) => {
        e.currentTarget.disabled = true; const l = take().map((x) => x.d); if (o.done) { api.close(); o.done(l); return; }
        const ids = l.map((d) => SAVE[kind](d, pid).id); api.close(); ui.rerender();
        ui.toast(`${ids.length} ${P.name.toLocaleLowerCase('tr')} eklendi`, 'ok', { ms: 9000, action: { label: 'Geri al', run: () => { ids.forEach((id) => SS.store.del(P.coll, id)); ui.rerender(); ui.toast('Eklenenler geri alındı', 'info'); } } });
      };
      const redo = () => step2(text), q = (s) => api.body.querySelector(s);
      q('[data-h]').onchange = (e) => { g.header = e.target.checked; off = new Set(); redo(); };
      if (q('[data-p]')) q('[data-p]').onchange = (e) => { pid = e.target.value; off = new Set(); res().forEach((x, i) => { if (x.dup) off.add(i); }); redo(); };
      if (q('[data-b]')) q('[data-b]').onchange = (e) => { block = e.target.value.trim(); redo(); };
      api.body.querySelectorAll('[data-c]').forEach((s) => { s.onchange = () => { const i = +s.dataset.c; if (s.value) g.map = g.map.map((k) => (k === s.value ? '' : k)); g.map[i] = s.value; redo(); }; });
      api.body.querySelectorAll('[data-r]').forEach((c) => { c.onchange = () => { const i = +c.dataset.r; c.checked ? off.delete(i) : off.add(i); redo(); }; });
    };
    step1(o.text || ''); return api;
  };
  SS.actions['paste.open'] = (el) => ui.paste(el.dataset.kind, { projectId: el.dataset.pid });
})();
