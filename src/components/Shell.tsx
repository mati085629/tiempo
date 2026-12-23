import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity, Bell, Clock3, CalendarCheck, CalendarDays, Flame, LayoutGrid, ListChecks, LogOut, Menu, NotebookPen, Plus, Search,
  Settings, ShoppingCart, Sparkles, StickyNote, Sun, Moon, Wallet, X, type LucideIcon,
} from 'lucide-react';
import { iniciales, useSesion } from '../lib/sesion';
import { useTabla } from '../lib/datos';
import { hoyIso } from '../lib/fechas';
import type { Recordatorio } from '../lib/tipos';
import { FormHabito, FormMovimiento, FormPlan, FormTarea } from './formularios';
import { useAvisos } from '../lib/avisos';
import { useBancoAutomatico, useFijosAutomaticos } from '../lib/automatico';
import { PestanasFinanzas, SECCIONES_FINANZAS } from './NavFinanzas';

const secciones: { titulo: string; items: { a: string; t: string; i: LucideIcon; sub?: { a: string; t: string }[] }[] }[] = [
  { titulo: 'Principal', items: [
    { a: '/', t: 'Inicio', i: LayoutGrid },
    { a: '/agenda', t: 'Calendario', i: CalendarDays },
    { a: '/tareas', t: 'Tareas', i: ListChecks },
    { a: '/habitos', t: 'Hábitos', i: Flame },
  ] },
  { titulo: 'Tu vida', items: [
    { a: '/finanzas', t: 'Finanzas', i: Wallet, sub: SECCIONES_FINANZAS.slice(1).map(({ a, t }) => ({ a, t })) },
    { a: '/evolucion', t: 'Mi evolución', i: Activity },
  ] },
  { titulo: 'Inteligencia', items: [{ a: '/ia', t: 'Asistente IA', i: Sparkles }] },
  { titulo: 'Más', items: [
    { a: '/mercado', t: 'Mercado', i: ShoppingCart },
    { a: '/notas', t: 'Notas', i: StickyNote },
    { a: '/recordatorios', t: 'Recordatorios', i: Bell },
    { a: '/revision', t: 'Revisión semanal', i: CalendarCheck },
  ] },
];

const abajo: { a: string; t: string; i: LucideIcon }[] = [
  { a: '/', t: 'Inicio', i: LayoutGrid },
  { a: '/agenda', t: 'Agenda', i: CalendarDays },
  { a: '/ia', t: 'IA', i: Sparkles },
  { a: '/finanzas', t: 'Finanzas', i: Wallet },
];

export function Logo({ grande = false }: { grande?: boolean }) {
  return (
    <div className="flex items-center gap-3">
      <div className={`grid place-items-center rounded-2xl bg-gradient-to-br from-acento-300 to-cielo text-sobre shadow-[0_10px_30px_-10px_rgb(var(--acento-400))] ${grande ? 'h-16 w-16' : 'h-12 w-12'}`}>
        <Clock3 className={grande ? 'h-8 w-8' : 'h-6 w-6'} strokeWidth={2.4} />
      </div>
      <div>
        <div className={`font-titulo font-bold tracking-[0.18em] ${grande ? 'text-3xl' : 'text-xl'}`}>TIEMPO</div>
        <div className="text-[11px] font-medium tracking-[0.3em] text-tenue">ORGANIZA · PROGRESA</div>
      </div>
    </div>
  );
}

function usarTema() {
  const [claro, setClaro] = useState(() => document.documentElement.classList.contains('claro'));
  useEffect(() => {
    document.documentElement.classList.toggle('claro', claro);
    localStorage.setItem('tiempo-tema', claro ? 'claro' : 'oscuro');
  }, [claro]);
  return [claro, setClaro] as const;
}

