# Listener Stabilization · UST

Puerta obligatoria para cerrar P7 de la [hoja de ruta](roadmap.md#iniciativa--practice-lab--unified-session-timeline). Se conserva ADR-015. LS.0 establece el protocolo y la referencia local. LS.1–7 implementados en la rama correctiva y verificados con pruebas automatizadas y navegador. Pendiente LS.8 con guitarra.

## LS.0 · Evidencia y límites

En el informe aportado `test3p3 (1).json` se evaluó solo la altura a 48 kHz y 2400 ms por negra. Las escalas de Do, Re y Mi registraron 11, 7 y 20 aciertos de 28 respectivamente. El acorde de Do mayor registró 1/1. El informe termina antes de Ember Steps aunque el vídeo continúa.

| Cuerda objetivo | Trastes 0–7 | Desde el 8 |
| --- | ---: | ---: |
| 1–4 | 16/17 | 14/34 |
| 5–6 | 4/11 | 4/22 |

Los 38/84 son coincidencias con objetivos. No hay referencia independiente de lo tocado ni evidencia de un corte en el traste 7. La cuerda y el traste pertenecen al ejercicio. Una misma altura puede proceder de varias posiciones.

| Ruta observada en `c62ac85` | Riesgo y prueba necesaria |
| --- | --- |
| `src/App.svelte` en `syncPosition` reanuda el informe con `captured && !mixedStudy && practiceTitle`. Los estudios tienen otro registro. | Reproducir escala → estudio → escala y reconciliar los eventos de los tres tramos en una exportación. |
| `src/workers/capture.ts` evalúa ventanas de 2048 muestras cada 1024. `dsp-core.ts` elige el primer pico MPM que alcanza el 85 % del máximo y comunica la claridad máxima. | Comparar pico elegido y máximo con fundamentales débiles. La2 y Si2 aparecieron una octava arriba. |
| `practice-input.ts`, `practice.ts` y `App.svelte` evalúan el ataque. `practice-report.ts` cuenta cuadros posteriores. | El primer Do3 fue rechazado a +40 cents y luego hubo 45 cuadros compatibles. Comparar afinación que se estabiliza con error seguido de otro ataque. |
| `study-feedback.ts` exige coincidencia simultánea inicial fuera del rasgueo. El rasgueo admite reevaluación. | En el vídeo se ve Mi2 hacia 7:03 y feedback de Mi4 hacia 7:07. Mi4 coincide con el cuarto armónico de Mi2. Comparar cada cuerda sola con ambas juntas antes de inferir dos ataques. |

### Referencia local reproducible

Ejecutar `bun tests/listener-baseline.ts` dos veces con Bun 1.4.5 y comparar el JSON por caso. Conservar los mismos archivos y parámetros al comparar versiones. Motor de referencia en `c62ac85`. El ensayo pasa por CaptureAnalyzer y confidentMatch, sin interfaz ni micrófono. Calibración en silencio durante dos segundos redondeados al bloque superior más dos bloques. Evaluar solo el primer ataque emitido en los primeros 250 ms del estímulo en bloques completos de 1024 muestras. Registrar también el número de ataques.

- Seno de amplitud 0,1 y La4 a 440 Hz, seis cuerdas por 16 trastes contando el aire. 96/96 a 44,1 kHz y 96/96 a 48 kHz. Hay alturas repetidas entre posiciones. No demuestra identificación de cuerda.
- WAV steel del repositorio a 44,1 kHz sin normalizar. 13/15 coinciden con el MIDI del archivo. 40→52 y 61→49 fallan por octava. La posición asignada solo construye la altura esperada. Incluye dos controles adicionales por encima del traste 15. Verificar afinación de las muestras antes de usarlas como referencia física.
- Control existente chordReport de Mi menor a 44,1/48/96 kHz. Cuenta aceptaciones por estímulo de 250 ms. Abierto e inversión 0/3 cada uno. Tríada parcial 1/3 solo a 48 kHz. Sin tercera, fundamental sola, ruido y recorte 0/3 cada uno. No generalizar a rasgueos reales ni a otras familias.
- `bun test tests/listener-baseline.test.ts` protege cada acierto previo de nota, silencio y rechazo de la octava superior. Los errores conocidos quedan abiertos para LS.3 y LS.4.

### Protocolo de comparación y viabilidad

Mínimos operativos propuestos por configuración para evaluación independiente de LS.2–LS.8. Registrar guitarra, afinación, micrófono o interfaz, ganancia, procesamiento, navegador, frecuencia efectiva y pantalla. Separar micrófono integrado e interfaz directa, con auriculares y una segunda pasada con acompañamiento audible. No agregar dispositivos ni reutilizar tomas de calibración.

- Por cuerda y región 0–7 y 8–15, mínimo 40 ataques etiquetados, cinco por posición repartidos entre intensidades. Por familia de acordes y por combinación simultánea, mínimo 40 ejemplos positivos y cinco por voicing como mínimo. Por tipo negativo, mínimo 100 ventanas. Publicar tamaños e intervalos de confianza de Wilson al 95 % junto a las tasas. Estos mínimos permiten medir tasas observadas, sin garantizar precisión estadística del 1 %.
- Etiquetar la señal directa independiente antes de consultar el resultado del detector. Registrar inicio de pulsación, alturas efectivas y final del rasgueo. Resolver discrepancias por revisión y publicar descartes. Emparejar cada ataque una sola vez con el objetivo más cercano dentro de la ventana de producción. Para notas usar ±0,45 pulsos y puntualidad ±100 ms dentro de la ventana. Para acordes de estudio usar chordWindow según nivel y tempo. Mantener el modo solo altura separado.
- Para latencia sincronizar señal y pantalla con un pulso de referencia al inicio y final. Medir hasta el primer cuadro visible y registrar resolución, deriva y casos sin respuesta. Calcular p95 por rango superior sobre respuestas observadas. El informe actual no permite esta medición. LS.1 debe correlacionar ataque, decisión y presentación. El límite de estabilización de 150 ms más el salto de 21,33 ms a 48 kHz pone en riesgo el objetivo de notas. No relajar el objetivo.

Es viable medir localmente el reconocimiento aislado. Las tasas acústicas, falsos positivos representativos, latencia visible y cobertura total requieren LS.1, corpus etiquetado y pruebas físicas. Ningún umbral de aceptación acústica queda validado por este ensayo.

## LS.1 · Diagnóstico en producción

En Practice Lab, iniciar una pasada desde Diagnostics, pausar y descargar JSON. Ambos formatos v2 conservan sus campos y añaden `listener.segments` en orden. Si termina en estudio, las pasadas ordinarias previas aparecen en `practice`. Si termina en una pasada ordinaria, se conservan en `loops`. Sus totales siguen contando solo pasadas ordinarias. Para estudiar el recorrido completo usar los segmentos, sin sumar otra vez las observaciones de la vista anterior.

- Cada segmento identifica entrada, segmento, recorrido, vuelta, frecuencia de muestreo y límites. Cada voz de `targets` incluye ID, altura, cuerda y traste escritos. `result` procede de la evaluación o explica la ausencia de resultado. `signalStatus` resume cuadros a ±0,45 pulsos del objetivo y no modifica la evaluación. Una cuerda esperada no identifica la cuerda tocada.
- `evidence` conserva muestras de inicio y fin expresadas como índices, umbral, intensidad, claridad, picos, armónicos disponibles y reevaluaciones. Los tiempos en ms usan el reloj de la aplicación. `dispatchedMs` indica envío del mensaje y `stageSampleMs` la siguiente consulta de tiempo del Stage, sin demostrar pintura ni visibilidad física. El registro no guarda audio ni envía telemetría.
- El detalle se limita a 20 000 registros por sesión. `dropped` informa omisiones por segmento. Sigue vigente el límite de 5000 observaciones por registro de estudio. Cualquier truncamiento invalida una prueba de cobertura completa.
- `bun test tests/listener-log.test.ts` cubre captura voluntaria, invariancia de decisiones en la señal de control, acorde de cinco voces con StudyListener, separación de vueltas, transiciones de registros, señales débiles, silencio, calibración, exclusiones y tiempos del Stage.
- LS.7 verificó la exportación de recorridos mixtos en navegador con entrada sintética. La prueba con micrófono físico sigue abierta.

## LS.2 · Corpus acústico v1

`bun test tests/listener-corpus.test.ts tests/listener-baseline.test.ts` protege cada caso individual. `bun tests/listener-corpus.ts` emite JSON reproducible por fuente. Conservar junto al resultado el commit, la versión de Bun y la configuración de entrada. Los cambios de estímulos o etiquetas requieren otra versión. Comparar IDs y resultados por caso antes de aceptar mejoras agregadas.

- Síntesis independiente a 48 kHz, seis cuerdas, posiciones 0–15 y cinco amplitudes. Cada uno de los 480 ataques con decaimiento y armónicos debe producir una sola detección con MIDI y feedback correctos. Controles separados de silencio, ruido débil determinista, octava incorrecta, sostenido, repetición y corrección tras error. Una captura continua recorre los cuatro cambios principales C, F, C y G5 de Touch & Tone con StudyListener. No cubre aún todos los voicings de LS.4.
- Grabaciones de biblioteca en `recorded.steel`. Las dos discrepancias históricas de LS.0 quedaron cubiertas por las pruebas de LS.3. Una muestra completa se evalúa contra dos posiciones para comprobar feedback correcto e incorrecto. Los resultados corresponden a la lógica de feedback previa a la interfaz.
- Tomas voluntarias en `recorded.voluntary`. Sin manifiesto el valor es nulo. Usar `bun tests/listener-corpus.ts ruta/tomas.json` con una carpeta privada fuera del repositorio. El archivo contiene una lista de etiquetas independientes y un WAV por ID en la misma carpeta. Por ejemplo, para `e2-01.wav` se puede usar la siguiente fila.

```json
[{"id":"e2-01","device":"direct-01","split":"evaluation","string":6,"fret":0,"expected":"match"}]
```

WAV mono PCM16 con cabecera canónica de 44 bytes, 44,1/48/96 kHz y 0,25–10 s, una pulsación por archivo o silencio. Cuerda 1 aguda, 6 grave. Etiquetas `match`, `wrong` o `silence`. El evaluador rechaza IDs o PCM duplicados dentro del manifiesto, separa `calibration` de `evaluation` y devuelve error si falla una toma de evaluación. No usar recortes de la misma toma en grupos distintos. La calibración de ruido del ensayo usa silencio sintético. No se graba ni se transmite audio.

Quedan pendientes las tomas voluntarias con referencia independiente, el tamaño mínimo por dispositivo y las medidas físicas de LS.8. Un acierto sintético no sustituye estas pruebas.

## LS.3 · Estabilización de la octava

La primera lectura confundía 40→52 y 61→49 en la biblioteca steel. En modo de nota individual el worker contrasta el periodo MPM con picos relativos al candidato. Si predominan la octava superior sin fundamental o parciales impares de una fundamental inferior, vuelve a observar hasta 105 ms más la cuantización del bloque. Conserva el inicio y la calibración, sin consultar la respuesta esperada. El afinador y los estudios mantienen su ruta. Los 15 WAV deben acertar a la primera. Se conservan controles de octava aislada, repetición y recuperación. Pendiente verificar latencia y guitarra en LS.8.

## LS.4 · Acordes

La cromática FFT de práctica individual usa máximos interpolados antes de acumular energía por clase. Em abierto e invertido pasan a 44,1 y 48 kHz. El contrato independiente a 96 kHz sigue absteniéndose. En estudios y Playlist, una cuarta clase débil puede recuperarse en el espectro sostenido con tres clases fuertes, sin fuentes armónicas plausibles ni resonancias ajenas fuertes. La recuperación a 330 ms puede exceder el objetivo de latencia. Pendiente medir p95 real. La batería listener-chords recorre las 96 formas del selector, las 17 de Common Ground y séptimas débiles, ausentes y conflictivas. La evidencia es sintética y no certifica digitación.

## LS.5 · Voces simultáneas y técnicas

En grupos independientes con separación de 12 o 24 semitonos se contrasta la amplitud relativa en las dos mitades del ataque. Se abstiene ante una voz superior débil o serie armónica sin subida independiente. No se combinan ataques separados. Los controles a 44,1 y 48 kHz cubren Mi2, Mi4, ambas, una octava, parciales estables, subida dentro del ataque y entrada tardía. Dos senoidales coincidentes no permiten demostrar cuántas cuerdas vibran. Una cuarta armónica fuerte aislada y una ejecución perfectamente síncrona pueden ser indistinguibles.

Se mantienen los contratos de técnica. Hammer-on y pull-off aportan cambios de altura sin demostrar digitación, slide y bend necesitan trayectoria, apagado solo aporta ritmo y sustain no crea otro ataque. Las voces de acordes rasgueados conservan su reevaluación propia. Pendientes ruido, resonancia real y distintos niveles relativos en LS.8.

## LS.6 · Feedback de ejecución

La interfaz conserva las opciones de detalle y el diseño. En modo temporal se usa On time, Early o Late con el desfase de ataque y la tolerancia del objetivo. En modo sin tiempo se usa Correct. Incorrect requiere altura incompatible fiable o alternativa de acorde confirmada. Foundation evalúa el ritmo del rasgueo. Las lecturas inciertas y ventanas sin entrada no generan veredicto negativo de micrófono. El medidor sigue mostrando la entrada. El informe conserva observaciones, rechazos y omisiones. La simulación y los taps conservan su tratamiento propio. Pruebas de bordes y ausencia de penalización en performance-cue.test.ts.

## LS.7 · Verificación de producción y relevo

Al buscar o cambiar de entrada manualmente se cierra el tramo anterior y se inicia otro en la nueva posición. Se conserva el recorrido y se rechazan ataques anteriores al salto. La exportación usa los índices escritos tras filtrar A/B, incorpora los golpes apagados sin atribuirles altura y distingue objetivos omitidos por un salto. Se mantiene ADR-015 y no se inicia P5.

- **Automatización** · La batería cubre reloj persistente, épocas, sostenidos, descartes, cambios de tempo y velocidad, entrada actual hasta el final, cola, reconocimiento y feedback. Tras la edición final usar `bun run verify --build` o, ante EPERM de Bun en .agents, `node .agents/verify.ts --split --build`.
- **Producción en navegador** · Ejecutar `node tests/visual/listener-browser.mjs "<ruta a Chrome>"`. Añadir `portrait` o `landscape` para TAB móvil. Usa un perfil temporal, Vite local y entrada sintética sin permisos de micrófono físico. La matriz pasó en Staff + TAB 1152×720 y TAB 390×844 y 844×390. Nueve transiciones, seis cuerdas y línea de impacto estables, cero remontajes, un stream y cuadros de entrada en los diez segmentos. Exportación de 269/269 objetivos por ID, incluidos cuatro golpes apagados.
- **Recorridos de la app** · La corrección Incorrect → Correct de una nota en modo solo altura coincidió con el informe. Se verificaron pausa, reanudación, búsqueda por teclado, Next, parada, cambios de tempo y velocidad, bucles de entrada, sesión y A/B, vaciado durante reproducción, final de la entrada separada y Play/Pause desde la raíz. En escritorio se exportó también Seconds & voices → escala → Ember Steps → escala → Touch & Tone, con ambos estudios extremos y las dos pasadas de escala.
- **Medición de ejecución** · Se verificaron 269 ataques escritos y cuatro pulsos de cuenta previa. Desviación máxima de programación de 10,67 ms y espera máxima de señal digital de 1,94 ms entre las tres vistas. El analizador se conecta antes del dispositivo de salida. En Mock Loop se observaron 119,9 callbacks de animación por segundo y p95 de 8,4 ms en 120 intervalos. Esto mide cadencia del navegador, sin acreditar presentación física ni latencia de micrófono a pantalla.
- **Validación pendiente** · LS.8 permanece abierta. Faltan guitarra física, comparación acústica etiquetada, latencia de extremo a extremo y aceptación. Continúan la prueba física pendiente de P3 y la revisión de P4. No hay integración en main.

### Preparación de la próxima grabación

[Playlist de prueba](../../tests/visual/listener-guitar.json) verificada por importación, nueve entradas y 292 negras en etapa 3. Exportar la cola actual si se desea conservarla antes de importar. A 80 BPM y 1× dura 3 min 39 s más cuenta previa. Mi mayor recorre las seis cuerdas en trastes 0–4, Do mayor en 8–12 y Re mayor en 10–14. Siguen Do mayor y Mi menor en acorde, Ember Steps, Seconds & voices con Mi2 + Mi4 en el pulso local 8, Common Ground con 17 formas y una repetición de Mi mayor.

Usar auriculares, desactivar guitarra de referencia, batería y bucle. Para evaluar tiempo, medir primero el retardo y desactivar el clic. Sin calibración solo se evalúa altura. Esperar a que el micrófono esté listo, iniciar en Settings → Diagnostics → Start diagnostic pass y guardar el JSON al final. La grabación de pantalla con sonido es independiente. Una toma exploratoria ayuda a depurar sin sustituir los mínimos de validación controlada.

### LS.8 · Toma exploratoria y preparación

En la toma de P3 Playlist Test sin calibración, el vídeo muestra La2 y Si2 en el medidor con rechazo previo (2:45 y 2:48). El informe registra primero Si♭3 y Si3 y después altura esperada en 74/75 y 34/38 cuadros. El medidor sigue actualizándose tras juzgar el ataque. La diferencia de entrega entre notas y acordes no mide el desfase de quien toca.

El analizador monofónico espera dentro del límite existente de 105 ms si el posible quinto armónico acompaña a una segunda armónica dominante. Conserva la muestra de ataque y exige resolver la altura sin consultar el objetivo. Pruebas sintéticas de Mi2, La2 y Si2 a 44,1 y 48 kHz con y sin fundamental tardía. Pendiente repetir con guitarra física y medir latencia.

Playlist → Library → Warm-ups → Guitar Validation añade la misma rutina a la cola. Para una toma aislada, guardar y vaciar la cola antes. Chrome de escritorio verificó la carga de 292 negras, corrección de entrada simulada, exportación, nueve transiciones, Mock Loop y práctica independiente.

Diseño aprobado en /uistyleguide#sg-performance-labels. Las etiquetas del Highway comparten el veredicto de práctica sin modificar la puntuación. Chrome comprobó el dibujo de Wrong → Correct! al corregir una nota con micrófono simulado sin emitir Early ni Late en modo solo altura. Para comparar notas y acordes con la misma tolerancia temporal, seleccionar Mastery (±100 ms). Pendiente validación física.

### LS.8 · Segunda toma de Guitar Validation

En listenertest.json, a 48 kHz y 3000 ms por negra sin calibración temporal, las tres pasadas completas de Mi mayor registraron 20/33 aciertos de altura en cuerdas 5 y 6. En 12 rechazos hubo más de diez cuadros de altura esperada. Se amplió de 105 a 130 ms la espera solo para posibles segundas armónicas dominantes con evidencia del quinto armónico. La muestra de ataque no cambia. Pruebas sintéticas a 44,1 y 48 kHz con fundamental tardía y control de octava aislada.

En las primeras escalas de Do y Re, 25 de 59 intentos superaron ±35 cents respecto a la nota más cercana. Pendiente contrastar al aire y al traste 12 con afinador independiente. Common Ground registró 25/32 ataques escritos coincidentes. En el Do mayor aislado, el espectro sostenido contenía las cinco alturas y un Si5 compatible con el tercer armónico del Mi4. La reevaluación admite ese parcial con apoyo independiente de la tríada. Controles negativos con Si adicional y Sol ausente. Se eliminó la superposición del aviso de acorde con la etiqueta del Highway visible a 4:47 del vídeo. Falta repetir con guitarra física. LS.8 sigue abierta.

### LS.8 · Prueba por traste

Playlist → Library → Warm-ups → Fret & Chord Check añade [siete entradas](../../tests/visual/fret-check.json). Para la toma aislada, comenzar con la cola vacía y seleccionar 1×. De Mi grave a Mi agudo, tocar en cada cuerda los trastes 0, 3, 5, 7, 9, 12 y 15 durante dos negras cada uno. Siguen C, Em, G, G5, Am7 y Dm7 durante cuatro negras por acorde. A 60 BPM son 108 segundos más cuenta previa. Al añadir a una sesión en curso se conserva su tempo. Chrome verificó la carga desde Warm-ups y el tempo inicial de la sesión nueva. Pendiente comparación física con afinador independiente.

### LS.8 · Seguimiento de listener2

Dos pasadas completas registraron 53/84 notas. Los aciertos por traste fueron 12, 10, 8, 12, 5, 3 y 3 en el orden de la prueba. La2 en la sexta cuerda mostró 39/45 y 43/47 cuadros esperados pese al rechazo inicial. En acordes hubo ocho confirmaciones y siete registradas. Rem7 fue confirmado durante el sostenido después de una marca visual parcial.

- Ante una discrepancia de 11–13 semitonos por encima del objetivo en quinta o sexta cuerda, se esperan tres cuadros consecutivos de altura grave estable hasta 260 ms desde el ataque. Se conserva el instante original. Un nuevo ataque, hueco, saturación o caída de señal cancela la reevaluación.
- El informe conserva la primera confirmación aunque ya exista marca visual. En modo solo altura se permite repetir un acorde aislado de Playlist dentro de su duración, reservando la ventana de anticipación. Cada rasgueo se evalúa por separado.
- El JSON añade traste, cantidad de cuadros cercanos (±75 cents), desviación media firmada frente al objetivo y cantidad fuera de ±35 cents dentro de ese conjunto. No se ajusta la afinación automáticamente. Las 42 senoidales de referencia a 44,1 y 48 kHz dieron 0 cents redondeados. Pendiente comparar guitarra y afinador independiente.
- Chrome con micrófono sintético verificó la corrección de una sola pulsación a Mi2, exportación, nueve transiciones, ambos calentamientos, Mock Loop y práctica independiente. La validación física sigue abierta.

### LS.8 · Calibración y robustez con listener3

Cuatro vueltas completas a 60 BPM y 1× en modo solo altura. Referencia previa al ajuste de escucha: 25, 27, 29 y 28 aciertos de 42 notas. Los 11 acordes confirmados de 24 coincidieron con el informe. La quinta vuelta incompleta queda excluida.

**Medición de la grabación.** El [CSV de 168 objetivos](listener3-pitch.csv) contrasta el informe con un análisis espectral independiente del MPM. Audio mono a 12 kHz, primera nota a 10,6 s, separación de dos segundos y vueltas de 108 s. Para cada nota se buscaron los picos dominantes en tres ventanas Hann de 400 ms iniciadas a 120, 280 y 440 ms. FFT de 65536 puntos, bins 350–5999, RMS mínimo 0,001. Se requieren dos ventanas o más con dispersión menor de 35 cents. La mediana del pico se compara con la altura escrita (La4 = 440 Hz) y sus primeros seis parciales, con margen menor de 90 cents. Esta última inferencia depende de la nota esperada y no sirve para puntuar.

| Cuerda · mediana en cents | 0 | 3 | 5 | 7 | 9 | 12 | 15 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Mi grave | 3 | 15 | 19 | 34,5 | 39 | 51,5 | 39 |
| La | −8 | 19 | 23,5 | 34 | 40 | 25,5 | 45 |
| Re | 3 | 12 | 15 | 5 | 18 | 32,5 | 27,5 |
| Sol | 0 | 19 | 28 | 34 | 36,5 | 43 | 44 |
| Si | −2,5 | 9,5 | 16 | 14,5 | 22 | 22 | 28 |
| Mi agudo | 1 | 20,5 | 24,5 | 29 | 35 | 41,5 | 41 |

105 estimaciones directas, 49 por parcial superior y 14 sin estimación. Solo con el primer parcial se obtienen medianas de −2, +38 y +40,5 cents al aire y en trastes 12 y 15. La tendencia está en la señal capturada. Falta distinguir instrumento, presión y cadena de captura con un afinador físico. Se conserva ±35 cents sin compensación automática.

**Regresión.** [Evidencia numérica](../../tests/listener3-evidence.json) y [pruebas](../../tests/listener3.test.ts). A 48 kHz se reprocesaron 1,3 s desde 250 ms antes de cada objetivo de las dos cuerdas graves con calibración de silencio. En los 13 primeros ataques con discrepancia de 11–13 semitonos, se conservan hasta 24 cuadros relativos al ataque (fin, inicio, MIDI, cents, claridad y RMS). Se recuperan 7/13 frente a 3/13 con el límite anterior. Para notas largas el plazo es el 40 % de la duración, limitado entre 260 y 520 ms. Se exigen tres lecturas estables y se conserva el inicio original.

Con los espectros sostenidos de Lam7 y Rem7 del informe se recuperan tres Lam7 y un Rem7 adicionales como identidad armónica, sin confirmar el registro del bajo. Se exigen tres clases escritas independientes y evidencia de la raíz desplazada una octava en el mismo espectro. Se rechazan controles con raíz ausente, armonía competidora y posible fuente armónica inferior. El ensayo de Chrome con micrófono simulado confirma una pulsación y un registro para el Mi grave tardío. Estos ensayos de desarrollo no miden la tasa de aciertos en una toma nueva. LS.8 sigue abierta.

### LS.8 · Cuerdas al aire y calibración opcional

| Toma previa | Vueltas completas | Notas | Al aire | Acordes | Clic |
| --- | ---: | ---: | ---: | ---: | --- |
| Listener 2 | 2 | 53/84 | 12/12 | 8/12 confirmados, 7 exportados | No |
| Listener 3 | 4 | 109/168 | 23/24 | 11/24 | No |
| Listener 4 | 4 | 97/168 | 18/24 | 21/24 | Sí |
| Listener 5 | 3 | 69/126 | 12/18 | 13/18 | No |

La cuerda La al aire pasó de 3/4 en Listener 3 a 0/4 y 0/3. En las cuerdas quinta y sexta, una lectura una octava alta se reconsidera si el segundo parcial domina y el espectro contiene tercero, quinto y noveno o fundamental corroborante. Se mantiene la tolerancia de 35 cents. Una lectura errónea puede corregirse con cuatro cuadros consecutivos de la altura escrita antes de terminar el objetivo. Se conserva el ataque y se actualiza el mismo intento con la lectura inicial en `revisedFrom`. Se cancela ante huecos, nueva pulsación, señal interrumpida, saturación, cambio de vuelta o de segmento.

Un ataque hasta 100 ms antes de la nota siguiente puede pertenecer a ella aunque se haya perdido la anterior. La vuelta de un acorde a una nota admite una anticipación fiable del inicio. Un rasgueo anticipado se conserva para el acorde contiguo dentro de la ventana de su objetivo. En Rem7 se detectaron interrupciones, evidencia débil y un ataque anterior al cambio de entrada. La causa de la ausencia de espectro en la primera vuelta sigue sin determinar. Ahora se registra `sustainInterrupted` y se permite una voz escrita débil con raíz desplazada fuerte, tres clases de apoyo y sin evidencia contradictoria.

**Protocolo voluntario.** Afinar primero. Con un único instrumento y la misma entrada, grabar desde Diagnostics tres o más vueltas completas de Fret & Chord Check a 60 BPM, 1×, solo altura y sin clic ni acompañamiento. Pausar y seleccionar “Use this guitar’s intonation” si hay posiciones estables. Se requieren al menos diez cuadros próximos por posición, 60 % de los cuadros claros y una dispersión entre tomas de hasta 12 cents. Solo se compensa la misma nota en la misma cuerda y traste hasta 25 cents. No se modifica la puntuación temporal ni se acredita un semitono vecino. Abrir Tuner, desconectar o elegir “Clear intonation” borra la ayuda en memoria. Cambiar de instrumento requiere borrarla. Comparar con una toma nueva y separar las pasadas con `intonationAssisted` y los intentos con `intonationOffset`.

**Alcance.** [Regresiones](../../tests/listener-open.test.ts) y [espectros](../../tests/listener-open.json). Se conserva Listener 2 mediante casos históricos y sintéticos porque su JSON ya no estaba disponible. En los espectros guardados de La al aire, la regla armónica encuentra apoyo adicional en 1, 2 y 3 ataques de Listener 3, 4 y 5 respectivamente. No son nuevos porcentajes de interpretación. Chrome comprobó una sola entrada exportada al estabilizarse Mi2 a los 300 y 700 ms. Pendientes guitarra física, latencia y falsos positivos en nuevas tomas, especialmente en La al aire y Rem7.

## Ejecución y criterios de salida

Cada paso depende del anterior. Antes de corregir, reproducir el fallo en una prueba. Verificar el contrato en producción, documentar resultados y conservar un commit local recuperable por paso. Detenerse ante cambios de ADR, fallos sin resolución clara o necesidad de adelantar P5–P7.

| Paso | Resultado exigido |
| --- | --- |
| LS.1 · Diagnóstico voluntario | Con registro activado, cada evento esperado de cada segmento, estudio y vuelta tiene un resultado o motivo de exclusión. Exportar identidad ADR-015, objetivo, posición o voicing, candidatos, claridad, energía, armónicos, umbrales, ataque, evolución y tiempos de decisión y presentación. Distinguir silencio, señal débil, ambigüedad, rechazo y pérdida de captura. Sin telemetría automática. |
| LS.2 · Regresión acústica | Corpus versionado con señales sintéticas y grabaciones voluntarias separadas. Cubrir seis cuerdas, trastes 0–15, intensidades, repeticiones, sostenidos, errores, ruido, silencio y progresiones. Separar calibración y evaluación. Reproducir desde audio hasta feedback con resultados esperados independientes. |
| LS.3 · Notas | Probar octavas, ataques suaves, calibración por cuerda y estabilización sin desplazar el instante de ataque. Un error no bloquea la nota correcta siguiente. Una nota sostenida no puntúa dos veces. |
| LS.4 · Acordes | Inventariar cada voicing especial de las progresiones existentes y probarlo en contexto y aislado. Incluir mayores, menores, séptimas, suspendidos y quintas, abiertos y con cejilla. Contrastar rasgueos válidos con voces ausentes, cuerdas apagadas, notas ajenas y resonancia anterior. Registrar evidencia compatible, contradictoria o insuficiente. |
| LS.5 · Simultaneidad | Verificar Mi2 + Mi4, octavas y controles de un solo sonido rico en armónicos. Declarar qué se reconoce en ligados ascendentes y descendentes, slides, bends, apagados y sostenidos. Identificar límites sin acreditar voces inexistentes. |
| LS.6 · Feedback | Mostrar a quien toca solo A tiempo, Antes, Tarde o Incorrecto cuando hay evidencia suficiente. Reservar omisión e incertidumbre para el informe. La incertidumbre no penaliza. En modo solo altura omitir juicios temporales. Separar práctica asistida y recuerdo independiente. Probar el mensaje visible y su correspondencia con el registro. |
| LS.7 · Producción | Recorrer las nueve transiciones de UST, pausa, reanudación, parada, salto, cuenta previa, cambios de velocidad, bucles, mutaciones y práctica individual desde la app. Verificar reloj único, descarte de resultados obsoletos, Stage persistente, geometría y rendimiento con Mock Loop. Conservar el alcance de P6. |
| LS.8 · Cierre | Comparar antes y después con guitarra en condiciones controladas. Registrar por separado pruebas automatizadas y build, integración de producción, navegador, mediciones de audio en ejecución, guitarra física y aceptación del usuario. Una simulación no cierra una prueba física. |

## Objetivos de aceptación sujetos a viabilidad en LS.0

- Aciertos sobre ataques válidos etiquetados ≥97 % en notas y ≥95 % por cuerda y región de trastes. Acordes ≥95 % y voces simultáneas admitidas ≥90 %. Contar abstenciones y omisiones en el denominador aunque no penalicen al músico.
- Falsos positivos ≤1 % de los casos negativos etiquetados. Medir por separado silencio, errores y armónicos. Latencia p95 desde ataque de referencia hasta feedback visible ≤150 ms en notas y ≤250 ms en acordes. Informar también la latencia de decisión.
- Trazabilidad del 100 % de eventos con diagnóstico activo y 100 % de pruebas obligatorias aprobadas. Publicar recuentos por fuente, dispositivo, región y familia de acordes. Una media global no compensa una regresión de grupo.
- En adelante, todo cambio de reproducción, programación, reconocimiento, evaluación o feedback debe repetir la batería aplicable y comparar con la referencia. Una regresión bloquea el avance salvo excepción explícita del usuario. Cualquier cambio de objetivos requiere revisión.
### LS.8 · Generalización antes de P5

1. Referencia local b7a1e78 con cambios de afinador preexistentes. Listener 6 sin compensación, siete vueltas, 225/294 notas y 34/42 acordes. Coincidencias de la app, sin etiqueta acústica independiente. Por cuerda de grave a aguda y trastes 0, 3, 5, 7, 9, 12 y 15, cada celda sobre siete.

| Cuerda | 0 | 3 | 5 | 7 | 9 | 12 | 15 |
|---|---|---|---|---|---|---|---|
| E | 7 | 0 | 6 | 5 | 0 | 3 | 0 |
| A | 6 | 7 | 7 | 7 | 3 | 5 | 0 |
| D | 7 | 7 | 7 | 7 | 7 | 7 | 7 |
| G | 7 | 7 | 7 | 7 | 2 | 1 | 0 |
| B | 6 | 7 | 7 | 7 | 7 | 7 | 7 |
| e | 7 | 7 | 7 | 7 | 7 | 5 | 1 |

2. Auditoría. La detección MPM y los picos del worker desconocen el ejercicio. Ante octava superior MIDI 52–67 la alternativa grave exige parciales impares. Se añade la serie con cuarta dominante y fundamental presente. La aplicación limita la selección a cuerdas 5–6 y octava exacta. Siguen condicionados al objetivo el enrutamiento temporal, la espera de graves, la revisión de cuatro cuadros, el suelo calibrado por cuerda y los contrastes de voces de acordes. El umbral de séptimas débiles depende de voces independientes. Riesgo residual de favorecer la respuesta escrita y de confundir resonancias. Se conservan controles negativos.
3. Banco local de [raíces CC0](../../src/audio/samples/README.md) con etiquetas SFZ externas, primer canal, Chrome a 48 kHz, 700 ms. Acero para desarrollo, nailon reservado hasta fijar reglas. Cada toma se confronta también con ±1 y ±12 semitonos dentro del rango. Evalúa captura y juicio aislado sin calibración. No representa posturas, latencia visible ni micrófono real.
4. Además de la matriz anterior se prueban 78 señales reproducibles a dos frecuencias de muestreo con ruido, deriva, ganancia y mezcla de parciales. Series de 40 a 55 con ablación de cada pico y tono competidor. Sol y Sol5 aislados frente al acorde vecino. En la toma real ambos dieron 4/7. Do 7, Mim 6, Lam7 7 y Rem7 6 de siete.
5. Separación. El filtro compartido de confianza conserva ±35 cents. La alternativa de octava conserva el cuadro original. Compensación personal voluntaria solo en modo altura, posterior a la captura, misma nota y máximo 25 cents. Sin perfiles globales. En Sol2 de Listener 6 pasan 4/7 espectros por la nueva regla frente a 0/7, con abstenciones por baja claridad, pico rival o fundamental ausente. Evidencia de desarrollo, sin equivalencia a aciertos físicos.
6. Chrome observó acero 14/15 inicial antes y después, 15/15 tras estabilizar Re5. Nailon 19/19 desde el ataque. Cero aceptaciones ajenas sobre 52 y 67 controles respectivamente. Las muestras vistas quedan como regresión. Para futuras reglas reservar nuevas tomas ajenas a la afinación del algoritmo.
7. Pendiente físico. En 55 de 69 omisiones hubo al menos diez cuadros próximos con media fuera de ±35 cents. Comparar afinador independiente y señal seca al aire y en los trastes afectados, sin compensación ni acompañamiento. Registrar las seis cuerdas, Sol y Sol5 con controles desafinados y notas erróneas. Separar intérprete, guitarra, entrada y sesión. Repetir en otro instrumento. Etiquetar antes de evaluar y medir latencia p95. Mantener los objetivos LS.0 y LS.8 abierta.

### LS.8 · Listener 7 y comparación temporal

- Referencia física aportada sin compensación, cinco vueltas, 164/210 notas y 14/30 acordes. Sol2 en cuerda 6 traste 3 dio 2/5. Las tres omisiones mostraron Sol3. La comparación independiente del audio de pantalla situó la fundamental entre +20 y +22 cents aproximadamente. Los trastes altos aún requieren afinador externo.
- Graves. Se conserva la decisión inmediata con evidencia fuerte. Ante duda se acumula apoyo de parciales impares en tres cuadros de la misma pulsación. Las dos ventanas posteriores deben resolver la fundamental y pertenecer por completo al ataque. Se cancela por discontinuidad, nuevo ataque o señal inválida. El candidato requiere octava exacta. Una octava ambigua no provoca Incorrecto. El informe separa identidad, afinación y ambigüedad. Sigue vigente ±35 cents.
- Reproducción local de fragmentos aislados de la pista del vídeo, mono 24 kHz remuestreado a 48 kHz, sin almacenar audio en el repositorio. Las ventanas desde 128,40, 236,35 y 344,35 s recuperaron Sol2. Desde 144,35 s se detectó Re3. No equivale a una nueva vuelta física.
- Acordes. Se valoran por separado dos espectros completos de una pulsación a partir de 220 y 330 ms. El anterior puede recuperar una voz que decae si el último no contradice la armonía. No se suman voces entre cuadros. Una fundamental débil ya no impide usar la raíz superior apoyada en séptimas. La decisión de rescate todavía puede superar el objetivo de 250 ms.
- Comparación reproducible en tests/listener-window.test.ts. En tests/listener-chord-frames.jsonl se conservan 72 secuencias de análisis de micrófono sin audio, con reloj relativo a cada segmento. Mismo evaluador sin perfiles a 48 kHz y 60 BPM. Antes 32/42 y 13/30, después 32/42 y 14/30 al recuperar el primer Rem7. El campo hit fija el resultado de regresión. No es una etiqueta de ejecución correcta. Los informes históricos carecen del espectro de 220 ms. El replay aislado no reproduce dos Do de Listener 6 y un Sol5 de Listener 7, todos con ataque anticipado. Faltan contexto de entrada y perfiles.
- Verificación específica. 64 desplazamientos de ataque a 44,1 y 48 kHz. Chrome confirmó una entrada por pulsación para Mi2 con cuarto armónico dominante y cambios tardíos de 300 y 700 ms. Acero 15/15 tras estabilizar, nailon 19/19, 0/119 controles aceptados, nueve transiciones y Mock Loop p95 de 8,4 ms. No se han medido latencias físicas ni acreditado los umbrales LS.8. Pendientes nuevas tomas independientes de notas y acordes con distintos instrumentos y micrófonos. P5 sigue bloqueada.

### LS.8 · Listener 8 y entrega para validación independiente

- Antes del cambio, cuatro vueltas físicas en modo altura sin compensación dieron 134/168 notas y 19/24 acordes. Mi2 al aire 2/4 y Rem7 1/4. De 34 omisiones, 31 tuvieron diez o más cuadros próximos con media fuera de ±35 cents. El usuario informa de 10 mm de acción en traste 12. Falta medición independiente del instrumento.
- Un ataque por encima del umbral y sin saturación permite esperar cuatro lecturas estables aunque la primera tenga poca claridad. Se conservan el ataque original y los límites de continuidad. Recuperadas las dos omisiones de Mi2 en fragmentos aislados. El informe distingue identidad, desviación total respecto al objetivo y afinación de la nota más próxima.
- En Rem7 se observó un pico débil próximo al quinto armónico de Do4. Solo se reevalúa si dos ventanas verifican la relación de frecuencias, sin origen alternativo fuerte ni voz escrita descartada. Se necesita evidencia completa en una ventana. Tres de cuatro fragmentos recuperables en total frente a uno inicial. El cuarto queda incierto. Una coincidencia espectral no demuestra el origen físico del pico.
- En Playlist, Developing podía mostrar verde por progreso parcial con un informe sin acierto. Se reserva la marca positiva al reconocimiento del acorde o al objetivo explícito de pulso en Foundation con tiempo evaluable. Se mantienen los criterios pedagógicos de las prácticas independientes.
- Evidencia de desarrollo en tests/listener8-evidence.json, sin audio. Ventanas desde 109, 217, 325 y 433 s para acordes y 113 y 221 s para Mi2, recorte inicial aproximado de 449 ms, pista mono de 24 kHz a 48 kHz. Calibración voluntaria sobre vueltas 1–3, 20 posiciones, una lectura adicional de la misma nota dentro de tolerancia en vuelta 4. Rechazados 198 casos de semitonos vecinos. Sin ampliar la tolerancia.
- Chrome confirmó una sola tentativa corregida para ataque ruidoso, 9 transiciones y Mock Loop a 60 rAF/s, p95 16,7 ms. Referencias grabadas de acero 15/15 tras estabilizar y nailon 19/19, 0/119 controles incorrectos aceptados. Son muestras de regresión ya conocidas.
- LS.8 abierta antes de P5. Falta toma inédita con guitarra ajustada y entrada independiente, afinador externo, notas erróneas y correctas etiquetadas, Rem7 completo y parcial, medición de ataque a feedback visible y revisión de etiquetas. Usar Fret & Chord Check a 60 BPM, 1×, sin acompañamiento ni compensación. Mantener separadas las métricas por instrumento y evaluar contra LS.0 antes de cerrar.

### LS.8 · Listener 9 y entrega de estabilización

- Dos vueltas completas sin compensación, 62/84 notas y 11/12 acordes. La tercera vuelta se pausó tras una nota. La pista del vídeo muestreada no permitió comprobar de forma independiente los ataques. Se conservan mediciones seleccionadas del informe en tests/listener9-evidence.json. La simulación de la envolvente de Si3 y el límite de rearme de Mim usa controles reconstruidos, sin afirmar recuperación física.
- Si3 al aire. Tras el Si bemol inicial débil se registraron 41 cuadros compatibles con Si3. En solo altura, un inicio inferior al doble del umbral admite una subida de nivel durante los primeros 150 ms. Se descarta el historial y se exigen cuatro cuadros nuevos consecutivos. Corte por nuevo ataque, hueco o saturación. Sin cambios en puntuación temporal ni tolerancia de ±35 cents.
- La2 al aire. Los parciales impares del La3 detectado justifican duda de octava sin conceder La2. Para corregir se mantiene la exigencia de fundamental en las dos ventanas posteriores. El indicador conserva la octava resuelta mientras el mismo sonido alimenta el medidor. El informe separa entrega de captura y decisión para comparar esta última con el estado visual.
- Highway. Las etiquetas terminan cuando la cola cruza la línea. El texto se mantiene a la derecha de la línea y dentro del lienzo. Variante neutra Heard aprobada e integrada en práctica. Solo muestra una altura clara sin veredicto, no da crédito y se reemplaza al confirmar la nota.
- Mim. La captura indicó una interrupción por ataque a 8192 muestras del inicio sin segundo ataque publicado. Un bloque puede cruzar los 150 ms aunque la subida ocurra antes. Se valida la muestra exacta y se conserva el historial al repetir el mismo modo. A 48 kHz el control sintético de 7168 muestras mantiene el sostenido y el de 7600 lo interrumpe. No se presupone que el acorde original fuera correcto.
- Verificación focalizada, 82 pruebas. Chrome con entrada sintética confirmó corrección en pantalla y exportación, cuatro casos de graves, nueve transiciones y Mock Loop p95 8,4 ms. Referencias de acero 15/15 tras estabilizar y nailon 19/19, cero aciertos indebidos en 119 controles. Pendientes micrófono real independiente, guitarra ajustada, errores etiquetados y latencia física conforme a LS.0. LS.8 sigue abierta antes de P5.

### Reprogramación aprobada · P5

LS.8 queda abierta hasta disponer de la nueva guitarra. Se autoriza P5. Los bloqueos históricos de P5 pasan a P6 sin modificar los umbrales, las mediciones ni la aceptación requeridas.

### Reprogramación aprobada · P6–P7

El usuario autorizó completar la funcionalidad y las comprobaciones de software antes de adquirir otra guitarra. LS.8 conserva todos los requisitos y pasa al cierre de P7. Véase la [entrega de Playlist](ust-p6-p7.md).

L-056 se reprodujo en laboratorio con una discontinuidad de fase. Cuando la misma octava conserva nivel, afinación y ataque, una ventana sin evidencia descarta los votos previos. Se exigen tres ventanas completas nuevas dentro de los primeros 260 ms desde el ataque. Se conservan los límites de claridad y afinación. No se ha identificado la causa exacta de la discontinuidad original de Chrome ni se ha validado la corrección con guitarra.
