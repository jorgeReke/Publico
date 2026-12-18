# v6.5 PLUS: depuración de módulos redundantes sobre v6.4.1 PLUS, sin quitar funciones.
# Uso: python3 -I patch65.py terravista_v6_4_1.html terravista_v6_5.html   (v65.js y v65.css junto a este archivo)
import sys, os, re, json
here = os.path.dirname(os.path.abspath(__file__))
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()

def once(old, new):
    global s
    assert s.count(old) == 1, ('no único', old[:80], s.count(old))
    s = s.replace(old, new)

def cut(start, end):
    """Quita el bloque [start, end) (end queda) y lo devuelve."""
    global s
    i = s.index(start); assert s.count(start) == 1, start[:60]
    j = s.index(end, i)
    blk = s[i:j]; s = s[:i] + s[j:]
    return blk

# ---------- versión ----------
once('VERSIÓN 6.4.1 PLUS  ·', 'VERSIÓN 6.5 PLUS  ·')
i = s.index('  VERSIÓN 6.4.1 PLUS:')
s = s[:i] + ('  VERSIÓN 6.5 PLUS: depuración de módulos redundantes sin quitar funciones. Comparar reúne todo lo temporal\n'
             '  (escenas Antes/Después, cambios, cosecha y series de Imágenes y de Dynamic World); «Buscar capas» se integra en\n'
             '  Capas activas; un solo asistente (las 5 preguntas pasan al Asistente); área de interés común; biomasa con una sola\n'
             '  fórmula (IBI) también en Dynamic World; descargas GeoJSON/KML validadas; búsquedas y auditoría en el Centro de\n'
             '  actividad; Ctrl+K busca en catálogos y por voz; panel ejecutivo forestal en Ejecutivo; Usuarios (demostración),\n'
             '  ayuda y rendimiento en Configurar; datos INFOR compactados (−170 KB).\n') + s[i:]
n_ver = s.count('v6.4.1 PLUS'); s = s.replace('v6.4.1 PLUS', 'v6.5 PLUS')
once('title="Versión 6.4 PLUS">', 'title="Versión 6.5 PLUS">')

