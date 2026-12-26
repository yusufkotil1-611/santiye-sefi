/* E-Sefim — göreve göre ekran: herkes yalnızca kendi bölümünü görür ve yönetir.
   Asıl koruma sunucudadır (sync_collections.readers/writers + RLS); burası aynı kuralı ekrana uygular (kaynak: SS.syncCore.SCOPE).
   Hesapsız (yerel) kullanımda ve sahip/yöneticide hiçbir şey kısıtlanmaz. app.js'ten hemen önce yüklenir. */
(function () {
  const SS = window.SS, ui = SS.ui, C = SS.calc, core = SS.syncCore;

  /* Sayfalar: hangi görev hangi menüyü görür (izleyici hepsini görür, hiçbirini değiştiremez) */
  const ROLES = core.ROLES, PAGES = Object.fromEntries(Object.entries(ROLES).filter(([, x]) => x.p).map(([k, x]) => [k, new Set(x.p)]));

  /* Düğmeler: r = görmek yeter, w = o bölüme yazma hakkı gerekir ('a+b' = ikisine birden; düğme iki bölüme kayıt açıyorsa), 'manager' = yalnızca sahip/yönetici.
     Uygulamadaki HER eylem burada ya da FREE'de yazılı olmalı (supabase/tests/access.test.mjs denetler). */
  const R = (c) => ({ r: c }), W = (c) => ({ w: c }), M = 'manager', A = {};
  const put = (rule, names) => names.split(' ').forEach((n) => { A[n] = rule; });
  put(M, 'proj.new proj.edit set.backup set.restore set.wipe set.cleandemo hist.restore hist.snap acct.invite acct.invite.revoke acct.remove acct.ws.new acct.buy lb.set lb.add cert.req');
  put(W('expenses'), 'exp.new exp.edit exp.pay scan.open ai.saveExp ai.payExp'); put(R('expenses'), 'exp.receipt firm.statement');
  put(W('firms'), 'firm.new firm.edit'); put(R('firms'), 'firm.open');
  put(W('hakedis'), 'hk.new hk.edit hk.approve hk.useProg'); put(W('hakedis+expenses'), 'hk.pay hk.tax'); put(R('hakedis'), 'hk.print');
  put(W('contracts'), 'ct.new ct.edit ct.doc'); put(W('quotes+firms+contracts'), 'quote.contract'); put(R('contracts'), 'ct.view ct.print ct.dl');
  put(W('extras'), 'extra.new extra.edit extra.ok extra.send'); put(R('extras'), 'extra.pdf');
  put(W('cash'), 'cash.in cash.edit cash.bank'); put(W('cheques'), 'chq.new chq.edit chq.close'); put(W('recurring'), 'rec.new rec.edit rec.post rec.all rec.skip');
  put(W('leads'), 'lead.new lead.edit lead.log lead.stage'); put(R('leads'), 'lead.open lead.wa'); put(W('tickets'), 'tkt.new tkt.edit tkt.done'); put(W('tickets+appts'), 'tkt.appt');
  put(W('customers'), 'cust.new cust.edit'); put(R('customers'), 'cust.open');
  put(W('units'), 'unit.new unit.edit unit.free inst.pay inst.undo'); put(W('units+customers'), 'unit.sell unit.reserve'); put(R('units'), 'unit.open unit.contract');
  put(W('quotes'), 'quote.new quote.edit quote.copy quote.no quote.ok quote.send quote.more'); put(R('quotes'), 'quote.pdf quote.xlsx');
  put(W('bids'), 'bid.new bid.edit bid.offer'); put(W('bids+firms+orders'), 'bid.win'); put(R('bids'), 'bid.open bid.ask');
  put(W('movements'), 'stock.in stock.out mov.edit ai.saveMove'); put(W('materials'), 'mat.new mat.edit');
  put(W('orders'), 'order.new order.edit order.next order.send order.fromStock ai.mkOrders');
  put(W('concrete'), 'concrete.new concrete.edit concrete.res'); put(W('diary'), 'diary.new diary.edit wx.fillDiary sy.open sy.hide'); put(W('diary+projects'), 'sy.on sy.off sy.set'); put(R('diary'), 'diary.print photo.open');
  put(W('machines'), 'mach.new mach.edit mach.svc'); put(W('machineLogs+machines'), 'mach.log'); put(R('machines'), 'mach.hist');
  put(W('assets'), 'ast.new ast.edit'); put(W('custody+assets'), 'ast.give ast.back'); put(R('assets'), 'ast.open ast.form');
  put(W('visits'), 'visit.in visit.out visit.edit'); put(W('visits+appts'), 'appt.gate'); put(R('visits'), 'visit.mprint visit.muster');
  put(W('workers'), 'wk.new wk.edit'); put(W('attendance'), 'att.set att.fill att.clear wf.today ai.saveAtt'); put(R('attendance'), 'att.nav att.today');
  put(W('advances'), 'adv.new adv.del'); put(W('payrolls+expenses'), 'pay.all pay.one pay.undo'); put(R('payrolls'), 'wf.month');
  put(W('certs'), 'cert.new cert.edit'); put(W('leaves'), 'leave.new leave.edit leave.no'); put(W('leaves+attendance'), 'leave.ok'); put(R('leaves'), 'leave.pdf'); put(W('firmDocs'), 'sub.month sub.open');
  put(W('safety'), 'safety.check chk.allok chk.set'); put(W('safety+punch'), 'chk.save'); put(R('safety'), 'chk.open'); put(W('punch'), 'punch.new punch.edit punch.mv');
  put(W('risks'), 'risk.new risk.edit risk.done risk.tpl'); put(R('risks'), 'risk.cell'); put(W('incidents'), 'inc.new inc.edit'); put(R('incidents'), 'inc.pdf'); put(W('talks'), 'talk.new talk.edit'); put(R('talks'), 'talk.pdf');
  put(W('todos'), 'todo.new todo.edit todo.toggle ai.addTodo'); put(R('todos'), 'todo.showdone'); put(W('meetings'), 'meet.new meet.edit'); put(R('meetings'), 'meet.print meet.share');
  put(W('appts'), 'appt.new appt.edit appt.ok appt.done appt.miss appt.cancel appt.reopen ai.saveAppt'); put(R('appts'), 'appt.open appt.slots appt.ics appt.wa appt.rem');
  put(W('letters'), 'ltr.new ltr.edit ltr.reply ltr.write'); put(R('letters'), 'ltr.pdf');
  put(W('tasks'), 'task.new task.edit'); put(W('projects'), 'blk.new blk.floor blk.del wx.city');
  put(W('drawings'), 'dwg.upload dwg.sample dwg.edit dwg.del dwg.mdel dwg.mname dwg.def dwg.unit');
  /* Bölüme bağlı olmayan: gezinme, görünüm, paylaşım, kendi hesabı */
  const FREE = new Set(('go vs.set side.open side.close side.collapse nav.fold more.open quick.open pal.open bell.open proj.panel proj.select sound.toggle theme.toggle pwa.install pic.open file.open xm.go xm.toggle '
    + 'cal.day cal.ev cal.kind cal.nav cal.today calc.open form.open rep.out rep.pick rep.tab dash.edit dash.hideGuide dash.share set.day set.mod set.notify set.aiConsent wx.day wx.enable wx.off wx.refresh '
    + 'acct.open acct.sync acct.name acct.pw acct.leave acct.signout acct.ws.switch acct.notices.clear ai.act ai.ask ai.clear ai.cloud ai.copy ai.mic ai.share ai.tel ai.topics dai.ask dai.forget dai.go '
    + 'dwg.infox dwg.keepobj dwg.alike dwg.hidelayer dwg.solo dwg.pick dwg.compare dwg.lall dwg.lreset dwg.layer dwg.lsum dwg.report dwg.mhide dwg.clear dwg.mgo dwg.ngo dwg.kgo dwg.tab dwg.tool dwg.hit dwg.bg '
    + 'paste.open').split(' '));
  const PASTE = { workers: 'workers', materials: 'materials', units: 'units', firms: 'firms', lines: 'hakedis' };

  /* ---------- görev ---------- */
  const cloud = () => !!(SS.cloud && SS.cloud.enabled);
  function role() {
    if (!cloud()) return null;
    const e = SS.cloud.engine, w = SS.account && SS.account.ws;
    return (e && e.info && e.info.role) || (w && w.role) || 'viewer';   // bilinmiyorsa en dar yetki
  }
  const full = (r) => r === null || r === 'owner' || r === 'admin';
  const every = (list, f) => list.split('+').every(f);
  const can = (SS.can = {
    role, ROLES, PAGES, RULES: A, FREE,
    manage: () => full(role()),
    write: (c) => { const r = role(); return full(r) || core.canWrite(r, c); },
    read: (c) => { const r = role(); return full(r) || core.canRead(r, c); },
    page: (id) => { const r = role(); return full(r) || r === 'viewer' || !!(PAGES[r] && PAGES[r].has(id)); },
    action(name, el) {
      if (full(role())) return true;
      const d = (el && el.dataset) || {};
      if (name === 'quick.open') return !!core.SCOPE[role()] && core.SCOPE[role()].write.size > 0;   // ekleyebileceği bir şey yok
      if (name === 'paste.open') return can.write(PASTE[d.kind] || 'projects');
      if (name === 'go') return can.page(String(d.to || '').split('/')[0]);
      const x = A[name]; if (!x) return true;
      if (x === M) return false;
      if (x.r) return can.read(x.r);
      return every(x.w, can.write) || (can.view(name) && every(x.w, can.read));
    },
    /** "Düzenle" formu yazma hakkı olmayana salt okunur açılır */
    view: (name) => /\.edit$/.test(name) && !!A[name] && A[name] !== M,
    readonly: (name) => { const x = A[name]; return !full(role()) && can.view(name) && !every(x.w, can.write); },
  });

  /* ---------- kayıt katmanı: gözden kaçan bir yol kalırsa kayıt cihazda da değişmesin ---------- */
  const S = SS.store, NO = 'Bu bölümü yalnızca görüntüleyebilirsiniz';
  ['add', 'upd', 'del'].forEach((k) => {
    const f = S[k]; S[k] = function (c, ...a) { if (!can.write(c)) { ui.toast(NO, 'bad'); throw new Error(NO); } return f.call(this, c, ...a); };
  });

  /* ---------- düğmeler ---------- */
  let ro = false;
  Object.keys(SS.actions).forEach((name) => {
    if (!A[name] && name !== 'paste.open' && name !== 'go') return;
    const f = SS.actions[name];
    SS.actions[name] = function (el, ev) {
      if (!can.action(name, el)) { ui.toast('Bu işlem görevinize açık değil', 'info'); return undefined; }
      if (!can.readonly(name)) return f.call(this, el, ev);
      ro = true; try { return f.call(this, el, ev); } finally { ro = false; }
    };
  });
  /* Seçili kayıt (firma, müşteri…) bu göreve görünmüyorsa listede yer tutar: form kaydedilince bağlantı silinmesin */
  const keep = (o) => Object.assign({}, o, { fields: (o.fields || []).map((f) => {
    const v = (o.values || {})[f.name] ?? f.value;
    if (f.type !== 'select' || !Array.isArray(f.options) || v == null || v === '' || f.options.some((x) => String(Array.isArray(x) ? x[0] : x) === String(v))) return f;
    return Object.assign({}, f, { options: f.options.concat([[v, 'Kayıtlı seçim (görevinize kapalı)']]) });
  }) });
  const form = ui.form;
  ui.form = function (o) {
    if (!full(role())) o = keep(o);
    if (!ro) return form.call(this, o);
    const api = form.call(this, Object.assign({}, o, { title: 'Ayrıntılar', danger: null, onSubmit: () => false }));
    api.el.querySelectorAll('input,select,textarea,form button').forEach((x) => { x.disabled = true; });
    const s = api.el.querySelector('button[type=submit]'); if (s) s.remove();
    const v = api.el.querySelector('.sheet-f [data-sheet-close]'); if (v) v.textContent = 'Kapat';
    return api;
  };

  /* ---------- ekrana çizilen her şey: yetkisiz düğme ve bağlantı görünmez ---------- */
  function sweep(root) {
    if (full(role()) || !root.querySelectorAll) return;
    const all = (q) => [...(root.matches && root.matches(q) ? [root] : []), ...root.querySelectorAll(q)];
    all('[data-action]').forEach((b) => {
      const n = b.dataset.action, act = n === 'ai.act' ? b.dataset.act : n;
      if (!can.action(act, b)) { b.remove(); return; }
      if (!can.readonly(act)) return;
      b.childNodes.forEach((t) => { if (t.nodeType === 3 && t.data.trim() === 'Düzenle') t.data = 'Görüntüle'; });
      ['title', 'aria-label', 'data-tip'].forEach((k) => { if (b.getAttribute(k) === 'Düzenle') { b.setAttribute(k, 'Görüntüle'); const i = b.querySelector('svg'); if (i) i.outerHTML = ui.icon('eye'); } });
    });
    all('a[href^="#/"]').forEach((a) => { if (!can.page(a.getAttribute('href').slice(2).split('/')[0])) a.remove(); });
    if (!can.write('projects')) all('[data-floor]').forEach((x) => { x.disabled = true; });
    all('[data-cfg]').forEach((x) => { if (x.dataset.cfg in core.SHARED_DEFAULTS) { x.disabled = true; x.title = 'Bu ayarı yönetici değiştirir'; } });
  }
  new MutationObserver((l) => { if (!full(role())) l.forEach((m) => m.addedNodes.forEach((n) => { if (n.nodeType === 1 && n.isConnected) sweep(n); })); }).observe(document.documentElement, { childList: true, subtree: true });

  /* ---------- menü ve adres çubuğu ---------- */
  const navAll = ui.NAV.map((g) => g.items.slice()), modOn = ui.modOn;
  ui.modOn = (it) => can.page(it.id) && modOn(it);
  ui.bottom = () => (ROLES[role()] || {}).b || null;
  const shell = ui.shell;
  ui.shell = function () { ui.NAV.forEach((g, i) => { g.items = navAll[i].filter((it) => can.page(it.id)); }); shell.call(this); drawn = role(); };
  const route = ui.route;
  ui.route = function (animate) {
    const id = location.hash.replace(/^#\/?/, '').split('/')[0];
    if (id && !can.page(id)) history.replaceState(null, '', '#/dashboard');
    return route.call(this, animate);
  };
  /* Yönetici görevi değiştirdiyse ekran kendiliğinden yenilenir */
  let drawn;
  if (SS.cloud && SS.cloud.enabled) {
    const on = SS.cloud.onStatus;
    SS.cloud.onStatus = (st) => { on(st); if (drawn !== undefined && drawn !== role() && document.getElementById('view')) { const first = drawn; ui.shell(); ui.route('quiet'); if (first) ui.toast('Göreviniz güncellendi', 'info'); } };
  }

  /* ---------- uyarı, öneri ve takvim: yalnızca kendi bölümü ---------- */
  const only = (l, page) => (full(role()) ? l : l.filter((x) => can.page(page(x)) && !(page(x) === 'settings')));
  const DO = { safety: 'safety', diary: 'diary', workforce: 'attendance' };   // "bugün yapılmadı" hatırlatması yalnızca onu yapabilene
  const alerts = C.alerts; C.alerts = () => only(alerts(), (a) => a.mod).filter((a) => a.level !== 'info' || !DO[a.mod] || role() === 'viewer' || can.write(DO[a.mod]));
  const insights = C.insights; C.insights = () => only(insights(), (i) => String(i.route || '').split('/')[0]).filter((i) => can.read('expenses') || !/bütçe|harcama|maliyet|nakit/i.test(i.title));
  const EV = { appt: ['appts'], todo: ['todos'], pay: ['expenses'], recv: ['units', 'hakedis'], cheque: ['cheques'], concrete: ['concrete'], order: ['orders'], contract: ['contracts'], machine: ['machines'], cert: ['certs'], leave: ['leaves'], ticket: ['tickets'], letter: ['letters'], follow: ['leads'] };
  const events = C.events; C.events = (a, b, k) => { const l = events(a, b, k); return full(role()) ? l : l.filter((e) => !EV[e.kind] || EV[e.kind].some(can.read)); };

  /* ---------- asistan: görev dışındaki konuda eksik veriyle "0" demek yerine açıkça söyler ---------- */
  const K = SS.aiKit;
  if (K) {
    const need = { compare: 'money', report: 'money', summary: 'money', dupes: 'expenses', expense: 'expenses', debt: 'expenses', profit: 'expenses', forecast: 'expenses', cashfc: 'expenses', recv: 'units', sales: 'units', hakedis: 'hakedis', kesinti: 'hakedis+expenses', contracts: 'contracts',
      payroll: 'payrolls', advances: 'advances', labor: 'payrolls', sgkiscilik: 'payrolls+expenses', kasa: 'cash', cekler: 'cheques', sabit: 'recurring', aday: 'leads', servis: 'tickets', teklif: 'quotes', ekis: 'extras', taseronevrak: 'firmDocs',
      stock: 'materials+movements', reorder: 'materials+movements+orders', price: 'materials+movements', orders: 'orders', cizim: 'drawings', late: 'tasks', concrete: 'concrete', machines: 'machines', safety: 'safety', weather: 'diary', diary: 'diary', santiyem: 'diary', belge: 'certs', izin: 'leaves', zimmet: 'assets', kapi: 'visits', riskler: 'risks', kazasiz: 'incidents', evrak: 'letters', attendance: 'attendance+workers', absent: 'attendance+workers' };
    const save = { nlexp: 'expenses', nlstock: 'movements', nlatt: 'attendance', todoadd: 'todos', apptadd: 'appts' };
    const sees = (id) => !need[id] || (need[id] !== 'money' && every(need[id], can.read));
    const deny = (t) => ({ html: t, chips: [] });
    K.INTENTS.forEach((it) => {
      const run = it.run;
      it.run = (...a) => {
        if (full(role())) return run(...a);
        if (save[it.id] && !can.write(save[it.id])) return deny('Bu kaydı görevinizle ekleyemezsiniz. Yöneticinize sorabilirsiniz.');
        if (need[it.id] === 'money' && !can.read('expenses')) {                 // parasal özet yerine kendi bölümünün özeti
          const l = ['progress', 'attendance', 'stock', 'orders', 'concrete', 'machines', 'safety', 'zimmet', 'hakedis', 'sales', 'kapi', 'belge', 'evrak'].filter(sees).slice(0, 3).map((id) => K.INTENTS.find((x) => x.id === id)).filter(Boolean).map((x) => x.run(...a)).filter(Boolean);
          return { html: l.map((x) => x.html).join('<hr class="ai-sep">'), links: l.flatMap((x) => x.links || []).slice(0, 3) };
        }
        if (need[it.id] && need[it.id] !== 'money' && !sees(it.id)) return deny('Bu bölüm görevinize açık değil. Yöneticinize sorabilirsiniz.');
        return run(...a);
      };
    });
    const { firm, worker } = K.A, esc = SS.U.esc;
    K.A.firm = function (n, r, f) { return can.read('expenses') ? firm.call(this, n, r, f) : { html: `<b>${esc(f.name)}</b> (${esc(f.type)})${f.contact ? `<br>Yetkili: ${esc(f.contact)}` : ''}${f.phone ? `<br>Telefon: ${esc(f.phone)}` : ''}` }; };
    K.A.worker = function (n, r, w) {
      if (can.read('payrolls')) return worker.call(this, n, r, w);
      if (!can.read('attendance')) return { html: `<b>${esc(w.name)}</b> (${esc(w.role)})${w.phone ? `<br>Telefon: ${esc(w.phone)}` : ''}` };
      const mk = SS.U.monthKey(r && r.from ? r.from : SS.U.today()), p = C.payroll(mk).find((x) => x.w.id === w.id); if (!p) return { html: 'Bu personel için kayıt bulunamadı.' };
      return { html: `<b>${esc(w.name)}</b> (${esc(w.role)}) — <b>${SS.U.monthLabel(mk)}</b>${K.tbl(['Kalem', 'Değer'], [['Tam / Yarım / F.Mesai', `${p.counts.T} / ${p.counts.Y} / ${p.counts.FM}`], ['İzinli / Devamsız', `${p.counts.I} / ${p.counts.D}`]])}`, links: [K.L('Puantaj', 'workforce')] };
    };
  }
})();
