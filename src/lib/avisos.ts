// Avisos del navegador: 15 min antes de cada bloque del horario y a la hora de cada recordatorio.
// Funcionan mientras la app esté abierta (o instalada en la pantalla de inicio y en segundo plano reciente).
import { useEffect } from 'react';
import { useTabla } from './datos';
import { bloquesDelDia } from './agenda';
import { hoyIso, minutos } from './fechas';
import type { Bloque, Recordatorio } from './tipos';

const avisados = new Set<string>();

function avisar(clave: string, titulo: string, cuerpo: string) {
  if (avisados.has(clave) || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  avisados.add(clave);
  new Notification(titulo, { body: cuerpo, icon: '/icono.svg' });
}

export function useAvisos() {
  const hoy = hoyIso();
  const { filas: bloques } = useTabla<Bloque>('bloques');
  const { filas: recs } = useTabla<Recordatorio>('recordatorios', { filtro: (q) => q.eq('fecha', hoy).eq('hecho', false), deps: [hoy] });
  useEffect(() => {
    const revisar = () => {
      const ahora = new Date();
      const min = ahora.getHours() * 60 + ahora.getMinutes();
      for (const b of bloquesDelDia(bloques, ahora)) {
        const falta = minutos(b.inicio) - min;
        if (falta >= 0 && falta <= b.aviso_min) avisar(`b${b.id}${hoy}`, b.titulo, `Empieza a las ${b.inicio.slice(0, 5)}${b.lugar ? ` · ${b.lugar}` : ''}`);
      }
      for (const r of recs) {
        if (r.hora && minutos(r.hora) <= min && min - minutos(r.hora) < 30) avisar(`r${r.id}`, 'Recordatorio', r.titulo);
      }
    };
    revisar();
    const t = setInterval(revisar, 30000);
    return () => clearInterval(t);
  }, [bloques, recs, hoy]);
}
