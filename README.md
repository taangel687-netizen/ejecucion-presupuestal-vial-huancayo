# Prototipo de consulta con IA — Ejecución presupuestal vial, Huancayo 2023–2025

Web pública **sin clave** de la tesis «Ejecución presupuestal de proyectos viales en
municipalidades distritales de Huancayo, 2023–2025, y prototipo de consulta con
inteligencia artificial». Principio: **la IA interpreta, la base calcula, la interfaz
muestra con trazabilidad**. Ninguna cifra la genera el modelo.

## Estado (2026-12-12): datos reales, sin claves

Funciona **sin ninguna clave** (ni Groq, ni Gemini, ni Supabase, ni Vercel):
tablero, detalle por CUI, metodología y chat con parser por reglas sobre la
**base real consolidada**.

**Datos por defecto:** `data/base_consolidada.csv`, copia byte a byte de
`../../base-mef/base_consolidada.csv` (salida del ETL): 411 registros
año×municipalidad×CUI, 265 CUI únicos, las **27 municipalidades distritales**
de Huancayo (sin la Provincial), 2023–2025. SHA-256
`1d09e8582f83930edfec6c7d946991d422ba460491dbfde68ae4901c6d826aec`.
Totales verificados: PIM/devengado/% = 2023 S/ 46 898 919 / S/ 25 026 540,72 /
53,36 %; 2024 S/ 87 688 697 / S/ 44 959 409,79 / 51,27 %; 2025
S/ 107 190 390 / S/ 84 591 927,06 / 78,92 %; total PIM S/ 241 778 006,
devengado S/ 154 577 877,57 (63,93 %), saldo S/ 87 200 128,43.
No hay datos de relleno en la interfaz: si falta la base real, la app lanza
un error explícito en vez de mostrar cifras ficticias. El único dataset
sintético que queda es `tests/fixtures/ejemplo.csv`, solo para pruebas
unitarias, y nunca se sirve.

**Matriz de 30 casos (Instrumento C), corrida sin IA:** exactitud 24/24
(100,00 %, umbral ≥ 90 %), trazabilidad 23/23 respuestas con datos
(100,00 %, umbral 100 %), excepciones 6/6 (100,00 %, umbral ≥ 80 %).
Registro completo en `RESULTADOS-MATRIZ-30.md` (+ `.json`); referencia
independiente en `tests/referencia-matriz-30.json`.

## Correr en local

```bash
npm install
npm test            # 57 pruebas: parser (27 municipalidades) + cálculos + consultas/datos reales
npm run matriz30    # referencia independiente + corrida de los 30 casos por reglas
npm run typecheck
npm run build       # build de producción Next.js
npm run dev         # http://localhost:3000  (o: npm start tras build)
```

## Cargar / actualizar la base real

La fuente de verdad es el ETL de `../../base-mef/` (`etl_base_mef.py` →
`base_consolidada.csv` + Excel de verificación). Para actualizar el dataset
que sirve la app:

```bash
python3 scripts/importar_base.py            # valida y copia a data/base_consolidada.csv
python3 scripts/importar_base.py OTRA_RUTA.csv   # origen alternativo
```

El script valida columnas, años 2023–2025, 27 municipalidades, ausencia de
la Provincial y claves año×municipalidad×CUI únicas; imprime filas, CUI
únicos, totales por año y SHA-256 para contrastar contra el Excel de
`base-mef/`; si algo no cuadra no copia nada. Después: `npm test &&
npm run matriz30` y revisar el nuevo SHA-256 en este README y en
`RESULTADOS-MATRIZ-30.md`. `data/base_consolidada.csv` **sí va en Git**: es
dato público del MEF y es el dataset por defecto (sin él, un despliegue sin
Supabase no tendría cifras).

Orden de carga en tiempo de ejecución (`lib/datos.ts`):

1. **Supabase**: si `SUPABASE_URL` + `SUPABASE_ANON_KEY` existen, la web lee
   `vista_ejecucion` (solo lectura, RLS).
2. **CSV real**: `DATA_CSV_PATH`, o `data/base_consolidada.csv`, o
   `../../base-mef/base_consolidada.csv`. Columnas del ETL (`anio`,
   `codigo_entidad`, `ubigeo`, `municipalidad`, `distrito`, `cui`,
   `proyecto`, `tipo_via`, `grupo_funcional`, `pia`, `pim`, `devengado`, …;
   se aceptan alias). El nombre de municipalidad se canonicaliza contra el
   catálogo de 27 (la base viene sin tildes: «HUANCAN», «SAN AGUSTIN»,
   «STO. DOMINGO DE ACOBAMBA») y el **tipo de vía manda por tipología de
   ficha/objeto vial, no por grupo funcional** (hay vías urbanas con grupo
   0066 o 0010 y vecinales con 0074).
