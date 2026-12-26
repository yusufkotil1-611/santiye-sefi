/* Şantiye AI — uygulama verilerini analiz eden yerel akıllı asistan.
   Not: Bu bir büyük dil modeli değildir; Türkçe niyet çözümleme + varlık tanıma + saha bilgi bankası + hesap motoru kullanan,
   tamamen cihaz içinde çalışan bir asistandır (veriler cihazdan çıkmaz). */
(function () {
  const SS = window.SS, U = SS.U, C = SS.calc, ui = SS.ui, I = ui.icon, esc = U.esc, N = U.norm, T = SS.tools;

  SS.css(`
  .ai-grid{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(300px,1fr);gap:16px;align-items:start}
  .chat{display:flex;flex-direction:column;height:calc(100vh - 215px);min-height:540px;overflow:hidden}
  .chat-head{display:flex;align-items:center;gap:12px;padding:12px 14px;border-bottom:1px solid var(--line-2)}
  .chat-head .av{width:38px;height:38px;border-radius:12px;background:var(--ink);color:var(--surface);display:grid;place-items:center}.chat-head .av .ic{width:20px;height:20px}
  .chat-head b{display:block;font-size:15px}.chat-head small{color:var(--muted);font-size:12px;display:flex;align-items:center;gap:6px}.chat-head small i{width:7px;height:7px;border-radius:50%;background:var(--ok);display:inline-block}
  .chat-head .grow{flex:1}
  .chat>.region{flex:1;min-height:0;overflow:hidden}
  .chat-scroll{flex:1;min-height:0;overflow-y:auto;padding:18px;display:flex;flex-direction:column;gap:14px;overscroll-behavior:contain;height:100%}
  .msg{display:flex;gap:10px;max-width:94%}.msg.new{animation:rise .3s var(--ease) both}.msg.me{align-self:flex-end;flex-direction:row-reverse}
  .msg .bub{padding:11px 14px;border-radius:16px;line-height:1.55;font-size:14.5px;min-width:0;overflow-wrap:anywhere}.msg.bot .bub{background:var(--surface-2);border:1px solid var(--line);border-top-left-radius:5px}
  .msg.me .bub{background:var(--brand);color:var(--brand-ink);border-top-right-radius:5px;font-weight:550}
  .msg .av{width:34px;height:34px;border-radius:11px;flex:none;background:var(--ink);color:var(--surface)}.msg .av .ic{width:18px;height:18px}
  .bub b{font-weight:700}.bub .big-n{font-size:22px;font-weight:800;letter-spacing:-.02em;display:block;margin:2px 0}
  .bub a:not(.btn){color:var(--brand-text);font-weight:650;text-decoration:underline}
  .ai-t{width:100%;border-collapse:collapse;margin:8px 0 2px;font-size:13px}.ai-t td,.ai-t th{padding:6px 4px;border-top:1px solid var(--line);text-align:left}.ai-t th{font-size:11px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted);border-top:0}.ai-t .r{text-align:right;font-variant-numeric:tabular-nums}
  .bub ul{margin:6px 0 2px;padding-left:18px}.bub li{margin:3px 0}
  .ai-links{display:flex;gap:6px;flex-wrap:wrap;margin-top:10px}.ai-links .btn:disabled{opacity:.55}
  .ai-sep{border:0;border-top:1px dashed var(--line);margin:12px 0}
  .ai-tools{display:flex;gap:2px;margin-top:8px;margin-left:-6px}.ai-tools button{border:0;background:none;color:var(--muted);width:30px;height:28px;border-radius:8px;display:grid;place-items:center;cursor:pointer}.ai-tools button:hover{background:var(--track);color:var(--ink)}.ai-tools .ic{width:15px;height:15px}.ai-tools .ai-cloud{width:auto;display:flex;align-items:center;gap:5px;padding:0 8px;font:inherit;font-size:13px}
  .chips{display:flex;gap:8px;flex-wrap:wrap;padding:0 18px 12px}.chips .chip{font-size:13px;padding:7px 12px}
  .chat-in{display:flex;gap:8px;padding:12px 14px calc(12px + env(safe-area-inset-bottom));border-top:1px solid var(--line-2);background:var(--surface)}
  .chat-in input{flex:1;min-height:46px;border:1.5px solid var(--line);border-radius:14px;padding:0 14px;background:var(--surface-2);font:inherit;color:var(--ink);outline:none;min-width:0}.chat-in input:focus{border-color:var(--brand);box-shadow:0 0 0 3px color-mix(in srgb,var(--brand) 18%,transparent)}
  .chat-in .btn{min-width:46px;padding:0 14px}
  .chat-in .mic.on{background:var(--bad);border-color:var(--bad);color:#fff;animation:pulse 1.2s infinite}
  .typing{display:inline-flex;gap:4px;padding:4px 2px}.typing i{width:7px;height:7px;border-radius:50%;background:var(--muted);animation:dots 1.1s infinite}.typing i:nth-child(2){animation-delay:.15s}.typing i:nth-child(3){animation-delay:.3s}
  @keyframes dots{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-4px)}}
  .ins-list{display:flex;flex-direction:column;gap:10px}.ins-card{padding:14px;display:flex;gap:12px;align-items:flex-start;border-left:4px solid var(--line)}.ins-card.bad{border-left-color:var(--bad)}.ins-card.warn{border-left-color:var(--warn)}.ins-card.ok{border-left-color:var(--ok)}.ins-card.info{border-left-color:var(--info)}
  .ins-card .kpi-ic{width:36px;height:36px;margin:0}.ins-card b{font-size:14px;line-height:1.35;display:block}.ins-card p{font-size:13px;color:var(--muted);margin-top:3px;line-height:1.4}.ins-card a{font-size:13px;font-weight:650;color:var(--brand-text);display:inline-flex;gap:2px;align-items:center;margin-top:6px}
  .topics{display:flex;flex-direction:column;gap:14px}.topics h4{font-size:12px;text-transform:uppercase;letter-spacing:.06em;color:var(--muted);margin-bottom:8px}.topics .chips{padding:0}
  .priv{display:flex;gap:8px;align-items:center;font-size:12.5px;color:var(--muted);padding:2px 4px}.priv .ic{width:15px;height:15px}
  @media(max-width:1099px){.ai-grid{grid-template-columns:minmax(0,1fr)}.chat{height:calc(100vh - 190px);min-height:500px}}
  @media(max-width:699px){.ai-page>.page-head{display:none}.ai-page .chat{height:calc(100vh - 172px - env(safe-area-inset-bottom));height:calc(100dvh - 172px - env(safe-area-inset-bottom));min-height:360px}.chat-head{padding:10px 12px}.chat-head .btn span{display:none}.chat-head b{white-space:nowrap}.chips{flex-wrap:nowrap;overflow-x:auto;padding-bottom:10px;scrollbar-width:none}.chips::-webkit-scrollbar{display:none}.chips .chip{flex:none}.chat-head small{display:none}.msg{max-width:100%}}
  `);

  /* ---------- sayı / tarih çözümleme ---------- */
  const M = (n) => U.money(n);
  const num = (s) => {
    s = String(s).trim();
    if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s)) s = s.replace(/\./g, '').replace(',', '.');                       // 45.000 · 1.250,50
    else if (/^\d{1,3}(\.\d{3})+\.\d{1,2}$/.test(s)) { const i = s.lastIndexOf('.'); s = s.slice(0, i).replace(/\./g, '') + '.' + s.slice(i + 1); }   // 1.250.50 (virgül noktaya çevrildikten sonra)
    else s = s.replace(',', '.');
    return parseFloat(s);
  };
  const nums = (n) => (n.match(/\d+(?:[.,]\d+)*/g) || []).map(num).filter((x) => isFinite(x));
  const money = (n) => { const m = n.match(/(\d+(?:[.,]\d+)*)\s*(bin|milyon|mn|k)?\s*(?:tl|lira|₺)?/); if (!m) return null; let v = num(m[1]); if (m[2] === 'bin' || m[2] === 'k') v *= 1e3; if (m[2] === 'milyon' || m[2] === 'mn') v *= 1e6; return v; };
  const WD = ['pazar', 'pazartesi', 'sali', 'carsamba', 'persembe', 'cuma', 'cumartesi'];
  function parseDate(n) {
    const t = U.today(); let m;
    if (/obur gun|ertesi gun/.test(n)) return U.addDays(t, 2); if (/\bbugun/.test(n)) return t; if (/\byarin/.test(n)) return U.addDays(t, 1);
    if ((m = n.match(/(\d+) gun sonra/))) return U.addDays(t, +m[1]); if ((m = n.match(/(\d+) hafta sonra/))) return U.addDays(t, 7 * +m[1]);
    if (/haftaya/.test(n)) return U.addDays(t, 7);
    if ((m = n.match(/(\d{1,2})[./](\d{1,2})[./](\d{4})/))) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    for (let i = 0; i < 7; i++) if (new RegExp('\\b' + WD[i] + '(ye|ya|a|e|den|dan|de|da|ki|i|u)?\\b').test(n)) { const d = (i - U.dow(t) + 7) % 7 || 7; return U.addDays(t, d); }
    return null;
  }
  /* Kayıt tarihi (geçmişe dönük): bugün / dün / evvelsi gün / 3 gün önce / pazartesi (geçen) / 12.11.2026 */
  function parseDay(n) {
    const t = U.today(); let m;
    if (/\bdun(ku|den)?\b/.test(n)) return U.addDays(t, -1);
    if (/evvelsi gun|onceki gun|iki gun once/.test(n)) return U.addDays(t, -2);
    if ((m = n.match(/\b(\d{1,2}) gun once/))) return U.addDays(t, -(+m[1]));
    if ((m = n.match(/\b(\d{1,2})[./](\d{1,2})[./](\d{4})\b/)) && +m[1] <= 31 && +m[2] <= 12) { const d = `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; if (d <= t) return d; }
    for (let i = 0; i < 7; i++) if (new RegExp('\\b' + WD[i] + '(ki|den|dan|i|u)?\\b').test(n)) return U.addDays(t, -((U.dow(t) - i + 7) % 7));
    return t;
  }
  function parseRange(n) {
    const t = U.today(), mk = U.monthKey(t); let m;
    if (/\bbugun\b/.test(n)) return { from: t, to: t, label: 'bugün' };
    if (/\bdun\b/.test(n)) { const d = U.addDays(t, -1); return { from: d, to: d, label: 'dün' }; }
    if ((m = n.match(/son (\d+) gun/))) return { from: U.addDays(t, -(+m[1]) + 1), to: t, label: `son ${m[1]} gün` };
    if ((m = n.match(/son (\d+) hafta/))) return { from: U.addDays(t, -7 * +m[1] + 1), to: t, label: `son ${m[1]} hafta` };
    if ((m = n.match(/son (\d+) ay/))) return { from: U.addDays(t, -30 * +m[1] + 1), to: t, label: `son ${m[1]} ay` };
    if (/gecen hafta/.test(n)) return { from: U.addDays(t, -13), to: U.addDays(t, -7), label: 'geçen hafta' };
    if (/son hafta|haftalik|bu hafta/.test(n)) return { from: U.addDays(t, -6), to: t, label: 'son 7 gün' };
    if (/gecen ay/.test(n)) { const p = U.monthKey(U.addMonths(U.monthStart(mk), -1)); return { from: U.monthStart(p), to: U.monthEnd(p), label: U.monthLabel(p) }; }
    if (/bu ay|aylik|son ay/.test(n)) return { from: U.monthStart(mk), to: t, label: 'bu ay' };
    if (/bu yil|yillik/.test(n)) return { from: t.slice(0, 4) + '-01-01', to: t, label: 'bu yıl' };
    return null;
  }
  const CATS = [[/demir|beton/, 'Demir / Beton'], [/kaba/, 'Kaba Malzeme'], [/ince/, 'İnce Malzeme'], [/iscilik|yevmiye/, 'İşçilik'], [/nakliye|tasima/, 'Nakliye'], [/resmi|ruhsat|harclar/, 'Resmi Harçlar'], [/genel gider|genel/, 'Genel Giderler']];
  const findCat = (n) => (CATS.find(([re]) => re.test(n)) || [])[1];

  /* ---------- varlık tanıma (şantiye, malzeme, firma, personel) ---------- */
  const STOP = ['konutlari', 'projesi', 'sosyal', 'tesis', 'insaat', 'ticaret', 'limited', 'sirketi', 'anonim', 'sanayi', 'taahhut', 'yapi', 'proje', 'malzeme', 'malzemeleri', 'ltd', 'sti', 'blok', 'kaba', 'ince', 'taseron', 'market', 'nakliyat'];
  const wordsOf = (s, min = 4) => N(s).split(/[ ()\/,.\-–]+/).filter((w) => w.length >= min && !STOP.includes(w));
  const hit = (n, w) => new RegExp('(^| )' + w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '[a-z]{0,6}( |$)').test(n);
  const PSTOP = ['depo', 'deposu', 'evleri', 'evler', 'konut', 'sitesi', 'site', 'plaza', 'park', 'kule', 'kuleleri', 'merkez', 'merkezi', 'ofis', 'villa', 'villalari', 'apartmani', 'apartman', 'residence', 'rezidans', 'okul', 'okulu', 'fabrika', 'fabrikasi', 'otel', 'hastane', 'cami', 'tesisleri', 'toplu', 'ambar', 'atolye', 'bina', 'binasi', 'yeni', 'eski', 'buyuk', 'kucuk'];
  /* genel kelimeler (depo, evleri, sitesi…) şantiye seçtirmez: "kum nasıl depolanır" → "Hendek Depo" sanılıyordu */
  const findProj = (n) => SS.D.projects.find((p) => wordsOf(p.shortName + ' ' + p.location).some((w) => !PSTOP.includes(w) && hit(n, w)));
  const FSTOP = ['cimento', 'demir', 'celik', 'beton', 'kereste', 'kalip', 'seramik', 'tesisat', 'elektrik', 'boya', 'alci', 'akaryakit', 'petrol', 'micir', 'lojistik', 'asansor', 'dograma', 'hazir', 'dunyasi', 'bayii', 'sakarya', 'serdivan', 'hendek', 'akyazi', 'karasu', 'adapazari', 'kum', 'sivasi', 'sosyal'];
  const findFirm = (n) => { let best = null, bs = 0; SS.D.firms.forEach((f) => { const s = wordsOf(f.name).filter((w) => !FSTOP.includes(w) && hit(n, w)).length; if (s > bs) { bs = s; best = f; } }); return best; };
  const WGEN = ['usta', 'kalfa', 'duz', 'isci', 'ekip', 'ekibi', 'operator', 'sofor', 'formen'];
  const WDOM = ['kalip', 'demir', 'beton', 'iskele', 'boya', 'siva', 'elektrik', 'tesisat', 'seramik', 'cati', 'insaat', 'hafriyat', 'alci', 'fayans', 'kaynak', 'montaj', 'temizlik', 'guvenlik', 'bekci', 'vinc', 'parke', 'izolasyon', 'yalitim', 'mantolama', 'dograma', 'kazi', 'tugla', 'duvar', 'kaba', 'ince', 'cephe', 'sihhi', 'mekanik'];
  /* Tam ad geçiyorsa her zaman; yoksa yalnızca ayırt edici (meslek/genel olmayan) ad kelimesiyle eşleşir */
  const findWorkers = (n) => C.workers().filter((w) => { const full = N(w.name); if (full.length >= 4 && (' ' + n + ' ').includes(' ' + full)) return true; return wordsOf(w.name, 3).slice(0, 2).some((x) => !WGEN.includes(x) && !WDOM.includes(x) && hit(n, x)); });
  const findWorker = (n) => findWorkers(n)[0];
  const findMats = (n) => C.scope('materials').filter((m) => N(m.name).split(/[ ()\/,.-]+/).filter((w) => w.length >= 4 && !['insaat', 'nervurlu', 'blok', 'yikanmis', 'karisik', 'zemin', 'cephe'].includes(w)).some((w) => n.includes(w.slice(0, Math.max(4, w.length - 2)))));
  const tbl = (head, rows) => `<table class="ai-t"><thead><tr>${head.map((h, i) => `<th class="${i ? 'r' : ''}">${h}</th>`).join('')}</tr></thead><tbody>${rows.map((r) => `<tr>${r.map((c, i) => `<td class="${i ? 'r' : ''}">${c}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  const L = (label, route) => ({ label, route });
  const scoped = (pid, fn) => { if (!pid) return fn(); const old = SS.cfg.activeProject; SS.cfg.activeProject = pid; try { return fn(); } finally { SS.cfg.activeProject = old; } };
  const delta = (cur, prev) => (prev ? `${cur >= prev ? '▲' : '▼'} %${U.num(Math.abs((cur / prev - 1) * 100))} ${cur >= prev ? 'artış' : 'düşüş'}` : '');
  const ul = (a) => (a.length ? `<ul>${a.map((x) => `<li>${x}</li>`).join('')}</ul>` : '');
  const act = (label, action, data = {}, icon = 'plus') => ({ label, action, data, icon });
  const noProject = () => ({ html: `Henüz kayıtlı bir <b>şantiyeniz yok</b>; bu yüzden analiz edecek veri bulunmuyor. Önce şantiyenizi ekleyin, ardından harcama, stok ve puantaj girdikçe size gerçek rakamlarla cevap vereceğim.<br><span class="sub">Bu arada hesap ve bilgi sorularını hemen yanıtlayabilirim; örn. “12x8 m 20 cm döşeme kaç m³ beton?”</span>`, actions: [act('İlk şantiyemi ekle', 'proj.new', {}, 'building')], chips: ['Beton kürü nasıl yapılır?', '12x8 m 20 cm döşeme kaç m³ beton?', 'KKD nelerdir?'] });

  /* ---------- cevap üreticiler ---------- */
  const A = {
    greet() { const h = new Date().getHours(); return { html: `${h < 6 ? 'İyi geceler' : h < 12 ? 'Günaydın' : h < 18 ? 'İyi çalışmalar' : 'İyi akşamlar'} <b>${esc(SS.cfg.user)}</b>! Size nasıl yardımcı olabilirim? Günlük özet, borç-alacak, stok, puantaj, beton numuneleri, hesaplamalar ve saha bilgileri hakkında sorabilirsiniz.`, chips: ['Bugün ne yapmalıyım?', 'Genel durum özeti ver', 'Kritik stoklar hangileri?'] }; },
    thanks() { return { html: 'Rica ederim! Başka bir konuda yardımcı olabilirsem söyleyin. 👷' }; },
    who() { return { html: `Ben <b>Şantiye AI</b>; <b>${esc(SS.cfg.user)}</b> için çalışan saha asistanıyım. Uygulamadaki gerçek verilerinizi (harcama, stok, puantaj, hakediş, satış, beton, sipariş, görev…) analiz eder, metraj hesabı yapar ve şantiye bilgisi veririm. Bir yapay zekâ servisine bağlı değilim; her şey bu cihazda çalışır ve verileriniz dışarı çıkmaz.` }; },
    help() { return { html: `<b>Şunları yapabilirim:</b>${ul(['<b>Günlük brifing:</b> “Bugün ne yapmalıyım?”', '<b>Finans:</b> borç, alacak, nakit tahmini, bütçe aşımı, firma bakiyesi', '<b>Stok & satın alma:</b> kritik stok, tükenme tahmini, sipariş önerisi', '<b>Personel:</b> sahadaki kişi, işçilik maliyeti, kişi bazlı maaş', '<b>Saha:</b> ilerleme, İSG, makine bakımı, beton numuneleri, görevler', '<b>Hesap:</b> beton m³, demir kg, tuğla adedi, boya litresi, hafriyat sefer, KDV…', '<b>Bilgi:</b> beton, donatı, İSG, hakediş, iş kazası gibi konular', '<b>Yazarak kayıt:</b> “50 torba çimento geldi”, “Akın Beton’a 45 bin TL ödedim”, “Ahmet bugün gelmedi” — önce gösteririm, onaylarsanız işlerim', '<b>Analiz:</b> haftalık rapor (WhatsApp’a hazır), şantiye karşılaştırma, mükerrer kayıt kontrolü, malzeme fiyat değişimi, hakediş durumu', '<b>Komut:</b> “yarın için görev ekle: …”, “harcama ekle”, “puantaj al”'])}Yazım hatalarını tolere ederim; “peki geçen ay?” gibi devam soruları da sorabilirsiniz. Aşağıdaki “Neler sorabilirim?” düğmesinden örnekleri görebilirsiniz.`, chips: ['Bugün ne yapmalıyım?', '12x8 m 20 cm döşeme kaç m³ beton?', 'Beton kürü nasıl yapılır?'] }; },

    briefing() {
      const al = C.alerts(), todos = openTodos().filter((t) => t.due && t.due <= U.today()), out = [];
      const bad = al.filter((a) => a.level === 'bad'), warn = al.filter((a) => a.level === 'warn'), inf = al.filter((a) => a.level === 'info');
      const li = (a) => `<a href="#/${a.route}"><b>${esc(a.title)}</b></a> — ${esc(a.text)}`;
      if (bad.length) out.push(`<b class="neg">Acil (${bad.length})</b>${ul(bad.slice(0, 5).map(li))}`);
      if (warn.length) out.push(`<b class="wrn">Yaklaşan / dikkat (${warn.length})</b>${ul(warn.slice(0, 5).map(li))}`);
      if (todos.length) out.push(`<b>Bugün ve geciken görevler (${todos.length})</b>${ul(todos.slice(0, 5).map((t) => `${esc(t.title)} <span class="sub">${t.due < U.today() ? '· ' + -U.diff(U.today(), t.due) + ' gün gecikti' : '· bugün'}</span>`))}`);
      if (inf.length) out.push(`<b>Hatırlatmalar</b>${ul(inf.slice(0, 4).map(li))}`);
      const pr = C.presentToday();
      return { html: `<b>${U.fmtDateLong(U.today())}</b> — günlük brifing<br>${pr.total ? `Sahada bugün <b>${pr.heads} kişi</b> görünüyor (puantaj ${pr.marked}/${pr.total}).` : ''}${out.length ? '<br><br>' + out.join('<br>') : '<br><br>Bugün için acil bir uyarı veya hatırlatma görünmüyor. Güzel bir gün! ✅'}`,
        links: [L('Ana panel', 'dashboard')], actions: [act('Puantaj al', 'wf.today', {}, 'users'), act('Defter yaz', 'diary.new', {}, 'book'), act('İSG kontrolü', 'safety.check', {}, 'shield')], chips: ['Kritik stoklar hangileri?', 'Kime ne kadar borcumuz var?', 'Açık görevlerim neler?'] };
    },
    labor(n, r) {
      r = r || { from: U.addDays(U.today(), -29), to: U.today(), label: 'son 30 gün' };
      const len = U.diff(r.from, r.to) + 1, pf = U.addDays(r.from, -len), pt = U.addDays(r.from, -1), cur = C.laborCost(r.from, r.to), prev = C.laborCost(pf, pt);
      if (!cur.total) return { html: `<b>${r.label}</b> için puantaj kaydı bulunamadı; işçilik maliyeti hesaplanamadı. Puantaj girdikçe burada görürsünüz.`, actions: [act('Puantaj al', 'wf.today', {}, 'users')] };
      return { html: `<b>${r.label}</b> toplam işçilik (yevmiye) maliyeti:<span class="big-n">${M(cur.total)}</span>${U.num(cur.days, 1)} adam-gün · günlük ortalama ${M(cur.total / len)}${prev.total ? `<br><span class="sub">Önceki ${len} gün: ${M(prev.total)} (${delta(cur.total, prev.total)})</span>` : ''}
        ${Object.keys(cur.byRole).length ? tbl(['Görev', 'Maliyet'], Object.entries(cur.byRole).sort((a, b) => b[1] - a[1]).map(([k, v]) => [k, M(v)])) : ''}<span class="sub">Hesap puantaj kayıtlarındaki tam/yarım/fazla mesai günleri × günlük yevmiyeye dayanır.</span>`, links: [L('Puantaj & hakediş', 'workforce'), L('Puantaj raporu', 'reports')], chips: ['Bu ay maaş toplamı ne kadar?', 'Geçen ay işçilik maliyeti', 'Bugün sahada kaç kişi var?'] };
    },
    attendance(n) {
      const r = parseRange(n), d = r && r.from === U.addDays(U.today(), -1) ? r.from : U.today(), pr = C.presentToday(d), day = SS.D.attendance[d] || {};
      const ab = C.workers().filter((w) => day[w.id] === 'D' || day[w.id] === 'I').map((w) => `${esc(w.name)} (${day[w.id] === 'D' ? 'devamsız' : 'izinli'})`);
      const un = C.workers().filter((w) => !day[w.id]).map((w) => esc(w.name));
      if (!pr.total) return { html: 'Henüz kayıtlı personeliniz yok. Personel ekleyip puantaj almaya başlayabilirsiniz.', actions: [act('Personel ekle', 'wk.new', {}, 'users')] };
      return { html: `<b>${d === U.today() ? 'Bugün' : U.fmtDate(d)}</b> sahada <b>${pr.heads} kişi</b> ${d === U.today() ? 'çalışıyor' : 'çalışmış'} (${pr.present} personel/ekip kaydı). Puantaj: ${pr.marked}/${pr.total} işaretlendi.${ab.length ? `<br>Yok/izinli: ${ab.join(', ')}.` : ''}${un.length && un.length <= 8 ? `<br><span class="wrn">İşaretlenmemiş:</span> ${un.join(', ')}.` : ''}`, links: [L('Günlük puantaj', 'workforce')], actions: un.length ? [act('Puantaj al', 'wf.today', {}, 'users')] : [] };
    },
    worker(n, r, w) {
      const mk = r && r.from ? U.monthKey(r.from) : U.monthKey(U.today()), p = C.payroll(mk).find((x) => x.w.id === w.id), adv = U.sum(SS.D.advances.filter((a) => a.workerId === w.id), (a) => a.amount);
      if (!p) return { html: 'Bu personel için hesap bulunamadı.' };
      return { html: `<b>${esc(w.name)}</b> (${esc(w.role)}${w.headcount > 1 ? ` · ${w.headcount} kişilik ekip` : ''}) — <b>${U.monthLabel(mk)}</b>${tbl(['Kalem', 'Değer'], [['Tam / Yarım / F.Mesai', `${p.counts.T} / ${p.counts.Y} / ${p.counts.FM}`], ['İzinli / Devamsız', `${p.counts.I} / ${p.counts.D}`], ['Çalışılan gün (çarpanlı)', U.num(p.days, 1)], ['Günlük yevmiye', M(w.wage)], ['Brüt hakediş', M(p.gross)], ['Bu ay avans', M(p.advance)], ['Net ödenecek', `<b>${M(p.net)}</b>`]])}<span class="sub">Toplam avans (tüm zamanlar): ${M(adv)}.</span>`, links: [L('Puantaj & maaş', 'workforce')], actions: w.phone && w.phone.length > 6 ? [act('Ara', 'ai.tel', { tel: w.phone }, 'phone')] : [] };
    },
    payroll(n, r) {
      const mk = r && r.from ? U.monthKey(r.from) : U.monthKey(U.today()), rows = C.payroll(mk);
      if (!rows.length) return { html: 'Kayıtlı personel bulunamadı.', actions: [act('Personel ekle', 'wk.new', {}, 'users')] };
      return { html: `<b>${U.monthLabel(mk)}</b> maaş/yevmiye özeti:<span class="big-n">${M(U.sum(rows, (x) => x.net))}</span>net ödenecek (brüt ${M(U.sum(rows, (x) => x.gross))} − avans ${M(U.sum(rows, (x) => x.advance))}).${tbl(['Personel', 'Net'], rows.filter((x) => x.net > 0).sort((a, b) => b.net - a.net).slice(0, 8).map((x) => [esc(x.w.name), M(x.net)]))}`, links: [L('Puantaj & maaş', 'workforce'), L('Puantaj raporu', 'reports')] };
    },
    stock(n) {
      const ms = findMats(n);
      if (!C.scope('materials').length && SS.D.materials.length) return { html: `<b>${esc(ui.projectName(C.active()))}</b> şantiyesinde tanımlı malzeme yok.`, actions: [act('Malzeme ekle', 'mat.new', {}, 'box')], links: [L('Stok', 'stock')] };
      if (!C.scope('materials').length) return { html: 'Henüz tanımlı malzemeniz yok. Malzeme ekleyip irsaliyeli giriş/çıkış yaptıkça stoklarınızı burada takip ederim.', actions: [act('Malzeme ekle', 'mat.new', {}, 'box')] };
      if (ms.length && !/kritik/.test(n)) return { html: `Stok durumu:${tbl(['Malzeme', 'Mevcut', 'Kalan süre'], ms.map((m) => { const s = C.stock(m), d = C.daysLeft(m); return [esc(m.name), `<b>${U.num(s, 1)}</b> ${m.unit}`, isFinite(d) ? (d < 1 ? '1 günden az' : `~${Math.ceil(d)} gün`) : '—']; }))}${ul(ms.map((m) => { const s = C.stock(m), d = C.daysLeft(m); return m.critical > 0 && s <= m.critical ? `<b>${esc(m.name)}</b> kritik seviyenin (${U.num(m.critical)} ${m.unit}) altında — sipariş verin.` : isFinite(d) && d <= 7 ? `${esc(m.name)} günlük ${U.num(C.usage(m), 1)} ${m.unit} tüketimle ~${Math.ceil(d)} günde biter.` : ''; }).filter(Boolean))}`, links: [L('Stok & malzeme', 'stock')], actions: [act('Malzeme girişi', 'stock.in', { mid: ms[0].id }, 'box'), act('Malzeme çıkışı', 'stock.out', { mid: ms[0].id }, 'arrowUp')] };
      const cr = C.criticalMats(), soon = C.scope('materials').filter((m) => !cr.includes(m) && C.daysLeft(m) <= 7);
      return { html: cr.length ? `<b>${cr.length} malzeme kritik seviyenin altında:</b>${tbl(['Malzeme', 'Mevcut', 'Kritik'], cr.map((m) => [esc(m.name), `${U.num(C.stock(m), 1)} ${m.unit}`, `${U.num(m.critical)} ${m.unit}`]))}${soon.length ? `7 gün içinde tükenebilecekler: ${soon.map((m) => esc(m.name)).join(', ')}.` : ''}` : `Kritik seviyenin altında malzeme yok. ${soon.length ? `7 gün içinde tükenebilecekler: ${soon.map((m) => esc(m.name)).join(', ')}.` : 'Tüm stoklar yeterli görünüyor.'}`, links: [L('Stok durumu', 'stock')], chips: cr.length ? ['Ne sipariş vermeliyim?'] : [], actions: cr.length ? [act('Siparişe dönüştür', 'ai.mkOrders', {}, 'receipt')] : [] };
    },
    reorder() {
      const list = C.scope('materials').map((m) => { const s = C.stock(m), u = C.usage(m), need = Math.max(0, Math.ceil(u * 14 + (m.critical || 0) - s)); return { m, s, u, need, d: C.daysLeft(m) }; }).filter((x) => x.need > 0 && ((x.m.critical > 0 && x.s <= x.m.critical) || x.d <= 10)).sort((a, b) => a.d - b.d);
      if (!list.length) return { html: 'Şu an acil sipariş gerektiren malzeme görünmüyor; stoklar önümüzdeki ~10 gün için yeterli.', links: [L('Stok', 'stock')] };
      return { html: `<b>Sipariş önerisi</b> (14 günlük tüketim + kritik seviye hedefiyle):${tbl(['Malzeme', 'Mevcut', 'Önerilen sipariş'], list.map((x) => [esc(x.m.name), `${U.num(x.s, 1)} ${x.m.unit}${isFinite(x.d) ? ` · ~${Math.max(0, Math.ceil(x.d))} gün` : ''}`, `<b>${U.num(x.need)} ${x.m.unit}</b>`]))}<span class="sub">Hesap son 14 günlük çıkış hızına dayanır. Talep oluşturduğunuzda Satın Alma sayfasında “Talep” durumunda görünür.</span>`, actions: [act('Talepleri oluştur', 'ai.mkOrders', {}, 'receipt')], links: [L('Satın alma', 'orders')] };
    },
    debt() {
      if (!SS.D.expenses.length && !SS.D.hakedis.length) return { html: 'Henüz kayıtlı harcama veya hakediş bulunmuyor; borç hesabı için önce harcamalarınızı girin.', actions: [act('Harcama ekle', 'exp.new', {}, 'receipt')] };
      const ex = C.expenses().filter((e) => e.status !== 'Ödendi'), od = ex.filter((e) => C.expStatus(e) === 'Gecikmiş'), by = {}; ex.forEach((e) => (by[e.firmId] = (by[e.firmId] || 0) + e.amount));
      const soon = ex.filter((e) => C.expStatus(e) === 'Vadeli' && e.dueDate <= U.addDays(U.today(), 14)), hak = SS.D.hakedis.filter((h) => h.status === 'Onaylandı' && (SS.D.contracts.find((c) => c.id === h.contractId) || {}).dir !== 'gelir' && (C.active() === 'all' || h.projectId === C.active()));
      const hb = {}; hak.forEach((h) => { const c = SS.D.contracts.find((x) => x.id === h.contractId); if (!c) return; hb[c.firmId] = (hb[c.firmId] || 0) + h.total - (h.paidAmount || 0); }); Object.entries(hb).forEach(([k, v]) => (by[k] = (by[k] || 0) + v));
      const top = Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 6), tot = U.sum(ex, (e) => e.amount) + U.sum(Object.values(hb));
      return { html: `Toplam ödenecek borç: <span class="big-n">${M(tot)}</span>${od.length ? `<b class="neg">${od.length} ödeme gecikmiş (${M(U.sum(od, (e) => e.amount))})</b>. ` : ''}${soon.length ? `14 gün içinde vadesi gelen: ${soon.length} ödeme, ${M(U.sum(soon, (e) => e.amount))}.` : ''}
        ${top.length ? tbl(['Firma', 'Borç'], top.map(([f, v]) => [esc(ui.firmName(f)), M(v)])) : ''}<span class="sub">Vadeli harcamalar + onaylı taşeron hakediş bakiyeleri dahildir.</span>`, links: [L('Harcama & ödeme', 'expenses'), L('Hakediş', 'hakedis')], chips: ['Önümüzdeki 30 günde nakit durumu nasıl?'] };
    },
    firm(n, r, f) {
      const my = SS.D.expenses.filter((e) => e.firmId === f.id), open = my.filter((e) => e.status !== 'Ödendi'), cons = SS.D.contracts.filter((c) => c.firmId === f.id).map((c) => ({ c, s: C.contractStats(c) }));
      return { html: `<b>${esc(f.name)}</b> (${esc(f.type)})${tbl(['Kalem', 'Tutar'], [['Toplam işlem', M(U.sum(my, (e) => e.amount))], ['Ödenen', M(U.sum(my.filter((e) => e.status === 'Ödendi'), (e) => e.amount))], ['Kalan borç (harcama)', `<b>${M(U.sum(open, (e) => e.amount))}</b>`], ...cons.map(({ c, s }) => [`Hakediş bakiyesi · ${esc(c.title)}`, M(s.balance)])])}${open.filter((e) => C.expStatus(e) === 'Gecikmiş').length ? `<b class="neg">${open.filter((e) => C.expStatus(e) === 'Gecikmiş').length} ödemesi gecikmiş.</b>` : ''}`, links: [L('Firmalar & cari', 'expenses')], actions: [...(f.phone && f.phone.length > 6 ? [act('Ara', 'ai.tel', { tel: f.phone }, 'phone')] : []), act('Cari ekstre (PDF)', 'firm.statement', { id: f.id }, 'printer')] };
    },
    recv() {
      const t = U.today(), all = C.installments().filter((p) => !p.paid), od = all.filter((p) => p.due < t), nx = all.filter((p) => p.due >= t && p.due <= U.addDays(t, 30)), tot = C.totals();
      if (!SS.D.units.length && !SS.D.hakedis.length) return { html: 'Satış birimi veya işveren hakedişi tanımlı değil; alacak takibi için Satış & Tahsilat modülünü kullanabilirsiniz.', links: [L('Satış & tahsilat', 'sales')] };
      return { html: `Toplam tahsil edilecek alacak: <span class="big-n">${M(tot.receivable)}</span>Geciken taksit: <b class="${od.length ? 'neg' : ''}">${od.length} adet, ${M(U.sum(od, (p) => p.amount))}</b> · önümüzdeki 30 gün: ${nx.length} taksit, ${M(U.sum(nx, (p) => p.amount))}.
        ${od.length ? tbl(['Müşteri', 'Daire · vade', 'Tutar'], od.sort((a, b) => a.due.localeCompare(b.due)).slice(0, 6).map((p) => [esc((p.customer || {}).name || '—'), `${p.unit.no} · ${U.fmtDate(p.due)}`, M(p.amount)])) : ''}${tot.hakAl ? `<span class="sub">İşveren hakediş alacağı: ${M(tot.hakAl)}</span>` : ''}`, links: [L('Tahsilat takvimi', 'sales')] };
    },
    sales() {
      const us = C.unitStats(); if (!us.total) return { html: 'Seçili şantiyede satış birimi tanımlı değil.', links: [L('Satış', 'sales')] };
      return { html: `<b>${us.sold}</b> daire satıldı (%${U.num((us.sold / us.total) * 100)}), <b>${us.reserved}</b> rezerve, <b>${us.free}</b> müsait — toplam ${us.total} daire.<br>Satış cirosu <b>${M(us.revenue)}</b>; tahsil edilen ${M(us.collected)}, kalan ${M(us.receivable)}.`, links: [L('Daire matrisi', 'sales')] };
    },
    progress() {
      const ps = C.projects().filter((p) => p.status === 'active'); if (!ps.length) return { html: 'Seçili kapsamda aktif şantiye yok.', links: [L('Projeler', 'projects')] };
      return { html: ps.map((p) => { const pg = C.progress(p), pl = C.planned(p), el = Math.max(1, U.diff(p.start, U.today())), rate = pg / el, fin = rate > 0 ? U.addDays(U.today(), Math.ceil((100 - pg) / rate)) : null, dev = fin ? U.diff(p.end, fin) : 0; return `<b>${esc(p.shortName)}</b>: fiziksel ilerleme <b>%${U.num(pg, 1)}</b> (planlanan %${U.num(pl)}) — ${pg - pl >= -2 ? 'takvimle uyumlu' : `<b class="neg">%${U.num(pl - pg)} geride</b>`}.${fin ? `<br><span class="sub">Bu hızla tahmini bitiş ${U.fmtDate(fin)} (planlanan ${U.fmtDate(p.end)}${dev > 3 ? `, ${dev} gün gecikme` : dev < -3 ? `, ${-dev} gün erken` : ''}).</span>` : ''}`; }).join('<br><br>'), links: [L('Proje detayı', 'projects')], chips: ['Bütçeyi aşar mıyız?'] };
    },
    forecast() {
      const ps = C.projects().filter((p) => p.status === 'active' && p.totalBudget); if (!ps.length) return { html: 'Bütçe tahmini için bütçesi tanımlı aktif bir şantiye gerekir.', links: [L('Projeler', 'projects')] };
      return { html: '<b>Bütçe projeksiyonu</b> (EAC ≈ harcanan ÷ fiziksel ilerleme):' + ps.map((p) => { const f = C.forecast(p); if (!f) return `<br><br><b>${esc(p.shortName)}</b>: ilerleme çok düşük (%${U.num(C.progress(p), 1)}); sağlıklı tahmin için biraz veri bekleyin.`; return `<br><br><b>${esc(p.shortName)}</b>: bütçe ${M(p.totalBudget)}, harcanan ${M(f.spent)} (%${U.num(f.spent / p.totalBudget * 100)}), ilerleme %${U.num(f.prog, 1)}.<br>Tahmini bitiş maliyeti: <b>${M(f.eac)}</b> — ${f.over > 0 ? `<b class="neg">${M(f.over)} (%${U.num(f.pct)}) bütçe aşımı riski</b>` : `<b class="pos">bütçe içinde (${M(-f.over)} marj)</b>`}.`; }).join('') + '<br><span class="sub">Harcama hızının bugünkü gibi süreceği varsayımına dayanan kaba bir tahmindir.</span>', links: [L('Projeler', 'projects')] };
    },
    profit(n, r) {
      r = r || { from: U.monthStart(U.monthKey(U.today())), to: U.today(), label: 'bu ay' }; const a = C.active();
      const out = U.sum(SS.D.expenses.filter((e) => e.status === 'Ödendi' && (a === 'all' || e.projectId === a) && C.inRange(C.cashDate(e), r.from, r.to)), (e) => e.amount);
      const inn = U.sum(SS.D.units.filter((u) => a === 'all' || u.projectId === a), (u) => U.sum((u.plan || []).filter((p) => p.paid && C.inRange(p.paidDate || p.due, r.from, r.to)), (p) => p.amount)) + U.sum(SS.D.hakedis.filter((h) => (a === 'all' || h.projectId === a) && (SS.D.contracts.find((c) => c.id === h.contractId) || {}).dir === 'gelir'), (h) => U.sum((h.payments || []).filter((p) => C.inRange(p.date, r.from, r.to)), (p) => p.amount));
      return { html: `<b>${r.label}</b> nakit durumu:${tbl(['Kalem', 'Tutar'], [['Tahsilat (satış + hakediş)', `<b class="pos">${M(inn)}</b>`], ['Ödeme (gider)', M(out)], ['Net nakit', `<b class="${inn - out >= 0 ? 'pos' : 'neg'}">${M(inn - out)}</b>`]])}<span class="sub">Yalnızca fiilen ödenen/tahsil edilen tutarlar; tahakkuk eden ve bekleyen kalemler dahil değildir.</span>`, links: [L('Nakit akışı', 'dashboard')], chips: ['Önümüzdeki 30 günde nakit durumu nasıl?'] };
    },
    cashfc() {
      const t = U.today(), to = U.addDays(t, 30), inst = C.installments().filter((p) => !p.paid && p.due <= to), ex = C.expenses().filter((e) => e.status !== 'Ödendi' && e.dueDate && e.dueDate <= to);
      const inn = U.sum(inst, (p) => p.amount), out = U.sum(ex, (e) => e.amount), net = inn - out, odI = inst.filter((p) => p.due < t), odE = ex.filter((e) => e.dueDate < t);
      return { html: `<b>Önümüzdeki 30 gün</b> nakit projeksiyonu:${tbl(['Kalem', 'Tutar'], [['Beklenen tahsilat (taksit)', `<span class="pos">${M(inn)}</span>`], ['Ödenecek (vadesi gelenler)', M(out)], ['Net', `<b class="${net >= 0 ? 'pos' : 'neg'}">${M(net)}</b>`]])}${odE.length ? `<span class="wrn">Bunun ${M(U.sum(odE, (e) => e.amount))} tutarı şimdiden gecikmiş.</span> ` : ''}${odI.length ? `Geciken tahsilat: ${M(U.sum(odI, (p) => p.amount))}.` : ''}<br><span class="sub">Vadesi bu aralıkta olan, ödenmemiş harcama ve taksitlerle hesaplanır; yeni harcamalar ve hakediş ödemeleri dahil değildir.</span>`, links: [L('Harcamalar', 'expenses'), L('Tahsilat', 'sales')] };
    },
    expense(n, r) {
      r = r || { from: U.monthStart(U.monthKey(U.today())), to: U.today(), label: 'bu ay' }; const cat = findCat(n), byFirm = /firma|tedarikci|taseron|kime/.test(n), paidOnly = byFirm && /odeme|odedik|verdik/.test(n);
      if (paidOnly) {
        const pr = C.expenses().filter((e) => e.status === 'Ödendi' && C.inRange(C.cashDate(e), r.from, r.to) && (!cat || e.category === cat)), bf = {}; pr.forEach((e) => (bf[e.firmId || ''] = (bf[e.firmId || ''] || 0) + e.amount));
        const top = Object.entries(bf).sort((a, b) => b[1] - a[1]);
        if (!top.length) return { html: `<b>${r.label}</b> içinde ödenmiş harcama kaydı yok.`, links: [L('Harcamalar', 'expenses')] };
        return { html: `<b>${r.label}</b> yapılan ödemeler:<span class="big-n">${M(U.sum(pr, (e) => e.amount))}</span>En çok ödeme yapılan: <b>${esc(top[0][0] ? ui.firmName(top[0][0]) : 'firma belirtilmemiş kayıtlar')}</b> (${M(top[0][1])}).${tbl(['Firma', 'Ödenen'], top.slice(0, 6).map(([k, v]) => [esc(k ? ui.firmName(k) : 'Firma belirtilmemiş'), M(v)]))}`, links: [L('Firmalar & cari', 'expenses')], chips: ['Kime ne kadar borcumuz var?'] };
      }
      const rows = C.expenses({ from: r.from, to: r.to, cat }), tot = U.sum(rows, (e) => e.amount), len = U.diff(r.from, r.to) + 1, prev = U.sum(C.expenses({ from: U.addDays(r.from, -len), to: U.addDays(r.from, -1), cat }), (e) => e.amount);
      if (!SS.D.expenses.length) return { html: 'Henüz harcama kaydı yok. İlk harcamanızı girdiğinizde kategori, firma ve dönem bazında analiz edebilirim.', actions: [act('Harcama ekle', 'exp.new', {}, 'receipt')] };
      const byC = {}; rows.forEach((e) => (byC[e.category] = (byC[e.category] || 0) + e.amount)); const byF = {}; rows.forEach((e) => (byF[e.firmId || ''] = (byF[e.firmId || ''] || 0) + e.amount));
      let extra = ''; if (cat && C.projects().length === 1) { const p = C.projects()[0], al = C.monthlyAllowance(p, cat); if (al && r.label === 'bu ay') extra = `<br>Aylık bütçe payı ${M(al)} — ${tot > al ? `<b class="neg">%${U.num((tot / al - 1) * 100)} aşıldı</b>` : `%${U.num((tot / al) * 100)} kullanıldı`}.`; }
      const big = rows.slice().sort((a, b) => b.amount - a.amount)[0];
      return { html: `<b>${r.label}</b>${cat ? ' · ' + cat : ''} toplam gider:<span class="big-n">${M(tot)}</span>${rows.length} kayıt${prev ? ` · önceki dönem ${M(prev)} (${delta(tot, prev)})` : ''}.${extra}${big ? `<br><span class="sub">En büyük kalem: ${esc(big.desc)} — ${M(big.amount)}.</span>` : ''}
        ${!cat && !byFirm && Object.keys(byC).length ? tbl(['Kategori', 'Tutar'], Object.entries(byC).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => [k, M(v)])) : Object.keys(byF).length ? tbl(['Firma', 'Tutar'], Object.entries(byF).sort((a, b) => b[1] - a[1]).slice(0, 5).map(([k, v]) => [esc(k ? ui.firmName(k) : 'Firma belirtilmemiş'), M(v)])) : ''}`, links: [L('Harcamalar', 'expenses'), L('Harcama dökümü (PDF/Excel)', 'reports')], chips: ['Geçen ay ne kadar harcadık?', 'Bu ay en çok hangi firmaya ödeme yaptık?'] };
    },
    contracts() {
      const l = C.scope('contracts').filter((c) => c.status === 'Aktif' && c.end).map((c) => ({ c, d: C.contractDays(c) })).sort((a, b) => a.d - b.d).slice(0, 6);
      return { html: l.length ? `Süresi en yakın sözleşmeler:${tbl(['Sözleşme', 'Bitiş', 'Kalan'], l.map(({ c, d }) => [esc(c.title), U.fmtDate(c.end), `<b class="${d <= 7 ? 'neg' : d <= 30 ? 'wrn' : ''}">${d < 0 ? -d + ' gün geçti' : d + ' gün'}</b>`]))}` : 'Aktif sözleşme bulunmuyor.', links: [L('Sözleşme kasası', 'contracts')] };
    },
    machines(n, r) {
      const ms = C.scope('machines'); if (!ms.length) return { html: 'Henüz makine kaydı yok.', actions: [act('Makine ekle', 'mach.new', {}, 'truck')] };
      const due = ms.filter(C.machineDue), from = r ? r.from : U.addDays(U.today(), -29), fuel = U.sum(SS.D.machineLogs.filter((l) => ms.some((m) => m.id === l.machineId) && l.date >= from), (l) => l.fuel);
      return { html: `${ms.length} makineden ${ms.filter((m) => m.status === 'Çalışıyor').length} tanesi çalışıyor. ${r ? r.label : 'Son 30 gün'} yakıt tüketimi <b>${U.num(fuel)} lt</b> (≈ ${M(fuel * SS.cfg.fuelPrice)}).${due.length ? `<br><b class="wrn">Bakım zamanı yaklaşan:</b> ${due.map((m) => `${esc(m.name)} (${C.machineRemain(m) <= 0 ? 'gecikti' : U.num(C.machineRemain(m)) + ' sa kaldı'})`).join(', ')}.` : '<br>Yaklaşan bakım yok.'}`, links: [L('Makine parkı', 'machines')] };
    },
    safety() {
      const l = C.scope('safety').sort((a, b) => b.date.localeCompare(a.date)), op = C.scope('punch').filter((p) => p.status !== 'Çözüldü'), by = {}; op.forEach((p) => (by[p.priority] = (by[p.priority] || 0) + 1));
      return { html: `${l[0] ? `Son İSG kontrol skoru <b>%${l[0].score}</b> (${U.fmtDate(l[0].date)}); son ${Math.min(14, l.length)} kontrol ortalaması %${U.num(U.sum(l.slice(0, 14), (x) => x.score) / Math.min(14, l.length))}.` : 'Henüz İSG kontrolü yapılmamış.'}<br><b>${op.length}</b> açık eksik/kusur kartı var${op.length ? ': ' + ['Kritik', 'Yüksek', 'Orta', 'Düşük'].filter((k) => by[k]).map((k) => `${by[k]} ${k.toLowerCase()}`).join(', ') : ''}.${op.filter((p) => p.priority === 'Kritik').map((p) => `<br>• <b>${esc(p.title)}</b> — ${esc(p.assignee || '—')}`).join('')}`, links: [L('İSG & kalite', 'safety'), L('İSG levhaları', 'guide')], actions: l[0] && l[0].date === U.today() ? [] : [act('İSG kontrolü yap', 'safety.check', {}, 'shield')] };
    },
    weather(n, r) {
      r = r || { from: U.addDays(U.today(), -29), to: U.today(), label: 'son 30 gün' }; const l = C.scope('diary').filter((d) => C.inRange(d.date, r.from, r.to)), st = l.filter((d) => d.stopped);
      if (!l.length) return { html: `<b>${r.label}</b> için şantiye defteri kaydı yok.`, actions: [act('Defter yaz', 'diary.new', {}, 'book')] };
      return { html: `<b>${r.label}</b>: ${l.length} defter kaydında <b>${st.length} gün</b> iş durmuş (toplam ${U.sum(st, (d) => d.stopHours)} saat). Yağmurlu gün sayısı ${l.filter((d) => d.weather === 'Yağmurlu').length}.${st.length ? tbl(['Tarih', 'Süre', 'Neden'], st.slice(0, 5).map((d) => [U.fmtDate(d.date), d.stopHours + ' sa', esc(d.stopReason || d.weather)])) : ''}`, links: [L('Şantiye defteri', 'diary')] };
    },
    diary(n) {
      const l = C.scope('diary').sort((a, b) => b.date.localeCompare(a.date)), d = /dun/.test(n) ? l.find((x) => x.date === U.addDays(U.today(), -1)) : l[0];
      return { html: d ? `<b>${U.fmtDate(d.date)}</b> defteri — ${d.weather}, ${d.workers} kişi çalışmış:<br>${esc(d.work)}${d.stopped ? `<br><span class="wrn">İş durması: ${d.stopHours} saat — ${esc(d.stopReason)}</span>` : ''}` : 'Defter kaydı bulunamadı.', links: [L('Şantiye defteri', 'diary')], actions: d && d.date === U.today() ? [] : [act('Defter yaz', 'diary.new', {}, 'book')] };
    },
    concrete(n, r) {
      const rows = C.scope('concrete');
      if (r && rows.length) {
        const l = rows.filter((c) => C.inRange(c.date, r.from, r.to)), byC = {}; l.forEach((c) => (byC[c.cls] = (byC[c.cls] || 0) + (+c.qty || 0)));
        if (!l.length) return { html: `<b>${r.label}</b> içinde beton dökümü kaydı yok.`, links: [L('Beton & numune', 'concrete')], actions: [act('Beton dökümü ekle', 'concrete.new', {}, 'layers')] };
        return { html: `<b>${r.label}</b> dökülen beton:<span class="big-n">${U.num(U.sum(l, (c) => c.qty), 1)} m³</span>${l.length} döküm · ${Object.entries(byC).map(([k, v]) => `${esc(k)}: ${U.num(v, 1)} m³`).join(' · ')}${tbl(['Döküm', 'Tarih', 'm³'], l.sort((a, b) => b.date.localeCompare(a.date)).slice(0, 6).map((c) => [esc(c.element), U.fmtDate(c.date), U.num(c.qty, 1)]))}`, links: [L('Beton & numune', 'concrete')], chips: ['Bekleyen beton numuneleri'] };
      } if (!rows.length) return { html: 'Henüz beton döküm kaydı yok. Döküm girdikçe 7 ve 28 günlük numune kırım tarihlerini otomatik takip eder, yaklaşınca uyarırım.', actions: [act('Beton dökümü ekle', 'concrete.new', {}, 'layers')], links: [L('Beton & numune', 'concrete')] };
      const pend = []; rows.forEach((c) => C.concreteTests(c).filter((t) => !t.done).forEach((t) => pend.push({ c, t })));
      pend.sort((a, b) => a.t.due.localeCompare(b.t.due));
      const bad = rows.filter((c) => C.concreteVerdict(c) === 'bad');
      return { html: `<b>${U.num(U.sum(rows, (c) => c.qty), 1)} m³</b> beton dökümü kayıtlı (${rows.length} döküm).${pend.length ? `<br><b>${pend.length} kırım bekliyor:</b>${tbl(['Döküm', 'Kırım', 'Tarih'], pend.slice(0, 6).map(({ c, t }) => [esc(c.element), `${t.day}. gün`, `<b class="${t.due < U.today() ? 'neg' : t.due <= U.addDays(U.today(), 3) ? 'wrn' : ''}">${U.fmtDate(t.due)}${t.due < U.today() ? ' (gecikti)' : ''}</b>`]))}` : '<br>Bekleyen numune kırımı yok.'}${bad.length ? `<br><b class="neg">${bad.length} dökümün sonucu uygunluk kriterinin altında:</b> ${bad.map((c) => esc(c.element)).join(', ')}.` : ''}`, links: [L('Beton & numune', 'concrete')], actions: [act('Beton dökümü ekle', 'concrete.new', {}, 'layers')] };
    },
    orders() {
      const rows = C.scope('orders').filter((o) => !['Teslim', 'İptal'].includes(o.status)); if (!C.scope('orders').length) return { html: 'Henüz talep/sipariş kaydı yok. Eksik malzemeler için talep açıp teslimatı takip edebilirsiniz.', actions: [act('Talep oluştur', 'order.new', {}, 'receipt')], links: [L('Satın alma', 'orders')] };
      const late = rows.filter((o) => o.needBy && o.needBy < U.today());
      return { html: `<b>${rows.length} açık talep/sipariş</b>${late.length ? ` — <b class="neg">${late.length} tanesi ihtiyaç tarihini geçti</b>` : ''}.${rows.length ? tbl(['Kalem', 'Durum', 'İhtiyaç'], rows.sort((a, b) => (a.needBy || 'z').localeCompare(b.needBy || 'z')).slice(0, 7).map((o) => [esc(o.item), o.status, o.needBy ? U.fmtDate(o.needBy) : '—'])) : ''}`, links: [L('Satın alma', 'orders')], actions: [act('Talep oluştur', 'order.new', {}, 'receipt')] };
    },
    todo() {
      const rows = openTodos(), late = rows.filter((t) => t.due && t.due < U.today()), tod = rows.filter((t) => t.due === U.today());
      if (!SS.D.todos.length) return { html: 'Henüz görev eklemediniz. Bana “yarın için görev ekle: iskele kontrolü” gibi yazarak da ekleyebilirsiniz.', actions: [act('Görev ekle', 'todo.new', {}, 'plus')], links: [L('Görevler', 'todos')] };
      return { html: `<b>${rows.length} açık görev</b>${late.length ? ` — <b class="neg">${late.length} gecikmiş</b>` : ''}${tod.length ? `, bugün ${tod.length} görev` : ''}.${rows.length ? tbl(['Görev', 'Tarih'], rows.slice(0, 8).map((t) => [esc(t.title), t.due ? `<span class="${t.due < U.today() ? 'neg' : ''}">${U.fmtDate(t.due)}</span>` : '—'])) : ''}`, links: [L('Görevler', 'todos')], actions: [act('Görev ekle', 'todo.new', {}, 'plus')] };
    },
    todoadd(raw) {
      const m = String(raw).match(/[:：]\s*(.+)$/), DROP = ['yarın', 'bugün', 'haftaya', 'bana', 'için', 'görev', 'görevi', 'hatırlatma', 'not', 'ekle', 'oluştur', 'yaz', 'al', 'hatırlat', 'günü', 'lütfen', 'pazartesi', 'salı', 'çarşamba', 'perşembe', 'cuma', 'cumartesi', 'pazar'];
      const DROPN = /^(yarin|bugun|haftaya|bana|icin|gorev|gorevi|hatirlatma|not|ekle|olustur|yaz|al|hatirlat|gunu|lutfen|pazartesi|sali|carsamba|persembe|cuma|cumartesi|pazar)(a|e|ya|ye|da|de|dan|den|ki|i|u)?$/;
      let t = m ? m[1].trim() : String(raw).split(/\s+/).filter((w) => !DROP.includes(w.toLocaleLowerCase('tr')) && !DROPN.test(N(w))).join(' ').trim();
      t = t.replace(/\s*hatırlat\s*$/i, '').trim();
      if (!t || t.length < 3) return { html: 'Hangi görevi ekleyeyim? Örn: <i>“yarın için görev ekle: B blok iskele kontrolü”</i>.' };
      const due = parseDate(N(raw)); t = t.charAt(0).toLocaleUpperCase('tr') + t.slice(1);
      return { html: `Şu görevi ekleyeyim mi?<br><b>${esc(t)}</b>${due ? `<br><span class="sub">Tarih: ${U.fmtDateLong(due)}</span>` : '<br><span class="sub">Tarih belirtilmedi.</span>'}`, actions: [{ label: 'Görevi ekle', action: 'ai.addTodo', data: { title: t, due: due || '' }, icon: 'check' }], links: [L('Görevler', 'todos')] };
    },
    cmd(n) {
      const map = [[/harcama|gider|odeme/, 'Harcama ekle', 'exp.new', 'receipt'], [/stok giris|malzeme giris|irsaliye/, 'Malzeme girişi', 'stock.in', 'box'], [/stok cikis|malzeme cikis/, 'Malzeme çıkışı', 'stock.out', 'arrowUp'], [/puantaj/, 'Puantaj al', 'wf.today', 'users'], [/defter/, 'Defter yaz', 'diary.new', 'book'], [/isg|kontrol/, 'İSG kontrolü', 'safety.check', 'shield'], [/kusur|eksik/, 'Eksik / kusur ekle', 'punch.new', 'flag'], [/makine/, 'Makine kaydı', 'mach.log', 'truck'], [/siparis|talep/, 'Talep oluştur', 'order.new', 'receipt'], [/numune|beton/, 'Beton dökümü ekle', 'concrete.new', 'layers'], [/avans/, 'Avans ver', 'adv.new', 'wallet'], [/gorev/, 'Görev ekle', 'todo.new', 'plus']];
      const m = map.filter(([re]) => re.test(n)); const use = m.length ? m : map.slice(0, 4);
      return { html: m.length ? 'Tamamdır, formu açabilirim:' : 'Hangisini yapmak istersiniz?', actions: use.map(([, l, a, i]) => act(l, a, {}, i)) };
    },
    summary() {
      const t = C.totals(), ps = C.projects().filter((p) => p.status === 'active'), al = C.alerts().filter((a) => a.level !== 'info'), ins = C.insights().filter((i) => i.level === 'bad' || i.level === 'warn').slice(0, 3), mk = U.monthKey(U.today());
      return { html: `<b>Genel durum özeti</b>${tbl(['Gösterge', 'Değer'], [['Aktif şantiye / ort. ilerleme', `${ps.length} · %${U.num(C.avgProgress(), 1)}`], ['Bu ay gider', M(U.sum(C.expenses({ from: U.monthStart(mk), to: U.today() }), (e) => e.amount))], ['Ödenecek borç', M(t.payable + t.hakBorc)], ['Tahsil edilecek', M(t.receivable)], ['Kritik stok', `${C.criticalMats().length} kalem`], ['Bugün sahada', `${C.presentToday().heads} kişi`], ['Açık uyarı', `${al.length}`]])}${ins.length ? '<b>Dikkat edilmesi gerekenler:</b><ul>' + ins.map((i) => `<li>${esc(i.title)}</li>`).join('') + '</ul>' : 'Kritik bir uyarı görünmüyor.'}`, links: [L('Ana panel', 'dashboard')], chips: ['Bugün ne yapmalıyım?', 'Bütçeyi aşar mıyız?'] };
    },
    calc(res) {
      const d = T.defs[res.id], r = T.run(res.id, res.vals);
      return { html: `<b>${esc(d.title)}</b> hesabı<br><span class="sub">Kullanılan değerler: ${res.used.join(' · ')}${res.assumed.length ? `<br>Varsayılan: ${res.assumed.join(' · ')}` : ''}</span><span class="big-n">${esc(r.main[1])}</span><span class="sub">${esc(r.main[0])}</span>${tbl(['Kalem', 'Değer'], r.rows.map(([a, b]) => [esc(a), esc(b)]))}`, actions: [{ label: 'Hesaplayıcıda aç', action: 'calc.open', data: { id: res.id, preset: JSON.stringify(res.vals) }, icon: 'ruler' }], links: [L('Tüm hesaplayıcılar', 'guide')] };
    },
    wx(n) {
      const X = SS.wx, t = X && X.target();
      if (!X || !t) return { html: 'Hava durumu için önce şantiyenizi ekleyip konumunu girmeniz gerekiyor.', actions: [act('İlk şantiyemi ekle', 'proj.new', {}, 'building')] };
      if (t.missing) return { html: `<b>${esc(t.p ? t.p.shortName || t.p.name : 'Şantiye')}</b> için konum girilmemiş; hava durumunu alabilmem için bir yer adı (ör. Serdivan, Sakarya) gerekiyor.`, actions: [act('Konum ekle', 'wx.city', {}, 'pin')] };
      const c = X.cache(t.key);
      if (!c) { if (SS.cfg.wxOn) X.auto(); return { html: SS.cfg.wxOn ? 'Hava durumunu şimdi alıyorum; birkaç saniye sonra aynı soruyu tekrar sorun.' : `Hava durumu henüz etkin değil. Etkinleştirirseniz yalnızca şantiyenin yer adı (<b>${esc(t.q)}</b>) açık hava servisine (Open-Meteo) gönderilir.`, actions: [act(SS.cfg.wxOn ? 'Yeniden dene' : 'Hava durumunu getir', 'wx.enable', {}, 'sun')] }; }
      if (SS.cfg.wxOn) X.auto();
      const days = X.days(c); if (!days.length) return { html: 'Kayıtlı hava verisi eskimiş; internet bağlantısı olduğunda yenileyin.', actions: [act('Yenile', 'wx.refresh', {}, 'refresh')] };
      const where = esc(c.geo.name), age = `<span class="sub">Son güncelleme ${new Date(c.at).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })} · ${where}</span>`;
      if (/hafta|onumuzdeki|7 gun|gelecek gun|haftalik/.test(n)) {
        const risky = days.filter((d) => X.suit(d).some((x) => x.level === 'bad'));
        return { html: `<b>7 günlük saha tahmini</b>${tbl(['Gün', 'Hava', 'Min / Maks', 'Yağış'], days.map((d, i) => { const ds = X.desc(d.code); return [i === 0 ? 'Bugün' : i === 1 ? 'Yarın' : U.fmtDateShort(d.date), ds[0], `${Math.round(d.tmin)}° / ${Math.round(d.tmax)}°`, d.rain >= 0.5 ? `${U.num(d.rain, 1)} mm` : '—']; }))}${risky.length ? `<span class="wrn">Riskli günler:</span> ${risky.map((d) => `${U.fmtDateShort(d.date)} (${X.suit(d).filter((x) => x.level === 'bad').map((x) => x.t.toLowerCase()).join(', ')} uygun değil)`).join('; ')}.` : 'Önümüzdeki günlerde engelleyici bir hava riski görünmüyor.'}<br>${age}`, links: [L('Ana panel', 'dashboard')], chips: ['Yarın beton dökülür mü?', 'Yarın hava nasıl?'] };
      }
      const idx = /obur gun|ertesi/.test(n) ? 2 : /yarin/.test(n) ? 1 : 0, d = days[Math.min(idx, days.length - 1)], ds = X.desc(d.code), suit = X.suit(d), lab = d.date === U.today() ? 'Bugün' : d.date === U.addDays(U.today(), 1) ? 'Yarın' : U.fmtDateLong(d.date);
      const FOC = [[/beton/, 'beton'], [/vinc|kaldirma/, 'vinc'], [/iskele|yuksek/, 'yuksek'], [/siva|boya|cephe/, 'cephe'], [/hafriyat|kazi/, 'hafriyat']], foc = (FOC.find(([re]) => re.test(n)) || [])[1];
      const badge = (x) => `<span class="badge ${({ ok: 'ok', warn: 'warn', bad: 'bad' })[x.level]}">${X.levelLabel(x.level)}</span>`;
      const head = `<b>${lab}</b> · ${esc(ds[0])}: <b>${Math.round(d.tmin)}° / ${Math.round(d.tmax)}°C</b>, rüzgâr ${Math.round(d.wind)} km/s${d.gust ? ` (hamle ${Math.round(d.gust)})` : ''}, yağış ${d.rain >= 0.1 ? U.num(d.rain, 1) + ' mm' : 'yok'}${d.pop ? ` (ihtimal %${Math.round(d.pop)})` : ''}.`;
      const one = foc && suit.find((x) => x.k === foc);
      return { html: `${head}<br>${one ? `<b>${esc(one.t)}:</b> ${badge(one)} ${esc(one.why)}.<br><br><span class="sub">Diğer işler:</span>` : '<br><b>İş uygunluğu:</b>'}${ul(suit.filter((x) => x !== one).map((x) => `${esc(x.t)}: ${badge(x)} <span class="sub">${esc(x.why)}</span>`))}<span class="sub">Genel kılavuzdur; üretici talimatı, şartname ve İSG uzmanı esastır.</span><br>${age}`, links: [L('Ana panel', 'dashboard')], chips: ['Bu hafta hava nasıl?', idx === 0 ? 'Yarın hava nasıl?' : 'Bugün hava nasıl?'] };
    },
    rebarRev(n) {
      const w = n.match(/(\d+(?:[.,]\d+)*)\s*(ton|kg)\b/), dm = n.match(/\b(8|10|12|14|16|18|20|22|25|28|32)\s*(?:mm|lik|luk|li|lu)?\s*(?:nervurlu\s*)?(?:demir|donati|cubuk)|(?:demir|donati)\w*\s*(\d{1,2})\s*mm|cap\s*(\d{1,2})/), d = dm ? +(dm[1] || dm[2] || dm[3]) : 0;
      if (!w || !T.REBAR.includes(d)) return null;
      const kg = num(w[1]) * (w[2] === 'ton' ? 1000 : 1), m = kg / T.kgm(d);
      return { html: `<b>Ø${d}</b> nervürlü donatıdan <b>${U.num(kg)} kg</b> yaklaşık:<span class="big-n">${U.num(m)} metre</span>${tbl(['Kalem', 'Değer'], [['Birim ağırlık', `${U.num(T.kgm(d), 3)} kg/m`], ['12 m\'lik çubuk', `≈ ${Math.ceil(m / 12)} adet`], ['Çubuk başına ağırlık', `${U.num(T.kgm(d) * 12, 1)} kg`]])}`, links: [L('Donatı tabloları', 'guide')] };
    },
    kb(list) {
      const e = list[0]; return { html: `<b>${esc(e.t)}</b><br>${e.a}${list.length > 1 ? `<br><br><span class="sub">İlgili diğer başlıklar:</span>${ul(list.slice(1, 4).map((x) => esc(x.t)))}` : ''}`, links: [L('Tüm bilgi bankası', 'guide')], chips: list.slice(1, 3).map((x) => x.t) };
    },
    entity(n) {
      const f = findFirm(n), w = findWorker(n), ms = findMats(n); if (f) return A.firm(n, null, f); if (w) return A.worker(n, parseRange(n), w); if (ms.length) return A.stock(n); return null;
    },
    unknown(q, n) {
      const words = n.split(' ').filter((w) => w.length > 2);
      const sug = TOPICS.flatMap((t) => t.q).map((s) => ({ s, k: words.filter((w) => N(s).includes(w.slice(0, Math.max(3, w.length - 2)))).length })).filter((x) => x.k > 0).sort((a, b) => b.k - a.k).slice(0, 4).map((x) => x.s);
      const pick = sug.length ? sug : ['Bugün ne yapmalıyım?', 'Genel durum özeti ver', 'Kime ne kadar borcumuz var?', 'Kritik stoklar hangileri?'];
      return { html: `Bunu tam anlayamadım. ${sug.length ? 'Şunu mu demek istediniz?' : 'Şunlardan birini deneyebilirsiniz:'}${ul(pick.map((s) => esc(s)))}Dilerseniz “Neler sorabilirim?” düğmesine de bakabilirsiniz.`, chips: pick };
    },
  };

  /* ================= Anlama katmanı: yazım hatası, sayı kelimeleri, soru tespiti ================= */
  const VOCAB_BASE = ('harcama harcamalar gider masraf odeme odedim odedik borc borcumuz borclar alacak alacaklar tahsilat taksit taksitler stok stoklar kritik malzeme malzemeler '
    + 'cimento demir beton puantaj personel isci iscilik yevmiye maas bordro avans hakedis sozlesme siparis siparisler talep teslimat gorev gorevler hatirlatma ilerleme '
    + 'butce nakit makine makineler bakim yakit defter hava yagmur ruzgar sicaklik bugun yarin hafta gecen ozet durum durumu rapor haftalik gunluk aylik santiye santiyeler '
    + 'karsilastir numune kirim slump kalip iskele korkuluk guvenlik kaza kusur eksik firma firmalar tedarikci taseron musteri daire satis ekle kaydet olustur goster hesapla '
    + 'metre torba adet kadar nedir nasil neden toplam kalan fiyat fiyati devamsiz devamsizlik izinli geldi gelmedi tugla briket gazbeton siva boya seramik hafriyat kazi '
    + 'kamyon sefer tevkifat egim doseme kolon kiris radye temel perde donati cubuk jenerator ekskavator pompa baret yalitim mantolama elektrik tesisat brifing oneri '
    + 'tahmin yapmaliyim mukerrer kayit kayitlar sahada calisan calisanlar kisi personeller yapilacak bekleyen geciken gecikmis vadesi tamamlandi bitti teslim irsaliye').split(' ');
  /* ---------- yazım hatası motoru ----------
     Ağırlıklı Damerau-Levenshtein: klavyede komşu tuş (Türkçe Q), düşen ünlü ("hrcama"), çift basılan harf ("borrç"),
     yer değiştiren harf ("brocumuz") daha ucuz sayılır. Ünsüz iskeleti ("stk", "pntj", "hrcm"), SMS kısaltmaları ("slm", "tşk"),
     birleşik / ayrık yazım ("har cama", "bugünne"), İngilizce klavye ("shantiye", "chimento") ve uzatmalar ("borççç") da çözülür. */
  const VOW = new Set(['a', 'e', 'i', 'o', 'u']);
  const KEYADJ = (() => {
    const rows = ['qwertyuiopgu', 'asdfghjklsi', 'zxcvbnmoc'], m = {}, add = (a, b) => { if (!a || !b || a === b) return; (m[a] = m[a] || new Set()).add(b); (m[b] = m[b] || new Set()).add(a); };
    rows.forEach((r, ri) => [...r].forEach((c, i) => { add(c, r[i + 1]); const dn = rows[ri + 1]; if (dn) { add(c, dn[i]); add(c, dn[i - 1]); } }));
    return m;
  })();
  const subCost = (a, b) => (a === b ? 0 : KEYADJ[a] && KEYADJ[a].has(b) ? 0.6 : VOW.has(a) && VOW.has(b) ? 0.75 : 1);
  /* a: yazılan, b: sözlük kelimesi */
  function wdist(a, b, cap = 9) {
    const m = a.length, k = b.length; let prev = [0], cur, prev2 = null;
    for (let j = 1; j <= k; j++) prev[j] = prev[j - 1] + (VOW.has(b[j - 1]) ? 0.6 : 1);
    for (let i = 1; i <= m; i++) {
      cur = [prev[0] + (a[i - 1] === a[i - 2] ? 0.35 : VOW.has(a[i - 1]) ? 0.8 : 1)]; let rowMin = cur[0];
      for (let j = 1; j <= k; j++) {
        let v = Math.min(prev[j] + (a[i - 1] === a[i - 2] || a[i - 1] === b[j - 1] ? 0.35 : VOW.has(a[i - 1]) ? 0.8 : 1), cur[j - 1] + (b[j - 1] === b[j - 2] ? 0.35 : VOW.has(b[j - 1]) ? 0.6 : 1), prev[j - 1] + subCost(a[i - 1], b[j - 1]));
        if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, prev2[j - 2] + 0.55);
        cur[j] = v; if (v < rowMin) rowMin = v;
      }
      if (rowMin > cap) return 99;   // erken çık: bu kelime zaten çok uzak
      prev2 = prev; prev = cur;
    }
    return prev[k] + (a[0] !== b[0] ? 0.3 : 0);
  }
  const skel = (w) => w.replace(/[aeiou]/g, '');
  const ABBR = { slm: 'selam', mrb: 'merhaba', mrhb: 'merhaba', mrhba: 'merhaba', tsk: 'tesekkur', tskler: 'tesekkurler', tsklr: 'tesekkurler', tmm: 'tamam', tm: 'tamam', nbr: 'naber', bgn: 'bugun', bgun: 'bugun', yrn: 'yarin', dn: 'dun', snr: 'sonra', grv: 'gorev', mlz: 'malzeme', mlzm: 'malzeme', prsnl: 'personel', hrc: 'harcama', ytk: 'yetkili', bi: 'bir', nsl: 'nasil', nasi: 'nasil', kdr: 'kadar', knk: '', abi: '', hocam: '', sef: '', lan: '' };
  const SMALL = new Set(['ne', 'kac', 'mi', 'mu', 'var', 'yok', 've', 'ile', 'bu', 'su', 'o', 'da', 'de', 'icin', 'kadar', 'nasil', 'ver', 'ekle', 'gir', 'al', 'bir', 'en', 'cok', 'son', 'gun', 'ay', 'yil', 'kim', 'hangi', 'cm', 'mm', 'kg', 'ton', 'lt', 'tl', 'adet', 'torba', 'km', 'sa', 'dk', 'kat']);
  const JSW = new Set(['test', 'return', 'length', 'split', 'true', 'false', 'null', 'const', 'function', 'filter', 'some', 'includes', 'match', 'sort', 'join', 'slice', 'push', 'find', 'reduce', 'replace', 'math', 'number', 'string', 'undefined', 'this', 'else']);
  let vocabC = null, vocabSig = '';
  /* sözlük: kelime → öncelik (3: niyet anahtar kelimeleri, 2: kayıtlardaki adlar, 1: bilgi bankası) */
  const vocab = () => {
    const D0 = SS.D, sig = [D0.firms.length, D0.workers.length, D0.materials.length, D0.projects.length].join('|'); if (vocabC && sig === vocabSig) return vocabC;
    const m = new Map(), put = (w, p) => { if (w.length >= 3 && !/\d/.test(w) && !JSW.has(w) && (m.get(w) || 0) < p) m.set(w, p); };
    VOCAB_BASE.forEach((w) => put(w, 3));
    INTENTS.forEach((it) => (String(it.s).match(/[a-z]{4,}/g) || []).forEach((w) => put(w, 3)));   // niyet kurallarındaki kelimeler kendiliğinden sözlüğe girer
    TOPICS.forEach((t) => t.q.forEach((q) => N(q).split(' ').forEach((w) => put(w, 3))));
    [...D0.firms.map((f) => f.name), ...D0.workers.map((w) => w.name), ...D0.materials.map((x) => x.name), ...D0.projects.map((p) => `${p.shortName || ''} ${p.location || ''}`)]
      .forEach((x) => N(x).split(/[ ()/,.-]+/).forEach((w) => put(w, 2)));
    T.kb.forEach((e) => N(e.t + ' ' + e.kw).split(/[ /()?.,-]+/).forEach((w) => put(w, 1)));
    vocabC = m; vocabSig = sig; return vocabC;
  };
  const SUF = /^(?:lar|ler|lari|leri|in|un|nin|nun|im|um|imiz|umuz|miz|muz|iniz|unuz|i|u|a|e|ya|ye|yi|yu|da|de|ta|te|dan|den|tan|ten|ndan|nden|na|ne|nda|nde|si|su|sini|sunu|ki|li|lu|lik|luk|siz|suz|ci|cu|dir|tir|dur|tur|mi|mu|dik|duk|tik|tuk|di|du|ti|tu|yor|iyor|uyor|acak|ecek|mis|mus|ip|up|ce|ca){1,3}$/;
  /* Doğru yazılmış gündelik kelimeler: benzediği personel/firma adına çevrilmez ("azalan" → "Arslan" sanılıyordu) */
  let plainC = null;
  const plain = () => plainC || (plainC = new Set(`${(window.SSNlu || {}).COMMON || ''} azalan azaldı azalıyor artan arttı kalan biten bitti bitiyor eksilen tükenen geciken gecikti yaklaşan bekleyen yapılan alınan verilen satılan çalışan gelen giden konutlar konutları daireler evler kaça kaçtan mal`.split(/\s+/).map(N).filter((w) => w.length >= 4)));
  const known = (t, V) => V.has(t) || SMALL.has(t) || plain().has(t) || [...V.keys()].some((w) => w.length >= 4 && t.length > w.length && t.startsWith(w) && SUF.test(t.slice(w.length)));   // ekli doğru kelime ("borcumuz", "stoklar")
  /* tek kelime için en iyi aday: { w, cost } */
  function bestFor(t, V) {
    if (ABBR[t] != null) return { w: ABBR[t], cost: 0.3 };
    let best = null; const consider = (w, cost, p) => { const sc = cost - 0.12 * p; if (!best || sc < best.sc) best = { w, cost, sc }; };
    const hasV = /[aeiou]/.test(t);
    V.forEach((p, w) => {
      if (!hasV && t.length >= 2) { const s = skel(w); if (s === t || (t.length >= 3 && s.startsWith(t) && s.length - t.length <= 2)) consider(w, 0.8 + 0.15 * (s.length - t.length), p); return; }
      if (w.length < 4 || Math.abs(w.length - t.length) > 3) { if (w.length >= 5 && t.length > w.length + 1) { const d = wdist(t.slice(0, w.length), w, 1.2); if (d <= 1.1) consider(w + t.slice(w.length), d + 0.2, p); } return; }
      const lim = w.length <= 4 ? 1 : w.length <= 6 ? 1.6 : w.length <= 9 ? 2.3 : 3, d = wdist(t, w, lim + 0.5); if (d <= lim) consider(w, d, p);
      if (w.length >= 5 && t.length > w.length + 1) { const d2 = wdist(t.slice(0, w.length), w, 1.2); if (d2 <= 1.1) consider(w + t.slice(w.length), d2 + 0.2, p); }   // ekli + hatalı ("harcmalar")
    });
    return best;
  }
  function fixTypos(n) {
    const V = vocab(), changes = [], entW = new Set(); let entityHit = false;
    [...SS.D.firms, ...SS.D.workers, ...SS.D.materials].forEach((x) => N(x.name).split(/[ ()/,.-]+/).forEach((w) => w.length >= 3 && entW.add(w)));
    let toks = n.split(' ').filter(Boolean).map((t) => {
      let u = t.replace(/(.)\1{2,}/g, '$1');                                            // "borççç" → "borç"
      if (!known(u, V)) { const ph = u.replace(/sh/g, 's').replace(/ch/g, 'c').replace(/w/g, 'v').replace(/q/g, 'k').replace(/x/g, 'ks'); if (known(ph, V)) u = ph; }   // İngilizce klavye
      if (u !== t) changes.push([t, u]); return u;
    });
    /* ayrık yazılmış kelimeyi birleştir: "har cama" → "harcama" */
    for (let i = 0; i < toks.length - 1; i++) {
      const a = toks[i], b = toks[i + 1], j = a + b; if (/\d/.test(j) || known(a, V) || known(b, V) || ABBR[a] != null || ABBR[b] != null) continue;
      if (V.has(j) || (j.length >= 6 && (bestFor(j, V) || {}).cost <= 0.6)) { const w = V.has(j) ? j : bestFor(j, V).w; changes.push([a + ' ' + b, w]); toks.splice(i, 2, w); }
    }
    /* bitişik yazılmış iki kelimeyi ayır: "bugünne" → "bugün ne", "stokdurumu" → "stok durumu" */
    toks = toks.flatMap((t) => {
      if (t.length < 5 || /\d/.test(t) || known(t, V)) return [t];
      for (let i = 2; i <= t.length - 2; i++) { const l = t.slice(0, i), r = t.slice(i); if ((V.has(l) || SMALL.has(l)) && (V.has(r) || SMALL.has(r) || known(r, V))) { changes.push([t, l + ' ' + r]); return [l, r]; } }
      return [t];
    });
    /* kalan bilinmeyen kelimeler: en yakın aday */
    toks = toks.map((t) => {
      if (/\d/.test(t) || (t.length < 3 && ABBR[t] == null) || known(t, V)) return t;   // "cm", "mm" gibi birimler düzeltilmez
      if (t.length < 4 && ABBR[t] == null && /[aeiou]/.test(t)) return t;               // kısa ve ünlülü: büyük ihtimalle doğru ("ben", "dur")
      const b = bestFor(t, V); if (!b) return t; if (b.w === '') return '';   // "knk", "abi" gibi hitaplar atlanır
      changes.push([t, b.w]); if (entW.has(b.w)) entityHit = true; return b.w;
    });
    return { n: toks.filter(Boolean).join(' ').replace(/\s+/g, ' ').trim(), changes: changes.filter(([a, b]) => b && a !== b), entityHit };
  }
  /* "elli torba", "on iki ton", "kırk beş bin tl" → rakam (yalnızca ardından birim geliyorsa; "ön cephe" gibi kelimeler bozulmaz) */
  const NW = { sifir: 0, bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yirmi: 20, otuz: 30, kirk: 40, elli: 50, altmis: 60, yetmis: 70, seksen: 80, doksan: 90 };
  const NWRE = new RegExp('(?<!\\d )\\b((?:(?:' + Object.keys(NW).join('|') + '|yuz|bin|milyon) )+)(?=(?:torba|ton|kg|adet|m3|m2|metre|tl|lira|kisi|gun|sefer|kamyon|palet|lt|litre|kova|paket|bidon)\\b)', 'g');
  const wordNums = (n) => n.replace(NWRE, (all, seq) => { let tot = 0, cur = 0; seq.trim().split(' ').forEach((w) => { if (w in NW) cur += NW[w]; else if (w === 'yuz') cur = (cur || 1) * 100; else if (w === 'bin') { tot += (cur || 1) * 1000; cur = 0; } else if (w === 'milyon') { tot += (cur || 1) * 1e6; cur = 0; } }); return tot + cur + ' '; });
  const isAsk = (n, o) => /\?/.test(o || '') || /\b(ne kadar|kac|kacta|kim|kimler|kime|hangi|hangisi|nedir|neler|nasil|neden|mi|mu|misin|miyiz|midir|mudur|musun|muyuz)\b/.test(n);
  const moneyAmt = (n) => {
    const m = n.match(/(\d+(?:[.,]\d+)*)\s*(bin|milyon|mn)?\s*(?:tl|lira|try)\b/) || n.match(/(\d+(?:[.,]\d+)*)\s*(bin|milyon)\b/);
    if (!m) return null; let v = num(m[1]); if (m[2] === 'bin') v *= 1e3; if (m[2] === 'milyon' || m[2] === 'mn') v *= 1e6;
    return isFinite(v) && v > 0 ? { v, s: m[0] } : null;
  };
  const uniqBy = (arr, k) => { const seen = new Set(); return arr.filter((x) => { const v = x[k]; if (seen.has(v)) return false; seen.add(v); return true; }); };
  const defPid = (proj) => (proj ? proj.id : C.active() !== 'all' ? C.active() : (SS.D.projects.find((p) => p.status === 'active') || SS.D.projects[0] || {}).id);
  const matCat = (m) => ({ Demir: 'Demir / Beton', Beton: 'Demir / Beton', 'Kaba Malzeme': 'Kaba Malzeme', 'Kalıp / İskele': 'Kaba Malzeme' })[m.category] || 'İnce Malzeme';

  /* ---------- doğal dille kayıt: harcama ---------- */
  const PAYV = /\b(odedim|odedik|odendi|odeme (yaptim|yaptik|yapildi|ettim|ettik)|harcadim|harcadik|verdim|verdik|aldim|aldik|satin al(dim|dik|indi)|fatura (geldi|kesildi|kestiler|kesti)|borclandik|vadeli (aldik|aldim)|(harcama|gider|masraf) (ekle|gir|yaz|kaydet|olarak|kaydi))\b/;
  const VADE = /\b(vadeli|veresiye|borca|borclan\w*|vade\w*|odenecek|cekle|senetle)\b/;
  /* firma adındaki kelimeler kategoriyi şaşırtmasın ("Akın Beton"dan tuğla alımı Demir/Beton sanılıyordu) */
  const inferCat = (n0, f) => { const fw = f ? N(f.name).split(/[ .,()/-]+/).filter((w) => w.length >= 3) : [], n = n0.split(' ').filter((t) => !fw.some((w) => t.startsWith(w))).join(' '); return findCat(n) || (/(hazir beton|beton|demir|donati|celik|hasir)/.test(n) ? 'Demir / Beton' : /(nakliye|nakliyat|kamyon|hafriyat|tasima)/.test(n) ? 'Nakliye'
    : /(yevmiye|iscilik|usta|taseron)/.test(n) ? 'İşçilik' : /(ruhsat|belediye|vergi|sgk|noter|harc\b)/.test(n) ? 'Resmi Harçlar'
      : /(boya|seramik|alci|parke|kapi|pencere|dograma|vitrifiye|sihhi|fayans)/.test(n) ? 'İnce Malzeme' : /(tugla|kum|cimento|micir|kalip|kereste|briket|gazbeton|kirec)/.test(n) ? 'Kaba Malzeme' : null)
    || (f && (SS.D.expenses.filter((e) => e.firmId === f.id).sort((a, b) => b.date.localeCompare(a.date))[0] || {}).category) || 'Genel Giderler'; };
  const DESC_DROP = new Set(['odedim', 'odedik', 'odendi', 'odeme', 'odemesi', 'yaptim', 'yaptik', 'yapildi', 'ettim', 'ettik', 'harcadim', 'harcadik', 'verdim', 'verdik', 'aldim', 'aldik', 'satin', 'fatura', 'faturasi', 'geldi', 'kesildi', 'kesti', 'kestiler', 'borclandik', 'vadeli', 'veresiye', 'harcama', 'harcamasi', 'gider', 'masraf', 'ekle', 'gir', 'yaz', 'kaydet', 'olarak', 'kaydi', 'bugun', 'dun', 'icin', 'gun', 'vade', 'vadeyle', 'ile', 'nakit', 'kartla', 'havale', 'eft', 'tl', 'lira', 'bin', 'milyon', 'try', 've', 'bir', 'da', 'de', 'olan', 'tutarinda', 'lutfen', 'santiye', 'santiyesi', 'santiyesine']);
  const cleanDesc = (orig, f, proj) => {
    const fw = [f && f.name, proj && proj.shortName, proj && proj.location].filter(Boolean).flatMap((x) => N(x).split(/[ .,()/-]+/)).filter((w) => w.length >= 3);
    const toks = String(orig).replace(/[₺:;!?]/g, ' ').split(/\s+/).filter(Boolean).filter((w) => { const k = N(w).replace(/[^a-z0-9]/g, ''); return k && !/^\d/.test(k) && !DESC_DROP.has(k) && !fw.some((x) => k.startsWith(x)); })
      .map((w) => (w.length > 5 ? w.replace(/([aeıioöuü])y[ae]$/i, '$1') : w));
    const s = toks.join(' ').replace(/^[\s,.-]+|[\s,.-]+$/g, '');
    return s.length >= 3 ? s.charAt(0).toLocaleUpperCase('tr') + s.slice(1) : '';
  };

  /* ---------- doğal dille kayıt: stok ---------- */
  const QTY_RE = /(\d+(?:[.,]\d+)*)\s*(torba|ton|kg|adet|m3|m2|metre|mt|palet|lt|litre|kova|paket|rulo|bidon|cuval)\b/;
  const unitKey = (u) => { const k = N(String(u || '').replace(/³/g, '3').replace(/²/g, '2')); return ({ mt: 'm', metre: 'm', litre: 'lt', cuval: 'torba' })[k] || k; };
  const IN_RE = /\b(geldi|geldiler|gelen|teslim (aldik|alindi|edildi|ettiler)|indirildi|indirdik|bosaltildi|girdi|giris (yap|yapildi|yaptik)|stoga (ekle|gir|al)|depoya (geldi|girdi|alindi)|aldik|alindi|satin aldik)\b/;
  const OUT_RE = /\b(kullandik|kullanildi|harcandi|cikti|cikis (yap|yapildi|yaptik)|cikildi|gonderildi|gonderdik|tuketildi|tukettik|sarf (edildi|ettik)|verildi|dokuldu|doktuk|serildi|orduk|orulecek)\b/;
  const AREA_RE = [[/temel|radye/, 'Temel'], [/kolon|perde/, 'Kolon-Perde'], [/doseme|plak/, 'Döşeme'], [/duvar|orgu|tugla/, 'Duvar'], [/siva/, 'Sıva'], [/\bsap\b/, 'Şap'], [/tesisat/, 'Tesisat'], [/elektrik/, 'Elektrik'], [/cephe|mantolama/, 'Cephe']];
  function stockParse(n) {
    const m = n.match(QTY_RE); if (!m) return null;
    const dir = OUT_RE.test(n) ? 'cikis' : IN_RE.test(n) ? 'giris' : null; if (!dir) return null;
    const ms = findMats(n), uk = unitKey(m[2]); if (!ms.length) return { dir, qty: num(m[1]), unit: m[2], mat: null };
    const mat = ms.find((x) => unitKey(x.unit) === uk) || ms.find((x) => (uk === 'ton' && unitKey(x.unit) === 'kg') || (uk === 'kg' && unitKey(x.unit) === 'ton')) || ms[0];
    let qty = num(m[1]), conv = ''; const mu = unitKey(mat.unit);
    if (uk === 'ton' && mu === 'kg') { qty *= 1000; conv = `${U.num(num(m[1]), 2)} ton = ${U.num(qty)} kg`; } else if (uk === 'kg' && mu === 'ton') { qty /= 1000; conv = `${U.num(num(m[1]))} kg = ${U.num(qty, 3)} ton`; }
    return { dir, qty: U.round2(qty * 1000) / 1000, unit: m[2], mat, conv, mismatch: uk !== mu && !conv, many: ms.length > 1 };
  }

  /* ---------- doğal dille kayıt: puantaj ---------- */
  const ATT_RE = [[/\b(gelmedi|gelmediler|gelmemis|devamsiz|yoktu)\b/, 'D'], [/\b(izinli|izin (aldi|kullandi|verdim|verildi)|izinde|raporlu|rapor aldi|hasta)\b/, 'I'], [/\byarim gun\b|\byarim\b/, 'Y'], [/\b(fazla mesai|mesaiye kaldi|mesai yapti|mesai yaptilar|gece calisti)\b/, 'FM'], [/\b(geldi|geldiler|burada|tam gun|calisti|calistilar|sahada|isbasi yapti)\b/, 'T']];
  const EVERY = /\b(herkes|hepsi|tum ekip|tum personel|butun ekip|butun personel|tum isciler|ekip tam|diger(leri|ler)|kalan(lar)?)\b/;
  function attParse(n, orig) {
    if (/\b(yarin|haftaya|gelecek hafta|gelmeyecek)\b/.test(n) && (/\b(gelmeyecek|gelmez|izinli|izin|gelecek|calisacak)\b/.test(n)) && (findWorkers(n).length || EVERY.test(n))) return { future: true };
    const clauses = String(orig || n).split(/[,;]|\s(?:ama|fakat|ancak)\s/i).map((x) => wordNums(N(x))).filter(Boolean), map = {}; let any = false;
    const all = C.workers();
    clauses.filter((c) => EVERY.test(c)).concat(clauses.filter((c) => !EVERY.test(c))).forEach((c) => {
      const code = (ATT_RE.find(([re]) => re.test(c)) || [])[1]; if (!code) return;
      if (EVERY.test(c)) { const ex = /haric|disinda/.test(c) ? findWorkers(c.split(/haric|disinda/)[0]) : []; all.filter((w) => !ex.includes(w)).forEach((w) => { map[w.id] = code; }); any = true; ex.forEach((w) => { if (map[w.id] === code) delete map[w.id]; }); }
      else { const ws = findWorkers(c); ws.forEach((w) => { map[w.id] = code; }); if (ws.length) any = true; }
    });
    return any && Object.keys(map).length ? { map, date: parseDay(n) } : null;
  }

  Object.assign(A, {
    nlexp(n, orig) {
      const am = moneyAmt(n); if (!am) return null;
      const f = findFirm(n), proj = findProj(n), date = parseDay(n), vade = VADE.test(n) && !/\b(odedim|odedik|odendi|pesin)\b/.test(n), dm = n.match(/(\d+)\s*gun(luk)? (vade|vadeli|sonra)/);
      const rec = { projectId: defPid(proj), date, category: inferCat(n, f), amount: U.round2(am.v), firmId: f ? f.id : '', status: vade ? 'Vadeli' : 'Ödendi', dueDate: vade ? U.addDays(date, dm ? +dm[1] : 30) : '' };
      rec.desc = cleanDesc(orig, f, proj) || `${f ? f.name + ' ' : ''}${vade ? 'alımı' : 'ödemesi'}`;
      const open = f ? SS.D.expenses.filter((e) => e.firmId === f.id && e.status !== 'Ödendi') : [], match = !vade && open.find((e) => Math.abs(e.amount - am.v) < 1);
      const rows = [['Tutar', `<b>${U.money2(rec.amount)}</b>`], ['Firma', f ? esc(f.name) : '<span class="sub">belirtilmedi</span>'], ['Kategori', esc(rec.category)], ['Açıklama', esc(rec.desc)], ['Tarih', U.fmtDate(rec.date)], ['Durum', vade ? `Vadeli · vade ${U.fmtDate(rec.dueDate)}` : 'Ödendi'], ['Şantiye', esc(ui.projectName(rec.projectId))]];
      return {
        html: `${match ? `<b>${esc(f.name)}</b> firmasının tam bu tutarda açık borcu var: <b>${esc(match.desc)}</b> (${U.fmtDate(match.date)}). Bu ödeme o borç için mi?` : 'Şu harcamayı kaydedeyim mi?'}${tbl(['Alan', 'Değer'], rows)}${open.length && !match && !vade ? `<span class="sub">${esc(f.name)} firmasının ${open.length} açık (vadeli) kaydı var, toplam ${M(U.sum(open, (e) => e.amount))}. Bu ödeme onlardan biri içinse Harcamalar sayfasında ilgili kaydı “Ödendi” işaretleyin.</span>` : ''}${!f ? '<span class="sub">Firma adını cümlede geçirirseniz (ör. “Akın Beton’a…”) cari hesabına da işlerim.</span>' : ''}`,
        actions: [...(match ? [act('Mevcut borcu ödendi işaretle', 'ai.payExp', { id: match.id }, 'check')] : []), act(match ? 'Yeni harcama olarak kaydet' : 'Kaydet', 'ai.saveExp', { json: JSON.stringify(rec) }, match ? 'plus' : 'check'), act('Formda düzenle', 'exp.new', { preset: JSON.stringify(rec) }, 'edit')],
        links: [L('Harcamalar', 'expenses')],
      };
    },
    nlstock(n, orig) {
      const sp = stockParse(n); if (!sp) return null;
      if (!sp.mat) return { html: `Bu cümlede tanımlı bir malzeme bulamadım (${U.num(sp.qty, 2)} ${esc(sp.unit)}). Önce malzemeyi stok kartı olarak tanımlayın; sonra aynı cümleyi tekrar yazabilirsiniz.`, actions: [act('Malzeme tanımla', 'mat.new', {}, 'box')], links: [L('Stok', 'stock')] };
      const m = sp.mat, giris = sp.dir === 'giris', cur = C.stock(m), after = giris ? cur + sp.qty : cur - sp.qty, am = giris ? moneyAmt(n) : null, f = giris ? findFirm(n) : null, date = parseDay(n);
      const area = giris ? '' : (AREA_RE.find(([re]) => re.test(n)) || [])[1] || 'Genel', price = am ? am.v / sp.qty : m.price || 0, wb = (n.match(/irsaliye\s*(?:no\s*)?([a-z]*-?\d[\w-]*)/) || [])[1];
      const rec = { materialId: m.id, type: sp.dir, qty: sp.qty, date, price: U.round2(price), firmId: f ? f.id : '', area, note: giris ? '' : String(orig).slice(0, 80), waybill: wb ? wb.toLocaleUpperCase('tr') : '', amount: am ? U.round2(am.v) : 0, expStatus: /\b(odedim|odedik|pesin|nakit)\b/.test(n) ? 'Ödendi' : 'Vadeli' };
      const lack = !giris && sp.qty > cur + 1e-9, qs = U.num(sp.qty, sp.qty % 1 ? 2 : 0);
      const rows = [['Malzeme', esc(m.name)], ['Hareket', giris ? 'Giriş (irsaliye)' : 'Çıkış (kullanım)'], ['Miktar', `<b>${qs} ${esc(m.unit)}</b>${sp.conv ? ` <span class="sub">(${sp.conv})</span>` : ''}`], ['Tarih', U.fmtDate(date)], ...(area ? [['Kullanım alanı', area]] : []), ...(f ? [['Tedarikçi', esc(f.name)]] : []), ...(rec.waybill ? [['İrsaliye no', esc(rec.waybill)]] : []), ...(am ? [['Tutar', `${M(am.v)} · birim ${U.money2(price)}/${esc(m.unit)}`], ['Harcamaya işlenecek', rec.expStatus]] : []), ['Stok', `${U.num(cur, 1)} → <b class="${!giris && m.critical > 0 && after <= m.critical ? 'neg' : ''}">${U.num(after, 1)}</b> ${esc(m.unit)}`]];
      const warn = `${lack ? `<b class="neg">Stok yetersiz: mevcut ${U.num(cur, 1)} ${esc(m.unit)}.</b> Eksik bir giriş olabilir; önce girişleri kontrol edin.<br>` : ''}${sp.mismatch ? `<span class="wrn">Dikkat: “${esc(sp.unit)}” yazdınız, malzemenin birimi “${esc(m.unit)}”. Miktarı formda kontrol edin.</span><br>` : ''}${sp.many ? `<span class="sub">Birden fazla malzeme eşleşti; “${esc(m.name)}” seçildi. Değilse formdan değiştirin.</span><br>` : ''}${!giris && m.critical > 0 && after <= m.critical && !lack ? `<span class="wrn">Bu çıkıştan sonra stok kritik seviyenin (${U.num(m.critical)} ${esc(m.unit)}) altına iner.</span>` : ''}`;
      const formAct = act('Formda aç', giris ? 'stock.in' : 'stock.out', { mid: m.id, qty: sp.qty }, 'edit');
      return { html: `Şu stok hareketini kaydedeyim mi?${tbl(['Alan', 'Değer'], rows)}${warn}`, actions: lack || sp.mismatch ? [formAct] : [act('Kaydet', 'ai.saveMove', { json: JSON.stringify(rec) }, 'check'), formAct], links: [L('Stok', 'stock')] };
    },
    nlatt(n, orig) {
      const ap = attParse(n, orig); if (!ap) return null;
      if (ap.future) return { html: 'İleri tarih için puantaj işaretlenmez; puantaj o gün alınır. İsterseniz hatırlatma olarak görev ekleyebilirim: “yarın için görev ekle: …”', chips: ['Bugün sahada kaç kişi var?'] };
      const day = SS.D.attendance[ap.date] || {}, A2 = SS.C.att, ids = Object.keys(ap.map), lab = (c) => (c ? A2[c].label : '—');
      const rows = ids.map((id) => { const w = SS.D.workers.find((x) => x.id === id); return [esc(w.name), lab(day[id]), `<b>${lab(ap.map[id])}</b>`]; });
      return { html: `<b>${ap.date === U.today() ? 'Bugünün' : U.fmtDate(ap.date) + ' tarihinin'}</b> puantajını şöyle işaretleyeyim mi?${tbl(['Personel', 'Şu an', 'Yeni'], rows)}${ap.date !== U.today() ? '<span class="wrn">Geçmiş tarihli puantaj düzeltmesi.</span>' : ''}`, actions: [act('Puantajı işle', 'ai.saveAtt', { json: JSON.stringify(ap) }, 'check')], links: [L('Günlük puantaj', 'workforce')] };
    },
    compare() {
      const ps = SS.D.projects.filter((p) => p.status === 'active');
      if (ps.length < 2) return { html: ps.length ? 'Karşılaştırma için en az iki aktif şantiye gerekir. Tek şantiyeniz için genel özeti verebilirim.' : 'Aktif şantiye yok.', chips: ['Genel durum özeti ver', 'Şantiye takvime göre nasıl gidiyor?'] };
      const mk = U.monthKey(U.today());
      const rows = ps.map((p) => scoped(p.id, () => { const t = C.totals(), f = C.forecast(p); return { p, pg: C.progress(p), pl: C.planned(p), sp: C.spent(p.id), mtd: U.sum(C.expenses({ from: U.monthStart(mk), to: U.today() }), (e) => e.amount), heads: C.presentToday().heads, cr: C.criticalMats().length, pun: C.scope('punch').filter((x) => x.status !== 'Çözüldü').length, debt: t.payable + t.hakBorc, f }; }));
      const late = rows.slice().sort((a, b) => (a.pg - a.pl) - (b.pg - b.pl))[0], spend = rows.slice().sort((a, b) => b.mtd - a.mtd)[0], risk = rows.filter((x) => x.f && x.f.pct > 5).sort((a, b) => b.f.pct - a.f.pct)[0];
      return { html: `<b>Şantiye karşılaştırması</b> (${ps.length} aktif)${tbl(['Şantiye', 'İlerleme / plan', 'Harcanan', 'Bu ay', 'Sahada', 'Borç'], rows.map((x) => [esc(x.p.shortName), `<b class="${x.pg - x.pl < -5 ? 'neg' : ''}">%${U.num(x.pg)}</b> / %${U.num(x.pl)}`, `${U.compact(x.sp)}${x.p.totalBudget ? ` <span class="sub">(%${U.num((x.sp / x.p.totalBudget) * 100)})</span>` : ''}`, U.compact(x.mtd), `${x.heads}`, U.compact(x.debt)]))}${ul([late && late.pg - late.pl < -2 ? `Takvimin en gerisinde: <b>${esc(late.p.shortName)}</b> (%${U.num(late.pl - late.pg)} geride).` : 'Tüm şantiyeler takvimle uyumlu görünüyor.', spend && spend.mtd ? `Bu ay en çok harcayan: <b>${esc(spend.p.shortName)}</b> (${M(spend.mtd)}).` : '', risk ? `<b class="neg">Bütçe riski:</b> ${esc(risk.p.shortName)} bu hızla %${U.num(risk.f.pct)} aşabilir.` : '', ...rows.filter((x) => x.cr || x.pun).map((x) => `${esc(x.p.shortName)}: ${x.cr ? x.cr + ' kritik stok' : ''}${x.cr && x.pun ? ', ' : ''}${x.pun ? x.pun + ' açık eksik/kusur' : ''}.`)].filter(Boolean))}`, links: [L('Projeler', 'projects')], chips: ['Bütçeyi aşar mıyız?', 'Haftalık rapor hazırla'] };
    },
    report(n, r) {
      const t = U.today(); r = r || (/gunluk|bugun/.test(n) ? { from: t, to: t, label: 'bugün' } : /aylik/.test(n) ? { from: U.monthStart(U.monthKey(t)), to: t, label: 'bu ay' } : { from: U.addDays(t, -6), to: t, label: 'son 7 gün' });
      const inR = (d) => !!d && C.inRange(d, r.from, r.to), ps = C.projects().filter((p) => p.status === 'active'), sec = (title, items) => (items.filter(Boolean).length ? `<br><b>${title}</b>${ul(items.filter(Boolean))}` : '');
      const diary = C.scope('diary').filter((d) => inR(d.date)).sort((a, b) => a.date.localeCompare(b.date));
      let hs = 0, hd = 0; U.dates(r.from, r.to).forEach((d) => { const pr = C.presentToday(d); if (pr.marked) { hs += pr.heads; hd++; } });
      const conc = C.scope('concrete').filter((c) => inR(c.date)), mats = C.scope('materials'), insBy = {};
      SS.D.movements.filter((x) => x.type === 'giris' && inR(x.date)).forEach((x) => { const m = mats.find((y) => y.id === x.materialId); if (m) insBy[m.id] = { m, q: ((insBy[m.id] || {}).q || 0) + x.qty }; });
      const exps = C.expenses({ from: r.from, to: r.to }), paid = C.expenses().filter((e) => e.status === 'Ödendi' && inR(C.cashDate(e))), byC = {}; exps.forEach((e) => (byC[e.category] = (byC[e.category] || 0) + e.amount));
      const coll = U.sum(C.installments().filter((p) => p.paid && inR(p.paidDate || p.due)), (p) => p.amount);
      const sf = C.scope('safety').filter((x) => inR(x.date)), pun = C.scope('punch').filter((x) => x.status !== 'Çözüldü' && ['Kritik', 'Yüksek'].includes(x.priority));
      const nx = U.addDays(t, 7), todos = openTodos().filter((x) => x.due && x.due <= nx), tests = []; C.scope('concrete').forEach((c) => C.concreteTests(c).filter((x) => !x.done && x.due <= nx).forEach((x) => tests.push({ c, x })));
      const pays = C.expenses().filter((e) => e.status !== 'Ödendi' && e.dueDate && e.dueDate <= nx), bad = C.alerts().filter((a) => a.level === 'bad').slice(0, 4);
      const head = `<b>${esc(SS.cfg.company || 'Şantiye')} — ${r.label} raporu</b><br><span class="sub">${U.fmtDate(r.from)}${r.from !== r.to ? ' – ' + U.fmtDate(r.to) : ''} · ${ps.length ? ps.map((p) => esc(p.shortName)).join(', ') : 'tüm şantiyeler'}</span>`;
      const body = sec('İlerleme', ps.map((p) => `${esc(p.shortName)}: %${U.num(C.progress(p), 1)} (plan %${U.num(C.planned(p))})`))
        + sec('Saha', [hd ? `Ortalama ${U.num(hs / hd, 1)} kişi/gün (${hd} gün puantaj)` : '', diary.length ? `${diary.length} defter kaydı${diary.some((d) => d.stopped) ? ` · ${diary.filter((d) => d.stopped).length} gün iş durması (${U.sum(diary, (d) => d.stopHours || 0)} sa)` : ''}` : '', ...diary.slice(-5).map((d) => `${U.fmtDateShort(d.date)}: ${esc(d.work || '—')}`)])
        + sec('Beton ve malzeme', [conc.length ? `${U.num(U.sum(conc, (c) => c.qty), 1)} m³ beton döküldü (${conc.map((c) => esc(c.element)).slice(0, 3).join(', ')}${conc.length > 3 ? '…' : ''})` : '', ...Object.values(insBy).slice(0, 5).map((x) => `Gelen: ${esc(x.m.name)} ${U.num(x.q, x.q % 1 ? 1 : 0)} ${esc(x.m.unit)}`)])
        + sec('Finans', [exps.length ? `Gider: ${M(U.sum(exps, (e) => e.amount))} (${Object.entries(byC).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${U.compact(v)}`).join(', ')})` : '', paid.length ? `Yapılan ödeme: ${M(U.sum(paid, (e) => e.amount))}` : '', coll ? `Tahsilat: ${M(coll)}` : ''])
        + sec('İSG ve kalite', [sf.length ? `${sf.length} İSG kontrolü, ortalama skor %${U.num(U.sum(sf, (x) => x.score) / sf.length)}` : 'Bu dönemde İSG kontrolü kaydı yok', pun.length ? `${pun.length} açık kritik/yüksek eksik: ${pun.slice(0, 3).map((x) => esc(x.title)).join(', ')}` : ''])
        + sec('Dikkat', bad.map((a) => `${esc(a.title)} — ${esc(a.text)}`))
        + sec('Önümüzdeki 7 gün', [...todos.slice(0, 4).map((x) => `${x.due < t ? '(gecikti) ' : U.fmtDateShort(x.due) + ': '}${esc(x.title)}`), ...tests.slice(0, 3).map(({ c, x }) => `${U.fmtDateShort(x.due)}: ${esc(c.element)} ${x.day}. gün numune kırımı`), pays.length ? `${pays.length} ödeme vadesi, toplam ${M(U.sum(pays, (e) => e.amount))}` : '']);
      if (r.label === 'son 7 gün' && SS.cfg.lastWeekly !== weekKey()) { SS.cfg.lastWeekly = weekKey(); SS.store.save(); }
      return { html: `${head}${body || '<br>Bu dönem için kayıt bulunamadı.'}<br><span class="sub">— ${esc(SS.cfg.user || '')} · E-Sefim</span>`, share: true, links: [L('PDF / Excel raporlar', 'reports')], chips: ['Şantiyeleri karşılaştır', 'Bütçeyi aşar mıyız?', 'Aylık rapor hazırla'] };
    },
    dupes() {
      const dup = C.dupExpenses(), odd = C.oddExpenses().slice(0, 5), neg = C.scope('materials').filter((m) => C.stock(m) < -1e-9);
      if (!dup.length && !odd.length && !neg.length) return { html: 'Kayıtlarınızda mükerrer harcama, olağandışı tutar veya eksiye düşmüş stok bulamadım. ✅<br><span class="sub">Kontrol edilenler: 3 gün içinde aynı firma, tutar ve açıklamayla girilmiş harcamalar; kategorisinin olağan tutarının 4 katını aşan harcamalar; eksi stok.</span>', links: [L('Harcamalar', 'expenses')] };
      return { html: `<b>Veri kontrolü</b>${dup.length ? `<br><b class="wrn">${dup.length} olası mükerrer harcama</b>${tbl(['Kayıt', 'Tarihler', 'Tutar'], dup.slice(0, 6).map(([a, b]) => [esc(a.desc), `${U.fmtDateShort(a.date)} / ${U.fmtDateShort(b.date)}`, M(a.amount)]))}` : ''}${odd.length ? `<b>Olağandışı yüksek tutarlar</b>${tbl(['Kayıt', 'Tutar', 'Kategori ortalaması'], odd.map((x) => [esc(x.e.desc), M(x.e.amount), `${M(x.med)} (×${U.num(x.k, 1)})`]))}` : ''}${neg.length ? `<b class="neg">Eksiye düşmüş stok:</b> ${neg.map((m) => `${esc(m.name)} (${U.num(C.stock(m), 1)} ${esc(m.unit)})`).join(', ')} — bir giriş unutulmuş olabilir.` : ''}<br><span class="sub">Bunlar yalnızca uyarıdır; kaydı açıp kontrol edin.</span>`, actions: dup.length ? [act('Mükerrer olabilecek kaydı aç', 'exp.edit', { id: dup[0][1].id }, 'edit')] : [], links: [L('Harcamalar', 'expenses'), ...(neg.length ? [L('Stok', 'stock')] : [])] };
    },
    price(n) {
      const ms = findMats(n), list = (ms.length ? ms : C.scope('materials')).map((m) => ({ m, h: C.priceHistory(m), pc: C.priceChange(m) })).filter((x) => x.h.length);
      if (!list.length) return { html: ms.length ? `<b>${esc(ms[0].name)}</b> için birim fiyatlı giriş kaydı yok. Malzeme girişlerinde birim fiyat girdikçe fiyat değişimini izlerim.` : 'Fiyat geçmişi için birim fiyatlı malzeme girişi bulunamadı.', links: [L('Stok', 'stock')] };
      if (ms.length && list.length === 1) {
        const { m, h, pc } = list[0], tq = U.sum(h, (x) => x.qty), avg = tq ? U.sum(h, (x) => x.qty * x.price) / tq : 0;
        return { html: `<b>${esc(m.name)}</b> alış fiyatı${pc ? `: son alış <b>${U.money2(pc.to.price)}/${esc(m.unit)}</b> — önceki alışa göre <b class="${pc.pct > 0 ? 'neg' : 'pos'}">${pc.pct >= 0 ? '▲' : '▼'} %${U.num(Math.abs(pc.pct), 1)}</b>${pc.n > 2 ? `, ilk kayda (${U.fmtDate(pc.first.date)}) göre %${U.num(pc.firstPct, 1)}` : ''}.` : ` ${U.money2(h[0].price)}/${esc(m.unit)} (tek fiyat kaydı).`}<br>Ağırlıklı ortalama: ${U.money2(avg)}/${esc(m.unit)}.${tbl(['Tarih', 'Miktar', 'Birim fiyat', 'Firma'], h.slice(-8).reverse().map((x) => [U.fmtDate(x.date), `${U.num(x.qty, 1)} ${esc(m.unit)}`, U.money2(x.price), esc(x.firmId ? ui.firmName(x.firmId) : '—')]))}`, links: [L('Stok hareketleri', 'stock')] };
      }
      const ch = list.filter((x) => x.pc).sort((a, b) => Math.abs(b.pc.pct) - Math.abs(a.pc.pct));
      return { html: ch.length ? `<b>Malzeme fiyat değişimleri</b> (son iki alış)${tbl(['Malzeme', 'Son fiyat', 'Değişim'], ch.slice(0, 8).map((x) => [esc(x.m.name), `${U.money2(x.pc.to.price)}/${esc(x.m.unit)}`, `<b class="${x.pc.pct > 0.5 ? 'neg' : x.pc.pct < -0.5 ? 'pos' : ''}">${x.pc.pct >= 0 ? '+' : ''}%${U.num(x.pc.pct, 1)}</b>`]))}` : 'Karşılaştırma için en az iki fiyatlı alış gereken malzeme yok.', links: [L('Stok', 'stock')] };
    },
    late() {
      const t = U.today(), a = C.active(), my = (x) => a === 'all' || !x.projectId || x.projectId === a, ago = (d) => `${U.diff(d, t)} gün`;
      const ts = SS.D.tasks.filter((x) => my(x) && x.end && x.end < t && Number(x.progress || 0) < 100).sort((x, y) => x.end.localeCompare(y.end)), td = openTodos().filter((x) => my(x) && x.due && x.due < t);
      if (!ts.length && !td.length) return { html: 'Bitiş tarihi geçmiş iş kalemi veya görev görünmüyor. ✅', links: [L('Projeler', 'projects'), L('Görevler', 'todos')] };
      const more = (l) => (l.length > 8 ? `<span class="sub">ve ${l.length - 8} tane daha.</span>` : '');
      return { html: `${ts.length ? `<b class="neg">${ts.length} iş kalemi</b> bitiş tarihini geçti:${tbl(['İş kalemi', 'İlerleme', 'Gecikme'], ts.slice(0, 8).map((x) => [`${esc(x.name)}<br><span class="sub">${esc(ui.projectName(x.projectId))}</span>`, `%${U.num(x.progress || 0)}`, `<b>${ago(x.end)}</b>`]))}${more(ts)}` : ''}${td.length ? `<b class="wrn">${td.length} görev</b> gecikti:${tbl(['Görev', 'Gecikme'], td.slice(0, 8).map((x) => [esc(x.title), ago(x.due)]))}${more(td)}` : ''}`, links: [L('Projeler', 'projects'), L('Görevler', 'todos')], chips: ['Şantiye takvime göre nasıl gidiyor?'] };
    },
    advances(n, r) {
      r = r || { from: U.monthStart(U.monthKey(U.today())), to: U.today(), label: 'bu ay' };
      const ws = C.workers(), l = SS.D.advances.filter((a) => ws.some((w) => w.id === a.workerId) && C.inRange(a.date, r.from, r.to));
      if (!l.length) return { html: `<b>${r.label}</b> için avans kaydı yok.`, actions: [act('Avans ver', 'adv.new', {}, 'wallet')], links: [L('Puantaj & maaş', 'workforce')] };
      const by = U.groupBy(l, (a) => a.workerId), rows = Object.entries(by).map(([id, a]) => ({ w: ws.find((x) => x.id === id), n: a.length, s: U.sum(a, (x) => x.amount) })).sort((a, b) => b.s - a.s);
      return { html: `<b>${r.label}</b> verilen avans:<span class="big-n">${M(U.sum(l, (a) => a.amount))}</span>${rows.length} kişiye ${l.length} ödeme.${tbl(['Personel', 'Adet', 'Toplam'], rows.map((x) => [esc(x.w.name), x.n, M(x.s)]))}<span class="sub">Avanslar ay sonu maaş hesabında otomatik düşülür.</span>`, links: [L('Puantaj & maaş', 'workforce')], chips: ['Bu ay maaş toplamı ne kadar?'] };
    },
    hakedis() {
      const cs = C.scope('contracts'); if (!cs.length) return { html: 'Henüz sözleşme yok; hakediş takibi sözleşmeye bağlı çalışır.', links: [L('Sözleşmeler', 'contracts')] };
      const rows = cs.map((c) => ({ c, s: C.contractStats(c) })), draft = SS.D.hakedis.filter((h) => h.status === 'Taslak' && cs.some((c) => c.id === h.contractId)).length;
      const part = (title, l) => (l.length ? `<br><b>${title}</b>${tbl(['Sözleşme', 'İlerleme', 'Faturalanan', 'Bakiye'], l.map(({ c, s }) => [`${esc(c.title)}<br><span class="sub">${esc(ui.firmName(c.firmId))}</span>`, `%${U.num(s.cumPct, 1)}`, U.compact(s.billed), `<b>${U.compact(s.balance)}</b>`]))}Toplam bakiye: <b>${M(U.sum(l, (x) => x.s.balance))}</b>` : '');
      return { html: `<b>Hakediş durumu</b>${draft ? ` — <span class="wrn">${draft} taslak onay bekliyor</span>` : ''}${part('Ödeyeceğimiz (taşeron / tedarikçi)', rows.filter((x) => x.c.dir !== 'gelir'))}${part('Alacağımız (işveren)', rows.filter((x) => x.c.dir === 'gelir'))}`, links: [L('Hakediş', 'hakedis'), L('Sözleşmeler', 'contracts')], chips: ['Kime ne kadar borcumuz var?'] };
    },
    absent(n, r) {
      r = r || { from: U.addDays(U.today(), -29), to: U.today(), label: 'son 30 gün' };
      const ds = U.dates(r.from, r.to), rows = C.workers().map((w) => { let d = 0, i = 0, mk = 0; ds.forEach((x) => { const c = (SS.D.attendance[x] || {})[w.id]; if (c) { mk++; if (c === 'D') d++; if (c === 'I') i++; } }); return { w, d, i, mk }; }).filter((x) => x.mk);
      if (!rows.length) return { html: `<b>${r.label}</b> için puantaj kaydı yok.`, actions: [act('Puantaj al', 'wf.today', {}, 'users')] };
      const top = rows.filter((x) => x.d || x.i).sort((a, b) => b.d - a.d || b.i - a.i).slice(0, 8);
      return { html: top.length ? `<b>${r.label}</b> devamsızlık / izin sıralaması:${tbl(['Personel', 'Devamsız', 'İzinli', 'Oran'], top.map((x) => [esc(x.w.name), x.d, x.i, `<b class="${x.d / x.mk > 0.1 ? 'neg' : ''}">%${U.num((x.d / x.mk) * 100)}</b>`]))}<span class="sub">Oran = devamsız gün ÷ puantajı işaretlenen gün.</span>` : `<b>${r.label}</b> içinde devamsızlık veya izin kaydı yok. ✅`, links: [L('Puantaj', 'workforce')] };
    },
  });

  /* ---------- hesap sorularını metinden çöz ---------- */
  function calcFromText(raw) {
    const n = N(raw), ns = nums(n), g = (re) => { const m = n.match(re); return m ? num(m[1]) : null; };
    const dimM = n.match(/(\d+(?:[.,]\d+)*)\s*(?:m\b|metre|mt)?\s*[x*×]\s*(\d+(?:[.,]\d+)*)(?:\s*(?:m\b|metre|mt)?\s*[x*×]\s*(\d+(?:[.,]\d+)*))?/);
    const area = g(/(\d+(?:[.,]\d+)*)\s*(?:m2|m²|metrekare|metre kare)/), vol = g(/(\d+(?:[.,]\d+)*)\s*(?:m3|m³|metrekup|metre kup)/), cm = g(/(\d+(?:[.,]\d+)*)\s*(?:cm|santim)/), len = g(/(\d+(?:[.,]\d+)*)\s*(?:m\b|metre|mt\b)/), cnt = g(/(\d+)\s*adet/);
    const ask = /kac|ne kadar|hesapla|lazim|gerek|ihtiyac/.test(n);
    const r = (id, vals, used, assumed = []) => ({ id, vals, used, assumed });
    if (/kdv/.test(n) && ns.length && /\d/.test(n)) { const oran = g(/%\s*(\d+)|yuzde\s*(\d+)|kdv\s*(?:orani)?\s*(\d{1,2})\b/) || 20; return r('kdv', { tutar: money(n.replace(/%\s*\d+|kdv|yuzde\s*\d+/g, '')) || ns[0], oran: String([1, 10, 20].includes(oran) ? oran : 20), yon: /dahil/.test(n) ? 'dahil' : 'hariç' }, [`tutar ${U.num(money(n.replace(/%\s*\d+|kdv|yuzde\s*\d+/g, '')) || ns[0])} ₺`, `KDV %${[1, 10, 20].includes(oran) ? oran : 20}`, /dahil/.test(n) ? 'tutar KDV dahil' : 'tutar KDV hariç']); }
    if (/demir|donati|nervurlu|cubuk/.test(n) && (ask || /kg|ton|agirlik/.test(n))) {
      const dm = n.match(/(?:fi\b|cap\s*)\s*(\d{1,2})|\b(8|10|12|14|16|18|20|22|25|28|32)\s*(?:mm|lik|luk|li|lu)?\s*(?:nervurlu\s*)?(?:demir|donati|cubuk)|(?:demir|donati)\w*\s*(\d{1,2})\s*mm/), d = dm ? +(dm[1] || dm[2] || dm[3]) : null;
      if (d && T.REBAR.includes(d)) { const L2 = len || null, nn = cnt || 1; if (L2) return r('demir', { d: String(d), L: L2, n: nn }, [`Ø${d}`, `${U.num(L2)} m`, `${nn} adet`], ['fire %5']); }
    }
    const dep = g(/(\d+(?:[.,]\d+)*)\s*(?:m\b|metre|mt)?\s*derin/);
    if (/hafriyat|kazi|kamyon|sefer/.test(n) && (dimM || vol)) { if (dimM && !dimM[3] && dep) return r('hafriyat', { L: num(dimM[1]), W: num(dimM[2]), d: dep }, [`${dimM[1]}×${dimM[2]} m`, `derinlik ${dep} m`], ['normal toprak (%25 kabarma)', '15 m³ kamyon']); if (dimM && dimM[3]) return r('hafriyat', { L: num(dimM[1]), W: num(dimM[2]), d: num(dimM[3]) }, [`${dimM[1]}×${dimM[2]} m`, `derinlik ${dimM[3]} m`], ['normal toprak (%25 kabarma)', '15 m³ kamyon']); if (vol) return r('hafriyat', { L: vol, W: 1, d: 1 }, [`${U.num(vol)} m³ kazı`], ['normal toprak (%25 kabarma)', '15 m³ kamyon']); }
    if (/boya|astar|badana/.test(n) && area) { const kat = g(/(\d+)\s*kat/) || (/iki kat/.test(n) ? 2 : /uc kat/.test(n) ? 3 : 2); return r('boya', { A: area, kat }, [`${U.num(area)} m²`, `${kat} kat`], ['verim 9 m²/L']); }
    if (/seramik|fayans|porselen|kaplama/.test(n) && area) return r('seramik', { A: area }, [`${U.num(area)} m²`], ['60×60 cm', 'fire %10']);
    if (/tugla|briket|gazbeton|bims|duvar/.test(n) && (area || dimM)) { const A = area || num(dimM[1]) * num(dimM[2]); const tip = /gaz/.test(n) ? 'g135' : /bims|briket/.test(n) ? 'b' : /\b8 5\b|8\.5/.test(n) ? 't85' : /\b19\s*(?:luk|lik|cm)/.test(n) ? 't19' : 't135'; return r('duvar', { L: A / 2.7, H: 2.7, bos: 0, tip }, [`${U.num(A)} m² duvar`], ['boşluk düşülmedi', 'derz 1 cm', 'fire %5']); }
    if (/siva|sap\b|harc/.test(n) && area) return r('siva', { A: area, t: cm || (/sap/.test(n) ? 5 : 2) }, [`${U.num(area)} m²`, `${cm || (/sap/.test(n) ? 5 : 2)} cm`], ['350 kg/m³ dozaj', 'fire %10']);
    if (/kolon|perde/.test(n) && /beton/.test(n) && dimM) { const h = len || 2.8; return r('kolon', { a: num(dimM[1]), b: num(dimM[2]), h, n: cnt || 1 }, [`${dimM[1]}×${dimM[2]} cm`, `h=${h} m`, `${cnt || 1} adet`]); }
    if (/kiris/.test(n) && /beton/.test(n) && dimM && len) return r('kiris', { b: num(dimM[1]), h: num(dimM[2]), L: len }, [`${dimM[1]}×${dimM[2]} cm`, `${len} m`], ['döşeme kalınlığı 15 cm düşüldü']);
    if (/beton|dosem|radye|temel|plak/.test(n) && dimM && (cm || ask)) { const t = cm || 20; return r('plak', { L: num(dimM[1]), W: num(dimM[2]), t, n: cnt || 1 }, [`${dimM[1]}×${dimM[2]} m`, `${t} cm kalınlık`], cm ? [] : ['kalınlık 20 cm varsayıldı']); }
    /* "100 m2 döşeme kaç m³ beton": yalnızca alan verildiyse kare plan varsayılır (hacmi değiştirmez, kalıp kenarını etkiler) */
    if (/dosem|radye|temel|plak|grobeton/.test(n) && /beton|m3|metrekup/.test(n) && area && (cm || ask)) { const t = cm || 20, k = Math.round(Math.sqrt(area) * 1000) / 1000; return r('plak', { L: k, W: k, t, n: cnt || 1 }, [`${U.num(area)} m² alan`, `${t} cm kalınlık`], [...(cm ? [] : ['kalınlık 20 cm varsayıldı']), 'kalıp için kare plan varsayıldı']); }
    if (/egim/.test(n) && cm && len) return r('egim', { dh: cm, L: len }, [`${U.num(cm)} cm fark`, `${U.num(len)} m`]);
    return null;
  }

  const openTodos = () => SS.D.todos.filter((t) => t.status !== 'Bitti').sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));

  /* ---------- niyet puanlama ---------- */
  const W = (n, list) => list.reduce((t, [re, w]) => t + (re.test(n) ? w : 0), 0);
  const D = true; // veri gerektirir
  const INTENTS = [
    { id: 'greet', s: (n) => (/^(merhaba|selam|gunaydin|iyi gunler|iyi aksamlar|iyi calismalar|hey|slm|mrb|naber)\b/.test(n) && n.split(' ').length < 5 ? 30 : 0), run: () => A.greet() },
    { id: 'thanks', s: (n) => (/tesekkur|sag ol|saol|eyvallah|harikasin/.test(n) && n.split(' ').length < 6 ? 30 : 0), run: () => A.thanks() },
    { id: 'who', s: (n) => W(n, [[/sen kimsin|adin ne|kimsin|nesin/, 20]]), run: () => A.who() },
    { id: 'help', s: (n) => W(n, [[/yardim|neler yapabil|ne yapabil|ne sorabil|nasil kullan|ozelliklerin|komutlar/, 15]]), run: () => A.help() },
    { id: 'todoadd', s: (n) => W(n, [[/(gorev|hatirlatma|not)\b.{0,25}\b(ekle|olustur|yaz|al)\b/, 25], [/\bhatirlat\b/, 20], [/\bgorev\s*:/, 25]]), run: (n, r, q, orig) => A.todoadd(orig || q) },
    { id: 'cmd', s: (n) => (/\b(ekle|gir|kaydet|yap|al|ac|baslat|olustur|ver)\b/.test(n) && /(harcama|gider|odeme|stok giris|malzeme giris|stok cikis|malzeme cikis|puantaj|defter|isg kontrol|kusur|makine kaydi|siparis|talep|numune|beton dokum|avans)/.test(n) && !/ne kadar|kac |kim |hangi|nedir|neler/.test(n) ? 22 : 0), run: (n) => A.cmd(n) },
    { id: 'calc', s: (n, q) => (calcFromText(q) ? 24 : 0), run: (n, r, q) => A.calc(calcFromText(q)) },
    /* yazarak kayıt: "50 torba çimento geldi", "Akın Beton'a 45 bin TL ödedim", "Ahmet bugün gelmedi" (her zaman onay ister) */
    { id: 'nlstock', d: D, s: (n, q, o) => { if (isAsk(n, o)) return 0; const sp = stockParse(n); return sp && (sp.mat || !moneyAmt(n)) ? 27 : 0; }, run: (n, r, q, o) => A.nlstock(n, o) },
    { id: 'nlexp', d: D, s: (n, q, o) => (!isAsk(n, o) && moneyAmt(n) && PAYV.test(n) ? 26 : 0), run: (n, r, q, o) => A.nlexp(n, o) },
    { id: 'nlatt', d: D, s: (n, q, o) => (!isAsk(n, o) && attParse(n, o) ? 26 : 0), run: (n, r, q, o) => A.nlatt(n, o) },
    { id: 'report', d: D, s: (n) => W(n, [[/rapor (hazirla|olustur|yaz|cikar|ver|at|gonder|lazim|istiyorum)|(haftalik|gunluk|aylik) (rapor|ozet)|patron(a|un|um)? (icin|ozet|rapor)|isverene (rapor|ozet)|whatsapp.{0,12}(rapor|ozet)/, 18]]), run: (n, r) => A.report(n, r) },
    { id: 'compare', d: D, s: (n) => W(n, [[/karsilastir|kiyasla|santiyeler(in|i)? (durum|ozet|nasil)|tum santiyeler|hangi santiye (geride|daha|en)/, 16]]), run: () => A.compare() },
    { id: 'dupes', d: D, s: (n) => W(n, [[/mukerrer|cift kayit|iki kez|tekrarlanan|tekrar girilmis|ayni (harcama|kayit|fatura)|hatali kayit|anormal|olagan ?disi|supheli|tutarsiz|veri kontrol|kayitlari kontrol/, 16]]), run: () => A.dupes() },
    { id: 'price', d: D, s: (n) => W(n, [[/fiyat(i|lar|lari)?.{0,25}(art|dus|degis|nasil|ne kadar|trend|gecmis|son|oldu|durum)|zam (geldi|var|yapti|gelmis)|birim fiyat|fiyat gecmisi|pahalan/, 15]]), run: (n) => A.price(n) },
    { id: 'advances', d: D, s: (n) => (/avans/.test(n) && !/avans (ver|ekle|gir)/.test(n) ? W(n, [[/avans/, 12], [/kim|ne kadar|toplam|liste/, 2]]) : 0), run: (n, r) => A.advances(n, r) },
    { id: 'hakedis', d: D, s: (n) => (/hakedis/.test(n) ? W(n, [[/hakedis/, 9], [/durum|bakiye|ne kadar|kalan|odenen|ozet|liste/, 4]]) : 0), run: () => A.hakedis() },
    { id: 'absent', d: D, s: (n) => W(n, [[/en (cok|fazla) (devamsiz|gelmeyen|izin)|devamsizlik (yapan|orani|siralama|listesi)|kim(ler)? (cok )?(gelmiyor|devamsiz)|devamsizlar/, 16]]), run: (n, r) => A.absent(n, r) },
    { id: 'wx', s: (n) => W(n, [[/hava (durum|nasil|tahmin|raporu)|havada|hava nasil/, 12], [/yagmur|yagis|kar yag|ruzgar|firtina|sicaklik|kac derece|don olay|dolu\b/, 7], [/(beton|vinc|iskele|siva|boya|hafriyat|kazi|cephe).{0,30}(uygun|olur mu|yapilir mi|yapabilir|dokulur|dokebilir|calisir mi|calisabilir|calisilir|kurulur mu|kurulabilir)/, 14], [/yarin|onumuzdeki|bu hafta|haftalik/, 1], [/kac gun|durduk|durma|nedeniyle|gecen|son \d+/, -14], [/nasil (yapilir|dokulur|olmali|yapmali|kurulur)|nedir|ne demek|neden|onlemleri|nelere dikkat/, -16]]), run: (n) => A.wx(n) },
    { id: 'briefing', d: D, s: (n) => W(n, [[/bugun (ne|neler)|ne yapmaliyim|ne yapacagiz|yapilacak|gundem|oncelik|brifing|sabah|gunluk (ozet|plan|rapor)|bugunku/, 13], [/yapmal|yapacak/, 2]]), run: () => A.briefing() },
    { id: 'concrete', d: D, s: (n) => W(n, [[/numune|kirim|slump|\bkup\b|beton dokum|dokum kayit|beton sonuc|beton takip/, 14], [/kac m3 beton|ne kadar beton|beton (miktar|toplam|hacm)|beton dok(tuk|ulen|uldu)|m3 beton dok/, 16], [/beton/, 2], [/bekleyen|kirilacak|sonuc/, 2]]), run: (n, r) => A.concrete(n, /kac m3|ne kadar beton|miktar|toplam|hacm|doktuk|dokulen|dokuldu/.test(n) ? r || { from: U.monthStart(U.monthKey(U.today())), to: U.today(), label: 'bu ay' } : null) },
    { id: 'orders', d: D, s: (n) => W(n, [[/siparis|satin alma|talep|teslimat|teslim/, 8], [/bekleyen|acik|geciken|durum/, 2]]) - (/ne siparis|siparis (ver|onerisi)|ne almaliyim/.test(n) ? 20 : 0), run: () => A.orders() },
    { id: 'reorder', d: D, s: (n) => W(n, [[/ne siparis|siparis (ver|onerisi)|ne almaliyim|ne temin|eksik malzeme|satin almam|tedarik et/, 16]]), run: () => A.reorder() },
    { id: 'todo', d: D, s: (n) => W(n, [[/gorev|yapilacak(lar)? liste|is listesi|hatirlatma|toplanti/, 9], [/acik|bekleyen|geciken|benim|neler/, 2]]), run: () => A.todo() },
    { id: 'late', d: D, s: (n) => (/\bek is/.test(n) ? 0 : W(n, [[/\b(geciken|gecikmis|gecikti|gecikiyor|geride kalan|suresi gecen)\b.*\b(is|isler|islerim|islerimiz|kalem|kalemler|kalemleri|imalat|imalatlar)\b|\b(is|isler|islerim|islerimiz|kalemleri|imalatlar)\b.*\b(geciken|gecikmis|gecikti|gecikiyor|geride)\b/, 17]])), run: () => A.late() },
    { id: 'forecast', d: D, s: (n) => W(n, [[/butce.{0,20}(as|yet|kal|tahmin)|asar mi|asiyor mu|tahmini (maliyet|bitis maliyet)|\beac\b|projeksiyon|kalan butce/, 16]]), run: () => A.forecast() },
    { id: 'cashfc', d: D, s: (n) => W(n, [[/(onumuzdeki|gelecek|sonraki).{0,15}(gun|hafta|ay).{0,20}(nakit|odeme|tahsilat|para)|nakit (tahmin|akis|durum)|likidite|nakit yeter/, 15]]), run: () => A.cashfc() },
    { id: 'attendance', d: D, s: (n) => (/(kac|kimse|kim|kimler).*(kisi|isci|personel|calisan)|sahada|devamsiz|bugun.*calis|puantaj durum|kim gelmedi|yoklama|gelmeyen/.test(n) && !/maliyet|tutar|maas|para/.test(n) ? 12 : 0), run: (n) => A.attendance(n) },
    { id: 'payroll', d: D, s: (n) => W(n, [[/maas|bordro|ucret|net odenecek/, 8], [/toplam|ne kadar/, 3]]), run: (n, r) => A.payroll(n, r) },
    { id: 'labor', d: D, s: (n) => (/isci|iscilik|yevmiye|puantaj|calisan|kalfa/.test(n) ? W(n, [[/isci|iscilik|yevmiye|puantaj|calisan|kalfa/, 5], [/maliyet|tutar|ne kadar|toplam|odeme|gider|para/, 4]]) : 0), run: (n, r) => A.labor(n, r) },
    { id: 'stock', d: D, s: (n) => W(n, [[/stok|stog|kritik|tukenecek|tukeniyor|kaldi|depo|malzeme/, 5], [/kac (torba|ton|adet|m3|kg|metre)|ne kadar kaldi/, 4], [/(malzeme|stok|stog|depo).*\b(azalan|azaldi|azaliyor|biten|bitti|bitiyor|bitmek|bitecek|tukenen|tukendi|eksilen)|\b(azalan|azaldi|azaliyor|biten|bitti|bitiyor|bitmek|bitecek|tukenen|tukendi|eksilen)\b.*(malzeme|stok|stog|depo)/, 9]]) + (findMats(n).length && /kac|ne kadar|kalan|var\b/.test(n) && !/harca|maliyet/.test(n) ? 8 : 0) + (findMats(n).length && /\byeter(li)? (mi|olur)|\byetecek|\byetisir/.test(n) ? 16 : 0), run: (n) => A.stock(n) },
    { id: 'debt', d: D, s: (n) => W(n, [[/borc|odeyecegiz|odenecek|vadesi|gecikmis odeme|kime|cari/, 7]]), run: () => A.debt() },
    { id: 'recv', d: D, s: (n) => W(n, [[/alacak|tahsilat|taksit|musteri.*(gecik|borc)|tahsil/, 7]]), run: () => A.recv() },
    { id: 'sales', d: D, s: (n) => W(n, [[/satis|satildi|daire|musait|rezerve|ciro/, 6]]), run: () => A.sales() },
    { id: 'progress', d: D, s: (n) => W(n, [[/\bkalan (is|isler|islerim|islerimiz|imalat|imalatlar)\b/, 14], [/ilerleme|yuzde kac|ne kadar bitti|tamamlan|takvim|gerid|ne zaman bit|bitis|nasil gidiyor/, 6]]), run: () => A.progress() },
    { id: 'profit', d: D, s: (n) => W(n, [[/\bkar\b|zarar|nakit|gelir|\bnet\b|kasa/, 5]]) - (/ilerleme/.test(n) ? 6 : 0), run: (n, r) => A.profit(n, r) },
    { id: 'contracts', d: D, s: (n) => (/malzeme|stok|stog|depo/.test(n) && !/sozlesme/.test(n) ? 0 : W(n, [[/sozlesme|bitiyor|biten/, 6], [/sozlesme/, 4]])), run: () => A.contracts() },
    { id: 'machines', d: D, s: (n) => W(n, [[/makine|vinc|bakim|yakit|jenerator|ekskavator|pompa|forklift/, 7]]), run: (n, r) => A.machines(n, r) },
    { id: 'safety', d: D, s: (n) => W(n, [[/isg|guvenlik|kusur|eksik kart|kaza|baret|kalite|punch/, 7]]), run: () => A.safety() },
    { id: 'weather', d: D, s: (n) => W(n, [[/hava|yagmur|yagis|durdu|durma|is durma/, 6]]), run: (n, r) => A.weather(n, r) },
    { id: 'diary', d: D, s: (n) => W(n, [[/defter|yapilan is|bugun ne yap|dun ne yap/, 6]]), run: (n) => A.diary(n) },
    { id: 'expense', d: D, s: (n) => W(n, [[/harcama|gider|masraf|harcad|nereye/, 5], [/maliyet|demir|beton|nakliye|harc\b|ince|kaba/, 3], [/toplam|ne kadar/, 2], [/(hangi|en cok|en fazla).{0,25}(firma|tedarikci|taseron)|firmaya|firmalara|kime.{0,20}(odedik|odeme yaptik|verdik)/, 12]]), run: (n, r) => A.expense(n, r) },
    { id: 'summary', d: D, s: (n) => W(n, [[/ozet|durum|genel|nasil|rapor|ne var/, 4]]), run: () => A.summary() },
  ];

  const HARD = ['calc', 'cmd', 'todoadd', 'nlexp', 'nlstock', 'nlatt'];
  /* "borç ve alacak durumu" gibi birden çok konulu sorular: her parçanın en iyi niyeti farklıysa cevaplar birleştirilir */
  function multiAnswer(n, raw, orig, proj) {
    const parts = n.split(/ (?:ve|ile|bir de|ayrica|hem) /).map((x) => x.trim()).filter(Boolean); if (parts.length < 2 || parts.length > 3) return null;
    const picks = parts.map((p) => INTENTS.filter((it) => it.d && !HARD.includes(it.id)).map((it) => ({ it, s: it.s(p, p, p) })).sort((a, b) => b.s - a.s)[0]);
    if (picks.some((x) => !x || x.s < 5) || new Set(picks.map((x) => x.it.id)).size !== picks.length) return null;
    const r = parseRange(n), res = picks.map((x) => scoped(proj && proj.id, () => x.it.run(n, r, raw, orig))).filter(Boolean);
    return { html: res.map((a) => a.html).join('<hr class="ai-sep">'), links: uniqBy(res.flatMap((a) => a.links || []), 'label').slice(0, 4), actions: uniqBy(res.flatMap((a) => a.actions || []), 'label').slice(0, 4), chips: res[res.length - 1].chips || [] };
  }
  function core(n, raw, orig, ctx) {
    const r = parseRange(n), proj = findProj(n), out = (a, id, extra) => Object.assign({ intent: id, range: r }, extra || {}, a);
    const needsData = !SS.D.projects.length, words = n.split(' ').length;
    const rev = /kac (metre|m\b|cubuk|boy|adet)/.test(n) && /demir|donati|cubuk/.test(n) ? A.rebarRev(n) : null; if (rev) return out(rev, 'calc');
    const scored = INTENTS.map((it) => ({ it, s: it.s(n, raw, orig) })).filter((x) => x.s > 0).sort((a, b) => b.s - a.s), top = scored[0];
    const kb = T.searchKb(raw), kbS = kb.score || 0, info = /\b(nedir|ne demek|nasil|neden|nelerdir|ne ise yarar|hangisi|nelere dikkat|ne zaman|kac cm|kac gun|kac saat|zorunlu mu|gerekir mi)\b/.test(n) && !/\b(bugun|bu ay|bizim|bizde|stoklar|harcadik|kalan|santiyemiz)\b/.test(n);
    /* devam sorusu: "peki geçen ay?", "ya Hendek'te?" → önceki konuyu yeni dönem/şantiyeyle tekrarla */
    if (ctx && (ctx.intent || ctx.ent) && words <= 6 && (r || proj) && (/^(peki|ya|bir de|ayni|o zaman|onceki|bu sefer|simdi)\b/.test(n) || !top || top.s < 6)) {
      if (ctx.ent) { const w = SS.D.workers.find((x) => x.id === ctx.ent), f = SS.D.firms.find((x) => x.id === ctx.ent); if (w) return out(A.worker(n, r, w), 'entity', { ent: w.id }); if (f) return out(A.firm(n, r, f), 'entity', { ent: f.id }); }
      const it = INTENTS.find((x) => x.id === ctx.intent);
      if (it && !HARD.includes(it.id) && !(it.d && needsData)) { const a = scoped(proj && proj.id, () => it.run(ctx.n || n, r || ctx.range, raw, orig)); if (a) return out(a, it.id, { range: r || ctx.range }); }
    }
    /* varlık odaklı kısa sorular (firma / personel adı) — bilgi sorularında değil ("kalıp ne zaman sökülür?") */
    const ent = !info && !/^(merhaba|selam)/.test(n) && words <= 10 ? (findFirm(n) || findWorker(n)) : null;
    if (ent && !(top && top.s >= 20)) { if (needsData) return out(noProject(), 'noproj'); const isF = SS.D.firms.includes(ent);
      /* "Ahmet bugün geldi mi?" → o kişinin puantaj durumu */
      if (!isF && /\b(geldi|gelmedi|calisti|calisiyor|izinli|burada|sahada)\b/.test(n)) { const d = /\bdun/.test(n) ? U.addDays(U.today(), -1) : U.today(), c = C.attOf(d, ent.id); return out({ html: `<b>${esc(ent.name)}</b> — ${d === U.today() ? 'bugün' : 'dün'}: ${c ? `<b>${SS.C.att[c].label}</b> olarak işaretli.` : '<span class="wrn">puantajı henüz işaretlenmemiş.</span>'}`, actions: c ? [] : [act('Puantaj al', 'wf.today', {}, 'users')], links: [L('Puantaj', 'workforce')] }, 'entity', { ent: ent.id }); } return out(isF ? A.firm(n, r, ent) : A.worker(n, r, ent), 'entity', { ent: ent.id }); }
    if (info && kbS >= 4 && !(top && (HARD.includes(top.it.id) || top.s >= 14))) return out(A.kb(kb), 'kb', { score: kbS + 4 });
    if (!top || top.s < 3) {
      if (kbS >= 2) return out(A.kb(kb), 'kb', { score: kbS });
      const e = !needsData && A.entity(n); if (e) return out(e, 'entity');
      return out(A.unknown(raw, n), 'unknown');
    }
    if (kbS >= 5 && top.s < 14 && !HARD.includes(top.it.id)) return out(A.kb(kb), 'kb', { score: kbS + 2 });
    if (top.it.d && needsData) return out(noProject(), 'noproj');
    if (!HARD.includes(top.it.id) && top.s < 18) { const mu = multiAnswer(n, raw, orig, proj); if (mu) return out(mu, 'multi'); }
    const res = scoped(proj && proj.id, () => top.it.run(n, r, raw, orig));
    return res ? out(res, top.it.id, { score: top.s }) : out(A.unknown(raw, n), 'unknown');
  }
  /* Son çare: cümleyi kelime komşuluğuyla bütün olarak düzelten ortak motor (js/nlu.js) ve çizim bilgi bankası */
  let deepL = null, deepV = null;
  function deep(orig, ctx) {
    const X = window.SSNlu; if (!X) return null; const V = vocab();
    if (deepV !== V) { const g = { 1: [], 2: [], 3: [] }; V.forEach((p, w) => g[p].push(w)); deepL = X.lexicon([[TOPICS.flatMap((t) => t.q).join(' '), 3], [X.COMMON, 1], ...[1, 2, 3].map((p) => [g[p].join(' '), p])], TOPICS.flatMap((t) => t.q)); deepV = V; }
    const f = X.fix(orig, deepL); if (!f.changes.length) return null; const fn = wordNums(f.n), r = core(fn, fn, fn + (/\?/.test(orig) ? ' ?' : ''), ctx); if (r.intent === 'unknown') return null;
    r.html = `<span class="sub">Şunu anladım: ${esc(f.d)}</span><br>${r.html}`; r.fixed = fn; return r;
  }
  const know = (n, min, needDef) => { const k = SS.dwg && SS.dwg.know && !/\d/.test(n) ? SS.dwg.know(n) : null; return k && k.s >= min && (!needDef || k.def) ? { html: k.html, chips: k.chips, links: [L('Çizim Görüntüleyici', 'dwg')], intent: 'cizimbilgi', score: 9 } : null; };
  function answer(q, ctx) {
    const n = N(q), k = (T.searchKb(n).score || 0) < 4 && know(n, 0.8, true); if (k) return k;
    const r = answer1(q, ctx); return r.intent !== 'unknown' ? r : deep(String(q || '').trim(), ctx) || know(n, 0.6) || r;
  }
  function answer1(q, ctx) {
    const orig = String(q || '').trim();
    const raw = orig.replace(/²/g, '2').replace(/³/g, '3').replace(/₺\s*(\d[\d.,]*)/g, '$1 tl').replace(/(\d[\d.,]*)\s*₺/g, '$1 tl').replace(/(\d),(\d)/g, '$1.$2');
    const n = wordNums(N(raw)), res = core(n, raw, orig, ctx);
    /* yazım hatalarını düzeltilmiş hâliyle de dene; düzeltme daha iyi anlaşılıyorsa onu kullan */
    const fx = fixTypos(n); if (!fx.changes.length) return res;
    const fn = wordNums(fx.n), r2 = core(fn, fn, fn + (/\?/.test(orig) ? ' ?' : ''), ctx), weak = res.intent === 'unknown' || (res.score != null && res.score < 6);
    const better = r2.intent !== 'unknown' && (weak ? res.intent === 'unknown' || (r2.score || 99) > (res.score || 0) || (fx.entityHit && (r2.score || 99) >= (res.score || 0)) : r2.score != null && res.score != null && (r2.score > res.score + 3 || (fx.entityHit && r2.score >= res.score)));
    if (!better) return res.intent === 'unknown' && r2.intent === 'unknown' ? r2 : res;
    r2.html = `<span class="sub">${fx.changes.slice(0, 4).map(([x, y]) => `“${esc(x)}” → “${esc(y)}”`).join(', ')} olarak anladım.</span><br>${r2.html}`;
    r2.fixed = fn;
    return r2;
  }
  SS.ai = { answer, calcFromText };
  /* Yeni modüllerin niyetleri js/views/ai-plus.js içinde eklenir */
  SS.aiKit = { A, INTENTS, HARD, W, tbl, L, act, ul, parseDate, isAsk, findWorker, findFirm, findProj, defPid, N };
  /* Hafta sonuna doğru (cuma/cumartesi) haftalık raporu hatırlat; rapor bu hafta hazırlandıysa susar */
  const weekKey = () => U.addDays(U.today(), -((U.dow(U.today()) + 6) % 7));
  C.alertHooks.push((out, today) => {
    const d = U.dow(today); if ((d !== 5 && d !== 6) || SS.cfg.lastWeekly === weekKey() || !C.projects().some((p) => p.status === 'active')) return;
    out.push({ mod: 'ai', level: 'info', icon: 'send', title: 'Haftalık raporu paylaşın', text: 'Şantiye AI son 7 günün raporunu WhatsApp’a hazır hâle getirir', route: 'ai/q/' + encodeURIComponent('Haftalık rapor hazırla') });
  });

  const TOPICS = [
    { g: 'Günlük', q: ['Bugün ne yapmalıyım?', 'Genel durum özeti ver', 'Bugün sahada kaç kişi var?', 'Açık görevlerim neler?'] },
    { g: 'Finans', q: ['Kime ne kadar borcumuz var?', 'Bu ay en çok nereye harcadık?', 'Geciken taksitler neler?', 'Önümüzdeki 30 günde nakit durumu nasıl?', 'Bütçeyi aşar mıyız?', 'Bu ay maaş toplamı ne kadar?'] },
    { g: 'Stok & satın alma', q: ['Kritik stoklar hangileri?', 'Çimento stoğu ne kadar kaldı?', 'Ne sipariş vermeliyim?', 'Bekleyen siparişler neler?'] },
    { g: 'Saha', q: ['Şantiye takvime göre nasıl gidiyor?', 'İSG durumu nasıl?', 'Bekleyen beton numuneleri', 'Bakım zamanı gelen makineler', 'Yarın hava nasıl, beton dökülür mü?', 'Son 15 günlük toplam işçilik maliyetimiz nedir?'] },
    { g: 'Hesaplama', q: ['12x8 m 20 cm döşeme kaç m³ beton?', 'Ø16 demirden 500 metre kaç kg?', '120 m² 13,5\'luk tuğla duvar kaç adet?', '400 m² iki kat boya kaç litre?', '30x20 m 3 m derinlik hafriyat kaç sefer?', 'KDV hariç 85000 TL'] },
    { g: 'Bilgi', q: ['Beton kürü nasıl yapılır?', 'C25/30 ne demek?', 'İş kazası nasıl bildirilir?', 'Hangi KKD zorunlu?', 'Hakediş kesintileri nelerdir?'] },
    { g: 'Yazarak kayıt (onaylayınca işlenir)', q: ['Bugün 50 torba çimento geldi', 'Nakliyeye 12.000 TL ödedim', 'Herkes bugün tam gün çalıştı', '20 torba çimento kullandık', 'Yarın için görev ekle: iskele kontrolü'] },
    { g: 'Analiz', q: ['Haftalık rapor hazırla', 'Şantiyeleri karşılaştır', 'Mükerrer kayıt var mı?', 'Çimento fiyatı arttı mı?', 'Hakediş durumu', 'Bu ay kaç m³ beton döktük?', 'En çok devamsızlık yapan kim?', 'Bu ay kim ne kadar avans aldı?', 'Borç ve alacak durumu'] },
    { g: 'Komut', q: ['Harcama ekle', 'Puantaj al', 'Beton dökümü ekle', 'Avans ver'] },
  ];

  /* ---------- sohbet durumu ve kalıcılık ---------- */
  const KEY = 'santiyesefi.ai.v1';
  let mid = 0; const newId = () => 'm' + Date.now().toString(36) + (++mid);
  const load = () => { try { const a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; } };
  const persist = (s) => { try { localStorage.setItem(KEY, JSON.stringify(s.msgs.slice(-40))); } catch (e) { /* depolama dolu olabilir */ } };
  const S = () => { const s = ui.vs('ai', { msgs: null, pending: 0, ctx: null, chain: Promise.resolve(), chips: null }); if (!s.msgs) s.msgs = load(); return s; };
  SS.ai.clearHistory = () => { try { localStorage.removeItem(KEY); } catch (e) { /* */ } if (SS.vs.ai) { SS.vs.ai.msgs = null; SS.vs.ai.ctx = null; SS.vs.ai.chips = null; } };

  const welcome = () => {
    const nm = esc(SS.cfg.user || 'Şef'); const has = SS.D.projects.length;
    return { id: newId(), me: false, html: has ? `Merhaba <b>${nm}</b>! Ben Şantiye AI. Harcamalarınızı, stoklarınızı, puantajınızı, borç-alacağınızı, satışlarınızı, beton numunelerinizi ve ilerlemenizi <b>uygulamadaki gerçek verilerle</b> analiz ederim; ayrıca metraj hesabı yapar, saha sorularınızı yanıtlarım. “50 torba çimento geldi” gibi yazarak da kayıt girebilirsiniz — onaylamadan hiçbir şey kaydetmem. Mikrofon düğmesiyle sesli de konuşabilirsiniz.` : `Merhaba <b>${nm}</b>, tanıştığımıza memnun oldum! Ben Şantiye AI. Şantiyenizi ekleyip veri girmeye başladığınızda harcama, stok, puantaj ve borç-alacak durumunuzu gerçek rakamlarla yorumlarım. Şimdilik hesap ve saha bilgisi sorularını hemen yanıtlayabilirim.`, links: [], actions: has ? [] : [act('İlk şantiyemi ekle', 'proj.new', {}, 'building')], chips: has ? null : ['12x8 m 20 cm döşeme kaç m³ beton?', 'Beton kürü nasıl yapılır?', 'Hangi KKD zorunlu?'] };
  };

  /* ---------- işleme ve çizim ---------- */
  /* Kayıt öneren düğmeler: işlendiyse (sayfa yenilense bile) pasif gösterilir → çift kayıt olmaz */
  const SAVE_ACTS = ['ai.saveExp', 'ai.payExp', 'ai.saveMove', 'ai.saveAtt', 'ai.addTodo'];
  const btn = (a, done) => `<button class="btn sm soft" data-action="ai.act" data-act="${esc(a.action)}" ${Object.entries(a.data || {}).map(([k, v]) => `data-${k}="${esc(v)}"`).join(' ')}${done && SAVE_ACTS.includes(a.action) ? ' disabled data-done="1"' : ''}>${I(a.icon || 'plus')}${esc(a.label)}</button>`;
  const lnk = (l) => `<a class="btn sm" href="#/${l.route}">${I('chevR')}${esc(l.label)}</a>`;
  const msgHtml = (m, fresh) => m.me ? `<div class="msg me ${fresh ? 'new' : ''}"><div class="bub">${esc(m.text)}</div></div>`
    : `<div class="msg bot ${fresh ? 'new' : ''}"><span class="av kpi-ic">${I('sparkles')}</span><div class="bub">${m.html}${(m.actions || []).length || (m.links || []).length || m.share ? `<div class="ai-links">${m.share ? `<button class="btn sm primary" data-action="ai.share" data-mid="${m.id}">${I('send')}Paylaş (WhatsApp)</button><button class="btn sm" data-action="ai.copy" data-mid="${m.id}">${I('copy')}Kopyala</button>` : ''}${(m.actions || []).map((a) => btn(a, m.done)).join('')}${(m.links || []).map(lnk).join('')}</div>` : ''}${m.done ? `<div class="sub" style="margin-top:6px">${I('check')} ${esc(m.done)}</div>` : ''}<div class="ai-tools"><button data-action="ai.copy" data-mid="${m.id}" title="Kopyala" aria-label="Kopyala">${I('copy')}</button><button data-action="ai.share" data-mid="${m.id}" title="Paylaş" aria-label="Paylaş">${I('send')}</button>${m.askCloud && SS.aiCloud && SS.aiCloud.on() ? `<button class="ai-cloud" data-action="ai.cloud" data-q="${esc(m.askCloud)}">${I('sparkles')}Yapay zekâya sor</button>` : ''}</div></div></div>`;
  const typingHtml = `<div class="msg bot" id="aiTyping"><span class="av kpi-ic">${I('sparkles')}</span><div class="bub"><span class="typing"><i></i><i></i><i></i></span></div></div>`;
  const scrollEl = () => document.getElementById('chatScroll');
  const scrollDown = () => requestAnimationFrame(() => { const el = scrollEl(); if (el) el.scrollTop = el.scrollHeight; });
  function chatHtml() { const s = S(); if (!s.msgs.length) { s.msgs.push(welcome()); persist(s); } return `<div class="chat-scroll" id="chatScroll">${s.msgs.map((m) => msgHtml(m, false)).join('')}${s.pending > 0 ? typingHtml : ''}</div>`; }
  function setTyping(on) { const el = scrollEl(); if (!el) return; const t = document.getElementById('aiTyping'); if (on && !t) el.insertAdjacentHTML('beforeend', typingHtml); if (!on && t) t.remove(); }
  function pushMsg(m) { const s = S(); m.id = m.id || newId(); s.msgs.push(m); persist(s); const el = scrollEl(); if (el) { const t = document.getElementById('aiTyping'); if (t) t.remove(); el.insertAdjacentHTML('beforeend', msgHtml(m, true) + (s.pending > 0 ? typingHtml : '')); scrollDown(); } }
  function chipsHtml() { const s = S(), list = s.chips && s.chips.length ? s.chips : U.uniq(TOPICS.flatMap((t) => t.q.slice(0, 2))).sort(() => 0.5 - Math.random()).slice(0, 5); s.chips = list; return list.slice(0, 5).map((c) => `<button class="chip" data-action="ai.ask" data-q="${esc(c)}">${esc(c)}</button>`).join(''); }
  function setChips(list) { const s = S(); s.chips = list && list.length ? list : null; const el = document.getElementById('aiChips'); if (el) el.innerHTML = chipsHtml(); }

  const delay = (ms) => new Promise((r) => setTimeout(r, ms));
  /* Mesaj gönderme: hiçbir zaman "meşgul" kilidi yoktur; cevaplar sıraya girer, sayaç try/finally ile garanti sıfırlanır. */
  function send(text, cloud) {
    text = String(text || '').trim().slice(0, 500); if (!text) return;
    const s = S(); pushMsg({ me: true, text }); s.pending++; setTyping(true); scrollDown();
    s.chain = s.chain.then(async () => {
      try {
        const K = SS.aiCloud, on = !!(K && K.on());
        if (!cloud) await delay(260 + Math.min(340, text.length * 6));
        let a; try { a = cloud ? await K.ask(text, s.msgs) : answer(text, s.ctx);
          if (on && a.intent === 'unknown') { if ((K.state || {}).consent) a = await K.ask(text, s.msgs); else a.askCloud = text; } else if (on && !cloud && a.intent !== 'error') a.askCloud = text; } catch (e) { console.error(e); a = { html: 'Bu analiz sırasında bir hata oluştu, tekrar dener misiniz? <span class="sub">(' + esc(e.message) + ')</span>', intent: 'error' }; }
        if (!['unknown', 'error', 'multi', 'cloud'].includes(a.intent)) s.ctx = { intent: a.intent, n: a.fixed || N(text), range: a.range, ent: a.ent };
        s.pending = Math.max(0, s.pending - 1);
        pushMsg(Object.assign({ me: false }, a)); setChips(a.chips); SS.sound.pop();
      } catch (e) { console.error(e); s.pending = 0; setTyping(false); }
    });
  }
  SS.ai.send = send; SS.ai.sendCloud = (q) => send(q, true);

  const htmlToText = (h) => { const d = document.createElement('div'); d.innerHTML = String(h).replace(/<li>/gi, '• ').replace(/<hr[^>]*>/gi, '\n———\n').replace(/<br\s*\/?>/gi, '\n').replace(/<\/(tr|li|p|div)>/gi, '\n').replace(/<\/t[dh]>/gi, '  '); return d.textContent.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(); };
  const getMsg = (id) => S().msgs.find((m) => m.id === id);
  SS.actions['ai.ask'] = (el) => { send(el.dataset.q); const f = document.querySelector('[data-ai-form] input'); if (f && matchMedia('(pointer:fine)').matches) f.focus(); };
  SS.actions['ai.act'] = (el) => { const a = el.dataset.act, fn = SS.actions[a]; if (!fn) return; if (ui.NEEDS_PROJECT.has(a) && !SS.D.projects.length) { ui.toast('Önce ilk şantiyenizi ekleyin', 'info'); return SS.actions['proj.new'](); } fn(el); };
  SS.actions['ai.copy'] = (el) => { const m = getMsg(el.dataset.mid); if (!m) return; try { navigator.clipboard.writeText(htmlToText(m.html)).then(() => ui.toast('Cevap kopyalandı')); } catch (e) { ui.toast('Kopyalanamadı', 'bad'); } };
  SS.actions['ai.share'] = (el) => { const m = getMsg(el.dataset.mid); if (!m) return; const t = `E-Sefim · ${U.fmtDate(U.today())}\n\n` + htmlToText(m.html); if (navigator.share) navigator.share({ text: t }).catch(() => {}); else if (!ui.isApp()) window.open('https://wa.me/?text=' + encodeURIComponent(t), '_blank', 'noopener'); else { try { navigator.clipboard.writeText(t); ui.toast('Cevap kopyalandı'); } catch (e) { /* */ } } };
  SS.actions['ai.tel'] = (el) => { location.href = 'tel:' + String(el.dataset.tel).replace(/\s/g, ''); };
  SS.actions['ai.clear'] = () => { SS.ai.clearHistory(); ui.rerender(); ui.toast('Sohbet temizlendi', 'info'); };
  SS.actions['ai.topics'] = () => ui.sheet({ title: 'Neler sorabilirim?', noFocus: true, body: `<div class="topics">${TOPICS.map((t) => `<div><h4>${t.g}</h4><div class="chips">${t.q.map((q) => `<button class="chip" data-action="ai.ask" data-q="${esc(q)}" data-sheet-close>${esc(q)}</button>`).join('')}</div></div>`).join('')}</div>` });
  SS.actions['ai.addTodo'] = (el) => {
    if (el.dataset.done) return; const p = C.active() !== 'all' ? C.active() : (SS.D.projects[0] || {}).id || '';
    SS.store.add('todos', { projectId: p, title: el.dataset.title, due: el.dataset.due || '', priority: 'Orta', status: 'Açık', created: U.today(), note: '', assignee: '' }, 'k'); doneBtn(el, 'Eklendi'); ui.toast('Görev eklendi');
  };
  /* Şantiye AI'nın önerdiği kayıtları onaylanınca işler (düğme bir kez çalışır) */
  const doneBtn = (el, t = 'Kaydedildi') => { el.dataset.done = '1'; el.disabled = true; el.innerHTML = I('check') + t;
    const mb = el.closest('.bub'), mid = mb && mb.querySelector('.ai-tools [data-mid]'), msg = mid && getMsg(mid.dataset.mid); if (msg) { msg.done = `${t} · ${new Date().toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}`; persist(S()); } const box = el.closest('.ai-links'); if (box) box.querySelectorAll('[data-act="ai.saveExp"],[data-act="ai.payExp"],[data-act="ai.saveMove"],[data-act="ai.saveAtt"]').forEach((b) => { if (b !== el) b.disabled = true; }); ui.refreshBadges(); };
  Object.assign(SS.aiKit, { TOPICS, SAVE_ACTS, done: (...a) => doneBtn(...a) });
  const parseJ = (el) => { try { return JSON.parse(el.dataset.json || 'null'); } catch (e) { return null; } };
  SS.actions['ai.saveExp'] = (el) => {
    const r = parseJ(el); if (el.dataset.done || !r) return; if (!SS.store.find('projects', r.projectId)) return ui.toast('Şantiye bulunamadı; formdan seçin', 'bad');
    const d = { projectId: r.projectId, date: r.date, category: r.category, amount: r.amount, desc: r.desc, firmId: r.firmId || '', status: r.status, source: 'ai' };
    if (r.status === 'Ödendi') d.paidDate = r.date; else { d.dueDate = r.dueDate || U.addDays(r.date, 30); d.paidDate = ''; }
    SS.store.add('expenses', d, 'e'); doneBtn(el); ui.toast(`Harcama kaydedildi · ${U.money(r.amount)}`);
  };
  SS.actions['ai.payExp'] = (el) => { const e = SS.store.find('expenses', el.dataset.id); if (el.dataset.done || !e) return; SS.store.upd('expenses', e.id, { status: 'Ödendi', paidDate: U.today() }); doneBtn(el, 'Ödendi işaretlendi'); ui.toast('Borç ödendi olarak işaretlendi'); };
  SS.actions['ai.saveMove'] = (el) => {
    const r = parseJ(el); if (el.dataset.done || !r) return; const m = SS.store.find('materials', r.materialId); if (!m) return ui.toast('Malzeme bulunamadı', 'bad');
    if (r.type === 'cikis' && r.qty > C.stock(m) + 1e-9) return ui.toast(`Stok yetersiz — mevcut ${U.num(C.stock(m), 1)} ${esc(m.unit)}`, 'bad');
    const d = { materialId: m.id, projectId: m.projectId, type: r.type, qty: r.qty, date: r.date, price: r.price || m.price || 0 };
    if (r.type === 'giris') Object.assign(d, { waybill: r.waybill || '', firmId: r.firmId || '', area: '' }); else Object.assign(d, { area: r.area || 'Genel', note: r.note || '' });
    SS.store.add('movements', d, 'm'); if (r.type === 'giris' && r.price > 0) m.price = r.price;
    if (r.type === 'giris' && r.amount > 0) SS.store.add('expenses', Object.assign({ projectId: m.projectId, date: r.date, category: matCat(m), desc: `${m.name} – ${U.num(r.qty, r.qty % 1 ? 2 : 0)} ${m.unit}${r.waybill ? ' (' + r.waybill + ')' : ''}`, firmId: r.firmId || '', amount: r.amount, status: r.expStatus, source: 'stok' }, r.expStatus === 'Ödendi' ? { paidDate: r.date } : { dueDate: U.addDays(r.date, 30), paidDate: '' }), 'e');
    SS.store.save(); doneBtn(el); const s = C.stock(m);
    ui.toast(`${esc(m.name)} ${r.type === 'giris' ? 'girişi' : 'çıkışı'} kaydedildi · stok ${U.num(s, 1)} ${esc(m.unit)}`);
    if (m.critical > 0 && s <= m.critical) setTimeout(() => ui.toast(`${esc(m.name)} kritik seviyenin altında!`, 'bad'), 700);
  };
  SS.actions['ai.saveAtt'] = (el) => {
    const r = parseJ(el); if (el.dataset.done || !r || !r.map) return; const day = (SS.D.attendance[r.date] = SS.D.attendance[r.date] || {});
    Object.entries(r.map).forEach(([w, c]) => { if (SS.C.att[c] && SS.D.workers.some((x) => x.id === w)) day[w] = c; });
    SS.store.save(); doneBtn(el, 'Puantaj işlendi'); ui.toast(`${Object.keys(r.map).length} kişinin puantajı işlendi`);
  };
  SS.actions['ai.mkOrders'] = () => {
    const list = C.scope('materials').map((m) => { const s = C.stock(m), u = C.usage(m); return { m, need: Math.max(0, Math.ceil(u * 14 + (m.critical || 0) - s)), s }; }).filter((x) => x.need > 0 && ((x.m.critical > 0 && x.s <= x.m.critical) || C.daysLeft(x.m) <= 10)); let n = 0;
    list.forEach((x) => { if (SS.D.orders.some((o) => o.materialId === x.m.id && !['Teslim', 'İptal'].includes(o.status))) return; SS.store.add('orders', { projectId: x.m.projectId, no: C.nextOrderNo(), item: x.m.name, materialId: x.m.id, qty: x.need, unit: x.m.unit, firmId: '', price: x.m.price || 0, needBy: U.addDays(U.today(), 3), status: 'Talep', priority: x.m.critical > 0 && x.s <= x.m.critical ? 'Yüksek' : 'Orta', requestedBy: SS.cfg.user, date: U.today(), note: 'Şantiye AI önerisi' }, 'o'); n++; });
    ui.toast(n ? `${n} talep oluşturuldu` : 'Bekleyen siparişleri olmayan acil kalem yok', n ? 'ok' : 'info'); if (n) ui.go('orders');
  };

  /* ---------- sesli giriş ---------- */
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition; let rec = null;
  SS.actions['ai.mic'] = (el) => {
    const inp = document.querySelector('[data-ai-form] input'); if (!SR) { ui.toast('Bu tarayıcı sesli girişi desteklemiyor', 'info'); return; }
    if (rec) { try { rec.stop(); } catch (e) { /* */ } return; }
    try { rec = new SR(); rec.lang = 'tr-TR'; rec.interimResults = true; rec.maxAlternatives = 1; } catch (e) { ui.toast('Mikrofon başlatılamadı', 'bad'); rec = null; return; }
    let final = ''; el.classList.add('on');
    rec.onresult = (ev) => { let t = ''; for (let i = 0; i < ev.results.length; i++) { t += ev.results[i][0].transcript; if (ev.results[i].isFinal) final = t; } if (inp) inp.value = t; };
    rec.onerror = (ev) => { if (ev.error === 'not-allowed' || ev.error === 'service-not-allowed') ui.toast('Mikrofon izni verilmedi', 'bad'); else if (ev.error !== 'aborted' && ev.error !== 'no-speech') ui.toast('Ses algılanamadı', 'info'); };
    rec.onend = () => { el.classList.remove('on'); rec = null; const v = (inp && inp.value.trim()) || final; if (v) { send(v); if (inp) inp.value = ''; } };
    try { rec.start(); } catch (e) { el.classList.remove('on'); rec = null; }
  };

  /* ---------- arayüz ---------- */
  SS.views.ai = {
    title: 'Şantiye AI',
    render() {
      S(); const ins = C.insights();
      return `<div class="page ai-page">${ui.head({ title: 'Şantiye AI', sub: 'Verilerinizi analiz eden, hesap yapan ve saha sorularını yanıtlayan asistan', actions: `<span class="badge ok">${I('shield')}${SS.aiCloud && SS.aiCloud.on() ? 'İzniniz olmadan hiçbir veri yapay zekâya gitmez' : 'Yerel analiz · veriler cihazınızdan çıkmaz'}</span>` })}
        <div class="ai-grid"><div class="card chat"><div class="chat-head"><span class="av">${I('sparkles')}</span><div><b>Şantiye AI</b><small><i></i>Çevrimdışı çalışır</small></div><span class="grow"></span><button class="btn sm ghost" data-action="ai.topics">${I('list')}<span>Neler sorabilirim?</span></button><button class="icon-btn" data-action="ai.clear" title="Sohbeti temizle" aria-label="Sohbeti temizle">${I('trash')}</button></div>
          ${ui.region('ai-chat', chatHtml)}<div class="chips" id="aiChips">${chipsHtml()}</div>
          <form class="chat-in" data-ai-form autocomplete="off"><input type="text" name="q" maxlength="500" placeholder="Örn: Bugün ne yapmalıyım? / 12x8 m 20 cm döşeme kaç m³?" autocomplete="off" aria-label="Soru">${SR ? `<button class="btn" type="button" data-action="ai.mic" aria-label="Sesli soru" title="Sesli soru">${I('mic')}</button>` : ''}<button class="btn primary" type="submit" aria-label="Gönder">${I('send')}</button></form></div>
        <div class="ai-side stack"><div class="row between"><h3>Akıllı Öneriler</h3><span class="badge muted">${ins.length}</span></div><div class="ins-list">${ins.length ? ins.slice(0, 9).map((i) => `<div class="card ins-card ${i.level}"><span class="kpi-ic tone-${i.level === 'ok' ? 'ok' : i.level}">${I(i.icon)}</span><div><b>${esc(i.title)}</b><p>${esc(i.text)}</p><a href="#/${i.route}">İlgili modüle git ${I('chevR')}</a></div></div>`).join('') : '<div class="card pad">' + ui.empty('check', 'Her şey yolunda', SS.D.projects.length ? 'Şu an dikkat çeken bir durum yok.' : 'Şantiyenizi ekleyip veri girdikçe önerilerim burada görünür.') + '</div>'}</div></div></div></div>`;
    },
    /* #/ai/q/<soru> → soruyu doğrudan sorar (panodaki öneriler ve uyarılar buradan bağlanır) */
    mount(el, a, b) { scrollDown(); if (a === 'q' && b) { history.replaceState(null, '', '#/ai'); ui.current.params = []; setTimeout(() => send(b), 120); } },
  };
  document.addEventListener('submit', (e) => { const f = e.target.closest('[data-ai-form]'); if (!f) return; e.preventDefault(); const i = f.elements.q, v = i.value; i.value = ''; send(v); i.focus(); });
})();
