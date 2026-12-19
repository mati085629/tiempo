import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Loader2, Send, Sparkles, Trash2 } from 'lucide-react';
import { useLocation, useNavigate } from 'react-router-dom';
import { avisarCambio, useTabla } from '../lib/datos';
import { supabase } from '../lib/supabase';
import { hoyIso } from '../lib/fechas';
import { describir, ejecutar, type AccionIA } from '../lib/accionesIA';
import type { MensajeIA } from '../lib/tipos';

const SUGERENCIAS = ['Organiza mi día', '¿Cómo voy con el presupuesto?', '¿Qué tengo esta semana?', 'Agrega gym lunes a viernes de 5 a 6:30'];

/** Markdown mínimo: **negrita** y listas. */
function Texto({ t }: { t: string }) {
  return (
    <div className="space-y-1.5 text-[15px] leading-relaxed">
      {t.split('\n').map((linea, i) => {
        const lista = /^\s*[-*]\s+/.test(linea);
        const partes = linea.replace(/^\s*[-*]\s+/, '').split(/(\*\*[^*]+\*\*)/g).map((p, j) => (p.startsWith('**') ? <b key={j}>{p.slice(2, -2)}</b> : p));
        if (lista) return <div key={i} className="flex gap-2 pl-1"><span>•</span><span>{partes}</span></div>;
        return linea.trim() ? <p key={i}>{partes}</p> : null;
      })}
    </div>
  );
}

export default function IA() {
  const { filas } = useTabla<MensajeIA>('ia_mensajes', { orden: ['creado', true] });
  const [texto, setTexto] = useState('');
  const [pensando, setPensando] = useState(false);
  const [pendiente, setPendiente] = useState<string | null>(null);
  const [acciones, setAcciones] = useState<AccionIA[]>([]);
  const [error, setError] = useState<string | null>(null);
  const fin = useRef<HTMLDivElement>(null);

  // Si llega una pregunta desde Inicio, la manda una sola vez.
  const loc = useLocation();
  const nav = useNavigate();
  useEffect(() => {
    const m = (loc.state as { mensaje?: string } | null)?.mensaje;
    if (m) { nav('/ia', { replace: true, state: null }); enviar(m); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => { fin.current?.scrollIntoView({ behavior: 'smooth' }); }, [filas.length, pensando]);

  async function enviar(msg: string) {
    if (!msg.trim() || pensando) return;
    setTexto(''); setError(null); setPendiente(msg); setPensando(true); setAcciones([]);
    const { data, error: err } = await supabase.functions.invoke('tiempo-ia', { body: { mensaje: msg, hoy: hoyIso() } });
    setPensando(false); setPendiente(null);
    if (err || data?.error) {
      let detalle = data?.error ?? err?.message ?? '';
      const ctx = (err as { context?: Response } | null)?.context;
      if (ctx && typeof ctx.text === 'function') {
        const t = await ctx.text().catch(() => '');
        detalle = `${ctx.status} ${t || detalle}`.trim();
      }
      if (/ocupado|503|high demand|UNAVAILABLE/i.test(detalle)) { setError('Gemini está muy ocupado en este momento. Intenta de nuevo en un minuto.'); return; }
      setError(`El asistente no respondió. Detalle: ${detalle || 'sin detalle'}`);
      return;
    }
    setAcciones(data.acciones ?? []);
    avisarCambio('ia_mensajes');
  }

  async function confirmar() {
    try { await ejecutar(acciones); setAcciones([]); } catch (e) { alert(`No se pudo: ${(e as Error).message}`); }
  }

  async function limpiar() {
    if (!confirm('¿Borrar toda la conversación?')) return;
    await supabase.from('tiempo_ia_mensajes').delete().not('id', 'is', null);
    avisarCambio('ia_mensajes');
  }

  return (
    <div className="flex min-h-[calc(100dvh-14rem)] flex-col">
      <div className="mb-4 flex items-center gap-3">
        <span className="grid h-11 w-11 place-items-center rounded-2xl bg-acento-500 text-sobre"><Sparkles className="h-6 w-6" /></span>
        <div className="flex-1"><h1 className="text-xl font-bold">Asistente IA</h1><p className="text-sm text-suave">Organiza tu horario, tareas y recordatorios, solo pídelo</p></div>
        {filas.length > 0 && <button onClick={limpiar} className="btn-icono" aria-label="Borrar conversación"><Trash2 className="h-5 w-5" /></button>}
      </div>

      <div className="flex-1 space-y-4">
        {!filas.length && !pendiente && (
          <div className="card p-5 text-suave">Pregúntame por tu día, tu presupuesto o pídeme que cree clases, tareas, recordatorios o gastos.</div>
        )}
        {filas.map((m) => (
          <div key={m.id} className={m.rol === 'usuario' ? 'ml-10 rounded-2xl rounded-br-md bg-acento-500 px-4 py-3 text-sobre' : 'card mr-4 px-4 py-3'}>
            {m.rol === 'usuario' ? m.contenido : <Texto t={m.contenido} />}
          </div>
        ))}
        {pendiente && <div className="ml-10 rounded-2xl rounded-br-md bg-acento-500 px-4 py-3 text-sobre">{pendiente}</div>}
        {pensando && <div className="flex items-center gap-2 text-suave"><Loader2 className="h-4 w-4 animate-spin" />Pensando…</div>}
        {acciones.length > 0 && (
          <div className="card border-acento-500/60 p-4">
            <div className="mb-2 font-semibold">¿Lo hago?</div>
            <ul className="mb-3 space-y-1 text-[15px] text-suave">{acciones.map((a, i) => <li key={i}>• {describir(a)}</li>)}</ul>
            <div className="flex gap-2">
              <button onClick={confirmar} className="btn-primario flex-1"><Check className="h-4 w-4" />Sí, hazlo</button>
              <button onClick={() => setAcciones([])} className="btn-secundario">No</button>
            </div>
          </div>
        )}
        {error && <p className="text-sm text-red-400">{error}</p>}
        <div ref={fin} />
      </div>

      <div className="-mx-4 mt-4 flex gap-2 overflow-x-auto px-4 pb-2">
        {SUGERENCIAS.map((s) => <button key={s} onClick={() => enviar(s)} className="chip shrink-0">{s}</button>)}
      </div>
      <form onSubmit={(e: FormEvent) => { e.preventDefault(); enviar(texto); }} className="flex gap-2">
        <input className="input !rounded-full !py-3 text-[16px]" placeholder="Dime qué agregar o pregúntame" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button disabled={pensando} className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-acento-500 text-sobre disabled:opacity-50"><Send className="h-5 w-5" /></button>
      </form>
    </div>
  );
}
