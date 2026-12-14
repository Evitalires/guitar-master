# Sistema de diseño y prueba de referencia

El Mock Loop de /uistyleguide es el punto de partida de Player Lab. La aprobación corresponde a una composición reproducible. Separar sus controles de diagnóstico del área real del reproductor. Una simulación de acierto debe identificarse como tal y nunca escribir en el historial del estudiante.

## Responsabilidad de cada capa

| Capa | Decide | Ejemplo de cambio compartido |
| --- | --- | --- |
| Fundamentos | Tokens CSS y PALETTE de Canvas, tipografía, espaciado, movimiento, foco y geometría | Cambiar un rol de color una vez por tecnología y comprobar paridad semántica |
| Controles | Estados, teclado, etiquetas, tamaños táctiles | Botón de pausa común en práctica y canciones |
| Símbolos | Forma SVG y puntos de anclaje | Una cabeza de nota corregida llega a cada pentagrama |
| Estructuras | Plicas, beams, puntillos, ligaduras, silencios y agrupación métrica | Una agrupación corregida se refleja en todas las vistas de lectura |
| Proyecciones y vistas | Del evento a coordenadas. HighwayCanvas, RhythmNotationView y SongFretboard consumen material y reloj compartidos | La posición horizontal sigue el tiempo en reproducción. La lectura estática admite espaciado óptico |
| Composición | Espacio, capas visibles, transiciones, prioridades y controles | Staff + TAB reutiliza el mismo staff que Staff solo |
| Experiencia | Actividad, intención y permisos de grabación | Concerts oculta correcciones en vivo sin bifurcar el renderer |

Antes de integrar una variante demostrar en la guía sus estados aislados y en composición, registrar aprobación visual y verificar consumidores. Evitar copiar componentes para ajustar una pantalla. Mantener AudioWorklet, Worker y dibujo fuera de la reactividad por cuadro.

## Significado musical

- Los grados 1–7 siguen rojo, naranja, amarillo, verde, azul, índigo y violeta. Conservar la familia y mostrar la alteración de ♭3. El texto debe poder comunicar la función sin depender del color. La corrección usa un indicador independiente.
- Declarar referencia de tonalidad, escala o acorde. Mi es 3 en Do mayor y 5 en La menor. Cambiar la armonía con referencia de tonalidad fija no recolorea por accidente. Cambiar a referencia del acorde sí puede cambiar el grado sin mover el traste.
- Separar cuerda/traste (e0), dedo izquierdo (1–4, al aire y pulgar si están especificados), púa, nombre, grado y cuenta. La sugerencia de dedo considera la nota siguiente y admite alternativas. No inventar una digitación ausente.
- Conservar controles independientes de acordes, cuentas, letra, digitación, dinámica y articulación. En poco espacio proteger altura, ataque, duración y pista elegida. Replegar primero diagnóstico y controles secundarios. Mostrar qué anotaciones se han ocultado y permitir cambiarlas. Nunca superponer texto sobre las notas.

## Guion de aprobación

1. Abrir el laboratorio con controles auxiliares plegados. Cargar Ode to Joy a negra 80. Escuchar un compás de entrada de 3 s en 4/4. Registrar posición, ID de evento y vuelta. La primera nota cae en la línea al terminar la entrada.
2. Sin parar, alternar TAB → Notas → TAB + Notas → Staff + TAB → Staff. Volver a TAB y probar Staff + Fret. Repetir pausado y a mitad de una vuelta. Cada vista conserva el mismo tiempo restante al ataque salvo cambio deliberado de tempo. Es un recorrido de prueba, nunca una secuencia obligatoria para aprender.
3. Probar seis cuerdas estables en las tres primeras vistas. En la combinada explorar horizonte de 18 % a 25 % y pentagrama de hasta 30 % de la altura visible. Son hipótesis. Al pasar a Staff, aplanar la perspectiva y fundir la geometría hacia cinco líneas estables con líneas adicionales por altura. Evitar objetivos próximos en movimiento vertical inesperado. Hacer los cambios grandes entre frases y probar movimiento reducido sin transición animada.
4. Pausar, buscar, cambiar velocidad y reanudar. Recorrer dos vueltas A/B con una nota exactamente en B. Comprobar los casos del [contrato](contracts.md). Cambiar de canción sí reinicia la posición.
5. Simular adelanto, retraso, silencio deliberado, nota incorrecta y recuperación al siguiente uno. Retirar una sola ayuda y restaurarla. Verificar que una toma opcional o sugerencia ignorada nunca bloquea la siguiente vuelta.
6. Repetir en 844 × 390, 1152 × 720, un teléfono compacto y un dispositivo físico en paisaje. Comprobar acceso vertical. En cada modo visible, verificar seis cuerdas o cinco líneas completas según corresponda, lectura sin scroll de página durante la ejecución, controles sin recorte, pausa accesible y área de dibujo positiva. Registrar tamaños, modo, navegador, capturas, continuidad de audio y tiempos de cuadro frente al objetivo de 60 fps.

## Material de regresión

| Material existente | Observar |
| --- | --- |
| Ode to Joy, 4/4 | Transiciones, notas repetidas, coincidencia de líneas de ataque |
| Amazing Grace, 3/4 | Anacrusa y tres pulsos de negra |
| Row, Row, Row Your Boat, 6/8 | Dos pulsos de negra con puntillo. La tabla de canciones especifica 6/8 aunque una nota histórica de progreso diga 3/4 |
| Jingle Bells, 4/4 | Separar nuevos ataques de una misma altura sostenida |
| Greensleeves, 6/8 | Anacrusa en compás compuesto y referencia menor |

Añadir ejemplos mínimos de silencio, acorde simultáneo y rasgueado, tresillo, síncopa ligada entre compases, shuffle, slide, voces simultáneas y cambio de tempo. Mantener visible qué casos siguen pendientes. Para cada caso comparar el dato esperado con las proyecciones, después revisar la percepción. No aprobar basándose sólo en coincidencias de texto del código.
