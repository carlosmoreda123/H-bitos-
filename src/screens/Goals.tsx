import { useState } from 'react';
import {
  State, Goal, Area, goalProgress, goalExpected, goalPace, areaOf, projectTasks, updateGoalValue, habitRate, goalTasks,
} from '../store';
import { shortDate, diffDays, todayKey } from '../dates';
import { Section, Progress, PaceBadge, Empty, Sheet, useSheet, areaColor, closeSheets, Field } from '../components/ui';
import { GoalForm, AreaForm, ProjectForm, HabitForm } from '../components/forms';

const fmt = (n: number) => (Math.round(n * 100) / 100).toLocaleString('es-ES');

export function GoalCard({ s, g, onOpen }: { s: State; g: Goal; onOpen: () => void }) {
  const a = areaOf(s, g.areaId);
  const p = goalProgress(s, g);
  const e = goalExpected(g);
  const ts = g.kind === 'tareas' ? goalTasks(s, g.id) : [];
  return (
    <button className="card goal-card" onClick={onOpen}>
      <div className="goal-top">
        <span className="goal-title">{g.title}</span>
        <span className="goal-pct">{Math.round(p * 100)} %</span>
      </div>
      <Progress value={p} expected={g.status === 'active' ? e : null} color={areaColor(a)} label={g.title} />
      <div className="goal-bottom">
        <span className="muted small">
          {g.kind === 'numero' ? `${fmt(g.current)} / ${fmt(g.target)} ${g.unit}` : `${ts.filter((t) => t.done).length}/${ts.length} tareas`}
          {g.deadline && g.status === 'active' ? ` · ${diffDays(todayKey(), g.deadline) >= 0 ? `quedan ${diffDays(todayKey(), g.deadline)} d` : shortDate(g.deadline)}` : ''}
        </span>
        <PaceBadge pace={goalPace(s, g)} />
      </div>
    </button>
  );
}

function GoalDetail({ s, g, onClose }: { s: State; g: Goal; onClose: () => void }) {
  const edit = useSheet();
  const newProject = useSheet();
  const newHabit = useSheet();
  const [val, setVal] = useState(String(g.current));
  const a = areaOf(s, g.areaId);
  const p = goalProgress(s, g);
  const e = goalExpected(g);
  const projects = s.projects.filter((pr) => pr.goalId === g.id);
  const habits = s.habits.filter((h) => h.goalId === g.id && !h.archived);
  const step = Math.abs(g.target - g.start) >= 50 ? Math.round(Math.abs(g.target - g.start) / 20) : 1;
  const dir = g.target >= g.start ? 1 : -1;
  const n = Number(val.replace(',', '.'));

  return (
    <Sheet title={g.title} onClose={onClose} actions={<button className="btn sm" onClick={() => edit.open(true)}>Editar</button>}>
      <div className="detail-head">
        <span className="area-tag"><span className="dot" style={{ background: areaColor(a) }} />{a?.emoji} {a?.name}</span>
        <PaceBadge pace={goalPace(s, g)} />
      </div>
      <div className="big-number">{Math.round(p * 100)}<span> %</span></div>
      <Progress value={p} expected={g.status === 'active' ? e : null} color={areaColor(a)} label="Progreso" />
      <p className="muted small">
        {e !== null && g.status === 'active' && `Esperado a día de hoy: ${Math.round(e * 100)} % · `}
        {g.deadline ? `Fecha límite: ${shortDate(g.deadline)}` : 'Sin fecha límite'}
      </p>
      {g.why && <blockquote className="why">«{g.why}»</blockquote>}

      {g.kind === 'numero' && g.status !== 'done' && (
        <Section title="Actualizar progreso">
          <div className="stepper">
            <button className="btn" onClick={() => setVal(String(Math.round((n - step * dir) * 100) / 100))}>−{step}</button>
            <Field label={`Valor actual (${g.unit || 'unidades'})`}>
              <input inputMode="decimal" value={val} onChange={(ev) => setVal(ev.target.value)} />
            </Field>
            <button className="btn" onClick={() => setVal(String(Math.round((n + step * dir) * 100) / 100))}>+{step}</button>
          </div>
          <button className="btn primary block" disabled={isNaN(n) || n === g.current} onClick={() => updateGoalValue(g.id, n)}>Guardar progreso</button>
          {g.updates.length > 0 && (
            <div className="history">
              {[...g.updates].reverse().slice(0, 6).map((u) => (
                <div key={u.date} className="history-row"><span>{shortDate(u.date)}</span><span>{fmt(u.value)} {g.unit}</span></div>
              ))}
            </div>
          )}
        </Section>
      )}

      <Section title="Proyectos" action={<button className="link" onClick={() => newProject.open(true)}>+ Proyecto</button>}>
        {projects.length ? (
          <div className="card list">
            {projects.map((pr) => {
              const ts = projectTasks(s, pr.id);
              const d = ts.filter((t) => t.done).length;
              return (
                <div key={pr.id} className="row">
                  <div className="row-main">
                    <div className="row-title">{pr.title}{pr.status === 'done' ? ' ✓' : ''}</div>
                    <div className="row-meta">{d}/{ts.length} tareas · siguiente: {ts.find((t) => !t.done)?.title ?? '—'}</div>
                  </div>
                </div>
              );
            })}
          </div>
        ) : <p className="muted small">Divide el objetivo en proyectos con tareas concretas.</p>}
      </Section>

      <Section title="Hábitos que lo impulsan" action={<button className="link" onClick={() => newHabit.open(true)}>+ Hábito</button>}>
        {habits.length ? (
          <div className="card list">
            {habits.map((h) => (
              <div key={h.id} className="row"><div className="row-main"><div className="row-title">{h.title}</div><div className="row-meta">Cumplimiento 14 días: {Math.round(habitRate(h, 14) * 100)} %</div></div></div>
            ))}
          </div>
        ) : <p className="muted small">Un hábito diario o semanal hace avanzar el objetivo sin depender de la motivación.</p>}
      </Section>

      {edit.isOpen && <GoalForm s={s} item={g} onClose={edit.close} onDeleted={() => closeSheets(2)} />}
      {newProject.isOpen && <ProjectForm s={s} defaults={{ goalId: g.id, areaId: g.areaId }} onClose={newProject.close} />}
      {newHabit.isOpen && <HabitForm s={s} defaults={{ goalId: g.id, areaId: g.areaId }} onClose={newHabit.close} />}
    </Sheet>
  );
}

