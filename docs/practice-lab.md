# Practice Lab

Practice Lab es el reproductor principal en `/practice-lab`. La portada provisional `/` solo muestra «home». La interfaz anterior está disponible en `/classic`. El Mock Loop de `/uistyleguide` sigue disponible para comparar resultados.

Ode to Joy sigue la tablatura de referencia en Sol mayor, 4/4 y 120 BPM. Son 20 compases, 86 ataques y dos silencios de negra en los compases 8 y 20. La vuelta dura 40 segundos al 100 % sin cuenta previa. Empieza en la segunda cuerda al aire. Los acordes son referencias armónicas inferidas.

## Inventario y decisiones

| Origen | Funciones | Estado |
| --- | --- | --- |
| Práctica | Escalas, acordes, canciones, cola, electivas, importar y exportar | Las tres categorías y la cola proyectan la misma partitura en PracticeStage. El carril sigue disponible. |
| Práctica | Transporte, velocidad, bucles A/B, espera, referencia, metrónomo, batería, guitarra, entrada y tomas privadas | Mismo PracticePlayer. Falta validar sonido y dispositivos. |
| Mock Loop | TAB, notas, ambas, pentagrama solo, con TAB o con diapasón, capas y altura escrita | PracticeStage proyecta el mismo intervalo y reloj. Triplet admite evaluación monofónica. Los estudios polifónicos ofrecen respuesta en directo por grupo de notas. |
| Mock Loop | Escenarios de ataque | Simulación opcional en ajustes. Falta validar su aislamiento completo. Se conservan herramientas especializadas en el styleguide. |
| Sistema visual | Button, TextField, RhythmNotationView, HighwayCanvas y SongFretboard | Se reutilizan componentes y tokens. Faltan revisión de controles heredados, ayudas y aprobación visual. B2 sigue aislado. |

## Contrato para lecciones

`<App lab lesson={config} />` recibe `Lesson` de `src/ui/practice.ts`. Ejemplo de configuración reactiva

```ts
const config: Lesson = {
  preset: "lesson",
  views: ["tab", "staff-tab"],
  controls: { tempo: "disabled", timeline: "hidden" },
  hiddenLayers: ["lyrics"],
  locks: { view: "tab", speed: 75, layers: { lyrics: false } }
};
```

`controls` gestiona presentación y acceso. `hiddenLayers` oculta selectores. `locks` fija valores sin sustituir preferencias. `songId` permite elegir material del repertorio. Se conserva Pausa durante la reproducción. Las ayudas usan identificadores como `Transport.PlayPause` y `Stage.Staff` para comunicar incidencias por sección.

## Copiar identificadores

En `/practice-lab`, el clic principal del ratón copia el texto de la ayuda anterior a la acción, incluso sin esperar a que aparezca. Cada clic sustituye el contenido del portapapeles. Los selectores nativos y controles deshabilitados lo intentan al pulsar. La acción habitual del control se conserva. Si el navegador deniega la escritura, aparece «Copy blocked» con el texto. El teclado y la entrada táctil no activan la copia.

## Entrada en directo

`Audio.Level` mide intensidad. `Audio.Detection` muestra la altura y el modo. `Stage.InputFeedback` superpone el resultado a la vista activa. Con clic o retardo desconocido se puede comparar la altura sin puntuar el tiempo. Con batería o guitarra de acompañamiento se muestra la señal sin atribuirla al intérprete. Una lectura ambigua o fuera de la ventana no se considera una nota incorrecta.

Para evaluar el tiempo, usar Settings → Measure delay o introducir el retardo de ida y vuelta medido y silenciar clic, guitarra y batería. En modo temporizado, el aviso de omisión espera la ventana de ataque, el retardo y un margen de análisis. Es informativo y no modifica la puntuación. La espera permite comparar altura sin puntuar tiempo.

