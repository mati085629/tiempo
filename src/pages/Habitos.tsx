import { useMemo, useState } from 'react';
import { ChevronDown, Flame, Moon, Plus, Sparkles, Sun, Sunrise, Trophy } from 'lucide-react';
import { Cargando, Chips, Hoja, Vacio } from '../components/ui';
import { FormHabito } from '../components/formularios';
import { TarjetaHabito } from '../components/TarjetaHabito';
import { useTabla } from '../lib/datos';
import { DIAS_LETRA, DIAS_CORTOS, iso, sumarDias } from '../lib/fechas';
import { cumplimiento, mapaHabitos, racha, tocaHoy } from '../lib/habitos';
import type { Habito, RegistroHabito } from '../lib/tipos';

const MOMENTOS: { v: Habito['momento']; t: string; i: typeof Sun }[] = [
  { v: 'manana', t: 'Mañana', i: Sunrise }, { v: 'tarde', t: 'Tarde', i: Sun }, { v: 'noche', t: 'Noche', i: Moon }, { v: 'cualquiera', t: 'Cualquier momento', i: Sparkles },
];

const tonoMapa = (v: number | null) => v === null ? 'bg-tarjeta2/40' : v === 0 ? 'bg-tarjeta2' : v < 50 ? 'bg-acento-400/30' : v < 100 ? 'bg-acento-400/60' : 'bg-acento-400';

