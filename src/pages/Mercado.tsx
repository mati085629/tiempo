import { useState, type FormEvent } from 'react';
import { Check, Plus, ShoppingCart, Store, Trash2, X } from 'lucide-react';
import { Vacio } from '../components/ui';
import { borrar, conAviso, crear, actualizar, useTabla, avisarCambio } from '../lib/datos';
import { supabase } from '../lib/supabase';
import type { ItemMercado } from '../lib/tipos';

const CATEGORIAS = ['🍎 Comida', '🥛 Lácteos', '🥩 Carnes', '🧴 Aseo', '🏠 Hogar', '💊 Farmacia', '📦 Otros'];
const TIENDAS = ['D1', 'Ara', 'Éxito', 'Carulla', 'Olímpica', 'Plaza de mercado'];

export default function Mercado() {
  const { filas } = useTabla<ItemMercado>('mercado', { orden: ['creado', true] });
  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIAS[0]);
  const [tienda, setTienda] = useState<string | null>(null);
  const [verTienda, setVerTienda] = useState<string | null>(null);

  const agregar = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    await crear('mercado', { nombre: nombre.trim(), categoria, tienda });
    setNombre('');
  });
  const alternar = conAviso((i: ItemMercado) => actualizar<ItemMercado>('mercado', i.id, { comprado: !i.comprado }));
  const quitar = conAviso((i: ItemMercado) => borrar('mercado', i.id));
  const limpiar = conAviso(async () => {
    const ids = filas.filter((i) => i.comprado).map((i) => i.id);
    if (!ids.length || !confirm(`¿Quitar los ${ids.length} productos comprados?`)) return;
    const { error } = await supabase.from('tiempo_mercado').delete().in('id', ids);
    if (error) throw error;
    avisarCambio('mercado');
  });

  const tiendasUsadas = [...new Set(filas.map((i) => i.tienda).filter(Boolean))] as string[];
  const visibles = verTienda ? filas.filter((i) => i.tienda === verTienda || !i.tienda) : filas;
  const comprados = filas.filter((i) => i.comprado).length;
  const pct = filas.length ? Math.round((comprados / filas.length) * 100) : 0;
  const grupos = [...new Set(visibles.map((i) => i.categoria))].sort((a, b) => CATEGORIAS.indexOf(a) - CATEGORIAS.indexOf(b));

  return (
    <>
      <div className="mb-4 animate-entrar">
        <div className="etiqueta !text-acento-400">Mercado</div>
        <h1 className="mt-1 text-[26px] font-bold leading-tight">Lista de compras</h1>
      </div>

      {!!filas.length && (
        <section className="mb-4 rounded-[22px] border border-acento-400/30 bg-gradient-to-br from-acento-400/15 via-tarjeta to-cielo/10 p-4">
          <div className="flex items-baseline justify-between">
            <span className="font-titulo text-2xl font-bold">{comprados}<span className="text-base text-suave"> de {filas.length}</span></span>
            <span className="text-[13px] text-suave">{filas.length - comprados ? `Faltan ${filas.length - comprados}` : '¡Todo comprado!'}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-tarjeta2"><div className="h-full rounded-full bg-gradient-to-r from-acento-400 to-cielo transition-all" style={{ width: `${pct}%` }} /></div>
        </section>
      )}

      <form onSubmit={agregar} className="card mb-4 p-3">
        <div className="flex items-center gap-2">
          <input value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Agregar producto…" className="min-w-0 flex-1 bg-transparent px-2 py-2 text-[16px] outline-none placeholder:text-tenue" />
          <button className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-acento-400 to-cielo text-sobre" aria-label="Agregar"><Plus className="h-5 w-5" /></button>
        </div>
        <div className="-mx-1 mt-2 flex gap-1.5 overflow-x-auto px-1 pb-1">
          {CATEGORIAS.map((c) => <button key={c} type="button" onClick={() => setCategoria(c)} className={`${categoria === c ? 'chip-activo' : 'chip'} shrink-0 !px-2.5 !py-1 !text-xs`}>{c}</button>)}
        </div>
        <div className="-mx-1 mt-1 flex gap-1.5 overflow-x-auto px-1 pb-1">
          <Store className="mt-1 h-4 w-4 shrink-0 text-tenue" />
          {TIENDAS.map((t) => <button key={t} type="button" onClick={() => setTienda(tienda === t ? null : t)} className={`${tienda === t ? 'chip-activo' : 'chip'} shrink-0 !px-2.5 !py-1 !text-xs`}>{t}</button>)}
        </div>
      </form>

      {tiendasUsadas.length > 0 && (
        <div className="-mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
          <button onClick={() => setVerTienda(null)} className={`${!verTienda ? 'chip-activo' : 'chip'} shrink-0`}>Todas</button>
          {tiendasUsadas.map((t) => <button key={t} onClick={() => setVerTienda(t)} className={`${verTienda === t ? 'chip-activo' : 'chip'} shrink-0`}>{t}</button>)}
        </div>
      )}

      {!filas.length ? (
        <Vacio icono={ShoppingCart} titulo="Tu lista está vacía" texto="Agrega los productos que necesitas comprar." />
      ) : (
        <div className="space-y-4">
          {grupos.map((g) => {
            const items = visibles.filter((i) => i.categoria === g).sort((a, b) => Number(a.comprado) - Number(b.comprado));
            return (
              <section key={g}>
                <div className="mb-2 flex items-center gap-2 px-1">
                  <span className="text-[13px] font-bold uppercase tracking-wider text-suave">{g}</span>
                  <span className="rounded-full bg-tarjeta2 px-2 py-0.5 text-[11px] font-bold text-suave">{items.filter((i) => i.comprado).length}/{items.length}</span>
                  <span className="h-px flex-1 bg-borde/60" />
                </div>
                <div className="card divide-y divide-borde/50 overflow-hidden">
                  {items.map((i) => (
                    <div key={i.id} className="flex items-center gap-3 px-3 py-2.5">
                      <button onClick={() => alternar(i)} aria-label={i.comprado ? 'Desmarcar' : 'Marcar comprado'}
                        className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition active:scale-90 ${i.comprado ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-acento-400/60'}`}>{i.comprado && <Check className="h-4 w-4" strokeWidth={3} />}</button>
                      <span onClick={() => alternar(i)} className={`min-w-0 flex-1 truncate text-[16px] ${i.comprado ? 'text-tenue line-through' : ''}`}>{i.nombre}</span>
                      {i.tienda && <span className="shrink-0 rounded-full bg-tarjeta2 px-2 py-0.5 text-[11px] text-suave">{i.tienda}</span>}
                      <button onClick={() => quitar(i)} className="p-1 text-tenue" aria-label="Quitar"><X className="h-4 w-4" /></button>
                    </div>
                  ))}
                </div>
              </section>
            );
          })}
          {comprados > 0 && <button onClick={limpiar} className="btn-secundario w-full"><Trash2 className="h-4 w-4" />Quitar los {comprados} comprados</button>}
        </div>
      )}
    </>
  );
}
