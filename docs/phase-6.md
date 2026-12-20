# Fase 6 · Aplicación y audio real

Integración progresiva sobre `1586585`. La [salida de fase](phase-0/roadmap.md) sigue abierta hasta medir con equipo físico y revisar la composición en paisaje.

## Qué se puede probar en la app

- Con la cola vacía, **Play** abre Ode to Joy. En **Scale | Chord | Song**, Song muestra las cinco melodías en el selector principal. Scale o Chord vuelve al ejercicio seleccionado, reiniciando su posición. Las canciones usan la pista de seis cuerdas existente y mantienen ID, MIDI, posición, duración, anacrusa y pulsos del laboratorio. Los grados se refieren al acorde. No modifican la cola ni los récords o las tarjetas SRS. Las transiciones, la composición con pentagrama y los glifos pendientes de aprobación siguen en la guía.
- El transporte comparte `PlaybackClock` y el planificador de Player Lab. El tiempo procede de `AudioContext.currentTime`, con reloj visual si falla el audio. La cuenta se configura en Settings, igual que batería y vueltas alternas en silencio. A y B se ajustan a ataques y B se excluye. Se puede buscar en el resumen con puntero o teclado. La pausa conserva la posición. Cambiar etiquetas o colores mantiene reloj y vuelta. El dibujo no avanza el reloj.
- **Routine → Hear it** reproduce la referencia a la altura del arreglo. **Wait mode** espera cada ataque sin calificar el tiempo. Se puede tocar en pantalla sin micrófono. Se conservan la cola, los electivos, el orden manual, la importación y la persistencia existentes. La puntuación por toque representa ejecución en pantalla. No se infiere digitación ni recuerdo independiente. El cálculo de SRS recibe el error medio absoluto en milisegundos, sin volver a convertirlo.
- **Settings → Connect and calibrate input** pide el micrófono del sistema o la interfaz predeterminada. Mantener silencio dos segundos. Para notas se usa el mayor entre 0,0025 y 2,5 veces el percentil 95 del RMS de bloques de 1024 muestras. Así un golpe aislado durante la calibración no eleva el umbral de toda la sesión. En acordes se conserva el mayor entre 0,012 y 2,5 veces el máximo RMS. Se recalcula al conectar o perder continuidad. La calibración de ruido **no mide latencia**. Para evaluar tiempo, pausar, introducir el retardo de ida y vuelta medido externamente (0–1000 ms) y apagar clic y batería. Dejar el campo vacío si se desconoce. Se borra al desconectar. La espera permite practicar altura sin ese dato.
- **Record private take** requiere entrada lista y una acción explícita. El límite elegido es de dos tomas de dos minutos cada una en memoria. Se puede detener desde la pista, escuchar y eliminar sin completar un formulario. Pausar o desconectar finaliza la toma. No se exporta audio ni se escribe en IndexedDB. Al desmontar se invalidan callbacks y se revocan las URL. Si falta MediaRecorder se conserva la práctica.

## Cuándo se omite la evaluación

El Worklet entrega la posición de muestra de su contexto tanto por memoria compartida como por MessagePort. El Worker estima el inicio tras dos bloques silenciosos, espera 2048 muestras de señal monofónica o 4096 para cromas y emite una sola observación por ataque. Una discontinuidad reinicia la medición. Se resta el retardo conocido antes de consultar el reloj. La entrega tardía no desplaza la nota. Se descartan ataques de un segmento o vuelta anterior, empates entre vecinos y entradas durante la cuenta. El bloqueo de acompañamiento es conservador e incluye las vueltas silenciosas si sigue habilitado el clic o la batería. Se enmascaran también la referencia, la escucha y un margen tras la salida.

En notas se exige el MIDI de la posición, claridad mínima de 0,90 y desviación de hasta 35 cents. En acordes se exige un cromagrama normalizado compatible. Son umbrales experimentales. Las tomas sin aciertos, las vueltas con entrada de micrófono incompleta, la espera y los fragmentos no generan una nota de cero ni actualizan récords, velocidad o SRS. El detector puede omitir ataques ligados o rápidos sin separación suficiente. No distingue una guitarra de otra fuente externa que produzca la misma señal.

## Evidencia reproducible y mediciones locales

La revisión añadió protección contra impulsos de ruido y entradas con una nota claramente dominante al evaluar acordes. La evaluación por cromas queda desactivada por encima de 48 kHz hasta validar su resolución. El aumento automático de velocidad se ancla al retorno musical. La máscara de salida reserva 250 ms desde el inicio de cada señal programada.

[Pruebas de fase](../tests/phase-6.test.ts) y [ciclo de vida de tomas](../tests/private-takes.test.ts) con Bun. Las cinco melodías conservan los 60 ataques durante dos vueltas. Ode entra a 3000 ms. Una lectura 250 ms después cae en 1/3 de negra a 80. En [2,6), nueve negras desde A dan dos vueltas y posición 3. A 48 kHz, muestra 49200 con retardo de 20 ms da +5 ms para objetivo 1000 ms tanto al entregar a 1080 como a 1140 ms. Una señal sostenida produce un ataque con bloques de 128 y 4096 muestras. Se rechazaron 32 de 32 observaciones simuladas con acompañamiento activo, incluso con altura compatible.

Edge 159 sin ventana, build de producción servido localmente con fuentes externas bloqueadas y salida silenciada. Se midieron cajas DOM en ventanas simuladas durante reproducción de Ode y Do mayor. Resultados iguales para ambos materiales, sin scroll de página ni desbordamiento del transporte. En paisaje bajo, el selector de ejercicios se repliega al reproducir y reaparece en pausa.

| Ventana CSS | Canvas CSS | Pausa visible |
| --- | --- | --- |
| 844 × 390 | 824 × 151 | Sí |
| 667 × 375 | 647 × 141 | Sí |
| 1152 × 720 | 1107 × 285 | Sí |
| 390 × 844 | 358 × 248 | Sí |

- Con COOP/COEP y en otra ejecución sin aislamiento se observó la entrada virtual lista, grabación, solicitud de escucha, borrado y recuperación de Do mayor al 150 % tras recargar. Se simuló denegación, cancelación antes de resolver permisos (pista tardía en estado `ended`), reconexión y ausencia de MediaRecorder. Sin errores de página ni promesas rechazadas sin manejar. Los osciladores de Ode se programaron en 0, 0,75, 1,50, 2,25 y 3 s.
- En otra ejecución aislada se devolvió la salida a una entrada virtual continua mediante MediaStreamDestination. Nueve pares de clic y batería sin guitarra programados a negra 100 produjeron cero aciertos y cero ataques emitidos. Luego un seno de 130,81 Hz sostenido medio segundo en espera adelantó exactamente una nota de Do mayor. Un evento de fin de pista dejó la entrada en error recuperable. Un primer ensayo sin fuente continua provocó recalibración y se descartó para el contraste de altura.

## Validación pendiente

Repetir con auriculares y altavoz, con micrófono e interfaz reales. Medir el retardo para cada ruta, repetir acompañamiento sin guitarra y con ataques conocidos, contar falsos positivos y omisiones y comprobar las tomas de oído. Revisar legibilidad de las seis cuerdas, controles, continuidad sonora y tiempos de cuadro sostenidos en un teléfono físico en paisaje y vertical. Las cajas DOM y los instantes programados no acreditan legibilidad, 60 fps ni precisión acústica. Sigue pendiente la aprobación visual del [guion de Player Lab](phase-0/player-lab.md).