export default function Habitos() {
  const hoy = new Date();
  const [dia, setDia] = useState(iso(hoy));
  const fecha = new Date(`${dia}T12:00:00`);
  const { filas: habitos, cargando } = useTabla<Habito>('habitos', { orden: ['orden', true] });
  const desde = iso(sumarDias(hoy, -400));
  const { filas: regs } = useTabla<RegistroHabito>('habitos_registros', { filtro: (q) => q.gte('fecha', desde), deps: [desde] });
  const [filtro, setFiltro] = useState<'dia' | 'todos' | 'pausados'>('dia');
  const [form, setForm] = useState(false);
  const [editar, setEditar] = useState<Habito | null>(null);
  const [rachas, setRachas] = useState(false);
  const [cerrados, setCerrados] = useState<Record<string, boolean>>({});

  const hechoEn = useMemo(() => new Set(regs.map((r) => `${r.habito_id}|${r.fecha}`)), [regs]);
  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
  const delDia = habitos.filter((h) => tocaHoy(h, fecha));
  const hechosDia = delDia.filter((h) => hechoEn.has(`${h.id}|${dia}`)).length;
  const pct = delDia.length ? Math.round((hechosDia / delDia.length) * 100) : 0;
  const lista = habitos.filter((h) => filtro === 'todos' ? !h.pausado : filtro === 'pausados' ? h.pausado : tocaHoy(h, fecha));
  const rachasDe = useMemo(() => Object.fromEntries(habitos.map((h) => [h.id, racha(h, regs)])), [habitos, regs]);
  const mejor = habitos.reduce((m, h) => Math.max(m, rachasDe[h.id] ?? 0), 0);
  const mapa = useMemo(() => mapaHabitos(habitos, regs, 12), [habitos, regs]);
  const mes = useMemo(() => {
    let p = 0, x = 0;
    for (const h of habitos.filter((h) => !h.pausado)) { const c = cumplimiento(h, regs, sumarDias(hoy, -29), hoy); p += c.programados; x += c.hechos; }
    return p ? Math.round((x / p) * 100) : 0;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [habitos, regs]);

  const pctDia = (d: Date) => {
    const tocan = habitos.filter((h) => tocaHoy(h, d));
    return tocan.length ? Math.round((tocan.filter((h) => hechoEn.has(`${h.id}|${iso(d)}`)).length / tocan.length) * 100) : null;
  };
  const ultimos7 = (h: Habito) => semana.map((d) => h.dias.includes(d.getDay()) ? hechoEn.has(`${h.id}|${iso(d)}`) : null);
  const abrir = (h: Habito) => { setEditar(h); setForm(true); };

  return (
    <>
      <div className="mb-4 flex items-end justify-between gap-3 animate-entrar">
        <div>
          <div className="etiqueta !text-acento-400">Hábitos</div>
          <h1 className="mt-1 text-[26px] font-bold leading-tight">Constancia diaria</h1>
        </div>
        <div className="flex shrink-0 gap-2">
          <button onClick={() => setRachas(true)} className="grid h-11 w-11 place-items-center rounded-full border border-borde bg-tarjeta" aria-label="Rachas"><Trophy className="h-5 w-5 text-amber-400" /></button>
          <button onClick={() => { setEditar(null); setForm(true); }} className="btn-primario"><Plus className="h-4 w-4" />Hábito</button>
        </div>
      </div>

      {/* Progreso del día */}
      <section className="mb-4 rounded-[26px] border border-acento-400/30 bg-gradient-to-br from-acento-400/15 via-tarjeta to-cielo/10 p-4">
        <div className="flex items-center gap-4">
          <div className="relative grid h-[84px] w-[84px] shrink-0 place-items-center">
            <svg viewBox="0 0 100 100" className="absolute inset-0 -rotate-90">
              <defs><linearGradient id="anilloH" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="rgb(var(--acento-300))" /><stop offset="1" stopColor="rgb(var(--cielo))" /></linearGradient></defs>
              <circle cx="50" cy="50" r="42" fill="none" stroke="rgb(var(--tarjeta2))" strokeWidth="10" />
              <circle cx="50" cy="50" r="42" fill="none" stroke="url(#anilloH)" strokeWidth="10" strokeLinecap="round" strokeDasharray={`${(pct / 100) * 263.9} 263.9`} className="transition-all duration-700" />
            </svg>
            <span className="font-titulo text-2xl font-bold">{pct}%</span>
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold">{dia === iso(hoy) ? 'Hoy' : `${DIAS_CORTOS[fecha.getDay()]} ${fecha.getDate()}`} · {hechosDia} de {delDia.length}</div>
            <div className="mt-0.5 text-[13px] text-suave">{!delDia.length ? 'No hay hábitos para este día' : hechosDia === delDia.length ? '¡Todo cumplido! 🎉' : `Te faltan ${delDia.length - hechosDia}`}</div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <div className="rounded-xl bg-tarjeta2/60 px-3 py-2"><div className="flex items-center gap-1 font-titulo text-lg font-bold"><Flame className="h-4 w-4 text-orange-400" />{mejor}</div><div className="text-[11px] text-suave">Mejor racha</div></div>
              <div className="rounded-xl bg-tarjeta2/60 px-3 py-2"><div className="font-titulo text-lg font-bold">{mes}%</div><div className="text-[11px] text-suave">Últimos 30 días</div></div>
            </div>
          </div>
        </div>
        {/* Semana */}
        <div className="mt-4 flex justify-between">
          {semana.map((d) => {
            const sel = iso(d) === dia;
            const p = pctDia(d);
            return (
              <button key={iso(d)} onClick={() => setDia(iso(d))} className="flex flex-col items-center gap-1">
                <span className="text-[11px] font-semibold text-suave">{DIAS_LETRA[d.getDay()]}</span>
                <span className={`relative grid h-10 w-10 place-items-center rounded-full text-[15px] font-semibold transition ${sel ? 'bg-gradient-to-br from-acento-400 to-cielo text-sobre' : 'bg-tarjeta2'}`}>
                  {d.getDate()}
                </span>
                <span className={`h-1 w-5 rounded-full ${p === null ? 'bg-transparent' : p === 100 ? 'bg-emerald-400' : p > 0 ? 'bg-amber-400' : 'bg-borde'}`} />
              </button>
            );
          })}
        </div>
      </section>

      <div className="mb-3"><Chips valor={filtro} cambiar={setFiltro} opciones={[{ v: 'dia', t: dia === iso(hoy) ? 'De hoy' : 'De ese día' }, { v: 'todos', t: 'Todos' }, { v: 'pausados', t: 'Pausados' }]} /></div>

      {cargando ? <Cargando /> : !lista.length ? (
        <Vacio icono={Flame} titulo={filtro === 'pausados' ? 'Nada pausado' : 'Sin hábitos para este día'} texto="Crea un hábito y márcalo cada día que lo cumplas." />
      ) : (
        <div className="space-y-4">
          {MOMENTOS.map((m) => {
            const grupo = lista.filter((h) => h.momento === m.v);
            if (!grupo.length) return null;
            const hechos = grupo.filter((h) => hechoEn.has(`${h.id}|${dia}`)).length;
            return (
              <section key={m.v}>
                <button onClick={() => setCerrados({ ...cerrados, [m.v]: !cerrados[m.v] })} className="mb-2 flex w-full items-center gap-2 px-1">
                  <m.i className="h-4 w-4 text-acento-400" />
                  <span className="text-[13px] font-bold uppercase tracking-wider text-suave">{m.t}</span>
                  <span className="rounded-full bg-tarjeta2 px-2 py-0.5 text-[11px] font-bold text-suave">{hechos}/{grupo.length}</span>
                  <span className="h-px flex-1 bg-borde/60" />
                  <ChevronDown className={`h-4 w-4 text-tenue transition ${cerrados[m.v] ? '-rotate-90' : ''}`} />
                </button>
                {!cerrados[m.v] && (
                  <div className="space-y-2">
                    {grupo.map((h) => {
                      const r = regs.find((x) => x.habito_id === h.id && x.fecha === dia);
                      return <TarjetaHabito key={h.id} h={h} hecho={!!r} registroId={r?.id} fecha={dia} editar={abrir} racha={rachasDe[h.id]} semana={ultimos7(h)} />;
                    })}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      )}

      {/* Mapa de 12 semanas */}
      {!!habitos.length && (
        <section className="card mt-5 p-4">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="font-titulo text-[15px] font-bold">Últimas 12 semanas</h2>
            <div className="flex items-center gap-1 text-[10px] text-tenue">Menos{[0, 30, 70, 100].map((v) => <span key={v} className={`h-2.5 w-2.5 rounded-[3px] ${tonoMapa(v)}`} />)}Más</div>
          </div>
          <div className="flex gap-1.5">
            <div className="flex flex-col justify-between py-0.5 text-[9px] text-tenue">{['L', '', 'X', '', 'V', '', 'D'].map((l, i) => <span key={i} className="h-[14px] leading-[14px]">{l}</span>)}</div>
            <div className="grid flex-1 grid-cols-12 gap-1">
              {mapa.map((sem, s) => (
                <div key={s} className="grid grid-rows-7 gap-1">
                  {sem.map((v, d) => <span key={d} title={v === null ? '' : `${v}%`} className={`aspect-square w-full rounded-[4px] ${tonoMapa(v)}`} />)}
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      <FormHabito abierta={form} cerrar={() => setForm(false)} editar={editar} />
      <Hoja abierta={rachas} cerrar={() => setRachas(false)} titulo="Rachas" sub="Días seguidos cumpliendo cada hábito">
        <ul className="space-y-2">
          {[...habitos].sort((a, b) => (rachasDe[b.id] ?? 0) - (rachasDe[a.id] ?? 0)).map((h, i) => (
            <li key={h.id} className="flex items-center gap-3 rounded-xl bg-tarjeta2/50 px-3 py-2.5">
              <span className="w-5 text-center text-sm font-bold text-tenue">{i + 1}</span>
              <span className="h-3 w-3 rounded-full" style={{ background: h.color }} />
              <span className="flex-1 truncate">{h.nombre}</span>
              <span className="flex items-center gap-1 font-semibold"><Flame className="h-4 w-4 text-orange-400" />{rachasDe[h.id] ?? 0}</span>
            </li>
          ))}
        </ul>
      </Hoja>
    </>
  );
}
