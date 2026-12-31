# Registro de Lecciones Aprendidas (`docs/lessons.md`)

Registro estructurado de errores reales encontrados durante el desarrollo para evitar que se repitan.

---

## Plantilla (3 Puntos)

```markdown
### [YYYY-MM-DD] L-NNN [tema] Título corto del incidente
- **Síntoma:** Qué falló o qué comportamiento inesperado se observó (incluyendo comando o pantalla).
- **Causa raíz:** Por qué ocurrió exactamente (dato, tipo, concurrencia, API de navegador, etc.).
- **Regla preventiva:** Regla concreta o check automático para que no vuelva a ocurrir.
```

### [2026-12-31] L-062 [Stage] Línea compartida

- **Síntoma:** La matriz de transiciones no encuentra la línea de TAB y después informa de divergencia con Staff.
- **Causa raíz:** La prueba consulta el canvas y la línea oculta de Staff en la composición que dibuja una sola línea DOM.
- **Regla preventiva:** Verificar posición y cobertura de la línea visible en cada composición y conservar los controles de las vistas independientes.

### [2026-12-31] L-061 [audio] Fuente de prueba del planificador

- **Síntoma:** La primera vuelta devolvió un lote vacío incluso tras ajustar el margen temporal.
- **Causa raíz:** El callback devolvía undefined. El planificador incluye en el lote solo los ataques que reciben una fuente.
- **Regla preventiva:** Usar fakeSource() al comprobar los lotes de reproducción y conservar la aserción completa en el diagnóstico.

### [2026-12-31] L-060 [verificación] Longitud del estado

- **Síntoma:** El verificador se detuvo dos veces antes del build.
- **Causa raíz:** Tras abreviar la entrada de M6, current.md aún medía 1405 caracteres.
- **Regla preventiva:** Medir el documento completo antes de repetir la verificación.

### [2026-12-30] L-059 [Stage] Saltos en pausa con reloj compartido

- **Síntoma:** La revisión detectó que Highway y mástil podían conservar el ataque anterior tras cambiar la posición en pausa.
- **Causa raíz:** El reloj cambiaba internamente sin cambiar su referencia y la vista en pausa no tenía un ciclo de animación activo.
- **Regla preventiva:** Invalidar la proyección en cada revisión discreta. Verificar en navegador el cambio de evento y recorrido conservando los nodos.

### [2026-12-30] L-058 [formato] Finales de línea en Classic TAB

- **Síntoma:** Biome informó Formatter would have printed the following content en ClassicTab.svelte durante verify y de nuevo tras mover harmony.
- **Causa raíz:** La escritura de texto en Windows regeneró CRLF después del formato LF de Biome.
- **Regla preventiva:** Preservar LF al editar con scripts y formatear los archivos afectados después de la última escritura.

### [2026-12-29] L-057 [DSP] Veredicto durante el ataque

- **Síntoma:** Chrome mostró Perfect! para Mi2 a +43 cents.
- **Causa raíz:** La primera lectura aceptada fue +30 cents y cerró el ataque antes de estabilizarse. Cinco de seis lecturas claras quedaron fuera de tolerancia.
- **Regla preventiva:** Comprobar ataques que cruzan el límite en ambos sentidos y conservar la muestra de inicio al aplazar la decisión. Registrar el veredicto junto a la etiqueta si falla Chrome.

### [2026-12-28] L-056 [pruebas] Diagnóstico de octava en Chrome

- **Síntoma:** Bass correction (0) agotaba la espera sin explicar qué había detectado la aplicación.
- **Causa raíz:** El test abortaba antes de exportar los intentos. El informe recuperado muestra ambigüedad de octava Mi3/Mi2. La causa del error de reconocimiento sigue abierta.
- **Regla preventiva:** Capturar la decisión y la evidencia de tono antes de propagar el fallo sin ampliar la ventana ni alterar la señal.

### [2026-12-28] L-055 [verificación] Edición UTF-8 incompleta en Windows

- **Síntoma:** Biome repitió lint/style/useTemplate en PlaylistModal.svelte después del intento de corrección.
- **Causa raíz:** Python leyó el segundo archivo como CP1252 y abortó con UnicodeDecodeError en 0x8f. La verificación continuó sin haberse aplicado el cambio.
- **Regla preventiva:** Usar UTF-8 explícito para lectura y escritura, comprobar el diff y detener la cadena si la edición falla.

### [2026-12-27] L-054 [pruebas] Declaraciones duplicadas en el navegador
- **Síntoma:** Vite y TypeScript rechazaron variables locales repetidas en listener-browser.ts.
- **Causa raíz:** La generación de señal compartía el ámbito de run con controles y mediciones de cuadros.
- **Regla preventiva:** Aislar la generación de señal en una función y revisar el ámbito completo antes de ejecutar el navegador.

### [2026-12-19] L-053 [svelte] Orden de dependencias en Practice Lab
- **Síntoma:** Biome detectó tres usos de projected antes de su declaración en App.svelte. La vista se montaba en Chrome.
- **Causa raíz:** Se insertó simulationSection antes del estado de reproducción al incorporar los escenarios.
- **Regla preventiva:** Declarar el estado antes de los derivados que lo consumen y leer el informe completo del formateador antes de repetir la comprobación.

