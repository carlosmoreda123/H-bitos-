export type AdviceMode = 'general' | 'semana' | 'dia' | 'pregunta';

export const MODES: { id: AdviceMode; label: string; desc: string }[] = [
  { id: 'general', label: 'Análisis general', desc: 'Cómo vas, qué falla y qué cambiar' },
  { id: 'semana', label: 'Planificar la semana', desc: 'Prioridades y bloques de tiempo' },
  { id: 'dia', label: 'Organizar hoy', desc: 'Un plan realista para el día' },
  { id: 'pregunta', label: 'Pregunta libre', desc: 'Lo que quieras consultar' },
];
