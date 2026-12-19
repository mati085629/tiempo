import { useState } from 'react';
import { BarChart3, CheckCircle2, Flame, Info, TrendingDown, Wallet } from 'lucide-react';
import { Barra, Tarjeta, TituloTarjeta } from '../components/ui';
import { Linea } from '../components/graficos';
import { useTabla } from '../lib/datos';
import { iso, pad, sumarDias } from '../lib/fechas';
import { cumplimiento } from '../lib/habitos';
import { totales } from '../lib/finanzas';
import { pesos } from '../lib/formato';
import type { Habito, Movimiento, RegistroHabito, Tarea } from '../lib/tipos';

type Periodo = '7' | 'mes' | '90';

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

  return (
    <div className="space-y-4">
      <div>
        <div className="etiqueta !text-morado-400">Mi evolución</div>
        <h1 className="mt-2 text-[28px] font-bold leading-tight">Tu progreso, con datos reales</h1>
        <p className="mt-1 text-[17px] text-suave">Cada cifra proviene de tus registros del periodo elegido.</p>
      </div>
      <div className="flex gap-1 rounded-full border border-borde bg-tarjeta p-1">
        {([['7', '7 días'], ['mes', 'Este mes'], ['90', '3 meses']] as const).map(([v, t]) => (
          <button key={v} onClick={() => setPeriodo(v)} className={`rounded-full px-4 py-1.5 text-[15px] ${periodo === v ? 'bg-morado-500 text-white' : 'text-suave'}`}>{t}</button>
        ))}
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div className="card p-4"><div className="flex items-center gap-1.5 text-sm text-suave"><CheckCircle2 className="h-4 w-4" />Tareas completadas</div><div className="mt-2 text-3xl font-bold">{act.hechas.length}</div><div className="mt-1 text-xs text-suave">de {act.conFecha.length} con fecha en el periodo</div></div>
        <div className="card p-4"><div className="flex items-center gap-1.5 text-sm text-suave"><Flame className="h-4 w-4" />Cumplimiento de hábitos</div><div className="mt-2 text-3xl font-bold">{pctHab}%</div><div className="mt-1 text-xs text-suave">{act.hab.h} de {act.hab.p}</div></div>
        <div className="card p-4"><div className="flex items-center gap-1.5 text-sm text-suave"><TrendingDown className="h-4 w-4" />Gasto del periodo</div><div className="mt-2 text-2xl font-bold text-red-400 num">{pesos(act.t.gastos)}</div><div className="mt-1 text-xs text-suave">{act.m.length} movimientos</div></div>
        <div className="card p-4"><div className="flex items-center gap-1.5 text-sm text-suave"><Wallet className="h-4 w-4" />Balance del periodo</div><div className={`mt-2 text-2xl font-bold num ${act.t.balance >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{pesos(act.t.balance)}</div><div className="mt-1 text-xs text-suave">Ingresos {pesos(act.t.ingresos)}</div></div>
      </div>

      <Tarjeta>
        <TituloTarjeta icono={BarChart3} titulo="Comparación con el periodo anterior" sub={`${fmt(desde)} – ${fmt(hasta)} frente a ${fmt(antDesde)} – ${fmt(antHasta)}`} />
        {[
          { t: 'Tareas completadas', a: ant.hechas.length, b: act.hechas.length, f: String },
          { t: 'Hábitos cumplidos', a: ant.hab.h, b: act.hab.h, f: String },
          { t: 'Gasto total', a: ant.t.gastos, b: act.t.gastos, f: pesos },
        ].map((x) => (
          <div key={x.t} className="flex items-center justify-between border-b border-borde py-3 last:border-0">
            <span className="text-[17px]">{x.t}</span><span className="text-suave">antes {x.f(x.a)} <b className="ml-2 text-texto">{x.f(x.b)}</b></span>
          </div>
        ))}
        <p className="mt-3 flex gap-2 text-sm text-tenue"><Info className="mt-0.5 h-4 w-4 shrink-0" />Si el periodo anterior no tiene registros, la comparación aparece en cero: no se estiman valores.</p>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono={CheckCircle2} titulo="Universidad y productividad" />
        <div className="mb-1 flex justify-between"><span className="text-[17px]">Tareas del periodo</span><span className="text-sm text-suave">{act.universidad.length ? `${act.universidad.filter((t) => t.estado === 'hecha').length} de ${act.universidad.length}` : 'Sin registros'}</span></div>
        <Barra valor={act.universidad.length ? (act.universidad.filter((t) => t.estado === 'hecha').length / act.universidad.length) * 100 : 0} color="bg-morado-500" />
        <div className="mb-1 mt-4 flex justify-between"><span className="text-[17px]">Hábitos programados</span><span className="text-sm text-suave">{act.hab.h} de {act.hab.p}</span></div>
        <Barra valor={pctHab} color="bg-morado-500" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-borde p-3"><div className="text-sm text-suave">Cumplimiento de tareas</div><div className="mt-1 text-2xl font-bold">{act.conFecha.length ? `${Math.round((act.conFecha.filter((t) => t.estado === 'hecha').length / act.conFecha.length) * 100)}%` : '—'}</div></div>
          <div className="rounded-xl border border-borde p-3"><div className="text-sm text-suave">Movimientos registrados</div><div className="mt-1 text-2xl font-bold">{act.m.length}</div></div>
        </div>
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono={Flame} titulo="Hábitos más consistentes" />
        {[...act.porHabito].sort((a, b) => b.hechos / (b.programados || 1) - a.hechos / (a.programados || 1)).map(({ h, hechos, programados }) => (
          <div key={h.id} className="mb-4 last:mb-0">
            <div className="mb-1.5 flex justify-between"><span className="text-[17px]">{h.nombre}</span><span className="text-sm text-suave">{hechos} de {programados}</span></div>
            <Barra valor={programados ? (hechos / programados) * 100 : 0} color="bg-morado-500" />
          </div>
        ))}
        {!act.porHabito.length && <p className="text-suave">Aún no tienes hábitos activos.</p>}
      </Tarjeta>

      <Tarjeta>
        <TituloTarjeta icono={Wallet} titulo="Finanzas del periodo" sub="Gasto por día" />
        <Linea etiquetas={etiquetas} valores={gastoDia} />
      </Tarjeta>
    </div>
  );
}
