# GIS Gestión BIOMASA v6 PLUS · Configuración de Supabase

Prop. Jorge Requena R. · 2026-12-12

Esta guía deja listo el backend seguro. **No hay ninguna clave en este archivo ni en el repositorio.** Las claves se crean en el proyecto Supabase de Koke y se guardan solo en Supabase (secretos) o en la configuración de despliegue.

## 1. Crear el proyecto

1. En https://supabase.com crear un proyecto en la región más cercana a Chile (São Paulo, `sa-east-1`).
2. Guardar la contraseña de la base de datos en un gestor de contraseñas. No va al repositorio.
3. En **Project Settings → API** anotar la URL del proyecto y la clave `anon` (pública por diseño, protegida por RLS). La clave `service_role` **nunca** va al navegador ni al repositorio.

## 2. Extensiones y esquema

1. **Database → Extensions**: activar `postgis`, `vector` y `pgcrypto` (el script también las crea).
2. **SQL Editor**: pegar y ejecutar `schema.sql` completo. Crea el esquema `app`, tablas, índices GIST/HNSW, funciones, triggers de auditoría y políticas RLS.
3. **API → Exposed schemas**: agregar `app` para que la API REST/PostgREST lo publique.
4. Cargar las plantas INFOR (1.207 filas) con el script de importación de la fase 1 del roadmap (desde `industria.json`).

Validación hecha: el script corre sin errores en PostgreSQL 16 + PostGIS 3 + pgvector con un esquema `auth` simulado, y las pruebas de RLS dieron:

| Caso | Resultado |
| --- | --- |
| Administrador ve los predios de su organización y edita membresías | Sí |
| Analista con licencia por días: primer acceso fija vencimiento a 10 días | Sí |
| Analista intenta insertar demanda | Rechazado por RLS |
| Analista guarda un escenario | Permitido |
| Editor con licencia vencida ve predios / inserta | 0 filas / rechazado |
| Editor de otra organización ve o inserta predios ajenos | 0 filas / rechazado |
| Usuario sin membresía | 0 filas |
| Administrador borra la auditoría | Rechazado (solo lectura) |

## 3. Autenticación

1. **Authentication → Providers**: activar Email (enlace mágico y/o contraseña). Opcional: Google o Microsoft para cuentas corporativas.
2. **Authentication → URL Configuration**: Site URL `https://jorgereke.github.io/Publico/` y la misma en Redirect URLs.
3. **Authentication → Settings**: desactivar el registro abierto ("Allow new users to sign up") si solo un administrador crea cuentas; activar MFA (TOTP) para administradores.
4. JWT: duración 1 hora con renovación automática (valor por defecto).
5. Crear el primer administrador: invitar el usuario desde el panel y luego, en el SQL Editor (como propietario):

```sql
insert into app.organizaciones (nombre) values ('Subgerencia SPA Biomasa') returning id;
insert into app.membresias (org_id, user_id, rol, licencia)
values ('<id de la organización>', '<id del usuario en auth.users>', 'admin', 'rol');
```

## 4. Uso desde la aplicación (fase 1 del roadmap)

```js
// La URL y la clave anon se leen de la configuración de despliegue (no del repositorio)
import { createClient } from '@supabase/supabase-js';
const supabase = createClient(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_ANON_KEY, { db: { schema: 'app' } });

await supabase.auth.signInWithOtp({ email });                         // enlace mágico
const { data: acc } = await supabase.rpc('registrar_acceso', { org });   // vigencia, rol, días restantes
const { data: kpi } = await supabase.rpc('kpi_ejecutivo', { org, cob, radio_km: 50 });
const { data: predios } = await supabase.from('predios').select('id,nombre,superficie_ha').eq('cobertura_id', cob);
```

Archivo `.env.example` sugerido (sin valores):

```
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
```

## 5. Motor IA (Edge Function)

1. `supabase functions new asistente`.
2. Guardar la clave del modelo como secreto: `supabase secrets set MODEL_API_KEY=...` (se escribe en la terminal de Koke, nunca en el repositorio).
3. La función valida el JWT del usuario, comprueba `app.tiene_permiso(org, 'analizar')`, llama al modelo con el `contexto` agregado y devuelve `{ texto }`.
4. CORS: permitir solo `https://jorgereke.github.io`.
5. En la v6 actual, el módulo IA acepta la URL de esa función; en la fase 1 se agrega el encabezado `Authorization: Bearer <JWT>`.

## 6. Tareas programadas

- **pg_cron** (Database → Extensions): recalcular `indices_predio` mensualmente llamando a una Edge Function que lee Sentinel-2 por predio.
- Copias de seguridad: diarias incluidas en el plan Pro; activar Point-in-Time Recovery si los datos de contratos son críticos.

## 7. Almacenamiento

- Bucket privado `coberturas` para shapefiles/KML originales, con política: leer si `app.tiene_permiso(org,'ver')`, subir si `'editar'`. Ruta `org_id/cobertura_id/archivo`.
- Bucket privado `reportes` para reportes generados.

## 8. Lista de verificación de seguridad

- [ ] RLS activo en todas las tablas de `app` (el script lo hace; verificar en Table Editor).
- [ ] Clave `service_role` solo en Edge Functions.
- [ ] Registro abierto desactivado o restringido por dominio.
- [ ] MFA para administradores.
- [ ] CORS de Edge Functions limitado al dominio de Pages.
- [ ] Revisión trimestral de membresías y licencias vencidas.
