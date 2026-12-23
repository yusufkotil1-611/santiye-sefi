/* E-Sefim — ek hesap motorları (DOM'suz; Node'da test edilir):
   birleşik takvim, randevu çakışması / boş saat, kasa, çek-senet, sabit gider, nakit planı,
   personel belge geçerliliği, izin hakkı, zimmet, risk puanı, kazasız gün, teklif toplamları. */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc;

  /* ---------- sabitler ---------- */
  Object.assign(SS.C, {
    apptTypes: {
      'Müşteri görüşmesi': { i: 'user', c: 'var(--s1)' }, 'Daire gösterimi': { i: 'home', c: 'var(--s7)' }, 'Tedarikçi / taşeron': { i: 'users', c: 'var(--s2)' },
      'Yapı denetim': { i: 'shield', c: 'var(--s6)' }, 'Resmi kurum': { i: 'file', c: 'var(--s6)' }, 'Teslimat': { i: 'truck', c: 'var(--s4)' },
      'Beton dökümü': { i: 'cube', c: 'var(--s3)' }, 'Servis / arıza': { i: 'wrench', c: 'var(--s5)' }, 'Toplantı': { i: 'note', c: 'var(--s1)' }, 'Diğer': { i: 'calendar', c: 'var(--muted)' },
    },
    apptStatus: ['Planlandı', 'Onaylandı', 'Tamamlandı', 'Gelmedi', 'İptal'],
    apptTone: { Planlandı: 'info', Onaylandı: 'brand', Tamamlandı: 'ok', Gelmedi: 'warn', İptal: 'muted' },
    leadStages: ['Yeni', 'Görüşüldü', 'Randevu', 'Teklif', 'Kazanıldı', 'Kaybedildi'],
    leadSources: ['Tavsiye', 'Tabela / saha', 'İnternet ilanı', 'Sosyal medya', 'Emlakçı', 'Eski müşteri', 'Diğer'],
    ticketStatus: ['Açık', 'Planlandı', 'Devam Ediyor', 'Çözüldü'],
    ticketCats: ['Su / tesisat', 'Elektrik', 'Boya / alçı', 'Kapı / pencere', 'Seramik / zemin', 'Isıtma / klima', 'Asansör', 'Ortak alan', 'Diğer'],
    /* Süreler yalnızca formdaki ÖNERİ değeridir (ay); 0 = süresiz. Kullanıcı belgedeki tarihi girer. */
    certTypes: { 'İSG eğitimi': 12, 'Sağlık raporu': 12, 'SGK işe giriş': 0, 'Mesleki yeterlilik (MYK)': 60, 'Yüksekte çalışma eğitimi': 12, 'Operatör belgesi': 60, 'İlk yardım sertifikası': 36, 'Ehliyet / SRC': 60, 'İş sözleşmesi': 0, 'Diğer': 0 },
    leaveTypes: ['Yıllık izin', 'Rapor', 'Mazeret', 'Ücretsiz izin'],
    assetCats: ['Elektrikli alet', 'El aleti', 'Ölçüm cihazı', 'KKD', 'İskele / kalıp', 'Telsiz / telefon', 'Bilgisayar / ofis', 'Diğer'],
    incTypes: ['İş kazası', 'Ramak kala', 'Maddi hasar', 'Çevre olayı'],
    letterKinds: ['Yazı', 'Dilekçe', 'Tutanak', 'İhtarname', 'Ruhsat / izin', 'Yapı denetim', 'Fatura / irsaliye', 'Proje / revizyon', 'Diğer'],
  });

  const active = () => C.active();
  const inProj = (x) => active() === 'all' || !x.projectId || x.projectId === active();
  /* Şantiyesi belli olmayan (genel) kayıtlar her şantiye görünümünde listelenir */
  C.scopeG = (coll) => SS.D[coll].filter(inProj);

  /* ---------- saat yardımcıları ---------- */
  const toMin = (C.toMin = (t) => { const m = /^(\d{1,2}):(\d{2})/.exec(t || ''); return m ? +m[1] * 60 + +m[2] : null; });
  const toTime = (C.toTime = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
  C.nowTime = () => { const d = new Date(); return toTime(d.getHours() * 60 + d.getMinutes()); };
  C.apptEnd = (a) => { const s = toMin(a.time); return s == null ? '' : toTime(Math.min(1439, s + (a.dur || 60))); };

  /* ---------- randevu ---------- */
  C.apptLive = (a) => !['İptal', 'Tamamlandı', 'Gelmedi'].includes(a.status);
  const ownerKey = (a) => U.norm(a.owner || SS.cfg.user || '');
  /* Aynı sorumluya ait, aynı gün saatleri kesişen (iptal edilmemiş) randevular */
  C.apptConflicts = (a, ignoreId) => {
    const s = toMin(a.time); if (s == null || !a.date) return [];
    const e = s + (a.dur || 60);
    return SS.D.appts.filter((x) => x.id !== (ignoreId || a.id) && x.date === a.date && !['İptal', 'Gelmedi'].includes(x.status) && x.time && ownerKey(x) === ownerKey(a) && toMin(x.time) < e && toMin(x.time) + (x.dur || 60) > s);
  };
  /* Çalışma saatleri içinde boş aralıklar; bugün için geçmiş saatler elenir */
  C.freeSlots = (date, dur = 60, { owner = '', step = 30, now = null } = {}) => {
    if (!(SS.cfg.workDays || []).includes(U.dow(date))) return [];
    const ws = toMin(SS.cfg.workStart) ?? 480, we = toMin(SS.cfg.workEnd) ?? 1080, out = [];
    const min = date === U.today() ? (now ?? toMin(C.nowTime())) : date < U.today() ? 1440 : 0;
    for (let t = ws; t + dur <= we; t += step) if (t > min && !C.apptConflicts({ date, time: toTime(t), dur, owner }).length) out.push(toTime(t));
    return out;
  };
  C.nextFree = (dur = 60, opt = {}, days = 14) => { for (let i = 0; i < days; i++) { const d = U.addDays(U.today(), i), s = C.freeSlots(d, dur, opt); if (s.length) return { date: d, time: s[0] }; } return null; };
  /* Tekrarlayan randevu tarihleri */
  C.repeatDates = (start, freq, count) => {
    const n = Math.max(1, Math.min(52, count || 1)), out = [];
    for (let i = 0; i < n; i++) out.push(freq === 'day' ? U.addDays(start, i) : freq === 'week' ? U.addDays(start, i * 7) : freq === 'week2' ? U.addDays(start, i * 14) : freq === 'month' ? U.addMonths(start, i) : start);
    return freq ? out : [start];
  };

  /* ---------- birleşik takvim ----------
     Her modülün tarihli kayıtları tek listede: { id, kind, date, time, end, title, sub, color, icon, done, late, action, data, route } */
  C.EVENT_KINDS = {
    appt: ['Randevu', 'var(--s1)'], todo: ['Görev', 'var(--s7)'], pay: ['Ödeme', 'var(--s2)'], recv: ['Tahsilat', 'var(--s3)'], cheque: ['Çek / senet', 'var(--s5)'],
    concrete: ['Beton kırımı', 'var(--s6)'], order: ['Malzeme ihtiyacı', 'var(--s4)'], contract: ['Sözleşme bitişi', 'var(--bad)'], machine: ['Makine bakımı', 'var(--warn)'],
    cert: ['Belge bitişi', 'var(--bad)'], leave: ['İzin', 'var(--muted)'], ticket: ['Servis', 'var(--s5)'], letter: ['Evrak cevabı', 'var(--info)'], follow: ['Müşteri takibi', 'var(--s7)'],
  };
  C.events = (from, to, kinds) => {
    const D = SS.D, today = U.today(), out = [], on = (k) => !kinds || kinds.includes(k), hit = (d) => d && d >= from && d <= to;
    const put = (kind, date, o) => out.push(Object.assign({ kind, date, time: '', color: C.EVENT_KINDS[kind][1], late: !o.done && date < today }, o));
    if (on('appt')) D.appts.filter((a) => hit(a.date) && inProj(a) && a.status !== 'İptal').forEach((a) => { const t = SS.C.apptTypes[a.type] || SS.C.apptTypes['Diğer']; put('appt', a.date, { id: a.id, time: a.time || '', end: C.apptEnd(a), title: a.title, sub: [a.person, a.place].filter(Boolean).join(' · '), icon: t.i, color: t.c, done: !C.apptLive(a), action: 'appt.open' }); });
    if (on('todo')) D.todos.filter((t) => hit(t.due) && inProj(t)).forEach((t) => put('todo', t.due, { id: t.id, title: t.title, sub: t.assignee || '', icon: 'check', done: !C.todoOpen(t), action: 'todo.edit' }));
    if (on('pay')) {
      C.expenses().filter((e) => e.status !== 'Ödendi' && hit(e.dueDate)).forEach((e) => put('pay', e.dueDate, { id: e.id, title: `${e.desc}`, sub: U.money(e.amount), amount: -e.amount, icon: 'receipt', action: 'exp.edit' }));
      C.recurFuture(from, to).forEach((r) => put('pay', r.date, { id: r.r.id, title: r.r.desc, sub: `${U.money(r.r.amount)} · sabit gider`, amount: -r.r.amount, icon: 'refresh', route: 'cash' }));
    }
    if (on('recv')) C.installments().filter((p) => !p.paid && hit(p.due)).forEach((p) => put('recv', p.due, { id: p.unit.id, title: `Taksit: ${(p.customer || {}).name || p.unit.no}`, sub: U.money(p.amount), amount: p.amount, icon: 'tag', action: 'unit.open' }));
    if (on('cheque')) C.scopeG('cheques').filter((c) => C.chequeOpen(c) && hit(c.due)).forEach((c) => put('cheque', c.due, { id: c.id, title: `${c.kind} · ${C.chequeParty(c)}`, sub: `${c.dir === 'alinan' ? 'Tahsil' : 'Ödeme'} ${U.money(c.amount)}`, amount: c.dir === 'alinan' ? c.amount : -c.amount, icon: 'wallet', action: 'chq.edit' }));
    if (on('concrete')) C.scope('concrete').forEach((c) => C.concreteTests(c).filter((t) => !t.done && hit(t.due)).forEach((t) => put('concrete', t.due, { id: c.id, title: `${t.day}. gün kırımı: ${c.element}`, sub: c.cls, icon: 'cube', action: 'concrete.edit' })));
    if (on('order')) C.scope('orders').filter((o) => C.orderOpen(o) && hit(o.needBy)).forEach((o) => put('order', o.needBy, { id: o.id, title: o.item, sub: `${U.num(o.qty, o.qty % 1 ? 1 : 0)} ${o.unit || ''} · ${o.status}`, icon: 'cart', action: 'order.edit' }));
    if (on('contract')) C.scope('contracts').filter((c) => c.status === 'Aktif' && hit(c.end)).forEach((c) => put('contract', c.end, { id: c.id, title: `Bitiyor: ${c.title}`, sub: 'Sözleşme', icon: 'file', route: 'contracts' }));
    if (on('machine')) C.scope('machines').filter((m) => hit(m.nextServiceDate)).forEach((m) => put('machine', m.nextServiceDate, { id: m.id, title: `Bakım: ${m.name}`, sub: m.plate || '', icon: 'wrench', route: 'machines' }));
    if (on('cert')) C.certList().filter((c) => c.until && hit(c.until)).forEach((c) => put('cert', c.until, { id: c.id, title: `${c.type} bitiyor`, sub: C.workerName(c.workerId), icon: 'shield', action: 'cert.edit' }));
    if (on('leave')) C.leaveList().filter((l) => l.status !== 'Reddedildi' && l.from <= to && l.to >= from).forEach((l) => U.dates(l.from < from ? from : l.from, l.to > to ? to : l.to).forEach((d) => put('leave', d, { id: l.id, title: `${C.workerName(l.workerId)} · ${l.type}`, sub: l.status, icon: 'sun', done: true, action: 'leave.edit' })));
    if (on('ticket')) C.scopeG('tickets').filter((t) => t.status !== 'Çözüldü' && hit(t.due)).forEach((t) => put('ticket', t.due, { id: t.id, title: t.title, sub: `${t.name || ''} · servis`, icon: 'wrench', action: 'tkt.edit' }));
    if (on('letter')) C.scopeG('letters').filter((l) => l.status === 'Açık' && hit(l.due)).forEach((l) => put('letter', l.due, { id: l.id, title: `Cevap: ${l.subject}`, sub: l.party || '', icon: 'file', action: 'ltr.edit' }));
    if (on('follow')) C.scopeG('leads').filter((l) => C.leadOpen(l) && hit(l.nextDate)).forEach((l) => put('follow', l.nextDate, { id: l.id, title: `Ara: ${l.name}`, sub: l.nextAction || l.stage, icon: 'phone', action: 'lead.open' }));
    return out.sort((a, b) => a.date.localeCompare(b.date) || (a.time || '99').localeCompare(b.time || '99') || a.title.localeCompare(b.title, 'tr'));
  };

  /* Takvim dosyası (.ics): Google / Apple / Outlook takvimine aktarım. Saatler yerel ("floating") yazılır. */
  C.ics = (appts) => {
    const e = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
    const enc = new TextEncoder();
    const fold = (l) => { let out = '', n = 0; for (const ch of l) { const b = enc.encode(ch).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += ch; n += b; } return out; };
    const dt = (d, t) => d.replace(/-/g, '') + 'T' + t.replace(':', '') + '00', stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//E-Sefim//Takvim//TR', 'CALSCALE:GREGORIAN'];
    appts.forEach((a) => {
      L.push('BEGIN:VEVENT', `UID:${a.id}@santiye-sefi`, `DTSTAMP:${stamp}`);
      if (a.time) L.push(`DTSTART:${dt(a.date, a.time)}`, `DTEND:${dt(a.date, C.apptEnd(a))}`); else L.push(`DTSTART;VALUE=DATE:${a.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${U.addDays(a.date, 1).replace(/-/g, '')}`);
      L.push(`SUMMARY:${e(a.title)}`); if (a.place) L.push(`LOCATION:${e(a.place)}`);
      const d = [a.person && `Kişi: ${a.person}`, a.phone && `Tel: ${a.phone}`, a.note].filter(Boolean).join('\n'); if (d) L.push(`DESCRIPTION:${e(d)}`);
      L.push(`STATUS:${a.status === 'İptal' ? 'CANCELLED' : a.status === 'Onaylandı' ? 'CONFIRMED' : 'TENTATIVE'}`);
      if (a.time && a.remind) L.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${e(a.title)}`, `TRIGGER:-PT${a.remind}M`, 'END:VALARM');
      L.push('END:VEVENT');
    });
    L.push('END:VCALENDAR'); return L.map(fold).join('\r\n') + '\r\n';
  };

  /* ---------- müşteri adayı / servis ---------- */
  C.leadOpen = (l) => !['Kazanıldı', 'Kaybedildi'].includes(l.stage);
  C.leadStats = () => {
    const l = C.scopeG('leads'), won = l.filter((x) => x.stage === 'Kazanıldı').length, lost = l.filter((x) => x.stage === 'Kaybedildi').length, open = l.filter(C.leadOpen);
    return { total: l.length, open: open.length, won, lost, rate: won + lost ? (won / (won + lost)) * 100 : null, due: open.filter((x) => x.nextDate && x.nextDate <= U.today()), value: U.sum(open, (x) => x.budget) };
  };
  const nextNo = (coll, pre) => pre + String(Math.max(0, ...SS.D[coll].map((o) => parseInt(String(o.no || '').split('-').pop(), 10) || 0)) + 1).padStart(3, '0');
  C.nextNo = nextNo;

  /* ---------- teklif ---------- */
  C.quoteCalc = (q) => {
    const items = q.items || [], sub = U.round2(U.sum(items, (i) => (i.qty || 0) * (i.price || 0))), cost = U.round2(U.sum(items, (i) => (i.qty || 0) * (i.cost || 0)));
    const disc = U.round2((sub * U.clamp(q.discount || 0, 0, 100)) / 100), net = U.round2(sub - disc), kdv = U.round2((net * (q.kdv || 0)) / 100);
    /* Maliyeti girilmemiş kalem varsa kâr hesabı yanıltıcı olur → null */
    const full = items.length > 0 && items.every((i) => !(i.qty * i.price) || i.cost > 0);
    return { sub, disc, net, kdv, total: U.round2(net + kdv), cost, profit: full ? U.round2(net - cost) : null, margin: full && net ? ((net - cost) / net) * 100 : null };
  };
  C.quoteStatus = (q) => (q.status === 'Gönderildi' && q.validUntil && q.validUntil < U.today() ? 'Süresi doldu' : q.status);
  /* Alınan tekliflerin karşılaştırması: kalem bazında en düşük, eksik kalemli teklif "tam" sayılmaz */
  C.bidCompare = (b) => {
    const items = b.items || [], offers = (b.offers || []).map((o) => {
      const miss = items.filter((i) => !((o.prices || {})[i.id] > 0)).length, k = o.kdvIncl ? 1 / (1 + (b.kdv ?? 20) / 100) : 1;
      return { o, unit: (id) => ((o.prices || {})[id] > 0 ? U.round2(o.prices[id] * k) : null), miss, total: U.round2(U.sum(items, (i) => (i.qty || 0) * ((o.prices || {})[i.id] || 0) * k) + (o.freight || 0)) };
    });
    const full = offers.filter((x) => !x.miss && items.length).sort((x, y) => x.total - y.total), best = full[0] || null;
    const low = {}; items.forEach((i) => { const v = offers.map((x) => x.unit(i.id)).filter((x) => x != null); low[i.id] = v.length ? Math.min(...v) : null; });
    return { offers, best, low, spread: full.length > 1 ? full[full.length - 1].total - full[0].total : 0, mix: items.every((i) => low[i.id] != null) && items.length ? U.round2(U.sum(items, (i) => i.qty * low[i.id])) : null };
  };

  /* ---------- kasa ---------- */
  C.cashBalance = (until) => U.round2(U.sum(C.scope('cash').filter((x) => !until || x.date <= until), (x) => (x.type === 'giris' ? x.amount : -x.amount)));
  /* ---------- çek / senet ---------- */
  C.chequeOpen = (c) => ['Portföyde', 'Verildi'].includes(c.status);
  C.chequeParty = (c) => c.party || (C.firm(c.firmId) || {}).name || '—';
  /* ---------- sabit giderler ---------- */
  const recDate = (r, mk) => { const last = +U.monthEnd(mk).slice(8); return `${mk}-${String(Math.min(r.day || 1, last)).padStart(2, '0')}`; };
  const recMonths = (r, toKey) => { const out = []; let k = U.monthKey(r.start); for (let i = 0; i < 240 && k <= toKey; i++) { out.push(k); k = U.monthKey(U.addMonths(k + '-01', 1)); } return out; };
  const recActive = (r) => r.active !== false && r.start && inProj(r);
  /* Tarihi gelmiş ama henüz harcamaya işlenmemiş dönemler */
  C.recurDue = () => { const t = U.today(); return SS.D.recurring.filter(recActive).flatMap((r) => recMonths(r, U.monthKey(t)).filter((k) => !(r.done || []).includes(k)).map((k) => ({ r, month: k, date: recDate(r, k) })).filter((x) => x.date <= t && x.date >= r.start && (!r.end || x.date <= r.end))); };
  C.recurFuture = (from, to) => { const t = U.today(); return SS.D.recurring.filter(recActive).flatMap((r) => recMonths(r, U.monthKey(to)).filter((k) => !(r.done || []).includes(k)).map((k) => ({ r, month: k, date: recDate(r, k) })).filter((x) => x.date > t && x.date >= from && x.date <= to && x.date >= r.start && (!r.end || x.date <= r.end))); };

  /* ---------- nakit planı (haftalık) ----------
     Yalnızca tarihi belli kalemler. Gecikmiş ÖDEMELER ilk haftaya yazılır; gecikmiş TAHSİLATLAR güvenilir olmadığı için plana girmez, ayrıca gösterilir. */
  C.cashPlan = (weeks = 12, { payroll = true } = {}) => {
    const t = U.today(), end = U.addDays(t, weeks * 7 - 1), w = Array.from({ length: weeks }, (_, i) => ({ from: U.addDays(t, i * 7), to: U.addDays(t, i * 7 + 6), in: 0, out: 0, items: [] }));
    const put = (date, amount, label, kind) => { if (!(Math.abs(amount) > 0) || date > end) return; const i = date < t ? 0 : Math.floor(U.diff(t, date) / 7), x = w[i]; if (amount > 0) x.in += amount; else x.out -= amount; x.items.push({ date, amount, label, kind }); };
    const linked = new Set(SS.D.cheques.filter((c) => c.expenseId && c.status !== 'İptal').map((c) => c.expenseId));   // çekle ödenecek borç iki kez sayılmaz
    let undated = 0;
    C.expenses().filter((e) => e.status !== 'Ödendi' && !linked.has(e.id)).forEach((e) => (e.dueDate ? put(e.dueDate, -e.amount, e.desc, 'pay') : (undated += e.amount)));
    let lateIn = 0;
    C.installments().filter((p) => !p.paid).forEach((p) => (p.due < t ? (lateIn += p.amount) : put(p.due, p.amount, `Taksit: ${(p.customer || {}).name || p.unit.no}`, 'recv')));
    C.scopeG('cheques').filter(C.chequeOpen).forEach((c) => { if (c.dir === 'alinan') { if (c.due < t) lateIn += c.amount; else put(c.due, c.amount, `${c.kind}: ${C.chequeParty(c)}`, 'cheque'); } else put(c.due, -c.amount, `${c.kind}: ${C.chequeParty(c)}`, 'cheque'); });
    C.recurDue().forEach((x) => put(x.date, -x.r.amount, x.r.desc, 'recur')); C.recurFuture(t, end).forEach((x) => put(x.date, -x.r.amount, x.r.desc, 'recur'));
    const avg = payroll ? C.laborCost(U.addDays(t, -30), U.addDays(t, -1)).total : 0;
    if (avg > 0) for (let k = U.monthKey(t); U.monthEnd(k) <= end; k = U.monthKey(U.addMonths(k + '-01', 1))) put(U.monthEnd(k), -avg, 'Tahmini aylık işçilik (son 30 gün)', 'payroll');
    const open = U.round2(C.cashBalance() + (+SS.cfg.bankBalance || 0)); let b = open;
    w.forEach((x) => { b += x.in - x.out; x.bal = U.round2(b); x.items.sort((p, q) => p.date.localeCompare(q.date)); });
    const min = w.reduce((m, x) => (x.bal < m.bal ? x : m), w[0]);
    return { open, weeks: w, min, lateIn: U.round2(lateIn), undated: U.round2(undated), payroll: U.round2(avg), end: w[w.length - 1].bal };
  };

  /* ---------- personel belgeleri ---------- */
  C.workerName = (id) => (SS.D.workers.find((w) => w.id === id) || {}).name || '—';
  const wIds = () => new Set(C.workers().map((w) => w.id));
  C.certStatus = (c) => { if (!c.until) return 'ok'; const d = U.diff(U.today(), c.until); return d < 0 ? 'bad' : d <= 30 ? 'warn' : 'ok'; };
  /* Kişi + belge türü için en güncel kayıt (eski, yenilenmiş belgeler uyarı üretmez) */
  C.certOf = (wid, type) => SS.D.certs.filter((c) => c.workerId === wid && c.type === type).sort((a, b) => (b.until || '9999').localeCompare(a.until || '9999') || (b.date || '').localeCompare(a.date || ''))[0];
  C.certList = () => { const ids = wIds(), seen = new Set(), out = []; SS.D.certs.forEach((c) => { if (!ids.has(c.workerId)) return; if (c.type === 'Diğer') { out.push(c); return; } const k = c.workerId + '|' + c.type; if (seen.has(k)) return; seen.add(k); out.push(C.certOf(c.workerId, c.type)); }); return out; };
  C.certMissing = () => C.workers().filter((w) => (w.headcount || 1) === 1).flatMap((w) => (SS.cfg.certReq || []).filter((t) => !C.certOf(w.id, t)).map((t) => ({ w, type: t })));

  /* ---------- izin ---------- */
  C.leaveList = () => { const ids = wIds(); return SS.D.leaves.filter((l) => ids.has(l.workerId)); };
  C.leaveDays = (from, to) => U.dates(from, to).filter((d) => U.dow(d) !== 0).length;   // hafta tatili (pazar) sayılmaz; resmî tatiller elle düşülür
  /* 4857 s. İş Kanunu m.53 asgari süreleri: 1–5 yıl (5 dahil) 14, 5–15 yıl 20, 15 yıl ve üzeri 26 gün */
  C.leaveRight = (w) => {
    if (!w.start) return null; const t = U.today(); let y = 0; while (U.addMonths(w.start, (y + 1) * 12) <= t) y++;
    if (y < 1) return { years: 0, right: 0, used: 0, left: 0, from: w.start };
    const from = U.addMonths(w.start, y * 12), right = y >= 15 ? 26 : y > 5 ? 20 : 14;
    const used = U.sum(SS.D.leaves.filter((l) => l.workerId === w.id && l.type === 'Yıllık izin' && l.status === 'Onaylandı' && l.from >= from), (l) => l.days);
    return { years: y, right, used, left: right - used, from };
  };

  /* ---------- zimmet ---------- */
  C.custodyOpen = (assetId) => SS.D.custody.filter((c) => !c.returned && (!assetId || c.assetId === assetId));
  C.assetFree = (a) => (['Kayıp', 'Hurda', 'Serviste'].includes(a.status) ? 0 : (a.qty || 1) - U.sum(C.custodyOpen(a.id), (c) => c.qty || 1));
  C.assetState = (a) => (['Kayıp', 'Hurda', 'Serviste'].includes(a.status) ? a.status : C.custodyOpen(a.id).length ? (C.assetFree(a) > 0 ? 'Kısmen zimmetli' : 'Zimmetli') : 'Depoda');

  /* ---------- risk (5×5 L matrisi) ve olaylar ---------- */
  C.riskLevel = (n) => (n >= 25 ? ['Kabul edilemez', 'bad'] : n >= 15 ? ['Yüksek', 'bad'] : n >= 8 ? ['Orta', 'warn'] : n >= 2 ? ['Düşük', 'ok'] : ['Önemsiz', 'muted']);
  C.riskScore = (r) => (r.status !== 'Açık' && r.rp && r.rs ? r.rp * r.rs : (r.p || 1) * (r.s || 1));
  C.accidentStats = () => {
    const inc = C.scope('incidents'), acc = inc.filter((i) => i.type === 'İş kazası').sort((a, b) => b.date.localeCompare(a.date)), last = acc[0];
    const starts = C.projects().filter((p) => p.status === 'active' && p.start <= U.today()).map((p) => p.start).sort();
    const y = U.today().slice(0, 4) + '-01-01', days = C.laborCost(y, U.today()).days, hours = days * 7.5, ya = acc.filter((i) => i.date >= y);
    return { days: last ? U.diff(last.date, U.today()) : starts.length ? U.diff(starts[0], U.today()) : null, last, acc: acc.length, near: inc.filter((i) => i.type === 'Ramak kala').length, lost: U.sum(ya, (i) => i.lostDays), hours, freq: hours >= 1000 ? (ya.length * 1e6) / hours : null, year: ya.length };
  };
  /* SGK bildirimi: kazadan sonraki 3 iş günü (cumartesi-pazar sayılmaz; resmî tatiller hesaba katılmaz) */
  C.sgkDeadline = (date) => { let d = date, n = 0; while (n < 3) { d = U.addDays(d, 1); if (![0, 6].includes(U.dow(d))) n++; } return d; };

  /* ---------- acil durum toplanma listesi ---------- */
  C.visitInside = () => C.scope('visits').filter((v) => !v.out);
  C.muster = () => { const day = SS.D.attendance[U.today()] || {}; return { workers: C.workers().filter((w) => ['T', 'Y', 'FM'].includes(day[w.id])), visitors: C.visitInside().filter((v) => v.date === U.today()) }; };

  /* ---------- uyarılar ---------- */
  C.alertHooks.push((out, today) => {
    const P = (mod, level, icon, title, text, route) => out.push({ mod, level, icon, title, text, route: route || mod });
    const ap = C.scopeG('appts').filter((a) => C.apptLive(a)), now = C.nowTime();
    const tod = ap.filter((a) => a.date === today && (!a.time || C.apptEnd(a) >= now)).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    if (tod.length) P('calendar', 'info', 'calendar', `Bugün ${tod.length} randevu`, tod.slice(0, 2).map((a) => `${a.time || 'Gün içinde'} ${a.title}`).join(' · '));
    const past = ap.filter((a) => a.date < today && a.date >= U.addDays(today, -30));
    if (past.length) P('calendar', 'warn', 'calendar', `${past.length} randevunun sonucu girilmedi`, past.slice(0, 2).map((a) => a.title).join(' · '));
    const ls = C.leadStats(); if (ls.due.length) P('crm', 'warn', 'phone', `${ls.due.length} aday müşteri aranmayı bekliyor`, ls.due.slice(0, 3).map((l) => l.name).join(' · '));
    const tk = C.scopeG('tickets').filter((t) => t.status !== 'Çözüldü' && t.due && t.due < today); if (tk.length) P('crm', 'warn', 'wrench', `${tk.length} servis talebi gecikti`, tk.slice(0, 2).map((t) => t.title).join(' · '), 'crm');
    const chq = C.scopeG('cheques').filter((c) => C.chequeOpen(c) && c.due <= U.addDays(today, 7));
    if (chq.length) { const late = chq.some((c) => c.due < today); P('cash', late || chq.some((c) => c.dir === 'verilen' && c.due <= U.addDays(today, 2)) ? 'bad' : 'warn', 'wallet', `${chq.length} çek/senet vadesi ${late ? 'geldi / geçti' : '7 gün içinde'}`, chq.slice(0, 2).map((c) => `${U.fmtDateShort(c.due)} ${C.chequeParty(c)} ${U.money(c.amount)}`).join(' · ')); }
    const rd = C.recurDue(); if (rd.length) P('cash', 'info', 'refresh', `${rd.length} sabit gider işlenmeyi bekliyor`, rd.slice(0, 2).map((x) => `${x.r.desc} (${U.monthLabel(x.month)})`).join(' · '));
    const bal = C.cashBalance(); if (bal < -0.5) P('cash', 'bad', 'wallet', 'Kasa bakiyesi eksiye düştü', `Bakiye ${U.money(bal)}; eksik giriş kaydı olabilir`);
    const cs = C.certList(), ex = cs.filter((c) => C.certStatus(c) === 'bad'), so = cs.filter((c) => C.certStatus(c) === 'warn');
    if (ex.length) P('docs', 'bad', 'shield', `${ex.length} personel belgesinin süresi doldu`, ex.slice(0, 2).map((c) => `${C.workerName(c.workerId)} – ${c.type}`).join(' · '));
    if (so.length) P('docs', 'warn', 'shield', `${so.length} belge 30 gün içinde bitiyor`, so.slice(0, 2).map((c) => `${C.workerName(c.workerId)} – ${c.type}`).join(' · '));
    const lv = C.leaveList().filter((l) => l.status === 'Talep'); if (lv.length) P('docs', 'info', 'sun', `${lv.length} izin talebi onay bekliyor`, lv.slice(0, 2).map((l) => C.workerName(l.workerId)).join(' · '));
    const od = C.custodyOpen().filter((c) => c.dueBack && c.dueBack < today && SS.D.assets.some((a) => a.id === c.assetId && inProj(a))); if (od.length) P('assets', 'warn', 'key', `${od.length} zimmet iadesi gecikti`, od.slice(0, 2).map((c) => (SS.D.assets.find((a) => a.id === c.assetId) || {}).name).join(' · '));
    const cal = C.scopeG('assets').filter((a) => a.nextCheck && a.nextCheck <= U.addDays(today, 15) && !['Kayıp', 'Hurda'].includes(a.status)); if (cal.length) P('assets', 'warn', 'wrench', `${cal.length} demirbaşın kontrol / kalibrasyonu yaklaştı`, cal.slice(0, 2).map((a) => a.name).join(' · '));
    const stuck = C.visitInside().filter((v) => v.date < today); if (stuck.length) P('gate', 'warn', 'key', `${stuck.length} ziyaretçinin çıkışı işlenmedi`, stuck.slice(0, 2).map((v) => v.name || v.plate).join(' · '));
    const rk = C.scope('risks').filter((r) => r.status === 'Açık' && C.riskScore(r) >= 15); if (rk.length) P('hse', 'bad', 'alert', `${rk.length} yüksek risk önlem bekliyor`, rk.slice(0, 2).map((r) => r.hazard).join(' · '));
    C.scope('incidents').filter((i) => i.type === 'İş kazası' && !i.sgk).forEach((i) => { const d = C.sgkDeadline(i.date), n = U.diff(today, d); P('hse', 'bad', 'alert', 'İş kazası SGK bildirimi bekliyor', `${i.person || i.desc || 'Olay'} · son gün ${U.fmtDate(d)}${n < 0 ? ' (geçti)' : n === 0 ? ' (bugün)' : ''}`); });
    const lt = C.scopeG('letters').filter((l) => l.status === 'Açık' && l.due && l.due <= U.addDays(today, 3)); if (lt.length) P('letters', lt.some((l) => l.due < today) ? 'bad' : 'warn', 'file', `${lt.length} evrak cevap bekliyor`, lt.slice(0, 2).map((l) => l.subject).join(' · '));
    const qx = C.scopeG('quotes').filter((q) => q.status === 'Gönderildi' && q.validUntil && q.validUntil >= today && q.validUntil <= U.addDays(today, 3)); if (qx.length) P('quotes', 'info', 'file', `${qx.length} teklifin geçerlilik süresi bitiyor`, qx.slice(0, 2).map((q) => q.title).join(' · '));
  });

  /* ---------- içgörüler ---------- */
  const base = C.insights;
  C.insights = () => {
    const out = base(), push = (o) => out.push(o);
    const moneyUsed = SS.D.cash.length || SS.D.cheques.length || +SS.cfg.bankBalance;
    if (moneyUsed) { const p = C.cashPlan(8); if (p.min.bal < 0) push({ level: 'bad', icon: 'wallet', title: `${U.fmtDateShort(p.min.from)} haftasında nakit açığı görünüyor`, text: `Planlanan ödemelerle bakiye ${U.money(p.min.bal)} seviyesine iniyor. Tahsilatı öne çekmeyi veya vade görüşmeyi değerlendirin.`, route: 'cash', score: 92 }); }
    const ls = C.leadStats(); if (ls.rate != null && ls.won + ls.lost >= 5) push({ level: 'info', icon: 'trend', title: `Aday müşterilerin %${Math.round(ls.rate)}'i satışa dönüşüyor`, text: `${ls.won} kazanılan, ${ls.lost} kaybedilen; ${ls.open} aday açık.`, route: 'crm', score: 35 });
    const ns = C.scopeG('appts').filter((a) => a.status === 'Gelmedi' && a.date >= U.addDays(U.today(), -60)).length, all = C.scopeG('appts').filter((a) => ['Gelmedi', 'Tamamlandı'].includes(a.status) && a.date >= U.addDays(U.today(), -60)).length;
    if (all >= 5 && ns / all >= 0.25) push({ level: 'warn', icon: 'calendar', title: `Randevuların %${Math.round((ns / all) * 100)}'ine gelinmemiş`, text: 'Bir gün önceden WhatsApp hatırlatması göndermek gelmeme oranını düşürebilir.', route: 'calendar', score: 48 });
    const miss = SS.D.certs.length ? C.certMissing() : []; if (miss.length) push({ level: 'warn', icon: 'shield', title: `${U.uniq(miss.map((m) => m.w.id)).length} personelin zorunlu belgesi eksik`, text: miss.slice(0, 3).map((m) => `${m.w.name}: ${m.type}`).join(' · '), route: 'docs', score: 68 });
    const lv = { bad: 0, warn: 1, info: 2, ok: 3 };
    return out.sort((x, y) => lv[x.level] - lv[y.level] || (y.score || 0) - (x.score || 0));
  };
})();
