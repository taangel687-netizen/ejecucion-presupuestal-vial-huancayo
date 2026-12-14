# Subida del prototipo a GitHub y despliegue en Vercel

Repo destino (privado, ya creado): https://github.com/taangel687-netizen/ejecucion-presupuestal-vial-huancayo
La raíz del repo debe ser la raíz de esta carpeta `app/` (ahí vive `package.json`),
para que Vercel detecte Next.js sin ajustes. Sin claves en el código:
`.env.example` lleva solo nombres, con los valores vacíos.

## 1. Subir el código a GitHub

Desde una computadora con sesión de GitHub de Angel:

```bash
git clone https://github.com/taangel687-netizen/ejecucion-presupuestal-vial-huancayo.git
# descomprimir prototipo-codigo.zip y copiar TODO su contenido
# (no la carpeta contenedora) dentro del repo clonado,
# reemplazando el README inicial
cd ejecucion-presupuestal-vial-huancayo
git add -A
git commit -m "Prototipo de consulta de ejecucion presupuestal vial 2023-2025"
git push origin main
```

Verificar en GitHub que en la raíz se ven `package.json`, `app/`, `lib/`,
`data/base_consolidada.csv` y que NO existe ningún `.env` ni `.env.local`
(el `.gitignore` ya los excluye, junto con `node_modules/` y `.next/`).

## 2. Variables de entorno (valores solo en Vercel, nunca en Git ni chat)

En Vercel: proyecto → Settings → Environment Variables, para
Production y Preview:

| Variable | De dónde sale el valor |
|---|---|
| `SUPABASE_URL` | Supabase → proyecto → Settings → API → Project URL |
| `SUPABASE_ANON_KEY` | Supabase → Settings → API → clave anon/publishable (nunca la service_role) |
| `GROQ_API_KEY` | Groq Console → API Keys → Create API Key (plan Free, sin tarjeta) |

Opcionales: `GROQ_MODEL=openai/gpt-oss-120b`, `GEMINI_API_KEY` y
`GEMINI_MODEL` como respaldo, `IA_PRESUPUESTO_DIARIO=800`.
Sin ninguna variable la web igual funciona: lee `data/base_consolidada.csv`
y el chat responde con el parser por reglas. Con las de Supabase lee la base
cargada (411 registros); con la de Groq la IA interpreta las preguntas que
las reglas no resuelven.

## 3. Desplegar en Vercel

1. Vercel (cuenta de Angel, plan Hobby) → Add New → Project.
2. Importar el repo `ejecucion-presupuestal-vial-huancayo`.
3. Framework Preset: Next.js (autodetectado). Root Directory: `./`.
   Sin cambiar Build Command ni Output Directory.
4. Cargar las variables de la sección 2 antes de desplegar
   (o cargarlas después y hacer Redeploy).
5. Deploy. Al terminar, abrir la URL pública y verificar:
   tablero con totales 2023-2025, detalle de un proyecto por CUI,
   página de metodología y una pregunta en el chat, por ejemplo
   «¿Qué porcentaje ejecutó Pilcomayo en 2024?» (debe responder 80,97 %
   con su fuente; el 97,16 % es del proyecto CUI 2468388, no de toda la
   municipalidad). La web es pública sin clave, como se decidió.

## Archivos que se suben (61)

