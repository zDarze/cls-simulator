# Paquetes de ligas reales

Arman `assets/paquetes/` (un archivo por país, `indice.json` y `creditos.json`) con datos de Wikipedia en inglés y Wikidata.

Se corren en orden, desde una carpeta de trabajo vacía fuera del repositorio que tenga una subcarpeta `cache/`: `1-clubes.mjs`, `2-plantillas.mjs`, `3-jugadores.mjs`, `4-redirecciones.mjs`, `5-repetidos.mjs`, `5b-por-nombre.mjs`, `6-club-actual.mjs` y `7-datos-clubes.mjs` (todos en `<repo>/scripts/paquetes/`); después `8-escudos.mjs baja` y `8b-contorno.py` y `9-arma.mjs <repo>/assets/paquetes escudos-listos.json`. Wikipedia limita la cantidad de pedidos: todo junto puede tardar una hora. Para bajar datos nuevos hay que vaciar `cache/`.

- `conf.mjs`: países y artículos de cada división. `divs.mjs`: nombres en el juego, descensos y correcciones a mano.
- Las medias las calcula `9-arma.mjs` con `medias.mjs`; no salen de ningún otro juego.
- Escudos: el de la ficha del club en Wikipedia y, si no tiene, el de Wikidata. Muchos no tienen licencia libre: son marca del club. `creditos.json` dice cuál es cuál. Wikimedia Commons pide un contacto: `CONTACTO=<dirección>` al correr el paso 8. El paso 9 deja `usados.json`, para que el 8 baje solo los que hacen falta.
