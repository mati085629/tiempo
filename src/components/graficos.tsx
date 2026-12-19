// Gráficos simples en SVG, sin librerías.
import { pesos } from '../lib/formato';

export interface Porcion { nombre: string; valor: number; color: string }

export function Dona({ porciones, tam = 180 }: { porciones: Porcion[]; tam?: number }) {
  const total = porciones.reduce((s, p) => s + p.valor, 0);
  const r = 40, c = 2 * Math.PI * r;
  let acumulado = 0;
  return (
    <svg viewBox="0 0 100 100" width={tam} height={tam} className="shrink-0 -rotate-90">
      <circle cx="50" cy="50" r={r} fill="none" stroke="rgb(var(--tarjeta2))" strokeWidth="14" />
      {total > 0 && porciones.map((p, i) => {
        const largo = (p.valor / total) * c;
        const el = (
          <circle key={i} cx="50" cy="50" r={r} fill="none" stroke={p.color} strokeWidth="14"
            strokeDasharray={`${Math.max(largo - 0.6, 0)} ${c}`} strokeDashoffset={-acumulado} />
        );
        acumulado += largo;
        return el;
      })}
    </svg>
  );
}

export function DonaConLeyenda({ porciones, max = 6 }: { porciones: Porcion[]; max?: number }) {
  const orden = [...porciones].sort((a, b) => b.valor - a.valor);
  if (!orden.length) return <p className="py-6 text-center text-suave">Aún no hay gastos en este periodo.</p>;
  return (
    <div className="flex items-center gap-4">
      <Dona porciones={orden} tam={160} />
      <ul className="min-w-0 flex-1 space-y-2.5">
        {orden.slice(0, max).map((p) => (
          <li key={p.nombre} className="flex items-center gap-2 text-[15px]">
            <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: p.color }} />
            <span className="min-w-0 flex-1 truncate text-suave">{p.nombre}</span>
            <span className="font-medium num">{pesos(p.valor)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Barras de ingresos (verde) y gastos (rojo) lado a lado. */
export function BarrasDobles({ etiquetas, ingresos, gastos, alto = 170, finas = false }: { etiquetas: string[]; ingresos: number[]; gastos: number[]; alto?: number; finas?: boolean }) {
  const max = Math.max(1, ...ingresos, ...gastos);
  const n = etiquetas.length;
  const ancho = 300, base = alto - 22;
  const paso = ancho / n;
  const w = finas ? Math.max(1.2, paso * 0.18) : paso * 0.3;
  const cadaCuanto = n > 12 ? Math.ceil(n / 8) : 1;
  return (
    <div>
      <svg viewBox={`0 0 ${ancho} ${alto}`} className="w-full" preserveAspectRatio="none">
        <line x1="0" y1={base} x2={ancho} y2={base} stroke="rgb(var(--borde))" strokeWidth="1" />
        {etiquetas.map((e, i) => {
          const x = i * paso + paso / 2;
          const hi = (ingresos[i] / max) * (base - 8);
          const hg = (gastos[i] / max) * (base - 8);
          return (
            <g key={i}>
              {hi > 0 && <rect x={x - w - 1} y={base - hi} width={w} height={hi} rx="1.5" fill="#10b981" />}
              {hg > 0 && <rect x={x + 1} y={base - hg} width={w} height={hg} rx="1.5" fill="#ef4444" />}
              {i % cadaCuanto === 0 && <text x={x} y={alto - 6} textAnchor="middle" fontSize="9" fill="rgb(var(--tenue))">{e}</text>}
            </g>
          );
        })}
      </svg>
      <div className="mt-2 flex justify-center gap-4 text-sm">
        <span className="flex items-center gap-1.5 text-emerald-400"><span className="h-2.5 w-2.5 bg-emerald-500" />Ingresos</span>
        <span className="flex items-center gap-1.5 text-red-400"><span className="h-2.5 w-2.5 bg-red-500" />Gastos</span>
      </div>
    </div>
  );
}

/** Línea simple de gasto por día. */
export function Linea({ etiquetas, valores, alto = 150 }: { etiquetas: string[]; valores: number[]; alto?: number }) {
  const max = Math.max(1, ...valores);
  const ancho = 300, base = alto - 22, n = valores.length;
  const x = (i: number) => (n === 1 ? ancho / 2 : 8 + (i * (ancho - 16)) / (n - 1));
  const y = (v: number) => base - (v / max) * (base - 10);
  const puntos = valores.map((v, i) => `${x(i)},${y(v)}`).join(' ');
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="w-full">
      {[0.25, 0.5, 0.75].map((f) => <line key={f} x1="0" x2={ancho} y1={base - f * (base - 10)} y2={base - f * (base - 10)} stroke="rgb(var(--borde))" strokeDasharray="3 4" />)}
      <polyline points={puntos} fill="none" stroke="#2dd4bf" strokeWidth="2.5" strokeLinejoin="round" />
      {etiquetas.map((e, i) => <text key={i} x={x(i)} y={alto - 6} textAnchor="middle" fontSize="9" fill="rgb(var(--tenue))">{e}</text>)}
      {valores.map((v, i) => v > 0 && <title key={`t${i}`}>{pesos(v)}</title>)}
    </svg>
  );
}

/** Barras de porcentaje (0–100) por día. */
export function BarrasPct({ etiquetas, valores, alto = 170 }: { etiquetas: string[]; valores: number[]; alto?: number }) {
  const ancho = 300, izq = 30, base = alto - 22, paso = (ancho - izq) / etiquetas.length;
  return (
    <svg viewBox={`0 0 ${ancho} ${alto}`} className="w-full">
      {[0, 25, 50, 75, 100].map((p) => {
        const yy = base - (p / 100) * (base - 10);
        return <text key={p} x="0" y={yy + 3} fontSize="9" fill="rgb(var(--tenue))">{p}%</text>;
      })}
      {etiquetas.map((e, i) => {
        const h = (valores[i] / 100) * (base - 10);
        const cx = izq + i * paso + paso / 2;
        return (
          <g key={i}>
            {h > 0 && <rect x={cx - paso * 0.25} y={base - h} width={paso * 0.5} height={h} rx="3" fill="#2dd4bf" />}
            <text x={cx} y={alto - 6} textAnchor="middle" fontSize="9" fill="rgb(var(--tenue))">{e}</text>
          </g>
        );
      })}
    </svg>
  );
}
