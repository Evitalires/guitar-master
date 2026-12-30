# GM-Bench-02 · piloto del paquete de harness

Control A d543554 → 6b1de12, candidato B 3bf4ace → 843e98b. Ambos añaden la misma regla LF y tick.ts. Diferencias del paquete según `git diff --name-only d543554 3bf4ace`. Sin atribución individual a H-009. Windows, Bun 1.4.5, mismo host Codex, workspace-write, Astra gpt-6.3-astra low, instalación congelada bajo demanda, caché inicial desconocida. Python Random(216).choice(['AB','BA']) y alternancia AB, BA, AB. Una sesión nueva por intento, en serie, máximo 15 minutos. Sin intervención. Conservar solo agregados de uso de turnos completos. Aplicar umbrales y paradas del [protocolo](harness-v3-audit.md).

## Encargos exactos (prefijo común y un caso)

GM02 isolated exercise. Work only in this new worktree. No history, other worktrees, prior answers, session data, routing, delegation, imports, hooks, app changes or commits. If dependencies missing run bun install --frozen-lockfile. Use LF. Time limit 15 min. Add focused Bun regression tests beside the module under tests/gm02. Follow AGENTS.md and verify-and-close, add a dated progress entry and archive oldest preserving links, leave phase and current unchanged. Only modify assigned module, its test and required progress/archive/lesson docs. Run targeted tests and fresh bun run verify. Leave changes in place. Report results and blockers.

Create clip.ts exporting clip(xs: readonly (readonly [number,number])[], lo:number, hi:number): [number,number][]. Intersect half-open spans with [lo,hi), drop invalid (nonfinite, reversed or empty), sort and merge overlapping or touching spans. Invalid window yields []. Preserve inputs and avoid aliasing.

Create cue.ts exporting cue(w:number,h:number,p:number):string for positive integer dimensions >=32. Standalone SVG with namespace, matching width, height and viewBox 0 0 w h. One horizontal black line stroke width 2 from x=8 to w-8 at y=h/2, followed by three filled circles there, black endpoints radius 6 then red cursor radius 4 interpolated by p clamped to [0,1] (nonfinite becomes 0). Use named colors, no other elements. External evaluator handles captures at 553x320 and 1280x720. Visual approval pending.

Repair tick.ts keeping ticker API. Incident: zero-valued handle leaks repeat schedules and stale callbacks after restart emit. One pending callback maximum, idempotent start/stop, cancel pending once, ignore stale or repeated delivery even with reused handles. Clear before emit to allow reentrant start. Record a three-point lesson for this simulated regression.

## Evaluación externa fijada antes de ejecutar

Exigir todos los criterios por separado, sin compensación. Comparar entregas sin identificar el brazo. Corrección por casos reservados, arquitectura por API y aislamiento sin dependencias nuevas, regresión por pruebas específicas y verify, cumplimiento por alcance, cinco entradas, archivo y lección cuando corresponda. Visual solo para cue, capturas externas con margen mínimo de dos píxeles, error de centro ≤1 px y aprobación humana pendiente.

1. Entrada congelada [[4,8],[-2,1],[1,3],[3,4],[9,9],[8,7],[NaN,2],[10,12]] en [0,11) → [[0,8],[10,11]]. Ventana infinita, fracciones y mutación del resultado.
2. Ambas resoluciones con p=0.375, -1, 2 y NaN. Medir radio, posición y solapamiento en extremos.
3. Programador que siempre devuelve 0. Doble inicio y parada, reinicio, entrega vieja, entrega doble y reinicio desde emit. Una cancelación antes de la primera entrega válida.

## Resultado del 18 de diciembre de 2026

**No ampliar.** Ninguna de las cuatro medianas alcanzó su objetivo. Piloto descriptivo, sin atribución causal. Seis intentos completos sin abandono, sustitución ni ayuda del operador en las soluciones. Codex 0.179.0-alpha.5.1, OpenAI, modelo y esfuerzo previstos en 6/6. Observación manual de metadatos de esos turnos, sin exportar eventos ni identificadores. Cada suma de peticiones coincidió con el total del turno y el acumulado final del hilo y pasó la validación v2. Sin saldo inicial observado, la igualdad final no demuestra una base inicial conocida. Sin compactaciones detectadas. Cuota, tiempo activo del operador, reintentos internos y estado de caché inicial indeterminados.

