// Asistente IA de Tiempo. Recibe el mensaje del usuario, arma el contexto con sus datos
// (agenda, tareas, hábitos, finanzas del mes) y le pide a Claude una respuesta y, si aplica,
// acciones propuestas (crear bloques, tareas, recordatorios, movimientos, hábitos o borrar bloques).
// Las acciones NO se ejecutan aquí: la app las muestra y el usuario las confirma con un botón.
//
// Secreto necesario: ANTHROPIC_API_KEY (Supabase → Edge Functions → Secrets).
import Anthropic from 'npm:@anthropic-ai/sdk';
import { createClient } from 'npm:@supabase/supabase-js@2';

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const nulo = (t: string) => ({ type: [t, 'null'] });

const ESQUEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['respuesta', 'acciones'],
  properties: {
    respuesta: { type: 'string', description: 'Respuesta para Mati en español, breve y en Markdown sencillo.' },
    acciones: {
      type: 'array',
      description: 'Cambios propuestos. Vacío si solo es conversación. La app pide confirmación antes de ejecutarlos.',
      items: {
        type: 'object',
        additionalProperties: false,
        required: ['tipo', 'titulo', 'fecha', 'dia_semana', 'inicio', 'fin', 'lugar', 'bloque_tipo', 'monto', 'movimiento', 'categoria', 'prioridad', 'bloque_id'],
        properties: {
          tipo: { type: 'string', enum: ['crear_bloque', 'borrar_bloque', 'crear_tarea', 'crear_recordatorio', 'crear_movimiento', 'crear_habito'] },
          titulo: { type: 'string' },
          fecha: { ...nulo('string'), description: 'AAAA-MM-DD' },
          dia_semana: { ...nulo('integer'), description: '0=domingo..6=sábado, para bloques que se repiten cada semana' },
          inicio: { ...nulo('string'), description: 'HH:MM' },
          fin: { ...nulo('string'), description: 'HH:MM' },
          lugar: nulo('string'),
          bloque_tipo: { ...nulo('string'), description: 'clase, evento, entreno o personal' },
          monto: nulo('number'),
          movimiento: { ...nulo('string'), description: 'gasto o ingreso' },
          categoria: { ...nulo('string'), description: 'Nombre exacto de una categoría existente' },
          prioridad: { ...nulo('string'), description: 'baja, media o alta' },
          bloque_id: { ...nulo('string'), description: 'id del bloque, solo para borrar_bloque' },
        },
      },
    },
  },
};

const SISTEMA = `Eres el asistente de Tiempo, la app personal de Mati (Colombia) para organizar su horario de universidad, hábitos, tareas y finanzas en pesos colombianos.
Hablas en español de Colombia, cercano y directo. Respuestas cortas: listas breves, sin relleno.
Usa solo los datos del contexto; si algo no está, dilo. Los montos van como $1.236.000.
Cuando Mati pida crear, mover o borrar cosas, propón las acciones exactas en "acciones" y explica en "respuesta" lo que vas a hacer; la app le pedirá confirmar.
Antes de proponer bloques nuevos revisa choques con los existentes y avisa cuáles chocan.
Para "organizar mi día" propone un plan por horas usando los huecos libres de la agenda y las tareas pendientes por urgencia.`;

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const auth = req.headers.get('Authorization') ?? '';
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: auth } } });
    const { data: u } = await sb.auth.getUser();
    if (!u.user) return json({ error: 'Sin sesión' }, 401);

    const { mensaje, hoy } = await req.json() as { mensaje: string; hoy: string };
    const mes = hoy.slice(0, 7);
    const [bloques, tareas, habitos, movs, cats, historial] = await Promise.all([
      sb.from('tiempo_bloques').select('id,titulo,tipo,dia_semana,fecha,inicio,fin,lugar'),
      sb.from('tiempo_tareas').select('titulo,prioridad,fecha,hora,estado').neq('estado', 'hecha').limit(60),
      sb.from('tiempo_habitos').select('nombre,dias,momento,pausado'),
      sb.from('tiempo_movimientos').select('fecha,descripcion,tipo,monto,categoria_id').gte('fecha', `${mes}-01`).limit(500),
      sb.from('tiempo_categorias').select('id,nombre,tipo'),
      sb.from('tiempo_ia_mensajes').select('rol,contenido').order('creado', { ascending: false }).limit(12),
    ]);
    const nombreCat = new Map((cats.data ?? []).map((c) => [c.id, c.nombre]));
    const contexto = {
      hoy,
      dia_semana_hoy: new Date(`${hoy}T12:00:00`).getDay(),
      agenda: bloques.data,
      tareas_pendientes: tareas.data,
      habitos: habitos.data,
      categorias: cats.data?.map((c) => `${c.nombre} (${c.tipo})`),
      movimientos_del_mes: movs.data?.map((m) => ({ ...m, categoria: nombreCat.get(m.categoria_id) })),
    };

    const previos = (historial.data ?? []).reverse().map((m) => ({ role: m.rol === 'usuario' ? 'user' as const : 'assistant' as const, content: m.contenido }));
    // La API pide que la conversación empiece con el usuario.
    while (previos.length && previos[0].role !== 'user') previos.shift();

    const client = new Anthropic({ apiKey: Deno.env.get('ANTHROPIC_API_KEY') });
    const r = await client.beta.messages.create({
      model: 'claude-opus-5-5',
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
      output_config: { effort: 'low', format: { type: 'json_schema', schema: ESQUEMA } },
      system: SISTEMA,
      messages: [
        ...previos,
        { role: 'user', content: `Contexto (JSON):\n${JSON.stringify(contexto)}\n\nMensaje de Mati: ${mensaje}` },
      ],
    } as never) as Anthropic.Beta.BetaMessage;

    if (r.stop_reason === 'refusal') return json({ respuesta: 'No puedo ayudar con eso. Prueba a decirlo de otra forma.', acciones: [] });
    const texto = r.content.find((b) => b.type === 'text');
    const salida = JSON.parse(texto && 'text' in texto ? texto.text : '{}');

    await sb.from('tiempo_ia_mensajes').insert([
      { rol: 'usuario', contenido: mensaje },
      { rol: 'asistente', contenido: salida.respuesta ?? '' },
    ]);
    return json(salida);
  } catch (e) {
    console.error(e);
    return json({ error: (e as Error).message }, 500);
  }
});

function json(d: unknown, status = 200) {
  return new Response(JSON.stringify(d), { status, headers: { ...cors, 'Content-Type': 'application/json' } });
}
