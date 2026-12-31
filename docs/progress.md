# Estado y Progreso del Proyecto (`docs/progress.md`)

Registro de hitos, cambios de fase y bloqueos de **Guitar Master**. Los cambios rutinarios se consultan en Git.
Para historial de Fases 1–5 anteriores, ver [docs/archive/progress-history.md](archive/progress-history.md).

---

Consulta el [estado actual](current.md) y el [historial de Styleguide y sesión](archive/styleguide-history.md). Conserva hasta cinco entradas recientes y archiva las anteriores sin perder pendientes.

## Hitos y bloqueos recientes

- **2026-12-31 · [M6.10–19 · Modos de reproducción](m6.md)**
  - M6.11–12 · Performance incorpora resonadores independientes y continuidad de mano y voces. Chrome verificó colas y cortes en tres bancos y tres frecuencias. Pruebas de cejilla, pulgar, cruces y desplazamiento. Falta escucha física.
  - Cambios · M6.13 incorpora 100 grabaciones acústicas CC0 a las 48 tomas adicionales previas. M6.14 modela contactos, ligados, armónicos y apagados. M6.15 añade fraseo por voz y tensión local. M6.16 modela caja, pastilla, amplificador y pantalla. M6.17 reduce el PCM y equilibra la mezcla. Cortafuegos en vertical, pendiente autorización para diagnosticar.
  - Verificación · `bun run verify --build` pasó 771 pruebas y compilación antes del registro del bloqueo. En M6.17 Chrome pasó 189 casos y nueve renders con limitador estéreo.
  - Visual · Escritorio y horizontal correctos. En 390×844 Chrome indicó `Highway or string geometry changed at seg_matrix-4` (367→401 px). Tras cambiar el ajuste de filas, `Highway or string geometry changed at seg_matrix-3` (433→467 px). Causa pendiente.
  - Incidente · L-061, L-062

- **2026-12-30 · [M4.1 · Composiciones compartidas](m41.md)**
  - Cambios · PracticeStage en Mock Loop, acciones, velocidades, afinación, ajustes de pulso y creación de entradas comunes. Revisión independiente favorable tras corregir el salto en pausa.
  - Verificación · bun test focalizado pasó 52 pruebas y 76891 aserciones en cinco archivos. Chrome comprobó siete vistas, dos saltos en pausa y la cola simulada.
  - Visual · Se conserva el diseño de producción. Sin validación física ni nueva aprobación estética.
  - Incidente · L-059

- **2026-12-30 · [M4 · Rendimiento de renderizado](m4.md)**
  - Cambios · Highway reutiliza el orden de dibujo por escena y evita copiar notas y rasgueos por fotograma.
  - Verificación · bun test pasó 46 pruebas con 1555 aserciones en 4 archivos.
  - Visual · Se conserva la geometría aprobada. Accesibilidad y dispositivos aplazados.
  - Incidente · ninguno

- **2026-12-30 · [M3 · PL-P7 y PL-P8](m3.md)**
  - Cambios · Biblioteca completa, foco, persistencia, vaciado y catálogo de ritmos. Revisión independiente aprobada tras tres correcciones.
  - Verificación · bun test pasó 104 pruebas focalizadas, 77422 aserciones. Chrome con entrada simulada y dos temas.
  - Visual · Playlist aprobada en escritorio, vertical y horizontal. Dispositivos reales pendientes. Acordes aprobados junto a la flecha de rasgueo. LF restaurado.
  - Incidente · L-058

- **2026-12-29 · [M2.2–M2.9 · Ritmos y progresiones](m2-rhythm.md)**
  - Cambios · 12 progresiones, 44 variaciones, selector de acordes, escucha y restauración. Interpretación natural pasa a [M6](m6.md).
  - Verificación · bun test focalizado pasó 62 pruebas y 85324 aserciones en cinco archivos.
  - Visual · Styleguide aprobado. Chrome verificó Song, Am7, Bossa, vals, restauración, recarga y reproducción. Falta validación física.
  - Incidente · ninguno

- **Archivo · 2026-12-31 · [M6 · Motor común](m6.md)**
  - Cambios · Motor común de cuerdas y rasgueos para práctica y Playlist. Cortafuegos resuelto tras abreviar el estado.
  - Verificación · `bun test tests/let-ring-sustain.test.ts` pasó 7 pruebas. Bun recibió EPERM en .agents. Dos intentos de `node .agents/verify.ts --split --build`, antes y después de abreviar M6, devolvieron `docs/current.md must fit 1,400 characters`. Reanudado con autorización del usuario.
  - Visual · Chrome recuperado. Mock Loop 105,8 rAF/s, p95 8,4 ms. Escucha pendiente.
  - Incidente · L-060

- **Archivo · 2026-12-29 · [M1.8 · Fidelidad de guitarra](m18.md)**
  - Cambios · Ataque, nivel, articulación y cola de muestras en los tres bancos sin cambiar el reloj ni los archivos originales.
  - Verificación · bun test focalizado pasó 23 pruebas y 338 aserciones. Chrome offline pasó 81 casos a tres frecuencias.
  - Visual · Tras dos fallos y reanudación autorizada, Chrome desktop pasó Heard · E2 → Perfect! · E2, Playlist, captura continua, exportación, seek, reset, Mock Loop y práctica individual. Pendientes escucha y aprobación acústica.
  - Incidente · L-057

