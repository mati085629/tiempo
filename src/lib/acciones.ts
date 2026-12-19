// Acciones compartidas entre pantallas.
import { actualizar, crear } from './datos';
import { siguienteFecha } from './tareas';
import type { Tarea } from './tipos';

/** Marca una tarea hecha (o la reabre). Si es recurrente, crea la siguiente. */
export async function alternarTarea(t: Tarea) {
  if (t.estado === 'hecha') {
    await actualizar<Tarea>('tareas', t.id, { estado: 'pendiente', completada_en: null });
    return;
  }
  await actualizar<Tarea>('tareas', t.id, { estado: 'hecha', completada_en: new Date().toISOString() });
  const sig = siguienteFecha(t);
  if (sig) {
    await crear<Tarea>('tareas', {
      titulo: t.titulo, descripcion: t.descripcion, prioridad: t.prioridad, fecha: sig, hora: t.hora, recurrente: true,
      recurrencia: t.recurrencia, universidad: t.universidad, subtareas: t.subtareas.map((s) => ({ ...s, hecha: false })),
    });
  }
}
