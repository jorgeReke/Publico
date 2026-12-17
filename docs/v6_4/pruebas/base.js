const { open } = require('./harness');
const [file, out] = process.argv.slice(2);
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  const { browser, page, errs, cons } = await open(file);
  await page.waitForFunction(() => !!window.GISB_TEST, null, { timeout: 30000 });
  console.log('carga ms', Date.now() - t0);
  const perf = await page.evaluate(() => ({ heap: performance.memory && Math.round(performance.memory.usedJSHeapSize / 1e6), dom: document.getElementsByTagName('*').length, dcl: Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventEnd) }));
  console.log('perf', JSON.stringify(perf));
  await page.screenshot({ path: out + '/00_gis.png' });
  for (const m of ['dash', 'ops', 'gis', 'ia', 'users']) { await page.evaluate(k => GISB_TEST.showMod(k), m); await page.waitForTimeout(300); await page.screenshot({ path: out + '/mod_' + m + '.png' }); }
  await page.evaluate(() => GISB_TEST.showMod('gis'));
  await page.evaluate(() => document.querySelector('#btnSample').click()); await page.waitForTimeout(1500);
  for (const t of await page.evaluate(() => [...document.querySelectorAll('.tabs button')].map(b => b.dataset.tab))) {
    await page.evaluate(k => [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === k).click(), t); await page.waitForTimeout(250);
    await page.screenshot({ path: out + '/tab_' + t + '.png' });
  }
  console.log('errores', JSON.stringify(errs), '\nconsola', JSON.stringify(cons.slice(0, 20)));
  await browser.close();
})();
