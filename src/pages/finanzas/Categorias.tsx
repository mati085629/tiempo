import { useEffect, useState } from 'react';
import { MoreVertical, Pencil, Plus, Tag, Trash2 } from 'lucide-react';
import { Cargando, Tarjeta } from '../../components/ui';
import { FormCategoria } from '../../components/formularios';
import { borrar, conAviso, useTabla } from '../../lib/datos';
import type { Categoria, TipoMov } from '../../lib/tipos';

// Todas las categorías se pueden editar y borrar (ninguna queda bloqueada).
export default function Categorias() {
  const { filas, cargando } = useTabla<Categoria>('categorias', { orden: ['nombre', true] });
  const [form, setForm] = useState(false);
  const [editando, setEditando] = useState<Categoria | null>(null);
  const [menu, setMenu] = useState<string | null>(null);

  useEffect(() => {
    if (!menu) return;
    const cerrarMenu = () => setMenu(null);
    window.addEventListener('click', cerrarMenu);
    return () => window.removeEventListener('click', cerrarMenu);
  }, [menu]);

  const quitar = conAviso(async (c: Categoria) => {
    if (confirm(`¿Borrar la categoría ${c.nombre}? Sus movimientos quedan sin categoría.`)) await borrar('categorias', c.id);
  });
  const abrir = (c: Categoria | null) => { setEditando(c); setForm(true); };

  const grupo = (tipo: TipoMov, titulo: string) => {
    const lista = filas.filter((c) => c.tipo === tipo);
    return (
      <section>
        <div className="mb-2 flex items-center justify-between px-1">
          <h2 className="text-xs font-semibold uppercase tracking-wider text-tenue">{titulo}</h2>
          <span className="text-xs text-tenue">{lista.length}</span>
        </div>
        {lista.length === 0 ? <p className="rounded-xl border border-dashed border-borde px-3 py-4 text-center text-sm text-suave">Sin categorías</p> : (
          <div className="divide-y divide-borde overflow-visible rounded-xl border border-borde">
            {lista.map((c) => (
              <div key={c.id} className="relative flex items-center gap-3 px-3 py-2.5">
                <button onClick={() => abrir(c)} className="flex min-w-0 flex-1 items-center gap-3 text-left">
                  <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full text-sm font-semibold text-white" style={{ background: c.color }}>
                    {c.nombre.charAt(0).toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1 truncate font-medium">{c.nombre}</span>
                </button>
                <button onClick={(e) => { e.stopPropagation(); setMenu(menu === c.id ? null : c.id); }}
                  className="grid h-8 w-8 place-items-center rounded-lg text-suave hover:bg-white/5" aria-label={`Opciones de ${c.nombre}`}>
                  <MoreVertical className="h-4 w-4" />
                </button>
                {menu === c.id && (
                  <div className="absolute right-2 top-11 z-20 w-36 overflow-hidden rounded-xl border border-borde bg-tarjeta2 shadow-xl" onClick={(e) => e.stopPropagation()}>
                    <button onClick={() => { setMenu(null); abrir(c); }} className="flex w-full items-center gap-2 px-3 py-2.5 text-sm hover:bg-white/5">
                      <Pencil className="h-4 w-4" />Editar
                    </button>
                    <button onClick={() => { setMenu(null); quitar(c); }} className="flex w-full items-center gap-2 px-3 py-2.5 text-sm text-red-400 hover:bg-white/5">
                      <Trash2 className="h-4 w-4" />Borrar
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>
    );
  };

  return (
    <Tarjeta>
      <div className="mb-4 flex items-center gap-2">
        <Tag className="h-5 w-5 text-acento-400" />
        <h1 className="flex-1 text-lg font-semibold">Categorías financieras</h1>
        <button onClick={() => abrir(null)} className="btn-secundario"><Plus className="h-4 w-4" />Nueva</button>
      </div>
      <p className="mb-4 text-sm text-suave">Toca una categoría para cambiarle el nombre o el color, o usa ⋮ para borrarla.</p>
      {cargando ? <Cargando /> : (
        <div className="space-y-5">
          {grupo('gasto', 'Gastos')}
          {grupo('ingreso', 'Ingresos')}
        </div>
      )}
      <FormCategoria abierta={form} cerrar={() => setForm(false)} categoria={editando} />
    </Tarjeta>
  );
}
