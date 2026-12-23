// ARCHIVO GENERADO con `npm run armar-push` desde scripts/tiempo-push.ts. Pegar completo en Supabase → Edge Functions → tiempo-push → Code.
// scripts/tiempo-push.ts
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

// src/lib/categorizar.ts
function normalizar(s) {
  return s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}
var RUIDO = /* @__PURE__ */ new Set(["sas", "sa", "ltda", "colombia", "bogota", "medellin", "cali", "co", "com", "www", "tienda", "sucursal", "dl", "de", "del", "la", "el", "los", "las", "en", "y", "a"]);
function claveComercio(s) {
  const palabras = normalizar(s).split(" ").filter(Boolean);
  const utiles = palabras.filter((p) => !RUIDO.has(p) && !/^\d{3,}$/.test(p));
  return (utiles.length ? utiles : palabras).join(" ");
}
var GRUPOS = [
  { tipo: "gasto", categorias: ["gasolina", "transporte"], claves: ["gasolina", "terpel", "texaco", "primax", "biomax", "esso", "mobil", "petrobras", "estacion de servicio", "eds"] },
  { tipo: "gasto", categorias: ["parqueadero", "transporte"], claves: ["parqueadero", "parking", "parqueo", "city parking"] },
  { tipo: "gasto", categorias: ["transporte"], claves: ["uber", "didi", "cabify", "indrive", "yango", "taxi", "transmilenio", "tullave", "metro", "civica", "bus", "buses", "sitp", "peaje", "flypass", "pasaje", "pasajes", "terminal de transporte"] },
  { tipo: "gasto", categorias: ["almuerzos", "comida", "restaurantes", "domicilios"], claves: ["rappi", "ifood", "didi food", "uber eats", "restaurante", "rest", "almuerzo", "comida", "desayuno", "cena", "mcdonalds", "mc donalds", "kfc", "frisby", "el corral", "burger king", "hamburguesa", "subway", "presto", "kokoriko", "crepes", "dominos", "pizza", "pizzeria", "papa johns", "jenos", "tostao", "juan valdez", "starbucks", "dunkin", "cafe", "cafeteria", "panaderia", "asadero", "sandwich", "qbano", "sushi", "comidas"] },
  { tipo: "gasto", categorias: ["mercado", "comida"], claves: ["d1", "koba", "ara", "jeronimo martins", "exito", "almacenes exito", "carulla", "jumbo", "metro cencosud", "cencosud", "olimpica", "makro", "pricesmart", "surtimax", "euro supermercado", "supermercado", "mercado", "dolarcity", "minimercado", "fruver", "oxxo", "consumo"] },
  { tipo: "gasto", categorias: ["lavanderia", "servicios"], claves: ["lavanderia", "lavado", "laundry", "lavaseco"] },
  { tipo: "gasto", categorias: ["salud"], claves: ["drogueria", "farmacia", "farmatodo", "cruz verde", "la rebaja", "locatel", "colsubsidio", "eps", "clinica", "hospital", "medico", "odontologia", "odontologo", "laboratorio", "optica", "smart fit", "smartfit", "bodytech", "gym", "gimnasio"] },
  { tipo: "gasto", categorias: ["entretenimiento", "suscripciones", "salidas"], claves: ["netflix", "spotify", "disney", "hbo", "max", "prime video", "youtube", "steam", "playstation", "xbox", "nintendo", "cine colombia", "cinemark", "procinal", "cinepolis", "cine", "tuboleta", "eticket", "crunchyroll", "twitch"] },
  { tipo: "gasto", categorias: ["salidas", "entretenimiento"], claves: ["bar", "discoteca", "club", "gastrobar", "cerveceria", "cerveza", "licores", "licorera", "bbc", "trago", "fiesta", "rumba"] },
  { tipo: "gasto", categorias: ["estudio", "educacion", "universidad"], claves: ["universidad", "matricula", "libreria", "panamericana", "papeleria", "fotocopias", "copias", "udemy", "coursera", "platzi", "icetex", "semestre", "libro", "libros"] },
  { tipo: "gasto", categorias: ["servicios"], claves: ["epm", "enel", "codensa", "vanti", "acueducto", "etb", "claro", "comcel", "movistar", "tigo", "wom", "virgin mobile", "internet", "recarga", "triple a", "emcali", "gases", "luz", "agua"] },
  { tipo: "gasto", categorias: ["arriendo", "vivienda"], claves: ["arriendo", "arrendamiento", "inmobiliaria", "administracion"] },
  { tipo: "ingreso", categorias: ["salario"], claves: ["nomina", "salario", "sueldo", "quincena"] },
  { tipo: "ingreso", categorias: ["beca"], claves: ["beca", "icetex", "jovenes en accion", "generacion e"] }
];
var contiene = (texto, frase) => ` ${texto} `.includes(` ${frase} `);
var singular = (s) => s.split(" ").map((p) => p.replace(/([aeiou])s$/, "$1")).join(" ");
function sugerirCategoria(texto, tipo, categorias, ejemplos) {
  const limpio = normalizar(texto);
  if (!limpio) return null;
  const propias = categorias.filter((c) => c.tipo === tipo);
  const existe = new Set(propias.map((c) => c.id));
  const clave = claveComercio(texto);
  let mejor = null;
  for (const e of ejemplos) {
    if (e.tipo !== tipo || !existe.has(e.categoria_id) || claveComercio(e.texto) !== clave) continue;
    if (!mejor || e.fecha > mejor.fecha) mejor = e;
  }
  if (mejor) return mejor.categoria_id;
  const sing = singular(limpio);
  const porNombre = propias.filter((c) => {
    const n = singular(normalizar(c.nombre));
    return n && n !== "otro" && contiene(sing, n);
  }).sort((a, b) => b.nombre.length - a.nombre.length)[0];
  if (porNombre) return porNombre.id;
  const pistas = GRUPOS.filter((g) => g.tipo === tipo).flatMap((g) => g.claves.filter((k) => contiene(limpio, k)).map((k) => ({ k, g }))).sort((a, b) => b.k.length - a.k.length);
  for (const { g } of pistas) {
    for (const nombre2 of g.categorias) {
      const c = propias.find((x) => singular(normalizar(x.nombre)) === singular(nombre2));
      if (c) return c.id;
    }
  }
  return null;
}

