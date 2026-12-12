-- =====================================================================================
-- GIS Gestión BIOMASA v6 PLUS — Esquema PostgreSQL / PostGIS para Supabase
-- Prop. Jorge Requena R. · 2026-12-12
--
-- Ejecutar en el editor SQL de Supabase (o con `supabase db push` como migración).
-- Requiere: Supabase Auth (esquema auth), extensiones postgis y vector.
-- No contiene claves ni datos personales. Seguridad: RLS en todas las tablas.
-- Modelo: multiorganización (cada fila pertenece a una organización), roles por
-- organización (visor, analista, editor, admin) y licencias validadas en el servidor.
-- =====================================================================================

create extension if not exists postgis;
create extension if not exists vector;      -- búsqueda semántica (Motor IA)
create extension if not exists pgcrypto;    -- gen_random_uuid()

create schema if not exists app;

-- ---------- Tipos ----------
create type app.rol as enum ('visor', 'analista', 'editor', 'admin');
create type app.tipo_licencia as enum ('fechas', 'dias', 'rol');
create type app.categoria_planta as enum ('pulpa', 'tablero', 'aserradero', 'astillas', 'polines', 'energia', 'otra');

-- ---------- 1. Organizaciones, usuarios, licencias ----------
create table app.organizaciones (
  id          uuid primary key default gen_random_uuid(),
  nombre      text not null check (length(nombre) between 2 and 120),
  rut         text unique,
  creado_en   timestamptz not null default now()
);

-- Perfil 1:1 con auth.users (lo crea el trigger app.on_auth_user_created)
create table app.perfiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  nombre      text not null default '',
  correo      text,
  creado_en   timestamptz not null default now()
);

-- Pertenencia de un usuario a una organización, con rol y licencia
create table app.membresias (
  id              uuid primary key default gen_random_uuid(),
  org_id          uuid not null references app.organizaciones(id) on delete cascade,
  user_id         uuid not null references auth.users(id) on delete cascade,
  rol             app.rol not null default 'visor',
  licencia        app.tipo_licencia not null default 'fechas',
  inicio          date,                       -- licencia 'fechas'
  termino         date,                       -- licencia 'fechas'
  dias            integer check (dias between 1 and 3650),   -- licencia 'dias'
  primer_acceso   timestamptz,                -- licencia 'dias': se fija en el primer ingreso
  suspendida      boolean not null default false,
  creado_por      uuid references auth.users(id),
  creado_en       timestamptz not null default now(),
  unique (org_id, user_id),
  check (licencia <> 'fechas' or (inicio is not null and termino is not null and termino >= inicio)),
  check (licencia <> 'dias' or dias is not null)
);
create index on app.membresias (user_id);

-- Vencimiento calculado (null = sin vencimiento)
create or replace function app.vencimiento(m app.membresias) returns timestamptz
language sql immutable as $$
  select case m.licencia
    when 'fechas' then (m.termino + 1)::timestamptz
    when 'dias'   then case when m.primer_acceso is null then null else m.primer_acceso + make_interval(days => m.dias) end
    else null end
$$;

-- ¿La licencia está vigente ahora?
create or replace function app.licencia_vigente(m app.membresias) returns boolean
language sql stable as $$
  select not m.suspendida and case m.licencia
    when 'fechas' then current_date between m.inicio and m.termino
    when 'dias'   then m.primer_acceso is null or now() < m.primer_acceso + make_interval(days => m.dias)
    else true end
$$;

-- Días restantes (null = sin vencimiento)
create or replace function app.dias_restantes(m app.membresias) returns integer
language sql stable as $$
  select case
    when app.vencimiento(m) is null then (case when m.licencia = 'dias' then m.dias end)
    else greatest(0, ceil(extract(epoch from (app.vencimiento(m) - now())) / 86400)::int) end
$$;

