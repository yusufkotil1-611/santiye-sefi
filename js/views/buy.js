/* E-Sefim — Hesap & Lisans → terminal ekle / depolama yükselt (yalnızca sahip ve yönetici).
   DEMO: kart sorulmaz, istek gitmez, sınırlar değişmez. Gerçek ödeme bağlanınca `pay` sunucudan yapılacak. */
(function () {
  const SS = window.SS, U = SS.U, ui = SS.ui, I = ui.icon, esc = U.esc;
  /* Aylık, KDV hariç. TERMINAL, site/js/pricing.js → PRICES ile AYNI (test denetler). DEPOLAMA fiyatları demodur. */
  const TERMINAL = { starter: { 1: 2000, 2: 3700, 3: 5100 }, pro: { 1: 3000, 2: 5550, 3: 7650, 5: 11700, 10: 21000 }, enterprise: { 3: 10700, 5: 16400, 10: 29400 } };
  const STORAGE = { 10: 150, 50: 500, 100: 850 }, VAT = 0.2;
  /** Seçenekler: şimdikinden büyük terminal sayıları ve aradaki fiyat farkı */
  function terminalOptions(plan, now) {
    const p = TERMINAL[plan] || {}, base = p[now] != null ? p[now] : (p[1] || 0) * now;
    return Object.keys(p).map(Number).filter((n) => n > now).map((n) => ({ v: n, t: `${n} terminal`, d: `${n - now} kişi daha`, net: Math.max(0, p[n] - base) }));
  }
  const storageOptions = () => Object.entries(STORAGE).map(([g, net]) => ({ v: +g, t: `+${g} GB`, d: 'fotoğraf ve belge alanı', net }));
  SS.buy = { TERMINAL, STORAGE, terminalOptions, storageOptions };

  const tl = (n) => `${U.num(n)} ₺`;
  function open(title, now, opts, none) {
    if (!opts.length) return ui.sheet({ title, cls: 'small', noFocus: true, body: `<p class="confirm-p">${none}</p>` });
    return ui.sheet({
      title, cls: 'small', noFocus: true,
      body: `<div data-buy><p class="confirm-p">${now}</p><div class="wl-list" style="margin-top:12px">${opts.map((o, i) => `<button class="wl-item" data-o="${i}"><span class="grow"><b>${o.t}</b><small>${o.d}</small></span><b>+${tl(o.net)}<small> / ay + KDV</small></b></button>`).join('')}</div><p class="sub" style="margin-top:12px">Demo: para çekilmez.</p></div>`,
      mount(el) {
        const box = el.querySelector('[data-buy]');
        box.onclick = (e) => {
          const b = e.target.closest('[data-o]'); if (!b) return; const o = opts[+b.dataset.o], vat = o.net * VAT;
          box.innerHTML = `<dl class="acct-kv"><dt>Seçiminiz</dt><dd>${o.t}</dd><dt>Tutar</dt><dd>${tl(o.net)} / ay</dd><dt>KDV (%20)</dt><dd>${tl(vat)}</dd></dl><div style="font-size:28px;font-weight:800;margin:12px 0">${tl(o.net + vat)}</div><button class="btn primary block" data-pay>Öde</button><p class="sub" style="margin-top:12px">Demo: para çekilmez.</p>`;
          box.querySelector('[data-pay]').onclick = () => {
            box.innerHTML = `<div style="text-align:center"><div style="color:var(--ok)">${I('check')}</div><h2>Ödendi</h2><p class="confirm-p">${o.t} · ${tl(o.net + vat)}</p><p class="sub" style="margin-top:10px">Bu bir demodur: para çekilmedi, terminal sayınız ve depolama alanınız değişmedi.</p></div>`; SS.sound.ok();
          };
        };
      },
    });
  }
  SS.actions['acct.buy'] = (el) => {
    const i = SS.account.data.info; if (!i || !i.terminals) return;
    if (el.dataset.k === 'storage') return open('Depolama yükselt', `Şu an ${U.num(Number(i.storage.limit_bytes) / 1073741824)} GB alanınız var.`, storageOptions());
    return open('Terminal ekle', `Şu an <b>${i.terminals.limit} terminaliniz</b> var. Her terminal, ekibinizden bir kişinin girişidir.`, terminalOptions(i.plan.id, i.terminals.limit),
      `${esc(i.plan.name)} paketinde en fazla terminal sayısına ulaştınız. Daha fazlası için <a href="https://e-sefim.shop/satis/fiyatlar.html">paketlere bakın</a>.`);
  };
})();
