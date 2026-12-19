// Ejecuta las acciones que propone el asistente, después de que el usuario confirma.
import { borrar, crear } from './datos';
import { supabase } from './supabase';
import type { Categoria } from './tipos';

export interface AccionIA {
  tipo: 'crear_bloque' | 'borrar_bloque' | 'crear_tarea' | 'crear_recordatorio' | 'crear_movimiento' | 'crear_habito';
  titulo: string; fecha: string | null; dia_semana: number | null; inicio: string | null; fin: string | null; lugar: string | null;
  bloque_tipo: string | null; monto: number | null; movimiento: string | null; categoria: string | null; prioridad: string | null; bloque_id: string | null;
}

const COLOR: Record<string, string> = { clase: '#8b5cf6', evento: '#10b981', entreno: '#f97316', personal: '#14b8a6' };
const DIA = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];

export function describir(a: AccionIA): string {
  const cuando = [a.fecha, a.dia_semana !== null ? `${DIA[a.dia_semana]} (cada semana)` : null, a.inicio && a.fin ? `${a.inicio}–${a.fin}` : a.inicio].filter(Boolean).join(' · ');
  const verbo = {
    crear_bloque: 'Agregar al horario', borrar_bloque: 'Borrar del horario', crear_tarea: 'Nueva tarea', crear_recordatorio: 'Recordatorio',
    crear_movimiento: a.movimiento === 'ingreso' ? 'Registrar ingreso' : 'Registrar gasto', crear_habito: 'Nuevo hábito',
  }[a.tipo];
  return `${verbo}: ${a.titulo}${a.monto ? ` · $${a.monto.toLocaleString('es-CO')}` : ''}${cuando ? ` · ${cuando}` : ''}`;
}

export async function ejecutar(acciones: AccionIA[]) {
  const { data: cats } = await supabase.from('tiempo_categorias').select('*');
  for (const a of acciones) {
    switch (a.tipo) {
      case 'crear_bloque': {
        const t = ['clase', 'evento', 'entreno', 'personal'].includes(a.bloque_tipo ?? '') ? a.bloque_tipo! : 'evento';
        await crear('bloques', { titulo: a.titulo, tipo: t, fecha: a.dia_semana !== null ? null : a.fecha, dia_semana: a.dia_semana, inicio: a.inicio, fin: a.fin, lugar: a.lugar, color: COLOR[t] });
        break;
      }
      case 'borrar_bloque':
        if (a.bloque_id) await borrar('bloques', a.bloque_id);
        break;
      case 'crear_tarea':
        await crear('tareas', { titulo: a.titulo, fecha: a.fecha, hora: a.inicio, prioridad: ['baja', 'media', 'alta'].includes(a.prioridad ?? '') ? a.prioridad : 'media' });
        break;
      case 'crear_recordatorio':
        await crear('recordatorios', { titulo: a.titulo, fecha: a.fecha ?? new Date().toISOString().slice(0, 10), hora: a.inicio });
        break;
      case 'crear_movimiento': {
        const tipo = a.movimiento === 'ingreso' ? 'ingreso' : 'gasto';
        const cat = (cats as Categoria[] | null)?.find((c) => c.tipo === tipo && c.nombre.toLowerCase() === (a.categoria ?? '').toLowerCase());
        if (a.monto && a.monto > 0) await crear('movimientos', { tipo, monto: a.monto, descripcion: a.titulo, categoria_id: cat?.id ?? null, ...(a.fecha ? { fecha: a.fecha } : {}) });
        break;
      }
      case 'crear_habito':
        await crear('habitos', { nombre: a.titulo });
        break;
    }
  }
}
