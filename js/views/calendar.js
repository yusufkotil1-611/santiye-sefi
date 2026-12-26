/* Takvim & Randevu — ay / hafta / ajanda; randevu çakışma denetimi, boş saat önerisi, tekrar, hatırlatma, WhatsApp ve .ics aktarımı.
   Diğer modüllerin tarihli kayıtları (ödeme, taksit, çek, beton kırımı, bakım, belge…) aynı takvimde görünür. */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc;
  const TYPES = SS.C.apptTypes, TONE = SS.C.apptTone;
  const DAYS = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
  const DUR = [[15, '15 dk'], [30, '30 dk'], [45, '45 dk'], [60, '1 saat'], [90, '1,5 saat'], [120, '2 saat'], [180, '3 saat'], [240, 'Yarım gün'], [480, 'Tam gün']];
  const REM = [['0', 'Hatırlatma yok'], ['10', '10 dk önce'], ['30', '30 dk önce'], ['60', '1 saat önce'], ['120', '2 saat önce'], ['1440', '1 gün önce']];
  const S = () => ui.vs('calendar', { mode: innerWidth < 700 ? 'list' : 'month', date: U.today(), off: [] });
  const monday = (d) => U.addDays(d, -((U.dow(d) + 6) % 7));
  const kindsOn = () => Object.keys(C.EVENT_KINDS).filter((k) => !S().off.includes(k));
  const data = (e) => (e.route ? `data-action="go" data-to="${e.route}"` : `data-action="cal.ev" data-act="${e.action}" data-id="${esc(e.id)}"`);

  SS.css(`
  .cal-bar{display:flex;align-items:center;gap:8px;flex-wrap:wrap}.cal-bar h3{font-size:18px;letter-spacing:-.015em;min-width:170px}
  .cal-l{display:flex;gap:6px;flex-wrap:wrap}.cal-l button{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--line);background:var(--surface);border-radius:99px;padding:5px 11px;font-size:12.5px;font-weight:600;cursor:pointer;color:var(--ink-2)}.cal-l i{width:9px;height:9px;border-radius:3px}.cal-l button.off{opacity:.45;text-decoration:line-through}
  .cal-m{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));border-radius:var(--r);overflow:hidden}.cal-m>b{padding:9px 10px;font-size:11.5px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);background:var(--surface-2);border-bottom:1px solid var(--line)}
  .cal-d{min-height:112px;border-right:1px solid var(--line-2);border-bottom:1px solid var(--line-2);padding:6px;display:flex;flex-direction:column;gap:3px;cursor:pointer;min-width:0;transition:background .12s}.cal-d:nth-child(7n){border-right:0}.cal-d:hover{background:var(--surface-2)}.cal-d.out{opacity:.45}.cal-d.we{background:color-mix(in srgb,var(--surface-2) 70%,transparent)}
  .cal-d.over,.cal-h.over{background:var(--brand-soft)}.cal-d>span{font-size:12.5px;font-weight:700;width:24px;height:24px;display:grid;place-items:center;border-radius:50%}.cal-d.today>span{background:var(--brand);color:var(--brand-ink)}.cal-d.sel{box-shadow:inset 0 0 0 2px var(--brand)}
  .cev{display:flex;gap:5px;align-items:center;font-size:12px;line-height:1.25;padding:3px 6px;border-radius:7px;background:color-mix(in srgb,var(--c) 14%,var(--surface));border-left:3px solid var(--c);cursor:pointer;min-width:0;width:100%;border-top:0;border-right:0;border-bottom:0;text-align:left;color:var(--ink)}.cev span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cev em{font-style:normal;font-weight:700;font-variant-numeric:tabular-nums;flex:none}.cev.done{opacity:.55}.cev.done span{text-decoration:line-through}.cal-more{font-size:11.5px;color:var(--muted);font-weight:650;padding-left:6px}
  .cal-w{display:grid;grid-template-columns:52px repeat(7,minmax(0,1fr));overflow:auto;max-height:70vh;border-radius:var(--r)}.cal-wh{position:sticky;top:0;z-index:3;background:var(--surface-2);border-bottom:1px solid var(--line);padding:8px 6px;text-align:center;font-size:12px;color:var(--muted);font-weight:650}.cal-wh b{display:block;font-size:17px;color:var(--ink)}.cal-wh.today b{color:var(--brand)}
  .cal-all{border-bottom:1px solid var(--line);border-right:1px solid var(--line-2);padding:4px;display:flex;flex-direction:column;gap:3px;min-height:30px;min-width:0}.cal-col{position:relative;border-right:1px solid var(--line-2);min-width:0}.cal-h{height:46px;border-bottom:1px solid var(--line-2);cursor:pointer}.cal-h:hover{background:var(--surface-2)}.cal-h.offh{background:color-mix(in srgb,var(--track) 40%,transparent)}.cal-t{font-size:11.5px;color:var(--muted);text-align:right;padding-right:6px;height:46px;font-variant-numeric:tabular-nums}
  .cal-b{position:absolute;z-index:2;border-radius:9px;padding:4px 7px;font-size:12px;line-height:1.25;overflow:hidden;cursor:pointer;background:color-mix(in srgb,var(--c) 18%,var(--surface));border:1px solid color-mix(in srgb,var(--c) 45%,transparent);border-left:4px solid var(--c);text-align:left;color:var(--ink)}.cal-b b{display:block;font-size:12.5px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.cal-b.done{opacity:.55}
  .cal-now{position:absolute;left:0;right:0;height:2px;background:var(--bad);z-index:2;pointer-events:none}.cal-now::before{content:"";position:absolute;left:-4px;top:-4px;width:10px;height:10px;border-radius:50%;background:var(--bad)}
  .slots{display:flex;flex-wrap:wrap;gap:6px}.slots button{border:1px solid var(--line);background:var(--surface);border-radius:9px;padding:6px 10px;font-weight:650;font-size:13px;cursor:pointer;font-variant-numeric:tabular-nums}.slots button:hover,.slots button.on{background:var(--brand-soft);border-color:var(--brand);color:var(--brand-text)}
  .ap-h{display:flex;gap:14px;align-items:flex-start}.ap-h .kpi-ic{width:46px;height:46px;margin:0;background:color-mix(in srgb,var(--c) 18%,var(--surface));color:var(--c)}
  @media(max-width:699px){.cal-d{min-height:54px;padding:4px;align-items:center}.cal-d .cev{width:8px;height:8px;padding:0;border-radius:50%;border:0;background:var(--c)}.cal-d .cev>*{display:none}.cal-d .evs{display:flex;gap:3px;flex-wrap:wrap;justify-content:center}.cal-more{display:none}.cal-m>b{padding:6px 0;text-align:center;font-size:10.5px}.cal-w{grid-template-columns:44px repeat(7,110px)}.cal-bar h3{min-width:0;flex:1;font-size:16px}}
  @media(min-width:700px){.evs{display:flex;flex-direction:column;gap:3px;min-width:0}}
  `);

  const chip = (e) => `<button class="cev ${e.done ? 'done' : ''}" style="--c:${e.color}" ${data(e)} ${e.kind === 'appt' ? `draggable="true" data-drag="${esc(e.id)}"` : ''} title="${esc(`${e.time ? e.time + ' ' : ''}${e.title}${e.sub ? ' — ' + e.sub : ''}`)}">${e.time ? `<em>${e.time}</em>` : ''}<span>${esc(e.title)}</span></button>`;
  const agRow = (e) => `<button class="ag-i ${e.done ? 'done' : ''}" ${data(e)}><time>${e.time || '—'}</time><i style="background:${e.color}"></i><span class="grow"><b>${esc(e.title)}</b><small>${esc([e.time && e.end ? `${e.time}–${e.end}` : '', C.EVENT_KINDS[e.kind][0], e.sub].filter(Boolean).join(' · '))}</small></span>${e.late && e.kind !== 'leave' ? ui.badge('Gecikti', 'bad') : ''}</button>`;
  SS.agendaRow = agRow;

  function dayPanel(d, evs) {
    const free = C.freeSlots(d, 60);
    return `<div class="card pad stack"><div class="row between wrap"><h3>${U.fmtDateLong(d)}</h3><button class="btn sm soft" data-action="appt.new" data-date="${d}">${I('plus')}Randevu</button></div>
      <div class="ag">${evs.length ? evs.map(agRow).join('') : '<p class="muted">Bu gün için kayıt yok.</p>'}</div>${d >= U.today() ? `<div><p class="sub" style="margin-bottom:6px">1 saatlik boş aralıklar</p><div class="slots">${free.length ? free.filter((_, i) => i % 2 === 0).slice(0, 10).map((t) => `<button data-action="appt.new" data-date="${d}" data-time="${t}">${t}</button>`).join('') : '<span class="sub">Çalışma saatlerinde boş aralık yok</span>'}</div></div>` : ''}</div>`;
  }
  function month() {
    const s = S(), k = U.monthKey(s.date), first = monday(U.monthStart(k)), last = U.addDays(monday(U.monthEnd(k)), 6), by = U.groupBy(C.events(first, last, kindsOn()), (e) => e.date), t = U.today();
    return `<div class="grid g-21"><div class="card cal-m">${DAYS.map((d) => `<b>${d}</b>`).join('')}${U.dates(first, last).map((d) => { const ev = by[d] || []; return `<div class="cal-d ${U.monthKey(d) !== k ? 'out' : ''} ${d === t ? 'today' : ''} ${d === s.date ? 'sel' : ''} ${U.dow(d) % 6 === 0 ? 'we' : ''}" data-action="cal.day" data-date="${d}" data-drop="${d}" aria-label="${U.fmtDateLong(d)}, ${ev.length} kayıt"><span>${+d.slice(8)}</span><div class="evs">${ev.slice(0, 3).map(chip).join('')}</div>${ev.length > 3 ? `<small class="cal-more">+${ev.length - 3} kayıt</small>` : ''}</div>`; }).join('')}</div>${dayPanel(s.date, by[s.date] || [])}</div>`;
  }
  function week() {
    const s = S(), a = monday(s.date), days = U.dates(a, U.addDays(a, 6)), ev = C.events(a, days[6], kindsOn()), t = U.today(), H = 46;
    const mins = ev.filter((e) => e.time).map((e) => C.toMin(e.time)), ws = C.toMin(SS.cfg.workStart) ?? 480, we = C.toMin(SS.cfg.workEnd) ?? 1080;
    const h0 = Math.max(0, Math.floor(Math.min(ws, ...mins) / 60) - 1), h1 = Math.min(24, Math.ceil(Math.max(we, ...ev.filter((e) => e.end).map((e) => C.toMin(e.end))) / 60) + 1), hrs = Array.from({ length: h1 - h0 }, (_, i) => h0 + i), now = C.toMin(C.nowTime());
    const col = (d) => {
      const l = ev.filter((e) => e.date === d && e.time).map((e) => ({ e, s: C.toMin(e.time), f: Math.max(C.toMin(e.time) + 20, C.toMin(e.end) || 0) }));
      /* Kesişen randevular yan yana yerleşir */
      const lanes = []; l.forEach((x) => { let i = lanes.findIndex((end) => end <= x.s); if (i < 0) i = lanes.push(0) - 1; lanes[i] = x.f; x.lane = i; });
      l.forEach((x) => { const o = l.filter((y) => y.s < x.f && y.f > x.s); x.n = Math.max(...o.map((y) => y.lane)) + 1; });
      return `<div class="cal-col">${hrs.map((h) => `<div class="cal-h ${h * 60 < ws || h * 60 >= we || !(SS.cfg.workDays || []).includes(U.dow(d)) ? 'offh' : ''}" data-action="appt.new" data-date="${d}" data-time="${C.toTime(h * 60)}" data-drop="${d}" data-droph="${C.toTime(h * 60)}"></div>`).join('')}
        ${l.map((x) => `<button class="cal-b ${x.e.done ? 'done' : ''}" draggable="true" data-drag="${esc(x.e.id)}" style="--c:${x.e.color};top:${((x.s - h0 * 60) / 60) * H + 1}px;height:${Math.max(22, ((x.f - x.s) / 60) * H - 3)}px;left:calc(${(x.lane / x.n) * 100}% + 2px);width:calc(${100 / x.n}% - 5px)" ${data(x.e)}><b>${esc(x.e.title)}</b>${x.e.time}–${x.e.end}</button>`).join('')}${d === t && now >= h0 * 60 && now <= h1 * 60 ? `<i class="cal-now" style="top:${((now - h0 * 60) / 60) * H}px"></i>` : ''}</div>`;
    };
    return `<div class="card cal-w"><div class="cal-wh"></div>${days.map((d, i) => `<div class="cal-wh ${d === t ? 'today' : ''}">${DAYS[i]}<b>${+d.slice(8)}</b></div>`).join('')}
      <div class="cal-all"></div>${days.map((d) => `<div class="cal-all">${ev.filter((e) => e.date === d && !e.time).slice(0, 5).map(chip).join('')}</div>`).join('')}
      <div>${hrs.map((h) => `<div class="cal-t">${C.toTime(h * 60)}</div>`).join('')}</div>${days.map(col).join('')}</div>`;
  }
  function list() {
    const s = S(), to = U.addDays(s.date, 29), ev = C.events(s.date, to, kindsOn()), late = s.date === U.today() ? C.events(U.addDays(U.today(), -30), U.addDays(U.today(), -1), kindsOn()).filter((e) => e.late && !e.done) : [], by = U.groupBy(ev, (e) => e.date), ds = Object.keys(by).sort();
    return `<div class="stack">${late.length ? `<div class="card pad"><h3 class="neg" style="margin-bottom:6px">Geciken (${late.length})</h3><div class="ag">${late.slice(-12).map((e) => agRow(Object.assign({}, e, { sub: `${U.fmtDateShort(e.date)} · ${e.sub}` }))).join('')}</div></div>` : ''}
      ${ds.length ? ds.map((d) => `<div class="card pad"><div class="row between"><h3>${U.fmtDateLong(d)}</h3><span class="badge ${d === U.today() ? 'brand' : 'muted'}">${U.relDays(d)}</span></div><div class="ag" style="margin-top:6px">${by[d].map(agRow).join('')}</div></div>`).join('') : `<div class="card pad">${ui.empty('calendar', '30 gün içinde kayıt yok', 'Randevu verdikçe ve vadeli kayıt girdikçe burada görünür.', `<button class="btn primary" data-action="appt.new">${I('plus')}Randevu Ver</button>`)}</div>`}</div>`;
  }
  const label = () => { const s = S(); if (s.mode === 'month') return U.monthLabel(U.monthKey(s.date)); if (s.mode === 'week') { const a = monday(s.date); return `${U.fmtDateShort(a)} – ${U.fmtDateShort(U.addDays(a, 6))}`; } return `${U.fmtDateShort(s.date)} – ${U.fmtDateShort(U.addDays(s.date, 29))}`; };

  SS.views.calendar = {
    title: 'Takvim & Randevu',
    render() {
      const s = S(), t = U.today(), ap = C.scopeG('appts'), wk = U.addDays(t, 6), live = ap.filter(C.apptLive), nf = C.nextFree(60), counts = U.groupBy(C.events(U.monthStart(U.monthKey(s.date)), U.monthEnd(U.monthKey(s.date))), (e) => e.kind);
      return `<div class="page">${ui.head({ title: 'Takvim & Randevu', sub: 'Randevular, vadeler, kırımlar ve hatırlatmalar tek takvimde', actions: `${SS.exp.menu('appts')}<button class="btn" data-action="appt.slots">${I('clock')}Boş saatleri paylaş</button><button class="btn" data-action="appt.ics">${I('download')}Takvime aktar</button><button class="btn primary" data-action="appt.new">${I('plus')}Randevu Ver</button>` })}
        <div class="grid g-4 kpis">${ui.kpi({ label: 'Bugünkü randevu', value: live.filter((a) => a.date === t).length, fmt: 'num', icon: 'calendar', tone: 'brand', sub: 'bekleyen' })}${ui.kpi({ label: '7 gün içinde', value: live.filter((a) => a.date >= t && a.date <= wk).length, fmt: 'num', icon: 'clock', tone: 'info', sub: 'planlı randevu' })}
          ${ui.kpi({ label: 'Teyit bekleyen', value: live.filter((a) => a.status === 'Planlandı' && a.date >= t).length, fmt: 'num', icon: 'phone', tone: 'warn', sub: 'henüz onaylanmadı' })}${ui.kpi({ label: 'İlk boş saat', raw: nf ? nf.time : '—', icon: 'check', tone: 'ok', sub: nf ? `${U.fmtDateShort(nf.date)}, ${U.dayName(nf.date)}` : '14 gün dolu' })}</div>
        <div class="cal-bar"><button class="icon-btn" data-action="cal.nav" data-d="-1" aria-label="Önceki">${I('chevL')}</button><h3>${label()}</h3><button class="icon-btn" data-action="cal.nav" data-d="1" aria-label="Sonraki">${I('chevR')}</button><button class="btn sm" data-action="cal.today">Bugün</button><span class="grow"></span>${ui.seg('calendar', 'mode', [['month', 'Ay'], ['week', 'Hafta'], ['list', 'Ajanda']], s.mode)}</div>
        <div class="cal-l" role="group" aria-label="Takvim filtreleri">${Object.entries(C.EVENT_KINDS).filter(([k]) => k === 'appt' || counts[k] || s.off.includes(k)).map(([k, [l, c]]) => `<button class="${s.off.includes(k) ? 'off' : ''}" aria-pressed="${!s.off.includes(k)}" data-action="cal.kind" data-k="${k}"><i style="background:${c}"></i>${l}${counts[k] ? ` · ${counts[k].length}` : ''}</button>`).join('')}</div>
        ${s.mode === 'month' ? month() : s.mode === 'week' ? week() : list()}</div>`;
    },
    mount(el, id) {
      if (id && SS.store.find('appts', id)) { history.replaceState(null, '', '#/calendar'); ui.current.params = []; setTimeout(() => detail(id), 80); }
      const w = el.querySelector('.cal-w'), n = w && w.querySelector('.cal-now'); if (n) w.scrollTop = Math.max(0, n.offsetTop - 120);
    },
  };
  SS.actions['cal.nav'] = (el) => { const s = S(), d = +el.dataset.d; s.date = s.mode === 'month' ? U.addMonths(U.monthStart(U.monthKey(s.date)), d) : U.addDays(s.date, d * (s.mode === 'week' ? 7 : 30)); ui.rerender(); };
  SS.actions['cal.today'] = () => { S().date = U.today(); ui.rerender(); };
  SS.actions['cal.day'] = (el) => { S().date = el.dataset.date; ui.rerender(); };
  SS.actions['cal.kind'] = (el) => { const s = S(), k = el.dataset.k; s.off = s.off.includes(k) ? s.off.filter((x) => x !== k) : s.off.concat(k); ui.rerender(); };
  SS.actions['cal.ev'] = (el, ev) => { if (ev) ev.stopPropagation(); const f = SS.actions[el.dataset.act]; if (f) f({ dataset: { id: el.dataset.id } }, { stopPropagation() {} }); };

  /* ---------- sürükle-bırak ile erteleme (masaüstü) ---------- */
  let drag = null;
  document.addEventListener('dragstart', (e) => { const x = e.target.closest?.('[data-drag]'); if (!x) return; drag = x.dataset.drag; e.dataTransfer.effectAllowed = 'move'; try { e.dataTransfer.setData('text/plain', drag); } catch (z) { /* */ } });
  document.addEventListener('dragover', (e) => { if (!drag) return; const z = e.target.closest?.('[data-drop]'); document.querySelectorAll('.cal-d.over,.cal-h.over').forEach((o) => o !== z && o.classList.remove('over')); if (z) { e.preventDefault(); z.classList.add('over'); } });
  document.addEventListener('dragend', () => { drag = null; document.querySelectorAll('.cal-d.over,.cal-h.over').forEach((o) => o.classList.remove('over')); });
  document.addEventListener('drop', (e) => {
    const z = e.target.closest?.('[data-drop]'), a = drag && SS.store.find('appts', drag); drag = null; if (!z || !a) return; e.preventDefault();
    const old = { date: a.date, time: a.time }, nt = { date: z.dataset.drop, time: z.dataset.droph || a.time }; if (old.date === nt.date && old.time === nt.time) return;
    SS.store.upd('appts', a.id, nt); const c = C.apptConflicts(a); ui.rerender();
    ui.toast(`${U.fmtDateShort(nt.date)} ${nt.time || ''} tarihine taşındı${c.length ? ` — <b>${esc(c[0].title)}</b> ile çakışıyor` : ''}`, c.length ? 'info' : 'ok', { action: { label: 'Geri al', run: () => { SS.store.upd('appts', a.id, old); ui.rerender(); } }, ms: 6000 });
  });

  /* ---------- randevu formu ---------- */
  const people = () => U.uniq([SS.cfg.user, ...SS.D.appts.map((a) => a.owner), ...SS.D.todos.map((t) => t.assignee)].filter(Boolean));
  const contacts = () => { const m = new Map(); [...SS.D.firms.map((f) => [f.contact ? `${f.contact} (${f.name})` : f.name, f.phone]), ...SS.D.customers.map((c) => [c.name, c.phone]), ...SS.D.leads.map((l) => [l.name, l.phone])].forEach(([n, p]) => n && !m.has(n) && m.set(n, p || '')); return m; };
  function form(a, preset = {}) {
    const e = !!a, ppl = contacts(), nf = C.nextFree(60) || { date: U.today(), time: '09:00' };
    const base = { date: preset.date || nf.date, dur: 60, remind: '60', type: 'Müşteri görüşmesi', owner: SS.cfg.user, projectId: C.active() !== 'all' ? C.active() : '' };
    base.time = preset.time || (preset.date ? C.freeSlots(preset.date, 60)[0] || '09:00' : nf.time);
    const values = e ? Object.assign({}, a, { remind: String(a.remind || 0) }) : Object.assign(base, preset);
    ui.form({
      title: e ? 'Randevuyu Düzenle' : 'Yeni Randevu', values, wide: true,
      fields: [
        { name: 'title', label: 'Konu', required: true, placeholder: 'ör. A-12 daire gösterimi' }, { name: 'type', label: 'Tür', type: 'select', options: Object.keys(TYPES) }, { name: 'projectId', label: 'Şantiye', type: 'select', options: [['', 'Genel'], ...ui.projOpts()] },
        { name: 'person', label: 'Görüşülecek kişi / firma', type: 'list', options: [...ppl.keys()], half: true }, { name: 'phone', label: 'Telefon', type: 'tel' },
        { name: 'date', label: 'Tarih', type: 'date', required: true }, { name: 'time', label: 'Saat', type: 'time', required: true }, { name: 'dur', label: 'Süre', type: 'select', options: DUR }, { name: 'owner', label: 'Sorumlu', type: 'list', options: people(), half: true },
        { type: 'html', name: '_s', html: '<div class="live-box" style="margin:0" data-slotbox></div>' },
        { name: 'place', label: 'Yer', placeholder: 'ör. Satış ofisi', half: true }, { name: 'remind', label: 'Hatırlatma', type: 'select', options: REM },
        ...(e ? [{ name: 'status', label: 'Durum', type: 'select', options: SS.C.apptStatus }] : [{ name: 'freq', label: 'Tekrar', type: 'select', options: [['', 'Tek sefer'], ['day', 'Her gün'], ['week', 'Her hafta'], ['week2', 'İki haftada bir'], ['month', 'Her ay']] }, { name: 'count', label: 'Tekrar sayısı', type: 'number', min: 1, max: 52, step: 1, value: 4 }]),
        { name: 'note', label: 'Not', type: 'textarea', rows: 2 },
      ],
      onInput(v, api, f) {
        if (v.person !== api._p) { api._p = v.person; const ph = ppl.get(v.person); if (ph && !f.elements.phone.value) f.elements.phone.value = ph; }
        const cf = f.querySelector('[data-fld="count"]'); if (cf) cf.style.display = v.freq ? '' : 'none';
        const box = f.querySelector('[data-slotbox]'); if (!v.date) { box.innerHTML = '<span class="sub">Tarih seçince boş saatler görünür.</span>'; return; }
        const dur = +v.dur || 60, cs = v.time ? C.apptConflicts({ id: e ? a.id : '', date: v.date, time: v.time, dur, owner: v.owner }) : [], sl = C.freeSlots(v.date, dur, { owner: v.owner });
        box.innerHTML = `${cs.length ? `<p class="neg strong" style="margin-bottom:8px">${I('alert')} Çakışma: ${cs.map((c) => `${c.time}–${C.apptEnd(c)} ${esc(c.title)}`).join(', ')}</p>` : ''}<p class="sub" style="margin-bottom:6px">${U.fmtDateLong(v.date)} — boş saatler</p><div class="slots">${sl.length ? sl.slice(0, 16).map((t) => `<button type="button" data-slot="${t}" class="${t === v.time ? 'on' : ''}">${t}</button>`).join('') : '<span class="sub">Çalışma saatleri içinde boş yer yok (Ayarlar’dan saatleri değiştirebilirsiniz).</span>'}</div>`;
      },
      mount(el, api, f) { f.addEventListener('click', (ev) => { const b = ev.target.closest('[data-slot]'); if (b) { f.elements.time.value = b.dataset.slot; f.dispatchEvent(new Event('input', { bubbles: true })); } }); },
      danger: e ? { label: 'Sil', onClick: (api) => remove(a, api) } : null,
      onSubmit(v) {
        const d = { title: v.title, type: v.type, projectId: v.projectId, person: v.person, phone: v.phone, date: v.date, time: v.time, dur: +v.dur || 60, owner: v.owner, place: v.place, remind: +v.remind || 0, note: v.note };
        ['leadId', 'customerId', 'ticketId', 'firmId'].forEach((k) => { if (values[k]) d[k] = values[k]; });
        if (e) { SS.store.upd('appts', a.id, Object.assign(d, { status: v.status })); ui.rerender(); ui.toast('Randevu güncellendi'); return; }
        const ds = C.repeatDates(v.date, v.freq, v.freq ? v.count || 4 : 1), sid = ds.length > 1 ? U.id('sr') : ''; let first, clash = 0;
        ds.forEach((x) => { const o = Object.assign({}, d, { date: x, status: 'Planlandı', created: U.today(), seriesId: sid }); if (C.apptConflicts(Object.assign({ id: '-' }, o)).length) clash++; const r = SS.store.add('appts', o, 'ap'); first = first || r; });
        if (d.leadId) { const l = SS.store.find('leads', d.leadId); if (l) { (l.log = l.log || []).push({ id: U.id('g'), date: U.today(), type: 'Randevu', text: `${U.fmtDate(d.date)} ${d.time} · ${d.title}` }); if (['Yeni', 'Görüşüldü'].includes(l.stage)) l.stage = 'Randevu'; l.nextDate = d.date; l.nextAction = d.title; SS.store.save(); } }
        if (d.ticketId) { const t = SS.store.find('tickets', d.ticketId); if (t) SS.store.upd('tickets', t.id, { status: t.status === 'Açık' ? 'Planlandı' : t.status, due: d.date }); }
        S().date = v.date; ui.rerender(); if (d.remind) askNotify();
        ui.toast(`${ds.length > 1 ? ds.length + ' randevu oluşturuldu' : 'Randevu oluşturuldu'}${clash ? ` · ${clash} tanesi başka randevuyla çakışıyor` : ''}`, clash ? 'info' : 'ok', d.phone && !clash ? { action: { label: 'WhatsApp ile bildir', run: () => ui.share(msg(first), first.phone) }, ms: 7000 } : {});
      },
    });
  }
  async function remove(a, api) {
    const later = a.seriesId ? SS.D.appts.filter((x) => x.seriesId === a.seriesId && x.date >= a.date) : [];
    if (later.length > 1) {
      ui.sheet({ title: 'Tekrarlayan randevu', cls: 'small', noFocus: true, body: `<p class="confirm-p">Bu randevu bir serinin parçası. Hangisi silinsin?</p>`, footer: `<button class="btn ghost" data-sheet-close>Vazgeç</button><button class="btn" data-x="1">Yalnızca bu</button><button class="btn danger" data-x="n">Bu ve sonrakiler (${later.length})</button>`,
        mount(b, sh) { sh.el.addEventListener('click', (ev) => { const x = ev.target.closest('[data-x]'); if (!x) return; if (SS.undo) SS.undo.arm(); const ids = new Set(x.dataset.x === '1' ? [a.id] : later.map((y) => y.id)); SS.D.appts = SS.D.appts.filter((y) => !ids.has(y.id)); SS.store.save(); sh.close(); api && api.close(); ui.rerender(); ui.toast(`${ids.size} randevu silindi`, 'info'); }); } });
      return;
    }
    if (await ui.confirm({ title: 'Randevu silinsin mi?', text: esc(a.title) })) { SS.store.del('appts', a.id); api && api.close(); ui.rerender(); ui.toast('Randevu silindi', 'info'); }
  }
  const msg = (a, kind) => `Merhaba${a.person ? ' ' + a.person.replace(/ \(.*/, '') : ''},\n\n${kind === 'rem' ? 'Randevunuzu hatırlatmak isteriz:' : 'Randevunuz oluşturulmuştur:'}\n📅 ${U.fmtDateLong(a.date)}${a.time ? `\n🕐 ${a.time} – ${C.apptEnd(a)}` : ''}\n📌 ${a.title}${a.place ? `\n📍 ${a.place}` : ''}\n\n${kind === 'rem' ? 'Uygun olmazsa lütfen bilgi veriniz.' : 'Teyit etmeniz rica olunur.'}\n${[SS.cfg.user, SS.cfg.company].filter(Boolean).join(' · ')}`;

  /* ---------- randevu kartı ---------- */
  function detail(id) {
    const a = SS.store.find('appts', id); if (!a) return; const t = TYPES[a.type] || TYPES['Diğer'], cf = C.apptLive(a) ? C.apptConflicts(a) : [], btn = (act, ic, l, cls = '') => `<button class="btn ${cls}" data-action="${act}" data-id="${a.id}" data-sheet-close>${I(ic)}${l}</button>`;
    const kv = [['Kişi', a.person], ['Telefon', a.phone], ['Yer', a.place], ['Sorumlu', a.owner], ['Şantiye', a.projectId ? ui.projectName(a.projectId) : 'Genel'], ['Hatırlatma', (REM.find((r) => +r[0] === +(a.remind || 0)) || [])[1]]].filter((x) => x[1]);
    ui.sheet({ title: 'Randevu', side: true, noFocus: true, headExtra: `<button class="btn sm ghost" data-action="appt.edit" data-id="${a.id}" data-sheet-close>${I('edit')}Düzenle</button>`,
      body: `<div class="stack"><div class="ap-h" style="--c:${t.c}"><span class="kpi-ic">${I(t.i)}</span><div><h3>${esc(a.title)}</h3><p class="muted">${U.fmtDateLong(a.date)}${a.time ? ` · ${a.time}–${C.apptEnd(a)}` : ''}</p><div class="row wrap" style="margin-top:6px">${ui.badge(a.status, TONE[a.status])}${ui.badge(a.type)}${a.seriesId ? ui.badge('Tekrarlayan', 'info') : ''}</div></div></div>
        ${cf.length ? `<div class="banner bad">${I('alert')}<span>Aynı saatte: ${cf.map((c) => esc(c.title)).join(', ')}</span></div>` : ''}<dl class="kv">${kv.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${a.note ? `<p>${esc(a.note)}</p>` : ''}${a.result ? `<div class="live-box"><b>Sonuç</b><p>${esc(a.result)}</p></div>` : ''}
        ${a.phone ? `<div class="row wrap"><a class="btn" href="tel:${esc(a.phone.replace(/[^\d+]/g, ''))}">${I('phone')}Ara</a>${btn('appt.wa', 'send', 'WhatsApp bildir')}${C.apptLive(a) ? btn('appt.rem', 'bell', 'Hatırlat') : ''}</div>` : ''}
        ${C.apptLive(a) ? `<div class="row wrap">${a.status === 'Planlandı' ? btn('appt.ok', 'check', 'Teyit edildi', 'soft') : ''}${btn('appt.gate', 'gate', 'Geldi · kapı kaydı')}${btn('appt.ics', 'download', '.ics')}</div>` : ''}</div>`,
      footer: C.apptLive(a) ? `${btn('appt.cancel', 'x', 'İptal et', 'danger-ghost left')}${btn('appt.miss', 'user', 'Gelmedi')}${btn('appt.done', 'check', 'Tamamlandı', 'primary')}` : `${btn('appt.reopen', 'undo', 'Yeniden aç')}` });
  }
  const setSt = (el, status, m) => { SS.store.upd('appts', el.dataset.id, { status }); ui.rerender(); ui.toast(m); };
  Object.assign(SS.actions, {
    'appt.new': (el) => { const d = (el && el.dataset) || {}; let p = {}; try { p = d.preset ? JSON.parse(d.preset) : {}; } catch (x) { /* */ } if (d.date) p.date = d.date; if (d.time) p.time = d.time; form(null, p); },
    'appt.open': (el) => detail(el.dataset.id), 'appt.edit': (el) => form(SS.store.find('appts', el.dataset.id)),
    'appt.wa': (el) => { const a = SS.store.find('appts', el.dataset.id); ui.share(msg(a), a.phone); }, 'appt.rem': (el) => { const a = SS.store.find('appts', el.dataset.id); ui.share(msg(a, 'rem'), a.phone); },
    'appt.ok': (el) => setSt(el, 'Onaylandı', 'Randevu teyit edildi'), 'appt.miss': (el) => setSt(el, 'Gelmedi', 'Gelmedi olarak işaretlendi'), 'appt.cancel': (el) => setSt(el, 'İptal', 'Randevu iptal edildi'), 'appt.reopen': (el) => setSt(el, 'Planlandı', 'Randevu yeniden açıldı'),
    'appt.gate': (el) => { const a = SS.store.find('appts', el.dataset.id); SS.actions['visit.in']({ dataset: { preset: JSON.stringify({ name: (a.person || '').replace(/ \(.*/, ''), phone: a.phone || '', purpose: a.title, host: a.owner || '', apptId: a.id, projectId: a.projectId }) } }); },
    'appt.done': (el) => {
      const a = SS.store.find('appts', el.dataset.id);
      ui.form({ title: 'Randevu sonucu', cls: 'small', submit: 'Tamamla', fields: [{ name: 'result', label: 'Ne konuşuldu / sonuç', type: 'textarea', rows: 3 }, { name: 'next', label: 'Sonraki adım (göreve eklenir)', placeholder: 'ör. teklifi gönder' }, { name: 'due', label: 'Görev tarihi', type: 'date', value: U.addDays(U.today(), 1), full: true }],
        onSubmit(v) { SS.store.upd('appts', a.id, { status: 'Tamamlandı', result: v.result }); if (v.next) SS.store.add('todos', { projectId: a.projectId || '', title: v.next, due: v.due || '', priority: 'Orta', status: 'Açık', created: U.today(), note: `Randevu: ${a.title}`, assignee: a.owner || '' }, 'k');
          const l = a.leadId && SS.store.find('leads', a.leadId); if (l) { (l.log = l.log || []).push({ id: U.id('g'), date: U.today(), type: 'Görüşme', text: v.result || a.title }); SS.store.save(); }
          ui.rerender(); ui.toast(v.next ? 'Randevu tamamlandı, görev eklendi' : 'Randevu tamamlandı'); } });
    },
    'appt.ics': (el) => { const id = el && el.dataset && el.dataset.id, l = id ? [SS.store.find('appts', id)] : C.scopeG('appts').filter((a) => a.date >= U.today() && C.apptLive(a)); if (!l.length) return ui.toast('Aktarılacak ileri tarihli randevu yok', 'info'); ui.download(id ? 'randevu.ics' : `santiye-takvim-${U.today()}.ics`, new Blob([C.ics(l)], { type: 'text/calendar;charset=utf-8' })); ui.toast(`${l.length} randevu takvim dosyasına yazıldı`); },
    'appt.slots': () => {
      const ds = []; for (let i = 0; ds.length < 5 && i < 21; i++) { const d = U.addDays(U.today(), i), s = C.freeSlots(d, 60).filter((_, k) => k % 2 === 0).slice(0, 6); if (s.length) ds.push(`• ${U.fmtDateShort(d)} ${U.dayName(d)}: ${s.join(', ')}`); }
      const text = ds.length ? `Merhaba, görüşme için uygun olduğumuz saatler:\n\n${ds.join('\n')}\n\nSize uyan gün ve saati yazarsanız randevunuzu oluşturalım.\n${[SS.cfg.user, SS.cfg.company].filter(Boolean).join(' · ')}` : 'Önümüzdeki günlerde boş saat bulunmuyor.';
      ui.form({ title: 'Boş saatleri paylaş', submit: 'Paylaş', values: { text }, fields: [{ name: 'text', label: 'Mesaj (düzenleyebilirsiniz)', type: 'textarea', rows: 11 }, { name: 'phone', label: 'Telefon (isteğe bağlı)', type: 'tel', full: true }], onSubmit(v) { ui.share(v.text, v.phone); } });
    },
  });

  /* ---------- hatırlatmalar: uygulama açıkken bildirim + ses (kapalıyken telefon takvimi için .ics kullanın) ---------- */
  const askNotify = () => { try { if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* */ } };
  const RK = 'santiyesefi.remind.v1';
  function tick() {
    if (!SS.D || !SS.D.appts || !document.getElementById('toasts')) return; let sent; try { sent = JSON.parse(localStorage.getItem(RK) || '{}'); } catch (e) { sent = {}; }
    const now = Date.now(); let ch = false;
    SS.D.appts.forEach((a) => {
      if (!a.remind || !a.time || !C.apptLive(a)) return; const [y, m, d] = a.date.split('-').map(Number), at = new Date(y, m - 1, d, 0, C.toMin(a.time)).getTime(), key = `${a.id}|${a.date}|${a.time}`;
      if (sent[key] || now < at - a.remind * 6e4 || now > at + 5 * 6e4) return; sent[key] = now; ch = true;
      const mn = Math.round((at - now) / 6e4), when = mn <= 1 ? 'şimdi' : mn < 90 ? `${mn} dk sonra` : `${U.relDays(a.date)} ${a.time}`;
      ui.toast(`<b>${esc(a.title)}</b> · ${when}`, 'info', { action: { label: 'Aç', run: () => detail(a.id) }, ms: 15000 }); SS.sound.ok();
      try { if (!(SS.push && SS.push.on) && 'Notification' in window && Notification.permission === 'granted') { const n = new Notification(a.title, { body: `${when}${a.person ? ' · ' + a.person : ''}${a.place ? ' · ' + a.place : ''}`, icon: 'icons/icon-192.png', tag: key }); n.onclick = () => { window.focus(); detail(a.id); }; } } catch (e) { /* bazı mobil tarayıcılar yalnızca servis çalışanından izin verir */ }
    });
    if (ch) { Object.keys(sent).forEach((k) => { if (now - sent[k] > 6048e5) delete sent[k]; }); try { localStorage.setItem(RK, JSON.stringify(sent)); } catch (e) { /* */ } }
  }
  setInterval(tick, 30000); setTimeout(tick, 4000); SS.apptTick = tick;

  SS.reports.appts = () => { const t = U.today(), l = C.scopeG('appts').filter((a) => a.date >= U.addDays(t, -30)).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)); return { title: 'Randevu Listesi', project: C.active() === 'all' ? 'Tüm şantiyeler' : ui.projectName(C.active()), meta: [['Kapsam', 'Son 30 gün ve sonrası'], ['Kayıt', String(l.length)]], sections: [{ heading: 'Randevular', cols: ['Tarih', 'Saat', 'Konu', 'Tür', 'Kişi', 'Telefon', 'Sorumlu', 'Durum'].map((h) => ({ h })), rows: l.map((a) => [U.fmtDate(a.date), a.time ? `${a.time}–${C.apptEnd(a)}` : '', a.title, a.type, a.person || '', a.phone || '', a.owner || '', a.status]) }] }; };
})();
