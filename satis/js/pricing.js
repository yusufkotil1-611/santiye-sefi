// E-Sefim — paket ve fiyat tablosu (TEK KAYNAK).
// Bu dosya üç yerde kullanılır: Edge Function'lar (sunucuda fiyat hesabı — istemciye asla güvenilmez), web sitesi (site/js/pricing.js
// birebir kopyadır; test aynılığını denetler) ve testler. SQL'deki `billing_plans` tohumu da bu tabloyla aynı olmak zorundadır (test denetler).
// Fiyatlar TL, AYLIK, KDV HARİÇ. Yıllık = 10 ay (2 ay hediye). KDV %20 (mali müşavirle teyit edilecek).

export const VAT_RATE = 0.20;
export const YEARLY_MONTHS = 10;
export const PERIODS = ['monthly', 'yearly'];
export const TERMINAL_OPTIONS = [3, 5, 10];

// KARAR (2026-12-21): Şantiye AI TÜM paketlerde aynıdır (cihaz içinde çalışan yerel asistan); fiyat yalnızca terminal sayısı, şantiye,
// depolama, izleyici, roller ve destek ile artar. Bulut yapay zekâ kotası da aynıdır: terminal başına ayda 100 soru (`limits.aiQuestions` = SQL plans tablosu)
// fiyat sayfasında gösterilmez; kullanım uygulamanın Ayarlar sayfasında yazar.
// features: { t: metin, soon?: true }  — `soon`: henüz yayında OLMAYAN özellik; sitede "Yakında" etiketiyle gösterilir (olmayan şey satılmaz).
export const TIERS = {
  starter: {
    id: 'starter', name: 'Başlangıç', minTerminals: 1, tagline: 'Tek şantiye şefi ve küçük ekipler için',
    limits: { activeProjects: 3, storageGb: 5, freeViewers: 0, aiQuestions: 100, aiDeep: 0 },
    features: [{ t: '3 terminal dahil' }, { t: 'Tüm operasyon modülleri' }, { t: '3 aktif şantiye' }, { t: '5 GB fotoğraf ve belge' }, { t: 'Bulut yedek + ekip çalışması' },
      { t: 'Şantiye AI asistanı (tüm paketlerde aynı)' }, { t: 'E-posta desteği' }],
  },
  pro: {
    id: 'pro', name: 'Profesyonel', minTerminals: 1, tagline: 'Büyüyen firmalar için en çok tercih edilen', popular: true,
    limits: { activeProjects: 15, storageGb: 30, freeViewers: 2, aiQuestions: 100, aiDeep: 0 },
    features: [{ t: '3 terminal dahil, sonrası terminal başına 750 ₺' }, { t: '15 aktif şantiye' }, { t: '30 GB depolama' }, { t: 'Roller ve yetkiler (muhasebe, yönetici…)' }, { t: '2 ücretsiz izleyici (patron, yapı denetim)' },
      { t: 'Şantiye AI asistanı (tüm paketlerde aynı)' }, { t: 'E-posta + WhatsApp desteği' }],
  },
  enterprise: {
    id: 'enterprise', name: 'Kurumsal', minTerminals: 3, tagline: 'Çok şantiyeli, çok ekipli firmalar için',
    limits: { activeProjects: null, storageGb: 150, freeViewers: 5, aiQuestions: 100, aiDeep: 0 },
    features: [{ t: '10 terminal dahil, sonrası terminal başına 750 ₺' }, { t: 'Sınırsız aktif şantiye' }, { t: '150 GB depolama' }, { t: '5 ücretsiz izleyici' }, { t: 'Şantiye AI asistanı (tüm paketlerde aynı)' },
      { t: 'İşlem geçmişi (denetim kaydı)', soon: true }, { t: 'Öncelikli destek ve kurulum yardımı' }],
  },
};

