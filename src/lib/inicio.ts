// Cálculos de la pantalla de Inicio. Funciones puras con pruebas en tests/inicio.test.ts.
import { diasDelMes, iso, inicioMes, minutos, pad } from './fechas';
import { bloquesDelDia } from './agenda';
import type { Bloque, GastoFijo, PagoFijo, Recordatorio, Tarea } from './tipos';

export interface ItemDia {
  id: string;
  clase: 'bloque' | 'recordatorio' | 'tarea';
  titulo: string;
  inicio: string; // HH:MM
  fin: string | null;
  color: string;
  lugar: string | null;
  hecho: boolean;
}

/** Línea de tiempo del día: bloques del horario, recordatorios y tareas con hora, en orden. */
export function lineaDelDia(bloques: Bloque[], recordatorios: Recordatorio[], tareas: Tarea[], d: Date): ItemDia[] {
  const f = iso(d);
  const items: ItemDia[] = [
    ...bloquesDelDia(bloques, d).map((b) => ({ id: b.id, clase: 'bloque' as const, titulo: b.titulo, inicio: b.inicio.slice(0, 5), fin: b.fin.slice(0, 5), color: b.color, lugar: b.lugar, hecho: false })),
    ...recordatorios.filter((r) => r.fecha === f && r.hora).map((r) => ({ id: r.id, clase: 'recordatorio' as const, titulo: r.titulo, inicio: r.hora!.slice(0, 5), fin: null, color: '#ec4899', lugar: null, hecho: r.hecho })),
    ...tareas.filter((t) => t.fecha === f && t.hora).map((t) => ({ id: t.id, clase: 'tarea' as const, titulo: t.titulo, inicio: t.hora!.slice(0, 5), fin: null, color: '#3b82f6', lugar: null, hecho: t.estado === 'hecha' })),
  ];
  return items.sort((a, b) => a.inicio.localeCompare(b.inicio));
}

/** Lo que está pasando ahora (un bloque en curso) y lo siguiente que viene, con minutos que faltan. */
export function ahoraYSiguiente(items: ItemDia[], ahoraMin: number) {
  const actual = items.find((i) => i.fin && minutos(i.inicio) <= ahoraMin && ahoraMin < minutos(i.fin)) ?? null;
  const siguiente = items.find((i) => !i.hecho && minutos(i.inicio) > ahoraMin) ?? null;
  return {
    actual,
    quedanActual: actual ? minutos(actual.fin!) - ahoraMin : 0,
    siguiente,
    faltan: siguiente ? minutos(siguiente.inicio) - ahoraMin : 0,
  };
}

/** "en 45 min", "en 2 h 10 min". */
export function enTiempo(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60), m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}

export interface FijoProximo { fijo: GastoFijo; fecha: string; enDias: number }

/** Gastos fijos activos que vencen en los próximos `dias` días y aún no se pagan ese mes. */
export function proximosFijos(fijos: GastoFijo[], pagos: PagoFijo[], hoy: Date, dias = 7): FijoProximo[] {
  const salida: FijoProximo[] = [];
  for (const g of fijos.filter((x) => x.activo)) {
    for (const desfase of [0, 1]) {
      const mes = new Date(hoy.getFullYear(), hoy.getMonth() + desfase, 1);
      const dia = Math.min(g.dia, diasDelMes(mes));
      const venc = new Date(mes.getFullYear(), mes.getMonth(), dia);
      const enDias = Math.round((venc.getTime() - new Date(hoy.getFullYear(), hoy.getMonth(), hoy.getDate()).getTime()) / 86400000);
      if (enDias < 0 || enDias > dias) continue;
      const mesIso = iso(inicioMes(mes));
      if (pagos.some((p) => p.gasto_fijo_id === g.id && p.mes === mesIso)) continue;
      salida.push({ fijo: g, fecha: `${mesIso.slice(0, 8)}${pad(dia)}`, enDias });
    }
  }
  return salida.sort((a, b) => a.enDias - b.enDias);
}
