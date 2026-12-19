import { describe, expect, it } from 'vitest';
import { cuadriculaMes, masMinutos } from '../src/lib/agenda';
import { iso } from '../src/lib/fechas';

describe('agenda', () => {
  it('suma minutos a una hora', () => {
    expect(masMinutos('09:30', 60)).toBe('10:30');
    expect(masMinutos('23:30', 90)).toBe('23:59');
  });
  it('arma la cuadrícula del mes empezando en lunes', () => {
    const g = cuadriculaMes(new Date(2026, 11, 19)); // diciembre 2026 empieza martes
    expect(g).toHaveLength(42);
    expect(iso(g[0])).toBe('2026-11-30');
    expect(iso(g[1])).toBe('2026-12-01');
    expect(iso(g[41])).toBe('2027-01-10');
  });
});

import { carriles } from '../src/lib/agenda';
describe('carriles', () => {
  it('pone lado a lado lo que se cruza y deja solo lo que no', () => {
    const r = carriles([
      { id: 'a', inicio: '08:00', fin: '10:00' },
      { id: 'b', inicio: '09:00', fin: '09:30' },
      { id: 'c', inicio: '09:45', fin: '11:00' },
      { id: 'd', inicio: '12:00', fin: '13:00' },
    ]);
    expect(r.get('a')).toEqual({ col: 0, de: 2 });
    expect(r.get('b')).toEqual({ col: 1, de: 2 });
    expect(r.get('c')).toEqual({ col: 1, de: 2 });
    expect(r.get('d')).toEqual({ col: 0, de: 1 });
  });
});
