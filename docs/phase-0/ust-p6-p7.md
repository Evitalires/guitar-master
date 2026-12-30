# UST P6–P7 · Revisión técnica de Playlist

## P6 · Reconocimiento y atribución

La sesión mantiene un único flujo de micrófono. App aplica la misma selección al activar segmentos, cambiar Wait, iniciar el micrófono y volver del afinador. Las notas usan detección monofónica. Los acordes en Wait usan croma. Los acordes en reproducción y las piezas mixtas usan StudyListener, que evalúa el grupo activo y conserva la información de ataque. El modo aplicado queda en inputRoute en el informe voluntario. La captura automática de telemetría sigue desactivada.

El ataque pertenece al intervalo desde el inicio inclusive hasta el fin exclusivo. La primera entrada permite anticipaciones sujetas a la ventana musical existente. Se conservan las rutas explícitas de anticipación y de cambio de vuelta. El ID asociado a los resultados se compara con la entrada activa al cerrar el pase. Las canciones, previews y entradas desvinculadas quedan fuera de mejor puntuación y SRS. Las pruebas de dominio cubren IDs distintos incluso con dos acordes iguales. La prueba de navegador usa entrada sintética sin adjudicar puntuación física.

## Capas opcionales · evaluación de ADR-015

La proyección actual usa una capa principal por segmento. SessionAudioScheduler genera ataques desde score o events. Añadir una segunda lista de notas sin cambiar esa proyección podría omitir voces o programarlas dos veces. Se recomienda conservar la entrega secuencial actual. El acompañamiento simultáneo queda como ampliación independiente.

Para esa ampliación, cada capa compartiría reloj, límites, época y revisión. El identificador de evento incluiría la capa. Solo el objetivo elegido sería puntuable. La capa de apoyo requeriría silencio independiente y pruebas de fuga acústica con altavoces y auriculares. Verificar ataques coincidentes, silenciamiento, sustain, cambio de tempo, seek, cancelación y atribución por entrada antes de habilitarla. No se añadió un segundo transporte.

## P7 · Matriz de aceptación

| Origen | Escala | Acorde | Canción |
| --- | --- | --- | --- |
| Escala | 1 → 2 | 2 → 3 | 4 → 5 |
| Acorde | 3 → 4 | 6 → 7 | 7 → 8 |
| Canción | 9 → 10 | 5 → 6 | 8 → 9 |

Los números identifican posiciones en tests/visual/p3-transition-matrix.json. El navegador comprueba un flujo abierto, ruta de entrada por segmento, muestras recibidas, identidad de las diez entradas, objetivos y geometría. La matriz no demuestra acierto acústico en cada transición.

### Evidencia y límites

- Chrome de escritorio con Staff y TAB, paisaje 844×390 y retrato 390×844 con TAB. En cada ejecución hubo 269 objetivos, seis cuerdas alineadas y cero remontajes. Las teclas de flecha, Inicio y Fin cambiaron el foco y la selección de Queue y Library. El diálogo abierto excluye el atajo de reinicio. No se verificó lector de pantalla ni interacción táctil en dispositivo físico.
- Se comprobaron selección manual, pausa, reanudación, seek, reinicio, bucles de entrada, sesión y A/B, vaciado durante reproducción, final desvinculado, exportación, Warm-ups, Mock Loop y práctica independiente.
- Medición de navegador en las tres ejecuciones finales. 273 ataques programados, desviación máxima observada de 0,00 ms y espera máxima de señal de 1,94 ms. Mock Loop p95 de 8,4 ms entre cuadros. Estas cifras no miden latencia física de ataque a pantalla.
- L-056. El Mi2 con cuarto armónico dominante produjo una sola entrada confirmada en cada ejecución final. El ensayo de fase reproduce un mecanismo de fallo posible. La causa exacta en Chrome sigue sin confirmarse. Se conservaron los límites de afinación, la prueba original y su espera de 1500 ms.
- Se requiere completar LS.8 y P3 con guitarra, micrófono independiente, referencia de afinación, errores etiquetados, acordes completos y parciales y latencia física. La revisión arquitectónica es local. Sin revisión independiente, integración en main ni aprobación visual adicional.
