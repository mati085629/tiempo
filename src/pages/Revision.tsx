import { useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight, Flame, Lightbulb, Wallet } from 'lucide-react';
import { Tarjeta } from '../components/ui';
import { useTabla } from '../lib/datos';
import { MESES_CORTOS, iso, lunes, sumarDias } from '../lib/fechas';
import { cumplimiento } from '../lib/habitos';
import { gastoPorCategoria, totales } from '../lib/finanzas';
import { pesos } from '../lib/formato';
import type { Categoria, Habito, Movimiento, RegistroHabito, Tarea } from '../lib/tipos';

/** Revisión semanal calculada con tus datos (sin IA, así nunca falla). */
export default function Revision() {
  const [ini, setIni] = useState(() => lunes(new Date()));
  const fin = sumarDias(ini, 6);
  const A = iso(ini), B = iso(fin);
  const { filas: tareas } = useTabla<Tarea>('tareas');
  const { filas: habitos } = useTabla<Habito>('habitos');
  const { filas: regs } = useTabla<RegistroHabito>('habitos_registros', { filtro: (q) => q.gte('fecha', A).lte('fecha', B), deps: [A] });
  const { filas: movs } = useTabla<Movimiento>('movimientos', { filtro: (q) => q.gte('fecha', A).lte('fecha', B), deps: [A] });
  const { filas: cats } = useTabla<Categoria>('categorias');

  const uni = tareas.filter((t) => t.universidad && t.fecha && t.fecha >= A && t.fecha <= B);
  const conFecha = tareas.filter((t) => t.fecha && t.fecha >= A && t.fecha <= B);
  const activos = habitos.filter((h) => !h.pausado);
  const hab = activos.map((h) => ({ h, ...cumplimiento(h, regs, ini, fin < new Date() ? fin : new Date()) }));
  const totP = hab.reduce((s, x) => s + x.programados, 0), totH = hab.reduce((s, x) => s + x.hechos, 0);
  const pct = totP ? Math.round((totH / totP) * 100) : 0;
  const t = totales(movs);
  const topCat = gastoPorCategoria(movs, cats)[0];
  const peorHab = [...hab].filter((x) => x.programados > 0).sort((a, b) => a.hechos / a.programados - b.hechos / b.programados)[0];
  const pendientes = conFecha.filter((x) => x.estado !== 'hecha');

  const ideas: string[] = [];
  if (pendientes.length) ideas.push(`Te quedaron ${pendientes.length} tareas con fecha esta semana sin cerrar. Pásalas a la próxima con fecha nueva.`);
  if (peorHab && peorHab.hechos / peorHab.programados < 0.5) ideas.push(`"${peorHab.h.nombre}" fue el hábito que más costó (${peorHab.hechos} de ${peorHab.programados}). Prueba a ponerlo a una hora fija en tu agenda.`);
  if (topCat) ideas.push(`Donde más gastaste fue ${topCat.nombre}: ${pesos(topCat.valor)}.`);
  if (t.balance < 0) ideas.push(`Gastaste ${pesos(-t.balance)} más de lo que entró esta semana.`);
  if (!ideas.length) ideas.push('Semana tranquila. Sigue registrando para que la revisión tenga más con qué trabajar.');

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-[32px] font-bold leading-tight">Revisión semanal</h1>
          <p className="mt-2 text-[17px] text-suave">Semana del {ini.getDate()} {MESES_CORTOS[ini.getMonth()]} al {fin.getDate()} {MESES_CORTOS[fin.getMonth()]}</p>
        </div>
        <div className="flex gap-1">
          <button onClick={() => setIni(sumarDias(ini, -7))} className="grid h-11 w-11 place-items-center rounded-full border border-borde"><ChevronLeft className="h-5 w-5" /></button>
          <button onClick={() => setIni(sumarDias(ini, 7))} className="grid h-11 w-11 place-items-center rounded-full border border-borde"><ChevronRight className="h-5 w-5" /></button>
        </div>
      </div>
      <Tarjeta>
        <div className="flex items-center gap-2 text-morado-400"><BookOpen className="h-5 w-5" /><span className="text-texto">Universidad</span></div>
        <div className="mt-2 text-2xl font-bold">{uni.filter((x) => x.estado === 'hecha').length} de {uni.length} tareas</div>
        <div className="text-suave">{uni.length ? `${uni.filter((x) => x.estado !== 'hecha').length} pendientes` : 'Sin entregas esta semana'}</div>
      </Tarjeta>
      <Tarjeta>
        <div className="flex items-center gap-2 text-orange-400"><Flame className="h-5 w-5" /><span className="text-texto">Hábitos</span></div>
        <div className="mt-2 text-2xl font-bold">{pct}%</div>
        <div className="text-suave">Cumplimiento promedio</div>
      </Tarjeta>
      <Tarjeta>
        <div className="flex items-center gap-2 text-emerald-400"><Wallet className="h-5 w-5" /><span className="text-texto">Finanzas</span></div>
        <div className="mt-2 text-2xl font-bold num">{pesos(t.gastos)}</div>
        <div className="text-suave">{movs.length} movimientos{t.ingresos ? ` · ingresos ${pesos(t.ingresos)}` : ''}</div>
      </Tarjeta>
      <Tarjeta>
        <div className="mb-3 flex items-center gap-2 text-amber-400"><Lightbulb className="h-5 w-5" /><span className="text-lg font-semibold text-texto">Para la próxima semana</span></div>
        <ul className="space-y-2 text-[15px]">{ideas.map((i) => <li key={i} className="flex gap-2"><span className="text-morado-400">•</span>{i}</li>)}</ul>
      </Tarjeta>
    </div>
  );
}
