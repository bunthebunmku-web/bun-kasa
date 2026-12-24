// BuN Takip ve maaş Excel'leri. Sunucuda çalışır: şablonun veri sayfalarını kayıtlarla doldurur, parolayla kilitler.
'use strict';
const zlib = require('zlib'), cr = require('crypto'), C = globalThis.Calc;
const GUN = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'], TIP = { masa: 'Masa', gelal: 'Gel-al', trendyol: 'Trendyol Go', telefon: 'Telefon', kurye: 'Telefon', zayi: 'Gün sonu zayi' }, DUR = { personel: 'Personel', zayi: 'Zayi', iptal: 'İptal' };
const MAAS = /personel|maaş|maas|avans|sgk|bordro/i, dolu = o => Object.entries(o || {}).filter(([, v]) => v), PTTZ = t => t === 'PT' ? 'Part time' : 'Tam zamanlı';

// ---------- Zip ----------
const TAB = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; }), crc = b => { let c = ~0; for (let i = 0; i < b.length; i++) c = TAB[(c ^ b[i]) & 255] ^ (c >>> 8); return ~c >>> 0; };
function zipOku(b) {
  let e = b.length - 22; while (b.readUInt32LE(e) !== 0x06054b50) e--; const r = new Map(); let p = b.readUInt32LE(e + 16);
  for (let i = b.readUInt16LE(e + 10); i--;) { const y = b.readUInt16LE(p + 10), n = b.readUInt32LE(p + 20), a = b.readUInt16LE(p + 28), o = b.readUInt32LE(p + 42), d = o + 30 + b.readUInt16LE(o + 26) + b.readUInt16LE(o + 28), ham = b.subarray(d, d + n); r.set(b.toString('utf8', p + 46, p + 46 + a), y ? zlib.inflateRawSync(ham) : ham); p += 46 + a + b.readUInt16LE(p + 30) + b.readUInt16LE(p + 32); }
  return r;
}
function zipYaz(m) {
  const g = [], d = []; let o = 0;
  for (const [ad, v] of m) { const n = Buffer.from(ad), z = zlib.deflateRawSync(v), h = Buffer.alloc(30); h.writeUInt32LE(0x04034b50); h.writeUInt16LE(20, 4); h.writeUInt16LE(0x800, 6); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x5a21, 12); h.writeUInt32LE(crc(v), 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(v.length, 22); h.writeUInt16LE(n.length, 26); const c = Buffer.alloc(46); c.writeUInt32LE(0x02014b50); c.writeUInt16LE(20, 4); h.copy(c, 6, 4, 30); c.writeUInt32LE(o, 42); g.push(h, n, z); d.push(c, n); o += 30 + n.length + z.length; }
  const dz = Buffer.concat(d), s = Buffer.alloc(22); s.writeUInt32LE(0x06054b50); s.writeUInt16LE(m.size, 8); s.writeUInt16LE(m.size, 10); s.writeUInt32LE(dz.length, 12); s.writeUInt32LE(o, 16); return Buffer.concat([...g, dz, s]);
}
const kac = t => String(t).replace(/[\x00-\x08\x0b\x0c\x0e-\x1f\ufffe\uffff]/g, '').slice(0, 32000).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const harf = n => { let s = ''; for (; n; n = (n - 1 - (n - 1) % 26) / 26) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s; };
function doldur(sab, veri, metin = {}) {
  const z = zipOku(Buffer.from(sab.x, 'base64'));
  for (const [ad, s] of Object.entries(sab.s)) {
    const l = veri[ad] || [], r0 = s.satir, son = r0 + Math.max(1, l.length) - 1; let x = z.get(s.yol).toString('utf8'); const orn = new RegExp(`<row r="${r0}"[^>]*>.*?</row>`, 's').exec(x)[0], st = s.tur.map((_, i) => new RegExp(`<c r="${harf(i + 2)}${r0}"[^>]*? s="(\\d+)"`).exec(orn)[1]);
    const huc = (v, i, r) => { const a = `<c r="${harf(i + 2)}${r}" s="${st[i]}"`; if (s.frm[i]) return `${a}><f>${kac(s.frm[i].slice(1).replace(/§/g, r))}</f></c>`; if (v === '' || v == null || (typeof v === 'number' && !isFinite(v))) return a + '/>'; if ('d ay'.split(' ').includes(s.tur[i])) return /^\d{4}-\d\d-\d\d/.test(v) ? `${a}><v>${C.num(v) + 25569}</v></c>` : a + '/>'; return typeof v === 'number' ? `${a}><v>${+v.toFixed(6)}</v></c>` : `${a} t="inlineStr"><is><t xml:space="preserve">${kac(v)}</t></is></c>`; };
    const bos = !l.length, sat = (bos ? [s.tur.map(() => '')] : l).map((v, k) => `<row r="${r0 + k}">${s.tur.map((_, i) => bos ? `<c r="${harf(i + 2)}${r0}" s="${st[i]}"/>` : huc(v[i], i, r0 + k)).join('')}</row>`).join('');
    x = x.replace(orn, () => sat).replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:${harf(s.tur.length + 1)}${son}"/>`); z.set(s.yol, Buffer.from(x)); const ref = `B${r0 - 1}:${harf(s.tur.length + 1)}${son}`; z.set(s.tyol, Buffer.from(z.get(s.tyol).toString('utf8').replace(/ ref="[^"]*"/g, ` ref="${ref}"`)));
  }
  for (const [a, b] of Object.entries(metin)) for (const [ad, v] of z) if (/\.xml$/.test(ad) && v.includes(a)) z.set(ad, Buffer.from(v.toString('utf8').replaceAll(a, kac(b))));
  return zipYaz(z);
}

