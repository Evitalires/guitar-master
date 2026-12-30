# M2 · Variación rítmica

## Integración comprobable

Common Ground conserva seis opciones y suma 18 patrones originales en 4/4.
El selector de canción prepara la siguiente entrada sin cambiar el patrón en ejecución.
La Playlist guarda el nombre en song.pattern. El compilador usa el mismo material para
la sesión y la práctica individual. Cada compás conserva su armonía, duración y tempo.
Las tres subdivisiones explícitas usan tresillos. Shuffle y swing escriben corcheas y
conservan el tiempo interpretado. Los silencios no producen ataques.

La sexta cuerda está abajo. El rasgueo descendente va de gruesa a fina (↑ en pantalla).
El juicio de precisión muestra Perfect! y conserva el criterio de puntuación.

## Investigación y límites

Familias de referencia para ejercicios originales, sin transcribir canciones:
[contratiempos](https://www.andyguitar.co.uk/videos/strumming-off-beat),
[shuffle](https://www.guitarworld.com/lessons/blues-power-shuffling-shuffle-rhythm-patterns) y
[síncopas de funk](https://www.guitarworld.com/lessons/improve-your-syncopation-funk-guitar).
Son variaciones de práctica, sin pretensión de agotar géneros ni reproducir arreglos.

## Integración de Playlist

El selector aprobado está en la [cola](m2-evidence/queue.png). El alcance admite
entrada actual, selección por identidad, desde la actual y todas. La vista previa
cuenta cambios y omisiones. Original rhythm restaura el ritmo base. Las ediciones
de la entrada en curso requieren pausa y reinician esa entrada al aplicar. Las
entradas futuras se actualizan mediante el transporte de sesión existente.

Common Ground admite las 18 variaciones. Los acordes individuales conservan cuatro
pulsos y un objetivo por ataque, sin rasgueos muertos. Las escalas conservan
posiciones y orden con corcheas, semicorcheas o corcheas con puntillo alternadas
con semicorcheas. Los patrones de rasgueo de Common Ground no sustituyen la melodía de otras canciones.
Chrome con dos acordes idénticos confirmó selección independiente, persistencia
tras recarga y restauración. El [editor personalizado](backlog.md) permanece diferido.

## Canciones actuales y futuras

En Practice Lab → Song, elegir una canción y su ritmo antes de añadirla. Playlist → Queue permite buscar patrones por nombre o etiqueta de género, elegir el alcance y aplicar. El buscador conserva la selección visible. Original rhythm recupera la fuente sin reescribir el JSON. Se reutilizan SearchInput y los selectores existentes.

- Long-short pairs y Short-long pairs dividen pares en 3+1 o 1+3. Even pairs iguala pares desiguales. Se conserva el tiempo total de cada par de 0,5, 1 o 2 negras. Los grupos simultáneos se mueven juntos.
- Se omiten anacrusas, cruces de compás, silencios, apagados percusivos, gestos ligados, tuplets y voces sostenidas incompatibles. Solo aparecen opciones que cambian algún evento de la fuente. La compatibilidad es por pasaje, no se garantiza que cambie cada compás.
- Pulse accents y Offbeat accents añaden acentos en el pulso o su mitad. En 6/8 se usa la negra con puntillo. El trémolo de Let Ring desde el compás 50 conserva sus tiempos. El decaimiento de cuerdas queda para [M6](m6.md).
- La sesión y la vista previa derivan la misma variación de la fuente por identidad. Los ejercicios de Common Ground conservan sus propios patrones. No se cambian tempo, altura, cuerda, traste ni cantidad de ataques.

## M2.2–M2.9 · Playlist y Practice Lab

- **.2 Biblioteca.** Playlist → Library → Progressions incluye doce secuencias. Chords permite elegir las doce raíces y ocho tipos sin recorrer 96 filas. Hay 22 familias de patrones con dos variaciones cada una, en 2/4, 3/4, 4/4 y 6/8. Los ejemplos son ejercicios originales inspirados en géneros. No representan un repertorio exhaustivo. Referencias sobre [bajo alternado](https://acousticguitar.com/what-is-travis-picking/) y [ritmos latinos](https://www.jazzguitar.be/blog/latin-jazz-guitar-rhythms).
- **.3 Transformación.** Una progresión o un acorde arreglado se guarda como una canción generada. La identidad conserva la armonía y el ritmo inicial. Queue permite cambiar de patrón y compás y restaurar el original. Add plain chord exercise conserva la vía de evaluación del acorde. Los arreglos de canción se practican sin calificación de acorde.
- **.4 Cuerdas.** El bajo alterna entre cuerdas disponibles. La selección aguda cuenta desde la cuerda más fina disponible y se adapta a posiciones con pocas cuerdas. Los grupos T usan hasta tres cuerdas agudas. Cada barra programa una sola figura por celda.
- **.5 Escucha.** [Escritorio](m2-evidence/panel.png) y [390 px](m2-evidence/narrow.png) aprobados antes de integrar. Song → Rhythm abre el panel debajo del botón, sin abrir Playlist. Library conserva el selector propio. La vista previa de un compás usa el instrumento elegido, con BPM local en el constructor. No modifica el tempo de la sesión. La cola previsualiza el primer cambio previsto. Pausar antes de escuchar. Al cambiar selección, cerrar o iniciar reproducción se cancelan las fuentes.
- **.6 Compatibilidad.** Solo se regenera una canción de acordes si cada compás contiene un acorde sostenido, sin melodía ni gestos independientes y con compás compatible. Las demás canciones conservan sus voces y admiten las variaciones seguras descritas arriba. No se separa automáticamente una melodía de su acompañamiento. Se explican omisiones antes de aplicar.
- **.7 Classic TAB.** La compilación usa el mismo formato que las canciones, con cuerdas, silencios y dirección. ↑ va de grave a agudo y ↓ en sentido contrario. El calendario de sesión conserva un único transporte.
- **.8 Práctica.** Nivel orientativo por densidad y alternancia. Guía de subdivisiones, números de cuerda y tempo de escucha. Sin editor personalizado ni cambios en el reconocimiento.
- **.9 Verificación.** Pruebas de acompañamiento, canciones, ritmos, UI y paleta, 62 pruebas y 85324 aserciones. Incluyen 528 combinaciones de progresión y patrón y 4224 de acorde y patrón. Chrome desechable con listener-browser.mjs en modo rhythm verificó el acceso Song, 15 ataques de muestra en la vista previa, anchos 390 y 1180, progresión y Am7, cambio a vals, restauración, persistencia y reproducción. La comprobación de fuentes programadas no evalúa calidad acústica. Pendientes escucha humana y dispositivo físico. Interpretación natural en [M6](m6.md).