### [2026-12-19] L-052 [harness] Ejecución anidada de node:test
- **Síntoma:** El ensayo de fallo inducido en Node devolvió código cero al ejecutarse desde otra prueba Node.
- **Causa raíz:** Al heredar NODE_TEST_CONTEXT, el ejecutor detectó recursión, omitió los archivos y terminó con éxito.
- **Regla preventiva:** Excluir esa variable al iniciar un ejecutor independiente y exigir evidencia TAP de pruebas aprobadas sin omisiones antes de publicar el recibo.

### [2026-12-19] L-051 [harness] Paridad de aserciones entre runtimes
- **Síntoma:** Coincidieron las 468 llamadas a expect del harness, pero tres controles dieron resultados distintos.
- **Causa raíz:** Los comparadores parciales de arrays, la coerción numérica y las propiedades con valor undefined tenían semánticas distintas en el adaptador y en Bun.
- **Regla preventiva:** Comparar aceptación y rechazo por operación con Bun como referencia y distinguir los casos parametrizados por valor al comprobar la cobertura.

### [2026-12-19] L-050 [harness] Etiquetas de cierre en Windows
- **Síntoma:** Cuatro pruebas fallaron al no reconocer los campos de cierre.
- **Causa raíz:** Una edición leyó UTF-8 con la codificación local y alteró acentos y separadores en state.ts.
- **Regla preventiva:** Especificar UTF-8 para lectura y escritura y probar etiquetas acentuadas en ambos runtimes.

### [2026-12-19] L-049 [harness] Aislamiento de informes
- **Síntoma:** Falló la primera prueba de informes con Bun en un directorio temporal.
- **Causa raíz:** La prueba dependía de un programa intermedio con bun -e y no conservaba el diagnóstico del proceso. No se determinó el error exacto del primer intento.
- **Regla preventiva:** Invocar directamente usage.ts con el ejecutable de Bun de la prueba, entradas sintéticas y diagnóstico de fallo explícito.

### [2026-12-18] L-048 [harness] Turno completo sin entregable
- **Síntoma:** En GM02 faltaron el módulo SVG, las pruebas y la documentación en B en la segunda ronda y en A al reanudarla. La comprobación del paso 10 detectó el segundo caso de inmediato. Los pasos 12 y 13 devolvieron BLOCKED_TOOL y UNAVAILABLE respectivamente con salida cero y sin archivo.
- **Causa raíz:** El estado de finalización acredita el cierre del turno, sin comprobar la entrega. El paso 14 registró cuatro ejecuciones fallidas pese al cierre correcto de la CLI. Los pasos 15 y 16 registraron código −1 en la prueba aritmética tanto en el control como en un repositorio vacío. La causa de la ausencia de archivos sigue sin determinar.
- **Regla preventiva:** En GM02, ejecutar `benchmarks/gm02/submission.py` con la base y el ejercicio previstos al terminar cada intento, antes de lanzar el siguiente. Conservar el fallo y detener el piloto si falta la entrega.

### [2026-12-18] L-047 [harness] Preparación de GM02
- **Síntoma:** Dos entregas del candidato registraron EBADF durante la instalación dentro del turno medido.
- **Causa raíz:** La preparación bajo demanda incluyó el acceso al directorio temporal en el tiempo de solución. No se comprobó la equivalencia de ese acceso antes de medir.
- **Regla preventiva:** Preparar la instalación congelada y validar permisos en ambos entornos antes del inicio. Repetir los pares afectados con autorización.

### [2026-12-18] L-046 [harness] Consumo por turno en sesiones largas
- **Síntoma:** El contador acumulado excedió el consumo del turno en 10 de 14 turnos medibles.
- **Causa raíz:** El acumulado de hilo puede incluir peticiones anteriores al inicio del intervalo observado.
- **Regla preventiva:** Contrastar incrementos de petición con el total del turno y restar solo una base de hilo conocida. Mantener el contraste pendiente si falta esa base.

### [2026-12-18] L-045 [harness] Recibo anterior tras un fallo inicial
- **Síntoma:** Una comprobación fallida por un enlace roto al inicio podía dejar disponible el recibo de una ejecución anterior.
- **Causa raíz:** La invalidación ocurría después de validar el estado y calcular la huella.
- **Regla preventiva:** Invalidar el recibo si falla la inspección inicial y probar que ni un fallo ni un cambio de estado durante los comandos deja un éxito reutilizable.

### [2026-12-18] L-044 [harness] Resultados de intentos con varias peticiones
- **Síntoma:** Una petición sin veredicto volvía desconocido el recuento de fallos aunque otra del mismo intento registrara el fallo.
- **Causa raíz:** Se comprobaba la ausencia de resultados por fila antes de agrupar las peticiones por intento.
- **Regla preventiva:** Agrupar por intento dentro de la tarea y probar resultados parciales en ambos órdenes, con reintentos y veredicto final separados.

