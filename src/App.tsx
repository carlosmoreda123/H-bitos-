import { useEffect, useState } from 'react';
import { useStore } from './store';
import { Insight, Tab } from './engine/insights';
import { useSheet } from './components/ui';
import { BlockForm } from './components/forms';
import Today, { nextFreeSlot } from './screens/Today';
import Goals from './screens/Goals';
import Projects from './screens/Projects';
import Habits from './screens/Habits';
import Analysis from './screens/Analysis';
import SettingsSheet from './screens/Settings';
import Onboarding from './screens/Onboarding';
import { ReviewForm } from './screens/Review';
import { todayKey } from './dates';

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: 'hoy', label: 'Hoy', icon: 'M12 3v2m0 14v2m9-9h-2M5 12H3m15.4-6.4-1.4 1.4M7 17l-1.4 1.4m12.8 0L17 17M7 7 5.6 5.6M16 12a4 4 0 1 1-8 0 4 4 0 0 1 8 0Z' },
  { id: 'objetivos', label: 'Objetivos', icon: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Zm0-4a5 5 0 1 0 0-10 5 5 0 0 0 0 10Zm0-4a1 1 0 1 0 0-2 1 1 0 0 0 0 2Z' },
  { id: 'proyectos', label: 'Proyectos', icon: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z' },
  { id: 'habitos', label: 'Hábitos', icon: 'M12 21c-4-3-7-6.5-7-10a7 7 0 0 1 14 0c0 3.5-3 7-7 10Zm-3-10 2 2 4-4' },
  { id: 'analisis', label: 'Análisis', icon: 'M4 20V10m6 10V4m6 16v-7m4 7H2' },
];

export default function App() {
  const s = useStore();
  const [tab, setTab] = useState<Tab>(() => (location.hash.slice(1) as Tab) || 'hoy');
  const settings = useSheet();
  const review = useSheet();
  const plan = useSheet();

  // Tema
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

  const onInsight = (i: Insight) => {
    if (i.action === 'review') return review.open(true);
    if (i.action === 'plan') return plan.open(true);
    if (i.tab) setTab(i.tab);
  };

  return (
    <div className="app">
      <div className="topbar">
        <span className="brand"><img src="./icon.svg" alt="" width={22} height={22} /> Norte</span>
        <button className="icon-btn" aria-label="Ajustes" onClick={() => settings.open(true)}>
          <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden><path fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" d="M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm7.4-3a7.4 7.4 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7.4 7.4 0 0 0-2-1.2L14.5 3h-4l-.4 2.6a7.4 7.4 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6a7.4 7.4 0 0 0 0 2.4l-2 1.6 2 3.4 2.4-1a7.4 7.4 0 0 0 2 1.2l.4 2.6h4l.4-2.6a7.4 7.4 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.1-.4.1-.8.1-1.2Z" /></svg>
        </button>
      </div>

      <main>
        {tab === 'hoy' && <Today s={s} onInsight={onInsight} go={setTab} />}
        {tab === 'objetivos' && <Goals s={s} />}
        {tab === 'proyectos' && <Projects s={s} />}
        {tab === 'habitos' && <Habits s={s} />}
        {tab === 'analisis' && <Analysis s={s} onInsight={onInsight} />}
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
      {review.isOpen && <ReviewForm s={s} onClose={review.close} />}
      {plan.isOpen && <BlockForm s={s} defaults={{ date: todayKey(), ...nextFreeSlot(s, todayKey(), 90) }} onClose={plan.close} />}
    </div>
  );
}
