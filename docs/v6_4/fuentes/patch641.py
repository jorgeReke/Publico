# v6.4.1 PLUS: sobre la salida de patch64.py. Uso: python3 patch641.py v6_4.html out.html
import sys
src, out = sys.argv[1], sys.argv[2]
s = open(src, encoding='utf-8').read()
n = s.count('v6.4 PLUS'); s = s.replace('v6.4 PLUS', 'v6.4.1 PLUS')
s = s.replace('VERSIÓN 6.4 PLUS  ·', 'VERSIÓN 6.4.1 PLUS  ·', 1)
i = s.index('  VERSIÓN 6.4 PLUS:')
s = s[:i] + ('  VERSIÓN 6.4.1 PLUS: corrige el error «Cannot read properties of undefined (reading \'appendChild\')» de los mapas\n'
             '  sincronizados con una fecha Esri Wayback: la capa se creaba con panel indefinido y el mapa derecho quedaba en blanco.\n') + s[i:]
assert "{ ...(pane ? { pane } : {}), maxZoom: 22," in s, 'falta el arreglo de Wayback'
open(out, 'w', encoding='utf-8').write(s)
print('ok', n, 'reemplazos de versión')
