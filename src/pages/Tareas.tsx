import { useMemo, useState } from 'react';
import { ListChecks, Plus } from 'lucide-react';
import { Cargando, Encabezado, Vacio } from '../components/ui';
import { FormTarea } from '../components/formularios';
import { FilaTarea } from '../components/FilaTarea';
import { useTabla } from '../lib/datos';
import { urgencia } from '../lib/tareas';
import type { Tarea } from '../lib/tipos';

export default function Tareas() {
  const { filas, cargando } = useTabla<Tarea>('tareas', { orden: ['creado', false] });
  const [filtro, setFiltro] = useState('pendientes');
  const [orden, setOrden] = useState('fecha');
  const [form, setForm] = useState(false);
  const [editar, setEditar] = useState<Tarea | null>(null);

  const lista = useMemo(() => {
    const l = filas.filter((t) =>
      filtro === 'todas' ? true : filtro === 'hechas' ? t.estado === 'hecha' : filtro === 'universidad' ? t.universidad && t.estado !== 'hecha' : t.estado !== 'hecha');
    return l.sort((a, b) =>
      orden === 'prioridad' ? urgencia(b) - urgencia(a)
        : orden === 'creado' ? b.creado.localeCompare(a.creado)
          : (a.fecha ?? '9999').localeCompare(b.fecha ?? '9999') || (a.hora ?? '').localeCompare(b.hora ?? ''));
  }, [filas, filtro, orden]);

  const nueva = () => { setEditar(null); setForm(true); };

  return (
    <>
      <Encabezado icono={ListChecks} titulo="Tareas generales" sub="Tareas del día a día, con opción de recurrencia." />
      <div className="mb-3 flex flex-wrap gap-2">
        <select className="input !w-auto !rounded-full" value={filtro} onChange={(e) => setFiltro(e.target.value)}>
          <option value="pendientes">Pendientes</option><option value="universidad">Universidad</option><option value="hechas">Hechas</option><option value="todas">Todas</option>
        </select>
        <select className="input !w-auto !rounded-full" value={orden} onChange={(e) => setOrden(e.target.value)}>
          <option value="fecha">Ordenar por fecha</option><option value="prioridad">Ordenar por urgencia</option><option value="creado">Más recientes</option>
        </select>
      </div>
      <div className="mb-4 flex justify-end"><button onClick={nueva} className="btn-primario"><Plus className="h-4 w-4" />Nueva tarea</button></div>
      {cargando ? <Cargando /> : !lista.length ? (
        <Vacio icono={ListChecks} titulo="No hay tareas" texto="Crea tu primera tarea para empezar a organizarte." accion={<button onClick={nueva} className="btn-primario"><Plus className="h-4 w-4" />Nueva tarea</button>} />
      ) : (
        <div className="space-y-3">{lista.map((t) => <FilaTarea key={t.id} t={t} abrir={(x) => { setEditar(x); setForm(true); }} />)}</div>
      )}
      <FormTarea abierta={form} cerrar={() => setForm(false)} editar={editar} />
    </>
  );
}
