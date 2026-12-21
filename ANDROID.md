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

## Diferencias con Windows

- Discord Rich Presence solo existe en Windows: usa una conexión local que la app de Discord para Android no ofrece.
- El grito de gol usa la voz del teléfono, porque el motor web de Android no incluye voz sintetizada.
- Requiere Android 8 o superior y Android System WebView 111 o superior.
