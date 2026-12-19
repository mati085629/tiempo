import { useState, type FormEvent } from 'react';
import { Check, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { Vacio } from '../components/ui';
import { borrar, conAviso, crear, actualizar, useTabla } from '../lib/datos';
import { supabase } from '../lib/supabase';
import { avisarCambio } from '../lib/datos';
import type { ItemMercado } from '../lib/tipos';

const CATEGORIAS = ['🍎 Comida', '🥛 Lácteos', '🥩 Carnes', '🧴 Aseo', '🏠 Hogar', '💊 Farmacia', '📦 Otros'];
const TIENDAS = ['Cualquier tienda', 'D1', 'Ara', 'Éxito', 'Carulla', 'Olímpica', 'Plaza de mercado'];

export default function Mercado() {
  const { filas } = useTabla<ItemMercado>('mercado', { orden: ['creado', true] });
  const [nombre, setNombre] = useState('');
  const [categoria, setCategoria] = useState(CATEGORIAS[0]);
  const [tienda, setTienda] = useState(TIENDAS[0]);

  const agregar = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim()) return;
    await crear('mercado', { nombre: nombre.trim(), categoria, tienda: tienda === TIENDAS[0] ? null : tienda });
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

  const grupos = [...new Set(filas.map((i) => i.categoria))];

  return (
    <>
      <h1 className="text-[32px] font-bold">Mercado</h1>
      <p className="mb-4 text-suave">Agrega tus productos</p>
      <form onSubmit={agregar} className="mb-3 flex gap-3">
        <input className="input !rounded-2xl !py-3.5 text-[17px]" placeholder="Agregar producto..." value={nombre} onChange={(e) => setNombre(e.target.value)} />
        <button className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-acento-500 text-sobre"><Plus className="h-6 w-6" /></button>
      </form>
      <div className="mb-5 grid grid-cols-2 gap-3">
        <select className="input !rounded-full" value={categoria} onChange={(e) => setCategoria(e.target.value)}>{CATEGORIAS.map((c) => <option key={c}>{c}</option>)}</select>
        <select className="input !rounded-full" value={tienda} onChange={(e) => setTienda(e.target.value)}>{TIENDAS.map((c) => <option key={c}>{c}</option>)}</select>
      </div>
      {!filas.length ? (
        <Vacio icono={ShoppingCart} titulo="Tu lista está vacía" texto="Agrega los productos que necesitas comprar." />
      ) : (
        <div className="space-y-5">
          {grupos.map((g) => (
            <div key={g}>
              <h2 className="mb-2 font-semibold text-suave">{g}</h2>
              <div className="space-y-2">
                {filas.filter((i) => i.categoria === g).sort((a, b) => Number(a.comprado) - Number(b.comprado)).map((i) => (
                  <div key={i.id} className="card flex items-center gap-3 px-4 py-3">
                    <button onClick={() => alternar(i)} className={`grid h-7 w-7 place-items-center rounded-full border-2 ${i.comprado ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-borde'}`}>{i.comprado && <Check className="h-4 w-4" />}</button>
                    <span className={`flex-1 text-[17px] ${i.comprado ? 'text-suave line-through' : ''}`}>{i.nombre}</span>
                    {i.tienda && <span className="text-sm text-tenue">{i.tienda}</span>}
                    <button onClick={() => quitar(i)} className="btn-icono"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </div>
          ))}
          {filas.some((i) => i.comprado) && <button onClick={limpiar} className="btn-secundario w-full">Quitar los comprados</button>}
        </div>
      )}
    </>
  );
}
