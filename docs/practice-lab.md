# Practice Lab

Prototipo local en `/practice-lab`. La ruta `/` conserva su interfaz. El Mock Loop de `/uistyleguide` sigue disponible para comparar resultados.

## Inventario y decisiones

| Origen | Funciones | Estado |
| --- | --- | --- |
| Práctica | Escalas, acordes, canciones, cola, electivas, importar y exportar | Se reutiliza App. Escalas y acordes conservan el carril. |
| Práctica | Transporte, velocidad, bucles A/B, espera, referencia, metrónomo, batería, guitarra, entrada y tomas privadas | Mismo PracticePlayer. Falta validar sonido y dispositivos. |
| Mock Loop | TAB, notas, ambas, pentagrama solo, con TAB o con diapasón, capas y altura escrita | PracticeStage proyecta el mismo intervalo y reloj. Cuatro estudios adicionales son vistas previas sin puntuación. |
| Mock Loop | Escenarios de ataque | Simulación opcional en ajustes. Falta validar su aislamiento completo. Se conservan herramientas especializadas en el styleguide. |
| Sistema visual | Button, TextField, RhythmNotationView, HighwayCanvas y SongFretboard | Se reutilizan componentes y tokens. Faltan revisión de controles heredados, ayudas y aprobación visual. B2 sigue aislado. |

## Contrato para lecciones

`<App lab lesson={config} />` recibe `Lesson` de `src/ui/practice.ts`. Ejemplo de configuración reactiva

```ts
const config: Lesson = {
  preset: "lesson",
  views: ["tab", "staff-tab"],
  controls: { tempo: "disabled", timeline: "hidden" },
  hiddenLayers: ["lyrics"],
  locks: { view: "tab", speed: 75, layers: { lyrics: false } }
};
```

`controls` gestiona presentación y acceso. `hiddenLayers` oculta selectores. `locks` fija valores sin sustituir preferencias. `songId` permite elegir material del repertorio. Se conserva Pausa durante la reproducción. Las ayudas usan identificadores como `Transport.PlayPause` y `Stage.Staff` para comunicar incidencias por sección.

## Copiar identificadores

En `/practice-lab`, el clic principal del ratón copia el texto de la ayuda anterior a la acción, incluso sin esperar a que aparezca. Cada clic sustituye el contenido del portapapeles. Los selectores nativos y controles deshabilitados lo intentan al pulsar. La acción habitual del control se conserva. Si el navegador deniega la escritura, aparece «Copy blocked» con el texto. El teclado y la entrada táctil no activan la copia.

## Entrada en directo

`Audio.Level` mide intensidad. `Audio.Detection` muestra la altura y el modo. `Stage.InputFeedback` superpone el resultado a la vista activa. Con clic o retardo desconocido se puede comparar la altura sin puntuar el tiempo. Con batería o guitarra de acompañamiento se muestra la señal sin atribuirla al intérprete. Una lectura ambigua o fuera de la ventana no se considera una nota incorrecta.

Para evaluar el tiempo, introducir el retardo de ida y vuelta medido y silenciar clic, guitarra y batería. En modo temporizado, el aviso de omisión espera la ventana de ataque, el retardo y un margen de análisis. Es informativo y no modifica la puntuación. La espera permite comparar altura sin puntuar tiempo.

Chrome con un flujo sintético generó E4 y G4 sobre un objetivo E4. Se observaron coincidencia y discrepancia con clic, retraso y omisión en modo temporizado, y limpieza al desconectar. Un ataque de prueba produjo una lectura incierta aunque el medidor posterior mostró E4. El tono sostenido no sustituye al ataque para puntuar. Falta la comprobación con instrumento real.

## Estados de las notas

En `Stage.Highway` cada resultado identifica el ataque escrito y la vuelta. Al acertar, la cara se vuelve verde y la nota se hunde durante 90 ms, se mantiene hasta 520 ms y vuelve a su altura inicial a los 800 ms. Una altura incorrecta usa rojo y bisel ámbar al 85 %. Sin acierto detectado, la nota conserva su color y pasa a `Ghost` al 45 % en 180 ms tras la ventana de respuesta. Esto se aplica desde la primera nota de práctica, sin penalizar el silencio ni convertir las lecturas dudosas en errores. Con movimiento reducido el estado cambia sin animación. Reiniciar, buscar o cambiar de vuelta limpia las marcas.

La línea y la bola se dibujan sobre las notas y las técnicas. La etiqueta del styleguide muestra `EARLY` o `LATE` con el desfase, o `MISS` al fallar. Los aciertos a tiempo solo se vuelven verdes. En modo de simulación los desfases son sintéticos. La entrada sin retardo medido no recibe juicios de tiempo.

En las canciones monofónicas se escucha la nota actual hasta el siguiente ataque escrito. Si se espera do y se toca re antes de acertar do, se indica `MISS` en do y re sigue pendiente. Se puede corregir do mientras siga vigente. El silencio pasa a `Ghost` al vencer la nota, con margen para la captura. Los bucles reinician las marcas.

Solo después de acertar se permite anticipar una nota. Para repetir la misma altura por adelantado se exigen dos ataques separados al menos 150 ms. `Settings.TimingTolerance` recuerda este mínimo y la tolerancia de ±100 ms. Una nota reconocida fuera de la ventana de puntuación sigue verde y puede indicar `EARLY` o `LATE` sin recibir crédito adicional.

La línea de ataque, la bola y el cursor del pentagrama combinado se sitúan al 25 % del ancho del escenario, incluidas las etiquetas de cuerdas. Se comprobó en Chrome a 390, 667, 1152 y 1440 px de ancho.

En Chrome se verificaron la pulsación por toque, el color al inyectar E4 y G4, una omisión después del toque y el reinicio de marcas en un bucle de una negra. Para los acordes y técnicas de Touch & Tone se comprobaron los estados con simulación, sin evaluar la interpretación real de esas técnicas.

## Evidencia y pendientes

Chrome sin interfaz y silenciado. En pruebas incrementales se montaron 9 canciones por 7 vistas. Enter inició y pausó sin perder el foco tras cambiar de vista. Se comprobaron 667x375, 844x390, 390x844 y 1152x720 con pentagrama y TAB sin desbordamiento de documento. Una prueba de propiedades en caliente cambió de pentagrama a pentagrama con TAB y de 90 a 115 BPM sin salir de reproducción. No equivale a validación de rendimiento, sincronía acústica, tacto o aprobación visual.

L-053 resuelto. La proyección se declara antes de los derivados y las pruebas comprueban los contratos de lectura de cada vista. La matriz dirigida de nueve archivos pasó 81 pruebas con 4968 aserciones.

Se comprobaron el intervalo A/B entre 1 y 3, el cambio de unidad a negra con puntillo, la referencia tonal y el modo de color. El puntero y la pulsación larga emulada mostraron la ayuda de Play sin activarlo. La simulación tardía indicó 50 ms, retiró la entrada por toque y la restauró al salir. La guía de técnicas inició la reproducción desde el ataque elegido y se cargaron las 18 muestras locales. Chrome estaba silenciado.

Quedan pendientes la escucha y el micrófono reales, la legibilidad en teléfono, la medición sostenida y la aprobación visual. Los controles experimentales de cámara y transiciones siguen en el styleguide. Conservar las implementaciones anteriores hasta confirmar paridad y obtener aprobación visual.
