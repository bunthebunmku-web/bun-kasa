// Hesap motoru. Excel'deki formüllerin karşılığı; ekran koduna bağlı değil.
(function (root) {
  const D = 864e5;
  const num = s => Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)) / D;
  const str = n => new Date(n * D).toISOString().slice(0, 10);
  const add = (s, n) => str(num(s) + n);
  const diff = (a, b) => num(a) - num(b);                    // a - b, gün
  const monthStart = s => s.slice(0, 7) + '-01';
  const addMonth = (s, n) => { const t = +s.slice(0, 4) * 12 + +s.slice(5, 7) - 1 + n; return String(Math.floor(t / 12)).padStart(4, '0') + '-' + String(t % 12 + 1).padStart(2, '0') + '-01'; };
  const monthEnd = s => add(addMonth(s, 1), -1);
  const dow = s => (new Date(num(s) * D).getUTCDay() + 6) % 7; // 0 = Pazartesi
  const min = (a, b) => a < b ? a : b, max = (a, b) => a > b ? a : b;
  const sum = (a, f) => a.reduce((t, x) => t + (f(x) || 0), 0);
  function isoWeek(s) { const th = add(s, 3 - dow(s)), y = th.slice(0, 4); return { y: +y, w: Math.floor(diff(th, y + '-01-01') / 7) + 1, bas: add(s, -dow(s)) }; }
  const hm = t => { if (t == null || t === '') return null; const [h, m] = String(t).split(':'); return +h + (+m || 0) / 60; };
  const saatFark = (g, c) => { const a = hm(g), b = hm(c); return a == null || b == null ? null : ((b - a) % 24 + 24) % 24; };
  // Tarihe göre geçerli kayıt; ilk kayıttan önceyse ilk kayıt.
  const gecerli = (liste, tarih) => { let r = null; for (const x of [...(liste || [])].sort((a, b) => a.tarih < b.tarih ? -1 : 1)) if (!r || x.tarih <= tarih) r = x; return r; };
  const YOK_PT = ['Gelmedi', 'İzinli'], YOK_TZ = ['Gelmedi', 'İzinli', 'Day Off', 'Raporlu'];

  function motor(db, bugun) {
    const { kisiler, ucretler, vardiyalar, gunler, odemeler, ayar } = db;
    const pt = kisiler.filter(k => k.tur === 'PT'), tz = kisiler.filter(k => k.tur === 'TZ');
    const uc = {}; for (const u of ucretler) (uc[u.tur + '|' + u.ad] ||= []).push(u);
    const ucretKaydi = (tur, ad, t) => gecerli(uc[tur + '|' + ad], t);
    const ucret = (tur, ad, t) => ucretKaydi(tur, ad, t)?.ucret || 0;
    const gunMap = new Map(gunler.map(g => [g.ad + '|' + g.tarih, g]));
    const tanim = kod => ayar.tanimlar.find(t => t.kod === kod);
    const tanimSaat = kod => { const t = tanim(kod); return t ? saatFark(t.bas, t.bit) || 0 : 0; };

    // Part time
    const ptSaat = v => YOK_PT.includes(v.durum) ? 0 : Math.max(0, (saatFark(v.giris, v.cikis) ?? 0) - (v.giris && v.cikis ? (+v.mola || 0) / 60 : 0));
    const ptTutar = v => ptSaat(v) * ucret('PT', v.ad, v.tarih);
    const ptOde = odemeler.filter(o => o.tur === 'PT'), tzOde = odemeler.filter(o => o.tur === 'TZ');
    function ptBorc(ad) {
      const vs = vardiyalar.filter(v => v.ad === ad), os = ptOde.filter(o => o.ad === ad);
      const son = os.reduce((m, o) => max(m, o.bit || ''), ''), sonra = vs.filter(v => v.tarih > son && ptSaat(v) > 0);
      const hak = sum(vs, ptTutar), odenen = sum(os, o => o.tutar);
      return { ad, saat: sum(vs, ptSaat), hak, odenen, borc: hak - odenen, sonOdeme: os.reduce((m, o) => max(m, o.tarih), ''), sonGun: son, sonraSaat: sum(sonra, ptSaat), sonraHak: sum(sonra, ptTutar), ilkAcik: sonra.reduce((m, v) => m ? min(m, v.tarih) : v.tarih, ''), sonAcik: sonra.reduce((m, v) => max(m, v.tarih), '') };
    }

    // Tam zamanlı: günlük durum
    const kisiSon = k => k.durum === 'Ayrıldı' && k.ayrilis ? k.ayrilis : '9999-12-31';
    const calisiyor = (k, t) => (!k.bas || k.bas <= t) && kisiSon(k) >= t && !(k.durum === 'Ayrıldı' && !k.ayrilis);
    function tzGun(k, t) {
      const g = gunMap.get(k.ad + '|' + t) || {}, izin = gecerli(k.izinler, t);
      const durum = g.durum || (izin && izin.gun != null && izin.gun === dow(t) ? 'Day Off' : 'Geldi');
      const kod = g.kod || gecerli(k.vardiyalar, t)?.kod || '', plan = tanimSaat(kod);
      const cal = YOK_TZ.includes(durum) ? 0 : saatFark(g.giris, g.cikis) ?? plan;
      return { kod, durum, plan, cal, fark: cal - plan, mesai: +g.mesai || 0, giris: g.giris, cikis: g.cikis, not: g.not, kayit: !!gunMap.get(k.ad + '|' + t) };
    }
    const mesaiTL = (g) => (+g.mesai || 0) * ucret('TZ', g.ad, g.tarih) / ayar.aylikSaat * ayar.mesaiKatsayi;

    // Aylık gider: gün bazlı maaş (maaş/30) + SGK
    function tzMaas(k, ay, son) {
      const ms = monthStart(ay), me = monthEnd(ay), e = min(son, kisiSon(k));
      if ((k.durum === 'Ayrıldı' && !k.ayrilis) || k.bas > e || e < ms) return 0;
      const m = ucret('TZ', k.ad, me);
      if (e === me) return k.bas <= ms ? m : m * (diff(me, k.bas) + 1) / 30;
      return Math.min(m, m * (diff(e, max(k.bas, ms)) + 1) / 30);
    }
    function sgk(k, ay, son) {
      const ms = monthStart(ay), me = monthEnd(ay), e = min(son, kisiSon(k)), u = ucretKaydi('TZ', k.ad, me);
      if ((k.durum === 'Ayrıldı' && !k.ayrilis) || !u || !u.sgk || !u.sgkBas || u.sgkBas > e || e < ms) return 0;
      if (u.sgkBas <= ms && e === me) return u.sgk;
      return Math.min(u.sgk, u.sgk * (diff(e, max(u.sgkBas, ms)) + 1) / 30);
    }
    const arada = (t, a, b) => t >= a && t <= b;
    function aylik(ay) {
      const ms = monthStart(ay), me = monthEnd(ay), e = min(me, bugun), gelecek = ms > bugun;
      const satir = new Map();
      const al = (ad, tur) => { if (!satir.has(ad)) satir.set(ad, { ad, tur, ptPlanSaat: 0, ptSaat: 0, mesai: 0, plan: 0, hak: 0, odenen: 0, ptPlan: 0, ptHak: 0, ptOde: 0, tzPlan: 0, tzHak: 0, tzOde: 0 }); const r = satir.get(ad); if (tur === 'TZ') r.tur = 'TZ'; return r; };
      for (const k of kisiler) al(k.ad, k.tur);
      for (const v of vardiyalar) if (arada(v.tarih, ms, me)) { const r = al(v.ad, 'PT'); r.ptPlanSaat += v.plan || 0; r.ptPlan += (v.plan || 0) * ucret('PT', v.ad, v.tarih); if (v.tarih <= e) { r.ptSaat += ptSaat(v); r.ptHak += ptTutar(v); } }
      for (const k of tz) { const r = al(k.ad, 'TZ'); r.tzPlan += tzMaas(k, ay, me) + sgk(k, ay, me); if (!gelecek) r.tzHak += tzMaas(k, ay, e) + sgk(k, ay, e); }
      if (!gelecek) for (const g of gunler) if (g.mesai && arada(g.tarih, ms, e)) { const r = al(g.ad, 'TZ'); r.mesai += +g.mesai; r.tzHak += mesaiTL(g); }
      for (const o of odemeler) if (arada(o.tarih, ms, me)) al(o.ad, o.tur)[o.tur === 'PT' ? 'ptOde' : 'tzOde'] += o.tutar;
      const kisi = [...satir.values()]; for (const r of kisi) { r.plan = r.ptPlan + r.tzPlan; r.hak = r.ptHak + r.tzHak; r.odenen = r.ptOde + r.tzOde; }
      const T = {}; for (const a of ['ptPlanSaat', 'ptSaat', 'mesai', 'plan', 'hak', 'odenen', 'ptPlan', 'ptHak', 'ptOde', 'tzPlan', 'tzHak', 'tzOde']) T[a] = sum(kisi, r => r[a]);
      return { ay: ms, gelecek, kisi, ...T };
    }

    // Tam zamanlı borç: ilk ayda tam hafta × maaş/4, içinde bulunulan ay günlük birikir
    function tzBorc(k) {
      const aylar = [], son = min(bugun, kisiSon(k));
      for (let b = monthStart(max(ayar.ilkAy, monthStart(k.bas))); b <= bugun; b = addMonth(b, 1)) {
        const f = monthEnd(b), e = max(b, k.bas), gun = Math.max(0, diff(f, e) + 1), m = ucret('TZ', k.ad, f);
        const ayrildi = kisiSon(k) < f, birikim = Math.max(0, diff(son, e) + 1) * m / 30;
        let hak = diff(f, b) + 1 <= gun ? m : Math.floor(gun / 7) * m / 4;
        if (ayrildi) hak = Math.min(hak, birikim);
        // Maaşın ödendiği son güne kadar olan kısım ödenmiş sayılır (gün başına maaş ÷ 30); sonrası için o günden sonraki maaş ve avanslar düşülür
        const sg = k.sonGun || '', sayilan = !sg || sg < e ? 0 : sg >= f ? hak : Math.min(hak, (diff(sg, e) + 1) * m / 30);
        const sonraki = sum(tzOde, o => o.ad === k.ad && arada(o.ay, b, f) && ((o.tip === 'Maaş' && (!sg || o.tarih > add(sg, 1))) || (o.tip === 'Avans' && (!sg || o.tarih > sg))) ? o.tutar : 0);
        const kalan = hak - sayilan - sonraki, vade = addMonth(b, 1);
        aylar.push({ ay: b, gun, hak, sayilan, sonraki, kalan, vade, gecikme: kalan > .005 && bugun > vade ? diff(bugun, vade) : 0, bugune: bugun >= f ? hak : Math.min(hak, birikim), durum: !gun ? '-' : kalan <= .005 ? 'Ödendi' : bugun > vade ? 'Gecikmede' : 'Vadesi gelmedi' });
      }
      const S = f => sum(aylar, f);
      const mesaiHak = sum(gunler, g => g.ad === k.ad && g.tarih <= bugun && g.mesai ? mesaiTL(g) : 0), mesaiOde = sum(tzOde, o => o.ad === k.ad && o.tip === 'Fazla Mesai' ? o.tutar : 0);
      const maasBorc = S(a => a.bugune - a.sayilan - a.sonraki);
      return { ad: k.ad, aylar, hak: S(a => a.bugune), sayilan: S(a => a.sayilan), sonraki: S(a => a.sonraki), sgk: sum(tzOde, o => o.ad === k.ad && o.tip === 'SGK Primi' ? o.tutar : 0), maasBorc, mesaiHak, mesaiOde, borc: maasBorc + mesaiHak - mesaiOde, gecmis: S(a => a.durum === 'Gecikmede' ? a.kalan : 0), gecikme: Math.max(0, ...aylar.map(a => a.gecikme)), kalanAy: S(a => a.durum === 'Vadesi gelmedi' ? a.kalan : 0) };
    }

    function ptOzet(ay) {
      const ms = monthStart(ay), me = monthEnd(ay);
      return pt.map(k => { const vs = vardiyalar.filter(v => v.ad === k.ad && arada(v.tarih, ms, me)), n = d => vs.filter(v => v.durum === d).length; return { ad: k.ad, vardiya: vs.length, plan: sum(vs, v => v.plan), saat: sum(vs, ptSaat), gec: n('Geç Kaldı'), gelmedi: n('Gelmedi'), izinli: n('İzinli'), tutar: sum(vs, ptTutar) }; });
    }
    function tzOzet(ay) {
      const me = min(monthEnd(ay), bugun);
      return tz.map(k => { const r = { ad: k.ad, plan: 0, cal: 0, mesai: 0, d: {} }; for (let t = max(max(monthStart(ay), k.bas), ayar.kayitBas); t <= me; t = add(t, 1)) if (calisiyor(k, t)) { const g = tzGun(k, t); r.d[g.durum] = (r.d[g.durum] || 0) + 1; r.plan += g.plan; r.cal += g.cal; r.mesai += g.mesai; } return r; });
    }
    function hafta(gun) {
      const w = isoWeek(gun), b = w.bas, s = add(b, 6), out = [];
      for (const k of pt) { const vs = vardiyalar.filter(v => v.ad === k.ad && arada(v.tarih, b, s)); if (vs.length) out.push({ ad: k.ad, tur: 'PT', plan: sum(vs, v => v.plan), saat: sum(vs, ptSaat) }); }
      for (const k of tz) { let plan = 0, saat = 0, n = 0; for (let t = max(b, ayar.kayitBas); t <= s; t = add(t, 1)) if (calisiyor(k, t)) { const g = tzGun(k, t); plan += g.plan; saat += g.cal; n++; } if (n) out.push({ ad: k.ad, tur: 'TZ', plan, saat }); }
      return { ...w, bit: s, satir: out };
    }
    const ad1 = ad => { const p = ad.trim().split(/\s+/), ayni = new Set(kisiler.filter(k => k.ad.trim().split(/\s+/)[0] === p[0]).map(k => k.ad)); return ayni.size > 1 && p[1] ? p[0] + ' ' + p[p.length - 1][0] + '.' : p[0]; };
    return { pt, tz, ucret, ucretKaydi, tanim, tanimSaat, ptSaat, ptTutar, ptBorc, tzBorc, tzGun, calisiyor, aylik, ptOzet, tzOzet, hafta, ad1, mesaiTL };
  }
  // Gelir gider: elle girilen kayıtlar + personel ödemeleri (ödeme tarihinde gider)
  function kasa(kayitlar, odemeler) {
    const hep = [...kayitlar.filter(k => k.yon !== 'transfer').map(k => ({ ...k, tutar: +k.tutar || 0 })), ...odemeler.map(o => ({ id: o.id, tarih: o.tarih, yon: 'gider', kat: o.tip === 'SGK Primi' ? 'SGK' : 'Personel', tutar: +o.tutar || 0, sekil: o.sekil, not: [o.ad, o.tip && o.tip !== 'SGK Primi' ? o.tip.toLocaleLowerCase('tr') : ''].filter(Boolean).join(', '), odeme: true }))].sort((a, b) => a.tarih < b.tarih ? -1 : a.tarih > b.tarih ? 1 : 0);
    const donem = (tur, g) => {
      if (tur === 'gun') return [g, g]; if (tur === 'hafta') { const b = add(g, -dow(g)); return [b, add(b, 6)]; }
      if (tur === 'ay') return [monthStart(g), monthEnd(g)]; return [g.slice(0, 4) + '-01-01', g.slice(0, 4) + '-12-31'];
    };
    const kaydir = (tur, g, n) => tur === 'gun' ? add(g, n) : tur === 'hafta' ? add(g, 7 * n) : tur === 'ay' ? addMonth(g, n) : (+g.slice(0, 4) + n) + '-01-01';
    const ara = (a, b) => {
      const l = hep.filter(k => k.tarih >= a && k.tarih <= b), grup = yon => { const m = {}; for (const k of l) if (k.yon === yon) m[k.kat] = (m[k.kat] || 0) + k.tutar; return Object.entries(m).sort((x, y) => y[1] - x[1]); };
      const gelir = sum(l, k => k.yon === 'gelir' ? k.tutar : 0), gider = sum(l, k => k.yon === 'gider' ? k.tutar : 0);
      return { a, b, kayit: l, gelir, gider, net: gelir - gider, gelirKat: grup('gelir'), giderKat: grup('gider') };
    };
    // Dönemin alt parçaları: hafta ve ay günlere, yıl aylara
    const parca = (tur, g) => { const [a, b] = donem(tur, g), r = []; if (tur === 'yil') for (let t = a; t <= b; t = addMonth(t, 1)) r.push(ara(t, monthEnd(t))); else for (let t = a; t <= b; t = add(t, 1)) r.push(ara(t, t)); return r; };
    const haftalar = g => { const [a, b] = donem('ay', g), r = []; for (let t = a; t <= b;) { const s = min(add(t, 6 - dow(t)), b); r.push(ara(t, s)); t = add(s, 1); } return r; };
    // Süren dönem, öncekinin aynı gün sayısıyla kıyaslanır
    const onceki = (tur, g, bugun) => { const [a, b] = donem(tur, g), [x, y] = donem(tur, kaydir(tur, a, -1)), suren = a <= bugun && bugun < b; return { suren, ...ara(x, suren ? min(add(x, diff(bugun, a)), y) : y) }; };
    const gunluk = k => k.yon === 'gelir' && !k.cari && !k.borc, ilk = hep.find(gunluk)?.tarih;
    const eksik = (a, b) => { const r = []; if (!ilk) return r; const var_ = new Set(hep.filter(gunluk).map(k => k.tarih)); for (let t = max(a, ilk); t <= b; t = add(t, 1)) if (!var_.has(t)) r.push(t); return r; };
    return { hep, donem, kaydir, ara, parca, haftalar, onceki, eksik };
  }
  // ----- Adisyon -----
  const k2 = n => Math.round(n * 100) / 100, dolu = o => Object.entries(o || {}).filter(([, v]) => v);
  function adisyon(b) {
    const sat = dolu(b.l).map(([id, x]) => ({ ...x, id })).sort((x, y) => x.z - y.z), od = dolu(b.od).map(([id, x]) => ({ ...x, id })).sort((x, y) => x.z - y.z);
    const ara = k2(sum(sat, x => x.ik ? 0 : x.n * x.f)), v = +b.ind?.v || 0, ind = k2(Math.min(ara, b.ind?.t === 'yuzde' ? ara * v / 100 : v)), top = k2(ara - ind), odenen = k2(sum(od, x => x.t));
    return { sat, od, ara, ind, top, odenen, kalan: k2(top - odenen), ikram: k2(sum(sat, x => x.ik ? x.n * x.f : 0)), iptal: k2(sum(dolu(b.ip), ([, x]) => x.n * x.f)), adet: sum(sat, x => x.n) };
  }
  // Günün kapanan adisyonlarından özet. Listeler dizi: birleştirerek yazınca eski anahtar kalmasın.
  function gunOzet(f) {
    const r = { c: 0, n: 0, ik: 0, ind: 0, ip: 0, pv: 0, pn: 0, zv: 0 }, o = {}, u = {}, uc = {}, s = {}, tp = {}, pu = {}, iu = {}, zu = {}, pk = {}, pt = {}, ek = (m, k, v) => m[k] = k2((m[k] || 0) + v);
    for (const [, b] of dolu(f)) { const t = adisyon(b); r.ip += t.iptal; if (b.d === 'iptal') { r.ip += t.ara; continue; }
      // Personel yemeği ve zayi satış sayılmaz, ürünleri yine stoktan düşer
      const per = b.d === 'personel', zay = b.d === 'zayi', deg = k2(t.ara + t.ikram);
      if (per) { r.pv += deg; r.pn++; ek(pk, b.kisi || 'Belirtilmedi', t.adet); ek(pt, b.kisi || 'Belirtilmedi', deg); } else if (zay) r.zv += deg;
      else { r.c += t.top; if (t.top || !t.ikram) r.n++; r.ik += t.ikram; r.ind += t.ind; if (t.top) ek(tp, b.tip, t.top); for (const x of t.od) ek(o, x.s, x.t); }
      for (const x of t.sat) { ek(u, x.i, x.n); if (per) ek(pu, x.i, x.n); else if (zay) ek(zu, x.i, x.n); else if (x.ik) ek(iu, x.i, x.n); else ek(uc, x.i, x.n * x.f); for (const q of x.sec || []) ek(s, q, x.n); for (const l of x.ss || []) for (const q of l) ek(s, q, x.n); for (const q of [...(x.ic || []), ...(x.ek || [])]) ek(s, q, x.n); for (const y of x.yan || []) ek(s, y.i, y.n * x.n); } }
    for (const k of ['c', 'ik', 'ind', 'ip', 'pv', 'zv']) r[k] = k2(r[k]);
    return { ...r, o: Object.entries(o), u: Object.entries(u), uc: Object.entries(uc), s: Object.entries(s), tp: Object.entries(tp), pu: Object.entries(pu), iu: Object.entries(iu), zu: Object.entries(zu), pk: Object.entries(pk), pt: Object.entries(pt) };
  }
  function satisTopla(satisay, a, b) {
    const r = { c: 0, n: 0, ik: 0, ind: 0, ip: 0, pv: 0, pn: 0, zv: 0, gun: [] }, m = { o: {}, u: {}, uc: {}, s: {}, tp: {}, pu: {}, iu: {}, zu: {}, pk: {}, pt: {} };
    for (const ay of satisay) for (const [t, g] of dolu(ay.g)) if (t >= a && t <= b) { r.gun.push([t, g]); for (const k of ['c', 'n', 'ik', 'ind', 'ip', 'pv', 'pn', 'zv']) r[k] += g[k] || 0; for (const k in m) for (const [id, v] of g[k] || []) m[k][id] = (m[k][id] || 0) + v; }
    r.gun.sort((x, y) => x[0] < y[0] ? -1 : 1); return { ...r, ...m };
  }
  // ----- Gün sonu kasa: ödeme grupları ve kasadaki nakit -----
  // Açılış nakdi bir önceki kapanışta kasada bırakılandır; beklenen = açılış + nakit satış + nakit tahsilat − nakit giderler
  const grup = s => /^nakit$/i.test(s) ? 'Nakit' : /veresiye/i.test(s) ? 'Veresiye' : /havale|eft|iban/i.test(s) ? 'IBAN' : /kart|pos/i.test(s) ? 'Kart/POS' : 'Online';
  function kasaGun({ g, hep, kapanis, gun }) {
    const gr = { Nakit: 0, 'Kart/POS': 0, IBAN: 0, Online: 0, Veresiye: 0 }, det = {}; for (const [s, n] of g?.o || []) { const k = grup(s); gr[k] = k2(gr[k] + n); (det[k] ??= []).push([s, n]); }
    const once = kapanis.filter(k => k.gun < gun).sort((a, b) => a.gun < b.gun ? 1 : -1)[0] || null, acilis = +once?.birakilan || 0, gunun = hep.filter(k => k.tarih === gun), bu = gunun.filter(k => /^nakit$/i.test(k.sekil || '')), dig = gunun.filter(k => k.yon === 'gider' && !/^nakit$/i.test(k.sekil || ''));
    const tahsilat = sum(bu, k => k.yon === 'gelir' && (k.cari || k.borc) ? k.tutar : 0), gider = sum(bu, k => k.yon === 'gider' ? k.tutar : 0), beklenen = k2(acilis + gr.Nakit + tahsilat - gider), kap = kapanis.find(k => k.gun === gun) || null;
    return { gr, det, once, acilis, tahsilat: k2(tahsilat), gider: k2(gider), giderler: bu.filter(k => k.yon === 'gider'), digerGider: k2(sum(dig, k => k.tutar)), digerler: dig, satis: k2(sum(Object.values(gr), n => n)), beklenen, kap, fark: kap ? k2(+kap.sayilan - beklenen) : 0, alinan: kap ? k2(+kap.sayilan - +kap.birakilan) : 0 };
  }
  // ----- Borçlar ve alacaklar (personel dışı) -----
  // Ödemeler Gelir gider'e borc alanıyla yazılır; kalan = tutar − ödemeler. Taksitliyse aylık eşit taksit, ödemeler sırayla düşer.
  // Ayın aynı günü; kısa ayda son gün (31 Ocak + 1 ay = 28/29 Şubat)
  const ayEkle = (t, n) => { const [y, m, d] = t.split('-').map(Number), a = new Date(Date.UTC(y, m - 1 + n, 1)), son = new Date(Date.UTC(a.getUTCFullYear(), a.getUTCMonth() + 1, 0)).getUTCDate(); return `${a.getUTCFullYear()}-${String(a.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, son)).padStart(2, '0')}`; };
  function borclar(liste, kasa, bugun) {
    return liste.map(b => {
      const od = kasa.filter(k => k.borc === b.id).sort((x, y) => x.tarih < y.tarih ? -1 : 1), odenen = k2(sum(od, k => +k.tutar || 0)), tutar = +b.tutar || 0, kalan = k2(Math.max(0, tutar - odenen)), n = Math.max(0, Math.round(+b.taksit || 0));
      let taksitler = [], gecikmis = 0, sonraki = null;
      if (n > 1 && b.vade) { const t = Math.floor(tutar / n * 100) / 100; let top = 0; taksitler = Array.from({ length: n }, (_, i) => { const m = i === n - 1 ? k2(tutar - t * (n - 1)) : t; top = k2(top + m); return { no: i + 1, tarih: ayEkle(b.vade, i), tutar: m, odendi: odenen >= top - .005, kalan: k2(Math.min(m, Math.max(0, top - odenen))) }; });
        gecikmis = k2(Math.max(0, sum(taksitler.filter(x => x.tarih < bugun), x => x.tutar) - odenen)); sonraki = taksitler.find(x => !x.odendi) || null; }
      else { gecikmis = b.vade && b.vade < bugun ? kalan : 0; sonraki = kalan > 0 ? { tarih: b.vade || '', kalan } : null; }
      return { ...b, tutar, od, odenen, kalan, taksitler, gecikmis, sonraki, bitti: kalan <= .005 };
    });
  }
  // ----- Stok ve ürün maliyeti -----
  function stokMotor({ stoklar, stokhar, faturalar, urunler, satisay }) {
    const ur = new Map(urunler.map(u => [u.id, u])), rec = (id, st) => sum(ur.get(id)?.recete || [], r => r.stok === st ? +r.miktar || 0 : 0), duz = l => Object.fromEntries(l || []);
    const maliyet = {}; for (const f of [...faturalar].filter(f => f.yon === 'alis').sort((a, b) => a.tarih < b.tarih ? -1 : 1)) for (const k of f.kalemler || []) if (k.miktar > 0 && k.tutar > 0) maliyet[k.stok] = k.tutar / k.miktar;
    const birim = st => maliyet[st] ?? (+stoklar.find(x => x.id === st)?.maliyet || 0);
    const liste = stoklar.map(st => {
      const s = st.sayim || { miktar: 0, z: 0, tarih: '9999-12-31' }, t = satisTopla(satisay, s.tarih, '9999-12-31'), u0 = duz(s.u), s0 = duz(s.s); let kul = 0;
      for (const id in t.u) kul += rec(id, st.id) * (t.u[id] - (u0[id] || 0)); for (const id in t.s) kul += rec(id, st.id) * (t.s[id] - (s0[id] || 0));
      const alis = sum(faturalar, f => f.yon === 'alis' && f.z > s.z ? sum(f.kalemler || [], k => k.stok === st.id ? +k.miktar : 0) : 0), fire = sum(stokhar, h => h.stok === st.id && h.z > s.z ? +h.miktar : 0);
      const var_ = (+s.miktar || 0) + alis - fire - kul, b = birim(st.id); return { ...st, kalan: var_, alis, fire, kul, birimM: b, deger: Math.max(0, var_) * b, az: st.min > 0 && var_ <= st.min };
    });
    const oz = u => sum(u.recete || [], r => (+r.miktar || 0) * birim(r.stok)), bunlar = urunler.filter(u => u.secilir && u.recete?.length);
    const ort = bunlar.length ? sum(bunlar, oz) / bunlar.length : 0;
    return { liste, birim, urunM: u => { const m = oz(u) + (u.sec ? u.sec * ort : 0) + sum([...(u.sabit || []), ...(u.icS || [])], i => ur.get(i) ? oz(ur.get(i)) : 0) + sum(u.yan || [], y => ur.get(y.i) ? y.n * oz(ur.get(y.i)) : 0); return u.recete?.length && (!u.sec || ort) ? m : null; } };
  }
  // ----- Ön muhasebe -----
  function muhasebe({ cariler, faturalar, kasa, odemeler, hesap, kdv }, bugun) {
    const par = kasa.filter(k => k.cari);
    const cari = cariler.map(c => {
      const fs = faturalar.filter(f => f.cari === c.id), ps = par.filter(k => k.cari === c.id), T = (l, y) => sum(l.filter(x => x.yon === y), x => +x.tutar), ac = +c.acilis || 0;
      const alis = T(fs, 'alis'), satis = T(fs, 'satis'), odedik = T(ps, 'gider'), aldik = T(ps, 'gelir'), bakiye = k2(ac + alis - satis - odedik + aldik);
      // Ödemeler en eski borçtan başlayarak düşülür
      const kapat = (l, p) => l.sort((a, b) => a.tarih < b.tarih ? -1 : 1).map(f => { const d = Math.min(p, +f.tutar); p -= d; return { ...f, kalan: k2(f.tutar - d) }; }).filter(f => f.kalan > .005);
      const acik = kapat([...(ac > 0 ? [{ id: '', tarih: '', vade: '', tutar: ac, devir: true }] : []), ...fs.filter(f => f.yon === 'alis')], odedik), alacak = kapat([...(ac < 0 ? [{ id: '', tarih: '', vade: '', tutar: -ac, devir: true }] : []), ...fs.filter(f => f.yon === 'satis')], aldik);
      return { ...c, bakiye, acik, alacak, hareket: [...fs.map(f => ({ ...f, tip: 'fatura' })), ...ps.map(p => ({ ...p, tip: 'para' }))].sort((a, b) => a.tarih < b.tarih ? 1 : -1) };
    });
    const vadeli = cari.flatMap(c => c.acik.map(f => ({ ...f, cariAd: c.ad, cari: c.id, gec: !!f.vade && f.vade < bugun }))).sort((a, b) => (a.vade || a.tarih || '0') < (b.vade || b.tarih || '0') ? -1 : 1);
    const h = hesap || null, son = { nakit: +h?.nakit || 0, banka: +h?.banka || 0 };
    if (h) { const ek = (y, n) => son[y] = k2(son[y] + n), yer = s => s === 'Nakit' ? 'nakit' : 'banka';
      for (const k of kasa) if (k.tarih > h.tarih) { if (k.yon === 'transfer') { ek(k.nereden, -k.tutar); ek(k.nereden === 'nakit' ? 'banka' : 'nakit', +k.tutar); } else if (k.yon === 'gelir') ek(yer(k.cari ? k.sekil : k.kat), +k.tutar); else ek(yer(k.sekil), -k.tutar); }
      for (const o of odemeler) if (o.tarih > h.tarih) ek(yer(o.sekil), -o.tutar); }
    const ay = (a, b, personel) => {
      const i = t => t >= a && t <= b, g = kasa.filter(k => i(k.tarih)), fs = faturalar.filter(f => i(f.tarih)), kd = f => +f.kdvT || 0, o = kdv / (100 + kdv);
      const satis = sum(g, k => k.yon === 'gelir' && !k.cari && !k.borc ? +k.tutar : 0) + sum(fs, f => f.yon === 'satis' ? +f.tutar : 0), hes = satis * o, al = fs.filter(f => f.yon === 'alis'), ind = sum(al, kd);
      const alisNet = sum(al, f => f.tutar - kd(f)), diger = sum(g, k => k.yon === 'gider' && !k.cari && !k.fatura && !k.finans ? +k.tutar : 0);
      return { satis, satisNet: satis - hes, hes, ind, kdvFark: hes - ind, alisNet, diger, personel, kar: satis - hes - alisNet - diger - personel };
    };
    return { cari, vadeli, hesap: h && son, borc: sum(cari, c => Math.max(0, c.bakiye)), alacak: sum(cari, c => Math.max(0, -c.bakiye)), ay };
  }
  root.Calc = { borclar, kasaGun, grup, k2, adisyon, gunOzet, satisTopla, stokMotor, muhasebe, kasa, num, str, add, diff, monthStart, monthEnd, addMonth, dow, isoWeek, hm, saatFark, gecerli, motor, min, max, sum };
})(typeof window === 'undefined' ? globalThis : window);
