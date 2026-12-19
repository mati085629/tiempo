import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, BarChart3, ChevronLeft, ChevronRight, Lightbulb, Minus } from 'lucide-react';
import { Cargando, Encabezado } from '../../components/ui';
import { useTabla } from '../../lib/datos';
import { MESES, capital, diasDelMes, fechaCorta, finMes, inicioMes, iso } from '../../lib/fechas';
import { pesos } from '../../lib/formato';
import { reporteMes } from '../../lib/finanzas';
import type { Categoria, Movimiento } from '../../lib/tipos';

/** Flecha y % de cambio. Para gastos, subir es malo (rojo); para ingresos, subir es bueno. */
function Cambio({ v, bueno = 'bajar' }: { v: number | null; bueno?: 'subir' | 'bajar' }) {
  if (v === null) return <span className="text-xs text-tenue">nuevo</span>;
  if (v === 0) return <span className="flex items-center gap-0.5 text-xs font-bold text-tenue"><Minus className="h-3 w-3" />0%</span>;
  const sube = v > 0;
  const bien = (sube && bueno === 'subir') || (!sube && bueno === 'bajar');
  const I = sube ? ArrowUpRight : ArrowDownRight;
  return <span className={`flex items-center gap-0.5 text-xs font-bold ${bien ? 'text-emerald-400' : 'text-rose-400'}`}><I className="h-3.5 w-3.5" />{Math.abs(v)}%</span>;
}

