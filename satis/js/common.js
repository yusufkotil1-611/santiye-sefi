/* Ortak: üst çubuk, alt bilgi, işletme bilgisi yer tutucuları, taslak uyarısı */
(function () {
  const S = window.SITE || {};
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const here = location.pathname.split('/').pop() || 'index.html';
  const LOGO = '<svg viewBox="0 0 32 32" aria-hidden="true"><rect width="32" height="32" rx="9" fill="var(--brand)"/><path d="M6 24h20M9 24V15l7-6 7 6v9M13 24v-5h6v5" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  const demo = !!S.demoPayment;                                       // demo: gerçek satışa ait bölümler ([data-live]) kaldırılır
  if (demo) document.querySelectorAll('[data-live]').forEach((el) => el.remove());
  const link = (href, text) => `<a href="${href}" ${here === href ? 'aria-current="page"' : ''}>${text}</a>`;

  const header = document.getElementById('siteHeader');
  if (header) {
    header.innerHTML = `${demo ? '<div style="background:var(--warn-soft);color:var(--warn);text-align:center;font-weight:700;font-size:14px;padding:7px 12px">Demo: satın alma denemedir, para çekilmez.</div>' : ''}<div class="top"><div class="wrap"><a class="logo" href="index.html">${LOGO}${esc(S.brand)}</a>
      <nav class="nav" aria-label="Ana menü">${link('index.html#ozellikler', 'Özellikler')}${link('fiyatlar.html', 'Fiyatlar')}${demo ? '' : link('hesap.html', 'Hesabım')}
      <a class="btn primary sm" href="${esc(S.appUrl)}">Uygulamayı aç</a></nav></div></div>`;
  }
  const footer = document.getElementById('siteFooter');
  if (footer) {
    const c = S.company || {};
    footer.innerHTML = `<div class="foot"><div class="wrap"><div class="cols">
      <div><a class="logo" href="index.html" style="color:#fff">${LOGO}${esc(S.brand)}</a><p style="margin-top:12px;font-size:14px">Şantiye şeflerinin saha, finans, stok, personel ve satış işlerini tek yerde topladığı çevrimdışı çalışan yönetim uygulaması.</p>
        ${demo ? '' : '<div class="pay">Güvenli ödeme: <b style="color:#fff">iyzico</b> · Visa · Mastercard · Troy</div>'}</div>
      <div><h4>Ürün</h4><ul><li><a href="index.html#ozellikler">Özellikler</a></li><li><a href="fiyatlar.html">Fiyatlar</a></li>${demo ? '' : '<li><a href="hesap.html">Hesabım</a></li>'}<li><a href="${esc(S.appUrl)}">Uygulamayı aç</a></li></ul></div>
      <div><h4>Yasal</h4><ul>${demo ? `<li><a href="${esc(S.appUrl)}/kullanim-kosullari.html">Kullanım koşulları</a></li><li><a href="${esc(S.appUrl)}/gizlilik-kvkk.html">Gizlilik ve KVKK</a></li>` : `<li><a href="kullanim-kosullari.html">Kullanım koşulları</a></li><li><a href="gizlilik-kvkk.html">Gizlilik ve KVKK</a></li><li><a href="mesafeli-satis.html">Mesafeli satış sözleşmesi</a></li><li><a href="iade-iptal.html">İade ve iptal</a></li><li><a href="cerez.html">Çerez politikası</a></li>`}</ul></div>
      <div><h4>İletişim</h4><ul><li><a href="iletisim.html">İletişim</a></li><li>${esc(c.email)}</li>${c.phone ? `<li>${esc(c.phone)}</li>` : ''}</ul></div></div>
      <div class="fine"><span>© ${new Date().getFullYear()} ${esc(c.legalName)}${c.taxNo ? ` · Vergi: ${esc(c.taxOffice)} / ${esc(c.taxNo)}` : ''}</span><span>${esc(c.address)}</span></div></div></div>`;
  }
  // [data-co="legalName"] gibi yer tutucuları işletme bilgisiyle doldur; doldurulmamışsa görünür şekilde işaretle
  document.querySelectorAll('[data-co]').forEach((el) => {
    const v = (S.company || {})[el.dataset.co] || S[el.dataset.co] || '';
    el.textContent = v || '—'; if (/^\[ZORUNLU/.test(v)) el.classList.add('todo');
  });
  document.querySelectorAll('[data-site]').forEach((el) => { el.textContent = S[el.dataset.site] || ''; });
  document.querySelectorAll('[data-draft]').forEach((el) => {
    if (S.legalApproved) el.remove();
    else el.innerHTML = '<b>Taslak metin.</b> Bu belge hazır bir şablondur; yayına almadan önce bir avukat ve mali müşavir tarafından firmanıza göre gözden geçirilmelidir. Onaylandıktan sonra <code>site-config.js</code> içinde <code>legalApproved: true</code> yapılınca bu uyarı kalkar.';
  });
  document.querySelectorAll('[data-date]').forEach((el) => { el.textContent = S.legalDate || ''; });
})();
