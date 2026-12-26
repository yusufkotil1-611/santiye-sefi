// E-Sefim — paket ve fiyat tablosu (TEK KAYNAK).
// Bu dosya üç yerde kullanılır: Edge Function'lar (sunucuda fiyat hesabı — istemciye asla güvenilmez), web sitesi (site/js/pricing.js
// birebir kopyadır; test aynılığını denetler) ve testler. SQL'deki `billing_plans` tohumu da bu tabloyla aynı olmak zorundadır (test denetler).
// Fiyatlar TL, AYLIK, KDV HARİÇ. Yıllık = 10 ay (2 ay hediye). KDV %20 (mali müşavirle teyit edilecek).

export const VAT_RATE = 0.20;
export const YEARLY_MONTHS = 10;
export const PERIODS = ['monthly', 'yearly'];
export const TERMINAL_OPTIONS = [1, 2, 3, 5, 10];

// KARAR (2026-12-21): Şantiye AI TÜM paketlerde aynıdır (cihaz içinde çalışan yerel asistan); fiyat yalnızca terminal sayısı, şantiye,
// depolama, izleyici, roller ve destek ile artar. Bulut yapay zekâ kotası da aynıdır: terminal başına ayda 100 soru (`limits.aiQuestions` = SQL plans tablosu)
// fiyat sayfasında gösterilmez; kullanım uygulamanın Ayarlar sayfasında yazar.
// features: { t: metin, soon?: true }  — `soon`: henüz yayında OLMAYAN özellik; sitede "Yakında" etiketiyle gösterilir (olmayan şey satılmaz).
export const TIERS = {
  starter: {
    id: 'starter', name: 'Başlangıç', minTerminals: 1, tagline: 'Tek şantiye şefi ve küçük ekipler için (1–3 terminal)',
    limits: { activeProjects: 3, storageGb: 5, freeViewers: 0, aiQuestions: 100, aiDeep: 0 },
    features: [{ t: 'Tüm operasyon modülleri' }, { t: '3 aktif şantiye' }, { t: '5 GB fotoğraf ve belge' }, { t: 'Bulut yedek + ekip çalışması' },
      { t: 'Şantiye AI asistanı (tüm paketlerde aynı)' }, { t: 'E-posta desteği' }],
  },
  pro: {
    id: 'pro', name: 'Profesyonel', minTerminals: 1, tagline: 'Büyüyen firmalar için en çok tercih edilen', popular: true,
    limits: { activeProjects: 15, storageGb: 30, freeViewers: 2, aiQuestions: 100, aiDeep: 0 },
    features: [{ t: '15 aktif şantiye' }, { t: '30 GB depolama' }, { t: 'Roller ve yetkiler (muhasebe, yönetici…)' }, { t: '2 ücretsiz izleyici (patron, yapı denetim)' },
      { t: 'Şantiye AI asistanı (tüm paketlerde aynı)' }, { t: 'E-posta + WhatsApp desteği' }],
  },
  enterprise: {
    id: 'enterprise', name: 'Kurumsal', minTerminals: 3, tagline: 'Çok şantiyeli, çok ekipli firmalar için',
    limits: { activeProjects: null, storageGb: 150, freeViewers: 5, aiQuestions: 100, aiDeep: 0 },
    features: [{ t: 'Sınırsız aktif şantiye' }, { t: '150 GB depolama' }, { t: '5 ücretsiz izleyici' }, { t: 'Şantiye AI asistanı (tüm paketlerde aynı)' },
      { t: 'İşlem geçmişi (denetim kaydı)', soon: true }, { t: 'Öncelikli destek ve kurulum yardımı' }],
  },
};

