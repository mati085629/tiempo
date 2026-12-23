// Fuente de la función de Supabase `tiempo-push` (notificaciones con la app cerrada).
// No se edita supabase/functions/tiempo-push/index.ts a mano: se arma con `npm run armar-push`,
// que junta este archivo con lo que usa de src/lib en un solo archivo para pegar en Supabase.
//
// Qué hace:
//  - { accion: 'clave' }   → devuelve la clave pública para suscribir el celular (la crea la primera vez).
//  - { accion: 'probar' }  → manda una notificación de prueba a los dispositivos del usuario que llama.
//  - { accion: 'revisar' } → (lo llama pg_cron cada 5 min) registra los correos nuevos de Bancolombia y manda los avisos de todos los usuarios.
// Necesita "Verify JWT" apagado, porque el cron la llama solo con la clave publicable.
// No necesita secretos nuevos: usa la clave de servicio que Supabase ya le da a cada función.
import webpush from 'npm:web-push@3.6.7';
import { createClient, type SupabaseClient } from 'npm:@supabase/supabase-js@2';
import { avisosBanco } from '../src/lib/banco';
import { procesarCorreos } from '../src/lib/bancoProceso';
import { AJUSTES_BASE, ahoraColombia, avisosPendientes, masDias, type Ajustes, type Aviso } from '../src/lib/notificaciones';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, 'Content-Type': 'application/json' } });

function claveServicio(): string {
  try {
    const k = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    if (k.default) return k.default;
  } catch { /* sigue */ }
  return Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
}

async function clavesVapid(db: SupabaseClient) {
  const { data } = await db.from('tiempo_push_config').select('publica, privada').eq('id', 1).maybeSingle();
  if (data) return data as { publica: string; privada: string };
  const k = webpush.generateVAPIDKeys();
  await db.from('tiempo_push_config').upsert({ id: 1, publica: k.publicKey, privada: k.privateKey }, { onConflict: 'id', ignoreDuplicates: true });
  const { data: d2, error } = await db.from('tiempo_push_config').select('publica, privada').eq('id', 1).single();
  if (error) throw error;
  return d2 as { publica: string; privada: string };
}

interface Sus { id: string; user_id: string; endpoint: string; p256dh: string; auth: string }

/** Manda a todos los dispositivos; borra los que el navegador ya no reconoce. */
async function enviar(db: SupabaseClient, subs: Sus[], aviso: Aviso) {
  let ok = 0;
  const carga = JSON.stringify({ titulo: aviso.titulo, cuerpo: aviso.cuerpo, url: aviso.url, tag: aviso.clave });
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga, { TTL: 3600, urgency: 'high' });
      ok++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db.from('tiempo_push_suscripciones').delete().eq('id', s.id);
      else console.error('push', code, (e as Error).message);
    }
  }));
  return ok;
}

const filas = async <T>(q: PromiseLike<{ data: T[] | null; error: unknown }>) => { const { data, error } = await q; if (error) console.error(error); return data ?? []; };

