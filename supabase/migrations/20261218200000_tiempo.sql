-- Tiempo: finanzas, agenda, tareas, hábitos, notas, mercado y recordatorios personales.
-- Proyecto de Supabase propio de Tiempo. Pegar este archivo completo en SQL Editor una sola vez.
-- Solo tablas nuevas con prefijo tiempo_. Cada fila es de su dueño (user_id = auth.uid()) y nadie más la ve.

-- ───────────── Finanzas ─────────────
create table if not exists public.tiempo_cuentas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  tipo text not null default 'banco' check (tipo in ('banco', 'efectivo', 'tarjeta', 'ahorro', 'otra')),
  saldo_inicial numeric not null default 0,
  color text not null default '#8b5cf6',
  orden int not null default 0,
  creado timestamptz not null default now()
);

create table if not exists public.tiempo_categorias (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  tipo text not null check (tipo in ('gasto', 'ingreso')),
  color text not null default '#8b5cf6',
  protegida boolean not null default false, -- las de fábrica no se borran
  creado timestamptz not null default now(),
  unique (user_id, nombre, tipo)
);

create table if not exists public.tiempo_movimientos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  fecha date not null default current_date,
  descripcion text not null default '',
  tipo text not null check (tipo in ('gasto', 'ingreso')),
  monto numeric not null check (monto > 0), -- siempre positivo; el tipo dice si suma o resta
  categoria_id uuid references public.tiempo_categorias(id) on delete set null,
  cuenta_id uuid references public.tiempo_cuentas(id) on delete set null,
  gasto_fijo_id uuid, -- si salió de "marcar pagado" en gastos fijos
  creado timestamptz not null default now()
);
create index if not exists tiempo_movimientos_user_fecha on public.tiempo_movimientos (user_id, fecha desc);

-- Presupuesto mensual por categoría. La vista semanal reparte este monto entre las semanas del mes.
create table if not exists public.tiempo_presupuestos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  mes date not null, -- primer día del mes
  categoria_id uuid not null references public.tiempo_categorias(id) on delete cascade,
  monto numeric not null check (monto >= 0),
  unique (user_id, mes, categoria_id)
);

create table if not exists public.tiempo_gastos_fijos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  monto numeric not null check (monto >= 0),
  dia int not null default 1 check (dia between 1 and 31),
  categoria_id uuid references public.tiempo_categorias(id) on delete set null,
  activo boolean not null default true,
  creado timestamptz not null default now()
);

create table if not exists public.tiempo_gastos_fijos_pagos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  gasto_fijo_id uuid not null references public.tiempo_gastos_fijos(id) on delete cascade,
  mes date not null,
  movimiento_id uuid references public.tiempo_movimientos(id) on delete set null,
  pagado_en timestamptz not null default now(),
  unique (gasto_fijo_id, mes)
);

create table if not exists public.tiempo_metas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  objetivo numeric not null check (objetivo > 0),
  ahorrado numeric not null default 0,
  fecha_limite date,
  color text not null default '#10b981',
  creado timestamptz not null default now()
);

-- ───────────── Agenda ─────────────
-- Un bloque es semanal (dia_semana 0=domingo..6=sábado) o de una fecha puntual.
create table if not exists public.tiempo_bloques (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null,
  tipo text not null default 'evento' check (tipo in ('clase', 'evento', 'entreno', 'tarea', 'recordatorio', 'personal')),
  dia_semana int check (dia_semana between 0 and 6),
  fecha date,
  inicio time not null,
  fin time not null,
  lugar text,
  color text not null default '#8b5cf6',
  aviso_min int not null default 15,
  creado timestamptz not null default now(),
  check (dia_semana is not null or fecha is not null),
  check (fin > inicio)
);

create table if not exists public.tiempo_tareas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null,
  descripcion text,
  prioridad text not null default 'media' check (prioridad in ('baja', 'media', 'alta')),
  fecha date,
  hora time,
  estado text not null default 'pendiente' check (estado in ('pendiente', 'en_progreso', 'hecha')),
  recurrente boolean not null default false,
  recurrencia text check (recurrencia in ('diaria', 'semanal', 'mensual')),
  subtareas jsonb not null default '[]', -- [{"texto": "...", "hecha": false}]
  universidad boolean not null default false, -- entrega o tarea de la universidad
  completada_en timestamptz,
  creado timestamptz not null default now()
);

