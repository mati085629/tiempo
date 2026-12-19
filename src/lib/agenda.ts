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

/** Suma minutos a una hora "HH:MM" (sin pasar de 23:59). */
export function masMinutos(t: string, n: number): string {
  const total = Math.min(23 * 60 + 59, Math.max(0, minutos(t) + n));
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

/** Las 6 semanas (42 días, de lunes a domingo) que se muestran en la vista de mes. */
export function cuadriculaMes(d: Date): Date[] {
  const primero = new Date(d.getFullYear(), d.getMonth(), 1);
  const desfase = (primero.getDay() + 6) % 7; // lunes = 0
  return Array.from({ length: 42 }, (_, i) => new Date(d.getFullYear(), d.getMonth(), 1 - desfase + i));
}

/**
 * Reparte en columnas las cosas que se cruzan de hora, para que no se tapen.
 * Devuelve, por id, la columna y cuántas columnas tiene su grupo.
 */
export function carriles(items: { id: string; inicio: string; fin: string }[]): Map<string, { col: number; de: number }> {
  const orden = [...items].sort((a, b) => a.inicio.localeCompare(b.inicio) || b.fin.localeCompare(a.fin));
  const salida = new Map<string, { col: number; de: number }>();
  let grupo: { id: string; fin: string; col: number }[] = [];
  let finGrupo = '';
  const cerrar = () => { const de = Math.max(1, ...grupo.map((g) => g.col + 1)); grupo.forEach((g) => salida.set(g.id, { col: g.col, de })); grupo = []; };
  for (const it of orden) {
    if (grupo.length && it.inicio >= finGrupo) cerrar();
    const libres = new Set(grupo.filter((g) => g.fin > it.inicio).map((g) => g.col));
    let col = 0;
    while (libres.has(col)) col++;
    grupo.push({ id: it.id, fin: it.fin, col });
    if (grupo.length === 1 || it.fin > finGrupo) finGrupo = it.fin;
  }
  if (grupo.length) cerrar();
  return salida;
}
