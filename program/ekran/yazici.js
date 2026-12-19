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
// Fişi ekrandaki yerleşiminden siyah beyaz noktalara çevirir (203 dpi, milimetrede 8 nokta)
function fisNokta(e, nokta) {
  const k = e.getBoundingClientRect(), o = nokta / k.width, h = Math.ceil(k.height * o), c = document.createElement('canvas'); c.width = nokta; c.height = h; const x = c.getContext('2d', { willReadFrequently: true });
  x.fillStyle = '#fff'; x.fillRect(0, 0, nokta, h); x.scale(o, o); x.translate(-k.left, -k.top); x.fillStyle = '#000'; x.textBaseline = 'alphabetic';
  for (const m of e.querySelectorAll('img')) { const r = m.getBoundingClientRect(); x.drawImage(m, r.left, r.top, r.width, r.height); }
  for (const z of e.querySelectorAll('hr')) { const r = z.getBoundingClientRect(); for (let a = r.left; a < r.right; a += 6) x.fillRect(a, r.top, Math.min(4, r.right - a), 1); }
  const w = document.createTreeWalker(e, NodeFilter.SHOW_TEXT), g = document.createRange();
  for (let n; n = w.nextNode();) { const s = getComputedStyle(n.parentElement); x.font = `${s.fontStyle} ${s.fontWeight} ${s.fontSize} ${s.fontFamily}`; for (const m of n.data.matchAll(/[^ \n\t]+/g)) { g.setStart(n, m.index); g.setEnd(n, m.index + m[0].length); const r = g.getClientRects()[0]; if (!r) continue; const f = x.measureText(m[0]), b = f.fontBoundingBoxAscent + f.fontBoundingBoxDescent; x.fillText(m[0], r.left, r.top + (r.height - b) / 2 + f.fontBoundingBoxAscent); } }
  const p = x.getImageData(0, 0, nokta, h).data, gri = new Float32Array(nokta * h), sat = nokta / 8, v = new Uint8Array(sat * h); for (let i = 0; i < gri.length; i++) gri[i] = .3 * p[i * 4] + .59 * p[i * 4 + 1] + .11 * p[i * 4 + 2];
  for (let y = 0, i = 0; y < h; y++) for (let a = 0; a < nokta; a++, i++) { const d = gri[i], s = d < 128, f = d < 100 || d > 225 ? 0 : d - (s ? 0 : 255); if (s) v[y * sat + (a >> 3)] |= 128 >> (a & 7); if (f) { if (a < nokta - 1) gri[i + 1] += f * .4375; if (y < h - 1) { if (a) gri[i + nokta - 1] += f * .1875; gri[i + nokta] += f * .3125; if (a < nokta - 1) gri[i + nokta + 1] += f * .0625; } } }
  let t = ''; for (let i = 0; i < v.length; i += 8192) t += String.fromCharCode(...v.subarray(i, i + 8192)); return { sat, h, v: btoa(t) };
}
let fisSira = Promise.resolve();
function yazdir(ic) { const r = fisSira.then(() => yazdir1(ic)); fisSira = r.catch(() => {}); return r; }
async function yazdir1(ic) {
  if (!ic) { tost('Yazdırılacak ürün yok'); return false; }
  const e = $('#fis'), en = +yzc().en || 80, mm = en === 58 ? 48 : 72; e.innerHTML = ic; e.style.setProperty('--en', (BEN ? mm : en) + 'mm'); e.className = 'olc';
  await Promise.all([...e.querySelectorAll('img')].map(m => m.decode().catch(() => {}))); await document.fonts.ready;
  if (BEN) { try { const r = await YEREL.cek('fis', fisNokta(e, mm * 8)), j = await r.json(); if (r.ok && j.ok) { e.className = ''; return true; } if (!r.ok) { e.className = ''; tost(j.hata); return false; } } catch { e.className = ''; tost('Kasa sunucusuna ulaşılamadı, fiş çıkmadı'); return false; } }
  // Fiş yazıcısı seçili değilse tarayıcıdan, tek sayfa
  e.style.setProperty('--en', en + 'mm'); const boy = Math.max(40, Math.ceil(e.getBoundingClientRect().height * 25.4 / 96) + 10); e.className = ''; $('#fissayfa').textContent = `@page{size:${en}mm ${boy}mm;margin:0}`;
  if (BEN) { window.print(); return true; }
  const w = window.DESK?.window; let ok = false; const acildi = () => ok = true;
  if (w?.print) return w.print().then(y => y !== false).catch(h => { tost(/^(EBUSY|ENOTSUP)/.test(h?.message) ? 'Pencereye bir kez dokunup tekrar Yazdır\'a bas' : 'Yazdırılamadı, yazıcıyı kontrol et'); return false; });
  addEventListener('beforeprint', acildi, { once: true }); try { window.print(); } catch { } setTimeout(() => { removeEventListener('beforeprint', acildi); if (!ok) tost('Fiş, bilgisayara kurulu uygulamadan yazdırılır'); }, 400);
  return false;
}
Object.assign(ACT, {
  fism: s => { const b = ady(s.id || S.ad); bas(b, C.adisyon(b).sat.filter(x => !x.hz)); }, gonder: () => { const b = ady(S.ad), l = C.adisyon(b).sat.filter(x => !x.gn && !x.hz), y = v => ({ l: Object.fromEntries(l.map(x => [x.id, v])) }), pc = BEN?.yerel || window.DESK?.window?.print; adYaz(b, y({ gn: Date.now(), bs: pc ? true : null }), 'Mutfağa gönderildi', [[`adisyon/${b.id}`, y({ gn: null, bs: null }), 1]]); if (pc) yazdir(fisMutfak(b, l)); },
  gbas: s => { const x = bekFis().find(y => y.b.id === s.id); if (x) bas(x.b, x.l); }, gtamam: s => { const x = bekFis().find(y => y.b.id === s.id); if (x) basildi(x.b, x.l); },  fish: () => yazdir(fisHesap(ady(S.ad))), fisk: s => yazdir(fisHesap(gunF(s.t)[s.id])),
  yyazici: async () => {
    let l = []; if (BEN) { tost('Yazıcılar aranıyor…'); try { l = (await (await YEREL.cek('yazicilar')).json()).l || []; } catch { } $('#tost').hidden = true; }
    form('Yazıcı', [...(BEN ? [{ id: 'ad', l: 'Fiş yazıcısı', t: 'cip', o: [['', 'Kendi bulsun'], ...l.map(y => [y.ad, y.ad]), ['-', 'Tarayıcıdan (PDF, A4)']], v: yzc().ad || '' }] : []), { id: 'en', l: 'Fiş kağıdının genişliği', t: 'cip', o: [['80', '80 mm'], ['58', '58 mm']], v: String(yzc().en) }, { id: 'alt', l: 'Hesap fişinin altındaki yazı', v: yzc().alt, ph: 'Afiyet olsun' }], x => isYaz({ yazici: { ad: x.ad || '', en: +x.en, alt: x.alt.trim() } }, 'Yazıcı ayarı kaydedildi'),
      { ust: BEN ? '<p class="kutu">POS80\'i seç, kaydet, sonra deneme fişi yazdır. "Kendi bulsun" dersen adı POS80 gibi olan yazıcıyı kullanır. PDF yazıcısı A4\'tür, gerçek fiş gibi görünmez.<br><button type="button" style="margin-top:10px" data-git="1" data-g="yden">Deneme fişi yazdır</button></p>' : '<p class="kutu">Yazıcıyı önce Windows\'a tanıt, sonra fişi bilgisayara kurulu uygulamadan yazdır. Açılan pencerede yazıcını seç.</p>' }); },
  yden: async () => { if (await yazdir(`${fisBas({ tip: 'masa', masa: 'DENEME' }, 'YAZICI')}<hr><div class="mk"><b>1 × Dana Etli BuN</b><span class="alt2">İçinde: Kırmızı<br>Yan Soslar: Sarı + Beyaz</span></div><hr><div class="r"><span>ğüşıöç ĞÜŞİÖÇ</span><span>1.440 ₺</span></div><hr><p>Yazı düzgünse ve kağıt kesildiyse tamam.</p>`)) tost('Deneme fişi gönderildi'); },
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
