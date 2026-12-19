import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { BellOff, BellRing, CheckCircle2, Laptop, Loader2, Send, Share, Smartphone, SquarePlus, Trash2 } from 'lucide-react';
import { supabase } from '../lib/supabase';
import { avisarCambio, useTabla } from '../lib/datos';
import { activarPush, desactivarPush, esIOS, instalada, probarPush, soportaPush, suscripcionActual } from '../lib/push';
import { AJUSTES_BASE, TEXTOS_AJUSTES, type Ajustes } from '../lib/notificaciones';

interface Dispositivo { id: string; endpoint: string; dispositivo: string | null; creado: string }

function Interruptor({ on, cambiar }: { on: boolean; cambiar: () => void }) {
  return (
    <button type="button" onClick={cambiar} role="switch" aria-checked={on}
      className={`relative h-7 w-12 shrink-0 rounded-full transition ${on ? 'bg-gradient-to-r from-acento-400 to-cielo' : 'bg-tarjeta2 ring-1 ring-borde'}`}>
      <span className={`absolute top-1 h-5 w-5 rounded-full bg-white shadow transition-all ${on ? 'left-6' : 'left-1'}`} />
    </button>
  );
}

export function Notificaciones() {
  const [activo, setActivo] = useState<boolean | null>(null);
  const [endpoint, setEndpoint] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [msg, setMsg] = useState<{ t: string; ok: boolean } | null>(null);
  const { filas: dispositivos } = useTabla<Dispositivo>('push_suscripciones', { orden: ['creado', true] });
  const { filas: filasAjustes } = useTabla<{ id: string; ajustes: Partial<Ajustes> }>('notif_ajustes');
  const ajustes: Ajustes = { ...AJUSTES_BASE, ...(filasAjustes[0]?.ajustes ?? {}) };

  const leer = async () => { const s = await suscripcionActual().catch(() => null); setActivo(!!s); setEndpoint(s?.endpoint ?? null); };
  useEffect(() => { leer(); }, []);

  const hacer = (f: () => Promise<string>) => async () => {
    setOcupado(true); setMsg(null);
    try { setMsg({ t: await f(), ok: true }); } catch (e) { setMsg({ t: (e as Error).message, ok: false }); }
    setOcupado(false); leer(); avisarCambio('push_suscripciones');
  };
  const activar = hacer(async () => { await activarPush(); await probarPush().catch(() => null); return 'Listo. Te mandamos una notificación de prueba.'; });
  const probar = hacer(async () => { const r = await probarPush(); return `Enviada a ${r.ok} de ${r.dispositivos} dispositivo${r.dispositivos === 1 ? '' : 's'}.`; });
  const apagar = hacer(async () => { await desactivarPush(); return 'Notificaciones apagadas en este dispositivo.'; });
  const quitar = async (d: Dispositivo) => {
    await supabase.from('tiempo_push_suscripciones').delete().eq('id', d.id);
    avisarCambio('push_suscripciones'); leer();
  };

  async function guardar(cambio: Partial<Ajustes>) {
    const nuevo = { ...ajustes, ...cambio };
    const { data: u } = await supabase.auth.getUser();
    const { error } = await supabase.from('tiempo_notif_ajustes').upsert({ user_id: u.user?.id, ajustes: nuevo, actualizado: new Date().toISOString() }, { onConflict: 'user_id' });
    if (error) setMsg({ t: error.message, ok: false });
    avisarCambio('notif_ajustes');
  }

  const necesitaInstalar = esIOS() && !instalada();

  return (
    <section className="card overflow-hidden">
      <div className="border-b border-borde/60 bg-gradient-to-br from-acento-400/15 via-transparent to-cielo/10 p-4">
        <div className="flex items-center gap-3">
          <span className={`grid h-11 w-11 place-items-center rounded-2xl ${activo ? 'bg-gradient-to-br from-acento-400 to-cielo text-sobre' : 'bg-tarjeta2 text-suave'}`}>
            {activo ? <BellRing className="h-5 w-5" /> : <BellOff className="h-5 w-5" />}
          </span>
          <div className="min-w-0 flex-1">
            <h2 className="font-titulo text-[16px] font-bold">Notificaciones</h2>
            <p className="text-[13px] text-suave">{activo ? 'Activadas en este dispositivo, aunque la app esté cerrada' : 'Recíbelas aunque la app esté cerrada'}</p>
          </div>
        </div>

        {necesitaInstalar ? (
          <div className="mt-4 rounded-2xl bg-tarjeta2/70 p-3 text-[14px]">
            <p className="font-semibold">En iPhone primero hay que instalar la app:</p>
            <ol className="mt-2 space-y-1.5 text-suave">
              <li className="flex items-center gap-2">1. Abre esta página en <b className="text-texto">Safari</b></li>
              <li className="flex items-center gap-2">2. Toca <Share className="h-4 w-4 text-acento-400" /> <b className="text-texto">Compartir</b></li>
              <li className="flex items-center gap-2">3. Elige <SquarePlus className="h-4 w-4 text-acento-400" /> <b className="text-texto">Agregar a inicio</b></li>
              <li>4. Abre Tiempo desde el ícono y vuelve aquí</li>
            </ol>
          </div>
        ) : !soportaPush() ? (
          <p className="mt-4 rounded-2xl bg-tarjeta2/70 p-3 text-[14px] text-suave">Este navegador no permite notificaciones. Usa Chrome en Android o computador, o Safari en iPhone.</p>
        ) : (
          <div className="mt-4 flex gap-2">
            {activo ? (
              <>
                <button onClick={probar} disabled={ocupado} className="btn-primario flex-1">{ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}Probar</button>
                <button onClick={apagar} disabled={ocupado} className="btn-secundario">Apagar</button>
              </>
            ) : (
              <button onClick={activar} disabled={ocupado || activo === null} className="btn-primario flex-1">{ocupado ? <Loader2 className="h-4 w-4 animate-spin" /> : <BellRing className="h-4 w-4" />}Activar notificaciones</button>
            )}
          </div>
        )}
        {msg && <p className={`mt-3 flex items-start gap-2 text-[13px] ${msg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{msg.ok && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}{msg.t}</p>}
      </div>

      <div className="divide-y divide-borde/50">
        <div className="px-4 pb-1 pt-3 text-[11px] font-bold uppercase tracking-wider text-tenue">Qué te avisamos</div>
        {TEXTOS_AJUSTES.map((x) => (
          <div key={x.k} className="flex items-center gap-3 px-4 py-3">
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-medium">{x.t}</div>
              <div className="text-[12px] text-suave">{x.d}</div>
              {x.hora && ajustes[x.k] && (
                <input type="time" value={ajustes[x.hora] as string} onChange={(e) => e.target.value && guardar({ [x.hora!]: e.target.value })}
                  className="mt-1.5 rounded-lg border border-borde bg-tarjeta2 px-2 py-1 text-[13px]" />
              )}
            </div>
            <Interruptor on={!!ajustes[x.k]} cambiar={() => guardar({ [x.k]: !ajustes[x.k] })} />
          </div>
        ))}
      </div>

      {!!dispositivos.length && (
        <div className="border-t border-borde/60 px-4 py-3">
          <div className="mb-2 text-[11px] font-bold uppercase tracking-wider text-tenue">Dispositivos que reciben avisos</div>
          <ul className="space-y-2">
            {dispositivos.map((d) => {
              const I = /android|iphone/i.test(d.dispositivo ?? '') ? Smartphone : Laptop;
              return (
                <li key={d.id} className="flex items-center gap-3 text-[14px]">
                  <I className="h-4 w-4 text-acento-400" />
                  <span className="flex-1">{d.dispositivo ?? 'Dispositivo'}{d.endpoint === endpoint && <span className="ml-2 rounded-full bg-acento-400/15 px-2 py-0.5 text-[11px] font-semibold text-acento-400">este</span>}</span>
                  <button onClick={() => quitar(d)} className="p-1 text-tenue" aria-label="Quitar dispositivo"><Trash2 className="h-4 w-4" /></button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}

/** Aviso en Inicio para activar las notificaciones (se oculta si ya están activas o si lo cierras). */
export function BannerNotificaciones() {
  const [ver, setVer] = useState(false);
  useEffect(() => {
    if (localStorage.getItem('tiempo-banner-push') || !soportaPush()) return;
    suscripcionActual().then((s) => setVer(!s)).catch(() => {});
  }, []);
  if (!ver) return null;
  return (
    <div className="mb-4 flex items-center gap-3 rounded-2xl border border-acento-400/30 bg-acento-400/10 p-3 animate-entrar">
      <BellRing className="h-5 w-5 shrink-0 text-acento-400" />
      <Link to="/config" className="min-w-0 flex-1 text-[14px]"><b>Activa las notificaciones</b><span className="block text-[12px] text-suave">Clases, tareas, hábitos y gastos, aunque la app esté cerrada</span></Link>
      <button onClick={() => { localStorage.setItem('tiempo-banner-push', '1'); setVer(false); }} className="px-1 text-[12px] text-tenue">Ahora no</button>
    </div>
  );
}
