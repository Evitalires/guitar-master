# Tickets por fase · Fidelidad musical y validación

Revisión de *Guitar Master — Project Assessment* del 16 de diciembre de 2026 frente al árbol local, incluidos cambios sin confirmar. Estas propuestas corresponden a la fase responsable de cada resultado. Conservar el [plan y sus salidas](roadmap.md), el [estado actual](../current.md) y las [decisiones vigentes](../decisions.md). Ningún ticket implica aprobación, cambio de fase o autorización para alterar un ADR.

Consultar el [estado y la evidencia por ticket de fases 2 a 6](../phase-2-6-validation.md).

**Por dónde empezar.** Implementar la proyección de altura aprobada (F3-01), preparar la comparación auditiva (F4-02) y medir las rutas físicas disponibles (F6-02). Revisar después la composición actual y repetir los casos afectados por cambios. Las políticas puras de F7-01 admiten datos simulados.

| Fase | Trabajo propuesto | Motivo |
| --- | --- | --- |
| [2 · Fundamentos](#fase-2) | F2-01 | Comprobar lectura y acceso en la escena actual |
| [3 · Escritura y técnica](#fase-3) | F3-01 a F3-05 | Resolver la convención de altura, precisar lo admitido y componer símbolos, acordes y gestos |
| [4 · Player Lab](#fase-4) | F4-01 y F4-02 | Contrastar partitura, posiciones y sonido con ejemplos reproducibles |
| [5 · Transiciones](#fase-5) | F5-01 | Obtener la revisión visual pendiente antes de integrar |
| [6 · Aplicación y audio real](#fase-6) | F6-01 a F6-04 | Medir práctica en equipo real, validar acordes e investigar el ligado |
| [7 · Práctica adaptativa](#fase-7) | F7-01 | Limitar cada conclusión a lo que demuestra el intento |
| [8 · Experiencias](#fase-8) | F8-01 | Comprobar transferencia en otra sesión |

## Fase 2

### F2-01 · Revisar legibilidad y acceso en Mock Loop

**Depende de** la escena disponible en la [guía](../../src/ui/StyleguideView.svelte). Revisar la base ahora y repetir con las variantes de fase 3. La [medición anterior](../phase-2.md) de cajas positivas no certifica la lectura del diseño escalado de 814 × 360.

**Aceptación.** Documentar capturas con fuentes de diseño y tamaños efectivos de Staff, TAB y controles en 667 × 375, 844 × 390, 1152 × 720, 390 × 844 y un teléfono físico en paisaje. Con Ode y un pasaje denso de Ember Steps, identificar ataque actual y siguiente, altura, duración y compás. Ver completas las cinco líneas o seis cuerdas aplicables y alcanzar Pausa sin desplazar la página durante la ejecución. Recorrer selectores, capas y transporte con teclado y foco visible. Si falta espacio, replegar primero el diagnóstico y señalar qué ayudas se pueden restaurar. Registrar aprobación o incidencias por vista. Usar el reparto acordado de 120/240 como referencia y registrar cualquier propuesta de cambio.

## Fase 3

### F3-01 · Implementar la proyección de octava de guitarra

**Decisión aprobada.** [ADR-012](../decisions.md) establece notación de guitarra como valor inicial en práctica de guitarra y concierto como preferencia alternativa. Los [contratos](contracts.md) distinguen grafía y sonido.

**Aceptación.** Verificar ambas lecturas en las seis cuerdas al aire, Mi4 en e0 y B5, un enarmónico y una cejilla. Guardar la preferencia y cambiarla durante la reproducción sin perder continuidad. Recalcular la geometría vertical y conservar anclajes horizontales, grafía, alteraciones, MIDI sonoro, afinación, cuerda, traste, detección, ID y tiempo.

### F3-02 · Delimitar las figuras admitidas y detectar entradas inválidas

**Depende de** los [casos de escritura](../../tests/phase-3-writing.test.ts). Puede avanzar independientemente de F3-01. [notationValueForBeats](../../src/renderer/rhythm-chart.ts) ya exige coincidencia exacta y el proyector reconoce ternas de corcheas. Antes de esa validación, [buildSong](../../src/renderer/highway-songs.ts) omite alturas inválidas y puede sustituir una duración inválida por una negra.

**Aceptación.** Ampliar la [referencia de fase 3](../phase-3.md) con una matriz por consumidor de figura, puntillo, silencio, ligadura, tresillo, voz y técnica. Para cada caso indicar ejemplo, soporte, límite y prueba. Distinguir la duración omitida por convenio de una explícita inválida. Probar altura inválida, duración cero, texto con sufijo, figura sin representación y tresillo incompleto. Identificar el dato problemático sin alterar silenciosamente la música. Conservar los 60 ataques de las cinco melodías y la agrupación 3+3 frente a 2+2+2 sin moverlos.

### F3-03 · Verificar anclajes y espacio de los glifos SVG

**Depende de** ADR-009 a ADR-011. Verificar ambas proyecciones de altura de F3-01. [staff.ts](../../src/ui/components/staff.ts) y [RhythmNotationView](../../src/ui/components/RhythmNotationView.svelte) usan medios espacios para pasos diatónicos, con separaciones de 8 y 6 respectivamente.

**Aceptación.** Describir y probar las relaciones entre espacio, cabeza, plica, barras, adicional, alteración, puntillo y ligadura en ambas escalas. Separar ancla musical, contorno visible y zona interactiva cuando exista. Revisar en la guía extremos de registro, alteraciones contiguas, silencios, letra y ayudas activadas a la vez. Comprobar límites y solapamientos con pruebas geométricas y capturas. Conservar la coordenada temporal aunque se desplace una anotación. Documentar cualquier cambio de las métricas prescritas en ADR-011 para decisión previa.

### F3-04 · Componer acordes y voces simultáneas en el pentagrama

**Depende de** F3-03 y de la distinción entre voz y acorde en F3-02. [Ember Steps y Touch & Tone](../../src/renderer/highway-songs.ts) ya contienen hasta seis notas en un inicio. El SVG emite un glifo por evento. Compartir coordenada horizontal no resuelve la escritura del conjunto.

**Aceptación.** Comparar un acorde con intervalo de segunda y alteraciones cercanas, Em de seis cuerdas, un rasgueo en cada dirección y dos voces de distinta duración. En el acorde agrupar plicas cuando proceda, desplazar cabezas contiguas, apilar alteraciones y consolidar adicionales y marcas redundantes. Conservar las voces independientes y sus silencios. Probar que coincidir en el tiempo no fusiona voces y que el orden audible de las cuerdas no desplaza el inicio escrito. Verificar IDs, ataques, duración y lectura en Staff y Staff + TAB.

### F3-05 · Distinguir enlaces de técnica, rangos y prolongaciones

**Depende de** F3-02 y F3-03 para el dibujo. La [prueba del ligado](../../tests/strum-gestures.test.ts) ya conserva tres posiciones de una pastilla. La guía incluye también gestos internos de una sola nota con traste de destino.

**Aceptación.** Comparar en aislamiento y en contexto un acento, `0 H 3 P 0`, slide, bend con retorno, vibrato, palm mute sobre varias notas y ligadura entre compases. Distinguir los tres eventos y dos enlaces del ligado de una continuación sin reataque y de una curva interna. Delimitar cada rango por sus miembros, recortarlo en A/B sin inventar ataques y marcar como pendiente lo que no tenga representación. Verificar que la técnica y las ayudas de digitación no se tapen. Repetir la [regresión de pastillas](../../tests/visual/README.md) y registrar revisión humana del resultado compuesto. La igualdad entre dos dibujos de la misma guía no garantiza legibilidad.

## Fase 4

### F4-01 · Llevar los casos de escritura al recorrido de Mock Loop

**Depende de** F3-02. Añadir los casos compuestos de F3-04 y F3-05 al estar disponibles. La [frase de escritura](../../src/ui/styleguide-writing.ts) incluye un tresillo. Al recorrer `songRhythmChart` en las cinco melodías y los dos estudios actuales, ninguno produce eventos con `tuplet`.

**Aceptación.** Reproducir un compás mínimo con tresillo en 0, 1/3 y 2/3 de negra, silencio y síncopa ligada a la barra siguiente. Cotejar la cifra y el corchete completos, las barras, la ausencia de púa en la continuación y el próximo ataque. Comparar con una anacrusa, un acorde y una cadena cortada en A/B. En dos vueltas, contrastar objetivo programado, primer cuadro observado y evento, recorrido y vuelta de Staff, TAB y mástil. Repetir al cambiar tempo. Separar resultados con tiempo inyectado de la inspección visual. Mantener la simulación fuera del historial.

### F4-02 · Comparar la guitarra de Touch & Tone con referencias autorizadas

**Depende de** los dos estudios y de referencias de uso autorizado. Puede comenzar sin micrófono de evaluación. [cleanString](../../src/audio/clean-guitar.ts) admite muestras CC0 y usa oscilador si la muestra falta o resulta corta. [LabBacking.run](../../src/audio/lab-backing.ts) usa otra voz en la práctica.

**Aceptación.** Registrar fragmento, tempo, nivel comparable, ruta de reproducción y fuente efectiva por caso. Contrastar con una guitarra real controlada y, cuando se permita, con Songsterr. Escuchar ataques limpios y repetidos, sostén individual y polifónico, apagado de nota y acorde, ligado de Ember Steps, slide, bend y retorno, vibrato, tap, trino, armónico, rasgueos arriba/abajo y percusivos. Señalar los subtipos de armónico sin ejemplo propio. Examinar ataque, caída y trayectoria de altura al cambiar velocidad, buscar y volver de B a A. Registrar cortes, clics, duplicados y cambios de afinación involuntarios por pasaje. Separar resultados de escucha, [programación simulada](../../tests/player-stage.test.ts) y casos pendientes. Proponer ajustes sólo ante diferencias reproducibles.

## Fase 5

### F5-01 · Aprobar las transiciones con el transporte activo

**Depende de** F2-01 y de las variantes de fase 3 que se pretendan integrar. Reutilizar F4-01 y la [evidencia de transiciones](../phase-5.md).

**Aceptación.** Ejecutar el [guion completo](player-lab.md) en las cuatro vistas actuales (TAB, Staff, Staff + TAB y Staff + Fret), con Ode a negra 80, anacrusa, repetición y retorno de [2,6). Cambiar etiquetas, quitar y restaurar una ayuda, sustituir una selección pendiente, pausar, buscar y reanudar. Comprobar mismo evento, recorrido, vuelta y tiempo restante a tempo constante. Con movimiento reducido, comprobar avance conjunto por ataque y ausencia de fundido o interpolación. Revisar perspectiva, espera y legibilidad con capturas y anotar la decisión humana por variante antes de llevarla a la aplicación. Las [pruebas de cálculo](../../tests/phase-5-transitions.test.ts) cubren continuidad, la aceptación perceptiva sigue abierta.

## Fase 6

### F6-01 · Medir la práctica en teléfono físico y repetir al integrar vistas

**Depende de** un dispositivo real para la pista actual. Repetir para las vistas aprobadas tras F5-01. Las [cuatro ventanas simuladas](../phase-6.md) mostraron Pausa y un área positiva. En [fase 5](../phase-5.md) la mediana de 17,24 ms ya superaba los 16,67 ms de un cuadro a 60 fps.

**Aceptación.** Registrar equipo, navegador, orientación, duración, número de cuadros, mediana, p95, máximo y proporción por encima del presupuesto en varias vueltas con sonido y entrada activos. Anotar interrupciones, cambios de vista y carga reproducible. Verificar seis cuerdas, Pausa, acceso vertical y lectura según F2-01. Contrastar la guitarra guía de práctica con el pasaje equivalente de F4-02 cuando exista. Separar mediciones, percepción y problemas pendientes. Repetir después de corregir cada incumplimiento antes de acreditar 60 fps o continuidad audible.

### F6-02 · Medir latencia y contaminación por ruta de audio

**Depende de** equipo físico y una referencia externa de tiempo. Empezar con interfaz y auriculares, después micrófono y auriculares, micrófono y altavoz, y móvil con altavoz integrado. Documentar las combinaciones no disponibles.

**Aceptación.** Registrar frecuencia de muestreo, calibración de ruido, método y retardo de ida y vuelta, dispersión y error firmado tras compensar. Repetir con silencio, guitarra sola, acompañamiento solo y ataques conocidos con clic, batería y guitarra guía, incluidas vueltas silenciadas. Contar por ruta los objetivos, detecciones previas a la máscara, falsos positivos, omisiones, entradas excluidas y aciertos aceptados. Los 32 rechazos [simulados](../../tests/phase-6.test.ts) comprueban una barrera, no la precisión del detector. Conservar el bloqueo de [Play along](../../src/App.svelte) mientras falten criterios acordados y evidencia por ruta. Verificar por separado Wait sin evaluación temporal, colas de sonido, escucha y fin de toma privada.

### F6-03 · Validar qué demuestra un acorde por cromas

**Depende de** F6-02 para la parte real. Preparar primero entradas sintéticas para [confidentMatch](../../src/engine/practice-input.ts) y [CaptureAnalyzer](../../src/workers/capture.ts).

**Aceptación.** Contrastar Em abierto, Em/G y Em parcial con las mismas clases Mi, Sol y Si. Incluir controles con una clase ausente, una nota dominante, ruido y señal saturada. Comparar cromas sintéticos idénticos y resultados reales por ruta con denominadores y abstenciones. Verificar que por encima de 48 kHz no se emitan cromas con el analizador actual. Registrar como máximo compatibilidad armónica a partir de cromas. Dejar sin evaluar octavas, inversión, disposición, ataques individuales, cuerda y dedos cuando falte evidencia específica.

### F6-04 · Investigar ligados sin silencio entre notas

**Depende de** la referencia escrita de Ember Steps y de tomas controladas para validar. Investigación acotada, independiente de la aprobación visual. [CaptureAnalyzer](../../src/workers/capture.ts) vuelve a habilitar el ataque tras dos bloques silenciosos de 1024 muestras.

**Aceptación.** Comparar la salida actual con una hipótesis de cambios de altura en `0 H 3 P 0`, tres notas pulsadas, una sostenida, vibrato y slide. Anotar por separado inicios físicos, cambios de altura, eventos esperados, falsos reataques, omisiones y desfases. Entregar una recomendación por dimensión con límites y casos ambiguos. Una transición de altura por sí sola no acredita la técnica física. Mantener sin calificación los gestos no demostrados y conservar la práctica libre.

## Fase 7

### F7-01 · Probar qué evidencia puede alimentar el repaso adaptativo

**Depende de** los [criterios de aprendizaje](learning.md) para los historiales simulados. Utilizar evidencia acústica real sólo para dimensiones y rutas validadas en fase 6. Hoy [completePass](../../src/App.svelte) puede actualizar el [SRS por ejercicio](../../src/engine/srs.ts) con acierto y error absoluto medio. Esos agregados carecen del contexto de las ayudas.

**Aceptación.** Reproducir historiales con ayuda visible, ayuda retirada otro día, recuperación tras silencio, transferencia a otra posición y dificultad concreta Do → Sol. Incluir toque, micrófono, entrada mixta, espera, simulación y señal incierta. Distinguir origen, ayudas visuales y audibles, confianza y resultado por dimensión. Exigir evidencia independiente para acreditar recuerdo. Evitar que la incertidumbre penalice o acredite dominio y que el toque certifique afinación. Verificar migración local sin reinterpretar récords anteriores, respetar orden manual y permitir restaurar ayudas o saltar la revisión.

## Fase 8

### F8-01 · Comprobar transferencia con una respuesta musical voluntaria

**Depende de** F7-01 para interpretar resultados y del recorrido de [experiencias](roadmap.md). Aplazar hasta esa fase.

**Aceptación.** Tras tocar una pieza completa, permitir volver otro día a una frase, escucharla, encontrarla en otra posición y variar ritmo o tonalidad. Ofrecer retirar o recuperar una ayuda y continuar sin grabar ni revisar. Registrar por separado repetición asistida, recuperación independiente y variación libre. Evitar calificar la creatividad por coincidencia exacta de notas.

## Qué conservar, aplazar o descartar

- **Ya cubierto.** Conservar [PlaybackClock](../../src/renderer/playback-clock.ts), [PracticePlayer](../../src/renderer/practice-player.ts), índices de muestra, identidad de vuelta y tomas privadas. La [auditoría histórica](../mock-loop-audit.md) aporta regresiones. Las mediciones posteriores de fases 2 y 5 ya cubren ataques repetidos, retorno y reducción de movimiento. Revalidar en el diseño actual antes de declarar defectos.
- **Aplazar.** El espaciado óptico estático puede reutilizar los glifos tras aprobar la lectura temporal. Esperar casos de autor concretos para ampliar grupos irregulares, shuffle, armónicos diferenciados y polifonía general. Priorizar el estudio de ligados antes de emprender detectores de bend, vibrato, apagado o rasgueo. Evitar condicionar las pruebas puras de fase 7 al cierre de todas esas investigaciones.
- **Descartar en este alcance.** Otro reloj, un motor de notación paralelo, una fuente musical nueva, la transposición automática y un reparto fijo de pantalla duplicarían responsabilidades o cambiarían decisiones sin aprobación. Concentrar la matriz de capacidades en F3-02 y los ensayos en la guía evita mantener una especificación paralela. La comparación con otros productos orienta casos de prueba. No aporta resultados medidos de superioridad ni justifica copiar catálogos o adquirir licencias.
