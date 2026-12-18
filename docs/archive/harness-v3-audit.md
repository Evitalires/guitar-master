# Auditoría del harness y propuesta de Routing V2 · 18-12-2026

**Decisión solicitada al responsable del proyecto** — Revisar el [registro H-001–H-016](../harness-roadmap.md) y autorizar por separado el primer incremento H-014 con H-015. Recomiendo Astra Light para exponer la validación existente como comprobación previa de solo lectura y probar sus límites. Es un cambio pequeño si no se altera el contrato. Reservar el diseño de recibos y resultados para Astra Medium. Ninguna migración, revisión independiente ni activación se realizó en esta auditoría.

## Qué cambia respecto al borrador

1. Mantener el control manual. El [mandato vigente](../../AGENTS.md) suspende también las instrucciones de despacho en [model-routing](../model-routing.md). El informe de evaluación favorece Medium para trabajo comparable de varios archivos y Light para correcciones pequeñas verificables. Extender Light al 65 % o a todo SVG excede la evidencia.
2. Adelantar diagnóstico, cierre e inventario de hosts. Esperar a V3.3 dejaría las comparaciones expuestas a permisos desiguales y al fallo del doctor. H-015 acompaña cada cambio. H-008 requiere separar medición de continuidad y decisión de cambio.
3. Separar la prueba del harness de la política y del catálogo. GM01 no compara generaciones ni acredita ahorro de suscripción. GLM, Terra y Luna no aportan un control necesario para medir el mismo modelo. Mantener su evaluación pendiente.
4. Conservar el control de cinco fechas. Falló la entrega P03 y funcionó el detector. Un comprobador de estructura puede exigir campos, pero necesita evidencia del incidente para saber cuándo falta una lección.

## Evidencia y línea base H-001

Base local `d543554809c68fe08baa14b19dc908e8907716e4`. El histórico confirma [P0–P2](progress-history.md), con diagnóstico, selección, medición y reducción de salida de 17 531 a 246 bytes. En Git, `385680b` ya contiene los servicios. Hasta `39e3998` cambian en .agents solo context.ts y hooks.json. `d543554` suspende el router. No constan dos versiones publicadas V1/V2 con fronteras verificables. «V2» aquí designa la base instalada. GM-Bench-01-v1 identifica el protocolo. La preparación `7d2cecd` añade el ejercicio y modifica progreso, sin diferencias en .agents ni AGENTS.md.

Antes de editar, Bun 1.4.5 en Windows, `bun run verify` con acceso autorizado a .agents pasó check (177 archivos, cero errores y avisos) y 320 pruebas en 38 archivos, 45 834 aserciones. Recibo local de 8 291 ms y 31 104 bytes resumidos a 212. El acceso inicial de Bun a .agents dio EPERM en el sandbox. El diagnóstico separado `bun run harness:doctor` falló en doctor.ts:79 con `Pre-hook configuration mismatch` antes de su simulación. La suite sí ejecutó simulaciones. No se invocó la CLI de selección ni se aplicó su skill.

