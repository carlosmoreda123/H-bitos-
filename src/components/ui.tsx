import { ReactNode, useEffect, useRef, useState } from 'react';
import { Area, Pace, PACE_LABEL, State } from '../store';

// ---------- Hojas (modales) con soporte para el botón "atrás" del móvil ----------

const stack: (() => void)[] = [];
let ignorePops = 0;

if (typeof window !== 'undefined') {
  window.addEventListener('popstate', () => {
    if (ignorePops > 0) {
      ignorePops--;
      return;
    }
    const top = stack.pop();
    top?.();
  });
}

/** Abre/cierra una hoja sincronizada con el historial del navegador. */
export function useSheet<T = true>() {
  const [value, setValue] = useState<T | null>(null);
  const closeRef = useRef<() => void>(() => {});
  closeRef.current = () => setValue(null);

  const open = (v: T) => {
    const fn = () => closeRef.current();
    stack.push(fn);
    history.pushState({ sheet: stack.length }, '');
    setValue(v);
  };
  const close = () => {
    if (stack.length) history.back();
    else setValue(null);
  };
  return { value, open, close, isOpen: value !== null };
}

/** Cierra varias hojas a la vez (p. ej. tras borrar un elemento desde su formulario). */
export function closeSheets(n: number) {
  const k = Math.min(n, stack.length);
  if (!k) return;
  for (let i = 0; i < k; i++) stack.pop()?.();
  ignorePops += 1;
  history.go(-k);
}

export function Sheet({ title, onClose, children, actions }: { title: string; onClose: () => void; children: ReactNode; actions?: ReactNode }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <div className="sheet-backdrop" onClick={onClose}>
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <div className="sheet-head">
          <button className="icon-btn" onClick={onClose} aria-label="Cerrar">✕</button>
          <h2>{title}</h2>
          <div className="sheet-actions">{actions}</div>
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  );
}

// ---------- Formularios ----------

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="field">
      <span className="field-label">{label}</span>
      {children}
      {hint && <span className="field-hint">{hint}</span>}
    </label>
  );
}

export function Segmented<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="segmented" role="radiogroup">
      {options.map((o) => (
        <button key={String(o.value)} type="button" role="radio" aria-checked={o.value === value} className={o.value === value ? 'on' : ''} onClick={() => onChange(o.value)}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function AreaPicker({ areas, value, onChange, allowNone }: { areas: Area[]; value?: string; onChange: (id?: string) => void; allowNone?: boolean }) {
  return (
    <div className="chips">
      {allowNone && (
        <button type="button" className={`chip ${!value ? 'on' : ''}`} onClick={() => onChange(undefined)}>Ninguna</button>
      )}
      {areas.map((a) => (
        <button key={a.id} type="button" className={`chip ${value === a.id ? 'on' : ''}`} onClick={() => onChange(a.id)}>
          <span className="dot" style={{ background: areaColor(a) }} />
          {a.emoji} {a.name}
        </button>
      ))}
    </div>
  );
}

// ---------- Visualización ----------

export const areaColor = (a?: Area) => (a ? `var(--c${(a.color % 8) + 1})` : 'var(--muted)');

export function AreaTag({ s, id }: { s: State; id?: string }) {
  const a = s.areas.find((x) => x.id === id);
  if (!a) return null;
  return (
    <span className="area-tag">
      <span className="dot" style={{ background: areaColor(a) }} />
      {a.name}
    </span>
  );
}

export function Progress({ value, expected, color, label }: { value: number; expected?: number | null; color?: string; label?: string }) {
  const pct = Math.round(value * 100);
  return (
    <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
      <div className="progress-track">
        <div className="progress-fill" style={{ width: `${Math.max(value > 0 ? 2 : 0, pct)}%`, background: color ?? 'var(--accent)' }} />
        {expected != null && expected > 0 && expected < 1 && (
          <div className="progress-expected" style={{ left: `${expected * 100}%` }} title={`Esperado hoy: ${Math.round(expected * 100)} %`} />
        )}
      </div>
    </div>
  );
}

export function PaceBadge({ pace }: { pace: Pace }) {
  const p = PACE_LABEL[pace];
  return (
    <span className={`badge tone-${p.tone}`}>
      <span aria-hidden>{p.icon}</span> {p.label}
    </span>
  );
}

export function Empty({ icon, title, text, children }: { icon: string; title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="empty">
      <div className="empty-icon" aria-hidden>{icon}</div>
      <p className="empty-title">{title}</p>
      {text && <p className="empty-text">{text}</p>}
      {children}
    </div>
  );
}

export function Check({ checked, onChange, label, color }: { checked: boolean; onChange: () => void; label: string; color?: string }) {
  return (
    <button
      type="button"
      className={`check ${checked ? 'on' : ''}`}
      role="checkbox"
      aria-checked={checked}
      aria-label={label}
      onClick={(e) => {
        e.stopPropagation();
        onChange();
        if (!checked && navigator.vibrate) navigator.vibrate(10);
      }}
      style={checked && color ? { background: color, borderColor: color } : color ? { borderColor: color } : undefined}
    >
      {checked && <svg viewBox="0 0 16 16" aria-hidden><path d="M3.5 8.5l3 3 6-7" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
    </button>
  );
}

export function Section({ title, action, children }: { title: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="section">
      <div className="section-head">
        <h3>{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

// ---------- Markdown mínimo y seguro ----------

function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}
function inline(s: string) {
  return esc(s)
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<em>$2</em>')
    .replace(/`(.+?)`/g, '<code>$1</code>');
}

export function Markdown({ text }: { text: string }) {
  const html: string[] = [];
  let list: 'ul' | 'ol' | null = null;
  const closeList = () => {
    if (list) html.push(`</${list}>`);
    list = null;
  };
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd();
    let m: RegExpMatchArray | null;
    if ((m = line.match(/^#{1,6}\s+(.*)/))) {
      closeList();
      html.push(`<h4>${inline(m[1])}</h4>`);
    } else if ((m = line.match(/^\s*[-*•]\s+(.*)/))) {
      if (list !== 'ul') { closeList(); html.push('<ul>'); list = 'ul'; }
      html.push(`<li>${inline(m[1])}</li>`);
    } else if ((m = line.match(/^\s*\d+[.)]\s+(.*)/))) {
      if (list !== 'ol') { closeList(); html.push('<ol>'); list = 'ol'; }
      html.push(`<li>${inline(m[1])}</li>`);
    } else if (/^\s*(---|\*\*\*)\s*$/.test(line)) {
      closeList();
      html.push('<hr/>');
    } else if (line.trim() === '') {
      closeList();
    } else {
      closeList();
      html.push(`<p>${inline(line)}</p>`);
    }
  }
  closeList();
  return <div className="md" dangerouslySetInnerHTML={{ __html: html.join('') }} />;
}

export function confirmDelete(what: string) {
  return window.confirm(`¿Eliminar ${what}? Esta acción no se puede deshacer.`);
}
