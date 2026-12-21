# CLS Simulator en Android

El juego es uno solo: `index.html`. Android usa ese mismo archivo más una capa móvil, empaquetado con Capacitor.

| Carpeta o archivo | Para qué sirve |
|---|---|
| `mobile/bridge.js` | Da al juego en Android lo que `preload.js` le da en Windows: guardado, audios y exportar archivos |
| `mobile/mobile.js` y `mobile/mobile.css` | Comportamiento y diseño propios del celular. En Windows no se cargan |
| `scripts/build-www.js` | Arma `www/`: `index.html` más la capa móvil. No editar `www/` a mano |
| `android/` | Proyecto Android. `ClsPlugin.java` es la parte nativa del puente |

La versión sale de `package.json`: `1.2.3` da el código interno `10203`.

## Compilar

Hace falta Node 24, JDK 21 y el SDK de Android 37 (`ANDROID_HOME`).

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

## Partidas y copias de seguridad

Igual en Windows (`main.js`) y Android (`ClsPlugin.java`): `saves/db.json`, `saves/audio/` y `saves/backups/`.

- Se guarda una copia por día, una al abrir otra versión del juego y una antes de importar, restaurar o borrar. Quedan las 4 últimas de cada tipo, en Configuración → Copias de seguridad. Las copias no incluyen los audios.
- Si `db.json` está dañado, el juego lo aparta en `backups/…-rota.json` y abre la copia más nueva que sirva. Si no se puede leer ni apartar, no guarda nada encima.
- “Exportar todo” crea un solo archivo con partidas y audios. Sirve para pasar de Windows a Android y al revés.
- `C.FMT` es el número de formato. Subirlo solo cuando una versión anterior ya no podría leer los datos: esa versión se niega a abrirlos en vez de dañarlos. Los datos de versiones anteriores se completan en `fixDB`.
- `npx electron scripts/test-saves.js` prueba todo esto en la app de PC; `GameTest.damagedSave`, en Android.

## Diferencias con Windows

- Discord Rich Presence solo existe en Windows: usa una conexión local que la app de Discord para Android no ofrece.
- El grito de gol usa la voz del teléfono, porque el motor web de Android no incluye voz sintetizada.
- Requiere Android 8 o superior y Android System WebView 111 o superior.
