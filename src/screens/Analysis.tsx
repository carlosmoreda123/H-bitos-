import { useMemo, useState } from 'react';
import { State, goalProgress, goalExpected, goalPace, areaOf, habitRate, blockMinutes, Review } from '../store';
import { todayKey, addDays, lastNDays, fmtHours, shortDate, dayLetter, fromKey } from '../dates';
import { Insight, computeInsights, LEVEL_META } from '../engine/insights';
import { Section, Progress, PaceBadge, areaColor, Segmented, useSheet, Empty } from '../components/ui';
import Coach from './Coach';
import { ReviewForm } from './Review';

export function InsightCard({ i, onClick, compact }: { i: Insight; onClick?: () => void; compact?: boolean }) {
  const m = LEVEL_META[i.level];
  return (
    <button className={`insight lv-${i.level} ${compact ? 'compact' : ''}`} onClick={onClick}>
      <span className="insight-icon" aria-hidden>{m.icon}</span>
      <span className="insight-body">
        <span className="insight-level">{m.label}</span>
        <span className="insight-title">{i.title}</span>
        {!compact && <span className="insight-text">{i.text}</span>}
      </span>
    </button>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="kpi">
      <span className="kpi-label">{label}</span>
      <span className="kpi-value">{value}</span>
      {sub && <span className="kpi-sub">{sub}</span>}
    </div>
  );
}

