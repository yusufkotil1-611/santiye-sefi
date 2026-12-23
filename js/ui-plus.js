/* Ortak yardımcılar: kayıt formu kısayolu (ekle / düzenle / sil), dosya düğmesi, arama, nakit eğrisi */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;

  /* Etkin şantiye; "tümü" seçiliyken ilk aktif şantiye */
  ui.pid = () => (C.active() !== 'all' ? C.active() : (SS.D.projects.find((p) => p.status === 'active') || SS.D.projects[0] || {}).id || '');
  ui.scopeName = () => (C.active() === 'all' ? 'Tüm şantiyeler' : ui.projectName(C.active()));
  ui.preset = (el) => { try { return JSON.parse(el.dataset.preset || '{}') || {}; } catch (e) { return {}; } };
  ui.presetAttr = (o) => `data-preset="${esc(JSON.stringify(o))}"`;
  ui.projFld = (general = true) => ({ name: 'projectId', label: 'Şantiye', type: 'select', required: !general, options: general ? [['', 'Genel'], ...ui.projOpts()] : ui.projOpts() });
  ui.actBtn = (action, id, icon, label, cls = 'ghost', attr = '') => `<button class="btn sm ${cls}" data-action="${action}" data-id="${esc(id)}" ${attr} aria-label="${esc(label)}" title="${esc(label)}">${I(icon)}</button>`;
  ui.telBtn = (ph) => (String(ph || '').replace(/\D/g, '').length > 6 ? `<a class="btn sm ghost" href="tel:${esc(String(ph).replace(/[^\d+]/g, ''))}" aria-label="Ara" title="Ara">${I('phone')}</a>` : '');
  ui.fileChip = (f) => (f ? `<button type="button" class="doc-chip" data-action="file.open" data-id="${esc(f.id)}" data-type="${esc(f.type || '')}">${I((f.type || '').startsWith('image/') ? 'image' : 'file')}<span>${esc(f.name || 'Dosya')}</span></button>` : '');
  SS.actions['file.open'] = async (el, ev) => {
    if (ev) ev.stopPropagation(); if ((el.dataset.type || '').startsWith('image/')) return ui.lightbox(el.dataset.id);
    const b = await SS.blob.get(el.dataset.id); if (!b) return ui.toast('Dosya bu cihazda bulunamadı', 'bad');
    ui.download(el.querySelector('span').textContent, b.blob || b);
  };

  /* Tek kayıtlık form: rec varsa düzenler, yoksa ekler. data(v, rec) → kaydedilecek alanlar (false → kaydetme) */
  ui.rec = (o) => {
    const r = o.rec;
    return ui.form({
      title: r ? `${o.name} · Düzenle` : o.title || `Yeni ${o.name}`, wide: o.wide !== false, side: o.side, submit: o.submit, extra: o.extra, fields: o.fields.filter(Boolean), values: r ? Object.assign({}, r, o.over) : Object.assign({}, o.preset),
      onInput: o.onInput, mount: o.mount, validate: o.validate,
      danger: r && !o.noDel ? { label: 'Sil', onClick: async (api) => {
        if (!(await ui.confirm({ title: `${o.name} silinsin mi?`, text: `<b>${esc(o.label ? o.label(r) : r.title || r.name || r.desc || '')}</b>${o.delNote ? '<br>' + o.delNote : ''}` }))) return;
        if (o.onDel) o.onDel(r); SS.store.del(o.coll, r.id); api.close(); ui.rerender(); ui.toast('Kayıt silindi', 'info');
      } } : null,
      async onSubmit(v, api, f) {
        const d = await o.data(v, r, f); if (d === false) return false;
        const x = r ? (SS.store.upd(o.coll, r.id, d), r) : SS.store.add(o.coll, d, o.pre);
        if (o.after) o.after(SS.store.find(o.coll, x.id) || x, !r, v); ui.rerender(); ui.toast(o.done ? o.done(x, !r) : r ? 'Kayıt güncellendi' : `${o.name} kaydedildi`);
      },
    });
  };
  ui.saveFiles = async (files, old) => { const out = (old || []).slice(); for (const f of files || []) out.push(await SS.blob.putFile(f)); return out; };
  ui.savePhotos = async (files, old) => { const out = (old || []).slice(); for (const f of files || []) out.push(await SS.blob.putImage(f)); return out; };
  ui.pics = (l) => ((l || []).length ? `<div class="row wrap">${l.map((p) => `<img class="thumb" data-blob="${esc(p.id)}" data-action="pic.open" data-id="${esc(p.id)}" alt="Fotoğraf" style="width:74px;height:74px;object-fit:cover;border-radius:12px;cursor:zoom-in">`).join('')}</div>` : '');
  SS.actions['pic.open'] = (el, ev) => { if (ev) ev.stopPropagation(); ui.lightbox(el.dataset.id); };

  /* Haftalık bakiye eğrisi: sütunlar giriş/çıkış, çizgi dönem sonu bakiyesi; sıfırın altı kırmızı */
  SS.charts.balance = (weeks, { height = 230 } = {}) => {
    const W = 720, H = height, L = 58, B = 26, T = 12, n = weeks.length, all = weeks.flatMap((w) => [w.bal, w.in, -w.out, 0]), mx = Math.max(...all), mn = Math.min(...all), sp = mx - mn || 1;
    const y = (v) => T + ((mx - v) / sp) * (H - T - B), bw = (W - L) / n, x = (i) => L + bw * (i + 0.5), ticks = [0, 1, 2, 3, 4].map((i) => mn + (sp * i) / 4);
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Haftalık nakit bakiyesi">${ticks.map((t) => `<line x1="${L}" x2="${W}" y1="${y(t)}" y2="${y(t)}" stroke="var(--line-2)"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end" font-size="11" fill="var(--muted)">${U.compact(t)}</text>`).join('')}<line x1="${L}" x2="${W}" y1="${y(0)}" y2="${y(0)}" stroke="var(--muted)"/>
      ${weeks.map((w, i) => `<g data-tip="${esc(`${U.fmtDateShort(w.from)} haftası\nGiriş ${U.money(w.in)}\nÇıkış ${U.money(w.out)}\nBakiye ${U.money(w.bal)}`)}"><rect x="${x(i) - bw / 2}" y="${T}" width="${bw}" height="${H - T - B}" fill="transparent"/><rect x="${x(i) - bw * 0.28}" width="${bw * 0.26}" y="${y(w.in)}" height="${Math.max(0, y(0) - y(w.in))}" rx="3" fill="var(--ok)" opacity=".55"/><rect x="${x(i) + bw * 0.02}" width="${bw * 0.26}" y="${y(0)}" height="${Math.max(0, y(-w.out) - y(0))}" rx="3" fill="var(--bad)" opacity=".5"/><text x="${x(i)}" y="${H - 8}" text-anchor="middle" font-size="10.5" fill="var(--muted)">${U.fmtDateShort(w.from)}</text></g>`).join('')}
      <polyline points="${weeks.map((w, i) => `${x(i)},${y(w.bal)}`).join(' ')}" fill="none" stroke="var(--brand)" stroke-width="2.5" stroke-linejoin="round" pointer-events="none"/>${weeks.map((w, i) => `<circle cx="${x(i)}" cy="${y(w.bal)}" r="4" fill="${w.bal < 0 ? 'var(--bad)' : 'var(--brand)'}" stroke="var(--surface)" stroke-width="2" pointer-events="none"/>`).join('')}</svg>`;
  };
})();
