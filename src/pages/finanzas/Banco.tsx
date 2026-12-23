// Movimientos que llegan desde el correo de Bancolombia: por confirmar, últimos cargados y conexión con Gmail.
import { useMemo, useState } from 'react';
import { ArrowDownCircle, ArrowLeftRight, ArrowUpCircle, CheckCircle2, Copy, HelpCircle, Landmark, Loader2, Pencil } from 'lucide-react';
import { Cargando, Encabezado, Hoja, Tarjeta, TituloTarjeta } from '../../components/ui';
import { FormMovimiento, SelectorCategoria } from '../../components/formularios';
import { actualizar, avisarCambio, conAviso, useTabla } from '../../lib/datos';
import { cuentaBanco, decidir, descripcionAlerta, sinConfirmar, type Contexto, type Decision } from '../../lib/banco';
import { resolverCorreo } from '../../lib/bancoProceso';
import { sugerirCategoria } from '../../lib/categorizar';
import { claveNueva, huella, scriptGmail } from '../../lib/scriptGmail';
import { fechaCorta, hoyIso } from '../../lib/fechas';
import { pesos, pesosConSigno } from '../../lib/formato';
import { supabase } from '../../lib/supabase';
import type { Categoria, ConexionBanco, CorreoBanco, Cuenta, GastoFijo, Movimiento, PagoFijo, Transferencia } from '../../lib/tipos';

const refrescar = () => ['banco_correos', 'movimientos', 'transferencias', 'gastos_fijos_pagos'].forEach(avisarCambio);
/** Resuelve un correo y recarga las pantallas que dependen de él. */
async function resolver(...a: Parameters<typeof resolverCorreo> extends [unknown, ...infer R] ? R : never) {
  await resolverCorreo(supabase, ...a);
  refrescar();
}

export default function Banco() {
  const { filas: correos, cargando, error } = useTabla<CorreoBanco>('banco_correos', { orden: ['recibido', false] });
  const { filas: movs, cargando: c1 } = useTabla<Movimiento>('movimientos', { orden: ['fecha', false] });
  const { filas: categorias } = useTabla<Categoria>('categorias', { orden: ['nombre', true] });
  const { filas: cuentas, cargando: c2 } = useTabla<Cuenta>('cuentas', { orden: ['orden', true] });
  const { filas: trans } = useTabla<Transferencia>('transferencias', { orden: ['fecha', false] });
  const { filas: fijos } = useTabla<GastoFijo>('gastos_fijos');
  const { filas: pagos } = useTabla<PagoFijo>('gastos_fijos_pagos');
  const [editar, setEditar] = useState<Movimiento | null>(null);

  const ctx: Contexto = useMemo(() => ({ correos, movs, categorias, cuentas, trans, fijos, pagos }), [correos, movs, categorias, cuentas, trans, fijos, pagos]);
  const pendientes = useMemo(() => sinConfirmar(correos, movs), [correos, movs]);
  const cargados = correos.filter((c) => c.movimiento_id || c.transferencia_id).filter((c) => !pendientes.includes(c)).slice(0, 15);

  if (cargando || c1 || c2) return <Cargando />;
  if (error) {
    return (
      <>
        <Encabezado icono={Landmark} titulo="Bancolombia" />
        <Tarjeta><p className="text-suave">Falta pegar en Supabase el SQL de Bancolombia. Cuando lo pegues, aquí aparece la conexión.</p></Tarjeta>
      </>
    );
  }

  return (
    <>
      <Encabezado icono={Landmark} titulo="Bancolombia" sub="Gastos e ingresos que llegan a tu correo." />
      <div className="space-y-4">
        {pendientes.length > 0 && (
          <section>
            <h2 className="etiqueta mb-2 px-1">Por confirmar · {pendientes.length}</h2>
            <ul className="space-y-3">{pendientes.map((c) => <Pendiente key={c.id} correo={c} ctx={ctx} />)}</ul>
          </section>
        )}

        <Conexion />

        {cargados.length > 0 && (
          <Tarjeta>
            <TituloTarjeta titulo="Últimos cargados" sub="Toca uno para cambiarle la categoría o cualquier dato." />
            <ul className="-mx-2 divide-y divide-borde/50">
              {cargados.map((c) => {
                const m = movs.find((x) => x.id === c.movimiento_id);
                const t = trans.find((x) => x.id === c.transferencia_id);
                if (t) {
                  const n = (id: string) => cuentas.find((x) => x.id === id)?.nombre ?? '—';
                  return <Fila key={c.id} icono={<ArrowLeftRight className="h-5 w-5 text-acento-400" />} titulo={`${n(t.origen_id)} → ${n(t.destino_id)}`} sub={`Transferencia · ${fechaCorta(t.fecha)}`} valor={pesos(t.monto)} />;
                }
                if (!m) return null;
                const cat = categorias.find((x) => x.id === m.categoria_id);
                return (
                  <Fila key={c.id} alTocar={() => setEditar(m)} titulo={m.descripcion} sub={`${cat?.nombre ?? 'Sin categoría'} · ${fechaCorta(m.fecha)}`} valor={pesosConSigno(m.monto, m.tipo)}
                    icono={m.tipo === 'ingreso' ? <ArrowUpCircle className="h-5 w-5 text-emerald-400" /> : <ArrowDownCircle className="h-5 w-5 text-red-400" />} />
                );
              })}
            </ul>
          </Tarjeta>
        )}
      </div>
      <FormMovimiento abierta={!!editar} cerrar={() => setEditar(null)} editar={editar} />
    </>
  );
}

