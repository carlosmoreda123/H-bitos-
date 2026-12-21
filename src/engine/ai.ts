import Anthropic from '@anthropic-ai/sdk';
import {
  State, goalProgress, goalExpected, goalPace, PACE_LABEL, habitRate, habitStreak, blockMinutes, areaOf, projectTasks,
} from '../store';
import { computeInsights } from './insights';
import { todayKey, addDays, longDate, fmtHours } from '../dates';

import type { AdviceMode } from './modes';
export { MODES } from './modes';

const SYSTEM = `Eres el coach personal de productividad y organización vital dentro de la app "Norte".
Recibes un resumen de los datos reales del usuario: áreas de vida, objetivos con su progreso, proyectos, tareas, hábitos, uso del tiempo y revisiones semanales.

Cómo responder:
- Escribe en español, en tono cercano y directo, tuteando.
- Básate en los datos: cita objetivos, cifras y fechas concretas. No inventes datos que no aparezcan.
- Prioriza: como mucho 3-5 recomendaciones, ordenadas por impacto. Cada una debe ser accionable (qué hacer, cuándo y cuánto tiempo).
- Aplica principios contrastados (foco en pocas prioridades, bloques de trabajo profundo, hábitos mínimos anclados a rutinas, revisión semanal, margen para imprevistos, equilibrio entre áreas), sin nombrar autores salvo que aporte.
- Si ves sobrecarga o señales de cansancio, recomienda recortar antes que añadir.
- Formato: Markdown sencillo para móvil. Usa títulos con "##", listas con "-" y **negritas** para lo clave. Sin tablas. Breve: que se lea en 2 minutos.`;

const MODE_PROMPT: Record<AdviceMode, string> = {
  general: 'Haz un análisis general de cómo voy: qué va bien, qué está fallando y las 3-5 recomendaciones que más impacto tendrían ahora mismo para organizar mejor mi vida, mis objetivos y mi tiempo.',
  semana: 'Ayúdame a planificar la próxima semana: elige las 3 prioridades principales a partir de mis objetivos, propone qué tareas hacer y una distribución de bloques de tiempo por día (con horas aproximadas), dejando margen y cuidando el equilibrio entre áreas.',
  dia: 'Organiza mi día de hoy: dime cuál es la tarea más importante, propón un horario realista por bloques con las tareas y hábitos de hoy, y qué dejaría fuera.',
  pregunta: '',
};

