import { useState } from 'react';
import { Check, Pencil, Plus, ReceiptText, Trash2 } from 'lucide-react';
import { Cargando, Encabezado, Tarjeta, Vacio } from '../../components/ui';
import { FormGastoFijo } from '../../components/formularios';
import { borrar, conAviso, crear, useTabla } from '../../lib/datos';
import { diasDelMes, inicioMes, iso, pad } from '../../lib/fechas';
import { pesos } from '../../lib/formato';
import type { Cuenta, GastoFijo, Movimiento, PagoFijo } from '../../lib/tipos';

export default function GastosFijos() {
  const hoy = new Date();
  const mes = iso(inicioMes(hoy));
  const { filas, cargando } = useTabla<GastoFijo>('gastos_fijos', { orden: ['dia', true] });
  const { filas: pagos } = useTabla<PagoFijo>('gastos_fijos_pagos', { filtro: (q) => q.eq('mes', mes), deps: [mes] });
  const { filas: cuentas } = useTabla<Cuenta>('cuentas', { orden: ['orden', true] });
  const [form, setForm] = useState(false);
  const [editar, setEditar] = useState<GastoFijo | null>(null);

  const activos = filas.filter((g) => g.activo);
  const pagado = (g: GastoFijo) => pagos.find((p) => p.gasto_fijo_id === g.id);
  const total = activos.reduce((s, g) => s + Number(g.monto), 0);
  const totalPagado = activos.filter(pagado).reduce((s, g) => s + Number(g.monto), 0);

  const alternar = conAviso(async (g: GastoFijo) => {
    const p = pagado(g);
    if (p) {
      if (!confirm(`¿Marcar ${g.nombre} como no pagado? Se borra el gasto que se registró.`)) return;
      if (p.movimiento_id) await borrar('movimientos', p.movimiento_id);
      await borrar('gastos_fijos_pagos', p.id);
      return;
    }
    const dia = Math.min(g.dia, diasDelMes(hoy));
    const fecha = `${mes.slice(0, 8)}${pad(Math.min(dia, hoy.getDate()))}`;
    const mov = await crear<Movimiento>('movimientos', {
      tipo: 'gasto', monto: g.monto, descripcion: g.nombre, categoria_id: g.categoria_id, cuenta_id: g.cuenta_id ?? cuentas[0]?.id ?? null, fecha, gasto_fijo_id: g.id,
    });
    await crear('gastos_fijos_pagos', { gasto_fijo_id: g.id, mes, movimiento_id: mov.id });
  });

  const quitar = conAviso(async (g: GastoFijo) => { if (confirm(`¿Borrar el gasto fijo ${g.nombre}?`)) await borrar('gastos_fijos', g.id); });

  function estado(g: GastoFijo) {
    if (pagado(g)) return 'pagado';
    const falta = g.dia - hoy.getDate();
    return falta < 0 ? 'venció' : falta === 0 ? 'vence hoy' : `vence en ${falta} día${falta === 1 ? '' : 's'}`;
  }

  return (
    <>
      <Encabezado icono={ReceiptText} titulo="Gastos fijos" sub="Lo que pagas cada mes, aparte del presupuesto."
        accion={<button onClick={() => { setEditar(null); setForm(true); }} className="btn-primario"><Plus className="h-4 w-4" />Agregar</button>} />
      <Tarjeta className="mb-4">
        <div className="text-sm text-suave">Total fijo del mes</div>
        <div className="mt-1 font-titulo text-[32px] font-bold num">{pesos(total)}</div>
        <div className="mt-1 text-[15px]"><span className="text-emerald-400">Pagado {pesos(totalPagado)}</span><span className="ml-4 text-suave">Pendiente {pesos(total - totalPagado)}</span></div>
      </Tarjeta>
      {cargando ? <Cargando /> : !activos.length ? (
        <Vacio icono={ReceiptText} titulo="Sin gastos fijos" texto="Agrega el arriendo, las cuotas o los servicios que pagas cada mes." />
      ) : (
        <ul className="space-y-3">
          {activos.map((g) => {
            const p = !!pagado(g);
            const e = estado(g);
            return (
              <li key={g.id} className="card flex items-center gap-2.5 p-4">
                <button onClick={() => alternar(g)} aria-label={p ? 'Marcar no pagado' : 'Marcar pagado'}
                  className={`grid h-11 w-11 shrink-0 place-items-center rounded-full border transition ${p ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-borde text-suave hover:border-emerald-500'}`}>
                  <Check className="h-5 w-5" />
                </button>
                <div className="min-w-0 flex-1">
                  <div className={`truncate text-[17px] font-medium ${p ? 'text-suave line-through' : ''}`}>{g.nombre}</div>
                  <div className={`flex items-center gap-1.5 whitespace-nowrap text-sm ${e === 'venció' ? 'text-red-400' : 'text-suave'}`}>Día {g.dia} · {e}
                    {g.automatico && <span className="rounded-full bg-acento-400/15 px-1.5 py-0.5 text-[10px] font-bold text-acento-400">AUTO</span>}</div>
                </div>
                <span className="font-semibold num">{pesos(g.monto)}</span>
                <button onClick={() => { setEditar(g); setForm(true); }} className="btn-icono !h-8 !w-8" aria-label="Editar"><Pencil className="h-4 w-4" /></button>
                <button onClick={() => quitar(g)} className="btn-icono !h-8 !w-8" aria-label="Borrar"><Trash2 className="h-4 w-4" /></button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-4 text-sm text-tenue">Al marcar un gasto fijo como pagado se registra el gasto en Movimientos. Los que tienen <b className="text-acento-400">AUTO</b> se registran solos el día de pago.</p>
      <FormGastoFijo abierta={form} cerrar={() => setForm(false)} editar={editar} />
    </>
  );
}
