const BEN = window.BEN, YON_ = !BEN || BEN.rol === 'yonetici', KASA = !BEN || BEN.kasa, FISCI = !BEN || BEN.yerel;
const C = Calc, $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const GUN = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'], GK = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'];
const AY = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const PERF = ['Dakiklik', 'İş Kalitesi', 'Hız ve Verimlilik', 'Müşteri İletişimi', 'Ekip Çalışması', 'Hijyen ve Düzen', 'Sorumluluk', 'İnisiyatif', 'Kurallara Uyum', 'Öğrenme ve Gelişim'];
const GELIR = ['Nakit', 'Kart (POS)', 'Havale/EFT', 'Trendyol Go', 'Diğer'], GIDER = ['Malzeme', 'İçecek', 'Ambalaj', 'Kira', 'Elektrik, su, gaz', 'Kurye ve yakıt', 'Komisyon', 'Vergi ve muhasebe', 'Reklam', 'Bakım ve demirbaş', 'Diğer'];
const yerel = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const bugun = () => yerel(new Date()), isGunu = () => yerel(new Date(Date.now() - 5 * 36e5)); // gece 05:00'e kadar önceki iş günü
const nf = (n, k = 0) => (Math.abs(n) < .005 ? 0 : n).toLocaleString('tr-TR', { minimumFractionDigits: k && Math.abs(n % 1) > .004 ? k : 0, maximumFractionDigits: k });
const tl = n => nf(Math.round(n)) + ' ₺', sa = n => nf(n, 2) + ' sa';
const kisa = t => t ? +t.slice(8) + ' ' + AY[+t.slice(5, 7) - 1].slice(0, 3) : '–', ayAd = t => AY[+t.slice(5, 7) - 1] + ' ' + t.slice(0, 4);
const slug = s => s.toLocaleLowerCase('tr').replace(/[çğıöşü]/g, c => 'cgiosu'['çğıöşü'.indexOf(c)]).replace(/[^a-z0-9]+/g, '-');
const rnd = () => Math.random().toString(36).slice(2, 8);
const sayi = s => { const n = parseFloat(String(s ?? '').trim().replace(/[₺\s]/g, '').replace(/\.(?=\d{3}(\D|$))/g, '').replace(',', '.')); return isFinite(n) ? n : 0; };
const yy = t => t.slice(2).replace(/-/g, '');

const KOL = ['kisiler', 'ucretler', 'vardiyalar', 'gunler', 'odemeler', 'performans', 'ayar', 'kasa', 'urunler', 'adisyon', 'gunsatis', 'satisay', 'stok', 'stokhar', 'cari', 'fatura', 'musteri', 'kasagun', 'borc'];
const SV = Object.fromEntries(KOL.map(k => [k, new Map()])), V = Object.fromEntries(KOL.map(k => [k, new Map()])), hazir = new Set();
let IS = {}, db = null, indir = null, hata = '', M, AYAR, PLAN, S = { sek: 'ana', gun: isGunu(), ay: C.monthStart(bugun()), hafta: isGunu(), tum: false, kp: 'gun', kg: isGunu() };

function kur() {
  const g = V.ayar.get('genel') || {}, L = k => [...V[k]].map(([id, v]) => ({ ...v, id }));
  AYAR = { aylikSaat: 225, mesaiKatsayi: 1.5, ilkAy: C.monthStart(bugun()), kayitBas: bugun(), tanimlar: [], perf: PERF, gelirKat: GELIR, giderKat: GIDER, ...g };
  PLAN = V.ayar.get('plan')?.bloklar || [];
  M = C.motor({ kisiler: L('kisiler').sort((a, b) => (a.sira || 0) - (b.sira || 0)), ucretler: L('ucretler'), vardiyalar: L('vardiyalar'), gunler: L('gunler'), odemeler: L('odemeler'), ayar: AYAR }, bugun());
  M.v = L('vardiyalar'); M.o = L('odemeler').sort((a, b) => a.tarih < b.tarih ? 1 : -1); M.p = L('performans'); M.u = L('ucretler'); M.kas = L('kasa'); M.k = C.kasa(M.kas, M.o); M.kg = L('kasagun'); M.bo = C.borclar(L('borc'), M.kas, bugun());
  IS = { masa: 10, kdv: 10, kategoriler: [], sabit: [], hesap: null, ...(V.ayar.get('isletme') || {}) };
  M.ur = L('urunler').sort((a, b) => (a.sira || 0) - (b.sira || 0)); M.ac = L('adisyon').sort((a, b) => a.ac - b.ac); M.sy = L('satisay'); M.gs = V.gunsatis; M.sh = L('stokhar'); M.f = L('fatura').sort((a, b) => a.tarih < b.tarih ? 1 : -1);
  M.st = C.stokMotor({ stoklar: L('stok').sort((a, b) => a.ad.localeCompare(b.ad, 'tr')), stokhar: M.sh, faturalar: M.f, urunler: M.ur, satisay: M.sy });
  M.mu = C.muhasebe({ cariler: L('cari').sort((a, b) => a.ad.localeCompare(b.ad, 'tr')), faturalar: M.f, kasa: M.kas, odemeler: M.o, hesap: IS.hesap, kdv: +IS.kdv || 0 }, bugun());
}

// Kayıt sırası: her işlem önce ekranda görünür, sonra gönderilir. İnternet yoksa bekler, bağlanınca gider.
// İşlem: [yol, veri] yazar, [yol, null] siler, [yol, veri, 1] alanları birleştirir.
const KON = 'pd-k-' + (BEN ? BEN.id + '-' : '');
let KSIRA = [], akiyor = false, sid = ''; try { sid = sessionStorage.getItem('pd-sid') || Math.random().toString(36).slice(2, 10); sessionStorage.setItem('pd-sid', sid); } catch { sid = 'x'; }
const derin = (a, b) => { const r = { ...(a || {}) }; for (const k in b) r[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? derin(typeof r[k] === 'object' && !Array.isArray(r[k]) ? r[k] : {}, b[k]) : b[k]; return r; };
const isle = (m, [y, v, b]) => { const id = y.split('/')[1]; if (!v) m.delete(id); else if (b) { if (m.has(id)) m.set(id, derin(m.get(id), v)); } else m.set(id, v); };
const uygula = k => { const m = new Map(SV[k]); for (const i of KSIRA) if (i[0].startsWith(k + '/')) isle(m, i); V[k] = m; };
const siraSakla = () => { try { KSIRA.length ? localStorage.setItem(KON + sid, JSON.stringify({ t: Date.now(), q: KSIRA })) : localStorage.removeItem(KON + sid); } catch { } };
function siraAl() { try { for (const k of Object.keys(localStorage)) if (k.startsWith(KON)) { const x = JSON.parse(localStorage.getItem(k)); if (k === KON + sid || Date.now() - x.t > 60000) { KSIRA.push(...x.q); localStorage.removeItem(k); } } } catch { } siraSakla(); }
function agDurum() { const e = $('#ag'), n = KSIRA.length, yok = !BEN && navigator.onLine === false; e.hidden = !(yok || (n && agTakildi)); e.textContent = BEN ? (agTakildi ? `Kasa bilgisayarına ulaşılamıyor. ${n} kayıt bekliyor, bağlanınca gönderilecek.` : '') : yok || agTakildi ? `İnternet yok. ${n ? n + ' kayıt bekliyor, bağlanınca gönderilecek.' : 'Kayıt yapabilirsin, bağlanınca gönderilir.'}` : ''; }
let agTakildi = false;
async function bosalt() {
  if (akiyor || !db || !KSIRA.length) return agDurum(); akiyor = true;
  while (KSIRA.length) {
    const i = KSIRA[0], [y, v, b] = i, r = db.doc(y); let zam;
    try { await Promise.race([v ? b ? r.update(v) : r.set(v) : r.delete(), new Promise((_, no) => zam = setTimeout(() => no({ code: 'unavailable' }), 10000))]); clearTimeout(zam); agTakildi = false; }
    catch (e) {
      clearTimeout(zam); let at = null;
      if (e?.code === 'invalid_argument') { let yokMu = false; if (b) try { yokMu = !(await r.get()).exists; } catch { } if (yokMu && !y.startsWith('adisyon/')) { KSIRA[0] = [y, v, 0, i[3]]; continue; } at = yokMu ? '' : 'Kaydedilemedi: düzenleme yetkin yok'; }
      else if (e?.code === 'quota_exceeded') at = 'Kaydedilemedi: depolama dolu';
      else if (['revoked', 'not_granted', 'capability_disabled', 'capability_removed'].includes(e?.code)) { hata = 'Kayıt bağlantısı koptu. Sayfayı yenile, bekleyen kayıtların kaybolmaz.'; break; }
      if (at == null) { agTakildi = e?.code !== 'resource_exhausted'; break; }
      // Bir adım reddedilince aynı işlemin kalan adımları gönderilmez (ör. kapatma reddedilirse hesap silinmez)
      const gr = i[3], at2 = KSIRA.filter((x, j) => j && gr && x[3] === gr); KSIRA.shift(); if (at2.length) KSIRA = KSIRA.filter(x => !at2.includes(x)); siraSakla(); for (const k of new Set([y, ...at2.map(x => x[0])].map(x => x.split('/')[0]))) uygula(k); if (at) tost(at); cizSonra(); continue;
    }
    isle(SV[y.split('/')[0]], i); KSIRA.shift(); siraSakla();
  }
  akiyor = false; siraSakla(); agDurum();
}
async function yaz(isler, mesaj, geri) {
  if (!db) return tost('Kayıt yapılamıyor, bağlantı yok');
  const grup = 'g' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); isler = isler.map(([y, v, b]) => [y, v && JSON.parse(JSON.stringify(v)), b ? 1 : 0, grup]);
  const eski = Array.isArray(geri) ? geri : isler.map(([y]) => { const [k, id] = y.split('/'); return [y, V[k].get(id) || null]; });
  KSIRA.push(...isler); siraSakla(); for (const k of new Set(isler.map(i => i[0].split('/')[0]))) uygula(k); cizSonra(); bosalt();
  if (mesaj) tost(mesaj, geri === true ? null : () => yaz(eski, 'Geri alındı', true)); return true;
}
let tz;
function tost(m, geri) { const t = $('#tost'); t.innerHTML = '<span></span>' + (geri ? '<button>Geri al</button>' : ''); t.firstChild.textContent = m; t.style.paddingRight = geri ? '' : '16px'; if (geri) t.lastChild.onclick = () => { t.hidden = true; geri(); }; t.hidden = false; const ev = $('#dlg').open ? $('#dlg') : document.body; ev.append(t); clearTimeout(tz); tz = setTimeout(() => t.hidden = true, document.body.classList.contains("hes") ? 4000 : 6000); }