| Servicio comprobado en .agents | Cobertura actual | Límite y acción |
|---|---|---|
| router.ts, preferences, select, cooldowns | tests/task-router.test.ts cubre pines, listas PowerShell (L-036), riesgo, ciclos, exclusión, vencimiento y escrituras desordenadas | El padre declara tarea, catálogo y fallos. Dos fallos declarados paran la selección. No hay contador duradero por defecto ni confirmación de ejecución, aprobación o saldo compartido. |
| context.ts, sections | tests/harness.test.ts aísla ADR, lección, UI multilínea, índice y H-001 | Búsqueda de ID en encabezado con includes, posible prefijo parcial. Sin presupuesto combinado ni paginación. |
| usage.ts, attempt y summary | Pruebas de agrupación, coordinación e intentos fallidos. Aceptación única por clave de parent/local. Formato antiguo sin grupo. | Entrada manual por categoría y clave de catálogo, caché numérica obligatoria. No equivale a un veredicto técnico ni registra cada petición. |
| state.ts, validateState y validateLinks | verify valida antes y después. current no vacío hasta 1 400 unidades de cadena, progreso de 1 a 5 fechas, rutas locales existentes dentro de raíz | No valida anclas, 3–5 puntos, cifras, intervención ni lección condicional. Probar enlaces rotos, desbordes y cambios de estado en copias. |
| verify.ts, fingerprint, reusable y stopPlan | Pruebas de hash distinto, caducidad, futuro, JSON dañado, cobertura build y exclusiones. Git incluye rastreados y nuevos no ignorados más versión Bun. Huella repetida al terminar. | current y progress se revalidan aparte. Stop documental solo valida estado. Stop/--confirm aceptan éxito compatible de menos de 300 s. Mantener cierre fresco y exigirlo ante cambios externos de entorno o dependencias. Probar mutación durante ejecución y recibo invalidado tras fallo. |
| hooks.json, guard.ts y doctor.ts | Simulación de lectura y escrituras protegidas, parches y comandos reconocidos. Doctor revisa skills, enlaces seleccionados, cadenas y recibo sintético. | Tres comandos absolutos frente a pre relativo esperado. Post avisa de hex tras guardar y no cubre todos los métodos. Las expresiones de shell no son una frontera de seguridad. Sin prueba de registro real, alcance integral ni aprobación humana. |

La suite contiene 3 casos en harness.test.ts y 13 en task-router.test.ts, incluidos uso y verificación. No sustituye el control humano de alcance, calidad arquitectónica, aprobación visual y criterios de producto. Conservar las tres responsabilidades actuales. El proyecto fija reglas y contratos, Bun valida y recomienda, el cliente controla permisos, ejecución, catálogo y señales. No replicar el sandbox, el historial de sesión, la facturación o el despachador del cliente. Validar alcance por diferencia Git contra la base autorizada, pruebas exigidas por tarea y evidencia humana separada. Nunca deducir permiso de una prueba verde.

## H-016 · GM-Bench-01

Fuente privada de solo lectura, directorio GM-Bench-01/results/eval-01. Cruce de final-report.md, scores.csv, telemetry.csv, architecture-review.md, routing-recommendations.md, methodology.md, performance.csv y audit.txt. El acta confirma siete HEAD originales intactos y digest congelado. Sin acceso a pruebas privadas. Segundos de registro e intervalo UTC en columnas separadas. Neto = entrada menos caché. Razonamiento ya incluido en salida para Codex.

| ID y configuración | /100 | Registro s | UTC s | Entrada | Caché | Neto | % caché | Salida / razonamiento | Llamadas |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| P01 Sol Light |99|123|129.419|957043|918343|38700|95.96|4484 / 1055|21|
| P02 Sol Medium |100|196|201.918|897166|844994|52172|94.18|7687 / 3311|16|
| P03 Astra Light |99|87|92.893|404982|383061|21921|94.59|2462 / 36|13|
| P04 Astra Medium |100|124|130.732|603191|566825|36366|93.97|3735 / 238|15|
| P05 DeepSeek V4.1 Flash 1214 |98|≈240|270.405|1493355|1401216|92139|93.83|19028 / 11386|45|

Todos superaron 6/6 casos públicos, 8/8 privados, 26/26 B2, regresión, análisis estático y evaluación visual. Los cinco obtuvieron 5/5 en rendimiento. La mediana de render de P04 pasó de 52,94 a 68,19 ms en la repetición. No usar esa variación para ordenar agentes por velocidad. P03 falló el wrapper por seis fechas. P01 omitió la lección requerida. P05 duplicó traducción y generó marcado sin uso, omitió resultados y estado visual en progreso y fue el único que añadió regresiones.

Una tarea y un intento por configuración. Durante la ejecución P01–04 tuvieron 304 pruebas correctas y dos errores de importación, restricciones de wrapper y staging e intervención del operador para commit. La evaluación posterior usó copias LF homogéneas. P05 tuvo permisos más amplios, commit autónomo y contabilidad distinta. No extrapolar a revisión, mantenimiento, CSS, arquitectura crítica o audio.

