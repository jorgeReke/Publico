// Recorre cada módulo y pestaña, acciona cada botón/select visible y registra errores JS por control.
const { open } = require('./harness');
const [file, out] = process.argv.slice(2);
(async () => {
  const { browser, page, errs } = await open(file);
  page.on('dialog', d => d.dismiss());
  page.on('filechooser', () => {});
  await page.waitForFunction(() => !!window.GISB_TEST, null, { timeout: 30000 });
  await page.evaluate(() => { GISB_TEST.showMod('gis'); document.querySelector('#btnSample').click(); });
  await page.waitForTimeout(1500);
  const report = []; let nCtl = 0;
  const SKIP = /^Clima$|Nueva sesión|Cerrar sesión|imprimir|Imprimir|btnPrint|Pantalla completa/;
  const views = await page.evaluate(() => [...['dash','ops','gis','ia','clima','users'].map(m => ['mod', m]), ...[...document.querySelectorAll('.tabs button')].map(b => ['tab', b.dataset.tab])]);
  for (const [k, v] of views) {
    await page.evaluate(([k, v]) => { if (k === 'mod') GISB_TEST.showMod(v); else { GISB_TEST.showMod('gis'); [...document.querySelectorAll('.tabs button')].find(b => b.dataset.tab === v).click(); } }, [k, v]);
    await page.waitForTimeout(200);
    const ids = await page.evaluate(() => { let n = 0; return [...document.querySelectorAll('button, select, input[type=checkbox], input[type=radio], summary')].filter(e => e.offsetParent && !e.disabled).map(e => { e.dataset.crawl = e.dataset.crawl || ('c' + Math.random().toString(36).slice(2)); return [e.dataset.crawl, (e.textContent || e.id || e.name || '').trim().slice(0, 40), e.tagName, e.id]; }); });
    for (const [cid, label, tag, id] of ids) {
      if (SKIP.test(label + id)) continue;
      const before = errs.length;
      try {
        await page.evaluate(([cid, tag]) => { const e = document.querySelector(`[data-crawl="${cid}"]`); if (!e || !e.offsetParent) return; if (tag === 'SELECT') { if (e.options.length > 1) { e.selectedIndex = (e.selectedIndex + 1) % e.options.length; e.dispatchEvent(new Event('change', { bubbles: true })); } } else e.click(); }, [cid, tag]);
        await page.waitForTimeout(120);
        await page.keyboard.press('Escape').catch(() => {});
      } catch (e) { errs.push('crawl: ' + e.message.slice(0, 120)); }
      nCtl++;
      if (errs.length > before) report.push({ vista: k + ':' + v, control: label || id, errores: errs.slice(before) });
    }
  }
  console.log('controles accionados', nCtl, 'con error', report.length);
  console.log(JSON.stringify(report, null, 1).slice(0, 6000));
  require('fs').writeFileSync(out, JSON.stringify({ nCtl, report, errs }, null, 1));
  await browser.close();
})();
