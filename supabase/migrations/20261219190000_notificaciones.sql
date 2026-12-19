-- Tiempo: notificaciones con la app cerrada (Web Push). Solo agrega cosas; no borra ni cambia datos.
-- Pegar completo en SQL Editor y dar Run. Se puede correr varias veces sin problema.

-- 1) Dispositivos que aceptaron notificaciones (uno por navegador o celular).
create table if not exists public.tiempo_push_suscripciones (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  dispositivo text,
  creado timestamptz not null default now()
);
alter table public.tiempo_push_suscripciones enable row level security;
drop policy if exists dueno on public.tiempo_push_suscripciones;
create policy dueno on public.tiempo_push_suscripciones for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tiempo_push_suscripciones from anon;
grant select, insert, update, delete on public.tiempo_push_suscripciones to authenticated;

-- 2) Qué avisos quiere recibir cada usuario y a qué hora.
create table if not exists public.tiempo_notif_ajustes (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  ajustes jsonb not null default '{}'::jsonb,
  actualizado timestamptz not null default now()
);
alter table public.tiempo_notif_ajustes enable row level security;
drop policy if exists dueno on public.tiempo_notif_ajustes;
create policy dueno on public.tiempo_notif_ajustes for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tiempo_notif_ajustes from anon;
grant select, insert, update, delete on public.tiempo_notif_ajustes to authenticated;

-- 3) Avisos ya enviados, para no repetir ninguno. Solo la función los escribe; el dueño puede verlos.
create table if not exists public.tiempo_push_enviados (
  user_id uuid not null references auth.users(id) on delete cascade,
  clave text not null,
  enviado timestamptz not null default now(),
  primary key (user_id, clave)
);
alter table public.tiempo_push_enviados enable row level security;
drop policy if exists dueno_lee on public.tiempo_push_enviados;
create policy dueno_lee on public.tiempo_push_enviados for select to authenticated
  using (user_id = (select auth.uid()));
revoke all on public.tiempo_push_enviados from anon, authenticated;
grant select on public.tiempo_push_enviados to authenticated;

-- 4) Claves del servidor de notificaciones (las crea la función la primera vez). Nadie más las ve.
create table if not exists public.tiempo_push_config (
  id int primary key check (id = 1),
  publica text not null,
  privada text not null
);
alter table public.tiempo_push_config enable row level security;
revoke all on public.tiempo_push_config from anon, authenticated;

-- La función usa la clave de servicio; se le dan permisos explícitos por si el proyecto no los da solo.
grant all on public.tiempo_push_suscripciones, public.tiempo_notif_ajustes, public.tiempo_push_enviados, public.tiempo_push_config to service_role;

-- 5) Revisar cada 5 minutos si hay algo que avisar (llama a la función tiempo-push).
create extension if not exists pg_cron;
create extension if not exists pg_net with schema extensions;

select cron.unschedule('tiempo-push') where exists (select 1 from cron.job where jobname = 'tiempo-push');
select cron.schedule(
  'tiempo-push',
  '*/5 * * * *',
  $$
  select net.http_post(
    url := 'https://cnvyfyqjswimktyevpmm.supabase.co/functions/v1/tiempo-push',
    headers := '{"Content-Type": "application/json", "apikey": "sb_publishable_4yehi1jSl4oLy1BDC3Ik7g_IBirF4qQ"}'::jsonb,
    body := '{"accion": "revisar"}'::jsonb
  );
  $$
);
