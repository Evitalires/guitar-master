---
name: verify-and-close
description: >-
  Consult for verification fallbacks, repeated failures and milestone or blocker reports.
---

# Verificación y continuidad

Ejecuta pruebas específicas durante el trabajo. Tras la última edición usa `bun run verify`. Elige el nivel más alto aplicable. El verificador y el control de salida comparten el plan y separan los comprobantes de contenido de los completos.

1. **Solo contenido.** Si todos los cambios de Git son altas o modificaciones de JSON de canciones o Playlist en `src/content/{songs,presets,progressions,exercises}/` (nombre simple en minúsculas, dígitos, guion o guion bajo) o en `tests/visual/{fret-check,listener-guitar,p3-transition-matrix}.json`, el comando valida entradas, identidad, importación y timeline y ejecuta las regresiones de Playlist, reproducción y presets. Las [canciones](../../../src/content/songs/README.md) se descubren automáticamente y se validan en TAB, pentagrama y Playlist. Las otras rutas de datos no registran automáticamente elementos en la interfaz.
2. **Funcional.** Cambios de código (incluidos presets en TypeScript), UI, configuración, borrados, renombres y cambios mixtos requieren check y suite completa. `bun run verify --full` fuerza esta cobertura. Conserva las pruebas visuales y de accesibilidad pertinentes.
3. **Arquitectura y cierre.** Usa `bun run verify --build` para arquitectura, audio, DSP, transporte, workers, renderer y cualquier cierre de fase o hito. Audio, workers y renderer fuerzan el build por ruta. Ejecuta además los escenarios de navegador aplicables, incluido Mock Loop cuando corresponda. Registra por separado la evidencia física pendiente.

Aplica los criterios de [docs/test.md](../../../docs/test.md), incluidas las comprobaciones manuales pertinentes.

Si el entorno impide que Bun lea .agents, usa `node .agents/verify.ts --split` con el mismo requisito de build. Mantén los permisos y toda la cobertura. Si el lanzador falla, ejecuta por separado `bun run check`, `bun test` y, cuando corresponda, `bun run build`. Comunica lo que no pudiste verificar. El diagnóstico local queda en `.verification-error.local`. Reserva `--confirm` para comprobar una ejecución ya realizada.

## Cortafuegos

Tras dos fallos del mismo problema, detente. Registra el bloqueo y comunica el error exacto, ambos intentos y la decisión pendiente. Si identificaste la causa, añade una lección con ID estable, síntoma, causa raíz y regla preventiva.

## Registro excepcional

Los cambios rutinarios no requieren editar documentación de seguimiento. Para hitos, cambios de fase o bloqueos, conserva hasta cinco entradas fechadas en docs/progress.md, la más reciente primero. Archiva el excedente preservando enlaces. Usa de tres a cinco viñetas con estos campos una sola vez. Puedes combinar campos con ` | `.

```md
  - Cambios · <resultado o bloqueo>
  - Verificación · <comando Bun y recuento observado>
  - Visual · <estado o no aplica>
  - Incidente · <L-NNN, L-NNN o ninguno>
```

Registra mediciones reales de pruebas específicas antes de la verificación final. Si hubo un incidente, comprueba las referencias a docs/lessons.md. Usa `ninguno` solo cuando no corresponda registrar una lección.
