import { useMemo, useState } from 'react';
import { Plus, Repeat, Target, Trash2, TrendingDown } from 'lucide-react';
import { Barra, Cargando, Dato, Encabezado, Segmentado, Tarjeta, Vacio } from '../../components/ui';
import { FormPresupuesto } from '../../components/formularios';
import { borrar, conAviso, useTabla } from '../../lib/datos';
import { inicioMes, iso, nombreMes, rango, semanasDelMes } from '../../lib/fechas';
import { pesos } from '../../lib/formato';
import { proyeccionMes, semanaCategoria, semanaDe } from '../../lib/presupuesto';
import type { Categoria, Presupuesto as P } from '../../lib/tipos';
import { useMovimientosMes } from './Resumen';
import { alertasPresupuesto } from '../../lib/finanzas';
import { AlertasPresupuesto } from '../../components/AlertasPresupuesto';

function colorUso(p: number) {
  return p >= 100 ? 'bg-red-500' : p >= 70 ? 'bg-amber-400' : 'bg-emerald-500';
}
function textoUso(p: number) {
  return p >= 100 ? 'text-red-400' : p >= 70 ? 'text-amber-400' : 'text-emerald-400';
}

export default function Presupuesto() {
  const hoy = new Date();
  const mesIso = iso(inicioMes(hoy));
  const { filas: presupuestos, cargando } = useTabla<P>('presupuestos', { filtro: (q) => q.eq('mes', mesIso), deps: [mesIso] });
  const { filas: categorias } = useTabla<Categoria>('categorias');
  const { filas: movs } = useMovimientosMes(hoy);
  const [vista, setVista] = useState<'mensual' | 'semanal'>('mensual');
  const semanas = useMemo(() => semanasDelMes(hoy), [mesIso]); // eslint-disable-line react-hooks/exhaustive-deps
  const semanaHoy = Math.max(0, semanaDe(iso(hoy), semanas));
  const [semana, setSemana] = useState(semanaHoy);
  const [form, setForm] = useState(false);

  const ids = new Set(presupuestos.map((p) => p.categoria_id));
  const gastos = movs.filter((m) => m.tipo === 'gasto' && m.categoria_id && ids.has(m.categoria_id));
  const gastado = gastos.reduce((s, m) => s + Number(m.monto), 0);
  const total = presupuestos.reduce((s, p) => s + Number(p.monto), 0);
  const pr = proyeccionMes(gastado, total, hoy);

  const filas = presupuestos.map((p) => {
    const cat = categorias.find((c) => c.id === p.categoria_id);
    const porSemana = semanas.map(() => 0);
    let delMes = 0;
    for (const m of gastos) if (m.categoria_id === p.categoria_id) {
      delMes += Number(m.monto);
      const i = semanaDe(m.fecha, semanas);
      if (i >= 0) porSemana[i] += Number(m.monto);
    }
    return { p, cat, delMes, sem: semanaCategoria(Number(p.monto), semanas.length, porSemana, semana) };
  }).sort((a, b) => (a.cat?.nombre ?? '').localeCompare(b.cat?.nombre ?? ''));

  const semTot = filas.reduce((s, f) => ({ disp: s.disp + f.sem.disponible, gast: s.gast + f.sem.gastado }), { disp: 0, gast: 0 });
  const quitar = conAviso(async (id: string, nombre: string) => { if (confirm(`¿Quitar ${nombre} del presupuesto?`)) await borrar('presupuestos', id); });

  return (
    <>
      <Encabezado icono={Target} titulo="Presupuesto" sub={nombreMes(hoy)}
        accion={<button onClick={() => setForm(true)} className="btn-primario"><Plus className="h-4 w-4" />Definir</button>} />
      {cargando ? <Cargando /> : !presupuestos.length ? (
        <Vacio icono={Target} titulo="Sin presupuesto este mes" texto="Define cuánto planeas gastar en cada categoría." accion={<button onClick={() => setForm(true)} className="btn-primario">Definir presupuesto</button>} />
      ) : (
        <div className="space-y-4">
          <AlertasPresupuesto alertas={alertasPresupuesto(presupuestos, movs, categorias)} enlace={false} />
          <Tarjeta>
            <div className="flex justify-between">
              <div>
                <div className="etiqueta !tracking-wider">Gastado en total</div>
                <div className="mt-1 font-titulo text-[28px] font-bold num">{pesos(gastado)}</div>
                <div className="text-sm text-suave">de {pesos(total)}</div>
              </div>
              <div className="text-right">
                <div className="etiqueta !tracking-wider">Te queda</div>
                <div className={`mt-1 font-titulo text-[28px] font-bold num ${pr.teQueda >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{pesos(pr.teQueda)}</div>
                <div className="text-sm text-suave">{pr.usadoPct}% usado</div>
              </div>
            </div>
            <Barra valor={pr.usadoPct} color={colorUso(pr.usadoPct)} className="mt-4" />
            <div className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-xl border border-borde p-3">
                <div className="flex items-center gap-1 text-sm text-suave"><TrendingDown className="h-4 w-4 text-emerald-400" />Proyección al cierre</div>
                <div className="mt-1 text-lg font-semibold num">{pesos(pr.proyeccion)}</div>
              </div>
              <div className="rounded-xl border border-borde p-3">
                <div className="text-sm text-suave">Margen estimado</div>
                <div className={`mt-1 text-lg font-semibold num ${pr.margen >= 0 ? 'text-emerald-400' : 'text-red-400'}`}>{pesos(pr.margen)}</div>
              </div>
            </div>
            {pr.diasRestantes > 0 && <p className="mt-3 text-sm text-suave">Puedes gastar {pesos(pr.porDia)} por día en los {pr.diasRestantes} días que quedan.</p>}
          </Tarjeta>

          <Segmentado valor={vista} cambiar={setVista} opciones={[{ v: 'mensual', t: 'Mensual' }, { v: 'semanal', t: 'Semanal' }]} />

          {vista === 'semanal' && (
            <>
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4">
                {semanas.map((_, i) => (
                  <button key={i} onClick={() => setSemana(i)} className={`shrink-0 ${semana === i ? 'chip-activo' : 'chip'}`}>Semana {i + 1}</button>
                ))}
              </div>
              <p className="text-[15px] text-suave">{rango(semanas[semana].inicio, semanas[semana].fin)} · lo que no gastes se suma a la semana siguiente</p>
              <div className="grid grid-cols-3 gap-2">
                <Dato etiqueta="Disponible" valor={pesos(semTot.disp)} />
                <Dato etiqueta="Gastado" valor={pesos(semTot.gast)} />
                <Dato etiqueta="Te queda" valor={pesos(semTot.disp - semTot.gast)} color={semTot.disp - semTot.gast >= 0 ? 'text-emerald-400' : 'text-red-400'} />
              </div>
            </>
          )}

          {filas.map(({ p, cat, delMes, sem }) => {
            const uso = vista === 'mensual' ? (p.monto > 0 ? Math.round((delMes / p.monto) * 100) : 0) : (sem.disponible > 0 ? Math.round((sem.gastado / sem.disponible) * 100) : sem.gastado > 0 ? 100 : 0);
            return (
              <Tarjeta key={p.id}>
                <div className="flex items-center gap-2">
                  <span className="flex-1 text-lg font-medium">{cat?.nombre ?? 'Categoría borrada'}</span>
                  <span className={`font-semibold ${textoUso(uso)}`}>{uso}%</span>
                  {vista === 'mensual' && <button onClick={() => quitar(p.id, cat?.nombre ?? '')} className="btn-icono !h-8 !w-8" aria-label="Quitar"><Trash2 className="h-4 w-4" /></button>}
                </div>
                <Barra valor={uso} color={colorUso(uso)} className="mt-3" />
                {vista === 'mensual' ? (
                  <div className="mt-3 flex justify-between text-[15px] text-suave">
                    <span>Gastado: <b className="text-texto num">{pesos(delMes)}</b></span>
                    <span>Planeado: <b className="text-texto num">{pesos(p.monto)}</b></span>
                  </div>
                ) : (
                  <>
                    <div className="mt-3 flex justify-between text-[15px] text-suave">
                      <span>Gastado: <b className="text-texto num">{pesos(sem.gastado)}</b></span>
                      <span>Disponible: <b className="text-texto num">{pesos(sem.disponible)}</b></span>
                    </div>
                    <div className="mt-2 flex items-center gap-1.5 text-sm text-suave">
                      <Repeat className="h-3.5 w-3.5" />Base {pesos(sem.base)} · Arrastre
                      <span className={sem.arrastre >= 0 ? 'text-emerald-400' : 'text-red-400'}>{sem.arrastre >= 0 ? '+' : ''}{pesos(sem.arrastre)}</span>
                    </div>
                  </>
                )}
              </Tarjeta>
            );
          })}
        </div>
      )}
      <FormPresupuesto abierta={form} cerrar={() => setForm(false)} mes={hoy} />
    </>
  );
}
