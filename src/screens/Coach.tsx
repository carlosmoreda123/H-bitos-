import { useRef, useState } from 'react';
import { State, upsert, uid, remove } from '../store';
import { todayKey, shortDate } from '../dates';
import { AdviceMode, MODES } from '../engine/modes';
import { Section, Markdown } from '../components/ui';

export default function Coach({ s }: { s: State }) {
  const [mode, setMode] = useState<AdviceMode>('general');
  const [question, setQuestion] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const hasKey = !!s.settings.apiKey;

  const run = async () => {
    if (mode === 'pregunta' && !question.trim()) return;
    setBusy(true);
    setError('');
    setText('');
    ctrl.current = new AbortController();
    try {
      const ai = await import('../engine/ai');
      try {
        const full = await ai.askCoach(s, mode, question, setText, ctrl.current.signal);
        upsert('advice', { id: uid(), date: todayKey(), mode: MODES.find((m) => m.id === mode)!.label, question: question.trim() || undefined, text: full });
        setQuestion('');
      } catch (e) {
        if (!ctrl.current?.signal.aborted) setError(ai.friendlyError(e));
      }
    } catch {
      setError('No se pudo cargar el módulo de IA. Comprueba tu conexión.');
    } finally {
      setBusy(false);
    }
  };

  const history = [...s.advice].reverse().slice(0, 10);

  return (
    <Section title="Coach con IA">
      <div className="card coach">
        {!hasKey && (
          <p className="hint-box">
            Para recibir consejos personalizados con IA, añade tu clave de API de Anthropic en <strong>Ajustes</strong> (icono ⚙ arriba).
            Las recomendaciones automáticas de arriba funcionan sin ella.
          </p>
        )}
        <div className="mode-grid">
          {MODES.map((m) => (
            <button key={m.id} className={`mode ${mode === m.id ? 'on' : ''}`} onClick={() => setMode(m.id)} aria-pressed={mode === m.id}>
              <span className="mode-label">{m.label}</span>
              <span className="mode-desc">{m.desc}</span>
            </button>
          ))}
        </div>
        <textarea rows={2} value={question} onChange={(e) => setQuestion(e.target.value)}
          placeholder={mode === 'pregunta' ? 'Ej.: ¿Cómo compagino el trabajo con entrenar para la maratón?' : 'Contexto adicional (opcional): cómo te sientes, qué te preocupa…'} />
        {busy ? (
          <button className="btn block" onClick={() => ctrl.current?.abort()}>Detener</button>
        ) : (
          <button className="btn primary block" disabled={!hasKey || (mode === 'pregunta' && !question.trim())} onClick={run}>✨ Pedir consejo</button>
        )}
        {error && <p className="error-text">{error}</p>}
        {(busy || text) && (
          <div className="advice">
            {text ? <Markdown text={text} /> : <p className="muted pulse">Analizando tus datos…</p>}
          </div>
        )}
        <p className="muted tiny">Se envía a Anthropic un resumen de tus objetivos, tareas, hábitos y tiempo. Tu clave solo se guarda en este dispositivo.</p>
      </div>

      {history.length > 0 && (
        <div className="card list">
          {history.map((h) => (
            <div key={h.id} className="review-item">
              <button className="row" onClick={() => setOpenId(openId === h.id ? null : h.id)}>
                <div className="row-main">
                  <div className="row-title">{h.mode}</div>
                  <div className="row-meta">{shortDate(h.date)}{h.question ? ` · ${h.question.slice(0, 60)}` : ''}</div>
                </div>
                <span className="chev">{openId === h.id ? '⌃' : '⌄'}</span>
              </button>
              {openId === h.id && (
                <div className="review-body">
                  <Markdown text={h.text} />
                  <button className="btn sm danger" onClick={() => remove('advice', h.id)}>Borrar</button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}
