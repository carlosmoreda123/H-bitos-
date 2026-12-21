import { useSyncExternalStore } from 'react';
import { todayKey, diffDays, addDays, toMinutes, lastNDays } from './dates';

// ---------- Tipos ----------

export type ID = string;

export interface Area {
  id: ID;
  name: string;
  emoji: string;
  color: number; // 0-7, ranura de la paleta categórica
}

export type GoalKind = 'numero' | 'tareas';
export type Status = 'active' | 'paused' | 'done';

export interface Goal {
  id: ID;
  areaId: ID;
  title: string;
  why: string;
  kind: GoalKind;
  start: number;
  target: number;
  current: number;
  unit: string;
  deadline?: string;
  status: Status;
  createdAt: string;
  doneAt?: string;
  updates: { date: string; value: number }[];
}

export interface Project {
  id: ID;
  title: string;
  areaId: ID;
  goalId?: ID;
  status: Status;
  deadline?: string;
  notes: string;
  createdAt: string;
  doneAt?: string;
}

export interface Task {
  id: ID;
  title: string;
  projectId?: ID;
  areaId?: ID;
  done: boolean;
  priority: 1 | 2 | 3; // 1 alta, 2 media, 3 baja
  due?: string;
  estimate?: number; // minutos
  createdAt: string;
  doneAt?: string;
}

export interface Habit {
  id: ID;
  title: string;
  areaId: ID;
  goalId?: ID;
  perWeek: number; // 7 = diario
  log: string[]; // fechas cumplidas
  createdAt: string;
  archived?: boolean;
}

export interface Block {
  id: ID;
  date: string;
  start: string; // HH:MM
  end: string;
  title: string;
  areaId?: ID;
  taskId?: ID;
  done: boolean;
}

export interface Review {
  id: ID;
  weekStart: string;
  createdAt: string;
  wins: string;
  challenges: string;
  lessons: string;
  focus: string;
  energy: number; // 1-10
  ratings: Record<ID, number>; // satisfacción por área 1-10
}

export interface AdviceEntry {
  id: ID;
  date: string;
  mode: string;
  question?: string;
  text: string;
}

export interface Settings {
  name: string;
  theme: 'system' | 'light' | 'dark';
  apiKey: string;
  model: string;
  dayStart: string;
  dayEnd: string;
}

export interface State {
  version: 1;
  onboarded: boolean;
  areas: Area[];
  goals: Goal[];
  projects: Project[];
  tasks: Task[];
  habits: Habit[];
  blocks: Block[];
  reviews: Review[];
  advice: AdviceEntry[];
  settings: Settings;
}

export type Collection = 'areas' | 'goals' | 'projects' | 'tasks' | 'habits' | 'blocks' | 'reviews' | 'advice';
type ItemOf<C extends Collection> = State[C][number];

// ---------- Estado inicial ----------

export const DEFAULT_AREAS: Omit<Area, 'id'>[] = [
  { name: 'Salud', emoji: '💪', color: 0 },
  { name: 'Trabajo', emoji: '💼', color: 1 },
  { name: 'Finanzas', emoji: '💶', color: 2 },
  { name: 'Relaciones', emoji: '❤️', color: 3 },
  { name: 'Crecimiento', emoji: '📚', color: 4 },
  { name: 'Ocio', emoji: '🎨', color: 5 },
];

export const MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (mejor calidad)' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (equilibrado)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (rápido y barato)' },
];

function emptyState(): State {
  return {
    version: 1,
    onboarded: false,
    areas: [],
    goals: [],
    projects: [],
    tasks: [],
    habits: [],
    blocks: [],
    reviews: [],
    advice: [],
    settings: { name: '', theme: 'system', apiKey: '', model: MODELS[0].id, dayStart: '07:00', dayEnd: '23:00' },
  };
}

// ---------- Persistencia ----------

const KEY = 'norte:v1';

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return emptyState();
    return normalize(JSON.parse(raw));
  } catch {
    return emptyState();
  }
}

function normalize(data: Partial<State>): State {
  const base = emptyState();
  return { ...base, ...data, settings: { ...base.settings, ...(data.settings ?? {}) }, version: 1 };
}

let state: State = load();
const listeners = new Set<() => void>();