// src/lib/formato.ts
var fmt = new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 });
function pesos(n) {
  const v = Math.round(n);
  return `${v < 0 ? "-" : ""}$${fmt.format(Math.abs(v))}`;
}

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
  semanal: true,
  banco: true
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

// src/lib/banco.ts
function leerValor(s) {
  const t = s.replace(/[.,]+$/, "");
  const ult = Math.max(t.lastIndexOf("."), t.lastIndexOf(","));
  const decimales = ult >= 0 ? t.length - ult - 1 : 0;
  if (ult >= 0 && decimales > 0 && decimales < 3) return Number(`${t.slice(0, ult).replace(/[.,]/g, "")}.${t.slice(ult + 1)}`);
  return Number(t.replace(/[.,]/g, ""));
}
var VERBOS = [
  { clase: "devolucion", tipo: "ingreso", r: /\b(devoluci[oó]n|reverso|reversi[oó]n|reversamos|te devolvi\w+|reembolso)\b/i },
  { clase: "pago_tarjeta", tipo: "gasto", r: /\b(pagaste|pago|abonaste|abono)\b.{0,60}?\ba (tu|su|la) (tarjeta|t\.?\s?cred)|\bpago de (tu |su |la )?(tarjeta|t\.?\s?cred)/i },
  { clase: "recibido", tipo: "ingreso", r: /\b(recibiste|te consignaron|consignaci[oó]n|te enviaron|te transfirieron|abono)\b/i },
  { clase: "retiro", tipo: "gasto", r: /\b(retiraste|retiro)\b/i },
  { clase: "compra", tipo: "gasto", r: /\b(compraste|compra)\b/i },
  { clase: "transferencia_enviada", tipo: "gasto", r: /\b(transferiste|transferencia|enviaste)\b/i },
  { clase: "pago", tipo: "gasto", r: /\b(pagaste|pago)\b/i }
];
var VALOR = /(US\$|USD|EUR|COP|\$)\s*\$?\s*(\d[\d.,]*)/i;
var NO_PASO = /\b(no (fue )?exitos[ao]|rechazad[ao]|declinad[ao]|no pudimos|no se (pudo|realiz[oó])|fallid[ao]|cancelad[ao])\b/i;
var FIN = String.raw`(?=\s*(?:,|\.\s|\.?$|\s(?:con (?:tu|la|su)\b|desde\b|en (?:tu|su)\b|de (?:tu|su)\b|por\b|el \d|a las\b|\d{1,2}:\d{2}|\d{1,2}\/\d{1,2}\/)))`;
function titulo(s) {
  const letras = s.replace(/\b(de|del|la|el|y|a)\b/g, "");
  if (letras !== letras.toUpperCase()) return s;
  return s.toLowerCase().replace(/(^|[\s*./-])([a-záéíóúñ]+)/g, (_, a, b, i) => a + (i > 0 && /^(de|del|la|el|y)$/.test(b) ? b : b[0].toUpperCase() + b.slice(1)));
}
function nombre(texto, clase) {
  const prueba = (r) => {
    const m = texto.match(new RegExp(r + FIN, "i"));
    return m ? m[1].replace(/\s+/g, " ").trim().replace(/[\s.,;:]+$/, "") : "";
  };
  const V = String.raw`(?:US\$|USD|EUR|COP|\$)\s*\$?\s*\d[\d.,]*\s+`;
  let s = "";
  if (clase === "compra" || clase === "retiro") s = prueba(V + String.raw`en (.{2,60}?)`) || prueba(String.raw`\ben (.{2,60}?)`);
  else if (clase === "recibido") s = prueba(V + String.raw`de (.{2,60}?)`) || prueba(String.raw`\b(?:pago|transferencia|consignaci[oó]n) de (.{2,60}?)`);
  else if (clase === "pago" || clase === "transferencia_enviada") {
    s = prueba(V + String.raw`(?:a|en) (?:la llave |la cuenta )?(.{2,60}?)`) || prueba(String.raw`\b(?:desde|de) (?:tu|su) (?:cuenta|producto)[^a-z]*(?:de ahorros)?[^a-z]*\s(?:a|en) (?:la llave |la cuenta )?(.{2,60}?)`);
  }
  if (/^(tu|su) (cuenta|producto)/i.test(s)) return "";
  const cuenta = s.match(/^\W*(?:cuenta\W*)?(\d{4,})$/i);
  return cuenta ? `Cuenta *${cuenta[1].slice(-4)}` : titulo(s);
}
var fechaColombia = (instante) => new Date(new Date(instante).getTime() - 5 * 36e5).toISOString().slice(0, 10);
function fechaDe(texto, recibido) {
  const real = fechaColombia(recibido);
  const a = texto.match(/\b(\d{1,2})\/(\d{1,2})\/(\d{4}|\d{2})\b/);
  const b = texto.match(/\b(\d{4})[/-](\d{1,2})[/-](\d{1,2})\b/);
  const p = b ? [b[1], b[2], b[3]] : a ? [a[3].length === 2 ? `20${a[3]}` : a[3], a[2], a[1]] : null;
  if (!p) return real;
  const f = `${p[0]}-${p[1].padStart(2, "0")}-${p[2].padStart(2, "0")}`;
  const d = /* @__PURE__ */ new Date(`${f}T12:00:00Z`);
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== f || f < masDias(real, -10) || f > masDias(real, 1)) return real;
  return f;
}
function leerAlerta(original, recibido) {
  const texto = original.replace(/\s+/g, " ").trim();
  if (NO_PASO.test(texto)) return null;
  const v = texto.match(VALOR);
  if (!v || v.index === void 0) return null;
  const desde = Math.max(0, v.index - 140);
  const antes = texto.slice(desde, v.index);
  const despues = texto.slice(v.index, v.index + 260);
  const frase = antes + despues;
  const cerca = antes + despues.slice(0, 90);
  const candidato = VERBOS.find(({ r, clase }) => r.test(clase === "pago_tarjeta" ? cerca : antes));
  if (!candidato) return null;
  const monto = leerValor(v[2]);
  if (!(monto > 0)) return null;
  const hora = despues.match(/\b(\d{1,2}):(\d{2})(?::\d{2})?\b/);
  const enPesos = !/us|eur/i.test(v[1]);
  return {
    clase: candidato.clase,
    tipo: candidato.tipo,
    monto: enPesos ? Math.round(monto) : monto,
    enPesos,
    comercio: nombre(frase, candidato.clase),
    fecha: fechaDe(despues, recibido),
    hora: hora ? `${hora[1].padStart(2, "0")}:${hora[2]}` : null,
    credito: /t\.?\s?cred|tarjeta de cr[eé]dito/i.test(frase)
  };
}
var ultimoDia = (mes) => new Date(Date.UTC(Number(mes.slice(0, 4)), Number(mes.slice(5, 7)), 0)).getUTCDate();
var dias = (a, b) => Math.abs(Date.parse(`${a}T12:00:00Z`) - Date.parse(`${b}T12:00:00Z`)) / 864e5;
var cuentaBanco = (cuentas) => cuentas.find((c) => /bancolombia/i.test(c.nombre) && c.tipo !== "tarjeta") ?? cuentas.find((c) => c.tipo === "banco") ?? null;
var NOMBRE_CLASE = {
  compra: "Compra",
  pago: "Pago",
  pago_tarjeta: "Pago de tarjeta",
  transferencia_enviada: "Transferencia enviada",
  recibido: "Transferencia recibida",
  retiro: "Retiro",
  devolucion: "Devoluci\xF3n"
};
var descripcionAlerta = (a) => a.comercio || NOMBRE_CLASE[a.clase];
function ejemplosDe(movs, correos) {
  const porId = new Map(movs.map((m) => [m.id, m]));
  const out = [];
  for (const m of movs) if (m.categoria_id && normalizar(m.descripcion)) out.push({ texto: m.descripcion, tipo: m.tipo, categoria_id: m.categoria_id, fecha: m.categoria_en ?? m.creado });
  for (const c of correos) {
    const m = c.movimiento_id ? porId.get(c.movimiento_id) : void 0;
    const comercio = m?.categoria_id ? leerAlerta(c.texto, c.recibido)?.comercio : "";
    if (m?.categoria_id && comercio) out.push({ texto: comercio, tipo: m.tipo, categoria_id: m.categoria_id, fecha: m.categoria_en ?? m.creado });
  }
  return out;
}
function cuentaPropia(a, banco, ctx) {
  if (!a.comercio || !banco) return null;
  const clave = claveComercio(a.comercio);
  const anteriores = ctx.correos.filter((c) => c.movimiento_id || c.transferencia_id).sort((x, y) => y.recibido.localeCompare(x.recibido));
  for (const c of anteriores) {
    const otra = leerAlerta(c.texto, c.recibido);
    if (!otra || otra.tipo !== a.tipo || otra.clase !== a.clase || claveComercio(otra.comercio) !== clave) continue;
    const t = c.transferencia_id ? ctx.trans.find((x) => x.id === c.transferencia_id) : void 0;
    if (!t) return null;
    const id = t.origen_id === banco.id ? t.destino_id : t.origen_id;
    return ctx.cuentas.some((x) => x.id === id) ? id : null;
  }
  return null;
}
function fijoPendiente(a, fijos, pagos) {
  if (a.tipo !== "gasto") return void 0;
  for (const fijo of fijos) {
    if (!fijo.activo || Number(fijo.monto) !== a.monto) continue;
    const base = `${a.fecha.slice(0, 7)}-01`;
    for (const mes of [base, `${masDias(base, -1).slice(0, 7)}-01`, `${masDias(base, 32).slice(0, 7)}-01`]) {
      const dia = `${mes.slice(0, 8)}${String(Math.min(fijo.dia, ultimoDia(mes))).padStart(2, "0")}`;
      if (dias(dia, a.fecha) <= 5 && !pagos.some((p) => p.gasto_fijo_id === fijo.id && p.mes === mes)) return { fijo, mes };
    }
  }
  return void 0;
}
function decidir(correo, ctx) {
  const a = leerAlerta(correo.texto, correo.recibido);
  if (!a) {
    const t = correo.texto;
    const dudoso = VALOR.test(t) && !NO_PASO.test(t) && /\b(compr|transfer|recib|retir|pag|consign|d[eé]bit)\w*/i.test(t) && /\*\s?\d{4}|\b(cuenta|t\.?\s?deb|t\.?\s?cred|producto)\b/i.test(t);
    return { estado: dudoso ? "por_confirmar" : "ignorado", motivo: "no_entendido", alerta: null, registrar: false };
  }
  if (a.hora && ctx.correos.some((c) => {
    if (c.id === correo.id || c.estado === "nuevo" || c.estado === "ignorado") return false;
    const b = leerAlerta(c.texto, c.recibido);
    return !!b && b.hora === a.hora && b.fecha === a.fecha && b.monto === a.monto && b.clase === a.clase && b.comercio === a.comercio;
  })) return { estado: "ignorado", motivo: "repetido", alerta: a, registrar: false };
  const banco = cuentaBanco(ctx.cuentas);
  const tarjeta = ctx.cuentas.find((c) => c.tipo === "tarjeta") ?? null;
  const efectivo = ctx.cuentas.find((c) => c.tipo === "efectivo") ?? null;
  const descripcion = descripcionAlerta(a);
  const cuenta_id = (a.credito && a.clase === "compra" ? tarjeta : banco)?.id ?? null;
  const movimiento = {
    tipo: a.tipo,
    monto: a.monto,
    descripcion,
    cuenta_id,
    fecha: a.fecha,
    categoria_id: a.comercio ? sugerirCategoria(a.comercio, a.tipo, ctx.categorias, ejemplosDe(ctx.movs, ctx.correos)) : null
  };
  const base = { alerta: a, movimiento, registrar: false };
  const esperar = (motivo, mas = {}) => ({ ...base, estado: "por_confirmar", motivo, ...mas });
  const entre = (origen, destino) => ({ monto: a.monto, origen_id: origen, destino_id: destino, descripcion, fecha: a.fecha });
  if (!a.enPesos) return esperar("moneda");
  if (a.clase === "devolucion") return esperar("devolucion");
  const otra = a.clase === "retiro" ? efectivo?.id : a.clase === "pago_tarjeta" ? tarjeta?.id : cuentaPropia(a, banco, ctx);
  if (otra && banco && otra !== banco.id) {
    const transferencia = a.tipo === "gasto" ? entre(banco.id, otra) : entre(otra, banco.id);
    const usadas = new Set(ctx.correos.map((c) => c.transferencia_id));
    const ya = ctx.trans.some((t) => !usadas.has(t.id) && Number(t.monto) === a.monto && t.origen_id === transferencia.origen_id && t.destino_id === transferencia.destino_id && dias(t.fecha, a.fecha) <= 1);
    return ya ? esperar("repetido", { transferencia }) : { ...base, movimiento: void 0, estado: "listo", transferencia, registrar: true };
  }
  const enlazados = new Set(ctx.correos.map((c) => c.movimiento_id));
  const parecido = ctx.movs.filter((m) => m.tipo === a.tipo && Number(m.monto) === a.monto && !enlazados.has(m.id) && dias(m.fecha, a.fecha) <= (m.gasto_fijo_id ? 5 : 1)).sort((x, y) => dias(x.fecha, a.fecha) - dias(y.fecha, a.fecha))[0];
  if (parecido) return esperar("repetido", { parecido });
  const fijo = fijoPendiente(a, ctx.fijos, ctx.pagos);
  if (fijo) return esperar("fijo", { fijo });
  if (a.clase === "retiro") return esperar("retiro");
  if (a.clase === "pago_tarjeta") return esperar("tarjeta");
  return movimiento.categoria_id ? { ...base, estado: "listo", registrar: true } : esperar("categoria", { registrar: true });
}
var PREGUNTA = {
  categoria: "Ya qued\xF3 anotado. \xBFEn qu\xE9 categor\xEDa va?",
  repetido: "\xBFEs el mismo que ya hab\xEDas anotado?",
  fijo: "Parece uno de tus gastos fijos. \xBFLo marco pagado?",
  moneda: "Vino en otra moneda. Pon el valor en pesos.",
  tarjeta: "Pago de tarjeta de cr\xE9dito. Conf\xEDrmalo en la app.",
  retiro: "Retiro en efectivo. Conf\xEDrmalo en la app.",
  devolucion: "Parece una devoluci\xF3n. Conf\xEDrmalo en la app.",
  no_entendido: "Lleg\xF3 un movimiento que no entend\xED. Rev\xEDsalo en la app."
};
function avisosBanco(resueltos, categorias, ahora = /* @__PURE__ */ new Date()) {
  const recientes = resueltos.filter((r) => r.decision.estado !== "ignorado" && ahora.getTime() - Date.parse(r.correo.recibido) < 864e5);
  if (!recientes.length) return [];
  const clave = `banco-${recientes[0].correo.id}`;
  if (recientes.length > 4) {
    const faltan = recientes.filter((r) => r.decision.estado === "por_confirmar").length;
    return [{ clave, titulo: `Llegaron ${recientes.length} movimientos de Bancolombia \u{1F3E6}`, cuerpo: faltan ? `${faltan} por confirmar.` : "Todos quedaron con su categor\xEDa.", url: "/finanzas/banco" }];
  }
  return recientes.map(({ correo, decision: d }) => {
    const a = d.alerta;
    const que = !a ? "Movimiento de Bancolombia" : !a.enPesos ? `Compra en ${descripcionAlerta(a)}` : d.transferencia ? `${descripcionAlerta(a)}: ${pesos(a.monto)}` : a.tipo === "ingreso" ? `Recibiste ${pesos(a.monto)}${a.comercio ? ` de ${a.comercio}` : ""}` : `Gastaste ${pesos(a.monto)}${a.comercio ? ` en ${a.comercio}` : ""}`;
    const categoria = categorias.find((c) => c.id === d.movimiento?.categoria_id)?.nombre;
    return {
      clave: `banco-${correo.id}`,
      titulo: que,
      url: "/finanzas/banco",
      cuerpo: d.estado === "por_confirmar" ? PREGUNTA[d.motivo ?? "no_entendido"] : d.transferencia ? "Qued\xF3 como transferencia entre tus cuentas." : `Qued\xF3 en ${categoria}. \xBFEst\xE1 bien? Toca para cambiarlo.`
    };
  });
}

