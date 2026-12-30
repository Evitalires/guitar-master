# Fase 2 · Fundamentos

Salida del [plan](phase-0/roadmap.md). La referencia para revisión está en `/uistyleguide#sg-mock-loop`, con las cinco canciones y los seis modos del laboratorio.

- [x] Espaciado compacto en pantallas bajas, con controles agrupados y ajustes plegados.
- [x] Jerarquía tipográfica para título, controles y lectura de compás y tempo, con las familias de tema.
- [x] Superficies, texto, selección de transporte y foco con roles de color del tema. La prueba de paleta verifica la paridad con Canvas.
- [ ] Mantener el foco al iniciar el transporte por primera vez. Los selectores, ajustes y capas mostraron indicadores de foco en el recorrido.
- [x] El transporte respeta la preferencia de movimiento reducido para sus transiciones decorativas. Edge comprobó una duración de transición de 0 s.
- [x] Composición horizontal con selector de vista, selector de canción y reproducción en la misma barra. Las vistas dobles colocan el pentagrama encima del TAB o del mástil. Staff + TAB permite ajustar el horizonte y el límite de altura de la partitura.
- [ ] Aprobación visual de la legibilidad, incluida la revisión en un dispositivo físico en paisaje.

## F2-01 · Validación de Mock Loop en Chrome

**Abierto.** Se midió la guía en `/uistyleguide#sg-mock-loop` en Chrome sin ventana, con píxeles CSS a escala 1, movimiento reducido y salida silenciada. Cargaron Geist, JetBrains Mono y Space Grotesk. Se alineó el inicio del laboratorio con la ventana, con ajustes cerrados. Las mediciones son de navegador y no acreditan legibilidad humana ni funcionamiento en teléfono físico.

Las 48 combinaciones cubren cuatro ventanas, dos pasajes y seis configuraciones reales. TAB ofrece traste, traste con nota encima y traste con nota dentro. Las otras tres son Staff, Staff + TAB y Staff + Fret. En Ode, compás 1, los dos primeros ataques son Mi4 en negras. En Ember Steps, compás 5, q 16 y 16,5 son dos ataques de acorde E5 en corcheas. Son referencias de la partitura para comprobar la lectura durante la revisión.

| Ventana y captura de Ember | Ancho de escena | Espacio por debajo de la barra | Exceso inferior en vistas dobles, Ode / Ember | Etiquetas de cuerda completas en Staff + TAB, Ode / Ember |
| --- | ---: | ---: | ---: | ---: |
| [667 × 375](mock-loop-evidence/f2-667.png) | 551 px | 300 px | 89 / 148 px | 4 / 2 |
| [844 × 390](mock-loop-evidence/f2-844.png) | 629 px | 292 px | 97 / 156 px | 3 / 2 |
| [1152 × 720](mock-loop-evidence/f2-1152.png) | 761 px | 521 px | 0 / 0 px | 6 / 6 |
| [390 × 844](mock-loop-evidence/f2-390.png) | 279 px | 647 / 684 px | 0 / 0 px | 6 / 6 |

Las cinco líneas del pentagrama de las vistas dobles tenían 6 px de separación y las cabezas medían 12 × 9 px. Todas las ventanas usaron la composición apilada por tener menos de 814 px útiles. Frente a la referencia de 120/240, el pentagrama ocupó 149 px en Ode y 208 px en Ember, más 240 px de instrumento. TAB solo y Staff solo caben verticalmente. En conjunto caben 40 de 48 escenas. Las ocho excepciones son las dos vistas dobles en las dos ventanas bajas con ambas canciones. El recorte vertical del instrumento es distinto de una colisión entre anotaciones.

**Teclado.** En Staff + TAB con Ember se recorrieron 35 posiciones por tamaño con Tab y Shift+Tab. Se detectó indicador de foco calculado en las 35. Enter abrió los ajustes y Espacio cambió y restauró diez casillas por tamaño, incluidas las capas. Los selectores principales y botones midieron 38 px de alto. Pausa estuvo visible en las 48 reproducciones sin cambiar el desplazamiento de página. La matriz recuperó el foco de forma programática cuando se perdió en el primer inicio.

**Reproducción manual del fallo.** En una página nueva, 844 × 390, recorrer View → Song → Play con Tab y pulsar Enter. Al arrancar el audio el botón queda deshabilitado temporalmente y el foco pasa a body. Otro Enter no pausa. Tab llega a Restart y Shift+Tab vuelve a Pause, donde Enter sí pausa. Verificar tras la corrección que Play conserve el foco sin recuperarlo si el usuario ya eligió otro control.

**Antes de cerrar.** Resolver la pérdida de foco y el espacio de las vistas dobles sin ocultar Pausa. Revisar primero el espacio de controles y ayudas recuperables. Sigue pendiente decidir y aprobar cualquier cambio de reparto, comprobar lectura de ambos ataques por vista y repetir en un teléfono físico en paisaje.

## Composición apilada en Edge

La [auditoría de Mock Loop](mock-loop-audit.md) conserva la referencia anterior a la corrección. El laboratorio arranca pausado y permite reiniciar. La simulación usa un único reloj sin audio ni evaluación. En la referencia por acorde, el mismo Sol de Ode to Joy pasa de 5 a 1. Con Do fijo conserva 5. La ayuda de púa es una sugerencia opcional.

Medición posterior en Edge sin interfaz, escala 1. Se abrió Staff en el ancla y se alternaron seis modos y cinco canciones con el transporte activo, las capas por defecto y los ajustes plegados, sin volver a desplazar la página. En las 120 combinaciones el área musical tuvo altura positiva y no se detectó desbordamiento horizontal. Las cifras son posiciones máximas del borde inferior desde la parte superior de la ventana, en píxeles CSS.

| Ventana | Staff + TAB | Staff + Fret |
| --- | ---: | ---: |
| 844 × 390 | 377,7 | 377,7 |
| 667 × 375 | 362,4 | 362,4 |
| 1152 × 720 | 586,3 | 553,2 |
| 390 × 844 | 613,7 | 450,5 |

Con tiempo inyectado en 844 × 390 se recorrieron dos vueltas de cada canción. Las 120 señales del mástil coincidieron en evento, vuelta y grado. A las 0,30 negras de cada ataque el contorno ya se había apagado. Las 120 etiquetas de TAB llegaron a menos de 0,1 px de la línea del pentagrama y los centros de las cabezas coincidieron con ella. Medio segundo antes de cada retorno ya se veía la primera nota de la vuelta siguiente.

Al activar movimiento reducido durante Ode, el pentagrama y TAB mantuvieron la posición hasta cada ataque y avanzaron juntos 80 px a los 750 y 1500 ms. Se comprobó el cambio de preferencia en pausa, la conservación de la capa de acordes desactivada y el reinicio en cero. Siguen pendientes la aprobación visual, la prueba física en paisaje y el rendimiento sostenido.

## Medición anterior en Edge

Mediciones históricas de la composición anterior en paralelo.

Altura del bloque musical con los ajustes plegados, en píxeles CSS. Los seis modos mantuvieron un área positiva y sin desbordamiento horizontal. Los modos de pentagrama presentaron cinco líneas.

| Ventana | TAB, Notas, TAB + Notas | Pentagrama | Pentagrama + TAB, Pentagrama + mástil |
| --- | ---: | ---: | ---: |
| 844 × 390 | 328 | 338 | 338 |
| 1152 × 720 | 428 | 524 | 597 |
| 667 × 375 | 342 | 352 | 352 |

El guion de [Player Lab](phase-0/player-lab.md) contiene la revisión visual completa y las comprobaciones posteriores de continuidad y rendimiento.
