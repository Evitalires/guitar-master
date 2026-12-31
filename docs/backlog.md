# Registro de iniciativas aplazadas

Este es el registro canónico de aplazamientos de Guitar Master. El [plan de ejecución](phase-0/roadmap.md) conserva la secuencia acordada y el [estado actual](current.md) indica el trabajo activo. Todas las filas siguientes están aplazadas.

Las prioridades alta, media y baja son propuestas para ordenar la revisión. Las condiciones de reanudación son orientativas salvo el acuerdo de abordar Song Builder después de la fase 8. Ninguna fila activa trabajo automáticamente.

## Práctica y lectura

| ID | Iniciativa y origen | Prioridad propuesta | Motivo del aplazamiento | Dependencias | Cuándo retomarla |
|---|---|---|---|---|---|
| D01 | [M4](m4.md) · Accesibilidad | Alta | M4 se acotó al rendimiento de renderizado. | Flujos de teclado, foco y lector de pantalla de Practice Lab y Playlist. | Al reabrir la revisión de accesibilidad, empezar por seleccionar, reproducir y vaciar la cola. |
| D02 | [M4](m4.md) · Dispositivos físicos | Alta | Se aplazó la validación fuera del navegador de escritorio. | Dispositivos reales y escenarios de lectura, reproducción y control táctil. | Cuando se disponga de dispositivos para contrastar las pruebas simuladas en ambas orientaciones. |
| D03 | [M1.6](m16-classic-tab.md) · Classic TAB multilínea | Baja | Se eligió la fila horizontal continua. | Distribución de compases por sistema y correspondencia entre pulso y posición. | Si se prioriza leer varias líneas, revisar primero una maqueta y después el cursor y el desplazamiento vertical. |
| D04 | [Técnicas y repertorio](m16-classic-tab.md) · Interpretaciones alternativas | Baja | Se mantiene una interpretación por arreglo. | Representación de técnicas y selección de versión. | Cuando una misma pieza necesite varias interpretaciones practicables. |

## Ritmo y Playlist

La [biblioteca de ritmos](m2-rhythm.md), las progresiones predefinidas y la [cola de práctica](m3.md) ya existen. El aplazamiento afecta a la edición y gestión avanzadas recogidas en el [plan de Practice Lab](m16-classic-tab.md).

| ID | Iniciativa y origen | Prioridad propuesta | Motivo del aplazamiento | Dependencias | Cuándo retomarla |
|---|---|---|---|---|---|
| D05 | [M2](m2-rhythm.md) · Editor de ritmos propios | Media | Se priorizaron los patrones disponibles y su aplicación reversible. | Rejilla, validación de compás, escucha y guardado. | Cuando falte un patrón que el usuario quiera crear y reutilizar. |
| D06 | Playlist · Guardar, nombrar, duplicar y organizar listas | Media | Se aplazó gestionar varias rutinas guardadas. | Identidad y persistencia de listas separadas de la cola activa. | Al necesitar alternar entre rutinas sin reconstruirlas. |
| D07 | Playlist · Editar acordes y duraciones de una progresión | Media | Se priorizó la biblioteca de progresiones. | Validación de duraciones y regeneración del arreglo. | Al necesitar modificar una progresión concreta. |
| D08 | Playlist · Tempo por entrada | Media | Se aplazó configurar tempos individuales. | Transporte continuo y resolución de tempo entre canción y sesión. | Cuando una rutina requiera cambios de BPM programados entre entradas. |
| D09 | Playlist · Repeticiones por entrada | Media | Se aplazó el avance tras un número fijo de vueltas. | Políticas de bucle de entrada, sesión y A/B. | Al necesitar repetir una entrada un número determinado de veces y avanzar automáticamente. |
| D10 | Playlist · Duplicar y personalizar presets | Baja | Se aplazó la edición de copias de ejercicios predefinidos. | Identidad de la copia y conservación del original. | Al necesitar guardar una variante de un calentamiento. |

## Creación de canciones

El [plan de fases](phase-0/roadmap.md) sitúa Song Builder después de la fase 8 para completar primero las experiencias principales. My songs y el formato JSON siguen disponibles.

| ID | Iniciativa y origen | Prioridad acordada | Dependencias | Cuándo retomarla |
|---|---|---|---|---|
| D11 | Song Builder · Editor visual | Tras fase 8 | Formato de canción, validación y vista previa. | Con las experiencias principales completas y validadas, definir el flujo de edición visual. |
| D12 | Song Builder · Composición avanzada | Tras fase 8 | Voces, compases y técnicas del formato. | Al definir las operaciones de composición que necesitará el editor. |
| D13 | Song Builder · Ampliación de importadores | Tras fase 8 | Conversión al formato interno y validación. | Al seleccionar formatos de entrada y ejemplos para comprobar su compatibilidad. |

## Herramientas de desarrollo

| ID | Iniciativa | Prioridad | Motivo | Dependencias | Cuándo retomarla |
|---|---|---|---|---|---|
| D14 | DEV-1 · Code Graph Integration (SpannerCG) | Sin fecha | Se prioriza [Practice Lab como entrada principal](practice-lab.md). | Evaluar compatibilidad con Windows, Docker y Codex MCP, recursos, privacidad e indexación de Svelte. | Si se decide reevaluar el coste de explorar el repositorio, medir primero la línea base sin instalar herramientas. |

## Mantenimiento

Al aplazar una iniciativa, asignar un ID nuevo y enlazar el acuerdo de origen. Al retomarla, mover su fila al historial de este documento con el mismo ID, fecha y enlace al hito activo. Actualizar el plan y el estado actual si cambia la secuencia. Conservar las decisiones anteriores.

La validación con guitarra nueva de [LS.8](phase-0/listener-stabilization.md) sigue en M5 y la [interpretación natural](m6.md) en M6. M6 se adelanta a M5 por petición del usuario.