// ---- Fiyat mantığı (2026-12-26, pazar araştırmasıyla; kaynaklar ve hesap: arastirma/FIYAT-ARASTIRMASI-2026-12.md) --------------
// Fiyat = paketin fiyatı (içinde INCLUDED_TERMINALS kadar terminal) + fazladan her terminal için EXTRA_TERMINAL. Üç kural:
//   1) Fazladan terminal HER pakette ve HER sayıda aynı fiyattır (müşteri "neden bende farklı" demesin).
//   2) En ucuz paket 2.000 ₺'nin altına inmez (ürün sahibinin kararı).
//   3) Sınırlar paketle büyür: şantiye, depolama, izleyici, görevler, destek. Başlangıç en fazla 3 terminaldir.
// PRICES'ta dahil sayının altındaki seçenekler (ör. Profesyonel 1 terminal) paket fiyatındadır ve sitede GÖSTERİLMEZ (terminalOptions).
// 10 terminalden fazlası: uygulamadan terminal eklenir ya da teklif istenir.
export const BASE_PRICE = { starter: 2000, pro: 3000, enterprise: 9900 };
export const INCLUDED_TERMINALS = { starter: 3, pro: 3, enterprise: 10 };
export const EXTRA_TERMINAL = 750;
/** Ücretsiz deneme süresi (gün); veritabanındaki create_workspace ve uygulamadaki paket seçimiyle aynı (test denetler) */
export const TRIAL_DAYS = { starter: 14, pro: 7, enterprise: 3 };
const PRICED_TERMINALS = { starter: [1, 2, 3], pro: [1, 2, 3, 5, 10], enterprise: [3, 5, 10] };
const monthlyNet = (tier, n) => BASE_PRICE[tier] + EXTRA_TERMINAL * Math.max(0, n - INCLUDED_TERMINALS[tier]);

// Aylık, KDV hariç, TL — terminal sayısına göre; yukarıdaki formülden üretilir
export const PRICES = Object.fromEntries(Object.entries(PRICED_TERMINALS).map(([tier, list]) => [tier, Object.fromEntries(list.map((n) => [n, monthlyNet(tier, n)]))]));

/** Sitede seçilebilen terminal sayıları: paketin içindekinden başlar */
export const terminalOptions = (tier) => TERMINAL_OPTIONS.filter((n) => PRICES[tier] && PRICES[tier][n] != null && n >= INCLUDED_TERMINALS[tier]);
/** Elle yazılan sayı: paketin içindekinden az olamaz (azı aynı fiyattır); Başlangıç 3'te sabit. Hazır satış satırı (billing_plans) olmayan sayılar
 *  şimdilik yalnızca DEMO ödemede seçilir; gerçek ödeme açılmadan önce bu sayılar için de fiyat planı gerekir (isValid gerçek satışı denetler). */
export const MIN_TERMINALS = 3, MAX_TERMINALS = 200;
const topTerminals = (tier) => (tier === 'starter' ? INCLUDED_TERMINALS.starter : MAX_TERMINALS);
export const canChoose = (tier, n) => !!INCLUDED_TERMINALS[tier] && Number.isInteger(n) && n >= INCLUDED_TERMINALS[tier] && n <= topTerminals(tier);
/** İstenen sayıya bu pakette en yakın seçilebilir sayı */
export const nearestTerminals = (tier, n) => Math.min(topTerminals(tier), Math.max(INCLUDED_TERMINALS[tier], n));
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
  for (const tier of Object.keys(PRICES)) for (const n of Object.keys(PRICES[tier])) for (const period of PERIODS) out.push(planKey(tier, n, period));
  return out;
}

/**
 * Fiyat teklifi (custom: elle yazılan sayı da olur). Tutarlar kuruş cinsinden TAM SAYI (kayan nokta hatası yok).
 * @returns {{key,tier,terminals,period,months,netKurus,vatKurus,grossKurus,netTL,grossTL,perMonthGrossTL,yearlySavingsGrossTL}}
 */
export function quote(tier, terminals, period, { custom = false } = {}) {
  if (!isValid(tier, terminals, period) && !(custom && canChoose(tier, terminals) && PERIODS.includes(period))) throw new Error('invalid_plan');
  const months = period === 'yearly' ? YEARLY_MONTHS : 1;
  const monthly = monthlyNet(tier, terminals), netKurus = monthly * months * 100;
  const vatKurus = Math.round(netKurus * VAT_RATE);
  const grossKurus = netKurus + vatKurus;
  const monthlyGross = Math.round(monthly * 100 * (1 + VAT_RATE));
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
