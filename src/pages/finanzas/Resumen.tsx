import { Link } from 'react-router-dom';
import { ArrowLeftRight, Calendar, CreditCard, History, PiggyBank, ReceiptText, Tags, Target, TrendingDown, TrendingUp, Wallet } from 'lucide-react';
import { Encabezado, Tarjeta, TarjetaMonto, TituloTarjeta } from '../../components/ui';
import { BarrasDobles, DonaConLeyenda } from '../../components/graficos';
import { useTabla } from '../../lib/datos';
import { diasDelMes, finMes, inicioMes, iso } from '../../lib/fechas';
import { gastoPorCategoria, porDia, totales } from '../../lib/finanzas';
import { pesos } from '../../lib/formato';
import type { Categoria, Movimiento } from '../../lib/tipos';

export function useMovimientosMes(mes: Date) {
  const desde = iso(inicioMes(mes)), hasta = iso(finMes(mes));
  return useTabla<Movimiento>('movimientos', { filtro: (q) => q.gte('fecha', desde).lte('fecha', hasta), orden: ['fecha', false], deps: [desde] });
}

export function ResumenMes({ movs, mes }: { movs: Movimiento[]; mes: Date }) {
  const { filas: categorias } = useTabla<Categoria>('categorias');
  const t = totales(movs);
  const dias = diasDelMes(mes);
  const pd = porDia(movs, dias);
  return (
    <div className="space-y-4">
      <TarjetaMonto icono={TrendingUp} titulo="Ingresos" valor={pesos(t.ingresos)} tono="verde" />
      <TarjetaMonto icono={TrendingDown} titulo="Gastos" valor={pesos(t.gastos)} tono="rojo" />
      <TarjetaMonto icono={Wallet} titulo="Balance neto" valor={pesos(t.balance)} tono="neutro" colorValor={t.balance >= 0 ? 'text-emerald-400' : 'text-red-400'} />
      <Tarjeta><TituloTarjeta titulo="Gasto por categoría" /><DonaConLeyenda porciones={gastoPorCategoria(movs, categorias)} /></Tarjeta>
      <Tarjeta>
        <TituloTarjeta titulo="Ingresos vs gastos por día" />
        <BarrasDobles finas etiquetas={Array.from({ length: dias }, (_, i) => String(i + 1))} ingresos={pd.ingresos} gastos={pd.gastos} />
      </Tarjeta>
    </div>
  );
}

const accesos = [
  { a: '/finanzas/movimientos', t: 'Movimientos', i: ArrowLeftRight },
  { a: '/finanzas/presupuesto', t: 'Presupuesto', i: Target },
  { a: '/finanzas/fijos', t: 'Gastos fijos', i: ReceiptText },
  { a: '/finanzas/historial', t: 'Historial', i: History },
  { a: '/finanzas/metas', t: 'Metas', i: PiggyBank },
  { a: '/finanzas/cuentas', t: 'Cuentas', i: CreditCard },
  { a: '/finanzas/categorias', t: 'Categorías', i: Tags },
  { a: '/agenda', t: 'Calendario', i: Calendar },
];

export default function Finanzas() {
  const hoy = new Date();
  const { filas } = useMovimientosMes(hoy);
  return (
    <>
      <Encabezado icono={Wallet} titulo="Finanzas" sub="Resumen del mes actual." />
      <ResumenMes movs={filas} mes={hoy} />
      <div className="mt-4 grid grid-cols-2 gap-3">
        {accesos.map(({ a, t, i: I }) => (
          <Link key={a} to={a} className="card flex flex-col items-center gap-3 py-6 font-medium transition hover:border-morado-500">
            <span className="grid h-12 w-12 place-items-center rounded-xl bg-morado-500/15 text-morado-400"><I className="h-6 w-6" /></span>{t}
          </Link>
        ))}
      </div>
    </>
  );
}
