// Lee las alertas de Bancolombia que llegan al correo y decide qué hacer con cada una.
// Funciones puras, probadas en tests/banco.test.ts. Las usan la app y la función `tiempo-push`.
import { claveComercio, normalizar, sugerirCategoria, type Ejemplo } from './categorizar';
import { pesos } from './formato';
import { masDias, type Aviso } from './notificaciones';
import type { Categoria, CorreoBanco, Cuenta, GastoFijo, Movimiento, PagoFijo, TipoMov, Transferencia } from './tipos';

export type Clase = 'compra' | 'pago' | 'pago_tarjeta' | 'transferencia_enviada' | 'recibido' | 'retiro' | 'devolucion';

export interface Alerta {
  clase: Clase;
  tipo: TipoMov;
  monto: number;
  /** Falso si vino en dólares u otra moneda: hay que poner el valor en pesos a mano. */
  enPesos: boolean;
  /** Comercio, persona o cuenta del otro lado. Vacío si el correo no lo dice. */
  comercio: string;
  fecha: string;
  hora: string | null;
  /** Se hizo con tarjeta de crédito. */
  credito: boolean;
}

/** Lee "64.460,00", "64,460.00", "64.460", "1,700,202" o "45900" como número. */
export function leerValor(s: string): number {
  const t = s.replace(/[.,]+$/, '');
  const ult = Math.max(t.lastIndexOf('.'), t.lastIndexOf(','));
  const decimales = ult >= 0 ? t.length - ult - 1 : 0;
  // Tres cifras después del último separador son miles; una o dos son centavos.
  if (ult >= 0 && decimales > 0 && decimales < 3) return Number(`${t.slice(0, ult).replace(/[.,]/g, '')}.${t.slice(ult + 1)}`);
  return Number(t.replace(/[.,]/g, ''));
}

const VERBOS: { clase: Clase; tipo: TipoMov; r: RegExp }[] = [
  { clase: 'devolucion', tipo: 'ingreso', r: /\b(devoluci[oó]n|reverso|reversi[oó]n|reversamos|te devolvi\w+|reembolso)\b/i },
  { clase: 'pago_tarjeta', tipo: 'gasto', r: /\b(pagaste|pago|abonaste|abono)\b.{0,60}?\ba (tu|su|la) (tarjeta|t\.?\s?cred)|\bpago de (tu |su |la )?(tarjeta|t\.?\s?cred)/i },
  { clase: 'recibido', tipo: 'ingreso', r: /\b(recibiste|te consignaron|consignaci[oó]n|te enviaron|te transfirieron|abono)\b/i },
  { clase: 'retiro', tipo: 'gasto', r: /\b(retiraste|retiro)\b/i },
  { clase: 'compra', tipo: 'gasto', r: /\b(compraste|compra)\b/i },
  { clase: 'transferencia_enviada', tipo: 'gasto', r: /\b(transferiste|transferencia|enviaste)\b/i },
  { clase: 'pago', tipo: 'gasto', r: /\b(pagaste|pago)\b/i },
];

const VALOR = /(US\$|USD|EUR|COP|\$)\s*\$?\s*(\d[\d.,]*)/i;
const NO_PASO = /\b(no (fue )?exitos[ao]|rechazad[ao]|declinad[ao]|no pudimos|no se (pudo|realiz[oó])|fallid[ao]|cancelad[ao])\b/i;
// Dónde se acaba el nombre del comercio o la persona.
const FIN = String.raw`(?=\s*(?:,|\.\s|\.?$|\s(?:con (?:tu|la|su)\b|desde\b|en (?:tu|su)\b|de (?:tu|su)\b|por\b|el \d|a las\b|\d{1,2}:\d{2}|\d{1,2}\/\d{1,2}\/)))`;

/** "JERONIMO MARTINS" → "Jeronimo Martins". Si ya viene con minúsculas, lo deja igual. */
function titulo(s: string): string {
  const letras = s.replace(/\b(de|del|la|el|y|a)\b/g, '');
  if (letras !== letras.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s*./-])([a-záéíóúñ]+)/g, (_, a, b, i) => a + (i > 0 && /^(de|del|la|el|y)$/.test(b) ? b : b[0].toUpperCase() + b.slice(1)));
}

