/* E-Sefim — bulut yapılandırması
   Bu iki değer boşsa uygulama bugüne kadarki gibi YALNIZCA bu cihazda çalışır (hesap/giriş/senkron yok).
   Doldurulunca giriş zorunlu olur ve veriler firmaya bağlı olarak buluta eşitlenir.

   Supabase panelinde: Project Settings → API Keys
     supabaseUrl     = Project URL            (ör. https://abcdxyz.supabase.co)
     supabaseAnonKey = "publishable" anahtar (sb_publishable_…)  (herkese açık olması NORMALDİR; güvenliği RLS sağlar)
   ASLA buraya "service_role" / "secret" (sb_secret_…) anahtarını koymayın. */
window.SS_CONFIG = {
  supabaseUrl: 'https://sdqgtgcbxekxdhwhyypp.supabase.co',   // proje: santiye-sefi · Central EU (Frankfurt)
  supabaseAnonKey: 'sb_publishable_miFqPG55EGPRTv6EEHlPfw_9ADvb0-F',
  /* LANSMAN KİLİDİ — 25.12.2026'da açıldı (Resend SMTP bağlandı): giriş herkes için zorunlu, veriler buluta eşitlenir.
     false yapılırsa bulut yalnızca localhost'ta ve ?bulut=1 ile açılan tarayıcıda çalışır; diğer herkes yalnızca cihazında kullanır. */
  launched: true,
  /* true: davetler Edge Function (invite-send) ile e-postayla gönderilir. Fonksiyonlar dağıtılıp e-posta sağlayıcısı (RESEND_API_KEY) ayarlanınca açın. */
  emailInvites: false,
  /* true: cihazdaki asistanın çözemediği sorular, kullanıcı açık rıza verirse Claude'a sorulur (ai-chat fonksiyonu + ANTHROPIC_API_KEY kurulunca açın) */
  cloudAI: false,
  /* Uygulama kapalıyken bildirim: VAPID AÇIK anahtarı (push-send fonksiyonu ve zamanlayıcı kurulunca yazın). Boşsa hatırlatmalar yalnızca uygulama açıkken gelir */
  pushKey: '',
  /* Hukuki sayfa adresleri (Faz 3'te site yayınlanınca doldurulur); boşsa metin bağlantısız görünür */
  termsUrl: 'https://e-sefim.shop/kullanim-kosullari.html',
  privacyUrl: 'https://e-sefim.shop/gizlilik-kvkk.html',
};
(function () {
  const c = window.SS_CONFIG; if (c.launched) return;
  let on = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  try {
    const q = new URLSearchParams(location.search).get('bulut');
    if (q === '1') localStorage.setItem('santiyesefi.bulutTest', '1');
    if (q === '0') localStorage.removeItem('santiyesefi.bulutTest');
    on = on || localStorage.getItem('santiyesefi.bulutTest') === '1';
  } catch (e) { /* depolama kapalı: kilitli kal */ }
  if (!on) { c.supabaseUrl = ''; c.supabaseAnonKey = ''; }
})();
