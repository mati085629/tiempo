// Qué notificaciones mandar en este momento. Función pura: la usa la función de Supabase
// `tiempo-push` (que corre cada 5 minutos) y se prueba en tests/notificaciones.test.ts.
// Cada aviso tiene una `clave` única; el servidor guarda las enviadas y nunca repite una clave.
import { alertasPresupuesto, totales } from './finanzas';
import { pesos } from './formato';
import type { Bloque, Categoria, GastoFijo, Habito, Movimiento, PagoFijo, Presupuesto, Recordatorio, RegistroHabito, Tarea } from './tipos';

export interface Ajustes {
  resumen: boolean; resumen_hora: string;
  clases: boolean;
  recordatorios: boolean;
  tareas: boolean;
  habitos: boolean; habitos_hora: string;
  presupuesto: boolean;
  fijos: boolean;
  registrar_gastos: boolean; registrar_hora: string;
  semanal: boolean;
  banco: boolean;
}

export const AJUSTES_BASE: Ajustes = {
  resumen: true, resumen_hora: '06:30',
  clases: true, recordatorios: true, tareas: true,
  habitos: true, habitos_hora: '20:00',
  presupuesto: true, fijos: true,
  registrar_gastos: true, registrar_hora: '21:30',
  semanal: true, banco: true,
};

export const TEXTOS_AJUSTES: { k: keyof Ajustes; t: string; d: string; hora?: keyof Ajustes }[] = [
  { k: 'resumen', t: 'Resumen de la mañana', d: 'Lo que tienes hoy: clases, tareas y hábitos', hora: 'resumen_hora' },
  { k: 'clases', t: 'Antes de cada clase o evento', d: 'Con los minutos de aviso de cada bloque' },
  { k: 'recordatorios', t: 'Recordatorios', d: 'A su hora (los de todo el día, a las 8:00)' },
  { k: 'tareas', t: 'Tareas', d: '30 min antes de las que tienen hora y un repaso a las 6 p. m.' },
  { k: 'habitos', t: 'Hábitos pendientes', d: 'Cuáles te faltan, o una felicitación si cumpliste todos', hora: 'habitos_hora' },
  { k: 'presupuesto', t: 'Presupuesto', d: 'Al llegar al 80 % y al pasar el 100 % de una categoría' },
  { k: 'banco', t: 'Movimientos de Bancolombia', d: 'Cuando entra un gasto o ingreso desde tu correo' },
  { k: 'fijos', t: 'Gastos fijos', d: 'El día antes de cada pago, a las 7 p. m.' },
  { k: 'registrar_gastos', t: 'Registrar gastos', d: 'Si no anotaste ningún movimiento en el día', hora: 'registrar_hora' },
  { k: 'semanal', t: 'Resumen de la semana', d: 'Los domingos a las 7 p. m.' },
];

export interface Aviso { clave: string; titulo: string; cuerpo: string; url: string }

export interface DatosAvisos {
  bloques: Bloque[]; tareas: Tarea[]; habitos: Habito[];
  /** Registros de hábitos de los últimos 7 días (incluye hoy). */
  regs: RegistroHabito[];
  recordatorios: Recordatorio[];
  presupuestos: Presupuesto[]; categorias: Categoria[];
  /** Movimientos desde el primer día del mes o desde hace 7 días (lo que sea antes). */
  movs: Movimiento[];
  fijos: GastoFijo[]; pagosFijos: PagoFijo[];
}

/** Momento actual en la hora de Colombia. */
export interface Ahora { fecha: string; min: number; dow: number }

