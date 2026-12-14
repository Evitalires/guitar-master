# Contratos propuestos · música, tiempo y evidencia

Los nombres describen responsabilidades y unidades. No fijan una nueva API pública. Adaptar primero las entradas existentes con funciones puras y pruebas. El laboratorio debe poder ejecutarse con tiempo simulado, sin audio, DOM ni acceso al micrófono en el núcleo.

## Una interpretación de la misma obra

| Entidad | Información y reglas |
| --- | --- |
| Obra y versión | Identidad estable, secciones, voces, compases, anacrusa, cambios de tonalidad, armonía y mapa de tempo. Mantener origen y campos inferidos al importar. |
| Evento escrito | ID único en la versión, voz, inicio y duración racionales en negras, tipo, altura escrita con alteración y octava, valor escrito, puntillo, grupo irregular, ligadura y articulación cuando proceda. Distinguir acorde simultáneo, silencio, apagado y gesto sin contacto. |
| Arreglo | Afinación por cuerda, cejilla, transposición del instrumento, posición elegida y alternativas. Separar altura sonora, escritura y gesto. Admitir digitación desconocida. |
| Ejecución prevista | Resolver repeticiones, tempo, swing y patrón en ataques y finales esperados. Identificar cada ocurrencia por evento, recorrido y vuelta. Una ligadura de prolongación conserva dos figuras y un solo ataque. |
| Vista | Proyectar el mismo ID a posición temporal, símbolo, etiqueta, función y ayudas. Ningún color, píxel o nombre de componente determina una altura. |
| Intento | Registrar ocurrencia, fuente, ataque y final detectados si existen, confianza, calibración, pistas presentes y resultado separado por dimensión. Guardar el audio requiere elección aparte. |

**Convenciones propuestas.** La cuerda musical 1 es la prima, 6 la grave. Para fila de práctica usar cuerda = fila + 1. Para índice de canción o arreglo grave→aguda usar cuerda = 6 − índice. Traste 0 significa al aire. Una cuerda apagada no equivale a traste 0. En afinación estándar sin cejilla, prima al aire y segunda en traste 5 suenan MIDI 64. La elección física debe sobrevivir al cambio de vista. No deducir digitación de la clase de altura. Si falta octava o grafía, declarar el dato ausente o la inferencia.

**Validación.** Rechazar denominadores nulos, duraciones no positivas, IDs repetidos y posiciones incompatibles con la afinación declarada. Conservar simultaneidad entre voces. Si falta información rítmica, permitir vista de referencia y suspender evaluación temporal. Una proyección incapaz de representar una figura informa la limitación sin alterar el tiempo de la obra.

## Transporte

- Posición q en negras desde el comienzo del material, incluida la anacrusa. Compás n/d ocupa 4n/d negras. Primer tiempo fuerte en q = duración de anacrusa. El conteo previo ocurre antes de q = 0 y termina en la entrada correcta de la frase.
- Declarar unidad de tempo u en negras y valor b en pulsos por minuto. Para velocidad relativa s positiva, negras por minuto = b × u × s. En un tramo constante, segundos = Δq × 60 / (b × u × s). Sumar por tramos si cambia el tempo. Para canciones actuales con BPM de negra, u = 1.
- Una posición anclada y un instante de referencia determinan la posición actual. En producción proponer referencia de audio y programación anticipada. El dibujo consulta la posición y nunca hace avanzar la música. En pruebas inyectar el instante. No activar reactividad Svelte por frame.
- Pausar captura la posición. Reanudar o cambiar velocidad vuelve a anclar esa misma posición. Buscar invalida ataques futuros programados y abre otro recorrido. Cambiar representación conserva posición, vuelta y calificación. Cambiar canción reinicia en cero según ADR-014.
- Bucle [A,B), A menor que B. Emitir A una vez por vuelta y excluir B. Mantener avance absoluto separado de la posición visible. Silenciar acompañamiento durante un hueco conserva la fase. Cancelar eventos obsoletos tras pausa, búsqueda o reconfiguración. Modo espera separa avance manual de evaluación rítmica.

## Casos deterministas para la primera implementación

| Entrada | Resultado esperado |
| --- | --- |
| 4/4, negra 100, velocidad 1, avance desde cero de 250 ms sin cuadros | q = 5/12 incluso si no se dibujó ningún cuadro intermedio |
| A los 1,2 s del caso anterior cambiar a 50 %, avanzar otros 1,2 s | q pasa de 2 a 3 sin saltar al cambiar |
| 3/4, negra 60, anacrusa de una negra | Primera entrada en cuenta 3, primer tiempo fuerte a 1 s, siguiente a 4 s |
| 6/8, negra con puntillo 60 | Compás de 3 negras en 2 s, pulsos principales en 0 y 1 s. No reinterpretar una canción que declare negra 60 |
| Tresillo de corcheas a negra 60 | Inicios 0, 1/3, 2/3 y siguiente negra exactamente en 1 s |
| Bucle [2,6), desde 2, avance de 9 negras | Dos vueltas completas y posición 3. Ataques en 2 al inicio y en cada retorno |
| Ataque a 1,005 s para objetivo 1,000 s, entrega a 1,080 s o 1,140 s | Desfase +5 ms en ambos casos si comparten referencia calibrada |

## Medir con honestidad

Referir captura por índice de muestra y frecuencia a la misma escala temporal que la salida prevista. Conservar instante de detección separado del ataque estimado. Definir desfase firmado como ataque compensado menos objetivo audible. Positivo significa tarde. Si la alineación o detección es incierta, devolver sin evaluar y mantener la práctica disponible.

Asociar cada ataque una sola vez, considerando ataques vecinos, acorde rasgueado y duración. Una nota sostenida no acredita una segunda pulsación. Guardar sesgo firmado, error absoluto, dispersión, deriva, recuperación y contexto antes de resumir. Evitar calificar la creatividad. Investigar umbrales por subdivisión, articulación y confianza con grabaciones controladas. No inferir una cuerda exacta, técnica ni calidad tímbrica sólo de cromas.