### [2026-12-18] L-043 [harness] Totales de peticiones del adaptador GM01
- **Síntoma:** La documentación repetía un total de 67 aunque los cuatro recuentos daban 69.
- **Causa raíz:** Se contrastaron las métricas por turno con el CSV, pero el total de peticiones se transcribió sin calcular la suma de los registros locales.
- **Regla preventiva:** Sumar programáticamente los recuentos por turno, distinguir peticiones de llamadas y comprobar los totales publicados contra la tabla.

### [2026-12-18] L-042 [harness] Procedencia de campos de telemetría
- **Síntoma:** La lectura estructurada rechazó los cuatro turnos GM01 al exigir model en la raíz del payload de sesión.
- **Causa raíz:** La búsqueda por nombre había aceptado un campo anidado. Los datos sintéticos suponían un modelo directo de sesión.
- **Regla preventiva:** Obtener el modelo de turn_context, contrastar cada petición y probar campos anidados engañosos, reordenación y registros incompletos antes de comparar con los datos autorizados.

### [2026-12-18] L-041 [harness] Comandos de hooks en copias aisladas
- **Síntoma:** `bun run harness:doctor` se detuvo en doctor.ts:79 con `Pre-hook configuration mismatch` aunque la suite pasó.
- **Causa raíz:** El diagnóstico espera un comando relativo y hooks.json fija las tres rutas a una máquina y un directorio.
- **Regla preventiva:** En H-012 comprobar el mismo contrato para pre, post y stop desde dos raíces distintas. Verificar aparte la ejecución real del cliente.

### [2026-12-14] L-040 [timing] Primer cuadro tras reanudar
- **Síntoma:** En Edge, al iniciar [2,6) sin cuenta, el primer ID desaparecía un cuadro y regresaba sin cambiar de recorrido.
- **Causa raíz:** El primer cuadro ya estaba en cola antes de fijar el ancla. Con ancla en 100 ms y lectura en 96 ms, el reloj extrapolaba hacia atrás y simulaba una entrada negativa.
- **Regla preventiva:** Limitar ese cuadro al inicio del segmento vigente y conservar el signo de la cuenta real. Probar marcas previas al ancla tras reanudar, buscar y cambiar de velocidad.

### [2026-12-14] L-039 [timing] Retorno después de cambiar de canción
- **Síntoma:** En dos vueltas de Mock Loop faltaban los ataques de retorno de Jingle Bells y Greensleeves al inyectar el instante programado.
- **Causa raíz:** Restar marcas de tiempo grandes y fraccionarias podía producir 15,999999999999988 negras al completar 16. La tolerancia solo tenía en cuenta la magnitud en negras.
- **Regla preventiva:** Sumar la precisión de las marcas de tiempo convertida a negras y la de la aritmética musical. Aplicar la tolerancia al final de la cuenta previa y a los retornos. Probar una lectura anterior y la emisión única de la ocurrencia en ambos límites.

### [2026-12-14] L-038 [timing] Retorno de bucle en posiciones fraccionarias
- **Síntoma:** Una lectura en el retorno podía omitir el ataque de la siguiente vuelta.
- **Causa raíz:** La resta del origen fraccionario dejaba el cociente justo por debajo de la vuelta entera.
- **Regla preventiva:** Usar el mismo límite para la posición y las ocurrencias. Probar lecturas antes, en y después del retorno.

### [2026-12-14] L-037 [timing] Índices opcionales en pruebas de transporte
- **Síntoma:** Las pruebas enfocadas pasaron, pero el check completo devolvió TS2769 en tres aserciones.
- **Causa raíz:** El acceso por índice producía un valor opcional y el comparador de un número exigía un número como argumento.
- **Regla preventiva:** Comprobar el elemento potencialmente ausente como valor observado y mantener como expectativa un valor definido para que la aserción también falle si falta el elemento.

### [2026-12-14] L-036 [harness] Catálogo de modelos desde PowerShell
- **Síntoma:** El primer lote de rutas devolvió «Unknown model» antes de seleccionar candidatos.
- **Causa raíz:** PowerShell entregó a Bun una cadena separada por espacios al pasar comas sin comillas.
- **Regla preventiva:** Entrecomillar la lista, aceptar ambos separadores y probar que se rechazan nombres desconocidos.

### [2026-12-14] L-035 [projection] Altura diatónica de la proyección
- **Síntoma:** La prueba de proyección esperaba la posición de Do para todas las notas de cada octava y Biome rechazaba el formato de esa línea.
- **Causa raíz:** Las dos ramas del cálculo del índice devolvían cero.
- **Regla preventiva:** Verificar la posición a partir de la letra escrita y la octava, independientemente de la función que proyecta MIDI al pentagrama.

### [2026-12-14] L-034 [rhythm] Compases de igual duración con distinta agrupación
- **Síntoma:** Una nota histórica de progreso describió Row, Row como 3/4 aunque la canción declara 6/8.
- **Causa raíz:** La descripción del ensayo no coincide con timeSignature. El valor beatsPerBar de tres negras es compartido por ambas métricas y no permite distinguirlas.
- **Regla preventiva:** Verificar la firma declarada y los instantes de acento además de la duración del bucle.

