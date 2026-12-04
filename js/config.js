/* Şantiye Şefi — bulut yapılandırması
   Bu iki değer boşsa uygulama bugüne kadarki gibi YALNIZCA bu cihazda çalışır (hesap/giriş/senkron yok).
   Doldurulunca giriş zorunlu olur ve veriler firmaya bağlı olarak buluta eşitlenir.

   Supabase panelinde: Project Settings → API Keys
     supabaseUrl     = Project URL            (ör. https://abcdxyz.supabase.co)
     supabaseAnonKey = "publishable" anahtar (sb_publishable_…)  (herkese açık olması NORMALDİR; güvenliği RLS sağlar)
   ASLA buraya "service_role" / "secret" (sb_secret_…) anahtarını koymayın. */
window.SS_CONFIG = {
  supabaseUrl: 'https://sdqgtgcbxekxdhwhyypp.supabase.co',   // proje: santiye-sefi · Central EU (Frankfurt)
  supabaseAnonKey: 'sb_publishable_miFqPG55EGPRTv6EEHlPfw_9ADvb0-F',
  /* LANSMAN KİLİDİ — false iken bulut kipi yalnızca şunlarda açılır:
       • localhost / 127.0.0.1 (geliştirme)
       • adres sonuna ?bulut=1 eklenerek açılan tarayıcı (o tarayıcıda hatırlanır; ?bulut=0 ile kapanır)
     Diğer herkes (canlı site, APK) eskisi gibi yalnızca cihazda çalışır.
     Neden: Supabase ücretsiz planın e-posta göndericisi yalnızca proje ekibine e-posta atar; kendi SMTP'miz (Resend)
     bağlanmadan gerçek kullanıcılar doğrulama e-postası alamaz ve giriş yapamaz.
     Resend SMTP bağlanıp uçtan uca denendikten sonra true yapın. */
  launched: false,
  /* true: davetler Edge Function (invite-send) ile e-postayla gönderilir. Fonksiyonlar dağıtılıp e-posta sağlayıcısı (RESEND_API_KEY) ayarlanınca açın. */
  emailInvites: false,
  /* Hukuki sayfa adresleri (Faz 3'te site yayınlanınca doldurulur); boşsa metin bağlantısız görünür */
  termsUrl: '',
  privacyUrl: '',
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
