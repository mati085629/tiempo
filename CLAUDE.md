# Tiempo — instrucciones para Claude

App personal de Mati (finanzas, horario, hábitos, tareas). Explica en español sencillo; Mati no es programador. Ver README.md.

- Supabase: proyecto propio de Tiempo en una cuenta aparte (no es la cuenta conectada al conector de Supabase). Migraciones en `supabase/migrations/` (AAAAMMDDhhmmss_descripcion.sql), solo cambios aditivos salvo que Mati apruebe; Mati las pega en SQL Editor.
- Tablas con prefijo `tiempo_`, RLS `user_id = auth.uid()`. Nunca abrir tablas a `anon`.
- Cálculos en `src/lib/` (funciones puras) con pruebas en `tests/`. `npm test` y `npm run build` deben pasar antes de publicar.
- Montos en pesos sin decimales (`pesos()` en `src/lib/formato.ts`).
