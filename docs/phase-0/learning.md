# Aprender tocando

## Experiencia propuesta para el MVP

**Estado actual.** [Practice Lab](../../src/ui/practice.ts) permite configurar vistas, capas, controles y tempo por contexto. La [cola](../../src/engine/types.ts) admite escalas y acordes. Hoy las canciones se eligen aparte. Las propuestas siguientes mantienen las [fases vigentes](roadmap.md).

**Un solo reproductor.** Escalas, Acordes y Canciones organizan el material. Práctica permite encadenarlo en una cola editable. Una lección puede abrir el Highway con TAB y mástil para un fragmento. Un concierto puede presentar la misma música con menos indicaciones. Conservar digitación, afinación y tiempo musical entre vistas. Al volver, recuperar la posición y las preferencias del estudiante. Ritmo, oído y técnica pueden trabajarse dentro de las tres categorías.

**Una consigna musical.** «¿Puedes tocar esto?» es la pregunta interna que determina qué observar y qué ofrecer después. El estudiante ve una acción concreta, por ejemplo «Toca tu primera escala». Primero comprobar que la experiencia funciona en práctica libre. Después componer lecciones con las mismas funciones.

**Ejemplo para probar la conexión entre categorías.** Tocar la escala de Sol mayor. Elegir los grados 1, 3 y 5 (Sol, Si, Re), escucharlos por separado y juntos como acorde de Sol. Tocar Si–Si–Do–Re al comienzo de *Ode to Joy*. Volver a la escala y localizar esos grados (3–3–4–5). Probar la frase de oído con la pista visual oculta si el estudiante lo desea. El objetivo es reconocer una relación musical y poder reutilizarla.

**Cola y competencias.** Proponer una mezcla editable de material conocido y retos que requieren práctica, incluidas canciones o frases. El estudiante puede añadir, quitar, reordenar y saltar elementos. Conservar sus elecciones al sugerir cambios. Desde una competencia, una acción breve abre la práctica pertinente («Mantener» o «Mejorar») con opción de añadirla a la cola. Si la entrada es incierta, dejar la elección al estudiante. En modo adaptativo, proponer subir el tempo al terminar una frase con éxito estable, sin cambiar a la vez la dificultad musical. Permitir fijar el tempo o ajustarlo manualmente.

**Criterios para ampliar el contenido.** Partir del [índice de lecciones](../examples/AUG_MUSIC_THEORY/lecciones/INDEX.md). Conservar los ejemplos útiles, verificar su ejecución y documentar qué evidencia justifica adaptar una explicación o secuencia. Comprobar si el estudiante puede recordar y aplicar la relación en otra frase. Para intercambio, evaluar primero formatos estándar mediante el pasaje de referencia del [plan](roadmap.md). Documentar pérdidas concretas antes de proponer extensiones propias. La creación e importación avanzada siguen aplazadas.

## Del material AUG a preguntas musicales

Mapa de diseño basado en el [índice local de Absolutely Understand Guitar](../examples/AUG_MUSIC_THEORY/lecciones/INDEX.md). Las actividades siguientes son propuestas de Guitar Master. Para producir una lección, revisar su fuente y verificar los ejemplos tocándolos. La transcripción contiene texto deteriorado y diagramas incompletos.

| Lecciones | Pregunta que puede contestarse tocando |
| --- | --- |
| 1–2 · Sonido, lectura, comprensión y ejecución | ¿Puedes tocar una frase completa y elegir qué cambiarías al volver a escucharla? |
| 3–5 · Instrumento y formas | ¿Dónde aparece la misma nota en otra cuerda? ¿Qué cambia al mover una forma? |
| 6 · Púa, rasgueo y cambios | ¿Puedes pasar de Do a Sol sin interrumpir la mano derecha? |
| 7–8 · Grados y relaciones | ¿Cómo suena 1–3–5 primero en Do y luego en Sol? |
| 9–11 · Escritura, compás y silencio | ¿Puedes entrar después del silencio y apagar la nota a tiempo? |
| 12–13 · Intervalos | ¿Puedes contestar con una tercera menor en lugar de una mayor? |
| 14–17 · Escalas y modos | ¿Dónde están las mismas funciones en otra posición? |
| 18–23 · Acompañamiento, menores y modalidad | ¿Qué cambia al conservar las notas de La mayor y oír Re como centro? |
| 24–25 · Blues | ¿Puedes contestar a dos compases de shuffle dejando aire entre frases? |
| 26–29 · Acordes y arpegios | ¿Puedes convertir una tríada en melodía y encontrar otra inversión? |
| 30–31 · Voces, progresiones y modulación | ¿Qué nota puedes sostener mientras cambia el acorde? |
| 32 · Repaso | ¿Puedes reconocer, explicar, tocar y variar una relación en un contexto nuevo? |

## Primer recorrido de práctica

En 4/4, elegir Do y Sol a un tempo cómodo. Escuchar un compás de entrada. Tocar un acorde por compás, después en 1 y 3, luego en cada pulso. Probar corcheas si se mantiene el cambio. Variar densidad y tempo por separado. Probar un compás de batería en silencio y comprobar el regreso. Finalmente inventar una respuesta rítmica con los dos acordes. Permitir terminar antes o quedarse tocando.

| Intención | Comportamiento |
| --- | --- |
| Descubrir | Esperar al estudiante. Puede practicar la forma sin presión. No acreditar precisión temporal. |
| Practicar | Mantener el pulso aunque falle. Facilitar la entrada en el siguiente tiempo fuerte y reconocer la recuperación. |
| Interpretar | Completar la pieza sin correcciones que distraigan. Revisión opcional al terminar. |
| Improvisar | Dar armonía, pulso y sugerencias. Evitar imponer una secuencia de alturas como única respuesta válida. |

## Adaptación que respeta al estudiante

Un intento identifica concepto, contexto, tempo, patrón, transición, ayudas efectivamente visibles y audibles, modalidad de entrada, confianza y resultado por dimensión. Diferenciar lo desconocido de un fallo. El toque en pantalla puede aportar evidencia de ritmo, nunca de afinación de guitarra. El micrófono por sí solo no certifica qué dedo se usó.

1. Mantener las elecciones del estudiante. Para espacios disponibles, alternar material familiar, repaso vencido, una dificultad concreta y aplicación libre. Permitir cambiar, saltar o consultar el motivo.
2. Si Do y Sol aislados salen bien pero Sol llega tarde tras Do, probar el par con menos rasgueos al mismo tempo. Si mejora, recuperar densidad. Evitar inferir desconocimiento de Sol a partir de un único cambio.
3. Cada capa admite visible, adaptativa u oculta. Respetar las dos elecciones explícitas. Tras ejecuciones estables, probar una sola reducción al inicio de otra frase. Ante dificultad repetida restaurar esa pista. Un fallo aislado no altera la pantalla. Permitir recuperar la ayuda al instante.
4. Programar una nueva pregunta en otra sesión y con otra posición, dirección, tonalidad o ritmo. Evaluar recuerdo independiente sólo con evidencia sin esa pista. Los umbrales quedan pendientes de datos reales.
5. Ofrecer una sugerencia concreta, por ejemplo «Prueba dejar sonar Do hasta el siguiente uno». Sin etiquetas de incapacidad, engaños, ventanas obligatorias ni pérdida de acceso por rendimiento.

La revisión de una toma puede sugerir altura, ritmo, timbre, dinámica, técnica o lectura. El estudiante elige qué escuchar. Conservar la posibilidad de comparar dos tomas y borrar una grabación. La cola puede continuar sin abrir la revisión.
