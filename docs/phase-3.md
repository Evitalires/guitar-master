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

## Matriz por consumidor · F3-02

| Consumidor | Figuras, puntillo y silencio | Ligadura y tresillo | Voz y técnica | Ejemplo y prueba |
| --- | --- | --- | --- | --- |
| `buildSong` | Una figura decimal exacta por token. Sin silencio. Solo omitir el campo completo implica negra. `E4/`, `E4/0`, `H4` y `E4/.5s` dan error con canción, índice y token | Sin sintaxis de ligadura o terna | Una melodía. Sin gesto | 60 ataques, cinco canciones. [Lectura](../tests/written-lab.test.ts) |
| `projectRhythmEvents` | 4, 3, 2, 1.5, 1, .75, .5, .375 y .25 negras, también en silencio. Puntillo desde blanca hasta semicorchea | El autor divide la barra e indica `tieFrom`. Tres corcheas consecutivas de 1/3 en una voz. Grupo incompleto identifica el primer ID | Una secuencia por voz. Posición, grafía, dedo y enlace comprobados | Re♭, becuadro, grupos 3+3 o 2+2+2. [Escritura](../tests/phase-3-writing.test.ts) |
| `songRhythmChart` y RhythmNotationView | Catálogo anterior. Silencios explícitos, apagado y golpe al aire distintos | Divide una barra cruzada por el sonido en dos figuras exactas. La continuación no lleva púa ni sílaba. Corchete, 3 y barras del tresillo. A/B solo en límites de grupo | Acorde explícito, voces independientes, gesto interno, H/P y PM. Composición limitada a los casos de la guía | Triplet y Seconds & voices en Mock Loop. [Proyección](../tests/written-lab.test.ts) |
| StaffNotationView | Redonda a semicorchea y silencios con puntillo según el dato. `songStaffEvents` solo proyecta notas del catálogo | Sin ligadura o terna de canción | Sucesión monofónica, TAB opcional sin técnicas | Frase de Do, sección 07. [Geometría](../tests/staff.test.ts) |
| TAB móvil y mástil | Duración proporcional en TAB. El mástil identifica ataques. El silencio no crea una posición | Una duración sonora por cadena ligada. Instantes de tresillo sin corchete en el instrumento | Cuerdas simultáneas. TAB representa acordes y técnicas del catálogo. El mástil no identifica la técnica | Ember y Touch & Tone. [Gestos](../tests/strum-gestures.test.ts) |
| TabNotationView y espécimen rítmico fijo | Ejemplos internos de silencios y valores. No importan canciones | Marcas ilustrativas, sin validación de entrada | Sin soporte general de voces | Sección 06. [Contrato de componentes](../tests/ui-components.test.ts) |

## Proyección y composición · F3-01, F3-03 a F3-05

La preferencia **Staff pitch** de las secciones 06, 07 y Tuning Sandbox se guarda en `guitar-master.staff-pitch`, fuera del historial. En guitarra la clave lleva 8 debajo y cada altura escrita sube siete pasos. En concierto usa el paso sonoro. Se conserva la grafía, incluidas las alteraciones. Los eventos, el MIDI de detección y las posiciones siguen siendo sonoros. Una cejilla se resuelve antes de proyectar. El visor genérico sin indicación conserva concierto. Sin almacenamiento se anuncia la duración de sesión.

En el SVG móvil, cada paso ocupa 3 unidades, en el estático 4. La cabeza de ADR-011 en la vista rítmica mantiene radios 6 y 4,5 y plica de 2 a 5,4 del centro. La plica llega al extremo del grupo más 26 unidades o a la barra común. Adicional de radio 10, alteración a 14 y columnas extra cada 11, puntillo a 10 en el espacio libre y ligadura a 7 del centro con curva de al menos 5. Se conservan las cabezas históricas del visor estático (5,4 y 3,9, inclinadas). No se propone cambiar el ADR. Ninguna cabeza es interactiva. El grupo conserva `data-anchor` aunque se desplace el contorno. Las filas separan número de compás, posición, dedo, técnica, tresillo, acento, cuenta, púa y letra. Acordes de tres o más cuerdas usan seis posiciones de grave a aguda, con punto para la cuerda omitida.

Solo un `chordId` común en la misma posición, duración y condición de ataque comparte plica. Los ataques conservan IDs individuales y el retraso audible de rasgueo queda fuera del SVG. La muestra [Seconds & voices](mock-loop-evidence/voices-844.png) tiene segunda en 0, Em en 4 y 6, bajo y voz superior en 8 y silencio superior en 9. No se cubren disposición polifónica arbitraria, unísonos densos, grupos irregulares generales ni digitaciones inferidas.

La curva de prolongación conecta figuras sin reataque. H y P unen ataques distintos mediante dos enlaces sobre tres miembros. Una línea discontinua describe un gesto interno con un solo ataque y PM termina en una marca vertical. Los rangos se calculan sobre la sección recortada. Si A elimina el origen, desaparece el enlace y se evita sugerir una púa nueva. La trayectoria completa de un bend, la distinción de subtipos de armónico y la evaluación de técnica física quedan pendientes. [Capturas y ensayos](phase-2-6-validation.md). Las muestras aisladas siguen sin evaluación ni historial. La frase se puede reproducir en Mock Loop.
