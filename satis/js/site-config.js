/* E-Sefim — site yapılandırması
   [ZORUNLU …] ile başlayan her değer, siteyi YAYINLAMADAN önce gerçek bilgiyle değiştirilmelidir:
   mesafeli satış sözleşmesi, fatura ve iyzico mağaza incelemesi bu bilgileri ister. publish-site.ps1 doldurulmamış alan varken yayın paketi üretmez. */
window.SITE = {
  brand: 'E-Sefim',
  company: {
    legalName: 'Ali Kotil',
    taxOffice: '',
    taxNo: '',
    mersis: '',                                   // (varsa) MERSİS no
    address: 'Erenler, Sakarya',
    phone: '',
    email: 'destek@e-sefim.shop',
    kep: '',                                      // (varsa) KEP adresi
  },
  appUrl: 'https://e-sefim.shop',                 // uygulamanın (PWA) yayın adresi — docs/ klasörünün yayınlandığı yer
  supabaseUrl: 'https://sdqgtgcbxekxdhwhyypp.supabase.co',                                // Boş bırakın: publish-site.ps1 yayın paketine js/config.js'teki adresi yazar
  supabaseAnonKey: 'sb_publishable_miFqPG55EGPRTv6EEHlPfw_9ADvb0-F',                            // Boş bırakın: herkese açık anahtar da js/config.js'ten yazılır. Yönetici (gizli) anahtar ASLA buraya yazılmaz
  demoPayment: true,                              // DEMO: "Öde" → "Ödendi"; kart sorulmaz, para çekilmez, lisans değişmez. Gerçek satış için false (o zaman [ZORUNLU] alanlar dolmalı)
  legalApproved: false,                           // hukuki metinleri avukat onayladıktan sonra true yapın (uyarı bandı kalkar)
  legalDate: '26 Aralık 2026',                     // hukuki metinlerin son güncelleme tarihi
};
