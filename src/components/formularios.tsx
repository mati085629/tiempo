// Formularios en hoja inferior para crear o editar cada cosa. Se usan desde las pantallas y desde el botón +.
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Bell, Book, Brain, CalendarDays, Check, Droplet, Dumbbell, GraduationCap, Heart, ListChecks, Moon, PiggyBank, Plus, Smartphone, Sparkles, Star, X } from 'lucide-react';
import { COLORES, Campo, Hoja, SelectorColor } from './ui';
import { actualizar, avisarCambio, crear, useTabla } from '../lib/datos';
import { supabase } from '../lib/supabase';
import { DIAS_LETRA, hoyIso, iso, inicioMes, minutos } from '../lib/fechas';
import { masMinutos } from '../lib/agenda';
import { leerMonto, pesos } from '../lib/formato';
import { ejemplosDe, yaVinoDelBanco } from '../lib/banco';
import { sugerirCategoria } from '../lib/categorizar';
import type { Bloque, Categoria, CorreoBanco, Cuenta, GastoFijo, Habito, Meta, Movimiento, Tarea, TipoBloque, TipoMov, Transferencia } from '../lib/tipos';

function useEnviar(cerrar: () => void) {
  const [guardando, setGuardando] = useState(false);
  const enviar = (f: () => Promise<unknown>) => async (e: FormEvent) => {
    e.preventDefault();
    setGuardando(true);
    try { await f(); cerrar(); } catch (err) { alert(`No se pudo guardar: ${(err as Error).message}`); }
    setGuardando(false);
  };
  return { guardando, enviar };
}

function Botones({ cerrar, guardando, texto = 'Guardar' }: { cerrar: () => void; guardando: boolean; texto?: string }) {
  return (
    <div className="grid grid-cols-2 gap-3 pt-2">
      <button type="button" onClick={cerrar} className="btn-secundario py-3">Cancelar</button>
      <button disabled={guardando} className="btn-primario py-3">{guardando ? 'Guardando…' : texto}</button>
    </div>
  );
}

export function CampoMonto({ valor, cambiar, autoFocus }: { valor: string; cambiar: (v: string) => void; autoFocus?: boolean }) {
  return (
    <input className="input text-lg font-semibold num" inputMode="numeric" placeholder="$0" autoFocus={autoFocus}
      value={valor ? pesos(leerMonto(valor)) : ''} onChange={(e) => cambiar(String(leerMonto(e.target.value) || ''))} />
  );
}

function Opciones<T extends string>({ valor, opciones, cambiar }: { valor: T; opciones: { v: T; t: string }[]; cambiar: (v: T) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {opciones.map((o) => (
        <button key={o.v} type="button" onClick={() => cambiar(o.v)} className={valor === o.v ? 'chip-activo' : 'chip bg-tarjeta2'}>{o.t}</button>
      ))}
    </div>
  );
}

// ───────────── Movimiento ─────────────
type FilaMov = Pick<Movimiento, 'tipo' | 'monto' | 'descripcion' | 'categoria_id' | 'cuenta_id' | 'fecha'>;
interface PropsMovimiento {
  abierta: boolean; cerrar: () => void; editar?: Movimiento | null; tipoInicial?: TipoMov;
  /** Datos ya llenos de un movimiento que todavía no existe (p. ej. de un correo del banco). */
  inicial?: Partial<FilaMov>;
  /** Reemplaza el guardado normal. */
  alGuardar?: (fila: FilaMov) => Promise<unknown>;
}

// Se monta solo al abrir: así empieza limpio y no carga los movimientos si no hace falta.
export function FormMovimiento(p: PropsMovimiento) {
  return p.abierta ? <MovimientoAbierto key={p.editar?.id ?? 'nuevo'} {...p} /> : null;
}

