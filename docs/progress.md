# Estado y Progreso del Proyecto (`docs/progress.md`)

Seguimiento acotado de las **últimas sesiones activas** y bloqueos de **Guitar Master**.
Para historial de Fases 1–5 anteriores, ver [docs/archive/progress-history.md](archive/progress-history.md).

---

Consulta el [estado actual](current.md) y el [historial de Styleguide y sesión](archive/styleguide-history.md). Conserva hasta cinco entradas recientes y archiva las anteriores sin perder pendientes.

## Últimas Sesiones Completadas

Archivo documental del 14 de diciembre de 2026 · [Conversación de diseño y Fase 0](archive/design-conversation/README.md). Se preservaron 33 mensajes, ocho citas y la imagen de referencia sin cambiar la fase activa.

- **2026-12-14 · Fase 4 · Player Lab**
  - Guía con cuenta previa, clic, batería sintética, huecos, bucles A/B y respuestas simuladas. El transporte comparte evento, recorrido y vuelta entre pentagrama, TAB y mástil.
  - Tiempo inyectado para 406 selecciones A/B y 120 ataques. [Mediciones y guion manual](phase-4.md).
  - Corregidos el inicio con audio suspendido, la reanudación fuera de fase y la recuperación durante la cuenta previa. Verificación global con `bun run check`, 241 pruebas y `bun run build`.
  - Pendientes la comprobación acústica, la revisión física, el rendimiento sostenido y la aprobación visual.

- **2026-12-14 · Fase 3 · Escritura y técnica**
  - El usuario autorizó avanzar después de revisar las mejoras de Mock Loop.
  - Normalización de cuerdas, grafías y digitación. Proyección exacta de grupos, silencios, tresillos y ligaduras. Dos muestras SVG monofónicas en la guía. [Evidencia](phase-3.md).
  - Revisión independiente aplicada a la validación de cuerda, la grafía de ligaduras, los becuadros y la separación de barras. Verificación con `bun run check`, 231 pruebas y `bun run build`.
  - Pendientes la aprobación visual de los glifos, la prueba física en paisaje y la medición sostenida de Mock Loop.
  - El usuario autorizó el avance a Player Lab. Punto de partida en el commit `385680b`.

- **2026-12-14 · Fase 2 · Fundamentos de Mock Loop**
  - La guía sincroniza los ataques por evento y vuelta, actualiza sus grados y conserva las ayudas al cambiar de vista. Staff añade Fingering para mostrar la cuerda y el traste escritos.
  - El pentagrama anticipa el retorno del bucle. En movimiento reducido, el pentagrama y TAB avanzan juntos al ataque. La composición apilada mantiene accesible el transporte.
  - En Edge se midieron 120 ataques en dos vueltas y 120 combinaciones de tamaño, canción y vista. [Resultados](phase-2.md) y [diagnóstico anterior](mock-loop-audit.md).
  - La revisión independiente detectó dos límites de precisión. Las regresiones cubren un ataque único al acabar la cuenta previa y al retornar en una vuelta posterior. Verificación global con `bun run check`, 216 pruebas y `bun run build`.
  - Fase abierta. Pendientes el rendimiento sostenido y la aprobación visual en dispositivo físico.

- **2026-12-14 · Cierre de Fase 1 · Tiempo**
  - Tresillos, ocurrencias por evento, recorrido y vuelta, y desfase calibrado cubiertos mediante TDD con tiempo simulado.
  - La revisión independiente detectó dos límites de bucle. Las regresiones cubren el retorno con origen fraccionario y una longitud inferior a una negra.
  - Verificación final con check, 211 pruebas, regresiones de cinco canciones y build.
  - La siguiente fase es Fundamentos. La medición y aprobación visual de Mock Loop siguen pendientes.

- **2026-12-14 · Fase 1 · Cuenta previa y anacrusa**
  - El reloj expone la posición previa a q = 0 y conserva los límites de beatAt y progressAt.
  - Amazing Grace entra en la cuenta 3. Los tiempos fuertes llegan a 1 y 4 s con tiempo inyectado.
  - Siete casos de TDD. Verificación enfocada con 55 pruebas y 2411 aserciones. Revisión independiente sin hallazgos.
  - Sigue el tresillo de corcheas. La medición y aprobación visual de Mock Loop siguen pendientes.