-- Permisos por rol (una sola fuente de verdad, usada por las políticas RLS)
create or replace function app.rol_permite(r app.rol, permiso text) returns boolean
language sql immutable as $$
  select case permiso
    when 'ver'          then true
    when 'analizar'     then r in ('analista', 'editor', 'admin')
    when 'exportar'     then r in ('analista', 'editor', 'admin')
    when 'editar'       then r in ('editor', 'admin')
    when 'administrar'  then r = 'admin'
    else false end
$$;

-- ¿El usuario actual tiene el permiso en la organización, con licencia vigente?
-- SECURITY DEFINER para poder leer membresias sin recursión de RLS.
create or replace function app.tiene_permiso(org uuid, permiso text) returns boolean
language sql stable security definer set search_path = app, public as $$
  select exists (
    select 1 from app.membresias m
    where m.org_id = org and m.user_id = auth.uid()
      and app.licencia_vigente(m) and app.rol_permite(m.rol, permiso))
$$;
revoke all on function app.tiene_permiso(uuid, text) from public;
grant execute on function app.tiene_permiso(uuid, text) to authenticated;

-- Registrar el primer acceso (licencia por días). Lo llama la app al iniciar sesión.
create or replace function app.registrar_acceso(org uuid) returns table (vigente boolean, rol app.rol, dias_restantes int, vence timestamptz)
language plpgsql security definer set search_path = app, public as $$
declare m app.membresias;
begin
  update app.membresias set primer_acceso = now()
   where org_id = org and user_id = auth.uid() and licencia = 'dias' and primer_acceso is null and not suspendida;
  select * into m from app.membresias where org_id = org and user_id = auth.uid();
  if not found then raise exception 'sin membresía en la organización'; end if;
  insert into app.auditoria (org_id, user_id, evento, detalle) values (org, auth.uid(), 'ingreso', jsonb_build_object('rol', m.rol));
  return query select app.licencia_vigente(m), m.rol, app.dias_restantes(m), app.vencimiento(m);
end $$;
grant execute on function app.registrar_acceso(uuid) to authenticated;

-- ---------- 2. Datos geográficos ----------
create table app.coberturas (                 -- un archivo cargado (shapefile, KML)
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  nombre      text not null,
  origen      text,                           -- 'shapefile' | 'kml' | 'geojson'
  crs_origen  text,
  campos      jsonb not null default '[]',
  creado_por  uuid references auth.users(id) default auth.uid(),
  creado_en   timestamptz not null default now()
);

create table app.predios (
  id            bigint generated always as identity primary key,
  org_id        uuid not null references app.organizaciones(id) on delete cascade,
  cobertura_id  uuid not null references app.coberturas(id) on delete cascade,
  rol_sii       text,
  nombre        text,
  atributos     jsonb not null default '{}',
  geom          geometry(MultiPolygon, 4326) not null check (st_isvalid(geom)),
  superficie_ha double precision generated always as (st_area(geom::geography) / 10000) stored,
  centroide     geometry(Point, 4326) generated always as (st_pointonsurface(geom)) stored,
  rendimiento_ton_ha double precision check (rendimiento_ton_ha >= 0),
  actualizado_en timestamptz not null default now()
);
create index predios_geom_gix on app.predios using gist (geom);
create index predios_cent_gix on app.predios using gist (centroide);
create index on app.predios (org_id, cobertura_id);
create index predios_attr_gin on app.predios using gin (atributos jsonb_path_ops);

create table app.plantas_industria (          -- INFOR 2025 (pública, compartida)
  id          bigint generated always as identity primary key,
  nombre      text not null,
  categoria   app.categoria_planta not null,
  actividad   text,
  produccion_texto text,
  produccion_min_ton double precision,
  produccion_max_ton double precision,       -- null = sin tope declarado
  movilidad   text,
  especies    text,
  productos   text,
  comuna      text,
  region      text,
  fuente      text not null default 'INFOR 2025, Mapa de la Industria Forestal',
  geom        geometry(Point, 4326) not null
);
create index plantas_geom_gix on app.plantas_industria using gist (geom);

