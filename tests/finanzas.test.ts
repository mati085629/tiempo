import { describe, expect, it } from 'vitest';
import { ahorradoMeta, alertasPresupuesto, fijosPorRegistrar, reporteMes, saldoCuenta } from '../src/lib/finanzas';
import type { Categoria, Cuenta, GastoFijo, Movimiento } from '../src/lib/tipos';

const mov = (id: string, tipo: 'gasto' | 'ingreso', monto: number, fecha: string, categoria_id: string | null = null, cuenta_id: string | null = 'b'): Movimiento =>
  ({ id, tipo, monto, fecha, categoria_id, cuenta_id, descripcion: '', gasto_fijo_id: null, creado: fecha });
const cat = (id: string, nombre: string): Categoria => ({ id, nombre, tipo: 'gasto', color: '#000', protegida: false });

describe('finanzas', () => {
  it('suma transferencias al saldo de cada cuenta', () => {
    const banco: Cuenta = { id: 'b', nombre: 'Bancolombia', tipo: 'banco', saldo_inicial: 100000, color: '', orden: 0 };
    const efe: Cuenta = { ...banco, id: 'e', nombre: 'Efectivo', saldo_inicial: 0 };
    const movs = [mov('1', 'ingreso', 50000, '2026-12-01'), mov('2', 'gasto', 20000, '2026-12-02')];
    const trans = [{ id: 't', fecha: '2026-12-03', monto: 30000, origen_id: 'b', destino_id: 'e', descripcion: '', creado: '' }];
    expect(saldoCuenta(banco, movs, trans)).toBe(100000);
    expect(saldoCuenta(efe, movs, trans)).toBe(30000);
  });

  it('registra solos los fijos automáticos cuyo día ya llegó y no están pagos', () => {
    const f = (id: string, dia: number, automatico = true): GastoFijo => ({ id, nombre: id, monto: 1, dia, categoria_id: null, activo: true, automatico });
    const r = fijosPorRegistrar([f('a', 5), f('b', 25), f('c', 1, false), f('d', 10)], [{ id: 'p', gasto_fijo_id: 'd', mes: '2026-12-01', movimiento_id: null }], new Date(2026, 11, 19));
    expect(r.map((x) => [x.fijo.id, x.fecha])).toEqual([['a', '2026-12-05']]);
    // febrero: día 31 → 28
    expect(fijosPorRegistrar([f('x', 31)], [], new Date(2027, 1, 28))[0].fecha).toBe('2027-02-28');
  });

  it('llena la meta con lo de su categoría desde que se creó', () => {
    const meta = { id: 'm', nombre: 'Viaje', objetivo: 1000000, ahorrado: 50000, fecha_limite: null, color: '', categoria_id: 'ah', creado: '2026-11-01T10:00:00Z' };
    const movs = [mov('1', 'gasto', 100000, '2026-10-30', 'ah'), mov('2', 'gasto', 150000, '2026-11-10', 'ah'), mov('3', 'gasto', 200000, '2026-11-23', 'ah'), mov('4', 'gasto', 9999, '2026-11-23', 'otra')];
    expect(ahorradoMeta(meta, movs)).toBe(400000);
    expect(ahorradoMeta({ ...meta, categoria_id: null }, movs)).toBe(50000);
  });

  it('avisa cuando una categoría pasa el 80%', () => {
    const cats = [cat('s', 'Salidas'), cat('m', 'Mercado'), cat('t', 'Transporte')];
    const pres = [{ id: '1', mes: '2026-12-01', categoria_id: 's', monto: 500000 }, { id: '2', mes: '2026-12-01', categoria_id: 'm', monto: 100000 }, { id: '3', mes: '2026-12-01', categoria_id: 't', monto: 100000 }];
    const movs = [mov('1', 'gasto', 564000, '2026-12-03', 's'), mov('2', 'gasto', 85000, '2026-12-05', 'm'), mov('3', 'gasto', 10000, '2026-12-05', 't')];
    expect(alertasPresupuesto(pres, movs, cats).map((a) => [a.categoria.nombre, a.pct, a.nivel])).toEqual([['Salidas', 113, 'pasado'], ['Mercado', 85, 'cerca']]);
  });

  it('compara el mes con el anterior', () => {
    const cats = [cat('s', 'Salidas'), cat('t', 'Transporte')];
    const r = reporteMes(
      [mov('1', 'gasto', 300000, '2026-11-02', 's'), mov('2', 'gasto', 100000, '2026-11-03', 't'), mov('3', 'ingreso', 1000000, '2026-11-01')],
      [mov('4', 'gasto', 200000, '2026-10-02', 's'), mov('5', 'ingreso', 500000, '2026-10-01')],
      cats, 20,
    );
    expect(r.gastos).toBe(400000);
    expect(r.cambioGastos).toBe(100);
    expect(r.cambioIngresos).toBe(100);
    expect(r.tasaAhorro).toBe(60);
    expect(r.promedioDiario).toBe(20000);
    expect(r.categorias.map((c) => [c.nombre, c.cambio])).toEqual([['Salidas', 50], ['Transporte', null]]);
    expect(r.mayores[0].monto).toBe(300000);
  });
});
