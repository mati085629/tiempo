import { describe, expect, it } from 'vitest';
import { ahoraYSiguiente, enTiempo, lineaDelDia, proximosFijos } from '../src/lib/inicio';
import type { Bloque, GastoFijo, Recordatorio, Tarea } from '../src/lib/tipos';

const sab = new Date(2026, 11, 19, 11, 30); // sábado 19 dic 2026
const bloque = (id: string, inicio: string, fin: string, extra: Partial<Bloque> = {}): Bloque =>
  ({ id, titulo: id, tipo: 'clase', dia_semana: 6, fecha: null, inicio, fin, lugar: null, color: '#000', aviso_min: 10, ...extra });

describe('inicio', () => {
  const bloques = [bloque('gym', '10:00:00', '12:00:00'), bloque('cine', '18:00:00', '20:00:00'), bloque('lunes', '08:00:00', '09:00:00', { dia_semana: 1 })];
  const recs: Recordatorio[] = [{ id: 'r', titulo: 'Llamar', fecha: '2026-12-19', hora: '15:00:00', hecho: false }];
  const tareas = [{ id: 't', titulo: 'Parcial', fecha: '2026-12-19', hora: '13:00', estado: 'pendiente' } as Tarea];

  it('arma la línea del día en orden y solo con lo de hoy', () => {
    expect(lineaDelDia(bloques, recs, tareas, sab).map((i) => i.id)).toEqual(['gym', 't', 'r', 'cine']);
  });

  it('dice qué pasa ahora y qué sigue', () => {
    const r = ahoraYSiguiente(lineaDelDia(bloques, recs, tareas, sab), 11 * 60 + 30);
    expect(r.actual?.id).toBe('gym');
    expect(r.quedanActual).toBe(30);
    expect(r.siguiente?.id).toBe('t');
    expect(r.faltan).toBe(90);
    expect(enTiempo(90)).toBe('1 h 30 min');
    expect(enTiempo(45)).toBe('45 min');
  });

  it('encuentra gastos fijos por pagar en los próximos días, también del mes siguiente', () => {
    const fijos: GastoFijo[] = [
      { id: 'a', nombre: 'Internet', monto: 90000, dia: 22, categoria_id: null, activo: true },
      { id: 'b', nombre: 'Arriendo', monto: 800000, dia: 1, categoria_id: null, activo: true },
      { id: 'c', nombre: 'Gym', monto: 70000, dia: 20, categoria_id: null, activo: true },
      { id: 'd', nombre: 'Viejo', monto: 1, dia: 21, categoria_id: null, activo: false },
    ];
    const pagos = [{ id: 'p', gasto_fijo_id: 'c', mes: '2026-12-01', movimiento_id: null }];
    const r = proximosFijos(fijos, pagos, sab, 14);
    expect(r.map((x) => [x.fijo.id, x.fecha, x.enDias])).toEqual([['a', '2026-12-22', 3], ['b', '2027-01-01', 13]]);
  });
});
