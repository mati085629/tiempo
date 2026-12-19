import { deIso, iso, sumarDias } from './fechas';
import type { Tarea } from './tipos';

const PESO = { alta: 3, media: 2, baja: 1 };

/** Puntaje para ordenar por urgencia: vencidas y próximas primero, luego prioridad. */
export function urgencia(t: Tarea, hoy = new Date()): number {
  let p = PESO[t.prioridad] * 10;
  if (t.fecha) {
    const dias = Math.round((deIso(t.fecha).getTime() - deIso(iso(hoy)).getTime()) / 86400000);
    p += dias < 0 ? 100 : dias === 0 ? 80 : dias <= 2 ? 60 : dias <= 7 ? 30 : 0;
  }
  if (t.estado === 'en_progreso') p += 5;
  return p;
}

/** Fecha de la siguiente repetición de una tarea recurrente. */
export function siguienteFecha(t: Tarea): string | null {
  if (!t.recurrente || !t.recurrencia) return null;
  const base = t.fecha ? deIso(t.fecha) : new Date();
  if (t.recurrencia === 'diaria') return iso(sumarDias(base, 1));
  if (t.recurrencia === 'semanal') return iso(sumarDias(base, 7));
  return iso(new Date(base.getFullYear(), base.getMonth() + 1, base.getDate()));
}
