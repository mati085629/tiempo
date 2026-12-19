import { useState, type FormEvent } from 'react';
import { Bell, BellRing, Check, Clock, GraduationCap, MapPin, Plus, Trash2 } from 'lucide-react';
import { Hoja, Campo, Vacio } from '../components/ui';
import { borrar, conAviso, crear, actualizar, useTabla } from '../lib/datos';
import { fechaCorta, hora, hoyIso, iso, minutos, sumarDias } from '../lib/fechas';
import { bloquesDelDia } from '../lib/agenda';
import type { Bloque, Recordatorio } from '../lib/tipos';

export default function Recordatorios() {
  const hoy = hoyIso();
  const manana = iso(sumarDias(new Date(), 1));
  const enSemana = iso(sumarDias(new Date(), 7));
  const { filas } = useTabla<Recordatorio>('recordatorios', { filtro: (q) => q.gte('fecha', hoy), orden: ['fecha', true], deps: [hoy] });
  const { filas: bloques } = useTabla<Bloque>('bloques');
  const [form, setForm] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [h, setH] = useState('');
  const clases = bloquesDelDia(bloques, new Date());
  const ahora = new Date().getHours() * 60 + new Date().getMinutes();

  const guardar = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    await crear('recordatorios', { titulo: titulo.trim(), fecha, hora: h || null });
    setTitulo(''); setH(''); setFecha(hoy); setForm(false);
  });
  const alternar = conAviso((r: Recordatorio) => actualizar<Recordatorio>('recordatorios', r.id, { hecho: !r.hecho }));
  const quitar = conAviso((r: Recordatorio) => borrar('recordatorios', r.id));
  const ordenados = [...filas].sort((a, b) => Number(a.hecho) - Number(b.hecho) || a.fecha.localeCompare(b.fecha) || (a.hora ?? '').localeCompare(b.hora ?? ''));
  const grupos = [
    { t: 'Hoy', l: ordenados.filter((r) => r.fecha === hoy) },
    { t: 'Mañana', l: ordenados.filter((r) => r.fecha === manana) },
    { t: 'Esta semana', l: ordenados.filter((r) => r.fecha > manana && r.fecha <= enSemana) },
    { t: 'Más adelante', l: ordenados.filter((r) => r.fecha > enSemana) },
  ].filter((g) => g.l.length);
  const pendientes = filas.filter((r) => !r.hecho).length;

  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-3 animate-entrar">
        <div>
          <div className="etiqueta !text-acento-400">Recordatorios</div>
          <h1 className="mt-1 text-[26px] font-bold leading-tight">Que no se te pase</h1>
          <p className="mt-0.5 text-[14px] text-suave">{pendientes ? `${pendientes} pendiente${pendientes === 1 ? '' : 's'}` : 'Nada pendiente'}</p>
        </div>
        <button onClick={() => setForm(true)} className="btn-primario shrink-0"><Plus className="h-4 w-4" />Nuevo</button>
      </div>

      {/* Clases de hoy */}
      <section className="mb-5 rounded-[22px] border border-acento-400/30 bg-gradient-to-br from-acento-400/15 via-tarjeta to-cielo/10 p-4">
        <div className="mb-1 flex items-center gap-2"><GraduationCap className="h-4 w-4 text-acento-400" /><h2 className="font-titulo text-[15px] font-bold">Tu horario de hoy</h2></div>
        <p className="mb-3 text-[12px] text-suave">Te avisamos {clases[0]?.aviso_min ?? 15} min antes de cada bloque (con la app abierta o instalada).</p>
        {!clases.length ? <p className="text-[14px] text-suave">Hoy no tienes bloques en el horario.</p> : (
          <div className="space-y-2">
            {clases.map((b) => {
              const paso = minutos(b.fin) <= ahora, ya = minutos(b.inicio) <= ahora && !paso;
              return (
                <div key={b.id} className={`flex items-center gap-3 rounded-2xl bg-tarjeta2/60 px-3 py-2.5 ${paso ? 'opacity-50' : ''}`}>
                  <span className="h-9 w-1.5 shrink-0 rounded-full" style={{ background: b.color }} />
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-semibold">{b.titulo}</div>
                    <div className="flex items-center gap-2 text-[12px] text-suave"><span className="flex items-center gap-1"><Clock className="h-3 w-3" />{hora(b.inicio)} – {hora(b.fin)}</span>{b.lugar && <span className="flex items-center gap-1 truncate"><MapPin className="h-3 w-3" />{b.lugar}</span>}</div>
                  </div>
                  {ya && <span className="rounded-full bg-acento-400 px-2 py-0.5 text-[10px] font-bold text-sobre">AHORA</span>}
                  {!paso && !ya && <BellRing className="h-4 w-4 text-tenue" />}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {!grupos.length ? (
        <Vacio icono={Bell} titulo="Sin recordatorios" texto="Crea uno para pagos, citas o cualquier cosa que no quieras olvidar." />
      ) : (
        <div className="space-y-4">
          {grupos.map((g) => (
            <section key={g.t}>
              <div className="mb-2 flex items-center gap-2 px-1">
                <span className={`text-[13px] font-bold uppercase tracking-wider ${g.t === 'Hoy' ? 'text-acento-400' : 'text-suave'}`}>{g.t}</span>
                <span className="rounded-full bg-tarjeta2 px-2 py-0.5 text-[11px] font-bold text-suave">{g.l.length}</span>
                <span className="h-px flex-1 bg-borde/60" />
              </div>
              <div className="card divide-y divide-borde/50 overflow-hidden">
                {g.l.map((r) => (
                  <div key={r.id} className="flex items-center gap-3 px-3 py-3">
                    <button onClick={() => alternar(r)} aria-label={r.hecho ? 'Desmarcar' : 'Marcar hecho'}
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition active:scale-90 ${r.hecho ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-acento-400/60'}`}>{r.hecho && <Check className="h-4 w-4" strokeWidth={3} />}</button>
                    <div className="min-w-0 flex-1">
                      <div className={`truncate text-[15px] font-medium ${r.hecho ? 'text-tenue line-through' : ''}`}>{r.titulo}</div>
                      <div className="text-[12px] text-suave">{g.t === 'Hoy' || g.t === 'Mañana' ? '' : fechaCorta(r.fecha)}{r.hora ? `${g.t === 'Hoy' || g.t === 'Mañana' ? '' : ' · '}${hora(r.hora)}` : g.t === 'Hoy' || g.t === 'Mañana' ? 'Todo el día' : ''}</div>
                    </div>
                    <button onClick={() => quitar(r)} className="p-1 text-tenue" aria-label="Borrar"><Trash2 className="h-4 w-4" /></button>
                  </div>
                ))}
              </div>
            </section>
          ))}
        </div>
      )}

      <Hoja abierta={form} cerrar={() => setForm(false)} titulo="Nuevo recordatorio">
        <form onSubmit={guardar} className="space-y-4">
          <Campo etiqueta="Qué te recuerdo"><input className="input" required autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej: Pagar la tarjeta" /></Campo>
          <div className="flex gap-1.5">
            {[[hoy, 'Hoy'], [manana, 'Mañana'], [iso(sumarDias(new Date(), 7)), 'En una semana']].map(([v, t]) => (
              <button key={t} type="button" onClick={() => setFecha(v)} className={fecha === v ? 'chip-activo' : 'chip'}>{t}</button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Fecha"><input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
            <Campo etiqueta="Hora (opcional)"><input type="time" className="input" value={h} onChange={(e) => setH(e.target.value)} /></Campo>
          </div>
          <button className="btn-primario w-full py-3">Guardar</button>
        </form>
      </Hoja>
    </>
  );
}