export default function Shell({ children }: { children: ReactNode }) {
  const { sesion, nombre, salir } = useSesion();
  const [menu, setMenu] = useState(false);
  const [crear, setCrear] = useState(false);
  const [form, setForm] = useState<null | 'tarea' | 'gasto' | 'habito' | 'evento'>(null);
  const [claro, setClaro] = usarTema();
  const [busqueda, setBusqueda] = useState('');
  const loc = useLocation();
  useAvisos();
  useFijosAutomaticos();
  useBancoAutomatico(sesion?.user.id);
  const nav = useNavigate();
  const hoy = hoyIso();
  const { filas: recordatorios } = useTabla<Recordatorio>('recordatorios', { filtro: (q) => q.eq('fecha', hoy).eq('hecho', false), deps: [hoy] });

  useEffect(() => { setMenu(false); setCrear(false); window.scrollTo(0, 0); }, [loc.pathname]);

  const nombreCompleto = (sesion?.user.user_metadata?.nombre as string | undefined) ?? nombre;

  return (
    <div className="min-h-dvh">
      {/* Barra superior */}
      <header className="sticky top-0 z-30 border-b border-borde/40 bg-fondo/70 pt-[env(safe-area-inset-top)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-3">
          <button onClick={() => setMenu(true)} className="btn-icono" aria-label="Menú"><Menu className="h-6 w-6" /></button>
          <form className="relative flex-1" onSubmit={(e) => { e.preventDefault(); if (busqueda.trim()) nav(`/buscar?q=${encodeURIComponent(busqueda.trim())}`); }}>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-[18px] w-[18px] -translate-y-1/2 text-tenue" />
            <input value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar en TIEMPO..." className="w-full rounded-2xl border border-borde/70 bg-tarjeta/70 py-2.5 pl-10 pr-4 text-[15px] outline-none placeholder:text-tenue focus:border-acento-400 focus:ring-4 focus:ring-acento-400/15" />
          </form>
          <Link to="/recordatorios" className="relative grid h-11 w-11 place-items-center rounded-2xl border border-borde/70 bg-tarjeta/70 text-suave transition hover:text-texto" aria-label="Recordatorios de hoy">
            <Bell className="h-5 w-5" />
            {recordatorios.length > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-acento-500 ring-2 ring-fondo" />}
          </Link>
          <Link to="/config" className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-acento-300 to-cielo text-sm font-bold text-sobre">{iniciales(nombreCompleto)}</Link>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 pb-44 pt-5">{loc.pathname.startsWith('/finanzas') && <PestanasFinanzas />}{children}</main>

      {/* Botón + */}
      {loc.pathname !== '/ia' && loc.pathname !== '/agenda' && <button onClick={() => setCrear(true)} aria-label="Crear"
        className="fixed bottom-[calc(6.5rem+env(safe-area-inset-bottom))] right-[max(1rem,calc(50vw-21rem))] z-30 grid h-16 w-16 place-items-center rounded-[22px] bg-gradient-to-br from-acento-300 to-cielo text-sobre shadow-[0_14px_34px_-10px_rgb(var(--acento-400))] transition hover:brightness-110 active:scale-95">
        <Plus className="h-8 w-8" strokeWidth={2.4} />
      </button>}

      {/* Navegación inferior */}
      <nav className="fixed inset-x-0 bottom-0 z-30 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto grid max-w-md grid-cols-5 gap-1 rounded-[26px] border border-borde/70 bg-tarjeta/85 p-1.5 shadow-[0_18px_40px_-16px_rgb(0_0_0/0.7)] backdrop-blur-xl">
          {abajo.map(({ a, t, i: I }) => (
            <NavLink key={a} to={a} end={a === '/'} className={({ isActive }) => `flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-semibold transition ${isActive ? 'bg-gradient-to-br from-acento-400/20 to-cielo/10 text-acento-400' : 'text-suave hover:text-texto'}`}>
              <I className="h-[22px] w-[22px]" strokeWidth={1.9} />{t}
            </NavLink>
          ))}
          <button onClick={() => setMenu(true)} className="flex flex-col items-center gap-0.5 rounded-[20px] py-2 text-[11px] font-semibold text-suave hover:text-texto"><Menu className="h-[22px] w-[22px]" strokeWidth={1.9} />Más</button>
        </div>
      </nav>

      {/* Menú lateral */}
      {menu && (
        <div className="fixed inset-0 z-40">
          <div className="absolute inset-0 bg-black/60" onClick={() => setMenu(false)} />
          <aside className="absolute inset-y-0 left-0 flex w-[min(20rem,85vw)] flex-col border-r border-borde bg-tarjeta pt-[env(safe-area-inset-top)] animate-entrar">
            <div className="flex items-center justify-between px-5 py-5">
              <Logo />
              <button onClick={() => setMenu(false)} className="btn-icono" aria-label="Cerrar"><X className="h-6 w-6" /></button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 pb-4">
              {secciones.map((s) => (
                <div key={s.titulo} className="mb-2">
                  <div className="etiqueta px-3 pb-2 pt-4">{s.titulo}</div>
                  {s.items.map(({ a, t, i: I, sub }) => (
                    <div key={a}>
                      <NavLink to={a} end={a === '/' || !!sub} className={({ isActive }) => `flex items-center gap-3.5 rounded-2xl px-3 py-3 text-[16px] font-medium ${isActive ? 'bg-acento-500/15 text-texto shadow-[inset_3px_0_0_rgb(var(--acento-400))]' : 'text-suave hover:text-texto'}`}>
                        <I className="h-[22px] w-[22px]" strokeWidth={1.7} />{t}
                      </NavLink>
                      {sub && sub.map((x) => (
                        <NavLink key={x.a} to={x.a} className={({ isActive }) => `block rounded-lg py-1.5 pl-12 text-[15px] ${isActive ? 'font-semibold text-acento-400' : 'text-suave hover:text-texto'}`}>{x.t}</NavLink>
                      ))}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div className="border-t border-borde px-3 py-3">
              <button onClick={() => setClaro(!claro)} className="flex w-full items-center gap-3.5 rounded-xl px-3 py-3 text-[17px] text-suave hover:text-texto">
                {claro ? <Moon className="h-[22px] w-[22px]" /> : <Sun className="h-[22px] w-[22px]" />}{claro ? 'Modo oscuro' : 'Modo claro'}
              </button>
              <NavLink to="/config" className="flex items-center gap-3.5 rounded-xl px-3 py-3 text-[17px] text-suave hover:text-texto"><Settings className="h-[22px] w-[22px]" />Configuración</NavLink>
              <div className="mt-2 flex items-center gap-3 rounded-2xl border border-borde bg-tarjeta p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
                <div className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-acento-300 to-cielo text-sm font-bold text-sobre">{iniciales(nombreCompleto)}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-semibold">{nombreCompleto}</div>
                  <div className="truncate text-sm text-suave">{sesion?.user.email}</div>
                </div>
                <button onClick={salir} className="btn-icono" aria-label="Cerrar sesión"><LogOut className="h-5 w-5" /></button>
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Menú del botón + */}
      {crear && (
        <div className="fixed inset-0 z-40 flex items-end justify-center" onClick={() => setCrear(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <div className="relative mb-[calc(11rem+env(safe-area-inset-bottom))] grid w-full max-w-md grid-cols-3 gap-3 px-6 animate-entrar" onClick={(e) => e.stopPropagation()}>
            {[
              { t: 'Tarea', i: ListChecks, f: () => setForm('tarea') },
              { t: 'Gasto', i: Wallet, f: () => setForm('gasto') },
              { t: 'Hábito', i: Flame, f: () => setForm('habito') },
              { t: 'Evento', i: CalendarDays, f: () => setForm('evento') },
              { t: 'Nota', i: NotebookPen, f: () => nav('/notas') },
              { t: 'Mercado', i: ShoppingCart, f: () => nav('/mercado') },
            ].map(({ t, i: I, f }) => (
              <button key={t} onClick={() => { setCrear(false); f(); }} className="card flex flex-col items-center gap-2 py-4 text-sm font-semibold transition hover:border-acento-400/70">
                <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-acento-400/20 to-cielo/10 text-acento-400"><I className="h-6 w-6" /></span>{t}
              </button>
            ))}
          </div>
        </div>
      )}

      <FormTarea abierta={form === 'tarea'} cerrar={() => setForm(null)} />
      <FormMovimiento abierta={form === 'gasto'} cerrar={() => setForm(null)} />
      <FormHabito abierta={form === 'habito'} cerrar={() => setForm(null)} />
      <FormPlan abierta={form === 'evento'} cerrar={() => setForm(null)} fecha={hoy} />
    </div>
  );
}