function MovimientoAbierto({ cerrar, editar, tipoInicial = 'gasto', inicial, alGuardar }: PropsMovimiento) {
  const { filas: categorias } = useTabla<Categoria>('categorias', { orden: ['nombre', true] });
  const { filas: cuentas } = useTabla<Cuenta>('cuentas', { orden: ['orden', true] });
  const { filas: movs } = useTabla<Movimiento>('movimientos', { orden: ['fecha', false] });
  const { filas: correos } = useTabla<CorreoBanco>('banco_correos', { orden: ['recibido', false] });
  const base = editar ?? inicial;
  const [tipo, setTipo] = useState<TipoMov>(base?.tipo ?? tipoInicial);
  const [monto, setMonto] = useState(base?.monto ? String(base.monto) : '');
  const [descripcion, setDescripcion] = useState(base?.descripcion ?? '');
  const [elegida, setElegida] = useState<string | null>(base?.categoria_id ?? null);
  const [cuenta, setCuenta] = useState<string | null>(base ? base.cuenta_id ?? '' : null);
  const [fecha, setFecha] = useState(base?.fecha ?? hoyIso());
  const { guardando, enviar } = useEnviar(cerrar);

  const cats = categorias.filter((c) => c.tipo === tipo);
  const ejemplos = useMemo(() => ejemplosDe(movs, correos), [movs, correos]);
  // La app sugiere según lo que se escribe; si el usuario toca una categoría, manda la suya.
  const sugerida = useMemo(() => sugerirCategoria(descripcion, tipo, categorias, ejemplos), [descripcion, tipo, categorias, ejemplos]);
  const categoria = elegida ?? (editar ? '' : sugerida ?? '');
  const cuentaFinal = cuenta ?? cuentas[0]?.id ?? '';

  return (
    <Hoja abierta cerrar={cerrar} titulo={editar ? 'Editar movimiento' : inicial ? 'Confirmar movimiento' : 'Nuevo movimiento'}>
      <form className="space-y-4" onSubmit={enviar(async () => {
        const n = leerMonto(monto);
        if (n <= 0) throw new Error('Escribe un monto mayor a cero.');
        const cat = categorias.find((c) => c.id === categoria);
        const fila: FilaMov = { tipo, monto: n, descripcion: descripcion.trim() || cat?.nombre || '', categoria_id: categoria || null, cuenta_id: cuentaFinal || null, fecha };
        if (alGuardar) return alGuardar(fila);
        if (editar) return actualizar<Movimiento>('movimientos', editar.id, fila);
        const ya = yaVinoDelBanco(fila, movs, correos);
        if (ya && !confirm(`Bancolombia ya cargó uno igual: "${ya.descripcion}" por ${pesos(ya.monto)}. ¿Lo anoto de todas formas?`)) return;
        await crear<Movimiento>('movimientos', fila);
      })}>
        <div className="grid grid-cols-2 rounded-full bg-tarjeta2 p-1">
          {(['gasto', 'ingreso'] as const).map((t) => (
            <button key={t} type="button" onClick={() => { setTipo(t); setElegida(null); }}
              className={`rounded-full py-2 font-semibold transition ${tipo === t ? (t === 'gasto' ? 'bg-red-500 text-white' : 'bg-emerald-500 text-white') : 'text-suave'}`}>
              {t === 'gasto' ? 'Gasto' : 'Ingreso'}
            </button>
          ))}
        </div>
        <Campo etiqueta="Monto"><CampoMonto valor={monto} cambiar={setMonto} autoFocus={!editar} /></Campo>
        <Campo etiqueta="Descripción"><input className="input" placeholder="Ej: Rappi, gasolina, mercado" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} /></Campo>
        <div>
          <div className="mb-1.5 flex items-center justify-between text-[15px] font-medium">
            Categoría
            {!editar && !elegida && sugerida && <span className="flex items-center gap-1 text-xs font-semibold text-acento-400"><Sparkles className="h-3.5 w-3.5" />Sugerida, puedes cambiarla</span>}
          </div>
          <SelectorCategoria categorias={cats} valor={categoria} cambiar={setElegida} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Cuenta">
            <select className="input" value={cuentaFinal} onChange={(e) => setCuenta(e.target.value)}>
              <option value="">Sin cuenta</option>
              {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Campo>
          <Campo etiqueta="Fecha"><input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} required /></Campo>
        </div>
        <Botones cerrar={cerrar} guardando={guardando} />
      </form>
    </Hoja>
  );
}

export function SelectorCategoria({ categorias, valor, cambiar }: { categorias: Categoria[]; valor: string; cambiar: (id: string) => void }) {
  return (
    <div className="flex flex-wrap gap-2">
      {categorias.map((c) => (
        <button key={c.id} type="button" onClick={() => cambiar(c.id)} aria-pressed={valor === c.id}
          className={`flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm transition ${valor === c.id ? 'border-acento-500 bg-acento-500/20 text-texto' : 'border-borde text-suave'}`}>
          <span className="h-2 w-2 rounded-full" style={{ background: c.color }} />{c.nombre}
        </button>
      ))}
    </div>
  );
}

