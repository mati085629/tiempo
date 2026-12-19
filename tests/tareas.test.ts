import { describe, expect, it } from 'vitest';
import { grupoTarea } from '../src/lib/tareas';
import type { Tarea } from '../src/lib/tipos';

describe('tareas', () => {
  const t = (fecha: string | null) => ({ fecha } as Tarea);
  const hoy = new Date(2026, 11, 19, 15);
  it('agrupa por fecha', () => {
    expect(['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-26', '2026-12-27', null].map((f) => grupoTarea(t(f), hoy)))
      .toEqual(['vencidas', 'hoy', 'manana', 'semana', 'despues', 'sinfecha']);
  });
});
