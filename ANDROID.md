# CLS Simulator en Android

El juego es uno solo: `index.html`, que se arma con `src/`. Android usa ese mismo archivo más una capa móvil, empaquetado con Capacitor.

| Carpeta o archivo | Para qué sirve |
|---|---|
| `mobile/bridge.js` | Da al juego en Android lo que `rust/app/src/puente.js` le da en Windows: guardado, audios y exportar archivos |
| `mobile/mobile.js` y `mobile/mobile.css` | Comportamiento y diseño propios del celular. En Windows no se cargan |
| `scripts/build-www.js` | Arma `www/`: `index.html` más la capa móvil. No editar `www/` a mano |
| `android/` | Proyecto Android. `ClsPlugin.java` es la parte nativa del puente |

La versión sale de `package.json`: `1.2.3` da el código interno `10203`.

## Compilar

Hace falta Node 24, JDK 21, el SDK de Android 37 (`ANDROID_HOME`) y Rust con el destino `wasm32-unknown-unknown`: el motor es el mismo de Windows.

```sh
npm ci
npm run android:sync
cd android && ./gradlew assembleDebug   # android/app/build/outputs/apk/debug/app-debug.apk
```

En cada pull request, GitHub Actions compila la APK de prueba, abre el juego en un emulador y corre `GameTest.java`.

La APK de prueba se llama “CLS (prueba)” y se instala al lado de la definitiva, con sus propias partidas. Para que una APK de prueba actualice a la anterior tienen que estar firmadas con la misma clave (`~/.android/debug.keystore`); esa clave no va en el repositorio.

## Diseño móvil

- `html.mob` está siempre en Android: controles de 44 px, texto de 12 px o más y ventanas de alto completo.
- `html.mob-s` se agrega cuando la pantalla mide 620 px o menos de alto (celular en horizontal). Las tabletas usan la distribución de PC con los controles táctiles.
- `mobile.js` reacomoda lo que el juego ya dibujó, después de cada `C.go`: mueve los controles originales y no los duplica. Si una pantalla nueva no necesita nada especial, funciona sin tocar `mobile.js`.
- Cada estética web tiene su bloque en `mobile.css` y su función en `SKIN` (`mobile.js`). Los temas clásicos comparten la distribución y cambian materiales.

## Publicar una versión (Windows y Android)

1. Cambiar el número con `npm version 1.2.3 --no-git-tag-version` (está solo en `package.json`; el juego, el motor, Windows y Android lo toman de ahí) y agregar su entrada al principio de `VERS` (`src/js/novedades.js`).
2. Pasar `npm run recorrido:completo`.
3. Fusionar en `main` y subir el tag `v` con ese número.

`release.yml` compila los dos, comprueba que los números coincidan (`scripts/notas.js`), saca las notas del registro de cambios y publica todo en una sola Release. Si algo falla, no se publica nada.

La APK definitiva se firma con una clave que está en los secretos `ANDROID_KEYSTORE` (archivo en base64) y `ANDROID_KEYSTORE_PASSWORD` del repositorio. **Hay que guardar una copia de esa clave**: Android solo acepta una actualización firmada con la misma, y si se pierde habría que desinstalar el juego. Sin esos secretos la versión sale solo para Windows.

En el juego, el aviso muestra la versión instalada, la nueva y los cambios:

- **Windows**: `rust/app/src/version.rs` descarga en segundo plano; al aceptar, instala y vuelve a abrir el juego.
- **Android**: `clsUpd` (`mobile/bridge.js`) consulta la última Release estable. Al aceptar, descarga la APK, comprueba su SHA-256 y que sea este juego en una versión más nueva, y abre el instalador de Android, que siempre pide confirmar. La app de prueba no busca actualizaciones.

## Partidas y copias de seguridad

Igual en Windows (`rust/datos`) y Android (`ClsPlugin.java`): `saves/partidas/`, `saves/partes/`, `saves/audio/` y `saves/backups/`. El navegador usa lo mismo en IndexedDB (`cls_partidas`). El código está en `src/js/guardado.js`.

- Cada partida es una ficha con la lista de sus partes. Las partes se llaman según su contenido, van comprimidas y se comparten entre partidas. Primero se escriben las partes nuevas, después la ficha y al final se borran las que ya no usa nadie: un corte deja la partida anterior entera.
- `partidas/comun` tiene lo que es de todas: monedas, estéticas compradas y preferencias.
- El `saves/db.json` de antes de la 1.0.14 se copia en `backups/…-version.json`, se convierte, se vuelve a leer y se compara. Recién entonces deja de usarse.
- Se guarda una copia por día, una al abrir otra versión del juego y una antes de importar, restaurar o borrar. Quedan las 4 últimas de cada tipo y partida, en Configuración → Copias de seguridad. Las copias no incluyen los audios.
- Al eliminar una partida queda una copia `…-borrada.json`.
- Si una partida está dañada, queda apartada en “Partidas” y su copia más nueva que sirva se abre como otra. Un `db.json` de antes dañado se aparta en `backups/…-rota.json`. Si no se puede leer ni apartar, no guarda nada encima.
- “Exportar todo” crea un solo archivo con todas las partidas y los audios. Sirve para pasar de Windows a Android y al revés.
- `C.FMT` es el número de formato. Subirlo solo cuando una versión anterior ya no podría leer los datos: esa versión se niega a abrirlos en vez de dañarlos. Los datos de versiones anteriores se completan en `fixDB`.
- `node tests/partidas.mjs` prueba cortes, daños, partidas y papelera con un disco simulado; `node tests/guardado.mjs`, la app de PC; `GameTest.damagedSave`, en Android.

## Pantalla completa, tamaño y modo juego

- `MainActivity.onWindowFocusChanged` oculta las barras del teléfono; aparecen al deslizar desde el borde.
- El tamaño de la interfaz (`SIZES` en `mobile.js`) cambia el ancho del viewport, así todo el diseño se adapta.
- El manifiesto declara la app como juego. El botón de Samsung (Game Booster) depende de su propia lista: si no lo reconoce, el jugador lo agrega en Game Launcher → Mis juegos → ⋮ → Agregar juegos.

## Diferencias con Windows

- Discord Rich Presence solo existe en Windows: usa una conexión local que la app de Discord para Android no ofrece.
- El grito de gol usa la voz del teléfono, porque el motor web de Android no incluye voz sintetizada.
- Requiere Android 8 o superior y Android System WebView 111 o superior.
