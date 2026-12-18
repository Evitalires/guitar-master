# Revisión visual de B2 y correcciones responsive (2026-12-17)

Paquete de evidencia para aprobación visual humana. **B2 sigue aislado en `src/engraving/` y no está integrado en producción.** La enmienda a ADR-011 está aprobada; esta revisión cubre la geometría visible, las restricciones reales de Guitar Master y la puerta de integración.

Los archivos originales y las mediciones completas permanecen en `docs/engraving-evidence/` (incluye variantes adicionales de 240 px en escritorio y las capturas de Ember Steps para Mock Loop).

## 1. Hojas de notación B2 — 8 capturas

`01-notation-sheets/` · fixtures `figures`, `phrase`, `voices` y `em` en escritorio (1440×900) y compacto (553×320). Evalúan calidad de grabado, glifos Bravura/SMuFL, proporciones, anotaciones y lectura musical.

| Fixture | Escritorio | Compacto |
| --- | --- | --- |
| figures | [figures-desktop.png](01-notation-sheets/figures-desktop.png) | [figures-compact.png](01-notation-sheets/figures-compact.png) |
| phrase | [phrase-desktop.png](01-notation-sheets/phrase-desktop.png) | [phrase-compact.png](01-notation-sheets/phrase-compact.png) |
| voices | [voices-desktop.png](01-notation-sheets/voices-desktop.png) | [voices-compact.png](01-notation-sheets/voices-compact.png) |
| em | [em-desktop.png](01-notation-sheets/em-desktop.png) | [em-compact.png](01-notation-sheets/em-compact.png) |

## 2. Escenarios B2 con reloj — 8 capturas

`02-clock-stages/` · los cuatro fixtures con asignaciones de **240 px** y **120 px** en viewport compacto 553×320 (capturas pausadas en el pulso 2). Evalúan composición en tiempo real, política `full`/`compact`, alineación del playhead, reducción de anotaciones y hueco de pentagrama de 6 px.

| Fixture | 240 px | 120 px |
| --- | --- | --- |
| figures | [figures-240.png](02-clock-stages/figures-240.png) | [figures-120.png](02-clock-stages/figures-120.png) |
| phrase | [phrase-240.png](02-clock-stages/phrase-240.png) | [phrase-120.png](02-clock-stages/phrase-120.png) |
| voices | [voices-240.png](02-clock-stages/voices-240.png) | [voices-120.png](02-clock-stages/voices-120.png) |
| em | [em-240.png](02-clock-stages/em-240.png) | [em-120.png](02-clock-stages/em-120.png) |

## 3. Casos límite — 2 capturas

`03-edge-cases/` · pasaje denso con colisiones de anotaciones y fallo explícito ante datos no soportados (escritorio).

- [collision.png](03-edge-cases/collision.png): 37 anotaciones, 2 carriles máximos, 0 solapes y 0 intersecciones con el pentagrama.
- [unsupported.png](03-edge-cases/unsupported.png): `RangeError: Duplicate chart event id: open` visible en el panel de error, sin sustitución silenciosa.

## 4. Mock Loop de producción — 6 capturas

`04-production-mock-loop/` · Ode to Joy en `standard-tab` a 1440, 1152, 844, 667, 553 y 390 px. Evalúan las correcciones interim de producción: escala uniforme, composición tight y apilado vertical por debajo de 814 px sin cambiar el reparto 120/240.

- [1440 px](04-production-mock-loop/ode-to-joy-1440.png)
- [1152 px](04-production-mock-loop/ode-to-joy-1152.png)
- [844 px](04-production-mock-loop/ode-to-joy-844.png)
- [667 px](04-production-mock-loop/ode-to-joy-667.png)
- [553 px](04-production-mock-loop/ode-to-joy-553.png)
- [390 px](04-production-mock-loop/ode-to-joy-390.png)

Las capturas equivalentes de Ember Steps (incluida la composición `minimal` a 1440 px) siguen disponibles en `docs/engraving-evidence/mock-loop-after-ember-*`.

## 5. Regresión de técnicas y notación en vertical — 2 capturas

`05-techniques-and-portrait/`

- [techniques-pass.png](05-techniques-and-portrait/techniques-pass.png): `tests/visual/techniques.html` con `RESULT pass` y 31 comparaciones raster en tres tamaños.
- [notation-specimens-390.png](05-techniques-and-portrait/notation-specimens-390.png): seis charts de `#sg-rhythm` a 390 px con `preserveAspectRatio="xMinYMin meet"`, escala 1 y scroll horizontal de 290 px.

## 6. Grabación de reproducción B2 con reloj

`06-b2-clock-playback/` · grabación real por CDP de `phrase` a 240 px en viewport 553×320, 15 fps, 7,2 s (108 cuadros), a 60 bpm.

- [b2-clock-playback-phrase-240.gif](06-b2-clock-playback/b2-clock-playback-phrase-240.gif) (4,5 MB)
- [b2-clock-playback-phrase-240.webp](06-b2-clock-playback/b2-clock-playback-phrase-240.webp) (613 KB, animado)

Demuestra desplazamiento continuo del track, playhead fijo en `x = 84`, `policy: full`, `fits: true`, `overflowPx: 0`, 3 vueltas disponibles y costura de bucle en torno a 6,05 s (cuadro 90, paso de `lap 0` a `lap 1`).

## 7. B2 revisado tras revisión externa

`07-revised-b2/` contiene capturas locales del B2 revisado en la evaluación real: [compact-stage-120.png](07-revised-b2/compact-stage-120.png) (encabezado fijo, 3 vueltas, staff 8 px) y [voices-sheet.png](07-revised-b2/voices-sheet.png) (clave, 4/4, alteraciones despejadas, indicador de octava, acordes anclados al inicio del compás). Las correcciones aplicadas y su validación están en [review-corrections.md](review-corrections.md). Los ZIP de `exports/` son del estado previo a la revisión.

## Criterios de aprobación antes de integrar B2

1. Proporciones Bravura, claves, alteraciones, beams, tresillos, ligaduras, voces, técnicas, strums, acentos y letras en las hojas.
2. Composición `full`/`compact` a 240/120 px, sin deformación, hueco mínimo de 6 px y playhead alineado.
3. Comportamiento de `collision` y `unsupported`.
4. Aceptación de las correcciones interim de producción y de la grabación de reproducción.
5. Aprobar o rechazar explícitamente la integración de B2 y su alcance antes de modificar producción.