// src/lib/bancoProceso.ts
async function resolverCorreo(db, id, estado, d = {}) {
  const { data, error } = await db.rpc("tiempo_banco_resolver", {
    p_correo: id,
    p_estado: estado,
    p_movimiento: d.movimiento ?? null,
    p_transferencia: d.transferencia ?? null,
    p_enlazar: d.enlazar ?? null,
    p_fijo: d.fijo?.id ?? null,
    p_mes: d.fijo?.mes ?? null
  });
  if (error) throw new Error(error.message);
  return !!data;
}
async function cargarContexto(db, uid) {
  const leer = async (tabla, orden) => {
    let q = db.from(`tiempo_${tabla}`).select("*").eq("user_id", uid);
    if (orden) q = q.order(orden, { ascending: false });
    const { data, error } = await q.limit(1e3);
    if (error) throw new Error(error.message);
    return data ?? [];
  };
  const [cuentas, categorias, movs, trans, correos, fijos, pagos] = await Promise.all([
    leer("cuentas"),
    leer("categorias"),
    leer("movimientos", "fecha"),
    leer("transferencias", "fecha"),
    leer("banco_correos", "recibido"),
    leer("gastos_fijos"),
    leer("gastos_fijos_pagos", "mes")
  ]);
  cuentas.sort((a, b) => a.orden - b.orden);
  return { cuentas, categorias, movs, trans, correos, fijos, pagos };
}
async function procesarCorreos(db, uid) {
  const { count, error } = await db.from("tiempo_banco_correos").select("id", { count: "exact", head: true }).eq("user_id", uid).eq("estado", "nuevo");
  if (error || !count) return [];
  let ctx = await cargarContexto(db, uid);
  const nuevos = ctx.correos.filter((c) => c.estado === "nuevo").sort((a, b) => a.recibido.localeCompare(b.recibido));
  const hechos = [];
  for (const correo of nuevos) {
    const decision = decidir(correo, ctx);
    const ok = await resolverCorreo(db, correo.id, decision.estado, decision.registrar ? { movimiento: decision.transferencia ? void 0 : decision.movimiento, transferencia: decision.transferencia } : {});
    if (ok) hechos.push({ correo, decision });
    if (nuevos.length > 1) ctx = await cargarContexto(db, uid);
  }
  return hechos;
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
  const delBanco = /* @__PURE__ */ new Map();
  const conCorreo = await filas(db.from("tiempo_banco_correos").select("user_id").eq("estado", "nuevo"));
  for (const uid of new Set(conCorreo.map((c) => c.user_id))) {
    try {
      delBanco.set(uid, await procesarCorreos(db, uid));
    } catch (e) {
      console.error("banco", e);
    }
  }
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
    if (ajustes.banco) avisos.push(...avisosBanco(delBanco.get(uid) ?? [], categorias));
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