-- ---------- 3. Operación (lo que hoy se carga por CSV) ----------
create table app.demanda (
  id          bigint generated always as identity primary key,
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  planta      text not null,
  tipo        text,
  especie     text,
  demanda_ton_mes double precision not null check (demanda_ton_mes >= 0),
  vigente_desde date, vigente_hasta date,
  geom        geometry(Point, 4326) not null
);
create index on app.demanda using gist (geom);

create table app.stock (
  id          bigint generated always as identity primary key,
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  lugar       text not null,
  producto    text,
  stock_ton   double precision not null check (stock_ton >= 0),
  fecha       date not null default current_date,
  geom        geometry(Point, 4326)
);

create table app.contratos (
  id          bigint generated always as identity primary key,
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  contrato    text not null,
  cliente     text,
  demanda_id  bigint references app.demanda(id) on delete set null,
  volumen_ton double precision not null check (volumen_ton >= 0),
  precio_ton  numeric(14, 2),
  inicio      date, fin date,
  check (fin is null or inicio is null or fin >= inicio)
);

create table app.plan_cosecha (
  id          bigint generated always as identity primary key,
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  predio_id   bigint references app.predios(id) on delete set null,
  mes         date not null check (extract(day from mes) = 1),   -- primer día del mes
  volumen_ton double precision not null check (volumen_ton >= 0),
  faena       text
);
create index on app.plan_cosecha (org_id, mes);

create table app.escenarios (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  nombre      text not null,
  parametros  jsonb not null,                 -- rendimiento, radio, tarifa, capacidad, factor, destino
  resultados  jsonb not null,                 -- oferta, demanda, meses, plantas, distancia, costo, viajes
  creado_por  uuid references auth.users(id) default auth.uid(),
  creado_en   timestamptz not null default now()
);

-- ---------- 4. Teledetección ----------
create table app.analisis_satelital (
  id          uuid primary key default gen_random_uuid(),
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  escena_id   text not null,                  -- id STAC (Sentinel-2 / Landsat)
  coleccion   text not null,
  fecha_escena date not null,
  aoi         geometry(MultiPolygon, 4326) not null,
  estadisticas jsonb not null,                -- media, p10, p90 por índice; IBI, estrés, clases
  heuristico  boolean not null default true,
  creado_por  uuid references auth.users(id) default auth.uid(),
  creado_en   timestamptz not null default now()
);
create index on app.analisis_satelital using gist (aoi);

create table app.indices_predio (             -- series de índices por predio (base del análisis predictivo)
  predio_id   bigint not null references app.predios(id) on delete cascade,
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  fecha       date not null,
  indice      text not null check (indice in ('NDVI','EVI','GCI','MSAVI','SAVI','NDMI','NBR','IBI')),
  media       double precision, p10 double precision, p90 double precision, pct_valido double precision,
  primary key (predio_id, fecha, indice)
);

-- ---------- 5. Motor IA ----------
create table app.documentos_ia (               -- textos indexados para búsqueda semántica
  id          bigint generated always as identity primary key,
  org_id      uuid not null references app.organizaciones(id) on delete cascade,
  tipo        text not null,                  -- 'predio' | 'capa' | 'reporte' | 'documento'
  ref_id      text,
  contenido   text not null,
  embedding   vector(1024),                   -- dimensión según el modelo de embeddings elegido
  creado_en   timestamptz not null default now()
);
create index documentos_ia_hnsw on app.documentos_ia using hnsw (embedding vector_cosine_ops);

create or replace function app.buscar_semantico(org uuid, q vector(1024), n int default 10)
returns table (id bigint, tipo text, ref_id text, contenido text, similitud double precision)
language sql stable as $$
  select d.id, d.tipo, d.ref_id, d.contenido, 1 - (d.embedding <=> q)
  from app.documentos_ia d
  where d.org_id = org and app.tiene_permiso(org, 'ver')
  order by d.embedding <=> q limit least(n, 50)
