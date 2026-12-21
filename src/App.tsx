import { useEffect, useState } from 'react';
import { useStore } from './store';
import { useSheet } from './components/ui';
import Today from './screens/Today';
import ProgressScreen from './screens/Progress';
import Guide from './screens/Guide';
import SettingsSheet from './screens/Settings';
import Onboarding from './screens/Onboarding';

type Tab = 'hoy' | 'progreso' | 'guia';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'hoy', label: 'Hoy', icon: 'M5 12.5l4.5 4.5L19 7.5' },
  { id: 'progreso', label: 'Progreso', icon: 'M4 20V12m6 8V6m6 14v-9m4 9H2' },
  { id: 'guia', label: 'Guía', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm3.5-12.5-2 5-5 2 2-5 5-2Z' },
];

export default function App() {
  const s = useStore();
  const [tab, setTab] = useState<Tab>(() => {
    const h = location.hash.slice(1) as Tab;
    return TABS.some((t) => t.id === h) ? h : 'hoy';
  });
  const settings = useSheet();

  useEffect(() => {
    const root = document.documentElement;
    if (s.settings.theme === 'system') root.removeAttribute('data-theme');
    else root.setAttribute('data-theme', s.settings.theme);
  }, [s.settings.theme]);

  useEffect(() => {
    history.replaceState(history.state, '', `#${tab}`);
    window.scrollTo(0, 0);
  }, [tab]);

  useEffect(() => {
    navigator.storage?.persist?.().catch(() => {});
  }, []);

  if (!s.onboarded) return <Onboarding />;

  return (
    <div className="app">
      <div className="topbar">
        <span className="brand"><img src="./icon.svg" alt="" width={22} height={22} /> Norte</span>
        <button className="icon-btn" aria-label="Ajustes" onClick={() => settings.open(true)}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.4 7.4 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" /></svg>
        </button>
      </div>

      <main>
        {tab === 'hoy' && <Today s={s} goGuide={() => setTab('guia')} />}
        {tab === 'progreso' && <ProgressScreen s={s} />}
        {tab === 'guia' && <Guide s={s} />}
      </main>

      <nav className="tabbar" aria-label="Secciones">
        {TABS.map((t) => (
          <button key={t.id} className={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => setTab(t.id)}>
            <svg viewBox="0 0 24 24" width="24" height="24" aria-hidden><path d={t.icon} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <span>{t.label}</span>
          </button>
        ))}
      </nav>

      {settings.isOpen && <SettingsSheet s={s} onClose={settings.close} />}
    </div>
  );
}
