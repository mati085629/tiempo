import { iso, minutos } from './fechas';
import type { Bloque } from './tipos';

/** Bloques que ocurren en una fecha: los semanales de ese día y los puntuales de esa fecha. */
export function bloquesDelDia(bloques: Bloque[], d: Date): Bloque[] {
  const f = iso(d);
  return bloques
    .filter((b) => (b.fecha ? b.fecha === f : b.dia_semana === d.getDay()))
    .sort((a, b) => a.inicio.localeCompare(b.inicio));
}

export function horasOcupadas(bloques: Bloque[]): number {
  return bloques.reduce((s, b) => s + (minutos(b.fin) - minutos(b.inicio)) / 60, 0);
}

export function carga(horas: number): { t: string; color: string; barra: string } {
  if (horas < 3) return { t: 'Tranquilo', color: 'text-emerald-400', barra: '#10b981' };
  if (horas < 6) return { t: 'Cargado', color: 'text-orange-400', barra: '#f97316' };
  return { t: 'Muy cargado', color: 'text-fuchsia-400', barra: '#d946ef' };
}
