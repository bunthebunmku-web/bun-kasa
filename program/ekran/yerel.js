// Ekran ile kasa sunucusu arasındaki köprü
(() => {
  const D = {}, L = [], hata = c => Object.assign(new Error(c), { code: c }); let geldi = false;
  const cek = async (y, v) => { let r; try { r = await fetch(y, v && { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(v) }); } catch { throw hata('unavailable'); } if (r.status === 401) { location.reload(); throw hata('unavailable'); } if (r.status >= 500) throw hata('unavailable'); return r; };
  const yaz = async (y, v, b) => { const r = await cek('yaz', { y, v, b }); if (r.ok) return setTimeout(() => haber(new Set([y.split('/')[0]]))); const j = await r.json(); if (!j.yok) setTimeout(() => tost(j.hata || 'Kaydedilemedi'), 50); throw hata('invalid_argument'); };
  const anlik = k => ({ docs: Object.entries(D[k] || {}).map(([id, v]) => ({ id, exists: true, data: () => v })), metadata: { fromCache: false } });
  const haber = ks => { for (const [k, f] of L) if (!ks || ks.has(k)) f(anlik(k)); };
  const koy = l => { const ks = new Set(); for (const [y, v] of l) { const [k, id] = y.split('/'); if (v) (D[k] ??= {})[id] = v; else if (D[k]) delete D[k][id]; ks.add(k); } return ks; };
  const ac = () => { const e = new EventSource('olay'); e.addEventListener('hepsi', m => { for (const k in D) delete D[k]; koy(JSON.parse(m.data)); geldi = true; haber(); bosalt(); }); e.addEventListener('d', m => haber(koy(JSON.parse(m.data)))); e.onerror = () => { e.close(); setTimeout(() => cek('ben').then(async r => { const q = await r.json(); if (q.id !== BEN.id || q.kasa !== BEN.kasa) return location.reload(); ac(); }, () => setTimeout(ac, 2000)), 800); }; };
  const kol = k => ({ where: () => kol(k), onSnapshot: f => { L.push([k, f]); if (geldi) setTimeout(() => f(anlik(k))); } });
  const db = { collection: kol, doc: y => ({ get: async () => { const [k, id] = y.split('/'); return { exists: !!D[k]?.[id] }; }, set: v => yaz(y, v), update: v => yaz(y, v, 1), delete: () => yaz(y, null) }) };
  window.claude = { use: async n => n === 'db' ? db : n === 'downloads' ? { save: async ({ filename, data }) => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([data])); a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 9e3); } } : null };
  window.YEREL = { ac, cek }; window.LOGO = 'logo.png';
})();
