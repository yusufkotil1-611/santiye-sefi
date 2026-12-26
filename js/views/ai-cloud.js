/* Şantiye AI — bulut yapay zekâ bağlantısı
   Önce cihazdaki asistan cevaplar. Onun çözemediği soru ya da "Yapay zekâya sor" düğmesi, kullanıcı AÇIK RIZA verdiyse sunucuya gider.
   Giden: soru, son bulut cevapları ve aşağıdaki kısa özet. Personel, müşteri ve randevu kişileri özete KONMAZ.
   js/config.js içindeki cloudAI false ise bu dosya hiçbir şeyi değiştirmez. */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, esc = U.esc;
  const VERSION = '2026-12-26';       // supabase/functions/_shared/ai.js ile aynı olmalı; rıza metni değişirse ikisi birlikte artırılır
  const K = (SS.aiCloud = { state: null });
  K.on = () => !!((window.SS_CONFIG || {}).cloudAI && SS.cloud && SS.cloud.enabled && SS.cloud.ws);
  K.load = async () => { if (K.on()) { try { K.state = await SS.cloud.rpc('ai_status', { p_ws: SS.cloud.ws, p_version: VERSION }); } catch (e) { /* çevrimdışı: düğmeye basınca yeniden denenir */ } } return K.state; };

  const n0 = (v) => String(Math.round(+v || 0)), sec = (t, rows) => (rows.length ? `\n## ${t}\n${rows.join('\n')}\n` : '');
  /* Seçili şantiyeye göre kısa özet (en çok ~30.000 karakter) */
  K.context = () => {
    const D = SS.D, t = U.today(), mk = U.monthKey(t), a = C.active(), pn = (id) => (C.proj(id) || {}).name || 'Genel', firm = (id) => (C.firm(id) || {}).name || 'firma belirtilmemiş';
    const T = C.totals(), cut = (l, n) => l.slice(0, n), roles = {}; C.workers().forEach((w) => { roles[w.role] = (roles[w.role] || 0) + (w.headcount || 1); });
    const debt = {}; C.expenses().filter((e) => e.status !== 'Ödendi').forEach((e) => { const k = firm(e.firmId), x = (debt[k] = debt[k] || { s: 0, late: 0 }); x.s += e.amount; if (C.expStatus(e) === 'Gecikmiş') x.late += e.amount; });
    const cats = (m) => Object.entries(C.catTotals(m + '-01', U.monthEnd(m))).filter(([, v]) => v > 0).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${n0(v)}`).join(', ') || 'harcama yok';
    const labor = C.laborCost(U.addDays(t, -29), t), stockRow = (m) => { const d = C.daysLeft(m); return `- ${m.name}: ${U.round2(C.stock(m))} ${m.unit}${m.critical > 0 ? `, kritik sınır ${m.critical}` : ''}${isFinite(d) ? `, yaklaşık ${n0(d)} gün yeter` : ''}`; };
    const chq = C.scopeG('cheques').filter(C.chequeOpen).sort((x, y) => x.due.localeCompare(y.due));
    return (`Tarih: ${t}. Kapsam: ${a === 'all' ? 'tüm şantiyeler' : pn(a)}. Tutarlar TL.\n`
      + sec('Şantiyeler', cut(C.projects(), 20).map((p) => `- ${p.name}: ${p.status === 'active' ? 'aktif' : p.status}, ilerleme %${n0(C.progress(p))} (takvime göre %${n0(C.planned(p))}), ${p.start || '?'} – ${p.end || '?'}, bütçe ${n0(p.totalBudget)}, harcanan ${n0(C.spent(p.id))}`))
      + sec('Para', [`- Toplam harcama ${n0(T.spent)}; ödenmemiş borç ${n0(T.payable)}; onaylı hakediş borcu ${n0(T.hakBorc)}; alacak ${n0(T.receivable)}`, `- Kasa ${n0(C.cashBalance())}`, `- Bu ay (${mk}): ${cats(mk)}`, `- Geçen ay: ${cats(U.monthKey(U.addMonths(mk + '-01', -1)))}`])
      + sec('Firmalara borç', cut(Object.entries(debt).sort((x, y) => y[1].s - x[1].s), 20).map(([k, v]) => `- ${k}: ${n0(v.s)}${v.late ? ` (${n0(v.late)} gecikmiş)` : ''}`))
      + sec('Açık çek/senet', cut(chq, 20).map((c) => `- ${c.due}: ${c.dir === 'alinan' ? 'alınan' : 'verilen'} ${n0(c.amount)}`))
      + sec('Stok', cut(C.scope('materials'), 60).map(stockRow))
      + sec('Sözleşmeler', cut(C.scope('contracts'), 25).map((c) => { const s = C.contractStats(c); return `- ${c.title} (${firm(c.firmId)}, ${c.dir === 'gelir' ? 'işverenden' : 'taşerona'}): ${n0(c.amount)}, gerçekleşen %${n0(s.cumPct)}, ödenen ${n0(s.paid)}, bitiş ${c.end || '?'}`; }))
      + sec('İş programı (bitmeyenler)', cut(C.scope('tasks').filter((x) => x.progress < 100), 40).map((x) => `- ${x.name}: %${n0(x.progress)}, ${x.start} – ${x.end}, ${C.taskStatus(x)}`))
      + sec('Açık görevler', cut(C.scopeG('todos').filter(C.todoOpen), 30).map((x) => `- ${x.title}${x.due ? `, son gün ${x.due}` : ''}`))
      + sec('Personel (adsız)', [`- ${Object.entries(roles).map(([k, v]) => `${v} ${k || 'görevi yazılmamış'}`).join(', ') || 'kayıt yok'}; son 30 gün ${U.round2(labor.days)} yevmiye, ${n0(labor.total)} işçilik`])
      + sec('Satış', T.us.total ? [`- ${T.us.total} bağımsız bölüm: ${T.us.sold} satıldı, ${T.us.free} müsait; tahsil edilen ${n0(T.us.collected)}, gecikmiş taksit ${n0(T.us.overdue)}`] : [])
      + sec('Son beton dökümleri', cut(C.scope('concrete').slice().sort((x, y) => String(y.date).localeCompare(String(x.date))), 10).map((x) => `- ${x.date}: ${x.cls || ''} ${x.qty || ''} m³, ${x.element || ''}`))
    ).slice(0, 30000);
  };

  /* Model metni güvenilmez: önce tamamı kaçırılır, sonra yalnızca kalın yazı, satır ve liste biçimlenir */
  K.html = (text) => {
    let out = '', ul = false;
    String(text).split(/\n+/).forEach((l) => {
      const li = l.match(/^\s*(?:[-*•]|\d+[.)])\s+(.*)$/), h = esc(li ? li[1] : l.replace(/^#+\s*/, '')).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
      if (li && !ul) out += '<ul>'; if (!li && ul) out += '</ul>'; ul = !!li; if (h.trim()) out += li ? `<li>${h}</li>` : `<p>${h}</p>`;
    });
    return out + (ul ? '</ul>' : '');
  };

  const MSG = { ai_quota: 'Firmanızın bu ayki yapay zekâ soru hakkı doldu. Cihazdaki asistan çalışmaya devam eder.', ai_paused: 'Yapay zekâ şu anda kapalı. Daha sonra yeniden deneyin.', ai_not_configured: 'Yapay zekâ henüz açılmadı.', ai_refused: 'Yapay zekâ bu soruyu yanıtlamadı. Başka türlü sormayı deneyin.', ai_failed: 'Yapay zekâ şu anda cevap veremedi, soru hakkınızdan düşülmedi. Biraz sonra yeniden deneyin.', license_readonly: 'Lisansınız askıda olduğu için yapay zekâ kapalı.' };
  /** → sohbet iletisi ({ html, intent, cloud }) */
  K.ask = async (question, msgs) => {
    const history = msgs.filter((m) => m.cloud).slice(-3).flatMap((m) => [{ me: true, text: m.cloud.q }, { me: false, text: m.cloud.text }]);
    const { data, error } = await SS.cloud.client.functions.invoke('ai-chat', { body: { workspace_id: SS.cloud.ws, question, context: K.context(), history } });
    if (error || !data) {
      let code = ''; try { code = (await error.context.json()).error; } catch (e) { /* gövde yok: bağlantı sorunu */ }
      if (code === 'ai_consent_required' && K.state) K.state.consent = false;
      return { html: esc(MSG[code] || (code ? SS.cloud.msg(code) : 'Yapay zekâya ulaşılamadı. İnternet bağlantınızı kontrol edin.')), intent: 'cloud' };
    }
    K.state = { consent: true, used: data.used, limit: data.limit };
    return { html: `${K.html(data.text)}${data.truncated ? '<p class="sub">Cevap uzun olduğu için burada kesildi.</p>' : ''}<p class="sub">Yapay zekâ cevabı · yanılabilir, önemli kararlarda kontrol edin · bu ay ${data.used}/${data.limit} soru</p>`, intent: 'cloud', cloud: { q: question, text: data.text.slice(0, 2000) } };
  };

  K.consent = () => new Promise((resolve) => {
    let ok = false;
    ui.sheet({ title: 'Yapay zekâya sorulsun mu?', cls: 'small', noFocus: true, onClose: () => resolve(ok),
      body: `<p class="confirm-p">Cihazdaki asistanın çözemediği sorular, izin verirseniz <b>Anthropic</b> firmasının (ABD) yapay zekâsı Claude’a gönderilir.</p>
        <p><b>Gönderilen:</b> sorunuz, son yapay zekâ cevapları ve kısa bir firma özeti (şantiyeler, tutarlar, firma adları, stok, sözleşmeler, iş programı, görev başlıkları).</p>
        <p><b>Gönderilmeyen:</b> personel ve müşteri listeleri, telefonlar, fotoğraf ve belgeler. Sorunuza ya da görev başlığına yazdığınız adlar ise metinle birlikte gider.</p>
        <p class="sub">Anthropic, güvenlik için iletileri 30 gün saklayabilir. İzni Ayarlar’dan istediğiniz an geri alabilirsiniz; vermezseniz cihazdaki asistan aynen çalışır.${(window.SS_CONFIG || {}).privacyUrl ? ` <a href="${esc(window.SS_CONFIG.privacyUrl)}" target="_blank" rel="noopener">Aydınlatma metni</a>` : ''}</p>`,
      footer: '<button class="btn ghost" data-sheet-close>Hayır</button><button class="btn primary" id="aiYes">Açık rıza veriyorum</button>',
      mount(el, api) { el.parentElement.querySelector('#aiYes').onclick = async (ev) => { ev.target.disabled = true; try { await SS.cloud.rpc('ai_set_consent', { p_version: VERSION, p_accept: true }); K.state = Object.assign({}, K.state, { consent: true }); ok = true; api.close(); } catch (e) { ev.target.disabled = false; ui.toast(SS.cloud.msg(e), 'bad'); } }; } });
  });
  SS.actions['ai.cloud'] = async (el) => { const q = el.dataset.q; if (!(K.state || (await K.load()) || {}).consent && !(await K.consent())) return; SS.ai.sendCloud(q); };
  SS.actions['set.aiConsent'] = async () => {
    try {
      if ((K.state || {}).consent) { await SS.cloud.rpc('ai_set_consent', { p_version: VERSION, p_accept: false }); K.state.consent = false; ui.toast('İzin geri alındı; sorularınız cihazda kalır', 'info'); }
      else if (await K.consent()) ui.toast('Yapay zekâ açıldı');
    } catch (e) { ui.toast(SS.cloud.msg(e), 'bad'); }
    ui.rerender();
  };
})();
