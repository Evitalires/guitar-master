# Plan de ejecución después de Fase 0

Numeración del nuevo ciclo de consolidación. Conservar el [historial anterior](../archive/progress-history.md). Las salidas son comprobaciones futuras y no declaraciones de funcionalidad existente.

Consultar los [tickets por fase de la evaluación del 16 de diciembre](tickets.md) para ver prioridades propuestas, dependencias, pruebas y descartes. Se mantiene la secuencia y los criterios de salida de esta tabla.

| Fase | Trabajo | Criterio para avanzar |
| --- | --- | --- |
| 0 · Consolidación | Visión, aprendizaje, auditoría, contratos propuestos, guía de aprobación y gobernanza | Documentos conectados y verificaciones del proyecto registradas. Sin modificación del runtime |
| 1 · Tiempo | Probar unidades, pulso, anacrusa, velocidad, transporte y ocurrencias con tiempo inyectado. Adaptar el reloj existente | Casos matemáticos del contrato reproducibles sin DOM ni audio real. Sin regresión en las cinco canciones ni avance dependiente de cuadros |
| 2 · Fundamentos | Espaciado, tipografía, color, foco, movimiento y composición horizontal | En la guía, con controles reales y datos poblados, el área musical sigue legible en los tamaños de referencia. Registrar aprobación |
| 3 · Escritura y técnica | Normalizar cuerdas y grafías, resolver grupos, silencios, ligaduras, digitación y colisiones | Casos de proyección exactos y glifos aprobados en aislamiento y conjunto |
| 4 · Player Lab | Reunir vistas, entrada, click, batería, huecos, bucles y escenarios simulados | Mismo evento y vuelta en cada proyección. Comparar posiciones programadas y observadas. Sin historial real |
| 5 · Transiciones | Variar etiquetas, ayudas y geometría con el transporte activo | Completar el guion visual, probar reducción de movimiento, obtener aprobación antes de llevarlo a la app |
| 6 · Aplicación y audio real | Integrar progresivamente el reproductor, captura, calibración y grabación opcional | Repetir pruebas de paisaje en práctica. Contrastar auriculares, altavoz, micrófono e interfaz. Medir falsos positivos del acompañamiento sin guitarra y evitar calificar entradas inciertas |
| 7 · Práctica adaptativa | Añadir evidencia contextual, repaso independiente y control del estudiante | Reproducir historiales de acierto asistido, recuperación, transferencia y dificultad específica. Mantener orden manual y datos existentes tras migración |
| 8 · Experiencias | Recorrido AUG, biblioteca doble, Jam, Concerts y oído progresivo | Tocar una pieza completa, revisarla opcionalmente y volver otro día para variarla sin asistencia obligatoria |

## Prioridad actual y trabajo de cierre

Primero, comprobar la práctica de principio a fin con una guitarra real. Empezar por F6-02 y revisar en la misma sesión la continuidad del sonido, la lectura y las transiciones pendientes de las [fases 2 a 6](../phase-2-6-validation.md). Resolver los fallos reproducibles antes de ampliar el producto.

**Song Builder para el usuario queda entre las últimas tareas, después de la fase 8**, cuando las experiencias principales estén completas y validadas. Se conserva My songs con sus datos y funciones actuales. Se aplazan el editor visual, la composición avanzada y la ampliación de importadores. La biblioteca de práctica de la fase 8 puede utilizar repertorio preparado.

El equipo puede corregir y preparar canciones para practicar. Limitar los cambios del modelo musical a problemas concretos de reproducción, notación o evaluación. No se requiere una migración general para continuar.

## Primera tarea de Fase 1

Escribir pruebas de caja negra sobre el reloj actual y una tabla con 3/4 y 6/8. A negra 60 ambos compases duran 3 s. En 3/4 los pulsos principales caen en 0, 1 y 2 s. En 6/8 agrupado 3+3 caen en 0 y 1,5 s. Verificar que cambiar el agrupamiento mantiene intactos los ataques escritos. Añadir el caso de cuadro omitido de 250 ms y cambio de velocidad. Separar pruebas de comportamiento existente de las que guían la implementación nueva. No integrar todavía el laboratorio en App.

## Investigación independiente

Explorar TAB textual, formatos estructurados, MIDI, MusicXML y transcripción asistida por modelos. Comparar con un pasaje de referencia autorizado. Registrar información preservada, perdida, inferida y corregible sobre ritmo, altura, voces, cuerdas y técnicas. Acordes estimados no determinan un arreglo. Ningún formato, proveedor, editor avanzado ni servicio de subida se considera elegido.