Chrome con un flujo sintético generó E4 y G4 sobre un objetivo E4. Se observaron coincidencia y discrepancia con clic, retraso y omisión en modo temporizado, y limpieza al desconectar. Un ataque de prueba produjo una lectura incierta aunque el medidor posterior mostró E4. El tono sostenido no sustituye al ataque para puntuar. Falta la comprobación con instrumento real.

## Estados de las notas

En `Stage.Highway` cada resultado identifica el ataque escrito y la vuelta. Al acertar, la cara se vuelve verde y la nota se hunde durante 90 ms, se mantiene hasta 520 ms y vuelve a su altura inicial a los 800 ms. Una altura incorrecta usa rojo y bisel ámbar al 85 %. Sin acierto detectado, la nota conserva su color y pasa a `Ghost` al 45 % en 180 ms tras la ventana de respuesta. Esto se aplica desde la primera nota de práctica, sin penalizar el silencio ni convertir las lecturas dudosas en errores. Con movimiento reducido el estado cambia sin animación. Reiniciar, buscar o cambiar de vuelta limpia las marcas.

La línea y la bola se dibujan sobre las notas y las técnicas. La etiqueta del styleguide muestra `EARLY` o `LATE` con el desfase, o `MISS` al fallar. Los aciertos a tiempo solo se vuelven verdes. En modo de simulación los desfases son sintéticos. La entrada sin retardo medido no recibe juicios de tiempo.

En canciones monofónicas, una altura fiable del micrófono puede recuperar la nota anterior o anticipar la siguiente aunque la actual siga pendiente. Se elige la posición libre de esa altura más cercana en ±0,45 pulsos, dentro del intervalo y la vuelta. Al repetir, un ataque fiable de la primera altura hasta 0,45 pulsos antes del límite puede asignarse a la vuelta entrante. Se conserva el desfase negativo aunque el análisis termine después del cambio de vuelta. Se respeta el silencio inicial y se prioriza una posición de la misma altura igual de cercana o más cercana en la vuelta anterior. Los toques siguen el orden escrito. El silencio se marca Ghost al vencer la nota, con margen para la captura.

Para repetir una altura se exigen ataques separados al menos 150 ms. Al final de la cuenta solo se admite la primera nota correcta hasta 100 ms antes, dentro de la ventana normal. Una coincidencia tardía fuera de la ventana puede iluminarse sin crédito temporal.

La línea de ataque, la bola y el cursor del pentagrama combinado se sitúan al 25 % del ancho del escenario, incluidas las etiquetas de cuerdas. Se comprobó en Chrome a 390, 667, 1152 y 1440 px de ancho.

En Chrome se verificaron la pulsación por toque, el color al inyectar E4 y G4, una omisión después del toque y el reinicio de marcas en un bucle de una negra. Para los acordes y técnicas de Touch & Tone se comprobaron los estados con simulación, sin evaluar la interpretación real de esas técnicas.

## ChordSlab Liquid Chevron

El styleguide, Mock Loop y Practice Lab comparten `drawChordSlab`. Las tres variantes conservan el inicio y la duración de cada ataque. El estado visual nunca cambia la geometría.

- `FullChordSlab` muestra una cápsula cerrada con trastes, una flecha y el nombre ajustado a su columna. Las exclusiones externas quedan fuera del bloque.
- `ContinuationChordSlab` conserva la flecha centrada y los signos propios del ataque, como PM. Exige una posición idéntica y contigua con contexto visible. Al cambiar de posición, intercalar notas o silencios, buscar otra entrada o empezar una vuelta, se recuperan las instrucciones.
- `MutedStrumSlab` centra una cruz por cuerda y reserva el lateral para la dirección. El apagado con la palma en un acorde con altura conserva su posición.

Los chevrones líquidos son curvas Bézier anchas recortadas a la slab con la zona central de lectura protegida; bajan en downstrum y suben en upstrum. En escenas la fase sale del reloj de reproducción compartido (ciclo de 2 pulsos); en las muestras se usa un reloj de demostración. `prefers-reduced-motion` detiene el flujo y las slabs Ghosted permanecen estáticas.

