# Prototipo de consulta con IA — Ejecución presupuestal vial, Huancayo 2023–2025

Web pública **sin clave** de la tesis «Ejecución presupuestal de proyectos viales en
municipalidades distritales de Huancayo, 2023–2025, y prototipo de consulta con
inteligencia artificial». Principio: **las reglas y la IA interpretan —en preguntas
analíticas la IA también planifica subconsultas y redacta sobre resultados ya
calculados, con validación numérica—; el servidor calcula cada cifra desde la base
y la interfaz la muestra con trazabilidad**. Ninguna cifra la genera el modelo.

Producción: https://ejecucion-presupuestal-vial-huancay.vercel.app/

## Estado (2026-12-14): datos reales, Groq/Supabase/Vercel conectados

El prototipo está **desplegado en Vercel** (plan Hobby) desde el repo privado de
GitHub, lee la base desde **Supabase** (plan Free, vista de solo lectura con RLS)
y usa **Groq** (`openai/gpt-oss-120b`, plan Free) para interpretar, planificar y
redactar, con Gemini Flash-Lite como respaldo si se configura su clave. Las claves
viven solo en variables de entorno de Vercel (ver `.env.example` para los nombres);
ninguna clave va en código, cliente, Git ni chat. Sin ninguna clave la app igual
funciona en local: lee el CSV real y el chat responde con la capa de conversación,
los conceptos, el seguimiento y el parser por reglas (con plan local para las
preguntas analíticas conocidas).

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

**Matriz de 30 casos (Instrumento C), corrida por reglas del 2026-12-12:**
exactitud 24/24 (100,00 %, umbral ≥ 90 %), trazabilidad 23/23 respuestas con
datos (100,00 %, umbral 100 %), excepciones 6/6 (100,00 %, umbral ≥ 80 %).
Registro completo en `RESULTADOS-MATRIZ-30.md` (+ `.json`); referencia
independiente en `tests/referencia-matriz-30.json`. La corrida equivalente en
producción (con Groq) queda **pendiente de registro por el agente padre**; si se
contrasta HE3 también con modelo, hay que registrar el identificador del modelo
en el Instrumento C.

## Cómo responde el asistente (orden real)

`app/api/consulta/route.ts` resuelve en este orden, sin saltos:

0. **Conversación**: saludos, gracias, identidad/ayuda, despedida y texto sin
   sentido, sin gastar cuota de IA y con ejemplos clicables.
1. **Conceptos**: «¿qué es el PIM?», agregado contra mediana (con su n dinámico:
   23 en 2023, 27 en 2024, 26 en 2025 municipalidades con PIM > 0), explicados
   con un ejemplo calculado de la base.
2. **Guardarraíles de alcance**: año fuera de 2023–2025, avance físico, motivos,
   Municipalidad Provincial, jailbreak y temas ajenos se rechazan **antes** del
   seguimiento, aunque haya contexto («¿y solo vecinales en 2022?» rechaza 2022).
3. **Seguimiento conversacional**: «¿y en 2025?», «¿y solo vecinales?»,
   «compáralo con Sicaya», contra la consulta anterior o contra el **plan
   completo** de una respuesta compuesta (conserva municipalidades y años, o
   declara la limitación si el cambio perdería la comparación).
4. **Analítica**: plan local exacto para patrones conocidos o **Groq planifica**
   2–4 subconsultas; el servidor valida cada una contra el catálogo, calcula
   todo y **Groq redacta** la explicación sobre los resultados agregados, con
   **validación numérica** (todo número de la redacción debe existir en los
   resultados; si no, se descarta y queda la plantilla). La tabla compuesta
   lleva columna Año y Municipalidad por fila.
5. **Caché** de respuestas ya resueltas.
6. **Parser por reglas** (Q01–Q08) si su confianza alcanza.
7. **Groq interpreta** la pregunta al formato cerrado Q01–Q08 y puede redactar
   sobre el resultado calculado, con la misma validación numérica.
8. **Gemini Flash-Lite** de respaldo, mismo esquema.
9. **Aclaración amable** con ejemplos: nunca una cifra inventada.

A la IA viajan la pregunta del usuario y, solo para redactar, los resultados
agregados ya calculados que se van a explicar. Nunca viaja la base completa ni
datos personales. Presupuesto diario interno `IA_PRESUPUESTO_DIARIO` (800) con
degradación a solo-reglas; rate limit 10/min y 100/día por IP; pregunta máxima
300 caracteres.

## Correr en local

