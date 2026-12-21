import { useMemo, useState } from 'react';
import { State, Task, Block, toggleTask, toggleHabit, patch, blockMinutes, areaOf, habitStreak } from '../store';
import { todayKey, addDays, longDate, shortDate, toMinutes, pad, fmtMinutes, fromKey, weekStart, lastNDays } from '../dates';
import { Insight, computeInsights } from '../engine/insights';
import { Section, Check, Empty, useSheet, areaColor } from '../components/ui';
import { TaskForm, BlockForm } from '../components/forms';
import { InsightCard } from './Analysis';

function greeting() {
  const h = new Date().getHours();
  return h < 6 ? 'Buenas noches' : h < 13 ? 'Buenos días' : h < 21 ? 'Buenas tardes' : 'Buenas noches';
}

const toHHMM = (m: number) => `${pad(Math.floor(m / 60) % 24)}:${pad(m % 60)}`;

/** Primer hueco libre de `len` minutos en un día, desde ahora (si es hoy) o desde el inicio del día. */
export function nextFreeSlot(s: State, date: string, len = 60): { start: string; end: string } {
  const dayStart = toMinutes(s.settings.dayStart);
  const dayEnd = toMinutes(s.settings.dayEnd);
  let from = dayStart;
  if (date === todayKey()) {
    const now = new Date();
    from = Math.max(dayStart, Math.ceil((now.getHours() * 60 + now.getMinutes()) / 15) * 15);
  }
  const busy = s.blocks
    .filter((b) => b.date === date)
    .map((b) => [toMinutes(b.start), toMinutes(b.end)] as const)
    .sort((a, b) => a[0] - b[0]);
  let t = from;
  for (const [a, b] of busy) {
    if (a - t >= len) break;
    if (b > t) t = b;
  }
  t = Math.min(t, Math.max(dayStart, dayEnd - len), 23 * 60);
  return { start: toHHMM(t), end: toHHMM(Math.min(t + len, 23 * 60 + 59)) };
}

export function TaskRow({ s, t, onOpen, hideProject }: { s: State; t: Task; onOpen: (t: Task) => void; hideProject?: boolean }) {
  const project = s.projects.find((p) => p.id === t.projectId);
  const area = areaOf(s, t.areaId ?? project?.areaId);
  const today = todayKey();
  return (
    <div className={`row task ${t.done ? 'done' : ''}`} onClick={() => onOpen(t)}>
      <Check checked={t.done} onChange={() => toggleTask(t.id)} label={`Completar ${t.title}`} color={area ? areaColor(area) : undefined} />
      <div className="row-main">
        <div className="row-title">{t.title}</div>
        <div className="row-meta">
          {t.priority === 1 && <span className="prio">● Alta</span>}
          {t.due && <span className={!t.done && t.due < today ? 'overdue' : ''}>{shortDate(t.due)}</span>}
          {t.estimate ? <span>{fmtMinutes(t.estimate)}</span> : null}
          {project && !hideProject && <span>{project.title}</span>}
          {!project && area && <span>{area.name}</span>}
        </div>
      </div>
    </div>
  );
}