/** Barras verticales simples (una serie) con etiqueta al tocar. */
function DailyBars({ days, values, unit }: { days: string[]; values: number[]; unit: string }) {
  const [sel, setSel] = useState<number | null>(null);
  const max = Math.max(1, ...values);
  const W = 320, H = 110, pad = 18;
  const bw = (W - 4) / days.length;
  const barW = Math.max(3, Math.min(22, bw - 2));
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${H + pad}`} role="img" aria-label={`${unit} por día`}>
        <line x1="0" x2={W} y1={H} y2={H} className="axis" />
        {values.map((v, i) => {
          const h = (v / max) * (H - 14);
          const x = 2 + i * bw + (bw - barW) / 2;
          return (
            <g key={days[i]} onClick={() => setSel(sel === i ? null : i)} className="bar-hit">
              <rect x={2 + i * bw} y={0} width={bw} height={H} fill="transparent" />
              {v > 0 && <path d={roundedTop(x, H - h, barW, h, Math.min(4, barW / 2))} className={`bar ${sel === i ? 'sel' : ''}`} />}
              <title>{`${shortDate(days[i])}: ${v} ${unit}`}</title>
              {(days.length <= 7 || i % 5 === 0 || i === days.length - 1) && (
                <text x={2 + i * bw + bw / 2} y={H + 13} textAnchor="middle" className="tick">
                  {days.length <= 7 ? dayLetter(days[i]) : fromKey(days[i]).getDate()}
                </text>
              )}
            </g>
          );
        })}
        {sel !== null && (
          <text x={Math.min(W - 40, Math.max(40, 2 + sel * bw + bw / 2))} y={10} textAnchor="middle" className="val">
            {shortDate(days[sel])}: {values[sel]}
          </text>
        )}
      </svg>
    </div>
  );
}

function roundedTop(x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, h);
  return `M${x},${y + h} V${y + rr} Q${x},${y} ${x + rr},${y} H${x + w - rr} Q${x + w},${y} ${x + w},${y + rr} V${y + h} Z`;
}

export default function Analysis({ s, onInsight }: { s: State; onInsight: (i: Insight) => void }) {
  const [period, setPeriod] = useState<7 | 30>(7);
  const review = useSheet<{ item?: Review }>();
  const [openReview, setOpenReview] = useState<string | null>(null);
  const [allInsights, setAllInsights] = useState(false);
  const today = todayKey();
  const days = lastNDays(period);
  const from = days[0];
  const prevFrom = addDays(from, -period);

  const insights = useMemo(() => computeInsights(s), [s]);

  const stats = useMemo(() => {
    const doneTasks = s.tasks.filter((t) => t.done && t.doneAt && t.doneAt >= from && t.doneAt <= today);
    const prevTasks = s.tasks.filter((t) => t.done && t.doneAt && t.doneAt >= prevFrom && t.doneAt < from).length;
    const blocks = s.blocks.filter((b) => b.date >= from && b.date <= today);
    const pastBlocks = blocks.filter((b) => b.date < today || b.done);
    const doneBlocks = blocks.filter((b) => b.done);
    const doneMin = doneBlocks.reduce((n, b) => n + blockMinutes(b), 0);
    const habits = s.habits.filter((h) => !h.archived);
    const habitAvg = habits.length ? habits.reduce((n, h) => n + habitRate(h, period), 0) / habits.length : null;
    const active = s.goals.filter((g) => g.status === 'active');
    const dated = active.filter((g) => g.deadline);
    const onTrack = dated.filter((g) => ['ahead', 'ontrack'].includes(goalPace(s, g))).length;

    const byArea = s.areas.map((a) => ({
      a,
      done: doneBlocks.filter((b) => b.areaId === a.id).reduce((n, b) => n + blockMinutes(b), 0),
      planned: blocks.filter((b) => b.areaId === a.id).reduce((n, b) => n + blockMinutes(b), 0),
    }));
    const noArea = doneBlocks.filter((b) => !b.areaId || !areaOf(s, b.areaId)).reduce((n, b) => n + blockMinutes(b), 0);
    const perDay = days.map((d) => doneTasks.filter((t) => t.doneAt === d).length);

    return { doneTasks: doneTasks.length, prevTasks, pastBlocks, doneBlocks, doneMin, habitAvg, active, dated, onTrack, byArea, noArea, perDay, habits };
  }, [s, period, from, prevFrom, today, days]);

  const delta = stats.doneTasks - stats.prevTasks;
  const maxArea = Math.max(1, ...stats.byArea.map((x) => x.done), stats.noArea);
  const reviews = [...s.reviews].sort((a, b) => b.weekStart.localeCompare(a.weekStart));

  return (
    <div className="screen">
      <header className="screen-head">
        <h1>Análisis</h1>
        <Segmented<7 | 30> value={period} onChange={setPeriod} options={[{ value: 7, label: '7 días' }, { value: 30, label: '30 días' }]} />
      </header>

      <div className="kpis">
        <Kpi label="Tareas hechas" value={String(stats.doneTasks)} sub={`${delta >= 0 ? '+' : ''}${delta} vs. periodo anterior`} />
        <Kpi label="Tiempo cumplido" value={fmtHours(stats.doneMin)} sub={stats.pastBlocks.length ? `${Math.round((stats.doneBlocks.length / stats.pastBlocks.length) * 100)} % de bloques cumplidos` : 'Sin bloques'} />
        <Kpi label="Hábitos" value={stats.habitAvg === null ? '—' : `${Math.round(stats.habitAvg * 100)} %`} sub="de cumplimiento" />
        <Kpi label="Objetivos en camino" value={stats.dated.length ? `${stats.onTrack}/${stats.dated.length}` : '—'} sub={stats.dated.length ? 'con fecha límite' : 'añade fechas límite'} />
      </div>

      <Section title="Recomendaciones">
        {insights.length ? (
          <div className="insight-stack">
            {(allInsights ? insights : insights.slice(0, 4)).map((i) => <InsightCard key={i.id} i={i} onClick={() => onInsight(i)} />)}
            {insights.length > 4 && (
              <button className="link" onClick={() => setAllInsights(!allInsights)}>{allInsights ? 'Ver menos' : `Ver las ${insights.length - 4} restantes`}</button>
            )}
          </div>
        ) : <p className="muted small">Todo en orden. Sigue así.</p>}
      </Section>

      <Coach s={s} />

      <Section title="¿A dónde va tu tiempo?">
        {stats.doneMin + stats.noArea > 0 ? (
          <div className="card hbars">
            {[...stats.byArea].sort((x, y) => y.done - x.done).map(({ a, done, planned }) => (
              <div key={a.id} className="hbar" title={`${a.name}: ${fmtHours(done)} cumplidas de ${fmtHours(planned)} planificadas`}>
                <div className="hbar-label"><span>{a.emoji} {a.name}</span><span className="hbar-val">{fmtHours(done)}{stats.doneMin ? ` · ${Math.round((done / stats.doneMin) * 100)} %` : ''}</span></div>
                <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(done / maxArea) * 100}%`, background: areaColor(a) }} /></div>
              </div>
            ))}
            {stats.noArea > 0 && (
              <div className="hbar">
                <div className="hbar-label"><span>Sin área</span><span className="hbar-val">{fmtHours(stats.noArea)}</span></div>
                <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(stats.noArea / maxArea) * 100}%`, background: 'var(--muted)' }} /></div>
              </div>
            )}
            <p className="muted small">Cuenta los bloques de agenda marcados como cumplidos.</p>
          </div>
        ) : (
          <Empty icon="⏱️" title="Aún no hay tiempo registrado" text="Reserva bloques en la agenda de «Hoy» y márcalos al cumplirlos para ver tu distribución." />
        )}
      </Section>

      <Section title="Tareas completadas por día">
        <div className="card"><DailyBars days={days} values={stats.perDay} unit="tareas" /></div>
      </Section>

      {stats.active.length > 0 && (
        <Section title="Objetivos: avance frente a lo esperado">
          <div className="card list-pad">
            {stats.active.map((g) => (
              <div key={g.id} className="goal-line">
                <div className="goal-top"><span className="goal-title sm">{g.title}</span><PaceBadge pace={goalPace(s, g)} /></div>
                <Progress value={goalProgress(s, g)} expected={goalExpected(g)} color={areaColor(areaOf(s, g.areaId))} label={g.title} />
              </div>
            ))}
            <p className="muted small legend-line"><span className="legend-tick" /> marca dónde deberías ir hoy según la fecha límite.</p>
          </div>
        </Section>
      )}

      {stats.habits.length > 0 && (
        <Section title="Constancia en hábitos">
          <div className="card hbars">
            {stats.habits.map((h) => {
              const r = habitRate(h, period);
              return (
                <div key={h.id} className="hbar">
                  <div className="hbar-label"><span>{h.title}</span><span className="hbar-val">{Math.round(r * 100)} %</span></div>
                  <div className="hbar-track"><div className="hbar-fill" style={{ width: `${r * 100}%`, background: areaColor(areaOf(s, h.areaId)) }} /></div>
                </div>
              );
            })}
          </div>
        </Section>
      )}

      <Section title="Revisión semanal" action={<button className="link" onClick={() => review.open({})}>+ Nueva</button>}>
        {reviews.length === 0 ? (
          <Empty icon="🧭" title="Haz tu primera revisión" text="Cada semana, 15 minutos para mirar atrás y decidir el foco de la siguiente.">
            <button className="btn primary" onClick={() => review.open({})}>Empezar revisión</button>
          </Empty>
        ) : (
          <div className="card list">
            {reviews.slice(0, 8).map((r) => (
              <div key={r.id} className="review-item">
                <button className="row" onClick={() => setOpenReview(openReview === r.id ? null : r.id)}>
                  <div className="row-main">
                    <div className="row-title">Semana del {shortDate(r.weekStart)}</div>
                    <div className="row-meta">Energía {r.energy}/10{r.focus ? ` · Foco: ${r.focus.slice(0, 50)}` : ''}</div>
                  </div>
                  <span className="chev">{openReview === r.id ? '⌃' : '⌄'}</span>
                </button>
                {openReview === r.id && (
                  <div className="review-body">
                    {r.wins && <p><strong>Logros:</strong> {r.wins}</p>}
                    {r.challenges && <p><strong>Dificultades:</strong> {r.challenges}</p>}
                    {r.lessons && <p><strong>Aprendizajes:</strong> {r.lessons}</p>}
                    {r.focus && <p><strong>Foco:</strong> {r.focus}</p>}
                    <p className="muted small">{Object.entries(r.ratings).map(([id, v]) => `${areaOf(s, id)?.name ?? '?'} ${v}`).join(' · ')}</p>
                    <button className="btn sm" onClick={() => review.open({ item: r })}>Editar</button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </Section>

      {review.value && <ReviewForm s={s} item={review.value.item} onClose={review.close} />}
    </div>
  );
}