/** Resumen compacto de los datos del usuario para el modelo. */
export function buildContext(s: State): string {
  const today = todayKey();
  const L: string[] = [];
  L.push(`Fecha de hoy: ${longDate(today)} (${today}). Hora: ${new Date().toTimeString().slice(0, 5)}.`);
  if (s.settings.name) L.push(`Nombre: ${s.settings.name}.`);
  L.push(`Horario habitual del día: ${s.settings.dayStart}-${s.settings.dayEnd}.`);

  L.push('\n# Áreas de vida');
  for (const a of s.areas) L.push(`- ${a.name}`);

  L.push('\n# Objetivos');
  if (!s.goals.length) L.push('(ninguno)');
  for (const g of s.goals) {
    const p = Math.round(goalProgress(s, g) * 100);
    const e = goalExpected(g, today);
    const pace = PACE_LABEL[goalPace(s, g, today)].label;
    const val = g.kind === 'numero' ? ` · ${g.current}/${g.target} ${g.unit} (inicio ${g.start})` : ' · progreso por tareas';
    L.push(
      `- [${g.status === 'active' ? 'activo' : g.status === 'paused' ? 'pausado' : 'completado'}] ${g.title} (${areaOf(s, g.areaId)?.name ?? '-'})${val} · ${p} %` +
        (e !== null ? ` · esperado ${Math.round(e * 100)} %` : '') +
        (g.deadline ? ` · fecha límite ${g.deadline}` : '') +
        ` · ${pace}` +
        (g.why ? ` · por qué: ${g.why}` : ''),
    );
  }

  L.push('\n# Proyectos');
  const projects = s.projects.filter((p) => p.status !== 'done');
  if (!projects.length) L.push('(ninguno activo)');
  for (const p of projects) {
    const ts = projectTasks(s, p.id);
    const goal = s.goals.find((g) => g.id === p.goalId);
    L.push(
      `- [${p.status === 'active' ? 'activo' : 'pausado'}] ${p.title} · ${ts.filter((t) => t.done).length}/${ts.length} tareas` +
        (goal ? ` · objetivo: ${goal.title}` : '') +
        (p.deadline ? ` · fecha ${p.deadline}` : ''),
    );
  }

  L.push('\n# Tareas pendientes (máx. 40, por prioridad)');
  const pending = s.tasks
    .filter((t) => !t.done)
    .sort((a, b) => a.priority - b.priority || (a.due ?? '9').localeCompare(b.due ?? '9'))
    .slice(0, 40);
  if (!pending.length) L.push('(ninguna)');
  for (const t of pending) {
    const pr = s.projects.find((p) => p.id === t.projectId);
    L.push(
      `- ${t.title} · prioridad ${['', 'alta', 'media', 'baja'][t.priority]}` +
        (t.due ? ` · fecha ${t.due}${t.due < today ? ' (VENCIDA)' : ''}` : '') +
        (t.estimate ? ` · ${t.estimate} min` : '') +
        (pr ? ` · proyecto: ${pr.title}` : ''),
    );
  }
  const doneWeek = s.tasks.filter((t) => t.done && t.doneAt && t.doneAt > addDays(today, -7)).length;
  L.push(`Tareas completadas en los últimos 7 días: ${doneWeek}.`);

  L.push('\n# Hábitos');
  const habits = s.habits.filter((h) => !h.archived);
  if (!habits.length) L.push('(ninguno)');
  for (const h of habits) {
    L.push(
      `- ${h.title} · ${h.perWeek >= 7 ? 'diario' : `${h.perWeek}/semana`} · cumplimiento 14 días ${Math.round(habitRate(h, 14) * 100)} % · racha ${habitStreak(h)} · hoy ${h.log.includes(today) ? 'hecho' : 'pendiente'}`,
    );
  }

  L.push('\n# Tiempo (bloques de agenda)');
  const recent = s.blocks.filter((b) => b.date > addDays(today, -14) && b.date < today);
  const byArea = new Map<string, number>();
  for (const b of recent.filter((b) => b.done)) {
    const name = areaOf(s, b.areaId)?.name ?? 'Sin área';
    byArea.set(name, (byArea.get(name) ?? 0) + blockMinutes(b));
  }
  if (recent.length) {
    L.push(`Últimos 14 días: ${recent.filter((b) => b.done).length}/${recent.length} bloques cumplidos.`);
    L.push('Tiempo cumplido por área: ' + [...byArea].map(([n, m]) => `${n} ${fmtHours(m)}`).join(', '));
  } else L.push('Sin bloques registrados en los últimos 14 días.');
  const todayBlocks = s.blocks.filter((b) => b.date === today).sort((a, b) => a.start.localeCompare(b.start));
  if (todayBlocks.length) {
    L.push('Agenda de hoy:');
    for (const b of todayBlocks) L.push(`- ${b.start}-${b.end} ${b.title}${b.done ? ' (hecho)' : ''}`);
  }

  L.push('\n# Revisiones semanales recientes');
  const reviews = [...s.reviews].sort((a, b) => b.weekStart.localeCompare(a.weekStart)).slice(0, 2);
  if (!reviews.length) L.push('(ninguna)');
  for (const r of reviews) {
    const ratings = Object.entries(r.ratings).map(([id, v]) => `${areaOf(s, id)?.name ?? '?'} ${v}/10`).join(', ');
    L.push(`- Semana del ${r.weekStart}: energía ${r.energy}/10. Satisfacción: ${ratings}.`);
    if (r.wins) L.push(`  Logros: ${r.wins}`);
    if (r.challenges) L.push(`  Dificultades: ${r.challenges}`);
    if (r.lessons) L.push(`  Aprendizajes: ${r.lessons}`);
    if (r.focus) L.push(`  Foco previsto: ${r.focus}`);
  }

  L.push('\n# Alertas detectadas por la app');
  for (const i of computeInsights(s).slice(0, 10)) L.push(`- (${i.level}) ${i.title}`);

  return L.join('\n');
}

export async function askCoach(
  s: State,
  mode: AdviceMode,
  question: string,
  onText: (full: string) => void,
  signal?: AbortSignal,
): Promise<string> {
  const { apiKey, model } = s.settings;
  if (!apiKey) throw new Error('Añade tu clave de API de Anthropic en Ajustes para usar el coach con IA.');

  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  const ask = mode === 'pregunta' ? question.trim() : `${MODE_PROMPT[mode]}${question.trim() ? `\n\nAdemás: ${question.trim()}` : ''}`;
  // Fallback en el servidor si el modelo rechaza la petición (no disponible en Haiku).
  const fallback = model.startsWith('claude-haiku') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };

  const stream = client.beta.messages.stream(
    {
      model,
      max_tokens: 16000,
      output_config: { effort: 'medium' },
      system: SYSTEM,
      messages: [{ role: 'user', content: `<datos>\n${buildContext(s)}\n</datos>\n\n${ask}` }],
      ...fallback,
    },
    { signal },
  );

  let text = '';
  stream.on('text', (delta) => {
    text += delta;
    onText(text);
  });
  const final = await stream.finalMessage();
  if (final.stop_reason === 'refusal') {
    throw new Error('El modelo no ha podido responder a esta consulta. Prueba a reformularla.');
  }
  return text;
}

export function friendlyError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError) return 'La clave de API no es válida. Revísala en Ajustes.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Tu clave no tiene permiso para usar este modelo.';
  if (e instanceof Anthropic.RateLimitError) return 'Has alcanzado el límite de uso. Espera un momento y vuelve a intentarlo.';
  if (e instanceof Anthropic.APIConnectionError) return 'No hay conexión con el servicio de IA. Comprueba tu conexión a internet.';
  if (e instanceof Anthropic.APIError) return `Error del servicio de IA (${e.status ?? '?'}): ${e.message}`;
  if (e instanceof Error) return e.message;
  return 'Error desconocido.';
}
