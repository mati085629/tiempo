// ARCHIVO GENERADO con `npm run armar-push` desde scripts/tiempo-push.ts. Pegar completo en Supabase → Edge Functions → tiempo-push → Code.
// scripts/tiempo-push.ts
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

// src/lib/finanzas.ts
function totales(movs) {
  let ingresos = 0, gastos = 0;
  for (const m of movs) {
    if (m.tipo === "ingreso") ingresos += Number(m.monto);
    else gastos += Number(m.monto);
  }
  return { ingresos, gastos, balance: ingresos - gastos };
}
function alertasPresupuesto(presupuestos, movsMes, categorias) {
  const salida = [];
  for (const p of presupuestos) {
    const categoria = categorias.find((c) => c.id === p.categoria_id);
    if (!categoria || Number(p.monto) <= 0) continue;
    const gastado = movsMes.filter((m) => m.tipo === "gasto" && m.categoria_id === p.categoria_id).reduce((s, m) => s + Number(m.monto), 0);
    const pct = Math.round(gastado / Number(p.monto) * 100);
    if (pct >= 80) salida.push({ categoria, gastado, presupuesto: Number(p.monto), pct, nivel: pct >= 100 ? "pasado" : "cerca" });
  }
  return salida.sort((a, b) => b.pct - a.pct);
}

// src/lib/formato.ts
var fmt = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
function pesos(n) {
  const v = Math.round(n);
  return `${v < 0 ? "-" : ""}$${fmt.format(Math.abs(v))}`;
}