const pad = (n: number) => String(n).padStart(2, '0');
const aMin = (t: string) => { const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
const hhmm = (t: string) => t.slice(0, 5);
/** Fecha AAAA-MM-DD más `n` días. */
export function masDias(f: string, n: number): string {
  const d = new Date(`${f}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
const dowDe = (f: string) => new Date(`${f}T12:00:00Z`).getUTCDay();
const diasMes = (f: string) => new Date(Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)), 0)).getUTCDate();

/** Hora de Colombia (UTC−5, sin horario de verano). */
export function ahoraColombia(d = new Date()): Ahora {
  const c = new Date(d.getTime() - 5 * 3600 * 1000);
  return { fecha: `${c.getUTCFullYear()}-${pad(c.getUTCMonth() + 1)}-${pad(c.getUTCDate())}`, min: c.getUTCHours() * 60 + c.getUTCMinutes(), dow: c.getUTCDay() };
}

/** Margen para alcanzar un aviso: si el envío se atrasa, todavía sale dentro de estos minutos. */
const MARGEN = 30;
const toca = (ahora: Ahora, min: number) => ahora.min >= min && ahora.min - min < MARGEN;

const lista = (xs: string[]) => xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} y ${xs[xs.length - 1]}`;

export function avisosPendientes(d: DatosAvisos, a: Ajustes, ahora: Ahora): Aviso[] {
  const out: Aviso[] = [];
  const hoy = ahora.fecha;
  const mes = `${hoy.slice(0, 7)}-01`;
  const bloquesHoy = d.bloques.filter((b) => (b.fecha ? b.fecha === hoy : b.dia_semana === ahora.dow)).sort((x, y) => x.inicio.localeCompare(y.inicio));
  const pendientes = d.tareas.filter((t) => t.estado !== 'hecha');
  const tareasHoy = pendientes.filter((t) => t.fecha && t.fecha <= hoy);
  const habitosHoy = d.habitos.filter((h) => !h.pausado && h.dias.includes(ahora.dow));
  const hechosHoy = new Set(d.regs.filter((r) => r.fecha === hoy).map((r) => r.habito_id));

  // 1) Resumen de la mañana
  if (a.resumen && toca(ahora, aMin(a.resumen_hora))) {
    const partes: string[] = [];
    if (bloquesHoy.length) partes.push(`${bloquesHoy.length} en el horario (empieza ${bloquesHoy[0].titulo} a las ${hhmm(bloquesHoy[0].inicio)})`);
    if (tareasHoy.length) partes.push(`${tareasHoy.length} tarea${tareasHoy.length === 1 ? '' : 's'}`);
    if (habitosHoy.length) partes.push(`${habitosHoy.length} hábito${habitosHoy.length === 1 ? '' : 's'}`);
    out.push({ clave: `resumen-${hoy}`, titulo: 'Buenos días ☀️', cuerpo: partes.length ? `Hoy tienes ${lista(partes)}.` : 'Hoy tienes el día libre. ¡Aprovéchalo!', url: '/' });
  }

  // 2) Antes de cada bloque del horario
  if (a.clases) for (const b of bloquesHoy) {
    if (toca(ahora, aMin(b.inicio) - (b.aviso_min ?? 15)) && ahora.min < aMin(b.inicio)) {
      const falta = aMin(b.inicio) - ahora.min;
      out.push({ clave: `b-${b.id}-${hoy}`, titulo: b.titulo, cuerpo: `Empieza en ${falta} min, a las ${hhmm(b.inicio)}${b.lugar ? ` · ${b.lugar}` : ''}`, url: '/agenda' });
    }
  }

  // 3) Recordatorios
  if (a.recordatorios) for (const r of d.recordatorios) {
    if (r.hecho || r.fecha !== hoy) continue;
    if (toca(ahora, r.hora ? aMin(r.hora) : 8 * 60)) out.push({ clave: `r-${r.id}`, titulo: '🔔 Recordatorio', cuerpo: r.titulo, url: '/recordatorios' });
  }

  // 4) Tareas: 30 min antes de las que tienen hora, y repaso a las 6 p. m.
  if (a.tareas) {
    for (const t of pendientes) {
      if (t.fecha === hoy && t.hora && toca(ahora, aMin(t.hora) - 30) && ahora.min < aMin(t.hora)) {
        out.push({ clave: `t-${t.id}-${hoy}`, titulo: `⏰ ${t.titulo}`, cuerpo: `Es para las ${hhmm(t.hora)}`, url: '/tareas' });
      }
    }
    if (tareasHoy.length && toca(ahora, 18 * 60)) {
      const vencidas = tareasHoy.filter((t) => t.fecha! < hoy).length;
      out.push({
        clave: `t-tarde-${hoy}`, titulo: `Te quedan ${tareasHoy.length} tarea${tareasHoy.length === 1 ? '' : 's'}`,
        cuerpo: `${lista(tareasHoy.slice(0, 3).map((t) => t.titulo))}${tareasHoy.length > 3 ? '…' : ''}${vencidas ? ` (${vencidas} vencida${vencidas === 1 ? '' : 's'})` : ''}`, url: '/tareas',
      });
    }
  }

  // 5) Hábitos
  if (a.habitos && habitosHoy.length && toca(ahora, aMin(a.habitos_hora))) {
    const faltan = habitosHoy.filter((h) => !hechosHoy.has(h.id));
    out.push(faltan.length
      ? { clave: `h-${hoy}`, titulo: `Te falta${faltan.length === 1 ? '' : 'n'} ${faltan.length} hábito${faltan.length === 1 ? '' : 's'}`, cuerpo: `${lista(faltan.map((h) => h.nombre))}. ¡Todavía estás a tiempo!`, url: '/habitos' }
      : { clave: `h-${hoy}`, titulo: '¡Cumpliste todos tus hábitos! 🎉', cuerpo: `${habitosHoy.length} de ${habitosHoy.length} hoy. Sigue así.`, url: '/habitos' });
  }

  // 6) Presupuesto (de 8 a. m. a 10 p. m.)
  if (a.presupuesto && ahora.min >= 8 * 60 && ahora.min < 22 * 60) {
    const movsMes = d.movs.filter((m) => m.fecha >= mes);
    for (const al of alertasPresupuesto(d.presupuestos.filter((p) => p.mes === mes), movsMes, d.categorias)) {
      out.push({
        clave: `p-${mes}-${al.categoria.id}-${al.nivel}`,
        titulo: al.nivel === 'pasado' ? `Te pasaste en ${al.categoria.nombre}` : `${al.categoria.nombre} va en ${al.pct} %`,
        cuerpo: `Llevas ${pesos(al.gastado)} de ${pesos(al.presupuesto)} este mes.`, url: '/finanzas/presupuesto',
      });
    }
  }

  // 7) Gastos fijos: el día antes, a las 7 p. m.
  if (a.fijos && toca(ahora, 19 * 60)) {
    const manana = masDias(hoy, 1);
    const mesManana = `${manana.slice(0, 7)}-01`;
    for (const f of d.fijos) {
      if (!f.activo) continue;
      const dia = Math.min(f.dia, diasMes(manana));
      if (Number(manana.slice(8, 10)) !== dia) continue;
      if (d.pagosFijos.some((p) => p.gasto_fijo_id === f.id && p.mes === mesManana)) continue;
      out.push({ clave: `f-${f.id}-${mesManana}`, titulo: `Mañana se paga ${f.nombre}`, cuerpo: `${pesos(Number(f.monto))}${f.automatico ? ' · se registra solo' : ''}`, url: '/finanzas/fijos' });
    }
  }

  // 8) Registrar gastos si hoy no hay ningún movimiento
  if (a.registrar_gastos && toca(ahora, aMin(a.registrar_hora)) && !d.movs.some((m) => m.fecha === hoy)) {
    out.push({ clave: `g-${hoy}`, titulo: '¿Gastaste algo hoy? 💸', cuerpo: 'No has anotado movimientos. Regístralo en 10 segundos.', url: '/finanzas/movimientos' });
  }

  // 9) Resumen semanal, domingos 7 p. m. (lunes a domingo)
  if (a.semanal && ahora.dow === 0 && toca(ahora, 19 * 60)) {
    const desde = masDias(hoy, -6);
    const t = totales(d.movs.filter((m) => m.fecha >= desde && m.fecha <= hoy));
    let prog = 0, hech = 0;
    for (let i = 0; i < 7; i++) {
      const f = masDias(desde, i);
      for (const h of d.habitos) {
        if (h.pausado || !h.dias.includes(dowDe(f))) continue;
        prog++;
        if (d.regs.some((r) => r.habito_id === h.id && r.fecha === f)) hech++;
      }
    }
    const hechas = d.tareas.filter((x) => x.completada_en && x.completada_en.slice(0, 10) >= desde).length;
    out.push({
      clave: `s-${hoy}`, titulo: 'Tu semana en Tiempo 📊',
      cuerpo: `Gastaste ${pesos(t.gastos)}, cumpliste el ${prog ? Math.round((hech / prog) * 100) : 0} % de tus hábitos e hiciste ${hechas} tarea${hechas === 1 ? '' : 's'}.`, url: '/evolucion',
    });
  }

  return out;
}
