import { useSyncExternalStore } from 'react';
import { todayKey, addDays, lastNDays, diffDays } from './dates';

// ---------- Tipos ----------

export type ID = string;
export type Status = 'active' | 'paused' | 'done';

export interface Measure {
  unit: string;
  start: number;
  target: number;
  current: number;
  updates: { date: string; value: number }[];
}

export interface Goal {
  id: ID;
  title: string;
  why: string;
  status: Status;
  createdAt: string;
  activeSince: string; // última vez que pasó a activo (para la guía)
  doneAt?: string;
  deadline?: string;
  measure?: Measure;
}

export interface Habit {
  id: ID;
  title: string;
  goalId?: ID;
  perWeek: number; // 7 = diario
  color: number; // 0-4
  log: string[];
  createdAt: string;
  paused?: boolean;
}

export type Load = 'ligera' | 'bien' | 'demasiado';

export interface CheckIn {
  date: string;
  load: Load;
}

export interface AdviceEntry {
  id: ID;
  date: string;
  question?: string;
  text: string;
}

export interface Settings {
  name: string;
  theme: 'system' | 'light' | 'dark';
  apiKey: string;
  model: string;
}

export interface State {
  version: 2;
  onboarded: boolean;
  mainGoalId?: ID;
  goals: Goal[];
  habits: Habit[];
  checkins: CheckIn[];
  advice: AdviceEntry[];
  settings: Settings;
}

export const MAX_HABITS = 5;
export const MAX_GOALS = 3;

export const MODELS = [
  { id: 'claude-opus-5-5', label: 'Claude Opus 5.5 (mejor calidad)' },
  { id: 'claude-sonnet-5-5', label: 'Claude Sonnet 5.5 (equilibrado)' },
  { id: 'claude-haiku-5-5', label: 'Claude Haiku 5.5 (rápido y barato)' },
];

function emptyState(): State {
  return {
    version: 2,
    onboarded: false,
    goals: [],
    habits: [],
    checkins: [],
    advice: [],
    settings: { name: '', theme: 'system', apiKey: '', model: MODELS[0].id },
  };
}

// ---------- Persistencia y migración ----------

const KEY = 'norte:v2';
const OLD_KEY = 'norte:v1'; // se conserva intacto por si se necesita recuperar algo

/* eslint-disable @typescript-eslint/no-explicit-any */
function migrateV1(old: any): State {
  const s = emptyState();
  s.settings = { ...s.settings, ...(old.settings ?? {}) };
  delete (s.settings as any).dayStart;
  delete (s.settings as any).dayEnd;
  s.goals = (old.goals ?? []).map((g: any): Goal => ({
    id: g.id,
    title: g.title,
    why: g.why ?? '',
    status: g.status ?? 'active',
    createdAt: g.createdAt ?? todayKey(),
    activeSince: g.createdAt ?? todayKey(),
    doneAt: g.doneAt,
    deadline: g.deadline,
    measure: g.kind === 'numero'
      ? { unit: g.unit ?? '', start: g.start ?? 0, target: g.target ?? 1, current: g.current ?? 0, updates: g.updates ?? [] }
      : undefined,
  }));
  let active = 0;
  s.habits = (old.habits ?? []).map((h: any): Habit => {
    const on = !h.archived && active < MAX_HABITS;
    if (on) active++;
    return {
      id: h.id, title: h.title, goalId: h.goalId, perWeek: h.perWeek ?? 7, log: h.log ?? [],
      createdAt: h.createdAt ?? todayKey(), paused: !on, color: 0,
    };
  });
  s.habits.forEach((h, i) => (h.color = i % 5));
  s.mainGoalId = s.goals.find((g) => g.status === 'active')?.id;
  s.onboarded = !!old.onboarded && (s.goals.length > 0 || s.habits.length > 0);
  return s;
}

function load(): State {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return normalize(JSON.parse(raw));
    const old = localStorage.getItem(OLD_KEY);
    if (old) return migrateV1(JSON.parse(old));
  } catch (e) {
    console.error(e);
  }
  return emptyState();
}

