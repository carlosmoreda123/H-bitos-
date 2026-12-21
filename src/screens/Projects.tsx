import { useState } from 'react';
import { State, Project, Task, Status, projectTasks, areaOf, upsert, uid } from '../store';
import { todayKey, shortDate } from '../dates';
import { Section, Progress, Empty, Sheet, useSheet, areaColor, Segmented, closeSheets } from '../components/ui';
import { ProjectForm, TaskForm } from '../components/forms';
import { TaskRow } from './Today';

const sortTasks = (a: Task, b: Task) =>
  Number(a.done) - Number(b.done) || a.priority - b.priority || (a.due ?? '9').localeCompare(b.due ?? '9') || a.createdAt.localeCompare(b.createdAt);

function QuickAdd({ placeholder, onAdd }: { placeholder: string; onAdd: (title: string) => void }) {
  const [v, setV] = useState('');
  const submit = () => {
    if (!v.trim()) return;
    onAdd(v.trim());
    setV('');
  };
  return (
    <form className="quick-add" onSubmit={(e) => { e.preventDefault(); submit(); }}>
      <input value={v} onChange={(e) => setV(e.target.value)} placeholder={placeholder} enterKeyHint="done" />
      <button className="btn primary sm" type="submit" disabled={!v.trim()}>Añadir</button>
    </form>
  );
}

function TaskList({ s, tasks, onOpen, inProject }: { s: State; tasks: Task[]; onOpen: (t: Task) => void; inProject?: boolean }) {
  const [showDone, setShowDone] = useState(false);
  const pending = tasks.filter((t) => !t.done).sort(sortTasks);
  const done = tasks.filter((t) => t.done).sort((a, b) => (b.doneAt ?? '').localeCompare(a.doneAt ?? ''));
  return (
    <>
      {pending.length > 0 && <div className="card list">{pending.map((t) => <TaskRow key={t.id} s={s} t={t} onOpen={onOpen} hideProject={inProject} />)}</div>}
      {done.length > 0 && (
        <>
          <button className="link small" onClick={() => setShowDone(!showDone)}>{showDone ? 'Ocultar' : 'Mostrar'} completadas ({done.length})</button>
          {showDone && <div className="card list">{done.map((t) => <TaskRow key={t.id} s={s} t={t} onOpen={onOpen} hideProject={inProject} />)}</div>}
        </>
      )}
    </>
  );
}

function ProjectDetail({ s, p, onClose }: { s: State; p: Project; onClose: () => void }) {
  const edit = useSheet();
  const task = useSheet<{ item?: Task }>();
  const tasks = projectTasks(s, p.id);
  const done = tasks.filter((t) => t.done).length;
  const a = areaOf(s, p.areaId);
  const goal = s.goals.find((g) => g.id === p.goalId);
  return (
    <Sheet title={p.title} onClose={onClose} actions={<button className="btn sm" onClick={() => edit.open(true)}>Editar</button>}>
      <div className="detail-head">
        <span className="area-tag"><span className="dot" style={{ background: areaColor(a) }} />{a?.emoji} {a?.name}</span>
        {p.deadline && <span className="muted small">Fecha: {shortDate(p.deadline)}</span>}
      </div>
      {goal && <p className="muted small">Contribuye a: <strong>{goal.title}</strong></p>}
      <Progress value={tasks.length ? done / tasks.length : 0} color={areaColor(a)} label="Progreso del proyecto" />
      <p className="muted small">{done} de {tasks.length} tareas completadas</p>
      {p.notes && <p className="notes">{p.notes}</p>}
      <Section title="Tareas" action={<button className="link" onClick={() => task.open({})}>+ Con detalles</button>}>
        <QuickAdd placeholder="Nueva tarea…" onAdd={(title) => upsert('tasks', { id: uid(), title, projectId: p.id, areaId: p.areaId, done: false, priority: 2, createdAt: todayKey() })} />
        {tasks.length ? <TaskList s={s} tasks={tasks} inProject onOpen={(item) => task.open({ item })} /> : <p className="muted small">Escribe el primer paso. Pequeño y concreto.</p>}
      </Section>
      {edit.isOpen && <ProjectForm s={s} item={p} onClose={edit.close} onDeleted={() => closeSheets(2)} />}
      {task.value && <TaskForm s={s} item={task.value.item} defaults={{ projectId: p.id }} onClose={task.close} />}
    </Sheet>
  );
}

export default function Projects({ s }: { s: State }) {
  const [status, setStatus] = useState<Status>('active');
  const detail = useSheet<string>();
  const create = useSheet();
  const task = useSheet<{ item?: Task }>();

  const projects = s.projects.filter((p) => p.status === status).sort((a, b) => (a.deadline ?? '9').localeCompare(b.deadline ?? '9'));
  const loose = s.tasks.filter((t) => !t.projectId);
  const current = s.projects.find((p) => p.id === detail.value);

  return (
    <div className="screen">
      <header className="screen-head"><h1>Proyectos</h1></header>
      <Segmented<Status> value={status} onChange={setStatus} options={[{ value: 'active', label: 'Activos' }, { value: 'paused', label: 'Pausados' }, { value: 'done', label: 'Terminados' }]} />

      <Section title="">
        {projects.length ? projects.map((p) => {
          const ts = projectTasks(s, p.id);
          const d = ts.filter((t) => t.done).length;
          const a = areaOf(s, p.areaId);
          const goal = s.goals.find((g) => g.id === p.goalId);
          const next = ts.filter((t) => !t.done).sort(sortTasks)[0];
          return (
            <button key={p.id} className="card goal-card" onClick={() => detail.open(p.id)}>
              <div className="goal-top">
                <span className="goal-title">{p.title}</span>
                <span className="goal-pct">{d}/{ts.length}</span>
              </div>
              <Progress value={ts.length ? d / ts.length : 0} color={areaColor(a)} label={p.title} />
              <div className="goal-bottom">
                <span className="muted small">{a?.emoji} {goal ? goal.title : a?.name}{p.deadline ? ` · ${shortDate(p.deadline)}` : ''}</span>
              </div>
              {next && status === 'active' && <div className="next-step">Siguiente: {next.title}</div>}
            </button>
          );
        }) : (
          <Empty icon="📁" title={status === 'active' ? 'No hay proyectos activos' : 'Nada por aquí'} text={status === 'active' ? 'Un proyecto es un resultado que requiere varias tareas. Vincúlalo a un objetivo para ver cómo avanza.' : undefined}>
            {status === 'active' && <button className="btn primary" onClick={() => create.open(true)}>Crear proyecto</button>}
          </Empty>
        )}
      </Section>

      {status === 'active' && (
        <Section title="Tareas sueltas" action={<button className="link" onClick={() => task.open({})}>+ Con detalles</button>}>
          <QuickAdd placeholder="Apunta algo rápido…" onAdd={(title) => upsert('tasks', { id: uid(), title, done: false, priority: 2, createdAt: todayKey() })} />
          <TaskList s={s} tasks={loose} onOpen={(item) => task.open({ item })} />
        </Section>
      )}

      <button className="fab" aria-label="Nuevo proyecto" onClick={() => create.open(true)}>＋</button>
      {current && <ProjectDetail s={s} p={current} onClose={detail.close} />}
      {create.isOpen && <ProjectForm s={s} onClose={create.close} />}
      {task.value && <TaskForm s={s} item={task.value.item} onClose={task.close} />}
    </div>
  );
}
