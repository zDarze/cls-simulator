# CLS Simulator: cómo está hecho y cómo compilarlo

## Partes

| Carpeta | Qué hace |
|---|---|
| `rust/motor` | El juego en sí, en Rust: partidos, estadísticas, torneos, tablas, calendarios, temporadas, ascensos, economía, canteras, mercado, carreras y sorteos. Se compila a WebAssembly y lo usan igual Windows y Android |
| `rust/datos` | Partidas, copias de seguridad y audios en el disco |
| `rust/app` | La aplicación de Windows: ventana, archivos, Discord y actualizaciones |
| `index.html` y `assets/` | Pantallas, estéticas, textos de las noticias, sonidos y exportación de imágenes. Llaman al motor con `C.E('función', …)` |
| `mobile/` y `android/` | Lo propio de Android (ver `ANDROID.md`) |
| `tests/` | Comparaciones con la 1.0.7 y pruebas de la aplicación |

Módulos del motor: `azar` (suerte), `partido`, `torneo`, `avance`, `tablas`, `calendario`, `registro`, `sistema` (campeonato libre), `temporada`, `economia`, `mercado`, `carrera`, `internacional`, `base` (clubes y jugadores), `valor` (el puente con la página) y `tabla` (lista de funciones que la página puede llamar).

## Compilar en Windows

Hace falta [Node](https://nodejs.org) 24 o más nuevo y [Rust](https://rustup.rs). Una sola vez:

```sh
rustup target add wasm32-unknown-unknown
rustup component add llvm-tools   # solo si Rust está instalado con las herramientas GNU
npm ci --ignore-scripts
```

Después:

```sh
npm run dist        # todo: motor, aplicación e instalador en dist/
npm start           # compila y abre el juego sin instalarlo
```

Los pasos por separado son `npm run motor` (`assets/motor.js`), `npm run app` (`dist/app`) y `npm run instalador`. Nada de esto publica.

La carpeta `dist/app` funciona sola: el ejecutable y `WebView2Loader.dll` tienen que quedar juntos.

## Probar

```sh
npm test                      # el motor contra la 1.0.7: partidos, torneos, gestión y temporadas
node tests/temporadas.mjs partida mi-archivo.json   # lo mismo con una partida propia
node tests/pantallas.mjs      # cada pantalla, estética y botón contra la 1.0.7, en Edge
node tests/guardado.mjs       # guardado y copias en la aplicación compilada
node tests/sistema.mjs        # Discord, versiones nuevas y "Guardar como", sin hablar con Discord ni GitHub
cd rust && cargo test -p datos -p cls-simulator   # con las herramientas GNU de Rust, solo -p datos
```

Las pruebas nunca usan las partidas reales: abren la aplicación con otra carpeta (`CLS_DATOS`).

## Dónde quedan los datos

En `%APPDATA%\CLS Simulator`, como siempre: `saves/db.json`, `saves/backups/` y `saves/audio/`. La carpeta `webview/` es de trabajo del navegador y `actualizacion/` guarda el último instalador descargado.
