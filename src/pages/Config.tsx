import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Bell, ChevronRight, CreditCard, Download, LogOut, Settings, Tags, User } from 'lucide-react';
import { Campo, Encabezado, Tarjeta } from '../components/ui';
import { useSesion } from '../lib/sesion';
import { supabase } from '../lib/supabase';

const TABLAS = ['cuentas', 'categorias', 'movimientos', 'presupuestos', 'gastos_fijos', 'metas', 'bloques', 'tareas', 'habitos', 'habitos_registros', 'recordatorios', 'notas', 'mercado'];

export default function Config() {
  const { sesion, salir } = useSesion();
  const [nombre, setNombre] = useState((sesion?.user.user_metadata?.nombre as string | undefined) ?? '');
  const [msg, setMsg] = useState('');
  const [permiso, setPermiso] = useState(typeof Notification !== 'undefined' ? Notification.permission : 'denied');

  async function guardarNombre() {
    const { error } = await supabase.auth.updateUser({ data: { nombre: nombre.trim() } });
    setMsg(error ? error.message : 'Guardado.');
  }

  async function exportar() {
    const datos: Record<string, unknown> = {};
    for (const t of TABLAS) datos[t] = (await supabase.from(`tiempo_${t}`).select('*')).data;
    const url = URL.createObjectURL(new Blob([JSON.stringify(datos, null, 2)], { type: 'application/json' }));
    const a = document.createElement('a');
    a.href = url; a.download = `tiempo-${new Date().toISOString().slice(0, 10)}.json`; a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <>
      <Encabezado icono={Settings} titulo="Configuración" />
      <div className="space-y-4">
        <Tarjeta>
          <div className="mb-3 flex items-center gap-2 font-semibold"><User className="h-5 w-5 text-acento-400" />Tu perfil</div>
          <Campo etiqueta="Nombre"><input className="input" value={nombre} onChange={(e) => setNombre(e.target.value)} /></Campo>
          <p className="mt-2 text-sm text-suave">{sesion?.user.email}</p>
          <div className="mt-3 flex items-center gap-3"><button onClick={guardarNombre} className="btn-primario">Guardar</button>{msg && <span className="text-sm text-suave">{msg}</span>}</div>
        </Tarjeta>
        <Tarjeta>
          <div className="mb-2 flex items-center gap-2 font-semibold"><Bell className="h-5 w-5 text-acento-400" />Avisos</div>
          <p className="mb-3 text-sm text-suave">Tiempo te avisa 15 minutos antes de cada clase y a la hora de cada recordatorio mientras la app esté abierta.</p>
          {permiso === 'granted' ? <p className="text-sm text-emerald-400">Avisos activados.</p> : (
            <button onClick={async () => setPermiso(await Notification.requestPermission())} className="btn-secundario">Activar avisos</button>
          )}
        </Tarjeta>
        <div className="card divide-y divide-borde">
          {[{ a: '/finanzas/categorias', t: 'Categorías', i: Tags }, { a: '/finanzas/cuentas', t: 'Cuentas', i: CreditCard }].map(({ a, t, i: I }) => (
            <Link key={a} to={a} className="flex items-center gap-3 px-5 py-4"><I className="h-5 w-5 text-acento-400" /><span className="flex-1">{t}</span><ChevronRight className="h-5 w-5 text-suave" /></Link>
          ))}
          <button onClick={exportar} className="flex w-full items-center gap-3 px-5 py-4 text-left"><Download className="h-5 w-5 text-acento-400" /><span className="flex-1">Descargar copia de mis datos</span></button>
          <button onClick={salir} className="flex w-full items-center gap-3 px-5 py-4 text-left text-red-400"><LogOut className="h-5 w-5" /><span className="flex-1">Cerrar sesión</span></button>
        </div>
      </div>
    </>
  );
}
