import { useEffect, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { Loader2, X, type LucideIcon } from 'lucide-react';

export function Encabezado({ icono: Icono, titulo, sub, accion }: { icono?: LucideIcon; titulo: ReactNode; sub?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-3 animate-entrar">
      <div className="min-w-0">
        <h1 className="flex items-center gap-2.5 text-[28px] font-bold leading-tight">
          {Icono && <Icono className="h-7 w-7 shrink-0 text-acento-400" strokeWidth={2} />}
          {titulo}
        </h1>
        {sub && <p className="mt-1 text-[15px] text-suave">{sub}</p>}
      </div>
      {accion && <div className="shrink-0 pt-1">{accion}</div>}
    </div>
  );
}

export function Tarjeta({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`card p-5 ${className}`}>{children}</section>;
}

export function TituloTarjeta({ icono: Icono, titulo, sub, accion }: { icono?: LucideIcon; titulo: ReactNode; sub?: ReactNode; accion?: ReactNode }) {
  return (
    <div className="mb-4 flex items-start gap-3">
      {Icono && (
        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-acento-400/20 to-cielo/10 text-acento-400 ring-1 ring-acento-400/20">
          <Icono className="h-[18px] w-[18px]" />
        </div>
      )}
      <div className="min-w-0 flex-1">
        <h2 className="text-[17px] font-semibold leading-tight">{titulo}</h2>
        {sub && <p className="mt-0.5 text-sm text-suave">{sub}</p>}
      </div>
      {accion}
    </div>
  );
}

export function Hoja({ abierta, cerrar, titulo, sub, children }: { abierta: boolean; cerrar: () => void; titulo: string; sub?: ReactNode; children: ReactNode }) {
  useEffect(() => {
    if (!abierta) return;
    const f = (e: KeyboardEvent) => e.key === 'Escape' && cerrar();
    window.addEventListener('keydown', f);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', f); document.body.style.overflow = ''; };
  }, [abierta, cerrar]);
  if (!abierta) return null;
  // Se dibuja directo en <body> para que ninguna tarjeta (con desenfoque) la recorte.
  return createPortal(
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true">
      <div className="absolute inset-0 bg-[#020617]/70 backdrop-blur-sm" onClick={cerrar} />
      <div className="relative max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-t-[28px] border border-borde bg-tarjeta p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-2xl animate-subir sm:rounded-[28px]">
        <div className="mx-auto -mt-2 mb-3 h-1.5 w-10 rounded-full bg-borde sm:hidden" />
        <button onClick={cerrar} className="btn-icono absolute right-4 top-4" aria-label="Cerrar"><X className="h-5 w-5" /></button>
        <h2 className="text-center text-xl font-semibold">{titulo}</h2>
        {sub && <p className="mt-1 text-center text-suave">{sub}</p>}
        <div className="mt-5">{children}</div>
      </div>
    </div>,
    document.body,
  );
}

export function Campo({ etiqueta, children, ayuda }: { etiqueta: string; children: ReactNode; ayuda?: ReactNode }) {
  return (
    <label className="block">
      <span className="text-[15px] font-medium">{etiqueta}</span>
      <div className="mt-1.5">{children}</div>
      {ayuda && <span className="mt-1 block text-xs text-tenue">{ayuda}</span>}
    </label>
  );
}

export function Vacio({ icono: Icono, titulo, texto, accion }: { icono: LucideIcon; titulo: string; texto?: string; accion?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-14 text-center animate-entrar">
      <div className="grid h-24 w-24 place-items-center rounded-3xl bg-acento-500/10 text-acento-400">
        <Icono className="h-10 w-10" />
      </div>
      <h3 className="mt-5 text-xl font-semibold">{titulo}</h3>
      {texto && <p className="mt-2 max-w-xs text-suave">{texto}</p>}
      {accion && <div className="mt-5">{accion}</div>}
    </div>
  );
}

export function Barra({ valor, color = 'bg-emerald-500', className = '' }: { valor: number; color?: string; className?: string }) {
  return (
    <div className={`h-2 w-full overflow-hidden rounded-full bg-tarjeta2 ${className}`}>
      <div className={`h-full rounded-full transition-all ${color}`} style={{ width: `${Math.max(0, Math.min(100, valor))}%` }} />
    </div>
  );
}

export function Cargando() {
  return (
    <div className="flex justify-center py-16 text-tenue"><Loader2 className="h-6 w-6 animate-spin" /></div>
  );
}

export function Segmentado<T extends string>({ valor, opciones, cambiar }: { valor: T; opciones: { v: T; t: string }[]; cambiar: (v: T) => void }) {
  return (
    <div className="grid rounded-2xl border border-borde/70 bg-tarjeta/70 p-1" style={{ gridTemplateColumns: `repeat(${opciones.length}, 1fr)` }}>
      {opciones.map((o) => (
        <button key={o.v} onClick={() => cambiar(o.v)} className={`rounded-xl py-2 text-[15px] font-semibold transition ${valor === o.v ? 'bg-tarjeta2 text-texto shadow-[inset_0_0_0_1px_rgb(var(--acento-400)/0.35)]' : 'text-suave hover:text-texto'}`}>
          {o.t}
        </button>
      ))}
    </div>
  );
}

export function Chips<T extends string>({ valor, opciones, cambiar }: { valor: T; opciones: { v: T; t: string }[]; cambiar: (v: T) => void }) {
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
      {opciones.map((o) => (
        <button key={o.v} onClick={() => cambiar(o.v)} className={`shrink-0 ${valor === o.v ? 'chip-activo' : 'chip'}`}>{o.t}</button>
      ))}
    </div>
  );
}

