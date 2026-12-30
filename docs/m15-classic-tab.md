# M1.5 · Classic TAB y audio

## Auditoría

En la fuente local Let Ring 6/8, 1490 notas producen 912 instantes de ataque.
Antes de la edición solo siete notas sobrevivían al siguiente instante. El compilador respeta hold y
holds. Según el contrato 1.1, una etiqueta no cambia la duración. No se han
inferido notas, ligaduras ni duraciones a partir del vídeo.

La sesión usa un BPM global (ADR-015). Al abrir una canción al inicio se usa
su tempo si no hay configuración de entrada. Durante el avance automático se
conserva el reloj global. Chrome mostró 95 para la canción de 95 BPM.
Para muestras acústicas no apagadas, el fundido final ocupa hasta 18 ms o un
octavo del tramo restante. No mueve el fin programado. La guitarra eléctrica,
el respaldo sintético y el palm mute mantienen sus envolventes. La comparación acústica se detalla abajo.

## Classic TAB en Practice Lab y Styleguide

Styleguide · Mock Loop · Classic TAB. Una fila, etiquetas de cuerda fijas y
cabezal al 25 %. La vista lee el mismo RhythmChart y PlaybackClock del Highway.
El desplazamiento actualiza un grupo SVG sin estado reactivo por fotograma.
Chrome confirmó desplazamiento, pausa, búsqueda y 1490 posiciones en la pieza
de 6/8. [Lectura](m15-evidence/study.png) y [acordes](m15-evidence/chords.png).

La opción Classic TAB sustituye a Practice lane en Practice Lab. TAB conserva
el Highway predeterminado. La práctica independiente conserva su lienzo.
La vista proyecta el reloj compartido y usa los compases de cada segmento.
Chrome verificó cambio en marcha, pausa y búsqueda. Capturas de [escritorio](m15-evidence/practice-classic.png),
[horizontal](m15-evidence/classic-landscape.png) y [vertical](m15-evidence/classic-portrait.png).

Pendientes claridad acústica según la escucha del usuario, tratamiento completo de
voces simultáneas y técnicas, medición en dispositivos y validación física.
Pausa histórica de [M2](m2-rhythm.md) ya levantada. Sin filas múltiples ni desplazamiento vertical.

## Let Ring · revisión de datos y escucha

Se editaron 209 posiciones fuente mediante hold o holds. Incluidas las
repeticiones, 346 notas de 45 compases siguen sonando al siguiente ataque.
Límite de cada extensión nueva: una negra, el siguiente ataque de esa cuerda,
rasgueo, gesto, silencio o fin de compás, lo que ocurra antes. Se compararon
las notas compiladas antes y después excluyendo solo duración y voz de grabado.
Sin cambios de alturas, digitación, gestos ni tiempos de ataque.

Chrome, OfflineAudioContext mono a 24 kHz, playGuitarAttack, 144 segundos por
versión a 80 BPM. Ventanas de 10 ms con RMS inferior a −60 dBFS acumuladas:
nylon 5180 → 2540 ms y acero 1350 → 580 ms. Picos finales 0,465 y 0,601.
La escucha A/B de los cinco segundos iniciales en ambos bancos mostró más
continuidad. No equivale a escuchar la pieza completa, medir latencia del
dispositivo, validar una guitarra física ni aprobar el timbre subjetivamente.

## Navegación y técnicas de Classic TAB

Bar y Enter o Go llevan al comienzo del compás impreso de la canción actual.
Se suma el desplazamiento de la entrada, se respeta la anacrusa y se sale de A/B
si el destino queda fuera. En Chrome el compás 50 de Let Ring llevó al pulso 147
en pausa y durante la reproducción. El 65 se rechazó. El 50 no tiene rasgueos.
[Compás 50](m15-evidence/measure-50.png) · [Móvil](m15-evidence/bar-phone.png).

Una flecha por rasgueo, incluso apagado. ↑ de gruesa a fina, ↓ de fina a gruesa.
Las técnicas usan la cuerda y destino de la partitura. Una llegada interna
no añade otro ataque al audio ni a la evaluación. Una marca textual sin gesto
no permite deducir un destino. [Rasgueos](m15-evidence/directions.png) ·
[Hammer-on](m15-evidence/hammer.png) · [Técnicas](m15-evidence/techniques.png).
