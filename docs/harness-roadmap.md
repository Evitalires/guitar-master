# Roadmap del harness · V3 y Routing V2

Registro autoritativo de tareas de migración del harness. No sustituye el [estado actual](current.md), el [progreso](progress.md), las [decisiones](decisions.md) ni las políticas de [enrutamiento](model-routing.md). Las tareas se recuperan con `bun .agents/context.ts harness H-XXX`.

Estados admitidos: Pendiente, Listo, En progreso, Bloqueado, Pendiente de revisión, Completado. Ninguna tarea pasa a Completado sin verificación y revisión exigidas.

## H-001 · Baseline y compatibilidad con GLM

- **Objetivo:** medir el harness actual y verificar compatibilidad con GLM 5.3 Free sin cambiar contratos existentes.
- **Estado:** Pendiente.
- **Riesgo:** Bajo.
- **Dependencias:** Ninguna.
- **Archivos:** `.agents/router.ts`, `.agents/usage.ts`, `tests/task-router.test.ts`, `docs/model-routing.md`.
- **Requisitos:** registrar línea base de pruebas, catálogo y rutas; aceptar identificadores GLM sin fallos de descubrimiento.
- **Aceptación:** pruebas de ruta y uso para GLM; comportamiento previo conservado.
- **Revisión:** Estándar.
- **Verificación:** `bun run check`, `bun test`, evidencia de línea base.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** ejecutar la inspección inicial y registrar la línea base.

## H-002 · Enrutamiento premium con Astra primero

- **Objetivo:** evaluar Astra Medium como configuración premium por defecto frente a Sol y documentar coste/calidad.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** H-001.
- **Archivos:** `.agents/router.ts`, `.agents/routing.local`, `docs/model-routing.md`, `tests/task-router.test.ts`.
- **Requisitos:** respetar pines explícitos, proveedores disponibles, cortafuegos y cuotas; no sustituir modelos en silencio.
- **Aceptación:** decisión premium determinista y probada con catálogos de ejemplo.
- **Revisión:** Arquitectónica.
- **Verificación:** `bun test tests/task-router.test.ts`, `bun run route --catalog`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** comparar preferencias y documentar la política propuesta.

## H-003 · Selección según esfuerzo de razonamiento

