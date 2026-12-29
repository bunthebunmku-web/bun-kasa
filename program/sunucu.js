// BuN Kasa sunucusu. Bu PC'de çalışır, ekranı ağdaki telefonlara da verir. Dış paket kullanmaz.
'use strict';
const http = require('http'), fs = require('fs'), path = require('path'), os = require('os'), cr = require('crypto'), { spawn } = require('child_process'), zlib = require('zlib');
require('./ekran/calc.js'); const C = globalThis.Calc;
const PORT = +process.env.BUN_PORT || 3535, KLASOR = process.env.BUN_VERI || path.join(process.env.LOCALAPPDATA || os.homedir(), 'BuNKasa'), EKRAN = path.join(__dirname, 'ekran');
const KOL = ['kisiler', 'ucretler', 'vardiyalar', 'gunler', 'odemeler', 'performans', 'ayar', 'kasa', 'urunler', 'adisyon', 'gunsatis', 'satisay', 'stok', 'stokhar', 'cari', 'fatura', 'musteri', 'kasagun', 'borc'];
const yol = a => path.join(KLASOR, a), oku = a => { try { return JSON.parse(fs.readFileSync(a, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return null; throw e; } };
const gunu = z => { const d = new Date((z || Date.now()) - 5 * 36e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

// ---------- Kayıt ----------
// veri.json tam kopya, gunluk.jsonl ondan sonraki her işlem. Elektrik gitse de yazılan işlem kaybolmaz.
fs.mkdirSync(yol('yedek'), { recursive: true });
const V = {}; let KUL = [], OTR = {}, LINK = '', VS = '0', gunluk, son = '';
const derin = (a, b) => { const r = { ...(a || {}) }; for (const k in b) r[k] = b[k] && typeof b[k] === 'object' && !Array.isArray(b[k]) ? derin(r[k] && typeof r[k] === 'object' && !Array.isArray(r[k]) ? r[k] : {}, b[k]) : b[k]; return r; };
const uygula = ([y, v, b]) => { const [k, id] = y.split('/'); if (!v) V[k].delete(id); else if (b) { if (V[k].has(id)) V[k].set(id, derin(V[k].get(id), v)); } else V[k].set(id, v); };
function guvenliYaz(ad, veri) {
  const t = yol(ad + '.yeni'), f = fs.openSync(t, 'w'); fs.writeSync(f, veri); fs.fsyncSync(f); fs.closeSync(f);
  for (let i = 0; ; i++) try { fs.renameSync(t, yol(ad)); return; } catch (e) { if (i > 20) throw e; Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50); }
}
const dok = () => Object.fromEntries(KOL.map(k => [k, Object.fromEntries(V[k])])), yukle = d => { for (const k of KOL) V[k] = new Map(Object.entries(d?.[k] || {})); };
const kulYaz = () => guvenliYaz('kullanici.json', JSON.stringify({ kul: KUL, otr: OTR, link: LINK, vs: VS }));
const yedekMetni = () => JSON.stringify({ surum: 1, tarih: gunu(), veri: dok(), kul: KUL, vs: VS });
// 1 yıldan eski günlerin adisyonları arsiv/ klasörüne yıl yıl, sıkıştırılmış gider; özetleri (satisay) programda kalır
const ARSIV_GUN = 365, arsivSinir = () => C.add(gunu(), -ARSIV_GUN);
function arsivle() {
  const eski = [...V.gunsatis.keys()].filter(t => t < arsivSinir()); if (!eski.length) return; fs.mkdirSync(yol('arsiv'), { recursive: true });
  for (const yil of new Set(eski.map(t => t.slice(0, 4)))) {
    const ad = path.join('arsiv', `adisyonlar-${yil}.json.gz`); let a = {}; try { a = JSON.parse(zlib.gunzipSync(fs.readFileSync(yol(ad)))); } catch (e) { if (e.code !== 'ENOENT') { console.error('Arşiv okunamadı, bu yıl atlandı:', ad); continue; } }
    for (const t of eski) if (t.startsWith(yil)) a[t] = V.gunsatis.get(t); guvenliYaz(ad, zlib.gzipSync(JSON.stringify(a)));
    for (const t of eski) if (t.startsWith(yil)) V.gunsatis.delete(t);
  }
}
// Yedekler sıkıştırılır: son 30 gün her gün, öncesi için 12 ay boyunca ayda bir
function yedekTemizle(k = yol('yedek'), on = 'yedek') {
  const re = new RegExp(`^${on}-(\\d{4}-\\d\\d-\\d\\d)\\.json(\\.gz)?$`), l = fs.readdirSync(k).map(f => [f, re.exec(f)?.[1]]).filter(x => x[1]).sort((a, b) => a[1] < b[1] ? -1 : 1), ay = new Set();
  for (const [f, t] of l) { const ilk = !ay.has(t.slice(0, 7)); ay.add(t.slice(0, 7)); if (t >= C.add(gunu(), -30) || (ilk && t >= C.add(gunu(), -365))) continue; try { fs.unlinkSync(path.join(k, f)); } catch { } }
}
// Yedeğin bir kopyası da başka bir klasöre (OneDrive, USB) gider: gün dönünce ve kayıt değiştikçe saatte bir
let DY = {}, dyKirli = false; const DYON = 'BuN-Kasa-Yedek', dyKaydet = () => guvenliYaz('dis.json', JSON.stringify(DY));
function disYaz() {
  if (!DY.klasor || process.env.BUN_DENEME_DIS === '0') return false; const t = path.join(DY.klasor, '~' + DYON + '.yeni');
  try { fs.mkdirSync(DY.klasor, { recursive: true }); const f = fs.openSync(t, 'w'); fs.writeSync(f, zlib.gzipSync(yedekMetni())); fs.fsyncSync(f); fs.closeSync(f); fs.renameSync(t, path.join(DY.klasor, `${DYON}-${gunu()}.json.gz`)); dyKirli = false; DY.z = Date.now(); DY.hata = ''; try { yedekTemizle(DY.klasor, DYON); } catch { } dyKaydet(); return true; }
  catch (e) { try { fs.unlinkSync(t); } catch { } DY.hata = 'Yedek kopyası yazılamadı. Klasör ya da USB bellek takılı mı, OneDrive açık mı kontrol et.'; console.error('Yedek kopyası yazılamadı:', e.message); dyKaydet(); return false; }
}
setInterval(() => { if (dyKirli) disYaz(); }, +process.env.BUN_DIS_ARALIK || 36e5).unref();
const dyGor = () => ({ klasor: DY.klasor || '', od: process.env.OneDrive && fs.existsSync(process.env.OneDrive) ? path.join(process.env.OneDrive, 'BuN Kasa Yedek') : '', z: DY.z || 0, hata: DY.hata || '' });
function kaydet() { try { arsivle(); } catch (e) { console.error('Arşivleme yapılamadı:', e.message); } guvenliYaz('veri.json', JSON.stringify(dok())); if (gunluk !== undefined) fs.closeSync(gunluk); fs.writeFileSync(yol('gunluk.jsonl'), ''); gunluk = fs.openSync(yol('gunluk.jsonl'), 'a'); son = gunu(); if (KUL.length) { guvenliYaz(path.join('yedek', `yedek-${son}.json.gz`), zlib.gzipSync(yedekMetni())); try { fs.unlinkSync(yol(path.join('yedek', `yedek-${son}.json`))); } catch { } yedekTemizle(); disYaz(); } }
function islem(isler) { fs.writeSync(gunluk, isler.map(i => JSON.stringify(i) + '\n').join('')); fs.fsyncSync(gunluk); isler.forEach(uygula); dyKirli = true; yay(isler); }
function ac() {
  const ilk = path.join(__dirname, 'ilk-veri.json'), d = oku(yol('veri.json')); yukle(d || oku(ilk));
  try { for (const s of fs.readFileSync(yol('gunluk.jsonl'), 'utf8').split('\n')) if (s) try { uygula(JSON.parse(s)); } catch { console.log('Yarım kalan son satır atlandı'); } } catch (e) { if (e.code !== 'ENOENT') throw e; }
  const k = oku(yol('kullanici.json')); if (k) { KUL = k.kul; OTR = k.otr; LINK = k.link || ''; VS = k.vs || '0'; } try { XA = oku(yol('excel.json')) || {}; } catch { XA = {}; } try { DY = oku(yol('dis.json')) || {}; } catch { DY = {}; } eskiSifre(); kaydet(); if (!d) try { fs.unlinkSync(ilk); } catch { } degisim();
}
// Programla gelen kayıt değişiklikleri, her biri bir kez
function degisim() {
  if (process.env.BUN_DENEME) return; const l = require('./ekran/degisim.js').filter(i => surumNo(i[3]) > surumNo(VS)); if (!l.length) return;
  islem(l.map(i => i.slice(0, 3))); VS = l.reduce((a, i) => surumNo(i[3]) > surumNo(a) ? i[3] : a, VS); kulYaz(); kaydet();
}

// ---------- Kullanıcılar ----------
const TR = { ş: 's', Ş: 'S', ı: 'i', İ: 'I', ğ: 'g', Ğ: 'G', ü: 'u', Ü: 'U', ö: 'o', Ö: 'O', ç: 'c', Ç: 'C' }, sade = t => String(t ?? '').normalize('NFC').replace(/[şŞıİğĞüÜöÖçÇ]/g, x => TR[x]), kad = t => sade(t).trim().toLowerCase();
const ozut = (s, tuz) => cr.scryptSync(sade(s), tuz, 32).toString('hex'), sifrele = s => { const tuz = cr.randomBytes(16).toString('hex'); return { tuz, oz: ozut(s, tuz) }; };
const dogru = (k, s) => !k.ilk && !!k.oz && cr.timingSafeEqual(Buffer.from(ozut(s, k.tuz), 'hex'), Buffer.from(k.oz, 'hex')), jh = j => cr.createHash('sha256').update(j).digest('hex');
const garsonAc = () => { const g = new Set(); for (const k of V.kisiler.values()) { if ((k.durum || 'Aktif') !== 'Aktif' || g.has(k.ad)) continue; g.add(k.ad); const p = k.ad.split(' '), ad = KUL.some(u => kad(u.ad) === kad(p[0])) ? k.ad : p[0]; if (!KUL.some(u => kad(u.ad) === kad(ad))) KUL.push({ id: cr.randomBytes(5).toString('hex'), ad, rol: 'garson', yetki: 'pc', ilk: true }); } };
// Eski hazır şifreyi (BuN + ad) hâlâ kullananlar bir sonraki girişte kendi şifresini belirler
const eskiSifre = () => { let n = 0; for (const u of KUL) if (u.rol !== 'yonetici' && !u.ilk && u.oz && ['BuN' + u.ad.split(' ')[0].toLocaleLowerCase('tr'), 'BuN' + u.ad.split(' ')[0]].some(s => { try { return dogru(u, s); } catch { return false; } })) { u.ilk = true; delete u.tuz; delete u.oz; n++; } if (n) kulYaz(); };
const yerelMi = r => /^(::1|127\.|::ffff:127\.)/.test(r.socket.remoteAddress || '');
function kim(r) {
  const j = /(?:^|; )bun=([a-f0-9]{48})/.exec(r.headers.cookie || '')?.[1], h = j && jh(j), o = h && OTR[h], u = o && o.bit > Date.now() && KUL.find(k => k.id === o.kul); if (!u) return null;
  const yerel = yerelMi(r), yon = u.rol === 'yonetici'; return { u, h, o, yon, yerel, kasa: yon || u.yetki === 'her' || (u.yetki === 'pc' && yerel) };
}
const otur = (u, onceki) => { const j = cr.randomBytes(24).toString('hex'); for (const h in OTR) if (OTR[h].bit < Date.now()) delete OTR[h]; OTR[jh(j)] = { kul: u.id, bit: Date.now() + (u.rol === 'yonetici' ? 12 * 36e5 : 30 * 864e5), ...(onceki ? { onceki } : {}) }; kulYaz(); return j; };
const deneme = new Map(), kilit = k => { const d = deneme.get(k); return d && d.n >= 8 && d.z > Date.now() - 3e5; }, yanlis = k => { const d = deneme.get(k); deneme.set(k, { n: d && d.z > Date.now() - 3e5 ? d.n + 1 : 1, z: Date.now() }); };

// ---------- Kim neyi görür ----------
const sec = (o, l) => Object.fromEntries(l.filter(k => o[k] !== undefined).map(k => [k, o[k]]));
const fisBekler = b => b && b.d !== 'iptal' && b.d !== 'zayi' && b.kp > Date.now() - 36e5 && Object.values(b.l || {}).some(l => l && l.gn && !l.bs && !l.hz);
function gorur(q, k, id, v) {
  if (!v) return null; if (q.yon) return k === 'gunsatis' && id < C.add(gunu(), -35) ? undefined : v;
  switch (k) {
    case 'adisyon': case 'musteri': return v;
    case 'urunler': { const { recete, ...r } = v; return r; }
    case 'ayar': return id === 'isletme' ? sec(v, ['masa', 'masalar', 'indirimler', 'elle', 'odeme', 'nedenler', 'kategoriler', 'kdv', 'ad', 'yazici']) : undefined;
    case 'kisiler': return sec(v, ['ad', 'tur', 'bas', 'ayrilis', 'durum', 'sira']);
    case 'stok': return sec(v, ['ad', 'birim']);
    case 'cari': return v.tur === 'tedarikci' ? undefined : sec(v, ['ad', 'tur', 'tel']);
    // Açan kişi dünkü kapanışta kasada ne bırakıldığını görür, sayım ve farkı görmez
    case 'kasagun': return id >= C.add(gunu(), -7) ? sec(v, ['gun', 'birakilan', 'kim', 'z']) : undefined;
    // Garson cirosuz görür: sadece fişi basılmamış, yeni kapanan hesaplar
    case 'gunsatis': { if (id !== gunu()) return undefined; const f = {}; for (const [i, b] of Object.entries(v.f || {})) if (fisBekler(b)) { const { od, ind, ...r } = b; f[i] = r; } return { tarih: id, f }; }
  }
}
const AKIS = new Set();
const gonder = (a, ad, v) => a.res.write(`event: ${ad}\ndata: ${JSON.stringify(v)}\n\n`);
function yay(isler) { const y = [...new Set(isler.map(i => i[0]))]; for (const a of AKIS) { const l = y.map(p => { const [k, id] = p.split('/'), v = gorur(a.q, k, id, V[k].get(id)); return v === undefined ? null : [p, v]; }).filter(Boolean); if (l.length) gonder(a, 'd', l); } }
const tumu = q => KOL.flatMap(k => [...V[k]].map(([id, v]) => [`${k}/${id}`, gorur(q, k, id, v)]).filter(x => x[1]));
const akisKes = f => { for (const a of AKIS) if (f(a.q)) { a.res.end(); AKIS.delete(a); } };

// ---------- Kim neyi yazar ----------
class Red extends Error { } const red = m => { throw new Red(m); };
const temiz = (v, d = 0) => { if (d > 12) red('Derin kayıt'); if (v && typeof v === 'object') for (const k of Object.keys(v)) { if (['__proto__', 'constructor', 'prototype'].includes(k)) red('Geçersiz alan'); temiz(v[k], d + 1); } return v; };
const alanlar = (v, l) => { for (const k in v) if (!l.includes(k)) red('Yetkin yok: ' + k); };
const yeniKayit = new Map(), sonBen = (q, y) => { const x = yeniKayit.get(y); return x && x.k === q.u.id && x.z > Date.now() - 6e5; };
const satirDolu = b => Object.values(b?.l || {}).some(Boolean), SIP = ['tip', 'masa', 'ac', 'tarih', 'l', 'od', 'ip', 'ad', 'tel', 'mus', 'adres', 'kurye', 'sno', 'tes', 'not', 'acan', 'pers'], bosMu = o => !Object.values(o || {}).some(Boolean);
function satirlar(yeni, eski) {
  const r = {}; for (const [id, l] of Object.entries(yeni || {})) {
    const e = eski?.[id]; if (!l) { if (e && (e.gn || e.hz)) red('Mutfağa giden ürün kasadan silinir'); r[id] = null; continue; }
    if (l.ik && !e?.ik) red('İkram kasadan yapılır'); if (l.n !== undefined && !(Number.isInteger(l.n) && l.n > 0 && l.n < 1000)) red('Adet hatalı'); if (e && (e.gn || e.hz) && l.n !== undefined && l.n < e.n) red('Mutfağa giden ürün kasadan azaltılır');
    const x = { ...l }; if (!e || l.f !== undefined || l.i !== undefined) { const u = V.urunler.get(l.i ?? e?.i); if (!u) red('Ürün bulunamadı'); const ek = l.ek ?? e?.ek ?? []; x.f = e && l.f === e.f ? e.f : C.k2(+u.fiyat + ek.length * +(V.urunler.get('u-ilave-kivi')?.fiyat ?? 20)); if (!e) x.ad = u.ad; } r[id] = x;
  } return r;
}
// Dönen liste gerçekten yazılacak işlemler
// Kapanan hesap sunucudaki açık hesapla aynı olmalı: ürün, fiyat, ödeme ve indirim oradan alınır; satışsa ödemenin tamamı alınmış olmalı
const urunIz = l => JSON.stringify(Object.entries(l || {}).filter(([, x]) => x).map(([k, x]) => [k, x.i, +x.n, +x.f]).sort()), icerir = (y, a) => Object.entries(a || {}).every(([k, o]) => !o || JSON.stringify(y?.[k]) === JSON.stringify(o));
function kapanis(x, a) {
  if (!a) return x; if (urunIz(x.l) !== urunIz(a.l)) red('Hesap başka yerden değişti, tekrar dene'); if (!icerir(x.od, a.od) || !icerir(x.ip, a.ip)) red('Hesabın ödemeleri değişti, tekrar dene');
  if (!x.d && C.adisyon(x).kalan > .01) red('Ödemenin tamamı alınmadı, hesap kapanmadı'); return x;
}
function izin(q, y, v, b) {
  const [k, id, fazla] = String(y).split('/'); if (!KOL.includes(k) || !id || fazla !== undefined || id.length > 160 || /^(__proto__|constructor|prototype)$/.test(id)) red('Geçersiz kayıt'); if (v !== null && (typeof v !== 'object' || Array.isArray(v))) red('Geçersiz kayıt'); temiz(v); if (k === 'satisay') return []; // Özet her zaman burada hesaplanır
  const e = V[k].get(id); if (b && !e) { const h = new Red('Kayıt yok'); h.yok = 1; throw h; }
  if (k === 'gunsatis') {
    if (!/^\d{4}-\d\d-\d\d$/.test(id) || !v) red('Geçersiz gün'); if (id < arsivSinir()) red('Bu gün arşivde, değiştirilemez'); let f = v.f || {};
    if (!q.yon) {
      if (!q.kasa) red('Hesap kasadan alınır'); if (id !== gunu()) red('Gün kapandı'); const g = {};
      for (const [i, x] of Object.entries(f)) {
        const o = e?.f?.[i]; if (!x) { if (o && !sonBen(q, i)) red('Kapanan hesabı yönetici açar'); g[i] = null; continue; }
        if (o) { alanlar(x, ['l']); for (const l of Object.values(x.l || {})) alanlar(l, ['gn', 'bs']); g[i] = x; } else { if (x.d !== 'zayi' && !V.adisyon.has(i)) red('Açık hesap bulunamadı'); g[i] = { ...kapanis(x, V.adisyon.get(i)), kapatan: q.u.ad }; yeniKayit.set(i, { k: q.u.id, z: Date.now() }); }
      } f = g;
    } else f = Object.fromEntries(Object.entries(f).map(([i, x]) => { if (!x || e?.f?.[i]) return [i, x]; const ac = V.adisyon.has(i); if (ac && x.d !== 'zayi' && id !== gunu()) red('Gün değişti, hesabı tekrar kapat'); return [i, { ...(x.d === 'zayi' || !ac ? x : kapanis(x, V.adisyon.get(i))), kapatan: q.u.ad }]; }));
    // Bir hesap yalnızca bir güne kapanır
    for (const [i, x] of Object.entries(f)) if (x && !e?.f?.[i]) for (const [t, g] of V.gunsatis) if (t !== id && g.f?.[i]) red('Bu hesap ' + t + ' günü zaten kapandı');
    const yeni = e ? ['gunsatis/' + id, { f }, 1] : ['gunsatis/' + id, { tarih: id, f }], tam = derin(e?.f || {}, f), ay = id.slice(0, 7);
    return [yeni, ['satisay/' + ay, { g: { [id]: C.gunOzet(tam) } }, ...(V.satisay.has(ay) ? [1] : [])]];
  }
  if (k === 'adisyon' && v && !b && !e) v = { ...v, acan: v.acan && V.adisyon.has(id) ? v.acan : q.u.ad };
  if (q.yon) return [[y, v, ...(b ? [1] : [])]];
  switch (k) {
    case 'adisyon':
      if (!v) { if (e && (satirDolu(e) || !bosMu(e.od)) && !(q.kasa && V.gunsatis.get(gunu())?.f?.[id])) red('Dolu hesap silinemez'); return [[y, null]]; }
      if (!b && e) { if (!q.kasa) red('Hesap zaten açık'); }
      if (!b && v.tip === 'masa' && [...V.adisyon].some(([i, x]) => i !== id && x.tip === 'masa' && x.masa === v.masa)) red(v.masa + ' başka telefondan açıldı');
      if (!q.kasa) { alanlar(v, SIP); if (!bosMu(v.od) || !bosMu(v.ip)) red('Ödeme kasadan alınır'); if (v.l) v = { ...v, l: satirlar(v.l, e?.l) }; }
      return [[y, v, ...(b ? [1] : [])]];
    case 'musteri': if (!v) red('Müşteriyi yönetici siler'); alanlar(v, ['ad', 'tel', 'a1', 'a2', 'not', 'n', 'top', 's', 'z']); return [[y, v, ...(b ? [1] : [])]];
    case 'cari': case 'fatura': case 'stokhar':
      if (!q.kasa) red('Kasadan yapılır'); if (!v) { if (e && !sonBen(q, y)) red('Yönetici siler'); return [[y, null]]; } if (e) red('Yönetici değiştirir');
      if (k === 'cari') { alanlar(v, ['ad', 'tur', 'tel', 'acilis']); v = { ad: v.ad, tur: 'musteri', tel: v.tel || '', acilis: 0 }; } if (k === 'fatura' && (!id.startsWith('ver-') || v.yon !== 'satis')) red('Yetkin yok');
      yeniKayit.set(y, { k: q.u.id, z: Date.now() }); return [[y, v]];
  }
  red('Yetkin yok');
}

// ---------- Güncelleme ----------
// Tek dosya: {tur, surum, notlar, dosyalar:{ad: base64}, veri:[işlem]}. Önce kopyada denenir, açılmazsa hiçbir şey değişmez.
const SURUM = oku(path.join(__dirname, 'surum.json')) || { surum: '0' }, DOS = /^(sunucu\.js|surum\.json|ekran\/[a-z0-9]+\.(js|html|css|png|ico|woff2))$/;
const surumNo = x => { const [a, b] = String(x).split('.'); return +a * 1000 + +(b || 0); };
function guncBak(g) {
  if (g?.tur !== 'bun-kasa-guncelleme' || !/^\d{6}\.\d+$/.test(g.surum) || typeof g.dosyalar !== 'object') red('Bu dosya BuN Kasa güncellemesi değil'); temiz(g);
  for (const [a, v] of Object.entries(g.dosyalar)) if (!DOS.test(a) || typeof v !== 'string') red('Dosya bozuk: ' + a); for (const i of g.veri || []) { const [k, id, f] = String(i[0]).split('/'); if (!KOL.includes(k) || !id || f !== undefined) red('Dosya bozuk'); }
  if (surumNo(g.surum) <= surumNo(SURUM.surum)) red(`Bu sürüm (${g.surum}) zaten kurulu ya da daha eski. Kurulu olan: ${SURUM.surum}`); return g;
}
const kopyala = (a, b) => fs.cpSync(a, b, { recursive: true, force: true, filter: f => !/ilk-veri\.json$/.test(f) }), yazDos = (k, d) => { for (const [a, v] of Object.entries(d)) fs.writeFileSync(path.join(k, a), Buffer.from(v, 'base64')); };
async function dene(k, veri) {
  const port = PORT + 1 + cr.randomInt(400), c = spawn(process.execPath, ['sunucu.js'], { cwd: k, windowsHide: true, stdio: 'ignore', env: { ...process.env, BUN_PORT: String(port), BUN_VERI: veri, BUN_SESSIZ: '1', BUN_DENEME: '1' } }); let bitti = false; c.on('exit', () => bitti = true); c.on('error', () => bitti = true);
  try { for (let i = 0; i < 60 && !bitti; i++) { await new Promise(o => setTimeout(o, 250)); try { const y = await fetch(`http://127.0.0.1:${port}/saglik`); if (y.ok && (await y.json()).n === KOL.reduce((t, x) => t + V[x].size, 0)) return true; } catch { } } return false; } finally { c.kill(); }
}
// Güncelleme linki: yönetici kaydeder, Güncelle denince buradan indirilir
const linkTemiz = l => { let u; try { u = new URL(String(l || '').trim()); } catch { red('Linki tam yapıştır.'); } if (u.protocol !== 'https:' && !process.env.BUN_TEST) red('Link https ile başlamalı.'); const g = /^\/([^/]+)\/([^/]+?)(?:\.git)?\/?$/.exec(u.pathname); return u.hostname === 'github.com' && g ? `https://raw.githubusercontent.com/${g[1]}/${g[2]}/main/guncelleme.json` : u.href; };
async function linktenAl() {
  if (!LINK) red('Önce güncelleme linkini kaydet.'); let y; try { y = await fetch(LINK, { signal: AbortSignal.timeout(60000), cache: 'no-store' }); } catch { red('Linke ulaşılamadı. İnternet bağlantısını kontrol et.'); }
  if (y.status === 404) red('Bu linkte henüz güncelleme yok.'); if (!y.ok) red(`Link açılmadı (${y.status}).`); if (+y.headers.get('content-length') > 6e7) red('Dosya çok büyük'); try { return JSON.parse(await y.text()); } catch { red('Linkteki dosya güncelleme dosyası değil.'); }
}
let guncelleniyor = false;
async function guncelle(g) {
  if (guncelleniyor) red('Güncelleme sürüyor'); guncelleniyor = true; const t = yol('deneme'), eski = yol('onceki-surum');
  try {
    fs.rmSync(t, { recursive: true, force: true }); kopyala(__dirname, path.join(t, 'p')); yazDos(path.join(t, 'p'), g.dosyalar); fs.mkdirSync(path.join(t, 'v')); fs.writeFileSync(path.join(t, 'v', 'veri.json'), JSON.stringify(dok())); fs.writeFileSync(path.join(t, 'v', 'kullanici.json'), JSON.stringify({ kul: KUL, otr: {} }));
    if (!await dene(path.join(t, 'p'), path.join(t, 'v'))) red('Yeni sürüm bu bilgisayarda açılmadı, eskisi çalışmaya devam ediyor. Bana yaz.');
    kaydet(); fs.rmSync(eski, { recursive: true, force: true }); kopyala(__dirname, eski);
    try { yazDos(__dirname, g.dosyalar); } catch (e) { kopyala(eski, __dirname); throw e; }
    // Kayıt değişiklikleri [yol, veri, birleştir, sürüm]: kurulu sürümden eski olanlar tekrar uygulanmaz
    const v = (g.veri || []).filter(i => !i[3] || surumNo(i[3]) > surumNo(SURUM.surum)).map(i => i.slice(0, 3)); if (v.length) islem(v); kaydet();
  } finally { guncelleniyor = false; try { fs.rmSync(t, { recursive: true, force: true }); } catch { } }
}

// ---------- Fiş yazıcısı ----------
// Noktalar ESC/POS olarak yazıcıya ham gönderilir: tek parça, 80'lik, sonunda kesilir. Sayfa boyu ve kenar boşluğu yok.
const PS1 = `param($is)
$ErrorActionPreference='Stop';[Console]::OutputEncoding=New-Object Text.UTF8Encoding $false
$j=[IO.File]::ReadAllText($is,[Text.Encoding]::UTF8)|ConvertFrom-Json
if($j.liste){ConvertTo-Json -Compress @(Get-CimInstance Win32_Printer|%{@{ad=$_.Name;surucu=$_.DriverName;port=$_.PortName}});exit}
Add-Type @'
using System;using System.Runtime.InteropServices;
public class HamYaz{
[StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]public class B{public string ad;public string cikti;public string tur;}
[DllImport("winspool.drv",CharSet=CharSet.Unicode,SetLastError=true)]static extern bool OpenPrinter(string n,out IntPtr h,IntPtr d);
[DllImport("winspool.drv",CharSet=CharSet.Unicode,SetLastError=true)]static extern int StartDocPrinter(IntPtr h,int l,[In]B b);
[DllImport("winspool.drv",SetLastError=true)]static extern bool StartPagePrinter(IntPtr h);
[DllImport("winspool.drv",SetLastError=true)]static extern bool WritePrinter(IntPtr h,byte[] v,int n,out int y);
[DllImport("winspool.drv")]static extern bool EndPagePrinter(IntPtr h);[DllImport("winspool.drv")]static extern bool EndDocPrinter(IntPtr h);[DllImport("winspool.drv")]static extern bool ClosePrinter(IntPtr h);
static void K(bool s){if(!s)throw new System.ComponentModel.Win32Exception(Marshal.GetLastWin32Error());}
public static void Yaz(string n,byte[] v){IntPtr h;K(OpenPrinter(n,out h,IntPtr.Zero));try{B b=new B();b.ad="BuN fis";b.tur="RAW";K(StartDocPrinter(h,1,b)!=0);try{K(StartPagePrinter(h));int y;K(WritePrinter(h,v,v.Length,out y));EndPagePrinter(h);if(y!=v.Length)throw new Exception("eksik");}finally{EndDocPrinter(h);}}finally{ClosePrinter(h);}}}
'@
[HamYaz]::Yaz($j.yazici,[IO.File]::ReadAllBytes($j.dosya));'TAMAM'
`;
function ps(is) {
  if (process.platform !== 'win32') return Promise.resolve(is.liste ? process.env.BUN_YAZICI || '[]' : (fs.copyFileSync(is.dosya, yol('son-fis.bin')), 'TAMAM'));
  const d = yol(`is-${cr.randomBytes(4).toString('hex')}.json`), p = yol('yazici.ps1'); fs.writeFileSync(p, PS1); fs.writeFileSync(d, JSON.stringify(is));
  return new Promise((ok, no) => { const c = spawn(path.join(process.env.SystemRoot || 'C:\\Windows', 'System32\\WindowsPowerShell\\v1.0\\powershell.exe'), ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'RemoteSigned', '-File', p, d], { windowsHide: true }); let o = '', h = ''; const t = setTimeout(() => c.kill(), 20000); c.stdout.on('data', x => o += x); c.stderr.on('data', x => h += x); c.on('error', no); c.on('close', k => { clearTimeout(t); try { fs.unlinkSync(d); } catch { } k === 0 ? ok(o.trim()) : no(new Error(h.slice(0, 400) || 'çıkış ' + k)); }); });
}
let YZL = null; const yaziciListe = async () => { try { const l = JSON.parse(await ps({ liste: 1 }) || '[]'); YZL = [l].flat(2); } catch (e) { console.error('Yazıcılar okunamadı:', e.message); YZL = []; } return YZL; };
const SANAL = /pdf|xps|onenote|fax|anydesk|microsoft print/i;
async function fisYaz({ sat, h, v }) {
  if (![48, 72].includes(sat) || !(Number.isInteger(h) && h > 0 && h < 12000)) red('Fiş hatalı'); const b = Buffer.from(String(v), 'base64'); if (b.length !== sat * h) red('Fiş hatalı');
  let ad = V.ayar.get('isletme')?.yazici?.ad || ''; if (ad === '-') return false; if (!ad) { ad = (YZL?.length ? YZL : await yaziciListe()).find(y => !SANAL.test(y.ad) && /\bpos[-_ ]?\d|receipt|thermal|termal|\b(80|58) ?mm|\bxp-?[58]/i.test(y.ad + ' ' + y.surucu))?.ad; if (!ad) return false; } if (SANAL.test(ad)) return false;
  const p = [Buffer.from([27, 64])]; for (let y = 0; y < h; y += 128) { const n = Math.min(128, h - y); p.push(Buffer.from([29, 118, 48, 0, sat, 0, n, 0]), b.subarray(y * sat, (y + n) * sat)); } p.push(Buffer.from([27, 100, 3, 29, 86, 66, 0]));
  const d = yol(`fis-${cr.randomBytes(4).toString('hex')}.bin`); fs.writeFileSync(d, Buffer.concat(p)); try { await ps({ yazici: ad, dosya: d }); return true; } catch (e) { console.error('Fiş çıkmadı:', e.message); YZL = null; red(`Fiş çıkmadı. ${ad} açık ve bağlı mı, kontrol et.`); } finally { try { fs.unlinkSync(d); } catch { } }
}

// ---------- Excel ----------
// BuN Takip.xlsx günde bir kez baştan yazılır; maaş içinde yoktur. Ayarı ve parolayı excel.json tutar, yedeğe girmez.
const XL = require('./ekran/excel.js'), ADX = 'BuN Takip.xlsx'; let XA = {}, xlHata = '';
const xlKaydet = () => guvenliYaz('excel.json', JSON.stringify(XA)), gunBas = () => new Date(gunu() + 'T05:00:00').getTime();
const masaustu = () => { const P = process.env, l = [P.OneDrive, P.USERPROFILE || os.homedir()].filter(Boolean).flatMap(k => ['Desktop', 'Masaüstü'].map(a => path.join(k, a))); return path.join(l.find(k => fs.existsSync(k)) || os.homedir(), 'BuN Takip'); };
const onedrive = () => process.env.OneDrive && fs.existsSync(process.env.OneDrive) ? path.join(process.env.OneDrive, 'BuN Takip') : '';
function xlYaz() {
  const h = path.join(XA.klasor, ADX), t = path.join(XA.klasor, '~BuN Takip.yeni');
  try { fs.mkdirSync(XA.klasor, { recursive: true }); fs.writeFileSync(t, XL.takip(V, gunu(), XA.parola)); fs.renameSync(t, h); XA.z = Date.now(); xlHata = ''; xlKaydet(); return true; }
  catch (e) { try { fs.unlinkSync(t); } catch { } xlHata = ['EBUSY', 'EPERM', 'EACCES'].includes(e.code) ? 'Dosya Excel\'de açık görünüyor. Kapatınca kendiliğinden yazılacak.' : 'Klasöre yazılamadı. Klasörü kontrol et.'; console.error('Excel yazılamadı:', e.message); return false; }
}
// Seçilen saatte bir kez; PC o saatte kapalıysa ya da sonradan satış girildiyse ertesi açılışta biten günle yeniden
function xlBak() {
  if (!XA.parola || XA.kapali || process.env.BUN_DENEME || guncelleniyor) return; const bas = gunBas(), [s, d] = XA.saat.split(':').map(Number), vakit = bas + ((s * 60 + d - 300 + 1440) % 1440) * 6e4;
  if ((Date.now() >= vakit && (XA.z || 0) < vakit) || (XA.z || 0) < bas) xlYaz();
}
const xlGor = () => ({ var: !!XA.parola, klasor: XA.klasor || masaustu(), od: onedrive(), saat: XA.saat || '23:30', kapali: !!XA.kapali, z: XA.z || 0, hata: xlHata, ad: ADX });
function xlAyar(x) {
  const y = { ...XA }, k = String(x.klasor || '').trim(); if (!path.isAbsolute(k) || /^[\\/]{2}/.test(k)) red('Klasörü tam yaz, örnek: C:\\BuN Takip'); if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(x.saat || '')) red('Saati seç'); if (x.parola) { if (String(x.parola).length < 6) red('Parola en az 6 karakter olsun'); if (String(x.parola).length > 200) red('Parola çok uzun'); y.parola = String(x.parola); } if (!y.parola) red('Excel parolası yaz');
  try { fs.mkdirSync(k, { recursive: true }); const t = path.join(k, '~deneme'); fs.writeFileSync(t, ''); fs.unlinkSync(t); } catch { red('Bu klasöre yazılamıyor. Başka klasör yaz.'); } XA = { ...y, klasor: k, saat: x.saat, kapali: !!x.kapali }; xlKaydet();
}

// ---------- Ağ ----------
const TUR = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.woff2': 'font/woff2', '.png': 'image/png', '.ico': 'image/x-icon' };
const BAS = { 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'DENY', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store', 'Content-Security-Policy': "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; base-uri 'none'; form-action 'self'; frame-ancestors 'none'" };
const yanit = (s, kod, v, ek = {}) => { s.writeHead(kod, { ...BAS, 'Content-Type': 'application/json; charset=utf-8', ...ek }); s.end(JSON.stringify(v)); };
const dosya = (s, ad, ek) => { const p = path.join(EKRAN, ad); s.writeHead(200, { ...BAS, 'Content-Type': TUR[path.extname(ad)] || 'application/octet-stream', ...ek }); s.end(fs.readFileSync(p)); };
const ACIK = ['giris.js', 'font.css', 'tema.css', 'bant.png', 'font1.woff2', 'font2.woff2', 'logo.png', 'simge.ico'], cerez = j => ({ 'Set-Cookie': `bun=${j || ''}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${j ? 2592000 : 0}` });
const adresler = () => Object.entries(os.networkInterfaces()).filter(([ad]) => !/vethernet|virtual|vmware|vpn|loopback|docker|wsl/i.test(ad)).flatMap(([, l]) => l).filter(a => a.family === 'IPv4' && !a.internal && !a.address.startsWith('169.254.')).map(a => `http://${a.address}:${PORT}`);
const govde = (r, enc) => new Promise((ok, no) => { let n = 0; const p = []; r.on('data', d => { n += d.length; if (n > (enc || 1e6)) { r.destroy(); no(new Red('Çok büyük')); } else p.push(d); }); r.on('end', () => { try { ok(JSON.parse(Buffer.concat(p).toString('utf8') || '{}')); } catch { no(new Red('Geçersiz istek')); } }); r.on('error', no); });
const kulGor = u => ({ id: u.id, ad: u.ad, rol: u.rol, yetki: u.yetki, ilk: !!u.ilk, ...(u.rol === 'yonetici' ? { kk: !!u.kk } : {}) });
// Yönetici şifresini unutursa: bir kez gösterilen kurtarma kodu, sadece kasa PC'sinden kullanılır
const KKA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', kkSade = k => String(k || '').toUpperCase().replace(/[^A-Z0-9]/g, ''), kkYeni = () => { let k = ''; for (const b of cr.randomBytes(16)) k += KKA[b & 31]; return k.match(/.{4}/g).join('-'); };
async function bak(r, s) {
  const p = decodeURIComponent(r.url.split('?')[0]).slice(1), kuruldu = KUL.some(u => u.rol === 'yonetici');
  if (r.method === 'GET') {
    if (ACIK.includes(p)) return dosya(s, p, /woff2|png|ico/.test(p) ? { 'Cache-Control': 'max-age=86400' } : {});
    if (p === 'saglik') return process.env.BUN_DENEME ? yanit(s, 200, { n: KOL.reduce((t, x) => t + V[x].size, 0) }) : yanit(s, 200, { surum: SURUM.surum });
    const q = kim(r);
    if (!p) {
      if (!q || !kuruldu) { const h = fs.readFileSync(path.join(EKRAN, 'giris.html'), 'utf8').replace('/*DURUM*/', `window.DURUM=${JSON.stringify(kuruldu ? 'giris' : yerelMi(r) ? 'kur' : 'bekle')};window.PCDE=${yerelMi(r)}`); s.writeHead(200, { ...BAS, 'Content-Type': TUR['.html'] }); return s.end(h); }
      const ben = JSON.stringify({ id: q.u.id, ad: q.u.ad, rol: q.u.rol, kasa: q.kasa, yerel: q.yerel, donus: !!q.o.onceki, ...(q.yon ? { kk: !!q.u.kk, dy: !!DY.klasor && !DY.hata } : {}) }).replace(/</g, '\\u003c');
      s.writeHead(200, { ...BAS, 'Content-Type': TUR['.html'] }); return s.end(fs.readFileSync(path.join(EKRAN, 'index.html'), 'utf8').replace('/*BEN*/', () => `window.BEN=${ben}`));
    }
    if (!q) return yanit(s, 401, { hata: 'Giriş yap' });
    if (p === 'ben') return yanit(s, 200, { id: q.u.id, kasa: q.kasa });
    if (p === 'olay') { s.writeHead(200, { ...BAS, 'Content-Type': 'text/event-stream', Connection: 'keep-alive' }); const a = { q, res: s }; gonder(a, 'hepsi', tumu(q)); AKIS.add(a); r.on('close', () => AKIS.delete(a)); return; }
    if (p === 'yazicilar' && q.yon) return yanit(s, 200, { l: (await yaziciListe()).filter(y => !SANAL.test(y.ad)).map(y => ({ ad: y.ad })) });
    if (p === 'kullanicilar' && q.yon) return yanit(s, 200, { kul: KUL.map(kulGor), adres: adresler(), surum: SURUM.surum, link: LINK });
    if (p === 'excelayar' && q.yon) return yanit(s, 200, xlGor());
    if (p === 'disyedek' && q.yon) return yanit(s, 200, dyGor());
    if ((p === 'takip.xlsx' || p === 'maas.xlsx') && q.yon) { if (!XA.parola) return yanit(s, 422, { hata: 'Önce Excel parolası belirle.' }); const m = p === 'maas.xlsx', b = XL[m ? 'maas' : 'takip'](V, gunu(), XA.parola); s.writeHead(200, { ...BAS, 'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', 'Content-Length': b.length, 'Content-Disposition': `attachment; filename="BuN ${m ? 'Maas' : 'Takip'}_${gunu().slice(2).replace(/-/g, '')}.xlsx"` }); return s.end(b); }
    if (p === 'yedek' && q.yon) { s.writeHead(200, { ...BAS, 'Content-Type': 'application/json', 'Content-Disposition': `attachment; filename="BuN-Kasa-Yedek_${gunu().slice(2).replace(/-/g, '')}.json"` }); return s.end(yedekMetni()); }
    if (/^[a-z]+\.js$/.test(p) && fs.existsSync(path.join(EKRAN, p))) return dosya(s, p);
    return yanit(s, 404, { hata: 'Yok' });
  }
  if (r.method !== 'POST') return yanit(s, 405, {});
  if (r.headers.origin && new URL(r.headers.origin).host !== r.headers.host) return yanit(s, 403, { hata: 'Kaynak hatalı' }); if (!/^application\/json/.test(r.headers['content-type'] || '')) return yanit(s, 415, {});
  if (p === 'kur') {
    if (kuruldu || !yerelMi(r) || !/^(localhost|127\.0\.0\.1):/.test(r.headers.host)) return yanit(s, 403, { hata: 'Kurulum bu bilgisayardan bir kez yapılır' });
    const x = await govde(r, 6e7); if (KUL.some(u => u.rol === 'yonetici')) red('Kurulum yapıldı');
    if (x.yedek) { if (!x.yedek.veri || !Array.isArray(x.yedek.kul) || !x.yedek.kul.some(u => u.rol === 'yonetici' && u.oz)) red('Bu dosya BuN Kasa yedeği değil'); temiz(x.yedek.veri); yukle(x.yedek.veri); KUL = x.yedek.kul; OTR = {}; VS = x.yedek.vs || '0'; kulYaz(); kaydet(); degisim(); return yanit(s, 200, { giris: 1 }); }
    const ad = String(x.ad || '').trim(); if (!ad) red('Adını yaz'); if (String(x.sifre || '').length < 8) red('Şifre en az 8 karakter olsun');
    const u = { id: cr.randomBytes(5).toString('hex'), ad, rol: 'yonetici', yetki: 'her', ...sifrele(x.sifre) }; KUL = [u]; garsonAc(); kulYaz(); kaydet(); return yanit(s, 200, { ok: 1 }, cerez(otur(u)));
  }
  if (p === 'giris') {
    const x = await govde(r), a = (r.socket.remoteAddress || '') + '|' + kad(x.ad); if (kilit(a)) return yanit(s, 429, { hata: 'Çok fazla yanlış deneme. 5 dakika sonra tekrar dene.' });
    const u = KUL.find(k => kad(k.ad) === kad(x.ad));
    // İlk giriş: kullanıcı adı doğruysa şifre sorulmaz, kişi kendi şifresini belirler
    if (u?.ilk) { if (!x.yeni) return yanit(s, 200, { ilk: 1, ad: u.ad }); const y = String(x.yeni); if (y.length < 4) red('Şifre en az 4 karakter olsun'); if (y.length > 200) red('Şifre çok uzun'); if (kad(y) === kad(u.ad) || /^bun/i.test(y) && kad(y.slice(3)) === kad(u.ad.split(' ')[0])) red('Adınla aynı ya da eski hazır şifre olamaz'); Object.assign(u, sifrele(y)); delete u.ilk; kulYaz(); deneme.delete(a); return yanit(s, 200, { ok: 1 }, cerez(otur(u))); }
    if (x.kod !== undefined) {
      if (!yerelMi(r)) red('Kurtarma kodu sadece kasa bilgisayarında kullanılır');
      const k = kkSade(x.kod); if (!u || u.rol !== 'yonetici' || !u.kk || k.length !== 16 || !cr.timingSafeEqual(Buffer.from(ozut(k, u.kk.tuz), 'hex'), Buffer.from(u.kk.oz, 'hex'))) { yanlis(a); return yanit(s, 401, { hata: 'Kullanıcı adı ya da kurtarma kodu yanlış.' }); }
      const y = String(x.yeni || ''); if (y.length < 8) red('Yeni şifre en az 8 karakter olsun'); if (y.length > 200) red('Şifre çok uzun');
      Object.assign(u, sifrele(y)); delete u.kk; for (const h in OTR) if (OTR[h].kul === u.id) delete OTR[h]; akisKes(z => z.u.id === u.id); deneme.delete(a); console.log('Yönetici şifresi kurtarma koduyla yenilendi'); return yanit(s, 200, { ok: 1 }, cerez(otur(u)));
    }
    if (!u || !dogru(u, x.sifre || '')) { yanlis(a); return yanit(s, 401, { hata: 'Kullanıcı adı ya da şifre yanlış.' }); } deneme.delete(a);
    const e = kim(r); return yanit(s, 200, { ok: 1 }, cerez(otur(u, u.rol === 'yonetici' && e && !e.yon ? /bun=([a-f0-9]{48})/.exec(r.headers.cookie)[1] : '')));
  }
  const q = kim(r); if (!q) return yanit(s, 401, { hata: 'Giriş yap' });
  if (p === 'cikis') { const o = q.o.onceki; delete OTR[q.h]; kulYaz(); akisKes(x => x.h === q.h); return yanit(s, 200, { ok: 1 }, cerez(o && OTR[jh(o)] ? o : '')); }
  if (p === 'yaz') { const x = await govde(r); const l = izin(q, x.y, x.v ?? null, x.b); if (l.length) islem(l); return yanit(s, 200, { ok: 1 }); }
  if (p === 'fis') { if (!q.yerel) red('Fiş kasa bilgisayarından çıkar'); return yanit(s, 200, await fisYaz(await govde(r, 4e6)) ? { ok: 1 } : { yok: 1 }); }
  if (p === 'guncelle' && q.yon) {
    const x = await govde(r, 6e7); if (x.link !== undefined) { LINK = x.link ? linkTemiz(x.link) : ''; kulYaz(); return yanit(s, 200, { link: LINK }); }
    const ham = x.g || await linktenAl(); if (!x.g && ham?.surum === SURUM.surum) return yanit(s, 200, { guncel: 1, surum: SURUM.surum }); const g = guncBak(ham); if (x.onay && x.surum && x.surum !== g.surum) red('Linkteki sürüm az önce değişti, tekrar Güncelle de.'); if (!x.onay) return yanit(s, 200, { surum: g.surum, notlar: g.notlar || [] });
    await guncelle(g); console.log('Güncellendi:', g.surum); yanit(s, 200, { ok: 1 }); return setTimeout(() => process.exit(42), 400);
  }
  if (p === 'excelayar' && q.yon) { const x = await govde(r); if (x.yaz) { if (!XA.parola) red('Önce Excel parolası belirle.'); if (!xlYaz()) red(xlHata); } else { xlAyar(x); if (!XA.kapali) xlYaz(); } return yanit(s, 200, xlGor()); }
  if (p === 'kurtarma' && q.yon) { await govde(r); const k = kkYeni(); q.u.kk = sifrele(kkSade(k)); kulYaz(); return yanit(s, 200, { kod: k }); }
  if (p === 'disyedek' && q.yon) {
    const x = await govde(r); if (!x.yaz) { const k = String(x.klasor ?? '').trim(); if (k && !path.isAbsolute(k)) red('Klasörün tam yolunu yaz, örneğin D:\\BuN Yedek'); const ic = k && path.relative(path.resolve(KLASOR), path.resolve(k)); if (k && (ic === '' || (!ic.startsWith('..') && !path.isAbsolute(ic)))) red('Programın kendi klasörü olmaz, başka bir yer seç'); DY = k ? { klasor: path.resolve(k) } : {}; dyKaydet(); }
    if (DY.klasor && !disYaz()) red(DY.hata); return yanit(s, 200, dyGor());
  }
  if (p === 'kullanici' && q.yon) {
    const x = await govde(r); let u = x.id && KUL.find(k => k.id === x.id); if (x.id && !u) red('Kullanıcı bulunamadı');
    if (x.sil) { if (u.id === q.u.id) red('Kendini silemezsin'); KUL = KUL.filter(k => k !== u); } else {
      const ad = String(x.ad || '').trim(); if (!ad) red('Kullanıcı adını yaz'); if (KUL.some(k => k !== u && kad(k.ad) === kad(ad))) red('Bu kullanıcı adı var'); const rol = u?.rol || 'garson', en = rol === 'yonetici' ? 8 : 4;
      if ((rol === 'yonetici' ? !u || x.sifre : x.sifre) && String(x.sifre || '').length < en) red(`Şifre en az ${en} karakter olsun`); if (!u) KUL.push(u = { id: cr.randomBytes(5).toString('hex'), rol, yetki: 'pc', ...(x.sifre ? {} : { ilk: true }) }); u.ad = ad; if (rol !== 'yonetici' && ['siparis', 'pc', 'her'].includes(x.yetki)) u.yetki = x.yetki; if (x.sifre) { Object.assign(u, sifrele(x.sifre)); delete u.ilk; }
      if (x.sifirla && rol !== 'yonetici') { u.ilk = true; delete u.tuz; delete u.oz; x.sifre = 1; }
    }
    for (const h in OTR) if (OTR[h].kul === u.id && h !== q.h && (x.sil || x.sifre)) delete OTR[h]; kulYaz(); akisKes(a => a.u.id === u.id && a.h !== q.h); return yanit(s, 200, { ok: 1 });
  }
  yanit(s, 404, { hata: 'Yok' });
}
function pencere() {
  if (process.platform !== 'win32' || process.env.BUN_SESSIZ || process.env.BUN_ILK === '0') return; const P = process.env, y = [[P['ProgramFiles(x86)'], 'Microsoft\\Edge\\Application\\msedge.exe'], [P.ProgramFiles, 'Microsoft\\Edge\\Application\\msedge.exe'], [P.ProgramFiles, 'Google\\Chrome\\Application\\chrome.exe']].filter(x => x[0]).map(x => path.join(...x)).find(f => fs.existsSync(f));
  if (!y) return console.log(`Tarayıcıda aç: http://localhost:${PORT}`);
  // Ayrı profil: fişler pencere sormadan varsayılan yazıcıdan çıkar
  spawn(y, [`--app=http://localhost:${PORT}`, '--kiosk-printing', '--autoplay-policy=no-user-gesture-required', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--disable-sync', '--start-maximized', `--user-data-dir=${yol('pencere')}`], { detached: true, stdio: 'ignore' }).unref();
}
const srv = http.createServer((r, s) => bak(r, s).catch(e => { if (!(e instanceof Red)) console.error(new Date().toLocaleString('tr-TR'), e); if (!s.headersSent) yanit(s, e instanceof Red ? 422 : 500, { hata: e instanceof Red ? e.message : 'Beklenmeyen hata', yok: e.yok }); else s.end(); }));
srv.on('error', e => { if (e.code === 'EADDRINUSE') { pencere(); setTimeout(() => process.exit(), 500); } else { console.error(e); setTimeout(() => process.exit(1), 15000); } });
srv.listen(PORT, process.env.BUN_DENEME ? '127.0.0.1' : '0.0.0.0', () => {
  try { ac(); } catch (e) { console.error('KAYITLAR AÇILAMADI, hiçbir şey değiştirilmedi:', e.message, '\nKlasör:', KLASOR); return setTimeout(() => process.exit(1), 60000); }
  console.log(`BuN Kasa ${SURUM.surum} çalışıyor. Bu pencereyi kapatma.\n\nBu PC   : http://localhost:${PORT}\nTelefon : ${adresler().join('  ') || 'ağ bağlantısı yok'}\nKayıtlar: ${KLASOR}`); pencere();
  setInterval(() => { for (const a of AKIS) a.res.write(': \n\n'); }, 20000).unref(); setInterval(() => { if (gunu() !== son) kaydet(); }, 6e5).unref(); setTimeout(xlBak, 8000).unref(); setInterval(xlBak, 6e4).unref();
});
