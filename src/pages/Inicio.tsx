import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, ArrowUpRight, BarChart3, CalendarDays, ChevronDown, ChevronRight, Flame, ListChecks, NotebookPen, Plus,
  ShoppingCart, Sparkles, TrendingDown, TrendingUp, Trophy, Wallet,
} from 'lucide-react';
import { Barra, Tarjeta, TituloTarjeta } from '../components/ui';
import { FilaTarea } from '../components/FilaTarea';
import { TarjetaHabito } from '../components/TarjetaHabito';
import { FormHabito, FormMovimiento, FormPlan, FormTarea } from '../components/formularios';
import { conAviso, crear, useTabla } from '../lib/datos';
import { DIAS_CORTOS, fechaLarga, hora, hoyIso, inicioMes, iso, lunes, saludo, sumarDias } from '../lib/fechas';
import { pesos } from '../lib/formato';
import { bloquesDelDia } from '../lib/agenda';
import { racha, tocaHoy } from '../lib/habitos';
import { urgencia } from '../lib/tareas';
import { totales } from '../lib/finanzas';
import { useSesion } from '../lib/sesion';
import type { Bloque, Cuenta, Habito, ItemMercado, Movimiento, Recordatorio, RegistroHabito, Tarea } from '../lib/tipos';

export default function Inicio() {
  const { sesion, nombre } = useSesion();
  const nav = useNavigate();
  const ahora = new Date();
  const hoy = hoyIso();
  const primerNombre = ((sesion?.user.user_metadata?.nombre as string | undefined) ?? nombre).split(' ')[0];

  const { filas: bloques } = useTabla<Bloque>('bloques');
  const { filas: tareas } = useTabla<Tarea>('tareas', { orden: ['fecha', true] });
  const { filas: habitos } = useTabla<Habito>('habitos', { orden: ['orden', true] });
  const desde = iso(sumarDias(ahora, -60));
  const { filas: regs } = useTabla<RegistroHabito>('habitos_registros', { filtro: (q) => q.gte('fecha', desde), deps: [desde] });
  const { filas: mercado } = useTabla<ItemMercado>('mercado');
  const { filas: recordatorios } = useTabla<Recordatorio>('recordatorios', { filtro: (q) => q.eq('fecha', hoy), orden: ['hora', true], deps: [hoy] });
  const { filas: movs } = useTabla<Movimiento>('movimientos');
  const { filas: cuentas } = useTabla<Cuenta>('cuentas');
  const [verPorque, setVerPorque] = useState(false);
  const [form, setForm] = useState<null | 'tarea' | 'gasto' | 'habito' | 'evento'>(null);
  const [plan, setPlan] = useState('');
  const [planHora, setPlanHora] = useState('08:00');

  const agenda = bloquesDelDia(bloques, ahora);
  const pendientes = tareas.filter((t) => t.estado !== 'hecha');
  const vencidas = pendientes.filter((t) => t.fecha && t.fecha < hoy);
  const deHoy = tareas.filter((t) => t.fecha === hoy);
  const prioridades = [...pendientes].sort((a, b) => urgencia(b) - urgencia(a)).filter((t) => urgencia(t) >= 50).slice(0, 3);
  const habHoy = habitos.filter((h) => tocaHoy(h, ahora));
  const hechoHoy = (h: Habito) => regs.find((r) => r.habito_id === h.id && r.fecha === hoy);
  const habHechos = habHoy.filter(hechoHoy).length;
  const merComprado = mercado.filter((m) => m.comprado).length;

  // Puntaje del día: promedio de lo que aplica (tareas de hoy, hábitos de hoy, mercado).
  const partes = [
    deHoy.length ? deHoy.filter((t) => t.estado === 'hecha').length / deHoy.length : null,
    habHoy.length ? habHechos / habHoy.length : null,
    mercado.length ? merComprado / mercado.length : null,
  ].filter((x): x is number => x !== null);
  const puntaje = partes.length ? Math.round((partes.reduce((s, x) => s + x, 0) / partes.length) * 100) : 0;

  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(ahora, i - 6));
  const pctDia = (d: Date) => {
    const tocan = habitos.filter((h) => tocaHoy(h, d));
    return tocan.length ? tocan.filter((h) => regs.some((r) => r.habito_id === h.id && r.fecha === iso(d))).length / tocan.length : 0;
  };
  const mejorRacha = Math.max(0, ...habitos.map((h) => racha(h, regs)));

  const mesIso = iso(inicioMes(ahora)).slice(0, 7);
  const tMes = totales(movs.filter((m) => m.fecha.startsWith(mesIso)));
  const saldo = cuentas.reduce((s, c) => s + movs.filter((m) => m.cuenta_id === c.id).reduce((x, m) => x + (m.tipo === 'ingreso' ? 1 : -1) * Number(m.monto), Number(c.saldo_inicial)), 0);
  const lun = lunes(ahora);
  const diasSemana = Array.from({ length: Math.min(7, Math.round((ahora.getTime() - lun.getTime()) / 86400000) + 1) }, (_, i) => sumarDias(lun, i));
  const gastoDia = diasSemana.map((d) => movs.filter((m) => m.tipo === 'gasto' && m.fecha === iso(d)).reduce((s, m) => s + Number(m.monto), 0));
  const gastoSemana = gastoDia.reduce((s, x) => s + x, 0);
  const maxDia = Math.max(1, ...gastoDia);

  const titular = vencidas.length ? `Tienes ${vencidas.length} tarea${vencidas.length > 1 ? 's' : ''} vencida${vencidas.length > 1 ? 's' : ''}.`
    : deHoy.some((t) => t.estado !== 'hecha') ? 'Hoy tienes entregas pendientes.'
      : 'Tu día está bajo control.';
  const detalle = vencidas.length ? 'Empieza por ellas antes de cualquier otra cosa.'
    : deHoy.some((t) => t.estado !== 'hecha') ? `${deHoy.filter((t) => t.estado !== 'hecha').length} para hoy. ${agenda.length ? `Además tienes ${agenda.length} bloques en el horario.` : ''}`
      : 'No hay vencimientos ni entregas pendientes para hoy.';

  const agregarPlan = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    if (!plan.trim()) return;
    await crear('recordatorios', { titulo: plan.trim(), fecha: hoy, hora: planHora || null });
    setPlan('');
  });

  return (
    <div className="space-y-4">
      <div className="animate-entrar">
        <div className="etiqueta !text-morado-400">{fechaLarga(ahora).toUpperCase()}</div>
        <h1 className="mt-2 text-[30px] font-bold leading-tight">{saludo(ahora)}, {primerNombre}</h1>
        <p className="mt-1 text-[17px] text-suave">Estas son las cosas que merecen tu atención hoy.</p>
        <Link to="/revision" className="btn-secundario mt-4"><span>Resumen semanal</span><ArrowUpRight className="h-4 w-4" /></Link>
      </div>

      <section className="rounded-3xl border border-morado-500/40 bg-gradient-to-b from-morado-500/15 to-tarjeta p-5">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-full bg-morado-500 text-white"><Sparkles className="h-5 w-5" /></span>
          <span className="etiqueta flex-1 !text-morado-300">Tiempo Intelligence</span>
          <span className="rounded-full border border-morado-500/50 px-2.5 py-1 text-xs text-morado-300">Resumen local</span>
        </div>
        <h2 className="mt-4 text-xl font-bold">{titular}</h2>
        <p className="mt-1 text-[17px] text-suave">{detalle}</p>
        <div className="mt-4 flex items-center justify-between rounded-xl border border-borde bg-fondo/40 px-4 py-3">
          <span className="flex items-center gap-2 text-suave"><Flame className="h-4 w-4 text-orange-400" />{habHechos} de {habHoy.length} hábitos hoy</span>
          <Link to="/habitos" className="flex items-center gap-1 font-medium text-morado-400">Marcar <ArrowRight className="h-4 w-4" /></Link>
        </div>
        <div className="mt-4 flex gap-3">
          <button onClick={() => nav('/ia')} className="btn-primario flex-1 py-3">Organizar mi día <ArrowRight className="h-4 w-4" /></button>
          <button onClick={() => setVerPorque(!verPorque)} className="btn-secundario py-3">Ver por qué <ChevronDown className={`h-4 w-4 transition ${verPorque ? 'rotate-180' : ''}`} /></button>
        </div>
        {verPorque && (
          <ul className="mt-4 space-y-1.5 text-sm text-suave">
            <li>• {vencidas.length} tareas vencidas y {deHoy.length} con fecha de hoy.</li>
            <li>• {agenda.length} bloques en tu horario de hoy.</li>
            <li>• {habHoy.length} hábitos programados para hoy, {habHechos} cumplidos.</li>
            <li>• Gastos del mes: {pesos(tMes.gastos)}.</li>
          </ul>
        )}
      </section>

      <Tarjeta>
        <div className="flex items-center gap-5">
          <div className="relative grid h-32 w-32 shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
              <circle cx="50" cy="50" r="44" fill="none" stroke="rgb(var(--tarjeta2))" strokeWidth="8" />
              <circle cx="50" cy="50" r="44" fill="none" stroke="#8b5cf6" strokeWidth="8" strokeLinecap="round" strokeDasharray={`${(puntaje / 100) * 276.5} 276.5`} />
            </svg>
            <div className="text-center"><div className="font-titulo text-4xl font-bold">{puntaje}</div><div className="text-xs text-suave">DE 100</div></div>
          </div>
          <div className="flex-1 space-y-3">
            {[{ t: 'Tareas', a: deHoy.filter((t) => t.estado === 'hecha').length, b: deHoy.length }, { t: 'Hábitos', a: habHechos, b: habHoy.length }, { t: 'Mercado', a: merComprado, b: mercado.length }].map((x) => (
              <div key={x.t}>
                <div className="mb-1 flex justify-between text-[15px]"><span className="text-suave">{x.t}</span><span className="font-semibold">{x.a}/{x.b}</span></div>
                <Barra valor={x.b ? (x.a / x.b) * 100 : 0} color="bg-morado-500" />
              </div>
            ))}
          </div>
        </div>
        <div className="mt-5 text-[15px] text-suave">Avance de la semana</div>
        <div className="mt-2 grid grid-cols-7 gap-2">
          {semana.map((d) => {
            const p = pctDia(d);
            return (
              <div key={iso(d)} className="text-center">
                <div className="relative h-16 overflow-hidden rounded-2xl bg-tarjeta2"><div className="absolute inset-x-0 bottom-0 bg-morado-500" style={{ height: `${p * 100}%` }} /></div>
                <div className={`mt-1.5 text-[11px] ${iso(d) === hoy ? 'font-bold text-texto' : 'text-tenue'}`}>{DIAS_CORTOS[d.getDay()].toUpperCase()}</div>
              </div>
            );
          })}
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono={CalendarDays} titulo="Agenda de hoy" sub={`${agenda.length} bloques programados`} accion={<Link to="/agenda" className="text-sm font-medium text-morado-400">Ver calendario</Link>} />
        {!agenda.length ? <p className="text-suave">Hoy no tienes bloques en el horario.</p> : (
          <ul className="space-y-3">
            {agenda.map((b) => (
              <li key={b.id} className="flex items-center gap-3">
                <span className="w-12 text-[15px] text-suave">{hora(b.inicio)}</span>
                <span className="h-6 w-1 rounded-full" style={{ background: b.color }} />
                <span className="flex-1 truncate text-[17px]">{b.titulo}</span>
                {b.lugar && <span className="text-sm text-suave">{b.lugar}</span>}
              </li>
            ))}
          </ul>
        )}
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono={ArrowRight} titulo="Prioridades" sub="Ordenadas por urgencia, prioridad e importancia" accion={<Link to="/tareas" className="text-sm font-medium text-morado-400">Ver todas</Link>} />
        {!prioridades.length ? <p className="text-suave">No tienes nada urgente. Aprovecha para adelantar o descansar.</p> : <div className="space-y-2">{prioridades.map((t) => <FilaTarea key={t.id} t={t} />)}</div>}
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono={ListChecks} titulo="Tareas" sub={pendientes.length ? `${pendientes.length} pendientes` : 'Sin pendientes'} accion={<Link to="/tareas" className="text-sm font-medium text-morado-400">Abrir</Link>} />
        {!pendientes.length ? <p className="text-suave">No tienes tareas pendientes.</p> : <div className="space-y-2">{pendientes.slice(0, 4).map((t) => <FilaTarea key={t.id} t={t} />)}</div>}
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono={Wallet} titulo="Resumen financiero" accion={<Link to="/finanzas" className="text-sm font-medium text-morado-400">Abrir</Link>} />
        <div className="etiqueta !tracking-wider">Balance de cuentas</div>
        <div className={`mt-1 font-titulo text-[34px] font-bold num ${saldo < 0 ? 'text-red-400' : ''}`}>{pesos(saldo)}</div>
        <div className="mt-3 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-borde p-3"><div className="flex items-center gap-1 text-sm text-emerald-400"><TrendingUp className="h-4 w-4" />Ingresos</div><div className="mt-1 text-lg font-semibold text-emerald-400 num">{pesos(tMes.ingresos)}</div></div>
          <div className="rounded-xl border border-borde p-3"><div className="flex items-center gap-1 text-sm text-red-400"><TrendingDown className="h-4 w-4" />Gastos</div><div className="mt-1 text-lg font-semibold text-red-400 num">{pesos(tMes.gastos)}</div></div>
        </div>
      </Tarjeta>

      <div className="flex items-center gap-2 pt-2">
        <Flame className="h-5 w-5 text-orange-400" /><Link to="/habitos" className="flex flex-1 items-center gap-1 text-xl font-semibold">Hábitos de hoy <ChevronRight className="h-5 w-5 text-suave" /></Link>
        <span className="flex items-center gap-1 rounded-full border border-borde px-3 py-1.5 text-sm"><Trophy className="h-4 w-4 text-amber-400" />{mejorRacha}</span>
      </div>
      <Tarjeta className="!py-4">
        <div className="mb-3 flex justify-between"><span className="text-lg">Hoy</span><span className="text-suave">{habHechos} de {habHoy.length} completados</span></div>
        <Barra valor={habHoy.length ? (habHechos / habHoy.length) * 100 : 0} color="bg-morado-500" />
      </Tarjeta>
      <div className="space-y-3">
        {habHoy.map((h) => { const r = hechoHoy(h); return <TarjetaHabito key={h.id} h={h} hecho={!!r} registroId={r?.id} fecha={hoy} />; })}
      </div>

      <Tarjeta>
        <TituloTarjeta icono={ListChecks} titulo="Plan del día" sub="Cada ítem te avisa a su hora como recordatorio." accion={<Link to="/recordatorios"><ChevronRight className="h-5 w-5 text-suave" /></Link>} />
        {recordatorios.length > 0 && (
          <ul className="mb-3 space-y-2">
            {recordatorios.map((r) => <li key={r.id} className={`flex gap-3 ${r.hecho ? 'text-tenue line-through' : ''}`}><span className="w-12 text-suave">{hora(r.hora)}</span>{r.titulo}</li>)}
          </ul>
        )}
        <p className="mb-3 text-suave">Agrega lo que harás hoy, con su hora.</p>
        <form onSubmit={agregarPlan} className="flex gap-2">
          <input className="input flex-1" placeholder="Ej: Entregar parcial" value={plan} onChange={(e) => setPlan(e.target.value)} />
          <input type="time" className="input !w-28" value={planHora} onChange={(e) => setPlanHora(e.target.value)} />
          <button className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-morado-500 text-white"><Plus className="h-5 w-5" /></button>
        </form>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono={BarChart3} titulo="Gasto de la semana" sub={`${diasSemana[0].getDate()} – ${ahora.getDate()} · ${pesos(gastoSemana)} en total`} accion={<Link to="/finanzas/movimientos"><ChevronRight className="h-5 w-5 text-suave" /></Link>} />
        {!gastoSemana ? <p className="py-4 text-center text-suave">Aún no registras gastos esta semana.</p> : (
          <div className="flex h-28 items-end gap-2">
            {gastoDia.map((g, i) => (
              <div key={i} className="flex flex-1 flex-col items-center gap-1">
                <div className="w-full rounded-t-md bg-red-500/80" style={{ height: `${(g / maxDia) * 90}px` }} title={pesos(g)} />
                <span className="text-[11px] text-tenue">{DIAS_CORTOS[diasSemana[i].getDay()]}</span>
              </div>
            ))}
          </div>
        )}
      </Tarjeta>

      <Link to="/mercado" className="card flex items-start gap-3 p-5">
        <span className="grid h-10 w-10 place-items-center rounded-xl bg-morado-500/15 text-morado-400"><ShoppingCart className="h-5 w-5" /></span>
        <div><div className="text-lg font-semibold">Mercado</div><div className="text-suave">{mercado.length - merComprado ? `${mercado.length - merComprado} productos por comprar` : 'Lista vacía.'}</div></div>
      </Link>

      <div className="-mx-4 flex gap-3 overflow-x-auto px-4 pb-2">
        {[
          { t: 'Tarea', i: ListChecks, f: () => setForm('tarea') }, { t: 'Gasto', i: Wallet, f: () => setForm('gasto') },
          { t: 'Hábito', i: Flame, f: () => setForm('habito') }, { t: 'Evento', i: CalendarDays, f: () => setForm('evento') },
          { t: 'Nota', i: NotebookPen, f: () => nav('/notas') },
        ].map(({ t, i: I, f }) => (
          <button key={t} onClick={f} className="card flex w-24 shrink-0 flex-col items-center gap-2 py-4 text-[15px]"><I className="h-6 w-6 text-morado-400" />{t}</button>
        ))}
      </div>

      <FormTarea abierta={form === 'tarea'} cerrar={() => setForm(null)} fechaInicial={hoy} />
      <FormMovimiento abierta={form === 'gasto'} cerrar={() => setForm(null)} />
      <FormHabito abierta={form === 'habito'} cerrar={() => setForm(null)} />
      <FormPlan abierta={form === 'evento'} cerrar={() => setForm(null)} fecha={hoy} />
    </div>
  );
}
