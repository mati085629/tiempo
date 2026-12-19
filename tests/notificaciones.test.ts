import { describe, expect, it } from 'vitest';
import { AJUSTES_BASE, ahoraColombia, avisosPendientes, masDias, type DatosAvisos } from '../src/lib/notificaciones';
import type { Bloque, Habito, Tarea } from '../src/lib/tipos';

const vacio: DatosAvisos = { bloques: [], tareas: [], habitos: [], regs: [], recordatorios: [], presupuestos: [], categorias: [], movs: [], fijos: [], pagosFijos: [] };
const en = (hora: string, fecha = '2026-12-19') => { const [h, m] = hora.split(':').map(Number); return { fecha, min: h * 60 + m, dow: new Date(`${fecha}T12:00:00Z`).getUTCDay() }; };
const claves = (d: Partial<DatosAvisos>, hora: string, fecha?: string) => avisosPendientes({ ...vacio, ...d }, AJUSTES_BASE, en(hora, fecha)).map((a) => a.clave);

describe('notificaciones', () => {
  it('hora de Colombia', () => {
    expect(ahoraColombia(new Date('2026-12-19T03:10:00Z'))).toEqual({ fecha: '2026-12-18', min: 22 * 60 + 10, dow: 5 });
    expect(masDias('2026-12-31', 1)).toBe('2027-01-01');
  });
  it('resumen de la mañana solo cerca de su hora', () => {
    expect(claves({}, '06:30')).toContain('resumen-2026-12-19');
    expect(claves({}, '06:55')).toContain('resumen-2026-12-19');
    expect(claves({}, '07:05')).not.toContain('resumen-2026-12-19');
    expect(claves({}, '06:20')).not.toContain('resumen-2026-12-19');
  });
  it('avisa antes de un bloque del sábado', () => {
    const b = { id: 'g', titulo: 'Gym', dia_semana: 6, fecha: null, inicio: '09:00:00', fin: '10:00:00', lugar: null, aviso_min: 15 } as Bloque;
    expect(claves({ bloques: [b] }, '08:45')).toContain('b-g-2026-12-19');
    expect(claves({ bloques: [b] }, '09:00')).not.toContain('b-g-2026-12-19');
    expect(claves({ bloques: [b] }, '08:45', '2026-12-20')).not.toContain('b-g-2026-12-20');
  });
  it('hábitos: faltantes o felicitación', () => {
    const h = { id: 'a', nombre: 'Gym', dias: [6], pausado: false } as Habito;
    const r = avisosPendientes({ ...vacio, habitos: [h] }, AJUSTES_BASE, en('20:00'));
    expect(r.find((x) => x.clave === 'h-2026-12-19')?.titulo).toBe('Te falta 1 hábito');
    const r2 = avisosPendientes({ ...vacio, habitos: [h], regs: [{ id: '1', habito_id: 'a', fecha: '2026-12-19' }] }, AJUSTES_BASE, en('20:00'));
    expect(r2.find((x) => x.clave === 'h-2026-12-19')?.titulo).toContain('Cumpliste');
  });
  it('tareas, fijos y registrar gastos', () => {
    const t = { id: 't', titulo: 'Taller', estado: 'pendiente', fecha: '2026-12-19', hora: '20:00' } as Tarea;
    expect(claves({ tareas: [t] }, '19:30')).toContain('t-t-2026-12-19');
    expect(claves({ tareas: [t] }, '18:00')).toContain('t-tarde-2026-12-19');
    const f = { id: 'f', nombre: 'Arriendo', monto: 1300000, dia: 20, activo: true, categoria_id: null };
    expect(claves({ fijos: [f] }, '19:00')).toContain('f-f-2026-12-01');
    expect(claves({ fijos: [f], pagosFijos: [{ id: 'p', gasto_fijo_id: 'f', mes: '2026-12-01', movimiento_id: null }] }, '19:00')).not.toContain('f-f-2026-12-01');
    expect(claves({}, '21:30')).toContain('g-2026-12-19');
  });
  it('resumen semanal solo los domingos', () => {
    expect(claves({}, '19:00', '2026-12-20')).toContain('s-2026-12-20');
    expect(claves({}, '19:00', '2026-12-19')).not.toContain('s-2026-12-19');
  });
});
