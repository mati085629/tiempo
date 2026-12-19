import { useState } from 'react';
import { ArrowLeftRight, ArrowRight, Banknote, CreditCard, Landmark, Pencil, PiggyBank, Plus, Trash2, Wallet } from 'lucide-react';
import { Cargando, Encabezado } from '../../components/ui';
import { FormCuenta, FormTransferencia } from '../../components/formularios';
import { borrar, conAviso, useTabla } from '../../lib/datos';
import { fechaCorta } from '../../lib/fechas';
import { pesos } from '../../lib/formato';
import { saldoCuenta } from '../../lib/finanzas';
import type { Cuenta, Movimiento, Transferencia } from '../../lib/tipos';

const ICONO = { banco: Landmark, efectivo: Banknote, tarjeta: CreditCard, ahorro: PiggyBank, otra: Wallet } as const;

export default function Cuentas() {
  const { filas, cargando } = useTabla<Cuenta>('cuentas', { orden: ['orden', true] });
  const { filas: movs } = useTabla<Movimiento>('movimientos');
  const { filas: trans } = useTabla<Transferencia>('transferencias', { orden: ['fecha', false] });
  const [form, setForm] = useState(false);
  const [transferir, setTransferir] = useState(false);
  const [editar, setEditar] = useState<Cuenta | null>(null);
  const total = filas.reduce((s, c) => s + saldoCuenta(c, movs, trans), 0);
  const nombre = (id: string) => filas.find((c) => c.id === id)?.nombre ?? '—';
  const quitar = conAviso(async (c: Cuenta) => { if (confirm(`¿Borrar la cuenta ${c.nombre}? Sus movimientos quedan sin cuenta y sus transferencias se borran.`)) await borrar('cuentas', c.id); });
  const quitarT = conAviso(async (t: Transferencia) => { if (confirm('¿Borrar esta transferencia?')) await borrar('transferencias', t.id); });

  return (
    <>
      <Encabezado icono={CreditCard} titulo="Cuentas" sub="Cuánto tienes en cada cuenta."
        accion={<button onClick={() => { setEditar(null); setForm(true); }} className="btn-secundario"><Plus className="h-4 w-4" />Cuenta</button>} />

      <section className="mb-4 overflow-hidden rounded-[26px] border border-acento-400/30 bg-gradient-to-br from-acento-400/15 via-tarjeta to-cielo/10 p-5">
        <div className="text-[13px] text-suave">Total en cuentas</div>
        <div className={`mt-1 font-titulo text-[34px] font-bold leading-tight num ${total < 0 ? 'text-rose-400' : ''}`}>{pesos(total)}</div>
        <button onClick={() => setTransferir(true)} disabled={filas.length < 2} className="btn-primario mt-4 w-full py-3"><ArrowLeftRight className="h-4 w-4" />Transferir entre cuentas</button>
        {filas.length < 2 && <p className="mt-2 text-center text-xs text-tenue">Necesitas al menos dos cuentas.</p>}
      </section>

      {cargando ? <Cargando /> : (
        <ul className="space-y-2.5">
          {filas.map((c) => {
            const I = ICONO[c.tipo as keyof typeof ICONO] ?? Wallet;
            const saldo = saldoCuenta(c, movs, trans);
            const pctTotal = total > 0 && saldo > 0 ? Math.round((saldo / total) * 100) : 0;
            return (
              <li key={c.id} className="card p-4">
                <div className="flex items-center gap-3">
                  <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl" style={{ background: `${c.color}26`, color: c.color }}><I className="h-6 w-6" /></span>
                  <div className="min-w-0 flex-1"><div className="truncate text-[17px] font-semibold">{c.nombre}</div><div className="text-sm capitalize text-suave">{c.tipo}</div></div>
                  <span className={`text-lg font-bold num ${saldo < 0 ? 'text-rose-400' : ''}`}>{pesos(saldo)}</span>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-tarjeta2"><div className="h-full rounded-full" style={{ width: `${pctTotal}%`, background: c.color }} /></div>
                  <span className="w-9 text-right text-xs text-tenue">{pctTotal}%</span>
                  <button onClick={() => { setEditar(c); setForm(true); }} className="btn-icono !h-8 !w-8" aria-label="Editar"><Pencil className="h-4 w-4" /></button>
                  <button onClick={() => quitar(c)} className="btn-icono !h-8 !w-8" aria-label="Borrar"><Trash2 className="h-4 w-4" /></button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      {trans.length > 0 && (
        <section className="card mt-4 p-5">
          <h2 className="mb-3 text-[17px] font-semibold">Transferencias</h2>
          <ul className="space-y-2">
            {trans.slice(0, 20).map((t) => (
              <li key={t.id} className="flex items-center gap-3 rounded-2xl bg-tarjeta2/50 px-3 py-2.5">
                <ArrowLeftRight className="h-4 w-4 shrink-0 text-acento-400" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1 truncate text-[15px] font-medium">{nombre(t.origen_id)}<ArrowRight className="h-3.5 w-3.5 text-tenue" />{nombre(t.destino_id)}</div>
                  <div className="truncate text-[13px] text-suave">{fechaCorta(t.fecha)}{t.descripcion ? ` · ${t.descripcion}` : ''}</div>
                </div>
                <span className="font-semibold num">{pesos(t.monto)}</span>
                <button onClick={() => quitarT(t)} className="btn-icono !h-8 !w-8" aria-label="Borrar"><Trash2 className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <FormCuenta abierta={form} cerrar={() => setForm(false)} editar={editar} />
      <FormTransferencia abierta={transferir} cerrar={() => setTransferir(false)} />
    </>
  );
}
