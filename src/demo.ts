import { State, uid, setState, Habit } from './store';
import { todayKey, addDays, lastNDays } from './dates';

/** Datos de ejemplo: un objetivo con 3 hábitos estables durante 25 días (la guía desbloquea el segundo objetivo). */
export function loadDemo() {
  const t = todayKey();
  const d = (n: number) => addDays(t, n);
  const goalId = uid();
  const days = lastNDays(25, d(-1));
  const pick = (skip: number[]) => days.filter((_, i) => !skip.includes(i));
  const habits: Habit[] = [
    { id: uid(), title: 'Caminar 20 minutos', goalId, perWeek: 7, color: 0, log: [...pick([3, 11, 19]), t], createdAt: d(-25) },
    { id: uid(), title: 'Acostarme antes de las 23:30', goalId, perWeek: 7, color: 1, log: pick([2, 8, 14, 20]), createdAt: d(-25) },
    { id: uid(), title: 'Entrenar 30 minutos', goalId, perWeek: 3, color: 2, log: days.filter((_, i) => i % 2 === 0), createdAt: d(-25) },
  ];
  setState((s): State => ({
    ...s,
    onboarded: true,
    settings: { ...s.settings, name: s.settings.name || 'Alex' },
    goals: [{ id: goalId, title: 'Ponerme en forma', why: 'Tener energía para todo lo que me gusta', status: 'active', createdAt: d(-25), activeSince: d(-25), measure: { unit: 'kg', start: 82, target: 76, current: 79.5, updates: [{ date: d(-12), value: 80.6 }, { date: d(-2), value: 79.5 }] } }],
    habits,
    mainGoalId: goalId,
    checkins: [{ date: d(-9), load: 'bien' }, { date: d(-2), load: 'bien' }],
    advice: [],
  }));
}
