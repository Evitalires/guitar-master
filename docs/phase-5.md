# Fase 5 · Transiciones

La prueba está en `/uistyleguide#sg-mock-loop`. Sigue pendiente la aprobación visual del [guion de Player Lab](phase-0/player-lab.md) antes de integrar en App. El audio sigue siendo la guía sintética de [fase 4](phase-4.md). La simulación no registra intentos.

## Qué cambia durante la reproducción

- TAB, Notes y TAB + Notes cambian la etiqueta en la misma cuerda y el mismo traste. En las vistas con pentagrama, abrir Layers, retirar una ayuda y restaurarla conserva el espacio de la partitura y del instrumento. Las ayudas siguen siendo independientes.
- Al cambiar la composición, **Next bar/A** indica que la selección espera al próximo compás o al retorno a A. Las canciones carecen de marcas explícitas de frase. El laboratorio usa esos límites como aproximación y acepta los primeros 64 ms del límite. Durante la cuenta puede cambiar antes de entrar. Otra selección reemplaza la pendiente y pausar la aplica de inmediato.
- **After note** indica que la cámara espera a que pase un ataque próximo. Se reservan 160 ms antes del ataque, incluido el retorno. Si quedan al menos 360 ms se usan 200 ms para el movimiento. En intervalos cortos se hace un corte, justo después del ataque en pasajes muy rápidos. Son parámetros de prueba. Cambiar velocidad, buscar o reiniciar vuelve a consultar el reloj.
- Al salir de TAB se iguala el espacio entre las seis cuerdas y se reduce el relieve. El fundido atenúa la vista saliente y recupera la opacidad en la entrante. El pentagrama siempre dibuja sus cinco líneas por altura, con las adicionales que correspondan. Nunca se interpola una cuerda hasta una línea de altura. En pausa y con movimiento reducido se omiten el fundido y la interpolación. En marcha con movimiento reducido se conserva la espera musical.

## Evidencia reproducible

`bun test tests/phase-5-transitions.test.ts` pasó 6 pruebas con 4414 aserciones. Se inyectó tiempo en el reloj y se simularon 720 solicitudes, seis modos por 120 ataques de las cinco canciones en dos vueltas. A 75 ms del ataque, las proyecciones temporales de TAB y pentagrama conservaron el tiempo restante, ID, recorrido y vuelta. También se probaron la entrada de 3 s, la anacrusa, un bucle de media negra sin primer tiempo, cambios de velocidad, pausa, movimiento reducido y cuadros atrasados. La geometría intermedia mantuvo seis filas ordenadas. Estas son pruebas de cálculo sin navegador.

### Edge 159 sin interfaz, escala 1

Con el servidor local de Vite, aislamiento activo y fuentes externas bloqueadas, se midió el escenario con los ajustes plegados y Ode to Joy a negra 80. En pausa se recorrieron los seis modos por tamaño. El escenario quedó dentro de la ventana en los 24 casos, sin desbordamiento horizontal del laboratorio. El borde inferior máximo redondeado fue 370 px en 844 × 390, 355 en 667 × 375, 601 en 1152 × 720 y 602 en 390 × 844.

1. En 844 × 390, reproducir TAB, variar Camera Pitch durante la entrada y pasar a Notes y TAB + Notes con la primera nota. Pedir Staff y sustituirlo por Staff + TAB antes del compás. Continuar con Staff, TAB y Staff + Fret. En la muestra se observaron los eventos 0, 4, 8, 12 y 0 de la vuelta siguiente, todos en el recorrido 0. Al pausar una solicitud de Staff + TAB, ambas proyecciones conservaron el evento 0 de la segunda vuelta. Activar reducción de movimiento, reanudar desde Staff y pedir Staff + TAB. El cambio llegó al evento 4 sin animación.
2. En Staff + TAB, abrir y cerrar Layers y alternar acordes, cuentas, púa y letra. La primera línea permaneció en y = 107,27 px y el Canvas en y = 202,27 px. Ambos ejes de ataque coincidieron en x = 143,75 px de la ventana. En marcha, retirar y restaurar la letra mantuvo esas coordenadas y el evento 4.
3. Seleccionar [2,6), quitar la cuenta, usar velocidad 200 %, clic, batería y silencio en vueltas pares. Cambiar entre TAB, Staff + TAB, Staff + Fret y Staff. Se observaron los eventos 2, 3, 4 y 5 dos veces y el 2 al volver. El inicio sin cuenta cubre la regresión [L-040](lessons.md). En la primera vuelta se programaron cuatro pares de osciladores, ninguno en la segunda y el primer par de la tercera a 2978 ms respecto al primero, con 3000 ms nominales. Son tiempos de programación Web Audio. Al buscar q = 5 en pausa las dos proyecciones pasaron del recorrido 5 al 6.

Para inspeccionar los resultados, consultar `data-view` y `data-transition` en `.sg-highway-stage`, y `data-event-id`, `data-traversal` y `data-lap` en Canvas, `.rv-track` y `.neck-svg`. Los índices de vuelta del DOM empiezan en cero.

## Pendiente

En el recorrido con cambios de vista se muestrearon 1068 cuadros de navegador. El intervalo mediano fue 17,24 ms, el percentil 95 fue 18,15 ms y el máximo fue 23,17 ms. La muestra supera el presupuesto de 16,67 ms y no acredita 60 fps sostenidos. Queda por medir en equipo físico, comprobar continuidad acústica y latencia, revisar capturas con las fuentes de diseño y aprobar legibilidad, glifos, cambios de perspectiva y tiempos de espera en paisaje y vertical. Probar también la retirada de ayudas y la recuperación simulada en las demás canciones antes de integrar.
