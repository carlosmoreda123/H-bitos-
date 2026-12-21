import {
  State, goalProgress, goalExpected, goalLastActivity, habitStreak, habitRate, blockMinutes, areaOf, projectTasks,
} from '../store';
import { todayKey, diffDays, addDays, weekStart, fmtMinutes } from '../dates';

export type Level = 'alerta' | 'aviso' | 'idea' | 'logro';
export type Tab = 'hoy' | 'objetivos' | 'proyectos' | 'habitos' | 'analisis';

export interface Insight {
  id: string;
  level: Level;
  title: string;
  text: string;
  tab?: Tab;
  action?: 'review' | 'plan';
}

const ORDER: Record<Level, number> = { alerta: 0, aviso: 1, idea: 2, logro: 3 };

const fmtNum = (n: number) => (Math.round(n * 10) / 10).toString().replace('.', ',');

export function computeInsights(s: State, now = new Date()): Insight[] {
  const today = todayKey();
  const hour = now.getHours();
  const out: Insight[] = [];
  const active = s.goals.filter((g) => g.status === 'active');
  const pending = s.tasks.filter((t) => !t.done);

  // --- Objetivos ---
  for (const g of active) {
    const p = goalProgress(s, g);
    const e = goalExpected(g, today);
    const area = areaOf(s, g.areaId);
    const tag = area ? `${area.emoji} ` : '';

    if (g.deadline && diffDays(today, g.deadline) < 0) {
      out.push({
        id: `late-${g.id}`, level: 'alerta', tab: 'objetivos',
        title: `${tag}«${g.title}» ha vencido`,
        text: `La fecha límite pasó hace ${-diffDays(today, g.deadline)} días con un ${Math.round(p * 100)} % de avance. Decide: ampliar el plazo, reducir la meta o cerrarlo y aprender de ello.`,
      });
      continue;
    }

    if (e !== null && e > 0.1 && p < e - 0.15) {
      let text = `Vas por el ${Math.round(p * 100)} % y por calendario deberías ir por el ${Math.round(e * 100)} %.`;
      if (g.kind === 'numero' && g.deadline) {
        const weeksLeft = Math.max(1, diffDays(today, g.deadline) / 7);
        const remaining = g.target - g.current;
        text += ` Para llegar necesitas unos ${fmtNum(Math.abs(remaining) / weeksLeft)} ${g.unit || 'unidades'} por semana.`;
      } else {
        const left = s.tasks.filter((t) => !t.done && s.projects.some((pr) => pr.goalId === g.id && pr.id === t.projectId)).length;
        if (g.deadline && left) text += ` Quedan ${left} tareas: unas ${fmtNum(left / Math.max(1, diffDays(today, g.deadline) / 7))} por semana.`;
      }
      out.push({ id: `behind-${g.id}`, level: 'aviso', tab: 'objetivos', title: `${tag}«${g.title}» va retrasado`, text });
    }

    const last = goalLastActivity(s, g);
    const idle = diffDays(last, today);
    if (idle >= 14) {
      out.push({
        id: `stale-${g.id}`, level: 'aviso', tab: 'objetivos',
        title: `${tag}«${g.title}» lleva ${idle} días parado`,
        text: 'Un objetivo sin movimiento pierde fuerza. Agenda hoy 25 minutos para dar un paso pequeño o pausa el objetivo para liberar energía.',
      });
    }

    const hasProject = s.projects.some((pr) => pr.goalId === g.id && pr.status === 'active');
    const hasHabit = s.habits.some((h) => h.goalId === g.id && !h.archived);
    const hasPendingTask = s.tasks.some((t) => !t.done && s.projects.some((pr) => pr.goalId === g.id && pr.id === t.projectId));
    if (!hasProject && !hasHabit) {
      out.push({
        id: `noaction-${g.id}`, level: 'idea', tab: 'objetivos',
        title: `Conecta «${g.title}» con la acción`,
        text: 'Este objetivo no tiene proyectos ni hábitos vinculados. Un objetivo sin sistema es solo un deseo: crea un hábito o un proyecto con su primera tarea.',
      });
    } else if (g.kind === 'tareas' && !hasPendingTask) {
      out.push({
        id: `nonext-${g.id}`, level: 'idea', tab: 'proyectos',
        title: `Define el siguiente paso de «${g.title}»`,
        text: 'Sus proyectos no tienen tareas pendientes. Escribe la siguiente acción concreta (un verbo y algo que puedas hacer en menos de una hora).',
      });
    }

    if (p >= 0.8 && p < 1) {
      out.push({
        id: `almost-${g.id}`, level: 'logro', tab: 'objetivos',
        title: `${tag}«${g.title}» está al ${Math.round(p * 100)} %`,
        text: 'Estás en la recta final. Protege tiempo esta semana para cerrarlo: terminar da más energía que empezar algo nuevo.',
      });
    }
  }

  if (active.length > 5) {
    out.push({
      id: 'toomany', level: 'aviso', tab: 'objetivos',
      title: `Tienes ${active.length} objetivos activos`,
      text: 'Con más de 3-5 frentes abiertos el avance se diluye. Elige los 3 que más impacto tendrían este trimestre y pausa el resto.',
    });
  }

  // --- Áreas ---
  const activeHabits = s.habits.filter((h) => !h.archived);
  for (const a of s.areas) {
    const hasGoal = active.some((g) => g.areaId === a.id);
    const hasHabit = activeHabits.some((h) => h.areaId === a.id);
    if (!hasGoal && !hasHabit && s.goals.length + s.habits.length >= 3) {
      out.push({
        id: `area-${a.id}`, level: 'idea', tab: 'objetivos',
        title: `${a.emoji} ${a.name} no tiene objetivos ni hábitos`,
        text: '¿Es un área que quieres mantener en piloto automático, o la estás descuidando? Un hábito pequeño basta para no perderla de vista.',
      });
    }
  }

  // Equilibrio del tiempo (bloques completados últimos 7 días)
  const weekBlocks = s.blocks.filter((b) => b.done && b.date > addDays(today, -7) && b.date <= today);
  const total = weekBlocks.reduce((n, b) => n + blockMinutes(b), 0);
  if (total >= 300) {
    const byArea = new Map<string, number>();
    for (const b of weekBlocks) if (b.areaId) byArea.set(b.areaId, (byArea.get(b.areaId) ?? 0) + blockMinutes(b));
    for (const [aid, min] of byArea) {
      if (min / total > 0.65 && s.areas.length > 1) {
        const a = areaOf(s, aid);
        out.push({
          id: `balance-${aid}`, level: 'aviso', tab: 'analisis',
          title: `Desequilibrio: ${Math.round((min / total) * 100)} % del tiempo en ${a?.name ?? 'un área'}`,
          text: 'Esta semana casi todo tu tiempo registrado fue a una sola área. Reserva al menos un bloque para salud y relaciones: son las que más se resienten sin avisar.',
        });
      }
    }
  }

  // --- Tareas ---
  const overdue = pending.filter((t) => t.due && t.due < today);
  if (overdue.length >= 5) {
    out.push({
      id: 'overdue', level: 'alerta', tab: 'proyectos',
      title: `${overdue.length} tareas vencidas`,
      text: 'Las fechas que no se cumplen dejan de significar algo. Haz una pasada rápida: elimina lo que ya no importa, re-fecha con realismo y deja solo 1-3 fechas para esta semana.',
    });
  } else if (overdue.length > 0) {
    out.push({
      id: 'overdue', level: 'aviso', tab: 'hoy',
      title: overdue.length === 1 ? '1 tarea vencida' : `${overdue.length} tareas vencidas`,
      text: `Empieza por «${overdue[0].title}» o muévela a una fecha realista.`,
    });
  }

  const dueToday = pending.filter((t) => t.due && t.due <= today);
  const load = dueToday.reduce((n, t) => n + (t.estimate ?? 30), 0);
  if (load > 360) {
    out.push({
      id: 'overload', level: 'alerta', tab: 'hoy',
      title: `Hoy tienes ~${fmtMinutes(load)} de tareas`,
      text: 'Es más de lo que cabe en un día con imprevistos. Elige las 3 más importantes y mueve el resto: un plan realista se cumple, uno heroico se abandona.',
    });
  }

  for (const pr of s.projects.filter((p) => p.status === 'active')) {
    const ts = projectTasks(s, pr.id);
    if (ts.length > 0 && ts.every((t) => t.done)) {
      out.push({
        id: `projdone-${pr.id}`, level: 'logro', tab: 'proyectos',
        title: `Todas las tareas de «${pr.title}» están hechas`,
        text: '¿Está terminado? Márcalo como completado. Si no, añade la siguiente tarea.',
      });
    } else if (ts.length === 0 && diffDays(pr.createdAt, today) >= 1) {
      out.push({
        id: `projempty-${pr.id}`, level: 'idea', tab: 'proyectos',
        title: `«${pr.title}» no tiene tareas`,
        text: 'Divide el proyecto en pasos concretos. La primera tarea debería poder hacerse hoy.',
      });
    }
  }

  // --- Planificación del día ---
  const todayBlocks = s.blocks.filter((b) => b.date === today);
  if (todayBlocks.length === 0 && pending.length > 0 && hour < 20) {
    out.push({
      id: 'plan', level: 'idea', tab: 'hoy', action: 'plan',
      title: 'Hoy no tienes tiempo reservado',
      text: 'Bloquea al menos 60-90 minutos en tu agenda para tu tarea más importante, a la hora del día en la que tienes más energía.',
    });
  }
  const todayMin = todayBlocks.reduce((n, b) => n + blockMinutes(b), 0);
  if (todayMin > 600) {
    out.push({
      id: 'dayfull', level: 'aviso', tab: 'hoy',
      title: `Agenda de ${fmtMinutes(todayMin)} hoy`,
      text: 'Deja huecos de margen (al menos un 20 %) para imprevistos, descanso y transiciones.',
    });
  }

  const past = s.blocks.filter((b) => b.date < today && b.date >= addDays(today, -7));
  if (past.length >= 6) {
    const rate = past.filter((b) => b.done).length / past.length;
    if (rate < 0.5) {
      out.push({
        id: 'overplan', level: 'aviso', tab: 'analisis',
        title: `Solo cumpliste el ${Math.round(rate * 100)} % de lo planificado`,
        text: 'Planificas más de lo que cabe. Prueba a reservar un 30 % menos de bloques la próxima semana y a dejar huecos de colchón.',
      });
    } else if (rate >= 0.85) {
      out.push({
        id: 'goodplan', level: 'logro', tab: 'analisis',
        title: `Cumpliste el ${Math.round(rate * 100)} % de tus bloques`,
        text: 'Tu planificación es realista. Puedes reservar algo más de tiempo para tu objetivo prioritario.',
      });
    }
  }

  // --- Hábitos ---
  for (const h of activeHabits) {
    const streak = habitStreak(h, today);
    const doneToday = h.log.includes(today);
    if (h.perWeek >= 7 && !doneToday && streak >= 3 && hour >= 17) {
      out.push({
        id: `streak-risk-${h.id}`, level: 'aviso', tab: 'habitos',
        title: `Racha de ${streak} días en juego: ${h.title}`,
        text: 'Aún estás a tiempo. Si hoy no da para la versión completa, haz la versión mínima (2 minutos): lo importante es no romper la cadena.',
      });
    }
    if (diffDays(h.createdAt, today) >= 10) {
      const r = habitRate(h, 14, today);
      if (r < 0.4) {
        out.push({
          id: `habit-low-${h.id}`, level: 'idea', tab: 'habitos',
          title: `«${h.title}» se cumple el ${Math.round(r * 100)} %`,
          text: 'El hábito es demasiado grande o está mal anclado. Redúcelo a la mínima versión y únelo a algo que ya haces ("después de desayunar, …").',
        });
      }
    }
    if (h.perWeek >= 7 && streak >= 7 && streak % 7 === 0 && doneToday) {
      out.push({
        id: `streak-${h.id}`, level: 'logro', tab: 'habitos',
        title: `¡${streak} días seguidos de ${h.title}!`,
        text: 'La constancia ya está construyendo identidad. Sigue así.',
      });
    }
  }

  // --- Revisión semanal ---
  const thisWeek = weekStart(today);
  const lastReview = [...s.reviews].sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];
  const dow = (new Date().getDay() + 6) % 7; // 0 lunes … 6 domingo
  const reviewedThisWeek = lastReview && lastReview.weekStart >= thisWeek;
  if (!reviewedThisWeek && (dow >= 4 || !lastReview || diffDays(lastReview.createdAt, today) > 8) && s.goals.length > 0) {
    out.push({
      id: 'review', level: dow >= 5 ? 'aviso' : 'idea', tab: 'analisis', action: 'review',
      title: 'Toca hacer la revisión semanal',
      text: '15 minutos para mirar qué salió bien, qué no y en qué enfocarte la semana que viene. Es el hábito que mantiene vivo todo el sistema.',
    });
  }
  if (lastReview) {
    for (const [aid, rating] of Object.entries(lastReview.ratings)) {
      const a = areaOf(s, aid);
      if (a && rating <= 4) {
        out.push({
          id: `rating-${aid}`, level: 'idea', tab: 'objetivos',
          title: `${a.emoji} ${a.name}: valoraste tu satisfacción con un ${rating}/10`,
          text: '¿Qué pequeño cambio subiría ese número un punto esta semana? Conviértelo en una tarea o un hábito.',
        });
      }
    }
    if (lastReview.energy <= 4) {
      out.push({
        id: 'energy', level: 'aviso', tab: 'habitos',
        title: 'Tu energía está baja',
        text: 'Antes de añadir más objetivos, cuida la base: sueño, movimiento y pausas. Considera aligerar la próxima semana.',
      });
    }
  }

  // --- Primeros pasos ---
  if (s.goals.length === 0) {
    out.push({
      id: 'first-goal', level: 'idea', tab: 'objetivos',
      title: 'Crea tu primer objetivo',
      text: 'Empieza por algo que te importe de verdad en los próximos 3 meses. Hazlo medible y ponle fecha.',
    });
  }
  if (s.habits.length === 0) {
    out.push({
      id: 'first-habit', level: 'idea', tab: 'habitos',
      title: 'Añade un hábito pequeño',
      text: 'Los objetivos marcan la dirección; los hábitos hacen el trabajo. Empieza con uno que puedas hacer en menos de 5 minutos.',
    });
  }

  return out.sort((a, b) => ORDER[a.level] - ORDER[b.level]);
}

export const LEVEL_META: Record<Level, { label: string; icon: string }> = {
  alerta: { label: 'Importante', icon: '⚠' },
  aviso: { label: 'Atención', icon: '!' },
  idea: { label: 'Sugerencia', icon: '💡' },
  logro: { label: 'Logro', icon: '★' },
};
