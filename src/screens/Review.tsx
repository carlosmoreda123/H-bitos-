import { useState } from 'react';
import { State, Review, uid, upsert, remove, blockMinutes, habitRate } from '../store';
import { todayKey, weekStart, addDays, shortDate, fmtHours } from '../dates';
import { Sheet, Field, confirmDelete } from '../components/ui';

export function ReviewForm({ s, item, onClose }: { s: State; item?: Review; onClose: () => void }) {
  const today = todayKey();
  const ws = weekStart(today);
  const prev = [...s.reviews].sort((a, b) => b.weekStart.localeCompare(a.weekStart))[0];
  const [r, setR] = useState<Review>(
    item ?? {
      id: uid(), weekStart: ws, createdAt: today, wins: '', challenges: '', lessons: '', focus: '', energy: 6,
      ratings: Object.fromEntries(s.areas.map((a) => [a.id, prev?.ratings[a.id] ?? 6])),
    },
  );
  const set = (p: Partial<Review>) => setR({ ...r, ...p });

  const from = r.weekStart;
  const to = addDays(from, 6);
  const tasks = s.tasks.filter((t) => t.done && t.doneAt && t.doneAt >= from && t.doneAt <= to).length;
  const blocks = s.blocks.filter((b) => b.date >= from && b.date <= to);
  const doneMin = blocks.filter((b) => b.done).reduce((n, b) => n + blockMinutes(b), 0);
  const habits = s.habits.filter((h) => !h.archived);
  const habitAvg = habits.length ? Math.round((habits.reduce((n, h) => n + habitRate(h, 7), 0) / habits.length) * 100) : null;

  const save = () => {
    upsert('reviews', r);
    onClose();
  };

  return (
    <Sheet title={`Revisión · semana del ${shortDate(r.weekStart)}`} onClose={onClose} actions={<button className="btn primary sm" onClick={save}>Guardar</button>}>
      <div className="review-summary">
        <div><strong>{tasks}</strong><span>tareas hechas</span></div>
        <div><strong>{fmtHours(doneMin)}</strong><span>tiempo cumplido</span></div>
        <div><strong>{habitAvg === null ? '—' : `${habitAvg} %`}</strong><span>hábitos</span></div>
      </div>
      {prev && prev.id !== r.id && prev.focus && <p className="hint-box">Tu foco previsto era: <strong>{prev.focus}</strong>. ¿Lo cumpliste?</p>}

      <Field label="1. ¿Qué salió bien esta semana?">
        <textarea rows={3} value={r.wins} onChange={(e) => set({ wins: e.target.value })} placeholder="Logros, avances, momentos buenos…" />
      </Field>
      <Field label="2. ¿Qué no salió como esperabas?">
        <textarea rows={3} value={r.challenges} onChange={(e) => set({ challenges: e.target.value })} placeholder="Obstáculos, distracciones, lo que se quedó sin hacer…" />
      </Field>
      <Field label="3. ¿Qué aprendiste o cambiarías?">
        <textarea rows={2} value={r.lessons} onChange={(e) => set({ lessons: e.target.value })} />
      </Field>

      <Field label={`4. Nivel de energía: ${r.energy}/10`}>
        <input type="range" min={1} max={10} value={r.energy} onChange={(e) => set({ energy: Number(e.target.value) })} />
      </Field>

      <div className="field">
        <span className="field-label">5. Satisfacción por área (1-10)</span>
        {s.areas.map((a) => (
          <div key={a.id} className="rating-row">
            <span>{a.emoji} {a.name}</span>
            <input type="range" min={1} max={10} value={r.ratings[a.id] ?? 6} onChange={(e) => set({ ratings: { ...r.ratings, [a.id]: Number(e.target.value) } })} aria-label={`Satisfacción con ${a.name}`} />
            <span className="rating-val">{r.ratings[a.id] ?? 6}</span>
          </div>
        ))}
      </div>

      <Field label="6. ¿Cuál es tu foco para la próxima semana?" hint="Una a tres prioridades. Menos es más.">
        <textarea rows={2} value={r.focus} onChange={(e) => set({ focus: e.target.value })} placeholder="Ej.: terminar el informe, 3 entrenos, cena con amigos" />
      </Field>
      {item && <button className="btn danger block" onClick={() => { if (confirmDelete('esta revisión')) { remove('reviews', r.id); onClose(); } }}>Eliminar revisión</button>}
    </Sheet>
  );
}
