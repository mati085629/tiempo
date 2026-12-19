// Sumas y agrupaciones de movimientos.
import type { Categoria, Movimiento } from './tipos';
import type { Porcion } from '../components/graficos';

export function totales(movs: Movimiento[]) {
  let ingresos = 0, gastos = 0;
  for (const m of movs) {
    if (m.tipo === 'ingreso') ingresos += Number(m.monto);
    else gastos += Number(m.monto);
  }
  return { ingresos, gastos, balance: ingresos - gastos };
}

export function gastoPorCategoria(movs: Movimiento[], categorias: Categoria[]): Porcion[] {
  const mapa = new Map<string, Porcion>();
  for (const m of movs) {
    if (m.tipo !== 'gasto') continue;
    const c = categorias.find((x) => x.id === m.categoria_id);
    const clave = c?.id ?? 'sin';
    const p = mapa.get(clave) ?? { nombre: c?.nombre ?? 'Sin categoría', color: c?.color ?? '#6b7280', valor: 0 };
    p.valor += Number(m.monto);
    mapa.set(clave, p);
  }
  return [...mapa.values()].sort((a, b) => b.valor - a.valor);
}

/** Suma por día del mes: arreglos de largo `dias` (índice 0 = día 1). */
export function porDia(movs: Movimiento[], dias: number) {
  const ingresos = Array(dias).fill(0), gastos = Array(dias).fill(0);
  for (const m of movs) {
    const d = Number(m.fecha.slice(8, 10)) - 1;
    if (d < 0 || d >= dias) continue;
    if (m.tipo === 'ingreso') ingresos[d] += Number(m.monto); else gastos[d] += Number(m.monto);
  }
  return { ingresos, gastos };
}
