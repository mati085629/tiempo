import { describe, expect, it } from 'vitest';
import { avisosBanco, decidir, leerAlerta, leerValor, yaVinoDelBanco, type Contexto } from '../src/lib/banco';
import { claveComercio, sugerirCategoria } from '../src/lib/categorizar';
import type { Categoria, CorreoBanco, Cuenta, GastoFijo, Movimiento } from '../src/lib/tipos';

const cat = (id: string, nombre: string, tipo: 'gasto' | 'ingreso' = 'gasto'): Categoria => ({ id, nombre, tipo, color: '', protegida: false });
const categorias = [cat('alm', 'Almuerzos'), cat('mer', 'Mercado'), cat('tra', 'Transporte'), cat('sal', 'Salidas'), cat('sar', 'Salidas Sarah'), cat('otr', 'Otros'), cat('sue', 'Salario', 'ingreso')];
const cuenta = (id: string, nombre: string, tipo: string): Cuenta => ({ id, nombre, tipo, saldo_inicial: 0, color: '', orden: 0 });
const banco = cuenta('b', 'Bancolombia', 'banco'), efectivo = cuenta('e', 'Efectivo', 'efectivo');
const llego = '2026-12-23T20:00:00Z';
const correo = (id: string, texto: string, mas: Partial<CorreoBanco> = {}): CorreoBanco => ({ id, gmail_id: id, recibido: llego, texto, estado: 'nuevo', movimiento_id: null, transferencia_id: null, creado: llego, ...mas });
const mov = (id: string, mas: Partial<Movimiento>): Movimiento => ({ id, fecha: '2026-12-23', descripcion: '', tipo: 'gasto', monto: 1, categoria_id: null, cuenta_id: 'b', gasto_fijo_id: null, creado: llego, ...mas });
const ctx = (mas: Partial<Contexto> = {}): Contexto => ({ cuentas: [banco, efectivo], categorias, movs: [], trans: [], correos: [], fijos: [], pagos: [], ...mas });

const COMPRA = 'Bancolombia: Compraste $64.460,00 en JERONIMO MARTINS con tu T.Deb *8915, el 23/12/2026 a las 14:05. Si tienes dudas, encuentranos aqui: 6045109095.';
const RARO = 'Bancolombia: Compraste $20.000 en ZXQ INVERSIONES con tu T.Deb *8915, el 23/12/2026 a las 10:00.';

describe('leer alertas de Bancolombia', () => {
  it('entiende los dos formatos de valor', () => {
    expect(['64.460,00', '64,460.00', '64.460', '1,700,202', '45900', '45900.00', '12,99'].map(leerValor)).toEqual([64460, 64460, 64460, 1700202, 45900, 45900, 12.99]);
  });
  it.each([
    [COMPRA, 'compra', 'gasto', 64460, 'Jeronimo Martins', '14:05'],
    ['Bancolombia: Compraste COP52.000,00 en RAPPI COLOMBIA*DL con tu T.Cred *1234, el 23/12/2026 a las 09:50.', 'compra', 'gasto', 52000, 'Rappi Colombia*Dl', '09:50'],
    ['Bancolombia le informa Compra por $12.500,00 en D1 SAS 14:02. 23/12/2026 T.Deb *8915.', 'compra', 'gasto', 12500, 'D1 Sas', '14:02'],
    ['Bancolombia: Transferiste $60,000.00 desde tu cuenta *8403 a la cuenta *00012345678 el 23/12/2026 a las 10:32.', 'transferencia_enviada', 'gasto', 60000, 'Cuenta *5678', '10:32'],
    ['Transferiste $60.000 desde tu cuenta *8403', 'transferencia_enviada', 'gasto', 60000, '', null],
    ['Bancolombia: Recibiste un pago de NOMINA de EMPRESA SAS por $1,700,202.00 en tu cuenta de Ahorros el 23/12/2026 a las 09:15.', 'recibido', 'ingreso', 1700202, 'Nomina de Empresa Sas', '09:15'],
    ['Bancolombia: Recibiste una transferencia por $50.000 de JUAN PEREZ en tu cuenta **8403, el 23/12/2026 a las 17:29', 'recibido', 'ingreso', 50000, 'Juan Perez', '17:29'],
    ['Bancolombia: Retiraste $200.000,00 en CAJERO CALLE 80 de tu T.Deb **8915 el 23/12/2026 a las 12:00.', 'retiro', 'gasto', 200000, 'Cajero Calle 80', '12:00'],
    ['Bancolombia: Pagaste $45,900.00 a CLARO MOVIL desde tu producto *8403 el 23/12/2026 08:12:50.', 'pago', 'gasto', 45900, 'Claro Movil', '08:12'],
    ['Bancolombia: Pagaste $1.200.000 a tu tarjeta de credito *1234 desde tu cuenta *8403 el 23/12/2026 a las 08:12.', 'pago_tarjeta', 'gasto', 1200000, '', '08:12'],
  ])('%s', (texto, clase, tipo, monto, comercio, hora) => {
    expect(leerAlerta(texto, llego)).toMatchObject({ clase, tipo, monto, comercio, hora, fecha: '2026-12-23', enPesos: true });
  });
  it('no confunde publicidad ni compras rechazadas', () => {
    expect(leerAlerta('Tu compra por $50.000 en EXITO no fue exitosa.', llego)).toBeNull();
    expect(leerAlerta('Pide tu crédito desde $1.000.000 hoy', llego)).toBeNull();
    expect(decidir(correo('x', 'Gana hasta $500.000 con tus puntos'), ctx()).estado).toBe('ignorado');
  });
  it('usa el día de llegada en Colombia si el correo no trae fecha', () => {
    expect(leerAlerta('Compraste $5.000 en ARA', '2026-12-24T03:00:00Z')!.fecha).toBe('2026-12-23');
  });
});

