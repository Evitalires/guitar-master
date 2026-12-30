# Practice Lab · guitarra acústica

[M1.8 · Medición y escucha actuales](m18.md). El resto documenta la integración inicial.

- Electric clean conserva el banco FreePats y el fallback original.
- Steel-string: 15 muestras WAV de Martin HD28 (Jeff Learman, CC0).
- Nylon-string: 19 muestras FLAC de FreePats Spanish Classical Guitar (CC0).
- Se comparten reloj, ataques, articulaciones, metrónomo, silencios y evaluación.
- Preferencias locales de instrumento y volumen; carga al habilitar sonido y caché por AudioContext.
- Al cambiar de instrumento en reproducción, los ataques ya programados conservan su voz;
  los siguientes usan el banco nuevo cuando termina su carga. No se reinicia el reloj.
- El control de volumen afecta sólo a la guitarra y a los rasgueos apagados. El volumen
  inicial es 100 % para conservar el nivel eléctrico existente.
- Una carga acústica incompleta conserva el banco anterior o vuelve al eléctrico, con aviso.

## Integración local

PR #1, `25f394b`. Chrome sin salida audible decodificó los 34 archivos. Se cambió de acero a nailon con reproducción activa y se recuperó nailon al 42 % al recargar. Pendientes escucha y aprobación física y visual.

## Verificación original de la rama

- 34 archivos: tamaños, cabeceras y SHA Git coinciden con los originales; ffprobe
  pudo leer su duración. Total: 4 721 880 bytes.
- 6/6 pruebas específicas ejecutadas con Node 24, sustituyendo únicamente el
  import del ejecutor bun:test por node:test y añadiendo extensiones de resolución
  en una copia de verificación local.
- `bun run verify --build` bloqueado: `bun: command not found`. Sin checkout completo
  por error de certificado HTTPS. No se ha aprobado la integración ni validado Svelte,
  Biome, build, rendimiento, escucha o interacción física.
- Pendiente: recorrer Mock Loop y Practice Lab con el criterio de
  [player-lab](phase-0/player-lab.md), comprobar volumen, cambio activo, seek,
  A/B, acordes simultáneos, medios tonos, técnicas, carga fallida y recarga de página.
- Fuentes y mapeos: [src/audio/samples/README.md](../src/audio/samples/README.md).