- **Objetivo:** representar el esfuerzo recomendado como decisión determinista del router.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** H-001, H-002.
- **Archivos:** `.agents/router.ts`, `.agents/skills/task-router/SKILL.md`, `tests/task-router.test.ts`.
- **Requisitos:** distinguir esfuerzo recomendado de modelo seleccionado y no aplicarlo si el anfitrión no lo soporta.
- **Aceptación:** decisiones y pruebas cubren categorías y esfuerzos; el anfitrión conserva la última palabra.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/task-router.test.ts`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** definir el campo y su contrato de salida.

## H-004 · Evaluación de Terra y Luna

- **Objetivo:** registrar Terra y Luna con criterios de elegibilidad, coste y tareas mecánicas.
- **Estado:** Pendiente.
- **Riesgo:** Bajo.
- **Dependencias:** H-001.
- **Archivos:** `.agents/router.ts`, `docs/model-routing.md`, `tests/task-router.test.ts`.
- **Requisitos:** no inventar disponibilidad ni métricas; usar catálogo y datos observados.
- **Aceptación:** Terra y Luna se enrutan solo cuando corresponda y las ausencias se explican.
- **Revisión:** Estándar.
- **Verificación:** `bun run route --catalog`, `bun test tests/task-router.test.ts`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** incorporar entradas al catálogo con pruebas de exclusión.

## H-005 · Perfiles premium, híbrido y solo gratuito

- **Objetivo:** separar disponibilidad de recursos de las estrategias economía, equilibrada y calidad.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** H-002, H-003, H-006.
- **Archivos:** `.agents/router.ts`, `.agents/routing.local`, `docs/model-routing.md`, `tests/task-router.test.ts`.
- **Requisitos:** perfiles deterministas, compatibles con pines y sin degradar silenciosamente.
- **Aceptación:** cada perfil tiene reglas explícitas y pruebas de solape y exclusión.
- **Revisión:** Arquitectónica.
- **Verificación:** `bun test tests/task-router.test.ts`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** diseñar la matriz de perfiles.

## H-006 · Gestión compartida de cuotas

- **Objetivo:** extender el enfriamiento de modelos a ámbitos de recurso y cuotas compartidas.
- **Estado:** Pendiente.
- **Riesgo:** Alto.
- **Dependencias:** H-001.
- **Archivos:** `.agents/router.ts`, `.agents/state.ts`, `.routes.local`, `tests/task-router.test.ts`.
- **Requisitos:** conservar cortafuegos de dos intentos, cuotas por hilo y límites globales sin perder estado.
- **Aceptación:** pruebas de cuota agotada, reinicio, ámbitos y recuperación sin bucles.
- **Revisión:** Arquitectónica.
- **Verificación:** `bun test tests/task-router.test.ts`, `bun test tests/harness.test.ts`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** modelar ámbitos y migrar el formato local.

## H-007 · Integración de capacidades del anfitrión

- **Objetivo:** separar la intención del router de la ejecución real y detectar capacidades por anfitrión.
- **Estado:** Pendiente.
- **Riesgo:** Alto.
- **Dependencias:** H-001, H-002.
- **Archivos:** `.agents/router.ts`, `docs/model-routing.md`, documentación de anfitriones.
- **Requisitos:** no afirmar delegación o hooks activos sin evidencia; declarar limitaciones por anfitrión.
- **Aceptación:** matriz de capacidades documentada y comprobada cuando el host lo permita.
- **Revisión:** Arquitectónica.
- **Verificación:** pruebas de simulación y comprobación de anfitrión disponible.
- **Evidencia:** Pendiente.
- **Bloqueos:** Depende de capacidades observables de T3 Code, OpenCode, Codex y Antigravity.
- **Próximo paso:** inventariar anfitriones y señales disponibles.

## H-008 · Enrutamiento consciente de la continuidad de contexto

- **Objetivo:** considerar la continuidad y el coste de reconstrucción al cambiar de modelo o proveedor.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** H-007.
- **Archivos:** `.agents/router.ts`, `.agents/skills/task-router/SKILL.md`, `tests/task-router.test.ts`.
- **Requisitos:** mantener prefijo estable cuando el anfitrión lo permita y evitar cambios innecesarios de modelo.
- **Aceptación:** pruebas de cambio, permanencia y caché; decisión explicada en la salida del router.
- **Revisión:** Arquitectónica.
- **Verificación:** `bun test tests/task-router.test.ts`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** definir la señal de continuidad.

## H-009 · Recuperación de contexto con presupuesto

- **Objetivo:** limitar búsquedas amplias y permitir referencias relacionadas en una operación acotada.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** H-001.
- **Archivos:** `.agents/context.ts`, `tests/harness.test.ts`, `AGENTS.md`.
- **Requisitos:** coincidencia exacta de ADR, lección y tarea; presupuesto combinado; nunca omitir contexto obligatorio en silencio.
- **Aceptación:** índice acotado, recuperación individual de H-XXX y pruebas de límites.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/harness.test.ts`, `bun .agents/context.ts harness H-001`.
- **Evidencia:** `context.ts` ya reconoce H-XXX; falta presupuesto combinado y pruebas de truncado.
- **Bloqueos:** Ninguno.
- **Próximo paso:** añadir presupuesto y pruebas de exceso.

## H-010 · Telemetría automática de peticiones

- **Objetivo:** registrar uso y peticiones cuando el anfitrión exponga metadatos fiables.
- **Estado:** Pendiente.
- **Riesgo:** Alto.
- **Dependencias:** H-001, H-007.
- **Archivos:** `.agents/usage.ts`, `.usage.local`, `docs/model-routing.md`.
- **Requisitos:** no registrar credenciales ni trazas externas sin aprobación; distinguir caché desconocida de cero.
- **Aceptación:** esquema versionado, compatibilidad manual y pruebas de privacidad.
- **Revisión:** Arquitectónica y privacidad.
- **Verificación:** `bun test tests/harness.test.ts`, `bun run harness:usage`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Depende de metadatos reales del anfitrión.
- **Próximo paso:** documentar campos disponibles por host.

## H-011 · Medición de resultados por tarea