export default function Reporte() {
  const hoy = new Date();
  const [mes, setMes] = useState(() => inicioMes(hoy));
  const anterior = new Date(mes.getFullYear(), mes.getMonth() - 1, 1);
  const desde = iso(anterior), hasta = iso(finMes(mes));
  const { filas: movs, cargando } = useTabla<Movimiento>('movimientos', { filtro: (q) => q.gte('fecha', desde).lte('fecha', hasta), deps: [desde, hasta] });
  const { filas: categorias } = useTabla<Categoria>('categorias');

  const clave = iso(mes).slice(0, 7), claveAnt = iso(anterior).slice(0, 7);
  const esActual = clave === iso(hoy).slice(0, 7);
  const dias = esActual ? hoy.getDate() : diasDelMes(mes);
  const r = reporteMes(movs.filter((m) => m.fecha.startsWith(clave)), movs.filter((m) => m.fecha.startsWith(claveAnt)), categorias, dias);
  const maxCat = Math.max(1, ...r.categorias.map((c) => Math.max(c.actual, c.anterior)));
  const nombreAnt = MESES[anterior.getMonth()];

  // Frases de resumen
  const ideas: string[] = [];
  if (r.cambioGastos !== null && r.anterior.gastos > 0) ideas.push(`Gastaste ${Math.abs(r.cambioGastos)}% ${r.cambioGastos >= 0 ? 'más' : 'menos'} que en ${nombreAnt}${esActual ? ' (y el mes no ha terminado)' : ''}.`);
  const subio = r.categorias.filter((c) => c.anterior > 0 && c.actual > c.anterior).sort((a, b) => (b.actual - b.anterior) - (a.actual - a.anterior))[0];
  if (subio) ideas.push(`Donde más subió: ${subio.nombre}, ${pesos(subio.actual - subio.anterior)} más que en ${nombreAnt}.`);
  const bajo = r.categorias.filter((c) => c.actual < c.anterior).sort((a, b) => (b.anterior - b.actual) - (a.anterior - a.actual))[0];
  if (bajo) ideas.push(`Bien en ${bajo.nombre}: ${pesos(bajo.anterior - bajo.actual)} menos.`);
  if (r.tasaAhorro !== null) ideas.push(r.tasaAhorro >= 0 ? `Te quedó el ${r.tasaAhorro}% de lo que entró.` : `Gastaste más de lo que entró: ${pesos(-r.balance)} de diferencia.`);
  if (r.categorias[0]) ideas.push(`Tu categoría más grande fue ${r.categorias[0].nombre} (${r.gastos ? Math.round((r.categorias[0].actual / r.gastos) * 100) : 0}% del gasto).`);

  return (
    <>
      <Encabezado icono={BarChart3} titulo="Reporte del mes" sub={`Comparado con ${nombreAnt}`} />
      <div className="mb-4 flex items-center justify-between rounded-2xl border border-borde/70 bg-tarjeta/70 p-1.5">
        <button onClick={() => setMes(anterior)} className="btn-icono" aria-label="Mes anterior"><ChevronLeft className="h-5 w-5" /></button>
        <span className="font-semibold">{capital(MESES[mes.getMonth()])} {mes.getFullYear()}</span>
        <button onClick={() => setMes(new Date(mes.getFullYear(), mes.getMonth() + 1, 1))} disabled={esActual} className="btn-icono disabled:opacity-30" aria-label="Mes siguiente"><ChevronRight className="h-5 w-5" /></button>
      </div>

      {cargando ? <Cargando /> : !r.movimientos ? (
        <p className="card p-6 text-center text-suave">No hay movimientos en {MESES[mes.getMonth()]}.</p>
      ) : (
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="card p-4">
              <div className="flex items-center justify-between text-[13px] text-suave">Gastos<Cambio v={r.cambioGastos} /></div>
              <div className="mt-1 font-titulo text-[22px] font-bold text-rose-400 num">{pesos(r.gastos)}</div>
              <div className="text-xs text-tenue num">{nombreAnt}: {pesos(r.anterior.gastos)}</div>
            </div>
            <div className="card p-4">
              <div className="flex items-center justify-between text-[13px] text-suave">Ingresos<Cambio v={r.cambioIngresos} bueno="subir" /></div>
              <div className="mt-1 font-titulo text-[22px] font-bold text-emerald-400 num">{pesos(r.ingresos)}</div>
              <div className="text-xs text-tenue num">{nombreAnt}: {pesos(r.anterior.ingresos)}</div>
            </div>
            <div className="card p-4">
              <div className="text-[13px] text-suave">Te quedó</div>
              <div className={`mt-1 font-titulo text-[22px] font-bold num ${r.balance < 0 ? 'text-rose-400' : ''}`}>{pesos(r.balance)}</div>
              <div className="text-xs text-tenue">{r.tasaAhorro !== null ? `${r.tasaAhorro}% de lo que entró` : 'Sin ingresos'}</div>
            </div>
            <div className="card p-4">
              <div className="text-[13px] text-suave">Gasto por día</div>
              <div className="mt-1 font-titulo text-[22px] font-bold num">{pesos(r.promedioDiario)}</div>
              <div className="text-xs text-tenue">promedio en {dias} días</div>
            </div>
          </div>

          {ideas.length > 0 && (
            <section className="card p-5">
              <div className="mb-3 flex items-center gap-2 font-semibold"><Lightbulb className="h-5 w-5 text-amber-400" />En resumen</div>
              <ul className="space-y-2 text-[15px] leading-snug">{ideas.map((t) => <li key={t} className="flex gap-2"><span className="text-acento-400">•</span>{t}</li>)}</ul>
            </section>
          )}

          <section className="card p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-[17px] font-semibold">Por categoría</h2>
              <span className="flex items-center gap-3 text-[11px] text-tenue"><span className="flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-acento-400" />Este mes</span><span className="flex items-center gap-1"><span className="h-2 w-3 rounded-sm bg-tarjeta2" />{capital(nombreAnt.slice(0, 3))}</span></span>
            </div>
            <ul className="space-y-3.5">
              {r.categorias.map((c) => (
                <li key={c.nombre}>
                  <div className="mb-1 flex items-center gap-2 text-[15px]">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: c.color }} />
                    <span className="min-w-0 flex-1 truncate font-medium">{c.nombre}</span>
                    <Cambio v={c.cambio} />
                    <span className="w-24 text-right font-semibold num">{pesos(c.actual)}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-tarjeta2/60"><div className="h-full rounded-full" style={{ width: `${(c.actual / maxCat) * 100}%`, background: c.color }} /></div>
                  <div className="mt-0.5 h-1 overflow-hidden rounded-full"><div className="h-full rounded-full bg-tarjeta2" style={{ width: `${(c.anterior / maxCat) * 100}%` }} /></div>
                </li>
              ))}
            </ul>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 text-[17px] font-semibold">Los gastos más grandes</h2>
            <ul className="space-y-2">
              {r.mayores.map((m, i) => {
                const c = categorias.find((x) => x.id === m.categoria_id);
                return (
                  <li key={m.id} className="flex items-center gap-3 rounded-2xl bg-tarjeta2/50 px-3 py-2.5">
                    <span className="grid h-7 w-7 place-items-center rounded-full bg-tarjeta text-xs font-bold text-suave">{i + 1}</span>
                    <div className="min-w-0 flex-1"><div className="truncate font-medium">{m.descripcion || c?.nombre || 'Gasto'}</div><div className="text-[13px] text-suave">{fechaCorta(m.fecha)}{c ? ` · ${c.nombre}` : ''}</div></div>
                    <span className="font-semibold num">{pesos(m.monto)}</span>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>
      )}
    </>
  );
}
