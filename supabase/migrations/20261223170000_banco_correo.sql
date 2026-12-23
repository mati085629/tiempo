-- Tiempo: movimientos de Bancolombia desde el correo. Solo agrega cosas; no borra ni cambia datos.
-- Pegar completo en SQL Editor y dar Run. Se puede correr varias veces sin problema.
-- Necesita antes 20261219180000_finanzas_inteligentes.sql (tabla de transferencias).

-- 1) Correos del banco que mandó el script de Gmail. `gmail_id` evita que uno entre dos veces.
create table if not exists public.tiempo_banco_correos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  gmail_id text not null,
  recibido timestamptz not null default now(),
  texto text not null,
  estado text not null default 'nuevo' check (estado in ('nuevo', 'por_confirmar', 'listo', 'ignorado')),
  movimiento_id uuid references public.tiempo_movimientos(id) on delete set null,
  transferencia_id uuid references public.tiempo_transferencias(id) on delete set null,
  creado timestamptz not null default now(),
  unique (user_id, gmail_id)
);
create index if not exists tiempo_banco_correos_user_recibido on public.tiempo_banco_correos (user_id, recibido desc);

alter table public.tiempo_banco_correos enable row level security;
drop policy if exists dueno on public.tiempo_banco_correos;
create policy dueno on public.tiempo_banco_correos for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tiempo_banco_correos from anon;
grant select, insert, update, delete on public.tiempo_banco_correos to authenticated;

-- 2) Conexión con Gmail: solo se guarda la huella (sha256) de la clave, nunca la clave.
create table if not exists public.tiempo_banco_conexion (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique default auth.uid() references auth.users(id) on delete cascade,
  token_hash text not null unique,
  ultima_revision timestamptz,
  creado timestamptz not null default now()
);
alter table public.tiempo_banco_conexion enable row level security;
drop policy if exists dueno on public.tiempo_banco_conexion;
create policy dueno on public.tiempo_banco_conexion for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tiempo_banco_conexion from anon;
grant select, insert, update, delete on public.tiempo_banco_conexion to authenticated;

-- 3) Puerta de entrada del script de Gmail. Sin la clave correcta no hace nada, y con ella
--    solo puede agregar correos: no puede leer ni cambiar ningún dato. Las tablas siguen cerradas a anon.
create or replace function public.tiempo_banco_recibir(p_token text, p_correos jsonb)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  uid uuid;
  nuevos int;
begin
  select user_id into uid from public.tiempo_banco_conexion
  where token_hash = encode(sha256(convert_to(coalesce(p_token, ''), 'UTF8')), 'hex');
  if uid is null then
    raise exception 'Clave de conexión no válida. Copia de nuevo el script desde Tiempo.' using errcode = '28000';
  end if;
  if jsonb_typeof(p_correos) is distinct from 'array' or jsonb_array_length(p_correos) > 100 then
    raise exception 'Se esperaba una lista de máximo 100 correos.' using errcode = '22023';
  end if;
  insert into public.tiempo_banco_correos (user_id, gmail_id, recibido, texto)
  select uid, left(c->>'id', 200), (c->>'recibido')::timestamptz, left(c->>'texto', 3000)
  from jsonb_array_elements(p_correos) c
  where coalesce(c->>'id', '') <> '' and coalesce(c->>'texto', '') <> ''
  on conflict (user_id, gmail_id) do nothing;
  get diagnostics nuevos = row_count;
  update public.tiempo_banco_conexion set ultima_revision = now() where user_id = uid;
  return jsonb_build_object('nuevos', nuevos);
end $$;
revoke all on function public.tiempo_banco_recibir(text, jsonb) from public, anon, authenticated;
grant execute on function public.tiempo_banco_recibir(text, jsonb) to anon;

