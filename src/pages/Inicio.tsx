import { useEffect, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlarmClock, ArrowRight, ArrowUpRight, Bell, CalendarCheck, CalendarDays, Check, ChevronRight, Clock3, Flame, ListChecks,
  MapPin, Plus, ReceiptText, Send, Sparkles, TrendingDown, TrendingUp, Trophy, Wallet,
} from 'lucide-react';
import { FilaTarea } from '../components/FilaTarea';
import { AtajosFinanzas } from '../components/NavFinanzas';
import { FormHabito, FormMovimiento, FormPlan, FormTarea, IconoHabito } from '../components/formularios';
import { borrar, conAviso, crear, useTabla } from '../lib/datos';
import { DIAS_LETRA, fechaCorta, fechaLarga, hoyIso, inicioMes, iso, lunes, saludo, sumarDias } from '../lib/fechas';
import { pesos } from '../lib/formato';
import { racha, tocaHoy } from '../lib/habitos';
import { urgencia } from '../lib/tareas';
import { alertasPresupuesto, totales } from '../lib/finanzas';
import { AlertasPresupuesto } from '../components/AlertasPresupuesto';
import { proyeccionMes } from '../lib/presupuesto';
import { ahoraYSiguiente, enTiempo, lineaDelDia, proximosFijos } from '../lib/inicio';
import { useSesion } from '../lib/sesion';
import { AvisoBanco } from '../components/AvisoBanco';
import { BannerNotificaciones } from '../components/Notificaciones';
import type {
  Bloque, Categoria, Cuenta, GastoFijo, Habito, Movimiento, PagoFijo, Presupuesto, Recordatorio, RegistroHabito, Tarea, TipoMov,
} from '../lib/tipos';

/** Reloj que se actualiza cada minuto, para "ahora" y "lo siguiente". */
function useMinuto() {
  const [ahora, setAhora] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setAhora(new Date()), 30_000); return () => clearInterval(t); }, []);
  return ahora;
}

function Seccion({ titulo, icono: I, a, texto = 'Ver todo', children, extra }: {
  titulo: string; icono: typeof Clock3; a?: string; texto?: string; children: React.ReactNode; extra?: React.ReactNode;
}) {
  return (
    <section className="card p-5 animate-entrar">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-acento-400/20 to-cielo/10 text-acento-400 ring-1 ring-acento-400/20"><I className="h-[18px] w-[18px]" /></span>
        <h2 className="flex-1 text-[17px] font-semibold">{titulo}</h2>
        {extra}
        {a && <Link to={a} aria-label={texto || titulo} className="flex items-center gap-0.5 text-sm font-semibold text-acento-400">{texto}<ChevronRight className="h-4 w-4" /></Link>}
      </div>
      {children}
    </section>
  );
}