$$;

-- ---------- 6. Auditoría ----------
create table app.auditoria (
  id          bigint generated always as identity primary key,
  org_id      uuid references app.organizaciones(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  evento      text not null,
  tabla       text,
  fila_id     text,
  detalle     jsonb not null default '{}',
  ocurrido_en timestamptz not null default now()
);
create index on app.auditoria (org_id, ocurrido_en desc);

create or replace function app.trg_auditar() returns trigger
language plpgsql security definer set search_path = app, public as $$
declare r jsonb := to_jsonb(coalesce(new, old));
begin
  insert into app.auditoria (org_id, user_id, evento, tabla, fila_id, detalle)
  values ((r ->> 'org_id')::uuid, auth.uid(), lower(tg_op), tg_table_name, r ->> 'id',
          case when tg_table_name = 'predios' then jsonb_build_object('nombre', r ->> 'nombre') else r - 'geom' - 'embedding' end);
  return coalesce(new, old);
end $$;

create trigger aud_membresias after insert or update or delete on app.membresias for each row execute function app.trg_auditar();
create trigger aud_coberturas after insert or delete on app.coberturas for each row execute function app.trg_auditar();
create trigger aud_demanda    after insert or update or delete on app.demanda    for each row execute function app.trg_auditar();
create trigger aud_contratos  after insert or update or delete on app.contratos  for each row execute function app.trg_auditar();
create trigger aud_escenarios after insert or update or delete on app.escenarios for each row execute function app.trg_auditar();

-- Perfil automático al registrarse
create or replace function app.on_auth_user_created() returns trigger
language plpgsql security definer set search_path = app, public as $$
begin
  insert into app.perfiles (id, correo, nombre) values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'nombre', ''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users for each row execute function app.on_auth_user_created();

-- ---------- 7. Row Level Security ----------
alter table app.organizaciones     enable row level security;
alter table app.perfiles           enable row level security;
alter table app.membresias         enable row level security;
alter table app.coberturas         enable row level security;
alter table app.predios            enable row level security;
alter table app.plantas_industria  enable row level security;
alter table app.demanda            enable row level security;
alter table app.stock              enable row level security;
alter table app.contratos          enable row level security;
alter table app.plan_cosecha       enable row level security;
alter table app.escenarios         enable row level security;
alter table app.analisis_satelital enable row level security;
alter table app.indices_predio     enable row level security;
alter table app.documentos_ia      enable row level security;
alter table app.auditoria          enable row level security;

create policy org_ver on app.organizaciones for select to authenticated using (app.tiene_permiso(id, 'ver'));
create policy org_admin on app.organizaciones for update to authenticated using (app.tiene_permiso(id, 'administrar'));

create policy perfil_propio on app.perfiles for select to authenticated using (id = auth.uid()
  or exists (select 1 from app.membresias m where m.user_id = perfiles.id and app.tiene_permiso(m.org_id, 'administrar')));
create policy perfil_editar on app.perfiles for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Membresías: cada uno ve la suya; el admin de la organización administra todas
create policy memb_propia on app.membresias for select to authenticated using (user_id = auth.uid() or app.tiene_permiso(org_id, 'administrar'));
create policy memb_admin_ins on app.membresias for insert to authenticated with check (app.tiene_permiso(org_id, 'administrar'));
create policy memb_admin_upd on app.membresias for update to authenticated using (app.tiene_permiso(org_id, 'administrar')) with check (app.tiene_permiso(org_id, 'administrar'));
create policy memb_admin_del on app.membresias for delete to authenticated using (app.tiene_permiso(org_id, 'administrar') and user_id <> auth.uid());

-- Plantas INFOR: lectura para cualquier usuario autenticado (dato público)
create policy plantas_ver on app.plantas_industria for select to authenticated using (true);

-- Patrón para las tablas de la organización: ver = 'ver'; insertar/editar/borrar = 'editar'
do $$
declare t text;
begin
  foreach t in array array['coberturas','predios','demanda','stock','contratos','plan_cosecha','indices_predio','documentos_ia'] loop
    execute format('create policy %1$s_ver on app.%1$s for select to authenticated using (app.tiene_permiso(org_id, ''ver''))', t);
    execute format('create policy %1$s_ins on app.%1$s for insert to authenticated with check (app.tiene_permiso(org_id, ''editar''))', t);
    execute format('create policy %1$s_upd on app.%1$s for update to authenticated using (app.tiene_permiso(org_id, ''editar'')) with check (app.tiene_permiso(org_id, ''editar''))', t);
    execute format('create policy %1$s_del on app.%1$s for delete to authenticated using (app.tiene_permiso(org_id, ''editar''))', t);
  end loop;
  -- Escenarios y análisis: los crea quien puede analizar
  foreach t in array array['escenarios','analisis_satelital'] loop
    execute format('create policy %1$s_ver on app.%1$s for select to authenticated using (app.tiene_permiso(org_id, ''ver''))', t);
    execute format('create policy %1$s_ins on app.%1$s for insert to authenticated with check (app.tiene_permiso(org_id, ''analizar''))', t);
    execute format('create policy %1$s_del on app.%1$s for delete to authenticated using (creado_por = auth.uid() or app.tiene_permiso(org_id, ''administrar''))', t);
  end loop;
end $$;

-- Auditoría: solo lectura para administradores; nadie la modifica desde la API
create policy aud_admin on app.auditoria for select to authenticated using (app.tiene_permiso(org_id, 'administrar'));

grant usage on schema app to authenticated;
grant select, insert, update, delete on all tables in schema app to authenticated;
revoke insert, update, delete on app.auditoria, app.plantas_industria from authenticated;
grant usage, select on all sequences in schema app to authenticated;

-- ---------- 8. Funciones de negocio (lado servidor) ----------
-- Plantas a ≤ R km de los predios de una cobertura (lo que hoy calcula el navegador)
create or replace function app.plantas_cercanas(org uuid, cob uuid, radio_km double precision default 50)
returns table (planta_id bigint, nombre text, categoria app.categoria_planta, km double precision)
language sql stable as $$
  select pl.id, pl.nombre, pl.categoria, min(st_distance(pl.geom::geography, p.centroide::geography)) / 1000
  from app.plantas_industria pl
  join app.predios p on p.org_id = org and p.cobertura_id = cob
       and st_dwithin(pl.geom::geography, p.centroide::geography, radio_km * 1000)
  where app.tiene_permiso(org, 'ver')
  group by pl.id, pl.nombre, pl.categoria
  order by 4
$$;

-- KPI ejecutivos de una cobertura (nulos = sin datos; nunca se inventan)
create or replace function app.kpi_ejecutivo(org uuid, cob uuid, radio_km double precision default 50)
returns jsonb language sql stable as $$
  select case when not app.tiene_permiso(org, 'ver') then null else jsonb_build_object(
    'predios',        (select count(*) from app.predios where org_id = org and cobertura_id = cob),
    'superficie_ha',  (select round(sum(superficie_ha)::numeric, 1) from app.predios where org_id = org and cobertura_id = cob),
    'oferta_ton',     (select round(sum(superficie_ha * rendimiento_ton_ha)::numeric) from app.predios where org_id = org and cobertura_id = cob and rendimiento_ton_ha is not null),
    'demanda_ton_mes',(select sum(demanda_ton_mes) from app.demanda where org_id = org and (vigente_hasta is null or vigente_hasta >= current_date)),
    'stock_ton',      (select sum(stock_ton) from app.stock where org_id = org),
    'contratos_vigentes', (select count(*) from app.contratos where org_id = org and (inicio is null or inicio <= current_date) and (fin is null or fin >= current_date)),
    'plantas_en_radio', (select count(*) from app.plantas_cercanas(org, cob, radio_km))
  ) end
$$;
grant execute on all functions in schema app to authenticated;
