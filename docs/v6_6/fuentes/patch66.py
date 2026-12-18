# v6.6 PLUS sobre v6.5 PLUS: capas forestales (pérdida de bosque Hansen/UMD y altura de dosel Meta/WRI),
# mapa de calor por hexágonos y enlace para compartir la vista. No modifica funciones existentes:
# agrega la sección 24 (v66.js) y su CSS (v66.css), y actualiza textos de versión.
# Uso: python3 -I patch66.py terravista_v6_5.html terravista_v6_6.html   (v66.js y v66.css junto a este archivo)
import sys, os
here = os.path.dirname(os.path.abspath(__file__))
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()

def once(old, new):
    global s
    assert s.count(old) == 1, ('no único', old[:80], s.count(old))
    s = s.replace(old, new)

# ---------- versión ----------
once('VERSIÓN 6.5 PLUS  ·', 'VERSIÓN 6.6 PLUS  ·')
i = s.index('  VERSIÓN 6.5 PLUS:')
s = s[:i] + ('  VERSIÓN 6.6 PLUS: capas forestales en Capas activas (pérdida de bosque Hansen/UMD 2001–2025 con filtro de años y\n'
             '  hectáreas por año en el área de interés, sin cuenta; altura de dosel Meta/WRI de 1 m vía Earth Engine), mapa de calor\n'
             '  por hexágonos (predios, plantas INFOR, capas buscadas o dibujos) y enlace para compartir la vista (sin datos del usuario).\n') + s[i:]
once('<title>TerraVista v6.5 PLUS</title>', '<title>TerraVista v6.6 PLUS</title>')
once('<span class="ver" title="Versión 6.5 PLUS">v6.5 PLUS</span>', '<span class="ver" title="Versión 6.6 PLUS">v6.6 PLUS</span>')
n_ver = s.count('TerraVista v6.5 PLUS'); s = s.replace('TerraVista v6.5 PLUS', 'TerraVista v6.6 PLUS')

# ---------- CSS y JS nuevos ----------
css = open(os.path.join(here, 'v66.css'), encoding='utf-8').read()
k = s.rindex('</style>', 0, s.index('<body')); s = s[:k] + css + '\n' + s[k:]
js = open(os.path.join(here, 'v66.js'), encoding='utf-8').read()
once("\n// Gancho solo para pruebas automatizadas (se activa abriendo la página con #test)", js + "\n// Gancho solo para pruebas automatizadas (se activa abriendo la página con #test)")
once("Object.assign(window.GISB_TEST, { IND, renderDash,", "Object.assign(window.GISB_TEST, { FOR, CHM, HEX, forShow, forSetYears, forStats, forYearOfG, forTileName, forRowArea, chmShow, chmStats, hexPoints, hexBin, hexRun, hexFill, shareState, shareApply, shareURL, IND, renderDash,")
open(out, 'w', encoding='utf-8').write(s)
print('ok', n_ver, 'textos de versión ·', len(s.encode()), 'bytes')