// ───────────── Tarea ─────────────
export function FormTarea({ abierta, cerrar, editar, fechaInicial }: { abierta: boolean; cerrar: () => void; editar?: Tarea | null; fechaInicial?: string }) {
  const [titulo, setTitulo] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [prioridad, setPrioridad] = useState<Tarea['prioridad']>('media');
  const [fecha, setFecha] = useState('');
  const [hora, setHora] = useState('');
  const [estado, setEstado] = useState<Tarea['estado']>('pendiente');
  const [recurrente, setRecurrente] = useState(false);
  const [recurrencia, setRecurrencia] = useState<NonNullable<Tarea['recurrencia']>>('semanal');
  const [universidad, setUniversidad] = useState(false);
  const [subtareas, setSubtareas] = useState<Tarea['subtareas']>([]);
  const [nuevaSub, setNuevaSub] = useState('');
  const { guardando, enviar } = useEnviar(cerrar);

  useEffect(() => {
    if (!abierta) return;
    setTitulo(editar?.titulo ?? ''); setDescripcion(editar?.descripcion ?? ''); setPrioridad(editar?.prioridad ?? 'media');
    setFecha(editar?.fecha ?? fechaInicial ?? ''); setHora(editar?.hora?.slice(0, 5) ?? ''); setEstado(editar?.estado ?? 'pendiente');
    setRecurrente(editar?.recurrente ?? false); setRecurrencia(editar?.recurrencia ?? 'semanal'); setUniversidad(editar?.universidad ?? false);
    setSubtareas(editar?.subtareas ?? []); setNuevaSub('');
  }, [abierta, editar, fechaInicial]);

  const agregarSub = () => { if (nuevaSub.trim()) { setSubtareas([...subtareas, { texto: nuevaSub.trim(), hecha: false }]); setNuevaSub(''); } };

  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={editar ? 'Editar tarea' : 'Nueva tarea'}>
      <form className="space-y-4" onSubmit={enviar(async () => {
        const fila: Partial<Tarea> = {
          titulo: titulo.trim(), descripcion: descripcion.trim() || null, prioridad, fecha: fecha || null, hora: hora || null, estado,
          recurrente, recurrencia: recurrente ? recurrencia : null, universidad, subtareas,
          completada_en: estado === 'hecha' ? (editar?.completada_en ?? new Date().toISOString()) : null,
        };
        if (editar) await actualizar<Tarea>('tareas', editar.id, fila);
        else await crear<Tarea>('tareas', fila);
      })}>
        <Campo etiqueta="Título *"><input className="input" required autoFocus={!editar} placeholder="Ej: Ensayo de cálculo" value={titulo} onChange={(e) => setTitulo(e.target.value)} /></Campo>
        <Campo etiqueta="Descripción / Notas"><textarea className="input min-h-[80px]" placeholder="Detalles, etiquetas (ensayo, repertorio, logística)…" value={descripcion} onChange={(e) => setDescripcion(e.target.value)} /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Prioridad">
            <select className="input" value={prioridad} onChange={(e) => setPrioridad(e.target.value as Tarea['prioridad'])}>
              <option value="baja">Baja</option><option value="media">Media</option><option value="alta">Alta</option>
            </select>
          </Campo>
          <Campo etiqueta="Fecha de entrega"><input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Hora de entrega"><input type="time" className="input" value={hora} onChange={(e) => setHora(e.target.value)} /></Campo>
          <Campo etiqueta="Estado">
            <select className="input" value={estado} onChange={(e) => setEstado(e.target.value as Tarea['estado'])}>
              <option value="pendiente">Pendiente</option><option value="en_progreso">En progreso</option><option value="hecha">Hecha</option>
            </select>
          </Campo>
        </div>
        <Interruptor titulo="Tarea de la universidad" sub="Cuenta en Universidad y productividad" valor={universidad} cambiar={setUniversidad} />
        <Interruptor titulo="Tarea recurrente" sub="Genera la siguiente al completar" valor={recurrente} cambiar={setRecurrente} />
        {recurrente && (
          <Opciones valor={recurrencia} cambiar={setRecurrencia} opciones={[{ v: 'diaria', t: 'Cada día' }, { v: 'semanal', t: 'Cada semana' }, { v: 'mensual', t: 'Cada mes' }]} />
        )}
        <Campo etiqueta="Subtareas">
          <ul className="mb-2 space-y-1.5">
            {subtareas.map((s, i) => (
              <li key={i} className="flex items-center gap-2 rounded-lg bg-tarjeta2 px-3 py-2 text-sm">
                <span className="flex-1">{s.texto}</span>
                <button type="button" onClick={() => setSubtareas(subtareas.filter((_, j) => j !== i))} className="text-tenue"><X className="h-4 w-4" /></button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <input className="input" placeholder="Agregar subtarea" value={nuevaSub} onChange={(e) => setNuevaSub(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); agregarSub(); } }} />
            <button type="button" onClick={agregarSub} className="btn-secundario h-11 w-11 shrink-0 !p-0"><Plus className="h-5 w-5" /></button>
          </div>
        </Campo>
        <Botones cerrar={cerrar} guardando={guardando} texto={editar ? 'Guardar' : 'Crear'} />
      </form>
    </Hoja>
  );
}

export function Interruptor({ titulo, sub, valor, cambiar }: { titulo: string; sub?: string; valor: boolean; cambiar: (v: boolean) => void }) {
  return (
    <button type="button" onClick={() => cambiar(!valor)} className="flex w-full items-center gap-3 rounded-2xl border border-borde p-4 text-left">
      <div className="flex-1"><div className="font-medium">{titulo}</div>{sub && <div className="text-sm text-suave">{sub}</div>}</div>
      <span className={`relative h-7 w-12 rounded-full transition ${valor ? 'bg-acento-500' : 'bg-tarjeta2'}`}>
        <span className={`absolute top-1 h-5 w-5 rounded-full bg-white transition-all ${valor ? 'left-6' : 'left-1'}`} />
      </span>
    </button>
  );
}

// ───────────── Hábito ─────────────
export const ICONOS_HABITO = ['star', 'check', 'dumbbell', 'brain', 'book', 'droplet', 'moon', 'heart', 'smartphone', 'piggy'] as const;

