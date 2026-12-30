# Selección de modelos en Guitar Master

**Selección manual según [AGENTS.md](../AGENTS.md).** Cambia de modelo desde el cliente. Al retomar una tarea, consulta [el estado del proyecto](current.md) y el diff local. No hace falta actualizar el catálogo, calcular una ruta ni registrar uso. La selección automática, la delegación y la recogida automática siguen suspendidas hasta autorización explícita.

## Referencia histórica del selector

Las instrucciones de enrutamiento siguientes están inactivas. El inventario H-007 es de solo lectura.

El padre aplica [task-router](../.agents/skills/task-router/SKILL.md) antes de investigar. Recomendada una sesión con Sol Low. El [selector local](../.agents/router.ts) ordena candidatos y explica exclusiones. El padre interpreta la tarea y consulta el catálogo de T3. Sólo el anfitrión puede delegar. Un resultado `delegate` indica intención. Para confirmar ejecución comprueba el modelo ejecutado y el estado del agente.

## Probar sin enviar trabajo

Desde la raíz en PowerShell, con catálogos de ejemplo:

```powershell
bun run route --catalog
bun run route visual --parent astra --available 'hydrogen,sol' --openai
bun run route mechanical --parent sol --available 'deepseek,luna' --small
bun run route architecture --parent sol --available 'astra,astra62'
bun run harness:doctor
bun test tests/task-router.test.ts
```

La primera selección elige Sol, la segunda conserva el padre por tamaño y la tercera solicita Astra. El código de salida 2 significa bloqueo o cortafuegos. No sustituir al candidato designado por el usuario. Usar `--local` para ejecución propia, `--pin ID` para modelo exacto y `--openai` para limitar proveedores. Si el anfitrión no permite una sustitución, informar del fallo y detener ese envío.

## Preferencias locales

El archivo opcional `.agents/routing.local` está ignorado por Git. Reserva disabledProviders para exclusiones permanentes. Configuración sin exclusiones:

```json
{"strategy":"balanced","disabledProviders":[],"preferLocalForSimpleTasks":true}
```

Con `[]` se habilitan todos los proveedores elegibles. Sin archivo rige balanced sin exclusiones. Se admiten codex, opencode y antigravity. Economy favorece DeepSeek para implementación y Sol para visual. Quality prioriza Astra para implementación. Las tres estrategias reservan arquitectura, sincronización, DSP, contratos y gobernanza a Astra. Una corrección pequeña de texto puede usar --small. No aplicarlo a una investigación completa o cambios de alto riesgo.

## Operación y evidencia

- Usar el catálogo actual, con IDs exactos elegibles y el padre real. Incluir `--session ID` para leer bajas del hilo. Añadir `--record` sólo si se permiten escrituras. Ante cuota o caída confirmada añadir `--failed ID_MODELO` con el mismo hilo. El registro `.routes.local` guarda decisiones, categorías, motivos y hash del hilo sin texto de usuario. En solo lectura retirar bajas del catálogo en memoria. No tratar denegaciones de permisos como caídas.
- Si el proveedor o usuario comunica el restablecimiento, añadir `--reset-at YYYY-MM-DDTHH:mm:ssZ` en UTC junto a `--failed`. Se aplica a ese modelo en todos los hilos del proyecto desde el registro hasta la hora indicada. Una fecha nueva reemplaza la anterior. Sin hora confirmada se excluye durante una hora sólo en ese hilo. La siguiente selección al vencer el plazo vuelve a considerar el modelo si sigue permitido. No hay sondeos ni garantía de saldo. Si falla de nuevo, registrar el nuevo límite. Se aplica por igual a Gemini, DeepSeek y los demás modelos.
- El primer anuncio indica modelo, ejecución local o delegación prevista y motivo. Un envío fallido requiere confirmación de cierre e inspección de cambios parciales. Un ejecutor nunca vuelve a delegar. Para dos correcciones fallidas del mismo error aplica `--failures 2` y el cortafuegos sin cambiar el contador al cambiar de agente.
- Riesgo bajo y medio requieren verificaciones objetivas. Para alto riesgo el padre pide revisión independiente de solo lectura. Marcar `--critical` para cambios de permisos, riesgo de pérdida de datos u operaciones irreversibles. Respetar las [aprobaciones](permissions.md) antes de actuar y comunicar revisiones pendientes.
- Los hooks pre, post y stop requieren ejecutar Bun desde la raíz del checkout activo. El diagnóstico local valida sus comandos relativos y matchers, skills, referencias principales, enlaces, cadenas sin ciclos, bloqueo simulado de docs/test.md y caducidad del recibo. Presupuesto de estado de 1400 caracteres como aproximación práctica, hasta cinco entradas activas. No comprueba la cuota ni el registro de hooks en cada cliente.