Los 2/4/2/4 puntos porcentuales propuestos para P01–04 son observaciones preliminares del solicitante. Ambos campos de cuota de cinco horas están vacíos. El método sitúa la primera lectura después de la primera salida y la última antes del fin, sin excluir uso concurrente. No hay delta atribuible ni pool comparable para P05. Medir límites reales de inicio y fin, identidad de recurso, precisión, reinicios y actividad concurrente. Invalidar la atribución si falta alguno. No convertir tokens ni precios API en ahorro de suscripción.

## Contexto H-008 y H-009

Tamaños iniciales en bytes del checkout, sin estimar tokens. AGENTS.md 3 236, permissions 2 796 antes de operaciones sensibles, verify-and-close 1 747 y test 3 572 al cierre. Suman 11 351 en una tarea como esta, distribuidos por etapa. current añade 1 154 y progress completo 7 590. Las cuatro skills del proyecto suman 7 215 bytes en disco. El catálogo de descubrimiento del cliente y el cuerpo de cada skill son costes distintos. No consta que cargue todos los cuerpos.

- Gobierno y recuperación. El mandato ya viene en la conversación y aquí se cotejó con el archivo por solicitud expresa. Conservar un prefijo estable, consultar índices y agrupar referencias únicas por ID con presupuesto conjunto. Si no caben, devolver IDs pendientes y continuación, exigir completar lecturas obligatorias. Evitar repetir en cada skill el cierre común.
- Cliente y herramientas. Instrucciones globales, definiciones, historial reenviado, razonamiento y respuestas no están desglosados por origen en GM01. Los contadores agregados no prueban relecturas. Codex registró cero compactaciones en esas cuatro sesiones, P05 sin dato. No se midió un cambio de modelo ni su coste.
- Salidas y coordinación. Conservar resúmenes, log local detallado de fallo y recibo. Consultar solo el fragmento fallido, consolidar búsquedas y evitar auditorías duplicadas. Medir bytes por herramienta, ID repetido con misma huella, crecimiento por turno y coste de reconstrucción solo si hay eventos. Un acierto de caché no acredita necesidad. No reducir gobierno ni suprimir el cierre fresco.

## Anfitriones y señales H-007, H-010–013

Inventario local y observaciones históricas, sin sondeo de cuentas. El catálogo estático contiene gpt-6.3-astra, gpt-6.2-astra, gpt-6.2-sol, gpt-6.1-sol y gpt-6-luna para Codex, opencode/deepseek-v4.1-flash-free y gemini-4-hydrogen para Antigravity. Ausentes GLM y Terra. La lista instalada y los esfuerzos seleccionables siguen por confirmar. El informe de tarea identifica Astra Medium manualmente, sin confirmación independiente del ID efectivo. No inferir soporte a partir de un alias.

| Entorno | Ejecución y permisos observados | Señales y límites |
|---|---|---|
| Codex | P01–04 manuales en Desktop restringido. Aquí Git y Bun requirieron acceso adicional, verify funcionó. No se probó cambio ni delegación. | Totales posteriores de sesión y eventos en GM01. No se acreditó API automática del proyecto, continuidad entre modelos, cuota compartida ni hooks activos. |
| OpenCode | El histórico registra rechazo por límite gratuito. P05 ejecutó DeepSeek mediante T3. Sin ensayo independiente de OpenCode actual. | No atribuir al proveedor por separado los permisos, eventos, hooks, pruebas o selección del cliente. |
| T3 Code | P05, escritura más amplia, pruebas y commit. El histórico registra lectura GPT y relevo a Luna solo propuesto. | Proyecciones de turno y herramientas en GM01. Sin prueba de delegación actual, continuidad, hooks, saldo o compactaciones. |
| Antigravity | Solo referencia de catálogo y pruebas simuladas de Gemini. Exclusión histórica local. | Sin ejecución, selección, permisos, verificación, telemetría, cuota ni hooks demostrados en esta auditoría. |

