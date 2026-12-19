import { describe, expect, it } from 'vitest';
import { mapaHabitos, racha } from '../src/lib/habitos';
import type { Habito, RegistroHabito } from '../src/lib/tipos';

describe('hábitos', () => {
  const hoy = new Date(2026, 11, 19, 15); // sábado
  const h = { id: 'a', dias: [0, 1, 2, 3, 4, 5, 6], pausado: false } as Habito;
  const b = { id: 'b', dias: [6], pausado: false } as Habito;
  const regs = [{ habito_id: 'a', fecha: '2026-12-18' }, { habito_id: 'a', fecha: '2026-12-19' }] as RegistroHabito[];
  it('mapa de 12 semanas termina en la semana actual', () => {
    const m = mapaHabitos([h, b], regs, 12, hoy);
    expect(m).toHaveLength(12);
    expect(m[11]).toEqual([0, 0, 0, 0, 100, 50, null]);
  });
  it('racha cuenta días seguidos', () => {
    expect(racha(h, regs, hoy)).toBe(2);
  });
});
