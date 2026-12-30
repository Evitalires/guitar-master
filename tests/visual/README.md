# Regresión visual de técnicas

1. Ejecutar `bun run dev` en la raíz. Abrir `/tests/visual/techniques.html` en el mismo origen en Chromium con zoom normal. Mantener la pestaña en primer plano durante la prueba.
2. Esperar `PASS` en el encabezado. En automatización, esperar `#report[data-result]` y exigir `data-result="pass"`. Un fallo identifica el caso y lanza una excepción. Recargar para repetir.
3. Ejecutar también `bun test tests/technique-layout.test.ts tests/mock-loop-grid.test.ts tests/strum-gestures.test.ts` para comprobar límites, costura del bucle, ataques escritos y programación de audio.

## Matriz de transición de Practice Lab

La [prueba instrumentada](p3-playlist.html) abre `/practice-lab` en un iframe del mismo origen. Importar la matriz con el control de la app y pulsar Play cuando el informe indique que está listo. Mantener la pestaña en primer plano. En automatización, esperar `#report[data-result="pass"]` o leer el motivo de `data-result="fail"`. Comprueba identidad y desmontaje de Stage y canvas, geometría de seis cuerdas y píxeles de la hit-line en ambos bordes, orden de los segmentos, una sola travesía y número y tiempos de las llamadas de inicio de Web Audio. Un analizador muestrea la salida digital de la app y verifica actividad superior a 0,0001 de amplitud en una ventana de 25 ms desde el primer ataque escrito de cada segmento. Las ventanas pueden incluir sostenidos. La medición es previa al dispositivo de salida.

La página usa 1152×720 por defecto. Añadir [`?viewport=landscape`](p3-playlist.html?viewport=landscape) para 844×390 o [`?viewport=portrait`](p3-playlist.html?viewport=portrait) para 390×844.

La variante [Staff + TAB](p3-playlist.html?view=staff-tab) compara también la secuencia del pentagrama y la posición de su playhead con la línea del Highway. La variante [a velocidad de práctica](p3-playlist.html?view=staff-tab&rate=practice) usa 160 BPM × 1,5. El [registro de verificación](../../docs/progress.md#hitos-y-bloqueos-recientes) documenta los fallos pendientes.

1. Abrir `/practice-lab` en un origen de desarrollo de prueba. Importar [p3-transition-matrix.json](p3-transition-matrix.json) con el botón **Import**. La importación reemplaza la Playlist de ese origen.
2. En TAB, pulsar **Stop**, fijar **240 BPM** y **2×**, y pulsar **Play**. Comprobar que el encabezado recorre C Major (Ionian) → D Major (Ionian) → C Major → E Major (Ionian) → Ember Steps · Em → G Major → Am Minor → Touch & Tone · C → Seconds & voices → F Major (Ionian). Esta secuencia cubre las nueve combinaciones ordenadas de escala, acorde y canción.
3. Durante el recorrido, comprobar Play activo, encabezado, posición, dimensiones de `[data-part="Stage"][data-view]`, altura y alineación de cuerdas, hit-line y ausencia de errores de consola. Repetir en Staff + TAB y en 1152×720, 844×390 y 390×844.
4. Con guitarra de referencia habilitada, probar pausa/reanudación, selección manual en marcha, Stop, búsqueda con Home y un bucle A/B. La comprobación de consola y posición no mide la señal de salida. Para medir continuidad de audio, capturar únicamente la salida de la app, marcar los onsets y comparar con los beats esperados. Informar separadamente de la práctica con guitarra física y micrófono.

Para la comprobación física, importar la misma matriz, elegir 80 BPM y 1× y desactivar guitarra de referencia y metrónomo. Activar el micrófono y completar la calibración antes de pulsar Play. Tocar las notas visibles y rasguear los acordes con la digitación indicada. Pasar por escala→acorde y acorde→canción sin detener el transporte. Registrar navegador, dispositivo, estado del micrófono antes y después de los límites, eventos detectados y cualquier pérdida de ataque o indicación fuera de tiempo.

## Evaluación aislada de grabado (B2)

La página [engraving-eval.html](engraving-eval.html) compara el renderizador actual (`proto=A|B|C|Astage`) y el candidato aislado B2 (`proto=B2`, solo `src/engraving/`). Parámetros: `fixture=figures|phrase|voices|em|collision|unsupported`, `variant=240|120` y `view=sheet|stage`. Expone `window.__b2` y `window.__evalState` para medir SVG, hueco de pentagrama, cajas de anotaciones, políticas de composición y reproducción. La evidencia de referencia está en `docs/engraving-evidence/measurements.json` y las capturas PNG de esa carpeta. B2 no está integrado en producción y requiere aprobación visual explícita antes de sustituir el renderizador.

## Prueba de técnicas

La prueba de técnicas abre la guía real en un iframe, elige Touch & Tone y busca los nueve ataques en TAB y Staff + TAB. Mide las cajas finales y compara cada cuerpo contra el espécimen correspondiente de la sección 05. Rasteriza una copia con los estilos calculados y sus SVG en Canvas, a escala de diseño. Exige igualdad de los canales RGBA en el mismo navegador. Así se comparan las dos rutas sin incluir la cuerda de fondo, la cola ni el zoom de la página. La proporción, el relieve, el encierro de símbolos y el espacio entre gestos se comprueban independientemente en el DOM visible. La referencia es la guía actual. Una modificación común a ambas rutas requiere revisión visual.

La simulación de acierto y de altura incorrecta usa el panel existente y se compara con la muestra interactiva. El ensayo de cuerdas vecinas monta HighwayCanvas con seis ataques simultáneos sintéticos de ¼ a 4 negras y dos inclinaciones. No solicita micrófono, no califica tomas y no mide latencia ni rendimiento físico.

La cara, el borde inferior y la insignia usan los tonos del catálogo. En un encadenamiento, el traste común conserva el tono de llegada. Los grados o capas SPJ dan color a los tramos de duración. El estado activo presiona la cara y marca el contorno en ámbar. Con el panel de simulación abierto, el resultado observado tiene prioridad. El acierto conserva los segmentos con contorno verde y el fallo usa el rojo y el relieve del espécimen de error. El tiempo adelantado o tardío se sigue leyendo en el panel.
