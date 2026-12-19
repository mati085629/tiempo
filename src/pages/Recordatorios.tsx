import { useState, type FormEvent } from 'react';
import { Bell, Check, Plus, Trash2 } from 'lucide-react';
import { Hoja, Campo, Tarjeta } from '../components/ui';
import { borrar, conAviso, crear, actualizar, useTabla } from '../lib/datos';
import { fechaCorta, hora, hoyIso } from '../lib/fechas';
import { bloquesDelDia } from '../lib/agenda';
import type { Bloque, Recordatorio } from '../lib/tipos';

export default function Recordatorios() {
  const hoy = hoyIso();
  const { filas } = useTabla<Recordatorio>('recordatorios', { filtro: (q) => q.gte('fecha', hoy), orden: ['fecha', true], deps: [hoy] });
  const { filas: bloques } = useTabla<Bloque>('bloques');
  const [form, setForm] = useState(false);
  const [titulo, setTitulo] = useState('');
  const [fecha, setFecha] = useState(hoy);
  const [h, setH] = useState('');
  const clases = bloquesDelDia(bloques, new Date());

  const guardar = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    await crear('recordatorios', { titulo: titulo.trim(), fecha, hora: h || null });
    setTitulo(''); setH(''); setForm(false);
  });
  const alternar = conAviso((r: Recordatorio) => actualizar<Recordatorio>('recordatorios', r.id, { hecho: !r.hecho }));
  const quitar = conAviso((r: Recordatorio) => borrar('recordatorios', r.id));
  const ordenados = [...filas].sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.hora ?? '').localeCompare(b.hora ?? ''));

  return (
    <>
      <div className="mb-5 flex items-center justify-between">
        <h1 className="text-[32px] font-bold">Recordatorios</h1>
        <button onClick={() => setForm(true)} className="btn-primario"><Plus className="h-4 w-4" />Nuevo</button>
      </div>
      <h2 className="font-semibold text-suave">Clases de hoy</h2>
      <p className="mb-3 text-sm text-tenue">Te avisamos {clases[0]?.aviso_min ?? 15} minutos antes de que empiece cada clase (con la app abierta o instalada).</p>
      <div className="space-y-3">
        {clases.map((b) => (
          <div key={b.id} className="card flex items-center gap-4 px-5 py-4">
            <span className="h-3 w-3 rounded-full" style={{ background: b.color }} />
            <div><div className="text-[17px] font-medium">{b.titulo}</div><div className="text-sm text-suave">{hora(b.inicio)} – {hora(b.fin)}{b.lugar ? ` · ${b.lugar}` : ''}</div></div>
          </div>
        ))}
        {!clases.length && <p className="text-suave">Hoy no tienes bloques en el horario.</p>}
      </div>
      <h2 className="mb-3 mt-6 font-semibold text-suave">Próximos</h2>
      <div className="space-y-3">
        {ordenados.map((r) => (
          <Tarjeta key={r.id} className="!p-4">
            <div className="flex items-center gap-3">
              <button onClick={() => alternar(r)} className={`grid h-7 w-7 place-items-center rounded-full border-2 ${r.hecho ? 'border-emerald-500 bg-emerald-500 text-white' : 'border-borde'}`}>{r.hecho && <Check className="h-4 w-4" />}</button>
              <div className="flex-1"><div className={`font-medium ${r.hecho ? 'text-suave line-through' : ''}`}>{r.titulo}</div><div className="text-sm text-suave">{r.fecha === hoy ? 'Hoy' : fechaCorta(r.fecha)}{r.hora ? ` · ${hora(r.hora)}` : ''}</div></div>
              <button onClick={() => quitar(r)} className="btn-icono"><Trash2 className="h-4 w-4" /></button>
            </div>
          </Tarjeta>
        ))}
        {!ordenados.length && <p className="flex items-center gap-2 text-suave"><Bell className="h-4 w-4" />No tienes recordatorios pendientes.</p>}
      </div>
      <Hoja abierta={form} cerrar={() => setForm(false)} titulo="Nuevo recordatorio">
        <form onSubmit={guardar} className="space-y-4">
          <Campo etiqueta="Qué te recuerdo"><input className="input" required autoFocus value={titulo} onChange={(e) => setTitulo(e.target.value)} placeholder="Ej: Pagar la tarjeta" /></Campo>
          <div className="grid grid-cols-2 gap-3">
            <Campo etiqueta="Fecha"><input type="date" className="input" value={fecha} onChange={(e) => setFecha(e.target.value)} /></Campo>
            <Campo etiqueta="Hora"><input type="time" className="input" value={h} onChange={(e) => setH(e.target.value)} /></Campo>
          </div>
          <button className="btn-primario w-full py-3">Guardar</button>
        </form>
      </Hoja>
    </>
  );
}