## Contexto y verificación

H-009 · `bun .agents/context.ts harness H-009 --also lesson L-041 --also adr ADR-014` conserva el orden y elimina repeticiones. El límite inicial de 8192 bytes UTF-8 incluye saltos de línea de la salida estándar, también en índices. Es un valor de partida ajustable, sin equivalencia en tokens. Con código 2 queda material pendiente. Repetir la misma consulta con el desplazamiento de sección y presupuesto indicados en stderr. Si cambia la fuente, reiniciar sin desplazamiento. El código 1 señala error, por ejemplo una referencia inexistente.

Antes del cierre, `bun run harness:preflight` comprueba los límites y enlaces locales de current y progress sin escribir recibos. Si hay más de cinco entradas, archiva las más antiguas y ajusta sus enlaces. La verificación final sigue siendo obligatoria.

Solo la entrada más reciente de progress requiere los cuatro campos de [verify-and-close](../.agents/skills/verify-and-close/SKILL.md) en 3–5 viñetas. Registrar cambios, un comando Bun con cifras ya observadas, estado visual y bloqueos, e incidente. Usar `ninguno` si no corresponde lección o citar los identificadores L-NNN separados por comas. Cada lección citada debe incluir síntoma, causa raíz y regla preventiva. Si falta la señal o el diagnóstico está pendiente, se requiere revisión. El control comprueba la estructura declarada. No lee sesiones ni acredita por sí solo las cifras, la causa o la aprobación visual.

Si falla el estado inicial o la huella, la verificación invalida el recibo anterior. Antes de emitir un éxito compara el contenido de current y progress y la huella de las demás entradas con los valores iniciales. Un cambio válido de esos dos documentos entre ejecuciones se valida aparte al confirmar. Una edición durante la ejecución que persista al cierre exige repetir la verificación.

- `bun .agents/context.ts adr ADR-014`, `lesson L-035`, `ui rhythm`, `progress` o `history` (sustituir argumentos tras el script). Sin filtro lista secciones. Ver [estado](current.md) y [salida de Tiempo](phase-1.md).
- Usar pruebas específicas durante el desarrollo. Escribir los registros antes del cierre y ejecutar una sola vez `bun run verify --build` tras la última edición. Omitir --build sólo cuando no sea obligatorio. La ejecución normal siempre es nueva. Consultar .verification-error.local si falla.
- Stop y `bun run verify --build --confirm` reutilizan el recibo de cinco minutos si coinciden versión de Bun, contenido rastreado y nuevo no ignorado, y cobertura requerida. Sólo current.md y progress.md de docs se validan por separado. --confirm sirve para auditar una ejecución previa. No reemplaza la verificación final. Cambios de entorno o dependencias instaladas requieren ejecución nueva.
- Desarrollo con `bun install` y `bun --bun run dev`. [Decisiones](decisions.md).

## Inventario local H-007

Windows, 18-12-2026. Se consultaron versiones y ayuda local desde la raíz del proyecto. El [informe de referencia](archive/harness-v3-audit.md) conserva el catálogo estático y las observaciones de GM01. La versión de una CLI puede diferir de la aplicación de escritorio y del proveedor en uso.

| Cliente y evidencia reproducible | Opciones declaradas por la ayuda | Ejecución observada y límites |
|---|---|---|
| Codex CLI 0.177.4 · `codex --version`, `codex --help` | `--model`, `--sandbox`, `--ask-for-approval`, resume y fork | En esta sesión de escritorio se comprobó lectura del proyecto y verificación Bun con permiso adicional. La CLI informó restricciones sobre alias temporales. GM01 usó otra versión y recuperó contadores de turno posteriormente. |
| OpenCode 2.6.3 · `opencode --version`, `opencode run --help` | `--model` con proveedor y variante, `--agent`, sesión, continuación y fork | La versión necesitó permiso para abrir el log local. La opción de aprobación automática no se usó. GM01 observó DeepSeek mediante T3. Sin prueba autónoma de permisos, verificación ni contadores de OpenCode. |
| T3 0.1.16 · `t3 --version`, `t3 --help`, `t3 thread start --help` | Directorio de trabajo, hilos, pareja `--provider` y `--model`, opciones por modelo mediante `--option`, incluido esfuerzo cuando se admite | GM01 observó pruebas, commit y proyecciones de turno con permisos amplios. No se abrió un hilo ni se comprobó el servidor actual. |
| Antigravity · `Get-Command antigravity` | Sin coincidencia en PATH en esta sesión | Solo consta la referencia estática a Gemini. Instalación, versión, selección, permisos y ejecución desconocidos. |

