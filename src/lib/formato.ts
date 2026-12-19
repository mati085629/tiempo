const fmt = new Intl.NumberFormat('es-CO', { maximumFractionDigits: 0 });

/** $1.236.000 · -$564.000 */
export function pesos(n: number): string {
  const v = Math.round(n);
  return `${v < 0 ? '-' : ''}$${fmt.format(Math.abs(v))}`;
}

/** +$250.000 para ingresos, -$4.650 para gastos */
export function pesosConSigno(n: number, tipo: 'gasto' | 'ingreso'): string {
  return `${tipo === 'ingreso' ? '+' : '-'}${pesos(Math.abs(n))}`;
}

export const pct = (a: number, b: number) => (b > 0 ? Math.round((a / b) * 100) : 0);

/** Lee "1.300.000", "$ 1300000" o "4650" como número (pesos sin decimales). */
export function leerMonto(s: string): number {
  const n = Number(s.replace(/[^\d]/g, ''));
  return Number.isFinite(n) ? n : 0;
}