- **Archivo · 2026-12-29 · [M1.7 · Técnicas avanzadas](m17.md)**
  - Cambios · Formato 1.3, gestos temporizados, vibrato combinado, armónicos, trémolo y percusión.
  - Verificación · bun test focalizado de técnicas, densidad, contenido, UI y paleta pasó 54 pruebas y 16411 aserciones. Chrome detectó los 13 eventos con nylon y acero.
  - Visual · Integración con notación convencional según aprobación condicional. Pendiente escucha física.
  - Incidente · ninguno

- **Archivo · 2026-12-29 · M1 · Afinador**
  - Cambios · A4 de 432 a 445 Hz, referencia por cuerda, selección de entrada y corrección de octava aislada de la práctica.
  - Verificación · bun test focalizado pasó con 52 pruebas y 1449 aserciones. En práctica, Chrome detectó Mi3 en vez de Mi2 con cuarto armónico dominante. Validación física pendiente.
  - Visual · Chrome con micrófono simulado y referencia de 110 Hz. [Vertical](tuner-evidence/tuner-360.png) y [horizontal](tuner-evidence/tuner-844.png).
  - Incidente · ninguno

- **Archivo · 2026-12-29 · Catálogo JSON · Navegador recuperado**
  - Cambios · Migración de Autumn Leaves y descubrimiento de canciones en [el catálogo](../src/content/songs/README.md). El resultado serializado coincide con la versión anterior.
  - Verificación · bun test focalizado pasó con 46 pruebas y 495 aserciones. Versión 1.1 con 6/8, fusas agrupadas, gestos y duración por cuerda.
  - Visual · Tras dos timeouts de 35 s, Chrome con perfil temporal fuera del sandbox descubrió y reprodujo la prueba 6/8 hasta 2 / 6. Catálogo 84 BPM, sesión 100 BPM. Sin medición física. Sonda retirada.
  - Incidente · ninguno

- **Archivo · 2026-12-28 · Chromatic Ink · V4–V7**
  - Cambios · V4 y PL-P6 aprobados. Adopción local del sistema Deep Dark sobre UST con rejilla compartida y transporte protegido. [Entrega](phase-0/chromatic-ink-deep-dark.md#15-integracion-y-entrega).
  - Verificación · bun test focalizado pasó con 118 pruebas y 2145 aserciones en 11 archivos.
  - Visual · 28 capturas en cuatro anchos. Chrome de escritorio, paisaje y retrato. Sin validación táctil física ni revisión independiente.
  - Incidente · ninguno

- **Archivo · 2026-12-27 · LS.8 · Cortafuegos de prueba de graves**
  - Cambios · Reanudación autorizada. Señal aislada en playBassFixture. Se revisaron graves, informes y reintentos de acordes.
  - Verificación · Tras las colisiones en start y data y después en samples (TS2451 y TS2339), bunx tsc --noEmit pasó. `bun test tests/listener-baseline.test.ts tests/study-feedback.test.ts tests/practice-report.test.ts` pasó con 58 pruebas, 515 aserciones y 0 fallos.
  - Visual · Chrome verificó una pulsación simulada de Mi2 con una única confirmación exportada y Mock Loop.
  - Incidente · L-054

### Archivo histórico

- **UST P6–P7 · 2026-12-28 · Entrega de software**
  - Cambios · Reanudación autorizada de L-056. Rutas de entrada, atribución por ID, teclado y revisión de octava con evidencia nueva. [Matriz y capas](phase-0/ust-p6-p7.md). LS.8 y guitarra de P3 siguen abiertas.
  - Verificación · bun test focalizado de entrada y componentes pasó con 85 pruebas. Las 6 pruebas de ventana y generalización pasaron con 518 aserciones.
  - Visual · Tras dos fallos de Bass correction (0) en paisaje con Mi3 ambiguo en lugar de Mi2, Chrome confirmó un Mi2 en escritorio, paisaje y retrato. Nueve transiciones y navegación de teclado correctas en cada ejecución.
  - Incidente · L-056

- **UST P5 · 2026-12-28 · 12-Bar Blues in A**
  - Cambios · Doce compases editables en Warm-ups. LS.8 aplazada por el usuario hasta la nueva guitarra, obligatoria antes de P6.
  - Verificación · bun test tests/playlist-presets.test.ts pasó con 2 pruebas y 48 aserciones de timeline, repetición, edición, persistencia e intercambio.
  - Visual · Stage aprobado. Chrome confirmó 48 pulsos a 90 BPM y retorno a 60 BPM. Una prueba sintética de graves agotó el tiempo y pasó al repetir sin cambios. Sigue pendiente la guitarra.
  - Incidente · ninguno

- **UST · 2026-12-26 · Bloqueo de Staff + TAB en P3**
  - Cambios · Se añadió una variante reproducible de la matriz en Staff + TAB. El cortafuegos detuvo las correcciones después de dos reproducciones de la omisión de `seg_matrix-7`. Falta diagnosticar si el marcador del canvas omite el segmento o si el muestreo del navegador no lo observa. No se cambió producción.
  - Verificación · `bun test tests/unified-stage.test.ts tests/phase-4-player-lab.test.ts`: 19 pass, 0 fail, 18 211 aserciones.
  - Visual · En Chromium a 240 BPM × 2, el primer ensayo y la repetición tras mejorar la sonda de señal devolvieron `Unexpected projected segments` con `seg_matrix-7` ausente. Un ensayo a 160 BPM × 1,5 completó la comprobación de proyecciones pero registró `Missing or late app output: 29.33 ms` con la sonda anterior. No se certifica Staff + TAB.
  - Incidente · ninguno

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