[Comparación visual](chord-slab-evidence/README.md). Las pruebas de geometría, dirección, contexto, repeticiones y estados se encuentran en `tests/chord-slab.test.ts` y `tests/mock-loop-grid.test.ts`. Pendientes aprobación visual, teléfono físico y medición sostenida de 60 fps.

## Evidencia y pendientes

Chrome sin interfaz y silenciado. En pruebas incrementales se montaron 9 canciones por 7 vistas. Enter inició y pausó sin perder el foco tras cambiar de vista. Se comprobaron 667x375, 844x390, 390x844 y 1152x720 con pentagrama y TAB sin desbordamiento de documento. Una prueba de propiedades en caliente cambió de pentagrama a pentagrama con TAB y de 90 a 115 BPM sin salir de reproducción. No equivale a validación de rendimiento, sincronía acústica, tacto o aprobación visual.

L-053 resuelto. La proyección se declara antes de los derivados y las pruebas comprueban los contratos de lectura de cada vista. La matriz dirigida de nueve archivos pasó 81 pruebas con 4968 aserciones.

Se comprobaron el intervalo A/B entre 1 y 3, el cambio de unidad a negra con puntillo, la referencia tonal y el modo de color. El puntero y la pulsación larga emulada mostraron la ayuda de Play sin activarlo. La simulación tardía indicó 50 ms, retiró la entrada por toque y la restauró al salir. La guía de técnicas inició la reproducción desde el ataque elegido y se cargaron las 18 muestras locales. Chrome estaba silenciado.

Quedan pendientes la escucha y el micrófono reales, la legibilidad en teléfono, la medición sostenida y la aprobación visual. Los controles experimentales de cámara y transiciones siguen en el styleguide. Conservar las implementaciones anteriores hasta confirmar paridad y obtener aprobación visual.

## Respuesta de los estudios

Conecta el micrófono y silencia la guitarra de referencia y la batería. El selector indica qué se escucha. Con clic o sin retardo medido se compara la altura. Para evaluar el tiempo, apaga también el clic e introduce o mide el retardo.

- **Triplet** usa la evaluación de melodías, con espera, informe y un único ataque para la ligadura.
- **Ember Steps** muestra notas, cambios de altura ligados y grupos de tonos de acordes completos y de potencia.
- **Touch & Tone** compara tonos de acordes y cambios de altura. Para slide y bend busca un paso intermedio y la llegada al destino. En golpes apagados comprueba solo el ataque rítmico.
- **Seconds & voices** busca ambas alturas simultáneas en sus octavas escritas y agrupa las notas de cada rasgueo.
- **Common Ground** mantiene 32 compases en 4/4. Empieza a 60 BPM y permite subir manualmente hasta el objetivo de 100. Cambiar el patrón conserva el tempo elegido y reinicia el ejercicio.

Los estudios polifónicos y los acordes de práctica libre dan indicaciones y marcas en directo sin puntuación global, modo de espera ni evaluación por toque. Los picos espectrales pueden confundirse con armónicos. Una coincidencia no certifica digitación, dirección, silenciado ni independencia de las voces. Pendiente de validación con guitarra real.

### Partitura y evaluación compartidas

En la auditoría, Scale y Chord modificaban el selector de la cola. Solo las canciones abrían PracticeStage. Ahora raíz, escala, rango y calidad actualizan directamente la partitura. El botón + añade la selección a la rutina. El ensayo libre no escribe progreso en la cola. Los ejercicios cargados desde Routine conservan su evaluación original, incluida una sola comparación de croma por acorde, la espera y la repetición espaciada.

El generador conserva posiciones, tiempos, silencios y grados de la escala. Los rasgueos de una misma posición temporal forman un ataque con varias voces. La presencia de voces simultáneas, gestos o rasgueos determina el uso del analizador de estudios. Para la práctica libre y los estudios se contrasta la fórmula con la posición escrita y los MIDI de sus cuerdas. El C7 abierto permite omitir la quinta. Si todos los tonos forman también otro acorde más amplio, como Em frente a E5, la lectura queda incierta.