# ---------- bloques que cambian de lugar (conservan sus id y eventos) ----------
# Imágenes: Comparar antes/después, cambios y serie temporal → Comparar
b_cmp = cut('      <div class="sbox">\n        <h3>Comparar antes / después</h3>', '\n      <h2>4. Análisis de biomasa</h2>')
b_chg = cut('      <div class="sbox">\n        <h3>Detección de cambios y áreas cosechadas</h3>', '      <div class="sbox">\n        <h3>Serie temporal</h3>')
b_ts = cut('      <div class="sbox">\n        <h3>Serie temporal</h3>', '\n      <h2>5. Descargas</h2>')
once('\n      <h2>4. Análisis de biomasa</h2>', '\n      <p class="small tvMoved">Comparar escenas Antes/Después (cortina, dos mapas, capa Δ), detectar cambios y cosecha, y la serie temporal están ahora en <a href="#" data-tvgo="cmp:cmpSat">Comparar ↗</a>.</p>\n      <h2>4. Análisis de biomasa</h2>')
once('El cambio entre dos fechas (Δ) y los índices de cada escena están en «Comparar antes / después».', 'El cambio entre dos fechas (Δ) y los índices de cada escena están en <a href="#" data-tvgo="cmp:cmpSat">Comparar › Escenas Antes / Después</a>.')
# Dynamic World: 5–7 y 10 → Comparar; 11 → Ejecutivo; 13 → Configurar
b_dw57 = cut('      <h2>5. Evolución temporal', '      <h2>8. Estado de biomasa')
b_dw10 = cut('      <h2>10. Series temporales', '      <h2>11. Panel ejecutivo forestal')
b_dw11 = cut('      <h2>11. Panel ejecutivo forestal', '      <h2>12. Exportaciones')
b_dw13 = cut('      <h2>13. Rendimiento y memoria', '      <p class="small muted dwFoot">')
once('      <h2>8. Estado de biomasa', '      <p class="small tvMoved">Las secciones 5 (evolución), 6 (cambios), 7 (cosecha) y 10 (series) están en <a href="#" data-tvgo="cmp:cmpDw">Comparar ↗</a>; el panel ejecutivo forestal (11) en el módulo <a href="#" data-gomod="dash">Ejecutivo</a>, y rendimiento y memoria (13) en <a href="#" data-tvgo="cfg">Configurar</a>.</p>\n      <h2>8. Estado de biomasa')
# Imágenes: Planet y otras fuentes (solo enlaces) → «Licencias y otros proveedores»
b_pl = cut('      <h2>8. Planet y otras fuentes (enlaces)</h2>', '      <h2>9. Mis mosaicos')
b_pl = b_pl.replace('      <h2>8. Planet y otras fuentes (enlaces)</h2>\n', '')
once('<summary>Más fuentes · radar, Maxar, Planet y mis mosaicos (secciones 6 a 9)</summary>', '<summary>Más fuentes · radar, Maxar y mis mosaicos (secciones 6, 7 y 9)</summary>')
once('<a href="https://www.planet.com/" target="_blank" rel="noopener noreferrer">Planet</a> (ver sección 8)', '<a href="https://www.planet.com/" target="_blank" rel="noopener noreferrer">Planet</a> (ver «Otras fuentes» abajo)')
i = s.index('      <h2>Licencias y otros proveedores</h2>')
j = s.index('    </section>', i)
s = s[:j] + '      <details class="xdet" id="otherSrc"><summary>Otras fuentes (enlaces): Planet, Copernicus Browser, Google Earth, SPOT, Pléiades</summary>\n' + b_pl + '      </details>\n' + s[j:]
# Imágenes: asistente «¿Qué quiere saber?» → módulo Asistente
b_wiz = cut('      <div class="wiz" id="wiz">', '      <details class="xdet" id="expert">')
once('\n      <details class="xdet" id="expert">', '\n      <p class="small tvMoved">Preguntas rápidas sobre su predio (¿cómo está hoy?, ¿hubo cosecha?, evolución, radar y biomasa): <a href="#" data-gomod="ia">Asistente ↗</a>. Aquí queda el análisis paso a paso.</p>\n      <details class="xdet" id="expert">')
once("const ex = $('#expert'); ex.open = !!store.get('img_expert', false);", "const ex = $('#expert'); ex.open = !!store.get('img_expert', true);")
once('      <div id="asOut" aria-live="polite"></div>\n    </section>', '      <div id="asOut" aria-live="polite"></div>\n    </section>\n    <section id="tvWizHost" aria-label="Preguntas rápidas sobre el predio">\n' + b_wiz + '    </section>')
once('<div class="mhead"><h2>Motor IA</h2></div>', '<div class="mhead"><h2>Asistente</h2></div>')
# Buscar capas → Capas activas (una sola lista de capas; la segunda queda oculta solo como motor de descarga)
b_cap = cut('      <h2>Consola de búsqueda</h2>', '    </section>\n    <!-- IMÁGENES SATELITALES')
b_cap = b_cap.replace('      <h2>Capas en el mapa <span class="muted small" id="slCount"></span></h2>\n      <div id="slList">', '      <div hidden class="tvLegacy"><span id="slCount"></span>\n      <div id="slList">', 1)
b_cap = b_cap.replace('aparecerán aquí, con interruptor, transparencia y descarga.</p></div>', 'aparecerán aquí, con interruptor, transparencia y descarga.</p></div></div>', 1)
assert 'tvLegacy' in b_cap and b_cap.count('</div></div>') >= 1
b_cap = b_cap.replace('<h2>Historial <button', '<h2>Búsquedas recientes <button', 1)
once('    <section class="panel" id="p-capas">\n', '    <section class="panel" id="p-capas">\n      <p class="small muted">La búsqueda de capas está ahora en <a href="#" data-tvgo="lyr:lyrAdd">Capas activas ↗</a>.</p>\n')
once('      <div id="lyrList"></div>\n    </section>', '      <div id="lyrList"></div>\n      <details class="xdet" id="lyrAdd"><summary>Agregar capas · buscar en catálogos públicos (texto o voz) o por URL</summary>\n' + b_cap + '      </details>\n    </section>')
# Comparar: todo lo temporal en un solo lugar
cmp_extra = ('      <h2>Escenas, cambios y series en el tiempo</h2>\n'
             '      <p class="small muted" style="margin-top:0">Todo lo que compara fechas está aquí. Elija la fuente: escenas de Imágenes satelitales (Sentinel-2 y Landsat, sin cuenta) o Dynamic World (requiere su conexión a Google Earth Engine).</p>\n'
             '      <details class="xdet" id="cmpSat"><summary>Escenas Antes / Después (Imágenes): cortina, dos mapas, capa Δ e índices de cada escena</summary>\n      <div class="small muted" id="cmpSatSt"></div>\n' + b_cmp + '      </details>\n'
             '      <details class="xdet" id="cmpChg"><summary>Cambios, cosecha y serie temporal · Sentinel-2 / Landsat</summary>\n' + b_chg + b_ts + '      </details>\n'
             '      <details class="xdet" id="cmpDw"><summary>Evolución, cambios, cosecha y series · Dynamic World</summary>\n      <div class="small muted" id="cmpDwSt"></div>\n' + b_dw57 + b_dw10 + '      </details>\n')
once('      <div id="mtOut" aria-live="polite"></div>\n    </section>', '      <div id="mtOut" aria-live="polite"></div>\n' + cmp_extra + '    </section>')
# Ejecutivo: panel ejecutivo forestal de Dynamic World
once('    <div class="mpanel" id="dBody"></div>\n  </div>', '    <div class="mpanel" id="dBody"></div>\n    <div class="mpanel"><details class="xdet" id="dDw"><summary>Panel ejecutivo forestal · Dynamic World</summary>\n' + b_dw11 + '      </details></div>\n  </div>')
# Configurar: rendimiento de Dynamic World (bloque fijo; cfgBody se redibuja)
b_dw13 = b_dw13.replace('<h2>13. Rendimiento y memoria', '<h2>Rendimiento y memoria · Dynamic World', 1)
once('      <div id="cfgBody"></div>\n    </section>', '      <div id="cfgBody"></div>\n      <div id="cfgDw">\n' + b_dw13 + '      </div>\n    </section>')

