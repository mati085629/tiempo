// Registra los correos nuevos del banco. Lo usan la app al abrirse y la función `tiempo-push`
// cada 5 minutos con la app cerrada; tiempo_banco_resolver garantiza que ninguno entre dos veces.
import type { SupabaseClient } from '@supabase/supabase-js';
import { decidir, type Contexto, type Decision, type NuevaTrans, type NuevoMov } from './banco';
import type { CorreoBanco } from './tipos';

export interface Resuelto { correo: CorreoBanco; decision: Decision }

export async function resolverCorreo(db: SupabaseClient, id: string, estado: CorreoBanco['estado'], d: {
  movimiento?: NuevoMov; transferencia?: NuevaTrans; enlazar?: string; fijo?: { id: string; mes: string };
} = {}): Promise<boolean> {
  const { data, error } = await db.rpc('tiempo_banco_resolver', {
    p_correo: id, p_estado: estado, p_movimiento: d.movimiento ?? null, p_transferencia: d.transferencia ?? null,
    p_enlazar: d.enlazar ?? null, p_fijo: d.fijo?.id ?? null, p_mes: d.fijo?.mes ?? null,
  });
  if (error) throw new Error(error.message);
  return !!data;
}

export async function cargarContexto(db: SupabaseClient, uid: string): Promise<Contexto> {
  const leer = async (tabla: string, orden?: string) => {
    let q = db.from(`tiempo_${tabla}`).select('*').eq('user_id', uid);
    if (orden) q = q.order(orden, { ascending: false });
    const { data, error } = await q.limit(1000);
    if (error) throw new Error(error.message);
    return (data ?? []) as never[];
  };
  const [cuentas, categorias, movs, trans, correos, fijos, pagos] = await Promise.all([
    leer('cuentas'), leer('categorias'), leer('movimientos', 'fecha'), leer('transferencias', 'fecha'),
    leer('banco_correos', 'recibido'), leer('gastos_fijos'), leer('gastos_fijos_pagos', 'mes'),
  ]);
  (cuentas as { orden: number }[]).sort((a, b) => a.orden - b.orden);
  return { cuentas, categorias, movs, trans, correos, fijos, pagos };
}

/** Procesa los correos en estado "nuevo", del más viejo al más nuevo. */
export async function procesarCorreos(db: SupabaseClient, uid: string): Promise<Resuelto[]> {
  const { count, error } = await db.from('tiempo_banco_correos').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('estado', 'nuevo');
  if (error || !count) return [];
  let ctx = await cargarContexto(db, uid);
  const nuevos = ctx.correos.filter((c) => c.estado === 'nuevo').sort((a, b) => a.recibido.localeCompare(b.recibido));
  const hechos: Resuelto[] = [];
  for (const correo of nuevos) {
    const decision = decidir(correo, ctx);
    const ok = await resolverCorreo(db, correo.id, decision.estado, decision.registrar ? { movimiento: decision.transferencia ? undefined : decision.movimiento, transferencia: decision.transferencia } : {});
    if (ok) hechos.push({ correo, decision });
    // Se relee para que el siguiente correo vea lo que acaba de entrar.
    if (nuevos.length > 1) ctx = await cargarContexto(db, uid);
  }
  return hechos;
}