async function revisar(db: SupabaseClient) {
  const ahora = ahoraColombia();
  const subs = await filas<Sus>(db.from('tiempo_push_suscripciones').select('*'));
  const porUsuario = new Map<string, Sus[]>();
  for (const s of subs) porUsuario.set(s.user_id, [...(porUsuario.get(s.user_id) ?? []), s]);
  const mes = `${ahora.fecha.slice(0, 7)}-01`;
  const desdeMov = [mes, masDias(ahora.fecha, -6)].sort()[0];
  const desdeReg = masDias(ahora.fecha, -6);
  let enviados = 0;

  // Primero los correos del banco, tengan o no notificaciones activas. Si algo falla, los demás avisos siguen.
  const delBanco = new Map<string, Awaited<ReturnType<typeof procesarCorreos>>>();
  const conCorreo = await filas<{ user_id: string }>(db.from('tiempo_banco_correos').select('user_id').eq('estado', 'nuevo'));
  for (const uid of new Set(conCorreo.map((c) => c.user_id))) {
    try { delBanco.set(uid, await procesarCorreos(db, uid)); } catch (e) { console.error('banco', e); }
  }

  for (const [uid, susUsuario] of porUsuario) {
    const de = (t: string) => db.from(`tiempo_${t}`).select('*').eq('user_id', uid);
    const [aj, bloques, tareas, habitos, regs, recordatorios, presupuestos, categorias, movs, fijos, pagosFijos] = await Promise.all([
      db.from('tiempo_notif_ajustes').select('ajustes').eq('user_id', uid).maybeSingle(),
      filas(de('bloques')), filas(de('tareas')), filas(de('habitos')),
      filas(de('habitos_registros').gte('fecha', desdeReg)),
      filas(de('recordatorios').eq('fecha', ahora.fecha)),
      filas(de('presupuestos').eq('mes', mes)), filas(de('categorias')),
      filas(de('movimientos').gte('fecha', desdeMov)),
      filas(de('gastos_fijos')), filas(de('gastos_fijos_pagos').gte('mes', mes)),
    ]);
    const ajustes: Ajustes = { ...AJUSTES_BASE, ...((aj.data?.ajustes as Partial<Ajustes>) ?? {}) };
    // deno-lint-ignore no-explicit-any
    const avisos = avisosPendientes({ bloques, tareas, habitos, regs, recordatorios, presupuestos, categorias, movs, fijos, pagosFijos } as any, ajustes, ahora);
    // deno-lint-ignore no-explicit-any
    if (ajustes.banco) avisos.push(...avisosBanco(delBanco.get(uid) ?? [], categorias as any));
    if (!avisos.length) continue;
    // Marca como enviados; solo salen los que no estaban (así nunca se repite uno).
    const { data: nuevos } = await db.from('tiempo_push_enviados')
      .upsert(avisos.map((a) => ({ user_id: uid, clave: a.clave })), { onConflict: 'user_id,clave', ignoreDuplicates: true })
      .select('clave');
    const salen = new Set((nuevos ?? []).map((n: { clave: string }) => n.clave));
    for (const a of avisos.filter((x) => salen.has(x.clave))) enviados += await enviar(db, susUsuario, a);
  }
  // Limpieza: olvida avisos de hace más de 60 días.
  if (ahora.min < 5) await db.from('tiempo_push_enviados').delete().lt('enviado', new Date(Date.now() - 60 * 86400000).toISOString());
  return { usuarios: porUsuario.size, enviados, hora: ahora };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const db = createClient(Deno.env.get('SUPABASE_URL')!, claveServicio(), { auth: { persistSession: false } });
    const cuerpo = req.method === 'POST' ? await req.json().catch(() => ({})) : {};
    const accion = cuerpo.accion ?? new URL(req.url).searchParams.get('accion') ?? 'revisar';
    const k = await clavesVapid(db);
    webpush.setVapidDetails('https://tiempo.mati085629.workers.dev', k.publica, k.privada);

    if (accion === 'clave') return json({ clave: k.publica });

    if (accion === 'probar') {
      const token = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '');
      const { data: u } = await db.auth.getUser(token);
      if (!u?.user) return json({ error: 'Inicia sesión para probar.' }, 401);
      const subs = await filas<Sus>(db.from('tiempo_push_suscripciones').select('*').eq('user_id', u.user.id));
      if (!subs.length) return json({ error: 'Este usuario no tiene dispositivos activados.' }, 400);
      const ok = await enviar(db, subs, { clave: `prueba-${Date.now()}`, titulo: '¡Funciona! 🎉', cuerpo: 'Así te van a llegar los avisos de Tiempo.', url: '/config' });
      return json({ ok, dispositivos: subs.length });
    }

    return json(await revisar(db));
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});