function normalize(data: Partial<State>): State {
  const base = emptyState();
  return { ...base, ...data, settings: { ...base.settings, ...(data.settings ?? {}) }, version: 2 };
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

// ---------- Acciones ----------

export function saveGoal(g: Goal) {
  setState((s) => {
    const exists = s.goals.some((x) => x.id === g.id);
    const goals = exists ? s.goals.map((x) => (x.id === g.id ? g : x)) : [...s.goals, g];
    let mainGoalId = s.mainGoalId;
    if (!mainGoalId || !goals.some((x) => x.id === mainGoalId && x.status === 'active')) {
      mainGoalId = goals.find((x) => x.status === 'active')?.id;
    }
    return { ...s, goals, mainGoalId };
  });
}

export function setGoalStatus(id: ID, status: Status) {
  const g = state.goals.find((x) => x.id === id);
  if (!g) return;
  saveGoal({
    ...g,
    status,
    doneAt: status === 'done' ? todayKey() : undefined,
    activeSince: status === 'active' && g.status !== 'active' ? todayKey() : g.activeSince,
  });
}

export function deleteGoal(id: ID) {
  setState((s) => {
    const goals = s.goals.filter((g) => g.id !== id);
    return {
      ...s,
      goals,
      habits: s.habits.map((h) => (h.goalId === id ? { ...h, goalId: undefined } : h)),
      mainGoalId: s.mainGoalId === id ? goals.find((g) => g.status === 'active')?.id : s.mainGoalId,
    };
  });
}

export function setMainGoal(id: ID) {
  setState((s) => ({ ...s, mainGoalId: id }));
}

export function updateMeasure(id: ID, value: number) {
  const g = state.goals.find((x) => x.id === id);
  if (!g?.measure) return;
  const date = todayKey();
  const m = g.measure;
  const updates = [...m.updates.filter((u) => u.date !== date), { date, value }].sort((a, b) => a.date.localeCompare(b.date));
  saveGoal({ ...g, measure: { ...m, current: value, updates } });
}

export function saveHabit(h: Habit) {
  setState((s) => {
    const exists = s.habits.some((x) => x.id === h.id);
    return { ...s, habits: exists ? s.habits.map((x) => (x.id === h.id ? h : x)) : [...s.habits, h] };
  });
}

export function deleteHabit(id: ID) {
  setState((s) => ({ ...s, habits: s.habits.filter((h) => h.id !== id) }));
}

export function toggleHabit(id: ID, date = todayKey()) {
  const h = state.habits.find((x) => x.id === id);
  if (!h) return;
  const log = h.log.includes(date) ? h.log.filter((d) => d !== date) : [...h.log, date].sort();
  saveHabit({ ...h, log });
}

export function addCheckIn(load: Load) {
  setState((s) => ({ ...s, checkins: [...s.checkins, { date: todayKey(), load }] }));
}

export function addAdvice(a: AdviceEntry) {
  setState((s) => ({ ...s, advice: [...s.advice, a].slice(-10) }));
}

export function removeAdvice(id: ID) {
  setState((s) => ({ ...s, advice: s.advice.filter((a) => a.id !== id) }));
}

export function setSettings(p: Partial<Settings>) {
  setState((s) => ({ ...s, settings: { ...s.settings, ...p } }));
}

export function finishOnboarding(name: string, goal: Goal, habits: Habit[]) {
  setState((s) => ({
    ...s,
    onboarded: true,
    settings: { ...s.settings, name },
    goals: [goal],
    habits,
    mainGoalId: goal.id,
  }));
}

export function nextColor(s: State): number {
  const used = new Set(s.habits.filter((h) => !h.paused).map((h) => h.color));
  return [0, 1, 2, 3, 4].find((c) => !used.has(c)) ?? s.habits.length % 5;
}

// ---------- Copia de seguridad ----------

export function exportJSON(): string {
  return JSON.stringify({ ...state, settings: { ...state.settings, apiKey: '' } }, null, 2);
}

export function importJSON(text: string) {
  const data = JSON.parse(text);
  if (!data || !Array.isArray(data.habits)) throw new Error('El archivo no parece una copia de Norte.');
  const apiKey = state.settings.apiKey;
  state = data.version === 2 ? normalize(data) : migrateV1(data);
  state.settings.apiKey = state.settings.apiKey || apiKey;
  emit();
}

export function resetAll() {
  state = emptyState();
  emit();
}

// ---------- Cálculos ----------

export const activeGoals = (s: State) => s.goals.filter((g) => g.status === 'active');
export const activeHabits = (s: State) => s.habits.filter((h) => !h.paused);

export function mainGoal(s: State): Goal | undefined {
  return s.goals.find((g) => g.id === s.mainGoalId && g.status === 'active') ?? activeGoals(s)[0];
}

export function measureProgress(m: Measure): number {
  const span = m.target - m.start;
  if (span === 0) return m.current === m.target ? 1 : 0;
  return Math.max(0, Math.min(1, (m.current - m.start) / span));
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
  let n = 0;
  let wEnd = today;
  for (let w = 0; w < 104; w++) {
    const count = lastNDays(7, wEnd).filter((d) => set.has(d)).length;
    if (count >= h.perWeek) n++;
    else if (w > 0) break;
    wEnd = addDays(wEnd, -7);
  }
  return n;
}

/** Cumplimiento 0..1 en los últimos n días (sin contar días anteriores a su creación). */
export function habitRate(h: Habit, n: number, today = todayKey()): number {
  const days = lastNDays(n, today).filter((d) => d >= h.createdAt);
  if (!days.length) return 0;
  // Hoy solo cuenta si ya está hecho (el día no ha terminado).
  const counted = days.filter((d) => d !== today || h.log.includes(d));
  if (!counted.length) return 0;
  const done = counted.filter((d) => h.log.includes(d)).length;
  return Math.min(1, done / Math.max(1, (counted.length * h.perWeek) / 7));
}

/** Constancia media de los hábitos activos (null si no hay hábitos con historial). */
export function consistency(s: State, n: number, today = todayKey()): number | null {
  const hs = activeHabits(s).filter((h) => diffDays(h.createdAt, today) >= 1);
  if (!hs.length) return null;
  return hs.reduce((a, h) => a + habitRate(h, n, today), 0) / hs.length;
}

export function lastCheckIn(s: State): CheckIn | undefined {
  return [...s.checkins].sort((a, b) => b.date.localeCompare(a.date))[0];
}