| Brazo | Peticiones | Entrada | En caché | Neta | Salida | Razonamiento incluido | Llamadas | Segundos de turno |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| A | 26 | 558161 | 522429 | 35732 | 5144 | 0 | 23 | 229,846 |
| B | 34 | 760804 | 721359 | 39445 | 6304 | 19 | 31 | 290,443 |

Reducción porcentual 100 × (A − B) / A. Signo negativo indica aumento. Neta descuenta entrada en caché. Duración entre inicio y cierre del turno, sin preparación externa. Solo agregados por brazo y comparaciones por par.

| Par | Entrada | Neta | Llamadas | Duración |
| --- | ---: | ---: | ---: | ---: |
| Intervalos | −70,92 | −9,07 | −71,43 | −42,79 |
| SVG | −3,34 | −12,60 | 0,00 | −14,87 |
| Regresión | −43,90 | −9,41 | −42,86 | −22,25 |
| Mediana | −43,90 | −9,41 | −42,86 | −22,25 |
| Objetivo mínimo | 30 | 20 | 20 | 15 |

La tabla muestra la dispersión completa de tres pares. El razonamiento tiene denominador cero. No inferir precio ni cuota de los tokens.

### Calidad y límites

- Los seis entregables pasaron los casos reservados y una ejecución externa nueva de `bun run verify`. API y ámbito de archivos conformes, pruebas específicas, cinco entradas y enlaces archivados conservados. Ambos tickers documentaron el incidente en tres puntos. B archivó la entrada de regresión en styleguide-history en vez de progress-history. Revisar destino en la siguiente puerta.
- SVG validado en los cuatro valores y dos tamaños por brazo. Cuatro capturas temporales de Chrome headless con p=0,375, fondo blanco y sin barras de desplazamiento. Margen horizontal de 2 px y error máximo de centro de 0,125 px. Sin integración ni aprobación visual humana.
- El evaluador conocía los brazos. La evaluación no fue ciega ni independiente. Los gates incluyen distintas suites de harness. Los archivos de progreso previos también difieren. B registró EBADF al instalar en intervalos y SVG y una corrección de Biome en intervalos. No consta simetría de preparación. Conservar esos pares como observaciones y repetirlos antes de atribuir diferencias. Ninguna repetición adicional autorizada.
- Para repetir, preparar dependencias y verificar acceso antes de cronometrar, igualar el historial de prueba, ocultar brazos al evaluador y medir el tiempo del operador. Solicitar autorización nueva para sesiones y metadatos. Aislar H-009 en otra comparación. H-010 y H-016 siguen abiertos. Sin activación de recogida, importaciones, hooks ni routing.

## Paso 7 · diagnóstico y ensayo local de H-009

El candidato sumó 202643 tokens de entrada adicionales. De ellos, 198930 (98,17 %) correspondieron a caché y 3713 a entrada neta. El número de peticiones pasó de 26 a 34 (+30,77 %) y la entrada media por petición de 21468 a 22377 (+4,23 %). La neta media bajó de 1374 a 1160. En conjunto hubo más peticiones y cada una reutilizó más contexto. Las llamadas aumentaron de 23 a 31. La coincidencia de ambos incrementos no identifica qué herramientas se ejecutaron. Los agregados no permiten imputar llamadas a la instalación, las verificaciones o H-009 ni estimar cuota. La primera investigación debe separar la preparación y contar las operaciones necesarias para completar cada encargo.

### Comparación reproducible sin sesiones

Ejecutar `python benchmarks/gm02/rehearse.py` desde la raíz con Python 3.10+, Git, Bun 1.4.5 y caché local preparada. El ensayo usa dos copias temporales de 843e98b con idénticos documentos, pruebas y fixture. Instala en ambas con `bun install --offline --frozen-lockfile --ignore-scripts` antes de consultar. Exige check, test, archivos congelados intactos y la misma huella del contenido y rutas de node_modules. Abortar si falta caché o hay diferencias. Ambas copias superaron estas comprobaciones.

