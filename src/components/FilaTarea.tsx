import { Check, Repeat, Trash2 } from 'lucide-react';
import { borrar, conAviso } from '../lib/datos';
import { alternarTarea } from '../lib/acciones';
import { fechaCorta, hora, hoyIso } from '../lib/fechas';
import type { Tarea } from '../lib/tipos';

const COLOR = { alta: 'bg-red-500', media: 'bg-amber-400', baja: 'bg-emerald-500' };

export function FilaTarea({ t, abrir }: { t: Tarea; abrir?: (t: Tarea) => void }) {
  const hecha = t.estado === 'hecha';
  const vencida = !hecha && t.fecha && t.fecha < hoyIso();
  const marcar = conAviso(() => alternarTarea(t));
  const quitar = conAviso(async () => { if (confirm(`¿Borrar "${t.titulo}"?`)) await borrar('tareas', t.id); });
  const subs = t.subtareas ?? [];
  return (
    <div className="card flex items-center gap-3 p-4">
      <button onClick={marcar} aria-label={hecha ? 'Reabrir' : 'Completar'}
        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition ${hecha ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-borde hover:border-emerald-500'}`}>
        {hecha && <Check className="h-4 w-4" strokeWidth={3} />}
      </button>
      <button onClick={() => abrir?.(t)} className="min-w-0 flex-1 text-left">
        <div className={`truncate text-[17px] font-medium ${hecha ? 'text-suave line-through' : ''}`}>{t.titulo}</div>
        <div className="flex flex-wrap items-center gap-x-2 text-sm text-suave">
          <span className={`h-2 w-2 rounded-full ${COLOR[t.prioridad]}`} />
          {t.fecha && <span className={vencida ? 'text-red-400' : ''}>{t.fecha === hoyIso() ? 'Hoy' : fechaCorta(t.fecha)}{t.hora ? ` · ${hora(t.hora)}` : ''}</span>}
          {t.recurrente && <Repeat className="h-3.5 w-3.5" />}
          {subs.length > 0 && <span>{subs.filter((s) => s.hecha).length}/{subs.length} subtareas</span>}
          {t.universidad && <span className="text-acento-400">Universidad</span>}
        </div>
      </button>
      <button onClick={quitar} className="btn-icono" aria-label="Borrar"><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}