export function FormHabito({ abierta, cerrar, editar }: { abierta: boolean; cerrar: () => void; editar?: Habito | null }) {
  const [nombre, setNombre] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [icono, setIcono] = useState<string>('star');
  const [dias, setDias] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const [momento, setMomento] = useState<Habito['momento']>('cualquiera');
  const { guardando, enviar } = useEnviar(cerrar);

  useEffect(() => {
    if (!abierta) return;
    setNombre(editar?.nombre ?? ''); setColor(editar?.color ?? '#3b82f6'); setIcono(editar?.icono ?? 'star');
    setDias(editar?.dias ?? [0, 1, 2, 3, 4, 5, 6]); setMomento(editar?.momento ?? 'cualquiera');
  }, [abierta, editar]);

  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={editar ? 'Editar hábito' : 'Nuevo hábito'}>
      <form className="space-y-4" onSubmit={enviar(async () => {
        if (!dias.length) throw new Error('Elige al menos un día.');
        const fila = { nombre: nombre.trim(), color, icono, dias: [...dias].sort(), momento };
        if (editar) await actualizar<Habito>('habitos', editar.id, fila);
        else await crear<Habito>('habitos', fila);
      })}>
        <Campo etiqueta="Nombre"><input className="input" required autoFocus={!editar} placeholder="Ej: Leer 20 minutos" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <Campo etiqueta="Días">
          <div className="flex justify-between gap-1">
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <button key={d} type="button" onClick={() => setDias(dias.includes(d) ? dias.filter((x) => x !== d) : [...dias, d])}
                className={`h-10 w-10 rounded-full font-semibold transition ${dias.includes(d) ? 'bg-acento-500 text-sobre' : 'bg-tarjeta2 text-suave'}`}>{DIAS_LETRA[d]}</button>
            ))}
          </div>
        </Campo>
        <Campo etiqueta="Momento del día">
          <Opciones valor={momento} cambiar={setMomento} opciones={[{ v: 'cualquiera', t: 'Cualquier momento' }, { v: 'manana', t: 'Mañana' }, { v: 'tarde', t: 'Tarde' }, { v: 'noche', t: 'Noche' }]} />
        </Campo>
        <Campo etiqueta="Ícono">
          <div className="flex flex-wrap gap-2">
            {ICONOS_HABITO.map((i) => (
              <button key={i} type="button" onClick={() => setIcono(i)} className={`grid h-10 w-10 place-items-center rounded-xl ${icono === i ? 'bg-acento-500 text-sobre' : 'bg-tarjeta2 text-suave'}`}>
                <IconoHabito nombre={i} className="h-5 w-5" />
              </button>
            ))}
          </div>
        </Campo>
        <Campo etiqueta="Color"><SelectorColor valor={color} cambiar={setColor} /></Campo>
        <Botones cerrar={cerrar} guardando={guardando} />
      </form>
    </Hoja>
  );
}

const mapaIconos = { star: Star, check: Check, dumbbell: Dumbbell, brain: Brain, book: Book, droplet: Droplet, moon: Moon, heart: Heart, smartphone: Smartphone, piggy: PiggyBank };
export function IconoHabito({ nombre, className }: { nombre: string; className?: string }) {
  const I = mapaIconos[nombre as keyof typeof mapaIconos] ?? Star;
  return <I className={className} />;
}

// ───────────── Bloque de agenda ("Crear en el plan") ─────────────
const COLOR_TIPO: Record<TipoBloque, string> = { clase: '#8b5cf6', evento: '#10b981', entreno: '#f97316', tarea: '#3b82f6', recordatorio: '#ec4899', personal: '#14b8a6' };

type TipoPlan = 'tarea' | 'recordatorio' | 'evento' | 'clase' | 'entreno';

const TIPOS_PLAN: { v: TipoPlan; t: string; i: typeof Star }[] = [
  { v: 'evento', t: 'Evento', i: CalendarDays },
  { v: 'clase', t: 'Clase', i: GraduationCap },
  { v: 'entreno', t: 'Entreno', i: Dumbbell },
  { v: 'tarea', t: 'Tarea', i: ListChecks },
  { v: 'recordatorio', t: 'Recordatorio', i: Bell },
];
const DURACIONES = [{ m: 30, t: '30 min' }, { m: 60, t: '1 h' }, { m: 90, t: '1 h 30' }, { m: 120, t: '2 h' }, { m: 180, t: '3 h' }];
const LETRAS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