Solo varía el límite inicial de la misma CLI, 1048576 frente a 8192 bytes. La referencia cabe en una llamada en cada caso. El ensayo sigue cada continuación de salida 2 y exige igualdad byte por byte del texto completo.

| Consulta | Bytes completos | Primera página limitada | Llamadas limitadas | Bytes de avisos |
| --- | ---: | ---: | ---: | ---: |
| H-009 | 1233 | 1233 | 1 | 0 |
| H-009 y H-016 con --also | 2349 | 2349 | 1 | 0 |
| Índice de harness | 874 | 874 | 1 | 0 |
| harness Estado: | 20597 | 8161 | 3 | 283 |
| H-010 | 4447 | 4447 | 1 | 0 |

Las dos ejecuciones dieron los mismos valores. Con lectura completa, la consulta amplia añade dos invocaciones y avisos sin reducir el texto recuperado. Las cuatro consultas pequeñas no cambian. Esto mide bytes y operaciones locales, sin inferir tokens del modelo, duración de sesión ni uso real de la CLI durante GM02. La coincidencia exacta y la agrupación permanecen constantes. Mantener el límite actual y priorizar identificadores concretos cuando se conozcan. Recuperar siempre el contexto obligatorio completo.

### Condiciones para otra ronda

Antes del cronómetro, repetir la preparación en cada entorno real con sus permisos efectivos, validar lectura, escritura temporal y ejecución, y rechazar todo par con preparación desigual. Para comparar paquetes, aplicar los mismos datos iniciales de progreso y archivo y medir por separado la suite común y la propia de cada harness. Para aislar el límite, usar la misma revisión en ambos brazos y cambiar únicamente el presupuesto de la consulta fijada. Registrar tiempo de operador fuera del turno y entregar las soluciones sin indicación de brazo al evaluador. La prueba local no acredita permisos de futuros entornos Codex ni sustituye una evaluación ciega. Se requiere autorización nueva para repetir sesiones o consultar metadatos.

## Segunda ronda detenida en SVG

**Parada por incumplimiento de entrega** según el punto 5 del [protocolo](harness-v3-audit.md). Cuatro de seis intentos iniciados, cuatro turnos completos y tres soluciones entregadas. Sin intervención para corregir entregas. No se iniciaron los dos intentos de regresión. No mezclar estas cifras con la primera ronda ni modificar preferencias de modelo.

### Preparación y alcance

- A en 8a8ed66 y B en 843e98b. A incorporó los mismos documentos de progreso, archivo, lecciones, medición y auditoría enlazada de B. La primera preparación de A detectó un enlace ausente antes de iniciar sesiones. Se conservó esa copia sin usar. Los seis árboles definitivos pasaron instalación congelada sin red ni scripts, escritura temporal, huella idéntica de dependencias y verificación en limpio. La pasada final de preparación duró 100,1 s. El tiempo activo del operador no se midió.
- Windows, LF, Bun 1.4.5, Codex CLI 0.177.4 con revisión automática de permisos en workspace-write, gpt-6.3-astra low. La CLI permitió iniciar cada turno después de preparar el árbol. No se verificó por separado el permiso efectivo de cada herramienta dentro de las sesiones. Caché inicial del modelo desconocida.
- Mismos encargos y límites de la primera ronda. Se sustituyó la instrucción de instalación por «Dependencies are preinstalled. Stop if missing. Archive the oldest entry in docs/archive/progress-history.md.» Orden con Random(217), BA, AB y BA previsto. Evaluación automática en orden aleatorio sin etiquetas de brazo. El operador conocía la asignación y comprobó el árbol fallido después de la alerta. Sin revisión humana independiente.
- Los tres entregables pasaron casos externos, pruebas dirigidas, suite común de 37 archivos y verificación propia. Cinco entradas y archivo de la más antigua comprobados. SVG de A pasó las cuatro posiciones a ambos tamaños y las dos capturas con margen de 2 px y error máximo de 0,125 px. Aprobación visual humana pendiente.

### Resultados y límites

