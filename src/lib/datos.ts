// Acceso a las tablas de Supabase. Cada tabla de Tiempo empieza por "tiempo_".
// useTabla carga las filas, y cuando cualquier pantalla cambia una tabla, las demás que la usan se recargan.
import { useCallback, useEffect, useState } from 'react';
import { supabase } from './supabase';

type Filtro = (q: any) => any; // eslint-disable-line @typescript-eslint/no-explicit-any

const oyentes = new Map<string, Set<() => void>>();
export function avisarCambio(tabla: string) {
  oyentes.get(tabla)?.forEach((f) => f());
}

export function useTabla<T extends { id: string }>(tabla: string, opciones: { filtro?: Filtro; orden?: [string, boolean]; deps?: unknown[] } = {}) {
  const { filtro, orden, deps = [] } = opciones;
  const [filas, setFilas] = useState<T[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    let q = supabase.from(`tiempo_${tabla}`).select('*');
    if (filtro) q = filtro(q);
    if (orden) q = q.order(orden[0], { ascending: orden[1] });
    const { data, error } = await q.limit(5000);
    if (error) setError(error.message);
    else { setFilas((data ?? []) as T[]); setError(null); }
    setCargando(false);
  }, [tabla, ...deps]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    cargar();
    const set = oyentes.get(tabla) ?? new Set();
    set.add(cargar);
    oyentes.set(tabla, set);
    return () => { set.delete(cargar); };
  }, [cargar, tabla]);

  return { filas, cargando, error, recargar: cargar };
}

export async function crear<T>(tabla: string, fila: Partial<T>): Promise<T> {
  const { data, error } = await supabase.from(`tiempo_${tabla}`).insert(fila as never).select().single();
  if (error) throw new Error(error.message);
  avisarCambio(tabla);
  return data as T;
}

export async function actualizar<T>(tabla: string, id: string, cambios: Partial<T>): Promise<void> {
  const { error } = await supabase.from(`tiempo_${tabla}`).update(cambios as never).eq('id', id);
  if (error) throw new Error(error.message);
  avisarCambio(tabla);
}

export async function borrar(tabla: string, id: string): Promise<void> {
  const { error } = await supabase.from(`tiempo_${tabla}`).delete().eq('id', id);
  if (error) throw new Error(error.message);
  avisarCambio(tabla);
}

/** Muestra el error al usuario sin romper la pantalla. */
export function conAviso<A extends unknown[]>(f: (...a: A) => Promise<unknown>) {
  return async (...a: A) => {
    try { await f(...a); } catch (e) { alert(`No se pudo guardar: ${(e as Error).message}`); }
  };
}
