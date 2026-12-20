// Yönetim: adisyon, menü, indirim, personel ve muhasebe ayarları tek yerde
function yonEkr() {
  const sat = (g, ad, alt, x = '') => `<button class="satir" data-g="${g}" ${x}><span><b>${ad}</b><br><span class="mute">${esc(alt)}</span></span><span aria-hidden="true">›</span></button>`, git = (k, ad, alt) => sat('ac', ad, alt, `data-sk="${k}"`), m = masaListe(), ind = IS.indirimler || [], T = t => M.ur.filter(u => urunTur(u) === t && !u.pasif);
  $('#ust').innerHTML = '<h1>Yönetim</h1><p class="alt">Değişiklikler bütün cihazlarda hemen geçerli olur.</p>';
  return `<section><h2 class="yb">Adisyon</h2>${sat('ymasa', 'Masalar', `${m.length} masa${m.length ? ': ' + m.slice(0, 3).join(', ') + (m.length > 3 ? '…' : '') : ''}`)}${sat('yodeme', 'Ödeme şekilleri', (IS.odeme || YON).join(', '))}${sat('yneden', 'İptal nedenleri', (IS.nedenler || NEDEN).join(', '))}</section>
  <section><div class="bas yb"><h2>İndirimler</h2><button class="s" data-g="yind">+ İndirim</button></div>${ind.map(d => `<button class="satir" data-g="yind" data-id="${esc(d.id)}"><b>${esc(d.ad)}</b><b class="sag">${d.t === 'yuzde' ? '%' + nf(+d.v, 2) : para(+d.v)}</b></button>`).join('') || '<p class="bos">Hazır indirim yok. Eklediklerin adisyonda tek dokunuşla seçilir.</p>'}${sat('yelle', 'Elle indirim', IS.elle === false ? 'Kapalı, yalnız hazır indirimler verilebilir' : 'Açık, adisyonda istenen yüzde ya da tutar yazılabilir')}</section>
  <section><h2 class="yb">Menü</h2>${git('menu', 'Ürünler ve fiyatlar', `${T('bun').length} BuN, ${T('menu').length} menü, ${T('sos').length} sos, ${T('kutu').length + T('diger').length} diğer`)}${sat('toplu', 'Toplu fiyat değişikliği', 'Bir bölüme ya da hepsine zam veya indirim')}${sat('ybolum', 'Bölümler', bolumler().join(', '))}</section>
  ${BEN ? `<section><h2 class="yb">Kullanıcılar</h2>${git('kullanici', 'Kullanıcılar ve telefonlar', 'Garson girişleri, şifreler, karekod, yedek')}${git('excel', 'Excel', 'Gün sonu takip dosyası, maaş dosyası')}</section>` : ''}
  <section><h2 class="yb">Müşteri ve fiş</h2>${git('musteri', 'Müşteriler', `${V.musteri.size} kayıtlı müşteri`)}${sat('yyazici', 'Yazıcı', `${yzc().en} mm fiş kağıdı`)}</section>
  <section><h2 class="yb">Personel</h2>${git('ekip', 'Ekip, ücretler ve vardiya saatleri', `${new Set([...M.pt, ...M.tz].filter(k => k.durum !== 'Ayrıldı').map(k => k.ad)).size} kişi`)}${git('plan', 'Haftalık plan', `${PLAN.length} vardiya`)}${sat('ayar', 'Mesai hesabı ve performans maddeleri', `Maaş ÷ ${nf(AYAR.aylikSaat)} saat × ${nf(AYAR.mesaiKatsayi, 2)}`)}</section>
  <section><h2 class="yb">Gelir gider ve muhasebe</h2>${sat('kkat', 'Gelir ve gider kalemleri', `${AYAR.gelirKat.length} gelir, ${AYAR.giderKat.length} gider kalemi`)}${git('muh', 'Sabit giderler, cari ve banka', `${(IS.sabit || []).length} sabit gider`)}${sat('yisletme', 'İşletme adı ve KDV', `${IS.ad || 'BuN the BuN HMKÜ'}, satış KDV'si %${nf(+IS.kdv, 2)}`)}</section>`;
}
const satirlar = t => [...new Set(String(t || '').split('\n').map(x => x.trim()).filter(Boolean))];
function masaForm() {
  form('Masalar', [{ id: 'n', l: 'Kaç masa var?', t: 'adim', a: 1, v: masaListe().length }, { id: 'l', l: 'Masa adları (her satıra bir tane)', t: 'uzun', v: masaListe().join('\n') }],
    x => { const ham = String(x.l).split('\n').map(y => y.trim()).filter(Boolean), l = satirlar(x.l); if (l.length !== ham.length) return 'Aynı masa adı iki kere yazılmış.'; if (l.length > 200) return 'En fazla 200 masa olabilir.'; return isYaz({ masalar: l, masa: l.length }, l.length + ' masa kaydedildi'); },
    { ust: '<p class="kutu">Sayıyı değiştirince liste uzar ya da kısalır. Adları istediğin gibi değiştir: Bahçe 1, Cam kenarı. Açık hesabı olan masa silinse de hesabı kapanana kadar görünür.</p>', degis: (id, x, koy) => { if (id === 'l') koy('n', satirlar(x.l).length); if (id === 'n') { const l = satirlar(x.l), n = Math.max(0, Math.min(200, Math.round(x.n) || 0)); while (l.length > n) l.pop(); for (let i = l.length + 1; l.length < n; i++) if (!l.includes('Masa ' + i)) l.push('Masa ' + i); koy('l', l.join('\n')); } } });
}
function indForm(d) {
  const l = IS.indirimler || [];
  form(d ? d.ad : 'Yeni indirim', [{ id: 'ad', l: 'Adı', v: d?.ad, ph: 'Öğrenci, personel, açılış' }, { id: 't', l: 'Tür', t: 'cip', o: [['yuzde', 'Yüzde'], ['tl', 'Tutar']], v: d?.t || 'yuzde' }, { id: 'v', l: 'Miktar (% ya da ₺)', t: 'para', v: d?.v ?? '' }],
    x => { if (!x.ad.trim()) return 'Adını yaz.'; if (!(x.v > 0)) return 'Miktarı yaz.'; if (x.t === 'yuzde' && x.v > 100) return 'Yüzde 100\'den fazla olamaz.'; const y = { id: d?.id || kno(), ad: x.ad.trim(), t: x.t, v: x.v }; return isYaz({ indirimler: d ? l.map(z => z.id === d.id ? y : z) : [...l, y] }, y.ad + ' kaydedildi'); },
    { ozet: x => x.v > 0 ? `500 ₺ hesap ${para(Math.max(0, x.t === 'yuzde' ? 500 - 5 * x.v : 500 - x.v))} olur` : '', sil: d && (() => isYaz({ indirimler: l.filter(z => z.id !== d.id) }, d.ad + ' silindi')) });
}
const listeForm = (ad, alan, v, ust, denet) => form(ad, [{ id: 'l', l: 'Her satıra bir tane', t: 'uzun', v: v.join('\n') }], x => { const l = satirlar(x.l), h = denet?.(l); return h || (l.length ? isYaz({ [alan]: l }, ad + ' kaydedildi') : 'En az bir tane yaz.'); }, { ust: ust ? `<p class="kutu">${ust}</p>` : '' });
function topluForm() {
  const hedef = x => M.ur.filter(u => !x.kat || u.kat === x.kat), yeni = (u, x) => { const n = (x.yon === 'zam' ? 1 : -1) * (+x.v || 0), f = x.t === 'yuzde' ? u.fiyat * (1 + n / 100) : +u.fiyat + n, y = +x.yuv; return Math.max(0, y ? Math.round(f / y) * y : C.k2(f)); };
  form('Toplu fiyat değişikliği', [{ id: 'kat', l: 'Hangi bölüm?', t: 'cip', o: [['', 'Hepsi'], ...bolumler().map(k => [k, k])], v: '' }, { id: 'yon', l: 'Ne yapılsın?', t: 'cip', o: [['zam', 'Artır'], ['ind', 'Düşür']], v: 'zam' }, { id: 't', l: 'Nasıl?', t: 'cip', o: [['yuzde', 'Yüzde'], ['tl', 'Tutar']], v: 'yuzde' }, { id: 'v', l: 'Miktar (% ya da ₺)', t: 'para' }, { id: 'yuv', l: 'Yuvarla', t: 'cip', o: [['0', 'Yuvarlama'], ['1', '1 ₺'], ['5', '5 ₺'], ['10', '10 ₺']], v: '5' }],
    x => { if (!(x.v > 0)) return 'Miktarı yaz.'; const l = hedef(x).filter(u => yeni(u, x) !== +u.fiyat); if (!l.length) return 'Bu ayarla değişen fiyat yok.'; return yaz(l.map(u => [`urunler/${u.id}`, { fiyat: yeni(u, x) }, 1]), l.length + ' ürünün fiyatı değişti', l.map(u => [`urunler/${u.id}`, { fiyat: u.fiyat }, 1])); },
    { ad: 'Fiyatları değiştir', ozet: x => { if (!(x.v > 0)) return ''; const l = hedef(x).filter(u => yeni(u, x) !== +u.fiyat); return l.length ? `${l.length} ürün değişecek. ${l.slice(0, 4).map(u => `${u.ad} ${nf(+u.fiyat, 2)} → ${nf(yeni(u, x), 2)}`).join(', ')}${l.length > 4 ? '…' : ''}` : 'Değişen fiyat yok.'; } });
}
function bolumForm() {
  const l = bolumler();
  form('Bölümler', l.map((k, i) => [{ id: 'k' + i, l: `${i + 1}. bölüm`, v: k }]).flat().concat([{ id: 'yeni', l: 'Yeni bölüm (isteğe bağlı)' }, { id: 'one', l: 'Başa alınacak bölüm', t: 'sec', o: [['', 'Sıra değişmesin'], ...l.slice(1).map(k => [k, k])] }]),
    x => {
      const yeniAd = l.map((k, i) => x['k' + i].trim()), is = []; for (let i = 0; i < l.length; i++) if (!yeniAd[i]) { if (M.ur.some(u => u.kat === l[i])) return `${l[i]} bölümünde ürün var, önce ürünleri taşı.`; }
      const dolu = yeniAd.filter(Boolean), ek = x.yeni.trim(); if (ek) dolu.push(ek); if (new Set(dolu).size !== dolu.length) return 'Aynı bölüm adı iki kere yazılmış.';
      l.forEach((k, i) => { if (yeniAd[i] && yeniAd[i] !== k) for (const u of M.ur) if (u.kat === k) is.push([u, yeniAd[i]]); }); const bas = x.one && yeniAd[l.indexOf(x.one)], sira = bas ? [bas, ...dolu.filter(k => k !== bas)] : dolu, eski = V.ayar.get('isletme') || {};
      return yaz([['ayar/isletme', { ...eski, kategoriler: sira }], ...is.map(([u, k]) => [`urunler/${u.id}`, { kat: k }, 1])], 'Bölümler kaydedildi', [['ayar/isletme', eski], ...is.map(([u]) => [`urunler/${u.id}`, { kat: u.kat }, 1])]);
    }, { ust: '<p class="kutu">Adını değiştirirsen içindeki ürünler de taşınır. Boş bir bölümü kaldırmak için adını sil.</p>' });
}
Object.assign(ACT, {
  ymasa: masaForm, yind: s => indForm(s.id && (IS.indirimler || []).find(d => d.id === s.id)), toplu: topluForm, ybolum: bolumForm, srl: () => { S.srl = !S.srl; ciz(); },
  yodeme: () => listeForm('Ödeme şekilleri', 'odeme', IS.odeme || YON, 'Nakit kasaya, diğerleri bankaya yazılır. Yemek kartı gibi yenilerini ekleyebilirsin. Veresiye müşterinin cari hesabına yazılır, kullanmıyorsan sil.', l => l.includes('Nakit') ? '' : 'Nakit satırı kalmalı.'),
  yneden: () => listeForm('İptal nedenleri', 'nedenler', IS.nedenler || NEDEN), yelle: () => form('Elle indirim', [{ id: 'e', l: 'Adisyonda elle indirim yazılabilsin mi?', t: 'cip', o: [['1', 'Evet'], ['', 'Hayır, yalnız hazır indirimler']], v: IS.elle === false ? '' : '1' }], x => isYaz({ elle: !!x.e }, 'Elle indirim ayarı kaydedildi')),
  yisletme: () => form('İşletme', [{ id: 'ad', l: 'İşletme adı', v: IS.ad || 'BuN the BuN HMKÜ' }, { id: 'kdv', l: 'Satış KDV oranı (%)', t: 'para', v: IS.kdv }], x => !x.ad.trim() ? 'Adını yaz.' : x.kdv === '' || x.kdv < 0 || x.kdv > 100 ? 'KDV oranı 0 ile 100 arasında olmalı.' : isYaz({ ad: x.ad.trim(), kdv: x.kdv }, 'İşletme bilgisi kaydedildi')),
  urunsira: (s, n) => { const u = urun(s.id), l = M.ur.filter(x => x.kat === u.kat), o = l[l.indexOf(u) + n]; if (o) yaz([[`urunler/${u.id}`, { sira: o.sira }, 1], [`urunler/${o.id}`, { sira: u.sira }, 1]], null, true); },
});
SEK.yon = ['Yönetim', yonEkr];