---

## Historial de Incidencias

### [2026-12-13] L-033 [playback] El staff quedaba a mitad de scroll al cambiar de canción en pausa
- **Síntoma:** con el Mock loop pausado, elegir otra canción dejaba el `translate3d` del staff en el pulso anterior (p. ej. `-746px` con Row, Row) mientras el reloj ya estaba en 0; al dar Play saltaba.
- **Causa raíz:** el reinicio del reloj vivía en un `$effect` del padre que lee `highwaySong`, y el `$effect` del hijo (`RhythmNotationView`) que aplica la transformación podía ejecutarse antes, leyendo el pulso viejo; como el pulso no es estado Svelte, nada volvía a repintar.
- **Regla preventiva:** reiniciar el reloj de forma síncrona en el handler que cambia la canción (antes de que Svelte repinte el chart) y no depender del orden de efectos padre/hijo para fijar una posición de transporte.

### [2026-12-13] L-032 [svelte] `svelte-check` marca selectores usados solo por `classList`
- **Síntoma:** `.neck-note.revealed` y `.neck-note.active .neck-note-dot` aparecieron como `css_unused_selector` en `SongFretboard.svelte` aunque el RAF los añadía en tiempo de ejecución.
- **Causa raíz:** el compilador de Svelte solo ve las clases escritas en el markup; las que añade `classList.toggle` después del montaje le resultan invisibles.
- **Regla preventiva:** envolver esas reglas en `:global(...)` (o declarar la clase en el markup y alternarla) y confirmar `svelte-check` sin warnings tras cada componente que manipule clases desde un RAF.

### [2026-12-13] L-031 [playback] Alinear playhead y notas exige transformar, no hacer scroll
- **Síntoma:** el auto-follow con `scrollLeft` dejaba la nota del pulso actual desplazada respecto a la línea fija debido al redondeo entero del scroll y al clamping al final del chart.
- **Causa raíz:** `scrollLeft` es un entero device-pixel y el navegador lo limita a `scrollWidth - clientWidth`; no puede expresar una posición fraccional exacta del pulso.
- **Regla preventiva:** para un playhead fijo, mover el contenido con `translate3d(-beat · anchoPorPulso, 0, 0)` y clipear el contenedor; reservar `scrollLeft` para visores independientes sin reloj.

### [2026-12-13] L-030 [fretboard] `each_key_duplicate` al pintar notas repetidas en el mástil
- **Síntoma:** al abrir `Staff + Fret` con Amazing Grace, Svelte lanzaba en consola `each_key_duplicate` («Keyed each block has duplicate key `4-1`») y `FretboardDiagram` dejaba de actualizarse.
- **Causa raíz:** la key del `{#each visibleNotes}` era solo `` `${note.string}-${note.fret}` ``; una melodía puede repetir la misma cuerda y traste dentro de un compás (o entre compases al cambiar de barra), por lo que dos notas del array compartían key.
- **Regla preventiva:** cuando la fuente es material musical (notas repetidas, acordes con unísonos), incluir el índice en la key del block (`string-fret-index`) o deduplicar antes de renderizar; validar cada modo nuevo en Chrome y revisar `CONSOLE_ERRORS` de la captura, no solo el DOM.

### [2026-12-13] L-029 [rhythm] La anacrusa duplicaba el count «1» en el staff rítmico
- **Síntoma:** en `Greensleeves` (6/8, pickup de 0.5) y `Amazing Grace` (3/4, pickup de 1), el chart mostraba dos «1» seguidos: uno bajo la nota de anacrusa y otro al inicio del compás 1.
- **Causa raíz:** `songRhythmChart` numeraba los pulsos de pickup desde 1 (`index + 1`), en vez de tratarlos como la cola del compás anterior; el chart dibuja los counts por posición absoluta, así que ambos caían en beats distintos pero con la misma etiqueta.
- **Regla preventiva:** numerar la anacrusa con los counts finales del compás (`pulsesPerBar - pickupPulses + 1`) y cubrirlo con un test que compare `counts[0].text` en 3/4 y 6/8.

### [2026-12-13] L-028 [notation] Blancas y redondas se dibujaban como negras rellenas
- **Síntoma:** al proyectar canciones al staff rítmico, las notas de 2, 3 y 4 pulsos (`Amazing Grace`, `Jingle Bells`) conservaban la cabeza rellena y el tallo de una negra; la redonda final de `Jingle Bells` parecía una negra sin puntillo.
- **Causa raíz:** el snippet `rhythmEventGlyph` solo se había usado con valores 4/8/16 del espécimen fijo, así que dibujaba siempre `fill: var(--text-primary)` y el tallo sin mirar `event.value`; los charts de canción introdujeron valores 1 y 2.
- **Regla preventiva:** derivar la silueta del glifo del valor (`value <= 2` deja la cabeza hueca y `value === 1` omite el tallo) y contar `.note-head.open` y `.note-stem` en una captura de `Jingle Bells` para confirmar la redonda sin tallo.

