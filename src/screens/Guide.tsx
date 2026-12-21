import { useMemo, useRef, useState } from 'react';
import { State, Goal, activeGoals, mainGoal, saveHabit, setGoalStatus, addAdvice, removeAdvice, uid, MAX_GOALS } from '../store';
import { todayKey, shortDate } from '../dates';
import { computeGuidance, Criterion, VERDICT_META, RULES } from '../engine/guide';
import { Section, Progress, Markdown, useSheet } from '../components/ui';
import { GoalForm } from '../components/forms';

function Criteria({ items }: { items: Criterion[] }) {
  return (
    <div className="criteria">
      {items.map((c) => (
        <div key={c.label} className="crit">
          <div className="crit-top">
            <span><span className={`crit-mark ${c.met ? 'ok' : ''}`} aria-hidden>{c.met ? '✓' : '○'}</span>{c.label}</span>
            <span className="muted">{c.value}</span>
          </div>
          <Progress value={c.progress} color={c.met ? 'var(--good)' : 'var(--text-2)'} label={c.label} />
        </div>
      ))}
    </div>
  );
}

function Ai({ s }: { s: State }) {
  const [q, setQ] = useState('');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [openId, setOpenId] = useState<string | null>(null);
  const ctrl = useRef<AbortController | null>(null);
  const hasKey = !!s.settings.apiKey;

  const run = async (question: string) => {
    setBusy(true); setError(''); setText('');
    ctrl.current = new AbortController();
    try {
      const ai = await import('../engine/ai');
      try {
        const full = await ai.askGuide(s, question, setText, ctrl.current.signal);
        addAdvice({ id: uid(), date: todayKey(), question: question.trim() || undefined, text: full });
        setQ('');
      } catch (e) {
        if (!ctrl.current?.signal.aborted) setError(ai.friendlyError(e));
      }
    } catch {
      setError('No se pudo cargar la IA. Comprueba tu conexión.');
    } finally {
      setBusy(false);
    }
  };

  const history = [...s.advice].reverse().slice(0, 5);
  return (
    <Section title="Pregúntale a la IA">
      <div className="card coach">
        {!hasKey && <p className="hint-box">Opcional: añade tu clave de API de Anthropic en <strong>Ajustes</strong> (⚙) para hablar con la IA. La guía de arriba funciona sin ella.</p>}
        <button className="btn primary block" disabled={!hasKey || busy} onClick={() => run('')}>✨ ¿Añado, mantengo o quito algo?</button>
        <textarea rows={2} value={q} onChange={(e) => setQ(e.target.value)} placeholder="O pregunta lo que quieras: «¿Qué hábito me ayudaría a dormir mejor?»" />
        {busy
          ? <button className="btn block" onClick={() => ctrl.current?.abort()}>Detener</button>
          : <button className="btn block" disabled={!hasKey || !q.trim()} onClick={() => run(q)}>Enviar pregunta</button>}
        {error && <p className="error-text">{error}</p>}
        {(busy || text) && <div className="advice">{text ? <Markdown text={text} /> : <p className="muted pulse">Pensando…</p>}</div>}
        <p className="muted tiny">Se envía a Anthropic un resumen de tus objetivos y hábitos. Tu clave solo se guarda en este dispositivo.</p>
      </div>
      {history.length > 0 && (
        <div className="card list">
          {history.map((h) => (
            <div key={h.id} className="review-item">
              <button className="row" onClick={() => setOpenId(openId === h.id ? null : h.id)}>
                <div className="row-main"><div className="row-title">{h.question ?? '¿Añado, mantengo o quito algo?'}</div><div className="row-meta">{shortDate(h.date)}</div></div>
                <span className="chev">{openId === h.id ? '⌃' : '⌄'}</span>
              </button>
              {openId === h.id && (
                <div className="review-body"><Markdown text={h.text} /><button className="btn sm danger" onClick={() => removeAdvice(h.id)}>Borrar</button></div>
              )}
            </div>
          ))}
        </div>
      )}
    </Section>
  );
}