// ---- Fiyat mantığı (2026-12-21) -------------------------------------------------------------------------------------------
// Fiyat = paketin TERMİNAL BAŞI taban fiyatı × terminal sayısı × (1 − terminal indirimi), 50 ₺'ye yuvarlanır. Üç kural:
//   1) Paketler arası fark sabit çarpandır: Profesyonel = 1,5 × Başlangıç, Kurumsal = 1,4 × Profesyonel (aynı terminal sayısında).
//   2) Terminal indirimi (2→%7,5 · 3→%15 · 5→%22 · 10→%30) TÜM paketlerde aynıdır; fiyat yalnızca terminal arttıkça artar.
//   3) Her paketin sınırları (şantiye, depolama, izleyici) o paketin SATILAN terminal aralığına göre boyutlandırılmıştır:
//      Başlangıç en fazla 3 terminal satılır (5 GB / 3 şantiye bu ekip için yeterli); 10 kişilik ekip 5 GB ile satılmaz.
// 11 terminal ve üzeri: sitede "teklif alın".
export const BASE_PER_TERMINAL = { starter: 2000, pro: 3000, enterprise: 4200 };
export const TERMINAL_DISCOUNT_PERMILLE = { 1: 0, 2: 75, 3: 150, 5: 220, 10: 300 };
export const OFFERED_TERMINALS = { starter: [1, 2, 3], pro: [1, 2, 3, 5, 10], enterprise: [3, 5, 10] };
const monthlyNet = (tier, n) => Math.round((BASE_PER_TERMINAL[tier] * n * (1000 - TERMINAL_DISCOUNT_PERMILLE[n])) / 1000 / 50) * 50;

// Aylık, KDV hariç, TL — terminal sayısına göre (satılan seçenekler); yukarıdaki formülden üretilir
export const PRICES = Object.fromEntries(Object.entries(OFFERED_TERMINALS).map(([tier, list]) => [tier, Object.fromEntries(list.map((n) => [n, monthlyNet(tier, n)]))]));

export const terminalOptions = (tier) => TERMINAL_OPTIONS.filter((n) => PRICES[tier] && PRICES[tier][n] != null);
export const maxTerminals = (tier) => { const o = terminalOptions(tier); return o[o.length - 1]; };
export const planKey = (tier, terminals, period) => `${tier}-${terminals}-${period}`;

export function parsePlanKey(key) {
  const m = /^([a-z]+)-(\d+)-(monthly|yearly)$/.exec(String(key || ''));
  return m ? { tier: m[1], terminals: Number(m[2]), period: m[3] } : null;
}

export function isValid(tier, terminals, period) {
  return !!(PRICES[tier] && PRICES[tier][terminals] != null && PERIODS.includes(period));
}

/** Tüm satılan paket anahtarları (22 adet): ödeme sağlayıcısında bu kadar fiyat planı açılır. */
export function allPlanKeys() {
  const out = [];
  for (const tier of Object.keys(PRICES)) for (const n of terminalOptions(tier)) for (const period of PERIODS) out.push(planKey(tier, n, period));
  return out;
}

/**
 * Fiyat teklifi. Tutarlar kuruş cinsinden TAM SAYI (kayan nokta hatası yok).
 * @returns {{key,tier,terminals,period,months,netKurus,vatKurus,grossKurus,netTL,grossTL,perMonthGrossTL,yearlySavingsGrossTL}}
 */
export function quote(tier, terminals, period) {
  if (!isValid(tier, terminals, period)) throw new Error('invalid_plan');
  const months = period === 'yearly' ? YEARLY_MONTHS : 1;
  const netKurus = PRICES[tier][terminals] * months * 100;
  const vatKurus = Math.round(netKurus * VAT_RATE);
  const grossKurus = netKurus + vatKurus;
  const monthlyGross = Math.round(PRICES[tier][terminals] * 100 * (1 + VAT_RATE));
  return {
    key: planKey(tier, terminals, period), tier, terminals, period, months, netKurus, vatKurus, grossKurus,
    netTL: netKurus / 100, grossTL: grossKurus / 100,
    perMonthGrossTL: period === 'yearly' ? grossKurus / 100 / 12 : grossKurus / 100,
    yearlySavingsGrossTL: period === 'yearly' ? (monthlyGross * 12 - grossKurus) / 100 : 0,
  };
}

export const formatTL = (n, digits = 0) =>
  new Intl.NumberFormat('tr-TR', { minimumFractionDigits: digits, maximumFractionDigits: digits }).format(n) + ' ₺';

export const PERIOD_LABEL = { monthly: 'aylık', yearly: 'yıllık' };
