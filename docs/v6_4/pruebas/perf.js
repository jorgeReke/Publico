// Mide la carga del KML de prueba (11.599 polígonos): tiempo, memoria JS y tareas largas del hilo principal.
const { open } = require('./harness');
const [file, kml] = process.argv.slice(2);
(async () => {
  const { browser, page, errs } = await open(file);
  await page.waitForFunction(() => !!window.GISB_TEST, null, { timeout: 30000 });
  await page.evaluate(() => { window.__lt = []; new PerformanceObserver(l => l.getEntries().forEach(e => __lt.push(e.duration))).observe({ type: 'longtask', buffered: false }); });
  const h0 = await page.evaluate(() => performance.memory.usedJSHeapSize);
  const t0 = Date.now();
  await page.setInputFiles('#fileInput', kml);
  await page.waitForFunction(() => GISB_TEST && document.querySelector('#loading').style.display === 'none' && /predios|pol[ií]gonos/i.test(document.querySelector('#summary')?.textContent || ''), null, { timeout: 300000 });
  const t1 = Date.now();
  await page.waitForTimeout(1500);
  const r = await page.evaluate(() => ({ heap: Math.round(performance.memory.usedJSHeapSize / 1e6), lt: __lt.length, ltMax: Math.round(Math.max(0, ...__lt)), ltSum: Math.round(__lt.reduce((a, b) => a + b, 0)) }));
  // interacción: pan/zoom con datos
  const p0 = Date.now(); for (let i = 0; i < 6; i++) { await page.evaluate(i => GISB_TEST.map.setZoom(8 + (i % 3)), i); await page.waitForTimeout(200); }
  console.log(JSON.stringify({ cargaMs: t1 - t0, heapIniMB: Math.round(h0 / 1e6), ...r, zoom6ms: Date.now() - p0, errores: errs }));
  await browser.close();
})();
