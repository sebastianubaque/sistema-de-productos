-- Códigos de producto únicos (ej. 02DIC26JEH01) asignados por la app Jahdiel al enviar una factura a Sheets.
-- Se ejecuta UNA vez en Supabase: SQL Editor > New query > pegar > Run.
--
-- jahdiel_codigo_contadores: el último número entregado por prefijo (fecha + iniciales de la categoría).
-- jahdiel_codigos: registro de TODOS los códigos entregados (llave única = un código nunca se repite).
-- reservar_codigos(): entrega N códigos seguidos de forma atómica (con bloqueo de fila: dos celulares a
--   la vez nunca reciben el mismo número). p_minimo = el número más alto que ya existe en la hoja, para
--   no repetir lo que el Excel generó antes.
-- Las tablas no se pueden tocar directamente con la llave pública: solo a través de la función.

create table if not exists public.jahdiel_codigo_contadores (
  prefijo     text primary key,
  ultimo      integer not null default 0,
  actualizado timestamptz not null default now()
);

create table if not exists public.jahdiel_codigos (
  codigo   text primary key,
  prefijo  text not null,
  numero   integer not null,
  factura  text,
  creado   timestamptz not null default now()
);

alter table public.jahdiel_codigo_contadores enable row level security;
alter table public.jahdiel_codigos enable row level security;

create or replace function public.reservar_codigos(p_prefijo text, p_cantidad integer, p_minimo integer default 0, p_factura text default null)
returns table (cod text)
language plpgsql security definer set search_path = public as $$
declare
  v_ultimo integer;
  v_n      integer;
  v_cod    text;
  v_dados  integer := 0;
begin
  if p_prefijo is null or p_prefijo !~ '^[0-9]{2}[A-Z]{3}[0-9]{2}[A-Z0-9]{1,3}$' then
    raise exception 'Prefijo de código no válido: %', p_prefijo;
  end if;
  if p_cantidad is null or p_cantidad < 1 or p_cantidad > 500 then
    raise exception 'Cantidad de códigos no válida: %', p_cantidad;
  end if;

  insert into jahdiel_codigo_contadores (prefijo, ultimo) values (p_prefijo, 0) on conflict (prefijo) do nothing;
  select c.ultimo into v_ultimo from jahdiel_codigo_contadores c where c.prefijo = p_prefijo for update;
  v_n := greatest(v_ultimo, coalesce(p_minimo, 0));

  while v_dados < p_cantidad loop
    v_n := v_n + 1;
    v_cod := p_prefijo || lpad(v_n::text, 2, '0');
    begin
      insert into jahdiel_codigos (codigo, prefijo, numero, factura) values (v_cod, p_prefijo, v_n, p_factura);
      v_dados := v_dados + 1;
      cod := v_cod;
      return next;
    exception when unique_violation then
      null;   -- ya existía: se salta ese número
    end;
  end loop;

  update jahdiel_codigo_contadores set ultimo = v_n, actualizado = now() where prefijo = p_prefijo;
end;
$$;

revoke all on function public.reservar_codigos(text, integer, integer, text) from public;
grant execute on function public.reservar_codigos(text, integer, integer, text) to anon, authenticated;
