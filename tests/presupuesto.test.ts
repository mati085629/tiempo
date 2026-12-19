import { describe, expect, it } from 'vitest';
import { semanasDelMes } from '../src/lib/fechas';
import { leerMonto, pesos } from '../src/lib/formato';
import { proyeccionMes, semanaCategoria, semanaDe } from '../src/lib/presupuesto';

// Los números salen de las capturas de la app original (diciembre 2026, hoy 18).
describe('presupuesto', () => {
  const dic = new Date(2026, 11, 18);
  const semanas = semanasDelMes(dic);

  it('diciembre 2026 tiene 5 semanas de lunes a domingo', () => {
    expect(semanas.map((s) => [s.inicio.getDate(), s.fin.getDate()])).toEqual([[1, 6], [7, 13], [14, 20], [21, 27], [28, 31]]);
    expect(semanaDe('2026-12-03', semanas)).toBe(0);
    expect(semanaDe('2026-12-18', semanas)).toBe(2);
    expect(semanaDe('2026-11-30', semanas)).toBe(-1);
  });

  it('proyección al cierre y gasto por día', () => {
    const p = proyeccionMes(564000, 1800000, dic);
    expect(p.teQueda).toBe(1236000);
    expect(p.usadoPct).toBe(31);
    expect(Math.round(p.proyeccion)).toBe(971333);
    expect(Math.round(p.margen)).toBe(828667);
    expect(p.diasRestantes).toBe(13);
    expect(Math.round(p.porDia)).toBe(95077);
  });

  it('semana 3: arrastre de lo no gastado', () => {
    expect(semanaCategoria(200000, 5, [0, 0, 0], 2)).toMatchObject({ base: 40000, arrastre: 80000, disponible: 120000 });
    expect(semanaCategoria(800000, 5, [564000, 0, 0], 2)).toMatchObject({ base: 160000, arrastre: -244000, disponible: -84000 });
  });
});

describe('formato', () => {
  it('pesos colombianos', () => {
    expect(pesos(1236000)).toBe('$1.236.000');
    expect(pesos(-564000)).toBe('-$564.000');
    expect(leerMonto('1.300.000')).toBe(1300000);
    expect(leerMonto('$ 4650')).toBe(4650);
  });
});
