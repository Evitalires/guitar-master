# Estado y Progreso del Proyecto (`docs/progress.md`)

Registro de hitos, cambios de fase y bloqueos de **Guitar Master**. Los cambios rutinarios se consultan en Git.
Para historial de Fases 1–5 anteriores, ver [docs/archive/progress-history.md](archive/progress-history.md).

---

Consulta el [estado actual](current.md) y el [historial de Styleguide y sesión](archive/styleguide-history.md). Conserva hasta cinco entradas recientes y archiva las anteriores sin perder pendientes.

## Hitos y bloqueos recientes

- **2026-12-29 · M1 · Afinador**
  - Cambios · A4 de 432 a 445 Hz, referencia por cuerda, selección de entrada y corrección de octava aislada de la práctica.
  - Verificación · bun test focalizado pasó con 52 pruebas y 1449 aserciones. En práctica, Chrome detectó Mi3 en vez de Mi2 con cuarto armónico dominante. Validación física pendiente.
  - Visual · Chrome con micrófono simulado y referencia de 110 Hz. [Vertical](tuner-evidence/tuner-360.png) y [horizontal](tuner-evidence/tuner-844.png).
  - Incidente · ninguno

- **2026-12-28 · Chromatic Ink · V4–V7**
  - Cambios · V4 y PL-P6 aprobados. Adopción local del sistema Deep Dark sobre UST con rejilla compartida y transporte protegido. [Entrega](phase-0/chromatic-ink-deep-dark.md#15-integracion-y-entrega).
  - Verificación · bun test focalizado pasó con 118 pruebas y 2145 aserciones en 11 archivos.
  - Visual · 28 capturas en cuatro anchos. Chrome de escritorio, paisaje y retrato. Sin validación táctil física ni revisión independiente.
  - Incidente · ninguno

- **2026-12-28 · UST P6–P7 · Entrega de software**
  - Cambios · Reanudación autorizada de L-056. Rutas de entrada, atribución por ID, teclado y revisión de octava con evidencia nueva. [Matriz y capas](phase-0/ust-p6-p7.md). LS.8 y guitarra de P3 siguen abiertas.
  - Verificación · bun test focalizado de entrada y componentes pasó con 85 pruebas. Las 6 pruebas de ventana y generalización pasaron con 518 aserciones.
  - Visual · Tras dos fallos de Bass correction (0) en paisaje con Mi3 ambiguo en lugar de Mi2, Chrome confirmó un Mi2 en escritorio, paisaje y retrato. Nueve transiciones y navegación de teclado correctas en cada ejecución.
  - Incidente · L-056

- **2026-12-28 · UST P5 · 12-Bar Blues in A**
  - Cambios · Doce compases editables en Warm-ups. LS.8 aplazada por el usuario hasta la nueva guitarra, obligatoria antes de P6.
  - Verificación · bun test tests/playlist-presets.test.ts pasó con 2 pruebas y 48 aserciones de timeline, repetición, edición, persistencia e intercambio.
  - Visual · Stage aprobado. Chrome confirmó 48 pulsos a 90 BPM y retorno a 60 BPM. Una prueba sintética de graves agotó el tiempo y pasó al repetir sin cambios. Sigue pendiente la guitarra.
  - Incidente · ninguno

- **2026-12-27 · LS.8 · Cortafuegos de prueba de graves**
  - Cambios · Reanudación autorizada. Señal aislada en playBassFixture. Se revisaron graves, informes y reintentos de acordes.
  - Verificación · Tras las colisiones en start y data y después en samples (TS2451 y TS2339), bunx tsc --noEmit pasó. `bun test tests/listener-baseline.test.ts tests/study-feedback.test.ts tests/practice-report.test.ts` pasó con 58 pruebas, 515 aserciones y 0 fallos.
  - Visual · Chrome verificó una pulsación simulada de Mi2 con una única confirmación exportada y Mock Loop.
  - Incidente · L-054

- **Archivo · 2026-12-26 · UST · Bloqueo de Staff + TAB en P3**
  - Cambios · Se añadió una variante reproducible de la matriz en Staff + TAB. El cortafuegos detuvo las correcciones después de dos reproducciones de la omisión de `seg_matrix-7`. Falta diagnosticar si el marcador del canvas omite el segmento o si el muestreo del navegador no lo observa. No se cambió producción.
  - Verificación · `bun test tests/unified-stage.test.ts tests/phase-4-player-lab.test.ts`: 19 pass, 0 fail, 18 211 aserciones.
  - Visual · En Chromium a 240 BPM × 2, el primer ensayo y la repetición tras mejorar la sonda de señal devolvieron `Unexpected projected segments` con `seg_matrix-7` ausente. Un ensayo a 160 BPM × 1,5 completó la comprobación de proyecciones pero registró `Missing or late app output: 29.33 ms` con la sonda anterior. No se certifica Staff + TAB.
  - Incidente · ninguno

### Archivo histórico

- **Chromatic Ink · 2026-12-25 — Deep Dark · V0 (Auditoría y registro)**
  - Cambios · Registrada la iniciativa transversal `Chromatic Ink — Deep Dark` (`V0`–`V7`) en [roadmap.md](phase-0/roadmap.md#iniciativa--chromatic-ink--deep-dark), con informe [chromatic-ink-deep-dark.md](phase-0/chromatic-ink-deep-dark.md). Verificado el checkpoint `feature/b2-compact-stage` en `b5f9a1a` limpio; auditados tokens (`theme.css`/`palette.ts`), componentes compartidos, deuda hex heredada, rejilla Highway, transporte protegido y solapamientos con `PL-PLAYLIST`/`UST`. Sin cambios en producción, rama, worktree, push ni merge.
  - Verificación · Línea base `bun run verify --build`: `svelte-check` 0 errores/avisos (238 archivos), `bun test` 551 pass/0 fail (60 archivos, 126 624 `expect`), build 2,58 s. `bun run verify` tras la documentación.
  - Visual · Sin capturas ni cambios visuales en V0. **Aprobación (2026-12-25):** jerarquía Canvas `#0B0F17`, Stage `#0E141E`, Panel `#121824`, Interactive `#192231`, Elevated `#202B3A`, borde sutil `#26303E`; reconciliación V1 preservando arquitectura dual, tokens musicales y tema claro; evidencia en `docs/chromatic-ink-evidence/`; V1–V4 en paralelo, V5 tras `PL-P6`/`UST P4`, V6 tras estabilizar Playlist; V5 elimina ocultamientos de Loop/presets. Investigación de historial (`git log --branches --remotes`): sin antecedente funcional del indicador cromático de 12 barras ni separador vertical; se aprueba solo como referencia visual en Styleguide (V2), sin adopción en producción hasta aprobación funcional explícita.
  - Incidente · ninguno
- **PL-PLAYLIST · 2026-12-23 · Fase 2 (Integración de reproducción)**
  - Cambios · Creado `src/engine/playlist-playback.ts` (`ActivePlaybackRef`, `createPlaylistPlaybackRef`, `createDetachedPlaybackRef`, `detachPlaybackAfterRemoval`, `detachPlaybackAfterClear`, `shouldRebuildAfterPlaylistMutation`, `resolveProgressionAfterPass`, `resolvePlaylistEntryPlayable`, `getScorablePlaylistEntryId`, `completionMessageForReason`). Integrado en `src/App.svelte` reemplazando `practiceSession` por `playlistState` + `activePlayback` desacoplado: añadir, reordenar, mover o eliminar entradas no activas nunca llama a `rebuildPass()`; eliminar la entrada activa o vaciar durante la reproducción (`clearPlaylistEntries`) desacopla el snapshot y termina limpiamente al acabar la pasada; `completePass()` puntúa usando `getScorablePlaylistEntryId`; `advanceQueue()` progresa sobre artefactos heterogéneos incluidas canciones; hidratación con `migratePersistedPlaylist` y export/import con `parseImportedPlaylistJson`. Pruebas de regresión nuevas en `tests/playlist-playback.test.ts` (8 pruebas). Sin cambios visuales de Playlist (`PL-P3`+).
  - Verificación · `bun run check` (0 errores, 0 avisos en 227 archivos), pruebas focalizadas (75 pass, 0 fail, 18 978 aserciones en 7 archivos), `bun test` (516 pass, 0 fail, 125 885 aserciones en 56 archivos) y `bun run build` (2,61 s).
  - Visual · sin cambios de UI; se conserva la interfaz heredada de `Routine` hasta `PL-P3`–`PL-P6`.
  - Incidente · ninguno

- **UST P6–P7 · 2026-12-28 · Cortafuegos**
  - Cambios · Enrutamiento y atribución por entrada en curso. LS.8 se aplaza hasta el cierre de P7. Pendientes evaluación de capas, revisión de codificación, teclado, móvil, verificación completa y build.
  - Verificación · bun test focalizado de entrada, reproducción, estudio e informes pasó con 57 pruebas. Biome señaló lint/style/useTemplate en PlaylistModal.svelte. La edición falló al leer CP1252 y bun run check repitió el error en la línea 103. Reanudación autorizada y selector corregido.
  - Visual · Chrome de escritorio antes del cambio de teclado confirmó nueve transiciones, un flujo sintético y 269 objetivos. Guitarra pendiente.
  - Incidente · L-055

- **PL-PLAYLIST · 2026-12-23 · Fase 1 (Base de dominio)**
  - Cambios · Creado `src/engine/playlist.ts` con estado unificado `PlaylistState`, identidad única estable por entrada (duplicados permitidos), unión discriminada para las 8 categorías (`song`, `scale`, `chord`, `technique`, `rhythm`, `genre`, `ear`, `warmup`), mutaciones puras (`createPlaylistEntry`, `appendPlaylistEntries`, `insertPlaylistEntry`, `duplicatePlaylistEntry`, `selectPlaylistEntry`, `removePlaylistEntry`, `reorderPlaylistEntries`, `movePlaylistEntry`, `updatePlaylistEntryConfig`, `clearPlaylist`, `replacePlaylistEntries`, `resolvePlaylistAfterHydration`), selectores, validación runtime y conversión bidireccional con `QueueItem`. Actualizado `src/storage/db.ts` con `CURRENT_PLAYLIST_VERSION = 2`, `migratePersistedPlaylist`, `parseImportedPlaylistJson` y soporte compatible en `exportSessionJson`/`loadAppState`, distinguiendo vacío por defecto de vacío intencional sin re-semblar ejercicios. Sin cambios en `App.svelte` ni reproducción (`PL-P2`).

- **Archivo documental del 14 de diciembre de 2026 · [Conversación de diseño y Fase 0](archive/design-conversation/README.md). Se preservaron 33 mensajes, ocho citas y la imagen de referencia sin cambiar la fase activa.

El 16 de diciembre, Astra 6.3 contrastó la evaluación del proyecto con la implementación. El [roadmap](phase-0/roadmap.md) enlaza 15 [tickets por fase](phase-0/tickets.md) con criterios de aceptación y dependencias.

El usuario aprobó la enmienda a ADR-012 y autorizó ejecutar los tickets pendientes hasta la fase 6. Se comprobó el selector Staff pitch, la continuidad temporal y la preferencia guardada. El [registro de validación](phase-2-6-validation.md) recoge la evidencia y los criterios pendientes.