function Fila({ icono, titulo, sub, valor, alTocar }: { icono: React.ReactNode; titulo: string; sub: string; valor: string; alTocar?: () => void }) {
  const contenido = (
    <>
      {icono}
      <span className="min-w-0 flex-1"><span className="block truncate text-[15px] font-medium">{titulo}</span><span className="block truncate text-[13px] text-suave">{sub}</span></span>
      <span className="font-semibold num">{valor}</span>
      {alTocar ? <Pencil className="h-4 w-4 text-tenue" /> : <span className="w-4" />}
    </>
  );
  return <li>{alTocar ? <button onClick={alTocar} className="flex w-full items-center gap-3 px-2 py-3 text-left">{contenido}</button> : <div className="flex items-center gap-3 px-2 py-3">{contenido}</div>}</li>;
}

// ───────────── Un movimiento por confirmar ─────────────

function pregunta(d: Decision, registrado: boolean): string {
  if (registrado || d.motivo === 'categoria') return registrado ? 'Ya quedó anotado. ¿En qué categoría va?' : '¿En qué categoría va?';
  if (d.motivo === 'repetido' && d.parecido) return `Ya tienes "${d.parecido.descripcion || 'Movimiento'}" por el mismo valor, del ${fechaCorta(d.parecido.fecha)}. ¿Es el mismo?`;
  if (d.motivo === 'repetido') return 'Ya tienes una transferencia igual en esos días. ¿Es la misma?';
  if (d.motivo === 'fijo') return `Parece tu gasto fijo "${d.fijo!.fijo.nombre}". ¿Lo marco pagado?`;
  if (d.motivo === 'moneda') return 'Vino en otra moneda. Escribe cuánto fue en pesos.';
  if (d.motivo === 'tarjeta') return 'Pagaste tu tarjeta de crédito. Si anotas las compras de la tarjeta, no lo cuentes otra vez como gasto.';
  if (d.motivo === 'retiro') return 'Retiraste efectivo. Si creas una cuenta de tipo Efectivo, los próximos entran solos.';
  if (d.motivo === 'devolucion') return 'Parece una devolución de plata.';
  if (d.motivo === 'no_entendido') return 'No entendí este correo. Anótalo tú o ignóralo.';
  return '¿Está bien?';
}

