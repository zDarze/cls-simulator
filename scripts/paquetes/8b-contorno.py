# Los escudos oscuros de un solo color no se ven sobre fondo oscuro: se les agrega un borde blanco. Uso: python3 8b-contorno.py  (lee escudos.json, escribe escudos-listos.json)
import base64, io, json
from PIL import Image, ImageFilter
E = json.load(open('escudos.json')); n = 0
for t, x in E.items():
    i = Image.open(io.BytesIO(base64.b64decode(x['i'].split(',')[1]))).convert('RGBA'); a = i.getchannel('A')
    L = [l for l, z in zip(i.convert('L').getdata(), a.getdata()) if z > 128]
    if not L or sum(l > 95 for l in L) > len(L) * .12: continue
    b = Image.new('RGBA', (i.width + 8, i.height + 8)); m = Image.new('L', b.size); m.paste(a, (4, 4)); b.paste((255, 255, 255, 255), (0, 0), m.filter(ImageFilter.MaxFilter(7))); b.alpha_composite(i, (4, 4)); b.thumbnail((112, 112))
    o = io.BytesIO(); b.save(o, 'WEBP', quality=82); x['i'] = 'data:image/webp;base64,' + base64.b64encode(o.getvalue()).decode(); n += 1; print(t)
json.dump(E, open('escudos-listos.json', 'w')); print(len(E), 'escudos,', n, 'con borde')
