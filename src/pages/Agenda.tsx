import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, Check, ChevronLeft, ChevronRight, Clock3, ListChecks, MapPin, Pencil, Plus, Repeat, Sparkles, Trash2 } from 'lucide-react';
import { Hoja, Segmentado } from '../components/ui';
import { FormPlan } from '../components/formularios';
import { actualizar, borrar, conAviso, useTabla } from '../lib/datos';
import { alternarTarea } from '../lib/acciones';
import { DIAS, DIAS_CORTOS, DIAS_LETRA, MESES, capital, deIso, finMes, hora, hoyIso, inicioMes, iso, lunes, minutos, sumarDias } from '../lib/fechas';
import { bloquesDelDia, carga, carriles, cuadriculaMes, horasOcupadas } from '../lib/agenda';
import { lineaDelDia, type ItemDia } from '../lib/inicio';
import type { Bloque, Recordatorio, Tarea } from '../lib/tipos';

const H0 = 5, H1 = 24; // de 5:00 a 24:00
type Vista = 'dia' | 'semana' | 'mes';

const ahoraMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };

export default function Agenda() {
  const nav = useNavigate();
  const hoy = hoyIso();
  const [sel, setSel] = useState(() => deIso(hoy));
  const [vista, setVistaEstado] = useState<Vista>(() => (localStorage.getItem('tiempo-vista') as Vista) || 'dia');
  const setVista = (v: Vista) => { setVistaEstado(v); localStorage.setItem('tiempo-vista', v); };
  const selIso = iso(sel);

  const desde = iso(sumarDias(inicioMes(sel), -7));
  const hasta = iso(sumarDias(finMes(sel), 14));
  const { filas: bloques } = useTabla<Bloque>('bloques');
  const { filas: tareas } = useTabla<Tarea>('tareas', { filtro: (q) => q.gte('fecha', desde).lte('fecha', hasta), deps: [desde, hasta] });
  const { filas: recordatorios } = useTabla<Recordatorio>('recordatorios', { filtro: (q) => q.gte('fecha', desde).lte('fecha', hasta), deps: [desde, hasta] });
  const en60 = iso(sumarDias(new Date(), 60));
  const { filas: proximas } = useTabla<Tarea>('tareas', { filtro: (q) => q.gte('fecha', hoy).lte('fecha', en60).neq('estado', 'hecha'), orden: ['fecha', true], deps: [hoy] });

  const [crear, setCrear] = useState<{ fecha: string; hora: string | null } | null>(null);
  const [editar, setEditar] = useState<Bloque | null>(null);
  const [detalle, setDetalle] = useState<ItemDia | null>(null);

  const itemsDe = (d: Date) => lineaDelDia(bloques, recordatorios, tareas, d);
  const sinHoraDe = (d: Date) => {
    const f = iso(d);
    return [
      ...tareas.filter((t) => t.fecha === f && !t.hora).map((t) => ({ id: t.id, clase: 'tarea' as const, titulo: t.titulo, hecho: t.estado === 'hecha' })),
      ...recordatorios.filter((r) => r.fecha === f && !r.hora).map((r) => ({ id: r.id, clase: 'recordatorio' as const, titulo: r.titulo, hecho: r.hecho })),
    ];
  };

  const mover = (n: number) => setSel(vista === 'mes' ? new Date(sel.getFullYear(), sel.getMonth() + n, 1) : sumarDias(sel, n * 7));
  const irHoy = () => setSel(deIso(hoy));
  const abrirDia = (d: Date) => { setSel(d); setVista('dia'); };
  const nuevo = (fecha = selIso, h: string | null = null) => setCrear({ fecha, hora: h });

  const titulo = vista === 'mes' || vista === 'dia'
    ? `${capital(MESES[sel.getMonth()])} ${sel.getFullYear()}`
    : (() => { const a = lunes(sel), b = sumarDias(a, 6); return a.getMonth() === b.getMonth() ? `${a.getDate()} – ${b.getDate()} de ${MESES[b.getMonth()]}` : `${a.getDate()} ${MESES[a.getMonth()].slice(0, 3)} – ${b.getDate()} ${MESES[b.getMonth()].slice(0, 3)}`; })();

  return (
    <>
      {/* Encabezado */}
      <div className="mb-4 flex items-center justify-between gap-2 animate-entrar">
        <div className="min-w-0">
          <div className="etiqueta !text-acento-400">Calendario</div>
          <h1 className="mt-1 truncate text-[22px] font-bold leading-tight">{titulo}</h1>
        </div>
        <div className="flex shrink-0 gap-1.5">
          <button onClick={() => nav('/ia', { state: { mensaje: 'Organiza mi día' } })} className="btn-icono border border-borde/70 bg-tarjeta/70" aria-label="Organizar con IA"><Sparkles className="h-5 w-5 text-acento-400" /></button>
          <button onClick={() => nuevo()} className="btn-primario !px-3.5"><Plus className="h-4 w-4" />Agregar</button>
        </div>
      </div>

      <div className="mb-4 flex items-center gap-2">
        <div className="flex-1"><Segmentado valor={vista} cambiar={setVista} opciones={[{ v: 'dia', t: 'Día' }, { v: 'semana', t: 'Semana' }, { v: 'mes', t: 'Mes' }]} /></div>
        {selIso !== hoy && <button onClick={irHoy} className="btn-secundario !px-3">Hoy</button>}
      </div>

      {vista === 'dia' && (
        <VistaDia sel={sel} setSel={setSel} mover={mover} hoy={hoy} items={itemsDe(sel)} sinHora={sinHoraDe(sel)} bloques={bloques}
          itemsDe={itemsDe} nuevo={nuevo} abrir={setDetalle} />
      )}
      {vista === 'semana' && <VistaSemana sel={sel} mover={mover} hoy={hoy} itemsDe={itemsDe} bloques={bloques} nuevo={nuevo} abrir={setDetalle} abrirDia={abrirDia} />}
      {vista === 'mes' && <VistaMes sel={sel} setSel={setSel} mover={mover} hoy={hoy} itemsDe={itemsDe} sinHoraDe={sinHoraDe} abrirDia={abrirDia} abrir={setDetalle} nuevo={nuevo} />}

      {/* Próximas fechas */}
      <section className="card mt-4 p-5">
        <div className="mb-3 flex items-center gap-2.5">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-acento-400/20 to-cielo/10 text-acento-400 ring-1 ring-acento-400/20"><CalendarDays className="h-[18px] w-[18px]" /></span>
          <h2 className="text-[17px] font-semibold">Próximas entregas</h2>
        </div>
        {!proximas.length ? <p className="text-suave">No tienes entregas en los próximos 60 días.</p> : (
          <ul className="space-y-2">
            {proximas.slice(0, 8).map((t) => {
              const d = deIso(t.fecha!);
              const faltan = Math.round((d.getTime() - deIso(hoy).getTime()) / 86400000);
              return (
                <li key={t.id}>
                  <button onClick={() => abrirDia(d)} className="flex w-full items-center gap-3 rounded-2xl bg-tarjeta2/50 px-3 py-2.5 text-left">
                    <span className="grid w-11 shrink-0 place-items-center rounded-xl bg-tarjeta py-1 leading-none">
                      <span className="text-[10px] font-bold uppercase text-acento-400">{MESES[d.getMonth()].slice(0, 3)}</span>
                      <span className="font-titulo text-lg font-bold">{d.getDate()}</span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{t.titulo}</span>
                      <span className="text-[13px] text-suave">{faltan === 0 ? 'Hoy' : faltan === 1 ? 'Mañana' : `En ${faltan} días`}{t.hora ? ` · ${hora(t.hora)}` : ''}</span>
                    </span>
                    {t.prioridad === 'alta' && <span className="rounded-full bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-400">Alta</span>}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <FormPlan abierta={!!crear} cerrar={() => setCrear(null)} fecha={crear?.fecha ?? hoy} horaInicial={crear?.hora} />
      <FormPlan abierta={!!editar} cerrar={() => setEditar(null)} fecha={editar?.fecha ?? selIso} editar={editar} />
      <Detalle item={detalle} cerrar={() => setDetalle(null)} bloques={bloques} tareas={tareas} recordatorios={recordatorios}
        editar={(b) => { setDetalle(null); setEditar(b); }} />
    </>
  );
}

// ───────────── Vista de día ─────────────
function VistaDia({ sel, setSel, mover, hoy, items, sinHora, bloques, itemsDe, nuevo, abrir }: {
  sel: Date; setSel: (d: Date) => void; mover: (n: number) => void; hoy: string; items: ItemDia[]; bloques: Bloque[];
  sinHora: { id: string; clase: 'tarea' | 'recordatorio'; titulo: string; hecho: boolean }[];
  itemsDe: (d: Date) => ItemDia[]; nuevo: (f?: string, h?: string | null) => void; abrir: (i: ItemDia) => void;
}) {
  const PX = 64;
  const scroll = useRef<HTMLDivElement>(null);
  const selIso = iso(sel);
  const semana = useMemo(() => Array.from({ length: 7 }, (_, i) => sumarDias(lunes(sel), i)), [sel]);
  const conHora = items.map((i) => ({ ...i, fin: i.fin ?? masMedia(i.inicio) }));
  const cols = carriles(conHora.map((i) => ({ id: `${i.clase}-${i.id}`, inicio: i.inicio, fin: i.fin })));
  const horas = horasOcupadas(bloquesDelDia(bloques, sel));
  const c = carga(horas);
  const esHoy = selIso === hoy;
  const [ahora, setAhora] = useState(ahoraMin);
  useEffect(() => { const t = setInterval(() => setAhora(ahoraMin()), 60_000); return () => clearInterval(t); }, []);

  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const primero = items[0] ? minutos(items[0].inicio) / 60 : 8;
    const objetivo = esHoy ? ahora / 60 - 1 : primero - 0.5;
    el.scrollTop = Math.max(0, (objetivo - H0) * PX);
  }, [selIso]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      {/* Tira de la semana */}
      <div className="card mb-3 p-2">
        <div className="flex items-center gap-1">
          <button onClick={() => mover(-1)} className="btn-icono !h-9 !w-8 shrink-0" aria-label="Semana anterior"><ChevronLeft className="h-5 w-5" /></button>
          <div className="grid flex-1 grid-cols-7 gap-1">
            {semana.map((d) => {
              const f = iso(d);
              const its = itemsDe(d);
              const activo = f === selIso;
              return (
                <button key={f} onClick={() => setSel(d)}
                  className={`flex flex-col items-center rounded-2xl py-2 transition ${activo ? 'bg-gradient-to-b from-acento-400 to-cielo text-sobre shadow-[0_8px_20px_-10px_rgb(var(--acento-400))]' : 'hover:bg-tarjeta2'}`}>
                  <span className={`text-[11px] font-semibold ${activo ? '' : 'text-tenue'}`}>{DIAS_LETRA[d.getDay()]}</span>
                  <span className={`font-titulo text-[17px] font-bold ${!activo && f === hoy ? 'text-acento-400' : ''}`}>{d.getDate()}</span>
                  <span className="mt-0.5 flex h-1.5 gap-0.5">
                    {its.slice(0, 3).map((i) => <span key={`${i.clase}${i.id}`} className="h-1.5 w-1.5 rounded-full" style={{ background: activo ? 'rgb(var(--sobre))' : i.color }} />)}
                  </span>
                </button>
              );
            })}
          </div>
          <button onClick={() => mover(1)} className="btn-icono !h-9 !w-8 shrink-0" aria-label="Semana siguiente"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>

      {/* Resumen del día */}
      <div className="mb-3 flex items-center justify-between px-1">
        <div>
          <div className="text-[17px] font-semibold">{capital(DIAS[sel.getDay()])} {sel.getDate()}{esHoy && <span className="ml-2 rounded-full bg-acento-400/15 px-2 py-0.5 align-middle text-[11px] font-bold text-acento-400">HOY</span>}</div>
          <div className="text-[13px] text-suave">{items.length ? `${items.length} cosa${items.length > 1 ? 's' : ''} con hora` : 'Nada con hora'} · {horas.toLocaleString('es-CO', { maximumFractionDigits: 1 })} h ocupadas · <span className={c.color}>{c.t}</span></div>
        </div>
      </div>

      {sinHora.length > 0 && (
        <div className="mb-3 flex flex-wrap gap-2">
          {sinHora.map((s) => (
            <button key={`${s.clase}-${s.id}`} onClick={() => abrir({ id: s.id, clase: s.clase, titulo: s.titulo, inicio: '', fin: null, color: '', lugar: null, hecho: s.hecho })}
              className={`flex items-center gap-1.5 rounded-full border border-borde/70 bg-tarjeta/70 px-3 py-1.5 text-sm ${s.hecho ? 'text-tenue line-through' : ''}`}>
              {s.clase === 'tarea' ? <ListChecks className="h-3.5 w-3.5 text-sky-400" /> : <Bell className="h-3.5 w-3.5 text-pink-400" />}{s.titulo}
            </button>
          ))}
        </div>
      )}

      {/* Horario del día */}
      <div className="card overflow-hidden">
        <div ref={scroll} className="max-h-[62dvh] overflow-y-auto overscroll-contain">
          <div className="relative" style={{ height: (H1 - H0) * PX }}>
            {Array.from({ length: H1 - H0 }, (_, i) => {
              const h = H0 + i;
              const hh = `${String(h).padStart(2, '0')}`;
              return (
                <div key={h} className="absolute inset-x-0 flex" style={{ top: i * PX, height: PX }}>
                  <span className="w-14 shrink-0 -translate-y-2 pr-2 text-right text-[11px] font-medium text-tenue">{h === H0 ? '' : `${hh}:00`}</span>
                  <div className="flex flex-1 flex-col border-t border-borde/50">
                    <button onClick={() => nuevo(selIso, `${hh}:00`)} className="group flex flex-1 items-center pl-3 text-left hover:bg-acento-400/5" aria-label={`Agregar a las ${hh}:00`}>
                      <Plus className="h-4 w-4 text-acento-400 opacity-0 transition group-hover:opacity-100" />
                    </button>
                    <button onClick={() => nuevo(selIso, `${hh}:30`)} className="group flex flex-1 items-center border-t border-dashed border-borde/25 pl-3 text-left hover:bg-acento-400/5" aria-label={`Agregar a las ${hh}:30`}>
                      <Plus className="h-4 w-4 text-acento-400 opacity-0 transition group-hover:opacity-100" />
                    </button>
                  </div>
                </div>
              );
            })}

            {esHoy && ahora >= H0 * 60 && (
              <div className="pointer-events-none absolute inset-x-0 z-20 flex items-center" style={{ top: ((ahora - H0 * 60) / 60) * PX }}>
                <span className="w-14 -translate-y-px pr-1.5 text-right text-[10px] font-bold text-acento-400">{`${String(Math.floor(ahora / 60)).padStart(2, '0')}:${String(ahora % 60).padStart(2, '0')}`}</span>
                <span className="h-2.5 w-2.5 -translate-x-1 rounded-full bg-acento-400 ring-4 ring-acento-400/25" />
                <span className="h-0.5 flex-1 bg-gradient-to-r from-acento-400 to-cielo/40" />
              </div>
            )}

            <div className="pointer-events-none absolute inset-y-0 left-14 right-2">
              {conHora.map((it) => {
                const key = `${it.clase}-${it.id}`;
                const { col, de } = cols.get(key) ?? { col: 0, de: 1 };
                const top = ((minutos(it.inicio) - H0 * 60) / 60) * PX;
                const alto = Math.max(30, ((minutos(it.fin) - minutos(it.inicio)) / 60) * PX - 3);
                const pasado = esHoy && minutos(it.fin) <= ahora;
                const bloque = it.clase === 'bloque';
                return (
                  <button key={key} onClick={() => abrir(it)}
                    className={`pointer-events-auto absolute overflow-hidden rounded-2xl px-3 py-1.5 text-left transition active:scale-[0.98] ${pasado ? 'opacity-50' : ''} ${it.hecho ? 'line-through' : ''}`}
                    style={{
                      top: Math.max(0, top) + 1, height: alto, left: `calc(${(col / de) * 100}% + 4px)`, width: `calc(${100 / de}% - 6px)`,
                      background: bloque ? `linear-gradient(135deg, ${it.color}, ${it.color}cc)` : `${it.color}22`,
                      color: bloque ? '#fff' : undefined, boxShadow: bloque ? `0 8px 20px -12px ${it.color}` : `inset 3px 0 0 ${it.color}`,
                    }}>
                    <div className={`flex items-center gap-1 font-semibold leading-tight ${alto < 44 ? 'text-[13px]' : 'text-[15px]'}`}>
                      {it.clase === 'tarea' && <ListChecks className="h-3.5 w-3.5 shrink-0 text-sky-400" />}
                      {it.clase === 'recordatorio' && <Bell className="h-3.5 w-3.5 shrink-0 text-pink-400" />}
                      <span className="truncate">{it.titulo}</span>
                    </div>
                    {alto >= 44 && (
                      <div className={`mt-0.5 flex items-center gap-2 text-[12px] ${bloque ? 'text-white/85' : 'text-suave'}`}>
                        <span>{it.inicio}{bloque ? ` – ${it.fin}` : ''}</span>
                        {it.lugar && <span className="flex items-center gap-0.5 truncate"><MapPin className="h-3 w-3" />{it.lugar}</span>}
                      </div>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
      <p className="mt-2 px-1 text-[13px] text-tenue">Toca cualquier hora vacía para agregar algo justo ahí.</p>
    </>
  );
}

const masMedia = (t: string) => { const m = Math.min(24 * 60 - 1, minutos(t) + 30); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; };

// ───────────── Vista de semana ─────────────
function VistaSemana({ sel, mover, hoy, itemsDe, bloques, nuevo, abrir, abrirDia }: {
  sel: Date; mover: (n: number) => void; hoy: string; itemsDe: (d: Date) => ItemDia[]; bloques: Bloque[];
  nuevo: (f?: string, h?: string | null) => void; abrir: (i: ItemDia) => void; abrirDia: (d: Date) => void;
}) {
  const PX = 52;
  const scroll = useRef<HTMLDivElement>(null);
  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => sumarDias(lunes(sel), i)), [sel]);
  useEffect(() => {
    const el = scroll.current;
    if (el) el.scrollTop = Math.max(0, (new Date().getHours() - H0 - 1) * PX);
  }, []);

  return (
    <>
      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => mover(-1)} className="btn-icono" aria-label="Semana anterior"><ChevronLeft className="h-5 w-5" /></button>
        <span className="text-sm text-suave">Toca un día para verlo en detalle</span>
        <button onClick={() => mover(1)} className="btn-icono" aria-label="Semana siguiente"><ChevronRight className="h-5 w-5" /></button>
      </div>
      <div className="card overflow-hidden">
        <div ref={scroll} className="max-h-[65dvh] overflow-y-auto overscroll-contain">
          <div className="grid" style={{ gridTemplateColumns: '2.25rem repeat(7, minmax(0, 1fr))' }}>
            <div className="sticky top-0 z-20 bg-tarjeta" />
            {dias.map((d) => {
              const f = iso(d);
              const c = carga(horasOcupadas(bloquesDelDia(bloques, d)));
              return (
                <button key={f} onClick={() => abrirDia(d)} className="sticky top-0 z-10 border-b border-borde/60 bg-tarjeta py-2 text-center">
                  <div className="text-[10px] font-semibold text-tenue">{DIAS_CORTOS[d.getDay()]}</div>
                  <div className={`mx-auto grid h-7 w-7 place-items-center rounded-full font-titulo text-sm font-bold ${f === hoy ? 'bg-gradient-to-br from-acento-400 to-cielo text-sobre' : ''}`}>{d.getDate()}</div>
                  <div className="mx-auto mt-1 h-1 w-6 rounded-full" style={{ background: c.barra }} />
                </button>
              );
            })}
            <div className="relative">
              {Array.from({ length: H1 - H0 }, (_, i) => (
                <div key={i} className="relative text-right text-[10px] text-tenue" style={{ height: PX }}>{i > 0 && <span className="absolute -top-1.5 right-1">{H0 + i}</span>}</div>
              ))}
            </div>
            {dias.map((d) => {
              const f = iso(d);
              const items = itemsDe(d).map((i) => ({ ...i, fin: i.fin ?? masMedia(i.inicio) }));
              const cols = carriles(items.map((i) => ({ id: `${i.clase}-${i.id}`, inicio: i.inicio, fin: i.fin })));
              return (
                <div key={f} className={`relative border-l border-borde/50 ${f === hoy ? 'bg-acento-400/[0.04]' : ''}`} style={{ height: (H1 - H0) * PX }}
                  onClick={(e) => {
                    if (e.target !== e.currentTarget) return;
                    const y = e.nativeEvent.offsetY;
                    const m = Math.floor(((y / PX) * 60) / 30) * 30 + H0 * 60;
                    nuevo(f, `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`);
                  }}>
                  {Array.from({ length: H1 - H0 }, (_, i) => <div key={i} className="pointer-events-none absolute inset-x-0 border-t border-borde/40" style={{ top: i * PX }} />)}
                  {f === hoy && (() => { const t = ((ahoraMin() - H0 * 60) / 60) * PX; return t > 0 ? <div className="pointer-events-none absolute inset-x-0 z-[5] h-0.5 bg-acento-400" style={{ top: t }} /> : null; })()}
                  {items.map((it) => {
                    const key = `${it.clase}-${it.id}`;
                    const { col, de } = cols.get(key) ?? { col: 0, de: 1 };
                    const top = ((minutos(it.inicio) - H0 * 60) / 60) * PX;
                    const alto = Math.max(18, ((minutos(it.fin) - minutos(it.inicio)) / 60) * PX - 2);
                    return (
                      <button key={key} onClick={() => abrir(it)} className="absolute overflow-hidden rounded-lg px-1 py-0.5 text-left text-[10px] font-semibold leading-tight"
                        style={{ top: Math.max(0, top) + 1, height: alto, left: `calc(${(col / de) * 100}% + 1px)`, width: `calc(${100 / de}% - 2px)`,
                          background: it.clase === 'bloque' ? it.color : `${it.color}33`, color: it.clase === 'bloque' ? '#fff' : undefined }}>
                        {it.titulo}
                      </button>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}

// ───────────── Vista de mes ─────────────
function VistaMes({ sel, setSel, mover, hoy, itemsDe, sinHoraDe, abrirDia, abrir, nuevo }: {
  sel: Date; setSel: (d: Date) => void; mover: (n: number) => void; hoy: string; itemsDe: (d: Date) => ItemDia[];
  sinHoraDe: (d: Date) => { id: string; clase: 'tarea' | 'recordatorio'; titulo: string; hecho: boolean }[];
  abrirDia: (d: Date) => void; abrir: (i: ItemDia) => void; nuevo: (f?: string, h?: string | null) => void;
}) {
  const dias = cuadriculaMes(sel);
  const selIso = iso(sel);
  const items = itemsDe(sel);
  const sinHora = sinHoraDe(sel);
  return (
    <>
      <div className="card p-3">
        <div className="mb-2 flex items-center justify-between">
          <button onClick={() => mover(-1)} className="btn-icono" aria-label="Mes anterior"><ChevronLeft className="h-5 w-5" /></button>
          <span className="font-semibold">{capital(MESES[sel.getMonth()])}</span>
          <button onClick={() => mover(1)} className="btn-icono" aria-label="Mes siguiente"><ChevronRight className="h-5 w-5" /></button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center">
          {[1, 2, 3, 4, 5, 6, 0].map((n) => <div key={n} className="pb-1 text-[11px] font-bold text-tenue">{DIAS_LETRA[n]}</div>)}
          {dias.map((d) => {
            const f = iso(d);
            const fuera = d.getMonth() !== sel.getMonth();
            const its = itemsDe(d);
            const total = its.length + sinHoraDe(d).length;
            const activo = f === selIso;
            return (
              <button key={f} onClick={() => setSel(d)} onDoubleClick={() => abrirDia(d)}
                className={`flex aspect-square flex-col items-center justify-center rounded-2xl transition ${activo ? 'bg-gradient-to-br from-acento-400 to-cielo text-sobre' : f === hoy ? 'ring-1 ring-acento-400' : 'hover:bg-tarjeta2'} ${fuera ? 'opacity-35' : ''}`}>
                <span className="font-titulo text-[15px] font-bold">{d.getDate()}</span>
                <span className="mt-0.5 flex h-1.5 gap-0.5">
                  {its.slice(0, 3).map((i) => <span key={`${i.clase}${i.id}`} className="h-1.5 w-1.5 rounded-full" style={{ background: activo ? 'rgb(var(--sobre))' : i.color }} />)}
                  {total > 3 && <span className={`text-[8px] font-bold leading-none ${activo ? '' : 'text-tenue'}`}>+</span>}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="card mt-3 p-4">
        <div className="mb-3 flex items-center justify-between">
          <div className="font-semibold">{capital(DIAS[sel.getDay()])} {sel.getDate()} de {MESES[sel.getMonth()]}</div>
          <div className="flex gap-1.5">
            <button onClick={() => nuevo(selIso)} className="btn-icono !h-9 !w-9 bg-acento-400/15 text-acento-400" aria-label="Agregar este día"><Plus className="h-4 w-4" /></button>
            <button onClick={() => abrirDia(sel)} className="btn-secundario !py-1.5 !px-3">Ver día</button>
          </div>
        </div>
        {!items.length && !sinHora.length ? <p className="text-sm text-suave">Nada este día.</p> : (
          <ul className="space-y-2">
            {items.map((it) => (
              <li key={`${it.clase}-${it.id}`}>
                <button onClick={() => abrir(it)} className="flex w-full items-center gap-3 rounded-2xl bg-tarjeta2/50 px-3 py-2.5 text-left">
                  <span className="h-8 w-1 rounded-full" style={{ background: it.color }} />
                  <span className="min-w-0 flex-1"><span className={`block truncate font-medium ${it.hecho ? 'line-through' : ''}`}>{it.titulo}</span>
                    <span className="text-[13px] text-suave">{it.inicio}{it.fin ? ` – ${it.fin}` : ''}{it.lugar ? ` · ${it.lugar}` : ''}</span></span>
                </button>
              </li>
            ))}
            {sinHora.map((s) => (
              <li key={`${s.clase}-${s.id}`} className={`flex items-center gap-2 px-3 text-sm ${s.hecho ? 'text-tenue line-through' : 'text-suave'}`}>
                {s.clase === 'tarea' ? <ListChecks className="h-4 w-4 text-sky-400" /> : <Bell className="h-4 w-4 text-pink-400" />}{s.titulo}
              </li>
            ))}
          </ul>
        )}
      </div>
    </>
  );
}

// ───────────── Detalle de un elemento ─────────────
function Detalle({ item, cerrar, bloques, tareas, recordatorios, editar }: {
  item: ItemDia | null; cerrar: () => void; bloques: Bloque[]; tareas: Tarea[]; recordatorios: Recordatorio[]; editar: (b: Bloque) => void;
}) {
  const bloque = item?.clase === 'bloque' ? bloques.find((b) => b.id === item.id) ?? null : null;
  const tarea = item?.clase === 'tarea' ? tareas.find((t) => t.id === item.id) ?? null : null;
  const rec = item?.clase === 'recordatorio' ? recordatorios.find((r) => r.id === item.id) ?? null : null;

  const quitar = conAviso(async () => {
    if (bloque && confirm(bloque.dia_semana !== null ? `¿Borrar "${bloque.titulo}" de todas las semanas?` : `¿Borrar "${bloque.titulo}"?`)) { await borrar('bloques', bloque.id); cerrar(); }
    if (tarea && confirm(`¿Borrar "${tarea.titulo}"?`)) { await borrar('tareas', tarea.id); cerrar(); }
    if (rec && confirm(`¿Borrar "${rec.titulo}"?`)) { await borrar('recordatorios', rec.id); cerrar(); }
  });
  const marcar = conAviso(async () => {
    if (tarea) await alternarTarea(tarea);
    if (rec) await actualizar<Recordatorio>('recordatorios', rec.id, { hecho: !rec.hecho });
    cerrar();
  });

  const color = item?.color || (item?.clase === 'tarea' ? '#3b82f6' : '#ec4899');
  const Icono = item?.clase === 'tarea' ? ListChecks : item?.clase === 'recordatorio' ? Bell : CalendarDays;
  const hecho = tarea ? tarea.estado === 'hecha' : rec?.hecho;

  return (
    <Hoja abierta={!!item} cerrar={cerrar} titulo={item?.titulo ?? ''}>
      {item && (
        <div className="space-y-4">
          <div className="space-y-2 rounded-2xl bg-tarjeta2/50 p-4 text-[15px]">
            <div className="flex items-center gap-2.5"><span className="grid h-8 w-8 place-items-center rounded-xl text-white" style={{ background: color }}><Icono className="h-4 w-4" /></span>
              <span className="font-medium">{bloque ? capital(bloque.tipo) : tarea ? 'Tarea' : 'Recordatorio'}</span></div>
            {(item.inicio || bloque) && <div className="flex items-center gap-2.5 text-suave"><Clock3 className="h-4 w-4" />{item.inicio}{item.fin && bloque ? ` – ${item.fin}` : ''}</div>}
            {bloque?.lugar && <div className="flex items-center gap-2.5 text-suave"><MapPin className="h-4 w-4" />{bloque.lugar}</div>}
            {bloque && <div className="flex items-center gap-2.5 text-suave"><Repeat className="h-4 w-4" />{bloque.dia_semana !== null ? `Cada ${DIAS[bloque.dia_semana]}` : `Solo el ${bloque.fecha?.split('-').reverse().join('/')}`}</div>}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {bloque
              ? <button onClick={() => editar(bloque)} className="btn-secundario py-3"><Pencil className="h-4 w-4" />Editar</button>
              : <button onClick={marcar} className="btn-secundario py-3"><Check className="h-4 w-4" />{hecho ? 'Desmarcar' : 'Hecho'}</button>}
            <button onClick={quitar} className="btn bg-red-500/15 py-3 text-red-400"><Trash2 className="h-4 w-4" />Eliminar</button>
          </div>
        </div>
      )}
    </Hoja>
  );
}
