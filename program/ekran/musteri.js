// Müşteriler: ad, telefon, iki adres ve önceki siparişler. Telefonu yazılan müşteri siparişte kendiliğinden kaydolur.
const telNo = t => String(t || '').replace(/\D/g, '').replace(/^(00)?90(?=\d{10}$)/, '').replace(/^0/, ''), telYaz = t => { const n = telNo(t); return n.length === 10 ? `0${n.slice(0, 3)} ${n.slice(3, 6)} ${n.slice(6, 8)} ${n.slice(8)}` : t || ''; };
const mus = id => { const m = id && V.musteri.get(id); return m ? { ...m, id } : null; }, musAd = m => m.ad || telYaz(m.tel) || 'İsimsiz', kucuk = t => String(t || '').toLocaleLowerCase('tr');
const musSip = m => Object.entries(m?.s || {}).filter(x => x[1]).map(([id, o]) => ({ ...o, id })).sort((a, b) => b.z - a.z), sipYaz = o => o.l.map(l => `${l.n} × ${l.ad}`).join(', '), sipGun = o => kisa(new Date(o.z - 5 * 36e5).toLocaleDateString('sv-SE'));
const SIPMAX = 8;
function musBul(ad, tel) {
  const a = kucuk(ad).trim(), t = telNo(tel); if (a.length < 2 && t.length < 3) return [];
  return [...V.musteri.keys()].map(mus).filter(m => t.length >= 3 ? telNo(m.tel).includes(t) : kucuk(m.ad).split(/\s+/).some((_, i, l) => l.slice(i).join(' ').startsWith(a))).sort((x, y) => (y.n || 0) - (x.n || 0)).slice(0, 4);
}
// Sipariş formuna eklenen müşteri arama, adres seçme ve önceki siparişi tekrarlama
function musForm(b) {
  const paket = paketMi(b.tip), m0 = mus(b.mus), koyM = (m, x, koy) => { x.mus = m.id; koy('ad', m.ad || ''); koy('tel', telYaz(m.tel)); if (paket) koy('adres', m.a1 || m.a2 || ''); };
  const kart = x => {
    const m = mus(x.mus); if (!m) {
      // Paket siparişte bir şey yazılmadan da son müşteriler gelir; yazınca süzülür
      const yazdi = kucuk(x.ad).trim().length >= 2 || telNo(x.tel).length >= 3, son = y => musSip(y)[0]?.z || y.z || 0;
      const l = yazdi ? musBul(x.ad, x.tel) : paket ? [...V.musteri.keys()].map(mus).filter(y => y.a1 || y.a2).sort((a, c) => son(c) - son(a)).slice(0, 6) : [];
      return l.length ? `<div class="oner"><span class="et">${yazdi ? 'Kayıtlı müşteri' : 'Kayıtlı müşteriler'}</span>${l.map(y => `<button type="button" data-o="m:${esc(y.id)}"><b>${esc(musAd(y))}</b> <span class="mute">${esc(telYaz(y.tel))}</span>${paket && (y.a1 || y.a2) ? `<br><span class="mute">${esc(y.a1 || y.a2)}${y.a1 && y.a2 ? ' (+1 adres)' : ''}</span>` : ''}</button>`).join('')}</div>` : '';
    }
    const ad = [m.a1, m.a2].filter(Boolean), s = musSip(m).slice(0, 3);
    return `<div class="kutu oner"><b>${m.n ? `${m.n} önceki sipariş, toplam ${para(m.top || 0)}` : 'Kayıtlı müşteri, kapanmış siparişi yok'}</b>${m.not ? `<span>${esc(m.not)}</span>` : ''}${paket && !x.tes ? ad.length ? `<span class="et">${ad.length > 1 ? 'Adres seç' : 'Kayıtlı adres'}</span>${ad.map((a, i) => `<button type="button" data-o="a:${i}" aria-pressed="${(x.adres || '').trim() === a}">${ad.length > 1 ? `Adres ${i + 1}: ` : ''}${esc(a)}</button>`).join('')}${ad.includes((x.adres || '').trim()) ? '' : '<span class="mute">Yeni adres yazıldı, müşteriye kaydedilecek.</span>'}` : '<span class="mute">Kayıtlı adresi yok, adresi aşağıya yaz.</span>' : ''}${s.length ? `<span class="et">Önceki siparişleri</span>${s.map(o => `<button type="button" data-o="s:${esc(o.id)}" aria-pressed="${x.tkr === o.id}">${sipGun(o)}: ${esc(sipYaz(o))}<br><span class="mute">${x.tkr === o.id ? 'Hesaba eklenecek' : 'Aynısını ekle'}</span></button>`).join('')}` : ''}</div>`;
  };
  const alan = musteriAlan(m0 && !b.id ? { ...b, ad: m0.ad, tel: telYaz(m0.tel), adres: m0.a1 || '' } : b); if (b.tip !== 'trendyol') { const i = alan.findIndex(a => a.id === 'tel'); alan.splice(i + 1, 0, { id: 'mus', t: 'yer', v: b.mus || '', h: kart }); }
  return { alan, degis: (id, x, koy) => { const m = (id === 'ad' || id === 'tel') && mus(x.mus); if (m && (x.ad !== (m.ad || '') || telNo(x.tel) !== telNo(m.tel))) { x.mus = ''; x.tkr = ''; }
    // Numara tam yazılınca kayıtlı müşteri kendiliğinden seçilir
    if (id === 'tel' && !x.mus && telNo(x.tel).length === 10) { const y = [...V.musteri.keys()].map(mus).find(z => telNo(z.tel) === telNo(x.tel)); if (y) koyM(y, x, koy); } }, tikla: (v, x, koy) => { const [t, k] = [v[0], v.slice(2)], m = mus(t === 'm' ? k : x.mus); if (!m) return; if (t === 'm') koyM(m, x, koy); if (t === 'a') koy('adres', [m.a1, m.a2].filter(Boolean)[k]); if (t === 's') x.tkr = x.tkr === k ? '' : k; } };
}
// Formdan müşteri kaydını çıkarır: yeni müşteri açar ya da eksik bilgisini tamamlar
function musKaydet(x, tip) {
  if (tip === 'trendyol') return { mus: '', isler: [] };
  const t = telNo(x.tel), adr = paketMi(tip) && !x.tes ? (x.adres || '').trim() : '', m = mus(x.mus) || (t.length === 10 && [...V.musteri.keys()].map(mus).find(y => telNo(y.tel) === t)) || null;
  if (m) { const d = {}; if (!m.ad && x.ad?.trim()) d.ad = x.ad.trim(); if (!m.tel && t) d.tel = t; if (adr && ![m.a1, m.a2].includes(adr)) { if (!m.a1) d.a1 = adr; else if (!m.a2) d.a2 = adr; } return { mus: m.id, isler: Object.keys(d).length ? [[`musteri/${m.id}`, d, 1]] : [] }; }
  if (t.length !== 10) return { mus: '', isler: [] };
  const id = 'm-' + t; return { mus: id, isler: [[`musteri/${id}`, { ad: (x.ad || '').trim(), tel: t, a1: adr, a2: '', not: '', n: 0, top: 0, s: {}, z: Date.now() }]] };
}
// Önceki siparişin ürünleri bugünkü fiyatla yeniden yazılır; satıştan kalkan ürün atlanır
function tekrarSatir(m, sid) {
  const o = musSip(m).find(y => y.id === sid), l = {}; if (!o) return { l, yok: [] }; const yok = []; let z = Date.now();
  const var_ = i => { const u = urun(i); return u && !u.pasif; };
  for (const { ad, n, ...k } of o.l) { const u = urun(k.i); if (!var_(k.i) || [...(k.sec || []), ...(k.ss || []).flat(), ...(k.is || []).flat(), ...(k.ic || [])].some(i => !var_(i))) { yok.push(ad); continue; } const ekf = C.k2((k.ek || []).length * kiviF()); l[kno() + z.toString(36).slice(-3)] = { ...k, ad: u.ad, n, ekf, f: C.k2(+u.fiyat + ekf), z: z++ }; }
  return { l, yok };
}
const yokSoyle = yok => yok.length && setTimeout(() => tost(`Artık satışta olmadığı için eklenmedi: ${yok.join(', ')}`), 400);
// Adisyon kapanınca ya da yeniden açılınca müşterinin geçmişi
function musKapat(b, top) {
  const m = mus(b.mus); if (!m) return []; const s = musSip(m).filter(o => o.id !== b.id), at = Object.fromEntries(s.slice(SIPMAX - 1).map(o => [o.id, null]));
  return [[`musteri/${m.id}`, { n: (m.n || 0) + 1, top: C.k2((m.top || 0) + top), s: { ...at, [b.id]: { z: Date.now(), t: top, tp: b.tip, l: C.adisyon(b).sat.map(({ id, hz, gn, bs, z, f, ik, ekf, ...l }) => l) } } }, 1]];
}
const musAc = (b, id, top) => { const m = mus(b.mus); return m ? [[`musteri/${m.id}`, { n: Math.max(0, (m.n || 0) - 1), top: Math.max(0, C.k2((m.top || 0) - top)), s: { [id]: null } }, 1]] : []; };
const musHam = id => V.musteri.has(id) ? [[`musteri/${id}`, V.musteri.get(id)]] : [];