function nombre(texto: string, clase: Clase): string {
  const prueba = (r: string) => {
    const m = texto.match(new RegExp(r + FIN, 'i'));
    return m ? m[1].replace(/\s+/g, ' ').trim().replace(/[\s.,;:]+$/, '') : '';
  };
  const V = String.raw`(?:US\$|USD|EUR|COP|\$)\s*\$?\s*\d[\d.,]*\s+`;
  let s = '';
  if (clase === 'compra' || clase === 'retiro') s = prueba(V + String.raw`en (.{2,60}?)`) || prueba(String.raw`\ben (.{2,60}?)`);
  else if (clase === 'recibido') s = prueba(V + String.raw`de (.{2,60}?)`) || prueba(String.raw`\b(?:pago|transferencia|consignaci[oó]n) de (.{2,60}?)`);
  else if (clase === 'pago' || clase === 'transferencia_enviada') {
    s = prueba(V + String.raw`(?:a|en) (?:la llave |la cuenta )?(.{2,60}?)`)
      || prueba(String.raw`\b(?:desde|de) (?:tu|su) (?:cuenta|producto)[^a-z]*(?:de ahorros)?[^a-z]*\s(?:a|en) (?:la llave |la cuenta )?(.{2,60}?)`);
  }
  if (/^(tu|su) (cuenta|producto)/i.test(s)) return '';
  // Una cuenta: se guarda solo con las últimas 4 cifras, para reconocerla la próxima vez.
  const cuenta = s.match(/^\W*(?:cuenta\W*)?(\d{4,})$/i);
  return cuenta ? `Cuenta *${cuenta[1].slice(-4)}` : titulo(s);
}

/** Fecha en Colombia de un instante ISO. */
export const fechaColombia = (instante: string) => new Date(new Date(instante).getTime() - 5 * 3600000).toISOString().slice(0, 10);

function fechaDe(texto: string, recibido: string): string {
  const real = fechaColombia(recibido);
  const a = texto.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/);
  const b = texto.match(/\b(\d{4})[/-](\d{1,2})[/-](\d{1,2})\b/);
  const p = b ? [b[1], b[2], b[3]] : a ? [a[3].length === 2 ? `20${a[3]}` : a[3], a[2], a[1]] : null;
  if (!p) return real;
  const f = `${p[0]}-${p[1].padStart(2, '0')}-${p[2].padStart(2, '0')}`;
  const d = new Date(`${f}T12:00:00Z`);
  // Si la fecha no existe o está lejos de cuando llegó el correo, es otra cosa (p. ej. un vencimiento).
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== f || f < masDias(real, -10) || f > masDias(real, 1)) return real;
  return f;
}

/** Lee el correo. null = no es un movimiento de plata (publicidad, avisos, compras rechazadas). */
export function leerAlerta(original: string, recibido: string): Alerta | null {
  const texto = original.replace(/\s+/g, ' ').trim();
  if (NO_PASO.test(texto)) return null;
  // Desde la frase del movimiento: el verbo que esté más cerca (antes) del primer valor.
  const v = texto.match(VALOR);
  if (!v || v.index === undefined) return null;
  const desde = Math.max(0, v.index - 140);
  const antes = texto.slice(desde, v.index);
  const despues = texto.slice(v.index, v.index + 260);
  const frase = antes + despues;
  const cerca = antes + despues.slice(0, 90);
  const candidato = VERBOS.find(({ r, clase }) => r.test(clase === 'pago_tarjeta' ? cerca : antes));
  if (!candidato) return null;
  const monto = leerValor(v[2]);
  if (!(monto > 0)) return null;
  const hora = despues.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);
  const enPesos = !/us|eur/i.test(v[1]);
  return {
    clase: candidato.clase, tipo: candidato.tipo, monto: enPesos ? Math.round(monto) : monto, enPesos,
    comercio: nombre(frase, candidato.clase), fecha: fechaDe(despues, recibido),
    hora: hora ? `${hora[1].padStart(2, '0')}:${hora[2]}` : null,
    credito: /t\.?\s?cred|tarjeta de cr[eé]dito/i.test(frase),
  };
}

// ───────────── Qué hacer con cada correo ─────────────

export interface Contexto {
  cuentas: Cuenta[]; categorias: Categoria[]; movs: Movimiento[]; trans: Transferencia[];
  correos: CorreoBanco[]; fijos: GastoFijo[]; pagos: PagoFijo[];
}

