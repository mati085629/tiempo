// Accesos a todas las secciones de finanzas: barra de pestañas fija y cuadrícula de atajos.
import { Link, NavLink } from 'react-router-dom';
import { ArrowLeftRight, BarChart3, CreditCard, History, Landmark, LayoutDashboard, PiggyBank, ReceiptText, Tags, Target, type LucideIcon } from 'lucide-react';

export const SECCIONES_FINANZAS: { a: string; t: string; corto: string; i: LucideIcon; c: string }[] = [
  { a: '/finanzas', t: 'Resumen', corto: 'Resumen', i: LayoutDashboard, c: 'text-acento-400 bg-acento-400/10' },
  { a: '/finanzas/reporte', t: 'Reporte del mes', corto: 'Reporte', i: BarChart3, c: 'text-rose-400 bg-rose-400/10' },
  { a: '/finanzas/movimientos', t: 'Movimientos', corto: 'Movimientos', i: ArrowLeftRight, c: 'text-sky-400 bg-sky-400/10' },
  { a: '/finanzas/banco', t: 'Bancolombia', corto: 'Banco', i: Landmark, c: 'text-yellow-400 bg-yellow-400/10' },
  { a: '/finanzas/presupuesto', t: 'Presupuesto', corto: 'Presupuesto', i: Target, c: 'text-violet-400 bg-violet-400/10' },
  { a: '/finanzas/fijos', t: 'Gastos fijos', corto: 'Fijos', i: ReceiptText, c: 'text-amber-400 bg-amber-400/10' },
  { a: '/finanzas/metas', t: 'Metas de ahorro', corto: 'Metas', i: PiggyBank, c: 'text-emerald-400 bg-emerald-400/10' },
  { a: '/finanzas/historial', t: 'Historial', corto: 'Historial', i: History, c: 'text-indigo-400 bg-indigo-400/10' },
  { a: '/finanzas/cuentas', t: 'Cuentas', corto: 'Cuentas', i: CreditCard, c: 'text-cyan-400 bg-cyan-400/10' },
  { a: '/finanzas/categorias', t: 'Categorías', corto: 'Categorías', i: Tags, c: 'text-pink-400 bg-pink-400/10' },
];

/** Pestañas fijas arriba en todas las pantallas de finanzas. */
export function PestanasFinanzas() {
  return (
    <div className="sticky top-[calc(4.3rem+env(safe-area-inset-top))] z-20 -mx-4 -mt-5 mb-5 border-b border-borde/40 bg-fondo/80 px-4 py-2.5 backdrop-blur-xl">
      <div className="-mx-4 flex gap-2 overflow-x-auto px-4 [scrollbar-width:none]">
        {SECCIONES_FINANZAS.map(({ a, corto, i: I }) => (
          <NavLink key={a} to={a} end
            ref={(el) => { if (el?.classList.contains('activa')) el.scrollIntoView({ block: 'nearest', inline: 'center' }); }}
            className={({ isActive }) => `flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-semibold transition ${isActive ? 'activa bg-gradient-to-r from-acento-400 to-cielo text-sobre' : 'border border-borde/70 bg-tarjeta/70 text-suave hover:text-texto'}`}>
            <I className="h-4 w-4" />{corto}
          </NavLink>
        ))}
      </div>
    </div>
  );
}

/** Cuadrícula de atajos (4 columnas). `sin` quita una sección, p. ej. la actual. */
export function AtajosFinanzas({ sin }: { sin?: string }) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {SECCIONES_FINANZAS.filter((s) => s.a !== sin).map(({ a, corto, i: I, c }) => (
        <Link key={a} to={a} className="group flex flex-col items-center gap-1.5 rounded-2xl py-2 text-[12px] font-semibold text-suave transition hover:text-texto">
          <span className={`grid h-12 w-12 place-items-center rounded-2xl transition group-hover:scale-105 group-active:scale-95 ${c}`}><I className="h-[22px] w-[22px]" /></span>
          <span className="w-full truncate text-center">{corto}</span>
        </Link>
      ))}
    </div>
  );
}
