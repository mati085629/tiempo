import { useState } from 'react';
import { Minus, Pencil, PiggyBank, Plus, Trash2 } from 'lucide-react';
import { Cargando, Encabezado, Tarjeta, Vacio } from '../../components/ui';
import { FormMeta } from '../../components/formularios';
import { actualizar, borrar, conAviso, useTabla } from '../../lib/datos';
import { fechaCorta } from '../../lib/fechas';
import { leerMonto, pct, pesos } from '../../lib/formato';
import { ahorradoMeta } from '../../lib/finanzas';
import type { Categoria, Meta, Movimiento } from '../../lib/tipos';

export default function Metas() {
  const { filas, cargando } = useTabla<Meta>('metas', { orden: ['creado', true] });
  const { filas: movs } = useTabla<Movimiento>('movimientos');
  const { filas: categorias } = useTabla<Categoria>('categorias');
  const [form, setForm] = useState(false);
  const [editar, setEditar] = useState<Meta | null>(null);

  const mover = conAviso(async (m: Meta, signo: 1 | -1) => {
    const v = leerMonto(prompt(signo > 0 ? `¿Cuánto abonas a ${m.nombre}?` : `¿Cuánto retiras de ${m.nombre}?`) ?? '');
    if (v > 0) await actualizar<Meta>('metas', m.id, { ahorrado: m.categoria_id ? Number(m.ahorrado) + signo * v : Math.max(0, Number(m.ahorrado) + signo * v) });
  });
  const quitar = conAviso(async (m: Meta) => { if (confirm(`¿Borrar la meta ${m.nombre}?`)) await borrar('metas', m.id); });

  return (
    <>
      <Encabezado icono={PiggyBank} titulo="Metas" sub="Lo que estás ahorrando y cuánto te falta."
        accion={<button onClick={() => { setEditar(null); setForm(true); }} className="btn-primario"><Plus className="h-4 w-4" />Nueva</button>} />
      {cargando ? <Cargando /> : !filas.length ? (
        <Vacio icono={PiggyBank} titulo="Sin metas" texto="Crea una meta de ahorro: un viaje, un fondo de emergencia, un carro." />
      ) : (
        <div className="space-y-3">
          {filas.map((m) => {
            const ahorrado = ahorradoMeta(m, movs);
            const p = pct(ahorrado, m.objetivo);
            const ligada = categorias.find((c) => c.id === m.categoria_id);
            return (
              <Tarjeta key={m.id}>
                <div className="flex items-center gap-2">
                  <span className="h-3 w-3 rounded-full" style={{ background: m.color }} />
                  <span className="flex-1 text-lg font-medium">{m.nombre}</span>
                  <span className="font-semibold text-emerald-400">{p}%</span>
                  <button onClick={() => { setEditar(m); setForm(true); }} className="btn-icono !h-8 !w-8"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => quitar(m)} className="btn-icono !h-8 !w-8"><Trash2 className="h-4 w-4" /></button>
                </div>
                <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-tarjeta2"><div className="h-full rounded-full" style={{ width: `${Math.min(p, 100)}%`, background: m.color }} /></div>
                <div className="mt-3 flex justify-between text-[15px] text-suave">
                  <span>Ahorrado: <b className="text-texto num">{pesos(ahorrado)}</b></span>
                  <span>Meta: <b className="text-texto num">{pesos(m.objetivo)}</b></span>
                </div>
                {m.fecha_limite && <div className="mt-1 text-sm text-tenue">Fecha límite {fechaCorta(m.fecha_limite)} · faltan {pesos(Math.max(0, m.objetivo - ahorrado))}</div>}
                {ligada && <div className="mt-1 text-sm text-acento-400">Se llena sola con lo que registres en {ligada.nombre}</div>}
                <div className="mt-3 flex gap-2">
                  <button onClick={() => mover(m, 1)} className="btn-secundario flex-1"><Plus className="h-4 w-4" />Abonar</button>
                  <button onClick={() => mover(m, -1)} className="btn-secundario flex-1"><Minus className="h-4 w-4" />Retirar</button>
                </div>
              </Tarjeta>
            );
          })}
        </div>
      )}
      <FormMeta abierta={form} cerrar={() => setForm(false)} editar={editar} />
    </>
  );
}
