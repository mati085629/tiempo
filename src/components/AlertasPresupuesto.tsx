import { Link } from 'react-router-dom';
import { AlertTriangle, Flame } from 'lucide-react';
import { pesos } from '../lib/formato';
import type { Alerta } from '../lib/finanzas';

/** Avisos de categorías que van en 80% o más de su presupuesto. */
export function AlertasPresupuesto({ alertas, enlace = true }: { alertas: Alerta[]; enlace?: boolean }) {
  if (!alertas.length) return null;
  const contenido = (
    <div className="space-y-2">
      {alertas.map((a) => {
        const pasado = a.nivel === 'pasado';
        return (
          <div key={a.categoria.id} className={`flex items-center gap-3 rounded-2xl border px-3.5 py-2.5 ${pasado ? 'border-rose-500/40 bg-rose-500/10' : 'border-amber-400/40 bg-amber-400/10'}`}>
            {pasado ? <Flame className="h-5 w-5 shrink-0 text-rose-400" /> : <AlertTriangle className="h-5 w-5 shrink-0 text-amber-400" />}
            <div className="min-w-0 flex-1 text-[14px] leading-snug">
              <b>{a.categoria.nombre}</b>{' '}
              {pasado ? <>se pasó por <b className="text-rose-400 num">{pesos(a.gastado - a.presupuesto)}</b></> : <>va en <b className="text-amber-400">{a.pct}%</b>, quedan <b className="num">{pesos(a.presupuesto - a.gastado)}</b></>}
            </div>
            <span className={`text-sm font-bold ${pasado ? 'text-rose-400' : 'text-amber-400'}`}>{a.pct}%</span>
          </div>
        );
      })}
    </div>
  );
  return enlace ? <Link to="/finanzas/presupuesto" className="block">{contenido}</Link> : contenido;
}
