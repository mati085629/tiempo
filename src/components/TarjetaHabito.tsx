import { useState } from 'react';
import { Check, Flame, MoreVertical, Pause, Pencil, Play, Trash2 } from 'lucide-react';
import { IconoHabito } from './formularios';
import { borrar, conAviso, crear, actualizar } from '../lib/datos';
import { diasTexto } from '../lib/habitos';
import type { Habito } from '../lib/tipos';

/** Tarjeta compacta: icono con su color, nombre, días, racha, últimos 7 días y botón para marcar. */
export function TarjetaHabito({ h, hecho, registroId, fecha, editar, racha, semana }: {
  h: Habito; hecho: boolean; registroId?: string; fecha: string; editar?: (h: Habito) => void;
  racha?: number; semana?: (boolean | null)[];
}) {
  const [menu, setMenu] = useState(false);
  const marcar = conAviso(async () => {
    if (hecho && registroId) await borrar('habitos_registros', registroId);
    else await crear('habitos_registros', { habito_id: h.id, fecha });
  });
  const pausar = conAviso(async () => { await actualizar<Habito>('habitos', h.id, { pausado: !h.pausado }); setMenu(false); });
  const quitar = conAviso(async () => { setMenu(false); if (confirm(`¿Borrar el hábito ${h.nombre} y todo su historial?`)) await borrar('habitos', h.id); });
  return (
    <div className={`relative flex items-center gap-3 overflow-visible rounded-2xl border p-3 transition ${h.pausado ? 'opacity-50' : ''} ${hecho ? 'border-transparent' : 'border-borde/70 bg-tarjeta2/40'}`}
      style={hecho ? { background: `${h.color}22`, borderColor: `${h.color}55` } : undefined}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl text-white" style={{ background: h.color }}>
        <IconoHabito nombre={h.icono} className="h-5 w-5" />
      </span>
      <button onClick={() => editar?.(h)} className="min-w-0 flex-1 text-left">
        <div className={`truncate text-[15px] font-semibold ${hecho ? 'text-suave line-through decoration-2' : ''}`}>{h.nombre}</div>
        <div className="mt-0.5 flex items-center gap-2 text-xs text-suave">
          <span>{diasTexto(h.dias)}</span>
          {!!racha && <span className="flex items-center gap-0.5 font-semibold text-orange-400"><Flame className="h-3.5 w-3.5" />{racha}</span>}
        </div>
        {semana && (
          <div className="mt-1.5 flex gap-1">
            {semana.map((v, i) => (
              <span key={i} className={`h-1.5 w-4 rounded-full ${v === null ? 'bg-borde/40' : v ? '' : 'bg-borde'}`} style={v ? { background: h.color } : undefined} />
            ))}
          </div>
        )}
      </button>
      <button onClick={marcar} disabled={h.pausado} aria-label={hecho ? 'Desmarcar' : 'Marcar hecho'}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full border-2 transition active:scale-90"
        style={hecho ? { background: h.color, borderColor: h.color } : { borderColor: `${h.color}88` }}>
        {hecho && <Check className="h-5 w-5 text-white" strokeWidth={3} />}
      </button>
      <button onClick={() => setMenu(!menu)} className="-ml-1 p-1 text-tenue" aria-label="Opciones"><MoreVertical className="h-5 w-5" /></button>
      {menu && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setMenu(false)} />
          <div className="absolute right-2 top-full z-20 mt-1 w-44 overflow-hidden rounded-xl border border-borde bg-tarjeta text-texto shadow-xl">
            {editar && <button onClick={() => { setMenu(false); editar(h); }} className="flex w-full items-center gap-2 px-4 py-3 hover:bg-tarjeta2"><Pencil className="h-4 w-4" />Editar</button>}
            <button onClick={pausar} className="flex w-full items-center gap-2 px-4 py-3 hover:bg-tarjeta2">{h.pausado ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{h.pausado ? 'Reanudar' : 'Pausar'}</button>
            <button onClick={quitar} className="flex w-full items-center gap-2 px-4 py-3 text-red-400 hover:bg-tarjeta2"><Trash2 className="h-4 w-4" />Borrar</button>
          </div>
        </>
      )}
    </div>
  );
}
