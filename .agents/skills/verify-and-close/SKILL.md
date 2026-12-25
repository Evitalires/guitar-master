---
name: verify-and-close
description: >-
  Consult for verification fallbacks, repeated failures and milestone or blocker reports.
---

# Verificación y continuidad

Ejecuta pruebas específicas durante el trabajo. Tras la última edición usa `bun run verify`. Añade `--build` al cerrar fase o modificar audio, workers o renderer. Aplica los criterios de [docs/test.md](../../../docs/test.md), incluidas las comprobaciones manuales pertinentes.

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
