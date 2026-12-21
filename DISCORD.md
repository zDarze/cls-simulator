# Discord Rich Presence

La app de escritorio le avisa a Discord qué está haciendo el usuario (menú, partido, torneo, configuración…) por el IPC local de Discord, sin dependencias extra. Si Discord no está abierto, el juego funciona igual y reintenta conectarse cada 20 segundos en silencio.

## Qué configurar (una sola vez)

1. Entrá a https://discord.com/developers/applications y creá una aplicación llamada **CLS Simulator** (o usá la que ya tengas registrada). Ese nombre es el que Discord muestra como "Jugando a …".
2. En **General Information**, copiá el **Application ID** y pegalo en `main.js`:
   ```js
   const DISCORD_CLIENT_ID = '123456789012345678';
   ```
   Ya está configurado: `1584445838598475826`. Si queda vacío, la integración se desactiva.
3. En **Rich Presence → Art Assets**, subí estas imágenes (mínimo 512×512) con estos nombres exactos:

   | Nombre (key) | Para qué se usa |
   |---|---|
   | `logo` | Imagen grande, siempre visible (sirve `clssimulador logo.png`) |
   | `partido` | Ícono chico durante un partido |
   | `torneo` | Ícono chico en torneos y copas internacionales |
   | `libre` | Ícono chico en el campeonato libre |
   | `config` | Ícono chico en la configuración |

   Las imágenes pueden tardar unos minutos en aparecer después de subirlas. Si alguna falta, Discord simplemente no muestra ese ícono.
4. Compilá y publicá como siempre (`npm run dist` o un tag `v*`).

En Discord, el usuario necesita tener activado **Configuración → Privacidad de actividad → Compartir mi actividad**.

## Qué muestra

| Pantalla | Línea 1 | Línea 2 |
|---|---|---|
| Menú principal | En el menú principal | |
| Configuración | Configurando el juego | |
| Partido | Jugando un partido | Local vs Visitante · torneo / Amistoso / Gira (con cronómetro desde el inicio del partido) |
| Torneo | Compitiendo en un torneo | Nombre del torneo (y del sistema, si es de un campeonato libre) |
| Campeonato libre | Compitiendo en un campeonato libre | Sistema · Temporada |
| Clubes, amistoso, gira, menús de torneos | Texto de esa pantalla | Club editado, si aplica |

Los textos están en `C.presence` dentro de `index.html`; la conexión con Discord está en `presence.js`.
