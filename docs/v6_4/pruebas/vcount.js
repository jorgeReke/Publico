const { open } = require('./harness');
const [file, kml] = process.argv.slice(2);
(async () => {
  const { browser, page } = await open(file, { hook: 'window.__S = S; window.__gl = () => gLayer;' });
  await page.waitForFunction(() => !!window.GISB_TEST, null, { timeout: 30000 });
  await page.setInputFiles('#fileInput', kml);
  await page.waitForFunction(() => document.querySelector('#loading').style.display === 'none' && /predios|pol[ií]gonos/i.test(document.querySelector('#summary')?.textContent || ''), null, { timeout: 300000 });
  console.log(await page.evaluate(() => { let v = 0, mx = 0; for (const f of __S.feats) { const c = turf.coordAll(f).length; v += c; mx = Math.max(mx, c); }
    let v2 = 0; const t = performance.now(); for (const f of __S.feats) v2 += turf.coordAll(turf.simplify(f, { tolerance: 0.00001, highQuality: false })).length;
    return JSON.stringify({ n: __S.feats.length, vert: v, max: mx, simpl1m: v2, simplMs: Math.round(performance.now() - t) }); }));
  await browser.close();
})();