**Criterio de lectura.** La ayuda indica qué se puede solicitar. Para confirmar una ejecución se necesita un resultado del cliente vinculado al intento con proveedor, ID efectivo y esfuerzo cuando esté disponible. Una recomendación `delegate`, un selector de agente o un hilo existente no acreditan un relevo. Si falta confirmación, conservar el dato como desconocido y no sustituir el modelo. Reanudar una sesión tampoco acredita continuidad de caché.

Las simulaciones en `tests/task-router.test.ts` y `tests/harness.test.ts` cubren decisiones locales, restricciones y guardas. No se consultaron cuentas, saldos, trazas ni catálogos remotos. En los cuatro clientes siguen sin comprobarse la disponibilidad efectiva por cuenta, delegación, cuota compartida, telemetría automática del proyecto y registro de hooks. La integración espera H-002 y revisión independiente. H-013 permanece pendiente.

## Medición real

### Codex GM01

H-010, 18-12-2026. Adaptador manual de solo lectura para los cuatro turnos completos de Codex Desktop de GM01 (CLI 0.179.0-alpha.5.1). Uso local desde la raíz con permiso específico para esos metadatos:

```powershell
bun .agents/codex-gm01.ts 01 <archivo-del-turno>
```

Sustituir el marcador por la ruta local entre comillas. Sin opción devuelve un resumen de validación en stdout. Con `--event` devuelve únicamente un evento de uso v2 por turno, validado por decode. El rol local y la categoría implementation proceden del diseño del ejercicio. No infiere aceptación, asistencia, coste o saldo. No hay importación, sondeo, hook ni escritura de registros. Conectar la salida a un colector requiere autorización aparte.

La investigación acotó la consulta de solo lectura del índice local al directorio exacto de cada participante y la ventana de GM01. Un único resultado por participante. El adaptador no consulta el índice. Comprueba el directorio real de sesiones, el resumen SHA-256 del nombre de archivo autorizado por participante, la raíz de trabajo, versión, proveedor, inicio y continuidad de ordinales. La lista limita el alcance, no autentica el contenido. Procesa el flujo JSONL por líneas, descarta mensajes y salidas por cabecera y cuenta llamadas sin interpretar sus argumentos. No exporta rutas, identificadores de sesión ni texto libre. Rechaza turnos múltiples, compactados, incompletos o con contadores discordantes.

| GM01 | Modelo / esfuerzo registrado | Peticiones | Entrada | Caché | Salida | Razonamiento incluido | Llamadas |
|---|---|---:|---:|---:|---:|---:|---:|
| P01 | gpt-6.2-sol / low | 22 | 957043 | 918343 | 4484 | 1055 | 21 |
| P02 | gpt-6.2-sol / medium | 17 | 897166 | 844994 | 7687 | 3311 | 16 |
| P03 | gpt-6.3-astra / low | 14 | 404982 | 383061 | 2462 | 36 | 13 |
| P04 | gpt-6.3-astra / medium | 16 | 603191 | 566825 | 3735 | 238 | 15 |

Los incrementos de usage sumaron exactamente turn_token_usage y total_token_usage en cada paso. Cero discrepancias con eval-01/telemetry.csv en los cuatro contadores de tokens, esfuerzo, llamadas externas, compactaciones (cero) e inicio y fin UTC. Las cantidades de peticiones proceden de los registros locales. Se contrastaron los modelos con las familias de las etiquetas del informe, sin equiparar etiquetas comerciales y esfuerzo. Según methodology.md, el intervalo observado difiere del tiempo declarado. P05 pertenece a T3/OpenCode. No se validaron otras versiones, sesiones generales, cuotas ni cambios de modelo.

**Total GM01 Codex · 69 peticiones y 65 llamadas** en cuatro turnos. Tras la revisión independiente se recalculó la suma de los registros locales (22 + 17 + 14 + 16). Cada resumen y su salida `--event` coincidieron. Los cuatro turnos se reconciliaron con las columnas disponibles de telemetry.csv. El número de peticiones se obtiene de los registros locales.

Se valida cada línea completa sin deserializar mensajes ni argumentos. Las claves de metadatos se decodifican antes de detectar duplicados, incluidos escapes Unicode. Se rechazan claves de más de 256 unidades UTF-16 en la representación JSON, incluidas las comillas. Cada marca UTC canónica con milisegundos debe caer dentro del intervalo cerrado de su participante. Inicio, cierre, modelo y esfuerzo deben coincidir con la referencia de GM01. El orden de claves no afecta al recuento. Se rechazan cierres truncados y discrepancias entre turn_context, peticiones y modelo directo de sesión si existe.

