import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, CheckCircle2, Flame, GraduationCap, Info, TrendingDown, Wallet, type LucideIcon } from 'lucide-react';
import { Segmentado } from '../components/ui';
import { Linea } from '../components/graficos';
import { useTabla } from '../lib/datos';
import { iso, pad, sumarDias } from '../lib/fechas';
import { cumplimiento } from '../lib/habitos';
import { cambioPct, totales } from '../lib/finanzas';
import { pesos } from '../lib/formato';
import type { Habito, Movimiento, RegistroHabito, Tarea } from '../lib/tipos';

type Periodo = '7' | 'mes' | '90';

/** Cambio frente al periodo anterior. `bueno` = si subir es bueno. */
function Cambio({ a, b, bueno = true }: { a: number; b: number; bueno?: boolean }) {
  const c = cambioPct(b, a);
  if (c === null || c === 0) return <span className="text-[11px] text-tenue">{c === 0 ? 'igual que antes' : 'sin datos antes'}</span>;
  const mejor = c > 0 === bueno;
  const I = c > 0 ? ArrowUpRight : ArrowDownRight;
  return <span className={`flex items-center gap-0.5 text-[11px] font-bold ${mejor ? 'text-emerald-400' : 'text-rose-400'}`}><I className="h-3.5 w-3.5" />{Math.abs(c)}% vs antes</span>;
}

function Stat({ icono: I, color, titulo, valor, pie, children }: { icono: LucideIcon; color: string; titulo: string; valor: string; pie?: string; children?: React.ReactNode }) {
  return (
    <div className="card p-4">
      <div className="flex items-center gap-2"><span className={`grid h-8 w-8 place-items-center rounded-xl ${color}`}><I className="h-4 w-4" /></span><span className="text-[13px] font-semibold text-suave">{titulo}</span></div>
      <div className="num mt-3 font-titulo text-[24px] font-bold leading-none">{valor}</div>
      {pie && <div className="mt-1 text-[11px] text-tenue">{pie}</div>}
      <div className="mt-1.5">{children}</div>
    </div>
  );
}

function BarraFina({ v, color }: { v: number; color?: string }) {
  return <div className="h-2 overflow-hidden rounded-full bg-tarjeta2"><div className="h-full rounded-full bg-gradient-to-r from-acento-400 to-cielo transition-all" style={{ width: `${Math.min(100, v)}%`, ...(color ? { background: color } : {}) }} /></div>;
}

function rangoDe(p: Periodo, hoy: Date): [Date, Date] {
  if (p === 'mes') return [new Date(hoy.getFullYear(), hoy.getMonth(), 1), hoy];
  return [sumarDias(hoy, -(Number(p) - 1)), hoy];
}

