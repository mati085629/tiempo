import { Link, useSearchParams } from 'react-router-dom';
import { Search } from 'lucide-react';
import { Encabezado } from '../components/ui';
import { useTabla } from '../lib/datos';
import { fechaCorta } from '../lib/fechas';
import { pesosConSigno } from '../lib/formato';
import type { Bloque, Habito, ItemMercado, Movimiento, Nota, Tarea } from '../lib/tipos';

const normal = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

export default function Buscar() {
  const [params] = useSearchParams();
  const q = normal(params.get('q') ?? '');
  const { filas: tareas } = useTabla<Tarea>('tareas');
  const { filas: notas } = useTabla<Nota>('notas');
  const { filas: movs } = useTabla<Movimiento>('movimientos', { orden: ['fecha', false] });
  const { filas: bloques } = useTabla<Bloque>('bloques');
  const { filas: habitos } = useTabla<Habito>('habitos');
  const { filas: mercado } = useTabla<ItemMercado>('mercado');
  const hay = (s?: string | null) => !!s && normal(s).includes(q);

  const grupos = [
    { t: 'Tareas', a: '/tareas', l: tareas.filter((x) => hay(x.titulo) || hay(x.descripcion)).map((x) => ({ id: x.id, texto: x.titulo, sub: x.fecha ? fechaCorta(x.fecha) : '' })) },
    { t: 'Horario', a: '/agenda', l: bloques.filter((x) => hay(x.titulo) || hay(x.lugar)).map((x) => ({ id: x.id, texto: x.titulo, sub: x.lugar ?? '' })) },
    { t: 'Hábitos', a: '/habitos', l: habitos.filter((x) => hay(x.nombre)).map((x) => ({ id: x.id, texto: x.nombre, sub: '' })) },
    { t: 'Movimientos', a: '/finanzas/movimientos', l: movs.filter((x) => hay(x.descripcion)).slice(0, 20).map((x) => ({ id: x.id, texto: x.descripcion, sub: `${fechaCorta(x.fecha)} · ${pesosConSigno(x.monto, x.tipo)}` })) },
    { t: 'Notas', a: '/notas', l: notas.filter((x) => hay(x.contenido)).map((x) => ({ id: x.id, texto: x.contenido.slice(0, 90), sub: '' })) },
    { t: 'Mercado', a: '/mercado', l: mercado.filter((x) => hay(x.nombre)).map((x) => ({ id: x.id, texto: x.nombre, sub: '' })) },
  ].filter((g) => g.l.length);

  return (
    <>
      <Encabezado icono={Search} titulo="Buscar" sub={`Resultados para "${params.get('q') ?? ''}"`} />
      {!grupos.length && <p className="text-suave">No encontré nada con esa palabra.</p>}
      <div className="space-y-5">
        {grupos.map((g) => (
          <div key={g.t}>
            <h2 className="etiqueta mb-2">{g.t}</h2>
            <div className="card divide-y divide-borde">
              {g.l.map((x) => (
                <Link key={x.id} to={g.a} className="block px-4 py-3"><div className="truncate">{x.texto}</div>{x.sub && <div className="text-sm text-suave">{x.sub}</div>}</Link>
              ))}
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
