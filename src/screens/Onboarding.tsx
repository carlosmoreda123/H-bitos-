import { useState } from 'react';
import { DEFAULT_AREAS, finishOnboarding } from '../store';
import { loadDemo } from '../demo';

export default function Onboarding() {
  const [step, setStep] = useState(0);
  const [name, setName] = useState('');
  const [areas, setAreas] = useState(DEFAULT_AREAS.map((a) => ({ ...a, on: true })));
  const [custom, setCustom] = useState('');

  if (step === 0) {
    return (
      <div className="onboarding">
        <div className="ob-logo" aria-hidden><img src="./icon.svg" alt="" /></div>
        <h1>Norte</h1>
        <p className="ob-lead">Tus objetivos, proyectos, hábitos y tiempo en un solo lugar, con recomendaciones para organizar tu vida.</p>
        <ul className="ob-list">
          <li><span>🎯</span> Define objetivos medibles por áreas de vida</li>
          <li><span>📁</span> Divídelos en proyectos y tareas</li>
          <li><span>🌱</span> Construye hábitos con rachas</li>
          <li><span>🗓️</span> Reserva tiempo y revisa tu semana</li>
          <li><span>💡</span> Recibe análisis y consejos (también con IA)</li>
        </ul>
        <button className="btn primary block lg" onClick={() => setStep(1)}>Empezar</button>
        <button className="link" onClick={loadDemo}>Probar con datos de ejemplo</button>
        <p className="muted tiny center">Tus datos se guardan solo en este dispositivo.</p>
      </div>
    );
  }

  if (step === 1) {
    return (
      <div className="onboarding">
        <h2>¿Cómo te llamas?</h2>
        <input className="ob-input" autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Tu nombre" onKeyDown={(e) => e.key === 'Enter' && setStep(2)} />
        <button className="btn primary block lg" onClick={() => setStep(2)}>Continuar</button>
      </div>
    );
  }

  const selected = areas.filter((a) => a.on);
  return (
    <div className="onboarding">
      <h2>Tus áreas de vida</h2>
      <p className="muted">Elige los ámbitos que quieres cuidar. Podrás cambiarlos después.</p>
      <div className="ob-areas">
        {areas.map((a, i) => (
          <button key={a.name + i} className={`ob-area ${a.on ? 'on' : ''}`} aria-pressed={a.on}
            onClick={() => setAreas(areas.map((x, j) => (j === i ? { ...x, on: !x.on } : x)))}>
            <span className="dot" style={{ background: `var(--c${a.color + 1})` }} /> {a.emoji} {a.name}
          </button>
        ))}
      </div>
      <form className="quick-add" onSubmit={(e) => { e.preventDefault(); if (!custom.trim()) return; setAreas([...areas, { name: custom.trim(), emoji: '🎯', color: areas.length % 8, on: true }]); setCustom(''); }}>
        <input value={custom} onChange={(e) => setCustom(e.target.value)} placeholder="Añadir otra área…" />
        <button className="btn sm" type="submit" disabled={!custom.trim()}>Añadir</button>
      </form>
      <button className="btn primary block lg" disabled={!selected.length} onClick={() => finishOnboarding(name.trim(), selected.map(({ on: _on, ...a }) => a))}>Crear mi espacio</button>
    </div>
  );
}