export default function Evolucion() {
  const hoy = new Date();
  const [periodo, setPeriodo] = useState<Periodo>('7');
  const [desde, hasta] = rangoDe(periodo, hoy);
  const largo = Math.round((hasta.getTime() - desde.getTime()) / 86400000) + 1;
  const antDesde = sumarDias(desde, -largo), antHasta = sumarDias(desde, -1);

  const min = iso(antDesde);
  const { filas: tareas } = useTabla<Tarea>('tareas');
  const { filas: habitos } = useTabla<Habito>('habitos');
  const { filas: regs } = useTabla<RegistroHabito>('habitos_registros', { filtro: (q) => q.gte('fecha', min), deps: [min] });
  const { filas: movs } = useTabla<Movimiento>('movimientos', { filtro: (q) => q.gte('fecha', min), deps: [min] });

  function datos(a: Date, b: Date) {
    const A = iso(a), B = iso(b);
    const conFecha = tareas.filter((t) => t.fecha && t.fecha >= A && t.fecha <= B);
    const hechas = tareas.filter((t) => t.completada_en && t.completada_en.slice(0, 10) >= A && t.completada_en.slice(0, 10) <= B);
    const universidad = conFecha.filter((t) => t.universidad);
    const activos = habitos.filter((h) => !h.pausado);
    const hab = activos.reduce((s, h) => { const c = cumplimiento(h, regs, a, b); return { p: s.p + c.programados, h: s.h + c.hechos }; }, { p: 0, h: 0 });
    const m = movs.filter((x) => x.fecha >= A && x.fecha <= B);
    return { conFecha, hechas, universidad, hab, m, t: totales(m), porHabito: activos.map((h) => ({ h, ...cumplimiento(h, regs, a, b) })) };
  }
  const act = datos(desde, hasta);
  const ant = datos(antDesde, antHasta);
  const pctHab = act.hab.p ? Math.round((act.hab.h / act.hab.p) * 100) : 0;

  const dias = Array.from({ length: largo }, (_, i) => sumarDias(desde, i));
  const gastoDia = dias.map((d) => act.m.filter((x) => x.tipo === 'gasto' && x.fecha === iso(d)).reduce((s, x) => s + Number(x.monto), 0));
  const paso = Math.ceil(dias.length / 7);
  const etiquetas = dias.map((d, i) => (i % paso === 0 || i === dias.length - 1 ? `${pad(d.getDate())}/${pad(d.getMonth() + 1)}` : ''));
  const fmt = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}`;

  const uniHechas = act.universidad.filter((t) => t.estado === 'hecha').length;
  const pctTareas = act.conFecha.length ? Math.round((act.conFecha.filter((t) => t.estado === 'hecha').length / act.conFecha.length) * 100) : null;

  return (
    <div className="space-y-4">
      <div className="animate-entrar">
        <div className="etiqueta !text-acento-400">Mi evolución</div>
        <h1 className="mt-1 text-[26px] font-bold leading-tight">Tu progreso, con datos reales</h1>
        <p className="mt-1 text-[14px] text-suave">{fmt(desde)} – {fmt(hasta)} comparado con {fmt(antDesde)} – {fmt(antHasta)}</p>
      </div>
      <Segmentado valor={periodo} cambiar={setPeriodo} opciones={[{ v: '7', t: '7 días' }, { v: 'mes', t: 'Este mes' }, { v: '90', t: '3 meses' }]} />

      <div className="grid grid-cols-2 gap-3">
        <Stat icono={CheckCircle2} color="bg-sky-500/15 text-sky-400" titulo="Tareas hechas" valor={String(act.hechas.length)} pie={`${act.conFecha.length} con fecha en el periodo`}><Cambio a={ant.hechas.length} b={act.hechas.length} /></Stat>
        <Stat icono={Flame} color="bg-orange-500/15 text-orange-400" titulo="Hábitos" valor={`${pctHab}%`} pie={`${act.hab.h} de ${act.hab.p} cumplidos`}><Cambio a={ant.hab.h} b={act.hab.h} /></Stat>
        <Stat icono={TrendingDown} color="bg-rose-500/15 text-rose-400" titulo="Gastos" valor={pesos(act.t.gastos)} pie={`${act.m.length} movimientos`}><Cambio a={ant.t.gastos} b={act.t.gastos} bueno={false} /></Stat>
        <Stat icono={Wallet} color="bg-emerald-500/15 text-emerald-400" titulo="Balance" valor={pesos(act.t.balance)} pie={`Ingresos ${pesos(act.t.ingresos)}`}>
          <span className={`text-[11px] font-bold ${act.t.balance >= 0 ? 'text-emerald-400' : 'text-rose-400'}`}>{act.t.balance >= 0 ? 'Ahorraste' : 'Gastaste más de lo que entró'}</span>
        </Stat>
      </div>

      <section className="card p-4">
        <h2 className="mb-3 flex items-center gap-2 font-titulo text-[15px] font-bold"><GraduationCap className="h-4 w-4 text-acento-400" />Productividad</h2>
        <div className="space-y-3">
          <div><div className="mb-1.5 flex justify-between text-[14px]"><span>Universidad</span><span className="text-suave">{act.universidad.length ? `${uniHechas} de ${act.universidad.length}` : 'Sin registros'}</span></div><BarraFina v={act.universidad.length ? (uniHechas / act.universidad.length) * 100 : 0} /></div>
          <div><div className="mb-1.5 flex justify-between text-[14px]"><span>Tareas con fecha cumplidas</span><span className="text-suave">{pctTareas === null ? '—' : `${pctTareas}%`}</span></div><BarraFina v={pctTareas ?? 0} /></div>
          <div><div className="mb-1.5 flex justify-between text-[14px]"><span>Hábitos programados</span><span className="text-suave">{act.hab.h} de {act.hab.p}</span></div><BarraFina v={pctHab} /></div>
        </div>
      </section>

      <section className="card p-4">
        <h2 className="mb-3 flex items-center gap-2 font-titulo text-[15px] font-bold"><Flame className="h-4 w-4 text-orange-400" />Hábitos más constantes</h2>
        <div className="space-y-3">
          {[...act.porHabito].sort((a, b) => b.hechos / (b.programados || 1) - a.hechos / (a.programados || 1)).map(({ h, hechos, programados }) => (
            <div key={h.id}>
              <div className="mb-1.5 flex items-center gap-2 text-[14px]"><span className="h-2.5 w-2.5 rounded-full" style={{ background: h.color }} /><span className="flex-1 truncate">{h.nombre}</span><span className="text-suave">{programados ? Math.round((hechos / programados) * 100) : 0}%</span></div>
              <BarraFina v={programados ? (hechos / programados) * 100 : 0} color={h.color} />
            </div>
          ))}
          {!act.porHabito.length && <p className="text-suave">Aún no tienes hábitos activos.</p>}
        </div>
      </section>

      <section className="card p-4">
        <h2 className="mb-1 flex items-center gap-2 font-titulo text-[15px] font-bold"><Wallet className="h-4 w-4 text-emerald-400" />Gasto por día</h2>
        <p className="mb-3 text-[12px] text-suave">Promedio {pesos(Math.round(act.t.gastos / largo))} al día</p>
        <Linea etiquetas={etiquetas} valores={gastoDia} />
      </section>

      <p className="flex gap-2 px-1 text-[12px] text-tenue"><Info className="mt-0.5 h-4 w-4 shrink-0" />Si el periodo anterior no tiene registros, la comparación dice «sin datos antes»: no se estiman valores.</p>
    </div>
  );
}
