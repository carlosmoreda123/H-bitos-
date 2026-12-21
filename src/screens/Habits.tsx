import { useState } from 'react';
import { State, Habit, areaOf, habitStreak, habitRate, toggleHabit } from '../store';
import { todayKey, lastNDays, dayLetter, fromKey, shortDate, weekStart } from '../dates';
import { Empty, useSheet, areaColor, Section } from '../components/ui';
import { HabitForm } from '../components/forms';

function HabitCard({ s, h, onEdit }: { s: State; h: Habit; onEdit: () => void }) {
  const a = areaOf(s, h.areaId);
  const today = todayKey();
  const week = lastNDays(7);
  const grid = lastNDays(28);
  const streak = habitStreak(h);
  const rate = habitRate(h, 28);
  const thisWeek = h.log.filter((d) => d >= weekStart(today) && d <= today).length;
  const goal = s.goals.find((g) => g.id === h.goalId);
  const color = areaColor(a);

  return (
    <div className="card habit-card">
      <button className="habit-head" onClick={onEdit}>
        <div>
          <div className="row-title">{h.title}</div>
          <div className="row-meta">
            {a?.emoji} {h.perWeek >= 7 ? 'Diario' : `${h.perWeek} veces/semana · ${thisWeek}/${h.perWeek} esta semana`}
            {goal ? ` · ${goal.title}` : ''}
          </div>
        </div>
        <div className="streak" title="Racha actual">
          <span className="streak-n">{streak}</span>
          <span className="streak-l">{h.perWeek >= 7 ? 'días' : 'sem.'}</span>
        </div>
      </button>

      <div className="week-row">
        {week.map((d) => {
          const on = h.log.includes(d);
          return (
            <button key={d} className={`day-dot ${on ? 'on' : ''} ${d === today ? 'today' : ''}`} style={on ? { background: color, borderColor: color } : { borderColor: color }}
              onClick={() => toggleHabit(h.id, d)} aria-pressed={on} aria-label={`${shortDate(d)}: ${on ? 'hecho' : 'pendiente'}`}>
              <span className="dl">{dayLetter(d)}</span>
              <span className="dn">{fromKey(d).getDate()}</span>
            </button>
          );
        })}
      </div>

      <div className="mini-grid" aria-label={`Últimas 4 semanas: cumplimiento ${Math.round(rate * 100)} %`}>
        {grid.map((d) => (
          <span key={d} className="mg-cell" title={`${shortDate(d)}${h.log.includes(d) ? ' ✓' : ''}`}
            style={h.log.includes(d) ? { background: color } : undefined} />
        ))}
        <span className="mg-label">{Math.round(rate * 100)} % en 4 semanas</span>
      </div>
    </div>
  );
}

export default function Habits({ s }: { s: State }) {
  const form = useSheet<{ item?: Habit }>();
  const [showArchived, setShowArchived] = useState(false);
  const active = s.habits.filter((h) => !h.archived);
  const archived = s.habits.filter((h) => h.archived);
  const today = todayKey();
  const dailyDone = active.filter((h) => h.log.includes(today)).length;

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>Hábitos</h1>
        {active.length > 0 && <span className="muted">{dailyDone}/{active.length} hoy</span>}
      </header>

      {active.length === 0 ? (
        <Empty icon="🌱" title="Construye tu sistema" text="Los hábitos pequeños y constantes son los que mueven los objetivos. Empieza con uno que te lleve menos de 5 minutos.">
          <button className="btn primary" onClick={() => form.open({})}>Crear hábito</button>
        </Empty>
      ) : (
        active.map((h) => <HabitCard key={h.id} s={s} h={h} onEdit={() => form.open({ item: h })} />)
      )}

      <p className="muted small tip">Consejo: ancla cada hábito a algo que ya haces. «Después de [rutina actual], haré [hábito]».</p>

      {archived.length > 0 && (
        <Section title={`Archivados (${archived.length})`} action={<button className="link" onClick={() => setShowArchived(!showArchived)}>{showArchived ? 'Ocultar' : 'Mostrar'}</button>}>
          {showArchived && (
            <div className="card list">
              {archived.map((h) => (
                <button key={h.id} className="row" onClick={() => form.open({ item: h })}>
                  <div className="row-main"><div className="row-title">{h.title}</div><div className="row-meta">{h.log.length} veces registrado</div></div>
                  <span className="chev">›</span>
                </button>
              ))}
            </div>
          )}
        </Section>
      )}

      <button className="fab" aria-label="Nuevo hábito" onClick={() => form.open({})}>＋</button>
      {form.value && <HabitForm s={s} item={form.value.item} onClose={form.close} />}
    </div>
  );
}
