p = '/home/user/work64/v64_c.js'
s = open(p).read()
old = """  if (kind === 'draw') { const it = [...DRAW.items].reverse().find(x => x.type === 'Polygon'); if (!it) throw new Error('No hay polígonos dibujados: dibuje uno en Gestionar › Dibujo o elija otra opción.'); return { src: 'Polígono dibujado: ' + it.name, geom: dGeo(it).geometry }; }"""
new = """  if (kind === 'draw') { const it = [...DRAW.items].reverse().find(x => x.type === 'Polygon'); if (!it) throw new Error('No hay polígonos dibujados: dibuje uno en Gestionar › Dibujo o elija otra opción.');
    // también se fija la opción del formulario de Imágenes: la búsqueda STAC recalcula el área desde ese formulario
    $$('input[name=aoiSrc]').forEach(r => { r.checked = r.value === 'draw'; }); refreshAoiDrawList(); $('#aoiDraw').value = String(it.id); return aoiFromChoice(); }"""
assert old in s
s = s.replace(old, new)
open(p, 'w').write(s)
print('ok')
