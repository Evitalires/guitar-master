# Estado y Progreso del Proyecto (`docs/progress.md`)

Registro de hitos, cambios de fase y bloqueos de **Guitar Master**. Los cambios rutinarios se consultan en Git.
Para historial de Fases 1–5 anteriores, ver [docs/archive/progress-history.md](archive/progress-history.md).

---

Consulta el [estado actual](current.md) y el [historial de Styleguide y sesión](archive/styleguide-history.md). Conserva hasta cinco entradas recientes y archiva las anteriores sin perder pendientes.

## Hitos y bloqueos recientes

- **2026-12-23 · PL-PLAYLIST · Fase 2 (Integración de reproducción)**
  - Cambios · Creado `src/engine/playlist-playback.ts` (`ActivePlaybackRef`, `createPlaylistPlaybackRef`, `createDetachedPlaybackRef`, `detachPlaybackAfterRemoval`, `detachPlaybackAfterClear`, `shouldRebuildAfterPlaylistMutation`, `resolveProgressionAfterPass`, `resolvePlaylistEntryPlayable`, `getScorablePlaylistEntryId`, `completionMessageForReason`). Integrado en `src/App.svelte` reemplazando `practiceSession` por `playlistState` + `activePlayback` desacoplado: añadir, reordenar, mover o eliminar entradas no activas nunca llama a `rebuildPass()`; eliminar la entrada activa o vaciar durante la reproducción (`clearPlaylistEntries`) desacopla el snapshot y termina limpiamente al acabar la pasada; `completePass()` puntúa usando `getScorablePlaylistEntryId`; `advanceQueue()` progresa sobre artefactos heterogéneos incluidas canciones; hidratación con `migratePersistedPlaylist` y export/import con `parseImportedPlaylistJson`. Pruebas de regresión nuevas en `tests/playlist-playback.test.ts` (8 pruebas). Sin cambios visuales de Playlist (`PL-P3`+).
  - Verificación · `bun run check` (0 errores, 0 avisos en 227 archivos), pruebas focalizadas (75 pass, 0 fail, 18 978 aserciones en 7 archivos), `bun test` (516 pass, 0 fail, 125 885 aserciones en 56 archivos) y `bun run build` (2,61 s).
  - Visual · sin cambios de UI; se conserva la interfaz heredada de `Routine` hasta `PL-P3`–`PL-P6`.
  - Incidente · ninguno
- **2026-12-23 · PL-PLAYLIST · Fase 1 (Base de dominio)**
  - Cambios · Creado `src/engine/playlist.ts` con estado unificado `PlaylistState`, identidad única estable por entrada (duplicados permitidos), unión discriminada para las 8 categorías (`song`, `scale`, `chord`, `technique`, `rhythm`, `genre`, `ear`, `warmup`), mutaciones puras (`createPlaylistEntry`, `appendPlaylistEntries`, `insertPlaylistEntry`, `duplicatePlaylistEntry`, `selectPlaylistEntry`, `removePlaylistEntry`, `reorderPlaylistEntries`, `movePlaylistEntry`, `updatePlaylistEntryConfig`, `clearPlaylist`, `replacePlaylistEntries`, `resolvePlaylistAfterHydration`), selectores, validación runtime y conversión bidireccional con `QueueItem`. Actualizado `src/storage/db.ts` con `CURRENT_PLAYLIST_VERSION = 2`, `migratePersistedPlaylist`, `parseImportedPlaylistJson` y soporte compatible en `exportSessionJson`/`loadAppState`, distinguiendo vacío por defecto de vacío intencional sin re-semblar ejercicios. Sin cambios en `App.svelte` ni reproducción (`PL-P2`).
- **2026-12-23 · PL-PLAYLIST · Fase 0 (Investigación y planificación)**
  - Cambios · Registrada la iniciativa **Practice Lab — Unified Playlist System** (`PL-PLAYLIST`, sub-hitos `PL-P0`–`PL-P8`) en [roadmap.md](phase-0/roadmap.md#iniciativa--practice-lab--unified-playlist-system-pl-playlist) y referenciada en [current.md](current.md), sin renumerar fases 0–8 ni tocar código de producción. Documentados el mapeo de **Chromatic Ink — Refined** sobre tokens existentes de `theme.css`, la auditoría de `Routine`/`Queue`/`Electives`, riesgos de continuidad (`removeQueueItem`/`moveQueueItem`/`completePass`/`advanceQueue`), cobertura actual y cambios locales previos de Settings preservados.
- **2026-12-22 · Marcadores A/B alineados con el metrónomo**
  - Cambios · `Timeline.Start` y `Timeline.End` comparten ancho fijo de 39 px con `Transport.Metronome` en el panel de reproducción, conservando sus `data-part` y el ajuste de Practice Lab. Añadida prueba de regresión en `tests/ui-components.test.ts`.
- **2026-12-20 · Harness, ejecución, calidad y catálogo**
  - Cambios · [Contrato por intento](model-routing.md#contrato-de-ejecución-por-intento), calidad declarada por tarea y pruebas Python integradas en Bun. [GM02](archive/gm-bench-02.md) incorpora herramientas de planificación, evaluación y comparación. Piloto detenido. [Catálogo y política](model-routing.md#identidad-y-política) separados sin cambiar preferencias. [Simulación Astra](model-routing.md#simulación-de-esfuerzo-astra) sin despacho. [Lanzador Node](model-routing.md#portabilidad-del-harness) opcional para estado, contexto y verificación.
  - Verificación · `bun test tests/harness.test.ts` — 23 pruebas, 212 aserciones. `bun run verify` pasó 364 pruebas sin editar progreso, estado ni lecciones.
- **Archivo documental del 14 de diciembre de 2026 · [Conversación de diseño y Fase 0](archive/design-conversation/README.md). Se preservaron 33 mensajes, ocho citas y la imagen de referencia sin cambiar la fase activa.

El 16 de diciembre, Astra 6.3 contrastó la evaluación del proyecto con la implementación. El [roadmap](phase-0/roadmap.md) enlaza 15 [tickets por fase](phase-0/tickets.md) con criterios de aceptación y dependencias.

El usuario aprobó la enmienda a ADR-012 y autorizó ejecutar los tickets pendientes hasta la fase 6. Se comprobó el selector Staff pitch, la continuidad temporal y la preferencia guardada. El [registro de validación](phase-2-6-validation.md) recoge la evidencia y los criterios pendientes.