H-007 debe registrar por versión y checkout qué se declara, qué se simuló y qué se observó. Probar lectura permitida, denegación sobre sustituto protegido en fixture desechable, aprobación y Stop con registro del host, nunca escribiendo el archivo bloqueado del proyecto. Si no hay señal, conservar estado desconocido y control manual. Ningún adaptador especulativo.

**Contrato mínimo propuesto** para H-010/011. Usar el registro local ignorado, versión y origen, clave opaca con hash, intento, rol, unidad petición/turno/tarea e ID de evento para deduplicar. Compatibilidad de lectura antigua. Importar una vez al cierre solo metadatos autorizados, sin copiar conversaciones, argumentos, credenciales o trazas ni reinyectar registros. No sumar turnos acumulados con sus peticiones. Sin fuente fiable mantener captura manual y campos desconocidos en null.

| Grupo | Procedencia admisible y prueba |
|---|---|
| Modelo exacto, esfuerzo, proveedor, host y versión | Separar solicitud, etiqueta y ejecución confirmada. GM01 registró low para P01/P03 y medium para P02/P04. Thinking de P05 desconocido. |
| Categoría, riesgo, veredicto y ayuda | Declaración inicial, evidencia de pruebas y decisión del responsable por separado. Registrar cumplimiento, intervención humana y tiempo, fallos por causa y aceptación final una vez. |
| Entrada, caché, salida y razonamiento | Contadores del cliente si tienen unidad compatible. Neto solo con ambos operandos y caché entre cero y entrada. Distinguir desconocido, cero y estimación. |
| Herramientas, repeticiones, bytes y compactaciones | Solo con eventos definidos. Codex contó llamadas externas incluidas esperas, T3 elementos nativos. No mezclar. En el repo solo constan bytes y ms de la última verificación exitosa, sin historial completo de intentos. |
| Tiempo y cuota | Reloj común de inicio a cierre e intervención aparte. Conservar por separado tiempo declarado e intervalo. Cuota solo con límites atribuibles. Sin lectura, abstenerse de ordenar por saldo. |

## Política propuesta, sin efecto operativo

Aplicar primero la suspensión, alcance y permisos. Conservar elección explícita de modelo, esfuerzo y proveedor. Si un pin no es viable, bloquear y explicar. Comprobar disponibilidad y exclusiones, cuota confirmada, riesgo y continuidad antes de recomendar. Mantener ejecución local cuando sea adecuada. El anfitrión confirma el envío y el esfuerzo real. Nunca cambiar en silencio. Un perfil premium, híbrido o gratuito restringe recursos elegibles y se cruza con economy, balanced o quality. Sin intersección, detener. No usar «gratis» como garantía.

- GPT-6.3 Astra Light para cambios locales acotados con pruebas y preflight. Astra Medium para contratos, sincronización, grabado complejo, ciclo de vida, routing y arquitectura del harness. Astra High excepcional para incertidumbre crítica, defectos sustantivos persistentes o evaluación final.
- GPT-6.2 Sol Instant para conversación, planes y prompts sin asumir reglas de consumo agentivo. Sol Light como alternativa acotada justificada. Sol Medium para implementación compleja alternativa o piloto de revisión independiente, nunca autorrevisión. Medir hallazgos y falsos positivos con defectos sembrados y arbitraje humano.
- DeepSeek V4.1 Flash como auxiliar opcional de regresiones, casos límite y experimentos si se igualan permisos y pruebas. Reparto exploratorio de implementación 65/25/5/5 para Astra Light/Medium y Sol Light/Medium. No programar porcentajes ni perseguirlos contra el riesgo.
- Corregir fallos mecánicos localmente. Aislar permisos, cuota o entorno sin atribuirlos a razonamiento ni gastar una corrección de código por indisponibilidad. Ante un defecto sustantivo revisar evidencia y supuesto. Dos fallos del mismo problema obligan a parar, registrar bloqueo y lección aplicable, incluso si cambia el agente. Un modelo superior no reinicia el contador.
- H-006 conserva una hora por hilo sin reset confirmado y reset explícito global por modelo. Añadir grupos de recurso solo con evidencia de pool, ventana y proveedor. Probar hilos concurrentes, vencimiento, eventos tardíos y recuperación sin bucle. No compartir por similitud de nombres.

