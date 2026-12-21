# Norte

App (PWA) para el móvil de seguimiento de objetivos, proyectos, hábitos y tiempo, con análisis y recomendaciones para organizar la vida.

## Qué incluye

Una app deliberadamente sencilla:

- **Hoy**: tu objetivo principal (y por qué es importante), tus hábitos del día para marcar con un toque (máximo 5) y el consejo de la guía.
- **Progreso**: constancia de los últimos 14 días, evolución semanal y, por hábito, racha, últimos 7 días (para corregir) y mapa de 4 semanas. Si el objetivo se mide con un número, se actualiza aquí.
- **Guía**: decide cuándo **añadir** un objetivo o un hábito, cuándo **mantener** y cuándo **quitar o pausar** algo.
  - Se empieza con **1 objetivo principal** y 1-3 hábitos.
  - Para añadir otro objetivo hacen falta 21 días con los objetivos actuales, una constancia de al menos el 80 % y una carga semanal que se sienta llevadera. Máximo 3 objetivos.
  - Para un hábito nuevo bastan 14 días estables desde el último.
  - Si la constancia baja del 50 % o la carga se siente excesiva, propone pausar el objetivo secundario o el hábito que menos se cumple.
  - Una pregunta semanal («¿cómo sientes la carga?») alimenta la decisión.
  - Opcionalmente, una **IA** (Claude, con tu propia clave) responde a «¿añado, mantengo o quito algo?» o a cualquier pregunta.
- Funciona sin conexión, en modo claro y oscuro, y se instala en la pantalla de inicio.

Los datos de la versión anterior (proyectos, tareas, agenda…) se convierten automáticamente: se conservan objetivos y hábitos, y la copia original queda guardada en el dispositivo.

## Privacidad

Todos los datos se guardan solo en el dispositivo (localStorage). Desde Ajustes se puede exportar e importar una copia de seguridad en JSON, que no incluye la clave de API.
El coach con IA envía a Anthropic un resumen de tus datos únicamente cuando pulsas «Pedir consejo».

## Desarrollo

```bash
npm install
npm run dev       # servidor de desarrollo
npm run build     # build de producción en dist/
npm run preview   # sirve el build
npm run icons     # regenera los PNG a partir de public/icon.svg (requiere Playwright)
```

## Publicar e instalar en el móvil

1. Sube el repositorio a GitHub y, en *Settings → Pages*, elige **GitHub Actions** como origen.
2. Cada push a `main` publica la app en `https://<usuario>.github.io/<repo>/`.
3. Abre esa dirección en el móvil:
   - **iPhone (Safari)**: Compartir → «Añadir a pantalla de inicio».
   - **Android (Chrome)**: menú ⋮ → «Instalar aplicación».

## Estructura

```
src/
  store.ts          modelo de datos, persistencia, migración y cálculos (rachas, constancia)
  dates.ts          utilidades de fechas en hora local
  engine/guide.ts   reglas de la guía (añadir, mantener, quitar)
  engine/ai.ts      guía con IA (Claude, llamado desde el navegador)
  components/       componentes de interfaz y formularios
  screens/          Hoy, Progreso, Guía, Bienvenida y Ajustes
```
