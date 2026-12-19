// Notificaciones con la app cerrada (Web Push). El celular se "suscribe" con la clave pública que
// entrega la función tiempo-push, y la suscripción se guarda en tiempo_push_suscripciones.
import { supabase } from './supabase';

export const LLAVE_LOCAL = 'tiempo-push-activo';

export const soportaPush = () => typeof window !== 'undefined' && 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
export const esIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const instalada = () => window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;

export function registrarServiceWorker() {
  if ('serviceWorker' in navigator) window.addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}); });
}

function claveABytes(b64: string) {
  const s = atob((b64 + '='.repeat((4 - (b64.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
}

function nombreDispositivo() {
  const ua = navigator.userAgent;
  const so = /android/i.test(ua) ? 'Android' : esIOS() ? 'iPhone' : /windows/i.test(ua) ? 'Windows' : /mac/i.test(ua) ? 'Mac' : 'Otro';
  const nav = /edg\//i.test(ua) ? 'Edge' : /chrome|crios/i.test(ua) ? 'Chrome' : /firefox|fxios/i.test(ua) ? 'Firefox' : /safari/i.test(ua) ? 'Safari' : '';
  return `${so}${nav ? ` · ${nav}` : ''}`;
}

async function llamar<T>(accion: string): Promise<T> {
  const { data, error } = await supabase.functions.invoke('tiempo-push', { body: { accion } });
  if (error) {
    let detalle = error.message;
    try { const j = await (error as { context?: Response }).context?.json(); if (j?.error) detalle = j.error; } catch { /* sin detalle */ }
    throw new Error(detalle.includes('Failed to send') || detalle.includes('404') ? 'Falta crear la función tiempo-push en Supabase.' : detalle);
  }
  return data as T;
}

export async function suscripcionActual() {
  if (!soportaPush()) return null;
  const reg = await navigator.serviceWorker.getRegistration();
  return reg ? reg.pushManager.getSubscription() : null;
}

export async function activarPush() {
  if (!soportaPush()) throw new Error('Este navegador no permite notificaciones.');
  const permiso = await Notification.requestPermission();
  if (permiso !== 'granted') throw new Error('No diste permiso. Actívalo en los ajustes del navegador para este sitio.');
  const reg = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  const { clave } = await llamar<{ clave: string }>('clave');
  let sus = await reg.pushManager.getSubscription();
  if (!sus) sus = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: claveABytes(clave) });
  const j = sus.toJSON();
  const { error } = await supabase.from('tiempo_push_suscripciones').upsert(
    { endpoint: sus.endpoint, p256dh: j.keys!.p256dh, auth: j.keys!.auth, dispositivo: nombreDispositivo() },
    { onConflict: 'endpoint' },
  );
  if (error) throw new Error(error.message.includes('does not exist') || error.code === '42P01' || error.code === 'PGRST205' ? 'Falta pegar en Supabase el SQL de notificaciones.' : error.message);
  localStorage.setItem(LLAVE_LOCAL, '1');
}

export async function desactivarPush() {
  const sus = await suscripcionActual();
  if (sus) {
    await supabase.from('tiempo_push_suscripciones').delete().eq('endpoint', sus.endpoint);
    await sus.unsubscribe();
  }
  localStorage.removeItem(LLAVE_LOCAL);
}

export const probarPush = () => llamar<{ ok: number; dispositivos: number }>('probar');