## Secuencia, aceptación y reversión

Cada fila requiere autorización humana previa y mantiene los requisitos del registro. Entregar cambios independientes en candidato aislado, añadir H-015 con caso positivo y borde, ejecutar siempre `bun run verify` fresco tras la última edición y añadir `--build` cuando corresponda. H = `bun test tests/harness.test.ts`, R = `bun test tests/task-router.test.ts`, D = `bun run harness:doctor`. Los comandos del selector del registro quedan pendientes de autorización expresa. E indica revisión estándar con pruebas objetivas, A revisión arquitectónica independiente de solo lectura (Sol Medium propuesto o responsable independiente), P añade privacidad. Ninguna revisión se presume realizada. Para riesgo alto exigir independencia aunque se amplíe una fila E.

| Etapa e incremento | Requiere | Modelo y revisión | Entrega comprobable y prueba adicional | Reversión específica |
|---|---|---|---|---|
| 3.0 H-001 base y H-016 protocolo | Ninguna | Astra Medium, E y A para protocolo | Contrastar esta base, congelar condiciones y aprobar pares, H y R | Retirar propuesta y mantener referencia Git |
| 3.1 H-014 preflight + H-015 | Base | Astra Light, E | Invocar validateState antes de cierre sin escribir. H acepta 1/5 fechas y 1 400, rechaza 0/6, 1 401 y enlace roto con diagnóstico | Quitar entrada previa, mantener verify |
| 3.1 H-007 inventario | Base | Astra Medium, A | Matriz por versión, permisos, señales y prueba inocua por cliente autorizado, H y R | Marcar capacidades sin confirmar |
| 3.1 H-012 | Independiente, antes de confiar en D | Astra Light, E | Resolver pre/post/stop en dos raíces con espacios y detectar deriva, H y D | Descartar cambio, mantener ejecución manual y fallo visible |
| 3.1 H-010 contrato y luego lector por fuente | Inventario | Astra Medium para contrato, Astra Light para lector acotado, A+P en ambos | H y `bun run harness:usage` con registros sintéticos antiguos, cero, null y duplicado. Exigir contraste real autorizado antes de automatizar | Deshabilitar lector y preservar registro anterior |
| 3.1 H-011 | H-010 | Astra Medium, E | H separa reintentos, intervención y veredicto, sin doble aceptación | Mantener resumen anterior |
| 3.1 H-014 cierre y recibos | H-011 para incidentes | Astra Medium, E | H y D. Reproducir P01 con incidente confirmado y lección ausente, P05 con datos faltantes y control sin incidente. Pedir revisión si falta señal. Probar huella, caducidad y fallo durante ejecución | Desactivar reutilización dudosa y verificar fresco |
| 3.1 H-009 y H-008 medición | Base, H-010 e inventario | Astra Medium para límites y señal, Astra Light para helper, E en H-009 y A en H-008 | H y `bun .agents/context.ts harness H-001`. Probar prefijos, deduplicación, exceso obligatorio y reconstrucción desconocida | Volver a recuperación individual completa |
| 3.2 H-016 GM02 fijo | H-009–011, H-014, H-015 del alcance y entorno equivalente | Astra High evaluador, A | Ejecutar protocolo inferior con Astra Light, conservar resultados por par | Conservar control si inconcluso |
| 3.2 H-006 | Inventario y H-010 | Astra Medium, A | H y R, migración reversible y casos de cuota descritos arriba | Restaurar formato previo sin liberar límites vigentes |
| 3.2 H-002 y después H-003 | H-006, preflight, resultados y autorización para ensayar selector | Astra Medium, A luego E | R, catálogo autorizado y simulación de pin ausente, esfuerzo no soportado y riesgo alto | Mantener política manual |
| 3.3 H-007 integración y H-008 decisión | H-002/003 y medición | Astra Medium, A | R y ensayo autorizado de permanencia, cambio y discrepancia entre intención y ejecución | Desactivar envío y conservar pin |
| 3.3 H-005 | H-002/003/006 | Astra Medium, A | R para intersección vacía, exclusiones y perfiles solapados | Retirar perfil sin ampliar permisos |
| 3.3 H-013 | H-007 y H-012 | Astra Medium, A | D y prueba real aislada por host, lectura, denegación, aprobación y Stop | Retirar registro candidato y mantener controles humanos |
| 3.4 H-015 y H-016 comparativa de rutas | Perfiles, cobertura, telemetría y control del host | Astra Light o DeepSeek para regresiones E, Astra High para evaluación A | H y R, repetir con contexto fijo y variar solo política. Cierre completo condicionado también a H-004 | Volver a selección manual y conservar evidencia |
| Diferidos H-001 GLM y H-004 | Disponibilidad, demanda y permiso de catálogo, H-001 antes de H-004 | Astra Medium, E | R, H, catálogo autorizado, probar descubrimiento, exclusión y uso sin cambiar preferencias | Retirar entradas candidatas |