// src/lib/notificaciones.ts
var AJUSTES_BASE = {
  resumen: true,
  resumen_hora: "06:30",
  clases: true,
  recordatorios: true,
  tareas: true,
  habitos: true,
  habitos_hora: "20:00",
  presupuesto: true,
  fijos: true,
  registrar_gastos: true,
  registrar_hora: "21:30",
  semanal: true
};
var pad2 = (n) => String(n).padStart(2, "0");
var aMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};
var hhmm = (t) => t.slice(0, 5);
function masDias(f, n) {
  const d = /* @__PURE__ */ new Date(`${f}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
var dowDe = (f) => (/* @__PURE__ */ new Date(`${f}T12:00:00Z`)).getUTCDay();
var diasMes = (f) => new Date(Date.UTC(Number(f.slice(0, 4)), Number(f.slice(5, 7)), 0)).getUTCDate();
function ahoraColombia(d = /* @__PURE__ */ new Date()) {
  const c = new Date(d.getTime() - 5 * 3600 * 1e3);
  return { fecha: `${c.getUTCFullYear()}-${pad2(c.getUTCMonth() + 1)}-${pad2(c.getUTCDate())}`, min: c.getUTCHours() * 60 + c.getUTCMinutes(), dow: c.getUTCDay() };
}
var MARGEN = 30;
var toca = (ahora, min) => ahora.min >= min && ahora.min - min < MARGEN;
var lista = (xs) => xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} y ${xs[xs.length - 1]}`;
function avisosPendientes(d, a, ahora) {
  const out = [];
  const hoy = ahora.fecha;
  const mes = `${hoy.slice(0, 7)}-01`;
  const bloquesHoy = d.bloques.filter((b) => b.fecha ? b.fecha === hoy : b.dia_semana === ahora.dow).sort((x, y) => x.inicio.localeCompare(y.inicio));
  const pendientes = d.tareas.filter((t) => t.estado !== "hecha");
  const tareasHoy = pendientes.filter((t) => t.fecha && t.fecha <= hoy);
  const habitosHoy = d.habitos.filter((h) => !h.pausado && h.dias.includes(ahora.dow));
  const hechosHoy = new Set(d.regs.filter((r) => r.fecha === hoy).map((r) => r.habito_id));
  if (a.resumen && toca(ahora, aMin(a.resumen_hora))) {
    const partes = [];
    if (bloquesHoy.length) partes.push(`${bloquesHoy.length} en el horario (empieza ${bloquesHoy[0].titulo} a las ${hhmm(bloquesHoy[0].inicio)})`);
    if (tareasHoy.length) partes.push(`${tareasHoy.length} tarea${tareasHoy.length === 1 ? "" : "s"}`);
    if (habitosHoy.length) partes.push(`${habitosHoy.length} h\xE1bito${habitosHoy.length === 1 ? "" : "s"}`);
    out.push({ clave: `resumen-${hoy}`, titulo: "Buenos d\xEDas \u2600\uFE0F", cuerpo: partes.length ? `Hoy tienes ${lista(partes)}.` : "Hoy tienes el d\xEDa libre. \xA1Aprov\xE9chalo!", url: "/" });
  }
  if (a.clases) for (const b of bloquesHoy) {
    if (toca(ahora, aMin(b.inicio) - (b.aviso_min ?? 15)) && ahora.min < aMin(b.inicio)) {
      const falta = aMin(b.inicio) - ahora.min;
      out.push({ clave: `b-${b.id}-${hoy}`, titulo: b.titulo, cuerpo: `Empieza en ${falta} min, a las ${hhmm(b.inicio)}${b.lugar ? ` \xB7 ${b.lugar}` : ""}`, url: "/agenda" });
    }
  }
  if (a.recordatorios) for (const r of d.recordatorios) {
    if (r.hecho || r.fecha !== hoy) continue;
    if (toca(ahora, r.hora ? aMin(r.hora) : 8 * 60)) out.push({ clave: `r-${r.id}`, titulo: "\u{1F514} Recordatorio", cuerpo: r.titulo, url: "/recordatorios" });
  }
  if (a.tareas) {
    for (const t of pendientes) {
      if (t.fecha === hoy && t.hora && toca(ahora, aMin(t.hora) - 30) && ahora.min < aMin(t.hora)) {
        out.push({ clave: `t-${t.id}-${hoy}`, titulo: `\u23F0 ${t.titulo}`, cuerpo: `Es para las ${hhmm(t.hora)}`, url: "/tareas" });
      }
    }
    if (tareasHoy.length && toca(ahora, 18 * 60)) {
      const vencidas = tareasHoy.filter((t) => t.fecha < hoy).length;
      out.push({
        clave: `t-tarde-${hoy}`,
        titulo: `Te quedan ${tareasHoy.length} tarea${tareasHoy.length === 1 ? "" : "s"}`,
        cuerpo: `${lista(tareasHoy.slice(0, 3).map((t) => t.titulo))}${tareasHoy.length > 3 ? "\u2026" : ""}${vencidas ? ` (${vencidas} vencida${vencidas === 1 ? "" : "s"})` : ""}`,
        url: "/tareas"
      });
    }
  }
  if (a.habitos && habitosHoy.length && toca(ahora, aMin(a.habitos_hora))) {
    const faltan = habitosHoy.filter((h) => !hechosHoy.has(h.id));
    out.push(faltan.length ? { clave: `h-${hoy}`, titulo: `Te falta${faltan.length === 1 ? "" : "n"} ${faltan.length} h\xE1bito${faltan.length === 1 ? "" : "s"}`, cuerpo: `${lista(faltan.map((h) => h.nombre))}. \xA1Todav\xEDa est\xE1s a tiempo!`, url: "/habitos" } : { clave: `h-${hoy}`, titulo: "\xA1Cumpliste todos tus h\xE1bitos! \u{1F389}", cuerpo: `${habitosHoy.length} de ${habitosHoy.length} hoy. Sigue as\xED.`, url: "/habitos" });
  }
  if (a.presupuesto && ahora.min >= 8 * 60 && ahora.min < 22 * 60) {
    const movsMes = d.movs.filter((m) => m.fecha >= mes);
    for (const al of alertasPresupuesto(d.presupuestos.filter((p) => p.mes === mes), movsMes, d.categorias)) {
      out.push({
        clave: `p-${mes}-${al.categoria.id}-${al.nivel}`,
        titulo: al.nivel === "pasado" ? `Te pasaste en ${al.categoria.nombre}` : `${al.categoria.nombre} va en ${al.pct} %`,
        cuerpo: `Llevas ${pesos(al.gastado)} de ${pesos(al.presupuesto)} este mes.`,
        url: "/finanzas/presupuesto"
      });
    }
  }
  if (a.fijos && toca(ahora, 19 * 60)) {
    const manana = masDias(hoy, 1);
    const mesManana = `${manana.slice(0, 7)}-01`;
    for (const f of d.fijos) {
      if (!f.activo) continue;
      const dia = Math.min(f.dia, diasMes(manana));
      if (Number(manana.slice(8, 10)) !== dia) continue;
      if (d.pagosFijos.some((p) => p.gasto_fijo_id === f.id && p.mes === mesManana)) continue;
      out.push({ clave: `f-${f.id}-${mesManana}`, titulo: `Ma\xF1ana se paga ${f.nombre}`, cuerpo: `${pesos(Number(f.monto))}${f.automatico ? " \xB7 se registra solo" : ""}`, url: "/finanzas/fijos" });
    }
  }
  if (a.registrar_gastos && toca(ahora, aMin(a.registrar_hora)) && !d.movs.some((m) => m.fecha === hoy)) {
    out.push({ clave: `g-${hoy}`, titulo: "\xBFGastaste algo hoy? \u{1F4B8}", cuerpo: "No has anotado movimientos. Reg\xEDstralo en 10 segundos.", url: "/finanzas/movimientos" });
  }
  if (a.semanal && ahora.dow === 0 && toca(ahora, 19 * 60)) {
    const desde = masDias(hoy, -6);
    const t = totales(d.movs.filter((m) => m.fecha >= desde && m.fecha <= hoy));
    let prog = 0, hech = 0;
    for (let i = 0; i < 7; i++) {
      const f = masDias(desde, i);
      for (const h of d.habitos) {
        if (h.pausado || !h.dias.includes(dowDe(f))) continue;
        prog++;
        if (d.regs.some((r) => r.habito_id === h.id && r.fecha === f)) hech++;
      }
    }
    const hechas = d.tareas.filter((x) => x.completada_en && x.completada_en.slice(0, 10) >= desde).length;
    out.push({
      clave: `s-${hoy}`,
      titulo: "Tu semana en Tiempo \u{1F4CA}",
      cuerpo: `Gastaste ${pesos(t.gastos)}, cumpliste el ${prog ? Math.round(hech / prog * 100) : 0} % de tus h\xE1bitos e hiciste ${hechas} tarea${hechas === 1 ? "" : "s"}.`,
      url: "/evolucion"
    });
  }
  return out;
}

// scripts/tiempo-push.ts
var cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type"
};
var json = (b, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...cors, "Content-Type": "application/json" } });
function claveServicio() {
  try {
    const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    if (k.default) return k.default;
  } catch {
  }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}