La capacidad experimental cubre ocho familias en doce raíces. Las posiciones incoherentes o de fórmula desconocida reciben guía sin juicio armónico ni calibración. Los niveles de soporte y validación quedan reservados hasta disponer de evidencia acústica. El informe de diagnóstico opcional incluye acorde, capacidad cuando hay análisis, patrón del estudio, tempo y velocidad iniciales.

### Objetivos de rasgueo

Settings → Chord goal se guarda localmente y se desactiva cuando el ejercicio no contiene rasgueos. La práctica de base parte de «You can participate in music». Common Ground conserva la partitura y admite fragmentos A/B a 0,75×. Alternar acordes con melodías y técnicas sigue siendo un objetivo distinto.

- Foundation reconoce el rasgueo con margen de ±350 ms. No exige identidad armónica.
- Developing, la opción inicial, admite ±200 ms y reconoce dos tonos distintos en una misma lectura parcial sin tonos ajenos.
- Mastery pide coincidencia armónica a ±100 ms. La práctica guiada no califica la armonía.

Con tiempo medido, las indicaciones ‹ Early y Late › señalan la desviación. La ventana para asociar un ataque se amplía en acordes largos de Foundation y Developing sin convertir un ataque tardío en puntual. En monitor, el verde confirma el rasgueo en Foundation o el objetivo armónico en Developing y Mastery. No se acredita precisión temporal. Los objetivos no alteran la cola ni la puntuación. Solo se utiliza coral en la evaluación armónica si dos espectros del mismo ataque confirman una misma tríada mayor o menor incompatible sin tonos comunes con el objetivo.

En el Highway, un rasgueo repetido conserva la flecha al salir de pantalla el acorde anterior. La entrada a la vista, el salto y la nueva vuelta restablecen las instrucciones cuando falta contexto. La cuenta admite el primer rasgueo dentro del margen de cada objetivo con un límite de 0,45 pulsos.

El diagnóstico v2 distingue la marca visible (`mark`), el objetivo (`goalMet`) y la coincidencia acústica (`matched`). Anota cambios de tempo y velocidad en `changes`. Un ataque posterior sin otro objetivo puede registrarse como `after-window` sin conceder acierto. En la lectura sostenida, `registers` conserva la intensidad relativa de las alturas escritas y sus octavas. En E5, B3 por sí solo no confirma B2.

Dos ventanas consecutivas con tramas sin señal utilizable avisan de revisar el micrófono. El informe incluye el pico RMS, el umbral, las tramas con nivel excesivo y el ataque previo entre objetivos si lo hubo. Son indicios, no una identificación de la causa. No se incluye audio.

### Validación con Common Ground

Elige Song → Common Ground → One downstroke. Usa los bucles A/B para repetir una sección. Compara ejecuciones esperadas, silencios y sustituciones deliberadas con el mismo tempo y entrada. Los otros patrones permiten dos o cuatro ataques, alternancia, acentos apagados y un patrón sincopado. En Mock Loop se compara la versión inicial.

| Compases | Material |
| --- | --- |
| 1–8 | Em Em Am Am C C G G |
| 9–16 | D Dsus2 Dsus4 D A Am A7 Am |
| 17–24 | E5 E5 G5 G5 A5 A5 F F |
| 25–32 | Cmaj7 Am7 Dm7 G7 C F G7 C |

Simulación local con senoidales sostenidas de 8192 muestras a 44,1 y 48 kHz. Las 17 posiciones se distinguieron entre sí en ambas frecuencias. Con 4096 muestras a 48 kHz, G y G7 perdieron la quinta en la primera lectura. Queda por medir con guitarra y micrófono reales. La comprobación en Chrome de las vistas y el transporte no implica aprobación visual ni medición de rendimiento.

