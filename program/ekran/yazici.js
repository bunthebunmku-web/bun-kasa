// Fiş yazdırma ve başka cihazdan gelen siparişin haberi
const yzc = () => ({ en: 80, alt: '', ...(IS.yazici || {}) });
const fisBas = (b, ad) => `${window.LOGO ? `<img src="${window.LOGO}" alt=""><p class="sube">HMKÜ Şubesi</p>` : ''}${ad ? `<h1>${esc(ad)}</h1>` : ''}<p class="bg">${esc(baslik(b))}</p><p>${new Date().toLocaleString('tr-TR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</p>`;
const fisMus = b => [b.tel && telYaz(b.tel), b.tes ? 'Gelip alacak' : b.adres, b.not].filter(Boolean).map(x => `<p>${esc(x)}</p>`).join('');
// Not yoksa da yazılır: mutfak, notun unutulmadığını görür
const notlar = (b, l) => { const n = [b.not && esc(b.not), ...l.filter(x => x.not).map(x => `${esc(x.ad)}: ${esc(x.not)}`)].filter(Boolean); return `<div class="not"><b>Notlar:</b> ${n.length ? n.join('<br>') : 'Yok'}</div>`; };
function fisMutfak(b, l = C.adisyon(b).sat.filter(x => !x.hz)) { return l.length ? `${fisBas(b, 'MUTFAK')}<hr>${l.map(x => `<div class="mk"><b>${x.n} × ${esc(x.ad)}</b>${altSatir(x)}</div>`).join('<hr>')}<hr>${notlar(b, l)}<hr><p class="sef">Eline sağlık ŞEF</p>` : ''; }
function fisHesap(b) {
  const t = C.adisyon(b), r = (a, c, k = '') => `<div class="r ${k}"><span>${a}</span><span>${c}</span></div>`; if (!t.sat.length) return '';
  return `${fisBas(b, IS.ad || (window.LOGO ? '' : 'BuN the BuN HMKÜ'))}${fisMus(b)}<hr>${t.sat.map(l => r(`${l.n} × ${esc(l.ad)}${altSatir(l)}`, l.ik ? 'İkram' : para(l.n * l.f))).join('')}<hr>${t.ind ? r('Ara toplam', para(t.ara)) + r('İndirim', '−' + para(t.ind)) : ''}${r('TOPLAM', para(t.top), 'bg')}${t.od.map(o => r(esc(o.s), para(o.t))).join('')}${t.odenen && t.kalan > 0 ? r('Kalan', para(t.kalan)) : ''}<hr>${yzc().alt ? `<p>${esc(yzc().alt)}</p>` : ''}<p>Bilgi fişidir, mali değeri yoktur.</p>`;
}
async function yazdir(ic) {
  if (!ic) { tost('Yazdırılacak ürün yok'); return false; }
  const e = $('#fis'), en = +yzc().en || 80; e.innerHTML = ic; e.style.setProperty('--en', en + 'mm'); e.className = 'olc'; const boy = Math.max(40, Math.ceil(e.getBoundingClientRect().height * 25.4 / 96) + 8); e.className = '';
  $('#fissayfa').textContent = `@page{size:${en}mm ${boy}mm;margin:0}`;
  if (BEN) { await e.querySelector('img')?.decode().catch(() => {}); window.print(); return true; }
  const w = window.DESK?.window; let ok = false; const acildi = () => ok = true;
  if (w?.print) return w.print().then(y => y !== false).catch(h => { tost(/^(EBUSY|ENOTSUP)/.test(h?.message) ? 'Pencereye bir kez dokunup tekrar Yazdır\'a bas' : 'Yazdırılamadı, yazıcıyı kontrol et'); return false; });
  addEventListener('beforeprint', acildi, { once: true }); try { window.print(); } catch { } setTimeout(() => { removeEventListener('beforeprint', acildi); if (!ok) tost('Fiş, bilgisayara kurulu uygulamadan yazdırılır'); }, 400);
  return false;
}
Object.assign(ACT, {
  fism: s => { const b = ady(s.id || S.ad); bas(b, C.adisyon(b).sat.filter(x => !x.hz)); }, gonder: () => { const b = ady(S.ad), l = C.adisyon(b).sat.filter(x => !x.gn && !x.hz), y = v => ({ l: Object.fromEntries(l.map(x => [x.id, v])) }), pc = BEN?.yerel || window.DESK?.window?.print; adYaz(b, y({ gn: Date.now(), bs: pc ? true : null }), 'Mutfağa gönderildi', [[`adisyon/${b.id}`, y({ gn: null, bs: null }), 1]]); if (pc) yazdir(fisMutfak(b, l)); },
  gbas: s => { const x = bekFis().find(y => y.b.id === s.id); if (x) bas(x.b, x.l); }, gtamam: s => { const x = bekFis().find(y => y.b.id === s.id); if (x) basildi(x.b, x.l); },  fish: () => yazdir(fisHesap(ady(S.ad))), fisk: s => yazdir(fisHesap(gunF(s.t)[s.id])),
  yyazici: () => form('Yazıcı', [{ id: 'en', l: 'Fiş kağıdının genişliği', t: 'cip', o: [['80', '80 mm'], ['58', '58 mm']], v: String(yzc().en) }, { id: 'alt', l: 'Hesap fişinin altındaki yazı', v: yzc().alt, ph: 'Afiyet olsun' }], x => isYaz({ yazici: { en: +x.en, alt: x.alt.trim() } }, 'Yazıcı ayarı kaydedildi'), { ust: BEN ? '<p class="kutu">POS80\'i Windows\'ta varsayılan yazıcı yap. Fişler pencere açılmadan doğrudan oradan çıkar.</p>' : '<p class="kutu">Yazıcıyı önce Windows\'a tanıt, sonra fişi bilgisayara kurulu uygulamadan yazdır. Açılan pencerede yazıcını seç.</p>' }),
});
// Mutfağa gönderilen ama fişi basılmayan siparişler bilgisayarda sesli uyarı olarak kalır
let sesC, calan = new Set(); addEventListener('pointerdown', () => { try { sesC ??= new AudioContext(); sesC.resume(); } catch { } });
const bekFis = () => [...M.ac, ...Object.entries(gunF(isGunu())).filter(([, b]) => b && b.d !== 'iptal' && b.d !== 'zayi' && b.kp > Date.now() - 36e5).map(([id, b]) => ({ ...b, id }))].map(b => ({ b, l: C.adisyon(b).sat.filter(x => x.gn && !x.bs && !x.hz && x.gn > Date.now() - 108e5) })).filter(x => x.l.length);
function basildi(b, l) { const v = { l: Object.fromEntries(l.map(x => [x.id, { gn: x.gn || Date.now(), bs: true }])) }; return ady(b.id) ? adYaz(b, v, null, true) : gunF(isGunu())[b.id] ? yaz([[`gunsatis/${isGunu()}`, { f: { [b.id]: v } }, 1]], null, true) : 0; }
async function bas(b, l) { if (await yazdir(fisMutfak(b, l)) === true) basildi(b, l); }
// Tek "ting"
const cal = () => { try { sesC ??= new AudioContext(); sesC.resume(); const t = sesC.currentTime, g = sesC.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.5, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + 1.1); g.connect(sesC.destination); for (const [f, v] of [[1568, 1], [3136, .3]]) { const o = sesC.createOscillator(), k = sesC.createGain(); k.gain.value = v; o.frequency.value = f; o.connect(k).connect(g); o.start(t); o.stop(t + 1.15); } } catch { } };
// Sipariş penceresi: sıradaki sipariş gösterilir, Yazdır denince mutfak fişi çıkar
function gelenCiz() {
  const e = $('#gelen'), l = (BEN ? BEN.yerel : innerWidth >= 700) ? bekFis() : [], a = l.flatMap(x => x.l.map(y => y.id)), yeni = a.some(i => !calan.has(i)); calan = new Set(a); if (yeni) cal();
  if (!l.length) { if (e.open) e.close(); e.innerHTML = e._h = ''; return; }
  const { b, l: s } = l[0], h = `<div class="fb"><h2>Yeni sipariş</h2>${l.length > 1 ? `<span class="pil">${l.length} sipariş bekliyor</span>` : ''}</div><p class="gm">${esc(baslik(b))}</p>${b.acan ? `<p class="mute">Alan: ${esc(b.acan)}</p>` : ''}${s.map(x => `<div class="gk"><b>${x.n} × ${esc(x.ad)}</b>${altSatir(x)}</div>`).join('')}${notlar(b, s)}<div class="son"><button data-g="gtamam" data-id="${esc(b.id)}">Kapat</button><button class="k" data-g="gbas" data-id="${esc(b.id)}">Yazdır</button></div>`;
  if (e._h !== h) e.innerHTML = e._h = h; if (!e.open) { e.showModal(); e.querySelector('.k').focus(); }
}
$('#gelen').addEventListener('cancel', e => e.preventDefault());
$('#gelen').addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) ACT[b.dataset.g](b.dataset); });