function emit() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch (e) {
    console.error('No se pudo guardar', e);
  }
  listeners.forEach((l) => l());
}

export function setState(fn: (s: State) => State) {
  state = fn(state);
  emit();
}

export const getState = () => state;

export function useStore(): State {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state,
  );
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

// ---------- Acciones genéricas ----------

export function upsert<C extends Collection>(c: C, item: ItemOf<C>) {
  setState((s) => {
    const list = s[c] as ItemOf<C>[];
    const exists = list.some((x) => x.id === item.id);
    return { ...s, [c]: exists ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item] };
  });
}

export function patch<C extends Collection>(c: C, id: ID, p: Partial<ItemOf<C>>) {
  setState((s) => ({ ...s, [c]: (s[c] as ItemOf<C>[]).map((x) => (x.id === id ? { ...x, ...p } : x)) }));
}

export function remove<C extends Collection>(c: C, id: ID) {
  setState((s) => ({ ...s, [c]: (s[c] as ItemOf<C>[]).filter((x) => x.id !== id) }));
}

export function setSettings(p: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...p } }));
}

// ---------- Acciones específicas ----------

export function toggleTask(id: ID) {
  const t = state.tasks.find((x) => x.id === id);
  if (!t) return;
  patch('tasks', id, { done: !t.done, doneAt: !t.done ? todayKey() : undefined });
}

export function toggleHabit(id: ID, date = todayKey()) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  const log = h.log.includes(date) ? h.log.filter((d) => d !== date) : [...h.log, date].sort();
  patch('habits', id, { log });
}

export function updateGoalValue(id: ID, value: number) {
  const g = state.goals.find((x) => x.id === id);
  if (!g) return;
  const date = todayKey();
  const updates = [...g.updates.filter((u) => u.date !== date), { date, value }].sort((a, b) => a.date.localeCompare(b.date));
  const reached = g.target >= g.start ? value >= g.target : value <= g.target;
  patch('goals', id, {
    current: value,
    updates,
    ...(reached && g.status === 'active' ? { status: 'done' as Status, doneAt: date } : {}),
  });
}

export function deleteArea(id: ID) {
  setState((s) => ({
    ...s,
    areas: s.areas.filter((a) => a.id !== id),
    goals: s.goals.filter((g) => g.areaId !== id),
    habits: s.habits.filter((h) => h.areaId !== id),
    projects: s.projects.map((p) => (p.areaId === id ? { ...p, areaId: s.areas.find((a) => a.id !== id)?.id ?? '' } : p)),
    blocks: s.blocks.map((b) => (b.areaId === id ? { ...b, areaId: undefined } : b)),
  }));
}

export function deleteGoal(id: ID) {
  setState((s) => ({
    ...s,
    goals: s.goals.filter((g) => g.id !== id),
    projects: s.projects.map((p) => (p.goalId === id ? { ...p, goalId: undefined } : p)),
    habits: s.habits.map((h) => (h.goalId === id ? { ...h, goalId: undefined } : h)),
  }));
}

export function deleteProject(id: ID) {
  setState((s) => {
    const taskIds = new Set(s.tasks.filter((t) => t.projectId === id).map((t) => t.id));
    return {
      ...s,
      projects: s.projects.filter((p) => p.id !== id),
      tasks: s.tasks.filter((t) => t.projectId !== id),
      blocks: s.blocks.map((b) => (b.taskId && taskIds.has(b.taskId) ? { ...b, taskId: undefined } : b)),
    };
  });
}

export function finishOnboarding(name: string, areas: Omit<Area, 'id'>[]) {
  setState((s) => ({
    ...s,
    onboarded: true,
    settings: { ...s.settings, name },
    areas: areas.map((a) => ({ ...a, id: uid() })),
  }));
}

// ---------- Copia de seguridad ----------

export function exportJSON(): string {
  return JSON.stringify({ ...state, settings: { ...state.settings, apiKey: '' } }, null, 2);
}

export function importJSON(text: string) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.areas)) throw new Error('El archivo no parece una copia de Norte.');
  const apiKey = state.settings.apiKey;
  state = normalize(data);
  state.settings.apiKey = state.settings.apiKey || apiKey;
  emit();
}

export function resetAll() {
  state = emptyState();
  emit();
}

// ---------- Cálculos derivados ----------

