import { useState } from 'react';
import {
  State, Goal, Project, Task, Habit, Block, Area, uid, upsert, deleteGoal, deleteProject, remove, deleteArea, GoalKind, Status,
} from '../store';
import { todayKey, toMinutes, pad } from '../dates';
import { Field, Segmented, AreaPicker, Sheet, confirmDelete } from './ui';

interface FormProps<T> {
  s: State;
  item?: T;
  defaults?: Partial<T>;
  onClose: () => void;
  onDeleted?: () => void;
}

const num = (v: string) => (v.trim() === '' ? NaN : Number(v.replace(',', '.')));

// ---------- Objetivo ----------

export function GoalForm({ s, item, defaults, onClose, onDeleted }: FormProps<Goal>) {
  const [g, setG] = useState<Goal>(
    item ?? {
      id: uid(), areaId: s.areas[0]?.id ?? '', title: '', why: '', kind: 'numero', start: 0, target: 10, current: 0, unit: '',
      status: 'active', createdAt: todayKey(), updates: [], ...defaults,
    },
  );
  const [start, setStart] = useState(String(g.start));
  const [target, setTarget] = useState(String(g.target));
  const set = (p: Partial<Goal>) => setG({ ...g, ...p });
  const valid = g.title.trim() && g.areaId && (g.kind === 'tareas' || (!isNaN(num(start)) && !isNaN(num(target)) && num(start) !== num(target)));

  const save = () => {
    if (!valid) return;
    const st = num(start);
    const tg = num(target);
    const out: Goal = g.kind === 'numero'
      ? { ...g, title: g.title.trim(), start: st, target: tg, current: item ? g.current : st }
      : { ...g, title: g.title.trim() };
    upsert('goals', out);
    onClose();
  };

  return (
    <Sheet title={item ? 'Editar objetivo' : 'Nuevo objetivo'} onClose={onClose} actions={<button className="btn primary sm" disabled={!valid} onClick={save}>Guardar</button>}>
      <Field label="¿Qué quieres conseguir?">
        <input autoFocus={!item} value={g.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ej.: Correr una media maratón" />
      </Field>
      <Field label="Área de vida">
        <AreaPicker areas={s.areas} value={g.areaId} onChange={(id) => set({ areaId: id ?? '' })} />
      </Field>
      <Field label="¿Cómo mides el progreso?">
        <Segmented<GoalKind> value={g.kind} onChange={(kind) => set({ kind })} options={[{ value: 'numero', label: 'Con un número' }, { value: 'tareas', label: 'Con tareas' }]} />
      </Field>
      {g.kind === 'numero' ? (
        <div className="row3">
          <Field label="Valor inicial"><input inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} /></Field>
          <Field label="Meta"><input inputMode="decimal" value={target} onChange={(e) => setTarget(e.target.value)} /></Field>
          <Field label="Unidad"><input value={g.unit} onChange={(e) => set({ unit: e.target.value })} placeholder="km, €, libros" /></Field>
        </div>
      ) : (
        <p className="hint-box">El progreso se calcula solo, según las tareas completadas de los proyectos vinculados a este objetivo.</p>
      )}
      <Field label="Fecha límite" hint="Con fecha, la app calcula si vas en camino o con retraso.">
        <input type="date" value={g.deadline ?? ''} onChange={(e) => set({ deadline: e.target.value || undefined })} />
      </Field>
      <Field label="¿Por qué es importante para ti?" hint="Tu motivo te ayudará en los días difíciles.">
        <textarea rows={2} value={g.why} onChange={(e) => set({ why: e.target.value })} />
      </Field>
      {item && (
        <>
          <Field label="Estado">
            <Segmented<Status> value={g.status} onChange={(status) => set({ status, doneAt: status === 'done' ? todayKey() : undefined })} options={[{ value: 'active', label: 'Activo' }, { value: 'paused', label: 'Pausado' }, { value: 'done', label: 'Logrado' }]} />
          </Field>
          <button className="btn danger block" onClick={() => { if (confirmDelete('este objetivo')) { deleteGoal(g.id); (onDeleted ?? onClose)(); } }}>Eliminar objetivo</button>
        </>
      )}
    </Sheet>
  );
}

// ---------- Proyecto ----------