-- 4) Resolver un correo: crea el movimiento o la transferencia y marca el correo, todo o nada.
--    Si otro dispositivo ya lo resolvió devuelve false y no duplica. Respeta RLS (security invoker).
--    p_movimiento: {tipo, monto, descripcion, categoria_id, cuenta_id, fecha}
--    p_transferencia: {monto, origen_id, destino_id, descripcion, fecha}
--    p_enlazar: movimiento que ya existía y es el mismo del correo.
--    p_fijo + p_mes: además marca ese gasto fijo como pagado en ese mes.
create or replace function public.tiempo_banco_resolver(
  p_correo uuid, p_estado text, p_movimiento jsonb default null, p_transferencia jsonb default null,
  p_enlazar uuid default null, p_fijo uuid default null, p_mes date default null
)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
declare
  c public.tiempo_banco_correos;
  mov uuid;
  tra uuid;
  pago uuid;
begin
  select * into c from public.tiempo_banco_correos where id = p_correo for update;
  if not found or c.estado not in ('nuevo', 'por_confirmar') then return false; end if;
  mov := coalesce(p_enlazar, c.movimiento_id);

  if p_fijo is not null then
    insert into public.tiempo_gastos_fijos_pagos (user_id, gasto_fijo_id, mes) values (c.user_id, p_fijo, p_mes)
    on conflict (gasto_fijo_id, mes) do nothing returning id into pago;
    if pago is null then raise exception 'Ese gasto fijo ya está pagado este mes. Vuelve a abrir la pantalla.'; end if;
  end if;

  if p_movimiento is not null and mov is null then
    insert into public.tiempo_movimientos (user_id, tipo, monto, descripcion, categoria_id, cuenta_id, fecha, gasto_fijo_id)
    values (
      c.user_id, p_movimiento->>'tipo', (p_movimiento->>'monto')::numeric, coalesce(p_movimiento->>'descripcion', ''),
      (p_movimiento->>'categoria_id')::uuid, (p_movimiento->>'cuenta_id')::uuid, (p_movimiento->>'fecha')::date, p_fijo
    ) returning id into mov;
  end if;
  if pago is not null then
    update public.tiempo_gastos_fijos_pagos set movimiento_id = mov where id = pago;
  end if;

  if p_transferencia is not null then
    -- Si ya había entrado como gasto o ingreso, se quita: era plata entre cuentas propias.
    if c.movimiento_id is not null then
      delete from public.tiempo_movimientos where id = c.movimiento_id;
      mov := null;
    end if;
    insert into public.tiempo_transferencias (user_id, monto, origen_id, destino_id, descripcion, fecha)
    values (
      c.user_id, (p_transferencia->>'monto')::numeric, (p_transferencia->>'origen_id')::uuid, (p_transferencia->>'destino_id')::uuid,
      coalesce(p_transferencia->>'descripcion', ''), (p_transferencia->>'fecha')::date
    ) returning id into tra;
  end if;

  update public.tiempo_banco_correos set estado = p_estado, movimiento_id = mov, transferencia_id = tra where id = p_correo;
  return true;
end $$;
revoke all on function public.tiempo_banco_resolver(uuid, text, jsonb, jsonb, uuid, uuid, date) from public, anon;
grant execute on function public.tiempo_banco_resolver(uuid, text, jsonb, jsonb, uuid, uuid, date) to authenticated, service_role;

-- 5) Recordar cuándo se corrigió una categoría, para que la corrección más nueva mande la próxima vez.
alter table public.tiempo_movimientos add column if not exists categoria_en timestamptz;
create or replace function public.tiempo_marcar_categoria()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.categoria_en := now();
  return new;
end $$;
revoke all on function public.tiempo_marcar_categoria() from public, anon;
drop trigger if exists tiempo_marcar_categoria on public.tiempo_movimientos;
create trigger tiempo_marcar_categoria before update on public.tiempo_movimientos
  for each row when (new.categoria_id is distinct from old.categoria_id) execute function public.tiempo_marcar_categoria();

-- La función tiempo-push usa la clave de servicio para registrar los correos con la app cerrada.
grant select, insert, update, delete on public.tiempo_banco_correos, public.tiempo_banco_conexion, public.tiempo_movimientos,
  public.tiempo_transferencias, public.tiempo_gastos_fijos_pagos to service_role;
grant select on public.tiempo_categorias, public.tiempo_cuentas, public.tiempo_gastos_fijos to service_role;