export default function Today({ s, onInsight, go }: { s: State; onInsight: (i: Insight) => void; go: (tab: 'analisis' | 'habitos' | 'proyectos') => void }) {
  const today = todayKey();
  const [day, setDay] = useState(today);
  const taskSheet = useSheet<{ item?: Task; due?: string }>();
  const blockSheet = useSheet<{ item?: Block; defaults?: Partial<Block> }>();

  const insights = useMemo(() => computeInsights(s), [s]);
  const top = insights.filter((i) => i.level !== 'logro').slice(0, 2);
  const win = insights.find((i) => i.level === 'logro');

  const priorities = useMemo(() => {
    const list = s.tasks.filter((t) => {
      if (t.done) return t.doneAt === day && t.due !== undefined && t.due <= day;
      return (t.due && t.due <= day) || (!t.due && t.priority === 1);
    });
    return list.sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? '9').localeCompare(b.due ?? '9') || a.priority - b.priority).slice(0, 8);
  }, [s.tasks, day]);

  const habits = s.habits.filter((h) => !h.archived);
  const blocks = s.blocks.filter((b) => b.date === day).sort((a, b) => a.start.localeCompare(b.start));
  const planned = blocks.reduce((n, b) => n + blockMinutes(b), 0);
  const dayLen = toMinutes(s.settings.dayEnd) - toMinutes(s.settings.dayStart);
  const nowMin = new Date().getHours() * 60 + new Date().getMinutes();

  const addBlock = (defaults?: Partial<Block>) => blockSheet.open({ defaults: { date: day, ...nextFreeSlot(s, day), ...defaults } });

  return (
    <div className="screen">
      <header className="hero">
        <p className="eyebrow">{longDate(today)}</p>
        <h1>{greeting()}{s.settings.name ? `, ${s.settings.name}` : ''}</h1>
      </header>

      {top.length > 0 && (
        <div className="insight-stack">
          {top.map((i) => <InsightCard key={i.id} i={i} onClick={() => onInsight(i)} compact />)}
          {win && <InsightCard i={win} onClick={() => onInsight(win)} compact />}
          {insights.length > 3 && <button className="link" onClick={() => go('analisis')}>Ver las {insights.length} recomendaciones →</button>}
        </div>
      )}

      <Section title={day === today ? 'Prioridades de hoy' : `Prioridades · ${shortDate(day)}`} action={<button className="link" onClick={() => taskSheet.open({ due: day })}>+ Tarea</button>}>
        {priorities.length ? (
          <div className="card list">{priorities.map((t) => <TaskRow key={t.id} s={s} t={t} onOpen={(item) => taskSheet.open({ item })} />)}</div>
        ) : (
          <Empty icon="☀️" title="Nada urgente para este día" text="Elige una tarea importante de tus proyectos o añade una nueva.">
            <button className="btn sm" onClick={() => go('proyectos')}>Ver proyectos</button>
          </Empty>
        )}
      </Section>

      {habits.length > 0 && day === today && (
        <Section title="Hábitos de hoy" action={<button className="link" onClick={() => go('habitos')}>Ver todos</button>}>
          <div className="habit-chips">
            {habits.map((h) => {
              const done = h.log.includes(today);
              const a = areaOf(s, h.areaId);
              const streak = habitStreak(h);
              const weekDone = lastNDays(7).filter((d) => d >= weekStart(today) && h.log.includes(d)).length;
              return (
                <button key={h.id} className={`habit-chip ${done ? 'on' : ''}`} style={{ ['--hc' as string]: areaColor(a) }} onClick={() => toggleHabit(h.id)} aria-pressed={done}>
                  <span className="hc-check" aria-hidden>{done ? '✓' : ''}</span>
                  <span className="hc-title">{h.title}</span>
                  <span className="hc-meta">{h.perWeek >= 7 ? (streak ? `🔥 ${streak}` : '') : `${weekDone}/${h.perWeek} sem`}</span>
                </button>
              );
            })}
          </div>
        </Section>
      )}

      <Section
        title="Agenda"
        action={
          <div className="day-nav">
            <button className="icon-btn" aria-label="Día anterior" onClick={() => setDay(addDays(day, -1))}>‹</button>
            <button className="link" onClick={() => setDay(today)}>{shortDate(day)}</button>
            <button className="icon-btn" aria-label="Día siguiente" onClick={() => setDay(addDays(day, 1))}>›</button>
          </div>
        }
      >
        <p className="muted small">
          {fmtMinutes(planned)} reservadas de {fmtMinutes(dayLen)} · {fromKey(day).getDay() % 6 === 0 ? 'fin de semana' : 'día laborable'}
        </p>
        {blocks.length ? (
          <div className="timeline">
            {blocks.map((b) => {
              const a = areaOf(s, b.areaId);
              const isNow = day === today && toMinutes(b.start) <= nowMin && nowMin < toMinutes(b.end);
              return (
                <div key={b.id} className={`tl-item ${b.done ? 'done' : ''} ${isNow ? 'now' : ''}`} onClick={() => blockSheet.open({ item: b })}>
                  <div className="tl-time">{b.start}<span>{b.end}</span></div>
                  <div className="tl-bar" style={{ background: areaColor(a) }} />
                  <div className="tl-body">
                    <div className="row-title">{b.title}</div>
                    <div className="row-meta">{fmtMinutes(blockMinutes(b))}{a ? ` · ${a.name}` : ''}{isNow ? ' · ahora' : ''}</div>
                  </div>
                  <Check checked={b.done} onChange={() => {
                    patch('blocks', b.id, { done: !b.done });
                    if (!b.done && b.taskId) {
                      const t = s.tasks.find((x) => x.id === b.taskId);
                      if (t && !t.done && window.confirm(`¿Marcar también la tarea «${t.title}» como hecha?`)) toggleTask(t.id);
                    }
                  }} label={`Bloque ${b.title} cumplido`} color={a ? areaColor(a) : undefined} />
                </div>
              );
            })}
          </div>
        ) : (
          <Empty icon="🗓️" title="Sin bloques de tiempo" text="Reservar tiempo para lo importante es la forma más fiable de que ocurra." />
        )}
        <button className="btn block" onClick={() => addBlock()}>+ Reservar tiempo ({nextFreeSlot(s, day).start})</button>
      </Section>

      <button className="fab" aria-label="Nueva tarea" onClick={() => taskSheet.open({ due: day })}>＋</button>

      {taskSheet.value && <TaskForm s={s} item={taskSheet.value.item} defaults={{ due: taskSheet.value.due }} onClose={taskSheet.close} />}
      {blockSheet.value && <BlockForm s={s} item={blockSheet.value.item} defaults={blockSheet.value.defaults} onClose={blockSheet.close} />}
    </div>
  );
}

