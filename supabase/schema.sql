-- Esquema Supabase (Postgres) — Ejecución presupuestal vial, Huancayo 2023-2025
-- Ejecutar en Supabase > SQL Editor. RLS: lectura pública solo SELECT.
-- Escritura solo con service_role desde el ETL local (nunca en el navegador ni en Git).
create table if not exists municipalidades (
  codigo_pliego text primary key, nombre text not null,
  distrito text not null, ubigeo text);
create table if not exists proyectos (
  cui text primary key check (cui ~ '^\d{7}$'), nombre text not null,
  tipo_via text not null check (tipo_via in ('urbana','vecinal')),
  -- Grupo(s) funcional(es) presupuestal(es) tal como vienen en la base
  -- (p. ej. '0074', '0066', '0010', '0066+0074'): el tipo de vía lo manda
  -- la tipología de la ficha, no el grupo, así que no se restringe aquí.
  grupo_funcional text not null,
  distrito_intervencion text, estado_validacion text, fuente_ficha text);
create table if not exists ejecucion_anual (
  anio int not null check (anio in (2023,2024,2025)),
  codigo_pliego text not null references municipalidades(codigo_pliego),
  cui text not null references proyectos(cui),
  pia numeric(14,2) not null default 0, pim numeric(14,2) not null default 0,
  devengado numeric(14,2) not null default 0,
  primary key (anio, codigo_pliego, cui));
create table if not exists carga (
  version text primary key, fecha_extraccion date not null,
  dataset text not null, url_fuente text, notas text);
create table if not exists consultas_log (
  id bigint generated always as identity primary key,
  fecha timestamptz not null default now(), operacion text,
  via text check (via in ('cache','reglas','groq','gemini','aclaracion')),
  exito boolean);
create index if not exists idx_ejec_anio on ejecucion_anual(anio);
create index if not exists idx_ejec_pliego on ejecucion_anual(codigo_pliego);
-- Vista que consume la web (lib/datos.ts): una fila por año x municipalidad x CUI.
create or replace view vista_ejecucion as
  select e.anio, m.distrito as municipalidad, e.cui,
         p.nombre as nombre_proyecto, p.tipo_via, p.grupo_funcional,
         e.pia, e.pim, e.devengado,
         case when e.pim > 0 then 100.0 * e.devengado / e.pim end as porcentaje,
         e.pim - e.devengado as saldo
  from ejecucion_anual e
  join municipalidades m on m.codigo_pliego = e.codigo_pliego
  join proyectos p on p.cui = e.cui;
alter table municipalidades enable row level security;
alter table proyectos enable row level security;
alter table ejecucion_anual enable row level security;
alter table carga enable row level security;
alter table consultas_log enable row level security;
drop policy if exists lectura_publica on municipalidades;
drop policy if exists lectura_publica on proyectos;
drop policy if exists lectura_publica on ejecucion_anual;
drop policy if exists lectura_publica on carga;
create policy lectura_publica on municipalidades for select to anon, authenticated using (true);
create policy lectura_publica on proyectos for select to anon, authenticated using (true);
create policy lectura_publica on ejecucion_anual for select to anon, authenticated using (true);
create policy lectura_publica on carga for select to anon, authenticated using (true);
-- consultas_log: sin política pública (solo service_role). Sin INSERT/UPDATE/DELETE públicos.
grant select on municipalidades, proyectos, ejecucion_anual, carga, vista_ejecucion to anon, authenticated;
