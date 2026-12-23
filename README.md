# Tiempo · Organiza, progresa

App personal de Mati para el horario de la universidad, hábitos, tareas y finanzas (en pesos colombianos).

**Módulos:** Inicio · Calendario semanal · Tareas · Hábitos · Finanzas (resumen, movimientos, presupuesto mensual y semanal con arrastre, gastos fijos, historial, metas, cuentas, categorías) · Mi evolución · Asistente IA · Mercado · Notas · Recordatorios · Revisión semanal · Configuración · Buscador. Modo oscuro y claro. Se instala en el celular como app («Agregar a pantalla de inicio»).

## Stack

Vite + React 18 + TypeScript + Tailwind. Base de datos en un proyecto propio de Supabase (cuenta aparte, plan gratis). Todas las tablas empiezan por `tiempo_` y cada fila solo la ve su dueño (RLS `user_id = auth.uid()`).

## Poner en marcha (una sola vez)

1. **Base de datos:** en Supabase → SQL Editor, pegar y ejecutar `supabase/migrations/20261218200000_tiempo.sql`.
2. **Claves públicas:** poner la Project URL y la Publishable key en `.env.production` y `.env.development`.
3. **Asistente IA (opcional):** publicar `supabase/functions/tiempo-ia` (Supabase → Edge Functions → Deploy, o `npx supabase functions deploy tiempo-ia`) y agregar el secreto `GEMINI_API_KEY` (clave gratis de Google AI Studio: https://aistudio.google.com/apikey). Sin esto, todo funciona menos el chat.
4. **Login:** en Supabase → Authentication → URL Configuration, agregar la URL publicada en Redirect URLs.

5. **Notificaciones:** ejecutar `20261219180000_finanzas_inteligentes.sql` y `20261219190000_notificaciones.sql`, publicar la función `tiempo-push` y apagarle «Verify JWT».
6. **Bancolombia desde el correo:** ejecutar `20261223170000_banco_correo.sql`, volver a publicar `tiempo-push` y, en la app, Finanzas → Banco → «Conectar con Gmail».

## Bancolombia desde el correo

Un script de Google Apps Script en la cuenta del usuario (lo genera `src/lib/scriptGmail.ts` con su clave) manda cada 5 min el texto de las alertas a la función SQL `tiempo_banco_recibir`, que solo puede agregar correos. La app al abrirse, o `tiempo-push` con la app cerrada, los lee (`src/lib/banco.ts`), les adivina la categoría (`src/lib/categorizar.ts`) y los registra con `tiempo_banco_resolver`. Lo dudoso (posible repetido, gasto fijo, otra moneda, categoría desconocida) queda en Finanzas → Banco → «Por confirmar». La app aprende de la última categoría que se le puso a cada comercio.

## Comandos

```bash
npm install
npm run dev     # app local
npm test        # pruebas de los cálculos del presupuesto
npm run build   # revisa tipos y arma dist/
```

## Publicar

Publicada en https://tiempo.mati085629.workers.dev. Cloudflare Workers conectado a la rama `main`: build command `npm run build`, deploy command `npx wrangler deploy` (lee `wrangler.jsonc`, que publica `dist`).

## Reglas del presupuesto

- Presupuesto mensual por categoría. «Proyección al cierre» = gastado ÷ día de hoy × días del mes.
- Vista semanal: semanas de lunes a domingo recortadas al mes. Base = mensual ÷ número de semanas. Lo que no se gasta pasa a la semana siguiente (arrastre); si te pasas, se resta.
- Gastos fijos van aparte del presupuesto; al marcarlos pagados se registra el gasto en Movimientos.
