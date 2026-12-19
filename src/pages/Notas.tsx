import { useState, type FormEvent } from 'react';
import { GripVertical, Plus, Trash2 } from 'lucide-react';
import { borrar, conAviso, crear, actualizar, useTabla } from '../lib/datos';
import type { Nota } from '../lib/tipos';

export default function Notas() {
  const { filas } = useTabla<Nota>('notas', { orden: ['orden', true] });
  const [texto, setTexto] = useState('');
  const [editando, setEditando] = useState<string | null>(null);
  const [arrastrando, setArrastrando] = useState<string | null>(null);

  const agregar = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    await crear<Nota>('notas', { contenido: texto.trim(), orden: (filas[0]?.orden ?? 0) - 1 });
    setTexto('');
  });
  const quitar = conAviso((n: Nota) => (confirm('¿Borrar esta nota?') ? borrar('notas', n.id) : Promise.resolve()));
  const guardar = conAviso(async (n: Nota, contenido: string) => { setEditando(null); if (contenido.trim() && contenido !== n.contenido) await actualizar<Nota>('notas', n.id, { contenido: contenido.trim() }); });
  const soltar = conAviso(async (destino: Nota) => {
    if (!arrastrando || arrastrando === destino.id) return;
    const l = filas.filter((n) => n.id !== arrastrando);
    const i = l.findIndex((n) => n.id === destino.id);
    l.splice(i, 0, filas.find((n) => n.id === arrastrando)!);
    setArrastrando(null);
    await Promise.all(l.map((n, k) => (n.orden !== k ? actualizar<Nota>('notas', n.id, { orden: k }) : null)));
  });

  return (
    <>
      <h1 className="text-[32px] font-bold">Notas</h1>
      <p className="mb-4 text-suave">{filas.length} nota{filas.length === 1 ? '' : 's'}</p>
      <form onSubmit={agregar} className="mb-4 flex gap-3">
        <input className="input !rounded-2xl !py-3.5 text-[17px]" placeholder="Nueva nota..." value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-morado-500 text-white"><Plus className="h-6 w-6" /></button>
      </form>
      <div className="space-y-3">
        {filas.map((n) => (
          <div key={n.id} draggable onDragStart={() => setArrastrando(n.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => soltar(n)}
            className={`card flex gap-3 p-5 ${arrastrando === n.id ? 'opacity-50' : ''}`}>
            <GripVertical className="mt-1 h-5 w-5 shrink-0 cursor-grab text-tenue" />
            {editando === n.id ? (
              <textarea autoFocus defaultValue={n.contenido} onBlur={(e) => guardar(n, e.target.value)} className="input min-h-[120px] flex-1" />
            ) : (
              <p onClick={() => setEditando(n.id)} className="flex-1 whitespace-pre-wrap text-[17px] leading-relaxed">{n.contenido}</p>
            )}
            <button onClick={() => quitar(n)} className="btn-icono shrink-0" aria-label="Borrar"><Trash2 className="h-5 w-5" /></button>
          </div>
        ))}
      </div>
    </>
  );
}
