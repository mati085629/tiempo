import { useState } from 'react';
import { ChevronUp, Circle, Flame, Plus, Trophy } from 'lucide-react';
import { Barra, Cargando, Chips, Hoja, Tarjeta, TituloTarjeta, Vacio } from '../components/ui';
import { BarrasPct } from '../components/graficos';
import { FormHabito } from '../components/formularios';
import { TarjetaHabito } from '../components/TarjetaHabito';
import { useTabla } from '../lib/datos';
import { DIAS_LETRA, DIAS_CORTOS, iso, sumarDias } from '../lib/fechas';
import { racha, tocaHoy } from '../lib/habitos';
import type { Habito, RegistroHabito } from '../lib/tipos';

const MOMENTOS: { v: Habito['momento']; t: string }[] = [
  { v: 'manana', t: 'Mañana' }, { v: 'tarde', t: 'Tarde' }, { v: 'noche', t: 'Noche' }, { v: 'cualquiera', t: 'Cualquier momento' },
];

export default function Habitos() {
  const hoy = new Date();
  const [dia, setDia] = useState(iso(hoy));
  const fecha = new Date(`${dia}T12:00:00`);
  const { filas: habitos, cargando } = useTabla<Habito>('habitos', { orden: ['orden', true] });
  const desde = iso(sumarDias(hoy, -400));
  const { filas: regs } = useTabla<RegistroHabito>('habitos_registros', { filtro: (q) => q.gte('fecha', desde), deps: [desde] });
  const [filtro, setFiltro] = useState<'activos' | 'pausados' | 'todos'>('activos');
  const [form, setForm] = useState(false);
  const [editar, setEditar] = useState<Habito | null>(null);
  const [rachas, setRachas] = useState(false);
  const [cerrados, setCerrados] = useState<Record<string, boolean>>({});

  const semana = Array.from({ length: 7 }, (_, i) => sumarDias(hoy, i - 6));
  const delDia = habitos.filter((h) => tocaHoy(h, fecha));
  const hechosDia = delDia.filter((h) => regs.some((r) => r.habito_id === h.id && r.fecha === dia)).length;
  const lista = habitos.filter((h) => filtro === 'todos' || (filtro === 'pausados' ? h.pausado : !h.pausado && (filtro !== 'activos' || h.dias.includes(fecha.getDay()))));

  const pctDia = (d: Date) => {
    const tocan = habitos.filter((h) => tocaHoy(h, d));
    if (!tocan.length) return 0;
    return Math.round((tocan.filter((h) => regs.some((r) => r.habito_id === h.id && r.fecha === iso(d))).length / tocan.length) * 100);
  };

  return (
    <>
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-[32px] font-bold">Hábitos</h1>
        <div className="flex gap-2">
          <button onClick={() => setRachas(true)} className="grid h-11 w-11 place-items-center rounded-full border border-borde bg-tarjeta" aria-label="Rachas"><Trophy className="h-5 w-5" /></button>
          <button onClick={() => { setEditar(null); setForm(true); }} className="btn-primario"><Plus className="h-4 w-4" />Hábito</button>
        </div>
      </div>
      <div className="mb-4 flex justify-between">
        {semana.map((d) => {
          const sel = iso(d) === dia;
          return (
            <button key={iso(d)} onClick={() => setDia(iso(d))} className="flex flex-col items-center gap-2">
              <span className="text-sm text-suave">{DIAS_LETRA[d.getDay()]}</span>
              <span className={`grid h-11 w-11 place-items-center rounded-full text-lg font-semibold ${sel ? 'bg-acento-500 text-sobre ring-4 ring-acento-500/30' : 'bg-tarjeta2'}`}>{d.getDate()}</span>
            </button>
          );
        })}
      </div>
      <Tarjeta className="mb-4 !py-4">
        <div className="mb-3 flex justify-between"><span className="text-lg font-medium">{dia === iso(hoy) ? 'Hoy' : DIAS_CORTOS[fecha.getDay()] + ' ' + fecha.getDate()}</span><span className="text-suave">{hechosDia} de {delDia.length} completados</span></div>
        <Barra valor={delDia.length ? (hechosDia / delDia.length) * 100 : 0} color="bg-acento-500" />
      </Tarjeta>
      <div className="mb-4"><Chips valor={filtro} cambiar={setFiltro} opciones={[{ v: 'activos', t: 'Activos' }, { v: 'pausados', t: 'Pausados' }, { v: 'todos', t: 'Todos' }]} /></div>

      {cargando ? <Cargando /> : !lista.length ? (
        <Vacio icono={Flame} titulo={filtro === 'pausados' ? 'Nada pausado' : 'Sin hábitos para este día'} texto="Crea un hábito y márcalo cada día que lo cumplas." />
      ) : (
        <div className="space-y-4">
          {MOMENTOS.map((m) => {
            const grupo = lista.filter((h) => h.momento === m.v);
            if (!grupo.length) return null;
            const hechos = grupo.filter((h) => regs.some((r) => r.habito_id === h.id && r.fecha === dia)).length;
            return (
              <div key={m.v} className="card p-3">
                <button onClick={() => setCerrados({ ...cerrados, [m.v]: !cerrados[m.v] })} className="flex w-full items-center gap-2 px-2 py-2">
                  <Circle className="h-5 w-5 text-suave" /><span className="flex-1 text-left text-lg font-medium">{m.t}</span>
                  <span className="text-suave">{hechos}/{grupo.length}</span><ChevronUp className={`h-5 w-5 text-suave transition ${cerrados[m.v] ? 'rotate-180' : ''}`} />
                </button>
                {!cerrados[m.v] && (
                  <div className="mt-2 space-y-3">
                    {grupo.map((h) => {
                      const r = regs.find((x) => x.habito_id === h.id && x.fecha === dia);
                      return <TarjetaHabito key={h.id} h={h} hecho={!!r} registroId={r?.id} fecha={dia} editar={(x) => { setEditar(x); setForm(true); }} />;
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <Tarjeta className="mt-4">
        <TituloTarjeta titulo="Cumplimiento · últimos 7 días" />
        <BarrasPct etiquetas={semana.map((d) => DIAS_CORTOS[d.getDay()])} valores={semana.map(pctDia)} />
      </Tarjeta>

      <FormHabito abierta={form} cerrar={() => setForm(false)} editar={editar} />
      <Hoja abierta={rachas} cerrar={() => setRachas(false)} titulo="Rachas" sub="Días seguidos cumpliendo cada hábito">
        <ul className="space-y-3">
          {habitos.map((h) => (
            <li key={h.id} className="flex items-center gap-3">
              <span className="h-3 w-3 rounded-full" style={{ background: h.color }} />
              <span className="flex-1">{h.nombre}</span>
              <span className="flex items-center gap-1 font-semibold"><Flame className="h-4 w-4 text-orange-400" />{racha(h, regs)}</span>
            </li>
          ))}
        </ul>
      </Hoja>
    </>
  );
}
