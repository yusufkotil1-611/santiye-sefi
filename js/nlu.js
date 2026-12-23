/* Yazı anlama motoru — bozuk yazılmış Türkçe cümleyi, sözlük ve kelime komşuluğu kullanarak doğru hâline getirir.
   "cizi alnı" → "çizim alanı", "kolnlari litsele" → "kolonları listele", "kolonbetonunekadar" → "kolon betonu ne kadar"
   DOM kullanmaz, internete çıkmaz; hem çizim asistanı hem Şantiye AI kullanır (globalThis.SSNlu). */
(function (root) {
  const X = {};
  const VOW = new Set('aeiou'), isV = (c) => VOW.has(c);
  const MAP = { ç: 'c', ğ: 'g', ı: 'i', ö: 'o', ş: 's', ü: 'u', â: 'a', î: 'i', û: 'u', é: 'e' };
  const fold = (s) => String(s || '').toLocaleLowerCase('tr').replace(/i̇/g, 'i').replace(/[øφ⌀]/g, ' fi ').replace(/[çğıöşüâîûé]/g, (c) => MAP[c]);
  /* cümle → sade harfler; ondalık virgül korunur, kesme işareti eki ayırır ("S101'in" → "s101 in") */
  X.norm = (s) => fold(s).replace(/[²]/g, '2').replace(/[³]/g, '3').replace(/(\d),(\d)/g, '$1.$2').replace(/([a-z])['’`´]([a-z])/g, '$1$2').replace(/[^a-z0-9+ /.-]/g, ' ')
    .replace(/([a-z])[./-]+(?=[a-z]|\s|$)/g, '$1 ').replace(/(^|\s)[./+-]+(?=\s|[a-z]|$)/g, '$1').replace(/\s+/g, ' ').trim();

  /* ---------- harf uzaklığı ---------- */
  const ADJ = (() => {
    const rows = ['qwertyuiopgu', 'asdfghjklsi', 'zxcvbnmoc'], m = {}, add = (a, b) => { if (!a || !b || a === b) return; (m[a] = m[a] || new Set()).add(b); (m[b] = m[b] || new Set()).add(a); };
    rows.forEach((r, k) => [...r].forEach((c, i) => { add(c, r[i + 1]); const d = rows[k + 1]; if (d) { add(c, d[i]); add(c, d[i - 1]); } })); return m;
  })();
  /* kulağa benzeyen harfler: "blan" / "plan", "tosheme", "sizim", "jizim" */
  const SOUND = new Set(['bp', 'pb', 'dt', 'td', 'gk', 'kg', 'cj', 'jc', 'cs', 'sc', 'sz', 'zs', 'vf', 'fv', 'mn', 'nm', 'gy', 'yg', 'ck', 'kc', 'ae', 'ea', 'iu', 'ui', 'ei', 'ie', 'ou', 'uo']);
  const sub = (a, b) => (a === b ? 0 : SOUND.has(a + b) ? 0.5 : isV(a) && isV(b) ? 0.65 : ADJ[a] && ADJ[a].has(b) ? 0.6 : 1);
  /* a: yazılan, w: sözlükteki. Dönen dizi: a'nın ilk i harfinin w'ye uzaklığı (ekler ayrıca denenir) */
  function dist(a, w, cap) {
    const m = a.length, k = w.length, out = new Array(m + 1).fill(99); let p2 = null, p = [0], c;
    for (let j = 1; j <= k; j++) p[j] = p[j - 1] + miss(w, j, k);
    out[0] = p[k];
    for (let i = 1; i <= m; i++) {
      const x = a[i - 1], ex = x === a[i - 2] ? 0.3 : isV(x) ? 0.75 : 0.95; c = [p[0] + ex]; let lo = c[0];
      for (let j = 1; j <= k; j++) {
        const y = w[j - 1]; let v = Math.min(p[j] + (x === y ? 0.35 : ex), c[j - 1] + miss(w, j, k), p[j - 1] + sub(x, y));
        if (p2 && i > 1 && j > 1 && x === w[j - 2] && a[i - 2] === y) v = Math.min(v, p2[j - 2] + 0.5);
        c[j] = v; if (v < lo) lo = v;
      }
      out[i] = c[k]; if (lo > cap) break; p2 = p; p = c;
    }
    if (a[0] !== w[0]) { const e = SOUND.has(a[0] + w[0]) ? 0.1 : 0.3; for (let i = 0; i <= m; i++) out[i] += e; }
    return out;
  }
  /* w'nin j. harfi yazılmamış: ünlü ve ikiz harf ucuz, sondaki harf (yarım kalmış kelime) orta */
  const miss = (w, j, k) => (w[j - 1] === w[j - 2] ? 0.3 : isV(w[j - 1]) ? 0.5 : w[j - 1] === 'g' || w[j - 1] === 'h' ? 0.7 : j === k ? 0.7 : 0.9);
  X.dist = (a, b) => dist(a, b, 99)[a.length];
  const skel = (w) => w.replace(/[aeiou]/g, '');

  /* ---------- ekler ---------- */
  const S1 = 'larinda|lerinde|larindaki|lerindeki|larindan|lerinden|larinin|lerinin|larina|lerine|larini|lerini|larin|lerin|lardan|lerden|larda|lerde|lara|lere|lari|leri|lar|ler|sindan|sinden|sinda|sinde|sindaki|sindeki|sinin|sunun|sina|sine|suna|sini|sunu|si|su|ndan|nden|nda|nde|ndaki|ndeki|nin|nun|na|ne|ni|nu|daki|deki|taki|teki|dan|den|tan|ten|da|de|ta|te|in|un|im|um|imiz|umuz|iniz|unuz|i|u|a|e|yi|yu|ya|ye|yla|yle|la|le|ki|li|lu|lik|luk|liklari|likleri|siz|suz|ci|cu|cisi|dir|tir|dur|tur|mi|mu|dik|duk|tik|tuk|di|du|ti|tu|iyor|uyor|yor|acak|ecek|mis|mus|ip|up|ce|ca|mak|mek|ma|me|mali|meli|an|en|sa|se|ken|arak|erek|ar|er|ir|ur|lim|sin|sun|siniz|misin|musun|abilir|ebilir|ilir|ulur|il|ul';
  const SUF0 = new RegExp('^(?:' + S1 + '|[mnr](?=$|[^aeiou])){1,3}$'), SFX = [...new Set(S1.split('|'))].filter((s) => s.length > 1 && s.length < 8);
  /* z eki, p harfiyle biten köke gelebilir mi? ("sayı+sı" olur, "say+sı" olmaz) */
  const sufOk = (p, z) => SUF0.test(z) && (isV(p) ? !/^[aeiu]/.test(z) : !/^(?:s[iu](?!z)|y[aeiu]|n|[mr](?:$|[^aeiu]))/.test(z));
  const NOSTEM = new Set('ben sen biz siz ama bir her ile hem hic icin cok bana ona onu ver'.split(' '));
  const hard = { p: 'b', c: 'c', t: 'd', k: 'g' };   // ünsüz yumuşaması: ölçek → ölçeği

  /* ---------- sözlük ---------- */
  const SMALL = new Set('ne mi mu bu su o ve de da ki en cm mm km kg m m2 m3 ha on iki uc dort bes alti ya hem ile icin kac var yok ver al ac git bul say gor yer yap yaz sil cok az son ilk ust alt sol sag ara bak tam tum her bir hic ama ben sen biz siz ona onu ton lt tl kod kot aks kat oda boy en cap hol wc sap pvc dwg dxf pdf not renk fi iyi evet olur kim gun ay yil hala bile'.split(' '));
  const ABBR = { slm: 'selam', mrb: 'merhaba', mrhb: 'merhaba', nbr: 'naber', tsk: 'teşekkür', tskler: 'teşekkürler', tmm: 'tamam', nrde: 'nerede', nerd: 'nerede', nrd: 'nerede', nerde: 'nerede', nrdedir: 'nerede', nsl: 'nasıl', nasi: 'nasıl', kdr: 'kadar', kadr: 'kadar', kc: 'kaç', kactane: 'kaç tane', nekadar: 'ne kadar', nkdr: 'ne kadar', nekadr: 'ne kadar', nekdar: 'ne kadar', nkadar: 'ne kadar', ndemek: 'ne demek', vr: 'var', vrmi: 'var mı', varmi: 'var mı', yokmu: 'yok mu', nekdr: 'ne kadar', ndr: 'nedir', bi: 'bir', bisey: 'bir şey', bisi: 'bir şey', hrsy: 'her şey', hersey: 'her şey', metrkare: 'metrekare', mkare: 'metrekare', mtul: 'metretül', bana: 'bana', gster: 'göster', gstr: 'göster', lste: 'liste', ltfn: 'lütfen', lutfn: 'lütfen', pls: 'lütfen', tsklr: 'teşekkürler', knk: '', kanka: '', abi: '', abicim: '', hocam: '', usta: '', ustam: '', sefim: '', lan: '', ya: '', yaw: '', yav: '', hacim: 'hacim' };
  const ORD = { birinci: 1, ikinci: 2, ucuncu: 3, dorduncu: 4, besinci: 5, altinci: 6, yedinci: 7, sekizinci: 8, dokuzuncu: 9, onuncu: 10 }, CARD = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10 };
  const split = (s) => fold(s).replace(/[^a-z0-9]+/g, ' ').trim().split(' ');
  /* words: [[metin, öncelik]…] (Türkçe yazılmış), phrases: doğru cümle örnekleri → hangi kelimelerin yan yana geldiği öğrenilir */
  X.lexicon = (words, phrases = []) => {
    const L = { V: new Map(), B: new Map(), bc: new Map(), sc: new Map() };
    L.add = (text, p) => { const raw = String(text || '').toLocaleLowerCase('tr').split(/[^a-zçğıöşüâîûéwq0-9]+/); raw.forEach((d) => { const w = fold(d); if (w.length < 3 || w.length > 22 || /\d/.test(w)) return; const o = L.V.get(w); if (!o) L.V.set(w, { p, d }); else if (o.p < p) o.p = p; }); L.bc.clear(); L.sc.clear(); return L; };
    L.learn = (list) => { list.forEach((t) => { const s = split(t).map((w) => stem(w, L)); for (let i = 1; i < s.length; i++) { const k = s[i - 1] + ' ' + s[i]; L.B.set(k, (L.B.get(k) || 0) + 1); } }); return L; };
    words.forEach(([t, p]) => L.add(t, p)); phrases.forEach((t) => L.add(t, 3)); L.learn(phrases); return L;
  };
  /* kelimenin sözlükteki kökü; bilinmiyorsa kendisi */
  function stem(t, L) {
    if (L.sc.has(t)) return L.sc.get(t); let r = null;
    if (L.V.has(t) || SMALL.has(t)) r = t; else for (let i = t.length - 1; i >= 3 && !r; i--) { const a = t.slice(0, i), z = t.slice(i); if (!sufOk(a[i - 1], z) || NOSTEM.has(a)) continue; if (i === 3 ? SMALL.has(a) || (L.V.has(a) && L.V.get(a).p >= 3) : L.V.has(a)) r = a; else if (i > 3 && 'bcdg'.includes(a[i - 1]) && isV(z[0])) { const h = Object.keys(hard).find((k) => hard[k] === a[i - 1]), b = a.slice(0, -1) + h; if (L.V.has(b)) r = b; } }
    L.sc.set(t, r || t); return r || t;
  }
  const known = (t, L) => L.V.has(t) || SMALL.has(t) || stem(t, L) !== t;
  X.stem = stem; X.known = known;
  const harmony = (d, suf) => { let v = [...d].reverse().find((c) => 'aeıioöuü'.includes(c)) || 'a'; return [...suf].map((c) => { if (c === 'i') c = 'aıou'.includes(v) ? 'ı' : 'i'; else if (c === 'u') c = 'öüei'.includes(v) ? 'ü' : 'u'; if ('aeıioöuü'.includes(c)) v = c; return c; }).join(''); };
  const spell = (t, L) => { const o = L.V.get(t); if (o) return o.d; const s = stem(t, L), q = L.V.get(s); if (!q) return t; const tail = t.slice(s.length), soft = t.slice(0, s.length) !== s; let d = q.d; if (soft) d = d.slice(0, -1) + ({ k: 'ğ', p: 'b', ç: 'c', t: 'd' }[d[d.length - 1]] || t[s.length - 1]); return d + harmony(d, tail); };
  const lim = (n) => (n <= 3 ? 0.62 : n === 4 ? 1.1 : n <= 6 ? 1.75 : n <= 9 ? 2.4 : 3);

  /* ---------- tek kelime için adaylar: [{ w, c }] ---------- */
  function best(t, L) {
    if (L.bc.has(t)) return L.bc.get(t); const o = new Map(), put = (w, c, p) => { const s = c - 0.07 * p, q = o.get(w); if (!q || s < q.s) o.set(w, { w, c, s }); }, bare = !/[aeiou]/.test(t), tl = t.length;
    const cut = []; for (let i = Math.max(3, tl - 8); i < tl; i++) { const z = t.slice(i); if (SUF0.test(z)) cut.push([i, z, 0.08]); else if (z.length > 1) { let b = null; for (const s of SFX) { if (Math.abs(s.length - z.length) > 2 || s.length < 3) continue; const d = dist(z, s, 1.1)[z.length]; if (d <= 1.05 && (!b || d < b[1])) b = [s, d]; } if (b) cut.push([i, b[0], b[1] + 0.12]); } }
    L.V.forEach(({ p }, w) => {
      const k = w.length;
      if (bare) { const s = skel(w); if (s === t) put(w, 0.4 + 0.05 * (k - tl), p); else if (tl >= 3 && s.length > tl && s.length - tl <= 2 && s.startsWith(t)) put(w, 0.8 + 0.3 * (s.length - tl), p); else if (tl >= 4 && s + 'lr' === t) put(w + (/[aou][^aeiou]*$/.test(w) ? 'lar' : 'ler'), 0.6, p); return; }
      if (k - tl > 4 || (k === 3 && tl > 5)) return; const mx = lim(k), d = dist(t, w, mx + 0.4);
      if (d[tl] <= mx && (tl > 3 || d[tl] <= 0.95)) put(w, d[tl] + (tl === 3 && d[tl] > 0.62 ? 0.35 : 0), p);
      if (k >= 4) for (const [i, z, e] of cut) if (Math.abs(i - k) <= 3 && d[i] <= Math.min(mx, 1.8) && d[i] + e <= mx + 0.25) { if (!sufOk(w[k - 1], z)) continue; put(w + suit(w, z), d[i] + e, p); }
    });
    const r = [...o.values()].sort((a, b) => a.s - b.s).slice(0, 7); if (L.bc.size > 4000) L.bc.clear(); L.bc.set(t, r); return r;
  }
  /* ekin ünlüleri köke uyar: kolon + "ler" → "lar" */
  function suit(w, z) { const v = [...w].reverse().find(isV), back = v === 'a' || v === 'o' || (v === 'u' && !/^(?:olcu|goru|yuk)/.test(w)); return z.replace(/^l[ae]r/, v === 'i' || v === 'u' ? 'l' + z[1] + 'r' : back ? 'lar' : 'ler'); }
  X.best = best;
  /* bitişik yazılmış cümle: "kolonbetonunekadar" */
  function segment(t, L) {
    const n = t.length, D = new Array(n + 1).fill(null); D[0] = { c: 0, w: [] };
    for (let i = 0; i < n; i++) if (D[i]) for (let j = i + 2; j <= n; j++) { const s = t.slice(i, j); if (s.length < 3 ? !/^(ne|mi|mu|bu|ve|en|de|da)$/.test(s) : !known(s, L) || (s.length === 3 && !L.V.has(s) && !SMALL.has(s))) continue; const c = D[i].c + 0.35 + (s.length < 3 ? 0.1 : s.length === 3 ? 0.2 : 0) + (L.V.has(s) || SMALL.has(s) ? 0 : 0.5); if (!D[j] || c < D[j].c) D[j] = { c, w: [...D[i].w, s] }; }
    return D[n] && D[n].w.length > 1 && D[n].w.length < 7 ? D[n] : null;
  }

  /* ---------- cümle ---------- */
  const CODE = /^(?:[a-z]{1,3}-?\d{1,4}[a-z]?|\d.*)$/, LEET = { 0: 'o', 1: 'i', 3: 'e', 4: 'a', 5: 's' };
  function tokens(s) {
    const o = []; X.norm(s).split(' ').forEach((t) => {
      if (!t) return; if (/^[a-z]+\d[a-z\d]*[a-z]$/.test(t) && !CODE.test(t)) t = t.replace(/[01345]/g, (c) => LEET[c]);
      let m = t.match(/^(\d{1,2})[.]?((?:inci|nci|uncu|ncu|ci|cu)?)(k[a-z]{1,6})$/); if (m && !/^(kg|km|kn)/.test(m[3])) { o.push(m[1] + '.', m[3]); return; }   // "2.kta", "1kat"
      m = t.match(/^(\d+)[.]?(?:inci|nci|uncu|ncu)$/); if (m) { o.push(m[1] + '.'); return; }
      m = t.match(/^([a-z]{4,})(\d+)$/); if (m) { o.push(m[1], m[2]); return; }   // "kolon101"
      o.push(t.replace(/([a-z])\1{2,}/g, '$1'));
    }); return o;
  }
  X.tokens = tokens;
  /* Döner: { n: sade düzeltilmiş cümle, d: Türkçe harfli hâli, changes: [[yazılan, anlaşılan]], cost } */
  X.fix = (text, L, o = {}) => {
    const T = tokens(text), N = T.length, opt = (t) => {
      if (/\d/.test(t)) return [{ w: [t], c: 0 }]; if (L.V.has(t) || (SMALL.has(t) && t !== 'ya')) return [{ w: [t], c: 0 }];
      if (o.keep && o.keep(t)) return [{ w: [t], c: 0 }];
      if (ABBR[t] != null) return [{ w: split(ABBR[t]).filter(Boolean), c: ABBR[t] ? 0.2 : 0 }];
      const r = []; let st = stem(t, L); if (st === t) { const ph = t.replace(/sh/g, 's').replace(/ch/g, 'c').replace(/w/g, 'v').replace(/q/g, 'k').replace(/x/g, 'ks'); if (ph !== t) { if (known(ph, L)) return [{ w: [ph], c: 0.1 }]; r.alt = best(ph, L); } const dd = t.replace(/(.)\1/g, '$1'); if (dd !== t) { if (known(dd, L)) return [{ w: [dd], c: 0.1 }]; r.alt = (r.alt || []).concat(best(dd, L).map((q) => ({ w: q.w, c: q.c + 0.15, s: q.s + 0.15 }))); } }   // İngilizce klavye: "chizim", "doshame"
      const b = t.length > 2 || (t.length === 2 && !/[aeiou]/.test(t)) ? best(t, L).concat(r.alt || []) : [];
      if (st !== t) { r.push({ w: [t], c: t.length - st.length > 4 ? 0.35 : 0.05 }); if (st.length < 5) b.slice(0, 5).forEach((q) => stem(q.w, L) !== st && r.push({ w: [q.w], c: q.s + 0.6 })); if (t.length - st.length > 3) { const g = segment(t, L); if (g) r.push({ w: g.w, c: 0.1 + g.c * 0.6 }); } return r; }
      r.push({ w: [t], c: 1.3 + 0.17 * t.length, raw: 1 }); b.forEach((q) => r.push({ w: [q.w], c: Math.max(0.1, q.s + 0.2) }));
      if (t.length >= 5) { const g = segment(t, L); if (g) r.push({ w: g.w, c: 0.1 + g.c * 0.8 });
        if (t.length >= 7 && t.length <= 24 && !g && !(b[0] && b[0].c <= 0.9)) for (let i = t.startsWith('ne') ? 2 : 3; i <= t.length - 3; i++) { const l = t.slice(0, i), z = t.slice(i), f = (x) => (known(x, L) ? { w: x, c: 0 } : best(x, L)[0]), a = f(l), c = a && a.c <= 1.1 && f(z); if (c && c.c <= 1.1) r.push({ w: [a.w, c.w], c: 0.75 + a.c + c.c }); } }
      return r;
    };
    let beam = Array.from({ length: N + 1 }, () => []); beam[0] = [{ c: 0, l: '', o: [] }];
    const push = (i, st, e, from, to) => { let c = st.c + e.c, l = st.l; for (const w of e.w) { const s = stem(w, L), k = L.B.get(l + ' ' + s); if (k) c -= Math.min(0.75, 0.5 + 0.06 * k); l = s; } beam[i].push({ c, l, o: [...st.o, { from, to, w: e.w }] }); };
    for (let i = 0; i < N; i++) {
      beam[i] = beam[i].sort((a, b) => a.c - b.c).slice(0, 14); const E = opt(T[i]);
      /* ayrı yazılmış kelime: "ka pı", "kol on lar" */
      const J = []; let s = T[i]; for (let j = i + 1; j < Math.min(N, i + 3) && !/\d/.test(s + T[j]); j++) { s += T[j]; if (s.length < 4 || s.length > 18) continue; const part = T.slice(i, j + 1), bad = part.filter((x) => !known(x, L)).length; if (L.V.has(s) || (stem(s, L) !== s && stem(s, L).length > T[i].length)) J.push([j + 1, { w: [s], c: bad ? 0.35 : 1.5 }]); else if (bad === part.length && s.length >= 6 && j === i + 1) { const b = best(s, L)[0]; if (b && b.c <= 1.2) J.push([j + 1, { w: [b.w], c: b.c + 0.6 }]); } }
      for (const st of beam[i]) { E.forEach((e) => push(i + 1, st, e, i, i + 1)); J.forEach(([j, e]) => push(j, st, e, i, j)); }
    }
    const top = beam[N].sort((a, b) => a.c - b.c)[0] || { o: [], c: 0 }, W = [], ch = [];
    top.o.forEach((e) => { const a = T.slice(e.from, e.to).join(' '), b = e.w.join(' '); if (a !== b && b) ch.push([a, e.w.map((w) => spell(w, L)).join(' ')]); W.push(...e.w); });
    /* sıra sayıları: "ikinci kat", "kat 2" → "2. kat" */
    const Z = []; for (let i = 0; i < W.length; i++) { const w = W[i], nx = W[i + 1] || ''; if (ORD[w] && /^kat/.test(nx)) Z.push(ORD[w] + '.'); else if (CARD[w] && /^(inci|nci|uncu|ncu)$/.test(nx)) { Z.push(CARD[w] + '.'); i++; } else if (w === 'kat' && /^\d{1,2}$/.test(nx) && !/^(cm|m|mm|tane|adet)$/.test(W[i + 2] || '')) { Z.push(nx + '.', 'kat'); i++; } else if (/^\d{1,2}$/.test(w) && /^kat(ta|tan|in|a|i|taki)?$/.test(nx) && !/^(var|kac)$/.test(W[i + 2] || '')) Z.push(w + '.'); else Z.push(w); }
    return { n: Z.join(' '), d: Z.map((w, i) => (/^m[iu]$/.test(w) && i ? harmony(spell(Z[i - 1], L), w) : (/\d/.test(w) ? (CODE.test(w) && /^(?!m[23]$)[a-z]/.test(w) ? w.toLocaleUpperCase('tr') : w) : spell(w, L)))).join(' '), changes: ch, cost: top.c };
  };

  /* ---------- benzer cümle: hazır sorulardan en yakınları ---------- */
  const tri = (s) => { const t = ' ' + s + ' ', m = new Set(); for (let i = 0; i < t.length - 2; i++) m.add(t.slice(i, i + 3)); return m; };
  X.near = (n, list, L, k = 3) => {
    const a = split(n).map((w) => stem(w, L)), A = new Set(a), ta = tri(a.join(' '));
    return list.map((q) => { const b = split(q).map((w) => stem(w, L)), B = new Set(b), tb = tri(b.join(' ')); let c = 0, h = 0; ta.forEach((x) => tb.has(x) && c++); A.forEach((x) => x.length > 2 && B.has(x) && h++); return { q, s: (2 * c) / (ta.size + tb.size) * 0.6 + (h / Math.max(1, Math.max([...A].filter((x) => x.length > 2).length, [...B].filter((x) => x.length > 2).length))) * 0.4 }; }).sort((x, y) => y.s - x.s).slice(0, k);
  };

  /* ---------- bilgi bankası araması: başlık > anahtar kelime > metin; ender kelimeler daha değerlidir ---------- */
  const STOP = new Set('ne nedir demek nasil neden niye icin ile ve bir bu su o mi mu midir mudur var yok kac kadar hangi olur olmali olmasi gerekir gerekli lazim yapilir edilir bana anlat acikla soyle bilgi ver hakkinda anlama gelir gelen ise yarar en az cok cizim cizimde cizimdeki projede nerede bul goster peki simdi yani tane adet lutfen bilir misin bilmek istiyorum istiyom isterim ogrenmek neler nelerdir ya da de olan olarak gibi zaman ben sen biz neye kim'.split(' '));
  X.index = (list, L) => {
    const df = new Map(), E = list.map((e) => { const S = (t) => new Set(split(t).filter((w) => w.length > 1).map((w) => stem(w, L))), q = { e, t: S(e.t), k: S(e.k), b: S(String(e.a).replace(/<[^>]*>/g, ' ')), p: ' ' + split(e.t + ' | ' + e.k).map((w) => stem(w, L)).join(' ') + ' ' }; new Set([...q.t, ...q.k]).forEach((w) => df.set(w, (df.get(w) || 0) + 1)); return q; });
    const idf = (w) => Math.log(1 + E.length / (0.6 + (df.get(w) || 0)));
    return (n) => {
      const all = split(n).map((w) => stem(w, L)), q = [...new Set(all.filter((w) => w.length > 1 && !STOP.has(w) && !/^\d+$/.test(w)))]; if (!q.length) return [];
      const tot = q.reduce((s, w) => s + idf(w), 0);
      return E.map((x) => { let s = 0, hit = 0; q.forEach((w) => { const v = x.t.has(w) ? 1.15 : x.k.has(w) ? 0.95 : x.b.has(w) ? 0.3 : 0; s += v * idf(w); if (v > 0.5) hit++; }); for (let i = 1; i < all.length; i++) if (x.p.includes(` ${all[i - 1]} ${all[i]} `)) s += 0.25 * tot / q.length; s -= 0.02 * x.t.size; return { e: x.e, s: s / tot, hit }; }).filter((x) => x.hit && x.s > 0.3).sort((a, b) => b.s - a.s);
    };
  };

  /* ---------- günlük Türkçe (doğru kelimeler yanlış sanılmasın) ---------- */
  X.COMMON = 'merhaba selam günaydın kolay gelsin teşekkür teşekkürler sağol eyvallah tamam evet hayır olur olmaz lütfen acaba galiba belki sanırım bence bana sana ona bize size onlara benim senin onun bizim sizin bunu şunu onu buna şuna bunun şunun burada şurada orada buradan oradan nerede nereye nereden nasıl neden niçin niye nedir neler nelerdir hangi hangisi kimin kaç kaçıncı kadar tane adet toplam sayı sayısı liste listele göster gösterir gösterme çıkar çıkart hesapla hesap ölç ölçü ölçer ölçme ölçüm ölçülür bul bulur bulunur ara arama getir aç açar açık kapat kapalı gizle kaldır sil ekle yaz yazan yazı yazıyor yaklaş yakınlaş uzaklaş büyüt küçült git gider sor soru cevap anlat açıkla açıklama söyle bilgi yardım öğren öğret hatırla hatırlat unut unutma temizle tekrar yeniden önce sonra şimdi bugün yarın dün hafta sabah akşam zaman saat dakika her hepsi hepsini bütün tüm bazı birkaç fazla büyük küçük geniş dar uzun kısa kalın ince yüksek alçak derin en boy eşit aynı farklı fark farkı başka diğer yeni eski doğru yanlış hata hatalı eksik uygun sorun problem kontrol denetle incele özet özetle genel ayrıntı detay önemli gerekli gerek gerekir gereken lazım olmalı olması minimum maksimum asgari azami yaklaşık ortalama arası arasında içinde içindeki dışında üstünde altında yanında yanındaki karşısında etrafında ilgili hakkında göre sadece yalnız yalnızca birlikte beraber ayrı ayrıca gibi değil çünkü fakat ancak veya yoksa eğer ise olsun olan olarak oluyor olacak oldu olduğu yapılır yapılacak yapmak yapıyor yaparım yapabilir yapabilirsin edilir etmek eder ediyor istiyorum istiyoruz ister isterim biliyor bilir misin musun mısın müsün demek anlama anlam gelir gelen geçen geçiyor geçer kullanılır kullan kullanmak kalan kalır bakar bakalım verir vermek alır almak peki hani yani mesela örnek örneğin sonuç kişi adam usta işçi mühendis mimar şantiye proje firma iş işi ev bina yapı inşaat binanın kat katta katlar metre santim santimetre milimetre metrekare metreküp kilo ton kere defa yüzde konuşma sohbet geçmiş soru sorduğum konuştuk dedim dedin dediğim zemin birinci ikinci üçüncü dördüncü beşinci altıncı yedinci sekizinci dokuzuncu onuncu şey şeyler herhangi mevcut toplamı kısım bölge bölüm taraf köşe orta ortası başlangıç bitiş son renk kırmızı mavi sarı yeşil beyaz siyah gri mor turuncu tut tutar tutuyor anla anlar anlarım anladım anlıyorum anlamadım düşün düşünüyorum bak baktım gör gördüm görünüyor gözüküyor gösterir durum durumu şekil şekilde yol yolu taşı taşır taşıyor koy koyar konur konulur koymak çiz çizer çizilir çizilmiş çizmek çizili okur oku okuyor okunuyor bas dokun seç seçili başla bitir dön döner döndür düzelt değiştir değişti değişen azalt artır böl çarp topla çıkarma ekleme var yok varsa yoksa mümkün kolay zor hızlı yavaş güzel kötü sağlam zayıf güçlü ağır hafif sıcak soğuk ıslak kuru temiz kirli dolu boş para fiyat maliyet malzeme sipariş ekip taşeron müteahhit müşteri belediye ruhsat onay imza tarih isim adı adını adları numara numarası kodu sıra sırası grup tür türü tip tipi çeşit çeşitleri model marka araç aracı düğme ekran telefon bilgisayar program uygulama dosya dosyası resim fotoğraf görüntü internet cinsi sebep sebebi amaç yöntem kural standart yönetmelik kanun madde';
  root.SSNlu = X;
})(typeof window !== 'undefined' ? window : globalThis);
