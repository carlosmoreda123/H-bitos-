import {
  State, Goal, Habit, activeGoals, activeHabits, consistency, habitRate, lastCheckIn, mainGoal, MAX_GOALS, MAX_HABITS,
} from '../store';
import { todayKey, diffDays, weekStart } from '../dates';

/**
 * La guía aplica una idea sencilla: primero consolidar, después ampliar.
 * - Se empieza con 1 objetivo y 1-3 hábitos.
 * - Solo se añade algo cuando lo actual se cumple de forma estable (constancia alta durante semanas)
 *   y la carga se siente llevadera.
 * - Si la constancia cae o la carga pesa, se recomienda quitar o pausar antes que insistir.
 */

export const RULES = {
  goalDays: 21, // días mínimos con el conjunto de objetivos actual antes de añadir otro
  goalConsistency: 0.8,
  habitDays: 14, // días mínimos desde el último hábito añadido
  habitConsistency: 0.8,
  reduceBelow: 0.5,
  tooManyGoalsBelow: 0.65,
  startHabits: 3, // máximo recomendado al empezar
};

export type Verdict = 'empezar' | 'mantener' | 'anadir_habito' | 'anadir_objetivo' | 'reducir';

export interface Criterion {
  label: string;
  value: string;
  progress: number; // 0..1
  met: boolean;
}

export interface Guidance {
  verdict: Verdict;
  title: string;
  text: string;
  canAddGoal: boolean;
  canAddHabit: boolean;
  goalCriteria: Criterion[];
  habitCriteria: Criterion[];
  suggestPause?: { kind: 'goal'; item: Goal } | { kind: 'habit'; item: Habit };
  needsCheckIn: boolean;
  consistency14: number | null;
}

const pct = (n: number) => `${Math.round(n * 100)}\u00a0%`;

