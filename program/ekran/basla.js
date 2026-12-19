// Bütün bölümler yüklendikten sonra başlar
window.claude?.hot?.snapshot(() => ({ S }));
if (window.claude?.hot?.ready) window.claude.hot.ready(basla); else basla(window.claude?.hot?.data);
masaustu().catch(() => {});
