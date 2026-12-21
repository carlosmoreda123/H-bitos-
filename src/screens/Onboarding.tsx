import { useState } from 'react';
import { finishOnboarding, uid, Habit } from '../store';
import { todayKey } from '../dates';
import { HABIT_IDEAS } from '../components/forms';
import { loadDemo } from '../demo';

const MAX_START = 3;

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [why, setWhy] = useState('');
  const [habits, setHabits] = useState<string[]>([]);
  const [custom, setCustom] = useState('');

  const toggle = (t: string) =>
    setHabits(habits.includes(t) ? habits.filter((x) => x !== t) : habits.length < MAX_START ? [...habits, t] : habits);

  const finish = () => {
    const g = { id: uid(), title: goal.trim(), why: why.trim(), status: 'active' as const, createdAt: todayKey(), activeSince: todayKey() };
    const hs: Habit[] = habits.map((title, i) => ({ id: uid(), title, goalId: g.id, perWeek: 7, color: i, log: [], createdAt: todayKey() }));
    finishOnboarding(name.trim(), g, hs);
  };

  if (step === 0) {
    return (
      <div className="onboarding">
        <div className="ob-logo" aria-hidden><img src="./icon.svg" alt="" /></div>
        <h1>Norte</h1>
        <p className="ob-lead">Un objetivo. Unos pocos hábitos. Y una guía que te dice cuándo estás listo para más.</p>
        <ul className="ob-list">
          <li><span>🎯</span> Empiezas con un solo objetivo principal</li>
          <li><span>✅</span> Marcas tus hábitos cada día con un toque</li>
          <li><span>🧭</span> La guía te avisa de cuándo añadir… o quitar</li>
        </ul>
        <button className="btn primary block lg" onClick={() => setStep(1)}>Empezar</button>
        <button className="link" onClick={loadDemo}>Ver un ejemplo</button>
        <p className="muted tiny center">Tus datos se guardan solo en este dispositivo.</p>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="onboarding">
        <p className="ob-step">1 de 3</p>
        <h2>¿Cómo te llamas?</h2>
        <input className="ob-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" onKeyDown={(e) => e.key === 'Enter' && setStep(2)} />
        <button className="btn primary block lg" onClick={() => setStep(2)}>Continuar</button>
      </div>
    );
  }

  if (step === 2) {
    return (
      <div className="onboarding">
        <p className="ob-step">2 de 3</p>
        <h2>Tu objetivo principal</h2>
        <p className="muted">Solo uno. Lo que más te importe conseguir en los próximos meses. Ya habrá tiempo para más.</p>
        <input className="ob-input" autoFocus value={goal} onChange={(e) => setGoal(e.target.value)} placeholder="Ej.: Ponerme en forma" />
        <textarea rows={2} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="¿Por qué es importante para ti? (opcional)" />
        <button className="btn primary block lg" disabled={!goal.trim()} onClick={() => setStep(3)}>Continuar</button>
        <button className="link" onClick={() => setStep(1)}>Atrás</button>
      </div>
    );
  }

  const options = [...habits.filter((h) => !HABIT_IDEAS.includes(h)), ...HABIT_IDEAS];
  return (
    <div className="onboarding">
      <p className="ob-step">3 de 3</p>
      <h2>Elige 1-3 hábitos</h2>
      <p className="muted">Pequeñas acciones diarias que te acerquen a «{goal.trim()}». Empieza con pocos: la guía te dirá cuándo añadir más.</p>
      <div className="chips">
        {options.map((t) => (
          <button key={t} className={`chip ${habits.includes(t) ? 'on' : ''}`} onClick={() => toggle(t)} aria-pressed={habits.includes(t)}
            disabled={!habits.includes(t) && habits.length >= MAX_START}>{habits.includes(t) ? '✓ ' : ''}{t}</button>
        ))}
      </div>
      <form className="quick-add" onSubmit={(e) => { e.preventDefault(); const t = custom.trim(); if (t && habits.length < MAX_START && !habits.includes(t)) { setHabits([...habits, t]); setCustom(''); } }}>
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Escribe el tuyo…" />
        <button className="btn sm" type="submit" disabled={!custom.trim() || habits.length >= MAX_START}>Añadir</button>
      </form>
      <p className="muted small">{habits.length}/{MAX_START} elegidos</p>
      <button className="btn primary block lg" disabled={!habits.length} onClick={finish}>Empezar</button>
      <button className="link" onClick={() => setStep(2)}>Atrás</button>
    </div>
  );
}
