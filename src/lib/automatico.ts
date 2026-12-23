// Tareas que la app hace sola al abrirse: registrar los gastos fijos del mes y los correos nuevos del banco.
import { useEffect } from 'react';
import { supabase } from './supabase';
import { avisarCambio, useTabla } from './datos';
import { fijosPorRegistrar } from './finanzas';
import { procesarCorreos } from './bancoProceso';
import type { CorreoBanco, Cuenta, GastoFijo, PagoFijo } from './tipos';
import { iso, inicioMes } from './fechas';

const enCurso = new Set<string>();

export function useFijosAutomaticos() {
  const mes = iso(inicioMes(new Date()));
  const { filas: fijos, cargando: c1 } = useTabla<GastoFijo>('gastos_fijos');
  const { filas: pagos, cargando: c2 } = useTabla<PagoFijo>('gastos_fijos_pagos', { filtro: (q) => q.eq('mes', mes), deps: [mes] });
  const { filas: cuentas, cargando: c3 } = useTabla<Cuenta>('cuentas', { orden: ['orden', true] });

  useEffect(() => {
    if (c1 || c2 || c3) return;
    const pendientes = fijosPorRegistrar(fijos, pagos, new Date()).filter((p) => !enCurso.has(`${p.fijo.id}${p.mes}`));
    if (!pendientes.length) return;
    (async () => {
      for (const { fijo, fecha, mes: m } of pendientes) {
        enCurso.add(`${fijo.id}${m}`);
        // Primero el "pagado" (único por mes): si ya existe, otro dispositivo lo registró y no se duplica.
        const { data: pago, error } = await supabase.from('tiempo_gastos_fijos_pagos').insert({ gasto_fijo_id: fijo.id, mes: m } as never).select().single();
        if (error || !pago) continue;
        const { data: mov } = await supabase.from('tiempo_movimientos').insert({
          tipo: 'gasto', monto: fijo.monto, descripcion: fijo.nombre, categoria_id: fijo.categoria_id,
          cuenta_id: fijo.cuenta_id ?? cuentas[0]?.id ?? null, fecha, gasto_fijo_id: fijo.id,
        } as never).select().single();
        if (mov) await supabase.from('tiempo_gastos_fijos_pagos').update({ movimiento_id: (mov as { id: string }).id } as never).eq('id', (pago as { id: string }).id);
      }
      avisarCambio('gastos_fijos_pagos');
      avisarCambio('movimientos');
    })();
  }, [c1, c2, c3, fijos, pagos, cuentas]);
}

let bancoEnCurso = false;

/** Registra los correos del banco que llegaron y revisa de nuevo cada vez que se vuelve a la app. */
export function useBancoAutomatico(uid?: string) {
  const { filas, recargar } = useTabla<CorreoBanco>('banco_correos', { filtro: (q) => q.eq('estado', 'nuevo') });

  useEffect(() => {
    const alVolver = () => { if (document.visibilityState === 'visible') recargar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => document.removeEventListener('visibilitychange', alVolver);
  }, [recargar]);

  useEffect(() => {
    if (!uid || !filas.length || bancoEnCurso) return;
    bancoEnCurso = true;
    procesarCorreos(supabase, uid)
      .then((hechos) => { if (hechos.length) ['movimientos', 'transferencias', 'banco_correos'].forEach(avisarCambio); })
      .catch((e) => console.error('banco', e))
      .finally(() => { bancoEnCurso = false; });
  }, [uid, filas]);
}