export function FormPlan({ abierta, cerrar, fecha, editar, horaInicial, tipoInicial = 'evento' }: {
  abierta: boolean; cerrar: () => void; fecha: string; editar?: Bloque | null; horaInicial?: string | null; tipoInicial?: TipoPlan;
}) {
  const [tipo, setTipo] = useState<TipoPlan>(tipoInicial);
  const [titulo, setTitulo] = useState('');
  const [dia, setDia] = useState(fecha);
  const [inicio, setInicio] = useState('');
  const [fin, setFin] = useState('');
  const [lugar, setLugar] = useState('');
  const [prioridad, setPrioridad] = useState<Tarea['prioridad']>('media');
  const [semanal, setSemanal] = useState(false);
  const [diasRep, setDiasRep] = useState<number[]>([]);
  const [color, setColor] = useState(COLOR_TIPO.evento);
  const { guardando, enviar } = useEnviar(cerrar);

  useEffect(() => {
    if (!abierta) return;
    const t = (editar?.tipo as TipoPlan) ?? tipoInicial;
    const f = editar?.fecha ?? fecha;
    const ini = editar?.inicio.slice(0, 5) ?? horaInicial ?? '';
    setTipo(t); setTitulo(editar?.titulo ?? ''); setDia(f); setInicio(ini);
    setFin(editar?.fin.slice(0, 5) ?? (ini ? masMinutos(ini, 60) : ''));
    setLugar(editar?.lugar ?? ''); setSemanal(editar ? editar.dia_semana !== null : t === 'clase');
    const dSem = editar?.dia_semana ?? new Date(`${f}T12:00:00`).getDay();
    setDiasRep([dSem]); setColor(editar?.color ?? COLOR_TIPO[t]); setPrioridad('media');
  }, [abierta, editar, fecha, horaInicial, tipoInicial]);

  const esBloque = tipo === 'evento' || tipo === 'clase' || tipo === 'entreno';
  const duracion = inicio && fin ? minutos(fin) - minutos(inicio) : 0;
  const cambiarDia = (f: string) => { setDia(f); if (!editar) setDiasRep([new Date(`${f}T12:00:00`).getDay()]); };
  const alternarDia = (n: number) => setDiasRep(diasRep.includes(n) ? diasRep.filter((x) => x !== n) : [...diasRep, n].sort());

  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={editar ? 'Editar' : 'Agregar al calendario'}>
      <form className="space-y-4" onSubmit={enviar(async () => {
        if (tipo === 'tarea') {
          await crear<Tarea>('tareas', { titulo: titulo.trim(), fecha: dia, hora: inicio || null, prioridad });
        } else if (tipo === 'recordatorio') {
          await crear('recordatorios', { titulo: titulo.trim(), fecha: dia, hora: inicio || null });
        } else {
          if (!inicio || !fin) throw new Error('Pon la hora de inicio y de fin.');
          if (fin <= inicio) throw new Error('La hora de fin debe ser después del inicio.');
          if (semanal && !diasRep.length) throw new Error('Elige al menos un día de la semana.');
          const base: Partial<Bloque> = { titulo: titulo.trim(), tipo, inicio, fin, lugar: lugar.trim() || null, color };
          if (editar) {
            await actualizar<Bloque>('bloques', editar.id, { ...base, dia_semana: semanal ? diasRep[0] : null, fecha: semanal ? null : dia });
          } else if (semanal) {
            for (const n of diasRep) await crear<Bloque>('bloques', { ...base, dia_semana: n, fecha: null });
          } else {
            await crear<Bloque>('bloques', { ...base, dia_semana: null, fecha: dia });
          }
        }
      })}>
        {!editar && (
          <div className="grid grid-cols-5 gap-1.5">
            {TIPOS_PLAN.map(({ v, t, i: I }) => {
              const activo = tipo === v;
              return (
                <button key={v} type="button" onClick={() => { setTipo(v); setColor(COLOR_TIPO[v]); if (v === 'clase') setSemanal(true); }}
                  className={`flex flex-col items-center gap-1 rounded-2xl border py-2.5 text-[11px] font-semibold transition ${activo ? 'border-transparent text-white' : 'border-borde text-suave hover:text-texto'}`}
                  style={activo ? { background: COLOR_TIPO[v] } : undefined}>
                  <I className="h-5 w-5" />{t === 'Recordatorio' ? 'Aviso' : t}
                </button>
              );
            })}
          </div>
        )}
        <input className="input !py-3.5 text-[17px] font-semibold" required autoFocus={!editar}
          placeholder={tipo === 'clase' ? 'Nombre de la clase' : tipo === 'entreno' ? 'Ej: Gym, fútbol' : tipo === 'tarea' ? '¿Qué tienes que hacer?' : tipo === 'recordatorio' ? '¿Qué te recuerdo?' : '¿Qué vas a hacer?'}
          value={titulo} onChange={(e) => setTitulo(e.target.value)} />

        {!(esBloque && semanal) && (
          <Campo etiqueta="Día"><input type="date" className="input" required value={dia} onChange={(e) => cambiarDia(e.target.value)} /></Campo>
        )}

        {esBloque ? (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Campo etiqueta="Empieza"><input type="time" className="input" required value={inicio} onChange={(e) => { const v = e.target.value; setInicio(v); if (v && (!fin || fin <= v)) setFin(masMinutos(v, duracion > 0 ? duracion : 60)); }} /></Campo>
              <Campo etiqueta="Termina"><input type="time" className="input" required value={fin} onChange={(e) => setFin(e.target.value)} /></Campo>
            </div>
            <div className="-mt-1 flex flex-wrap gap-1.5">
              {DURACIONES.map(({ m, t }) => (
                <button key={m} type="button" disabled={!inicio} onClick={() => setFin(masMinutos(inicio, m))}
                  className={`${duracion === m ? 'chip-activo' : 'chip'} !px-3 !py-1 !text-xs disabled:opacity-40`}>{t}</button>
              ))}
            </div>
            <Interruptor titulo="Se repite cada semana" sub={semanal ? 'Elige los días' : 'Solo este día'} valor={semanal} cambiar={setSemanal} />
            {semanal && (
              <div className="grid grid-cols-7 gap-1.5">
                {[1, 2, 3, 4, 5, 6, 0].map((n) => (
                  <button key={n} type="button" onClick={() => (editar ? setDiasRep([n]) : alternarDia(n))}
                    className={`h-10 rounded-xl text-sm font-bold transition ${diasRep.includes(n) ? 'text-white' : 'bg-tarjeta2 text-suave'}`}
                    style={diasRep.includes(n) ? { background: color } : undefined}>{LETRAS[n]}</button>
                ))}
              </div>
            )}
            <Campo etiqueta="Lugar (opcional)"><input className="input" placeholder="Ej: B 107" value={lugar} onChange={(e) => setLugar(e.target.value)} /></Campo>
            <Campo etiqueta="Color"><SelectorColor valor={color} cambiar={setColor} /></Campo>
          </>
        ) : (
          <>
            <Campo etiqueta="Hora (opcional)"><input type="time" className="input" value={inicio} onChange={(e) => setInicio(e.target.value)} /></Campo>
            {tipo === 'tarea' && (
              <Campo etiqueta="Prioridad">
                <Opciones valor={prioridad} cambiar={setPrioridad} opciones={[{ v: 'baja', t: 'Baja' }, { v: 'media', t: 'Media' }, { v: 'alta', t: 'Alta' }]} />
              </Campo>
            )}
          </>
        )}
        <button disabled={guardando} className="btn-primario w-full py-3.5 text-[15px]">{guardando ? 'Guardando…' : editar ? 'Guardar cambios' : esBloque && semanal && diasRep.length > 1 ? `Agregar ${diasRep.length} días` : 'Agregar'}</button>
      </form>
    </Hoja>
  );
}