once("    <h2>Asistente</h2>\n    <textarea class=\"i\" id=\"aiQ\"", "    <h2>Motor IA · pregunta libre (opcional, usa el servicio externo)</h2>\n    <textarea class=\"i\" id=\"aiQ\"")
# ---------- biomasa: Dynamic World usa el mismo IBI que Imágenes ----------
once("const sc = c.probs.select('trees').multiply(0.4).add(u('NDVI', 0.2, 0.9).multiply(0.25)).add(u('EVI', 0.1, 0.7).multiply(0.2)).add(u('NDMI', -0.1, 0.5).multiply(0.15)).rename('score');",
     "const sc = u('EVI', 0, 0.9).multiply(0.4).add(u('NDVI', 0, 0.9).multiply(0.3)).add(u('GCI', 0, 8).multiply(0.2)).add(u('NDMI', -0.2, 0.6).multiply(0.1)).rename('score');   // v6.5: mismo IBI que Imágenes (ibiOf)")
once('Indicador relativo de 0 a 1 desde la probabilidad de árboles (Dynamic World), NDVI, EVI y NDMI. No son toneladas.',
     'Indicador integrado de biomasa (IBI, el mismo de Imágenes satelitales) sobre la superficie arbolada según Dynamic World. Relativo de 0 a 1, no son toneladas.')
once('Índice = 0,40 × probabilidad de árboles + 0,25 × NDVI + 0,20 × EVI + 0,15 × NDMI (cada índice escalado a 0–1).',
     'Índice = IBI = 0,40 EVI + 0,30 NDVI + 0,20 GCI + 0,10 NDMI (normalizados 0–1, la misma fórmula de Imágenes satelitales), calculado solo donde Dynamic World ve árboles (clase árboles o probabilidad ≥ 0,3).')
once('Índice relativo 0–1 = 0,40 × probabilidad de árboles + 0,25 × NDVI + 0,20 × EVI + 0,15 × NDMI (escalados).',
     'Índice relativo 0–1 = IBI = 0,40 EVI + 0,30 NDVI + 0,20 GCI + 0,10 NDMI (normalizados, la misma fórmula de Imágenes satelitales), solo en superficie arbolada según Dynamic World.')

# ---------- INFOR 2025: tabla de textos (mismos datos, −60 %) ----------
m = re.search(r'<script type="application/json" id="industriaData">(.*?)</script>', s, re.S)
orig = json.loads(m.group(1)); strs = {}
sid = lambda x: strs.setdefault(x, len(strs))
rows = [[r[0], r[1], r[2], [sid(t) for t in r[3]], sid(r[4])] for r in orig]
enc = json.dumps({'s': list(strs), 'r': rows}, ensure_ascii=False, separators=(',', ':')).replace('</', '<\\/')
dec = json.loads(enc.replace('<\\/', '</')); assert [[r[0], r[1], r[2], [dec['s'][i] for i in r[3]], dec['s'][r[4]]] for r in dec['r']] == orig
s = s[:m.start(1)] + enc + s[m.end(1):]
once("try { IND.data = JSON.parse(document.getElementById('industriaData').textContent); } catch (e) { IND.data = []; }",
     "try { const z = JSON.parse(document.getElementById('industriaData').textContent); IND.data = Array.isArray(z) ? z : z.r.map(r => [r[0], r[1], r[2], r[3].map(i => z.s[i]), z.s[r[4]]]); } catch (e) { IND.data = []; }   // v6.5: textos en tabla común")

# ---------- CSS y JS nuevos ----------
css = open(os.path.join(here, 'v65.css'), encoding='utf-8').read()
once('</style>', css + '\n</style>') if s.count('</style>') == 1 else None
if 'tvWizHost{' not in s:
    k = s.rindex('</style>', 0, s.index('<body')); s = s[:k] + css + '\n' + s[k:]
js = open(os.path.join(here, 'v65.js'), encoding='utf-8').read()
once("\n// Gancho solo para pruebas automatizadas (se activa abriendo la página con #test)", js + "\n// Gancho solo para pruebas automatizadas (se activa abriendo la página con #test)")
s = s.replace("Object.assign(window.GISB_TEST, { S, QS, DRAW, SAT, TV, ACT, AREAS,", "Object.assign(window.GISB_TEST, { IND, renderDash, setAOI, tvAoiChip, cmpStatus, downloadText, addHistory, audit, cmdSearch, satSearch, ibiOf, dwScoreImgs, dwSetAoi, S, QS, DRAW, SAT, TV, ACT, AREAS,", 1)
open(out, 'w', encoding='utf-8').write(s)
print('ok', n_ver, 'reemplazos de versión ·', len(s.encode()), 'bytes')