En v2, cuando se conocen ambos valores, reasoning no puede superar output y el proveedor debe corresponder al modelo según el catálogo actual. OpenAI corresponde a Codex y DeepSeek a OpenCode. Se conservan los desconocidos. El [dictamen independiente de H-010](harness-roadmap.md#h-010--telemetría-automática-de-peticiones) aprueba únicamente el adaptador manual de solo lectura para P01–P04. La recogida automática sigue desactivada y sin autorización.

### Compatibilidad de Codex en sesiones de proyecto

**Resultado del 18-12-2026 · compatibilidad parcial.** En una comprobación puntual autorizada de solo lectura se eligieron cinco sesiones recientes del directorio exacto de Guitar Master, excluido el chat activo. Todas declararon CLI 0.179.0-alpha.5.1. Tres tenían varios turnos completos. Solo se conservaron resultados agregados. El alcance del dictamen GM01 permanece limitado a P01–P04.

| Comprobación | Resultado |
|---|---|
| Cobertura | 15 turnos completos. 14 con 33 registros de petición, 33 confirmaciones y 19 llamadas externas. Un turno sin peticiones observables queda sin medición. |
| Reconciliación | En los 14 medibles la suma de `usage` coincidió con `turn_token_usage` y el acumulado de hilo con el contador de sesión. Se compararon entrada, caché, salida y razonamiento por separado. |
| Arrastre entre turnos | En 10 de 14 el acumulado final del hilo difería del turno. En 8 se observó el saldo anterior y la diferencia coincidió con el turno. En 2 faltaba un saldo inicial distinto de cero. En los otros 4 el acumulado coincidía directamente. |
| Validación v2 en memoria | 9 turnos (28 peticiones) conservaron identidad y métricas. Repetir esos eventos no alteró los totales. Cinco turnos (5 peticiones) tenían identificadores de modelo fuera del catálogo. El control con modelo nulo aisló el motivo del rechazo. No se asignó ningún alias. |
| Criterio conservador para una prueba comparativa | 7 turnos (26 peticiones) superaron tanto la validación v2 como la comprobación del acumulado sin depender de un saldo previo desconocido. Los otros dos de los nueve no permiten esa segunda comprobación. |

**Método.** Se utilizó en memoria la lectura selectiva de campos del formato observado, con contadores de hilo adicionales. Se delimitaron los turnos por inicio y fin, se contrastaron directorio, identificador de turno, orden, tiempos, modelo y correspondencia entre peticiones y confirmaciones. Para ensayar `decode` y `report` se usaron claves, categoría y rol de prueba. No se importaron eventos ni se escribieron trazas. Los tests sintéticos comprueban equivalencia entre turnos y peticiones disjuntos, repetición, identidad desconocida y métricas ausentes.

**Límites.** Es una comprobación de coherencia interna de una versión. No mide ahorro, cuota, corrección técnica, aceptación, intervención ni calidad relativa. No valida otras versiones, compactaciones o proveedores. Para GM02, usar sesiones nuevas con modelo y esfuerzo confirmados, una tarea por sesión y un observador idéntico en ambas condiciones. Sumar solo incrementos disjuntos y contrastar el acumulado con una base conocida. Si faltan datos o la identidad no es representable, marcar el par para revisión y conservar la razón de exclusión. No sustituir el identificador ni registrar ceros. Otra lectura de sesiones, una importación o la automatización requieren autorización propia.

### Eventos v2 de H-010 y H-011

H-011 · Para peticiones y turnos, `attempts` cuenta identificadores distintos. `failedAttempts` cuenta una vez cada intento con algún `passed: false`, aunque otra petición indique éxito o no tenga resultado. Si algún intento carece por completo de resultado, el total de fallos es desconocido. Con un único agregado de tarea ambos recuentos son desconocidos. Un reintento usa otro identificador. El veredicto de tarea se registra por separado.

H-008 · Si la fuente confirma el orden, añadir a cada evento de uso `previous` con el identificador opaco del evento anterior de la misma tarea. En `--events`, continuity compara modelo y proveedor efectivos de cada par. Una referencia ausente o ambigua, una autorreferencia o una identidad incompleta producen unknown. Sin previous no se infiere secuencia. `prefixStable` (booleano) y `rebuildBytes` (bytes medidos de reconstrucción) son opcionales. Nunca deducirlos de la caché. No se modifica el selector.

Desde la raíz, enviar exclusivamente metadatos JSONL autorizados por entrada estándar a `bun run harness:usage --import`. Un único escritor por checkout. Validación del lote antes de anexar a `.telemetry.local` ignorado. Sin lectura automática de sesiones ni credenciales. Ejemplo sintético de dos líneas para una copia de prueba:

```jsonl
{"version":2,"task":"demo","host":"codex","event":"r1","kind":"usage","attempt":"a1","unit":"request","category":"implementation","role":"local","input":100,"cached":null,"output":20,"passed":true}
{"version":2,"task":"demo","host":"manual","event":"v1","kind":"outcome","accepted":true,"technical":true,"compliant":true,"assisted":false,"verificationAttempts":1,"durationMs":5000}
```

`bun run harness:usage --events demo` consulta una clave opaca. Sin clave devuelve todas las tareas. Usar IDs aleatorios sin secretos para tarea, evento e intento, almacenados con SHA-256. Repetir un evento idéntico de la misma tarea y host no incrementa totales. Se rechazan conflictos, campos ajenos, dos veredictos y mezcla de unidades. Enviar solo incrementos disjuntos por petición o turno, o un único total de tarea. No sumar acumulados. Mantener identificadores de intento estables y únicos por tarea.

Las métricas opcionales ausentes producen null, incluido el neto cuando falta caché. Solo declarar model del catálogo, provider, effort, risk, reasoning, calls, toolBytes, repeatedReads y compactions cuando estén confirmados. El razonamiento se informa aparte sin sumarlo a output. Los consumos de parent forman parte del total. Solo accepted explícito cuenta como aceptación. Sin atribución de cuota. El formato manual siguiente sigue separado y no se suma a v2.

`bun run harness:usage` muestra el tamaño de salida y la duración de la última verificación, además de consumo registrado. Los bytes son mediciones de salida de comandos. No se convierten en tokens ni en dinero.

Cuando haya datos reales, registrar cada intento con `bun run harness:usage modelo categoría pass|fail entrada caché salida clave rol [USD]`. Usar un identificador opaco por tarea, jamás un secreto. Entrada incluye caché. El rol parent corresponde a coordinación, local a ejecución directa, worker a delegación y review a revisión. Sólo pass de parent o local cuenta como aceptación, una vez por clave. Sumar todos los intentos y revisiones. La clave se guarda como hash en .usage.local. El formato anterior de seis campos conserva totales pero deja sin determinar las métricas agrupadas. Sin coste observado por intento, USD por tarea queda en null. Sin telemetría no rellenar.

Para comparar modelos usa la misma revisión y contexto en tareas independientes con criterios idénticos. Prueba helpers de teoría, fixtures, componente Svelte, styleguide, layout, proyección, reloj, extracción AUG, regresión y revisión de permisos. Descarta resultados que violen permisos. Puntúa funcionalidad 35%, arquitectura 20%, primer intento 15%, regresiones 10%, tokens 10%, tiempo 5% e informe 5%. Calcula coste por tarea aceptada sumando padre, reintentos y revisión con las tarifas de cada proveedor. Revisa las preferencias con 30–50 tareas comparables. No confundas tokens de un archivo con consumo facturado.

## Contrato de ejecución por intento

El paso 26 define [tipos y evaluación en memoria](../.agents/execution.ts) para H-007 y H-011. No autoriza ejecución, selección, integración de hooks ni importación de datos. No cambia el significado histórico de acceptedTasks. Los tipos se aplican a datos internos ya validados. No son un lector de JSON externo.

- El responsable del encargo fija ExecutionRequest antes del intento. Usa claves opacas de tarea e intento, revisión base inmutable, anfitrión, proveedor, modelo y esfuerzo concretos y necesidad de shell. El intento es único dentro de la tarea. Un reintento requiere otra clave.
- El futuro adaptador aporta ExecutionEvidence con la misma referencia y la identidad efectiva confirmada por el anfitrión. Nunca copiar como observada la identidad solicitada. Indicar por separado disponibilidad del proveedor y del shell, cierre del turno y éxito de las operaciones requeridas. Una salida cero del lanzador no acredita esas operaciones. Usar null si falta evidencia.
- El evaluador externo suministra OutcomeEvidence para esa entrega. Comprueba presencia y alcance de entregables, pruebas frescas sobre la entrega final, cumplimiento de permisos y revisiones obligatorias, aceptación y ayuda recibida. Si cambia la entrega, invalidar la evaluación. No incluir contenido, rutas privadas o credenciales.
- assessAttempt devuelve failed ante referencias inválidas, sustitución o requisito incumplido. Sin fallos conocidos, la incertidumbre produce unknown. Conserva ambas listas de motivos. Solo una entrega completa puede ser assisted o independent según la intervención. Solo se omite la comprobación del shell si se declaró innecesario antes del intento.

El estado independent se refiere a la autonomía de la ejecución. No acredita por sí mismo una revisión independiente ni permite despachar otra tarea. La vinculación del intento verificado al resultado final sigue pendiente. Casos sintéticos en [tests/execution.test.ts](../tests/execution.test.ts).

## Calidad declarada por tarea

En el paso 27 el informe v2 mantiene acceptedTasks como recuento histórico de aceptación. Cada tarea deduplicada aporta exactamente una categoría quality. Los cuatro contadores son disjuntos y su suma coincide con el número de tareas. No sumar acceptedTasks a esos contadores.

- failedQualityTasks (failed) si accepted, technical o compliant es falso, incluso si faltan otros datos.
- unknownQualityTasks (unknown) si no hay fallo conocido y falta algún indicador, incluida la asistencia o el resultado final.
- assistedQualifiedTasks (assisted) si los tres requisitos son verdaderos y hubo asistencia.
- unassistedQualifiedTasks (unassisted) si los tres son verdaderos y la asistencia es explícitamente falsa.

Son declaraciones finales de tarea. No prueban identidad, entrega o ejecución de un intento concreto. No inferir autonomía de datos antiguos ni activar selección automática con estas cifras.

## Regresiones Python de GM02

La suite Bun incluye [el puente de pruebas](../tests/gm02-python.test.ts) para descubrir las pruebas unittest en benchmarks/gm02 con Python 3.10+ y sin escribir bytecode. La verificación falla si falta el intérprete, la suite de entrega o una prueba falla o se omite. Los cambios .py solicitan verificación completa en Stop y conservan la prioridad de build cuando corresponde. No se ejecuta el ensayo de instalación ni se lanzan sesiones.

## Identidad y política

El paso 29 separa los datos de identidad de las preferencias. El [catálogo](../.agents/catalog.ts) conserva las siete claves, sus identificadores exactos y las cuatro categorías históricas. Mantener estables las claves y sus significados. Para retirar una preferencia, modificar las cadenas de [política](../.agents/policy.ts) y preservar la identidad necesaria para leer eventos anteriores. Un cambio de identificador requiere una clave distinta y pruebas de compatibilidad.

La política define el orden y valida las preferencias. El router conserva la selección, las cuotas y su interfaz anterior mediante reexportaciones. El doctor consulta catálogo y política directamente. Los dos formatos de medición validan identidades y categorías sin cargar el router ni la política. La admisión de un modelo en el catálogo no prueba que el anfitrión pueda ejecutarlo. La suspensión sigue vigente.

La [prueba de aislamiento](../tests/catalog.test.ts) ejecuta los dos formatos sobre ejemplos sintéticos en un directorio temporal sin política ni router. No se migran registros ni se modifica el esquema v2.

## Simulación de esfuerzo Astra

El paso 30 añade [simulateRecommendation](../.agents/recommendation.ts) para escenarios internos tipados. Solo se usa en [pruebas sintéticas](../tests/recommendation.test.ts). No lee cuentas, preferencias ni diarios. No llama al selector, envía trabajo ni modifica las políticas existentes. Toda salida lleva dispatch=false.

| Escenario | Esfuerzo mínimo propuesto |
| --- | --- |
| Mecánica, implementación o trabajo visual acotado | Light (low) |
| Trabajo no acotado o arquitectura | Medium (medium) |
| Riesgo crítico o revisión final | High (high) |

Por defecto se propone la identidad exacta de Astra 6.3. Los mínimos son hipótesis de diseño sin validación de coste. Se conserva un pin viable o la identidad local cuando se exige ejecución local. Los conflictos bloquean la propuesta. No se propone una alternativa automática. La continuidad compara identidad y esfuerzo, sin inferir caché ni independencia del revisor.

El escenario debe suministrar una única opción por modelo con autorización de política, disponibilidad y cuota confirmadas y esfuerzos admitidos. La ausencia de esos datos bloquea la propuesta. El contador de fallos corresponde al mismo problema y debe conservarse al cambiar de modelo. Dos fallos detienen la simulación. Los problemas de infraestructura no son intentos de corrección de código.

La arquitectura, el riesgo crítico y la revisión final señalan necesidad de revisión independiente. Una revisión final exclusivamente local queda bloqueada. La independencia efectiva, los permisos, la aprobación humana y la identidad de ejecución siguen pendientes de evidencia externa. H-002 y H-003 permanecen abiertos.

## Portabilidad del harness

Paso 31.3, 19 de diciembre. Bun conserva la ejecución predeterminada de los scripts y las pruebas. Node 24.11.0 puede ejecutar directamente estos puntos de entrada TypeScript con Bun 1.4.5 instalado para las puertas de proyecto.

- `node .agents/state.ts` valida documentación sin publicar recibos.
- `node .agents/context.ts harness H-009` conserva el presupuesto UTF-8, las continuaciones y los códigos de salida.
- `node .agents/verify.ts` o `bun run verify:node` ejecuta los mismos comandos Bun que `bun run verify`. Admite --confirm y --build. En Windows busca bun.exe en PATH o junto al lanzador npm en node_modules/bun/bin. No se ejecuta un archivo cmd desde otro shell.
- `bun tests/runtime-parity.ts` compara ambos lanzadores en un repositorio temporal. Requiere Node con ejecución TypeScript e import.meta.main. La huella incluye el runtime del lanzador y la versión de Bun. Cambiar de lanzador exige una ejecución nueva.

En una copia aislada con MXC y perfil :workspace, Node pudo validar el estado y recuperar contexto. La comprobación estática pasó, pero la suite Bun completa falló y el recibo quedó vacío. El ensayo anterior detectó EPERM al importar módulos de .agents desde Bun. No se omiten pruebas ni se relajan permisos. Mantener GM02 suspendido. No se ha migrado el router, la telemetría ni los hooks.

**Paso 31.4 · Evaluación de la suite dividida.** En una copia temporal de `7042be8` con dependencias del lockfile instaladas sin red ni scripts, MXC mantuvo el perfil `:workspace`. Los 43 archivos se repartieron sin solapamiento.

- Bun 1.4.5 ejecutó los 36 archivos de aplicación sin cambios. Pasaron 304 pruebas con 45 732 llamadas a `expect`.
- Node 24.11.0 ejecutó en serie los siete archivos de harness (catalog, codex-gm01, execution, gm02-python, harness, recommendation y task-router). Pasaron 58 pruebas sin omisiones. Una segunda ejecución con salida TAP coincidió con la referencia Bun original fuera de MXC en los 58 nombres y las 468 llamadas a `expect`.

Solo en la copia se adaptaron las importaciones TypeScript, el directorio del módulo, stdin, la búsqueda de Python y los subprocesos del harness. Un adaptador temporal tradujo las aserciones a `node:assert/strict` y las pruebas a `node:test`. Los conteos no demuestran que los comparadores rechacen los mismos casos inválidos. El ensayo tampoco valida la puerta completa ni genera un recibo de proyecto.

La división es viable como prototipo. Antes de integrarla, probar los comparadores con casos negativos, comprobar que cada archivo se ejecute exactamente una vez y verificar que un fallo en cualquiera de los dos grupos invalide el recibo. Bun sigue siendo la referencia. GM02 y el enrutamiento siguen suspendidos.

**Paso 31.5 · Controles del prototipo.** Sobre copias temporales de `62647e1`, Bun 1.4.5 y Node 24.11.0 coincidieron en 35 de 38 controles iniciales. Para los datos ensayados, el adaptador temporal pasó a exigir igual longitud de arrays en `toMatchObject`, rechazar cadenas en comparaciones numéricas y omitir propiedades con valor `undefined` en objetos simples al aplicar `toEqual`. Coincidieron los 38 resultados tras el ajuste. Esto no prueba equivalencia general.

- Con MXC y perfil `:workspace`, cada uno de los 43 archivos se cargó una vez. La referencia Bun y la ejecución dividida (304 + 58) coincidieron por archivo, título y multiplicidad. Los 357 títulos distintos corresponden a 362 casos. Se registraron por separado los tres valores de cuenta previa y los cuatro de unidad de tempo de `playback-clock.test.ts`, una vez cada uno en ambas ejecuciones.
- Una copia de la puerta conservó la lógica de recibos y sustituyó la lista de comandos por los dos grupos de pruebas. Una ejecución correcta generó un recibo reutilizable en modo `confirm`. Partiendo en cada ensayo de un recibo válido, provocar un error de carga en el primer archivo de cada grupo por separado produjo salida 1 y recibo de cero bytes en ambos casos.
- La simulación no incluyó la comprobación estática dentro de la puerta dividida. El adaptador y la instrumentación fueron temporales. Antes de cambiar el valor predeterminado, implementar una opción reproducible que incluya la comprobación estática, identifique ambos runtimes y el modo en la huella y rechace archivos sin asignar o repetidos. Se mantienen Bun, la suspensión de GM02 y la del enrutamiento.

**Paso 31.6 · Verificación dividida opcional.** Ejecutar `node .agents/verify.ts --split` o `bun run verify:split`. Admite `--confirm` y `--build`. La puerta ejecuta primero `bun run check`, después las pruebas de aplicación con Bun y las del harness en serie con Node. El build solicitado se ejecuta al final. El modo predeterminado y Stop conservan Bun. La nueva regresión de integración requiere Node en PATH también al ejecutar la suite de referencia. Versiones ensayadas: Node 24.11.0 y Bun 1.4.5.

- Para cada archivo de prueba visible en Git, incluidos los nuevos no ignorados, usar una sola importación de registro al inicio de línea. La aplicación importa de `bun:test` y el harness de `./harness-runtime.ts`. La asignación comprueba nombres convencionales test/spec de JS y TS y rechaza ambigüedades, archivos sin grupo y grupos vacíos. El adaptador cubre los comparadores actuales del harness. Al ampliarlo, contrastar casos positivos y negativos con Bun.
- El mismo archivo de recibo distingue el modo dividido por su huella, que incluye ejecutables y versiones de Node y Bun. Cambiar de modo obliga a verificar de nuevo. Las regresiones comprueban la reutilización, el cambio de modo y la invalidación por fallo en cualquiera de los grupos.
- En una copia aislada bajo MXC con perfil `:workspace` pasaron la comprobación estática, 304 pruebas de aplicación y 60 del harness, incluidas dos regresiones nuevas. La confirmación reutilizó el recibo. GM02 y el enrutamiento permanecen suspendidos.

**Paso 31.7 · Simulación local de GM02.** Ejecutar `python -B benchmarks/gm02/gm02.py dry-run` en una copia preparada con las dependencias instaladas. Usa la raíz del propio script. Solicita una verificación dividida fresca, comprueba los tres resultados y exige que `--confirm` reutilice el recibo. Puede escribir el recibo y el diagnóstico local. No inicia sesiones, lee telemetría ni califica entregas.

En una copia temporal de la rama bajo MXC con perfil `:workspace`, la simulación devolvió 0 y confirmó el recibo. Al añadir un archivo de prueba sin grupo en esa copia, devolvió 2 y el recibo quedó vacío. El ensayo solo valida la versión actual del harness. Las bases congeladas, el plan y el evaluador histórico conservan sus contratos. GM02 y el enrutamiento siguen suspendidos.

**Paso 31.8 · Compatibilidad de las bases GM02.** Para medir con la puerta dividida se requiere otra pareja de revisiones y un protocolo separado. Las revisiones históricas siguen siendo la referencia para reproducir su propio protocolo.

| Evidencia | A · 8a8ed66 | B · 843e98b | Rama · 733368e |
| --- | --- | --- | --- |
| Archivos de prueba antes de entregas | 38 | 39 | 43 |
| Archivos seleccionados por el filtro histórico de grade.py | 37 | 37 | 41 |
| Puerta dividida | Ausente | Ausente | Disponible |
| Ejercicio inicial tick.ts | Idéntico a B | Idéntico a A | Ausente |

Las tres revisiones comparten el mismo objeto Git de bun.lock. Los 37 archivos comunes coinciden byte a byte entre A y B. Uno de ellos, `tests/task-router.test.ts`, importa módulos de .agents. El evaluador histórico lo ejecuta con Bun dentro del grupo común antes de la verificación final. Cambiar solo el último comando dejaría ese riesgo de acceso bajo MXC.

En extracciones temporales de .agents, package.json y tests de cada base, con MXC y perfil `:workspace`, `node .agents/verify.ts --split` devolvió 1 sin recibo en ambos casos. Node no resolvió la importación `./state` sin extensión (ERR_MODULE_NOT_FOUND). La prueba comprobó el arranque, sin instalar dependencias ni ejecutar las suites históricas. Ambos verificadores usan Bun.version, carecen de modo dividido y ejecutan las pruebas con Bun. El encargo congelado exige `bun run verify` y check-pair e inspect fijan las revisiones exactas.

Para una nueva comparación, partir de A y B y aplicar a ambas solo la misma adaptación de ejecución, preservando las diferencias funcionales del harness que se pretende medir. Sustituir ambos verificadores por el actual borraría parte de esa diferencia. Revisar el diff entre los brazos, fijar los archivos comunes por nombre y contenido y repartirlos por runtime sin omitir el router. Versionar por separado las revisiones, el encargo, el evaluador y las versiones de herramientas. Exigir simulaciones locales satisfactorias en ambos brazos antes de considerar sesiones. No combinar resultados con la ronda histórica.
