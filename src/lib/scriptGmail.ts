// Script de Google Apps Script que cada usuario pega en su propia cuenta de Google.
// Solo busca correos de Bancolombia, recorta el pedazo que habla del movimiento y lo manda a Tiempo.

export async function huella(token: string): Promise<string> {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(token));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function claveNueva(): string {
  return [...crypto.getRandomValues(new Uint8Array(32))].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export function scriptGmail(url: string, llavePublica: string, token: string): string {
  return `// Tiempo · movimientos de Bancolombia desde Gmail.
// Solo lee correos que envía Bancolombia. No borra, no envía y no cambia ningún correo.
// La CLAVE es personal: no compartas este archivo.
const TIEMPO_URL = ${JSON.stringify(url)};
const TIEMPO_LLAVE = ${JSON.stringify(llavePublica)};
const CLAVE = ${JSON.stringify(token)};

// Ejecuta esta función UNA vez. Deja el script revisando solo, cada 5 minutos.
function instalar() {
  ScriptApp.getProjectTriggers().forEach(function (t) { ScriptApp.deleteTrigger(t); });
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty('desde')) {
    // Empieza por los correos de hoy, para no repetir lo que ya anotaste a mano.
    const hoy = Utilities.formatDate(new Date(), 'America/Bogota', 'yyyy-MM-dd');
    props.setProperty('desde', String(new Date(hoy + 'T00:00:00-05:00').getTime()));
    props.setProperty('inicio', props.getProperty('desde'));
  }
  const n = revisar();
  ScriptApp.newTrigger('revisar').timeBased().everyMinutes(5).create();
  console.log('Listo. Tiempo quedó conectado. Correos de Bancolombia enviados: ' + n);
}

function revisar() {
  const candado = LockService.getScriptLock();
  if (!candado.tryLock(1000)) return 0;
  try {
    const props = PropertiesService.getScriptProperties();
    const ahora = Date.now();
    const desde = Number(props.getProperty('desde'));
    const busqueda = 'from:(notificacionesbancolombia.com OR an.notificacionesbancolombia.com OR ayn.notificacionesbancolombia.com OR bancolombia.com.co) after:' + Math.floor(desde / 1000);
    const correos = [];
    for (let i = 0; ; i += 50) {
      const hilos = GmailApp.search(busqueda, i, 50);
      hilos.forEach(function (h) {
        h.getMessages().forEach(function (m) {
          if (m.getDate().getTime() < desde || !esDelBanco(m.getFrom())) return;
          const texto = recortar(m.getPlainBody());
          if (texto) correos.push({ id: m.getId(), recibido: m.getDate().toISOString(), texto: texto });
        });
      });
      if (hilos.length < 50) break;
    }
    // Aunque no haya correos se llama una vez, para que Tiempo sepa que la conexión sigue viva.
    for (let i = 0; i === 0 || i < correos.length; i += 100) enviar(correos.slice(i, i + 100));
    // La próxima vez repasa 2 horas atrás por si un correo se demoró. Tiempo ignora los repetidos.
    props.setProperty('desde', String(Math.max(Number(props.getProperty('inicio')), ahora - 2 * 3600 * 1000)));
    return correos.length;
  } finally {
    candado.releaseLock();
  }
}

function esDelBanco(remitente) {
  const m = String(remitente).match(/<([^<>]+)>\\s*$/);
  const correo = (m ? m[1] : String(remitente)).trim().toLowerCase();
  return /@([a-z0-9-]+\\.)*(notificacionesbancolombia\\.com|bancolombia\\.com\\.co)$/.test(correo);
}

// Deja solo la parte del movimiento y tapa los números largos de cuenta. Sin un valor en plata, no se envía.
function recortar(cuerpo) {
  const t = String(cuerpo || '').replace(/\\s+/g, ' ').trim();
  const i = t.search(/(\\$|COP|USD|EUR)\\s*\\$?\\s*\\d/i);
  if (i < 0) return '';
  return t.slice(Math.max(0, i - 200), i + 400).replace(/(\\$|COP|USD|EUR)?(\\s*)(\\d{8,})/gi, function (todo, signo, espacio, numero) {
    return signo ? todo : espacio + '*' + numero.slice(-4);
  });
}

function enviar(correos) {
  const r = UrlFetchApp.fetch(TIEMPO_URL + '/rest/v1/rpc/tiempo_banco_recibir', {
    method: 'post', contentType: 'application/json', headers: { apikey: TIEMPO_LLAVE },
    payload: JSON.stringify({ p_token: CLAVE, p_correos: correos }), muteHttpExceptions: true,
  });
  if (r.getResponseCode() >= 300) throw new Error('Tiempo no recibió los correos: ' + r.getContentText());
}
`;
}
