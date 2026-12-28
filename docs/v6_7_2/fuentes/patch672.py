# v6.7.2 PLUS sobre v6.7.1 PLUS: arreglo de «Ver en mapa» en capas de OpenStreetMap (Overpass).
# Uso: python3 -I patch672.py terravista_v6_7_1.html salida.html
import sys
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()

def once(old, new):
    global s
    assert s.count(old) == 1, ('no único', old[:80], s.count(old))
    s = s.replace(old, new)

once('VERSIÓN 6.7.1 PLUS  ·', 'VERSIÓN 6.7.2 PLUS  ·')
once('  VERSIÓN 6.7.1 PLUS:', '  VERSIÓN 6.7.2 PLUS: las capas de OpenStreetMap se consultan solo en la zona visible, con un segundo servidor de\n'
     '  respaldo y mensajes que distinguen servidor saturado, sin internet y respuesta incompleta.\n  VERSIÓN 6.7.1 PLUS:')
once('<title>TerraVista v6.7.1 PLUS</title>', '<title>TerraVista v6.7.2 PLUS</title>')
once('<span class="ver" title="Versión 6.7.1 PLUS">v6.7.1 PLUS</span>', '<span class="ver" title="Versión 6.7.2 PLUS">v6.7.2 PLUS</span>')
once("TV.ver = '6.7.1 PLUS'", "TV.ver = '6.7.2 PLUS'")
s = s.replace('TerraVista v6.7.1 PLUS', 'TerraVista v6.7.2 PLUS')

# 1) la consulta se arma al pulsar, no al buscar
once("""    note: area > 4 ? 'Área grande: se limitará a 2.000 elementos.' : '',
    query: `[out:json][timeout:40];(${tags.map(x => `${x}(${bbox[1]},${bbox[0]},${bbox[3]},${bbox[2]});`).join('')});out geom 2000;`,
  }];
}""", """    note: area > OSM_ALL ? 'Área grande: se consultará solo la zona visible del mapa, hasta 2.000 elementos.' : '',
    osmTags: tags,
  }];
}
/* Overpass (servidores públicos y gratuitos de OpenStreetMap): aceptan o rechazan cada consulta según su carga y el tiempo y memoria
   que declara, así que se pide solo la zona visible y con límites bajos. Si el primero falla se prueba el segundo. */
const OSM_SRV = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter'];
const OSM_ALL = 1;        // grados²: hasta aquí (p. ej., una comuna) se consulta el área completa; si es mayor, solo su parte visible
const OSM_MAX = 8;        // grados²: máximo por consulta (la región del Biobío cabe entera)
const OSM_WAIT = 45000;   // ms de espera por servidor
const boxArea = b => Math.max(0, b[2] - b[0]) * Math.max(0, b[3] - b[1]);
/** Área a consultar: la buscada o, si es grande, su parte visible en el mapa */
function osmBox(r) {
  if (boxArea(r.ext) <= OSM_ALL) return r.ext;
  const b = map.getBounds();
  const v = [Math.max(r.ext[0], b.getWest()), Math.max(r.ext[1], b.getSouth()), Math.min(r.ext[2], b.getEast()), Math.min(r.ext[3], b.getNorth())];
  if (v[0] >= v[2] || v[1] >= v[3]) { if (boxArea(r.ext) <= OSM_MAX) return r.ext; throw new Error('la vista del mapa está fuera del área buscada; mueva el mapa y reintente'); }
  if (boxArea(v) > OSM_MAX) throw new Error('la zona visible es demasiado grande para OpenStreetMap; acerque el mapa y vuelva a pulsar');
  return v;
}
/** ¿Los datos descargados ya cubren la vista actual? Con el mapa muy alejado se conservan los que hay. */
function osmCovers(r) {
  if (!r.fc || !r.box) return false;
  let b; try { b = osmBox(r); } catch (e) { return true; }
  const ex = 0.1 * (b[2] - b[0]), ey = 0.1 * (b[3] - b[1]);   // holgura de 10 %: abrir o cerrar un panel no repite la consulta
  return b[0] >= r.box[0] - ex && b[1] >= r.box[1] - ey && b[2] <= r.box[2] + ex && b[3] <= r.box[3] + ey;
}
async function osmLoad(r) {
  const b = osmBox(r), bb = `(${[b[1], b[0], b[3], b[2]].map(x => +x.toFixed(5)).join(',')})`;
  const q = `[out:json][timeout:30][maxsize:134217728];(${r.osmTags.map(x => x + bb + ';').join('')});out geom 2000;`;
  if (navigator.onLine === false) throw new Error('no hay conexión a internet');
  let last = '';
  for (const srv of OSM_SRV) {
    const ctl = new AbortController(), t = setTimeout(() => ctl.abort(), OSM_WAIT);
    try {
      const resp = await fetch(srv + '?data=' + encodeURIComponent(q), { signal: ctl.signal });
      if (!resp.ok) { last = 'HTTP ' + resp.status; continue; }
      const j = await resp.json();
      if (/error/i.test(j.remark || '')) { last = 'respuesta incompleta'; continue; }   // Overpass responde 200 aunque se le acabe el tiempo
      r.box = b; return (r.fc = overpassToGeoJSON(j));
    } catch (e) { last = e.name === 'AbortError' ? 'sin respuesta en ' + OSM_WAIT / 1000 + ' s' : 'conexión rechazada'; }
    finally { clearTimeout(t); }
  }
  throw new Error(`los servidores gratuitos de OpenStreetMap están saturados o no responden (${last}). Espere un minuto y reintente, o acerque más el mapa`);
}""")

