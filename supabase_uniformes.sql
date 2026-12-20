-- Uniformes colegios (La Normal / La Industrial): inventario, cargas, precios y apartados.
-- Se ejecuta UNA vez en Supabase: SQL Editor > New query > pegar > Run.
--
-- Igual que jahdiel_viajes: cada fila es un documento de la app (data = JSON).
--   kind = 'entrada'  → carga de inventario (factura o carga manual)
--   kind = 'apartado' → pedido de un cliente con sus abonos
--   kind = 'cfg'      → precios de venta y costos editados

create table if not exists public.jahdiel_uniformes (
  id         text primary key,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.jahdiel_uniformes enable row level security;

drop policy if exists "jahdiel_uniformes_anon" on public.jahdiel_uniformes;
create policy "jahdiel_uniformes_anon" on public.jahdiel_uniformes
  for all to anon, authenticated using (true) with check (true);
