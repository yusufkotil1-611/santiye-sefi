/* E-Sefim — Hesap & Lisans → terminal ekle / depolama yükselt (yalnızca sahip ve yönetici).
   DEMO: kart sorulmaz, istek gitmez, sınırlar değişmez. Gerçek ödeme bağlanınca `pay` sunucudan yapılacak. */
(function () {
  const SS = window.SS, U = SS.U, ui = SS.ui, I = ui.icon, esc = U.esc;
  /* Aylık, KDV hariç. TERMINAL, site/js/pricing.js → PRICES ile AYNI (test denetler). DEPOLAMA fiyatları demodur. */
  const TERMINAL = { starter: { 1: 2000, 2: 3700, 3: 5100 }, pro: { 1: 3000, 2: 5550, 3: 7650, 5: 11700, 10: 21000 }, enterprise: { 3: 10700, 5: 16400, 10: 29400 } };
  const STORAGE = { 10: 150, 50: 500, 100: 850 }, VAT = 0.2;
  const storageOptions = () => Object.entries(STORAGE).map(([g, net]) => ({ v: +g, t: `+${g} GB`, d: 'fotoğraf ve belge alanı', net }));
  /* Elle yazılan sayı: tablodaki noktaların arası orantılı, son noktadan sonrası son birim fiyatla. Tablodaki sayılarda sonuç tabloyla aynıdır. */
  function between(points, n, step) {
    const ks = Object.keys(points).map(Number).sort((a, b) => a - b), last = ks[ks.length - 1];
    if (points[n] != null) return points[n];
    if (n > last) return Math.round((points[last] / last) * n / step) * step;
    const hi = ks.find((k) => k > n), lo = ks.filter((k) => k < n).pop() || 0, a = lo ? points[lo] : 0;
    return Math.round((a + ((points[hi] - a) * (n - lo)) / (hi - lo)) / step) * step;
  }
  const MAX = { terminal: 200, storage: 5000 }, MIN_GB = 5;
  /** Paketin en çok terminal sayısı (Başlangıç 3; diğerlerinde üst sınır yok sayılır) */
  const maxTerminal = (plan) => (plan === 'starter' ? 3 : MAX.terminal);
  /** n terminal EKLEMENİN seçeneği (toplam değil); fiyat = yeni toplamın fiyatı − şimdiki toplamın fiyatı. Geçersizse null */
  function terminalCustom(plan, now, n) {
    if (!TERMINAL[plan] || !Number.isInteger(n) || n < 1 || now + n > maxTerminal(plan)) return null;
    return { v: n, t: `+${n} terminal`, d: `${n} kişi daha`, net: Math.max(0, between(TERMINAL[plan], now + n, 50) - between(TERMINAL[plan], now, 50)) };
  }
  const terminalOptions = (plan, now) => [1, 2, 5].map((n) => terminalCustom(plan, now, n)).filter(Boolean);
  const storageCustom = (g) => (Number.isInteger(g) && g >= MIN_GB && g <= MAX.storage ? { v: g, t: `+${U.num(g)} GB`, net: between(STORAGE, g, 5) } : null);
  SS.buy = { TERMINAL, STORAGE, terminalOptions, storageOptions, terminalCustom, storageCustom, maxTerminal };

  const tl = (n) => `${U.num(n)} ₺`;
  /* own: { label, unit, min, max, make(n) } — listedekilerden başka bir sayı yazmak için */
  function open(title, now, opts, none, own) {
    if (!opts.length && own.min > own.max) return ui.sheet({ title, cls: 'small', noFocus: true, body: `<p class="confirm-p">${none}</p>` });
    return ui.sheet({
      title, cls: 'small', noFocus: true,
      body: `<div data-buy><p class="confirm-p">${now}</p><div class="wl-list" style="margin-top:12px">${opts.map((o, i) => `<button class="wl-item" data-o="${i}"><span class="grow"><b>${o.t}</b><small>${o.d}</small></span><b>+${tl(o.net)}<small> / ay + KDV</small></b></button>`).join('')}</div>
        <form data-own novalidate style="margin-top:16px"><label><b style="display:block;margin-bottom:6px">${own.label}</b><div class="row" style="gap:8px;flex-wrap:nowrap"><input class="input grow" type="number" inputmode="numeric" min="${own.min}" max="${own.max}" step="1" placeholder="ör. ${own.eg}" aria-describedby="buyOwn"><button class="btn primary" disabled>Devam</button></div></label><p class="sub" id="buyOwn" aria-live="polite" style="margin-top:6px">${own.hint}</p></form>
        <p class="sub" style="margin-top:12px">Demo: para çekilmez.</p></div>`,
      mount(el) {
        const box = el.querySelector('[data-buy]'), f = box.querySelector('[data-own]'), inp = f.querySelector('input'), go = f.querySelector('button'), hint = f.querySelector('#buyOwn');
        inp.oninput = () => { const o = own.make(Number(inp.value)); go.disabled = !o; hint.textContent = !inp.value ? own.hint : o ? `+${tl(o.net)} / ay + KDV` : own.hint; };
        f.onsubmit = (e) => { e.preventDefault(); const o = own.make(Number(inp.value)); if (o) pay(o); };
        box.onclick = (e) => { const b = e.target.closest('[data-o]'); if (b) pay(opts[+b.dataset.o]); };
        const pay = (o) => {
          const vat = o.net * VAT;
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
    if (el.dataset.k === 'storage') return open('Depolama yükselt', `Şu an ${U.num(Number(i.storage.limit_bytes) / 1073741824)} GB alanınız var.`, storageOptions(), '',
      { label: 'Başka bir miktar (GB)', eg: 25, min: MIN_GB, max: MAX.storage, hint: `Eklemek istediğiniz GB: en az ${MIN_GB}, en fazla ${U.num(MAX.storage)}.`, make: storageCustom });
    const now = i.terminals.limit, top = maxTerminal(i.plan.id);
    return open('Terminal ekle', 'Kaç terminal eklemek istiyorsunuz? Her terminal, ekibinizden bir kişinin girişidir.', terminalOptions(i.plan.id, now),
      `${esc(i.plan.name)} paketinde en fazla terminal sayısına ulaştınız. Daha fazlası için <a href="https://e-sefim.shop/satis/fiyatlar.html">paketlere bakın</a>.`,
      { label: 'Başka bir sayı', eg: Math.min(3, top - now), min: 1, max: top - now, hint: `Eklemek istediğiniz terminal: en az 1, en fazla ${top - now}.`, make: (n) => terminalCustom(i.plan.id, now, n) });
  };
})();
