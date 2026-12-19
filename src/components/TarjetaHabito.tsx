import { useState } from 'react';
import { Check, MoreVertical, Pause, Pencil, Play, Plus, Trash2 } from 'lucide-react';
import { IconoHabito } from './formularios';
import { borrar, conAviso, crear, actualizar } from '../lib/datos';
import { diasTexto } from '../lib/habitos';
import type { Habito } from '../lib/tipos';

export function TarjetaHabito({ h, hecho, registroId, fecha, editar }: { h: Habito; hecho: boolean; registroId?: string; fecha: string; editar?: (h: Habito) => void }) {
  const [menu, setMenu] = useState(false);
  const marcar = conAviso(async () => {
    if (hecho && registroId) await borrar('habitos_registros', registroId);
    else await crear('habitos_registros', { habito_id: h.id, fecha });
  });
  const pausar = conAviso(async () => { await actualizar<Habito>('habitos', h.id, { pausado: !h.pausado }); setMenu(false); });
  const quitar = conAviso(async () => { if (confirm(`¿Borrar el hábito ${h.nombre} y todo su historial?`)) await borrar('habitos', h.id); });
  return (
    <div className={`relative flex items-center gap-3.5 rounded-2xl p-4 text-white transition ${h.pausado ? 'opacity-50' : ''}`} style={{ background: h.color }}>
      <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-white/20"><IconoHabito nombre={h.icono} className="h-6 w-6" /></span>
      <div className="min-w-0 flex-1">
        <div className={`truncate text-lg font-semibold ${hecho ? 'line-through decoration-2' : ''}`}>{h.nombre}</div>
        <div className="text-sm opacity-85">{diasTexto(h.dias)}</div>
      </div>
      <button onClick={marcar} disabled={h.pausado} aria-label={hecho ? 'Desmarcar' : 'Marcar hecho'}
        className={`grid h-12 w-12 place-items-center rounded-full border-2 transition ${hecho ? 'border-white bg-white' : 'border-white/50 bg-white/15'}`}>
        {hecho ? <Check className="h-6 w-6" style={{ color: h.color }} strokeWidth={3} /> : <Plus className="h-6 w-6" />}
      </button>
      <button onClick={() => setMenu(!menu)} className="-mr-1 p-1 opacity-80" aria-label="Opciones"><MoreVertical className="h-5 w-5" /></button>
      {menu && (
        <div className="absolute right-3 top-full z-20 mt-1 w-44 overflow-hidden rounded-xl border border-borde bg-tarjeta text-texto shadow-xl">
          {editar && <button onClick={() => { setMenu(false); editar(h); }} className="flex w-full items-center gap-2 px-4 py-3 hover:bg-tarjeta2"><Pencil className="h-4 w-4" />Editar</button>}
          <button onClick={pausar} className="flex w-full items-center gap-2 px-4 py-3 hover:bg-tarjeta2">{h.pausado ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}{h.pausado ? 'Reanudar' : 'Pausar'}</button>
          <button onClick={quitar} className="flex w-full items-center gap-2 px-4 py-3 text-red-400 hover:bg-tarjeta2"><Trash2 className="h-4 w-4" />Borrar</button>
        </div>
      )}
    </div>
  );
}
