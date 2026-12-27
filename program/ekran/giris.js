const $ = i => document.getElementById(i), K = DURUM === 'kur', hata = t => $('h').textContent = t;
const yolla = async (y, v) => { try { const r = await fetch(y, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }), j = await r.json(); if (!r.ok) { hata(j.hata || 'Olmadı, tekrar dene.'); return 0; } return j; } catch { hata('Kasa bilgisayarına ulaşılamadı.'); return 0; } };
$('b').textContent = K ? 'Yönetici hesabını aç' : DURUM === 'bekle' ? 'Kurulum bekleniyor' : 'Giriş yap'; $('a').textContent = K ? 'Maaş, ödeme ve raporları sadece bu hesap görür. Şifreyi kimseyle paylaşma.' : DURUM === 'bekle' ? 'Önce kasa bilgisayarında yönetici hesabı açılmalı, sonra bu sayfayı yenile.' : ''; $('d').textContent = K ? 'Hesabı aç' : 'Giriş yap'; $('al').hidden = DURUM === 'bekle'; $('ik').hidden = $('yd').hidden = !K; if (K) $('sf').autocomplete = 'new-password';
let ILK = false;
$('f').onsubmit = async e => {
  e.preventDefault(); hata(''); const ad = $('ad').value.trim(), sifre = $('sf').value;
  if (ILK) { if (sifre.length < 4) return hata('Şifre en az 4 karakter olsun.'); if (sifre !== $('s2').value) return hata('Şifreler aynı değil.'); if (await yolla('giris', { ad, yeni: sifre })) location.replace('/'); return; }
  if (!ad || (!sifre && K)) return hata(K ? 'Kullanıcı adını ve şifreyi yaz.' : 'Kullanıcı adını yaz.'); if (K && sifre !== $('s2').value) return hata('Şifreler aynı değil.');
  const j = await yolla(K ? 'kur' : 'giris', { ad, sifre }); if (!j) return;
  // İlk giriş: kişi kendi şifresini belirler
  if (j.ilk) { ILK = true; $('ad').value = j.ad; $('ad').readOnly = true; $('b').textContent = 'Şifreni belirle'; $('a').textContent = `Merhaba ${j.ad}. İlk girişin, kendine bir şifre belirle. Bundan sonra bu şifreyle gireceksin, kimseyle paylaşma.`; $('ik').hidden = false; $('sf').value = ''; $('s2').value = ''; $('sf').autocomplete = 'new-password'; $('d').textContent = 'Şifreyi kaydet ve gir'; $('sf').focus(); return; }
  location.replace('/');
};
$('dy').onchange = async e => { try { const d = e.target.files[0], y = JSON.parse(/\.gz$/i.test(d.name) ? await new Response(d.stream().pipeThrough(new DecompressionStream('gzip'))).text() : await d.text()); if (await yolla('kur', { yedek: y })) location.replace('/'); } catch { hata('Dosya okunamadı.'); } };