### [2026-12-13] L-027 [testing] Test de texto fijo contra una plantilla Svelte dinámica
- **Síntoma:** `bun test` falló en `previews standalone rhythm and TAB notation specimens in rhythm` porque esperaba `"92 BPM"` y el componente pasó a `{chart ? chart.bpm : 92} BPM`.
- **Causa raíz:** la aserción comprobaba el texto renderizado final en el código fuente; al convertir el tempo en expresión condicional, la cadena literal ya no existe aunque el DOM siga mostrando `92 BPM` en el espécimen.
- **Regla preventiva:** en tests que leen `.svelte` como texto, afirmar la expresión estable (`chart ? chart.bpm : 92`) o un fragmento semántico (`BPM`), no el resultado concatenado de una plantilla.

### [2026-12-13] L-026 [testing] Material de referencia externo rompe `bun run check`
- **Síntoma:** `bun run check` falló con 21 errores de Biome (`useSingleVarDeclarator`, `noForEach`, `useTemplate`, `useOptionalChain`) todos dentro de `docs/examples/NotationViewAid/notation-engine.js`, un archivo de referencia copiado al proyecto para analizarlo, no código de la app.
- **Causa raíz:** `biome.json` solo ignoraba `dist`, `node_modules` y `.svelte-kit`; al ser `docs/examples` material de terceros sin Biome aplicado, el lint global lo trató como código propio y tumbó el check completo.
- **Regla preventiva:** mantener los ejemplos y referencias externas fuera del lint (`"files": { "ignore": [..., "docs/examples"] }`) y, antes de copiar material de terceros al repo, decidir su carpeta de exclusión en el mismo commit.

### [2026-12-11] L-025 [tokens] Regex de hex confundido con etiquetas de bloque Svelte
- **Síntoma:** el test que prohíbe colores hex crudos en `RhythmNotationView.svelte` falló aunque el componente solo usaba `var(--token)`; el mensaje mostraba el archivo completo como «coincidencia».
- **Causa raíz:** el patrón `/#[0-9a-f]{3,8}/i` encontraba `#eac` dentro de la etiqueta `{#each ...}` de Svelte, porque `e`, `a` y `c` son dígitos hexadecimales válidos.
- **Regla preventiva:** anclar la comprobación con un límite de palabra (`/#[0-9a-f]{3,8}\b/i`) o validar grupos completos de 3/6/8 dígitos; al auditar plantillas Svelte, recordar que `{#if}`, `{#each}` y `{#each}` contienen `#` y letras hex.

### [2026-12-11] L-024 [notation] Marcas de articulación sobre el eje del tallo
- **Síntoma:** en `MusicSymbolsLexicon` el acento `>` y el punto de staccato caían sobre el tallo del slash, por lo que se leían como parte de la nota en vez de como articulaciones independientes.
- **Causa raíz:** ambos se centraron en la misma `x` que el tallo y en una `y` intermedia entre la cabeza y el extremo del tallo; el glifo y el punto compartían el eje vertical del símbolo base.
- **Regla preventiva:** colocar el acento por encima del extremo superior del tallo y el staccato por debajo de la cabeza (nunca sobre el eje del tallo), y confirmarlo con una captura aislada de la tarjeta.

### [2026-12-11] L-023 [ui] Escala desigual entre tarjetas emparejadas y tarjetas de un solo símbolo
- **Síntoma:** en `MusicSymbolsLexicon` las notas de los grupos A–D se veían al doble de tamaño en las tarjetas con un único SVG (puntillo, tresillo) que en las tarjetas que emparejan nota + silencio; además la fila quedaba más alta y rompía el ritmo visual del grid.
- **Causa raíz:** el ancho del SVG se resolvía con `width: 100%` del contenedor: en una tarjeta emparejada cada figura ocupa media tarjeta (~110 px), mientras que una figura suelta ocupa los 240 px completos, aunque ambas compartan el mismo `viewBox` de 150 × 84.
- **Regla preventiva:** al mezclar figuras emparejadas y sueltas en un mismo grid, fijar el ancho de la figura suelta al de una figura emparejada (`.lex-card.single .lex-svg { width: min(100%, 112px) }`) y comprobar la altura de fila en una captura; un `viewBox` común no garantiza escala común si el ancho CSS depende del contenedor.

### [2026-12-11] L-022 [notation] Índice de cuerdas invertido en un espécimen de TAB
- **Síntoma:** las notas de `TabNotationView` aparecían una cuerda por encima de lo previsto (por ejemplo, el arpegio de Am7 empezaba en Si en vez de La) y los tintes de grado no coincidían con los acordes mostrados.
- **Causa raíz:** la convención del proyecto es `0 = E grave … 5 = e aguda`, con la línea superior del TAB en `string 5`, pero los datos se escribieron asumiendo `4 = A`; además la geometría usa `TAB_TOP + (5 - string) * gap`, así que un índice equivocado desplaza la nota y su grado.
- **Regla preventiva:** derivar siempre la línea de TAB como `tabLineY(string) = TAB_TOP + (5 - string) * TAB_GAP`, escribir las notas con la tabla `0 E · 1 A · 2 D · 3 G · 4 B · 5 e` a la vista y validar el resultado con una captura que muestre la nota, el nombre de cuerda y el grado juntos.

