// Kullanıcılar, telefon bağlantısı, yedek ve çıkış
let KL = null;
const klAl = async () => { KL = await (await YEREL.cek('kullanicilar')).json(); ciz(); }, klYaz = async v => { const r = await YEREL.cek('kullanici', v); if (!r.ok) return (await r.json()).hata; await klAl(); tost(v.sil ? 'Kullanıcı silindi' : 'Kullanıcı kaydedildi'); return true; };
const YT = { siparis: 'Sadece sipariş girer', pc: 'Sipariş girer, hesabı PC\'den alır', her: 'Hesabı telefondan da alır' };
function kullaniciEkr() {
  $('#ust').innerHTML = '<div class="ust"><button data-g="ac" data-sk="yon">‹ Yönetim</button></div><h1>Kullanıcılar</h1><p class="alt">Maaş, ödeme, kasa ve raporları sadece yönetici görür.</p>'; if (!KL) { klAl(); return '<p class="bos">Yükleniyor…</p>'; }
  const a = KL.adres[0], qr = u => { const q = qrcode(0, 'M'); q.addData(u); q.make(); return q.createSvgTag({ cellSize: 6, margin: 12, scalable: true }); };
  return `<section><div class="bas"><h2>Giriş bilgileri</h2><button class="s" data-g="kul">+ Kullanıcı</button></div>${KL.kul.map(u => `<button class="satir" data-g="kul" data-id="${esc(u.id)}"><span><b>${esc(u.ad)}</b><br><span class="mute">${u.rol === 'yonetici' ? 'Yönetici, her şeyi görür' : YT[u.yetki]}</span></span><span aria-hidden="true">›</span></button>`).join('')}</section>
  <section><h2 style="margin-bottom:8px">Telefonla giriş</h2>${a ? `<p>Telefon bu PC ile aynı Wi-Fi'da olmalı. Karekodu okut ya da adresi tarayıcıya yaz.</p><div class="qr">${qr(a)}</div>${KL.adres.map(x => `<p><b>${esc(x)}</b></p>`).join('')}` : '<p class="bos">PC bir ağa bağlı değil.</p>'}</section>
  <section><h2 style="margin-bottom:8px">Yedek</h2><p class="mute">Her gün bu PC'ye kendiliğinden yedek alınır. PC bozulursa diye arada bir indirip başka yere koy. İçinde maaşlar da var.</p><a class="dug" href="yedek" download>Yedeği indir</a></section>
  <section><h2 style="margin-bottom:8px">Güncelleme</h2><p class="mute">Kurulu sürüm ${esc(KL.surum)}. Kayıtların silinmez.</p>${KL.link ? '<button class="k" data-g="gunc" style="width:100%;margin-top:12px">Güncelle</button>' : ''}<div class="cip" style="margin-top:12px"><button data-g="glink">${KL.link ? 'Linki değiştir' : 'Güncelleme linkini gir'}</button><label class="dug" style="margin:0">Dosyadan yükle<input type="file" id="gdos" accept=".json,application/json" style="position:absolute;width:1px;height:1px;opacity:0"></label></div></section>`;
}
ACT.kul = s => { const u = KL.kul.find(x => x.id === s.id), y = u?.rol === 'yonetici'; form(u ? u.ad : 'Yeni kullanıcı', [{ id: 'ad', l: 'Kullanıcı adı', v: u?.ad }, { id: 'sifre', l: u ? 'Yeni şifre (değişmeyecekse boş bırak)' : 'Şifre' }, ...(y ? [] : [{ id: 'yetki', l: 'Ne yapabilsin?', t: 'cip', o: Object.entries(YT), v: u?.yetki || 'pc' }])], x => klYaz({ id: u?.id, ad: x.ad, sifre: x.sifre, yetki: x.yetki }), { sil: u && !y && (async () => { const r = await klYaz({ id: u.id, sil: 1 }); if (r !== true) tost(r); return r === true; }) }); };
ACT.cikis = async () => { if (KSIRA.length) return tost('Kayıtlar gönderiliyor, birazdan tekrar dene'); await YEREL.cek('cikis', {}); location.replace('/'); };
ACT.ygiris = () => { const d = form('Yönetici girişi', [{ id: 'ad', l: 'Kullanıcı adı' }, { id: 'sifre', l: 'Şifre' }], async x => { let r; try { r = await fetch('giris', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(x) }); } catch { return 'Kasa bilgisayarına ulaşılamadı.'; } if (!r.ok) return (await r.json()).hata; location.replace('/'); return true; }, { ad: 'Giriş yap' }); $('#f-sifre').type = 'password'; };
SEK.kullanici = ['Kullanıcılar', kullaniciEkr];
// Excel: gün sonunda yazılan takip dosyası ve istenince kaydedilen maaş dosyası
let XE = null; const xeAl = async () => { XE = await (await YEREL.cek('excelayar')).json(); ciz(); };
const xeTarih = z => new Date(z).toLocaleString('tr-TR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' });
function excelEkr() {
  $('#ust').innerHTML = '<div class="ust"><button data-g="ac" data-sk="yon">‹ Yönetim</button></div><h1>Excel</h1><p class="alt">İşletmeyi Excel\'den izle. Dosyalar senin parolanla açılır.</p>'; if (!XE) { xeAl().catch(() => tost('Kasa bilgisayarına ulaşılamadı')); return '<p class="bos">Yükleniyor…</p>'; }
  if (!XE.var) return `<section><h2 style="margin-bottom:8px">Takip dosyasını kur</h2><p>Satış, ürün, gelir gider, stok, vardiya ve cari her gün sonunda tek Excel dosyasına yazılır. Maaş o dosyada olmaz, buradan ayrı kaydedersin.</p><button class="k" data-g="xayar" style="width:100%;margin-top:14px">Kur</button></section>`;
  return `<section><h2 style="margin-bottom:8px">${esc(XE.ad)}</h2>${XE.hata ? `<p class="kutu">${esc(XE.hata)}</p>` : ''}<p>${XE.kapali ? 'Kendiliğinden yazma kapalı.' : `Her gün yazılır, saat ${esc(XE.saat)}.`} ${XE.z ? `Son yazılan: <b>${xeTarih(XE.z)}</b>` : 'Henüz yazılmadı.'}</p><p class="mute" style="overflow-wrap:anywhere">${esc(XE.klasor)}</p><button class="k" data-g="xyaz" style="width:100%;margin-top:14px">Gün sonu yaz</button><div class="cip" style="margin-top:12px"><button data-g="xindir" data-t="takip">Farklı kaydet</button><button data-g="xayar">Ayarlar</button></div></section>
  <section><h2 style="margin-bottom:8px">Maaşlar</h2><p class="mute">Aylık gider, borç durumu, ödemeler, part time vardiyalar ve ücretler. Yalnız sen kaydedince oluşur, aynı parolayla açılır.</p><button class="s" data-g="xindir" data-t="maas" style="width:100%;margin-top:12px">Maaş Excel'ini kaydet</button></section>`;
}
ACT.xayar = () => form(XE.var ? 'Excel ayarları' : 'Takip dosyasını kur', [{ id: 'parola', l: XE.var ? 'Yeni Excel parolası (değişmeyecekse boş bırak)' : 'Excel parolası (en az 6 karakter)' }, { id: 'saat', l: 'Saat kaçta yazılsın?', t: 'saat', v: XE.saat }, { id: 'klasor', l: 'Kasa bilgisayarında hangi klasöre?', v: XE.klasor }, ...(XE.var ? [{ id: 'kapali', l: 'Kendiliğinden yazsın mı?', t: 'cip', o: [['', 'Yazsın'], ['1', 'Yazmasın']], v: XE.kapali ? '1' : '' }] : [])],
  async x => { const r = await YEREL.cek('excelayar', { parola: x.parola, saat: x.saat, klasor: x.klasor, kapali: !!x.kapali }), j = await r.json(); if (!r.ok) return j.hata; XE = j; ciz(); tost(j.hata || (j.kapali ? 'Kaydedildi' : 'Kaydedildi, dosya yazıldı')); return true; },
  { ust: `<p class="kutu">Parolayı unutursan buradan yenisini koyarsın, dosya yeni parolayla baştan yazılır. ${XE.od ? `OneDrive'a geçmek istersen klasöre şunu yaz: <b style="overflow-wrap:anywhere">${esc(XE.od)}</b>` : ''}</p>` });
ACT.xyaz = async () => { tost('Yazılıyor…'); try { const r = await YEREL.cek('excelayar', { yaz: 1 }), j = await r.json(); if (r.ok) { XE = j; tost('Excel dosyası güncellendi'); } else { tost(j.hata); await xeAl(); } ciz(); } catch { tost('Kasa bilgisayarına ulaşılamadı'); } };
ACT.xindir = async s => {
  const ad = `BuN ${s.t === 'maas' ? 'Maas' : 'Takip'}_${yy(bugun())}.xlsx`; let yer = null; if (window.showSaveFilePicker) try { yer = await showSaveFilePicker({ suggestedName: ad, types: [{ description: 'Excel', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }] }); } catch (e) { if (e.name === 'AbortError') return; }
  try { const r = await YEREL.cek(s.t + '.xlsx'); if (!r.ok) return tost((await r.json()).hata); const b = await r.blob(); if (yer) { const w = await yer.createWritable(); await w.write(b); await w.close(); } else { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = ad; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); } tost('Excel kaydedildi'); } catch { tost('Kaydedilemedi. Dosya açıksa kapatıp tekrar dene.'); }
};
SEK.excel = ['Excel', excelEkr];
// Üst şeritte kim açık
const kimSerit = document.createElement('div'); kimSerit.id = 'kimde'; kimSerit.innerHTML = `<div class="w"><span><b>${esc(BEN.ad)}</b>${YON_ ? ', yönetici' : ''}</span>${!YON_ && BEN.yerel ? '<button data-g="ygiris">Yönetici girişi</button>' : ''}<button data-g="cikis">${YON_ && BEN.donus ? 'Yöneticiden çık' : 'Çıkış'}</button></div>`; document.body.prepend(kimSerit);
// Yönetici PC başından kalkarsa ekran 10 dakikada kapanır
if (YON_) { let z = Date.now(); for (const o of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(o, () => z = Date.now(), { passive: true, capture: true }); setInterval(() => { if (Date.now() - z > 6e5 && !KSIRA.length) ACT.cikis(); }, 15000); }
YEREL.ac();

// Güncelleme: linkten ya da dosyadan. Yenilikler gösterilir, onaylanınca kurulur ve ekran yenilenir
async function guncelleForm(g) {
  const r = await YEREL.cek('guncelle', { g }), j = await r.json(); if (!r.ok) return tost(j.hata); if (j.guncel) return tost(`En güncel sürüm kurulu (${j.surum})`);
  form('Güncelleme ' + j.surum, [], async () => {
    let y; try { y = await fetch('guncelle', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ g, onay: 1, surum: j.surum }) }); } catch { return 'Kasa bilgisayarına ulaşılamadı.'; } if (!y.ok) return (await y.json()).hata;
    for (let i = 0; i < 40; i++) { await new Promise(o => setTimeout(o, 700)); try { if ((await (await fetch('saglik')).json()).surum === j.surum) { location.reload(); return true; } } catch { } } return 'Güncellendi ama program açılmadı. Kasa bilgisayarında BuN Kasa\'yı yeniden aç.';
  }, { ad: 'Güncelle', ust: `<div class="kutu"><b>Yenilikler</b>${j.notlar.map(n => `<p>${esc(n)}</p>`).join('')}</div><p class="mute">Yarım dakika sürer. Sakin bir anda yap, o sırada sipariş girilmesin.</p>` });
}
ACT.gunc = () => { tost('Güncelleme aranıyor…'); guncelleForm().catch(() => tost('Kasa bilgisayarına ulaşılamadı')); };
ACT.glink = () => form('Güncelleme linki', [{ id: 'l', l: 'Link', v: KL.link, ph: 'https://github.com/…' }], async x => { const r = await YEREL.cek('guncelle', { link: x.l.trim() }); if (!r.ok) return (await r.json()).hata; await klAl(); tost('Link kaydedildi'); return true; }, { ust: '<p class="kutu">Bu linkten inen program bu PC\'de çalışır. Sadece kendi linkini yaz.</p>' });
document.body.addEventListener('change', async e => {
  if (e.target.id !== 'gdos' || !e.target.files[0]) return; let g; try { g = JSON.parse(await e.target.files[0].text()); } catch { return tost('Bu dosya güncelleme dosyası değil'); } finally { e.target.value = ''; } guncelleForm(g);
});