export interface NuevoMov { tipo: TipoMov; monto: number; descripcion: string; categoria_id: string | null; cuenta_id: string | null; fecha: string }
export interface NuevaTrans { monto: number; origen_id: string; destino_id: string; descripcion: string; fecha: string }

export type Motivo = 'categoria' | 'repetido' | 'fijo' | 'moneda' | 'tarjeta' | 'retiro' | 'devolucion' | 'no_entendido';

export interface Decision {
  estado: 'listo' | 'por_confirmar' | 'ignorado';
  motivo?: Motivo;
  alerta: Alerta | null;
  /** Se registra ya, aunque falte confirmar la categoría. */
  registrar: boolean;
  movimiento?: NuevoMov;
  transferencia?: NuevaTrans;
  /** Movimiento que ya estaba y parece el mismo. */
  parecido?: Movimiento;
  fijo?: { fijo: GastoFijo; mes: string };
}

const ultimoDia = (mes: string) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
const dias = (a: string, b: string) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 86400000;

export const cuentaBanco = (cuentas: Cuenta[]) => cuentas.find((c) => /bancolombia/i.test(c.nombre) && c.tipo !== 'tarjeta') ?? cuentas.find((c) => c.tipo === 'banco') ?? null;

const NOMBRE_CLASE: Record<Clase, string> = {
  compra: 'Compra', pago: 'Pago', pago_tarjeta: 'Pago de tarjeta', transferencia_enviada: 'Transferencia enviada',
  recibido: 'Transferencia recibida', retiro: 'Retiro', devolucion: 'Devolución',
};
export const descripcionAlerta = (a: Alerta) => a.comercio || NOMBRE_CLASE[a.clase];

/** Movimientos anteriores con categoría, con el nombre que les dio el banco y el que les puso el usuario. */
export function ejemplosDe(movs: Movimiento[], correos: CorreoBanco[]): Ejemplo[] {
  const porId = new Map(movs.map((m) => [m.id, m]));
  const out: Ejemplo[] = [];
  for (const m of movs) if (m.categoria_id && normalizar(m.descripcion)) out.push({ texto: m.descripcion, tipo: m.tipo, categoria_id: m.categoria_id, fecha: m.categoria_en ?? m.creado });
  for (const c of correos) {
    const m = c.movimiento_id ? porId.get(c.movimiento_id) : undefined;
    const comercio = m?.categoria_id ? leerAlerta(c.texto, c.recibido)?.comercio : '';
    if (m?.categoria_id && comercio) out.push({ texto: comercio, tipo: m.tipo, categoria_id: m.categoria_id, fecha: m.categoria_en ?? m.creado });
  }
  return out;
}

/** ¿Este comercio o cuenta ya se marcó antes como una cuenta propia? Devuelve la otra cuenta. */
function cuentaPropia(a: Alerta, banco: Cuenta | null, ctx: Contexto): string | null {
  if (!a.comercio || !banco) return null;
  const clave = claveComercio(a.comercio);
  const anteriores = ctx.correos.filter((c) => c.movimiento_id || c.transferencia_id).sort((x, y) => y.recibido.localeCompare(x.recibido));
  for (const c of anteriores) {
    const otra = leerAlerta(c.texto, c.recibido);
    if (!otra || otra.tipo !== a.tipo || otra.clase !== a.clase || claveComercio(otra.comercio) !== clave) continue;
    const t = c.transferencia_id ? ctx.trans.find((x) => x.id === c.transferencia_id) : undefined;
    if (!t) return null;
    const id = t.origen_id === banco.id ? t.destino_id : t.origen_id;
    return ctx.cuentas.some((x) => x.id === id) ? id : null;
  }
  return null;
}

/** Gasto fijo sin pagar, del mismo valor y con pago cerca de esa fecha. */
function fijoPendiente(a: Alerta, fijos: GastoFijo[], pagos: PagoFijo[]) {
  if (a.tipo !== 'gasto') return undefined;
  for (const fijo of fijos) {
    if (!fijo.activo || Number(fijo.monto) !== a.monto) continue;
    const base = `${a.fecha.slice(0, 7)}-01`;
    for (const mes of [base, `${masDias(base, -1).slice(0, 7)}-01`, `${masDias(base, 32).slice(0, 7)}-01`]) {
      const dia = `${mes.slice(0, 8)}${String(Math.min(fijo.dia, ultimoDia(mes))).padStart(2, '0')}`;
      if (dias(dia, a.fecha) <= 5 && !pagos.some((p) => p.gasto_fijo_id === fijo.id && p.mes === mes)) return { fijo, mes };
    }
  }
  return undefined;
}