const tonos = {
  verde: 'border-emerald-500/40 bg-emerald-500/[0.07] text-emerald-400',
  rojo: 'border-red-500/40 bg-red-500/[0.07] text-red-400',
  neutro: 'border-borde bg-tarjeta text-suave',
};

export function TarjetaMonto({ icono: Icono, titulo, valor, tono, pie, colorValor }: { icono: LucideIcon; titulo: string; valor: string; tono: keyof typeof tonos; pie?: ReactNode; colorValor?: string }) {
  return (
    <div className={`rounded-[22px] border p-5 ${tonos[tono]}`}>
      <div className="flex items-center gap-2 text-[15px]"><Icono className="h-4 w-4" />{titulo}</div>
      <div className={`mt-1.5 font-titulo text-[32px] font-bold leading-none num ${colorValor ?? ''}`}>{valor}</div>
      {pie && <div className="mt-2.5 text-sm text-suave">{pie}</div>}
    </div>
  );
}

export function Dato({ etiqueta, valor, color = '' }: { etiqueta: string; valor: ReactNode; color?: string }) {
  return (
    <div className="rounded-2xl border border-borde/70 bg-tarjeta2/40 px-3.5 py-3">
      <div className="etiqueta !tracking-wider">{etiqueta}</div>
      <div className={`mt-1 text-lg font-semibold num ${color}`}>{valor}</div>
    </div>
  );
}

export function Punto({ color }: { color: string }) {
  return <span className="inline-block h-3 w-3 shrink-0 rounded-full" style={{ background: color }} />;
}

// 24 colores bien distintos entre sí, para que cada categoría tenga el suyo.
export const COLORES = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308', '#84cc16', '#22c55e', '#10b981', '#14b8a6',
  '#2dd4bf', '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1', '#8b5cf6', '#a855f7', '#d946ef',
  '#ec4899', '#f43f5e', '#b45309', '#78716c', '#64748b', '#0f766e', '#1e40af', '#9d174d',
];

/** Selector de color. `usados` marca con un punto los colores que ya tienen otras cosas. */
export function SelectorColor({ valor, cambiar, usados = [] }: { valor: string; cambiar: (c: string) => void; usados?: string[] }) {
  const usado = new Set(usados.map((c) => c.toLowerCase()));
  const propio = !COLORES.includes(valor.toLowerCase());
  return (
    <div className="grid grid-cols-8 gap-2">
      {COLORES.map((c) => (
        <button key={c} type="button" onClick={() => cambiar(c)} aria-label={`Color ${c}`}
          className={`relative aspect-square rounded-full transition hover:scale-110 ${valor.toLowerCase() === c ? 'ring-2 ring-texto ring-offset-2 ring-offset-tarjeta' : ''}`} style={{ background: c }}>
          {usado.has(c) && valor.toLowerCase() !== c && <span className="absolute inset-0 m-auto h-1.5 w-1.5 rounded-full bg-white/80" />}
        </button>
      ))}
      <label className={`relative grid aspect-square cursor-pointer place-items-center overflow-hidden rounded-full border-2 border-dashed border-borde text-suave ${propio ? 'ring-2 ring-texto ring-offset-2 ring-offset-tarjeta' : ''}`}
        style={propio ? { background: valor } : undefined} title="Elegir otro color">
        {!propio && <span className="text-lg leading-none">+</span>}
        <input type="color" value={valor} onChange={(e) => cambiar(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Elegir otro color" />
      </label>
    </div>
  );
}