export function areaOf(s: State, id?: ID) {
  return s.areas.find((a) => a.id === id);
}

export function projectTasks(s: State, projectId: ID) {
  return s.tasks.filter((t) => t.projectId === projectId);
}

export function goalTasks(s: State, goalId: ID) {
  const pids = new Set(s.projects.filter((p) => p.goalId === goalId).map((p) => p.id));
  return s.tasks.filter((t) => t.projectId && pids.has(t.projectId));
}

/** Progreso 0..1 de un objetivo. */
export function goalProgress(s: State, g: Goal): number {
  if (g.status === 'done') return 1;
  if (g.kind === 'tareas') {
    const ts = goalTasks(s, g.id);
    return ts.length ? ts.filter((t) => t.done).length / ts.length : 0;
  }
  const span = g.target - g.start;
  if (span === 0) return g.current === g.target ? 1 : 0;
  return Math.max(0, Math.min(1, (g.current - g.start) / span));
}

/** Progreso esperado según el tiempo transcurrido hasta la fecha límite (null si no hay fecha). */
export function goalExpected(g: Goal, today = todayKey()): number | null {
  if (!g.deadline) return null;
  const total = diffDays(g.createdAt, g.deadline);
  if (total <= 0) return 1;
  return Math.max(0, Math.min(1, diffDays(g.createdAt, today) / total));
}

export type Pace = 'done' | 'ahead' | 'ontrack' | 'behind' | 'late' | 'nodate';

export function goalPace(s: State, g: Goal, today = todayKey()): Pace {
  if (g.status === 'done') return 'done';
  if (!g.deadline) return 'nodate';
  const p = goalProgress(s, g);
  if (diffDays(today, g.deadline) < 0) return 'late';
  const e = goalExpected(g, today) ?? 0;
  if (p >= e + 0.1) return 'ahead';
  if (p >= e - 0.15) return 'ontrack';
  return 'behind';
}

export const PACE_LABEL: Record<Pace, { label: string; icon: string; tone: 'good' | 'warning' | 'critical' | 'neutral' }> = {
  done: { label: 'Completado', icon: '✓', tone: 'good' },
  ahead: { label: 'Adelantado', icon: '↑', tone: 'good' },
  ontrack: { label: 'En camino', icon: '→', tone: 'good' },
  behind: { label: 'Retrasado', icon: '!', tone: 'warning' },
  late: { label: 'Vencido', icon: '✕', tone: 'critical' },
  nodate: { label: 'Sin fecha', icon: '·', tone: 'neutral' },
};

/** Última fecha con actividad de un objetivo. */
export function goalLastActivity(s: State, g: Goal): string {
  let last = g.createdAt;
  for (const u of g.updates) if (u.date > last) last = u.date;
  for (const t of goalTasks(s, g.id)) if (t.doneAt && t.doneAt > last) last = t.doneAt;
  for (const h of s.habits) if (h.goalId === g.id) for (const d of h.log) if (d > last) last = d;
  return last;
}

export function habitStreak(h: Habit, today = todayKey()): number {
  const set = new Set(h.log);
  if (h.perWeek >= 7) {
    let n = 0;
    let d = set.has(today) ? today : addDays(today, -1);
    while (set.has(d)) {
      n++;
      d = addDays(d, -1);
    }
    return n;
  }
  // hábitos semanales: semanas consecutivas cumplidas (sin contar la actual si aún no se cumple)
  let n = 0;
  let wEnd = today;
  for (let w = 0; w < 104; w++) {
    const days = lastNDays(7, wEnd);
    const count = days.filter((d) => set.has(d)).length;
    if (count >= h.perWeek) n++;
    else if (w > 0) break;
    wEnd = addDays(wEnd, -7);
  }
  return n;
}

/** % de cumplimiento en los últimos n días respecto al objetivo semanal. */
export function habitRate(h: Habit, n: number, today = todayKey()): number {
  const days = lastNDays(n, today).filter((d) => d >= h.createdAt);
  if (!days.length) return 0;
  const done = days.filter((d) => h.log.includes(d)).length;
  const expected = (days.length * h.perWeek) / 7;
  return Math.min(1, done / Math.max(1, expected));
}

export const blockMinutes = (b: Block) => Math.max(0, toMinutes(b.end) - toMinutes(b.start));