- `.env.example`
- `.gitignore`
- `README.md`
- `RESULTADOS-MATRIZ-30.json`
- `RESULTADOS-MATRIZ-30.md`
- `SUBIDA.md`
- `app/api/consulta/route.ts`
- `app/api/tablero/route.ts`
- `app/componentes.tsx`
- `app/consulta/page.tsx`
- `app/escenarios/loading.tsx`
- `app/escenarios/page.tsx`
- `app/escenarios/simulador.tsx`
- `app/globals.css`
- `app/icon.svg`
- `app/layout.tsx`
- `app/metodologia/loading.tsx`
- `app/metodologia/page.tsx`
- `app/not-found.tsx`
- `app/page.tsx`
- `app/proyecto/[cui]/page.tsx`
- `data/base_consolidada.csv`
- `lib/agregaciones.ts`
- `lib/alcance.ts`
- `lib/antiabuso.ts`
- `lib/calculos.ts`
- `lib/catalogo.ts`
- `lib/conceptos.ts`
- `lib/consultas.ts`
- `lib/contexto.ts`
- `lib/conversacion.ts`
- `lib/datos.ts`
- `lib/escenarios.ts`
- `lib/esquema.ts`
- `lib/filtros-portada.ts`
- `lib/formato.ts`
- `lib/ia-razonamiento.ts`
- `lib/parser-reglas.ts`
- `lib/proveedores-ia.ts`
- `lib/razonamiento.ts`
- `lib/tipos.ts`
- `next.config.ts`
- `package-lock.json`
- `package.json`
- `scripts/cargar_supabase.py`
- `scripts/correr_matriz30.ts`
- `scripts/importar_base.py`
- `scripts/referencia_matriz30.py`
- `supabase/schema.sql`
- `tests/agregaciones.test.ts`
- `tests/auditoria.test.ts`
- `tests/calculos.test.ts`
- `tests/casos-30.json`
- `tests/consultas.test.ts`
- `tests/conversacion.test.ts`
- `tests/escenarios.test.ts`
- `tests/fixtures/ejemplo.csv`
- `tests/parser.test.ts`
- `tests/razonamiento.test.ts`
- `tests/referencia-matriz-30.json`
- `tsconfig.json`

## Nota de actualización (rediseño 2026-12-14)

Interfaz rediseñada (identidad institucional, logo propio SVG, KPIs, gráficos
con valores, tablas accesibles y responsive) y ajuste del prompt de IA para
preguntas agregadas («conjunto de distritos», «cómo le fue»). Verificado en
local: 57/57 pruebas, build OK y rutas /, /consulta, /metodologia,
/proyecto/2468388 y APIs con cifras de control correctas.

## Nota de actualización (rediseño v2, 2026-12-14)

Nueva identidad «Corte del valle» (logo SVG propio, papel cal/basalto/ocre/
verde mineral, Overpass + IBM Plex), portada como observatorio con historia
(waffle «de cada S/ 100», concentración del saldo, mapa de calor 27×3, slope
chart, ranking por saldo con sparklines, explorador con filtros) y módulo
exploratorio «Escenarios 2026» en /escenarios (bandas conservador/base/
optimista desde la volatilidad 2023–2025, tendencia referencial y simulador
de metas; fuera del alcance evaluado de la tesis, etiquetado en la UI y en
metodología). Sin cambios en cifras históricas, consultas Q01–Q08 ni
trazabilidad; Groq sigue con json_object. Verificado en local: 68/68
pruebas, typecheck y build OK, rutas /, /consulta, /metodologia,
/escenarios, /proyecto/2468388 y APIs con cifras de control correctas
(Pilcomayo 2024 = 80,97 %, CUI 2468388, Pucará saldo vecinal 2024 =
S/ 481 283,81, 2022 rechazado).

## Nota de actualización (v3 «calma», 2026-12-14)

Simplificación visual sobre la v2, sin cambios de datos ni de lógica:
hero con tres cifras grandes (fuera los waffles), portada en tres
secciones (saldo, distritos, vías), concentración del saldo en top 3 +
resto con leyenda grande, trayectorias con fondo tenue y solo 4 casos
extremos etiquetados sin solape, y mapa de calor / proyectos /
explorador tras «Ver detalle». Ancho de lectura menor y tipografía
mayor en todas las rutas.

## Nota de actualización (v4 «para entregar», 2026-12-14)