// ───────────── Gasto fijo ─────────────
export function FormGastoFijo({ abierta, cerrar, editar }: { abierta: boolean; cerrar: () => void; editar?: GastoFijo | null }) {
  const { filas: categorias } = useTabla<Categoria>('categorias', { orden: ['nombre', true] });
  const { filas: cuentas } = useTabla<Cuenta>('cuentas', { orden: ['orden', true] });
  const [nombre, setNombre] = useState('');
  const [monto, setMonto] = useState('');
  const [dia, setDia] = useState('1');
  const [categoria, setCategoria] = useState('');
  const [automatico, setAutomatico] = useState(false);
  const [cuenta, setCuenta] = useState('');
  const { guardando, enviar } = useEnviar(cerrar);
  useEffect(() => {
    if (!abierta) return;
    setNombre(editar?.nombre ?? ''); setMonto(editar ? String(editar.monto) : ''); setDia(String(editar?.dia ?? 1)); setCategoria(editar?.categoria_id ?? '');
    setAutomatico(!!editar?.automatico); setCuenta(editar?.cuenta_id ?? '');
  }, [abierta, editar]);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={editar ? 'Editar gasto fijo' : 'Nuevo gasto fijo'}>
      <form className="space-y-4" onSubmit={enviar(async () => {
        const fila: Partial<GastoFijo> = { nombre: nombre.trim(), monto: leerMonto(monto), dia: Math.min(31, Math.max(1, Number(dia) || 1)), categoria_id: categoria || null };
        // Los campos nuevos solo se mandan si se usan (así funciona aunque falte la actualización de la base).
        if (automatico || editar?.automatico) fila.automatico = automatico;
        if (cuenta || editar?.cuenta_id) fila.cuenta_id = cuenta || null;
        if (editar) await actualizar<GastoFijo>('gastos_fijos', editar.id, fila);
        else await crear<GastoFijo>('gastos_fijos', fila);
      })}>
        <Campo etiqueta="Nombre"><input className="input" required autoFocus={!editar} placeholder="Ej: Arriendo" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <Campo etiqueta="Monto"><CampoMonto valor={monto} cambiar={setMonto} /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Día de pago"><input type="number" min={1} max={31} className="input" value={dia} onChange={(e) => setDia(e.target.value)} /></Campo>
          <Campo etiqueta="Categoría">
            <select className="input" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
              <option value="">Sin categoría</option>
              {categorias.filter((c) => c.tipo === 'gasto').map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
            </select>
          </Campo>
        </div>
        <Campo etiqueta="Se paga desde">
          <select className="input" value={cuenta} onChange={(e) => setCuenta(e.target.value)}>
            <option value="">{cuentas[0] ? `${cuentas[0].nombre} (principal)` : 'Cuenta principal'}</option>
            {cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Campo>
        <Interruptor titulo="Registrar solo cada mes" sub={automatico ? `El día ${Math.min(31, Math.max(1, Number(dia) || 1))} se anota el gasto sin que hagas nada` : 'Tú lo marcas como pagado'} valor={automatico} cambiar={setAutomatico} />
        <Botones cerrar={cerrar} guardando={guardando} />
      </form>
    </Hoja>
  );
}

// ───────────── Meta ─────────────
export function FormMeta({ abierta, cerrar, editar }: { abierta: boolean; cerrar: () => void; editar?: Meta | null }) {
  const { filas: categorias } = useTabla<Categoria>('categorias', { orden: ['nombre', true] });
  const [nombre, setNombre] = useState('');
  const [objetivo, setObjetivo] = useState('');
  const [ahorrado, setAhorrado] = useState('');
  const [fecha, setFecha] = useState('');
  const [color, setColor] = useState('#10b981');
  const [categoria, setCategoria] = useState('');
  const { guardando, enviar } = useEnviar(cerrar);
  useEffect(() => {
    if (!abierta) return;
    setNombre(editar?.nombre ?? ''); setObjetivo(editar ? String(editar.objetivo) : ''); setAhorrado(editar ? String(editar.ahorrado) : '');
    setFecha(editar?.fecha_limite ?? ''); setColor(editar?.color ?? '#10b981');
    setCategoria(editar ? editar.categoria_id ?? '' : categorias.find((c) => c.tipo === 'gasto' && c.nombre.toLowerCase() === 'ahorro')?.id ?? '');
  }, [abierta, editar]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={editar ? 'Editar meta' : 'Nueva meta'}>
      <form className="space-y-4" onSubmit={enviar(async () => {
        const fila: Partial<Meta> = { nombre: nombre.trim(), objetivo: leerMonto(objetivo), ahorrado: leerMonto(ahorrado), fecha_limite: fecha || null, color };
        if (categoria || editar?.categoria_id) fila.categoria_id = categoria || null;
        if (fila.objetivo! <= 0) throw new Error('El objetivo debe ser mayor a cero.');
        if (editar) await actualizar<Meta>('metas', editar.id, fila);
        else await crear<Meta>('metas', fila);
      })}>
        <Campo etiqueta="Nombre"><input className="input" required placeholder="Ej: Fondo de emergencia" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Objetivo"><CampoMonto valor={objetivo} cambiar={setObjetivo} /></Campo>
          <Campo etiqueta="Ya ahorrado"><CampoMonto valor={ahorrado} cambiar={setAhorrado} /></Campo>
        </div>
        <Campo etiqueta="Se llena sola con" ayuda="Lo que registres en esta categoría desde hoy suma a la meta.">
          <select className="input" value={categoria} onChange={(e) => setCategoria(e.target.value)}>
            <option value="">Nada (solo abonos a mano)</option>
            {categorias.filter((c) => c.tipo === 'gasto').map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
          </select>
        </Campo>
        <Campo etiqueta="Fecha límite (opcional)"><input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
        <Campo etiqueta="Color"><SelectorColor valor={color} cambiar={setColor} /></Campo>
        <Botones cerrar={cerrar} guardando={guardando} />
      </form>
    </Hoja>
  );
}

// ───────────── Transferencia entre cuentas ─────────────
export function FormTransferencia({ abierta, cerrar }: { abierta: boolean; cerrar: () => void }) {
  const { filas: cuentas } = useTabla<Cuenta>('cuentas', { orden: ['orden', true] });
  const [monto, setMonto] = useState('');
  const [origen, setOrigen] = useState('');
  const [destino, setDestino] = useState('');
  const [fecha, setFecha] = useState(hoyIso());
  const [nota, setNota] = useState('');
  const { guardando, enviar } = useEnviar(cerrar);
  useEffect(() => {
    if (!abierta) return;
    setMonto(''); setNota(''); setFecha(hoyIso());
    setOrigen(cuentas[0]?.id ?? ''); setDestino(cuentas[1]?.id ?? '');
  }, [abierta]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Transferir entre cuentas" sub="No cuenta como gasto ni ingreso: solo mueve la plata.">
      <form className="space-y-4" onSubmit={enviar(async () => {
        if (!origen || !destino || origen === destino) throw new Error('Elige dos cuentas distintas.');
        if (leerMonto(monto) <= 0) throw new Error('Pon el monto.');
        await crear<Transferencia>('transferencias', { monto: leerMonto(monto), origen_id: origen, destino_id: destino, fecha, descripcion: nota.trim() });
      })}>
        <CampoMonto valor={monto} cambiar={setMonto} autoFocus />
        <div className="grid grid-cols-[1fr_auto_1fr] items-end gap-2">
          <Campo etiqueta="Desde">
            <select className="input" value={origen} onChange={(e) => setOrigen(e.target.value)}>{cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
          </Campo>
          <button type="button" onClick={() => { setOrigen(destino); setDestino(origen); }} className="btn-icono mb-1" aria-label="Invertir">⇄</button>
          <Campo etiqueta="Hacia">
            <select className="input" value={destino} onChange={(e) => setDestino(e.target.value)}>{cuentas.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}</select>
          </Campo>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <Campo etiqueta="Fecha"><input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
          <Campo etiqueta="Nota (opcional)"><input className="input" placeholder="Ej: Retiro cajero" value={nota} onChange={(e) => setNota(e.target.value)} /></Campo>
        </div>
        <Botones cerrar={cerrar} guardando={guardando} texto="Transferir" />
      </form>
    </Hoja>
  );
}

// ───────────── Cuenta ─────────────
export function FormCuenta({ abierta, cerrar, editar }: { abierta: boolean; cerrar: () => void; editar?: Cuenta | null }) {
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState('banco');
  const [saldo, setSaldo] = useState('');
  const [color, setColor] = useState('#8b5cf6');
  const { guardando, enviar } = useEnviar(cerrar);
  useEffect(() => {
    if (!abierta) return;
    setNombre(editar?.nombre ?? ''); setTipo(editar?.tipo ?? 'banco'); setSaldo(editar ? String(editar.saldo_inicial) : ''); setColor(editar?.color ?? '#8b5cf6');
  }, [abierta, editar]);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={editar ? 'Editar cuenta' : 'Nueva cuenta'}>
      <form className="space-y-4" onSubmit={enviar(async () => {
        const fila = { nombre: nombre.trim(), tipo, saldo_inicial: leerMonto(saldo), color };
        if (editar) await actualizar<Cuenta>('cuentas', editar.id, fila);
        else await crear<Cuenta>('cuentas', fila);
      })}>
        <Campo etiqueta="Nombre"><input className="input" required placeholder="Ej: Nequi" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <Campo etiqueta="Tipo">
          <select className="input" value={tipo} onChange={(e) => setTipo(e.target.value)}>
            <option value="banco">Banco</option><option value="efectivo">Efectivo</option><option value="tarjeta">Tarjeta de crédito</option><option value="ahorro">Ahorro</option><option value="otra">Otra</option>
          </select>
        </Campo>
        <Campo etiqueta="Saldo inicial" ayuda="Lo que tenía la cuenta antes de empezar a registrar movimientos."><CampoMonto valor={saldo} cambiar={setSaldo} /></Campo>
        <Campo etiqueta="Color"><SelectorColor valor={color} cambiar={setColor} /></Campo>
        <Botones cerrar={cerrar} guardando={guardando} />
      </form>
    </Hoja>
  );
}

// ───────────── Categoría ─────────────
export function FormCategoria({ abierta, cerrar, categoria }: { abierta: boolean; cerrar: () => void; categoria?: Categoria | null }) {
  const { filas: todas } = useTabla<Categoria>('categorias');
  const [nombre, setNombre] = useState('');
  const [tipo, setTipo] = useState<TipoMov>('gasto');
  const [color, setColor] = useState('#8b5cf6');
  const { guardando, enviar } = useEnviar(cerrar);
  useEffect(() => {
    if (abierta) { const usados = new Set(todas.map((c) => c.color.toLowerCase())); setNombre(categoria?.nombre ?? ''); setTipo(categoria?.tipo ?? 'gasto'); setColor(categoria?.color ?? COLORES.find((c) => !usados.has(c)) ?? '#8b5cf6'); }
  }, [abierta, categoria]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo={categoria ? 'Editar categoría' : 'Nueva categoría'}>
      <form className="space-y-4" onSubmit={enviar(() => categoria
        ? actualizar<Categoria>('categorias', categoria.id, { nombre: nombre.trim(), tipo, color, protegida: false })
        : crear<Categoria>('categorias', { nombre: nombre.trim(), tipo, color, protegida: false }))}>
        <Campo etiqueta="Nombre"><input className="input" required autoFocus placeholder="Ej: Lavandería" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
        <Campo etiqueta="Tipo"><Opciones valor={tipo} cambiar={setTipo} opciones={[{ v: 'gasto', t: 'Gasto' }, { v: 'ingreso', t: 'Ingreso' }]} /></Campo>
        <Campo etiqueta="Color" ayuda="El puntico blanco indica que otra categoría ya usa ese color. Con + eliges cualquier otro.">
          <SelectorColor valor={color} cambiar={setColor} usados={todas.filter((c) => c.id !== categoria?.id).map((c) => c.color)} />
        </Campo>
        <Botones cerrar={cerrar} guardando={guardando} texto={categoria ? 'Guardar' : 'Crear'} />
      </form>
    </Hoja>
  );
}

// ───────────── Presupuesto ─────────────
export function FormPresupuesto({ abierta, cerrar, mes }: { abierta: boolean; cerrar: () => void; mes: Date }) {
  const { filas: categorias } = useTabla<Categoria>('categorias', { orden: ['nombre', true] });
  const mesIso = iso(inicioMes(mes));
  const { filas: actuales } = useTabla<{ id: string; categoria_id: string; monto: number }>('presupuestos', { filtro: (q) => q.eq('mes', mesIso), deps: [mesIso] });
  const [montos, setMontos] = useState<Record<string, string>>({});
  const { guardando, enviar } = useEnviar(cerrar);
  useEffect(() => {
    if (abierta) setMontos(Object.fromEntries(actuales.map((p) => [p.categoria_id, String(p.monto)])));
  }, [abierta, actuales]);
  const total = Object.values(montos).reduce((s, v) => s + leerMonto(v), 0);
  return (
    <Hoja abierta={abierta} cerrar={cerrar} titulo="Definir presupuesto" sub={`Cuánto planeas gastar por categoría este mes · Total ${pesos(total)}`}>
      <form className="space-y-3" onSubmit={enviar(async () => {
        const filas = Object.entries(montos).filter(([, v]) => leerMonto(v) > 0).map(([categoria_id, v]) => ({ mes: mesIso, categoria_id, monto: leerMonto(v) }));
        const quitar = actuales.filter((p) => !filas.some((f) => f.categoria_id === p.categoria_id)).map((p) => p.id);
        if (quitar.length) { const { error } = await supabase.from('tiempo_presupuestos').delete().in('id', quitar); if (error) throw error; }
        if (filas.length) { const { error } = await supabase.from('tiempo_presupuestos').upsert(filas, { onConflict: 'user_id,mes,categoria_id' }); if (error) throw error; }
        avisarCambio('presupuestos');
      })}>
        {categorias.filter((c) => c.tipo === 'gasto').map((c) => (
          <div key={c.id} className="flex items-center gap-3">
            <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
            <span className="flex-1">{c.nombre}</span>
            <div className="w-40"><CampoMonto valor={montos[c.id] ?? ''} cambiar={(v) => setMontos({ ...montos, [c.id]: v })} /></div>
          </div>
        ))}
        <Botones cerrar={cerrar} guardando={guardando} />
      </form>
    </Hoja>
  );
}