function Pendiente({ correo, ctx }: { correo: CorreoBanco; ctx: Contexto }) {
  const [ocupado, setOcupado] = useState(false);
  const [esOtro, setEsOtro] = useState(false);
  const [form, setForm] = useState(false);
  const [propias, setPropias] = useState(false);
  const mov = ctx.movs.find((m) => m.id === correo.movimiento_id);
  const d = useMemo(() => decidir(correo, ctx), [correo, ctx]);
  const a = d.alerta;
  const tipo = mov?.tipo ?? a?.tipo ?? 'gasto';
  const banco = cuentaBanco(ctx.cuentas);

  const hacer = (f: () => Promise<unknown>) => async () => { setOcupado(true); await conAviso(f)(); setOcupado(false); };
  const cerrarCon = (r: Parameters<typeof resolverCorreo>[3]) => resolver(correo.id, 'listo', r);

  const elegirCategoria = (categoria_id: string) => hacer(async () => {
    if (mov) { await actualizar<Movimiento>('movimientos', mov.id, { categoria_id }); await cerrarCon({}); }
    else await cerrarCon({ movimiento: { ...d.movimiento!, categoria_id } });
  })();
  const aCuentaPropia = (otra: string) => hacer(async () => {
    const base = { monto: a!.monto, descripcion: descripcionAlerta(a!), fecha: a!.fecha };
    await cerrarCon({ transferencia: a!.tipo === 'gasto' ? { ...base, origen_id: banco!.id, destino_id: otra } : { ...base, origen_id: otra, destino_id: banco!.id } });
  })();

  const pideCategoria = !!mov || esOtro || d.motivo === 'categoria' || (d.estado === 'listo' && !d.transferencia);
  const boton = 'btn-secundario flex-1';

  return (
    <li className="card p-4">
      <div className="flex items-start gap-3">
        <span className={`grid h-11 w-11 shrink-0 place-items-center rounded-2xl ${!a ? 'bg-tarjeta2 text-suave' : tipo === 'ingreso' ? 'bg-emerald-500/15 text-emerald-400' : 'bg-red-500/15 text-red-400'}`}>
          {!a ? <HelpCircle className="h-5 w-5" /> : tipo === 'ingreso' ? <ArrowUpCircle className="h-5 w-5" /> : <ArrowDownCircle className="h-5 w-5" />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-baseline gap-2">
            <span className="min-w-0 flex-1 truncate text-[16px] font-semibold">{mov?.descripcion ?? (a ? descripcionAlerta(a) : 'Correo de Bancolombia')}</span>
            {a && <span className={`font-semibold num ${tipo === 'ingreso' ? 'text-emerald-400' : 'text-red-400'}`}>{a.enPesos ? pesosConSigno(mov?.monto ?? a.monto, tipo) : `${a.monto} (otra moneda)`}</span>}
          </div>
          {a && <div className="text-[13px] text-suave">{fechaCorta(mov?.fecha ?? a.fecha)}{a.hora ? ` · ${a.hora}` : ''}</div>}
          <p className="mt-1.5 text-[14px]">{esOtro ? '¿En qué categoría va?' : pregunta(d, !!mov)}</p>
          {!a && <p className="mt-2 rounded-xl bg-tarjeta2/60 p-2.5 text-[13px] text-suave">{correo.texto.slice(0, 260)}</p>}
        </div>
      </div>

      <fieldset disabled={ocupado} className="mt-3 space-y-3 disabled:opacity-60">
        {pideCategoria ? (
          <SelectorCategoria categorias={ctx.categorias.filter((c) => c.tipo === tipo)} valor={d.movimiento?.categoria_id ?? ''} cambiar={elegirCategoria} />
        ) : (
          <div className="flex gap-2">
            {d.parecido ? (
              <><button className="btn-primario flex-1" onClick={hacer(() => cerrarCon({ enlazar: d.parecido!.id }))}>Es el mismo</button><button className={boton} onClick={() => setEsOtro(true)}>Es otro</button></>
            ) : d.fijo ? (
              <>
                <button className="btn-primario flex-1" onClick={hacer(() => cerrarCon({
                  movimiento: { ...d.movimiento!, descripcion: d.fijo!.fijo.nombre, categoria_id: d.fijo!.fijo.categoria_id ?? sugerirCategoria(d.fijo!.fijo.nombre, 'gasto', ctx.categorias, []) }, fijo: { id: d.fijo!.fijo.id, mes: d.fijo!.mes },
                }))}>Sí, es ese</button>
                <button className={boton} onClick={() => setEsOtro(true)}>No</button>
              </>
            ) : d.transferencia ? (
              <>
                {d.motivo === 'repetido' && <button className="btn-primario flex-1" onClick={hacer(() => resolver(correo.id, 'ignorado'))}>Es la misma</button>}
                <button className={d.motivo === 'repetido' ? boton : 'btn-primario flex-1'} onClick={hacer(() => cerrarCon({ transferencia: d.transferencia }))}>{d.motivo === 'repetido' ? 'Es otra' : 'Anotar como transferencia'}</button>
              </>
            ) : (
              <button className="btn-primario flex-1" onClick={() => setForm(true)}>{d.motivo === 'moneda' ? 'Poner el valor' : 'Anotarlo'}</button>
            )}
          </div>
        )}
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-[13px] font-medium text-suave">
          {a?.enPesos && banco && ctx.cuentas.length > 1 && <button className="py-1 hover:text-texto" onClick={() => setPropias(true)}>Fue entre mis cuentas</button>}
          {pideCategoria && !mov && <button className="py-1 hover:text-texto" onClick={() => setForm(true)}>Cambiar datos</button>}
          {!mov && <button className="py-1 hover:text-texto" onClick={hacer(() => resolver(correo.id, 'ignorado'))}>Ignorar</button>}
          {ocupado && <Loader2 className="h-4 w-4 animate-spin" />}
        </div>
      </fieldset>

      <FormMovimiento abierta={form} cerrar={() => setForm(false)}
        inicial={d.movimiento ? { ...d.movimiento, monto: a?.enPesos ? d.movimiento.monto : 0 } : { tipo: 'gasto', fecha: hoyIso(), cuenta_id: banco?.id ?? null }}
        alGuardar={(fila) => cerrarCon({ movimiento: fila })} />
      <Hoja abierta={propias} cerrar={() => setPropias(false)} titulo={a?.tipo === 'ingreso' ? '¿Desde cuál de tus cuentas?' : '¿A cuál de tus cuentas?'} sub="No cuenta como gasto ni ingreso. La próxima vez Tiempo ya lo sabe.">
        <div className="space-y-2">
          {ctx.cuentas.filter((c) => c.id !== banco?.id).map((c) => (
            <button key={c.id} onClick={() => { setPropias(false); aCuentaPropia(c.id); }} className="btn-secundario w-full py-3">{c.nombre}</button>
          ))}
        </div>
      </Hoja>
    </li>
  );
}

// ───────────── Conexión con Gmail ─────────────

function hace(instante: string): string {
  const min = Math.round((Date.now() - Date.parse(instante)) / 60000);
  return min < 2 ? 'hace un momento' : min < 60 ? `hace ${min} min` : min < 2880 ? `hace ${Math.round(min / 60)} h` : `hace ${Math.round(min / 1440)} días`;
}

function Conexion() {
  const { filas, cargando } = useTabla<ConexionBanco>('banco_conexion');
  const [script, setScript] = useState('');
  const [copiado, setCopiado] = useState(false);
  const c = filas[0];
  const viva = !!c?.ultima_revision;
  const atrasada = viva && Date.now() - Date.parse(c.ultima_revision!) > 6 * 3600000;

  const crear = conAviso(async () => {
    if (viva && !confirm('El script que tienes en Google deja de funcionar y toca pegar el nuevo. ¿Seguimos?')) return;
    const token = claveNueva();
    const { data } = await supabase.auth.getUser();
    const { error } = await supabase.from('tiempo_banco_conexion').upsert({ user_id: data.user?.id, token_hash: await huella(token), ultima_revision: null } as never, { onConflict: 'user_id' });
    if (error) throw new Error(error.message);
    setScript(scriptGmail(import.meta.env.VITE_SUPABASE_URL as string, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string, token));
    setCopiado(false);
    avisarCambio('banco_conexion');
  });
  const copiar = conAviso(async () => { await navigator.clipboard.writeText(script); setCopiado(true); });

  if (cargando) return null;
  return (
    <Tarjeta>
      <TituloTarjeta icono={Landmark} titulo="Conexión con tu correo"
        sub={!viva ? 'Todavía no está conectada' : `${atrasada ? 'Dejó de revisar' : 'Funcionando'} · última revisión ${hace(c.ultima_revision!)}`}
        accion={viva && !atrasada ? <CheckCircle2 className="h-5 w-5 text-emerald-400" /> : undefined} />
      {atrasada && <p className="mb-3 rounded-2xl bg-amber-400/10 p-3 text-[14px]">El script de Google lleva rato sin revisar. Ábrelo en script.google.com y ejecuta <b>instalar</b> otra vez.</p>}
      {script ? (
        <>
          <button onClick={copiar} className="btn-primario w-full py-3">{copiado ? <CheckCircle2 className="h-4 w-4" /> : <Copy className="h-4 w-4" />}{copiado ? 'Copiado' : 'Copiar script'}</button>
          <ol className="mt-4 list-decimal space-y-2.5 pl-5 text-[14px] text-suave marker:font-bold marker:text-acento-400">
            <li>En un computador abre <a className="font-semibold text-acento-400" href="https://script.google.com/home/projects/create" target="_blank" rel="noreferrer">script.google.com</a> con el Gmail donde te llegan las alertas.</li>
            <li>Borra lo que haya, pega el script y guarda (el ícono del disquete).</li>
            <li>Arriba elige la función <b className="text-texto">instalar</b> y toca <b className="text-texto">Ejecutar</b>.</li>
            <li>Google pide permiso y dice que no verificó la app. Es normal: el script es tuyo. Toca <b className="text-texto">Configuración avanzada</b>, luego <b className="text-texto">Ir a…</b> y acepta. El permiso que muestra es amplio (todo Gmail), pero este script solo lee los correos de Bancolombia: no borra ni envía nada.</li>
            <li>Vuelve aquí. Debe decir «Funcionando».</li>
          </ol>
          <p className="mt-3 text-[13px] text-tenue">El script lleva tu clave personal: no lo compartas. Si sales de esta pantalla sin copiarlo, crea uno nuevo.</p>
        </>
      ) : (
        <>
          {!viva && <p className="mb-3 text-[14px] text-suave">Un script en tu propia cuenta de Google revisa cada 5 minutos los correos de Bancolombia y manda aquí el valor, el comercio y la fecha. No necesita tu clave del banco.</p>}
          <button onClick={crear} className={viva ? 'btn-secundario w-full' : 'btn-primario w-full py-3'}>{c ? 'Crear un script nuevo' : 'Conectar con Gmail'}</button>
        </>
      )}
    </Tarjeta>
  );
}
