import { useState } from 'react';
import {
  State, Goal, Habit, uid, saveGoal, saveHabit, deleteGoal, deleteHabit, setGoalStatus, setMainGoal, mainGoal,
  activeGoals, activeHabits, nextColor, MAX_GOALS, MAX_HABITS,
} from '../store';
import { todayKey } from '../dates';
import { Field, Segmented, Sheet, confirmDelete } from './ui';
import { computeGuidance } from '../engine/guide';

const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));

export const HABIT_IDEAS = [
  'Caminar 20 minutos', 'Leer 10 páginas', 'Meditar 5 minutos', 'Entrenar 30 minutos', 'Beber 2 L de agua',
  'Acostarme antes de las 23:30', 'Sin móvil la primera hora', 'Escribir 3 líneas de diario', 'Estudiar 25 minutos', 'Cocinar en casa',
];

// ---------- Objetivo ----------

export function GoalForm({ s, item, onClose }: { s: State; item?: Goal; onClose: () => void }) {
  const [g, setG] = useState<Goal>(item ?? { id: uid(), title: '', why: '', status: 'active', createdAt: todayKey(), activeSince: todayKey() });
  const [measured, setMeasured] = useState(!!g.measure);
  const [unit, setUnit] = useState(g.measure?.unit ?? '');
  const [start, setStart] = useState(String(g.measure?.start ?? 0));
  const [target, setTarget] = useState(String(g.measure?.target ?? ''));
  const set = (p: Partial<Goal>) => setG({ ...g, ...p });
  const valid = !!g.title.trim() && (!measured || (!isNaN(num(start)) && !isNaN(num(target)) && num(start) !== num(target)));
  const isMain = item && mainGoal(s)?.id === item.id;

  const save = () => {
    if (!valid) return;
    const measure = measured
      ? { unit: unit.trim(), start: num(start), target: num(target), current: g.measure?.current ?? num(start), updates: g.measure?.updates ?? [] }
      : undefined;
    saveGoal({ ...g, title: g.title.trim(), why: g.why.trim(), measure });
    onClose();
  };

  const reactivate = () => {
    if (activeGoals(s).length >= MAX_GOALS) return window.alert(`Como máximo ${MAX_GOALS} objetivos activos. Pausa otro antes.`);
    if (!computeGuidance(s).canAddGoal && activeGoals(s).length > 0 && !window.confirm('La guía recomienda consolidar antes de reactivar otro objetivo. ¿Reactivarlo igualmente?')) return;
    setGoalStatus(g.id, 'active');
    onClose();
  };

  return (
    <Sheet title={item ? 'Editar objetivo' : 'Nuevo objetivo'} onClose={onClose} actions={<button className="btn primary sm" disabled={!valid} onClick={save}>Guardar</button>}>
      <Field label="¿Qué quieres conseguir?">
        <input autoFocus={!item} value={g.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ej.: Ponerme en forma" />
      </Field>
      <Field label="¿Por qué es importante para ti?" hint="Lo verás cada día: que te recuerde por qué empezaste.">
        <textarea rows={2} value={g.why} onChange={(e) => set({ why: e.target.value })} placeholder="Ej.: Tener energía para jugar con mis hijos" />
      </Field>
      <Field label="Fecha objetivo (opcional)">
        <input type="date" value={g.deadline ?? ''} onChange={(e) => set({ deadline: e.target.value || undefined })} />
      </Field>
      <label className="toggle-row">
        <input type="checkbox" checked={measured} onChange={(e) => setMeasured(e.target.checked)} />
        <span>Medirlo con un número <span className="muted small">(kg, km, €, libros…)</span></span>
      </label>
      {measured && (
        <div className="row3">
          <Field label="Inicio"><input inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Meta"><input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          <Field label="Unidad"><input value={unit} onChange={(e) => setUnit(e.target.value)} placeholder="km" /></Field>
        </div>
      )}
      {item && (
        <div className="btn-col">
          {item.status === 'active' && !isMain && <button className="btn block" onClick={() => { setMainGoal(item.id); onClose(); }}>Hacer objetivo principal</button>}
          {item.status === 'active' && <button className="btn block" onClick={() => { setGoalStatus(item.id, 'done'); onClose(); }}>🎉 Marcar como logrado</button>}
          {item.status === 'active' && <button className="btn block" onClick={() => { setGoalStatus(item.id, 'paused'); onClose(); }}>Pausar objetivo</button>}
          {item.status !== 'active' && <button className="btn block" onClick={reactivate}>Reactivar objetivo</button>}
          <button className="btn danger block" onClick={() => { if (confirmDelete('este objetivo')) { deleteGoal(item.id); onClose(); } }}>Eliminar objetivo</button>
        </div>
      )}
    </Sheet>
  );
}

// ---------- Hábito ----------

export function HabitForm({ s, item, onClose }: { s: State; item?: Habit; onClose: () => void }) {
  const goals = activeGoals(s);
  const [h, setH] = useState<Habit>(
    item ?? { id: uid(), title: '', goalId: mainGoal(s)?.id, perWeek: 7, color: nextColor(s), log: [], createdAt: todayKey() },
  );
  const set = (p: Partial<Habit>) => setH({ ...h, ...p });
  const guide = computeGuidance(s);
  const full = !item && activeHabits(s).length >= MAX_HABITS;
  const notYet = !item && !guide.canAddHabit && !full;
  const pending = guide.habitCriteria.filter((c) => !c.met);
  const valid = !!h.title.trim() && !full;

  const save = () => {
    if (!valid) return;
    if (notYet && !window.confirm('La guía recomienda esperar antes de añadir otro hábito. ¿Añadirlo igualmente?')) return;
    saveHabit({ ...h, title: h.title.trim() });
    onClose();
  };

  const resume = () => {
    if (activeHabits(s).length >= MAX_HABITS) return window.alert(`Como máximo ${MAX_HABITS} hábitos activos. Pausa otro antes.`);
    saveHabit({ ...h, paused: false, color: nextColor(s) });
    onClose();
  };

  return (
    <Sheet title={item ? 'Editar hábito' : 'Nuevo hábito'} onClose={onClose} actions={<button className="btn primary sm" disabled={!valid} onClick={save}>Guardar</button>}>
      {full && <p className="hint-box warn">Ya tienes {MAX_HABITS} hábitos activos, el máximo. Pausa uno para añadir otro: pocos y bien hechos.</p>}
      {notYet && (
        <p className="hint-box warn">
          <strong>La guía recomienda esperar.</strong> Consolida antes lo que tienes
          {pending.length ? ` (falta: ${pending.map((c) => `${c.label.toLowerCase()} ${c.value}`).join('; ')})` : ''}.
        </p>
      )}
      <Field label="Hábito" hint="Pequeño y concreto: «Leer 10 páginas», no «Leer más».">
        <input autoFocus={!item} value={h.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ej.: Caminar 20 minutos" />
      </Field>
      {!item && (
        <div className="chips">
          {HABIT_IDEAS.filter((i) => !s.habits.some((x) => x.title === i)).slice(0, 6).map((i) => (
            <button key={i} type="button" className="chip" onClick={() => set({ title: i })}>{i}</button>
          ))}
        </div>
      )}
      <Field label="Frecuencia">
        <Segmented<number> value={h.perWeek} onChange={(perWeek) => set({ perWeek })} options={[{ value: 7, label: 'Diario' }, { value: 5, label: '5/sem' }, { value: 3, label: '3/sem' }, { value: 2, label: '2/sem' }]} />
      </Field>
      {goals.length > 0 && (
        <Field label="¿A qué objetivo te acerca?">
          <select value={h.goalId ?? ''} onChange={(e) => set({ goalId: e.target.value || undefined })}>
            <option value="">Ninguno</option>
            {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
          </select>
        </Field>
      )}
      {item && (
        <div className="btn-col">
          {item.paused
            ? <button className="btn block" onClick={resume}>Reanudar hábito</button>
            : <button className="btn block" onClick={() => { saveHabit({ ...h, paused: true }); onClose(); }}>Pausar hábito</button>}
          <button className="btn danger block" onClick={() => { if (confirmDelete('este hábito y su historial')) { deleteHabit(item.id); onClose(); } }}>Eliminar hábito</button>
        </div>
      )}
    </Sheet>
  );
}
