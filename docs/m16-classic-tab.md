# M1.6 · TAB clásico horizontal

Tras [M1.5](m15-classic-tab.md), el usuario aprobó las vistas de [escritorio](m16-evidence/1280.png) y [móvil simulado](m16-evidence/390.png) para integración. Reproducir en /uistyleguide?tab-review. Los veredictos de la muestra son sintéticos.

- .0–.2 Antes se elegía una figura por columna y el intervalo más denso cambiaba la escala de toda la pieza. La proyección local comparte coordenadas entre reloj, barra, notas y destinos. Revisar trastes dobles y cuerdas abiertas.
- .3 Formato 1.2 admite fusas aisladas y silencios de fusa. Se conservan los contratos anteriores. Se añaden grupos de 5, 6 o 7 semicorcheas por negra con silencios y control de integridad. Ver [guía de autoría](../src/content/songs/README.md).
- .4–.5 La muestra combina ligados, vibrato, slide, rasgueos y bajo sostenido. La línea verde indica duración independiente. La duración más corta lleva el ritmo principal y cada duración adicional tiene figura independiente debajo. Las voces al unísono rítmico comparten figura. Hay gestos por cuerda del acorde y nota de gracia breve en cuerda individual. La gracia ocupa el 20 % inicial con un máximo de 65 ms sin otro objetivo de evaluación. El pentagrama indica la altura como texto.
- .6–.8 Reloj de práctica compartido, foco en el cursor, tres niveles reservados para feedback, dinámicas por ataque y marcas de técnicas en pentagrama. La visibilidad usa los controles existentes de feedback y marcas. La prueba del catálogo compara inicio, duración total, MIDI, cuerda, traste, expresión y destino entre las proyecciones.
- .9 Pruebas en tests/tab-density.test.ts y tests/visual/listener-browser.ts. Pendientes los dispositivos físicos y 60 fps en ellos. La aprobación visual no acredita ejecución física.

## Evidencia de integración

Chrome de escritorio pasó las nueve transiciones sin remontajes, el desplazamiento de la pista refinada al cambiar de vista en marcha, los bucles y la práctica independiente. Mock Loop registró 119,9 rAF/s y p95 8,4 ms. Es una medida del simulador. El caso de catálogo comprueba distancias entre centros de columnas y destinos (40 y 54 unidades), no todas las cajas de texto. La suite focalizada de densidad pasó 4 pruebas con 1403 aserciones. El primer control de desplazamiento leía un grupo fijo. Ahora verifica el grupo móvil que contiene los trastes.

## Ampliación aprobada e integrada

[Escritorio](m16-ornaments/1280.png) y [móvil emulado](m16-ornaments/390.png) en /uistyleguide?ornaments. La aprobación cubre las plicas independientes, los adornos y los grupos irregulares. Tras ajustar posiciones, Chrome midió cero intersecciones de texto superiores a 0,5 px en ambos ejes entre las etiquetas móviles de las dos muestras a 390, 667, 844, 1280 y 1600 px. Las cajas de texto no cubren trazos ni garantizan resultados en arreglos arbitrarios. Las 8 pruebas de densidad pasaron con 15365 aserciones. La primera prueba de escucha sintética agotó el plazo de la etiqueta neutral mientras se ejecutaba otra instancia de Chrome. La causa no se ha aislado. La repetición sin otro Chrome, con idénticos criterios, pasó la etiqueta, las nueve transiciones, la pista detallada, los bucles, el cambio de vista y Mock Loop (119,9 rAF/s, p95 8,4 ms).

## Orden de trabajo

[M1.7 técnicas avanzadas](m17.md) → [M1.8 fidelidad acústica](m18.md) → [M2](m2-rhythm.md) variaciones reversibles para canciones existentes y futuras según compatibilidad → M3 práctica y PL-P7/P8 → [M4](m4.md) rendimiento de renderizado (dispositivos y accesibilidad aplazados) → [M4.1](m41.md) composiciones compartidas → M5 validación física con guitarra nueva → [M6](m6.md) interpretación natural de guitarra. La validación física puede adelantarse. No sustituye las fases 0–8.

Consultar el [registro de iniciativas aplazadas](backlog.md) para TAB, interpretaciones alternativas, ritmos, Playlist y dispositivos.