export function computeGuidance(s: State, today = todayKey()): Guidance {
  const goals = activeGoals(s);
  const habits = activeHabits(s);
  const c14 = consistency(s, 14, today);
  const c = c14 ?? 0;
  const check = lastCheckIn(s);
  const recentCheck = check && diffDays(check.date, today) <= 10 ? check : undefined;
  const heavy = recentCheck?.load === 'demasiado';

  // Estabilidad: días desde el último cambio en objetivos activos
  const goalsSince = goals.reduce((max, g) => (g.activeSince > max ? g.activeSince : max), '0000-00-00');
  const goalDays = goals.length ? diffDays(goalsSince, today) : 0;
  const newestHabit = habits.reduce((max, h) => (h.createdAt > max ? h.createdAt : max), '0000-00-00');
  const habitDays = habits.length ? diffDays(newestHabit, today) : 0;
  const goalsWithoutHabit = goals.filter((g) => !habits.some((h) => h.goalId === g.id));

  const loadCriterion: Criterion = {
    label: 'Carga semanal',
    value: recentCheck ? { ligera: 'Ligera', bien: 'Bien', demasiado: 'Demasiado' }[recentCheck.load] : 'Sin responder',
    progress: recentCheck ? (heavy ? 0 : 1) : 0,
    met: !!recentCheck && !heavy,
  };

  const goalCriteria: Criterion[] = [
    { label: 'Días con tus objetivos actuales', value: `${Math.min(goalDays, RULES.goalDays)}/${RULES.goalDays}`, progress: Math.min(1, goalDays / RULES.goalDays), met: goalDays >= RULES.goalDays },
    { label: 'Constancia últimos 14 días', value: `${pct(c)} / ${pct(RULES.goalConsistency)}`, progress: Math.min(1, c / RULES.goalConsistency), met: c14 !== null && c >= RULES.goalConsistency },
    loadCriterion,
  ];
  const canAddGoal = goals.length < MAX_GOALS && goals.length > 0 && goalsWithoutHabit.length === 0 && goalCriteria.every((x) => x.met);

  const habitCriteria: Criterion[] = [
    { label: 'Días desde tu último hábito nuevo', value: `${Math.min(habitDays, RULES.habitDays)}/${RULES.habitDays}`, progress: Math.min(1, habitDays / RULES.habitDays), met: habitDays >= RULES.habitDays },
    { label: 'Constancia últimos 14 días', value: `${pct(c)} / ${pct(RULES.habitConsistency)}`, progress: Math.min(1, c / RULES.habitConsistency), met: c14 !== null && c >= RULES.habitConsistency },
    { ...loadCriterion, met: !heavy, progress: heavy ? 0 : 1, value: recentCheck ? loadCriterion.value : 'Sin problemas' },
  ];
  const habitsStartPhase = habits.length < Math.min(RULES.startHabits, 2);
  const canAddHabit = habits.length < MAX_HABITS && (habitsStartPhase || habitCriteria.every((x) => x.met));

  const lastWeek = weekStart(today);
  const needsCheckIn =
    habits.some((h) => diffDays(h.createdAt, today) >= 5) &&
    (!check || (check.date < lastWeek && diffDays(check.date, today) >= 5));

  const base = { canAddGoal, canAddHabit, goalCriteria, habitCriteria, needsCheckIn, consistency14: c14 };

  // 1. Empezar
  if (!goals.length) {
    return { ...base, verdict: 'empezar', title: 'Elige tu objetivo principal', text: 'Una sola meta que te importe de verdad para los próximos meses. Todo lo demás puede esperar.' };
  }
  if (!habits.length) {
    return { ...base, verdict: 'empezar', title: 'Añade tu primer hábito', text: `¿Qué pequeña acción repetida te acerca a «${mainGoal(s)?.title}»? Empieza por una que te lleve menos de 10 minutos.` };
  }
  if (goalsWithoutHabit.length && habits.length < MAX_HABITS) {
    const g = goalsWithoutHabit[0];
    return { ...base, verdict: 'empezar', title: `«${g.title}» no tiene hábitos`, text: 'Un objetivo sin una acción repetida es solo un deseo. Vincúlale un hábito pequeño.' };
  }

  const oldEnough = habits.some((h) => diffDays(h.createdAt, today) >= 7);

  // 2. Reducir
  if (oldEnough && (heavy || (c14 !== null && c < RULES.reduceBelow && habits.length >= 2) || (goals.length > 1 && c14 !== null && c < RULES.tooManyGoalsBelow))) {
    const main = mainGoal(s);
    const secondary = goals.filter((g) => g.id !== main?.id).sort((a, b) => b.activeSince.localeCompare(a.activeSince))[0];
    if (secondary) {
      return {
        ...base, verdict: 'reducir', suggestPause: { kind: 'goal', item: secondary },
        title: 'Es momento de quitar, no de añadir',
        text: `${heavy ? 'Dices que la carga es demasiada' : `Tu constancia ha bajado al ${pct(c)}`}. Pausa «${secondary.title}» y vuelve a centrarte en tu objetivo principal hasta recuperar el ritmo.`,
      };
    }
    const worst = [...habits].sort((a, b) => habitRate(a, 14, today) - habitRate(b, 14, today))[0];
    if (habits.length >= 2) {
      return {
        ...base, verdict: 'reducir', suggestPause: { kind: 'habit', item: worst },
        title: 'Simplifica para recuperar el ritmo',
        text: `${heavy ? 'Dices que la carga es demasiada' : `Tu constancia está en el ${pct(c)}`}. Pausa «${worst.title}» (el que menos cumples) o hazlo más pequeño. Mejor 2 hábitos al 90 % que 4 al 50 %.`,
      };
    }
    return {
      ...base, verdict: 'reducir',
      title: 'Hazlo más fácil',
      text: `Te está costando «${habits[0].title}». Reduce el hábito a su versión mínima (2 minutos) y únelo a algo que ya haces cada día.`,
    };
  }

  // 3. Añadir
  if (canAddGoal && !habitsStartPhase) {
    return {
      ...base, verdict: 'anadir_objetivo',
      title: 'Estás listo para un segundo frente',
      text: `Llevas ${goalDays} días con una constancia del ${pct(c)}. Puedes añadir ${goals.length === 1 ? 'un segundo objetivo' : 'otro objetivo'} (con un solo hábito al principio) o seguir profundizando en el actual.`,
    };
  }
  if (canAddHabit) {
    return {
      ...base, verdict: 'anadir_habito',
      title: habitsStartPhase ? 'Puedes añadir otro hábito' : 'Tus hábitos ya son estables',
      text: habitsStartPhase
        ? 'Al empezar, 1-3 hábitos es lo ideal. Si te ves con fuerza, añade otro pequeño.'
        : `Constancia del ${pct(c)} durante dos semanas. Si quieres, añade un hábito más para tu objetivo principal.`,
    };
  }

  // 4. Mantener
  const next = goalCriteria.filter((x) => !x.met).map((x) => x.label.toLowerCase());
  return {
    ...base, verdict: 'mantener',
    title: c14 !== null && c >= 0.8 ? 'Vas muy bien: consolida' : 'Mantén el rumbo',
    text: c14 === null
      ? 'Marca tus hábitos cada día. En unos días la guía tendrá datos para orientarte.'
      : `Constancia del ${pct(c)}. Antes de añadir nada, toca consolidar lo que tienes${next.length ? ` (falta: ${next.join(', ')})` : ''}.`,
  };
}

export const VERDICT_META: Record<Verdict, { icon: string; tone: 'good' | 'warning' | 'neutral' | 'accent' }> = {
  empezar: { icon: '🧭', tone: 'accent' },
  mantener: { icon: '⚓', tone: 'neutral' },
  anadir_habito: { icon: '🌱', tone: 'good' },
  anadir_objetivo: { icon: '🎯', tone: 'good' },
  reducir: { icon: '✂️', tone: 'warning' },
};
