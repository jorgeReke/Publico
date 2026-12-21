# v6.7 PLUS sobre v6.6 PLUS: módulo «Clima en vivo» (10 ciudades de Chile; Open-Meteo, Meteoblue mLM y Comparar).
# No modifica funciones existentes: agrega la sección 25 (v67.js) y su CSS (v67.css), recuerda el módulo
# abierto al iniciar (TV_MOD0) y actualiza textos de versión.
# Uso: python3 -I patch67.py terravista_v6_6.html terravista_v6_7.html   (v67.js y v67.css junto a este archivo)
import sys, os
here = os.path.dirname(os.path.abspath(__file__))
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()

def once(old, new):
    global s
    assert s.count(old) == 1, ('no único', old[:80], s.count(old))
    s = s.replace(old, new)

once('VERSIÓN 6.6 PLUS  ·', 'VERSIÓN 6.7.1 PLUS  ·')
i = s.index('  VERSIÓN 6.6 PLUS:')
s = s[:i] + ('  VERSIÓN 6.7.1 PLUS: pronóstico del clima de un predio: botón «Pronóstico del clima aquí» en su ficha; con el módulo\n'
             '  Clima abierto, pinchar un predio carga su pronóstico (Open-Meteo, centroide del predio).\n'
             '  VERSIÓN 6.7 PLUS: módulo «Clima en vivo» en el riel: 10 ciudades de Chile (Santiago por defecto), selector de modelo\n'
             '  Open-Meteo / Meteoblue IA (Learning MultiModel) / Comparar, condición actual con cielo según clima y hora, fichas,\n'
             '  próximas 24 horas, 7 días, salida y puesta del sol. Datos que renueva la tarea programada del repositorio\n'
             '  (clima/actualizar_clima.mjs: Open-Meteo cada 3 h, Meteoblue una vez al día); si una API falla quedan los últimos datos buenos.\n') + s[i:]
once('<title>TerraVista v6.6 PLUS</title>', '<title>TerraVista v6.7.1 PLUS</title>')
once('<span class="ver" title="Versión 6.6 PLUS">v6.6 PLUS</span>', '<span class="ver" title="Versión 6.7.1 PLUS">v6.7.1 PLUS</span>')
n_ver = s.count('TerraVista v6.6 PLUS'); s = s.replace('TerraVista v6.6 PLUS', 'TerraVista v6.7.1 PLUS')

# módulo guardado al iniciar (el arranque vuelve a «dash» si no conoce el módulo; Clima se agrega después)
once("{ const m0 = location.hash === '#test' ? 'gis' : store.get('mod', 'dash');",
     "const TV_MOD0 = location.hash === '#test' ? 'gis' : store.get('mod', 'dash');\n{ const m0 = location.hash === '#test' ? 'gis' : store.get('mod', 'dash');")

css = open(os.path.join(here, 'v67.css'), encoding='utf-8').read()
k = s.rindex('</style>', 0, s.index('<body')); s = s[:k] + css + '\n' + s[k:]
js = open(os.path.join(here, 'v67.js'), encoding='utf-8').read()
once("\n// Gancho solo para pruebas automatizadas (se activa abriendo la página con #test)", js + "\n// Gancho solo para pruebas automatizadas (se activa abriendo la página con #test)")
once("Object.assign(window.GISB_TEST, { FOR, CHM, HEX,", "Object.assign(window.GISB_TEST, { CLI, cliNormOM, cliValido, cliActual, cliIdxAhora, cliCargar, cliRender, cliElegir, cliPunto, cliPredio, cliTexto, cliTipo, cliCielo, FOR, CHM, HEX,")
open(out, 'w', encoding='utf-8').write(s)
print('ok', n_ver, 'textos de versión ·', len(s.encode()), 'bytes')
