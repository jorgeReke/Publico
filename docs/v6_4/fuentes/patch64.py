# Construye TerraVista v6.4 PLUS a partir de v6.3.1 PLUS (index.html del repositorio).
# Uso: python3 patch64.py base_v6_3_1.html salida_v6_4.html
import sys, os
src, dst = sys.argv[1:3]
D = os.path.dirname(os.path.abspath(__file__))
rd = lambda n: open(os.path.join(D, n), encoding='utf-8').read()
h = open(src, encoding='utf-8').read()
def rep(old, new, count=1):
    global h
    n = h.count(old)
    assert n >= 1, 'no encontrado: ' + old[:80]
    if count == 1: assert n == 1, f'{n} coincidencias: ' + old[:80]
    h = h.replace(old, new) if count == 0 else h.replace(old, new, count)

# 1) cabecera y versión
rep('TERRAVISTA  ·  Inteligencia Territorial  ·  VERSIÓN 6.3.1 PLUS', 'TERRAVISTA  ·  Inteligencia Territorial  ·  VERSIÓN 6.4 PLUS')
rep('  VERSIÓN 6.3.1 PLUS: logo', '''  VERSIÓN 6.4 PLUS: auditoría integral y modernización incremental. Seis áreas de trabajo (Explorar, Analizar, Comparar,
  Gestionar, Exportar, Configurar) sobre las pestañas existentes; panel lateral redimensionable; búsqueda universal con
  herramientas, índices, capas y lugares; Capas activas (visibilidad, opacidad, orden, zoom, atributos con filtro, leyenda,
  fuente); comparador deslizante y mapas sincronizados (incluye Esri Wayback por fecha); análisis multitemporal; asistente
  GIS en lenguaje natural conectado a operaciones reales; proyectos con versiones en IndexedDB y autoguardado; exportaciones
  validadas (GeoJSON/KML/CSV con UTM) e informe de análisis; centro de actividad (procesos, red, errores, cancelación);
  dibujo optimizado de coberturas grandes (zoom ~30 % más rápido y −11 % de memoria medidos con 11.599 polígonos); CSV protegido contra fórmulas; ARIA en pestañas.
  VERSIÓN 6.3.1 PLUS: logo''')
rep('v6.3.1 PLUS', 'v6.4 PLUS', 0)
rep("Versión 6.3.1 PLUS", "Versión 6.4 PLUS", 0) if 'Versión 6.3.1 PLUS' in h else None

# 2) CSS (al final del segundo bloque <style>)
i = h.index('<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"')
j = h.rindex('</style>', 0, i)
h = h[:j] + rd('v64.css') + h[j:]

# 3) HTML: barra de áreas, paneles nuevos y asistente GIS
rep('    <nav class="tabs" role="tablist">', rd('v64_area.html') + '    <nav class="tabs" role="tablist">')
rep('  </div><!-- /m-gis -->', rd('v64_panels.html') + '  </div><!-- /m-gis -->')
rep('    <div class="mpanel" id="iaBody"></div>', rd('v64_ia.html') + '    <div class="mpanel" id="iaBody"></div>')

# 4) Seguridad: CSV protegido contra inyección de fórmulas (=, +, -, @ al inicio de un texto)
rep("const debounce = (fn, ms) =>", "const csvFormula = s => /^[=+\\-@\\t\\r]/.test(s) && !/^[-+]?\\d+([.,]\\d+)?([eE][-+]?\\d+)?$/.test(s) ? \"'\" + s : s;   // v6.4: evita que Excel ejecute fórmulas\nconst debounce = (fn, ms) =>")
rep(": String(v); return /[;\"\\n\\r]/.test(s)", ": csvFormula(String(v)); return /[;\"\\n\\r]/.test(s)", 0)
rep(": String(v); return /[;\"\\n]/.test(s)", ": csvFormula(String(v)); return /[;\"\\n]/.test(s)")

# 4b) Precisión: el CSV de abastecimiento redondeaba lat/lon a 4 decimales (≈ 11 m)
rep("A.map(r => [r.planta, r.lat, r.lon, r.dem,", "A.map(r => [r.planta, isFinite(r.lat) ? (+r.lat).toFixed(6).replace('.', ',') : r.lat, isFinite(r.lon) ? (+r.lon).toFixed(6).replace('.', ',') : r.lon, r.dem,")

# 5) Rendimiento: dibujo con geometría optimizada (los datos originales no cambian)
rep("gLayer = L.geoJSON({ type: 'FeatureCollection', features: S.feats }, {", "gLayer = L.geoJSON({ type: 'FeatureCollection', features: tvDispFeats() }, {   // v6.4: copia de dibujo")

# 6) Código nuevo (sección 22) antes del gancho de pruebas, y ampliación del gancho
js = ''.join(rd(n) for n in ['v64_a.js', 'v64_b.js', 'v64_c.js', 'v64_d.js', 'v64_e.js', 'v64_f.js'])
rep('// Gancho solo para pruebas automatizadas', js + '\n// Gancho solo para pruebas automatizadas')
k = h.index("if (location.hash === '#test') window.GISB_TEST = {")
e = h.index('\n', k)
h = h[:e + 1] + "if (location.hash === '#test') Object.assign(window.GISB_TEST, { S, QS, DRAW, SAT, TV, ACT, AREAS, setArea, lyrEntries, lyrRender, tvValidateFC, tvExportFC, asParse, asInterpret, mtRun, prjSnapshot, prjApply, prjSave, prjCheck, prjRender, tvDispFeats, tvReport, wbList, tvSwOn, tvSwOff, syOn, syOff, actRun, actOpen, idbAll, setSideW, addDrawItem, fillCmpSelects, expRender, cfgRender, csvFormula, exportIdx, drawFC }); if (location.hash === '#test') Object.defineProperty(window.GISB_TEST, 'gLayer', { get: () => gLayer });   // v6.4\n" + h[e + 1:]
open(dst, 'w', encoding='utf-8').write(h)
print('ok', len(h), 'bytes; v6.4:', h.count('v6.4 PLUS'), '; v6.3.1 restantes:', h.count('v6.3.1 PLUS'), '; Prop:', h.count('Prop. Jorge Requena R.'))

# 7) Corrección: escenas de EJEMPLO de dos fechas compartían id → «¿Hubo cosecha?» y el multitemporal sin red descartaban la fecha inicial
h = open(dst, encoding='utf-8').read()
old = "demo: true, id: 'EJEMPLO-' + k, prov: 'ejemplo'"
assert h.count(old) == 1
h = h.replace(old, "demo: true, id: 'EJEMPLO-' + k + '-' + String(date).slice(0, 10), prov: 'ejemplo'")
open(dst, 'w', encoding='utf-8').write(h)
print('fix ids EJEMPLO ok')
