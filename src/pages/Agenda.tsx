import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CalendarDays, ChevronLeft, ChevronRight, Pencil, Plus, Sparkles, Trash2 } from 'lucide-react';
import { Hoja, Tarjeta, TituloTarjeta } from '../components/ui';
import { FormPlan } from '../components/formularios';
import { borrar, conAviso, useTabla } from '../lib/datos';
import { DIAS_CORTOS, MESES, deIso, hora, hoyIso, iso, lunes, minutos, sumarDias } from '../lib/fechas';
import { bloquesDelDia, carga, horasOcupadas } from '../lib/agenda';
import type { Bloque, Tarea } from '../lib/tipos';

const H0 = 5, H1 = 23, PX = 64; // de 5:00 a 23:00, 64 px por hora

export default function Agenda() {
  const nav = useNavigate();
  const [semana, setSemana] = useState(() => lunes(new Date()));
  const { filas: bloques } = useTabla<Bloque>('bloques');
  const hoy = hoyIso();
  const en90 = iso(sumarDias(new Date(), 90));
  const { filas: proximas } = useTabla<Tarea>('tareas', { filtro: (q) => q.gte('fecha', hoy).lte('fecha', en90).neq('estado', 'hecha'), orden: ['fecha', true], deps: [hoy] });
  const [crearEn, setCrearEn] = useState<string | null>(null);
  const [sel, setSel] = useState<Bloque | null>(null);
  const [editar, setEditar] = useState<Bloque | null>(null);
  const scroll = useRef<HTMLDivElement>(null);

  const dias = useMemo(() => Array.from({ length: 7 }, (_, i) => sumarDias(semana, i)), [semana]);
  const fin = dias[6];

  // Al abrir, mostrar hoy y la hora actual.
  useEffect(() => {
    const el = scroll.current;
    if (!el) return;
    const idx = dias.findIndex((d) => iso(d) === hoy);
    el.scrollLeft = idx > 0 ? (idx - 1) * (el.scrollWidth / 7) : 0;
    el.scrollTop = Math.max(0, (new Date().getHours() - H0 - 1) * PX);
  }, [semana]); // eslint-disable-line react-hooks/exhaustive-deps

  const titulo = semana.getMonth() === fin.getMonth()
    ? `${semana.getDate()} - ${fin.getDate()} de ${MESES[fin.getMonth()]}`
    : `${semana.getDate()} ${MESES[semana.getMonth()].slice(0, 3)} - ${fin.getDate()} ${MESES[fin.getMonth()].slice(0, 3)}`;

  const quitar = conAviso(async (b: Bloque) => {
    if (confirm(b.dia_semana !== null ? `¿Borrar "${b.titulo}" de todas las semanas?` : `¿Borrar "${b.titulo}"?`)) { await borrar('bloques', b.id); setSel(null); }
  });

  return (
    <>
      <div className="mb-4 flex items-start justify-between gap-2">
        <h1 className="text-[24px] font-bold leading-tight sm:text-[28px]">Horario y<br />calendario</h1>
        <div className="flex gap-1.5 pt-1">
          <button onClick={() => nav('/ia')} className="btn-secundario !px-3"><Sparkles className="h-4 w-4 text-morado-400" />Sugerencias</button>
          <button onClick={() => setCrearEn(hoy)} className="btn-primario !px-3"><Plus className="h-4 w-4" />Crear</button>
        </div>
      </div>
      <div className="mb-3 flex items-center justify-between">
        <button onClick={() => setSemana(sumarDias(semana, -7))} className="btn-icono"><ChevronLeft className="h-5 w-5" /></button>
        <button onClick={() => setSemana(lunes(new Date()))} className="text-[17px] text-suave">{titulo}</button>
        <button onClick={() => setSemana(sumarDias(semana, 7))} className="btn-icono"><ChevronRight className="h-5 w-5" /></button>
      </div>

      <div className="card overflow-hidden">
        <div ref={scroll} className="max-h-[65dvh] overflow-auto overscroll-contain">
          <div className="relative grid" style={{ gridTemplateColumns: '2.5rem repeat(7, minmax(7.5rem, 1fr))', width: 'max(100%, calc(2.5rem + 7 * 7.5rem))' }}>
            {/* Encabezados */}
            <div className="sticky left-0 top-0 z-20 bg-tarjeta" />
            {dias.map((d) => {
              const bs = bloquesDelDia(bloques, d);
              const c = carga(horasOcupadas(bs));
              const esHoy = iso(d) === hoy;
              return (
                <div key={iso(d)} className="sticky top-0 z-10 border-b border-l border-borde bg-tarjeta px-2 pb-2 pt-3 text-center" style={{ borderTop: `3px solid ${c.barra}` }}>
                  <div className={`flex items-center justify-center gap-1 font-semibold ${esHoy ? 'text-morado-400' : ''}`}>
                    {DIAS_CORTOS[d.getDay()]} {d.getDate()}
                    <button onClick={() => setCrearEn(iso(d))} className="text-tenue hover:text-texto" aria-label="Agregar"><Plus className="h-4 w-4" /></button>
                  </div>
                  <div className={`text-xs ${c.color}`}>{c.t}</div>
                </div>
              );
            })}
            {/* Horas */}
            <div className="sticky left-0 z-10 bg-tarjeta">
              {Array.from({ length: H1 - H0 }, (_, i) => (
                <div key={i} className="relative text-right text-[10px] text-tenue" style={{ height: PX }}><span className="absolute -top-1.5 right-1">{H0 + i}</span></div>
              ))}
            </div>
            {dias.map((d) => (
              <div key={iso(d)} className="relative border-l border-borde" style={{ height: (H1 - H0) * PX }}
                onClick={(e) => { if (e.target === e.currentTarget) setCrearEn(iso(d)); }}>
                {Array.from({ length: H1 - H0 }, (_, i) => <div key={i} className="pointer-events-none absolute inset-x-0 border-t border-borde/50" style={{ top: i * PX }} />)}
                {iso(d) === hoy && (() => { const n = new Date(); const t = (n.getHours() + n.getMinutes() / 60 - H0) * PX; return t > 0 ? <div className="pointer-events-none absolute inset-x-0 z-[5] h-0.5 bg-morado-500" style={{ top: t }} /> : null; })()}
                {bloquesDelDia(bloques, d).map((b) => {
                  const top = ((minutos(b.inicio) - H0 * 60) / 60) * PX;
                  const alto = Math.max(22, ((minutos(b.fin) - minutos(b.inicio)) / 60) * PX - 3);
                  return (
                    <button key={b.id} onClick={() => setSel(b)} className="absolute inset-x-1 overflow-hidden rounded-xl p-1.5 text-left text-white" style={{ top: Math.max(0, top), height: alto, background: b.color }}>
                      <div className={`font-semibold leading-tight ${alto < 40 ? 'text-[11px]' : 'text-sm'}`}>{b.titulo}</div>
                      {alto >= 40 && <div className="absolute bottom-1 left-1.5 text-[11px] opacity-90">{hora(b.inicio)} – {hora(b.fin)}</div>}
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
        </div>
      </div>
      <p className="mt-3 text-[15px] text-suave">Toca un día para crear una clase, tarea, recordatorio, evento o entreno, y desliza para ver toda la semana. Toca un bloque para editarlo o eliminarlo.</p>

      <Tarjeta className="mt-4">
        <TituloTarjeta icono={CalendarDays} titulo="Próximas fechas importantes" />
        {!proximas.length ? <p className="text-suave">No hay fechas próximas en los próximos 90 días.</p> : (
          <ul className="space-y-2">
            {proximas.map((t) => (
              <li key={t.id} className="flex items-center gap-3">
                <span className="w-16 text-sm text-morado-400">{deIso(t.fecha!).getDate()} {MESES[deIso(t.fecha!).getMonth()].slice(0, 3)}</span>
                <span className="flex-1">{t.titulo}</span>
                {t.hora && <span className="text-sm text-suave">{hora(t.hora)}</span>}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <FormPlan abierta={!!crearEn} cerrar={() => setCrearEn(null)} fecha={crearEn ?? hoy} />
      <FormPlan abierta={!!editar} cerrar={() => setEditar(null)} fecha={editar?.fecha ?? hoy} editar={editar} />
      <Hoja abierta={!!sel} cerrar={() => setSel(null)} titulo={sel?.titulo ?? ''}
        sub={sel ? `${hora(sel.inicio)} – ${hora(sel.fin)}${sel.lugar ? ` · ${sel.lugar}` : ''}${sel.dia_semana !== null ? ' · cada semana' : ''}` : ''}>
        <div className="grid grid-cols-2 gap-3">
          <button onClick={() => { setEditar(sel); setSel(null); }} className="btn-secundario py-3"><Pencil className="h-4 w-4" />Editar</button>
          <button onClick={() => sel && quitar(sel)} className="btn py-3 bg-red-500/15 text-red-400"><Trash2 className="h-4 w-4" />Eliminar</button>
        </div>
      </Hoja>
    </>
  );
}
