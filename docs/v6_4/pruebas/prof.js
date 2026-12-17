const { open } = require('./harness');
const [file, kml] = process.argv.slice(2);
(async () => {
  const { browser, page, errs } = await open(file);
  await page.waitForFunction(() => !!window.GISB_TEST, null, { timeout: 30000 });
  await page.setInputFiles('#fileInput', kml);
  await page.waitForFunction(() => document.querySelector('#loading').style.display === 'none' && /predios|pol[ií]gonos/i.test(document.querySelector('#summary')?.textContent || ''), null, { timeout: 300000 });
  await page.waitForTimeout(1500);
  console.log('zoom', await page.evaluate(() => GISB_TEST.map.getZoom()), 'labels', await page.evaluate(() => (localStorage.getItem('tp4_labels'))));
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Profiler.enable'); await cdp.send('Profiler.start');
  for (const z of [8,9,10,8]) { const t = Date.now(); await page.evaluate(z => new Promise(r => { GISB_TEST.map.once("moveend", () => setTimeout(r, 0)); GISB_TEST.map.setZoom(z); }), z); await page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)))); console.log('zoom ms', Date.now() - t); }
  const { profile } = await cdp.send('Profiler.stop');
  const self = new Map(); const byId = new Map(profile.nodes.map(n => [n.id, n]));
  const dt = profile.timeDeltas; const cnt = new Map(); profile.samples.forEach((s, i) => cnt.set(s, (cnt.get(s) || 0) + (dt[i] || 0)));
  for (const [id, t] of cnt) { const n = byId.get(id); const k = n.callFrame.functionName + ' @' + n.callFrame.lineNumber; self.set(k, (self.get(k) || 0) + t); }
  console.log([...self].sort((a, b) => b[1] - a[1]).slice(0, 15).map(([k, t]) => Math.round(t / 1000) + 'ms ' + k).join('\n'));
  await browser.close();
})();
