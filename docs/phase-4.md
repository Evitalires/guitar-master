# Fase 4 · Player Lab

En `/uistyleguide#sg-mock-loop`, abrir **Player Lab** bajo el escenario. El laboratorio arranca pausado con los ajustes plegados. El sonido es una guía sintética de cuenta, clic y percusión. La melodía y las respuestas simuladas se representan en pantalla. No se pide el micrófono ni se graba, califica o guarda la práctica. No se ha conectado a App.

## Evidencia con tiempo inyectado

`bun test tests/phase-4-player-lab.test.ts` pasó 10 pruebas y 2550 aserciones. Las pruebas usan el reloj, las proyecciones y fuentes simuladas en memoria. No miden el altavoz, la latencia del navegador ni los píxeles de una captura.

- Ode a negra 80 programa la cuenta en 0, 750, 1500 y 2250 ms. A los 3000 ms la primera cabeza y TAB llegan a x = 84 px, incluido el margen de cuerdas. El mástil no revela ataques durante la entrada.
- Se verificaron ID, recorrido y vuelta en 120 ataques de las cinco canciones, con dos vueltas por canción. Las 406 selecciones posibles entre ataques o fin de canción conservaron los ID, las cuentas y la fase métrica dentro de [A,B). La prueba incluye el retorno de un bucle de media negra.
- En Amazing Grace la entrada ocupa las cuentas 1 y 2 antes de la anacrusa en 3. En Greensleeves los pulsos caen en q = −2,5, −1, 0,5 y 2. En Row a 60, dos pulsos de 6/8 duran 3 s con negra y 2 s con negra con puntillo.
- A negra 60, un objetivo en q = 1 da q = 0,95 o 1,05 con los escenarios de −50 o +50 ms aunque el cuadro llegue a 1080 o 1140 ms. El error de altura sube un semitono. Silencio no genera ataque. La recuperación espera al siguiente uno dentro de la selección y puede cruzar el retorno.
- El planificador mira 120 ms por adelantado cada 25 ms y descarta señales atrasadas más de 15 ms. Con reloj y fuentes inyectadas se comprobó que dos consultas consecutivas no duplican señales y que pausar cancela las fuentes pendientes. La prueba de búsqueda reanuda con el acento y el bombo de la nueva posición.

## Recorrido manual pendiente

1. Reproducir Ode. Abrir el diagnóstico y comparar el objetivo, la posición del primer cuadro muestreado y la respuesta simulada. Las posiciones q se expresan en negras de la canción original. El cuadro también se vuelve a muestrear al pausar o cambiar de escenario. La interfaz cuenta las vueltas desde 1. Para inspección, `.rv-track`, el Canvas y el SVG del mástil exponen `data-event-id`, `data-traversal` y `data-lap` desde 0. Comparar en pausa y en marcha al cambiar entre los seis modos.
2. Seleccionar A = 2 y B = 6. La cuenta completa el compás hasta A. El retorno excluye la nota en 6. Activar clic, batería y **Mute every second lap**. Comprobar el silencio de la segunda vuelta y el regreso en fase en la tercera. Cambiar velocidad y unidad de tempo, pausar, buscar un ataque y reanudar. Activar o retirar ayudas de forma independiente. **Full song** restaura los límites. El cambio de canción restablece el tempo de negra y la entrada.
3. Contrastar el resultado acústico y la continuidad de audio en navegador y dispositivo físico, incluida la activación de audio tras el primer gesto. Repetir el [guion visual](phase-0/player-lab.md) en paisaje y vertical con movimiento reducido. Siguen pendientes la aprobación visual de los glifos de fase 3 y las pruebas físicas y de rendimiento sostenido de fase 2. Las transiciones geométricas corresponden a fase 5.