### [2026-12-09] L-021 [notation] Texto SVG recortado por un `viewBox` corto
- **Síntoma:** la lectura de cents del `TunerGauge` (`-12¢`, `+4¢`) aparecía cortada por la mitad en la captura headless y se solapaba con el pie de la tarjeta.
- **Causa raíz:** el `viewBox` medía `240×140` y el texto se dibujaba en `CY + 34 = 146`, fuera del área visible del SVG; el tamaño se validó con `svelte-check` porque no detecta clipping visual.
- **Regla preventiva:** al añadir texto SVG, calcular `y + font-size + descent` antes de fijar el `viewBox`; verificar cada primitiva nueva con una captura headless por elemento, no solo con la página completa.

### [2026-12-09] L-020 [notation] Barra de compás encima de la nota que inicia el compás
- **Síntoma:** en `StaffNotationView` la barra del compás 2 atravesaba la cabeza de la nota A4 (TAB 5) y el conjunto nota/pluma/barra parecía un símbolo duplicado.
- **Causa raíz:** los eventos y las barras usaban la misma fórmula `startX + beat * slotWidth`; un evento que empieza justo en el pulso 4 quedaba en la misma coordenada X que la barra.
- **Regla preventiva:** separar la barra del siguiente evento con un gutter (`STAFF_BARLINE_GUTTER = 9`) y mantener la barra final después del contenido; validar la alineación pentagrama/TAB con una captura aislada del SVG.

### [2026-12-07] L-019 [theory] Fixtures de teoría escritos «de memoria»
- **Síntoma:** `bun test` falló en `harmony.test.ts` (grados 4 y 5 de B mayor) y en `technique.test.ts` (pentatónica menor sobre la sexta cuerda): se esperaban las notas de Do mayor y de la cuerda A aunque la entrada era Si mayor y Mi grave.
- **Causa raíz:** Las expectativas se escribieron a partir de una tonalidad/cuerda asumida en lugar de calcularlas desde el mismo `diatonicHarmony(key)` y el `openMidi` recibido por `singleStringIntervals`.
- **Regla preventiva:** Derivar los valores esperados del mismo input teórico (o pasar el input que corresponde a la expectativa) y cubrir transposiciones y cuerdas alternas antes de dar una primitiva por terminada.

### [2026-12-07] L-018 [svelte] Prop capturada al inicializar un componente Svelte 5
- **Síntoma:** `svelte-check` avisó `state_referenced_locally` en `SelfRecordingEvaluator` porque `const CHECKED = checklist.filter(...)` solo leía el valor inicial de la prop.
- **Causa raíz:** En Runes, una expresión `const` se evalúa una vez; los props reactivos deben leerse dentro de `$derived`.
- **Regla preventiva:** Todo cálculo sobre props que pueda cambiar usa `$derived`/`$derived.by`; ningún `const` de nivel superior consume props reactivas.

### [2026-12-04] L-017 [highway] La etiqueta del acorde se desplazaba con el bloque
- **Síntoma:** En el mock loop la «G» pequeña viajaba pegada al bloque de tres trastes, por lo que el nombre se movía de derecha a izquierda junto al acorde.
- **Causa raíz:** La etiqueta se pintaba dentro de `drawChordSlab`, usando el lateral del bloque como posición; cualquier scroll del bloque desplazaba el texto.
- **Regla preventiva:** La información de estado (nombre del acorde) se ancla al centro del canvas con geometría pura (`chordLabelBox`: 3/5 de altura, 10 % de padding) y se dibuja una sola vez por frame; el bloque que viaja no debe contener su propia etiqueta (`showLabel: false`).

### [2026-12-04] L-016 [highway] Centro vs. inicio en el bloque de acorde, y rejilla solapada en las píldoras
- **Síntoma:** El bloque de acorde empezaba a media celda de distancia del alambre divisorio, y las píldoras specimen tenían ocho alambres de fondo que se solapaban con los dos alambres de su celda.
- **Causa raíz:** `ChordSlabOptions.travel` está documentado como centro pero `drawChordSlab` lo pasaba a `projectTravelRange` como inicio; y el modo `pill` llamaba a `drawFretboardPlane` con la rejilla completa además de sus dos alambres de celda.
- **Regla preventiva:** Normalizar centro ↔ inicio en el límite del módulo (`travel - length/2`) y comprobarlo con una prueba que exija que el inicio sea un número entero de celdas; cuando una primitiva aporta su propia delimitación, desactivar la rejilla genérica (`showFretWires: false`).

### [2026-12-04] L-015 [highway] Los alambres no acompañaban el scroll del highway
- **Síntoma:** En el modo `scene`, notas y bloques se desplazaban pero las líneas de traste permanecían fijas; el patrón `[fret] [space] [note] [small space] [fret]` se rompía en cuanto empezaba la animación.
- **Causa raíz:** `drawFretWires` y la textura de las cuerdas llamaban a `projectTravelPoint` con `scroll = 0` literal, mientras notas y acordes usaban el offset animado.
- **Regla preventiva:** Todo elemento anclado al eje de viaje (alambres, texturas, notas, bloques) debe recibir el mismo `scroll` de la escena; verificarlo con dos capturas separadas en el tiempo, no sólo con una imagen estática.