// ---------- Parola ----------
// Excel'in kendi parola koruması (agile, AES-256, SHA-512)
function kilitle(x, parola) {
  const SP = 100000, sha = (...b) => cr.createHash('sha512').update(Buffer.concat(b)).digest(), u32 = n => { const b = Buffer.alloc(4); b.writeUInt32LE(n); return b; }, boy = (b, n) => b.length >= n ? b.subarray(0, n) : Buffer.concat([b, Buffer.alloc(n - b.length, 0x36)]), dolgu = b => b.length % 16 ? Buffer.concat([b, Buffer.alloc(16 - b.length % 16)]) : b, aes = (k, iv, v) => { const c = cr.createCipheriv('aes-256-cbc', k, boy(iv, 16)); c.setAutoPadding(false); return Buffer.concat([c.update(dolgu(v)), c.final()]); };
  const tuz = cr.randomBytes(16), kt = cr.randomBytes(16), anahtar = cr.randomBytes(32), B = h => Buffer.from(h, 'hex'); let h = sha(tuz, Buffer.from(parola, 'utf16le')); for (let i = 0; i < SP; i++) h = sha(u32(i), h); const pk = b => boy(sha(h, B(b)), 32), giz = cr.randomBytes(16);
  const p = [(() => { const b = Buffer.alloc(8); b.writeBigUInt64LE(BigInt(x.length)); return b; })()]; for (let i = 0, n = 0; i < x.length; i += 4096, n++) p.push(aes(anahtar, sha(kt, u32(n)), x.subarray(i, i + 4096))); const paket = Buffer.concat(p);
  const ht = cr.randomBytes(64), hm = cr.createHmac('sha512', ht).update(paket).digest(), b64 = b => b.toString('base64'), ort = (t) => `saltSize="16" blockSize="16" keyBits="256" hashSize="64" cipherAlgorithm="AES" cipherChaining="ChainingModeCBC" hashAlgorithm="SHA512" saltValue="${b64(t)}"`;
  const xml = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\r\n<encryption xmlns="http://schemas.microsoft.com/office/2006/encryption" xmlns:p="http://schemas.microsoft.com/office/2006/keyEncryptor/password"><keyData ${ort(kt)}/><dataIntegrity encryptedHmacKey="${b64(aes(anahtar, sha(kt, B('5fb2ad010cb9e1f6')), ht))}" encryptedHmacValue="${b64(aes(anahtar, sha(kt, B('a0677f02b22c8433')), hm))}"/><keyEncryptors><keyEncryptor uri="http://schemas.microsoft.com/office/2006/keyEncryptor/password"><p:encryptedKey spinCount="${SP}" ${ort(tuz)} encryptedVerifierHashInput="${b64(aes(pk('fea7d2763b4b9e79'), tuz, giz))}" encryptedVerifierHashValue="${b64(aes(pk('d7aa0f6d3061344e'), tuz, sha(giz)))}" encryptedKeyValue="${b64(aes(pk('146e0be7abacd0d6'), tuz, anahtar))}"/></keyEncryptor></keyEncryptors></encryption>`;
  const CFB = require('./xlsx.js').CFB, c = CFB.utils.cfb_new(), s8 = t => { const b = Buffer.from(t, 'utf16le'); return dort(Buffer.concat([u32(b.length), b])); }, dort = b => b.length % 4 ? Buffer.concat([b, Buffer.alloc(4 - b.length % 4)]) : b, V1 = Buffer.concat([u32(1), u32(1), u32(1)]), ek = (a, b) => CFB.utils.cfb_add(c, a, b);
  ek('/\x06DataSpaces/Version', Buffer.concat([s8('Microsoft.Container.DataSpaces'), V1])); const giris = Buffer.concat([u32(1), u32(0), s8('EncryptedPackage'), s8('StrongEncryptionDataSpace')]); ek('/\x06DataSpaces/DataSpaceMap', Buffer.concat([u32(8), u32(1), u32(giris.length + 4), giris]));
  ek('/\x06DataSpaces/DataSpaceInfo/StrongEncryptionDataSpace', Buffer.concat([u32(8), u32(1), s8('StrongEncryptionTransform')])); const ta = s8('{FF9A3F03-56EF-4613-BDD5-5A41C1D07246}'); ek('/\x06DataSpaces/TransformInfo/StrongEncryptionTransform/\x06Primary', Buffer.concat([u32(ta.length + 8), u32(1), ta, s8('Microsoft.Container.EncryptionTransform'), V1, u32(0), u32(0), u32(0), u32(4)]));
  ek('/EncryptionInfo', Buffer.concat([Buffer.from([4, 0, 4, 0]), u32(64), Buffer.from(xml)])); ek('/EncryptedPackage', paket); try { CFB.utils.cfb_del(c, '/\x01Sh33tJ5'); } catch { } return Buffer.from(CFB.write(c, { type: 'buffer' }));
}

// ---------- Veri ----------
const L = (V, k) => [...V[k]].map(([id, v]) => ({ ...v, id })), tr = (a, b) => a.localeCompare(b, 'tr'), es = (a, b) => a < b ? 1 : a > b ? -1 : 0, gunAd = t => GUN[C.dow(t)];
const motor = (V, bugun) => { const ayar = { aylikSaat: 225, mesaiKatsayi: 1.5, ilkAy: C.monthStart(bugun), kayitBas: bugun, tanimlar: [], ...(V.ayar.get('genel') || {}) }; return { ayar, m: C.motor({ kisiler: L(V, 'kisiler').sort((a, b) => (a.sira || 0) - (b.sira || 0)), ucretler: L(V, 'ucretler'), vardiyalar: L(V, 'vardiyalar'), gunler: L(V, 'gunler'), odemeler: L(V, 'odemeler'), ayar }, bugun) }; };
function takipVeri(V, bugun) {
  // Satır satır sayfalara son 12 ay yazılır; Günlük ve Aylar sayfası bütün geçmişi tutar
  const ilk = C.addMonth(C.monthStart(bugun), -11), yakin = t => t >= ilk;
  const IS = V.ayar.get('isletme') || {}, urunler = L(V, 'urunler').sort((a, b) => (a.sira || 0) - (b.sira || 0)), satisay = L(V, 'satisay'), faturalar = L(V, 'fatura'), kasa = L(V, 'kasa'), stokhar = L(V, 'stokhar'), st = C.stokMotor({ stoklar: L(V, 'stok').sort((a, b) => tr(a.ad, b.ad)), stokhar, faturalar, urunler, satisay }), r = {};
  const ur = new Map(), say = {}; for (const u of urunler) { const n = say[u.ad] = (say[u.ad] || 0) + 1; ur.set(u.id, { ...u, ad: n > 1 ? `${u.ad} (${n})` : u.ad }); } const ua = id => ur.get(id)?.ad || 'Silinen ürün', gunler = new Map(); for (const a of satisay) for (const [t, g] of dolu(a.g)) gunler.set(t, g);
  // Kasa: personel ödemesi hiçbir sayfaya girmez
  const para = kasa.filter(k => k.yon !== 'transfer' && !MAAS.test(k.kat || '')), gel = {}, gid = {}, girildi = new Set(); for (const k of para) { const m = k.yon === 'gelir' ? gel : gid; m[k.tarih] = (m[k.tarih] || 0) + (+k.tutar || 0); if (k.yon === 'gelir' && !k.cari) girildi.add(k.tarih); }
  r['Günlük'] = [...new Set([...gunler.keys(), ...para.map(k => k.tarih)])].filter(t => t <= bugun).sort(es).map(t => {
    const g = gunler.get(t) || {}, o = Object.fromEntries(g.o || []), tp = Object.fromEntries(g.tp || []), bil = ['Nakit', 'Kart', 'Havale/EFT', 'Trendyol Go', 'Veresiye'], gelir = (gel[t] || 0) + (girildi.has(t) ? 0 : (g.c || 0) - (o.Veresiye || 0)), gider = gid[t] || 0;
    return [t, gunAd(t), g.c || 0, g.n || 0, g.n ? g.c / g.n : 0, ...bil.map(k => o[k] || 0), C.sum(Object.entries(o), ([k, v]) => bil.includes(k) ? 0 : v), tp.masa || 0, tp.gelal || 0, tp.trendyol || 0, (tp.telefon || 0) + (tp.kurye || 0), g.ind || 0, g.ik || 0, g.ip || 0, g.pv || 0, g.zv || 0, gelir, gider, gelir - gider];
  });
  r['Ürünler'] = [...ur.values()].map(u => [u.ad, u.kat || '', +u.fiyat || 0, 0, 0, 0, 0, 0, 0, 0, st.urunM(u) || '', 0]); if ([...gunler.values()].some(g => [...(g.u || []), ...(g.s || [])].some(([i]) => !ur.has(i)))) r['Ürünler'].push(['Silinen ürün', '', '', 0, 0, 0, 0, 0, 0, 0, '', 0]);
  r['Ürün Günlük'] = [...gunler].filter(([t]) => yakin(t)).sort((a, b) => es(a[0], b[0])).flatMap(([t, g]) => { const d = k => Object.fromEntries(g[k] || []), u = d('u'), uc = d('uc'), s = d('s'), p = d('pu'), i = d('iu'), z = d('zu'), m = new Map(); for (const id of new Set([...Object.keys(u), ...Object.keys(s)])) { const a = ua(id), x = m.get(a) || [t, a, ur.get(id)?.kat || '', gunAd(t), 0, 0, 0, 0, 0, 0]; [(u[id] || 0) - (p[id] || 0) - (i[id] || 0) - (z[id] || 0), uc[id] || 0, s[id] || 0, p[id] || 0, i[id] || 0, z[id] || 0].forEach((n, j) => x[4 + j] += n); m.set(a, x); } return [...m.values()].sort((a, b) => b[5] - a[5] || b[6] - a[6]); });
  const ad = r['Adisyonlar'] = [], dis = r['Satış Dışı'] = [], iceri = x => `${x.n} ${x.ad || ua(x.i)}${x.sec?.length ? ` (${x.sec.map(ua).join(', ')})` : ''}${x.ik ? ' [ikram]' : ''}`;
  for (const [t, gs] of [...V.gunsatis].filter(([t]) => yakin(t)).sort((a, b) => es(a[0], b[0]))) for (const [, b] of dolu(gs.f).sort((a, c) => (c[1].ac || 0) - (a[1].ac || 0))) {
    const h = C.adisyon(b), d = new Date(b.ac || b.kp || 0), saat = d.getHours(), dur = DUR[b.d] || 'Satış', kim = [b.masa, b.sno && '#' + b.sno, b.ad].filter(Boolean).join(', ') || b.kisi || '';
    ad.push([t, (saat * 60 + d.getMinutes()) / 1440, saat, gunAd(t), TIP[b.tip] || b.tip || '', kim, dur, h.adet, h.ara, h.ind, h.ikram, dur === 'Satış' ? h.top : 0, [...new Set(h.od.map(o => o.s))].join(' + '), b.kapatan || '', h.sat.map(iceri).join(', ')]);
    for (const x of h.sat) { const tur = b.d === 'personel' ? 'Personel yemeği' : b.d === 'zayi' ? 'Zayi' : b.d === 'iptal' ? 'İptal' : x.ik ? 'İkram' : ''; if (tur) dis.push([t, tur, b.d === 'personel' ? b.kisi || 'Belirtilmedi' : b.d === 'iptal' ? b.neden || kim : b.d === 'zayi' ? b.neden || '' : kim, x.ad || ua(x.i), x.n, x.n * x.f]); }
    for (const [, x] of dolu(b.ip)) dis.push([t, 'İptal', x.neden || x.nd || kim, x.ad || ua(x.i), x.n, x.n * x.f]);
  }
  for (const x of stokhar.filter(x => yakin(x.tarih))) dis.push([x.tarih, 'Malzeme zayi', x.not || '', st.liste.find(s => s.id === x.stok)?.ad || 'Silinen malzeme', +x.miktar || 0, (+x.miktar || 0) * st.birim(x.stok)]); dis.sort((a, b) => es(a[0], b[0]));
  const cs = L(V, 'cari').sort((a, b) => tr(a.ad, b.ad)), ca = id => cs.find(c => c.id === id)?.ad || '', mu = C.muhasebe({ cariler: cs, faturalar, kasa, odemeler: L(V, 'odemeler'), hesap: IS.hesap, kdv: +IS.kdv || 0 }, bugun);
  r['Gelir Gider'] = [...para].filter(k => yakin(k.tarih)).sort((a, b) => es(a.tarih, b.tarih)).map(k => [k.tarih, gunAd(k.tarih), k.yon === 'gelir' ? 'Gelir' : 'Gider', k.kat || '', +k.tutar || 0, k.sekil || (k.yon === 'gelir' && !k.cari ? k.kat : '') || '', [k.cari && ca(k.cari), k.not].filter(Boolean).join(', ')]); r['Kalemler'] = [...new Set(para.filter(k => k.yon === 'gider').map(k => k.kat || ''))].sort(tr).map(k => [k, 0, 0]);
  r['Stok'] = st.liste.map(s => { const say = s.sayim?.z > 0 && (s.sayim.miktar || s.alis || s.min); return [s.ad, s.birim || '', s.kalan, +s.min || 0, !say && !s.kul ? 'Sayılmadı' : s.kalan <= 0 ? 'Bitti' : s.az ? 'Azaldı' : 'Yeterli', s.birimM, s.deger, s.kul, s.alis, s.fire, s.sayim?.tarih || '']; });
  const { m, ayar } = motor(V, bugun), va = r['Vardiya'] = L(V, 'vardiyalar').filter(v => v.tarih <= bugun && yakin(v.tarih)).map(v => [v.tarih, gunAd(v.tarih), v.ad, 'Part time', v.kod || '', v.giris || '', v.cikis || '', +v.plan || 0, m.ptSaat(v), 0, v.durum || '']); for (let t = ayar.kayitBas > ilk ? ayar.kayitBas : ilk; t <= bugun; t = C.add(t, 1)) for (const k of m.tz) if (m.calisiyor(k, t)) { const g = m.tzGun(k, t); va.push([t, gunAd(t), k.ad, 'Tam zamanlı', g.kod, g.giris || '', g.cikis || '', g.plan, g.cal, g.mesai, g.durum === 'Day Off' ? 'Hafta izni' : g.durum]); } va.sort((a, b) => es(a[0], b[0]) || tr(a[2], b[2]));
  r['Cari'] = mu.cari.map(c => [c.ad, c.tur === 'tedarikci' ? 'Tedarikçi' : 'Müşteri', c.tel || '', Math.max(0, c.bakiye), Math.max(0, -c.bakiye), c.acik.length + c.alacak.length, [...c.acik, ...c.alacak].map(f => f.vade).filter(Boolean).sort()[0] || '']); const kal = new Map(mu.cari.flatMap(c => [...c.acik, ...c.alacak]).map(f => [f.id, f.kalan]));
  r['Faturalar'] = faturalar.sort((a, b) => es(a.tarih, b.tarih)).map(f => { const k = kal.get(f.id) || 0; return [f.tarih, f.vade || '', ca(f.cari), f.yon === 'alis' ? 'Alış' : 'Satış', f.no || '', +f.tutar || 0, +f.kdvT || 0, k, !k ? 'Ödendi' : f.vade && f.vade < bugun ? 'Vadesi geçti' : 'Açık']; });
  r['Müşteriler'] = L(V, 'musteri').sort((a, b) => (b.top || 0) - (a.top || 0)).map(x => [x.ad || '', x.tel || '', x.n || 0, x.top || 0, x.n ? x.top / x.n : 0, (z => z ? tarih(z) : '')(Math.max(0, ...dolu(x.s).map(([, o]) => +o.z || 0)) || x.z)]); return r;
}
const tarih = z => { const d = new Date(z - 5 * 36e5); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
function maasVeri(V, bugun) {
  const { m, ayar } = motor(V, bugun), r = { 'Aylık Gider': [], 'Borç Durumu': [] }, od = L(V, 'odemeler').sort((a, b) => es(a.tarih, b.tarih)); for (let a = C.monthStart(bugun), i = 0; i < 120 && a >= ayar.ilkAy; a = C.addMonth(a, -1), i++) for (const x of m.aylik(a).kisi) if (x.plan || x.hak || x.odenen || x.ptSaat) r['Aylık Gider'].push([a, x.ad, PTTZ(x.tur), x.ptSaat, x.mesai, x.plan, x.hak, x.odenen]);
  for (const k of m.tz) { const b = m.tzBorc(k); r['Borç Durumu'].push([k.ad, PTTZ('TZ'), b.hak + b.mesaiHak, b.borc, b.gecmis]); } for (const k of m.pt) { const b = m.ptBorc(k.ad); r['Borç Durumu'].push([k.ad, PTTZ('PT'), b.hak, b.borc, 0]); }
  r['Ödemeler'] = od.map(o => [o.tarih, o.ad, PTTZ(o.tur), o.tip || 'Saatlik', o.ay || '', o.bas || '', o.bit || '', +o.tutar || 0, o.sekil || '', o.not || '']); r['Part Time Vardiya'] = L(V, 'vardiyalar').filter(v => v.tarih <= bugun).sort((a, b) => es(a.tarih, b.tarih)).map(v => [v.tarih, gunAd(v.tarih), v.ad, v.giris || '', v.cikis || '', v.durum || '', m.ptSaat(v), m.ptTutar(v), v.not || '']);
  r['Ücretler'] = L(V, 'ucretler').sort((a, b) => tr(a.ad, b.ad) || es(a.tarih, b.tarih)).map(u => [u.ad, PTTZ(u.tur), u.tarih, +u.ucret || 0, +u.sgk || 0, u.sgkBas || '', u.not || '']); return r;
}
const S = () => require('./sablon.js');
module.exports = { kilitle, takipVeri, maasVeri, takip: (V, bugun, parola) => kilitle(doldur(S().takip, takipVeri(V, bugun), { '@@GUNCEL@@': 'Güncelleme: ' + new Date().toLocaleString('tr-TR', { dateStyle: 'short', timeStyle: 'short' }) }), parola), maas: (V, bugun, parola) => kilitle(doldur(S().maas, maasVeri(V, bugun)), parola), doldur };