3. Sin base real: error explícito. Nunca cifras ficticias.

La fuente que muestra cada pantalla/respuesta incluye archivo, n.º de
registros y SHA-256 corto de la base cargada (trazabilidad de versión).

## Conectar mañana (con Angel)

### Supabase (cuenta de Angel, plan Free)
1. Crear proyecto; en **SQL Editor** ejecutar `supabase/schema.sql` (tablas, vista,
   RLS solo lectura pública).
2. Cargar la base consolidada con la clave `service_role` **solo en local**:
   `SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... python3 scripts/cargar_supabase.py data/base_consolidada.csv`
   y verificar totales contra el Excel de verificación.
3. En Vercel poner `SUPABASE_URL` y `SUPABASE_ANON_KEY` (la anon, nunca la
   service_role). Registrar versión/fecha de extracción en la tabla `carga`.

### Groq (principal) y Gemini (respaldo), sin facturación vinculada
1. Groq Console → API key (plan Free, sin tarjeta) → variable `GROQ_API_KEY`.
   Modelo por defecto `openai/gpt-oss-120b` (`GROQ_MODEL` para cambiarlo).
2. Google AI Studio → API key sin cuenta de facturación → `GEMINI_API_KEY`
   (`GEMINI_MODEL`, por defecto `gemini-2.5-flash-lite`; confirmar el nombre exacto
   del modelo Flash-Lite vigente en AI Studio al crear la clave).
3. Orden de resolución: caché → parser por reglas → Groq → Gemini → aclaración.
   Presupuesto diario interno `IA_PRESUPUESTO_DIARIO` (800) con degradación a
   solo-reglas; rate limit 10/min y 100/día por IP; pregunta máx. 300 caracteres.
   Sin claves, el chat responde solo por reglas (así se corrió la matriz).

### Vercel (cuenta de Angel, plan Hobby)
1. Subir este directorio al repo privado
   `github.com/taangel687-netizen/ejecucion-presupuestal-vial-huancayo`
   (la raíz del repo debe ser este `app/` o configurar Root Directory = `prototipo/app`).
   Incluir `data/base_consolidada.csv` para que el despliegue sirva datos
   reales aun antes de conectar Supabase.
2. Vercel → Import Project → framework Next.js (autodetectado), sin ajustes.
3. Settings → Environment Variables: pegar las de `.env.example` con valores reales.
4. Deploy y verificar: tablero, chat, detalle, metodología, móvil; re-correr
   `npm run matriz30`.

## Variables de entorno

Ver `.env.example`. Claves solo en variables de entorno del servidor (Vercel o
`.env.local` fuera de Git). Ninguna clave en código, cliente, Git ni chat.

## Estructura

```
app/            tablero (/), /consulta, /proyecto/[cui], /metodologia,
                api/consulta (caché→reglas→Groq→Gemini→aclaración), api/tablero
lib/            catalogo (27 distritales con código/ubigeo+alias), parser-reglas,
                consultas Q01–Q08, calculos (ponderado, PIM=0, saldo, variación),
                esquema (JSON cerrado + validación), proveedores-ia,
                datos (Supabase/CSV real), antiabuso, formato peruano
data/           base_consolidada.csv (base real por defecto, 411 filas)
scripts/        importar_base.py · referencia_matriz30.py · correr_matriz30.ts ·
                cargar_supabase.py
supabase/       schema.sql (tablas + vista + RLS solo lectura)
tests/          parser/calculos/consultas (.test.ts), casos-30.json (preguntas
                exactas de la matriz), referencia-matriz-30.json,
                fixtures/ejemplo.csv (solo pruebas unitarias)
RESULTADOS-MATRIZ-30.md/.json   registro de la corrida de los 30 casos
```

## Cálculos

% ejecución = devengado/PIM×100 (PIM=0 → «no aplicable»); agregados ponderados por
montos, nunca promedio de %. Saldo = PIM−devengado. Variación = PIM−PIA. Soles
corrientes, formato `S/ 1 234 567,89`, porcentaje con **dos decimales**
(tolerancia de la matriz: 0,01 pp).

## Pendiente

- Nombre exacto del modelo Gemini Flash-Lite vigente al crear la clave.
- Cuentas/claves de Groq, Supabase y Vercel: mañana con Angel. La corrida
  de la matriz con IA (si se quiere contrastar HE3 también con modelo)
  debe registrar el identificador del modelo en el Instrumento C.