// Form penceresi
function form(baslik, alanlar, kaydet, o = {}) {
  const d = $('#dlg'), val = {}; for (const a of alanlar) val[a.id] = a.v ?? '';
  const cokDug = a => [...a.o, ...(a.secimsiz ? [] : [['-', a.yok || 'Sos yok']])].map(([k, l]) => { const n = (val[a.id] || []).filter(x => x === k).length; return `<button type="button" data-k="${a.id}" data-v="${esc(k)}" aria-pressed="${n > 0}">${esc(l)}${n > 1 ? ' ×' + n : ''}</button>`; }).join('');
  const ciz = a => {
    if (a.t === 'bas') return `<h3 class="fbas" data-al="${a.id}">${esc(a.l)}</h3>`;
    if (a.t === 'yer') return `<div data-al="${a.id}" data-yer="${a.id}"></div>`;
    const i = 'f-' + a.id, v = esc(val[a.id]);
    let h = a.t === 'cip' ? `<div class="cip" role="group" aria-label="${esc(a.l)}">${a.o.map(x => { const [k, l] = Array.isArray(x) ? x : [x, x]; return `<button type="button" data-c="${a.id}" data-v="${esc(k)}" aria-pressed="${String(val[a.id]) === String(k)}">${esc(l)}</button>`; }).join('')}</div>`
      : a.t === 'cok' ? `<div class="cip" role="group" aria-label="${esc(a.l)}" data-cok="${a.id}">${cokDug(a)}</div>`
      : a.t === 'saat' ? `<div class="adim"><button type="button" data-ad="-30" data-i="${a.id}" aria-label="30 dakika geri">−</button><input id="${i}" type="time" value="${v}"><button type="button" data-ad="30" data-i="${a.id}" aria-label="30 dakika ileri">+</button></div>`
      : a.t === 'adim' ? `<div class="adim"><button type="button" data-ar="-${a.a}" data-i="${a.id}" aria-label="Azalt">−</button><input id="${i}" inputmode="decimal" value="${esc(nf(+val[a.id] || 0, 2))}"><button type="button" data-ar="${a.a}" data-i="${a.id}" aria-label="Artır">+</button></div>`
      : a.t === 'sec' ? `<select id="${i}">${a.o.map(([k, l]) => `<option value="${esc(k)}"${String(k) === String(val[a.id]) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : a.t === 'uzun' ? `<textarea id="${i}">${v}</textarea>`
      : `<input id="${i}" type="${a.t === 'tarih' ? 'date' : 'text'}"${a.t === 'para' ? ' inputmode="decimal" placeholder="0"' : ''} value="${a.t === 'para' && val[a.id] !== '' ? esc(nf(+val[a.id], 2)) : v}"${a.ph ? ` placeholder="${esc(a.ph)}"` : ''}>`;
    return `<div class="al" data-al="${a.id}">${['cip', 'cok'].includes(a.t) ? `<span class="et">${esc(a.l)}</span>` : `<label for="${i}">${esc(a.l)}</label>`}${h}</div>`;
  };
  d.innerHTML = `<form novalidate><div class="fb"><h2 id="dbas">${esc(baslik)}</h2><button type="button" data-kapat>Kapat</button></div>${o.ust || ''}${alanlar.map(ciz).join('')}<div class="ozet" aria-live="polite"></div><div class="son">${o.sil ? '<button type="button" class="kir" data-sil>Sil</button>' : ''}${kaydet ? `<button class="k">${esc(o.ad || 'Kaydet')}</button>` : ''}</div></form>`;
  const oku = () => { for (const a of alanlar) { const e = d.querySelector('#f-' + a.id); if (e) val[a.id] = ['para', 'adim'].includes(a.t) ? (e.value.trim() === '' ? '' : sayi(e.value)) : e.value; } return val; };
  const koy = (id, v) => { val[id] = v; const a = alanlar.find(x => x.id === id), e = d.querySelector('#f-' + id), c = d.querySelector(`[data-cok="${id}"]`); if (c) c.innerHTML = cokDug(a); if (e) e.value = ['para', 'adim'].includes(a.t) && v !== '' ? nf(+v, 2) : v; d.querySelectorAll(`[data-c="${id}"]`).forEach(b => b.setAttribute('aria-pressed', b.dataset.v === String(v))); };
  const taze = id => { oku(); o.degis?.(id, val, koy); for (const a of alanlar) if (a.t === 'yer') { const e = d.querySelector(`[data-yer="${a.id}"]`), h = a.h(val); if (e._h !== h) e.innerHTML = e._h = h; } for (const a of alanlar) if (a.t === 'cok') { const e = d.querySelector(`[data-al="${a.id}"] .et`); if (e) e.textContent = typeof a.et === 'function' ? a.et(val) : a.l; }
    for (const a of alanlar) if (a.eger) d.querySelector(`[data-al="${a.id}"]`).hidden = !a.eger(val); d.querySelector('.ozet').textContent = o.ozet?.(val) || ''; };
  d.oninput = e => taze(e.target.id.slice(2));
  d.onclick = async e => {
    const b = e.target.closest('button'); if (e.target === d || b?.dataset.kapat != null) return d.close(); if (!b) return; const s = b.dataset;
    if (s.o) { oku(); o.tikla?.(s.o, val, koy); taze(); }
    else if (s.k) { const a = alanlar.find(x => x.id === s.k), mx = a.max(val); let l = [...(val[s.k] || [])].filter(x => x !== '-'); if (s.v === '-') l = (val[s.k] || []).includes('-') ? [] : ['-']; else if (a.tekil) l = l.includes(s.v) ? l.filter(x => x !== s.v) : [...l, s.v]; else if (l.length < mx) l.push(s.v); else if (l.includes(s.v)) l = l.filter(x => x !== s.v); else { l.shift(); l.push(s.v); } val[s.k] = l; d.querySelector(`[data-cok="${s.k}"]`).innerHTML = cokDug(a); d.querySelector(`[data-k="${s.k}"][data-v="${CSS.escape(s.v)}"]`)?.focus({ preventScroll: true }); taze(s.k); }
    else if (s.c) { val[s.c] = s.v; koy(s.c, s.v); taze(s.c); }
    else if (s.ad) { const x = C.hm(d.querySelector('#f-' + s.i).value) ?? 12, m = ((Math.round(x * 60) + +s.ad) % 1440 + 1440) % 1440; koy(s.i, String(m / 60 | 0).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0')); taze(s.i); }
    else if (s.ar) { koy(s.i, Math.max(0, sayi(d.querySelector('#f-' + s.i).value) + +s.ar)); taze(s.i); }
    else if (s.sil != null && await o.sil()) d.close();
    else if (s.git) { d.close(); git(s); }
  };
  d.onsubmit = async e => { e.preventDefault(); oku(); const b = d.querySelector('.son .k'); if (b.disabled) return; b.disabled = true; const r = await kaydet(val); b.disabled = false; if (r === true) d.close(); else if (typeof r === 'string') d.querySelector('.ozet').textContent = r; };
  d.onclose = () => document.body.append($('#tost'));
  if (!d.open) d.showModal(); d.scrollTop = 0; taze();
}

// ---------- Ana sayfa ----------
const IKON = { musteri: 'M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8M4 21c0-4.500 3.500-7 8-7s8 2.500 8 7', yon: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 4.500v5M9 14.500v5', kasa: 'M4 18V9M10 18V5M16 18v-7M3 21h18M20 18V7', adisyon: 'M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6', menu: 'M5 4h11a3 3 0 0 1 3 3v13H8a3 3 0 0 1-3-3zM9 9h6M9 13h6', stok: 'M4 8l8-4 8 4v8l-8 4-8-4zM4 8l8 4 8-4M12 12v8', muh: 'M5 3h14v18H5zM8 7h8M8 12h2M12 12h2M16 12h.01M8 16h2M12 16h2M16 16h.01', bugun: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18', odeme: 'M3 7h18v11H3zM3 11h18M7 15h3', plan: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h3M13 17h3', rapor: 'M5 20V11M12 20V4M19 20v-6M3 20h18', borc: 'M4 6h16v12H4zM8 10h8M8 14h5M17 3v4M7 3v4', ekip: 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7M2.500 20c0-4 3-6 6.500-6s6.500 2 6.500 6M16 4.500a3.500 3.500 0 0 1 0 6.500M18 14.500c2 .8 3.500 2.700 3.500 5.500' };
const ANA = [['adisyon', 'Adisyon'], ['kasa', 'Gelir gider'], ['muh', 'Muhasebe'], ['borc', 'Borçlar'], ['stok', 'Stok'], ['musteri', 'Müşteriler'], ['bugun', 'Vardiya'], ['odeme', 'Maaş ödemeleri'], ['plan', 'Haftalık plan'], ['rapor', 'Personel raporu'], ['ekip', 'Ekip'], ['yon', 'Yönetim']];
function anaEkr() {
  $('#ust').innerHTML = window.LOGO ? `<h1 class="marka"><img src="${window.LOGO}" alt="BuN the BuN"><span>${esc(IS.ad || 'HMKÜ Şubesi')}</span></h1>` : `<h1>${esc(IS.ad || 'BuN the BuN HMKÜ')}</h1>`;
  const gv = YON_ ? [!BEN.kk && 'şifreni unutursan diye kurtarma kodu', !BEN.dy && 'yedeğin başka bir yere kopyası'].filter(Boolean) : [];
  return `${gv.length ? `<div class="uyari"><b>Eksik:</b><span>${gv.join(', ')}</span><button data-g="ac" data-sk="kullanici">Kur</button></div>` : ''}<section><div class="izgara">${(YON_ ? ANA : ANA.filter(x => ['adisyon', 'musteri'].includes(x[0]))).map(([k, ad]) => `<button class="kutucuk" data-g="ac" data-sk="${k}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${IKON[k]}"/></svg><b>${ad}</b></button>`).join('')}</div></section>`;
}

// ---------- Bugün ----------
const ptDurum = ['Tamamlandı', 'Geç Kaldı', 'Gelmedi', 'İzinli'];
const tanimlar = tzMi => AYAR.tanimlar.filter(t => t.kod.startsWith('TZ') === tzMi);
const aralik = (a, b) => { const x = C.hm(a); return [x < 5 ? x + 24 : x, (x < 5 ? x + 24 : x) + (C.saatFark(a, b) || 0)]; };
function gunDurumu(t) {
  const kay = M.v.filter(v => v.tarih === t), aktif = new Set(M.pt.filter(k => M.calisiyor(k, t)).map(k => k.ad));
  const bek = PLAN.filter(b => b.tur === 'PT' && b.gun === C.dow(t) && aktif.has(b.ad)).filter(b => !kay.some(v => {
    if (v.ad !== b.ad) return false; if (v.pb) { if (v.pb === b.bas) return true; } const [a, c] = aralik(b.bas, b.bit); if (!v.giris) { const d = M.tanim(v.kod); return !v.pb && d?.bas === b.bas; } const [x, y] = aralik(v.giris, v.cikis); return x < c && y > a;
  })).sort((a, b) => aralik(a.bas, a.bit)[0] - aralik(b.bas, b.bit)[0]);
  return { kay, bek };
}
const plandan = (b, t, durum = 'Tamamlandı') => [`vardiyalar/${t}-${slug(b.ad)}-${b.bas.replace(':', '')}`, { tarih: t, ad: b.ad, kod: tanimlar(false).find(x => x.bas === b.bas && x.bit === b.bit)?.kod || 'V3', plan: C.saatFark(b.bas, b.bit), pb: b.bas, giris: durum === 'Gelmedi' ? '' : b.bas, cikis: durum === 'Gelmedi' ? '' : b.bit, mola: 0, durum, not: '' }];
function eksikler() { const r = []; for (let t = C.max(AYAR.uyariBas || AYAR.kayitBas, C.add(isGunu(), -30)); t < isGunu(); t = C.add(t, 1)) { const n = gunDurumu(t).bek.length; if (n && t !== S.gun) r.push([t, n]); } return r; }

function bugunEkr() {
  const t = S.gun, { kay, bek } = gunDurumu(t), gelecek = t > isGunu(), tutar = C.sum(kay, M.ptTutar), tzl = M.tz.filter(k => M.calisiyor(k, t)), ek = eksikler();
  const fark = t === isGunu() ? 'Bugün' : t === C.add(isGunu(), -1) ? 'Dün' : t === C.add(isGunu(), 1) ? 'Yarın' : t.slice(0, 4);
  $('#ust').innerHTML = `<div class="ust"><button class="ok" data-g="gun" data-n="-1" aria-label="Önceki gün">‹</button><button class="tarih">${fark}, tarih seç<input type="date" id="gunsec" value="${t}" aria-label="Tarih seç"></button><button class="ok" data-g="gun" data-n="1" aria-label="Sonraki gün">›</button></div><h1>${GUN[C.dow(t)]}, ${+t.slice(8)} ${AY[+t.slice(5, 7) - 1]}</h1><p class="alt"><span>${gelecek ? bek.length + ' part time vardiya planlı' : bek.length ? bek.length + ' vardiya onay bekliyor' : 'Vardiyalar tamam'}</span>${tutar ? `<span>Part time: ${tl(tutar)}</span>` : ''}</p>`;
  return (ek.length ? `<div class="uyari"><b>Girilmemiş gün var:</b>${ek.map(([x, n]) => `<button data-g="gunat" data-t="${x}">${kisa(x)} ${GK[C.dow(x)]} (${n})</button>`).join('')}</div>` : '') +
  `<section><div class="bas"><h2>Part time</h2>${bek.length > 1 && !gelecek ? '<button class="s" data-g="hepsi">Hepsi plandaki gibi çalıştı</button>' : ''}</div>
  ${bek.map((b, i) => `<div class="kart bek"><div><div class="isim">${esc(b.ad)}</div><span class="mute">${b.bas} – ${b.bit} planlı</span></div>${gelecek ? '<span class="pil">Planlı</span>' : `<div class="bt"><button class="k" data-g="onay" data-n="${i}">Çalıştı</button><button data-g="farkli" data-n="${i}">Saat farklı</button><button data-g="gelmedi" data-n="${i}">Gelmedi</button></div>`}</div>`).join('')}
  ${kay.map(v => `<button class="satir" data-g="vardiya" data-id="${esc(v.id)}"><span><b>${esc(v.ad)}</b><br><span class="mute">${v.giris ? `${v.giris} – ${v.cikis}` : 'Saat yok'}${v.mola ? `, ${v.mola} dk mola` : ''}${v.not ? ', ' + esc(v.not) : ''}</span></span><span class="sag">${['Gelmedi', 'İzinli'].includes(v.durum) ? `<span class="pil x">${esc(v.durum)}</span>` : `<b>${tl(M.ptTutar(v))}</b><br><span class="mute">${sa(M.ptSaat(v))}${v.durum === 'Geç Kaldı' ? ', geç kaldı' : ''}</span>`}</span></button>`).join('')}
  ${!bek.length && !kay.length ? '<p class="bos">Bu gün için planlı part time yok.</p>' : ''}<p style="margin-top:12px"><button data-g="ekvardiya">+ Başka biri çalıştı</button></p></section>
  <section><h2>Tam zamanlı</h2><p class="mute" style="margin:4px 0 12px">Herkes geldi sayılır. Farklı bir durum ya da fazla mesai varsa isme dokun.</p>
  ${tzl.map(k => { const g = M.tzGun(k, t), s = M.tanim(g.kod); return `<button class="satir" data-g="tzgun" data-id="${esc(k.id)}"><span><b>${esc(k.ad)}</b><br><span class="mute">${g.giris ? `${g.giris} – ${g.cikis}` : s ? `${s.bas} – ${s.bit}` : ''}${g.not ? ', ' + esc(g.not) : ''}</span></span><span class="sag">${g.mesai ? `<span class="pil y">+${sa(g.mesai)} mesai</span> ` : ''}<span class="pil ${['Gelmedi', 'Raporlu', 'İzinli', 'Geç Kaldı'].includes(g.durum) ? 'x' : ''}">${g.durum === 'Day Off' ? 'Haftalık izin' : esc(g.durum)}</span></span></button>`; }).join('') || '<p class="bos">Tam zamanlı personel yok.</p>'}</section>`;
}
function vardiyaForm(v, yol) {
  const t = v?.tarih || S.gun, yeni = !v?.ad, ks = M.pt.filter(k => M.calisiyor(k, t) || k.ad === v?.ad), ilk = tanimlar(false)[0] || {};
  form(yeni ? 'Vardiya ekle' : v.ad, [
    ...(yeni ? [{ id: 'ad', l: 'Kim çalıştı?', t: 'cip', o: ks.map(k => [k.ad, M.ad1(k.ad)]), v: ks.length === 1 ? ks[0].ad : '' }, { id: 'kod', l: 'Vardiya', t: 'cip', o: tanimlar(false).map(x => [x.kod, x.bas ? `${x.bas} – ${x.bit}` : 'Ek vardiya']), v: ilk.kod }] : []),
    { id: 'giris', l: 'Giriş', t: 'saat', v: v?.giris ?? ilk.bas, eger: x => !['Gelmedi', 'İzinli'].includes(x.durum) }, { id: 'cikis', l: 'Çıkış', t: 'saat', v: v?.cikis ?? ilk.bit, eger: x => !['Gelmedi', 'İzinli'].includes(x.durum) },
    { id: 'durum', l: 'Durum', t: 'cip', o: ptDurum, v: v?.durum || 'Tamamlandı' }, { id: 'mola', l: 'Mola (dakika)', t: 'adim', a: 15, v: v?.mola || 0, eger: x => !['Gelmedi', 'İzinli'].includes(x.durum) }, { id: 'not', l: 'Not (isteğe bağlı)', v: v?.not }],
  x => { const ad = v?.ad || x.ad; if (!ad) return 'Önce kişiyi seç.'; const yokMu = ['Gelmedi', 'İzinli'].includes(x.durum); if (!yokMu && (!x.giris || !x.cikis)) return 'Giriş ve çıkış saatini yaz.';
    const kod = v?.kod ?? x.kod ?? ''; return yaz([[yol || `vardiyalar/${t}-${slug(ad)}-${rnd()}`, { ...(v || {}), id: undefined, tarih: t, ad, kod, plan: v?.plan ?? M.tanimSaat(kod), giris: x.giris, cikis: x.cikis, durum: x.durum, mola: x.mola || 0, not: x.not }]], M.ad1(ad) + ' kaydedildi'); },
  { degis: (id, x, koy) => { if (id === 'kod') { const d = M.tanim(x.kod); if (d?.bas) { koy('giris', d.bas); koy('cikis', d.bit); } } }, ozet: x => { const y = { ...x, ad: v?.ad || x.ad, tarih: t }, s = M.ptSaat(y); return s ? sa(s) + (y.ad ? ' = ' + tl(M.ptTutar(y)) : '') : ''; }, sil: v?.id && (() => yaz([[yol, null]], 'Vardiya silindi')) });
}
function tzForm(k) {
  const t = S.gun, g = M.tzGun(k, t), yol = `gunler/${k.id}-${t}`, vars = C.gecerli(k.vardiyalar, t)?.kod || '', off = C.gecerli(k.izinler, t)?.gun === C.dow(t) ? 'Day Off' : 'Geldi';
  form(k.ad, [{ id: 'durum', l: 'Durum', t: 'cip', o: ['Geldi', ['Day Off', 'Haftalık izin'], 'İzinli', 'Raporlu', 'Gelmedi', 'Geç Kaldı', 'Resmi Tatil'], v: g.durum }, { id: 'mesai', l: 'Fazla mesai (saat)', t: 'adim', a: .5, v: g.mesai },
    { id: 'kod', l: 'Vardiya', t: 'sec', o: tanimlar(true).map(x => [x.kod, `${x.bas} – ${x.bit}  ${x.ad}`]), v: g.kod }, { id: 'farkli', l: 'Saatler', t: 'cip', o: [['', 'Vardiyadaki gibi'], ['1', 'Farklı çalıştı']], v: g.giris ? '1' : '' },
    { id: 'giris', l: 'Giriş', t: 'saat', v: g.giris || M.tanim(g.kod)?.bas, eger: x => x.farkli }, { id: 'cikis', l: 'Çıkış', t: 'saat', v: g.cikis || M.tanim(g.kod)?.bit, eger: x => x.farkli }, { id: 'not', l: 'Not (isteğe bağlı)', v: g.not }],
  x => { const r = { ad: k.ad, tarih: t, durum: x.durum, kod: x.kod === vars ? '' : x.kod, mesai: x.mesai || 0, giris: x.farkli ? x.giris : '', cikis: x.farkli ? x.cikis : '', not: x.not || '' }, ayni = r.durum === off && !r.kod && !r.mesai && !r.giris && !r.not; return yaz([[yol, ayni ? null : r]], M.ad1(k.ad) + ' kaydedildi'); },
  { ozet: x => x.mesai ? `Mesai ücreti: ${tl(M.mesaiTL({ ad: k.ad, tarih: t, mesai: x.mesai }))}` : '' });
}

// ---------- Gelir gider ----------
// Adisyonu olup geliri girilmemiş günler
const aktarilmamis = () => { const g = new Set(M.k.hep.filter(k => k.yon === 'gelir' && !k.cari).map(k => k.tarih)); return M.sy.flatMap(a => Object.entries(a.g || {})).filter(([d, x]) => x?.c > 0 && d < isGunu() && d > C.add(isGunu(), -31) && !g.has(d)).map(x => x[0]); };
const KP = [['gun', 'Gün'], ['hafta', 'Hafta'], ['ay', 'Ay'], ['yil', 'Yıl']], para = n => nf(n, 2) + ' ₺';
function donemAd(tur, a, b) { return tur === 'gun' ? `${GUN[C.dow(a)]}, ${+a.slice(8)} ${AY[+a.slice(5, 7) - 1]}` : tur === 'hafta' ? `${kisa(a)} – ${kisa(b)}` : tur === 'ay' ? ayAd(a) : a.slice(0, 4); }
const tn = n => nf(Math.round(n));
function kasaEkr() {
  const K = M.k, p = S.kp, [a, b] = K.donem(p, S.kg), r = K.ara(a, b), bg = isGunu(), gun = p === 'gun';
  $('#ust').innerHTML = `<div class="ust"><button class="ok" data-g="kk" data-n="-1" aria-label="Önceki">‹</button>${gun ? `<button class="tarih">${a === bg ? 'Bugün, tarih seç' : 'Tarih seç'}<input type="date" id="kgunsec" value="${a}" aria-label="Tarih seç"></button>` : '<button data-g="kexcel">Excel indir</button>'}<button class="ok" data-g="kk" data-n="1" aria-label="Sonraki">›</button></div><p style="font-weight:620">Gelir gider, ${donemAd(p, a, b)}</p><h1>${r.net < -.5 ? 'Eksi ' + tl(-r.net) : tl(r.net) + ' kaldı'}</h1><p class="alt"><span>Gelir ${tl(r.gelir)}</span><span>Gider ${tl(r.gider)}</span></p>`;
  const tablo = (bas, l, adi, nereye) => `<section${bas === 'Gün gün' ? ' id="gungun"' : ''}><h2>${bas}</h2><table class="dar"><thead><tr><th></th><th>Gelir</th><th>Gider</th><th>Kalan</th></tr></thead><tbody>${l.map(x => `<tr><td><button class="duz" data-g="kgit" data-t="${x.a}" data-p="${nereye}">${adi(x)}</button></td><td>${tn(x.gelir)}</td><td>${tn(x.gider)}</td><td class="${x.net < -.5 ? 'r' : ''}">${tn(x.net)}</td></tr>`).join('')}</tbody><tfoot><tr><td>Toplam</td><td>${tn(r.gelir)}</td><td>${tn(r.gider)}</td><td class="${r.net < -.5 ? 'r' : ''}">${tn(r.net)}</td></tr></tfoot></table></section>`;
  const sec = `<div class="cip dort" role="group" aria-label="Dönem">${KP.map(([k, l]) => `<button data-g="kp" data-t="${k}" aria-pressed="${k === p}">${l}</button>`).join('')}</div>`;
  if (gun) {
    const sat = k => `<button class="satir" data-g="${k.odeme ? 'odeduz' : k.borc ? 'borcd' : k.fatura ? 'fatkasa' : k.cari ? 'para' : k.yon === 'gelir' ? 'kgelir' : 'kgider'}" data-id="${esc(k.borc || k.id)}"><span><b>${esc(k.kat)}</b>${k.not || k.sekil ? `<br><span class="mute">${esc([k.not, k.sekil].filter(Boolean).join(', '))}</span>` : ''}</span><b class="sag">${para(k.tutar)}</b></button>`, L = y => r.kayit.filter(k => k.yon === y), ek = [...new Set([...K.eksik(C.add(bg, -30), C.add(bg, -1)), ...aktarilmamis()])].sort().filter(t => t !== a);
    return `${ek.length ? `<div class="uyari"><b>Geliri girilmemiş gün:</b>${ek.slice(-6).map(t => `<button data-g="kgunat" data-t="${t}">${kisa(t)} ${GK[C.dow(t)]}</button>`).join('')}${ek.length > 6 ? `<span>ve ${ek.length - 6} gün daha</span>` : ''}</div>` : ''}
    <section>${sec}<div class="ikibt"><button class="k" data-g="kgelir">${L('gelir').length ? 'Geliri düzelt' : 'Gelir gir'}</button><button class="s" data-g="kgider">+ Gider ekle</button></div></section>
    <section><div class="bas"><h2>Gelir</h2><b>${para(r.gelir)}</b></div>${L('gelir').map(sat).join('') || '<p class="bos">Bu günün geliri girilmedi.</p>'}</section>
    <section><div class="bas"><h2>Gider</h2><b>${para(r.gider)}</b></div>${L('gider').map(sat).join('') || '<p class="bos">Bu gün gider yok.</p>'}<p class="mute sm" style="margin-top:12px">Personel ödemeleri Ödeme bölümünden, borç ödemeleri Borçlar'dan kendiliğinden gelir.</p><button data-g="ac" data-sk="borc" style="margin-top:10px">Borçlar ve alacaklar</button></section>
    <section><div class="bas"><h2>Kalemler</h2><button data-g="kkat">Değiştir</button></div><p class="mute">Gelir: ${esc(AYAR.gelirKat.join(', '))}</p><p class="mute">Gider: ${esc(AYAR.giderKat.join(', '))}</p></section>`;
  }
  const pr = K.parca(p, S.kg), mx = Math.max(1, ...pr.flatMap(x => [x.gelir, x.gider])), o = K.onceki(p, S.kg, bg), ad = { hafta: 'hafta', ay: 'ay', yil: 'yıl' }[p], etk = (x, i) => p === 'yil' ? AY[i].slice(0, 3) : p === 'hafta' ? GK[i] : (i % 5 === 0 || i === pr.length - 1) && !(i === pr.length - 2 || (i % 5 === 0 && pr.length - 1 - i < 3 && i !== pr.length - 1)) ? i + 1 : '';
  const fark = (y, e) => e > .5 ? `${y >= e ? '+' : '-'}%${nf(Math.abs(y - e) / e * 100)}` : '–', gec = pr.filter(x => x.gelir > 0), eniyi = gec.reduce((m, x) => !m || x.gelir > m.gelir ? x : m, null), gunSay = new Set(r.kayit.filter(k => k.yon === 'gelir' && k.tutar > 0).map(k => k.tarih)).size, eks = K.eksik(a, C.min(b, C.add(bg, -1)));
  const alt = p === 'ay' ? K.haftalar(S.kg) : pr, altAd = x => p === 'yil' ? AY[+x.a.slice(5, 7) - 1] : p === 'ay' ? (x.a === x.b ? kisa(x.a) : `${+x.a.slice(8)} – ${kisa(x.b)}`) : `${GK[C.dow(x.a)]} ${+x.a.slice(8)}`, git = p === 'yil' ? 'ay' : p === 'ay' ? 'hafta' : 'gun';
  const kir = (l, t) => l.map(([k, n]) => `<div class="cub"><span>${esc(k)}</span><i style="width:${n / Math.max(1, l[0][1]) * 100}%${t ? ';background:var(--sari)' : ''}"></i><span class="sag"><b>${tl(n)}</b> <span class="mute sm">%${nf(n / Math.max(1, t ? r.gider : r.gelir) * 100)}</span></span></div>`).join('') || '<p class="bos">Kayıt yok.</p>';
  return `<section>${sec}</section>${eks.length ? `<p class="mute">${eks.length} günün geliri girilmemiş, toplamlar eksik olabilir.</p>` : ''}
  <section><p class="mute sm" style="margin-bottom:8px">Siyah bar gelir, sarı bar gider</p><div class="kolon" style="grid-template-columns:repeat(${pr.length},minmax(0,1fr))">${pr.map((x, i) => `<button data-g="kgit" data-t="${x.a}" data-p="${p === 'yil' ? 'ay' : 'gun'}" aria-label="${esc(donemAd(p === 'yil' ? 'ay' : 'gun', x.a, x.b))}: gelir ${tl(x.gelir)}, gider ${tl(x.gider)}"><span class="cift"><i style="height:${x.gelir / mx * 100}%"></i><i class="o" style="height:${x.gider / mx * 100}%"></i></span><small>${etk(x, i)}</small></button>`).join('')}</div></section>
  <section><h2 style="margin-bottom:6px">Geçen ${{ hafta: 'haftaya', ay: 'aya', yil: 'yıla' }[p]} göre</h2>${o.suren ? `<p class="mute sm">Bu ${ad} sürdüğü için geçen ${p === 'yil' ? 'yılın' : p === 'ay' ? 'ayın' : 'haftanın'} aynı günleriyle kıyaslanır.</p>` : ''}<table class="dar"><thead><tr><th></th><th>Bu ${ad}</th><th>Geçen ${ad}</th><th>Fark</th></tr></thead><tbody>${[['Gelir', r.gelir, o.gelir], ['Gider', r.gider, o.gider], ['Kalan', r.net, o.net]].map(([l, y, e]) => `<tr><td>${l}</td><td><b>${tn(y)}</b></td><td>${tn(e)}</td><td>${l === 'Kalan' ? tn(y - e) : fark(y, e)}</td></tr>`).join('')}</tbody></table>${gunSay ? `<p class="mute" style="margin-top:10px">Günlük ortalama gelir ${tl(r.gelir / gunSay)} (${gunSay} gün). En iyi ${p === 'yil' ? 'ay ' + AY[+eniyi.a.slice(5, 7) - 1] : 'gün ' + kisa(eniyi.a)}: ${tl(eniyi.gelir)}.</p>` : ''}</section>
  <section><h2 style="margin-bottom:8px">Gelir nereden geldi</h2>${kir(r.gelirKat)}</section><section><h2 style="margin-bottom:8px">Para nereye gitti</h2>${kir(r.giderKat, 1)}</section>
  ${tablo(p === 'yil' ? 'Ay ay' : p === 'ay' ? 'Hafta hafta' : 'Gün gün', alt, altAd, git)}${p === 'ay' ? tablo('Gün gün', pr.filter(x => x.a <= bg || x.kayit.length), x => `${+x.a.slice(8)} ${GK[C.dow(x.a)]}`, 'gun') : ''}`;
}
function gelirForm() {
  const t = S.kg, eski = M.k.ara(t, t).kayit.filter(k => k.yon === 'gelir' && !k.cari), sat = adisyonGelir(t), kat = [...new Set([...AYAR.gelirKat, ...eski.map(k => k.kat), ...Object.keys(sat)])], bul = k => eski.find(e => e.kat === k), satl = Object.entries(sat);
  form(`${kisa(t)} ${GK[C.dow(t)]} geliri`, [...kat.map((k, i) => ({ id: 'k' + i, l: k + ' (₺)', t: 'para', v: bul(k)?.tutar ?? (eski.length ? '' : sat[k] ?? '') })), { id: 'not', l: 'Not (isteğe bağlı)', v: eski.find(e => e.not)?.not }],
    x => { const is = [], dolu = kat.map((k, i) => [k, x['k' + i]]).filter(y => y[1] !== ''); if (!dolu.length && !eski.length) return 'En az bir tutar yaz. Dükkân kapalıysa 0 yaz.'; kat.forEach((k, i) => { const n = x['k' + i], e = bul(k), nt = k === dolu[0]?.[0] ? x.not || '' : ''; if (n === '') { if (e) is.push(['kasa/' + e.id, null]); } else if (!e || e.tutar !== n || (e.not || '') !== nt) is.push([`kasa/${e?.id || `gelir-${t}-${slug(k)}`}`, { yon: 'gelir', tarih: t, kat: k, tutar: n, not: nt }]); }); return is.length ? yaz(is, `${kisa(t)} geliri kaydedildi`) : true; },
    { ust: satl.length ? `<p class="kutu">Adisyonlara göre: ${satl.map(([k, n]) => esc(k) + ' ' + para(n)).join(', ')}. ${eski.length ? '' : 'Tutarları doldurdum. Kasayı say, farklıysa düzelt.'}</p>` : '', ozet: x => { const n = C.sum(kat, (k) => +x['k' + kat.indexOf(k)] || 0); return n ? 'Günün toplamı ' + para(n) : ''; } });
}
function giderForm(g) {
  const kat = [...new Set([...AYAR.giderKat, ...(g ? [g.kat] : [])])];
  form(g ? 'Gideri düzelt' : 'Gider ekle', [{ id: 'tutar', l: 'Tutar (₺)', t: 'para', v: g?.tutar ?? '' }, { id: 'kat', l: 'Ne için?', t: 'cip', o: kat, v: g?.kat }, { id: 'sekil', l: 'Nasıl ödendi?', t: 'cip', o: ['Nakit', 'Kart', 'Havale/EFT'], v: g?.sekil || 'Nakit' }, { id: 'not', l: 'Not (isteğe bağlı)', v: g?.not, ph: 'Kimden, ne alındı' }, { id: 'tarih', l: 'Tarih', t: 'tarih', v: g?.tarih || S.kg }],
    x => { if (!(x.tutar > 0)) return 'Tutarı yaz.'; if (!x.kat) return 'Ne için olduğunu seç.'; if (!x.tarih) return 'Tarihi seç.'; return yaz([[`kasa/${g?.id || `gider-${x.tarih}-${rnd()}`}`, { ...(g || {}), id: undefined, yon: 'gider', tarih: x.tarih, kat: x.kat, tutar: x.tutar, sekil: x.sekil, not: x.not || '' }]], `${x.kat}: ${para(x.tutar)} kaydedildi`); },
    { sil: g && (() => yaz([['kasa/' + g.id, null]], 'Gider silindi')) });
}
function katForm() {
  const ay = (t, y) => [...new Set(t.split('\n').map(x => x.trim()).filter(Boolean))].filter(x => !y.includes(x.toLocaleLowerCase('tr')));
  form('Gelir ve gider kalemleri', [{ id: 'a', l: 'Gelir kalemleri (her satıra bir tane)', t: 'uzun', v: AYAR.gelirKat.join('\n') }, { id: 'b', l: 'Gider kalemleri (her satıra bir tane)', t: 'uzun', v: AYAR.giderKat.join('\n') }],
    x => { const a = ay(x.a, []), b = ay(x.b, ['personel', 'sgk']); return a.length && b.length ? ayarYaz({ gelirKat: a, giderKat: b }, 'Kalemler kaydedildi') : 'İki listede de en az bir kalem olmalı.'; }, { ust: '<p class="kutu">Personel ve SGK ödemeleri kendiliğinden geldiği için listeye yazma. Eski kayıtlar eski adıyla kalır.</p>' });
}

// ---------- Ödeme ----------
function borclar() { return [...M.pt.map(k => ({ k, b: M.ptBorc(k.ad) })), ...M.tz.map(k => ({ k, b: M.tzBorc(k) }))]; }
function odemeEkr() {
  const l = borclar(), gos = l.filter(x => x.k.tur === 'TZ' || x.b.hak || x.b.odenen).sort((a, b) => b.b.borc - a.b.borc), top = C.sum(l, x => Math.max(0, x.b.borc)), T = t => C.sum(l, x => x.k.tur === t ? Math.max(0, x.b.borc) : 0), gec = C.sum(l, x => x.b.gecmis || 0);
  $('#ust').innerHTML = `<p style="font-weight:620">Bugün itibarıyla personele borç</p><h1>${tl(top)}</h1><p class="alt"><span>Part time ${tl(T('PT'))}</span><span>Tam zamanlı ${tl(T('TZ'))}</span>${gec ? `<span>Vadesi geçmiş ${tl(gec)}</span>` : ''}</p>`;
  const os = S.tum ? M.o : M.o.slice(0, 12);
  return `<section><div class="bas"><h2>Kime ne kadar</h2><button data-g="ode">+ Başka ödeme</button></div>${gos.map(({ k, b }) => `<div class="kart"><button class="satir" style="border:0;padding:0" data-g="detay" data-id="${esc(k.id)}"><span><b>${esc(k.ad)}</b><br><span class="mute">${k.tur === 'PT' ? (b.sonGun ? `Part time, ${kisa(b.sonGun)} gününe kadar ödendi` : 'Part time, ödeme kaydı yok') : 'Tam zamanlı'}${b.gecikme ? `<span class="r">, en eski borç ${b.gecikme} gün gecikmiş</span>` : ''}</span></span><span class="sag"><b>${b.borc < -.5 ? tl(-b.borc) : tl(b.borc)}</b>${b.borc < -.5 ? '<br><span class="mute">fazla ödendi</span>' : ''}</span></button>${b.borc > .5 ? `<button class="s" data-g="ode" data-id="${esc(k.id)}">Öde</button>` : `<button data-g="ode" data-id="${esc(k.id)}">Ekle</button>`}</div>`).join('') || '<p class="bos">Henüz borç kaydı yok.</p>'}</section>
  <section id="odemeler"><h2 style="margin-bottom:12px">Ödeme kayıtları</h2>${os.map(o => `<button class="satir" data-g="odeduz" data-id="${esc(o.id)}"><span><b>${esc(o.ad)}</b><br><span class="mute">${kisa(o.tarih)}, ${o.tur === 'PT' ? `${kisa(o.bas)} – ${kisa(o.bit)} çalışması` : `${esc(ayAd(o.ay))} ${esc(o.tip.toLocaleLowerCase('tr').replace('sgk', 'SGK'))}`}${o.sekil ? ', ' + esc(o.sekil) : ''}${o.not ? `<br>${esc(o.not)}` : ''}</span></span><span class="sag"><b>${nf(o.tutar, 2)} ₺</b></span></button>`).join('') || '<p class="bos">Ödeme kaydı yok.</p>'}${M.o.length > os.length ? `<p style="margin-top:12px"><button data-g="tum">Tümünü göster (${M.o.length})</button></p>` : ''}</section>`;
}
function odemeForm(k, o) {
  const hep = [...M.tz, ...M.pt]; let elle = !!o;
  const aylar = []; for (let a = C.addMonth(bugun(), 1); a >= C.min(AYAR.ilkAy, o?.ay ? C.monthStart(o.ay) : AYAR.ilkAy); a = C.addMonth(a, -1)) aylar.push([a, ayAd(a)]);
  const bul = id => hep.find(x => x.id === id), kalan = (k, ay) => { const a = M.tzBorc(k).aylar.find(x => x.ay === ay); return a ? { bug: Math.max(0, a.bugune - a.sayilan - a.sonraki), ay: Math.max(0, a.kalan) } : { bug: 0, ay: 0 }; };
  const oner = k => { if (!k) return {}; if (k.tur === 'PT') { const b = M.ptBorc(k.ad); return { tutar: b.borc > .5 ? Math.round(b.borc * 100) / 100 : '', bas: b.ilkAcik || bugun(), bit: b.sonAcik || bugun() }; } const a = M.tzBorc(k).aylar.find(x => x.bugune - x.sayilan - x.sonraki > .5)?.ay || C.monthStart(bugun()), s = kalan(k, a).bug; return { ay: a, tutar: s > .5 ? Math.round(s) : '' }; };
  const i = o || { tarih: bugun(), tip: 'Maaş', sekil: 'Havale/EFT', bas: bugun(), bit: bugun(), ay: C.monthStart(bugun()), ...oner(k) }, kt = x => bul(x.kim), T = t => x => kt(x)?.tur === t;
  form(o ? 'Ödemeyi düzelt' : k ? k.ad + ' ödemesi' : 'Ödeme ekle', [
    ...(k ? [] : [{ id: 'kim', l: 'Kime?', t: 'sec', o: [['', 'Seç'], ...hep.map(x => [x.id, x.ad + (x.tur === 'PT' ? ' (part time)' : '')])] }]),
    { id: 'tutar', l: 'Tutar (₺)', t: 'para', v: i.tutar }, { id: 'sekil', l: 'Nasıl ödendi?', t: 'cip', o: ['Havale/EFT', 'Nakit', 'Diğer'], v: i.sekil },
    { id: 'tip', l: 'Ne için?', t: 'cip', o: ['Maaş', 'Avans', 'Fazla Mesai', 'Prim', 'SGK Primi', 'Diğer'], v: i.tip, eger: x => (k || kt(x))?.tur === 'TZ' }, { id: 'ay', l: 'Hangi ayın ödemesi?', t: 'sec', o: aylar, v: i.ay && C.monthStart(i.ay), eger: x => (k || kt(x))?.tur === 'TZ' },
    { id: 'bas', l: 'Çalışma dönemi, ilk gün', t: 'tarih', v: i.bas, eger: x => (k || kt(x))?.tur === 'PT' }, { id: 'bit', l: 'Çalışma dönemi, son gün', t: 'tarih', v: i.bit, eger: x => (k || kt(x))?.tur === 'PT' },
    { id: 'tarih', l: 'Ödeme tarihi', t: 'tarih', v: i.tarih }, { id: 'not', l: 'Not (isteğe bağlı)', v: i.not }],
  x => { const p = k || kt(x); if (!p) return 'Kime ödendiğini seç.'; if (!(x.tutar > 0)) return 'Tutarı yaz.'; if (!x.tarih) return 'Ödeme tarihini seç.'; if (p.tur === 'PT' && (!x.bas || !x.bit || x.bit < x.bas)) return 'Dönemin son günü ilk günden önce olamaz.';
    const r = { tur: p.tur, tarih: x.tarih, ad: p.ad, tutar: x.tutar, sekil: x.sekil, not: x.not || '', ...(p.tur === 'PT' ? { bas: x.bas, bit: x.bit } : { ay: x.ay, tip: x.tip }) }; return yaz([[`odemeler/${o?.id || x.tarih + '-' + slug(p.ad) + '-' + rnd()}`, r]], `${M.ad1(p.ad)}: ${nf(x.tutar, 2)} ₺ kaydedildi`); },
  { degis: (id, x, koy) => { const p = k || kt(x); if (id === 'tutar') elle = true; if (!p || elle) return; if (id === 'kim') { const s = oner(p); for (const q in s) koy(q, s[q]); } else if (p.tur === 'TZ' && (id === 'ay' || id === 'tip')) { const s = ['Maaş', 'Avans'].includes(x.tip) ? kalan(p, x.ay).bug : 0; koy('tutar', s > .5 ? Math.round(s) : ''); } },
    ozet: x => { const p = k || kt(x); if (!p || o) return ''; if (p.tur === 'PT') { const b = M.ptBorc(p.ad).borc; return b > .5 ? `Toplam borç ${nf(b, 2)} ₺, ödemeden sonra ${nf(b - (x.tutar || 0), 2)} ₺` : ''; } if (!['Maaş', 'Avans'].includes(x.tip)) return x.tip === 'Fazla Mesai' ? '' : 'Bu ödeme maaş borcundan düşülmez.'; const s = kalan(p, x.ay), gl = M.tzBorc(p).aylar.find(a => a.ay === x.ay); if (gl?.sayilan) return 'Bu ay zaten ödenmiş görünüyor.'; return `${ayAd(x.ay)}: bugüne kadar kalan ${tl(s.bug)}, ay sonuna kadar ${tl(s.ay)}`; },
    sil: o && (() => yaz([['odemeler/' + o.id, null]], 'Ödeme silindi')) });
}
function detay(k) {
  const pt = k.tur === 'PT', b = pt ? M.ptBorc(k.ad) : M.tzBorc(k), s = (a, c, e) => `<tr><td>${a}</td><td${e ? ' class="r"' : ''}>${c}</td></tr>`;
  const ust = pt ? `<table>${s('Çalışılan saat', sa(b.saat))}${s('Hak edilen', tl(b.hak))}${s('Ödenen', tl(b.odenen))}${s('Son ödeme', kisa(b.sonOdeme))}${s('Son ödemenin kapsadığı gün', kisa(b.sonGun))}${s('O günden sonra çalışılan', `${sa(b.sonraSaat)}, ${tl(b.sonraHak)}`)}${s('<b>Kalan borç</b>', `<b>${tl(b.borc)}</b>`)}</table>`
    : `<table>${s('Bugüne kadar hak edilen maaş', tl(b.hak))}${b.sayilan ? s(`${kisa(k.sonGun)} tarihine kadar ödendi sayılan`, tl(b.sayilan)) : ''}${s('Maaş ve avans ödemeleri', tl(b.sonraki))}${b.mesaiHak || b.mesaiOde ? s('Fazla mesai, kalan', tl(b.mesaiHak - b.mesaiOde)) : ''}${s('<b>Bugünkü borç</b>', `<b>${tl(b.borc)}</b>`)}${b.gecmis ? s('Bunun vadesi geçmiş kısmı', tl(b.gecmis), 1) : ''}${s('Ay sonuna kadar ödenecek', tl(b.kalanAy))}${s('Ödenen SGK primi (borçtan düşülmez)', nf(b.sgk, 2) + ' ₺')}</table><h3 style="margin:20px 0 4px">Ay ay</h3><table><tr><th>Ay</th><th>Hak edilen</th><th>Kalan</th><th>Durum</th></tr>${b.aylar.map(a => `<tr><td>${ayAd(a.ay)}</td><td>${tl(a.hak)}</td><td>${tl(a.kalan)}</td><td class="${a.gecikme ? 'r' : ''}">${a.gecikme ? a.gecikme + ' gün gecikti' : a.durum}</td></tr>`).join('')}</table>`;
  form(k.ad, [], null, { ust: ust + '<p style="height:16px"></p>' });
}

// ---------- Plan ----------
function planEkr() {
  const SB = 8, SN = 20, yer = b => { const [a, c] = aralik(b.bas, b.bit); return `margin-left:${(a - SB) / SN * 100}%;width:${(c - a) / SN * 100}%`; }, kisiler = [...new Map([...M.tz, ...M.pt].filter(k => k.durum !== 'Ayrıldı').map(k => [k.ad, k])).values()];
  $('#ust').innerHTML = `<h1>Haftalık plan</h1><p class="alt">Her hafta aynı tablo geçerli. Part time vardiyalar her gün buradan önüne gelir.</p>`;
  const sat = [0, 4, 8, 12, 16].map(h => `<span style="left:${h / SN * 100}%">${String((SB + h) % 24).padStart(2, '0')}</span>`).join('');
  const haf = kisiler.map(k => [k, C.sum(PLAN.filter(b => b.ad === k.ad), b => C.saatFark(b.bas, b.bit))]).sort((a, b) => b[1] - a[1]), mx = Math.max(1, ...haf.map(x => x[1]));
  return `<section><div class="bas"><p class="mute sm"><span class="pil y">Part time</span> <span class="pil" style="background:var(--ink);color:var(--bg)">Tam zamanlı</span> Değiştirmek için bara dokun.</p></div><div class="saat">${sat}</div>
  ${GUN.map((g, i) => { const bl = PLAN.map((b, n) => ({ ...b, n })).filter(b => b.gun === i).sort((a, b) => aralik(a.bas, a.bit)[0] - aralik(b.bas, b.bit)[0]), iz = M.tz.filter(k => k.durum !== 'Ayrıldı' && C.gecerli(k.izinler, bugun())?.gun === i); const say = Array.from({ length: SN }, (_, h) => bl.filter(b => { const [a, c] = aralik(b.bas, b.bit); return a < SB + h + 1 && c > SB + h; }).length);
    return `<div class="gunp"><div><b>${GK[i]}</b></div><div><div class="ray">${bl.map(b => `<button class="blok ${b.tur === 'PT' ? 'pt' : ''}" style="${yer(b)}" data-g="blok" data-n="${b.n}" title="${esc(b.ad)} ${b.bas} – ${b.bit}" aria-label="${GUN[i]} ${esc(b.ad)} ${b.bas} – ${b.bit}">${esc(M.ad1(b.ad))}</button>`).join('')}</div><div class="say" aria-label="Saatteki kişi sayısı">${say.map(n => `<span>${n || ''}</span>`).join('')}</div><button class="ekle" data-g="blokekle" data-n="${i}">+ Ekle</button>${iz.length ? ` <span class="mute sm">İzinli: ${iz.map(k => esc(M.ad1(k.ad))).join(', ')}</span>` : ''}</div></div>`; }).join('')}</section>
  <section><h2 style="margin-bottom:8px">Haftalık planlı saat</h2>${haf.map(([k, h]) => `<div class="cub"><span>${esc(M.ad1(k.ad))}</span><i style="width:${h / mx * 100}%${k.tur === 'PT' ? ';background:var(--sari)' : ''}"></i><b>${sa(h)}</b></div>`).join('')}</section>`;
}
function blokForm(n, gun) {
  const b = n == null ? { gun, bas: '12:00', bit: '15:00' } : PLAN[n], ks = [...M.pt, ...M.tz].filter(k => k.durum !== 'Ayrıldı' || k.ad === b.ad).filter((k, i, a) => k.tur === 'TZ' || !a.some(z => z.tur === 'TZ' && z.ad === k.ad)), yazP = (l, m) => yaz([['ayar/plan', { bloklar: l }]], m);
  form(n == null ? GUN[gun] + ' gününe ekle' : 'Planı düzelt', [{ id: 'ad', l: 'Kim?', t: 'cip', o: ks.map(k => [k.ad, M.ad1(k.ad)]), v: b.ad }, { id: 'bas', l: 'Başlangıç', t: 'saat', v: b.bas }, { id: 'bit', l: 'Bitiş', t: 'saat', v: b.bit }, ...(n == null ? [] : [{ id: 'gun', l: 'Gün', t: 'cip', o: GK.map((g, i) => [i, g]), v: b.gun }])],
    x => { if (!x.ad) return 'Önce kişiyi seç.'; if (!C.saatFark(x.bas, x.bit)) return 'Başlangıç ve bitiş farklı olmalı.'; const [a, c] = aralik(x.bas, x.bit); if (a < 8 || c > 28) return 'Plan 08:00 ile 04:00 arasında olmalı.'; const y = { gun: +(x.gun ?? gun), ad: x.ad, tur: ks.find(k => k.ad === x.ad).tur, bas: x.bas, bit: x.bit }, l = [...PLAN]; n == null ? l.push(y) : l[n] = y; return yazP(l, 'Plan güncellendi'); },
    { ozet: x => sa(C.saatFark(x.bas, x.bit) || 0), sil: n != null && (() => yazP(PLAN.filter((_, i) => i !== n), 'Plandan çıkarıldı')) });
}

// ---------- Rapor ----------
function raporEkr() {
  const r = M.aylik(S.ay), kisiR = r.kisi.filter(x => x.plan || x.hak || x.odenen || x.ptSaat), son = []; for (let a = AYAR.ilkAy, i = 0; i < 18 && a <= C.monthStart(bugun()); a = C.addMonth(a, 1), i++) son.push(M.aylik(a));
  const mx = Math.max(1, ...son.flatMap(x => [x.hak, x.odenen])), po = M.ptOzet(S.ay).filter(x => x.vardiya), to = M.tzOzet(S.ay).filter(x => Object.keys(x.d).length), w = M.hafta(S.hafta), d = (x, k) => x.d[k] || 0;
  const perf = M.tz.map(k => { const l = M.p.filter(p => p.ad === k.ad && C.monthStart(p.tarih) === S.ay); return [k.ad, l.length ? C.sum(l, p => p.ort) / l.length : null]; }).filter(x => x[1]);
  const tab = (b, g, f) => `<div class="scroll"><table><thead><tr>${b.map(x => `<th>${x}</th>`).join('')}</tr></thead><tbody>${g.map(x => `<tr>${x.map(c => `<td>${c}</td>`).join('')}</tr>`).join('')}</tbody>${f ? `<tfoot><tr>${f.map(c => `<td>${c}</td>`).join('')}</tr></tfoot>` : ''}</table></div>`;
  $('#ust').innerHTML = `<div class="ust"><button class="ok" data-g="ay" data-n="-1" aria-label="Önceki ay">‹</button><button data-g="excel">Excel indir</button><button class="ok" data-g="ay" data-n="1" aria-label="Sonraki ay">›</button></div><h1>${ayAd(S.ay)}</h1><p class="alt">${r.gelecek ? 'Bu ay henüz başlamadı, yalnız planlanan gider görünür.' : `Personel gideri, ${S.ay === C.monthStart(bugun()) ? 'bugüne kadar' : 'ay sonu itibarıyla'}`}</p>`;
  return `<section><div class="kpi"><div><b>${tl(r.hak)}</b>Hak edilen</div><div><b>${tl(r.odenen)}</b>Ödenen</div><div><b>${tl(r.plan)}</b>Ay sonu planı</div></div>
  ${tab(['', 'Plan', 'Hak edilen', 'Ödenen'], [['Part time', tl(r.ptPlan), tl(r.ptHak), tl(r.ptOde)], ['Tam zamanlı + SGK', tl(r.tzPlan), tl(r.tzHak), tl(r.tzOde)]])}</section>
  <section><h2>Aylara göre</h2><p class="mute sm" style="margin-bottom:6px">Üst bar hak edilen, sarı bar ödenen. Yalnız kaydı girilmiş ödemeler sayılır.</p>${son.map(x => `<div class="cub"><span>${ayAd(x.ay).slice(0, 3)} ${x.ay.slice(0, 4)}</span><div><i style="width:${x.hak / mx * 100}%"></i><i class="o" style="width:${x.odenen / mx * 100}%"></i></div><span class="sag"><b>${tl(x.hak)}</b><br><span class="mute sm">${tl(x.odenen)}</span></span></div>`).join('')}</section>
  <section><h2>Kişi kişi</h2>${kisiR.length ? tab(['Personel', 'Plan', 'Hak edilen', 'Ödenen', 'Fark'], kisiR.map(x => [esc(M.ad1(x.ad)), tl(x.plan), tl(x.hak), tl(x.odenen), tl(x.hak - x.plan)]), ['Toplam', tl(r.plan), tl(r.hak), tl(r.odenen), tl(r.hak - r.plan)]) : '<p class="bos">Bu ay için kayıt yok.</p>'}</section>
  ${po.length ? `<section><h2>Part time devam</h2>${tab(['Personel', 'Vardiya', 'Plan', 'Çalışılan', 'Geç', 'Gelmedi', 'İzinli'], po.map(x => [esc(x.ad), x.vardiya, sa(x.plan), sa(x.saat), x.gec, x.gelmedi, x.izinli]))}</section>` : ''}
  ${to.length ? `<section><h2>Tam zamanlı devam</h2>${tab(['Personel', 'Geldi', 'Hafta izni', 'İzinli', 'Raporlu', 'Gelmedi', 'Tatil', 'Mesai'], to.map(x => [esc(x.ad), d(x, 'Geldi') + d(x, 'Geç Kaldı'), d(x, 'Day Off'), d(x, 'İzinli'), d(x, 'Raporlu'), d(x, 'Gelmedi'), d(x, 'Resmi Tatil'), sa(x.mesai)]))}</section>` : ''}
  ${perf.length ? `<section><h2>Performans ortalaması</h2>${tab(['Personel', '10 üzerinden'], perf.map(x => [esc(x[0]), nf(x[1], 1)]))}</section>` : ''}
  <section><div class="bas"><h2>${w.w}. hafta, ${kisa(w.bas)} – ${kisa(w.bit)}</h2><span><button class="ok" data-g="hafta" data-n="-7" aria-label="Önceki hafta">‹</button> <button class="ok" data-g="hafta" data-n="7" aria-label="Sonraki hafta">›</button></span></div>${w.satir.length ? tab(['Personel', 'Plan', 'Çalışılan', 'Fark'], w.satir.map(x => [esc(x.ad), sa(x.plan), sa(x.saat), sa(x.saat - x.plan)])) : '<p class="bos">Bu hafta kayıt yok.</p>'}</section>`;
}
async function defter(ad, doldur) {
  if (!indir) return tost('Bu ekranda dosya indirilemiyor, tarayıcıdan aç');
  if (!window.XLSX) { tost('Excel hazırlanıyor…'); try { await new Promise((ok, no) => { const s = document.createElement('script'); s.src = BEN ? 'xlsx.js' : 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = ok; s.onerror = no; document.head.append(s); }); } catch { return tost('Excel hazırlanamadı, tekrar dene'); } }
  const wb = XLSX.utils.book_new(); doldur((ad, b, g) => { const ws = XLSX.utils.aoa_to_sheet([b, ...g]); ws['!cols'] = b.map((x, i) => ({ wch: Math.max(12, x.length + 2, ...g.slice(0, 200).map(q => String(q[i] ?? '').length + 2)) })); XLSX.utils.book_append_sheet(wb, ws, ad); });
  try { await indir.save({ filename: `${ad}_${yy(bugun())}.xlsx`, data: XLSX.write(wb, { type: 'array', bookType: 'xlsx' }) }); tost('Excel indirildi'); } catch (e) { if (e?.code !== 'declined') tost('İndirilemedi, tarayıcıdan dene'); }
}
const r2 = n => Math.round(n * 100) / 100;
const kasaExcel = () => { const K = M.k, p = S.kp, [a, b] = K.donem(p, S.kg), r = K.ara(a, b), ad = donemAd(p, a, b); return defter('Gelir Gider ' + (p === 'hafta' ? `${a} ${b}` : ad), ek => {
  ek('Özet', [ad, 'Gelir', 'Gider', 'Kalan'], [...(p === 'ay' ? K.haftalar(S.kg) : K.parca(p, S.kg)).map(x => [p === 'yil' ? ayAd(x.a) : x.a === x.b ? x.a : `${x.a} – ${x.b}`, r2(x.gelir), r2(x.gider), r2(x.net)]), ['Toplam', r2(r.gelir), r2(r.gider), r2(r.net)]]);
  ek('Kalemler', ['Yön', 'Kalem', 'Tutar'], [...r.gelirKat.map(x => ['Gelir', x[0], r2(x[1])]), ...r.giderKat.map(x => ['Gider', x[0], r2(x[1])])]);
  ek('Kayıtlar', ['Tarih', 'Gün', 'Yön', 'Kalem', 'Tutar', 'Ödeme Şekli', 'Not'], r.kayit.map(k => [k.tarih, GUN[C.dow(k.tarih)], k.yon === 'gelir' ? 'Gelir' : 'Gider', k.kat, r2(k.tutar), k.sekil || '', k.not || '']));
}); };
const excel = () => defter('Personel Defteri', ek => {
  const r = M.aylik(S.ay), vs = [...M.v].sort((a, b) => a.tarih < b.tarih ? -1 : 1);
  ek('Aylık Gider', ['Ay', 'Personel', 'Planlanan', 'Hak Edilen', 'Ödenen'], r.kisi.map(x => [ayAd(S.ay), x.ad, r2(x.plan), r2(x.hak), r2(x.odenen)]));
  ek('Borç Durumu', ['Personel', 'Tür', 'Hak Edilen', 'Kalan Borç', 'Vadesi Geçmiş'], borclar().map(({ k, b }) => [k.ad, k.tur === 'PT' ? 'Part Time' : 'Tam Zamanlı', r2(b.hak), r2(b.borc), r2(b.gecmis || 0)]));
  ek('PT Vardiyalar', ['Tarih', 'Gün', 'Personel', 'Vardiya', 'Giriş', 'Çıkış', 'Mola (dk)', 'Planlanan Saat', 'Durum', 'Çalışılan Saat', 'Tutar', 'Not'], vs.map(v => [v.tarih, GUN[C.dow(v.tarih)], v.ad, v.kod, v.giris, v.cikis, v.mola, v.plan, v.durum, r2(M.ptSaat(v)), r2(M.ptTutar(v)), v.not]));
  const dv = []; for (let t = AYAR.kayitBas; t <= bugun(); t = C.add(t, 1)) for (const k of M.tz) if (M.calisiyor(k, t)) { const g = M.tzGun(k, t); dv.push([t, GUN[C.dow(t)], k.ad, g.kod, g.durum, g.plan, r2(g.cal), g.mesai, g.not || '']); }
  ek('TZ Devam', ['Tarih', 'Gün', 'Personel', 'Vardiya', 'Durum', 'Planlanan Saat', 'Çalışılan Saat', 'Fazla Mesai', 'Not'], dv);
  ek('Ödemeler', ['Ödeme Tarihi', 'Personel', 'Tür', 'Ne İçin', 'Ait Olduğu Ay', 'Dönem Başı', 'Dönem Sonu', 'Tutar', 'Şekil', 'Not'], M.o.map(o => [o.tarih, o.ad, o.tur === 'PT' ? 'Part Time' : 'Tam Zamanlı', o.tip || 'Saatlik', o.ay || '', o.bas || '', o.bit || '', o.tutar, o.sekil, o.not]));
  ek('Personel', ['Personel', 'Tür', 'Görev', 'Telefon', 'İşe Başlama', 'Durum', 'Ayrılış', 'Güncel Ücret'], [...M.pt, ...M.tz].map(k => [k.ad, k.tur === 'PT' ? 'Part Time' : 'Tam Zamanlı', k.gorev, k.tel, k.bas, k.durum, k.ayrilis || '', M.ucret(k.tur, k.ad, bugun())]));
  ek('Ücret Geçmişi', ['Personel', 'Tür', 'Geçerlilik', 'Ücret', 'Aylık SGK', 'SGK Başlangıç', 'Not'], M.u.map(u => [u.ad, u.tur === 'PT' ? 'Part Time' : 'Tam Zamanlı', u.tarih, u.ucret, u.sgk, u.sgkBas, u.not]));
});

// ---------- Ekip ----------
function ekipEkr() {
  const s = k => { const u = M.ucretKaydi(k.tur, k.ad, bugun()); return `<button class="satir" data-g="kisi" data-id="${esc(k.id)}"><span><b>${esc(k.ad)}</b><br><span class="mute">${esc(k.gorev || '')}${k.tel ? ', ' + esc(k.tel) : ''}</span></span><span class="sag">${k.durum === 'Ayrıldı' ? `<span class="pil">Ayrıldı</span>` : `<b>${tl(u?.ucret || 0)}</b><br><span class="mute">${k.tur === 'PT' ? 'saatlik' : 'aylık'}</span>`}</span></button>`; }, n = [...M.pt, ...M.tz].filter(k => k.durum !== 'Ayrıldı');
  $('#ust').innerHTML = `<h1>Ekip</h1><p class="alt"><span>${new Set(n.map(k => k.ad)).size} kişi çalışıyor</span></p>`;
  return `<section><div class="bas"><h2>Tam zamanlı</h2><button class="s" data-g="yeni">+ Yeni kişi</button></div>${M.tz.map(s).join('') || '<p class="bos">Kimse yok.</p>'}</section><section><h2 style="margin-bottom:12px">Part time</h2>${M.pt.map(s).join('') || '<p class="bos">Kimse yok.</p>'}</section>
  <section><div class="bas"><h2>Performans</h2><button data-g="perf">+ Değerlendir</button></div>${[...M.p].sort((a, b) => a.tarih < b.tarih ? 1 : -1).slice(0, 20).map(p => `<button class="satir" data-g="perf" data-id="${esc(p.id)}"><span><b>${esc(p.ad)}</b><br><span class="mute">${kisa(p.tarih)}${p.kim ? ', ' + esc(p.kim) : ''}</span></span><b>${nf(p.ort, 1)}</b></button>`).join('') || '<p class="bos">Henüz değerlendirme yok.</p>'}</section>
  <section><div class="bas"><h2>Vardiya saatleri</h2><button data-g="tanim">+ Vardiya</button></div>${AYAR.tanimlar.map((t, i) => `<button class="satir" data-g="tanim" data-n="${i}"><span><b>${esc(t.kod)}</b> <span class="mute">${esc(t.ad || '')}</span></span><span>${t.bas ? `${t.bas} – ${t.bit}` : 'Serbest'}</span></button>`).join('')}</section>
  <section><div class="bas"><h2>Hesap ayarları</h2><button data-g="ayar">Değiştir</button></div><p class="mute">Saatlik mesai ücreti = aylık maaş ÷ ${nf(AYAR.aylikSaat)} × ${nf(AYAR.mesaiKatsayi, 2)}</p></section>`;
}
const IZ = [['', 'Yok'], ...GK.map((g, i) => [i, g])], ekTar = (l, t, v) => [...(l || []).filter(x => x.tarih !== t), { tarih: t, ...v }].sort((a, b) => a.tarih < b.tarih ? -1 : 1);
function kisiForm(k) {
  const yeni = !k, tz = x => (k?.tur || x.tur) === 'TZ', g = bugun(), iz0 = C.gecerli(k?.izinler, g)?.gun ?? '', vr0 = C.gecerli(k?.vardiyalar, g)?.kod || tanimlar(true)[0]?.kod || '';
  const gec = k ? M.u.filter(u => u.tur === k.tur && u.ad === k.ad).sort((a, b) => a.tarih < b.tarih ? 1 : -1) : [], kayitli = k && (M.v.some(v => k.tur === 'PT' && v.ad === k.ad) || M.o.some(o => o.tur === k.tur && o.ad === k.ad) || [...V.gunler.values()].some(x => k.tur === 'TZ' && x.ad === k.ad));
  form(yeni ? 'Yeni kişi' : k.ad, [...(yeni ? [{ id: 'ad', l: 'Ad soyad' }, { id: 'tur', l: 'Çalışma şekli', t: 'cip', o: [['PT', 'Part time'], ['TZ', 'Tam zamanlı']], v: 'PT' }, { id: 'ucret', l: 'Ücret (₺, part time saatlik, tam zamanlı aylık net)', t: 'para' }] : []),
    { id: 'gorev', l: 'Görev', v: k?.gorev }, { id: 'tel', l: 'Telefon', v: k?.tel }, { id: 'bas', l: 'İşe başlama', t: 'tarih', v: k?.bas || g },
    { id: 'vardiya', l: 'Vardiyası', t: 'sec', o: tanimlar(true).map(x => [x.kod, `${x.bas} – ${x.bit}  ${x.ad}`]), v: vr0, eger: tz }, { id: 'izin', l: 'Haftalık izin günü', t: 'cip', o: IZ, v: iz0, eger: tz }, { id: 'sigorta', l: 'Sigorta', v: k?.sigorta, eger: tz },
    ...(yeni ? [] : [{ id: 'sonGun', l: 'Maaşı bu güne kadar ödendi', t: 'tarih', v: k.sonGun, eger: tz }, { id: 'durum', l: 'Durum', t: 'cip', o: ['Aktif', 'Ayrıldı'], v: k.durum }, { id: 'ayrilis', l: 'Son çalıştığı gün', t: 'tarih', v: k.ayrilis || g, eger: x => x.durum === 'Ayrıldı' }])],
  x => { const ad = k?.ad || x.ad.trim().replace(/\s+/g, ' '), tur = k?.tur || x.tur; if (!ad) return 'Adını yaz.'; if (!x.bas) return 'İşe başlama tarihini seç.'; if (yeni && [...M.pt, ...M.tz].some(y => y.ad === ad && y.tur === tur)) return 'Bu isim zaten kayıtlı.'; if (yeni && !(x.ucret > 0)) return 'Ücretini yaz.';
    const id = k?.id || `${tur.toLowerCase()}-${slug(ad)}-${rnd()}`, r = { ...(k || {}), id: undefined, ad, tur, gorev: x.gorev, tel: x.tel, bas: x.bas, durum: x.durum || 'Aktif', ayrilis: x.durum === 'Ayrıldı' ? x.ayrilis : '', sira: k?.sira || Math.max(0, ...[...M.pt, ...M.tz].map(y => y.sira || 0)) + 1 };
    if (tur === 'TZ') { const t0 = yeni ? x.bas : g, iz = x.izin === '' ? null : +x.izin; r.sigorta = x.sigorta; r.sonGun = x.sonGun || ''; if (yeni || String(iz0) !== String(x.izin)) r.izinler = ekTar(k?.izinler, t0, { gun: iz }); if (yeni || vr0 !== x.vardiya) r.vardiyalar = ekTar(k?.vardiyalar, t0, { kod: x.vardiya }); }
    return yaz([['kisiler/' + id, r], ...(yeni ? [[`ucretler/${tur.toLowerCase()}-${slug(ad)}-${x.bas}`, { ad, tur, ucret: x.ucret, sgk: 0, sgkBas: '', tarih: x.bas, not: '' }]] : [])], ad + ' kaydedildi'); },
  { ust: yeni ? '' : `<div class="kutu"><b>Ücret</b>${gec.map(u => `<div style="display:flex;justify-content:space-between;gap:10px;align-items:center;margin-top:6px"><span>${kisa(u.tarih)} ${u.tarih.slice(0, 4)}: ${tl(u.ucret)}${u.sgk ? ` + SGK ${tl(u.sgk)}` : ''}</span><button type="button" data-git="1" data-g="ucret" data-id="${esc(u.id)}">Düzelt</button></div>`).join('')}<button type="button" style="margin-top:10px" data-git="1" data-g="zam" data-id="${esc(k.id)}">+ Yeni ücret (zam)</button></div>`,
    ozet: () => '', sil: k && !kayitli && (() => yaz([['kisiler/' + k.id, null], ...gec.map(u => ['ucretler/' + u.id, null])], 'Kişi silindi')) });
}
function ucretForm(k, u) {
  const son = u || M.ucretKaydi(k.tur, k.ad, '9999-12-31') || {}, tz = k.tur === 'TZ', aylar = []; for (let a = C.addMonth(bugun(), -6), i = 0; i < 13; i++, a = C.addMonth(a, 1)) aylar.push([a, ayAd(a) + ' başı']); if (u && !aylar.some(a => a[0] === u.tarih)) aylar.unshift([u.tarih, kisa(u.tarih) + ' ' + u.tarih.slice(0, 4)]);
  form(`${k.ad}: ${u ? 'ücreti düzelt' : 'yeni ücret'}`, [{ id: 'ucret', l: tz ? 'Aylık net maaş (₺)' : 'Saatlik ücret (₺)', t: 'para', v: u?.ucret ?? '' }, tz ? { id: 'tarih', l: 'Ne zamandan itibaren?', t: 'sec', o: aylar, v: u?.tarih || C.addMonth(bugun(), 1) } : { id: 'tarih', l: 'Ne zamandan itibaren?', t: 'tarih', v: u?.tarih || bugun() }, ...(tz ? [{ id: 'sgk', l: 'Aylık SGK primi (₺, yoksa 0)', t: 'para', v: son.sgk || 0 }, { id: 'sgkBas', l: 'SGK başlangıcı', t: 'tarih', v: son.sgkBas, eger: x => x.sgk > 0 }] : []), { id: 'not', l: 'Not (isteğe bağlı)', v: u?.not }],
    x => { if (!(x.ucret > 0)) return 'Ücreti yaz.'; if (!x.tarih) return 'Tarihi seç.'; if (x.sgk > 0 && !x.sgkBas) return 'SGK başlangıcını seç.'; return yaz([[`ucretler/${u?.id || `${k.tur.toLowerCase()}-${slug(k.ad)}-${x.tarih}`}`, { ad: k.ad, tur: k.tur, ucret: x.ucret, sgk: x.sgk || 0, sgkBas: x.sgk > 0 ? x.sgkBas : '', tarih: x.tarih, not: x.not || '' }]], 'Ücret kaydedildi'); },
    { ozet: () => u ? 'Düzeltme bu ücretin geçerli olduğu tüm günleri değiştirir.' : 'Önceki günler eski ücretle hesaplanmaya devam eder.', sil: u && M.u.filter(y => y.tur === k.tur && y.ad === k.ad).length > 1 && (() => yaz([['ucretler/' + u.id, null]], 'Ücret silindi')) });
}
function perfForm(p) {
  const ks = M.tz.filter(k => k.durum !== 'Ayrıldı' || k.ad === p?.ad);
  form('Performans değerlendirmesi', [{ id: 'ad', l: 'Kim?', t: 'cip', o: ks.map(k => [k.ad, M.ad1(k.ad)]), v: p?.ad }, ...AYAR.perf.map((m, i) => ({ id: 'p' + i, l: m, t: 'sec', o: [['', 'Puan yok'], ...Array.from({ length: 10 }, (_, j) => [j + 1, j + 1])], v: p?.puan?.[m] })), { id: 'tarih', l: 'Tarih', t: 'tarih', v: p?.tarih || bugun() }, { id: 'kim', l: 'Değerlendiren', v: p?.kim }, { id: 'not', l: 'Not', v: p?.not }],
    x => { if (!x.ad) return 'Önce kişiyi seç.'; const puan = {}; AYAR.perf.forEach((m, i) => { if (x['p' + i]) puan[m] = +x['p' + i]; }); const l = Object.values(puan); if (!l.length) return 'En az bir puan ver.'; return yaz([[`performans/${p?.id || x.tarih + '-' + rnd()}`, { ad: x.ad, tarih: x.tarih, puan, ort: C.sum(l, y => y) / l.length, kim: x.kim, not: x.not }]], 'Değerlendirme kaydedildi'); },
    { ozet: x => { const l = AYAR.perf.map((_, i) => +x['p' + i]).filter(Boolean); return l.length ? `Ortalama ${nf(C.sum(l, y => y) / l.length, 1)}` : ''; }, sil: p && (() => yaz([['performans/' + p.id, null]], 'Değerlendirme silindi')) });
}
const ayarYaz = (d, m) => { const { ...a } = V.ayar.get('genel') || AYAR; return yaz([['ayar/genel', { ...a, ...d }]], m); };
function tanimForm(n) {
  const t = n == null ? {} : AYAR.tanimlar[n];
  form(n == null ? 'Yeni vardiya' : t.kod, [...(n == null ? [{ id: 'tur', l: 'Kimler için?', t: 'cip', o: [['V', 'Part time'], ['TZV', 'Tam zamanlı']], v: 'V' }] : []), { id: 'bas', l: 'Başlangıç', t: 'saat', v: t.bas }, { id: 'bit', l: 'Bitiş', t: 'saat', v: t.bit }, { id: 'ad', l: 'Açıklama', v: t.ad }],
    x => { const l = [...AYAR.tanimlar]; if (n == null) { let i = 1; while (l.some(y => y.kod === x.tur + i)) i++; l.push({ kod: x.tur + i, bas: x.bas, bit: x.bit, ad: x.ad }); } else l[n] = { ...t, bas: x.bas, bit: x.bit, ad: x.ad }; return ayarYaz({ tanimlar: l }, 'Vardiya kaydedildi'); }, { ozet: x => { const s = C.saatFark(x.bas, x.bit); return s ? sa(s) : ''; } });
}
function ayarForm() {
  form('Hesap ayarları', [{ id: 's', l: 'Aylık çalışma saati', t: 'para', v: AYAR.aylikSaat }, { id: 'k', l: 'Fazla mesai katsayısı', t: 'para', v: AYAR.mesaiKatsayi }, { id: 'p', l: 'Performans maddeleri (her satıra bir tane)', t: 'uzun', v: AYAR.perf.join('\n') }],
    x => x.s > 0 && x.k > 0 ? ayarYaz({ aylikSaat: x.s, mesaiKatsayi: x.k, perf: x.p.split('\n').map(y => y.trim()).filter(Boolean) }, 'Ayarlar kaydedildi') : 'Saat ve katsayı sıfırdan büyük olmalı.');
}

// ---------- Yönlendirme ----------
const ACT = {}, NAV = [['ana', 'Ana sayfa'], ['adisyon', 'Adisyon'], ['kasa', 'Gelir gider'], ['bugun', 'Vardiya'], ['muh', 'Muhasebe'], ['stok', 'Stok'], ['odeme', 'Ödeme'], ['rapor', 'Rapor']];
const nav_ = () => YON_ ? NAV : [['adisyon', 'Adisyon'], ['musteri', 'Müşteriler']];
const SEK = { ana: ['Ana sayfa', anaEkr], bugun: ['Vardiya', bugunEkr], kasa: ['Gelir gider', kasaEkr], odeme: ['Ödeme', odemeEkr], plan: ['Plan', planEkr], rapor: ['Rapor', raporEkr], ekip: ['Ekip', ekipEkr] };
function git(s) {
  const k = id => [...M.pt, ...M.tz].find(x => x.id === id), n = +s.n, bek = () => gunDurumu(S.gun).bek;
  (({ gun: () => { S.gun = C.add(S.gun, n); ciz(); }, gunat: () => { S.gun = s.t; ciz(); scrollTo(0, 0); }, ay: () => { S.ay = C.addMonth(S.ay, n); ciz(); }, hafta: () => { S.hafta = C.add(S.hafta, n); ciz(); }, tum: () => { S.tum = true; ciz(); },
    ac: () => { S.sek = s.sk; if (s.sk === 'kasa') { S.kp = s.p || 'gun'; S.kg = s.t || isGunu(); } if (s.sk === 'adisyon') { S.ad = null; S.as = 'masa'; } if (s.sk === 'bugun') S.gun = s.t || isGunu(); try { location.hash = S.sek; } catch { } ciz(); const tb = s.tb && $('#gungun'); tb ? tb.scrollIntoView() : scrollTo(0, 0); }, hgelir: () => { S.kg = isGunu(); gelirForm(); }, hgider: () => { S.kg = isGunu(); giderForm(); },
    kk: () => { S.kg = M.k.kaydir(S.kp, S.kg, n); ciz(); }, kp: () => { S.kp = s.t; ciz(); }, kgunat: () => { S.kg = s.t; ciz(); scrollTo(0, 0); }, kgit: () => { S.kp = s.p; S.kg = s.t; ciz(); scrollTo(0, 0); }, kgelir: gelirForm, kgider: () => giderForm(s.id && M.k.hep.find(k => k.id === s.id && !k.odeme)), kkat: katForm, kexcel: kasaExcel,
    onay: () => { const b = bek()[n]; yaz([plandan(b, S.gun)], `${M.ad1(b.ad)} ${b.bas} – ${b.bit} kaydedildi`); }, hepsi: () => { const l = bek(); yaz(l.map(b => plandan(b, S.gun)), l.length + ' vardiya kaydedildi'); }, gelmedi: () => { const b = bek()[n]; yaz([plandan(b, S.gun, 'Gelmedi')], M.ad1(b.ad) + ' gelmedi olarak kaydedildi'); },
    farkli: () => { const [y, v] = plandan(bek()[n], S.gun); vardiyaForm(v, y); }, ekvardiya: () => M.pt.length ? vardiyaForm() : tost('Önce Ekip bölümünden part time kişi ekle'), vardiya: () => { const v = M.v.find(x => x.id === s.id); vardiyaForm(v, 'vardiyalar/' + v.id); }, tzgun: () => tzForm(k(s.id)),
    ode: () => odemeForm(k(s.id)), odeduz: () => { const o = M.o.find(x => x.id === s.id); odemeForm([...M.pt, ...M.tz].find(x => x.ad === o.ad && x.tur === o.tur) || { ad: o.ad, tur: o.tur }, o); }, detay: () => detay(k(s.id)), blok: () => blokForm(n), blokekle: () => blokForm(null, n), excel,
    kisi: () => kisiForm(k(s.id)), yeni: () => kisiForm(), zam: () => ucretForm(k(s.id)), ucret: () => { const u = M.u.find(x => x.id === s.id); ucretForm([...M.pt, ...M.tz].find(x => x.ad === u.ad && x.tur === u.tur), u); }, perf: () => perfForm(M.p.find(x => x.id === s.id)), tanim: () => tanimForm(s.n == null ? null : n), ayar: ayarForm })[s.g] ?? ACT[s.g])?.(s, n);
}
function ciz() {
  if (!YON_ && !['adisyon', 'musteri'].includes(S.sek)) S.sek = 'adisyon';
  document.body.classList.toggle('hes', S.sek === 'adisyon' && !!S.ad); document.body.dataset.s = S.sek === 'adisyon' ? (S.ad ? 'hesap' : S.as || 'masa') : S.sek === 'rapor' ? 'prapor' : S.sek;
  $('#nav').innerHTML = nav_().map(([k, l]) => `<button data-sek="${k}"${NAV.findIndex(x => x[0] === k) > 4 && YON_ ? ' class="genis"' : ''}${k === S.sek ? ' aria-current="page"' : ''}>${l}</button>`).join('');
  if (hazir.size < KOL.length) { $('#ust').innerHTML = `<h1>Personel defteri</h1><p class="alt">${hata || 'Kayıtlar yükleniyor…'}</p>`; $('#ana').innerHTML = ''; return; }
  kur(); gelenCiz();
  if (!V.kisiler.size && YON_ && ['bugun', 'odeme', 'plan', 'rapor'].includes(S.sek)) { $('#ust').innerHTML = '<h1>Personel defteri</h1><p class="alt">Henüz kimse eklenmemiş.</p>'; $('#ana').innerHTML = '<section><h2>Önce ekibini ekle</h2><p class="mute" style="margin:6px 0 14px">Kişileri ve ücretlerini gir, sonra günlük vardiyalar tek dokunuşla kaydolur.</p><button class="k" data-g="yeni">+ Yeni kişi</button></section>'; return; }
  const od = document.activeElement, arar = od?.id === 'mara' && od.selectionStart, anahtar = od?.dataset?.g && JSON.stringify(od.dataset); $('#ana').innerHTML = (hata ? `<p class="uyari r">${esc(hata)}</p>` : '') + SEK[S.sek][1]();
  if (arar !== false) { const a = $('#mara'); a?.focus({ preventScroll: true }); a?.setSelectionRange(arar, arar); }
  if (anahtar) [...document.querySelectorAll('[data-g]')].find(b => JSON.stringify(b.dataset) === anahtar)?.focus({ preventScroll: true });
}
let bek = 0; const cizSonra = () => { if (!bek) bek = requestAnimationFrame(() => { bek = 0; ciz(); }); };
document.body.addEventListener('click', e => { const b = e.target.closest('[data-sek],[data-g]'); if (!b || b.closest('dialog')) return; if (b.dataset.sek) { if (b.dataset.sek === 'adisyon') S.ad = null; S.sek = b.dataset.sek; try { location.hash = S.sek; } catch { } ciz(); scrollTo(0, 0); } else if (hazir.size === KOL.length) git(b.dataset); });
document.body.addEventListener('change', e => { if (e.target.id === 'gunsec' && e.target.value) { S.gun = e.target.value; ciz(); } if (e.target.id === 'kgunsec' && e.target.value) { S.kg = e.target.value; ciz(); } });
addEventListener('hashchange', () => { const h = location.hash.slice(1); if (SEK[h] && h !== S.sek) { S.sek = h; ciz(); } });
addEventListener('claude:export', e => { if (M && S.sek === 'odeme') e.detail.setRows('#odemeler', M.o.map(o => ({ Tarih: o.tarih, Personel: o.ad, Tutar: String(o.tutar), Tür: o.tip || 'Saatlik', Not: o.not || '' }))); });
addEventListener('online', () => { agTakildi = false; bosalt(); }); addEventListener('offline', agDurum); setInterval(() => { if (KSIRA.length) bosalt(); if (S.sek === 'adisyon' && !S.ad && !$('#dlg').open && hazir.size === KOL.length) ciz(); }, 20000);
let sonGun = isGunu(); document.addEventListener('visibilitychange', () => { if (!document.hidden && isGunu() !== sonGun) { if (S.gun === sonGun) S.gun = isGunu(); if (S.kg === sonGun) S.kg = isGunu(); sonGun = isGunu(); if (!$('#dlg').open) ciz(); } });

async function basla(d) {
  if (d?.S) S = { ...S, ...d.S }; const h = location.hash.slice(1); if (SEK[h]) S.sek = h; ciz();
  const yok = () => { hata = 'Kayıtlara ulaşılamadı. Claude hesabınla giriş yaptığından emin ol.'; cizSonra(); };
  const sure = setTimeout(() => { hata = 'Bağlantı yavaş, kayıtlar henüz gelmedi.'; cizSonra(); }, 10000);
  if (!window.claude?.use) { clearTimeout(sure); return yok(); }
  window.claude.use('downloads').then(x => indir = x);
  db = await window.claude.use('db'); if (!db) { clearTimeout(sure); return yok(); }
  const taze = new Set();
  siraAl(); for (const k of KOL) (k === 'gunsatis' ? db.collection(k).where('tarih', '>=', C.add(isGunu(), -35)) : db.collection(k)).onSnapshot(s => { SV[k] = new Map(s.docs.map(x => [x.id, x.data()])); uygula(k); if (!s.metadata.fromCache) taze.add(k); if (!s.metadata.fromCache || s.docs.length) hazir.add(k); if (taze.size === KOL.length) { clearTimeout(sure); hata = ''; } cizSonra(); if (taze.size === KOL.length) bosalt(); }, () => { clearTimeout(sure); db = null; hata = 'Kayıt bağlantısı koptu. Sayfayı yenile.'; cizSonra(); });
}
// Masaüstü uygulaması: kendi penceresinde simge ve boyut, Claude içinde kur düğmesi
function simge() {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d'), k = (a, b, w, h, r) => { x.beginPath(); x.roundRect(a, b, w, h, r); x.fill(); };
  x.fillStyle = '#ffd21f'; k(0, 0, 256, 256, 52); x.fillStyle = '#14130f'; x.beginPath(); x.arc(128, 84, 38, 0, 7); x.fill(); k(52, 134, 152, 82, 40);
  x.strokeStyle = '#ffd21f'; x.lineWidth = 14; x.lineCap = x.lineJoin = 'round'; x.beginPath(); x.moveTo(98, 174); x.lineTo(120, 195); x.lineTo(160, 155); x.stroke(); return c.toDataURL('image/png');
}
async function masaustu() {
  const d = await window.claude?.use?.('desktop'); if (!d) return; window.DESK = d;
  if (d.app?.dock) d.app.dock.setIcon(simge()).catch(() => {});
  if (d.fs) return d.window.setOptions({ width: 1100, height: 820, minWidth: 380, minHeight: 600 }).catch(() => {});
  const kutu = $('#kur'), b = kutu.querySelector('button'), goster = s => { if (s === 'cancelled' || s === 'opened') return; if (s === 'failed') return tost('Kurulamadı, tekrar dene'); const ac = s === 'installed' && d.install.open; kutu.hidden = !(ac || s === 'available'); kutu.querySelector('span').textContent = ac ? 'Bu bilgisayarda kurulu.' : 'Bu bilgisayara uygulama olarak kurabilirsin.'; b.textContent = ac ? 'Uygulamayı aç' : 'Bilgisayara kur';  b.onclick = () => d.install[ac ? 'open' : 'request']().then(goster, () => tost('Kurulamadı, tekrar dene')); };
  if (d.install) goster(await d.install.state());
}
