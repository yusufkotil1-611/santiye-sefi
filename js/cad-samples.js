/* Örnek çizimler — görüntüleyiciyi denemek için uygulamanın içinde gelen bir mimari ve bir statik kat planı */
(function () {
  const SS = window.SS, U = SS.U;
  /* ---------------- katman stilleri ---------------- */
  const LS = {
    DUVAR: { n: 'Duvarlar', c: '#e8e8e8', c2: '#1f2328', w: 2.2 }, KAPI: { n: 'Kapılar', c: '#4fd1c5', c2: '#0f766e', w: 1.2 }, PENCERE: { n: 'Pencereler', c: '#63b3ed', c2: '#1d4ed8', w: 1.6 },
    KOLON: { n: 'Kolonlar (statik)', c: '#f6ad55', c2: '#b45309', w: 1.2 }, PERDE: { n: 'Perdeler (statik)', c: '#f6ad55', c2: '#92400e', w: 1.2 }, 'KİRİŞ': { n: 'Kirişler', c: '#ed8936', c2: '#9a3412', w: 1.5 },
    AKS: { n: 'Akslar', c: '#fc8181', c2: '#b91c1c', w: 0.9, dash: [14, 5, 3, 5] }, 'ÖLÇÜ': { n: 'Ölçülendirme', c: '#9ae6b4', c2: '#15803d', w: 0.9 }, YAZI: { n: 'Yazılar', c: '#e2e8f0', c2: '#1f2328', w: 1 },
    'TESİSAT': { n: 'Mekanik tesisat', c: '#4299e1', c2: '#1d4ed8', w: 1.9 }, 'ELEKTRİK': { n: 'Elektrik', c: '#ecc94b', c2: '#a16207', w: 1.3 }, BALKON: { n: 'Balkon / çıkma', c: '#a0aec0', c2: '#52525b', w: 1.2, dash: [7, 4] }, 'DÖŞEME': { n: 'Döşeme', c: '#a0aec0', c2: '#52525b', w: 1 },
  };

  /* ---------------- örnek çizimler (vektör) ---------------- */
  function builder() {
    const E = [];
    return { E,
      L: (l, x1, y1, x2, y2) => E.push({ t: 'l', l, p: [x1, y1, x2, y2] }),
      P: (l, p, c = false, f = false) => E.push({ t: 'p', l, p, c, f }),
      R: (l, x0, y0, x1, y1, f = false) => E.push({ t: 'p', l, p: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], c: true, f }),
      O: (l, x, y, r, f = false) => E.push({ t: 'c', l, x, y, r, f }),
      T: (l, x, y, h, s, a = 'c') => E.push({ t: 't', l, x, y, h, s, a }) };
  }
  function arcPts(cx, cy, r, a0, a1, n = 10) { const o = []; for (let i = 0; i <= n; i++) { const a = ((a0 + ((a1 - a0) * i) / n) * Math.PI) / 180; o.push([cx + r * Math.cos(a), cy + r * Math.sin(a)]); } return o; }
  function axesAndDims(b, W, H, withDims) {
    const xs = [0, 1300, 1700, 3000], ys = [0, 850, 1700], A = ['A', 'B', 'C', 'D'];
    xs.forEach((x, i) => { b.L('AKS', x, -260, x, H + 260); b.O('AKS', x, -330, 70); b.T('AKS', x, -330, 62, A[i]); b.O('AKS', x, H + 330, 70); b.T('AKS', x, H + 330, 62, A[i]); });
    ys.forEach((y, i) => { b.L('AKS', -260, y, W + 260, y); b.O('AKS', -330, y, 70); b.T('AKS', -330, y, 62, String(i + 1)); b.O('AKS', W + 330, y, 70); b.T('AKS', W + 330, y, 62, String(i + 1)); });
    if (!withDims) return;
    const dH = (x1, x2, y, s) => { b.L('ÖLÇÜ', x1, y, x2, y); b.L('ÖLÇÜ', x1 - 14, y - 14, x1 + 14, y + 14); b.L('ÖLÇÜ', x2 - 14, y - 14, x2 + 14, y + 14); b.L('ÖLÇÜ', x1, y + 20, x1, y + 60); b.L('ÖLÇÜ', x2, y + 20, x2, y + 60); b.T('ÖLÇÜ', (x1 + x2) / 2, y - 34, 28, s); };
    const dV = (y1, y2, x, s) => { b.L('ÖLÇÜ', x, y1, x, y2); b.L('ÖLÇÜ', x - 14, y1 - 14, x + 14, y1 + 14); b.L('ÖLÇÜ', x - 14, y2 - 14, x + 14, y2 + 14); b.L('ÖLÇÜ', x + 20, y1, x + 60, y1); b.L('ÖLÇÜ', x + 20, y2, x + 60, y2); b.T('ÖLÇÜ', x - 34, (y1 + y2) / 2, 28, s, 'r'); };
    dH(0, 1300, -440, '13.00'); dH(1300, 1700, -440, '4.00'); dH(1700, 3000, -440, '13.00'); dH(0, 3000, -540, '30.00');
    dV(0, 850, -440, '8.50'); dV(850, 1700, -440, '8.50'); dV(0, 1700, -540, '17.00');
  }
  function buildArch() {
    const b = builder(), W = 3000, H = 1700;
    b.P('DUVAR', [[0, 0], [W, 0], [W, H], [0, H]], true); b.P('DUVAR', [[25, 25], [W - 25, 25], [W - 25, H - 25], [25, H - 25]], true);
    [1300, 1700].forEach((x) => { b.L('DUVAR', x - 12, 0, x - 12, H); b.L('DUVAR', x + 12, 0, x + 12, H); });
    /* çekirdek: giriş holü, merdiven, asansör, şaft */
    b.R('DUVAR', 1312, 500, 1688, 1000); for (let y = 520; y < 1000; y += 25) b.L('DUVAR', 1330, y, 1670, y); b.L('DUVAR', 1500, 500, 1500, 1000); b.T('YAZI', 1500, 1030, 26, 'MERDİVEN (↑)');
    b.R('DUVAR', 1312, 1060, 1688, 1450); b.L('DUVAR', 1312, 1060, 1688, 1450); b.L('DUVAR', 1312, 1450, 1688, 1060); b.T('YAZI', 1500, 1255, 28, 'ASANSÖR');
    b.T('YAZI', 1500, 1580, 26, 'ŞAFT'); b.T('YAZI', 1500, 250, 30, 'GİRİŞ HOLÜ');
    /* daire ünitesi */
    const rooms = [[0, 0, 700, 380, 'SALON'], [700, 0, 1000, 300, 'MUTFAK'], [1000, 0, 1300, 380, 'BANYO / WC'], [0, 380, 1300, 500, 'HOL'], [0, 500, 470, 850, 'YATAK 1'], [470, 500, 860, 850, 'YATAK 2'], [860, 500, 1300, 850, 'YATAK 3']];
    const doors = [[1300, 485, 0, 270, 180], [330, 500, 0, 360, 270], [560, 500, 0, 360, 270], [960, 500, 0, 360, 270], [560, 380, 0, 90, 0], [1190, 380, 0, 180, 90]];
    const wins = [[0, 100, 0, 300], [100, 0, 560, 0], [0, 580, 0, 780], [770, 0, 940, 0], [1090, 0, 1210, 0]];
    const lights = [[350, 190], [850, 150], [1150, 190], [650, 440], [1100, 440], [235, 675], [665, 675], [1080, 675]], sockets = [[30, 100], [30, 300], [300, 30], [1270, 700], [700, 840], [30, 740], [1000, 30]];
    [[1, 1], [-1, 1], [1, -1], [-1, -1]].forEach(([mx, my], ui_) => {
      const tf = (x, y) => [mx < 0 ? W - x : x, my < 0 ? H - y : y];
      rooms.forEach(([x0, y0, x1, y1, n]) => { const p = [tf(x0, y0), tf(x1, y0), tf(x1, y1), tf(x0, y1)]; b.P('DUVAR', p, true); const c = tf((x0 + x1) / 2, (y0 + y1) / 2 + (n === 'HOL' ? 0 : 20)); b.T('YAZI', c[0], c[1], 26, n); if (n !== 'HOL') { const ct = tf((x0 + x1) / 2, (y0 + y1) / 2 - 24); b.T('YAZI', ct[0], ct[1], 20, `${U.num(((Math.min(x1, 1288) - Math.max(x0, 25)) * (y1 - Math.max(y0, 25))) / 1e4, 1)} m²`); } });
      doors.forEach(([hx, hy, , a0, a1]) => { const h = tf(hx, hy); const pts = arcPts(hx, hy, 90, a0, a1).map(([x, y]) => tf(x, y)); b.P('KAPI', pts); b.L('KAPI', h[0], h[1], pts[pts.length - 1][0], pts[pts.length - 1][1]); });
      wins.forEach(([x1, y1, x2, y2]) => { const o = 12; const horiz = y1 === y2; const q = horiz ? [tf(x1, -o), tf(x2, -o), tf(x2, o), tf(x1, o)] : [tf(-o, y1), tf(o, y1), tf(o, y2), tf(-o, y2)]; b.P('PENCERE', q, true); const m = horiz ? [tf(x1, 0), tf(x2, 0)] : [tf(0, y1), tf(0, y2)]; b.L('PENCERE', m[0][0], m[0][1], m[1][0], m[1][1]); });
      lights.forEach(([x, y]) => { const c = tf(x, y); b.O('ELEKTRİK', c[0], c[1], 16); b.L('ELEKTRİK', c[0] - 24, c[1], c[0] + 24, c[1]); b.L('ELEKTRİK', c[0], c[1] - 24, c[0], c[1] + 24); });
      sockets.forEach(([x, y]) => { const c = tf(x, y); b.R('ELEKTRİK', c[0] - 8, c[1] - 8, c[0] + 8, c[1] + 8); });
      const pn = tf(1270, 410); b.R('ELEKTRİK', pn[0] - 8, pn[1] - 20, pn[0] + 8, pn[1] + 20, true);
      const rs = tf(1010, 60); b.O('TESİSAT', rs[0], rs[1], 14, true); [[[1010, 60], [1010, 200], [1180, 200]], [[1010, 60], [850, 60], [850, 25]], [[1010, 60], [1010, 330], [1250, 330]]].forEach((pl) => b.P('TESİSAT', pl.map(([x, y]) => tf(x, y))));
      const tt = tf(1010, 100); b.T('TESİSAT', tt[0] + (mx < 0 ? -30 : 30), tt[1], 18, 'Ø32', mx < 0 ? 'r' : 'l');
    });
    [0, 1300, 1700, 3000].forEach((x) => [0, 850, 1700].forEach((y) => b.R('KOLON', x - 20, y - 20, x + 20, y + 20, true)));
    axesAndDims(b, W, H, true);
    b.T('YAZI', 0, -760, 78, 'A BLOK — TİP KAT PLANI (MİMARİ)', 'l'); b.T('YAZI', 0, -870, 38, 'Örnek Proje · Ölçek 1/100 · Kat kotu +3.00 m', 'l');
    b.O('YAZI', 3350, 1400, 90); b.L('YAZI', 3350, 1330, 3350, 1480); b.L('YAZI', 3350, 1480, 3310, 1400); b.L('YAZI', 3350, 1480, 3390, 1400); b.T('YAZI', 3350, 1530, 40, 'K');
    return finishScene(b.E, 0.01);
  }
  function buildStruct() {
    const b = builder(), W = 3000, H = 1700, xs = [0, 1300, 1700, 3000], ys = [0, 850, 1700];
    ys.forEach((y, j) => { b.L('KİRİŞ', 0, y - 15, W, y - 15); b.L('KİRİŞ', 0, y + 15, W, y + 15); b.T('YAZI', 650, y + 45, 24, `K10${j * 2 + 1} (30/60)`); b.T('YAZI', 2350, y + 45, 24, `K10${j * 2 + 2} (30/60)`); });
    xs.forEach((x, i) => { b.L('KİRİŞ', x - 15, 0, x - 15, H); b.L('KİRİŞ', x + 15, 0, x + 15, H); b.T('YAZI', x + 40, 420, 22, `K11${i + 1} (25/60)`, 'l'); });
    let n = 1; xs.forEach((x) => ys.forEach((y) => { b.R('KOLON', x - 35, y - 35, x + 35, y + 35, true); b.T('YAZI', x + 55, y - 60, 22, `S${100 + n++} (70/70)`, 'l'); }));
    b.R('PERDE', 1280, 400, 1305, 1300, true); b.R('PERDE', 1695, 400, 1720, 1300, true); b.R('PERDE', 1280, 400, 1720, 425, true); b.R('PERDE', 1280, 1275, 1720, 1300, true); b.T('YAZI', 1500, 1340, 26, 'P101 (440/25)');
    [[0, 0, 1300, 850], [1700, 0, 3000, 850], [0, 850, 1300, 1700], [1700, 850, 3000, 1700]].forEach(([x0, y0, x1, y1], i) => { b.T('DÖŞEME', (x0 + x1) / 2, (y0 + y1) / 2, 44, `D${101 + i}`); b.T('DÖŞEME', (x0 + x1) / 2, (y0 + y1) / 2 - 56, 26, 'h = 16 cm  (Ø10/15 çift hasır)'); });
    b.R('DÖŞEME', 1320, 520, 1680, 980); b.L('DÖŞEME', 1320, 520, 1680, 980); b.L('DÖŞEME', 1320, 980, 1680, 520); b.T('DÖŞEME', 1500, 1010, 24, 'MERDİVEN BOŞLUĞU');
    b.R('DÖŞEME', 1320, 1080, 1680, 1430); b.L('DÖŞEME', 1320, 1080, 1680, 1430); b.L('DÖŞEME', 1320, 1430, 1680, 1080); b.T('DÖŞEME', 1500, 1460, 24, 'ASANSÖR BOŞLUĞU');
    [[300, -140, 900, 0], [2100, -140, 2700, 0], [300, H, 900, H + 140], [2100, H, 2700, H + 140]].forEach(([x0, y0, x1, y1], i) => { b.R('BALKON', x0, y0, x1, y1); b.T('BALKON', (x0 + x1) / 2, (y0 + y1) / 2, 24, `BALKON PLAĞI B${i + 1}  h=14`); });
    axesAndDims(b, W, H, true);
    b.T('YAZI', 0, -760, 78, 'A BLOK — KOLON / KİRİŞ KALIP PLANI (STATİK)', 'l'); b.T('YAZI', 0, -870, 38, 'Örnek Proje · Beton C30/37 · Donatı B500C · Ölçek 1/100', 'l');
    return finishScene(b.E, 0.01);
  }
  const finishScene = (ents, unitToM) => ({ ents, layers: LS, unitToM });
  SS.cadSample = (k) => (k === 'arch' ? buildArch() : buildStruct());
})();
