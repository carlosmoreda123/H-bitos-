import { State, uid, setState, DEFAULT_AREAS, Area } from './store';
import { todayKey, addDays } from './dates';

/** Carga datos de ejemplo realistas, relativos a la fecha de hoy. */
export function loadDemo() {
  const t = todayKey();
  const d = (n: number) => addDays(t, n);
  const areas: Area[] = DEFAULT_AREAS.map((a) => ({ ...a, id: uid() }));
  const [salud, trabajo, finanzas, relaciones, crecimiento] = areas.map((a) => a.id);

  const g1 = uid(), g2 = uid(), g3 = uid(), g4 = uid();
  const p1 = uid(), p2 = uid(), p3 = uid();
  const pick = (n: number, ratio: number, seed: number) =>
    Array.from({ length: n }, (_, i) => d(-i - 1)).filter((_, i) => ((i * 7 + seed) % 10) / 10 < ratio);

  setState((s): State => ({
    ...s,
    onboarded: true,
    settings: { ...s.settings, name: s.settings.name || 'Alex' },
    areas,
    goals: [
      { id: g1, areaId: salud, title: 'Correr una media maratón', why: 'Sentirme en forma y demostrarme que puedo', kind: 'numero', start: 5, target: 21, current: 11, unit: 'km', deadline: d(70), status: 'active', createdAt: d(-50), updates: [{ date: d(-40), value: 6 }, { date: d(-25), value: 8 }, { date: d(-9), value: 11 }] },
      { id: g2, areaId: finanzas, title: 'Fondo de emergencia', why: 'Tranquilidad ante imprevistos', kind: 'numero', start: 0, target: 6000, current: 1800, unit: '€', deadline: d(160), status: 'active', createdAt: d(-80), updates: [{ date: d(-50), value: 900 }, { date: d(-20), value: 1800 }] },
      { id: g3, areaId: trabajo, title: 'Lanzar la web de mi proyecto', why: '', kind: 'tareas', start: 0, target: 1, current: 0, unit: '', deadline: d(25), status: 'active', createdAt: d(-30), updates: [] },
      { id: g4, areaId: crecimiento, title: 'Leer 12 libros este año', why: 'Aprender cada mes algo nuevo', kind: 'numero', start: 0, target: 12, current: 9, unit: 'libros', deadline: d(10), status: 'active', createdAt: d(-330), updates: [{ date: d(-20), value: 9 }] },
    ],
    projects: [
      { id: p1, title: 'Web: diseño y contenidos', areaId: trabajo, goalId: g3, status: 'active', notes: 'Portada, sobre mí, contacto.', createdAt: d(-30) },
      { id: p2, title: 'Plan de entrenamiento', areaId: salud, goalId: g1, status: 'active', notes: '', createdAt: d(-50) },
      { id: p3, title: 'Reorganizar el piso', areaId: relaciones, status: 'active', notes: '', createdAt: d(-5) },
    ],
    tasks: [
      { id: uid(), title: 'Elegir plantilla y colores', projectId: p1, areaId: trabajo, done: true, priority: 2, createdAt: d(-28), doneAt: d(-20) },
      { id: uid(), title: 'Escribir texto de la portada', projectId: p1, areaId: trabajo, done: true, priority: 1, createdAt: d(-28), doneAt: d(-6) },
      { id: uid(), title: 'Hacer fotos de producto', projectId: p1, areaId: trabajo, done: false, priority: 1, due: t, estimate: 90, createdAt: d(-20) },
      { id: uid(), title: 'Configurar dominio', projectId: p1, areaId: trabajo, done: false, priority: 2, due: d(-2), estimate: 30, createdAt: d(-20) },
      { id: uid(), title: 'Página de contacto', projectId: p1, areaId: trabajo, done: false, priority: 2, due: d(5), estimate: 60, createdAt: d(-20) },
      { id: uid(), title: 'Comprar zapatillas nuevas', projectId: p2, areaId: salud, done: false, priority: 2, due: d(3), createdAt: d(-10) },
      { id: uid(), title: 'Apuntarme a la carrera', projectId: p2, areaId: salud, done: true, priority: 1, createdAt: d(-45), doneAt: d(-40) },
      { id: uid(), title: 'Llamar a mamá', areaId: relaciones, done: false, priority: 1, due: t, estimate: 20, createdAt: d(-1) },
      { id: uid(), title: 'Revisar suscripciones', areaId: finanzas, done: false, priority: 3, createdAt: d(-3) },
      { id: uid(), title: 'Pedir cita al dentista', areaId: salud, done: true, priority: 2, createdAt: d(-4), doneAt: d(-1) },
      { id: uid(), title: 'Preparar presentación', areaId: trabajo, done: true, priority: 1, createdAt: d(-6), doneAt: d(-3) },
      { id: uid(), title: 'Enviar factura', areaId: finanzas, done: true, priority: 1, createdAt: d(-5), doneAt: d(-2) },
    ],
    habits: [
      { id: uid(), title: 'Meditar 10 minutos', areaId: salud, perWeek: 7, log: [...pick(30, 0.8, 1), d(-1), d(-2), d(-3), d(-4)].filter((x, i, a) => a.indexOf(x) === i).sort(), createdAt: d(-40) },
      { id: uid(), title: 'Salir a correr', areaId: salud, goalId: g1, perWeek: 3, log: pick(30, 0.45, 3).sort(), createdAt: d(-50) },
      { id: uid(), title: 'Leer 20 páginas', areaId: crecimiento, goalId: g4, perWeek: 7, log: pick(30, 0.3, 5).sort(), createdAt: d(-60) },
      { id: uid(), title: 'Ahorrar 10 € al día', areaId: finanzas, goalId: g2, perWeek: 7, log: pick(30, 0.9, 2).sort(), createdAt: d(-30) },
    ],
    blocks: [
      ...[-6, -5, -4, -3, -2, -1].flatMap((n, i) => [
        { id: uid(), date: d(n), start: '09:00', end: '12:00', title: 'Trabajo profundo', areaId: trabajo, done: i !== 2 },
        { id: uid(), date: d(n), start: '15:00', end: '17:30', title: 'Reuniones y correo', areaId: trabajo, done: true },
        ...(i % 2 === 0 ? [{ id: uid(), date: d(n), start: '19:00', end: '20:00', title: 'Entreno', areaId: salud, done: i !== 4 }] : []),
        ...(i === 3 ? [{ id: uid(), date: d(n), start: '21:00', end: '22:30', title: 'Cena con amigos', areaId: relaciones, done: true }] : []),
      ]),
      { id: uid(), date: t, start: '09:30', end: '11:00', title: 'Fotos de producto', areaId: trabajo, done: false },
      { id: uid(), date: t, start: '19:00', end: '19:45', title: 'Correr 6 km', areaId: salud, done: false },
    ],
    reviews: [
      { id: uid(), weekStart: d(-9), createdAt: d(-8), wins: 'Terminé el texto de la portada y corrí 3 veces.', challenges: 'Me distraje mucho con el móvil por las tardes.', lessons: 'Si no reservo hora para correr, no corro.', focus: 'Fotos de producto y dominio de la web', energy: 6, ratings: { [salud]: 7, [trabajo]: 6, [finanzas]: 6, [relaciones]: 4, [crecimiento]: 5, [areas[5].id]: 5 } },
    ],
    advice: [],
  }));
}