### Segunda comprobación de rasgueos

Si la primera lectura de un acorde escrito queda incompleta, el analizador puede comprobar el último bloque disponible dentro de los 150 ms del ataque original. La segunda extracción usa 20 cents. Ambas lecturas se juzgan por separado con la misma regla. Se requieren todas las clases de altura escritas. Se admite una sola clase una octava por encima del registro escrito con dos clases confirmadas en su registro, sin tonos ajenos, sin fuente observada 19 semitonos por debajo y sin duplicación escrita de esa quinta. Si la quinta superior puede proceder del tercer armónico y también hay una quinta inferior escrita, se exige la inferior. La pausa, el silencio o la pérdida de muestras invalidan la comprobación. El tiempo se atribuye al ataque inicial. En el JSON, `rechecked` indica la segunda comprobación, `initialPeaks` conserva la primera lectura y `peaks` la segunda.

En estudios mixtos, una lectura adicional de 8192 muestras a partir de 330 ms del ataque puede recuperar un acorde no confirmado mientras dure el evento. Un ataque nuevo, silencio, saturación, discontinuidad o cambio de evento invalida esta lectura. Se exigen las clases en un único espectro, con apoyo de octava para fundamentales débiles. Una coincidencia tardía conserva el tiempo inicial y actualiza la observación con `chordEvidence.source` igual a `sustain` y `sustainPeaks`. La lectura de ataque y su segunda comprobación se conservan. La tercera lectura no certifica la posición física de los dedos.

Prueba local en Chrome a 48 kHz con mezclas de muestras de acero y nailon de Em, C, G5 y F en ambas direcciones. Dos series de cinco duraciones de rasgueo (0–140 ms), la segunda desplazada 512 muestras. Con acordes completos se pasó de 130 a 137 coincidencias de 160. Al omitir una clase de altura (segunda cuerda tocada en el orden grave-agudo en la primera serie, primera en la segunda), hubo 26 falsos positivos de 160 antes y después. Son mezclas controladas sin micrófono. Falta contrastar la respuesta acústica real.

## Afinador y sensibilidad

La aguja sigue visible incluso con el micrófono apagado. Cuando no hay una altura fiable, la aguja gris se acorta y su longitud sigue el nivel de entrada. Solo una altura fiable controla el ángulo y la indicación de afinación. El arco termina en ±50 cents, pero el texto conserva la desviación real.

El perfil conserva por cuerda las medianas de nivel, ruido, desviación y relación de los armónicos segundo y tercero con la fundamental. Level only indica un nivel anterior sin perfil acústico. Por ahora solo la relación del segundo armónico refuerza la búsqueda de fundamentales débiles. Las desviaciones no cambian la afinación objetivo.

**Tuner** pausa la práctica sin puntuar. Si el micrófono está desconectado, pulsa **Start microphone** y guarda silencio dos segundos. Selecciona un perfil o un tipo de guitarra para iniciar uno nuevo. El tipo identifica el instrumento. La sensibilidad se aprende del audio. Al completar la primera cuerda se crea My guitar como perfil predeterminado de la entrada. Add permite crearlo antes y Edit cambia nombre y tipo. Usa Auto o fija una cuerda al aire en afinación estándar (A4 = 440 Hz). Para afinar sin cambiar la sensibilidad, desmarca **Learn string response while tuning**.

Pulsa cada cuerda afinada tres veces con fuerza normal y deja que se estabilice entre ataques. Puedes empezar solo por E4. **Done** cierra el micrófono si lo activaste desde el afinador. **Reset strings** borra los niveles y la respuesta de las cuerdas del perfil seleccionado, conservando los acordes. Los niveles y la selección se guardan en IndexedDB por entrada local, sin audio ni exportación. Si falta el identificador de entrada o falla el almacenamiento, mantén conectado el micrófono de práctica para conservar los niveles durante la conexión.

