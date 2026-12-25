# Guitar Master · Fase 0

Después de un año de práctica, el creador del proyecto había ganado destreza. Con la guitarra al lado y la pantalla apagada, todavía le costaba tocar algo que le diera satisfacción. Guitar Master nace para que pueda **conversar con la guitarra**. Escuchar una idea, encontrarla, entenderla y responder con otra.

## Cómo usar este documento

La [conversación de diseño](../archive/design-conversation/README.md) conserva las preguntas, respuestas, comentarios y referencia visual originales. Las propuestas del diálogo tienen valor histórico. Para continuar el trabajo, consultar el [estado actual](../current.md).

El objetivo de producto y los criterios pedagógicos recogen la conversación de diseño. Los contratos y umbrales experimentales son propuestas para validar. La [auditoría](audit.md) describe lo que existe. El [SDD v1.2](../sdd.md) conserva el alcance histórico del MVP y las [decisiones](../decisions.md) siguen rigiendo la implementación. Fase 0 documenta el trabajo y conserva el código actual.

| Para decidir | Consultar |
| --- | --- |
| Qué experiencia debe recibir el estudiante | [Aprendizaje](learning.md) |
| Qué conservar y qué adaptar | [Auditoría](audit.md) |
| Qué comparten práctica, partitura y reproducción | [Música y tiempo](contracts.md) |
| Cómo componer y aprobar el reproductor | [Diseño y Mock Loop](player-lab.md) |
| Qué construir a continuación | [Fases y criterios de salida](roadmap.md) |
| Qué lenguaje visual compartir y cómo evolucionar el sistema de diseño | [Chromatic Ink — Deep Dark (V0)](chromatic-ink-deep-dark.md) |

## Una sesión que valga la pena repetir

Al abrir la app, ofrecer continuar o tocar algo corto de inmediato. Desde una cola vacía se puede escuchar un ejemplo y empezar sin configurar un ejercicio ni conceder acceso al micrófono. Con la guitarra en las manos, una cuenta de entrada da tiempo para colocarse. La reproducción continúa aunque falle una nota. Al terminar, el estudiante puede repetir, seguir con la cola, tocar libremente o escuchar su toma si decidió grabarla. La reflexión nunca bloquea la siguiente canción.

El criterio de éxito es que otro día pueda tocar la frase sin instrucciones, recuperarse si pierde el pulso y transformarla por gusto. Registrar también si desea repetir la experiencia. Una puntuación alta con todas las pistas visibles mide esa ejecución concreta.

## Decisiones de producto

- Tocar primero. Cada concepto se puede oír, tocar y transformar. La educación auditiva formal se introduce gradualmente y sigue siendo opcional.
- Paisaje primero en móvil y escritorio. Conservar acceso en vertical. Durante la ejecución predominan la música y el espacio para anticipar el próximo gesto.
- Alternar navegación guiada (Tocar, Aprender, Explorar, Canciones, Progreso) y accesos directos a disciplinas. Conservar selección, cola y posición al cambiar de vista. Catálogo y explorador de relaciones comparten el mismo material.
- La práctica a demanda admite selección manual, aleatoria con restricciones y adaptativa en una cola combinable. La improvisación libre es otra actividad. Respetar selecciones manuales al generar sugerencias.
- Concerts celebra una interpretación completa a cualquier nivel, incluida la primera canción. Grabación voluntaria y privada por defecto. Compartir exige una acción explícita sobre una toma elegida.
- La presentación se comparte desde el sistema de diseño. La intención musical pertenece al contenido. La destreza se estima a partir de intentos con contexto. Cambiar la vista no cambia la canción.
