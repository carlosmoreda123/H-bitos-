import { useState } from 'react';
import { State, Habit, Goal, activeHabits, activeGoals, habitStreak, habitRate, toggleHabit, consistency, measureProgress, updateMeasure } from '../store';
import { todayKey, lastNDays, dayLetter, fromKey, shortDate, addDays } from '../dates';
import { Section, Progress, habitColor, useSheet, Empty } from '../components/ui';
import { HabitForm } from '../components/forms';

function HabitCard({ h, onEdit }: { h: Habit; onEdit: () => void }) {
  const today = todayKey();
  const color = habitColor(h);
  const streak = habitStreak(h);
  const rate = habitRate(h, 28);
  return (
    <div className="card habit-card">
      <button className="habit-head" onClick={onEdit}>
        <span className="row-title"><span className="dot" style={{ background: color }} /> {h.title}</span>
        <span className="streak"><span className="streak-n">{streak}</span><span className="streak-l">{h.perWeek >= 7 ? 'días' : 'sem.'}</span></span>
      </button>
      <div className="week-row">
        {lastNDays(7).map((d) => {
          const on = h.log.includes(d);
          return (
            <button key={d} className={`day-dot ${on ? 'on' : ''} ${d === today ? 'today' : ''}`} style={on ? { background: color, borderColor: color } : undefined}
              onClick={() => toggleHabit(h.id, d)} aria-pressed={on} aria-label={`${shortDate(d)}: ${on ? 'hecho' : 'pendiente'}`}>
              <span className="dl">{dayLetter(d)}</span><span className="dn">{fromKey(d).getDate()}</span>
            </button>
          );
        })}
      </div>
      <div className="mini-grid" aria-label={`Últimas 4 semanas: ${Math.round(rate * 100)} %`}>
        {lastNDays(28).map((d) => (
          <span key={d} className="mg-cell" title={`${shortDate(d)}${h.log.includes(d) ? ' ✓' : ''}`} style={h.log.includes(d) ? { background: color } : d < h.createdAt ? { opacity: 0.35 } : undefined} />
        ))}
        <span className="mg-label">{Math.round(rate * 100)} % en 4 semanas</span>
      </div>
    </div>
  );
}

function MeasureCard({ g }: { g: Goal }) {
  const m = g.measure!;
  const [val, setVal] = useState(String(m.current));
  const n = Number(val.replace(',', '.'));
  return (
    <div className="card measure-card">
      <div className="goal-top"><span className="goal-title">{g.title}</span><span className="goal-pct">{Math.round(measureProgress(m) * 100)} %</span></div>
      <Progress value={measureProgress(m)} label={g.title} />
      <div className="measure-row">
        <input inputMode="decimal" value={val} onChange={(e) => setVal(e.target.value)} aria-label={`Valor actual en ${m.unit}`} />
        <span className="muted">/ {m.target} {m.unit}</span>
        <button className="btn sm primary" disabled={isNaN(n) || n === m.current} onClick={() => updateMeasure(g.id, n)}>Actualizar</button>
      </div>
    </div>
  );
}

/** Constancia semanal de las últimas 8 semanas (una sola serie). */
function WeeklyBars({ s }: { s: State }) {
  const today = todayKey();
  const weeks = Array.from({ length: 8 }, (_, i) => addDays(today, -7 * (7 - i)));
  const values = weeks.map((end) => consistency(s, 7, end));
  const W = 320, H = 90;
  const bw = W / weeks.length;
  return (
    <svg viewBox={`0 0 ${W} ${H + 16}`} className="wbars" role="img" aria-label="Constancia por semana, últimas 8 semanas">
      <line x1="0" x2={W} y1={H} y2={H} className="axis" />
      {values.map((v, i) => {
        const h = v === null ? 0 : Math.max(2, v * (H - 16));
        const x = i * bw + bw * 0.2;
        const w = bw * 0.6;
        return (
          <g key={weeks[i]}>
            {v !== null && <rect x={x} y={H - h} width={w} height={h} rx={4} className={i === 7 ? 'bar cur' : 'bar'}><title>{`Semana hasta ${shortDate(weeks[i])}: ${Math.round(v * 100)} %`}</title></rect>}
            {v !== null && (i === 7 || i === 0) && <text x={x + w / 2} y={H - h - 4} textAnchor="middle" className="val">{Math.round(v * 100)}%</text>}
            <text x={x + w / 2} y={H + 12} textAnchor="middle" className="tick">{i === 7 ? 'esta' : `-${7 - i}`}</text>
          </g>
        );
      })}
    </svg>
  );
}

export default function ProgressScreen({ s }: { s: State }) {
  const habitSheet = useSheet<{ item: Habit }>();
  const habits = activeHabits(s);
  const paused = s.habits.filter((h) => h.paused);
  const measured = activeGoals(s).filter((g) => g.measure);
  const c14 = consistency(s, 14);

  return (
    <div className="screen">
      <header className="screen-head"><h1>Progreso</h1></header>

      {habits.length === 0 ? (
        <Empty icon="🌱" title="Aún no hay nada que medir" text="Añade un hábito en «Hoy» y márcalo cada día." />
      ) : (
        <div className="card summary">
          <div className="sum-top">
            <div>
              <span className="kpi-label">Constancia (14 días)</span>
              <span className="kpi-value">{c14 === null ? '—' : `${Math.round(c14 * 100)} %`}</span>
            </div>
            <span className="muted small sum-hint">{c14 === null ? 'Vuelve mañana' : c14 >= 0.8 ? 'Excelente' : c14 >= 0.6 ? 'Bien, puedes mejorar' : 'Toca simplificar'}</span>
          </div>
          <WeeklyBars s={s} />
        </div>
      )}

      {measured.length > 0 && (
        <Section title="Objetivos">
          {measured.map((g) => <MeasureCard key={g.id} g={g} />)}
        </Section>
      )}

      {habits.length > 0 && (
        <Section title="Hábitos">
          <p className="muted small">Toca un día para corregirlo si se te olvidó marcarlo.</p>
          {habits.map((h) => <HabitCard key={h.id} h={h} onEdit={() => habitSheet.open({ item: h })} />)}
        </Section>
      )}

      {paused.length > 0 && (
        <Section title="Pausados">
          <div className="card list">
            {paused.map((h) => (
              <button key={h.id} className="row" onClick={() => habitSheet.open({ item: h })}>
                <div className="row-main"><div className="row-title">{h.title}</div><div className="row-meta">{h.log.length} veces registrado</div></div>
                <span className="chev">›</span>
              </button>
            ))}
          </div>
        </Section>
      )}

      {habitSheet.value && <HabitForm s={s} item={habitSheet.value.item} onClose={habitSheet.close} />}
    </div>
  );
}
