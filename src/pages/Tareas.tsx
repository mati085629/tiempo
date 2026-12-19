import { useMemo, useState, type FormEvent } from 'react';
import { AlertCircle, CalendarDays, CheckCircle2, ChevronDown, GraduationCap, ListChecks, Plus, Sun, Sunrise } from 'lucide-react';
import { Cargando, Chips, Vacio } from '../components/ui';
import { FormTarea } from '../components/formularios';
import { FilaTarea } from '../components/FilaTarea';
import { conAviso, crear, useTabla } from '../lib/datos';
import { hoyIso, iso, lunes, sumarDias } from '../lib/fechas';
import { GRUPOS, grupoTarea, urgencia } from '../lib/tareas';
import type { Tarea } from '../lib/tipos';

type Filtro = 'pendientes' | 'hoy' | 'universidad' | 'hechas' | 'todas';
type Cuando = 'hoy' | 'manana' | 'sin';

export default function Tareas() {
  const { filas, cargando } = useTabla<Tarea>('tareas', { orden: ['creado', false] });
  const [filtro, setFiltro] = useState<Filtro>('pendientes');
  const [porUrgencia, setPorUrgencia] = useState(false);
  const [form, setForm] = useState(false);
  const [editar, setEditar] = useState<Tarea | null>(null);
  const [cerrados, setCerrados] = useState<Record<string, boolean>>({ despues: true });
  // Agregar rápido
  const [titulo, setTitulo] = useState('');
  const [cuando, setCuando] = useState<Cuando>('hoy');
  const [alta, setAlta] = useState(false);
  const [uni, setUni] = useState(false);

  const hoy = hoyIso();
  const pendientes = filas.filter((t) => t.estado !== 'hecha');
  const vencidas = pendientes.filter((t) => t.fecha && t.fecha < hoy).length;
  const deHoy = filas.filter((t) => t.fecha === hoy);
  const desdeLunes = iso(lunes(new Date()));
  const hechasSemana = filas.filter((t) => t.completada_en && t.completada_en.slice(0, 10) >= desdeLunes).length;
  const pctHoy = deHoy.length ? Math.round((deHoy.filter((t) => t.estado === 'hecha').length / deHoy.length) * 100) : 0;

  const lista = useMemo(() => {
    const l = filas.filter((t) =>
      filtro === 'todas' ? true : filtro === 'hechas' ? t.estado === 'hecha'
        : filtro === 'hoy' ? t.estado !== 'hecha' && !!t.fecha && t.fecha <= hoy
          : filtro === 'universidad' ? t.universidad && t.estado !== 'hecha' : t.estado !== 'hecha');
    return l.sort((a, b) => filtro === 'hechas' ? (b.completada_en ?? '').localeCompare(a.completada_en ?? '')
      : porUrgencia ? urgencia(b) - urgencia(a)
        : (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999') || (a.hora ?? '99').localeCompare(b.hora ?? '99') || urgencia(b) - urgencia(a));
  }, [filas, filtro, porUrgencia, hoy]);

  const agrupar = filtro !== 'hechas' && !porUrgencia;
  const grupos = GRUPOS.map((g) => ({ ...g, tareas: lista.filter((t) => grupoTarea(t) === g.v) })).filter((g) => g.tareas.length);

  const agregar = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    if (!titulo.trim()) return;
    await crear<Tarea>('tareas', {
      titulo: titulo.trim(), prioridad: alta ? 'alta' : 'media', universidad: uni,
      fecha: cuando === 'hoy' ? hoy : cuando === 'manana' ? iso(sumarDias(new Date(), 1)) : null,
    });
    setTitulo(''); setAlta(false); setUni(false);
  });
  const abrir = (t: Tarea) => { setEditar(t); setForm(true); };

  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-3 animate-entrar">
        <div>
          <div className="etiqueta !text-acento-400">Tareas</div>
          <h1 className="mt-1 text-[26px] font-bold leading-tight">Lo que tienes pendiente</h1>
        </div>
        <button onClick={() => { setEditar(null); setForm(true); }} className="btn-secundario shrink-0 !px-3" aria-label="Tarea con detalles"><Plus className="h-4 w-4" />Detallada</button>
      </div>

      {/* Resumen */}
      <section className="mb-4 grid grid-cols-4 gap-2">
        {[
          { t: 'Pendientes', v: pendientes.length, i: ListChecks, c: 'text-sky-400', f: 'pendientes' as Filtro },
          { t: 'Vencidas', v: vencidas, i: AlertCircle, c: vencidas ? 'text-rose-400' : 'text-tenue', f: 'hoy' as Filtro },
          { t: 'Hoy', v: `${pctHoy}%`, i: Sun, c: 'text-amber-400', f: 'hoy' as Filtro },
          { t: 'Semana', v: hechasSemana, i: CheckCircle2, c: 'text-emerald-400', f: 'hechas' as Filtro },
        ].map(({ t, v, i: I, c, f }) => (
          <button key={t} onClick={() => setFiltro(f)} className="card flex flex-col items-center gap-0.5 px-1 py-3">
            <I className={`h-4 w-4 ${c}`} />
            <span className="font-titulo text-xl font-bold">{v}</span>
            <span className="text-[11px] text-suave">{t === 'Semana' ? 'Hechas sem.' : t}</span>
          </button>
        ))}
      </section>

      {/* Agregar rápido */}
      <form onSubmit={agregar} className="card mb-4 p-3">
        <div className="flex items-center gap-2">
          <input value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Agregar tarea y presionar Enter…" className="min-w-0 flex-1 bg-transparent px-2 py-2 text-[16px] outline-none placeholder:text-tenue" />
          <button className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-acento-400 to-cielo text-sobre" aria-label="Agregar"><Plus className="h-5 w-5" /></button>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 px-1">
          {([['hoy', 'Hoy', Sun], ['manana', 'Mañana', Sunrise], ['sin', 'Sin fecha', CalendarDays]] as const).map(([v, t, I]) => (
            <button key={v} type="button" onClick={() => setCuando(v)} className={`${cuando === v ? 'chip-activo' : 'chip'} flex items-center gap-1 !px-2.5 !py-1 !text-xs`}><I className="h-3.5 w-3.5" />{t}</button>
          ))}
          <button type="button" onClick={() => setAlta(!alta)} className={`chip !px-2.5 !py-1 !text-xs ${alta ? '!border-rose-400 !bg-rose-500/15 !text-rose-400' : ''}`}>! Alta</button>
          <button type="button" onClick={() => setUni(!uni)} className={`chip flex items-center gap-1 !px-2.5 !py-1 !text-xs ${uni ? '!border-acento-400 !bg-acento-400/15 !text-acento-400' : ''}`}><GraduationCap className="h-3.5 w-3.5" />U</button>
        </div>
      </form>

      <div className="mb-3 flex items-center gap-2">
        <div className="min-w-0 flex-1">
          <Chips valor={filtro} cambiar={setFiltro} opciones={[{ v: 'pendientes', t: 'Pendientes' }, { v: 'hoy', t: 'Para hoy' }, { v: 'universidad', t: 'Universidad' }, { v: 'hechas', t: 'Hechas' }, { v: 'todas', t: 'Todas' }]} />
        </div>
      </div>
      {filtro !== 'hechas' && (
        <button onClick={() => setPorUrgencia(!porUrgencia)} className="mb-3 text-[13px] font-semibold text-acento-400">
          {porUrgencia ? 'Agrupar por fecha' : 'Ordenar por urgencia'}
        </button>
      )}

      {cargando ? <Cargando /> : !lista.length ? (
        <Vacio icono={ListChecks} titulo={filtro === 'hechas' ? 'Aún no completas tareas' : 'Nada pendiente'} texto="Escribe arriba y presiona Enter para agregar una tarea." />
      ) : agrupar ? (
        <div className="space-y-4">
          {grupos.map((g) => (
            <section key={g.v}>
              <button onClick={() => setCerrados({ ...cerrados, [g.v]: !cerrados[g.v] })} className="mb-2 flex w-full items-center gap-2 px-1">
                <span className={`text-[13px] font-bold uppercase tracking-wider ${g.v === 'vencidas' ? 'text-rose-400' : g.v === 'hoy' ? 'text-acento-400' : 'text-suave'}`}>{g.t}</span>
                <span className="rounded-full bg-tarjeta2 px-2 py-0.5 text-[11px] font-bold text-suave">{g.tareas.length}</span>
                <span className="h-px flex-1 bg-borde/60" />
                <ChevronDown className={`h-4 w-4 text-tenue transition ${cerrados[g.v] ? '-rotate-90' : ''}`} />
              </button>
              {!cerrados[g.v] && <div className="space-y-2">{g.tareas.map((t) => <FilaTarea key={t.id} t={t} abrir={abrir} />)}</div>}
            </section>
          ))}
        </div>
      ) : (
        <div className="space-y-2">{lista.map((t) => <FilaTarea key={t.id} t={t} abrir={abrir} />)}</div>
      )}
      <FormTarea abierta={form} cerrar={() => setForm(false)} editar={editar} />
    </>
  );
}
