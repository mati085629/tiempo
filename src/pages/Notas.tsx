import { useState, type FormEvent } from 'react';
import { GripVertical, NotebookPen, Plus, Search, Trash2 } from 'lucide-react';
import { Hoja, Vacio } from '../components/ui';
import { borrar, conAviso, crear, actualizar, useTabla } from '../lib/datos';
import { fechaCorta } from '../lib/fechas';
import type { Nota } from '../lib/tipos';

export default function Notas() {
  const { filas } = useTabla<Nota>('notas', { orden: ['orden', true] });
  const [texto, setTexto] = useState('');
  const [buscar, setBuscar] = useState('');
  const [abierta, setAbierta] = useState<Nota | null>(null);
  const [borrador, setBorrador] = useState('');
  const [arrastrando, setArrastrando] = useState<string | null>(null);

  const agregar = conAviso(async (e: FormEvent) => {
    e.preventDefault();
    if (!texto.trim()) return;
    await crear<Nota>('notas', { contenido: texto.trim(), orden: (filas[0]?.orden ?? 0) - 1 });
    setTexto('');
  });
  const abrir = (n: Nota) => { setAbierta(n); setBorrador(n.contenido); };
  const guardar = conAviso(async () => {
    const n = abierta; setAbierta(null);
    if (n && borrador.trim() && borrador !== n.contenido) await actualizar<Nota>('notas', n.id, { contenido: borrador.trim() });
  });
  const quitar = conAviso(async () => {
    if (abierta && confirm('¿Borrar esta nota?')) { await borrar('notas', abierta.id); setAbierta(null); }
  });
  const soltar = conAviso(async (destino: Nota) => {
    if (!arrastrando || arrastrando === destino.id) return;
    const l = filas.filter((n) => n.id !== arrastrando);
    l.splice(l.findIndex((n) => n.id === destino.id), 0, filas.find((n) => n.id === arrastrando)!);
    setArrastrando(null);
    await Promise.all(l.map((n, k) => (n.orden !== k ? actualizar<Nota>('notas', n.id, { orden: k }) : null)));
  });

  const q = buscar.trim().toLowerCase();
  const lista = q ? filas.filter((n) => n.contenido.toLowerCase().includes(q)) : filas;

  return (
    <>
      <div className="mb-4 animate-entrar">
        <div className="etiqueta !text-acento-400">Notas</div>
        <h1 className="mt-1 text-[26px] font-bold leading-tight">Ideas y apuntes</h1>
        <p className="mt-0.5 text-[14px] text-suave">{filas.length} nota{filas.length === 1 ? '' : 's'}</p>
      </div>

      <form onSubmit={agregar} className="card mb-3 flex items-end gap-2 p-3">
        <textarea rows={texto.includes('\n') ? 3 : 1} value={texto} onChange={(e) => setTexto(e.target.value)}
          onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); agregar(e); } }}
          placeholder="Escribe una nota…" className="min-w-0 flex-1 resize-none bg-transparent px-2 py-2 text-[16px] outline-none placeholder:text-tenue" />
        <button className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-acento-400 to-cielo text-sobre" aria-label="Agregar"><Plus className="h-5 w-5" /></button>
      </form>
      {filas.length > 3 && (
        <label className="mb-4 flex items-center gap-2 rounded-2xl border border-borde/70 bg-tarjeta/60 px-3">
          <Search className="h-4 w-4 text-tenue" />
          <input value={buscar} onChange={(e) => setBuscar(e.target.value)} placeholder="Buscar en tus notas" className="min-w-0 flex-1 bg-transparent py-2.5 text-[15px] outline-none placeholder:text-tenue" />
        </label>
      )}

      {!lista.length ? (
        <Vacio icono={NotebookPen} titulo={q ? 'Nada coincide' : 'Aún no tienes notas'} texto={q ? 'Prueba con otra palabra.' : 'Escribe arriba y presiona Enter.'} />
      ) : (
        <div className="columns-2 gap-3">
          {lista.map((n) => (
            <div key={n.id} draggable={!q} onDragStart={() => setArrastrando(n.id)} onDragOver={(e) => e.preventDefault()} onDrop={() => soltar(n)}
              onClick={() => abrir(n)}
              className={`card mb-3 cursor-pointer break-inside-avoid p-4 transition active:scale-[0.98] ${arrastrando === n.id ? 'opacity-50' : ''}`}>
              <p className="line-clamp-[10] whitespace-pre-wrap break-words text-[15px] leading-relaxed">{n.contenido}</p>
              <div className="mt-3 flex items-center justify-between text-[11px] text-tenue">
                <span>{n.creado ? fechaCorta(n.creado.slice(0, 10)) : ''}</span>
                {!q && <GripVertical className="h-4 w-4 cursor-grab" />}
              </div>
            </div>
          ))}
        </div>
      )}

      <Hoja abierta={!!abierta} cerrar={guardar} titulo="Nota" sub="Se guarda al cerrar">
        <textarea autoFocus value={borrador} onChange={(e) => setBorrador(e.target.value)} className="input min-h-[220px] text-[16px] leading-relaxed" />
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button onClick={quitar} className="btn-secundario !text-rose-400"><Trash2 className="h-4 w-4" />Borrar</button>
          <button onClick={guardar} className="btn-primario">Guardar</button>
        </div>
      </Hoja>
    </>
  );
}