## GM-Bench-02 y activación

Pregunta primaria: con idéntico modelo y encargo, ¿mejora el harness optimizado la eficiencia sin perder calidad? Congelar control en d543554 y variante con diferencias enumeradas solo del harness. Medir ambos con el mismo observador externo autorizado. Para atribuir efecto a H-009 repetir con solo esa diferencia. Routing suspendido en ambos. No confundir el resultado del paquete completo con el efecto de un componente.

1. Preparar al menos tres pares inéditos. Usar una función TypeScript de intervalos con bordes y prueba de inmutabilidad, un componente SVG con capturas a 553×320 y 1280×720 y cotas de recorte/alineación, y una regresión de contrato con cinco entradas previas y un incidente documentable. Fijar casos ocultos nuevos, rúbrica y criterios antes de ejecutar. Styleguide y aprobación visual donde apliquen.
2. Para cada par clonar el mismo árbol de aplicación, fixtures y encargo en sesiones independientes sin compartir respuestas. Fijar Astra Light, ID y esfuerzo efectivos, Codex y versión, permisos, SO, LF, lockfile, Bun, tiempo máximo, preparación de caché y pruebas. Sortear orden AB/BA con semilla registrada y alternar para equilibrar. Anotar caché inicial desconocida. Sin intervención concurrente. Verificar acceso antes del inicio.
3. Registrar todos los intentos, incluido abandono, tiempos de operador y los campos H-010/011. Misma puerta final y evaluación ciega de corrección, arquitectura, regresión, cumplimiento y visual. Preservar fallos. Invalidar y repetir el par completo ante diferencias externas documentadas, sin excluir errores de la solución. No usar un éxito intervenido como autónomo.
4. Publicar valores por par y mediana de reducciones 100 × (control − variante) / control, dispersión y cobertura. Si denominador cero o dato ausente, declarar indeterminado. Objetivos exploratorios de reducción de entrada total ≥30 %, neta ≥20 %, llamadas ≥20 % y duración ≥15 %. Exigir cumplimiento pleno y ninguna pérdida de corrección o arquitectura. Informar caché, salida, razonamiento, repeticiones, ayuda y cuota por separado. Tres pares orientan un piloto, sin demostrar ahorro general.
5. Si falta evidencia o se incumplen objetivos, investigar y repetir antes de ampliar. Para cambiar preferencias conservar la recomendación vigente de 30–50 tareas comparables. Exigir revisión independiente, doctor correcto, controles del host demostrados para el alcance, prueba de reversión y aprobación humana explícita de reactivación. Primero recomendaciones sin despacho. Cualquier sustitución, cuota mal atribuida, recibo obsoleto, incumplimiento o regresión detiene el piloto. Volver al último candidato aprobado con selección manual, preservar registros y repetir la puerta.

Quedan abiertos el acceso autorizado a fuentes locales por cliente, los grupos de suscripción reales, la portabilidad de hooks y la calidad de revisión independiente. La fase 6 sigue abierta y B2 aislado hasta aprobación visual explícita.