Chrome con audio sintético verificó tres ataques suaves de E4 y tres de E2 sin silencio completo, la recuperación al reconectar y el cierre de la pista. Falta probar cuerdas reales de distintos materiales.

## Medir el retardo

En pausa y con el micrófono conectado, usa **Settings → Measure delay**. Mantén la sala en silencio y deja que el micrófono oiga los altavoces durante tres tonos breves. Si la señal falla o las tres estimaciones difieren más de 8 ms, se conserva el campo anterior. Con auriculares o entrada directa puede no haber retorno. En ese caso, usa un valor medido externamente o deja el campo vacío. Repite al cambiar la ruta de audio. Comprueba que el modo indique Timed antes de iniciar la prueba.

## Diagnóstico de la sesión

Selecciona Ode to Joy y conecta el micrófono. En Settings → Practice report, pulsa **Start diagnostic pass**. Se reinicia el intervalo seleccionado y se conserva la configuración actual. Con Loop activo se conserva cada vuelta hasta detener la canción. Pausa para revisar o descargar y pulsa Play para continuar la misma vuelta. Stop conserva la última vuelta parcial y termina el diagnóstico. En Settings elige una vuelta para ver sus resultados. Download JSON incluye todas las vueltas, aunque solo estés viendo una. Clear, iniciar otro diagnóstico o recargar elimina el informe en memoria. El archivo descargado permanece en tu equipo. No se incluyen audio, identificadores de dispositivo ni nombres de perfiles. No hay envío automático.

- **On time** usa ±100 ms. Early y Late conservan el signo del desfase. Comprueba también `scored`. El escenario puede mostrar un acierto fuera de la ventana de puntuación de ±0,45 pulsos. Pitch only indica coincidencia sin calificación temporal. En modo de espera se usa Untimed. Para evaluar tiempo, silencia metrónomo, batería y guitarra e introduce solo un retardo medido.
- **Missed** recoge una marca de altura incorrecta sin corregir. **Ghost** significa que no hubo coincidencia aceptada antes del límite. No demuestra que el músico omitiera la nota. Una corrección sustituye el resultado, pero el intento anterior sigue en `attempts`. Al terminar se indica con `deadlineInferred` si el límite se dedujo sin marca de pantalla. Las notas pendientes al pausar no se convierten en fallos.
- Compara `notes` y `attempts` por índice desde cero. En la tabla la numeración empieza en uno. En el JSON v2 cada elemento de `loops` contiene una vuelta con tiempos locales en ms. Suma `startMs` para obtener tiempos de sesión, incluidas la cuenta inicial y las pausas. `matched` cuenta las coincidencias, incluso sin puntuación temporal. `reviewed` excluye las notas pendientes. `atMs` es el ataque sin compensar. `offsetMs` usa el mismo tiempo de entrada que el evaluador. Sin un retardo medido es orientativo. Los ajustes de cada vuelta son los iniciales de esa vuelta. Mantén la configuración estable durante la prueba.
- `frames`, `aboveGate`, `clearFrames` y `expectedFrames` cuentan bloques de señal en el intervalo escrito, no pulsaciones. Revisa `gates` para contrastar la cuerda esperada, el mínimo solicitado y el umbral real con ruido. Un sonido sostenido puede dar muchos bloques correctos sin un ataque nuevo. Se guardan hasta 64 tramos de umbral por nota y 1024 intentos por pasada.
- `decision` describe el filtro o resultado del intento. Compara el desfase, la demora de entrega, la última muestra del reloj de proyección y la marca solicitada. Estos datos no miden la latencia física ni confirman que la pantalla pintara un fotograma. Repite con toques en pantalla a igual tempo como control. La simulación queda excluida.

- Por vuelta, `input.events` registra pausas, reanudaciones y cambios de estado del micrófono con el umbral en ese instante. Compara `calibrating` y `listening` con `gates` para detectar cambios del umbral de ruido. `input.gaps` cuenta discontinuidades entre bloques analizados en la misma vuelta, sin contar la pausa. `maxGapFrames` mide la mayor separación adicional en muestras.