function kimForm(b) {
  const q = musForm(b);
  form(`${b.masa}, kim oturuyor?`, q.alan, x => { const k = musKaydet(x, b.tip), t = x.tkr ? tekrarSatir(mus(x.mus), x.tkr) : { l: {}, yok: [] }; yokSoyle(t.yok); return yaz([[`adisyon/${b.id}`, { ad: (x.ad || '').trim() || (mus(x.mus)?.ad ?? ''), tel: x.tel || '', mus: k.mus, ...(x.tkr ? { l: t.l } : {}) }, 1], ...k.isler], 'Müşteri yazıldı', true); },
    { degis: q.degis, tikla: q.tikla, ust: '<p class="mute" style="margin-bottom:12px">Sadece isim yazman yeterli. Telefonu da yazarsan müşterilere kaydolur.</p>' });
}
function musteriEkr() {
  const son = m => musSip(m)[0]?.z || 0, l = [...V.musteri.keys()].map(mus).sort((a, b) => son(b) - son(a) || musAd(a).localeCompare(musAd(b), 'tr')), q = kucuk(S.ma), ara = m => kucuk(`${m.ad} ${telNo(m.tel)} 0${telNo(m.tel)} ${telYaz(m.tel)} ${m.a1} ${m.a2}`);
  $('#ust').innerHTML = `<h1>Müşteriler</h1><p class="alt"><span>${l.length} kayıtlı müşteri</span></p>`;
  return `<section class="tam"><div class="araba"><input id="mara" type="search" placeholder="İsim, telefon ya da adres ara" aria-label="Müşteri ara" value="${esc(S.ma || '')}"><button class="s" data-g="musteri">+ Müşteri</button></div>${l.length ? '' : '<p class="bos">Henüz müşteri yok. Telefon siparişinde numarasını yazdığın müşteri buraya kendiliğinden gelir.</p>'}<p class="bos" id="musyok" hidden>Eşleşen müşteri yok.</p></section>${l.length ? `<section class="musl">${l.map(m => `<button class="satir" data-g="musteri" data-id="${esc(m.id)}" data-ara="${esc(ara(m))}"${q && !ara(m).includes(q) ? ' hidden' : ''}><span><b>${esc(musAd(m))}</b><br><span class="mute">${esc([m.ad ? telYaz(m.tel) : '', m.a1].filter(Boolean).join(', '))}${son(m) ? `<br>Son: ${sipGun(musSip(m)[0])}, ${esc(sipYaz(musSip(m)[0]))}` : ''}</span></span><span class="sag"><b>${tl(m.top || 0)}</b><br><span class="mute">${m.n || 0} sipariş</span></span></button>`).join('')}</section>` : ''}`;
}
function musteriForm(m) {
  const s = musSip(m);
  form(m ? musAd(m) : 'Yeni müşteri', [{ id: 'ad', l: 'Adı', v: m?.ad }, { id: 'tel', l: 'Telefon', v: telYaz(m?.tel), ph: '05..' }, { id: 'a1', l: 'Adres 1', t: 'uzun', v: m?.a1 }, { id: 'a2', l: 'Adres 2 (isteğe bağlı)', t: 'uzun', v: m?.a2 }, { id: 'not', l: 'Not', v: m?.not, ph: 'Zili çalma, acı sevmez' }],
    x => { const t = telNo(x.tel); if (!x.ad.trim() && !t) return 'Adını ya da telefonunu yaz.'; if (t && t.length !== 10) return 'Telefon numarası eksik görünüyor.'; const e = t && [...V.musteri.keys()].map(mus).find(y => y.id !== m?.id && telNo(y.tel) === t); if (e) return `Bu numara ${musAd(e)} adına kayıtlı.`; const d = { ad: x.ad.trim(), tel: t, a1: x.a1.trim(), a2: x.a2.trim(), not: x.not.trim() }; return m ? yaz([[`musteri/${m.id}`, d, 1]], 'Müşteri kaydedildi', [[`musteri/${m.id}`, { ad: m.ad, tel: m.tel, a1: m.a1, a2: m.a2, not: m.not }, 1]]) : yaz([[`musteri/${t ? 'm-' + t : 'm-' + kno()}`, { ...d, n: 0, top: 0, s: {}, z: Date.now() }]], 'Müşteri kaydedildi'); },
    { ust: m ? `<div class="kutu"><b>${m.n || 0} sipariş, toplam ${para(m.top || 0)}</b>${s.map(o => `<details><summary>${sipGun(o)}, ${TIP[o.tp] || ''}, ${para(o.t)}</summary>${o.l.map(l => `<p>${l.n} × ${esc(l.ad)}${altSatir(l)}</p>`).join('')}</details>`).join('')}<div class="cip" style="margin-top:12px"><button type="button" data-git="1" data-g="yeniad" data-t="telefon" data-mus="${esc(m.id)}">Telefon siparişi aç</button><button type="button" data-git="1" data-g="yeniad" data-t="gelal" data-mus="${esc(m.id)}">Gel-al aç</button></div></div>` : '', sil: m && YON_ && (() => yaz([[`musteri/${m.id}`, null]], musAd(m) + ' silindi')) });
}
document.body.addEventListener('input', e => { if (e.target.id !== 'mara') return; S.ma = e.target.value; const q = kucuk(S.ma).trim(); let n = 0; for (const b of document.querySelectorAll('.musl [data-ara]')) { b.hidden = !!q && !b.dataset.ara.includes(q); n += !b.hidden; } $('#musyok').hidden = !q || n > 0; });
Object.assign(ACT, { kim: () => kimForm(ady(S.ad)), musteri: s => musteriForm(mus(s.id)) });
SEK.musteri = ['Müşteriler', musteriEkr];