- **Objetivo:** separar coordinación, aceptación de tarea y resultado medido.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** H-010.
- **Archivos:** `.agents/usage.ts`, `.agents/state.ts`, `.usage.local`, `tests/harness.test.ts`.
- **Requisitos:** no fabricar métricas ni presentar estimaciones como hechos; registrar tarea y veredicto.
- **Aceptación:** esquema de resultados, consultas y pruebas de compatibilidad.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/harness.test.ts`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** definir el registro mínimo de resultado.

## H-012 · Hooks portables y correcciones del doctor

- **Objetivo:** eliminar rutas absolutas dependientes de la máquina y alinear doctor con la configuración real.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** Ninguna.
- **Archivos:** `.agents/hooks.json`, `.agents/doctor.ts`, `.agents/hooks/guard.ts`, `tests/harness.test.ts`.
- **Requisitos:** conservar la protección de archivos sensibles y los comandos relativos.
- **Aceptación:** doctor comprueba la configuración portable y falla ante desviaciones.
- **Revisión:** Estándar.
- **Verificación:** `bun run harness:doctor`, `bun test tests/harness.test.ts`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** normalizar el comando de hooks y su expectativa.

## H-013 · Integración de aplicación en tiempo de ejecución

- **Objetivo:** verificar que los hooks y protecciones se ejecutan en cada anfitrión real.
- **Estado:** Pendiente.
- **Riesgo:** Alto.
- **Dependencias:** H-007, H-012.
- **Archivos:** `.agents/hooks.json`, `.agents/hooks/guard.ts`, documentación de anfitriones.
- **Requisitos:** no confundir pruebas simuladas con ejecución real; registrar evidencia por host.
- **Aceptación:** matriz de enforcement observado con lecturas permitidas y escrituras protegidas denegadas.
- **Revisión:** Arquitectónica.
- **Verificación:** prueba real por anfitrión disponible y `bun run harness:doctor`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Depende de anfitriones disponibles.
- **Próximo paso:** ejecutar una prueba controlada por anfitrión.

## H-014 · Mejoras de verificación y estado

- **Objetivo:** mantener puertas deterministas, huellas y recibos reutilizables sin duplicar responsabilidades.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** Ninguna.
- **Archivos:** `.agents/verify.ts`, `.agents/state.ts`, `.agents/doctor.ts`, `tests/harness.test.ts`.
- **Requisitos:** no reutilizar recibos obsoletos; validar enlaces y límites de estado.
- **Aceptación:** pruebas de huella, recibo, cambio de estado y fallo de enlace.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/harness.test.ts`, `bun run harness:doctor`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** identificar brechas en las pruebas actuales.

## H-015 · Cobertura de regresión

- **Objetivo:** cubrir routing, gobernanza, contexto y verificación con pruebas acotadas.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** H-001.
- **Archivos:** `tests/harness.test.ts`, `tests/task-router.test.ts`.
- **Requisitos:** añadir regresiones por tarea sin debilitar aserciones ni omitir pruebas.
- **Aceptación:** cada cambio del harness tiene prueba de comportamiento y borde.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/harness.test.ts tests/task-router.test.ts`.
- **Evidencia:** Pendiente.
- **Bloqueos:** Ninguno.
- **Próximo paso:** mantener la matriz de cobertura al cerrar cada tarea.

## H-016 · Benchmarks controlados de modelos y harness

- **Objetivo:** medir coste, latencia, calidad y reutilización con condiciones comparables.
- **Estado:** Pendiente.
- **Riesgo:** Medio.
- **Dependencias:** H-002, H-004, H-005, H-006, H-010, H-011, H-015.
- **Archivos:** `.agents/usage.ts`, documentación de resultados, pruebas de harness.
- **Requisitos:** separar carga, caché y esfuerzo; no extrapolar métricas agregadas a eficiencia por tarea.
- **Aceptación:** protocolo reproducible y resultados registrados con límites.
- **Revisión:** Arquitectónica.
- **Verificación:** ejecución controlada y revisión de resultados.
- **Evidencia:** Pendiente.
- **Bloqueos:** Depende de telemetría y perfiles estables.
- **Próximo paso:** definir el protocolo mínimo de medición.
