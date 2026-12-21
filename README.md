# Norte

App (PWA) para el móvil de seguimiento de objetivos, proyectos, hábitos y tiempo, con análisis y recomendaciones para organizar la vida.

## Qué incluye

- **Hoy**: recomendaciones del día, prioridades (tareas vencidas, de hoy y de prioridad alta), hábitos con un toque y agenda por bloques de tiempo, con detección del siguiente hueco libre.
- **Objetivos** por áreas de vida, medibles con un número (km, €, libros…) o con tareas. Cada objetivo compara el progreso real con el esperado según su fecha límite y muestra si va en camino, adelantado, retrasado o vencido.
- **Proyectos y tareas** vinculados a objetivos, con prioridad, fecha y duración estimada. Hay una bandeja de tareas sueltas.
- **Hábitos** diarios o semanales, con rachas, marcado de los últimos 7 días y mapa de 4 semanas.
- **Análisis**: indicadores clave, tiempo por área, tareas por día, avance frente a lo esperado y constancia en los hábitos.
- **Recomendaciones automáticas** con más de 20 reglas: objetivos retrasados o parados, objetivos sin acciones, exceso de frentes abiertos, desequilibrio entre áreas, sobrecarga del día, planificación poco realista, rachas en riesgo, hábitos demasiado grandes, recordatorio de revisión semanal…
- **Coach con IA** (opcional): análisis general, planificación de la semana, organización del día o pregunta libre. Usa tu propia clave de API de Anthropic.
- **Revisión semanal guiada**: logros, dificultades, aprendizajes, energía, satisfacción por área y foco de la semana siguiente.
- Funciona **sin conexión**, en modo claro y oscuro, y se puede instalar en la pantalla de inicio.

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
  store.ts            modelo de datos, persistencia y cálculos (progreso, ritmo, rachas)
  dates.ts            utilidades de fechas en hora local
  engine/insights.ts  motor de recomendaciones por reglas
  engine/ai.ts        coach con IA (Claude, llamado desde el navegador)
  components/         componentes de interfaz y formularios
  screens/            pantallas (Hoy, Objetivos, Proyectos, Hábitos, Análisis…)
```