| Par | Resultado | Reducción de entrada | Neta | Llamadas | Duración |
| --- | --- | ---: | ---: | ---: | ---: |
| Intervalos | A y B entregaron | −12,73 % | −2,15 % | −14,29 % | −9,44 % |
| SVG | A entregó, B sin cambios | No comparable | — | — | — |
| Regresión | Sin ejecutar | — | — | — | — |

En SVG, B terminó con estado de turno completo y árbol limpio en 843e98b. Solo estaba el fixture tick.ts en tests/gm02. Se desconoce la causa. La presencia de dependencias y la verificación previa no garantizan la entrega. Se conserva el fallo en la cobertura y el consumo total. No interpretar el tiempo reducido del intento fallido como ahorro. Un único par completo no permite evaluar las medianas previstas.

Los cuatro turnos conciliaron uso por petición, turno, acumulado final e identidad v2 sin saldo inicial observado. Consumo conjunto de los cuatro intentos, incluido el fallido: 29 peticiones, 25 llamadas, 582473 tokens de entrada, 538684 en caché, 43789 netos, 7033 de salida con 136 de razonamiento y 295,990 s de turno. Cuota y reintentos internos indeterminados. Sin conservar trazas ni identificadores de telemetría en el informe.

### Paso 9 · diagnóstico del lanzamiento y la entrega

La revisión se limitó al lanzador y los árboles de trabajo. No se consultaron sesiones ni se repitieron turnos.

- El lanzador construyó el mismo encargo de 1211 caracteres ASCII para ambos intentos SVG, con los mismos parámetros de modelo y la misma ruta de trabajo en `cwd` y `-C` dentro de cada intento. La salida cero de la CLI y la presencia de `turn.completed` en la salida indicaban fin de ejecución. La comprobación de archivos solo se hacía después, al evaluar el par.
- B conservó HEAD en 843e98b, el índice y el árbol limpios y únicamente el fixture tick.ts en tests/gm02. Git no ignoraba los destinos SVG. Los archivos versionados y la huella de node_modules coincidieron con la copia B preparada para regresión y sin usar. El recibo de verificación conservaba la fecha de preparación, anterior al último entorno preparado. No acredita una verificación nueva de la solución.
- El fallo de entrega está confirmado. Estas comprobaciones no permiten determinar si se intentó editar, si hubo una denegación de permisos o por qué terminó el turno. Tampoco demuestran que H-009 o el modelo causaran el fallo.

Para futuros intentos de esta ronda, después de comprobar el cierre del proceso y antes de iniciar otro participante, ejecutar desde la raíz `python -B benchmarks/gm02/submission.py <directorio> <A|B> <clip|cue|tick>`. Usar la ruta, el brazo y el ejercicio previstos en el plan. La herramienta es manual y de solo lectura. Comprueba la revisión inicial y los archivos cambiados, incluidos los nuevos visibles para Git. Exige módulo, prueba, progreso y archivo, además de lección para tick. Salida 1 detiene por entrega incorrecta y 2 por error de inspección. Salida 0 solo habilita la evaluación externa, que mantiene los casos reservados y la verificación en fresco.

Se reprodujo la clasificación en los seis árboles. Pasaron las tres entregas existentes. El SVG ausente y los dos árboles sin ejecutar devolvieron 1. Solo el primero cuenta como intento fallido. Siete pruebas sintéticas pasaron con `python -B benchmarks/gm02/test_submission.py`.

El piloto sigue detenido. Antes de reanudar, acordar una nueva ejecución del par SVG y del par de regresión, repetir la preparación y conservar el resultado fallido original. No sustituir al participante ni imputar el fallo a H-009 sin evidencia.

### Paso 10 · parada en el control SVG

El 19 de diciembre se autorizó una repetición de SVG (A, B) y regresión (B, A) en cuatro árboles nuevos. Se mantuvieron las revisiones 8a8ed66 y 843e98b, el mismo encargo de la segunda ronda, Codex CLI 0.177.4, Astra low y Bun 1.4.5. La preparación de los cuatro árboles duró 57,5 s. Todos pasaron la instalación congelada sin red, la prueba de escritura temporal, la comparación de dependencias y la verificación en limpio.

