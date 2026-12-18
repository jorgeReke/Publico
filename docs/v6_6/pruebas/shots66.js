// Capturas de v6.6 con teselas y GeoTIFF reales de Hansen (storage.googleapis.com); mapa base simulado.
// Uso: node shots66.js <archivo.html> <carpeta>
const { open } = require('./harness');
const path = require('path');
const [file, out] = process.argv.slice(2);
(async () => {
  const route = async (r, u) => { if (/storage\.googleapis\.com\/earthenginepartners-hansen\//.test(u)) { await r.continue(); return 1; } return 0; };
  const { browser, page } = await open(file, { route, vw: 1440, vh: 900 });
  await page.waitForFunction(() => !!window.GISB_TEST && !!GISB_TEST.FOR, null, { timeout: 30000 });
  await page.evaluate(async () => { const T = GISB_TEST; T.setBase && 0; document.querySelector('#selBase').value = 'none'; document.querySelector('#selBase').dispatchEvent(new Event('change'));
    T.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'lyr').click();
    document.querySelector('#tvFor').open = true; T.forShow(true); T.map.setView([-37.40, -72.59], 12, { animate: false });
    T.setAOI({ src: 'Sector Santa Juana (ejemplo)', geom: { type: 'Polygon', coordinates: [[[-72.68, -37.46], [-72.52, -37.46], [-72.50, -37.36], [-72.62, -37.33], [-72.68, -37.46]]] } });
    await T.forStats(); document.querySelector('#tvFor').scrollIntoView(); });
  await page.waitForTimeout(4000);
  await page.screenshot({ path: path.join(out, '01_perdida_bosque.png') });
  await page.evaluate(() => { const T = GISB_TEST; T.forShow(false); document.querySelector('#tvFor').open = false; document.querySelector('#btnSample').click(); });
  await page.waitForTimeout(1500);
  await page.evaluate(() => { const T = GISB_TEST; T.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === 'lyr').click(); const d = document.querySelector('#tvHex'); d.open = true; d.dispatchEvent(new Event('toggle'));
    document.querySelector('#hexSrc').value = 'infor'; document.querySelector('#hexSrc').dispatchEvent(new Event('change')); document.querySelector('#hexKm').value = '10'; T.hexRun(); T.map.setView([-37.2, -72.6], 8, { animate: false }); d.scrollIntoView(); });
  await page.waitForTimeout(1500);
  await page.screenshot({ path: path.join(out, '02_mapa_calor_infor.png') });
  await page.evaluate(() => document.querySelector('#shareBtn').click()); await page.waitForTimeout(500);
  await page.evaluate(() => document.querySelector('#lyrList').scrollIntoView());
  await page.screenshot({ path: path.join(out, '03_compartir_y_capas_activas.png') });
  await browser.close();
})();