async function clavesVapid(db) {
  const { data } = await db.from("tiempo_push_config").select("publica, privada").eq("id", 1).maybeSingle();
  if (data) return data;
  const k = webpush.generateVAPIDKeys();
  await db.from("tiempo_push_config").upsert({ id: 1, publica: k.publicKey, privada: k.privateKey }, { onConflict: "id", ignoreDuplicates: true });
  const { data: d2, error } = await db.from("tiempo_push_config").select("publica, privada").eq("id", 1).single();
  if (error) throw error;
  return d2;
}
async function enviar(db, subs, aviso) {
  let ok = 0;
  const carga = JSON.stringify({ titulo: aviso.titulo, cuerpo: aviso.cuerpo, url: aviso.url, tag: aviso.clave });
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, carga, { TTL: 3600, urgency: "high" });
      ok++;
    } catch (e) {
      const code = e.statusCode;
      if (code === 404 || code === 410) await db.from("tiempo_push_suscripciones").delete().eq("id", s.id);
      else console.error("push", code, e.message);
    }
  }));
  return ok;
}
var filas = async (q) => {
  const { data, error } = await q;
  if (error) console.error(error);
  return data ?? [];
};
async function revisar(db) {
  const ahora = ahoraColombia();
  const subs = await filas(db.from("tiempo_push_suscripciones").select("*"));
  const porUsuario = /* @__PURE__ */ new Map();
  for (const s of subs) porUsuario.set(s.user_id, [...porUsuario.get(s.user_id) ?? [], s]);
  const mes = `${ahora.fecha.slice(0, 7)}-01`;
  const desdeMov = [mes, masDias(ahora.fecha, -6)].sort()[0];
  const desdeReg = masDias(ahora.fecha, -6);
  let enviados = 0;
  for (const [uid, susUsuario] of porUsuario) {
    const de = (t) => db.from(`tiempo_${t}`).select("*").eq("user_id", uid);
    const [aj, bloques, tareas, habitos, regs, recordatorios, presupuestos, categorias, movs, fijos, pagosFijos] = await Promise.all([
      db.from("tiempo_notif_ajustes").select("ajustes").eq("user_id", uid).maybeSingle(),
      filas(de("bloques")),
      filas(de("tareas")),
      filas(de("habitos")),
      filas(de("habitos_registros").gte("fecha", desdeReg)),
      filas(de("recordatorios").eq("fecha", ahora.fecha)),
      filas(de("presupuestos").eq("mes", mes)),
      filas(de("categorias")),
      filas(de("movimientos").gte("fecha", desdeMov)),
      filas(de("gastos_fijos")),
      filas(de("gastos_fijos_pagos").gte("mes", mes))
    ]);
    const ajustes = { ...AJUSTES_BASE, ...aj.data?.ajustes ?? {} };
    const avisos = avisosPendientes({ bloques, tareas, habitos, regs, recordatorios, presupuestos, categorias, movs, fijos, pagosFijos }, ajustes, ahora);
    if (!avisos.length) continue;
    const { data: nuevos } = await db.from("tiempo_push_enviados").upsert(avisos.map((a) => ({ user_id: uid, clave: a.clave })), { onConflict: "user_id,clave", ignoreDuplicates: true }).select("clave");
    const salen = new Set((nuevos ?? []).map((n) => n.clave));
    for (const a of avisos.filter((x) => salen.has(x.clave))) enviados += await enviar(db, susUsuario, a);
  }
  if (ahora.min < 5) await db.from("tiempo_push_enviados").delete().lt("enviado", new Date(Date.now() - 60 * 864e5).toISOString());
  return { usuarios: porUsuario.size, enviados, hora: ahora };
}
Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const db = createClient(Deno.env.get("SUPABASE_URL"), claveServicio(), { auth: { persistSession: false } });
    const cuerpo = req.method === "POST" ? await req.json().catch(() => ({})) : {};
    const accion = cuerpo.accion ?? new URL(req.url).searchParams.get("accion") ?? "revisar";
    const k = await clavesVapid(db);
    webpush.setVapidDetails("https://tiempo.mati085629.workers.dev", k.publica, k.privada);
    if (accion === "clave") return json({ clave: k.publica });
    if (accion === "probar") {
      const token = (req.headers.get("Authorization") ?? "").replace(/^Bearer /, "");
      const { data: u } = await db.auth.getUser(token);
      if (!u?.user) return json({ error: "Inicia sesi\xF3n para probar." }, 401);
      const subs = await filas(db.from("tiempo_push_suscripciones").select("*").eq("user_id", u.user.id));
      if (!subs.length) return json({ error: "Este usuario no tiene dispositivos activados." }, 400);
      const ok = await enviar(db, subs, { clave: `prueba-${Date.now()}`, titulo: "\xA1Funciona! \u{1F389}", cuerpo: "As\xED te van a llegar los avisos de Tiempo.", url: "/config" });
      return json({ ok, dispositivos: subs.length });
    }
    return json(await revisar(db));
  } catch (e) {
    console.error(e);
    return json({ error: e.message }, 500);
  }
});