# 2) carga y caché por zona
once("""  if (r.fc) return r.fc;
  if (r.kind === 'demo') return r.fc;""", """  if (r.kind === 'osm') return osmCovers(r) ? r.fc : osmLoad(r);
  if (r.fc) return r.fc;
  if (r.kind === 'demo') return r.fc;""")
once("""  if (r.kind === 'osm') { const j = await fetchJSON('https://overpass-api.de/api/interpreter?data=' + encodeURIComponent(r.query), 60000); return (r.fc = overpassToGeoJSON(j)); }
""", '')

# 3) al volver a pulsar con el mapa movido se reemplaza la capa; doble clic no duplica la consulta
once("""  const ex = QS.layers.find(l => l.rid === id); if (ex) { zoomLayer(ex); return; }
""", """  const ex = QS.layers.find(l => l.rid === id); if (ex && (r.kind !== 'osm' || osmCovers(r))) { zoomLayer(ex); return; }
  if (r.busy) return toast('La consulta a OpenStreetMap sigue en curso…', 'info', 3000);
""")
once("""      const fc = await loadResultData(r);
      if (!fc.features""", """      let fc; if (r.kind === 'osm') r.busy = true;
      try { fc = await loadResultData(r); } finally { r.busy = false; }
      if (ex) { map.removeLayer(ex.layer); QS.layers = QS.layers.filter(l => l !== ex); renderLayers(); renderResults(); }
      if (!fc.features""")
once("""    if (!auto || !['agol-ms', 'agol-is', 'wms'].includes(r.kind)) zoomLayer(L0);
""", """    if (r.kind === 'osm' && r.box !== r.ext) { /* se consultó la zona visible: no mover el mapa */ }
    else if (!auto || !['agol-ms', 'agol-is', 'wms'].includes(r.kind)) zoomLayer(L0);
""")
once("Acerque el mapa y repita la búsqueda para más detalle.", "Acerque el mapa y ${r.kind === 'osm' ? 'vuelva a pulsar «Ver en mapa»' : 'repita la búsqueda'} para más detalle.")
once("toast('Se muestran los primeros 2.000 elementos. Acerque el mapa y ${r.kind === 'osm' ? 'vuelva a pulsar «Ver en mapa»' : 'repita la búsqueda'} para más detalle.', 'warn', 6000)",
     "toast(`Se muestran los primeros 2.000 elementos. Acerque el mapa y ${r.kind === 'osm' ? 'vuelva a pulsar el botón de la capa' : 'repita la búsqueda'} para más detalle.`, 'warn', 6000)")
open(out, 'w', encoding='utf-8').write(s)
