import { iso, sumarDias } from './fechas';
import type { Habito, RegistroHabito } from './tipos';

export const tocaHoy = (h: Habito, d: Date) => !h.pausado && h.dias.includes(d.getDay());

/** Cuántos días le tocaba al hábito entre `desde` y `hasta` (incluidos) y cuántos cumplió. */
export function cumplimiento(h: Habito, regs: RegistroHabito[], desde: Date, hasta: Date) {
  let programados = 0, hechos = 0;
  const fechas = new Set(regs.filter((r) => r.habito_id === h.id).map((r) => r.fecha));
  for (let d = new Date(desde); d <= hasta; d = sumarDias(d, 1)) {
    if (!h.dias.includes(d.getDay())) continue;
    programados++;
    if (fechas.has(iso(d))) hechos++;
  }
  return { programados, hechos };
}

/** Días seguidos cumplidos hasta hoy (si hoy aún no lo hace, cuenta desde ayer). */
export function racha(h: Habito, regs: RegistroHabito[], hoy = new Date()): number {
  const fechas = new Set(regs.filter((r) => r.habito_id === h.id).map((r) => r.fecha));
  let n = 0;
  let d = fechas.has(iso(hoy)) ? hoy : sumarDias(hoy, -1);
  for (let i = 0; i < 400; i++) {
    if (h.dias.includes(d.getDay())) {
      if (!fechas.has(iso(d))) break;
      n++;
    }
    d = sumarDias(d, -1);
  }
  return n;
}

export function diasTexto(dias: number[]): string {
  if (dias.length === 7) return 'Cada día';
  const L = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];
  return [1, 2, 3, 4, 5, 6, 0].filter((d) => dias.includes(d)).map((d) => L[d]).join(' ');
}

/** % cumplido de cada día de las últimas `semanas` semanas, en columnas de lunes a domingo.
 *  Devuelve null para días futuros o sin hábitos programados. */
export function mapaHabitos(habitos: Habito[], regs: RegistroHabito[], semanas = 12, hoy = new Date()): (number | null)[][] {
  const hechos = new Set(regs.map((r) => `${r.habito_id}|${r.fecha}`));
  const dow = (hoy.getDay() + 6) % 7; // 0 = lunes
  const inicio = sumarDias(hoy, -dow - (semanas - 1) * 7);
  const hoyIso = iso(hoy);
  return Array.from({ length: semanas }, (_, s) => Array.from({ length: 7 }, (_, d) => {
    const dia = sumarDias(inicio, s * 7 + d);
    const f = iso(dia);
    if (f > hoyIso) return null;
    const tocan = habitos.filter((h) => !h.pausado && h.dias.includes(dia.getDay()));
    if (!tocan.length) return null;
    return Math.round((tocan.filter((h) => hechos.has(`${h.id}|${f}`)).length / tocan.length) * 100);
  }));
}