create table if not exists public.tiempo_habitos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  icono text not null default 'star',
  color text not null default '#3b82f6',
  dias int[] not null default '{0,1,2,3,4,5,6}', -- 0=domingo..6=sábado
  momento text not null default 'cualquiera' check (momento in ('manana', 'tarde', 'noche', 'cualquiera')),
  pausado boolean not null default false,
  orden int not null default 0,
  creado timestamptz not null default now()
);

create table if not exists public.tiempo_habitos_registros (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  habito_id uuid not null references public.tiempo_habitos(id) on delete cascade,
  fecha date not null default current_date,
  unique (habito_id, fecha)
);

create table if not exists public.tiempo_recordatorios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  titulo text not null,
  fecha date not null default current_date,
  hora time,
  hecho boolean not null default false,
  creado timestamptz not null default now()
);

-- ───────────── Más ─────────────
create table if not exists public.tiempo_notas (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  contenido text not null,
  orden int not null default 0,
  creado timestamptz not null default now()
);

create table if not exists public.tiempo_mercado (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nombre text not null,
  categoria text not null default 'Comida',
  tienda text,
  comprado boolean not null default false,
  creado timestamptz not null default now()
);

create table if not exists public.tiempo_ia_mensajes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  rol text not null check (rol in ('usuario', 'asistente')),
  contenido text not null,
  creado timestamptz not null default now()
);

-- ───────────── Seguridad: cada quien solo ve lo suyo ─────────────
do $$
declare t text;
begin
  foreach t in array array[
    'tiempo_cuentas', 'tiempo_categorias', 'tiempo_movimientos', 'tiempo_presupuestos',
    'tiempo_gastos_fijos', 'tiempo_gastos_fijos_pagos', 'tiempo_metas', 'tiempo_bloques',
    'tiempo_tareas', 'tiempo_habitos', 'tiempo_habitos_registros', 'tiempo_recordatorios',
    'tiempo_notas', 'tiempo_mercado', 'tiempo_ia_mensajes'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists dueno on public.%I', t);
    execute format(
      'create policy dueno on public.%I for all to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()))',
      t
    );
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- Categorías y cuenta de fábrica para cada usuario nuevo de Tiempo (la app la llama al entrar).
create or replace function public.tiempo_preparar_usuario()
returns void
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if auth.uid() is null then return; end if;
  if not exists (select 1 from public.tiempo_categorias where user_id = auth.uid()) then
    insert into public.tiempo_categorias (nombre, tipo, color, protegida) values
      ('Ahorro', 'gasto', '#3b82f6', false), ('Arriendo', 'gasto', '#f59e0b', false),
      ('Comida', 'gasto', '#f59e0b', true), ('Cuotas', 'gasto', '#ef4444', false),
      ('Entretenimiento', 'gasto', '#ec4899', true), ('Estudio', 'gasto', '#8b5cf6', true),
      ('Gasolina', 'gasto', '#ef4444', false), ('Mercado', 'gasto', '#10b981', false),
      ('Otros', 'gasto', '#6b7280', true), ('Parqueadero', 'gasto', '#ef4444', false),
      ('Salidas', 'gasto', '#14b8a6', false), ('Salud', 'gasto', '#ef4444', true),
      ('Servicios', 'gasto', '#14b8a6', true), ('Transporte', 'gasto', '#3b82f6', true),
      ('Salario', 'ingreso', '#10b981', true), ('Beca', 'ingreso', '#8b5cf6', true),
      ('Otros', 'ingreso', '#6b7280', true);
  end if;
  if not exists (select 1 from public.tiempo_cuentas where user_id = auth.uid()) then
    insert into public.tiempo_cuentas (nombre, tipo) values ('Bancolombia', 'banco'), ('Efectivo', 'efectivo');
  end if;
end $$;
revoke all on function public.tiempo_preparar_usuario() from public, anon;
grant execute on function public.tiempo_preparar_usuario() to authenticated;