describe('adivinar la categoría', () => {
  const s = (t: string, ej: Parameters<typeof sugerirCategoria>[3] = []) => sugerirCategoria(t, 'gasto', categorias, ej);
  it('por comercio conocido y por nombre de la categoría', () => {
    expect([s('RAPPI COLOMBIA*DL'), s('almuerzo con Juan'), s('Jeronimo Martins'), s('Uber Rides'), s('Uber Eats'), s('salidas sarah')]).toEqual(['alm', 'alm', 'mer', 'tra', 'alm', 'sar']);
    expect(s('ZXQ Inversiones')).toBeNull();
    expect(s('Barranquilla')).toBeNull();
  });
  it('lo que el usuario corrigió le gana al diccionario', () => {
    expect(claveComercio('RAPPI COLOMBIA*DL')).toBe(claveComercio('Rappi'));
    expect(s('Rappi', [{ texto: 'RAPPI COLOMBIA*DL', tipo: 'gasto', categoria_id: 'sal', fecha: '2026-12-01' }])).toBe('sal');
  });
});

describe('decidir qué hacer con cada correo', () => {
  it('compra conocida entra sola con su categoría', () => {
    expect(decidir(correo('1', COMPRA), ctx())).toMatchObject({ estado: 'listo', registrar: true, movimiento: { monto: 64460, categoria_id: 'mer', cuenta_id: 'b' } });
  });
  it('comercio desconocido se registra y pregunta la categoría; después ya la sabe, aunque le cambien el nombre', () => {
    expect(decidir(correo('1', RARO), ctx())).toMatchObject({ estado: 'por_confirmar', motivo: 'categoria', registrar: true });
    const c = ctx({ movs: [mov('m', { fecha: '2026-12-10', descripcion: 'Regalo', monto: 20000, categoria_id: 'sal' })], correos: [correo('0', RARO, { estado: 'listo', movimiento_id: 'm', recibido: '2026-12-10T20:00:00Z' })] });
    expect(decidir(correo('1', RARO.replace('10:00', '11:00')), c)).toMatchObject({ estado: 'listo', movimiento: { categoria_id: 'sal' } });
  });
  it('no duplica lo anotado a mano', () => {
    expect(decidir(correo('1', COMPRA), ctx({ movs: [mov('m', { monto: 64460, fecha: '2026-12-22' })] }))).toMatchObject({ motivo: 'repetido', registrar: false, parecido: { id: 'm' } });
  });
  it('no duplica el mismo aviso enviado dos veces, pero sí deja dos compras iguales', () => {
    const c = ctx({ movs: [mov('m', { monto: 64460 })], correos: [correo('0', COMPRA, { estado: 'listo', movimiento_id: 'm' })] });
    expect(decidir(correo('1', COMPRA), c).estado).toBe('ignorado');
    expect(decidir(correo('1', COMPRA.replace('14:05', '18:40')), c)).toMatchObject({ estado: 'listo', registrar: true });
  });
  it('reconoce un gasto fijo sin pagar', () => {
    const fijo: GastoFijo = { id: 'f', nombre: 'Arriendo', monto: 1300000, dia: 1, categoria_id: null, activo: true, automatico: true };
    const d = decidir(correo('1', 'Transferiste $1.300.000 desde tu cuenta *8403 a la cuenta *99998888 el 30/12/2026 a las 10:32.', { recibido: '2026-12-30T20:00:00Z' }), ctx({ fijos: [fijo] }));
    expect(d).toMatchObject({ motivo: 'fijo', registrar: false, fijo: { mes: '2027-01-01' } });
  });
  it('retiro es transferencia a Efectivo; sin esa cuenta, pregunta', () => {
    const r = correo('1', 'Bancolombia: Retiraste $200.000,00 en CAJERO de tu T.Deb **8915 el 23/12/2026 a las 12:00.');
    expect(decidir(r, ctx())).toMatchObject({ estado: 'listo', transferencia: { origen_id: 'b', destino_id: 'e', monto: 200000 } });
    expect(decidir(r, ctx({ cuentas: [banco] }))).toMatchObject({ motivo: 'retiro', registrar: false });
  });
  it('aprende cuáles cuentas son propias', () => {
    const T = 'Transferiste $60.000 desde tu cuenta *8403 a la cuenta *12345678 el 23/12/2026 a las 10:32.';
    const nequi = cuenta('n', 'Nequi', 'ahorro');
    const c = ctx({
      cuentas: [banco, efectivo, nequi], correos: [correo('0', T, { estado: 'listo', transferencia_id: 't', recibido: '2026-12-10T20:00:00Z' })],
      trans: [{ id: 't', fecha: '2026-12-10', monto: 60000, origen_id: 'b', destino_id: 'n', descripcion: '', creado: '' }],
    });
    expect(decidir(correo('1', T.replace('10:32', '15:00')), c)).toMatchObject({ estado: 'listo', transferencia: { destino_id: 'n' } });
  });
  it('tarjeta de crédito sin cuenta de tarjeta no baja el saldo del banco', () => {
    expect(decidir(correo('1', COMPRA.replace('T.Deb', 'T.Cred')), ctx()).movimiento!.cuenta_id).toBeNull();
  });
  it('compras en dólares esperan el valor en pesos', () => {
    expect(decidir(correo('1', 'Compraste USD12,99 en SPOTIFY con tu T.Cred *1234, el 23/12/2026 a las 10:00.'), ctx())).toMatchObject({ motivo: 'moneda', registrar: false });
  });
  it('si no entiende un correo de plata, lo muestra', () => {
    expect(decidir(correo('1', 'Se debitó $30.000 de tu cuenta *8403'), ctx())).toMatchObject({ estado: 'por_confirmar', motivo: 'no_entendido' });
  });
  it('avisa cada movimiento con su categoría, y resume si llegan muchos', () => {
    const r = (id: string, t: string) => ({ correo: correo(id, t), decision: decidir(correo(id, t), ctx()) });
    const ahora = new Date('2026-12-23T20:05:00Z');
    expect(avisosBanco([r('1', COMPRA), r('2', RARO)], categorias, ahora).map((a) => [a.clave, a.titulo, a.cuerpo])).toEqual([
      ['banco-1', 'Gastaste $64.460 en Jeronimo Martins', 'Quedó en Mercado. ¿Está bien? Toca para cambiarlo.'],
      ['banco-2', 'Gastaste $20.000 en Zxq Inversiones', 'Ya quedó anotado. ¿En qué categoría va?'],
    ]);
    expect(avisosBanco(['1', '2', '3', '4', '5'].map((i) => r(i, RARO)), categorias, ahora)).toHaveLength(1);
    expect(avisosBanco([r('1', COMPRA)], categorias, new Date('2026-12-26T00:00:00Z'))).toEqual([]);
  });
  it('avisa si se anota a mano algo que el banco ya cargó', () => {
    expect(yaVinoDelBanco({ tipo: 'gasto', monto: 64460, fecha: '2026-12-23' }, [mov('m', { monto: 64460 })], [correo('0', COMPRA, { movimiento_id: 'm' })])?.id).toBe('m');
  });
});