### [2026-12-04] L-014 [highway] Los bloques de acorde se solapaban al cerrar el bucle horizontal
- **Síntoma:** Al repartir seis acordes en un bucle de nueve celdas, los bloques se dibujaron contiguos y taparon el fretboard oscuro; además las notas no quedaban entre dos alambres sino desplazadas media celda.
- **Causa raíz:** La separación de seis celdas tiene `gcd(6, 9) = 3`, por lo que sólo había tres posiciones distintas (tres celdas entre bloques) y cada bloque medía cuatro; el patrón de alambres empezaba en `-span/2` (media celda) mientras las notas usaban múltiplos enteros del paso de celda.
- **Regla preventiva:** Calcular cuántos bloques caben realmente en `travelSpan` (longitud + hueco ≤ periodo) antes de generar el mock, y derivar alambres y notas de la misma función `fretWireTravel` / paso de celda; verificarlo con `tests/highway-mock.test.ts`.

### [2026-12-04] L-013 [highway] Etiquetas de canvas dentro del contenedor en vez de un gutter DOM
- **Síntoma:** Las letras de las cuerda se pintaban dentro del canvas, pegadas al borde izquierdo del fretboard, en lugar de mostrarse como una columna externa alineada con cada línea.
- **Causa raíz:** `drawFretboardPlane` dibujaba las etiquetas con `fillText`, de modo que formaban parte de la imagen renderizada y no podían disponerse como `letras | contenedor | contenido`.
- **Regla preventiva:** El texto de la UI (nombres de cuerda, leyendas) vive en el DOM, fuera del `<canvas>`; posicionarlo con la misma matemática de proyección pura (porcentaje de `row.y / height`) para conservar la alineación, y ofrecer `showStringNames`/`stringNames` como props.

### [2026-12-04] L-012 [highway] El plano del highway dejaba huecos en los bordes y las notas flotaban sobre la cuerda
- **Síntoma:** En los especímenes 3D el trapezio del fretboard quedaba inset respecto al canvas y la píldora se dibujaba por encima de la línea de la cuerda en vez de centrada sobre ella.
- **Causa raíz:** `nearHalfWidth`/`farHalfWidth` ajustados para que el borde lejano cupiera justo en el viewport, y `drawNotePill` situaba la cara superior con `y - extrusion - height`, dejando la sombra en la cuerda y el cuerpo desplazado.
- **Regla preventiva:** Para un highway en perspectiva, dibujar el plano con overscan (más ancho que el contenedor) y dejar que el canvas recorte, manteniendo la convergencia con `farHalfWidth < nearHalfWidth`; centrar cada píldora en la cuerda con `y - extrusion/2 - height/2` y comprobarlo con captura real.

### [2026-12-04] L-011 [highway] El eje de movimiento y la curva de perspectiva no coincidían con la imagen de referencia
- **Síntoma:** El primer prototipo 3D hacía viajar las notas en profundidad (eje `z`) hacia el horizonte, con las cuerdas cercanas apiñadas y los chevrones apuntando hacia arriba; la captura en `/uistyleguide` no se parecía al highway horizontal de la referencia.
- **Causa raíz:** Se implementó la proyección desde la semántica genérica de «carretera hacia el punto de fuga» sin contrastar antes el eje de scroll de la imagen (x, bucle horizontal), y `depthProgress` usaba una curva > 1 que comprimía las filas cercanas en vez de las lejanas. La dirección definitiva, corregida después por el usuario, es derecha → izquierda.
- **Regla preventiva:** Antes de escribir matemática de proyección, identificar en la imagen de referencia el eje de movimiento **y la dirección exacta del scroll**, y verificar con una captura real que las filas cercanas estén más separadas que las lejanas y que los patrones (chevrones, extrusión) apunten en la dirección correcta.

### [2026-12-04] L-010 [ui] Deriva entre las primitivas de `src/ui/components/` y el styleguide
- **Síntoma:** Una primitiva cambió sus props, variantes o tonos, pero `src/ui/StyleguideView.svelte` siguió mostrando la versión anterior, dejando estados sin revisar.
- **Causa raíz:** El styleguide se trató como una demo opcional y no como parte del contrato del componente; no existía una regla que atara ambos archivos en la misma tarea.
- **Regla preventiva:** Cualquier cambio de prop, variante o tono en `src/ui/components/` debe actualizar `StyleguideView.svelte` en la misma tarea; una primitiva sin representación completa en `?ui=preview` no se considera terminada.

