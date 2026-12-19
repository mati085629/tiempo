import { useState } from 'react';
import { Lock, Plus, Tag, Trash2 } from 'lucide-react';
import { Cargando, Tarjeta } from '../../components/ui';
import { FormCategoria } from '../../components/formularios';
import { borrar, conAviso, useTabla } from '../../lib/datos';
import type { Categoria } from '../../lib/tipos';

export default function Categorias() {
  const { filas, cargando } = useTabla<Categoria>('categorias', { orden: ['nombre', true] });
  const [form, setForm] = useState(false);
  const quitar = conAviso(async (c: Categoria) => { if (confirm(`¿Borrar la categoría ${c.nombre}? Sus movimientos quedan sin categoría.`)) await borrar('categorias', c.id); });
  return (
    <Tarjeta>
      <div className="mb-4 flex items-center gap-2">
        <Tag className="h-5 w-5 text-morado-400" />
        <h1 className="flex-1 text-lg font-semibold">Categorías financieras</h1>
        <button onClick={() => setForm(true)} className="btn-secundario"><Plus className="h-4 w-4" />Nueva</button>
      </div>
      {cargando ? <Cargando /> : (
        <div className="grid grid-cols-2 gap-2.5">
          {filas.map((c) => (
            <div key={c.id} className="flex items-center gap-2 rounded-xl border border-borde px-3 py-2.5">
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: c.color }} />
              <span className="min-w-0 flex-1 truncate">{c.nombre}</span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-tenue">{c.tipo}</span>
              {c.protegida ? <Lock className="h-3.5 w-3.5 text-tenue" /> : (
                <button onClick={() => quitar(c)} className="text-suave hover:text-red-400" aria-label="Borrar"><Trash2 className="h-4 w-4" /></button>
              )}
            </div>
          ))}
        </div>
      )}
      <FormCategoria abierta={form} cerrar={() => setForm(false)} />
    </Tarjeta>
  );
}
