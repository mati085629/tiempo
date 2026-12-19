// Cálculos del presupuesto. Funciones puras con pruebas en tests/presupuesto.test.ts.
import { diasDelMes, iso, type Semana } from './fechas';

export interface Proyeccion {
  gastado: number;
  total: number;
  teQueda: number;
  usadoPct: number;
  proyeccion: number; // gasto al cierre si sigue al mismo ritmo
  margen: number; // total - proyección
  diasRestantes: number; // días después de hoy hasta fin de mes
  porDia: number; // lo que puede gastar por día en los días que quedan
}

/** Resumen del mes. `hoy` debe estar dentro del mes del presupuesto. */
export function proyeccionMes(gastado: number, total: number, hoy: Date): Proyeccion {
  const dias = diasDelMes(hoy);
  const dia = hoy.getDate();
  const proyeccion = (gastado / dia) * dias;
  const teQueda = total - gastado;
  const diasRestantes = dias - dia;
  return {
    gastado,
    total,
    teQueda,
    usadoPct: total > 0 ? Math.round((gastado / total) * 100) : 0,
    proyeccion,
    margen: total - proyeccion,
    diasRestantes,
    porDia: diasRestantes > 0 ? Math.max(teQueda, 0) / diasRestantes : 0,
  };
}

export interface SemanaPresupuesto {
  base: number; // monto mensual ÷ número de semanas del mes
  arrastre: number; // lo que sobró (o faltó) en las semanas anteriores
  disponible: number; // base + arrastre
  gastado: number;
  teQueda: number;
}

/**
 * Presupuesto de una categoría en la semana `idx` (0 = primera semana del mes).
 * Lo que no se gasta en una semana se suma a la siguiente; si se pasa, se resta.
 * `gastoPorSemana[i]` es lo gastado en la semana i.
 */
export function semanaCategoria(mensual: number, semanas: number, gastoPorSemana: number[], idx: number): SemanaPresupuesto {
  const base = semanas > 0 ? mensual / semanas : 0;
  let arrastre = 0;
  for (let i = 0; i < idx; i++) arrastre += base - (gastoPorSemana[i] ?? 0);
  const disponible = base + arrastre;
  const gastado = gastoPorSemana[idx] ?? 0;
  return { base, arrastre, disponible, gastado, teQueda: disponible - gastado };
}

/** Índice de la semana del mes que contiene `fecha` (texto AAAA-MM-DD), o -1. */
export function semanaDe(fecha: string, semanas: Semana[]): number {
  return semanas.findIndex((s) => fecha >= iso(s.inicio) && fecha <= iso(s.fin));
}
