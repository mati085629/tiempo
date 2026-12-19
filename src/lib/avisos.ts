// Avisos del navegador: 15 min antes de cada bloque del horario y a la hora de cada recordatorio.
// Funcionan mientras la app esté abierta (o instalada en la pantalla de inicio y en segundo plano reciente).
import { useEffect } from 'react';
import { useTabla } from './datos';
import { bloquesDelDia } from './agenda';
import { hoyIso, minutos } from './fechas';
import { alertasPresupuesto } from './finanzas';
import type { Bloque, Categoria, Movimiento, Presupuesto, Recordatorio } from './tipos';

const avisados = new Set<string>();

function avisar(clave: string, titulo: string, cuerpo: string) {
  // Si este dispositivo ya recibe notificaciones del servidor, no se duplican aquí.
  if (localStorage.getItem('tiempo-push-activo')) return;
  if (avisados.has(clave) || typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
  avisados.add(clave);
  new Notification(titulo, { body: cuerpo, icon: '/icono.svg' });
}

export function useAvisos() {
  const hoy = hoyIso();
  const { filas: bloques } = useTabla<Bloque>('bloques');
  const mes = `${hoy.slice(0, 7)}-01`;
  const { filas: pres } = useTabla<Presupuesto>('presupuestos', { filtro: (q) => q.eq('mes', mes), deps: [mes] });
  const { filas: movsMes } = useTabla<Movimiento>('movimientos', { filtro: (q) => q.gte('fecha', mes), deps: [mes] });
  const { filas: cats } = useTabla<Categoria>('categorias');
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
      // Presupuesto: un aviso al día por categoría que pase el 80% o el 100%.
      for (const a of alertasPresupuesto(pres, movsMes, cats)) {
        const clave = `p${a.categoria.id}${a.nivel}${hoy}`;
        if (localStorage.getItem(clave)) continue;
        avisar(clave, a.nivel === 'pasado' ? `Te pasaste en ${a.categoria.nombre}` : `${a.categoria.nombre} va en ${a.pct}%`,
          a.nivel === 'pasado' ? 'Ya superaste el presupuesto de esta categoría este mes.' : 'Estás cerca del límite de esta categoría este mes.');
        if (avisados.has(clave)) localStorage.setItem(clave, '1');
      }
    };
    revisar();
    const t = setInterval(revisar, 30000);
    return () => clearInterval(t);
  }, [bloques, recs, hoy, pres, movsMes, cats]);
}
