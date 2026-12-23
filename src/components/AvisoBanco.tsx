import { Link } from 'react-router-dom';
import { ChevronRight, Landmark } from 'lucide-react';
import { useTabla } from '../lib/datos';
import { sinConfirmar } from '../lib/banco';
import type { CorreoBanco, Movimiento } from '../lib/tipos';

/** Franja que avisa cuántos movimientos del banco faltan por confirmar. No sale si no hay ninguno. */
export function AvisoBanco({ className = '' }: { className?: string }) {
  const { filas } = useTabla<CorreoBanco>('banco_correos', { filtro: (q) => q.eq('estado', 'por_confirmar') });
  const ids = filas.map((c) => c.movimiento_id).filter(Boolean).join(',');
  const { filas: movs, cargando } = useTabla<Movimiento>('movimientos', { filtro: (q) => q.in('id', ids ? ids.split(',') : []), deps: [ids] });
  const n = cargando ? 0 : sinConfirmar(filas, movs).length;
  if (!n) return null;
  return (
    <Link to="/finanzas/banco" className={`flex items-center gap-3 rounded-2xl border border-yellow-400/40 bg-yellow-400/10 p-3 ${className}`}>
      <Landmark className="h-5 w-5 shrink-0 text-yellow-400" />
      <span className="min-w-0 flex-1 text-[14px]"><b>{n} movimiento{n === 1 ? '' : 's'} del banco por confirmar</b></span>
      <ChevronRight className="h-4 w-4 text-suave" />
    </Link>
  );
}
