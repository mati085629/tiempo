// Adivina la categoría de un movimiento a partir de su descripción. Funciones puras: las usan el
// formulario a mano, los correos del banco y la función de Supabase `tiempo-push`.
// Orden: 1) lo que el usuario eligió antes para esa misma descripción, 2) el nombre de una categoría
// escrito en el texto, 3) comercios y palabras conocidas.
import type { Categoria, TipoMov } from './tipos';

/** Sin tildes, en minúsculas y solo letras y números separados por un espacio. */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
}

const RUIDO = new Set(['sas', 'sa', 'ltda', 'colombia', 'bogota', 'medellin', 'cali', 'co', 'com', 'www', 'tienda', 'sucursal', 'dl', 'de', 'del', 'la', 'el', 'los', 'las', 'en', 'y', 'a']);

/** Clave para reconocer el mismo comercio: "RAPPI COLOMBIA*DL" y "Rappi" dan "rappi". */
export function claveComercio(s: string): string {
  const palabras = normalizar(s).split(' ').filter(Boolean);
  const utiles = palabras.filter((p) => !RUIDO.has(p) && !/^\d{3,}$/.test(p));
  return (utiles.length ? utiles : palabras).join(' ');
}

/** Algo que ya tiene categoría: sirve de ejemplo para los siguientes. */
export interface Ejemplo { texto: string; tipo: TipoMov; categoria_id: string; fecha: string }

// Cada grupo: palabras que lo delatan → nombres de categoría donde encaja, en orden de preferencia.
const GRUPOS: { tipo: TipoMov; claves: string[]; categorias: string[] }[] = [
  { tipo: 'gasto', categorias: ['gasolina', 'transporte'], claves: ['gasolina', 'terpel', 'texaco', 'primax', 'biomax', 'esso', 'mobil', 'petrobras', 'estacion de servicio', 'eds'] },
  { tipo: 'gasto', categorias: ['parqueadero', 'transporte'], claves: ['parqueadero', 'parking', 'parqueo', 'city parking'] },
  { tipo: 'gasto', categorias: ['transporte'], claves: ['uber', 'didi', 'cabify', 'indrive', 'yango', 'taxi', 'transmilenio', 'tullave', 'metro', 'civica', 'bus', 'buses', 'sitp', 'peaje', 'flypass', 'pasaje', 'pasajes', 'terminal de transporte'] },
  { tipo: 'gasto', categorias: ['almuerzos', 'comida', 'restaurantes', 'domicilios'], claves: ['rappi', 'ifood', 'didi food', 'uber eats', 'restaurante', 'rest', 'almuerzo', 'comida', 'desayuno', 'cena', 'mcdonalds', 'mc donalds', 'kfc', 'frisby', 'el corral', 'burger king', 'hamburguesa', 'subway', 'presto', 'kokoriko', 'crepes', 'dominos', 'pizza', 'pizzeria', 'papa johns', 'jenos', 'tostao', 'juan valdez', 'starbucks', 'dunkin', 'cafe', 'cafeteria', 'panaderia', 'asadero', 'sandwich', 'qbano', 'sushi', 'comidas'] },
  { tipo: 'gasto', categorias: ['mercado', 'comida'], claves: ['d1', 'koba', 'ara', 'jeronimo martins', 'exito', 'almacenes exito', 'carulla', 'jumbo', 'metro cencosud', 'cencosud', 'olimpica', 'makro', 'pricesmart', 'surtimax', 'euro supermercado', 'supermercado', 'mercado', 'dolarcity', 'minimercado', 'fruver', 'oxxo', 'consumo'] },
  { tipo: 'gasto', categorias: ['lavanderia', 'servicios'], claves: ['lavanderia', 'lavado', 'laundry', 'lavaseco'] },
  { tipo: 'gasto', categorias: ['salud'], claves: ['drogueria', 'farmacia', 'farmatodo', 'cruz verde', 'la rebaja', 'locatel', 'colsubsidio', 'eps', 'clinica', 'hospital', 'medico', 'odontologia', 'odontologo', 'laboratorio', 'optica', 'smart fit', 'smartfit', 'bodytech', 'gym', 'gimnasio'] },
  { tipo: 'gasto', categorias: ['entretenimiento', 'suscripciones', 'salidas'], claves: ['netflix', 'spotify', 'disney', 'hbo', 'max', 'prime video', 'youtube', 'steam', 'playstation', 'xbox', 'nintendo', 'cine colombia', 'cinemark', 'procinal', 'cinepolis', 'cine', 'tuboleta', 'eticket', 'crunchyroll', 'twitch'] },
  { tipo: 'gasto', categorias: ['salidas', 'entretenimiento'], claves: ['bar', 'discoteca', 'club', 'gastrobar', 'cerveceria', 'cerveza', 'licores', 'licorera', 'bbc', 'trago', 'fiesta', 'rumba'] },
  { tipo: 'gasto', categorias: ['estudio', 'educacion', 'universidad'], claves: ['universidad', 'matricula', 'libreria', 'panamericana', 'papeleria', 'fotocopias', 'copias', 'udemy', 'coursera', 'platzi', 'icetex', 'semestre', 'libro', 'libros'] },
  { tipo: 'gasto', categorias: ['servicios'], claves: ['epm', 'enel', 'codensa', 'vanti', 'acueducto', 'etb', 'claro', 'comcel', 'movistar', 'tigo', 'wom', 'virgin mobile', 'internet', 'recarga', 'triple a', 'emcali', 'gases', 'luz', 'agua'] },
  { tipo: 'gasto', categorias: ['arriendo', 'vivienda'], claves: ['arriendo', 'arrendamiento', 'inmobiliaria', 'administracion'] },
  { tipo: 'ingreso', categorias: ['salario'], claves: ['nomina', 'salario', 'sueldo', 'quincena'] },
  { tipo: 'ingreso', categorias: ['beca'], claves: ['beca', 'icetex', 'jovenes en accion', 'generacion e'] },
];