export function decidir(correo: CorreoBanco, ctx: Contexto): Decision {
  const a = leerAlerta(correo.texto, correo.recibido);
  if (!a) {
    // Habla de plata que se movió pero no se entendió: se muestra. Lo demás (publicidad, avisos) se ignora.
    const t = correo.texto;
    const dudoso = VALOR.test(t) && !NO_PASO.test(t) && /\b(compr|transfer|recib|retir|pag|consign|d[eé]bit)\w*/i.test(t) && /\*\s?\d{4}|\b(cuenta|t\.?\s?deb|t\.?\s?cred|producto)\b/i.test(t);
    return { estado: dudoso ? 'por_confirmar' : 'ignorado', motivo: 'no_entendido', alerta: null, registrar: false };
  }

  // El banco a veces manda dos correos por el mismo movimiento.
  if (a.hora && ctx.correos.some((c) => {
    if (c.id === correo.id || c.estado === 'nuevo' || c.estado === 'ignorado') return false;
    const b = leerAlerta(c.texto, c.recibido);
    return !!b && b.hora === a.hora && b.fecha === a.fecha && b.monto === a.monto && b.clase === a.clase && b.comercio === a.comercio;
  })) return { estado: 'ignorado', motivo: 'repetido', alerta: a, registrar: false };

  const banco = cuentaBanco(ctx.cuentas);
  const tarjeta = ctx.cuentas.find((c) => c.tipo === 'tarjeta') ?? null;
  const efectivo = ctx.cuentas.find((c) => c.tipo === 'efectivo') ?? null;
  const descripcion = descripcionAlerta(a);
  const cuenta_id = (a.credito && a.clase === 'compra' ? tarjeta : banco)?.id ?? null;
  const movimiento: NuevoMov = {
    tipo: a.tipo, monto: a.monto, descripcion, cuenta_id, fecha: a.fecha,
    categoria_id: a.comercio ? sugerirCategoria(a.comercio, a.tipo, ctx.categorias, ejemplosDe(ctx.movs, ctx.correos)) : null,
  };
  const base = { alerta: a, movimiento, registrar: false } as const;
  const esperar = (motivo: Motivo, mas: Partial<Decision> = {}): Decision => ({ ...base, estado: 'por_confirmar', motivo, ...mas });
  const entre = (origen: string, destino: string): NuevaTrans => ({ monto: a.monto, origen_id: origen, destino_id: destino, descripcion, fecha: a.fecha });

  if (!a.enPesos) return esperar('moneda');
  if (a.clase === 'devolucion') return esperar('devolucion');

  // Plata entre cuentas propias: no es gasto ni ingreso.
  const otra = a.clase === 'retiro' ? efectivo?.id : a.clase === 'pago_tarjeta' ? tarjeta?.id : cuentaPropia(a, banco, ctx);
  if (otra && banco && otra !== banco.id) {
    const transferencia = a.tipo === 'gasto' ? entre(banco.id, otra) : entre(otra, banco.id);
    const usadas = new Set(ctx.correos.map((c) => c.transferencia_id));
    const ya = ctx.trans.some((t) => !usadas.has(t.id) && Number(t.monto) === a.monto && t.origen_id === transferencia.origen_id && t.destino_id === transferencia.destino_id && dias(t.fecha, a.fecha) <= 1);
    return ya ? esperar('repetido', { transferencia }) : { ...base, movimiento: undefined, estado: 'listo', transferencia, registrar: true };
  }

  // ¿Ya estaba anotado a mano o por un gasto fijo?
  const enlazados = new Set(ctx.correos.map((c) => c.movimiento_id));
  const parecido = ctx.movs.filter((m) => m.tipo === a.tipo && Number(m.monto) === a.monto && !enlazados.has(m.id) && dias(m.fecha, a.fecha) <= (m.gasto_fijo_id ? 5 : 1))
    .sort((x, y) => dias(x.fecha, a.fecha) - dias(y.fecha, a.fecha))[0];
  if (parecido) return esperar('repetido', { parecido });
  const fijo = fijoPendiente(a, ctx.fijos, ctx.pagos);
  if (fijo) return esperar('fijo', { fijo });
  if (a.clase === 'retiro') return esperar('retiro');
  if (a.clase === 'pago_tarjeta') return esperar('tarjeta');

  // El monto es seguro: se registra de una vez. Si no hay pista de la categoría, se pregunta.
  return movimiento.categoria_id ? { ...base, estado: 'listo', registrar: true } : esperar('categoria', { registrar: true });
}

