/* Şantiye Şefi — açılış */
/* Ana ekrana yükleme (PWA): tarayıcı izin verdiğinde Ayarlar'da "Yükle" düğmesi görünür */
(function () {
  const SS = window.SS;
  SS.pwa = { ev: null, can() { return !!this.ev && !window.AndroidBridge; } };
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); SS.pwa.ev = e; if (SS.ui && SS.ui.current && SS.ui.current.name === 'settings') SS.ui.rerender(); });
  window.addEventListener('appinstalled', () => { SS.pwa.ev = null; if (SS.ui && SS.ui.toast) SS.ui.toast('Şantiye Şefi ana ekrana yüklendi'); });
  SS.actions['pwa.install'] = async () => { const e = SS.pwa.ev; if (!e) return; e.prompt(); try { await e.userChoice; } catch (x) { /* */ } SS.pwa.ev = null; SS.ui.rerender(); };
})();
(async function () {
  const SS = window.SS;
  try {
    if (SS.cloud && SS.cloud.enabled) {
      /* Bulut kipi: giriş → firma → (varsa) eski yerel veriyi aktar → eşitleme. Yerel veri firmaya özel anahtarla yüklenir. */
      const t = (() => { try { return JSON.parse(localStorage.getItem(SS.store.LEGACY_KEY) || '{}').settings || {}; } catch (e) { return {}; } })();
      SS.store.key = 'santiyesefi.pending.v1';        // firma seçilene kadar geçici anahtar: eski yerel veri (LEGACY_KEY) yanlışlıkla ezilmesin
      SS.store.fresh(); Object.assign(SS.cfg, { theme: t.theme || 'auto', sound: t.sound !== false });   // giriş ekranları için tema/ses tercihi
      SS.ui.applyTheme();
      await SS.account.boot();
    } else if (!SS.store.load()) SS.store.fresh();    // örnek veri yok: temiz başlangıç
    SS.ui.applyTheme();
    if (!SS.cfg.onboarded) await SS.welcome.run();    // ilk giriş: "Bana ne ile hitap etmek istersiniz?" (bulut kipinde hesap açılışında sorulur)
    SS.ui.shell();
    if (!location.hash || location.hash === '#') history.replaceState(null, '', '#/dashboard');
    SS.ui.route();
    if (SS.account && SS.account.afterShell) SS.account.afterShell();
    if (SS.welcome.wantsProject) { SS.welcome.wantsProject = false; setTimeout(() => SS.actions['proj.new'](), 450); }
    else if (SS.store.hasDemo() && !SS.cfg.demoAsked) setTimeout(() => SS.welcome.offerDemoCleanup(), 700);
    /* Çevrimdışı çalışma: yalnızca web olarak yayınlandığında (http/https) ve Android uygulamasının dışında */
    if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol) && !window.AndroidBridge && !/^(localhost|127\.0\.0\.1)$/.test(location.hostname)) {
      navigator.serviceWorker.register('sw.js').then((reg) => {
        reg.addEventListener('updatefound', () => {
          const w = reg.installing; if (!w) return;
          w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) SS.ui.toast('Yeni sürüm indirildi — uygulamayı kapatıp açınca devreye girer', 'info'); });
        });
      }).catch(() => {});
    }
  } catch (e) {
    console.error(e);
    /* Eskiden tek düğme tüm veriyi kalıcı olarak siliyordu. Artık: önce yeniden dene; veriyi dosya olarak indir;
       sıfırlarken mevcut veri silinmez, ayrı bir anahtara taşınır (destekle geri alınabilir). */
    const key = (SS.store && SS.store.key) || 'santiyesefi.v1';
    window.__ssBootRescue = {
      download() { try { const raw = localStorage.getItem(key) || '{}', a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([raw], { type: 'application/json' })); a.download = 'santiye-sefi-kurtarma-' + new Date().toISOString().slice(0, 10) + '.json'; document.body.appendChild(a); a.click(); a.remove(); } catch (x) { alert('İndirilemedi: ' + x.message); } },
      reset() { if (!confirm('Veriler bu cihazda ayrı bir kurtarma kaydına taşınacak ve uygulama boş başlayacak. Devam edilsin mi?')) return; try { const raw = localStorage.getItem(key); if (raw) localStorage.setItem(key + '.kurtarma-' + Date.now(), raw); localStorage.removeItem(key); } catch (x) { /* depolama dolu olabilir */ } location.reload(); },
    };
    document.getElementById('app').innerHTML = `<div class="boot"><b>Uygulama başlatılamadı</b><small>${SS.U.esc(e.message)}</small><button class="btn primary" onclick="location.reload()">Yeniden dene</button><button class="btn" onclick="__ssBootRescue.download()">Verilerimi dosya olarak indir</button><button class="btn ghost" onclick="__ssBootRescue.reset()">Boş başlat (veriler saklanır)</button></div>`;
  }
})();