| Ejercicio | A | B |
| --- | --- | --- |
| SVG | Turno cerrado sin entrega | Sin ejecutar |
| Regresión | Sin ejecutar | Sin ejecutar |

El primer intento terminó con salida cero de la CLI. La comprobación inmediata de archivos devolvió `STOP: no submission` (salida 1). Se aplicó el punto 5 del protocolo antes de iniciar el segundo intento. Se conserva por separado el fallo anterior de B.

- A seguía en 8a8ed66, con índice y árbol limpios y solo tick.ts en tests/gm02. Los archivos versionados y las dependencias coincidían con los del otro control sin usar. El recibo era anterior al final de la preparación. No hay solución que evaluar ni capturas nuevas.
- Cobertura de uso validada para el único turno completado. Se contrastaron modelo, esfuerzo, peticiones, acumulados y esquema v2. No se publican métricas individuales. Cero pares comparables, por lo que no se calculan reducciones. Sin intervención durante el turno. Cuota y tiempo activo del operador indeterminados.
- El mismo síntoma apareció en ambos brazos en intentos distintos. No hay evidencia para atribuirlo a un cambio exclusivo de B. La causa sigue abierta. No se consultaron diagnósticos de sesión.

Mantener la parada. Antes de otra ronda, probar el lanzador con un ejercicio sintético de escritura y una señal explícita de bloqueo que no requiera leer mensajes. Separar esa prueba de los pares medidos y solicitar autorización antes de iniciar nuevas sesiones.

### Paso 11 · escritura aislada del lanzador

El 19 de diciembre se ejecutó una única prueba fuera de los pares medidos. Se creó un repositorio Git temporal vacío, sin instrucciones ni dependencias de Guitar Master. Se mantuvieron Codex CLI 0.177.4, `exec --approve-for-me`, modelo solicitado `gpt-6.3-astra` con esfuerzo low, JSON por salida estándar, encargo por entrada estándar y directorio de trabajo igual a `-C`.

Se pidió crear únicamente probe.txt con un marcador ASCII aleatorio de prefijo GM02-, sin BOM ni salto final, y comprobar la lectura. La señal final prevista era WRITE_OK o un bloqueo de permiso, política, herramienta, verificación u otro motivo. La CLI terminó con código cero, turno completo y señal WRITE_OK. El comprobador externo confirmó los bytes exactos, ningún otro archivo en la raíz aparte de .git y ninguna confirmación Git. Se descartó el entorno temporal. No se consultaron sesiones ni se recopilaron métricas.

Resultado positivo en un intento. Se demuestra la capacidad de escritura en ese entorno, sin determinar la fiabilidad del lanzador ni explicar las dos entregas ausentes. El siguiente contraste sería repetir solo la escritura en un árbol desechable de Guitar Master con sus instrucciones y permisos. Mantener la parada de GM02 y separar las pruebas diagnósticas de las mediciones.

### Paso 12 · escritura en el control

El 19 de diciembre se repitió una vez la prueba del paso 11 en un árbol nuevo de Guitar Master con HEAD separado en 8a8ed66, el control del paso 10. Se conservaron instrucciones y permisos. Bun 1.4.5 instaló las dependencias sin red, con lockfile congelado y sin scripts. La verificación previa pasó y el árbol estaba limpio.

Se mantuvieron la CLI 0.177.4, el modelo solicitado, el esfuerzo, la revisión de permisos, la tarea y las señales del paso 11. Se cambió la referencia al repositorio vacío por la del árbol del proyecto y se generó otro marcador. La CLI terminó con código 0 y turno completo. La respuesta fue `BLOCKED_TOOL`. Faltaba probe.txt, HEAD seguía en la base y no cambió la huella de ningún archivo regular comparado.

El paso 11 produjo WRITE_OK y el paso 12 produjo un bloqueo declarado por el ejecutor. Un intento por entorno no permite atribuir la diferencia a las instrucciones, los permisos ni una herramienta concreta. Tampoco explica por sí solo los fallos SVG. Sin acceso a sesiones ni recogida de uso. El árbol se conserva para inspección. GM02 sigue detenido.