export default function Guide({ s }: { s: State }) {
  const g = useMemo(() => computeGuidance(s), [s]);
  const meta = VERDICT_META[g.verdict];
  const goalSheet = useSheet<{ item?: Goal }>();
  const active = activeGoals(s);
  const main = mainGoal(s);
  const inactive = s.goals.filter((x) => x.status !== 'active');
  const [showHow, setShowHow] = useState(false);

  const addGoal = () => {
    if (active.length >= MAX_GOALS) return window.alert(`Como máximo ${MAX_GOALS} objetivos activos.`);
    if (active.length > 0 && !g.canAddGoal && !window.confirm('La guía recomienda consolidar antes de añadir otro objetivo. ¿Añadirlo igualmente?')) return;
    goalSheet.open({});
  };

  return (
    <div className="screen">
      <header className="screen-head"><h1>Guía</h1></header>

      <div className={`card verdict tone-${meta.tone}`}>
        <span className="v-icon" aria-hidden>{meta.icon}</span>
        <h2>{g.title}</h2>
        <p>{g.text}</p>
        {g.suggestPause && (
          <button className="btn" onClick={() => {
            const p = g.suggestPause!;
            if (p.kind === 'goal') setGoalStatus(p.item.id, 'paused');
            else saveHabit({ ...p.item, paused: true });
          }}>Pausar «{g.suggestPause.item.title}»</button>
        )}
        {g.verdict === 'anadir_objetivo' && <button className="btn primary" onClick={addGoal}>+ Añadir objetivo</button>}
        {g.verdict === 'empezar' && active.length === 0 && <button className="btn primary" onClick={() => goalSheet.open({})}>Elegir objetivo principal</button>}
      </div>

      <Section title="Tus objetivos" action={active.length > 0 && active.length < MAX_GOALS ? <button className="link" onClick={addGoal}>+ Objetivo {g.canAddGoal ? '' : '🔒'}</button> : undefined}>
        <div className="card list">
          {active.map((x) => (
            <button key={x.id} className="row" onClick={() => goalSheet.open({ item: x })}>
              <div className="row-main">
                <div className="row-title">{x.id === main?.id && <span className="pill">Principal</span>} {x.title}</div>
                <div className="row-meta">{s.habits.filter((h) => h.goalId === x.id && !h.paused).length} hábitos{x.deadline ? ` · ${shortDate(x.deadline)}` : ''}</div>
              </div>
              <span className="chev">›</span>
            </button>
          ))}
          {inactive.map((x) => (
            <button key={x.id} className="row inactive" onClick={() => goalSheet.open({ item: x })}>
              <div className="row-main"><div className="row-title">{x.status === 'done' ? '🎉 ' : '⏸ '}{x.title}</div><div className="row-meta">{x.status === 'done' ? `Logrado ${x.doneAt ? shortDate(x.doneAt) : ''}` : 'Pausado'}</div></div>
              <span className="chev">›</span>
            </button>
          ))}
          {!s.goals.length && <p className="muted small pad">Todavía no tienes objetivo.</p>}
        </div>
      </Section>

      {active.length > 0 && active.length < MAX_GOALS && (
        <Section title={g.canAddGoal ? '🔓 Siguiente objetivo: desbloqueado' : '🔒 Para añadir otro objetivo'}>
          <div className="card list-pad"><Criteria items={g.goalCriteria} /></div>
        </Section>
      )}

      <Section title="Cómo decide la guía" action={<button className="link" onClick={() => setShowHow(!showHow)}>{showHow ? 'Ocultar' : 'Ver'}</button>}>
        {showHow && (
          <div className="card how">
            <p><strong>1. Empieza con poco.</strong> Un objetivo principal y 1-3 hábitos pequeños.</p>
            <p><strong>2. Consolida.</strong> Un hábito tarda semanas en volverse automático. Hasta entonces, añadir más diluye la energía.</p>
            <p><strong>3. Amplía cuando lo actual sea estable:</strong> {RULES.goalDays} días con tus objetivos, constancia de al menos el {Math.round(RULES.goalConsistency * 100)} % y una carga que sientas llevadera. Para un hábito nuevo bastan {RULES.habitDays} días estables.</p>
            <p><strong>4. Si la constancia baja del {Math.round(RULES.reduceBelow * 100)} % o la carga pesa,</strong> la guía te propondrá pausar algo. Quitar a tiempo es parte del progreso.</p>
            <p className="muted small">Máximo 5 hábitos y 3 objetivos activos. Puedes saltarte la recomendación, pero te avisará.</p>
          </div>
        )}
      </Section>

      <Ai s={s} />

      {goalSheet.value && <GoalForm s={s} item={goalSheet.value.item} onClose={goalSheet.close} />}
    </div>
  );
}