const contiene = (texto: string, frase: string) => ` ${texto} `.includes(` ${frase} `);
const singular = (s: string) => s.split(' ').map((p) => p.replace(/([aeiou])s$/, '$1')).join(' ');

/** Categoría sugerida, o null si no hay pista. `ejemplos` = movimientos anteriores ya categorizados. */
export function sugerirCategoria(texto: string, tipo: TipoMov, categorias: Categoria[], ejemplos: Ejemplo[]): string | null {
  const limpio = normalizar(texto);
  if (!limpio) return null;
  const propias = categorias.filter((c) => c.tipo === tipo);
  const existe = new Set(propias.map((c) => c.id));

  // 1) Lo más reciente que el usuario tiene con esa misma descripción (así aprende de sus correcciones).
  const clave = claveComercio(texto);
  let mejor: Ejemplo | null = null;
  for (const e of ejemplos) {
    if (e.tipo !== tipo || !existe.has(e.categoria_id) || claveComercio(e.texto) !== clave) continue;
    if (!mejor || e.fecha > mejor.fecha) mejor = e;
  }
  if (mejor) return mejor.categoria_id;

  // 2) Escribió el nombre de una categoría. Gana el nombre más largo ("Salidas Sarah" antes que "Salidas").
  const sing = singular(limpio);
  const porNombre = propias.filter((c) => { const n = singular(normalizar(c.nombre)); return n && n !== 'otro' && contiene(sing, n); })
    .sort((a, b) => b.nombre.length - a.nombre.length)[0];
  if (porNombre) return porNombre.id;

  // 3) Comercios conocidos. Gana la pista más larga ("uber eats" antes que "uber").
  const pistas = GRUPOS.filter((g) => g.tipo === tipo)
    .flatMap((g) => g.claves.filter((k) => contiene(limpio, k)).map((k) => ({ k, g })))
    .sort((a, b) => b.k.length - a.k.length);
  for (const { g } of pistas) {
    for (const nombre of g.categorias) {
      const c = propias.find((x) => singular(normalizar(x.nombre)) === singular(nombre));
      if (c) return c.id;
    }
  }
  return null;
}
