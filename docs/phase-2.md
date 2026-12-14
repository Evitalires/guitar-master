# Fase 2 · Fundamentos

Salida del [plan](phase-0/roadmap.md). La referencia para revisión está en `/uistyleguide#sg-mock-loop`, con las cinco canciones y los seis modos del laboratorio.

- [x] Espaciado compacto en pantallas bajas, con controles agrupados y ajustes plegados.
- [x] Jerarquía tipográfica para título, controles y lectura de compás y tempo, con las familias de tema.
- [x] Superficies, texto, selección de transporte y foco con roles de color del tema. La prueba de paleta verifica la paridad con Canvas.
- [x] Foco visible en selectores, transporte, ajustes y capas de notación. Edge comprobó el desplazamiento con Tab entre selectores.
- [x] El transporte respeta la preferencia de movimiento reducido para sus transiciones decorativas. Edge comprobó una duración de transición de 0 s.
- [x] Composición horizontal con selector de vista, selector de canción y reproducción en la misma barra. Las vistas dobles colocan el pentagrama encima del TAB o del mástil. Staff + TAB permite ajustar el horizonte y el límite de altura de la partitura.
- [ ] Aprobación visual de la legibilidad, incluida la revisión en un dispositivo físico en paisaje.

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