function AreasSheet({ s, onClose }: { s: State; onClose: () => void }) {
  const form = useSheet<{ item?: Area }>();
  return (
    <Sheet title="Áreas de vida" onClose={onClose} actions={<button className="btn primary sm" onClick={() => form.open({})}>Añadir</button>}>
      <p className="muted small">Las áreas son los grandes ámbitos de tu vida. Te ayudan a ver si estás dedicando energía a lo que te importa.</p>
      <div className="card list">
        {s.areas.map((a) => (
          <button key={a.id} className="row" onClick={() => form.open({ item: a })}>
            <span className="dot lg" style={{ background: areaColor(a) }} />
            <div className="row-main"><div className="row-title">{a.emoji} {a.name}</div>
              <div className="row-meta">{s.goals.filter((g) => g.areaId === a.id && g.status === 'active').length} objetivos activos · {s.habits.filter((h) => h.areaId === a.id && !h.archived).length} hábitos</div>
            </div>
            <span className="chev">›</span>
          </button>
        ))}
      </div>
      {form.value && <AreaForm s={s} item={form.value.item} onClose={form.close} />}
    </Sheet>
  );
}

export default function Goals({ s }: { s: State }) {
  const [filter, setFilter] = useState<string>('all');
  const [showClosed, setShowClosed] = useState(false);
  const detail = useSheet<string>();
  const create = useSheet();
  const areas = useSheet();

  const visibleAreas = s.areas.filter((a) => filter === 'all' || a.id === filter);
  const active = s.goals.filter((g) => g.status === 'active');
  const closed = s.goals.filter((g) => g.status !== 'active' && (filter === 'all' || g.areaId === filter));
  const current = s.goals.find((g) => g.id === detail.value);

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>Objetivos</h1>
        <button className="btn sm" onClick={() => areas.open(true)}>Áreas</button>
      </header>

      <div className="chips scroll">
        <button className={`chip ${filter === 'all' ? 'on' : ''}`} onClick={() => setFilter('all')}>Todas</button>
        {s.areas.map((a) => (
          <button key={a.id} className={`chip ${filter === a.id ? 'on' : ''}`} onClick={() => setFilter(a.id)}>
            <span className="dot" style={{ background: areaColor(a) }} />{a.emoji} {a.name}
          </button>
        ))}
      </div>

      {active.length === 0 && (
        <Empty icon="🎯" title="Aún no tienes objetivos" text="Piensa en qué quieres haber logrado dentro de 3 meses. Un buen objetivo es concreto, medible y tiene fecha.">
          <button className="btn primary" onClick={() => create.open(true)}>Crear mi primer objetivo</button>
        </Empty>
      )}

      {visibleAreas.map((a) => {
        const goals = active.filter((g) => g.areaId === a.id);
        if (!goals.length && filter === 'all') return null;
        return (
          <Section key={a.id} title={`${a.emoji} ${a.name}`}>
            {goals.length ? goals.map((g) => <GoalCard key={g.id} s={s} g={g} onOpen={() => detail.open(g.id)} />) : <p className="muted small">Sin objetivos activos en esta área.</p>}
          </Section>
        );
      })}

      {closed.length > 0 && (
        <Section title={`Pausados y logrados (${closed.length})`} action={<button className="link" onClick={() => setShowClosed(!showClosed)}>{showClosed ? 'Ocultar' : 'Mostrar'}</button>}>
          {showClosed && closed.map((g) => <GoalCard key={g.id} s={s} g={g} onOpen={() => detail.open(g.id)} />)}
        </Section>
      )}

      <button className="fab" aria-label="Nuevo objetivo" onClick={() => create.open(true)}>＋</button>
      {current && <GoalDetail s={s} g={current} onClose={detail.close} />}
      {create.isOpen && <GoalForm s={s} defaults={filter !== 'all' ? { areaId: filter } : undefined} onClose={create.close} />}
      {areas.isOpen && <AreasSheet s={s} onClose={areas.close} />}
    </div>
  );
}
