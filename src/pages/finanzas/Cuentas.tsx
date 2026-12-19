import { useState } from 'react';
import { CreditCard, Pencil, Plus, Trash2 } from 'lucide-react';
import { Cargando, Encabezado, Tarjeta } from '../../components/ui';
import { FormCuenta } from '../../components/formularios';
import { borrar, conAviso, useTabla } from '../../lib/datos';
import { pesos } from '../../lib/formato';
import type { Cuenta, Movimiento } from '../../lib/tipos';

export function saldoCuenta(c: Cuenta, movs: Movimiento[]) {
  return movs.filter((m) => m.cuenta_id === c.id).reduce((s, m) => s + (m.tipo === 'ingreso' ? 1 : -1) * Number(m.monto), Number(c.saldo_inicial));
}

export default function Cuentas() {
  const { filas, cargando } = useTabla<Cuenta>('cuentas', { orden: ['orden', true] });
  const { filas: movs } = useTabla<Movimiento>('movimientos');
  const [form, setForm] = useState(false);
  const [editar, setEditar] = useState<Cuenta | null>(null);
  const total = filas.reduce((s, c) => s + saldoCuenta(c, movs), 0);
  const quitar = conAviso(async (c: Cuenta) => { if (confirm(`¿Borrar la cuenta ${c.nombre}? Sus movimientos quedan sin cuenta.`)) await borrar('cuentas', c.id); });
  return (
    <>
      <Encabezado icono={CreditCard} titulo="Cuentas" sub="Cuánto tienes en cada cuenta."
        accion={<button onClick={() => { setEditar(null); setForm(true); }} className="btn-primario"><Plus className="h-4 w-4" />Nueva</button>} />
      <Tarjeta className="mb-4">
        <div className="etiqueta !tracking-wider">Balance de cuentas</div>
        <div className={`mt-1 font-titulo text-[34px] font-bold num ${total < 0 ? 'text-red-400' : ''}`}>{pesos(total)}</div>
      </Tarjeta>
      {cargando ? <Cargando /> : (
        <ul className="space-y-3">
          {filas.map((c) => (
            <li key={c.id} className="card flex items-center gap-3 p-4">
              <span className="grid h-12 w-12 place-items-center rounded-xl" style={{ background: `${c.color}26`, color: c.color }}><CreditCard className="h-6 w-6" /></span>
              <div className="flex-1"><div className="text-[17px] font-medium">{c.nombre}</div><div className="text-sm capitalize text-suave">{c.tipo}</div></div>
              <span className="text-lg font-semibold num">{pesos(saldoCuenta(c, movs))}</span>
              <button onClick={() => { setEditar(c); setForm(true); }} className="btn-icono"><Pencil className="h-4 w-4" /></button>
              <button onClick={() => quitar(c)} className="btn-icono"><Trash2 className="h-4 w-4" /></button>
            </li>
          ))}
        </ul>
      )}
      <FormCuenta abierta={form} cerrar={() => setForm(false)} editar={editar} />
    </>
  );
}