export function ProjectForm({ s, item, defaults, onClose, onDeleted }: FormProps<Project>) {
  const [p, setP] = useState<Project>(
    item ?? { id: uid(), title: '', areaId: s.areas[0]?.id ?? '', status: 'active', notes: '', createdAt: todayKey(), ...defaults },
  );
  const set = (x: Partial<Project>) => setP({ ...p, ...x });
  const goals = s.goals.filter((g) => g.status !== 'done' || g.id === p.goalId);
  const valid = p.title.trim() && p.areaId;
  const save = () => {
    if (!valid) return;
    upsert('projects', { ...p, title: p.title.trim() });
    onClose();
  };
  return (
    <Sheet title={item ? 'Editar proyecto' : 'Nuevo proyecto'} onClose={onClose} actions={<button className="btn primary sm" disabled={!valid} onClick={save}>Guardar</button>}>
      <Field label="Nombre del proyecto">
        <input autoFocus={!item} value={p.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ej.: Plan de entrenamiento 12 semanas" />
      </Field>
      <Field label="Área de vida">
        <AreaPicker areas={s.areas} value={p.areaId} onChange={(id) => set({ areaId: id ?? '' })} />
      </Field>
      <Field label="Objetivo al que contribuye">
        <select value={p.goalId ?? ''} onChange={(e) => {
          const goal = s.goals.find((g) => g.id === e.target.value);
          set({ goalId: e.target.value || undefined, ...(goal ? { areaId: goal.areaId } : {}) });
        }}>
          <option value="">Ninguno</option>
          {goals.map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
      </Field>
      <Field label="Fecha límite">
        <input type="date" value={p.deadline ?? ''} onChange={(e) => set({ deadline: e.target.value || undefined })} />
      </Field>
      <Field label="Notas">
        <textarea rows={3} value={p.notes} onChange={(e) => set({ notes: e.target.value })} />
      </Field>
      {item && (
        <>
          <Field label="Estado">
            <Segmented<Status> value={p.status} onChange={(status) => set({ status, doneAt: status === 'done' ? todayKey() : undefined })} options={[{ value: 'active', label: 'Activo' }, { value: 'paused', label: 'Pausado' }, { value: 'done', label: 'Terminado' }]} />
          </Field>
          <button className="btn danger block" onClick={() => { if (confirmDelete('este proyecto y sus tareas')) { deleteProject(p.id); (onDeleted ?? onClose)(); } }}>Eliminar proyecto</button>
        </>
      )}
    </Sheet>
  );
}

// ---------- Tarea ----------

export function TaskForm({ s, item, defaults, onClose }: FormProps<Task>) {
  const [t, setT] = useState<Task>(item ?? { id: uid(), title: '', done: false, priority: 2, createdAt: todayKey(), ...defaults });
  const [est, setEst] = useState(t.estimate ? String(t.estimate) : '');
  const set = (x: Partial<Task>) => setT({ ...t, ...x });
  const valid = !!t.title.trim();
  const save = () => {
    if (!valid) return;
    const e = num(est);
    const project = s.projects.find((p) => p.id === t.projectId);
    upsert('tasks', { ...t, title: t.title.trim(), estimate: isNaN(e) ? undefined : e, areaId: project ? project.areaId : t.areaId });
    onClose();
  };
  return (
    <Sheet title={item ? 'Editar tarea' : 'Nueva tarea'} onClose={onClose} actions={<button className="btn primary sm" disabled={!valid} onClick={save}>Guardar</button>}>
      <Field label="Tarea">
        <input autoFocus={!item} value={t.title} onChange={(e) => set({ title: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && save()} placeholder="Empieza con un verbo: Llamar, Escribir…" />
      </Field>
      <Field label="Prioridad">
        <Segmented<1 | 2 | 3> value={t.priority} onChange={(priority) => set({ priority })} options={[{ value: 1, label: 'Alta' }, { value: 2, label: 'Media' }, { value: 3, label: 'Baja' }]} />
      </Field>
      <div className="row2">
        <Field label="Fecha">
          <input type="date" value={t.due ?? ''} onChange={(e) => set({ due: e.target.value || undefined })} />
        </Field>
        <Field label="Duración (min)">
          <input inputMode="numeric" value={est} onChange={(e) => setEst(e.target.value)} placeholder="30" />
        </Field>
      </div>
      <div className="quick-dates">
        <button type="button" className="chip" onClick={() => set({ due: todayKey() })}>Hoy</button>
        <button type="button" className="chip" onClick={() => { const d = new Date(); d.setDate(d.getDate() + 1); set({ due: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}` }); }}>Mañana</button>
        <button type="button" className="chip" onClick={() => set({ due: undefined })}>Sin fecha</button>
      </div>
      <Field label="Proyecto">
        <select value={t.projectId ?? ''} onChange={(e) => set({ projectId: e.target.value || undefined })}>
          <option value="">Sin proyecto</option>
          {s.projects.filter((p) => p.status !== 'done' || p.id === t.projectId).map((p) => <option key={p.id} value={p.id}>{p.title}</option>)}
        </select>
      </Field>
      {!t.projectId && (
        <Field label="Área">
          <AreaPicker areas={s.areas} value={t.areaId} onChange={(areaId) => set({ areaId })} allowNone />
        </Field>
      )}
      {item && (
        <button className="btn danger block" onClick={() => { if (confirmDelete('esta tarea')) { remove('tasks', t.id); onClose(); } }}>Eliminar tarea</button>
      )}
    </Sheet>
  );
}

// ---------- Hábito ----------

export function HabitForm({ s, item, defaults, onClose }: FormProps<Habit>) {
  const [h, setH] = useState<Habit>(item ?? { id: uid(), title: '', areaId: s.areas[0]?.id ?? '', perWeek: 7, log: [], createdAt: todayKey(), ...defaults });
  const set = (x: Partial<Habit>) => setH({ ...h, ...x });
  const valid = h.title.trim() && h.areaId;
  const save = () => {
    if (!valid) return;
    upsert('habits', { ...h, title: h.title.trim() });
    onClose();
  };
  return (
    <Sheet title={item ? 'Editar hábito' : 'Nuevo hábito'} onClose={onClose} actions={<button className="btn primary sm" disabled={!valid} onClick={save}>Guardar</button>}>
      <Field label="Hábito" hint="Hazlo pequeño y concreto: «Leer 10 páginas», no «Leer más».">
        <input autoFocus={!item} value={h.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ej.: Caminar 20 minutos" />
      </Field>
      <Field label="Frecuencia">
        <Segmented<number> value={h.perWeek} onChange={(perWeek) => set({ perWeek })} options={[{ value: 7, label: 'Diario' }, { value: 5, label: '5/sem' }, { value: 3, label: '3/sem' }, { value: 2, label: '2/sem' }, { value: 1, label: '1/sem' }]} />
      </Field>
      <Field label="Área de vida">
        <AreaPicker areas={s.areas} value={h.areaId} onChange={(id) => set({ areaId: id ?? '' })} />
      </Field>
      <Field label="Objetivo que impulsa">
        <select value={h.goalId ?? ''} onChange={(e) => set({ goalId: e.target.value || undefined })}>
          <option value="">Ninguno</option>
          {s.goals.filter((g) => g.status !== 'done' || g.id === h.goalId).map((g) => <option key={g.id} value={g.id}>{g.title}</option>)}
        </select>
      </Field>
      {item && (
        <>
          <button className="btn block" onClick={() => { upsert('habits', { ...h, archived: !h.archived }); onClose(); }}>{h.archived ? 'Reactivar hábito' : 'Archivar hábito'}</button>
          <button className="btn danger block" onClick={() => { if (confirmDelete('este hábito y su historial')) { remove('habits', h.id); onClose(); } }}>Eliminar hábito</button>
        </>
      )}
    </Sheet>
  );
}

// ---------- Bloque de tiempo ----------

export function BlockForm({ s, item, defaults, onClose }: FormProps<Block>) {
  const [b, setB] = useState<Block>(item ?? { id: uid(), date: todayKey(), start: '09:00', end: '10:00', title: '', done: false, ...defaults });
  const set = (x: Partial<Block>) => setB({ ...b, ...x });
  const pendingTasks = s.tasks.filter((t) => !t.done || t.id === b.taskId);
  const valid = b.title.trim() && toMinutes(b.end) > toMinutes(b.start);
  const save = () => {
    if (!valid) return;
    upsert('blocks', { ...b, title: b.title.trim() });
    onClose();
  };
  const pickTask = (id: string) => {
    const t = s.tasks.find((x) => x.id === id);
    if (!t) return set({ taskId: undefined });
    const area = t.areaId ?? s.projects.find((p) => p.id === t.projectId)?.areaId;
    let end = b.end;
    if (t.estimate) {
      const m = toMinutes(b.start) + t.estimate;
      end = `${pad(Math.min(23, Math.floor(m / 60)))}:${pad(m >= 24 * 60 ? 59 : m % 60)}`;
    }
    set({ taskId: id, title: b.title || t.title, areaId: area ?? b.areaId, end });
  };
  return (
    <Sheet title={item ? 'Editar bloque' : 'Reservar tiempo'} onClose={onClose} actions={<button className="btn primary sm" disabled={!valid} onClick={save}>Guardar</button>}>
      <Field label="Tarea vinculada (opcional)">
        <select value={b.taskId ?? ''} onChange={(e) => pickTask(e.target.value)}>
          <option value="">Ninguna</option>
          {pendingTasks.map((t) => <option key={t.id} value={t.id}>{t.title}</option>)}
        </select>
      </Field>
      <Field label="¿Qué vas a hacer?">
        <input value={b.title} onChange={(e) => set({ title: e.target.value })} placeholder="Ej.: Trabajo profundo: informe" />
      </Field>
      <div className="row3">
        <Field label="Día"><input type="date" value={b.date} onChange={(e) => set({ date: e.target.value || todayKey() })} /></Field>
        <Field label="Inicio"><input type="time" value={b.start} onChange={(e) => set({ start: e.target.value })} /></Field>
        <Field label="Fin"><input type="time" value={b.end} onChange={(e) => set({ end: e.target.value })} /></Field>
      </div>
      {toMinutes(b.end) <= toMinutes(b.start) && <p className="error-text">La hora de fin debe ser posterior a la de inicio.</p>}
      <Field label="Área de vida" hint="Sirve para analizar a qué dedicas tu tiempo.">
        <AreaPicker areas={s.areas} value={b.areaId} onChange={(areaId) => set({ areaId })} allowNone />
      </Field>
      {item && (
        <button className="btn danger block" onClick={() => { if (confirmDelete('este bloque')) { remove('blocks', b.id); onClose(); } }}>Eliminar bloque</button>
      )}
    </Sheet>
  );
}

// ---------- Área ----------

const EMOJIS = ['💪', '💼', '💶', '❤️', '📚', '🎨', '🏠', '🧘', '👨‍👩‍👧', '🌍', '🎯', '🧠', '✈️', '🎵', '⚽', '🌱'];

export function AreaForm({ s, item, onClose }: FormProps<Area>) {
  const used = new Set(s.areas.map((a) => a.color));
  const [a, setA] = useState<Area>(item ?? { id: uid(), name: '', emoji: '🎯', color: [0, 1, 2, 3, 4, 5, 6, 7].find((c) => !used.has(c)) ?? s.areas.length % 8 });
  const set = (x: Partial<Area>) => setA({ ...a, ...x });
  const valid = !!a.name.trim();
  const save = () => {
    if (!valid) return;
    upsert('areas', { ...a, name: a.name.trim() });
    onClose();
  };
  return (
    <Sheet title={item ? 'Editar área' : 'Nueva área'} onClose={onClose} actions={<button className="btn primary sm" disabled={!valid} onClick={save}>Guardar</button>}>
      <Field label="Nombre"><input autoFocus={!item} value={a.name} onChange={(e) => set({ name: e.target.value })} placeholder="Ej.: Familia" /></Field>
      <Field label="Icono">
        <div className="emoji-grid">
          {EMOJIS.map((e) => <button key={e} type="button" className={`emoji ${a.emoji === e ? 'on' : ''}`} onClick={() => set({ emoji: e })}>{e}</button>)}
        </div>
      </Field>
      <Field label="Color">
        <div className="color-row">
          {[0, 1, 2, 3, 4, 5, 6, 7].map((c) => (
            <button key={c} type="button" aria-label={`Color ${c + 1}`} className={`swatch ${a.color === c ? 'on' : ''}`} style={{ background: `var(--c${c + 1})` }} onClick={() => set({ color: c })} />
          ))}
        </div>
      </Field>
      {item && s.areas.length > 1 && (
        <button className="btn danger block" onClick={() => { if (confirmDelete(`el área «${a.name}» con sus objetivos y hábitos`)) { deleteArea(a.id); onClose(); } }}>Eliminar área</button>
      )}
    </Sheet>
  );
}
