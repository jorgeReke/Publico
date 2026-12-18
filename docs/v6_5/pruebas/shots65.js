const { open } = require('./harness');
const [file, out] = process.argv.slice(2);
(async () => {
  require('fs').mkdirSync(out, { recursive: true });
  const { browser, page } = await open(file, { vw: 1440, vh: 900 });
  await page.waitForFunction(() => !!window.GISB_TEST, null, { timeout: 30000 });
  await page.evaluate(() => document.querySelector('#btnSample').click()); await page.waitForTimeout(1500);
  const tab = t => page.evaluate(t => { GISB_TEST.showMod('gis', true); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === t).click(); }, t);
  await page.evaluate(() => { const S = GISB_TEST.S; S.sel.add(3); GISB_TEST.setAOI({ src: 'Predio P-004 · Parcela La Quebrada', geom: S.feats[3].geometry }); });
  await tab('capas'); await page.waitForTimeout(400); await page.screenshot({ path: out + '/01_capas_activas.png' });
  await tab('cmp'); await page.evaluate(() => { document.querySelector('#cmpSat').open = true; document.querySelector('#side').scrollTop = 0; document.querySelector('#p-cmp h2:nth-of-type(4)')?.scrollIntoView(); }); await page.waitForTimeout(400); await page.screenshot({ path: out + '/02_comparar.png' });
  await page.evaluate(() => GISB_TEST.showMod('ia', true)); await page.waitForTimeout(400); await page.screenshot({ path: out + '/03_asistente.png' });
  await tab('sat'); await page.waitForTimeout(400); await page.screenshot({ path: out + '/04_imagenes.png' });
  await tab('cfg'); await page.waitForTimeout(400); await page.evaluate(() => document.querySelector('#cfgDw').scrollIntoView()); await page.screenshot({ path: out + '/05_configurar.png' });
  await page.evaluate(() => { GISB_TEST.showMod('dash', true); document.querySelector('#dDw').open = true; document.querySelector('#dDw').scrollIntoView(); }); await page.waitForTimeout(400); await page.screenshot({ path: out + '/06_ejecutivo.png' });
  await browser.close();
})();
