/* E-Sefim — saha kolaylıkları, hesap ve okuma motorları (DOM'suz; Node'da test edilir):
   fatura karekodu, e-fatura / e-irsaliye dosyası (UBL), Excel'den yapıştırma, Şantiyem süreleri ve metni,
   taşeron aylık evrakı, ek iş, SGK asgari işçilik tahmini, fotoğraf damgası. */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc;

  Object.assign(SS.C, {
    /* KDV tevkifatı: alıcının kesip devlete yatırdığı KDV payı (onda kaç) */
    tevkifat: [['0', 'Yok'], ['4', '4/10 · yapım işi'], ['9', '9/10 · işgücü temini'], ['2', '2/10'], ['3', '3/10'], ['5', '5/10'], ['7', '7/10']],
    tevkifatLimit: 5e6,
    extraStatus: ['Taslak', 'Onay bekliyor', 'Onaylandı', 'Reddedildi'],
    extraTone: { Taslak: 'muted', 'Onay bekliyor': 'warn', Onaylandı: 'ok', Reddedildi: 'bad' },
    extraHow: ['İmzalı tutanak', 'WhatsApp mesajı', 'E-posta', 'Ek protokol', 'Sözlü (sonra belgelenecek)'],
    subDocs: ['SGK borcu yoktur yazısı', 'Aylık bordro', 'Maaş ödeme dekontu'],
  });

  /* ---------- sayı / tarih okuma ----------
     tr=true: Excel'den gelen Türkçe yazım ("1.250" bin iki yüz elli). tr=false: karekod / XML ("1250.00") */
  C.readNum = (v, tr = true) => {
    if (typeof v === 'number') return isFinite(v) ? v : null;
    let s = String(v ?? '').replace(/[\s\u00a0₺]|TL|TRY/gi, ''); if (!s) return null;
    const neg = /^\(.*\)$/.test(s) || /^-/.test(s); s = s.replace(/[()+-]/g, '');
    if (!/^[\d.,]+$/.test(s)) return null;
    const c = s.lastIndexOf(','), d = s.lastIndexOf('.');
    if (c >= 0 && d >= 0) s = c > d ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, '');
    else if (c >= 0) s = s.split(',').length > 2 ? s.replace(/,/g, '') : s.replace(',', '.');
    else if (d >= 0 && (s.split('.').length > 2 || (tr && /^[1-9]\d{0,2}\.\d{3}$/.test(s)))) s = s.replace(/\./g, '');
    const n = parseFloat(s); return isFinite(n) ? (neg ? -n : n) : null;
  };
  C.readDate = (v) => {
    const s = String(v ?? '').trim(); let y, m, d, r;
    if ((r = /^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/.exec(s))) [, y, m, d] = r;
    else if ((r = /^(\d{1,2})[-./](\d{1,2})[-./](\d{4}|\d{2})\b/.exec(s))) { [, d, m, y] = r; if (y.length === 2) y = '20' + y; } else return '';
    const iso = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`; return U.iso(U.parse(iso)) === iso ? iso : '';
  };

  /* ---------- fatura karekodu (GİB karekod standardı 1.1: düz JSON) ---------- */
  const qrPairs = (t) => {
    const s = String(t || '').replace(/^\uFEFF/, '').replace(/[“”„]/g, '"').trim(); let o = null;
    try { o = JSON.parse(s); } catch (e) { /* bozuk JSON: aşağıda tek tek okunur */ }
    if (!o || typeof o !== 'object') { o = {}; const re = /["']?([A-Za-z]+(?:\s*\(\s*%?\s*[\d.,]+\s*\))?)["']?\s*:\s*(?:"([^"]*)"|'([^']*)'|([^,}\r\n]*))/g; let m; while ((m = re.exec(s))) o[m[1]] = m[2] ?? m[3] ?? m[4]; }
    const out = {}; Object.keys(o).forEach((k) => { out[k.toLowerCase().replace(/ı/g, 'i').replace(/[\s%_]/g, '')] = String(o[k] ?? '').trim(); }); return out;
  };
  C.parseInvoiceQr = (text) => {
    const o = qrPairs(text), n = (k) => C.readNum(o[k], false), vkn = (o.vkntckn || '').replace(/\D/g, '');
    if (!vkn || !(o.no || o.ettn)) return null;
    const rates = Object.keys(o).map((k) => /^hesaplanankdv\(([\d.,]+)\)$/.exec(k)).filter(Boolean).map((m) => ({ rate: C.readNum(m[1], false), kdv: n(m[0]) || 0, base: n(`kdvmatrah(${m[1]})`) || 0 }));
    const x = { src: 'qr', vkn, buyer: (o.avkntckn || '').replace(/\D/g, ''), scenario: o.senaryo || '', type: (o.tip || '').toLocaleUpperCase('tr'), date: C.readDate(o.tarih), no: o.no || '', ettn: (o.ettn || '').toLowerCase(), cur: (o.parabirimi || 'TRY').toUpperCase(), rates };
    if (o.sevktarihi || o.sevkzamani || /SEVK|IRSALIYE|İRSALİYE/i.test(o.tip || '') || /IRSALIYE/i.test(o.senaryo || '')) return Object.assign(x, { kind: 'irsaliye', shipDate: C.readDate(o.sevktarihi), plate: o.plaka || '' });
    if (o.brutucret != null || o.netucret != null) { const kdv = n('kdvtutari') || 0, st = n('gvstopaj') || 0, tv = n('kdvtevkifat') || 0, br = n('brutucret') || 0; return Object.assign(x, { kind: 'smm', net: br, kdv, gross: U.round2(br + kdv), payable: n('tahsilat') || U.round2(br - st + kdv - tv) }); }
    const kdv = U.round2(U.sum(rates, (r) => r.kdv)), gross = n('vergidahil'), pay = n('odenecek');
    if (gross == null && pay == null) return null;
    return Object.assign(x, { kind: 'fatura', net: n('malhizmettoplam') ?? U.round2((gross ?? pay) - kdv), kdv, gross: gross ?? pay, payable: pay ?? gross });
  };

  /* ---------- fatura ↔ kayıtlar ---------- */
  C.firmByVkn = (vkn) => (vkn ? SS.D.firms.find((f) => String(f.taxNo || '').replace(/\D/g, '') === vkn) : null) || null;
  /* Aynı fatura daha önce girilmiş mi? Tekil numara (ETTN) ya da satıcı + fatura no */
  C.invDup = (v) => SS.D.expenses.find((e) => e.inv && ((v.ettn && e.inv.ettn === v.ettn) || (v.no && e.inv.no === v.no && e.inv.vkn === v.vkn))) || null;
  /* Kendi vergi numaramız: kayıtlı faturalarda en az iki kez alıcı olarak geçen numara */
  C.ownVkn = () => { const m = {}; SS.D.expenses.forEach((e) => { const b = e.inv && e.inv.buyer; if (b) m[b] = (m[b] || 0) + 1; }); const k = Object.keys(m).sort((a, b) => m[b] - m[a])[0]; return k && m[k] >= 2 ? k : ''; };
  C.invWarn = (v) => {
    const out = [], own = C.ownVkn(), dup = C.invDup(v);
    if (dup) out.push(['bad', `Bu fatura zaten girilmiş: ${U.fmtDate(dup.date)} · ${dup.desc} · ${U.money2(dup.amount)}`]);
    if (/İADE|IADE/.test(v.type)) out.push(['warn', 'Bu bir iade faturası. Gider olarak kaydetmeden önce kontrol edin.']);
    if (own && v.vkn === own) out.push(['bad', 'Bu faturayı siz kesmişsiniz; gider değil, gelir olabilir.']);
    else if (own && v.buyer && v.buyer !== own) out.push(['warn', `Fatura başka bir vergi numarasına kesilmiş (${v.buyer}).`]);
    if (v.cur && !['TRY', 'TL'].includes(v.cur)) out.push(['warn', `Fatura ${v.cur} cinsinden. Tutarı TL'ye çevirerek yazın.`]);
    if (v.payable != null && v.gross != null && v.gross - v.payable > 0.5) out.push(['info', `Fatura toplamı ${U.money2(v.gross)}; tevkifat veya indirim nedeniyle satıcıya ödenecek tutar ${U.money2(v.payable)}.`]);
    return out;
  };
  /* Bu firmanın son gideri: kategori ve ödeme alışkanlığı oradan gelir */
  C.firmLast = (firmId) => (firmId ? SS.D.expenses.filter((e) => e.firmId === firmId && !['hakedis', 'puantaj', 'kesinti'].includes(e.source)).sort((a, b) => b.date.localeCompare(a.date))[0] : null) || null;

  /* ---------- küçük XML okuyucu (ad alanı önekleri atılır; DTD işlenmez) ---------- */
  const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
  const unent = (s) => s.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (m, e) => { if (e[0] !== '#') return ENT[e.toLowerCase()] ?? m; const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1); return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : ''; });
  C.xml = (text) => {
    const root = { n: '#', a: {}, c: [], t: '' }, st = [root], re = /<!--[\s\S]*?-->|<!\[CDATA\[([\s\S]*?)\]\]>|<\?[\s\S]*?\?>|<![^>]*>|<\/([^\s>]+)\s*>|<([^\s/>]+)((?:\s+[^\s=>]+\s*=\s*(?:"[^"]*"|'[^']*'))*)\s*(\/?)>|([^<]+)/g; let m;
    while ((m = re.exec(text))) {
      const top = st[st.length - 1];
      if (m[1] != null) top.t += m[1]; else if (m[6] != null) top.t += unent(m[6]);
      else if (m[2]) { if (st.length > 1) st.pop(); }
      else if (m[3]) { const el = { n: m[3].replace(/^.*:/, ''), a: {}, c: [], t: '' }; (m[4] || '').replace(/([^\s=]+)\s*=\s*(?:"([^"]*)"|'([^']*)')/g, (x, k, p, q) => { el.a[k.replace(/^.*:/, '')] = unent(p ?? q); return x; }); top.c.push(el); if (!m[5]) st.push(el); }
    }
    return root;
  };
  const kids = (x, n) => (x ? x.c.filter((e) => e.n === n) : []);
  const at = (x, path) => path.split('/').reduce((e, n) => (e ? e.c.find((y) => y.n === n) : null), x);
  const tx = (x, path) => { const e = path ? at(x, path) : x; return e ? e.t.trim() : ''; };
  const deep = (x, n) => { for (const e of x.c) { if (e.n === n) return e; const r = deep(e, n); if (r) return r; } return null; };
  /* UBL-TR birim kodları → uygulamadaki birimler */
  const UNIT = { C62: 'adet', NIU: 'adet', EA: 'adet', H87: 'adet', KGM: 'kg', TNE: 'ton', MTR: 'm', MTK: 'm²', MTQ: 'm³', LTR: 'lt', BG: 'torba', PK: 'adet', PA: 'adet', SET: 'adet', KT: 'adet', CT: 'adet' };
  const party = (p) => {
    const id = kids(p, 'PartyIdentification').map((e) => at(e, 'ID')).find((e) => e && /VKN|TCKN/i.test(e.a.schemeID || '')), per = at(p, 'Person');
    return { vkn: id ? id.t.replace(/\D/g, '') : '', name: tx(p, 'PartyName/Name') || [tx(per, 'FirstName'), tx(per, 'FamilyName')].filter(Boolean).join(' '), phone: tx(p, 'Contact/Telephone') };
  };
  C.parseUbl = (text) => {
    const root = C.xml(String(text || '')), inv = deep(root, 'Invoice'), des = inv ? null : deep(root, 'DespatchAdvice'), doc = inv || des; if (!doc) return null;
    const num = (x, p) => C.readNum(tx(x, p), false);
    const s = party(at(doc, inv ? 'AccountingSupplierParty/Party' : 'DespatchSupplierParty/Party')), b = party(at(doc, inv ? 'AccountingCustomerParty/Party' : 'DeliveryCustomerParty/Party'));
    const x = { src: 'xml', kind: inv ? 'fatura' : 'irsaliye', vkn: s.vkn, seller: s.name, phone: s.phone, buyer: b.vkn, scenario: tx(doc, 'ProfileID'), type: (tx(doc, inv ? 'InvoiceTypeCode' : 'DespatchAdviceTypeCode') || '').toLocaleUpperCase('tr'), date: C.readDate(tx(doc, 'IssueDate')), no: tx(doc, 'ID'), ettn: tx(doc, 'UUID').toLowerCase(), cur: (tx(doc, 'DocumentCurrencyCode') || 'TRY').toUpperCase(), rates: [] };
    x.waybills = kids(doc, 'DespatchDocumentReference').map((e) => tx(e, 'ID')).filter(Boolean);
    if (inv) {
      const T = at(doc, 'LegalMonetaryTotal'); x.rates = kids(at(doc, 'TaxTotal'), 'TaxSubtotal').map((t) => ({ rate: num(t, 'Percent') || 0, base: num(t, 'TaxableAmount') || 0, kdv: num(t, 'TaxAmount') || 0, code: tx(t, 'TaxCategory/TaxScheme/TaxTypeCode') })).filter((t) => !t.code || t.code === '0015');
      x.kdv = kids(at(doc, 'TaxTotal'), 'TaxSubtotal').length ? U.round2(U.sum(x.rates, (r) => r.kdv)) : num(at(doc, 'TaxTotal'), 'TaxAmount') || 0; x.net = num(T, 'TaxExclusiveAmount') ?? num(T, 'LineExtensionAmount'); x.gross = num(T, 'TaxInclusiveAmount') ?? num(T, 'PayableAmount'); x.payable = num(T, 'PayableAmount') ?? x.gross;
      x.due = C.readDate(tx(doc, 'PaymentMeans/PaymentDueDate') || tx(doc, 'PaymentTerms/PaymentDueDate'));
    }
    x.lines = kids(doc, inv ? 'InvoiceLine' : 'DespatchLine').map((l, i) => {
      const q = at(l, inv ? 'InvoicedQuantity' : 'DeliveredQuantity'), qty = q ? C.readNum(q.t, false) || 0 : 0, code = ((q && q.a.unitCode) || '').toUpperCase(), sum = inv ? num(l, 'LineExtensionAmount') : null, pr = inv ? num(l, 'Price/PriceAmount') : null;
      return { i, name: tx(l, 'Item/Name') || tx(l, 'Item/Description') || `Kalem ${i + 1}`, qty, unit: UNIT[code] || 'adet', code, price: sum != null && qty ? U.round2(sum / qty) : pr || 0, sum: sum ?? 0 };
    });
    return x;
  };

  /* Fatura satırını stok kartıyla eşleştirir: önce daha önce onaylanan ad, sonra aynı ad, sonra ortak kelimeler */
  const words = (s) => U.norm(s).split(/[ /.-]+/).filter((w) => w.length > 1 || /\d/.test(w));
  C.matchMat = (name, pid) => {
    const ms = SS.D.materials.filter((m) => !pid || m.projectId === pid), key = U.norm(name);
    const ex = ms.find((m) => (m.aka || []).includes(key)) || ms.find((m) => U.norm(m.name) === key); if (ex) return ex;
    const w = new Set(words(name)); let best = null, top = 0;
    ms.forEach((m) => { const a = words(m.name), nums = a.filter((x) => /\d/.test(x)); if (!a.length || nums.some((x) => !w.has(x))) return; const s = a.filter((x) => w.has(x)).length / Math.max(a.length, Math.min(w.size, a.length + 2)); if (s > top) { top = s; best = m; } });
    return top >= 0.6 ? best : null;
  };
  /* Ölçü birimi stok kartından farklıysa miktarı çevirir (yalnızca kesin olanlar: kg ↔ ton) */
  C.convQty = (qty, from, to) => (from === to ? qty : from === 'kg' && to === 'ton' ? qty / 1000 : from === 'ton' && to === 'kg' ? qty * 1000 : null);
  /* Aynı malzemenin açık siparişi: gelen miktarla karşılaştırmak için */
  C.openOrderFor = (matId, firmId) => SS.D.orders.filter((o) => o.materialId === matId && ['Sipariş', 'Onaylandı'].includes(o.status)).sort((a, b) => ((b.firmId === firmId) - (a.firmId === firmId)) || (a.date || '').localeCompare(b.date || ''))[0] || null;
  /* Malzeme adından stok kategorisi tahmini */
  C.guessMatCat = (name) => { const n = U.norm(name), r = [[/demir|hasir|filiz|celik/, 'Demir'], [/beton|harc/, 'Beton'], [/cimento|tugla|gazbeton|bims|kum\b|cakil|kereste|kalip|plywood|kirec/, 'Kaba Malzeme'], [/kablo|sigorta|priz|anahtar|pano|elektrik/, 'Elektrik'], [/boru|vana|dirsek|pvc|ppr|batarya|klozet/, 'Tesisat']].map(([re, c]) => (re.test(n.replace(/gazbeton/, 'bims')) ? c : '')).find((c) => c && SS.C.matCats.includes(c)); return r || (SS.C.matCats.includes('İnce Malzeme') ? 'İnce Malzeme' : SS.C.matCats[0]); };
  C.matCat = (m) => ({ Demir: 'Demir / Beton', Beton: 'Demir / Beton', 'Kaba Malzeme': 'Kaba Malzeme' }[(m || {}).category] || 'İnce Malzeme');

  /* ---------- Excel'den yapıştırma ---------- */
  C.parseTable = (text) => {
    const s = String(text || '').replace(/\r\n?/g, '\n').replace(/^\uFEFF/, ''), head = s.split('\n').slice(0, 5).join('\n');
    const sep = head.includes('\t') ? '\t' : head.includes(';') ? ';' : head.includes('|') ? '|' : /, /.test(head) || !head.includes(',') ? null : ',';
    const rows = []; let row = [], cur = '', q = false;
    for (let i = 0; i < s.length; i++) {
      const ch = s[i];
      if (q) { if (ch === '"') { if (s[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += ch; }
      else if (ch === '"' && cur === '' && sep) q = true;
      else if (sep && ch === sep) { row.push(cur); cur = ''; }
      else if (ch === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; }
      else cur += ch;
    }
    row.push(cur); rows.push(row);
    const out = rows.map((r) => (sep ? r : r[0].split(/\s{2,}/)).map((c) => c.replace(/\s+/g, ' ').trim())).filter((r) => r.some(Boolean));
    const w = Math.max(0, ...out.map((r) => r.length)); out.forEach((r) => { while (r.length < w) r.push(''); });
    for (let k = w - 1; k >= 0; k--) if (out.every((r) => !r[k])) out.forEach((r) => r.splice(k, 1));   // tümü boş sütunlar atılır
    return out;
  };
  const ROLE = [[/taseron|ekip/, 'Taşeron Ekibi'], [/operator|vinc|sofor/, 'Operatör'], [/kalfa/, 'Kalfa'], [/usta/, 'Usta'], [/isci|amele|duz|vasifsiz|yardimci/, 'Düz İşçi']];
  C.readRole = (v) => { const n = U.norm(v), r = n && ROLE.find(([re]) => re.test(n)); return r ? r[1] : ''; };
  const UNITS = { ton: 'ton', tn: 'ton', m3: 'm³', metrekup: 'm³', torba: 'torba', adet: 'adet', ad: 'adet', ade: 'adet', tane: 'adet', m2: 'm²', metrekare: 'm²', m: 'm', mt: 'm', mtul: 'm', metre: 'm', kg: 'kg', kilo: 'kg', lt: 'lt', litre: 'lt', l: 'lt', kova: 'kova', takim: 'takım', goturu: 'götürü', saat: 'saat', gun: 'gün' };
  C.readUnit = (v) => UNITS[U.norm(String(v || '').replace(/²/g, '2').replace(/³/g, '3')).replace(/[ .]/g, '')] || '';
  C.readPhone = (v) => { let d = String(v || '').replace(/\D/g, ''); if (d.startsWith('0090')) d = d.slice(4); else if (d.startsWith('90') && d.length === 12) d = d.slice(2); if (d.length === 10 && d[0] !== '0') d = '0' + d; return d.length === 11 && d[0] === '0' ? `${d.slice(0, 4)} ${d.slice(4, 7)} ${d.slice(7, 9)} ${d.slice(9)}` : ''; };
  const col = (k, l, t, syn, req) => ({ k, l, t, syn, req });
  C.PASTE = {
    workers: { name: 'Personel', coll: 'workers', cols: [col('name', 'Ad soyad', 'text', ['ad soyad', 'adi soyadi', 'isim', 'personel', 'isci', 'calisan', 'ad', 'adi'], true), col('role', 'Görev', 'role', ['gorev', 'gorevi', 'meslek', 'unvan', 'pozisyon', 'brans']), col('wage', 'Yevmiye', 'num', ['yevmiye', 'gunluk', 'gunluk ucret', 'ucret', 'gundelik']), col('phone', 'Telefon', 'phone', ['telefon', 'tel', 'gsm', 'cep']), col('start', 'İşe başlama', 'date', ['ise baslama', 'ise giris', 'baslama', 'giris tarihi', 'baslangic', 'tarih']), col('headcount', 'Kişi sayısı', 'num', ['kisi', 'kisi sayisi', 'ekip sayisi']), col('note', 'Not', 'text', ['not', 'aciklama', 'uzmanlik'])] },
    materials: { name: 'Malzeme', coll: 'materials', cols: [col('name', 'Malzeme adı', 'text', ['malzeme', 'malzeme adi', 'urun', 'urun adi', 'stok adi', 'cins', 'cinsi', 'ad', 'adi', 'aciklama'], true), col('unit', 'Birim', 'unit', ['birim', 'brm', 'br', 'olcu']), col('opening', 'Eldeki miktar', 'num', ['miktar', 'stok', 'mevcut', 'adet', 'eldeki', 'kalan', 'acilis']), col('price', 'Birim fiyat', 'num', ['birim fiyat', 'fiyat', 'b.fiyat', 'maliyet']), col('critical', 'Kritik seviye', 'num', ['kritik', 'kritik seviye', 'min', 'minimum', 'asgari']), col('category', 'Kategori', 'text', ['kategori', 'grup', 'tur'])] },
    units: { name: 'Daire', coll: 'units', cols: [col('no', 'Daire no', 'text', ['daire no', 'daire', 'no', 'bagimsiz bolum', 'bb no', 'bolum no', 'kapi no'], true), col('block', 'Blok', 'text', ['blok', 'blok adi']), col('floor', 'Kat', 'num', ['kat', 'kat no', 'bulundugu kat']), col('type', 'Tip', 'text', ['tip', 'tipi', 'daire tipi', 'oda', 'oda sayisi']), col('m2', 'Brüt m²', 'num', ['m2', 'brut m2', 'brut', 'alan', 'metrekare', 'brut alan']), col('listPrice', 'Liste fiyatı', 'num', ['fiyat', 'liste fiyati', 'satis fiyati', 'bedel', 'tutar'])] },
    firms: { name: 'Firma', coll: 'firms', cols: [col('name', 'Firma adı', 'text', ['firma', 'firma adi', 'unvan', 'cari', 'cari adi', 'tedarikci', 'taseron', 'ad', 'adi'], true), col('type', 'Tür', 'text', ['tur', 'turu', 'tip', 'cins']), col('phone', 'Telefon', 'phone', ['telefon', 'tel', 'gsm', 'cep']), col('contact', 'Yetkili', 'text', ['yetkili', 'ilgili', 'ilgili kisi', 'yetkili kisi']), col('taxNo', 'Vergi no', 'tax', ['vergi no', 'vkn', 'vergi numarasi', 'vkn/tckn', 'vkn tckn'])] },
    lines: { name: 'Hakediş kalemi', cols: [col('name', 'İş kalemi', 'text', ['is kalemi', 'kalem', 'imalat', 'yapilan is', 'is', 'aciklama', 'tanim', 'poz adi', 'poz tanimi'], true), col('unit', 'Birim', 'unit', ['birim', 'brm', 'br', 'olcu']), col('price', 'Birim fiyat', 'num', ['birim fiyat', 'b.fiyat', 'fiyat', 'bf']), col('plan', 'Sözleşme miktarı', 'num', ['miktar', 'kesif', 'sozlesme miktari', 'kesif miktari', 'metraj', 'toplam miktar']), col('prev', 'Önceki miktar', 'num', ['onceki', 'onceki miktar', 'gecen', 'onceki hakedis']), col('cur', 'Bu dönem', 'num', ['bu donem', 'bu ay', 'bu hakedis', 'yapilan'])] },
  };
  const hn = (s) => U.norm(String(s).replace(/²/g, '2').replace(/³/g, '3')).replace(/[()*:]/g, '').trim();
  /* Sütun başlıklarını tanır; başlık yoksa içeriğe bakarak tahmin eder. map[i] = alan adı ya da '' */
  C.guessCols = (rows, kind) => {
    const cols = C.PASTE[kind].cols, w = rows[0] ? rows[0].length : 0, map = Array(w).fill(''), used = new Set();
    const hits = (rows[0] || []).map((h) => { const x = hn(h); if (!x || /^\d/.test(x)) return null; let b = null, bs = 0; cols.forEach((c) => c.syn.concat(hn(c.l)).forEach((s) => { const sc = x === s ? 100 + s.length : (' ' + x + ' ').includes(' ' + s + ' ') ? 10 + s.length : 0; if (sc > bs) { bs = sc; b = c.k; } })); return b && { k: b, s: bs }; });
    const strong = hits.filter((h) => h && h.s >= 100).length, header = strong >= 2 || (strong === 1 && (w === 1 || hits.filter(Boolean).length >= Math.min(2, w)));
    if (header) { hits.map((h, i) => h && { ...h, i }).filter(Boolean).sort((a, b) => b.s - a.s).forEach((h) => { if (!used.has(h.k)) { used.add(h.k); map[h.i] = h.k; } }); return { header, map }; }
    const body = rows.slice(0, 30), val = (i) => body.map((r) => r[i]).filter(Boolean), most = (i, f) => { const v = val(i); return v.length > 0 && v.filter(f).length / v.length >= 0.7; };
    const T = { phone: (v) => !!C.readPhone(v) && String(v).replace(/\D/g, '').length >= 10, date: (v) => !!C.readDate(v), unit: (v) => !!C.readUnit(v), role: (v) => !!C.readRole(v), tax: (v) => /^\d{10,11}$/.test(String(v).replace(/\s/g, '')) };
    const put = (i, k) => { map[i] = k; used.add(k); };
    if (kind === 'units') for (let i = 0; i < w; i++) if (!used.has('type') && most(i, (v) => /^\d\s*\+\s*\d/.test(v))) put(i, 'type');
    ['tax', 'phone', 'date', 'unit', 'role'].forEach((t) => { const c = cols.find((x) => x.t === t); if (!c) return; for (let i = 0; i < w; i++) if (!map[i] && most(i, T[t]) && !(t === 'role' && i === 0)) { put(i, c.k); break; } });
    const order = most(0, (v) => /^\d{1,3}$/.test(v)) && kind !== 'units' && val(0).every((v, i) => +v === i + +val(0)[0]);   // ilk sütun sıra numarasıysa atla
    const texts = cols.filter((c) => c.t === 'text'), nums = cols.filter((c) => c.t === 'num');
    for (let i = order ? 1 : 0; i < w; i++) {
      if (map[i] || !val(i).length) continue;
      const isNum = most(i, (v) => C.readNum(v) != null), reqLeft = texts.find((c) => c.req && !used.has(c.k)), c = (isNum && !(kind === 'units' && reqLeft) ? nums : texts).find((x) => !used.has(x.k)); if (c) put(i, c.k);
    }
    return { header: false, map };
  };
  /* Satırları kayda çevirir: { d, errs, notes, dup } */
  C.pasteRows = (rows, map, kind, { header = false, projectId = '', block = '' } = {}) => {
    const P = C.PASTE[kind], ex = new Set(P.coll ? SS.D[P.coll].filter((x) => kind === 'firms' || x.projectId === projectId).map((x) => U.norm(kind === 'units' ? x.no : x.name)) : []);
    return rows.slice(header ? 1 : 0).map((r) => {
      const d = {}, errs = [], notes = [];
      map.forEach((k, i) => {
        const c = P.cols.find((x) => x.k === k), v = r[i]; if (!c || !v) return;
        if (c.t === 'num') { const n = C.readNum(v); if (n == null) notes.push(`${c.l}: "${v}" sayı değil`); else if (n < 0) notes.push(`${c.l} eksi olamaz`); else d[k] = n; }
        else if (c.t === 'date') { d[k] = C.readDate(v); if (!d[k]) { delete d[k]; notes.push(`${c.l}: "${v}" tarih değil`); } }
        else if (c.t === 'phone') d[k] = C.readPhone(v) || v;
        else if (c.t === 'unit') { d[k] = C.readUnit(v); if (!d[k]) { d[k] = 'adet'; notes.push(`"${v}" birimi tanınmadı, adet yazıldı`); } }
        else if (c.t === 'role') { d[k] = C.readRole(v) || 'Düz İşçi'; if (U.norm(v) !== U.norm(d[k])) d._role = v; }
        else if (c.t === 'tax') d[k] = String(v).replace(/\D/g, '');
        else d[k] = v;
      });
      const main = P.cols.find((c) => c.req); if (!d[main.k]) errs.push(`${main.l} boş`);
      if (kind === 'workers') { if (!d.wage) notes.push('yevmiye yok'); if (d._role) d.note = [d._role, d.note].filter(Boolean).join(' · '); }
      if (kind === 'units') { if (!d.block) d.block = block || (/^([A-Za-zÇĞİÖŞÜçğıöşü]{1,3})[\s-]*\d/.exec(d.no || '') || [])[1] || 'A'; if (d.block && d.no && /^\d+$/.test(d.no)) d.no = `${d.block}-${d.no}`; }
      if (kind === 'firms' && d.type) d.type = SS.C.firmTypes.find((t) => U.norm(d.type).includes(U.norm(t))) || 'Tedarikçi';
      if (kind === 'materials' && d.category) d.category = SS.C.matCats.find((t) => U.norm(t) === U.norm(d.category)) || '';
      delete d._role; const key = U.norm(d[main.k]), dup = !!key && !!P.coll && ex.has(key); if (key) ex.add(key);
      if (/^(genel )?toplam$|^ara toplam$/.test(key)) errs.push('toplam satırı');
      return { d, errs, notes, dup };
    });
  };

  /* ---------- hakediş: kalemler ve devlete yatırılacak kesintiler ---------- */
  C.linesTotal = (lines) => U.round2(U.sum(lines || [], (l) => U.round2((l.cur || 0) * (l.price || 0))));
  /* Kalemli hakedişte ilerleme yüzdesi tutardan bulunur; sözleşmeyi aşarsa 100'de kalır */
  C.linesCum = (contract, prevPct, lines) => Math.min(100, Math.round((prevPct + (contract.amount ? (C.linesTotal(lines) / contract.amount) * 100 : 0)) * 1e6) / 1e6);
  /* Yeni hakedişin kalemleri: sözleşmenin son kalemli hakedişindeki "bu dönem", yenisinde "önceki" olur */
  C.nextLines = (contractId, exceptId) => {
    const h = SS.D.hakedis.filter((x) => x.contractId === contractId && x.id !== exceptId && (x.lines || []).length).sort((a, b) => b.no - a.no)[0];
    return h ? h.lines.map((l) => ({ id: l.id, name: l.name, unit: l.unit, price: l.price, plan: l.plan || 0, prev: Math.round(((l.prev || 0) + (l.cur || 0)) * 1000) / 1000, cur: 0 })) : [];
  };
  /* Taşeron hakedişlerinden kestiğimiz KDV tevkifatı + stopaj, ay ay; gider olarak işlenen düşülür */
  C.withheld = () => {
    if (!SS.can.read('expenses')) return [];   // ödenip ödenmediği harcamalardan anlaşılır
    const by = {};
    C.scope('hakedis').forEach((h) => { const c = SS.D.contracts.find((x) => x.id === h.contractId); if (h.status === 'Taslak' || !c || c.dir === 'gelir' || !((h.tevk || 0) + (h.stopaj || 0) > 0)) return; const k = h.projectId + '|' + U.monthKey(h.date), x = (by[k] = by[k] || { projectId: h.projectId, month: U.monthKey(h.date), tevk: 0, stopaj: 0, n: 0 }); x.tevk += h.tevk || 0; x.stopaj += h.stopaj || 0; x.n++; });
    return Object.values(by).map((x) => { const done = U.sum(SS.D.expenses.filter((e) => e.source === 'kesinti' && e.taxMonth === x.month && e.projectId === x.projectId), (e) => e.amount), sum = U.round2(x.tevk + x.stopaj); return Object.assign(x, { tevk: U.round2(x.tevk), stopaj: U.round2(x.stopaj), sum, done, left: Math.max(0, U.round2(sum - done)) }); }).sort((a, b) => a.month.localeCompare(b.month));
  };
  /* KDV dahil 5 milyon TL ve üstü yapım işinde tevkifat hatırlatması (karar mali müşavirindir) */
  C.tevkifatHint = (c, kdvPct, tevkifat) => !!c && !(+tevkifat > 0) && +kdvPct > 0 && ['Taşeron', 'Ana Sözleşme'].includes(c.kind) && c.amount * (1 + kdvPct / 100) >= SS.C.tevkifatLimit;

  /* ---------- ek iş ---------- */
  C.extraOpen = (x) => x.status === 'Onay bekliyor' || x.status === 'Taslak';
  C.extrasFor = (contractId, hakedisId) => SS.D.extras.filter((x) => x.contractId === contractId && x.status === 'Onaylandı' && (!x.hakedisId || x.hakedisId === hakedisId));
  C.extraStats = () => {
    const l = C.scope('extras'), ok = l.filter((x) => x.status === 'Onaylandı'), wait = l.filter((x) => x.status === 'Onay bekliyor');
    return { n: l.length, wait, ok, okIn: U.sum(ok.filter((x) => x.dir === 'gelir'), (x) => x.amount), okOut: U.sum(ok.filter((x) => x.dir !== 'gelir'), (x) => x.amount), waitSum: U.sum(wait, (x) => x.amount), unbilled: ok.filter((x) => !x.hakedisId && x.contractId), days: U.sum(ok.filter((x) => x.dir === 'gelir'), (x) => x.days) };
  };

  /* ---------- taşeron aylık evrakı ----------
     Bir ayın belgesi, ertesi ay bitince eksik sayılır (SGK primi ertesi ayın sonuna kadar ödenir). */
  C.subFirms = () => { const ids = new Set(C.scope('contracts').filter((c) => c.kind === 'Taşeron' && c.dir !== 'gelir' && c.status === 'Aktif').map((c) => c.firmId)); return SS.D.firms.filter((f) => ids.has(f.id)); };
  const subStart = (firmId) => SS.D.contracts.filter((c) => c.firmId === firmId && c.kind === 'Taşeron' && c.status === 'Aktif' && c.start).map((c) => c.start).sort()[0] || '';
  C.subCell = (firmId, month) => {
    const l = SS.D.firmDocs.filter((d) => d.firmId === firmId && d.month === month), na = l.some((d) => d.type === '*'), have = SS.C.subDocs.filter((t) => l.some((d) => d.type === t));
    const start = subStart(firmId), due = U.monthEnd(U.monthKey(U.addMonths(month + '-01', 1))), before = !start || month < U.monthKey(start);
    const missing = na || before ? [] : SS.C.subDocs.filter((t) => !have.includes(t));
    return { month, docs: l, na, have, missing, before, due, state: before ? 'none' : na || !missing.length ? 'ok' : U.today() > due ? 'bad' : 'wait' };
  };
  C.subMonths = (n = 6) => U.monthsBack(n + 1).slice(0, n);
  C.subMissing = (firmId) => C.subMonths().map((m) => C.subCell(firmId, m)).filter((c) => c.state === 'bad');

  /* ---------- Şantiyem ----------
     Resmî kılavuz: geriye dönük en çok 7 gün, 1–5 fotoğraf, yalnızca girildiği gün düzeltilebilir. */
  C.SY_DAYS = 7;
  C.syLast = (date) => U.addDays(date, C.SY_DAYS);
  C.syOn = (pid) => { const p = C.proj(pid); return !!(p && p.syOn); };
  C.syState = (e) => {
    if (e.sy && e.sy.done) return { k: 'done', tone: 'ok', t: `Şantiyem'e girildi` };
    const n = U.diff(U.today(), C.syLast(e.date)); if (n < 0) return { k: 'late', n, tone: 'bad', t: 'Şantiyem süresi geçti' };
    return { k: 'open', n, tone: n <= 2 ? 'bad' : n <= 4 ? 'warn' : 'info', t: n === 0 ? 'Şantiyem: bugün son gün' : `Şantiyem: ${n} gün kaldı` };
  };
  /* Süresi dolmamış, henüz girilmemiş günler; defteri hiç yazılmamış geçmiş günler de gelir */
  C.syPending = () => C.projects().filter((p) => p.syOn && p.status === 'active').flatMap((p) => {
    const from = [U.addDays(U.today(), -C.SY_DAYS), p.start || '', p.syFrom || ''].sort().pop(), to = U.today();
    return from > to ? [] : U.dates(from, to).map((d) => ({ p, date: d, e: SS.D.diary.find((x) => x.projectId === p.id && x.date === d), left: U.diff(U.today(), C.syLast(d)) })).filter((x) => (x.e ? !(x.e.sy && x.e.sy.done) : x.date < to && !(p.syOff || []).some((o) => o.d === x.date)));
  }).sort((a, b) => a.date.localeCompare(b.date));
  const sent = (s) => String(s || '').split(/\n+/).map((l) => l.replace(/^[-•*\s]+/, '').trim()).filter(Boolean).map((l) => { const x = l.charAt(0).toLocaleUpperCase('tr') + l.slice(1); return /[.!?:]$/.test(x) ? x : x + '.'; }).join(' ');
  C.syText = (e, v = {}) => [
    v.place && `Mahal: ${v.place.trim()}`, `Yapılan iş: ${sent(v.work ?? e.work)}`, v.pct > 0 && `İlerleme: %${U.num(v.pct, v.pct % 1 ? 1 : 0)}`,
    e.workers > 0 && `Çalışan sayısı: ${U.num(e.workers)}`, `Hava: ${e.weather || '—'}${e.temp != null && e.temp !== '' ? `, ${U.num(e.temp)}°C` : ''}`,
    (v.block || e.stopped) && `Engel / duraklama: ${sent(v.block || `${e.stopHours ? `${U.num(e.stopHours, e.stopHours % 1 ? 1 : 0)} saat` : 'İş durdu'}${e.stopReason ? `, ${e.stopReason}` : ''}`)}`,
  ].filter(Boolean).join('\n');

  /* ---------- SGK asgari işçilik (tahmin) ----------
     İnşaat alanı × birim maliyet × işçilik oranı × (1 − %25). Birden çok yıl süren işte bitiş yılı hariç yılların ortalama maliyeti. */
  C.LABOR = { cost2026: 21050, rate: 9, cut: 25, prem: 38.75 };
  C.laborYears = (start, end) => { const a = +String(start || U.today()).slice(0, 4), b = +String(end || start || U.today()).slice(0, 4), out = []; for (let y = a; y < Math.max(b, a + 1) && out.length < 12; y++) out.push(y); return out; };
  C.laborCalc = (p, s = p.sgk || {}) => {
    const L = C.LABOR, years = C.laborYears(p.start, p.end), costs = years.map((y) => ({ y, v: ((s.costs || []).find((c) => c.y === y) || {}).v ?? (y === 2026 ? L.cost2026 : 0) })), known = costs.filter((c) => c.v > 0);
    const m2 = s.m2 || p.area || 0, cost = known.length ? U.sum(known, (c) => c.v) / known.length : 0, rate = s.rate ?? L.rate, prem = s.prem ?? L.prem;
    const need = U.round2(m2 * cost * (rate / 100) * (1 - L.cut / 100)), declared = U.round2(U.sum(s.decl || [], (d) => d.amt)), gap = Math.max(0, U.round2(need - declared)), prog = U.clamp(C.progress(p), 0, 100), soFar = U.round2((need * prog) / 100);
    return { years, costs, unknown: costs.filter((c) => !(c.v > 0)).map((c) => c.y), m2, cost: U.round2(cost), rate, prem, value: U.round2(m2 * cost), need, declared, gap, debt: U.round2((gap * prem) / 100), pct: need ? (declared / need) * 100 : 0, prog, soFar, behind: Math.max(0, U.round2(soFar - declared)) };
  };

  /* ---------- fotoğraf damgası ---------- */
  /* JPEG içindeki çekim zamanı (EXIF 0x9003). Bulunamazsa '' */
  C.exifTime = (buf) => {
    try {
      const v = new DataView(buf); if (v.getUint16(0) !== 0xffd8) return ''; let o = 2;
      while (o + 4 < v.byteLength) {
        const mk = v.getUint16(o), len = v.getUint16(o + 2); if ((mk & 0xff00) !== 0xff00 || mk === 0xffda) return '';
        if (mk === 0xffe1 && v.getUint32(o + 4) === 0x45786966) {
          const b = o + 10, le = v.getUint16(b) === 0x4949, u16 = (p) => v.getUint16(b + p, le), u32 = (p) => v.getUint32(b + p, le);
          const tag = (ifd, t) => { const n = u16(ifd); for (let i = 0; i < n; i++) if (u16(ifd + 2 + i * 12) === t) return ifd + 2 + i * 12; return 0; };
          const sub = tag(u32(4), 0x8769); if (!sub) return ''; const e = tag(u32(sub + 8), 0x9003); if (!e) return '';
          let s = ''; for (let i = 0; i < 16; i++) s += String.fromCharCode(v.getUint8(b + u32(e + 8) + i));
          const m = /^(\d{4}):(\d\d):(\d\d) (\d\d:\d\d)/.exec(s); return m && +m[1] > 2000 ? `${m[1]}-${m[2]}-${m[3]}T${m[4]}` : '';
        }
        o += 2 + len;
      }
    } catch (e) { /* bozuk dosya */ }
    return '';
  };
  C.stampLines = ({ at, taken, project, company, loc }) => [project || company || 'Şantiye', `${taken ? 'Çekim' : 'Kayıt'}: ${U.fmtDate(at.slice(0, 10))} ${at.slice(11, 16)}`, loc && `Konum: ${loc.lat.toFixed(5)}, ${loc.lon.toFixed(5)}${loc.acc ? ` (±${Math.round(loc.acc)} m)` : ''}`].filter(Boolean);

  /* ---------- uyarılar ---------- */
  C.alertHooks.push((out, today) => {
    const P = (mod, level, icon, title, text, route) => out.push({ mod, level, icon, title, text, route: route || mod });
    const sy = C.syPending().filter((x) => x.date < today); if (sy.length) { const f = sy[0], miss = sy.filter((x) => !x.e).length; P('diary', f.left <= 2 ? 'bad' : 'warn', 'book', `${sy.length} gün Şantiyem'e girilmedi`, `${U.fmtDate(f.date)} için ${f.left === 0 ? 'bugün son gün' : `${f.left} gün kaldı`}${miss ? ` · ${miss} günün defteri de yazılmamış` : ''}`); }
    const es = C.extraStats(), old = es.wait.filter((x) => x.date <= U.addDays(today, -3)); if (old.length) P('extras', 'warn', 'pen', `${old.length} ek iş onay bekliyor`, old.slice(0, 2).map((x) => `${x.title} · ${U.money(x.amount)}`).join(' · '));
    if (es.unbilled.length) P('extras', 'info', 'clipboard', `${es.unbilled.length} onaylı ek iş hakedişe girmedi`, `Toplam ${U.money(U.sum(es.unbilled, (x) => x.amount))}`);
    const sub = C.subFirms().map((f) => ({ f, m: C.subMissing(f.id) })).filter((x) => x.m.length); if (sub.length) P('docs', 'warn', 'shield', `${sub.length} taşeronun aylık evrakı eksik`, sub.slice(0, 2).map((x) => `${x.f.name} (${x.m.map((c) => U.monthShort(c.month)).join(', ')})`).join(' · '));
    const wh = C.withheld().filter((x) => x.left > 0.5 && x.month < U.monthKey(today)); if (wh.length) P('hakedis', 'warn', 'percent', 'Devlete yatırılacak kesinti var', wh.slice(0, 2).map((x) => `${U.monthLabel(x.month)}: ${U.money(x.left)}`).join(' · '));
  });
})();