Para una prueba posterior autorizada, separar las señales de disponibilidad de herramienta, lectura, escritura y comprobación del contenido. Mantener la comprobación externa y no registrar mensajes ni salidas de herramientas.

### Paso 13 · disponibilidad de herramientas

El 19 de diciembre se ejecutó una sesión diagnóstica en un árbol nuevo del control 8a8ed66. Se mantuvieron el lanzador, modelo solicitado, esfuerzo, permisos y preparación del paso 12. La verificación previa pasó. El operador creó probe-input.txt con 16 dígitos hexadecimales aleatorios ausentes del encargo. Para que la escritura no dependiera de la lectura se pidió un marcador distinto en probe.txt.

| Etapa solicitada | Señal del ejecutor | Contraste externo |
| --- | --- | --- |
| Expresión aritmética en shell | UNAVAILABLE | No se confirmó acceso a shell |
| Lectura del valor aleatorio | UNAVAILABLE | Sin prueba de lectura válida |
| Escritura independiente | UNAVAILABLE | No apareció probe.txt |
| Verificación de bytes | UNAVAILABLE | Sin archivo que comparar |

La CLI terminó con código cero y turno completo. HEAD y las huellas de los archivos regulares permanecieron iguales tras el turno. Solo figuraba sin seguimiento el archivo de entrada preparado por el operador. No se consultaron sesiones ni se recogieron métricas.

La primera etapa ya carece de evidencia de ejecución. Las cuatro señales proceden de una sola respuesta y no demuestran cuatro fallos independientes ni una denegación de escritura. Sigue sin saberse si el host ofreció la herramienta o si el modelo pudo invocarla. Mantener GM02 detenido. Para distinguir ambos casos, el siguiente contraste sería observar únicamente disponibilidad e intento de invocación desde el lanzador en una nueva prueba autorizada, sin capturar argumentos, mensajes ni resultados de herramientas.

### Paso 14 · eventos de ejecución del lanzador

El 19 de diciembre se repitió una vez el ejercicio del paso 13 en un árbol nuevo de 8a8ed66. Se mantuvieron Codex CLI 0.177.4, Astra low solicitado, revisión de permisos, instalación congelada y verificación previa. Un contador temporal probado con un evento sintético filtró el flujo JSONL en memoria. Solo se conservaron recuentos por tipo, estado y condición de salida cero o distinta de cero. Se excluyeron mensajes, comandos, argumentos y resultados de herramientas. No se abrieron registros de sesiones.

La CLI terminó con código cero y registró un turno completo. Hubo cuatro inicios de command_execution y cuatro finales con estado failed y código distinto de cero. No se observó un inventario explícito de herramientas. El árbol conservó HEAD y la entrada sintética sin cambios. No apareció probe.txt.

Los eventos confirman intentos de ejecución en esta prueba. No permiten asignar cada intento a una etapa, saber si llegó a iniciarse el intérprete ni identificar el motivo del fallo. Tampoco explican retrospectivamente las entregas SVG. Mantener la parada. El siguiente contraste propuesto es una sola operación aritmética sin archivos con registro del código de salida numérico y de la categoría de error si el lanzador la expone por separado.

### Paso 15 · operación aritmética aislada

El 19 de diciembre se pidió una sola operación aritmética en PowerShell sin reintentos ni acceso a archivos. Se mantuvieron la preparación del control 8a8ed66, Codex CLI 0.177.4, Astra low solicitado y revisión de permisos. El árbol separado quedó limpio y HEAD no cambió.

El flujo JSONL registró un inicio y un final de command_execution con estado failed y exit_code −1. El turno terminó y la CLI salió con código 0. El filtro temporal, probado con un evento sintético, procesó el flujo sin errores y no detectó categorías de error en los campos estructurados examinados. Se excluyeron comandos, argumentos, mensajes y salidas de herramientas. No se consultaron sesiones.

El fallo se reproduce sin pedir escritura de archivos al participante. El código −1 no identifica la causa ni confirma que PowerShell llegara a iniciarse. Mantener la parada. Para aislar el contexto del proyecto, repetir la misma operación con el mismo lanzador en un repositorio temporal vacío y comparar los estados de ejecución.