/** Movimiento del banco igual a uno que se está anotando a mano (para no dejarlo dos veces). */
export function yaVinoDelBanco(m: { tipo: TipoMov; monto: number; fecha: string }, movs: Movimiento[], correos: CorreoBanco[]): Movimiento | undefined {
  const enlazados = new Set(correos.map((c) => c.movimiento_id));
  return movs.find((x) => enlazados.has(x.id) && x.tipo === m.tipo && Number(x.monto) === m.monto && dias(x.fecha, m.fecha) <= 1);
}

// ───────────── Notificaciones ─────────────

const PREGUNTA: Record<Motivo, string> = {
  categoria: 'Ya quedó anotado. ¿En qué categoría va?', repetido: '¿Es el mismo que ya habías anotado?',
  fijo: 'Parece uno de tus gastos fijos. ¿Lo marco pagado?', moneda: 'Vino en otra moneda. Pon el valor en pesos.',
  tarjeta: 'Pago de tarjeta de crédito. Confírmalo en la app.', retiro: 'Retiro en efectivo. Confírmalo en la app.',
  devolucion: 'Parece una devolución. Confírmalo en la app.', no_entendido: 'Llegó un movimiento que no entendí. Revísalo en la app.',
};

/** Un aviso por movimiento; si llegaron muchos juntos, uno solo con el resumen. */
export function avisosBanco(resueltos: { correo: CorreoBanco; decision: Decision }[], categorias: Categoria[], ahora = new Date()): Aviso[] {
  const recientes = resueltos.filter((r) => r.decision.estado !== 'ignorado' && ahora.getTime() - Date.parse(r.correo.recibido) < 86400000);
  if (!recientes.length) return [];
  const clave = `banco-${recientes[0].correo.id}`;
  if (recientes.length > 4) {
    const faltan = recientes.filter((r) => r.decision.estado === 'por_confirmar').length;
    return [{ clave, titulo: `Llegaron ${recientes.length} movimientos de Bancolombia 🏦`, cuerpo: faltan ? `${faltan} por confirmar.` : 'Todos quedaron con su categoría.', url: '/finanzas/banco' }];
  }
  return recientes.map(({ correo, decision: d }) => {
    const a = d.alerta;
    const que = !a ? 'Movimiento de Bancolombia' : !a.enPesos ? `Compra en ${descripcionAlerta(a)}`
      : d.transferencia ? `${descripcionAlerta(a)}: ${pesos(a.monto)}`
        : a.tipo === 'ingreso' ? `Recibiste ${pesos(a.monto)}${a.comercio ? ` de ${a.comercio}` : ''}`
          : `Gastaste ${pesos(a.monto)}${a.comercio ? ` en ${a.comercio}` : ''}`;
    const categoria = categorias.find((c) => c.id === d.movimiento?.categoria_id)?.nombre;
    return {
      clave: `banco-${correo.id}`, titulo: que, url: '/finanzas/banco',
      cuerpo: d.estado === 'por_confirmar' ? PREGUNTA[d.motivo ?? 'no_entendido'] : d.transferencia ? 'Quedó como transferencia entre tus cuentas.' : `Quedó en ${categoria}. ¿Está bien? Toca para cambiarlo.`,
    };
  });
}

/** Correos que de verdad esperan respuesta: si el movimiento ya tiene categoría, se resolvió editándolo. */
export function sinConfirmar(correos: CorreoBanco[], movs: Movimiento[]): CorreoBanco[] {
  return correos.filter((c) => c.estado === 'por_confirmar' && !(c.movimiento_id && movs.find((m) => m.id === c.movimiento_id)?.categoria_id));
}