## My songs · melodías locales

En Song → My songs se escribe una melodía de hasta 512 notas. E4 equivale a un pulso de negra. E4@2/0.5 usa cuerda 2 y traste 5 durante media negra. La cuerda 1 es la más aguda. Sin cuerda se elige el traste más bajo o se favorece la posición preferida y la cercanía al traste anterior. La afinación es estándar. El límite del perfil activo inicializa nuevas melodías. Cambiar el sonido de reproducción no recalibra la entrada.

El JSON v1 incluye título, tempo, compás, anacrusa, acordes por compás, notas y límites del mástil. La importación abre un borrador. Save and practice valida el arreglo y guarda en este navegador, hasta 50 canciones. Export JSON crea una copia portátil. Los estudios con varias voces y técnicas siguen usando su autoría específica.

Todas las piezas usan Start diagnostic pass, Pause and review, Review loop, Download JSON y Clear. Play reanuda el registro después de una pausa. Los estudios mixtos incluyen hasta 5000 observaciones de altura y ritmo, sin calificación de técnica. Una vuelta sin observaciones no demuestra que el músico haya fallado. La marca Loop indica el comienzo de la siguiente vuelta. Las flechas hacia abajo indican un rasgueo de las cuerdas graves a las agudas y las flechas hacia arriba invierten el orden. El borde izquierdo del bloque marca el ataque.

Las pruebas sintéticas cubren las seis cuerdas del traste 0 al 24 a 44,1 y 48 kHz. Quedan pendientes micrófono físico, escucha y lectura en teléfono real.

El informe de estudios mixtos v2 añade `chordEvidence` con resultado, confianza cualitativa (no probabilística), motivo, registros sin confirmar y tonos inesperados. Al pausar o terminar la vuelta, las ventanas completas sin resultado distinguen ausencia de tramas, señal insuficiente, ausencia de ataque y análisis interrumpido. Solo cuentan tramas recibidas por el evaluador tras los filtros de entrada. Un ataque desconocido usa `attackBeat: null`. Estas filas no califican al guitarrista.

### Calibración opcional de acordes

En Settings → Chord calibration, con la práctica en pausa y el micrófono conectado, elegir una forma y rasguear tres veces con silencios. Se conservan solo números MIDI en el perfil local del instrumento y la entrada. Una muestra requiere todas las clases en registros escritos sin clases ajenas. La clave son los seis trastes, incluyendo cuerdas excluidas. Relearn reemplaza tras tres muestras válidas y Forget elimina la forma. Use learned chords and string response controla la ayuda en directo. Sin perfil válido se usa la evaluación general.

El primer acorde admite anticipación de hasta 0,45 pulsos al repetir si no hay otro evento más cercano. Dos espectros del mismo ataque pueden corroborar una tríada o conservar la lectura más completa, sin unir notas dispersas. En el informe, `chordEvidence.source` identifica la lectura elegida. `voicing` describe alturas escritas, nunca digitación. Con perfil, `spectrumComparison` compara ambas reglas sobre esa lectura aislada, aunque la ayuda esté desactivada. No reproduce la evolución temporal ni mide exactitud real. Falta validación acústica en dispositivo.

### Cantidad de información en directo

En Settings → Live feedback, los estudios mixtos comparten una preferencia local. Detailed conserva el detalle tonal y temporal. Brief muestra indicaciones breves y marcas. Marks only conserva las marcas sin texto de evaluación. Off oculta la evaluación en directo. El contador de pulsos, la escucha y el informe son independientes. En Detailed y Brief, “Heard” indica un ataque pendiente de segunda lectura. En TAB, la etiqueta breve aparece sobre la línea de ejecución hasta el final del acorde. Detailed añade el detalle en la cabecera. La simulación conserva sus propias indicaciones.
