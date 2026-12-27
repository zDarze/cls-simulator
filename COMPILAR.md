# CLS Simulator: cómo está hecho y cómo compilarlo

## Partes

| Carpeta | Qué hace |
|---|---|
| `rust/motor` | El juego en sí, en Rust: partidos, estadísticas, torneos, tablas, calendarios, temporadas, ascensos, economía, canteras, mercado, carreras y sorteos. Se compila a WebAssembly y lo usan igual Windows y Android |
| `rust/datos` | Partidas, copias de seguridad y audios en el disco |
| `rust/app` | La aplicación de Windows: ventana, archivos, Discord y actualizaciones |
| `src/` | Pantallas, estéticas, textos de las noticias y exportación de imágenes, en un archivo por área: `js/`, `estilos/` y `textos/`. Llaman al motor con `C.E('función', …)` |
| `assets/` | Música, fuentes e imágenes |
| `mobile/` y `android/` | Lo propio de Android (ver `ANDROID.md`) |
| `tests/` | Comparaciones con la 1.0.7 y pruebas de la aplicación |

Módulos del motor: `azar` (suerte), `partido`, `torneo`, `avance`, `tablas`, `calendario`, `registro`, `sistema` (campeonato libre), `temporada`, `economia`, `mercado`, `carrera`, `internacional`, `base` (clubes y jugadores), `valor` (el puente con la página) y `tabla` (lista de funciones que la página puede llamar).

`index.html` no se edita: `scripts/arma.js` lo genera con los archivos de `src/`, en el orden que marca `src/index.html` (una línea `@@ archivo` por cada uno). Lo hacen solos los comandos de abajo y las pruebas; para abrir el juego en el navegador alcanza con `npm run arma` y `npm run motor`.

Puestos, formaciones, qué actitud le gana a cuál y rivalidades están solo en el motor (`base::reglas`); la página los pide al arrancar y agrega textos e íconos.

Los botones llevan `data-a="acción"` (`data-c` y `data-i` los campos). Las acciones de una pantalla se definen en `C.A` y `C.I`; las de una ventana, con `const { A, I } = C.local(ov)`, para que no pisen a las de otra y desaparezcan al cerrarla.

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
npm run recorrido             # cada pantalla en cada estética, en PC y celular, y los botones, en Edge. Corre en cada pull request
npm run recorrido:completo    # lo mismo con más niveles de botones y una temporada internacional. Hacerlo antes de publicar
node tests/pantallas.mjs      # cada pantalla y botón contra la 1.0.7
node tests/guardado.mjs       # guardado y copias en la aplicación compilada
node tests/sistema.mjs        # Discord, versiones nuevas y "Guardar como", sin hablar con Discord ni GitHub
cd rust && cargo test -p datos -p cls-simulator   # con las herramientas GNU de Rust, solo -p datos
```

Las pruebas nunca usan las partidas reales: abren la aplicación con otra carpeta (`CLS_DATOS`).

## Dónde quedan los datos

En `%APPDATA%\CLS Simulator`, como siempre: `saves/partidas/` (una ficha por partida y `comun`), `saves/partes/` (los datos comprimidos), `saves/backups/` y `saves/audio/`. `saves/db.json` es el archivo de antes de la 1.0.14: queda solo para que una versión anterior avise que hay que actualizar. La carpeta `webview/` es de trabajo del navegador y `actualizacion/` guarda el último instalador descargado.