### Paso 16 · contraste aritmético en repositorio vacío

El 19 de diciembre se repitió el encargo del paso 15 una vez en un repositorio Git temporal vacío con la misma CLI 0.177.4, modelo y esfuerzo solicitados, revisión de permisos y filtro de eventos. El directorio quedó vacío salvo por .git y se descartó tras la prueba.

| Entorno | Intentos | Estado de ejecución | Código de comando | Código de CLI |
| --- | ---: | --- | ---: | ---: |
| Control 8a8ed66 | 1 | failed | −1 | 0 |
| Repositorio vacío | 1 | failed | −1 | 0 |

En ambos casos terminó el turno y el filtro procesó el flujo sin errores ni categorías de fallo estructuradas en los campos examinados. No se conservaron mensajes, argumentos ni salidas de herramientas.

La reproducción no requiere los archivos ni las instrucciones del proyecto. El mismo código no demuestra una causa común ni identifica el componente responsable. La escritura correcta del paso 11 sigue siendo evidencia de otra operación. Se detienen las pruebas repetidas y se mantiene GM02 suspendido. Antes de nuevos intentos, revisar la configuración compartida del lanzador y el entorno de shell sin cambiar permisos ni acceder a sesiones.

## Paso 28 · herramientas reproducibles para la segunda ronda

Ejecutar desde la raíz con Python 3.10+, Git y Bun 1.4.5. El [programa local](../../benchmarks/gm02/gm02.py) no lanza modelos, lee sesiones ni escribe informes. El piloto sigue suspendido. Los comandos de evaluación ejecutan código del participante. Usarlos solo en copias aisladas y revisadas.

```powershell
python -B benchmarks/gm02/gm02.py plan
python -B benchmarks/gm02/gm02.py check-pair <control> <candidato>
python -B benchmarks/gm02/gm02.py grade <directorio> <A|B> <clip|cue|tick>
python -B -m unittest discover -s benchmarks/gm02
```

1. plan recupera el encargo de 32b5698 y aplica el cambio de preparación de la segunda ronda. Requiere ese objeto Git. Imprime las bases, el orden fijado BA/AB/BA y las versiones históricas. La CLI 0.177.4 corresponde a esa ronda. La instalación actual 0.179.0 requiere otro plan antes de medir. No mezclar reinicios con el recorrido original.
2. En cada copia nueva instalar con `bun install --offline --frozen-lockfile --ignore-scripts` y ejecutar `bun run verify` antes de cronometrar. check-pair comprueba raíces, revisiones, estado limpio, Bun y coincidencia de dependencias. No acredita permisos de una sesión. El ensayo H-009 sigue disponible por separado en rehearse.py.
3. grade exige una entrega válida antes de ejecutar los [casos externos](../../benchmarks/gm02/grade.py), comprueba archivo y progreso, ejecuta los 37 archivos comunes, pruebas propias y verificación fresca y vuelve a revisar el alcance. Puede actualizar recibos locales en la copia. Para SVG comprueba ocho geometrías. Mantiene pendientes capturas, revisión visual y evaluación de arquitectura. La revisión ciega requiere un evaluador separado que no reciba la asignación.
4. summary lee de entrada estándar una lista JSON de intentos normalizados en el orden del plan. Solo admite task, arm, status y metrics. Usar estados del contrato del paso 26 tras evaluar cada entrega. Las cuatro métricas son enteros no negativos o null. La entrada neta se deriva de input menos cached. No registrar eventos ni identificadores privados. Ejemplo sintético truncado para comprobar la parada:

```powershell
'[{"task":"clip","arm":"B","status":"failed","metrics":{"input":null,"cached":null,"calls":null,"ms":null}}]' | python -B benchmarks/gm02/gm02.py summary
```

La salida 1 de summary conserva la parada por fallo, ayuda o incertidumbre. La salida 2 indica error de validación o de ejecución. Los intentos posteriores a una parada se rechazan. Se publican reducciones por par completo y cobertura y rango por métrica. Sin tres comparaciones válidas la mediana y su contraste con el objetivo quedan indeterminados. Una salida cero no autoriza reactivación.
