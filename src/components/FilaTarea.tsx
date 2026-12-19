import { Check, GraduationCap, ListTree, Repeat, Trash2 } from 'lucide-react';
import { borrar, conAviso } from '../lib/datos';
import { alternarTarea } from '../lib/acciones';
import { fechaCorta, hora, hoyIso } from '../lib/fechas';
import type { Tarea } from '../lib/tipos';

const COLOR = { alta: '#f43f5e', media: '#f59e0b', baja: '#10b981' };
const TEXTO = { alta: 'Alta', media: 'Media', baja: 'Baja' };

export function FilaTarea({ t, abrir }: { t: Tarea; abrir?: (t: Tarea) => void }) {
  const hecha = t.estado === 'hecha';
  const vencida = !hecha && t.fecha && t.fecha < hoyIso();
  const marcar = conAviso(() => alternarTarea(t));
  const quitar = conAviso(async () => { if (confirm(`¿Borrar "${t.titulo}"?`)) await borrar('tareas', t.id); });
  const subs = t.subtareas ?? [];
  const color = COLOR[t.prioridad];
  return (
    <div className={`group relative flex items-center gap-3 overflow-hidden rounded-2xl border border-borde/60 bg-tarjeta/80 py-3 pl-4 pr-2 transition ${hecha ? 'opacity-60' : ''}`}>
      <span className="absolute inset-y-0 left-0 w-1" style={{ background: hecha ? 'transparent' : color }} />
      <button onClick={marcar} aria-label={hecha ? 'Reabrir' : 'Completar'}
        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition active:scale-90 ${hecha ? 'border-emerald-500 bg-emerald-500 text-white' : 'hover:bg-emerald-500/10'}`}
        style={hecha ? undefined : { borderColor: `${color}aa` }}>
        {hecha && <Check className="h-4 w-4" strokeWidth={3} />}
      </button>
      <button onClick={() => abrir?.(t)} className="min-w-0 flex-1 text-left">
        <div className={`truncate text-[16px] font-medium ${hecha ? 'text-suave line-through' : ''}`}>{t.titulo}</div>
        <div className="mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[13px] text-suave">
          {t.fecha && <span className={vencida ? 'font-semibold text-rose-400' : ''}>{t.fecha === hoyIso() ? 'Hoy' : fechaCorta(t.fecha)}{t.hora ? ` · ${hora(t.hora)}` : ''}</span>}
          {!hecha && <span style={{ color }}>{TEXTO[t.prioridad]}</span>}
          {t.recurrente && <span className="flex items-center gap-0.5"><Repeat className="h-3 w-3" />{t.recurrencia}</span>}
          {subs.length > 0 && <span className="flex items-center gap-0.5"><ListTree className="h-3 w-3" />{subs.filter((s) => s.hecha).length}/{subs.length}</span>}
          {t.universidad && <span className="flex items-center gap-0.5 text-acento-400"><GraduationCap className="h-3.5 w-3.5" />U</span>}
        </div>
      </button>
      <button onClick={quitar} className="btn-icono !h-8 !w-8 opacity-60 hover:opacity-100" aria-label="Borrar"><Trash2 className="h-4 w-4" /></button>
    </div>
  );
}
