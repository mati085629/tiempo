// Sumas y agrupaciones de movimientos.
import type { Categoria, Cuenta, GastoFijo, Meta, Movimiento, PagoFijo, Presupuesto, Transferencia } from './tipos';
import { diasDelMes, iso, inicioMes, pad } from './fechas';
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

// ───────────── Cuentas y transferencias ─────────────

/** Saldo de una cuenta: saldo inicial + ingresos − gastos ± transferencias. */
export function saldoCuenta(c: Cuenta, movs: Movimiento[], trans: Transferencia[] = []): number {
  let s = Number(c.saldo_inicial);
  for (const m of movs) if (m.cuenta_id === c.id) s += (m.tipo === 'ingreso' ? 1 : -1) * Number(m.monto);
  for (const t of trans) {
    if (t.origen_id === c.id) s -= Number(t.monto);
    if (t.destino_id === c.id) s += Number(t.monto);
  }
  return s;
}

// ───────────── Gastos fijos automáticos ─────────────
/** Gastos fijos automáticos cuyo día de pago ya llegó este mes y aún no se registran. */
export function fijosPorRegistrar(fijos: GastoFijo[], pagos: PagoFijo[], hoy: Date): { fijo: GastoFijo; fecha: string; mes: string }[] {
  const mes = iso(inicioMes(hoy));
  return fijos
    .filter((g) => g.activo && g.automatico)
    .map((g) => ({ fijo: g, dia: Math.min(g.dia, diasDelMes(hoy)) }))
    .filter(({ fijo, dia }) => dia <= hoy.getDate() && !pagos.some((p) => p.gasto_fijo_id === fijo.id && p.mes === mes))
    .map(({ fijo, dia }) => ({ fijo, fecha: `${mes.slice(0, 8)}${pad(dia)}`, mes }));
}

// ───────────── Metas ─────────────
/** Lo ahorrado en una meta: lo abonado a mano + lo registrado en su categoría desde que se creó la meta. */
export function ahorradoMeta(m: Meta, movs: Movimiento[]): number {
  if (!m.categoria_id) return Number(m.ahorrado);
  const desde = (m.creado ?? '0000').slice(0, 10);
  const enCategoria = movs.filter((x) => x.categoria_id === m.categoria_id && x.fecha >= desde)
    .reduce((s, x) => s + (x.tipo === 'gasto' ? 1 : -1) * Number(x.monto), 0);
  return Number(m.ahorrado) + enCategoria;
}

// ───────────── Alertas de presupuesto ─────────────
export interface Alerta { categoria: Categoria; gastado: number; presupuesto: number; pct: number; nivel: 'cerca' | 'pasado' }

/** Categorías que van en 80% o más de su presupuesto del mes. `movsMes` = movimientos del mes. */
export function alertasPresupuesto(presupuestos: Presupuesto[], movsMes: Movimiento[], categorias: Categoria[]): Alerta[] {
  const salida: Alerta[] = [];
  for (const p of presupuestos) {
    const categoria = categorias.find((c) => c.id === p.categoria_id);
    if (!categoria || Number(p.monto) <= 0) continue;
    const gastado = movsMes.filter((m) => m.tipo === 'gasto' && m.categoria_id === p.categoria_id).reduce((s, m) => s + Number(m.monto), 0);
    const pct = Math.round((gastado / Number(p.monto)) * 100);
    if (pct >= 80) salida.push({ categoria, gastado, presupuesto: Number(p.monto), pct, nivel: pct >= 100 ? 'pasado' : 'cerca' });
  }
  return salida.sort((a, b) => b.pct - a.pct);
}

// ───────────── Reporte del mes ─────────────
export interface FilaReporte { nombre: string; color: string; actual: number; anterior: number; cambio: number | null }

/** Cambio porcentual (null si antes era 0). */
export const cambioPct = (actual: number, anterior: number) => (anterior > 0 ? Math.round(((actual - anterior) / anterior) * 100) : null);

export function reporteMes(actual: Movimiento[], anterior: Movimiento[], categorias: Categoria[], diasTranscurridos: number) {
  const a = totales(actual), b = totales(anterior);
  const porCat = new Map<string, FilaReporte>();
  const fila = (m: Movimiento) => {
    const c = categorias.find((x) => x.id === m.categoria_id);
    const k = c?.id ?? 'sin';
    const f = porCat.get(k) ?? { nombre: c?.nombre ?? 'Sin categoría', color: c?.color ?? '#6b7280', actual: 0, anterior: 0, cambio: null };
    porCat.set(k, f);
    return f;
  };
  for (const m of actual) if (m.tipo === 'gasto') fila(m).actual += Number(m.monto);
  for (const m of anterior) if (m.tipo === 'gasto') fila(m).anterior += Number(m.monto);
  const categoriasOrden = [...porCat.values()].map((f) => ({ ...f, cambio: cambioPct(f.actual, f.anterior) })).sort((x, y) => y.actual - x.actual);
  const gastosOrden = actual.filter((m) => m.tipo === 'gasto').sort((x, y) => Number(y.monto) - Number(x.monto));
  return {
    ingresos: a.ingresos, gastos: a.gastos, balance: a.balance,
    cambioIngresos: cambioPct(a.ingresos, b.ingresos), cambioGastos: cambioPct(a.gastos, b.gastos),
    anterior: b,
    tasaAhorro: a.ingresos > 0 ? Math.round((a.balance / a.ingresos) * 100) : null,
    promedioDiario: diasTranscurridos > 0 ? Math.round(a.gastos / diasTranscurridos) : 0,
    categorias: categoriasOrden,
    mayores: gastosOrden.slice(0, 5),
    movimientos: actual.length,
  };
}
