# Registro de Lecciones Aprendidas (`docs/lessons.md`)

Registro estructurado de errores reales encontrados durante el desarrollo para evitar que se repitan.

---

## Plantilla (3 Puntos)

```markdown
### [YYYY-MM-DD] Título corto del incidente
- **Síntoma:** Qué falló o qué comportamiento inesperado se observó (incluyendo comando o pantalla).
- **Causa raíz:** Por qué ocurrió exactamente (dato, tipo, concurrencia, API de navegador, etc.).
- **Regla preventiva:** Regla concreta o check automático para que no vuelva a ocurrir.
```

---

## Historial de Incidencias

### [2026-12-04] Reemplazos de marcado y finales de línea en Svelte
- **Síntoma:** `bunx biome check` señaló diferencias de formato en `src/App.svelte` después de insertar marcado del medidor del micrófono.
- **Causa raíz:** El reemplazo dirigido reescribió el archivo con finales de línea distintos a los del resto del documento.
- **Regla preventiva:** Preservar la codificación y los finales de línea al modificar marcado dentro de líneas largas, y ejecutar Biome después de esos cambios.

### [2026-12-04] Estilo sin uso al compactar el panel del micrófono
- **Síntoma:** `svelte-check` advirtió que `.mic-panel small` ya no coincidía con ningún elemento tras quitar el texto visible del panel.
- **Causa raíz:** Se reemplazó el marcado del estado y el nivel, pero quedó su regla CSS anterior.
- **Regla preventiva:** Al reemplazar un bloque de marcado, buscar y eliminar los selectores exclusivos del contenido retirado; mantener `svelte-check` sin advertencias.

### [2026-12-03] Las pruebas de cola no cubrían el estado compartido de la UI
- **Síntoma:** Las pruebas de append/preview pasaban, aunque Routine, Now y Up Next podían no actualizarse juntos desde los controles.
- **Causa raíz:** Se probaban funciones de cola aisladas, mientras la pantalla mantenía la cola y el índice actual en estados separados; no había una prueba del objeto de sesión usado por las vistas.
- **Regla preventiva:** Mantener una sola fuente de estado para la sesión, derivar de ella la cola actual y la vista previa, y añadir pruebas de transición para ese contrato antes de conectar controles.

### [2026-12-03] El tablero excedía el alto y ancho de la ventana
- **Síntoma:** La vista de práctica mostraba barras de desplazamiento de página y algunos controles quedaban fuera del viewport.
- **Causa raíz:** El selector usaba `100vw` dentro de un contenedor con padding, y el canvas calculaba su alto solo desde el ancho aunque el layout tuviera espacio vertical limitado.
- **Regla preventiva:** En pantallas de práctica de una sola vista, limitar el shell al viewport, usar tracks `minmax(0, 1fr)` y dimensionar el canvas contra el área disponible.

### [2026-12-03] La hidratación restauraba la cola inicial antigua
- **Síntoma:** Routine seguía mostrando ocho ejercicios de ejemplo y una adición rápida podía desaparecer al terminar la carga inicial.
- **Causa raíz:** La migración conocía solo una lista exacta de seis elementos y el callback de carga reemplazaba la cola reactiva sin comprobar si el usuario ya la había editado.
- **Regla preventiva:** Versionar migraciones de estado y probar tanto las colas heredadas reales como una edición hecha antes de completar la hidratación.

### [2026-12-02] Marcado de fin en manejadores de arrastre Svelte
- **Síntoma:** `svelte-check` informó un error de análisis al rehacer las secciones arrastrables de la pantalla.
- **Causa raíz:** Un atributo `ondragend` quedó sin su llave de cierre antes de empezar el siguiente elemento.
- **Regla preventiva:** Al editar marcado Svelte compacto, revisar cada atributo con expresión y compilar enseguida; conservar `svelte-check` en cero errores y advertencias.

### [2026-12-02] Controles de arrastre en secciones Svelte
- **Síntoma:** `svelte-check` rechazó una etiqueta de cierre tras cambiar el bloque del micrófono y luego avisó que los elementos con eventos de arrastre necesitan un rol accesible.
- **Causa raíz:** El cierre conservó el nombre de la etiqueta anterior y las secciones interactivas no exponían un grupo accesible apropiado.
- **Regla preventiva:** Al cambiar un contenedor semántico, revisar apertura y cierre juntos; añadir un rol apropiado a los contenedores con eventos de arrastre y mantener `svelte-check` en cero advertencias.