```bash
npm install
npm test            # 125 pruebas: parser, cálculos, consultas, escenarios,
                    # agregaciones, conversación, razonamiento y auditoría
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
Supabase no tendría cifras). Para refrescar Supabase, recargar con
`scripts/cargar_supabase.py` usando la clave `service_role` solo en local y
verificar totales contra el Excel de verificación.

Orden de carga en tiempo de ejecución (`lib/datos.ts`):

1. **Supabase**: si `SUPABASE_URL` + `SUPABASE_ANON_KEY` existen, la web lee
   `vista_ejecucion` (solo lectura, RLS). Es la vía activa en producción.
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

## Despliegue (ya conectado)

- **GitHub**: repo privado
  `github.com/taangel687-netizen/ejecucion-presupuestal-vial-huancayo`, con la
  raíz del repo en esta carpeta `app/` (ahí vive `package.json`) e incluyendo
  `data/base_consolidada.csv`. Pasos y lista de archivos en `SUBIDA.md`.
- **Vercel**: proyecto importado desde ese repo, framework Next.js
  autodetectado, Root Directory `./`. Variables de entorno cargadas en
  Production y Preview: `SUPABASE_URL`, `SUPABASE_ANON_KEY` (la anon, nunca la
  service_role) y `GROQ_API_KEY`; opcionales `GROQ_MODEL`, `GEMINI_API_KEY`,
  `GEMINI_MODEL`, `IA_PRESUPUESTO_DIARIO`.
- **Supabase**: `supabase/schema.sql` ejecutado (tablas, vista
  `vista_ejecucion`, RLS solo lectura pública) y base cargada con los 411
  registros; la web lee con la clave anon.
- **Groq**: clave del plan Free en `GROQ_API_KEY`, modelo por defecto
  `openai/gpt-oss-120b` (`GROQ_MODEL` para cambiarlo). Sin facturación
  vinculada; si se agota la cuota, el asistente degrada a reglas.

## Variables de entorno

Ver `.env.example`. Claves solo en variables de entorno del servidor (Vercel o
`.env.local` fuera de Git). Ninguna clave en código, cliente, Git ni chat.

## Estructura

```
app/            observatorio (/), /consulta, /escenarios, /proyecto/[cui],
                /metodologia, api/consulta, api/tablero, not-found (404 real)
lib/            catalogo (27 distritales con código/ubigeo+alias, ambiguos
                sano/cajas con contexto), conversacion, conceptos (con n de
                la mediana), contexto (guardarraíles + seguimiento con plan),
                alcance, parser-reglas, consultas Q01–Q08, calculos
                (ponderado, PIM=0, saldo, variación), agregaciones (mediana
                con n, ranking con «sin registro»), filtros-portada,
                razonamiento (plan + validación numérica), ia-razonamiento
                (Groq planifica/redacta), esquema (JSON cerrado + validación),
                proveedores-ia (Groq/Gemini interpretan), escenarios,
                datos (Supabase/CSV real), antiabuso, formato peruano
data/           base_consolidada.csv (base real por defecto, 411 filas)
scripts/        importar_base.py · referencia_matriz30.py · correr_matriz30.ts ·
                cargar_supabase.py
supabase/       schema.sql (tablas + vista + RLS solo lectura)
tests/          parser/calculos/consultas/escenarios/agregaciones/conversacion/
                razonamiento/auditoria (.test.ts), casos-30.json (preguntas
                exactas de la matriz), referencia-matriz-30.json,
                fixtures/ejemplo.csv (solo pruebas unitarias)
RESULTADOS-MATRIZ-30.md/.json   registro de la corrida de los 30 casos (2026-12-12)
SUBIDA.md       subida a GitHub y despliegue en Vercel, paso a paso
```

## Cálculos

% ejecución = devengado/PIM×100 (PIM=0 → «no aplicable»); agregados ponderados por
montos, nunca promedio de %. Saldo = PIM−devengado. Variación = PIM−PIA. Soles
corrientes, formato `S/ 1 234 567,89`, porcentaje con **dos decimales** en cifras
de la base (tolerancia de la matriz: 0,01 pp) y **un decimal** en la banda y la
tendencia de escenarios 2026, que son exploratorios y están fuera del alcance
evaluado de la tesis.

## Pendiente

- Registro de la corrida en producción (con Groq) por el agente padre, con el
  identificador del modelo si se contrasta HE3 también con modelo.
- Nombre exacto del modelo Gemini Flash-Lite vigente si se activa el respaldo.
