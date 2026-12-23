import { useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowLeftRight, ArrowUpCircle, Plus, Trash2 } from 'lucide-react';
import { Cargando, Encabezado, Vacio } from '../../components/ui';
import { AvisoBanco } from '../../components/AvisoBanco';
import { FormMovimiento } from '../../components/formularios';
import { borrar, conAviso, useTabla } from '../../lib/datos';
import { fechaCorta } from '../../lib/fechas';
import { pesosConSigno } from '../../lib/formato';
import type { Categoria, Cuenta, Movimiento } from '../../lib/tipos';

export default function Movimientos() {
  const { filas, cargando } = useTabla<Movimiento>('movimientos', { orden: ['fecha', false] });
  const { filas: categorias } = useTabla<Categoria>('categorias', { orden: ['nombre', true] });
  const { filas: cuentas } = useTabla<Cuenta>('cuentas');
  const [tipo, setTipo] = useState('');
  const [cat, setCat] = useState('');
  const [cuenta, setCuenta] = useState('');
  const [form, setForm] = useState(false);
  const [editar, setEditar] = useState<Movimiento | null>(null);

  const lista = useMemo(() => filas
    .filter((m) => (!tipo || m.tipo === tipo) && (!cat || m.categoria_id === cat) && (!cuenta || m.cuenta_id === cuenta))
    .sort((a, b) => b.fecha.localeCompare(a.fecha) || b.creado.localeCompare(a.creado)), [filas, tipo, cat, cuenta]);

  const quitar = conAviso(async (m: Movimiento) => { if (confirm(`¿Borrar "${m.descripcion}"?`)) await borrar('movimientos', m.id); });

  return (
    <>
      <Encabezado icono={ArrowLeftRight} titulo="Movimientos" sub="Registra tus ingresos y gastos."
        accion={<button onClick={() => { setEditar(null); setForm(true); }} className="btn-primario"><Plus className="h-4 w-4" />Nuevo</button>} />
      <AvisoBanco className="mb-4" />
      <div className="mb-4 flex flex-wrap gap-2">
        <select className="input !w-auto !rounded-full" value={tipo} onChange={(e) => setTipo(e.target.value)}>
          <option value="">Todos</option><option value="gasto">Gastos</option><option value="ingreso">Ingresos</option>
        </select>
        <select className="input !w-auto !rounded-full" value={cat} onChange={(e) => setCat(e.target.value)}>
          <option value="">Todas las categorías</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre} ({c.tipo})</option>)}
        </select>
        <select className="input !w-auto !rounded-full" value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
          <option value="">Todas las cuentas</option>
          {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
        </select>
      </div>
      {cargando ? <Cargando /> : !lista.length ? (
        <Vacio icono={ArrowLeftRight} titulo="Sin movimientos" texto="Registra tu primer gasto o ingreso con el botón Nuevo." />
      ) : (
        <ul className="space-y-3">
          {lista.map((m) => {
            const c = categorias.find((x) => x.id === m.categoria_id);
            const cu = cuentas.find((x) => x.id === m.cuenta_id);
            const ing = m.tipo === 'ingreso';
            return (
              <li key={m.id} className="card flex items-center gap-3.5 p-4">
                <button onClick={() => { setEditar(m); setForm(true); }} className="flex min-w-0 flex-1 items-center gap-3.5 text-left">
                  <span className={`grid h-12 w-12 shrink-0 place-items-center rounded-xl ${ing ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
                    {ing ? <ArrowUpCircle className="h-6 w-6" /> : <ArrowDownCircle className="h-6 w-6" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[17px] font-medium">{m.descripcion || c?.nombre || 'Movimiento'}</span>
                    <span className="block truncate text-sm text-suave">{[c?.nombre, cu?.nombre, fechaCorta(m.fecha)].filter(Boolean).join(' · ')}</span>
                  </span>
                  <span className={`text-lg font-semibold num ${ing ? 'text-emerald-400' : 'text-red-400'}`}>{pesosConSigno(m.monto, m.tipo)}</span>
                </button>
                <button onClick={() => quitar(m)} className="btn-icono" aria-label="Borrar"><Trash2 className="h-5 w-5" /></button>
              </li>
            );
          })}
        </ul>
      )}
      <FormMovimiento abierta={form} cerrar={() => setForm(false)} editar={editar} />
    </>
  );
}
