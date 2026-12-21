import { useRef, useState } from 'react';
import { State, setSettings, exportJSON, importJSON, resetAll, MODELS } from '../store';
import { todayKey } from '../dates';
import { Sheet, Field, Segmented } from '../components/ui';
import { loadDemo } from '../demo';

export default function SettingsSheet({ s, onClose }: { s: State; onClose: () => void }) {
  const file = useRef<HTMLInputElement>(null);
  const [showKey, setShowKey] = useState(false);
  const [msg, setMsg] = useState('');

  const download = () => {
    const blob = new Blob([exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `norte-copia-${todayKey()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    setMsg('Copia descargada.');
  };

  const onFile = async (f?: File) => {
    if (!f) return;
    try {
      if (!window.confirm('Importar sustituirá todos los datos actuales por los de la copia. ¿Continuar?')) return;
      importJSON(await f.text());
      setMsg('Copia importada correctamente.');
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'No se pudo importar.');
    }
  };

  return (
    <Sheet title="Ajustes" onClose={onClose}>
      <Field label="Tu nombre"><input value={s.settings.name} onChange={(e) => setSettings({ name: e.target.value })} /></Field>
      <Field label="Tema">
        <Segmented value={s.settings.theme} onChange={(theme) => setSettings({ theme })} options={[{ value: 'system', label: 'Sistema' }, { value: 'light', label: 'Claro' }, { value: 'dark', label: 'Oscuro' }]} />
      </Field>
      <div className="row2">
        <Field label="Empieza el día"><input type="time" value={s.settings.dayStart} onChange={(e) => setSettings({ dayStart: e.target.value })} /></Field>
        <Field label="Termina el día"><input type="time" value={s.settings.dayEnd} onChange={(e) => setSettings({ dayEnd: e.target.value })} /></Field>
      </div>

      <h3 className="settings-h">Coach con IA</h3>
      <Field label="Clave de API de Anthropic" hint="Créala en console.anthropic.com → API Keys. Se guarda solo en este dispositivo y no se incluye en las copias de seguridad.">
        <div className="input-row">
          <input type={showKey ? 'text' : 'password'} value={s.settings.apiKey} onChange={(e) => setSettings({ apiKey: e.target.value.trim() })} placeholder="sk-ant-…" autoComplete="off" spellCheck={false} />
          <button className="btn sm" type="button" onClick={() => setShowKey(!showKey)}>{showKey ? 'Ocultar' : 'Ver'}</button>
        </div>
      </Field>
      <Field label="Modelo">
        <select value={s.settings.model} onChange={(e) => setSettings({ model: e.target.value })}>
          {MODELS.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
        </select>
      </Field>

      <h3 className="settings-h">Tus datos</h3>
      <p className="muted small">Todo se guarda en este dispositivo. Haz copias de seguridad de vez en cuando para no perder nada si borras los datos del navegador o cambias de móvil.</p>
      <div className="btn-col">
        <button className="btn block" onClick={download}>⬇ Exportar copia de seguridad</button>
        <button className="btn block" onClick={() => file.current?.click()}>⬆ Importar copia</button>
        <input ref={file} type="file" accept="application/json,.json" hidden onChange={(e) => { onFile(e.target.files?.[0]); e.target.value = ''; }} />
        <button className="btn block" onClick={() => { if (window.confirm('Esto sustituirá tus datos actuales por datos de ejemplo. ¿Continuar?')) { loadDemo(); setMsg('Datos de ejemplo cargados.'); } }}>Cargar datos de ejemplo</button>
        <button className="btn danger block" onClick={() => { if (window.confirm('¿Borrar TODOS tus datos? No se puede deshacer.')) { resetAll(); onClose(); } }}>Borrar todos los datos</button>
      </div>
      {msg && <p className="ok-text">{msg}</p>}
      <p className="muted tiny center">Norte · versión 0.1</p>
    </Sheet>
  );
}
