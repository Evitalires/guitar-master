# Fase 3 · Escritura y técnica

En revisión en `/uistyleguide`, sección 06, **Writing & technique**. No se ha integrado en App. La aprobación visual está pendiente.

## Evidencia reproducible

- `bun test tests/phase-3-writing.test.ts` pasó 15 pruebas y 82 aserciones. Incluye las seis cuerdas, una cuerda apagada, afinación y cejilla, grafías enarmónicas, digitación desconocida, posiciones incompatibles, grafía heredada en ligaduras, becuadros y separación de barras.
- Las mismas seis corcheas forman tres pares o dos ternas al cambiar la agrupación. Se mantienen ID, inicio y duración. El tresillo ocupa las posiciones 0, 1/3 y 2/3 de negra. La ligadura une los eventos `hold` y `continue` en 2,5 y 3. El siguiente ataque es `again` en 4.
- Comprobación local en memoria con el compilador de Svelte y `svelte/server`. Con todas las capas activas se generaron 7 y 11 figuras en las muestras y una ligadura y un tresillo en la frase. En el SVG de Mock Loop se cotejaron los ID en orden de dos vueltas por canción. Ode 30, Amazing Grace 18, Row 20, Jingle Bells 22 y Greensleeves 30. Esta simulación no mide el navegador, el audio ni los cuadros por segundo.

## Revisión visual pendiente

1. En **isolated figures**, comparar e0 y B5. Ambos suenan Mi4. La segunda fila muestra 0 al aire y 1 para índice. Distinguir dos corchetes de semicorchea, silencios, puntillo, apagado y gesto sin contacto.
2. En **phrase**, distinguir Re♭ y becuadro, tresillo, barra secundaria de dos semicorcheas y ligadura entre compases. Comprobar la ausencia de púa sobre la continuación y la reaparición en el siguiente ataque. Alternar Fingering, Suggested picking, Counts, Lyrics y Chords. Revisar las dos filas de sílabas y el espacio antes de cada alteración.
3. En Mock Loop repetir los modos con pentagrama, con y sin ayudas, en 844 × 390, 1152 × 720 y teléfono físico. Comprobar también el retorno al comienzo. Sigue pendiente la medición sostenida de Fase 2.

## Límites

El proyector conserva voces simultáneas por separado. Los dos ejemplos SVG son monofónicos. No se resuelve la maquetación polifónica general. Se admiten figuras de redonda a semicorchea, puntillos del catálogo y tresillos completos de corcheas. El autor debe dividir una figura que cruce la barra e indicar la ligadura. Se informa con RangeError si la figura no tiene representación exacta. Las alternativas de mano izquierda se calculan para una posición de cuatro trastes y no rellenan dedos ausentes. No se añadieron reproducción, evaluación ni historial para las muestras.
