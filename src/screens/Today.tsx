import { useMemo } from 'react';
import { State, Habit, activeHabits, mainGoal, toggleHabit, habitStreak, addCheckIn, Load, measureProgress, MAX_HABITS, activeGoals } from '../store';
import { todayKey, longDate, diffDays, lastNDays, weekStart } from '../dates';
import { computeGuidance, VERDICT_META } from '../engine/guide';
import { useSheet, habitColor, Progress } from '../components/ui';
import { HabitForm, GoalForm } from '../components/forms';

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
}

function HabitRow({ h, onEdit }: { h: Habit; onEdit: () => void }) {
  const today = todayKey();
  const done = h.log.includes(today);
  const streak = habitStreak(h);
  const weekDone = h.log.filter((d) => d >= weekStart(today) && d <= today).length;
  const color = habitColor(h);
  return (
    <div className={`habit-row ${done ? 'on' : ''}`} style={{ ['--hc' as string]: color }}>
      <button className="habit-tap" onClick={() => { toggleHabit(h.id); if (!done && navigator.vibrate) navigator.vibrate(12); }} aria-pressed={done} aria-label={`${h.title}: ${done ? 'hecho' : 'pendiente'}`}>
        <span className="hr-check" aria-hidden>{done && <svg viewBox="0 0 16 16"><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>
        <span className="hr-main">
          <span className="hr-title">{h.title}</span>
          <span className="hr-meta">
            {h.perWeek >= 7 ? (streak ? `🔥 ${streak} ${streak === 1 ? 'día' : 'días'} seguidos` : 'Diario') : `${weekDone}/${h.perWeek} esta semana`}
          </span>
        </span>
      </button>
      <button className="icon-btn hr-more" aria-label={`Editar ${h.title}`} onClick={onEdit}>⋯</button>
    </div>
  );
}

export default function Today({ s, goGuide }: { s: State; goGuide: () => void }) {
  const today = todayKey();
  const habitSheet = useSheet<{ item?: Habit }>();
  const goalSheet = useSheet();
  const guide = useMemo(() => computeGuidance(s), [s]);
  const habits = activeHabits(s);
  const goal = mainGoal(s);
  const others = activeGoals(s).filter((g) => g.id !== goal?.id);
  const doneToday = habits.filter((h) => h.log.includes(today)).length;
  const meta = VERDICT_META[guide.verdict];
  const week = lastNDays(7);
  const allDoneDays = week.filter((d) => habits.length > 0 && habits.filter((h) => h.perWeek >= 7).every((h) => h.log.includes(d))).length;

  return (
    <div className="screen">
      <header className="hero">
        <p className="eyebrow">{longDate(today)}</p>
        <h1>{greeting()}{s.settings.name ? `, ${s.settings.name}` : ''}</h1>
      </header>

      {goal ? (
        <button className="card goal-hero" onClick={() => goalSheet.open(true)}>
          <span className="gh-label">Tu objetivo principal · día {diffDays(goal.activeSince, today) + 1}</span>
          <span className="gh-title">{goal.title}</span>
          {goal.why && <span className="gh-why">«{goal.why}»</span>}
          {goal.measure && (
            <span className="gh-measure">
              <Progress value={measureProgress(goal.measure)} label="Progreso" />
              <span className="muted small">{goal.measure.current} / {goal.measure.target} {goal.measure.unit}</span>
            </span>
          )}
          {others.length > 0 && <span className="muted small">+ {others.map((g) => g.title).join(', ')}</span>}
        </button>
      ) : (
        <button className="card goal-hero empty-goal" onClick={goGuide}>
          <span className="gh-title">Elige tu objetivo principal →</span>
        </button>
      )}

      {guide.needsCheckIn && (
        <div className="card checkin">
          <p className="ci-q">¿Cómo sientes la carga esta semana?</p>
          <div className="ci-opts">
            {([['ligera', '🙂 Ligera'], ['bien', '👌 Bien'], ['demasiado', '😮‍💨 Demasiado']] as [Load, string][]).map(([v, l]) => (
              <button key={v} className="btn" onClick={() => addCheckIn(v)}>{l}</button>
            ))}
          </div>
          <p className="muted tiny">La guía lo usa para decirte si añadir o quitar.</p>
        </div>
      )}

      <section className="section">
        <div className="section-head">
          <h3>Hábitos de hoy</h3>
          {habits.length > 0 && <span className={`count ${doneToday === habits.length ? 'all' : ''}`}>{doneToday}/{habits.length}</span>}
        </div>
        {habits.map((h) => <HabitRow key={h.id} h={h} onEdit={() => habitSheet.open({ item: h })} />)}
        {habits.length < MAX_HABITS && (
          <button className="btn block dashed" onClick={() => habitSheet.open({})}>
            + Añadir hábito {!guide.canAddHabit && habits.length > 0 && <span className="muted small">(la guía sugiere esperar)</span>}
          </button>
        )}
        {habits.length > 0 && doneToday === habits.length && <p className="celebrate">✨ ¡Todo hecho hoy!</p>}
        {habits.some((h) => h.perWeek >= 7) && <p className="muted small center">Días completos esta semana: {allDoneDays}/7</p>}
      </section>

      <button className={`guide-card tone-${meta.tone}`} onClick={goGuide}>
        <span className="gc-icon" aria-hidden>{meta.icon}</span>
        <span className="gc-body">
          <span className="gc-label">Tu guía</span>
          <span className="gc-title">{guide.title}</span>
          <span className="gc-text">{guide.text}</span>
        </span>
      </button>

      {habitSheet.value && <HabitForm s={s} item={habitSheet.value.item} onClose={habitSheet.close} />}
      {goalSheet.isOpen && goal && <GoalForm s={s} item={goal} onClose={goalSheet.close} />}
    </div>
  );
}
