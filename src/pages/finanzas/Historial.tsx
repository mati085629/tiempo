import { useMemo, useState } from 'react';
import { ChevronRight, History, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { Cargando, Chips, Encabezado, Hoja, Tarjeta, TarjetaMonto, TituloTarjeta } from '../../components/ui';
import { BarrasDobles, DonaConLeyenda } from '../../components/graficos';
import { useTabla } from '../../lib/datos';
import { MESES_CORTOS, deIso, inicioMes, iso, nombreMes } from '../../lib/fechas';
import { gastoPorCategoria, totales } from '../../lib/finanzas';
import { pesos, pesosConSigno } from '../../lib/formato';
import type { Categoria, Movimiento } from '../../lib/tipos';
import { ResumenMes } from './Resumen';

type Rango = '1' | '3' | '6' | '12' | 'todo';

export default function Historial() {
  const [rango, setRango] = useState<Rango>('6');
  const hoy = new Date();
  const desde = rango === 'todo' ? '1900-01-01' : iso(new Date(hoy.getFullYear(), hoy.getMonth() - Number(rango) + 1, 1));
  const { filas: movs, cargando } = useTabla<Movimiento>('movimientos', { filtro: (q) => q.gte('fecha', desde), orden: ['fecha', false], deps: [desde] });
  const { filas: categorias } = useTabla<Categoria>('categorias');
  const [abierto, setAbierto] = useState<string | null>(null);

  const meses = useMemo(() => {
    const m = new Map<string, Movimiento[]>();
    for (const x of movs) { const k = x.fecha.slice(0, 7); m.set(k, [...(m.get(k) ?? []), x]); }
    return [...m.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [movs]);
  const t = totales(movs);
  const graf = [...meses].reverse();

  return (
    <>
      <Encabezado icono={History} titulo="Historial" sub="Consolidado y detalle de tus finanzas, mes a mes." />
      <div className="mb-4"><Chips valor={rango} cambiar={setRango} opciones={[{ v: '1', t: '1 mes' }, { v: '3', t: '3 meses' }, { v: '6', t: '6 meses' }, { v: '12', t: '1 año' }, { v: 'todo', t: 'Todo' }]} /></div>
      {cargando ? <Cargando /> : (
        <div className="space-y-4">
          <TarjetaMonto icono={TrendingUp} titulo="Ingresos" valor={pesos(t.ingresos)} tono="verde" />
          <TarjetaMonto icono={TrendingDown} titulo="Gastos" valor={pesos(t.gastos)} tono="rojo" />
          <TarjetaMonto icono={Wallet} titulo="Balance neto" valor={pesos(t.balance)} tono="neutro" colorValor={t.balance >= 0 ? 'text-emerald-400' : 'text-red-400'}
            pie={`${movs.length} movimientos en ${meses.length} ${meses.length === 1 ? 'mes' : 'meses'}`} />
          <Tarjeta><TituloTarjeta titulo="Gasto por categoría" /><DonaConLeyenda porciones={gastoPorCategoria(movs, categorias)} /></Tarjeta>
          {graf.length > 0 && (
            <Tarjeta>
              <TituloTarjeta titulo="Ingresos vs gastos por mes" />
              <BarrasDobles etiquetas={graf.map(([k]) => `${MESES_CORTOS[Number(k.slice(5)) - 1]} ${k.slice(2, 4)}`)}
                ingresos={graf.map(([, l]) => totales(l).ingresos)} gastos={graf.map(([, l]) => totales(l).gastos)} />
            </Tarjeta>
          )}
          <div className="etiqueta pt-2">Mes a mes</div>
          {meses.map(([k, l]) => {
            const tt = totales(l);
            return (
              <button key={k} onClick={() => setAbierto(k)} className="card flex w-full items-center gap-3 p-5 text-left">
                <div className="flex-1">
                  <div className="text-lg font-semibold">{nombreMes(deIso(`${k}-01`))}</div>
                  <div className="text-sm text-suave">{l.length} movimiento{l.length === 1 ? '' : 's'} · Ver el mes completo</div>
                </div>
                <div className="text-right num">
                  <div className="font-semibold text-red-400">-{pesos(tt.gastos)}</div>
                  {tt.ingresos > 0 && <div className="text-sm text-emerald-400">+{pesos(tt.ingresos)}</div>}
                </div>
                <ChevronRight className="h-5 w-5 text-suave" />
              </button>
            );
          })}
        </div>
      )}
      {abierto && (() => {
        const l = meses.find(([k]) => k === abierto)?.[1] ?? [];
        const mes = inicioMes(deIso(`${abierto}-01`));
        return (
          <Hoja abierta cerrar={() => setAbierto(null)} titulo={nombreMes(mes)} sub="Resumen completo del mes">
            <ResumenMes movs={l} mes={mes} />
            <h3 className="mb-2 mt-6 font-semibold">Movimientos del mes</h3>
            <ul className="divide-y divide-borde">
              {[...l].sort((a, b) => b.fecha.localeCompare(a.fecha)).map((m) => (
                <li key={m.id} className="flex items-center gap-3 py-2.5">
                  <span className="w-6 text-sm text-tenue">{m.fecha.slice(8)}</span>
                  <span className="flex-1 truncate">{m.descripcion || categorias.find((c) => c.id === m.categoria_id)?.nombre}</span>
                  <span className={`font-medium num ${m.tipo === 'ingreso' ? 'text-emerald-400' : ''}`}>{pesosConSigno(m.monto, m.tipo)}</span>
                </li>
              ))}
            </ul>
          </Hoja>
        );
      })()}
    </>
  );
}