Asistente conversacional y razonador, sin cambios en cifras ni Q01–Q08:
capa de conversación sin IA (saludos con letras repetidas, gracias,
identidad/ayuda, despedida, texto sin sentido) con ejemplos clicables y
sin chips ni caja de trazabilidad; aclaraciones amables con ejemplos
(incluida la que devuelve la IA si viene fría); trazabilidad compacta
expandible e insignia discreta «Interpretado con IA». Razonamiento real:
contexto conversacional («¿y en 2025?», «¿y solo vecinales?»,
«compáralo con Sicaya»), preguntas analíticas con plan de 2–4
subconsultas (Groq planifica, el servidor calcula; plan local sin clave),
redacción de Groq sobre resultados ya calculados con validación numérica
automática (número que no esté en los resultados = redacción descartada),
expandible «Cómo lo razoné», y conceptos («¿qué es el PIM?», agregado vs
mediana) con ejemplo calculado. Alcance cerrado: jailbreak y temas ajenos
(recetas, tareas, código) se redirigen con humor sin gastar Groq; prompts
con alcance cerrado. Verificado en local: 111/111 pruebas, typecheck y
build OK, rutas 200 y APIs (saludo, concepto, seguimiento, analítica local,
guardarraíl, Pilcomayo 2024 = 80,97 %, 2022 rechazado). Sin clave local, la
pregunta indirecta cae a aclaración amable; en producción la interpreta
Groq y redacta con validación.

## v5 filtros primero (2026-12-14)
Orden de Angel: cabecera breve, de inmediato «Explora los datos» con
filtros abiertos + cifras del ámbito + ranking; después las tres cifras
del periodo y los hallazgos con gráficos. «Ver detalle» solo para mapa
de calor, tabla de vías/proyectos y lista larga de proyectos.

## v5.1 corrección redacción IA (2026-12-14)
En producción Groq redactó una negativa («Lo siento, solo puedo
proporcionar explicaciones…») que pasó la barrera numérica por no traer
números y reemplazó la plantilla. Ahora validarRedaccion rechaza
negativas/disculpas, textos sin cifra real de los resultados y textos
cortos/genéricos; ante rechazo queda la plantilla. Patrón conocido
(2 municipalidades × 2 años) usa plan local exacto de 4 subconsultas y
la tabla compuesta muestra las filas de todas. Prompt de redacción:
pregunta ya validada en alcance, nunca negarse. 112/112 pruebas.

## v5.2 fuera el gráfico de trayectorias (2026-12-14)
Angel: «ese grafico inentendible». Fuera el slope chart de líneas
cruzadas (componente eliminado). La sección ahora es «2025 fue el mejor
año, y aun así quedó saldo»: barras horizontales simples por año
(provincia 53,36/51,27/78,92 % y municipalidad mediana
80,32/66,94/83,52 %, valores grandes al final) y 4 casos extremos 2025
en filas con mini barra y frase llana (Pucará 100,00 %, Ingenio 99,53 %,
San Agustín 27,92 %, Huasicancha 0,00 % con PIM S/ 42 664 y devengado
S/ 0, distinto de sin registros). Resto de gráficos revisados: barras de
concentración, sparklines del ranking y mapa de calor en detalle, sin
marañas. 112/112 pruebas, build OK, portada local 200.

## v5.3 corrección de auditoría (2026-12-14)
Textos del flujo real de IA (conversación/conceptos/guardarraíles/seguimiento/
reglas/Groq planifica y redacta con validación numérica; viajan pregunta y
resultados agregados, nunca la base completa), guardarraíles antes del
seguimiento (2022/avance físico/motivos/Provincial/temas ajenos con contexto),
contexto compuesto con plan completo y tabla Año × Municipalidad por fila,
filtros de portada validados contra el catálogo, n dinámico de la mediana
(23/27/26), contraste del mapa de calor >= 4,5:1 en todos los tramos, alias
ambiguos sano/cajas con contexto, aclaraciones sin «Cómo llegué a esta cifra»,
ranking con «sin registro» explícito, escenarios a 1 decimal con parseo
es-PE, ficha de proyecto inexistente con 404 real y metadatos del último
ejercicio, y accesibilidad (etiqueta visible, foco/aria-live, logo
aria-hidden, controles max-width 100 %, tablas con scroll enfocables).
125/125 pruebas, build OK, matriz de 30 verificada en copia temporal
(24/24, 23/23, 6/6) sin sobrescribir el registro del 2026-12-12.