### [2026-12-04] L-009 [css] El CSS global del App bloqueaba el scroll de una ruta independiente
- **Síntoma:** La página `/uistyleguide` se renderizaba, pero no permitía desplazarse aunque su contenido superaba el alto del viewport.
- **Causa raíz:** `App.svelte` declara `:global(html), :global(body){ overflow:hidden }` para anclar el tablero. `main.ts` importa `App.svelte` estáticamente para elegir qué montar, y Vite/Svelte inyectan su CSS aunque la app no se monte, por lo que el bloqueo también aplicaba al styleguide.
- **Regla preventiva:** No acotar el layout de un componente con reglas globales sobre `html`/`body`; condicionarlas al shell (`:has(.practice-app)`) o a una clase en `<html>`, y probar rutas independientes con contenido más alto que el viewport.

### [2026-12-04] L-008 [svelte] Biome espera el bloque script de Svelte sin indentación
- **Síntoma:** `bunx biome check` marcó los cinco componentes nuevos porque el contenido de `<script>` estaba indentado a dos espacios y el import de `MetricBar.svelte` no estaba ordenado.
- **Causa raíz:** En archivos `.svelte`, Biome formatea el bloque `<script>` al nivel de columna 0 (no como TypeScript dentro de un bloque) y aplica `organizeImports` también a esos imports.
- **Regla preventiva:** Escribir los bloques `<script lang="ts">` de Svelte sin indentación inicial y ejecutar `bunx biome check --write .` antes de las verificaciones finales.

### [2026-12-04] L-007 [svelte] Reemplazos de marcado y finales de línea en Svelte
- **Síntoma:** `bunx biome check` señaló diferencias de formato en `src/App.svelte` después de insertar marcado del medidor del micrófono.
- **Causa raíz:** El reemplazo dirigido reescribió el archivo con finales de línea distintos a los del resto del documento.
- **Regla preventiva:** Preservar la codificación y los finales de línea al modificar marcado dentro de líneas largas, y ejecutar Biome después de esos cambios.

### [2026-12-04] L-006 [css] Estilo sin uso al compactar el panel del micrófono
- **Síntoma:** `svelte-check` advirtió que `.mic-panel small` ya no coincidía con ningún elemento tras quitar el texto visible del panel.
- **Causa raíz:** Se reemplazó el marcado del estado y el nivel, pero quedó su regla CSS anterior.
- **Regla preventiva:** Al reemplazar un bloque de marcado, buscar y eliminar los selectores exclusivos del contenido retirado; mantener `svelte-check` sin advertencias.

### [2026-12-03] L-005 [testing] Las pruebas de cola no cubrían el estado compartido de la UI
- **Síntoma:** Las pruebas de append/preview pasaban, aunque Routine, Now y Up Next podían no actualizarse juntos desde los controles.
- **Causa raíz:** Se probaban funciones de cola aisladas, mientras la pantalla mantenía la cola y el índice actual en estados separados; no había una prueba del objeto de sesión usado por las vistas.
- **Regla preventiva:** Mantener una sola fuente de estado para la sesión, derivar de ella la cola actual y la vista previa, y añadir pruebas de transición para ese contrato antes de conectar controles.

### [2026-12-03] L-004 [css] El tablero excedía el alto y ancho de la ventana
- **Síntoma:** La vista de práctica mostraba barras de desplazamiento de página y algunos controles quedaban fuera del viewport.
- **Causa raíz:** El selector usaba `100vw` dentro de un contenedor con padding, y el canvas calculaba su alto solo desde el ancho aunque el layout tuviera espacio vertical limitado.
- **Regla preventiva:** En pantallas de práctica de una sola vista, limitar el shell al viewport, usar tracks `minmax(0, 1fr)` y dimensionar el canvas contra el área disponible.

### [2026-12-03] L-003 [persistence] La hidratación restauraba la cola inicial antigua
- **Síntoma:** Routine seguía mostrando ocho ejercicios de ejemplo y una adición rápida podía desaparecer al terminar la carga inicial.
- **Causa raíz:** La migración conocía solo una lista exacta de seis elementos y el callback de carga reemplazaba la cola reactiva sin comprobar si el usuario ya la había editado.
- **Regla preventiva:** Versionar migraciones de estado y probar tanto las colas heredadas reales como una edición hecha antes de completar la hidratación.

### [2026-12-02] L-002 [svelte] Marcado de fin en manejadores de arrastre Svelte
- **Síntoma:** `svelte-check` informó un error de análisis al rehacer las secciones arrastrables de la pantalla.
- **Causa raíz:** Un atributo `ondragend` quedó sin su llave de cierre antes de empezar el siguiente elemento.
- **Regla preventiva:** Al editar marcado Svelte compacto, revisar cada atributo con expresión y compilar enseguida; conservar `svelte-check` en cero errores y advertencias.

### [2026-12-02] L-001 [svelte] Controles de arrastre en secciones Svelte
- **Síntoma:** `svelte-check` rechazó una etiqueta de cierre tras cambiar el bloque del micrófono y luego avisó que los elementos con eventos de arrastre necesitan un rol accesible.
- **Causa raíz:** El cierre conservó el nombre de la etiqueta anterior y las secciones interactivas no exponían un grupo accesible apropiado.
- **Regla preventiva:** Al cambiar un contenedor semántico, revisar apertura y cierre juntos; añadir un rol apropiado a los contenedores con eventos de arrastre y mantener `svelte-check` en cero advertencias.
