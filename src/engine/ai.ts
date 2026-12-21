import Anthropic from '@anthropic-ai/sdk';
import { State, activeGoals, activeHabits, habitRate, habitStreak, mainGoal, measureProgress, consistency } from '../store';
import { computeGuidance, RULES } from './guide';
import { todayKey, longDate, diffDays } from '../dates';

const SYSTEM = `Eres la guía personal dentro de "Norte", una app minimalista de hábitos y objetivos.
Filosofía de la app: empezar con UN objetivo principal y pocos hábitos (1-3), consolidar antes de ampliar,
y no pasar nunca de ${RULES.startHabits + 2} hábitos ni de 3 objetivos. Se añade algo solo cuando lo actual se cumple de forma estable
(≈${Math.round(RULES.goalConsistency * 100)} % de constancia durante ${RULES.goalDays} días) y la carga se siente llevadera. Si la constancia baja, se quita o se simplifica.

Recibes los datos reales del usuario. Cómo responder:
- En español, cercano y directo, tuteando.
- Sé muy breve: 4-8 frases o una lista corta. Que se lea en 30 segundos.
- Da una recomendación clara (añadir, mantener o quitar algo, y qué exactamente) basada en las cifras. No inventes datos.
- Si propones un hábito, que sea pequeño, concreto y anclado a una rutina ("después de X, haré Y").
- Formato Markdown sencillo: **negritas** para lo clave y listas con "-". Sin títulos ni tablas.`;

export const QUICK = '¿Debería añadir algo, mantenerme o quitar algo ahora mismo? Dime qué haría yo en tu lugar esta semana.';

export function buildContext(s: State): string {
  const today = todayKey();
  const L: string[] = [];
  L.push(`Hoy: ${longDate(today)}.${s.settings.name ? ` Nombre: ${s.settings.name}.` : ''}`);
  const main = mainGoal(s);
  L.push('\nObjetivos activos:');
  for (const g of activeGoals(s)) {
    L.push(
      `- ${g.id === main?.id ? '[PRINCIPAL] ' : ''}${g.title} · desde hace ${diffDays(g.activeSince, today)} días` +
        (g.measure ? ` · ${g.measure.current}/${g.measure.target} ${g.measure.unit} (${Math.round(measureProgress(g.measure) * 100)} %)` : '') +
        (g.deadline ? ` · fecha límite ${g.deadline}` : '') +
        (g.why ? ` · por qué: ${g.why}` : ''),
    );
  }
  const paused = s.goals.filter((g) => g.status !== 'active');
  if (paused.length) L.push(`Objetivos pausados o logrados: ${paused.map((g) => `${g.title} (${g.status === 'done' ? 'logrado' : 'pausado'})`).join(', ')}`);

  L.push('\nHábitos activos:');
  for (const h of activeHabits(s)) {
    const goal = s.goals.find((g) => g.id === h.goalId);
    L.push(
      `- ${h.title} · ${h.perWeek >= 7 ? 'diario' : `${h.perWeek}/semana`} · desde hace ${diffDays(h.createdAt, today)} días · ` +
        `constancia 7 días ${Math.round(habitRate(h, 7) * 100)} %, 28 días ${Math.round(habitRate(h, 28) * 100)} % · racha ${habitStreak(h)} · hoy ${h.log.includes(today) ? 'hecho' : 'pendiente'}` +
        (goal ? ` · para: ${goal.title}` : ''),
    );
  }
  const c14 = consistency(s, 14);
  L.push(`\nConstancia media 14 días: ${c14 === null ? 'sin datos' : `${Math.round(c14 * 100)} %`}.`);
  const checks = [...s.checkins].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 4);
  if (checks.length) L.push(`Cómo siente la carga (últimas semanas): ${checks.map((c) => `${c.date} ${c.load}`).join(', ')}.`);
  const g = computeGuidance(s);
  L.push(`\nRecomendación automática de la app: ${g.title}. ${g.text}`);
  return L.join('\n');
}

export async function askGuide(s: State, question: string, onText: (full: string) => void, signal?: AbortSignal): Promise<string> {
  const { apiKey, model } = s.settings;
  if (!apiKey) throw new Error('Añade tu clave de API de Anthropic en Ajustes para usar la IA.');
  const client = new Anthropic({ apiKey, dangerouslyAllowBrowser: true });
  // Fallback en el servidor si el modelo rechaza la petición (no disponible en Haiku).
  const fallback = model.startsWith('claude-haiku') ? {} : { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' as const };
  const stream = client.beta.messages.stream(
    {
      model,
      max_tokens: 8000,
      output_config: { effort: 'medium' },
      system: SYSTEM,
      messages: [{ role: 'user', content: `<datos>\n${buildContext(s)}\n</datos>\n\n${question.trim() || QUICK}` }],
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
  if (final.stop_reason === 'refusal') throw new Error('La IA no ha podido responder a esta consulta. Prueba a reformularla.');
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