export default function Inicio() {
  const { sesion, nombre } = useSesion();
  const nav = useNavigate();
  const ahora = useMinuto();
  const hoy = hoyIso();
  const primerNombre = ((sesion?.user.user_metadata?.nombre as string | undefined) ?? nombre).split(' ')[0];
  const mesIso = iso(inicioMes(ahora));

  const { filas: bloques } = useTabla<Bloque>('bloques');
  const { filas: tareas } = useTabla<Tarea>('tareas', { orden: ['fecha', true] });
  const { filas: habitos } = useTabla<Habito>('habitos', { orden: ['orden', true] });
  const desde = iso(sumarDias(ahora, -60));
  const { filas: regs } = useTabla<RegistroHabito>('habitos_registros', { filtro: (q) => q.gte('fecha', desde), deps: [desde] });
  const { filas: recordatorios } = useTabla<Recordatorio>('recordatorios', { filtro: (q) => q.eq('fecha', hoy), orden: ['hora', true], deps: [hoy] });
  const { filas: movs } = useTabla<Movimiento>('movimientos');
  const { filas: cuentas } = useTabla<Cuenta>('cuentas');
  const { filas: presupuestos } = useTabla<Presupuesto>('presupuestos', { filtro: (q) => q.eq('mes', mesIso), deps: [mesIso] });
  const { filas: fijos } = useTabla<GastoFijo>('gastos_fijos');
  const { filas: categorias } = useTabla<Categoria>('categorias');
  const { filas: pagos } = useTabla<PagoFijo>('gastos_fijos_pagos', { filtro: (q) => q.gte('mes', mesIso), deps: [mesIso] });

  const [form, setForm] = useState<null | 'tarea' | 'habito' | 'evento' | TipoMov>(null);
  const [pregunta, setPregunta] = useState('');
  const [plan, setPlan] = useState('');
  const [planHora, setPlanHora] = useState('');

  // ── Día ──
  const linea = lineaDelDia(bloques, recordatorios, tareas, ahora);
  const ahoraMin = ahora.getHours() * 60 + ahora.getMinutes();
  const { actual, quedanActual, siguiente, faltan } = ahoraYSiguiente(linea, ahoraMin);
  const hhmm = `${String(ahora.getHours()).padStart(2, '0')}:${String(ahora.getMinutes()).padStart(2, '0')}`;
  const primeroDespues = actual ? -1 : linea.findIndex((x) => x.inicio > hhmm);
  const sinHora = recordatorios.filter((r) => !r.hora);

  // ── Tareas ──
  const pendientes = tareas.filter((t) => t.estado !== 'hecha');
  const vencidas = pendientes.filter((t) => t.fecha && t.fecha < hoy);
  const deHoy = tareas.filter((t) => t.fecha === hoy);
  const deHoyHechas = deHoy.filter((t) => t.estado === 'hecha').length;
  const prioridades = [...pendientes].sort((a, b) => urgencia(b) - urgencia(a)).slice(0, 4);

  // ── Hábitos ──
  const habHoy = habitos.filter((h) => tocaHoy(h, ahora));
  const registroHoy = (h: Habito) => regs.find((r) => r.habito_id === h.id && r.fecha === hoy);
  const habHechos = habHoy.filter(registroHoy).length;
  const mejorRacha = Math.max(0, ...habitos.map((h) => racha(h, regs)));
  const lun = lunes(ahora);
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(lun, i));
  const pctDia = (d: Date) => {
    const tocan = habitos.filter((h) => tocaHoy(h, d));
    return tocan.length ? tocan.filter((h) => regs.some((r) => r.habito_id === h.id && r.fecha === iso(d))).length / tocan.length : 0;
  };
  const marcarHabito = conAviso(async (h: Habito) => {
    const r = registroHoy(h);
    if (r) await borrar('habitos_registros', r.id); else await crear('habitos_registros', { habito_id: h.id, fecha: hoy });
  });

  // ── Dinero ──
  const tMes = totales(movs.filter((m) => m.fecha.startsWith(mesIso.slice(0, 7))));
  const gastoHoy = movs.filter((m) => m.tipo === 'gasto' && m.fecha === hoy).reduce((s, m) => s + Number(m.monto), 0);
  const saldo = cuentas.reduce((s, c) => s + movs.filter((m) => m.cuenta_id === c.id).reduce((x, m) => x + (m.tipo === 'ingreso' ? 1 : -1) * Number(m.monto), Number(c.saldo_inicial)), 0);
  const totalPresupuesto = presupuestos.reduce((s, p) => s + Number(p.monto), 0);
  const pro = proyeccionMes(tMes.gastos, totalPresupuesto, ahora);
  const gastoDia = semana.map((d) => movs.filter((m) => m.tipo === 'gasto' && m.fecha === iso(d)).reduce((s, m) => s + Number(m.monto), 0));
  const maxDia = Math.max(1, ...gastoDia);
  const alertas = alertasPresupuesto(presupuestos, movs.filter((m) => m.fecha.startsWith(mesIso.slice(0, 7))), categorias);
  const porPagar = proximosFijos(fijos, pagos, ahora, 10).slice(0, 3);

  // ── Puntaje del día ──
  const partes = [deHoy.length ? deHoyHechas / deHoy.length : null, habHoy.length ? habHechos / habHoy.length : null].filter((x): x is number => x !== null);
  const puntaje = partes.length ? Math.round((partes.reduce((s, x) => s + x, 0) / partes.length) * 100) : 0;

  const consejo = vencidas.length ? `Tienes ${vencidas.length} tarea${vencidas.length > 1 ? 's' : ''} vencida${vencidas.length > 1 ? 's' : ''}. Empieza por ahí.`
    : deHoy.length - deHoyHechas > 0 ? `Te quedan ${deHoy.length - deHoyHechas} tarea${deHoy.length - deHoyHechas > 1 ? 's' : ''} para hoy.`
      : totalPresupuesto && pro.margen < 0 ? `A este ritmo cerrarías el mes ${pesos(-pro.margen)} por encima del presupuesto.`
        : habHoy.length > habHechos ? `Te faltan ${habHoy.length - habHechos} hábito${habHoy.length - habHechos > 1 ? 's' : ''} para cerrar el día.`
          : 'Todo en orden por hoy. Buen momento para adelantar algo.';

  const preguntar = (msg: string) => { if (msg.trim()) nav('/ia', { state: { mensaje: msg.trim() } }); };
  const agregarPlan = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    if (!plan.trim()) return;
    await crear('recordatorios', { titulo: plan.trim(), fecha: hoy, hora: planHora || null });
    setPlan(''); setPlanHora('');
  });

  const accesos = [
    { t: 'Tarea', i: ListChecks, c: 'text-sky-400 bg-sky-400/10', f: () => setForm('tarea') },
    { t: 'Gasto', i: TrendingDown, c: 'text-rose-400 bg-rose-400/10', f: () => setForm('gasto') },
    { t: 'Ingreso', i: TrendingUp, c: 'text-emerald-400 bg-emerald-400/10', f: () => setForm('ingreso') },
    { t: 'Hábito', i: Flame, c: 'text-orange-400 bg-orange-400/10', f: () => setForm('habito') },
    { t: 'Evento', i: CalendarDays, c: 'text-violet-400 bg-violet-400/10', f: () => setForm('evento') },
  ];

  return (
    <div className="space-y-4">
      {/* Saludo */}
      <div className="flex items-end justify-between gap-3 animate-entrar">
        <div className="min-w-0">
          <div className="etiqueta !text-acento-400">{fechaLarga(ahora)}</div>
          <h1 className="mt-1.5 text-[26px] font-bold leading-tight">{saludo(ahora)}, <span className="texto-degradado">{primerNombre}</span></h1>
        </div>
        <Link to="/revision" className="btn-secundario shrink-0 !px-3"><CalendarCheck className="h-4 w-4" />Semana</Link>
      </div>

      <BannerNotificaciones />
      <AvisoBanco />

      {/* Hoy: puntaje + ahora / siguiente */}
      <section className="relative overflow-hidden rounded-[26px] border border-acento-400/30 bg-gradient-to-br from-acento-400/15 via-tarjeta to-cielo/10 p-5 animate-entrar">
        <div className="flex items-center gap-5">
          <div className="relative grid h-[104px] w-[104px] shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
              <defs><linearGradient id="anillo" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(var(--acento-300))" /><stop offset="1" stopColor="rgb(var(--cielo))" /></linearGradient></defs>
              <circle cx="50" cy="50" r="43" fill="none" stroke="rgb(var(--tarjeta2))" strokeWidth="9" />
              <circle cx="50" cy="50" r="43" fill="none" stroke="url(#anillo)" strokeWidth="9" strokeLinecap="round" strokeDasharray={`${(puntaje / 100) * 270.2} 270.2`} className="transition-all duration-700" />
            </svg>
            <div className="text-center"><div className="font-titulo text-[32px] font-bold leading-none">{puntaje}</div><div className="mt-1 text-[10px] font-bold tracking-widest text-suave">TU DÍA</div></div>
          </div>
          <div className="min-w-0 flex-1 space-y-3">
            <div>
              <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-acento-400">
                <span className="relative flex h-2 w-2"><span className={`absolute inline-flex h-full w-full rounded-full bg-acento-400 ${actual ? 'animate-ping opacity-60' : 'opacity-0'}`} /><span className="relative inline-flex h-2 w-2 rounded-full bg-acento-400" /></span>
                Ahora
              </div>
              <div className="mt-0.5 truncate text-[17px] font-semibold">{actual ? actual.titulo : 'Tiempo libre'}</div>
              {actual && <div className="text-sm text-suave">Quedan {enTiempo(quedanActual)}</div>}
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-tenue">Lo siguiente</div>
              <div className="mt-0.5 truncate text-[15px] font-medium">{siguiente ? `${siguiente.inicio} · ${siguiente.titulo}` : 'Nada más con hora hoy'}</div>
              {siguiente && <div className="text-sm text-suave">En {enTiempo(faltan)}</div>}
            </div>
          </div>
        </div>
        <div className="mt-5 grid grid-cols-3 gap-2">
          {[
            { t: 'Tareas hoy', v: `${deHoyHechas}/${deHoy.length}`, i: ListChecks },
            { t: 'Hábitos', v: `${habHechos}/${habHoy.length}`, i: Flame },
            { t: 'Gasto hoy', v: pesos(gastoHoy), i: Wallet },
          ].map(({ t, v, i: I }) => (
            <div key={t} className="rounded-2xl border border-borde/60 bg-fondo/40 px-3 py-2.5">
              <div className="flex items-center gap-1 text-[11px] font-semibold text-suave"><I className="h-3.5 w-3.5" />{t}</div>
              <div className="mt-0.5 truncate font-titulo text-[17px] font-bold num">{v}</div>
            </div>
          ))}
        </div>
      </section>

      {/* Accesos rápidos */}
      <div className="grid grid-cols-5 gap-2 animate-entrar">
        {accesos.map(({ t, i: I, c, f }) => (
          <button key={t} onClick={f} className="group flex flex-col items-center gap-1.5 rounded-2xl py-2 text-xs font-semibold text-suave transition hover:text-texto">
            <span className={`grid h-12 w-12 place-items-center rounded-2xl transition group-hover:scale-105 group-active:scale-95 ${c}`}><I className="h-[22px] w-[22px]" /></span>
            {t}
          </button>
        ))}
      </div>

      {/* Asistente */}
      <section className="card p-4 animate-entrar">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-acento-300 to-cielo text-sobre"><Sparkles className="h-[18px] w-[18px]" /></span>
          <p className="flex-1 pt-1.5 text-[15px] leading-snug">{consejo}</p>
        </div>
        <form onSubmit={(e) => { e.preventDefault(); preguntar(pregunta); }} className="mt-3 flex items-center gap-2 rounded-2xl border border-borde bg-tarjeta2/50 p-1.5 pl-4 focus-within:border-acento-400">
          <input value={pregunta} onChange={(e) => setPregunta(e.target.value)} placeholder="Pregúntale a tu asistente…" className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-tenue" />
          <button className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-acento-400 to-cielo text-sobre" aria-label="Preguntar"><Send className="h-4 w-4" /></button>
        </form>
        <div className="-mx-4 mt-3 flex gap-2 overflow-x-auto px-4">
          {['Organiza mi día', '¿Cómo voy con la plata?', '¿Qué tengo esta semana?'].map((s) => (
            <button key={s} onClick={() => preguntar(s)} className="chip shrink-0 !text-[13px]">{s}</button>
          ))}
        </div>
      </section>

      {/* Línea del día */}
      <Seccion titulo="Tu día" icono={Clock3} a="/agenda" texto="Calendario">
        {!linea.length && !sinHora.length ? (
          <p className="pb-2 text-suave">No tienes nada con hora hoy. Agrega un plan abajo o crea un evento.</p>
        ) : (
          <ol className="relative ml-[3.25rem] border-l border-borde/80">
            {linea.map((it, idx) => {
              const pasado = (it.fin ?? it.inicio) <= hhmm && it !== actual;
              const marcaAhora = idx === primeroDespues;
              return (
                <li key={`${it.clase}-${it.id}`} className={`relative pb-4 pl-5 last:pb-1 ${marcaAhora ? 'pt-7' : ''}`}>
                  {marcaAhora && (
                    <div className="absolute -left-[3.25rem] top-1 flex w-[calc(100%+3.25rem)] items-center gap-2">
                      <span className="w-11 text-right text-[11px] font-bold text-acento-400">AHORA</span>
                      <span className="h-2 w-2 -translate-x-[3px] rounded-full bg-acento-400 ring-4 ring-acento-400/20" />
                      <span className="h-px flex-1 bg-gradient-to-r from-acento-400 to-transparent" />
                    </div>
                  )}
                  <span className={`absolute -left-[3.25rem] ${marcaAhora ? 'top-[1.9rem]' : 'top-0.5'} w-11 text-right text-[13px] num ${pasado ? 'text-tenue' : 'text-suave'}`}>{it.inicio}</span>
                  <span className={`absolute -left-[5px] ${marcaAhora ? 'top-[2.15rem]' : 'top-1.5'} h-[9px] w-[9px] rounded-full ring-4 ring-tarjeta ${it === actual ? 'animate-pulse' : ''}`} style={{ background: it.color }} />
                  <div className={`rounded-2xl px-3.5 py-2.5 ${it === actual ? 'bg-acento-400/10 ring-1 ring-acento-400/40' : 'bg-tarjeta2/50'} ${pasado ? 'opacity-55' : ''}`}>
                    <div className={`flex items-center gap-2 font-medium ${it.hecho ? 'line-through' : ''}`}>
                      {it.clase === 'recordatorio' ? <Bell className="h-3.5 w-3.5 shrink-0 text-pink-400" /> : it.clase === 'tarea' ? <ListChecks className="h-3.5 w-3.5 shrink-0 text-sky-400" /> : null}
                      <span className="truncate">{it.titulo}</span>
                    </div>
                    {(it.fin || it.lugar) && (
                      <div className="mt-0.5 flex items-center gap-3 text-[13px] text-suave">
                        {it.fin && <span>{it.inicio} – {it.fin}</span>}
                        {it.lugar && <span className="flex items-center gap-1 truncate"><MapPin className="h-3 w-3" />{it.lugar}</span>}
                      </div>
                    )}
                  </div>
                </li>
              );
            })}
            {sinHora.map((r) => (
              <li key={r.id} className="relative pb-3 pl-5 last:pb-1">
                <span className="absolute -left-[3.25rem] top-0.5 w-11 text-right text-[13px] text-tenue">—</span>
                <span className="absolute -left-[5px] top-1.5 h-[9px] w-[9px] rounded-full bg-pink-400 ring-4 ring-tarjeta" />
                <div className={`rounded-2xl bg-tarjeta2/50 px-3.5 py-2.5 font-medium ${r.hecho ? 'text-tenue line-through' : ''}`}>{r.titulo}</div>
              </li>
            ))}
          </ol>
        )}
        <form onSubmit={agregarPlan} className="mt-3 flex items-center gap-2 rounded-2xl border border-dashed border-borde p-1.5 pl-3.5 focus-within:border-acento-400">
          <AlarmClock className="h-4 w-4 shrink-0 text-tenue" />
          <input className="min-w-0 flex-1 bg-transparent text-[15px] outline-none placeholder:text-tenue" placeholder="Nuevo plan" value={plan} onChange={(e) => setPlan(e.target.value)} />
          <input type="time" aria-label="Hora" className="w-[5.5rem] rounded-xl bg-tarjeta2/60 px-2 py-1.5 text-sm outline-none" value={planHora} onChange={(e) => setPlanHora(e.target.value)} />
          <button className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-acento-400/15 text-acento-400" aria-label="Agregar"><Plus className="h-5 w-5" /></button>
        </form>
      </Seccion>

      {/* Hábitos */}
      <Seccion titulo="Hábitos de hoy" icono={Flame} a="/habitos" texto=""
        extra={<span className="flex items-center gap-1 rounded-full bg-amber-400/10 px-2.5 py-1 text-xs font-bold text-amber-400"><Trophy className="h-3.5 w-3.5" />{mejorRacha} días</span>}>
        {!habHoy.length ? <p className="text-suave">Hoy no te toca ningún hábito.</p> : (
          <div className="-mx-5 flex gap-3 overflow-x-auto px-5 pb-1">
            {habHoy.map((h) => {
              const hecho = !!registroHoy(h);
              return (
                <button key={h.id} onClick={() => marcarHabito(h)} className="flex w-[4.5rem] shrink-0 flex-col items-center gap-1.5" aria-label={`${hecho ? 'Desmarcar' : 'Marcar'} ${h.nombre}`}>
                  <span className="relative grid h-16 w-16 place-items-center rounded-full transition active:scale-95"
                    style={{ background: hecho ? h.color : `${h.color}22`, boxShadow: `inset 0 0 0 2px ${h.color}`, color: hecho ? '#fff' : h.color }}>
                    <IconoHabito nombre={h.icono} className="h-7 w-7" />
                    {hecho && <span className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full bg-emerald-500 text-white ring-4 ring-tarjeta"><Check className="h-3.5 w-3.5" strokeWidth={3} /></span>}
                  </span>
                  <span className={`w-full truncate text-center text-xs font-medium ${hecho ? 'text-suave line-through' : ''}`}>{h.nombre}</span>
                </button>
              );
            })}
          </div>
        )}
        <div className="mt-4 grid grid-cols-7 gap-1.5">
          {semana.map((d) => {
            const p = pctDia(d);
            const esHoy = iso(d) === hoy;
            return (
              <div key={iso(d)} className="text-center">
                <div className="relative h-10 overflow-hidden rounded-xl bg-tarjeta2/70">
                  <div className="absolute inset-x-0 bottom-0 rounded-xl bg-gradient-to-t from-acento-500 to-cielo transition-all" style={{ height: `${p * 100}%` }} />
                </div>
                <div className={`mt-1 text-[11px] ${esHoy ? 'font-bold text-acento-400' : 'text-tenue'}`}>{DIAS_LETRA[d.getDay()]}</div>
              </div>
            );
          })}
        </div>
      </Seccion>

      {/* Dinero */}
      <Seccion titulo="Tu dinero" icono={Wallet} a="/finanzas" texto="Finanzas">
        <div className="-mx-1 mb-4"><AtajosFinanzas sin="/finanzas" /></div>
        <div className="flex items-end justify-between gap-3">
          <div>
            <div className="text-[13px] text-suave">Saldo en cuentas</div>
            <div className={`font-titulo text-[30px] font-bold leading-tight num ${saldo < 0 ? 'text-rose-400' : ''}`}>{pesos(saldo)}</div>
          </div>
          <div className="text-right text-[13px]">
            <div className="flex items-center justify-end gap-1 text-emerald-400"><TrendingUp className="h-3.5 w-3.5" /><span className="num">{pesos(tMes.ingresos)}</span></div>
            <div className="flex items-center justify-end gap-1 text-rose-400"><TrendingDown className="h-3.5 w-3.5" /><span className="num">{pesos(tMes.gastos)}</span></div>
          </div>
        </div>

        {alertas.length > 0 && <div className="mt-4"><AlertasPresupuesto alertas={alertas.slice(0, 3)} /></div>}
        {totalPresupuesto > 0 ? (
          <Link to="/finanzas/presupuesto" className="mt-4 block rounded-2xl bg-tarjeta2/50 p-3.5">
            <div className="flex justify-between text-[13px]"><span className="text-suave">Presupuesto del mes</span><span className="font-semibold num">{pro.usadoPct}% usado</span></div>
            <div className="mt-2 h-2 overflow-hidden rounded-full bg-tarjeta2">
              <div className={`h-full rounded-full ${pro.usadoPct > 100 ? 'bg-rose-500' : pro.usadoPct > 80 ? 'bg-amber-400' : 'bg-gradient-to-r from-acento-400 to-cielo'}`} style={{ width: `${Math.min(100, pro.usadoPct)}%` }} />
            </div>
            <div className="mt-2 text-[13px] text-suave">
              {pro.teQueda >= 0 ? <>Te quedan <b className="text-texto num">{pesos(pro.teQueda)}</b>{pro.diasRestantes > 0 && <> · <b className="text-texto num">{pesos(pro.porDia)}</b> por día</>}</> : <>Te pasaste <b className="text-rose-400 num">{pesos(-pro.teQueda)}</b></>}
            </div>
          </Link>
        ) : (
          <Link to="/finanzas/presupuesto" className="mt-4 flex items-center justify-between rounded-2xl border border-dashed border-borde p-3.5 text-sm text-suave">Define tu presupuesto del mes<ArrowRight className="h-4 w-4" /></Link>
        )}

        <div className="mt-4">
          <div className="mb-2 flex justify-between text-[13px] text-suave"><span>Gasto de esta semana</span><span className="font-semibold text-texto num">{pesos(gastoDia.reduce((a, b) => a + b, 0))}</span></div>
          <div className="flex h-20 items-end gap-1.5">
            {gastoDia.map((g, i) => {
              const d = semana[i];
              const futuro = iso(d) > hoy;
              return (
                <div key={i} className="flex flex-1 flex-col items-center gap-1" title={pesos(g)}>
                  <div className={`w-full rounded-lg ${iso(d) === hoy ? 'bg-gradient-to-t from-rose-500 to-orange-400' : 'bg-rose-400/50'}`} style={{ height: futuro ? 4 : `${Math.max(4, (g / maxDia) * 60)}px`, opacity: futuro ? 0.3 : 1 }} />
                  <span className={`text-[11px] ${iso(d) === hoy ? 'font-bold text-texto' : 'text-tenue'}`}>{DIAS_LETRA[d.getDay()]}</span>
                </div>
              );
            })}
          </div>
        </div>

        {porPagar.length > 0 && (
          <div className="mt-4 space-y-2">
            <div className="text-[13px] text-suave">Próximos pagos fijos</div>
            {porPagar.map(({ fijo, fecha, enDias }) => (
              <Link key={`${fijo.id}-${fecha}`} to="/finanzas/fijos" className="flex items-center gap-3 rounded-2xl bg-tarjeta2/50 px-3.5 py-2.5">
                <ReceiptText className="h-4 w-4 shrink-0 text-amber-400" />
                <span className="min-w-0 flex-1 truncate font-medium">{fijo.nombre}</span>
                <span className="text-[13px] text-suave">{enDias === 0 ? 'hoy' : enDias === 1 ? 'mañana' : `en ${enDias} días`}</span>
                <span className="font-semibold num">{pesos(Number(fijo.monto))}</span>
              </Link>
            ))}
          </div>
        )}
      </Seccion>

      {/* Prioridades */}
      <Seccion titulo="Prioridades" icono={ListChecks} a="/tareas"
        extra={vencidas.length > 0 ? <span className="rounded-full bg-rose-500/15 px-2.5 py-1 text-xs font-bold text-rose-400">{vencidas.length} vencida{vencidas.length > 1 ? 's' : ''}</span> : undefined}>
        {!prioridades.length ? <p className="text-suave">No tienes tareas pendientes. Aprovecha para adelantar o descansar.</p> : (
          <div className="space-y-2">{prioridades.map((t) => <FilaTarea key={t.id} t={t} />)}</div>
        )}
        {pendientes.length > prioridades.length && (
          <Link to="/tareas" className="mt-3 flex items-center justify-center gap-1 text-sm font-semibold text-acento-400">
            {pendientes.length - prioridades.length} más pendientes<ArrowUpRight className="h-4 w-4" />
          </Link>
        )}
        {deHoy.length > 0 && <p className="mt-3 text-center text-[13px] text-tenue">Hoy {fechaCorta(hoy)}: {deHoyHechas} de {deHoy.length} hechas</p>}
      </Seccion>

      <FormTarea abierta={form === 'tarea'} cerrar={() => setForm(null)} fechaInicial={hoy} />
      <FormMovimiento abierta={form === 'gasto' || form === 'ingreso'} cerrar={() => setForm(null)} tipoInicial={form === 'ingreso' ? 'ingreso' : 'gasto'} />
      <FormHabito abierta={form === 'habito'} cerrar={() => setForm(null)} />
      <FormPlan abierta={form === 'evento'} cerrar={() => setForm(null)} fecha={hoy} />
    </div>
  );
}
