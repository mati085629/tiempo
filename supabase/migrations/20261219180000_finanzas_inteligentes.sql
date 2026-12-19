-- Tiempo: finanzas más inteligentes. Solo agrega cosas; no borra ni cambia datos.
-- 1) Transferencias entre cuentas (no son gasto ni ingreso; solo mueven plata).
create table if not exists public.tiempo_transferencias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null default current_date,
  monto numeric not null check (monto > 0),
  origen_id uuid not null references public.tiempo_cuentas(id) on delete cascade,
  destino_id uuid not null references public.tiempo_cuentas(id) on delete cascade,
  descripcion text not null default '',
  creado timestamptz not null default now(),
  check (origen_id <> destino_id)
);
create index if not exists tiempo_transferencias_user_fecha on public.tiempo_transferencias (user_id, fecha desc);

alter table public.tiempo_transferencias enable row level security;
drop policy if exists dueno on public.tiempo_transferencias;
create policy dueno on public.tiempo_transferencias for all to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
revoke all on public.tiempo_transferencias from anon;
grant select, insert, update, delete on public.tiempo_transferencias to authenticated;

-- 2) Gastos fijos que se registran solos el día de pago, desde la cuenta elegida.
alter table public.tiempo_gastos_fijos add column if not exists automatico boolean not null default false;
alter table public.tiempo_gastos_fijos add column if not exists cuenta_id uuid references public.tiempo_cuentas(id) on delete set null;

-- 3) Metas de ahorro ligadas a una categoría: lo que registres en ella suma a la meta.
alter table public.tiempo_metas add column if not exists categoria_id uuid references public.tiempo_categorias(id) on delete set null;
