# Roadmap del harness · V3 y Routing V2

**Plan en pausa.** Este registro conserva los tickets y sus revisiones pendientes. Los próximos pasos de cada ticket solo se retoman por petición explícita. Para trabajo de producto, sigue [AGENTS.md](../AGENTS.md) y el [estado actual](current.md). El catálogo, la selección de modelos y las mediciones quedan fuera del flujo habitual.

Puedes leer directamente las secciones o usar `bun .agents/context.ts harness H-XXX`. El asistente de consulta admite `--also` y un presupuesto conjunto de 8192 bytes ajustable con `--bytes`. Si devuelve código 2, continúa desde el `--offset` indicado para recuperar el resto.

Estados admitidos: Pendiente, Listo, En progreso, Bloqueado, Pendiente de revisión, Completado. Ninguna tarea pasa a Completado sin verificación y revisión exigidas.

Plan aprobado el 18-12-2026. Los 16 estados originales eran Pendiente. La evidencia parcial no cierra tickets. «Dependencias» conserva el contrato original. Las propuestas solo separan entregas, sin dispensar verificaciones ni revisiones. Base H-001 significa la medición sin GLM. [Informe, orden, pruebas y reversión](archive/harness-v3-audit.md).

P0 prepara medición y cierre, P1 permite ensayos aislados, P2 compara y P3 queda diferido. S indica cambio local, M cruza contratos y L requiere varios entornos o estado persistente. AL, AM y AH indican Astra Light, Medium y High en orden de intervención. Toda asignación es provisional.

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
- **Evidencia:** Base d543554 verificada, siete claves estáticas. GLM ausente en modelKey y uso. [Paso 29](model-routing.md#identidad-y-política) con catálogo separado y compatibilidad sintética de las siete claves en ambos formatos.
- **Plan:** Dividir · P0 · S · AM.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Congelar referencia para comparar. Diferir GLM hasta disponer de ID y necesidad, probar ruta y uso antes del cierre.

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
- **Evidencia:** [Paso 30](model-routing.md#simulación-de-esfuerzo-astra) con escenarios sintéticos sin despacho. La política balanced inicia implementación con Sol, quality con Astra. P03 falló cierre, P04 100.
- **Plan:** Revisar · P1 · M · AM.
- **Dependencias propuestas:** Base H-001, inventario H-007, H-006, H-014 y H-011.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Revisión arquitectónica independiente y evaluación de coste y calidad antes de cambiar preferencias.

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
- **Evidencia:** Request y select siguen sin cambios. La simulación del paso 30 distingue el esfuerzo mínimo del recomendado y comprueba el soporte declarado.
- **Plan:** Retener · P1 · S · AM.
- **Dependencias propuestas:** Base H-001, H-002 e inventario H-007.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Probar esfuerzo solicitado, soportado y efectivo para evitar equivalencias falsas.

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
- **Evidencia:** Luna ya es candidata mecánica sin ejecución probada. Terra ausente.
- **Plan:** Diferir · P3 · M · AM.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Medir solo con catálogo confirmado y ventaja plausible para ampliar alternativas.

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
- **Evidencia:** Tres estrategias y exclusiones, sin perfil independiente.
- **Plan:** Retener · P1 · M · AM.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Cruzar perfil y estrategia para impedir consumo fuera del recurso autorizado.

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
- **Evidencia:** cooldowns cubre modelo e hilo o reset global por modelo, sin grupo compartido.
- **Plan:** Dividir · P1 · L · AM.
- **Dependencias propuestas:** Base H-001, inventario H-007 y contrato H-010.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Definir grupos confirmados y probar concurrencia para evitar reintentos sobre saldo común.

## H-007 · Integración de capacidades del anfitrión

- **Objetivo:** separar la intención del router de la ejecución real y detectar capacidades por anfitrión.
- **Estado:** En progreso.
- **Riesgo:** Alto.
- **Dependencias:** H-001, H-002.
- **Archivos:** `.agents/router.ts`, `docs/model-routing.md`, documentación de anfitriones.
- **Requisitos:** no afirmar delegación o hooks activos sin evidencia; declarar limitaciones por anfitrión.
- **Aceptación:** matriz de capacidades documentada y comprobada cuando el host lo permita.
- **Revisión:** Arquitectónica.
- **Verificación:** pruebas de simulación y comprobación de anfitrión disponible.
- **Evidencia:** [Contrato de intento del paso 26](model-routing.md#contrato-de-ejecución-por-intento) con seis pruebas sintéticas. Sin adaptadores activos. [Inventario local por versión](model-routing.md#inventario-local-h-007) del 18-12-2026 y contraste con GM01. Simulación de harness y router, 19 pruebas y 127 aserciones.
- **Plan:** Dividir · P0 · M · AM.
- **Dependencias propuestas:** Base H-001 para inventario, añadir H-002 para integración.
- **Bloqueos:** Integración condicionada a H-002, autorización de enrutamiento y revisión arquitectónica independiente. Antigravity sin CLI confirmada.
- **Próximo paso:** Contrastar solicitud y ejecución efectiva con evidencia autorizada por anfitrión. Conservar desconocidos y mantener H-013 pendiente.

## H-008 · Enrutamiento consciente de la continuidad de contexto

- **Objetivo:** considerar la continuidad y el coste de reconstrucción al cambiar de modelo o proveedor.
- **Estado:** En progreso.
- **Riesgo:** Medio.
- **Dependencias:** H-007.
- **Archivos:** `.agents/router.ts`, `.agents/skills/task-router/SKILL.md`, `tests/task-router.test.ts`.
- **Requisitos:** mantener prefijo estable cuando el anfitrión lo permita y evitar cambios innecesarios de modelo.
- **Aceptación:** pruebas de cambio, permanencia y caché; decisión explicada en la salida del router.
- **Revisión:** Arquitectónica.
- **Verificación:** `bun test tests/task-router.test.ts`.
- **Evidencia:** telemetry.ts compara eventos enlazados de la misma tarea por modelo y proveedor confirmados. Pruebas de permanencia, cambio, caché cero y señal ausente.
- **Plan:** Dividir · P1 · M · AM.
- **Dependencias propuestas:** Inventario H-007 y H-010 para medir, H-007 completo y H-003 para decidir.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Revisión arquitectónica. Esperar H-007 completo, H-003 y autorización explícita antes de modificar decisiones del router.

## H-009 · Recuperación de contexto con presupuesto

- **Objetivo:** limitar búsquedas amplias y permitir referencias relacionadas en una operación acotada.
- **Estado:** Completado.
- **Riesgo:** Medio.
- **Dependencias:** H-001.
- **Archivos:** `.agents/context.ts`, `tests/harness.test.ts`, `AGENTS.md`.
- **Requisitos:** coincidencia exacta de ADR, lección y tarea; presupuesto combinado; nunca omitir contexto obligatorio en silencio.
- **Aceptación:** índice acotado, recuperación individual de H-XXX y pruebas de límites.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/harness.test.ts`, `bun .agents/context.ts harness H-001`.
- **Evidencia:** Revisión estándar del 18-12-2026. H-001 aislado por CLI. Se comprobó la identidad de ADR, lección y tarea incluso con referencias en otros títulos. El índice y la consulta mixta se reconstruyeron sin pérdidas dentro del presupuesto UTF-8 por página. Pasaron las 15 pruebas del harness (136 aserciones).
- **Plan:** Revisar · P0 · M · AM + AL.
- **Dependencias propuestas:** Base H-001 y métricas H-010 para comparar.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Ninguno en H-009. El piloto GM02 de H-016 comparó el paquete completo. El ensayo local aisló los 8192 bytes en cinco consultas. Queda pendiente medir su efecto en sesiones.

## H-010 · Telemetría automática de peticiones

- **Objetivo:** registrar uso y peticiones cuando el anfitrión exponga metadatos fiables.
- **Estado:** En progreso.
- **Riesgo:** Alto.
- **Dependencias:** H-001, H-007.
- **Archivos:** `.agents/usage.ts`, `.agents/telemetry.ts`, `.agents/codex-gm01.ts`, `tests/codex-gm01.test.ts`, `docs/model-routing.md`.
- **Requisitos:** no registrar credenciales ni trazas externas sin aprobación; distinguir caché desconocida de cero.
- **Aceptación:** esquema versionado, compatibilidad manual y pruebas de privacidad.
- **Revisión:** Arquitectónica y privacidad.
- **Verificación:** `bun test tests/harness.test.ts`, `bun run harness:usage`.
- **Evidencia:** [Validación Codex GM01](model-routing.md#codex-gm01) repetida con 69 peticiones y 65 llamadas en cuatro turnos. Corregidos el total, las claves escapadas, los intervalos y la coherencia del esquema v2 (L-043).
- **Validación puntual separada:** [Cinco sesiones del proyecto](model-routing.md#compatibilidad-de-codex-en-sesiones-de-proyecto), 15 turnos completos. 14 medibles, 9 compatibles con v2 y 7 con contraste adicional del acumulado. No amplía la aprobación GM01.
- **Plan:** Dividir · P0 · L · AM + AL.
- **Dependencias propuestas:** Base H-001 e inventario H-007, validar cada fuente antes de automatizar.
- **Bloqueos:** La recogida automática sigue desactivada y sin autorización. El dictamen no cubre sesiones adicionales, proveedores, versiones, importaciones, hooks ni activación de la recogida.
- **Próximo paso:** Mantener H-010 abierto. Antes de GM02 verificar la identidad seleccionada y la base del contador en ambos grupos. Revisar por separado la compatibilidad de identificadores sin ampliar el router. Cualquier nueva lectura o automatización requiere autorización aparte.

### Dictamen independiente de arquitectura y privacidad · APPROVED

GPT-6.3 Astra High aprobó exclusivamente el adaptador manual de solo lectura para las cuatro ejecuciones históricas de Codex GM01 (P01–P04). El commit `bf6559d` resolvió los cuatro hallazgos respecto a `57405a7`.

| Hallazgo resuelto | Evidencia revisada |
|---|---|
| Totales de peticiones y llamadas | La suma independiente de las [cuatro filas publicadas](model-routing.md#L80) dio **69 peticiones y 65 llamadas**. |
| Claves duplicadas con escapes Unicode | [El adaptador](../.agents/codex-gm01.ts#L118) rechaza claves codificadas de más de 256 unidades UTF-16 y decodifica las demás antes de detectar duplicados. |
| Intervalos y cierres por participante | [Cada marca temporal](../.agents/codex-gm01.ts#L201) debe estar dentro del intervalo congelado y [el cierre](../.agents/codex-gm01.ts#L273) debe coincidir exactamente. |
| Coherencia de razonamiento y salida, modelo y proveedor | [El validador v2](../.agents/telemetry.ts#L53) rechaza valores conocidos incompatibles y conserva los desconocidos. [GM01](../.agents/codex-gm01.ts#L252) fija modelo y esfuerzo por participante. |

No se encontraron impedimentos dentro del alcance aprobado. El adaptador conserva la lista de archivos permitidos por participante, la extracción selectiva de metadatos, los mensajes de error genéricos y la exportación exclusiva por stdout. No se introdujo recogida automática ni otra vía de persistencia.

**Verificación independiente.** Pasaron las 7 pruebas de `bun test tests/codex-gm01.test.ts` con 39 aserciones. En los cuatro perfiles, las pruebas sintéticas en memoria aceptaron 12 casos válidos, rechazaron 124 inválidos y superaron 96 comprobaciones de v2. Incluyeron claves escapadas de 140 unidades, ambos órdenes de duplicación, límites de longitud de claves y marcas un milisegundo fuera de cada intervalo.

**Dos consideraciones no bloqueantes para una ampliación futura**

- Los [hashes de los nombres](model-routing.md#L78) limitan los archivos admisibles sin autenticar su contenido.
- El validador compartido v2 puede rechazar eventos incoherentes almacenados que antes se aceptaban. Esto es adecuado para el contrato revisado. Antes de ampliar su uso se debe evaluar la compatibilidad histórica.

**Límite de la evidencia.** La revisión independiente comprobó la aritmética publicada y el comportamiento sintético. No consultó sesiones reales, datos privados del benchmark ni telemetría local, por lo que las mediciones históricas subyacentes siguen sin verificación independiente. La revisión no modificó archivos.

## H-011 · Medición de resultados por tarea

- **Objetivo:** separar coordinación, aceptación de tarea y resultado medido.
- **Estado:** Completado.
- **Riesgo:** Medio.
- **Dependencias:** H-010.
- **Archivos:** `.agents/usage.ts`, `.agents/telemetry.ts`, `.usage.local`, `.telemetry.local`, `tests/harness.test.ts`.
- **Requisitos:** no fabricar métricas ni presentar estimaciones como hechos; registrar tarea y veredicto.
- **Aceptación:** esquema de resultados, consultas y pruebas de compatibilidad.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/harness.test.ts`.
- **Evidencia:** Revisión estándar del 18-12-2026. Las 15 pruebas de harness (136 aserciones) incluyen consultas aisladas por tarea, reintentos, coordinación, asistencia, cumplimiento, veredicto único, datos desconocidos y compatibilidad con el formato anterior. Pasaron también las 7 pruebas sintéticas de GM01 (39 aserciones).
- **Dependencia cubierta:** El contrato local v2 de H-010 permite registrar y consultar resultados. H-010 sigue abierto para fuentes adicionales y recogida automática, sin ampliación de permisos.
- **Plan:** Revisar · P0 · M · AM.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Ninguno en H-011. H-014 conserva la validación de cierre.

- **Paso 27:** [Calidad declarada por tarea](model-routing.md#calidad-declarada-por-tarea) separada de la aceptación histórica y del contrato por intento.

## H-012 · Hooks portables y correcciones del doctor

- **Objetivo:** eliminar rutas absolutas dependientes de la máquina y alinear doctor con la configuración real.
- **Estado:** Completado.
- **Riesgo:** Medio.
- **Dependencias:** Ninguna.
- **Archivos:** `.agents/hooks.json`, `.agents/doctor.ts`, `.agents/hooks/guard.ts`, `tests/harness.test.ts`.
- **Requisitos:** conservar la protección de archivos sensibles y los comandos relativos.
- **Aceptación:** doctor comprueba la configuración portable y falla ante desviaciones.
- **Revisión:** Estándar.
- **Verificación:** `bun run harness:doctor`, `bun test tests/harness.test.ts`.
- **Evidencia:** Revisión estándar de `40b8aa5` el 18-12-2026 sin hallazgos bloqueantes. Los tres comandos relativos conservan matchers y tiempos. Doctor correcto y 6 pruebas de harness con 53 aserciones. La simulación en dos raíces con espacios comprueba denegación de edición protegida, aviso post y salida de Stop con continuación activa.
- **Plan:** Retener · P0 · S · AL.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Ninguno en H-012. Registro y ejecución efectiva de Stop corresponden a H-013 tras H-007.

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
- **Evidencia:** guard se prueba con payloads simulados, sin registro demostrado por cliente.
- **Plan:** Dividir · P1 · L · AM.
- **Bloqueos:** Depende de anfitriones disponibles.
- **Próximo paso:** Probar cada anfitrión autorizado en copia desechable para delimitar garantías reales.

## H-014 · Mejoras de verificación y estado

- **Objetivo:** mantener puertas deterministas, huellas y recibos reutilizables sin duplicar responsabilidades.
- **Estado:** Completado.
- **Riesgo:** Medio.
- **Dependencias:** Ninguna.
- **Archivos:** `.agents/verify.ts`, `.agents/state.ts`, `.agents/doctor.ts`, `tests/harness.test.ts`.
- **Requisitos:** no reutilizar recibos obsoletos; validar enlaces y límites de estado.
- **Aceptación:** pruebas de huella, recibo, cambio de estado y fallo de enlace.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/harness.test.ts`, `bun run harness:doctor`.
- **Evidencia:** Revisión estándar del 18-12-2026. [Cierre](model-routing.md#contexto-y-verificación) con controles sintéticos P01, P03 y P05. En repositorios temporales se verificaron huellas, caducidad, enlaces, cambios de estado y fuentes, fallo de comandos, cobertura de build y reutilización sin duplicar comandos. El incidente requiere declaración explícita.
- **Plan:** Dividir · P0 · M · AL + AM.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Ninguno en H-014. La ejecución real del hook Stop por anfitrión corresponde a H-013.

## H-015 · Cobertura de regresión

- **Objetivo:** cubrir routing, gobernanza, contexto y verificación con pruebas acotadas.
- **Estado:** En progreso.
- **Riesgo:** Medio.
- **Dependencias:** H-001.
- **Archivos:** `tests/harness.test.ts`, `tests/task-router.test.ts`.
- **Requisitos:** añadir regresiones por tarea sin debilitar aserciones ni omitir pruebas.
- **Aceptación:** cada cambio del harness tiene prueba de comportamiento y borde.
- **Revisión:** Estándar.
- **Verificación:** `bun test tests/harness.test.ts tests/task-router.test.ts`.
- **Evidencia:** H-014 cubre 0/1/5/6 fechas, 1400/1401 caracteres, enlace roto, cierre, lección condicional, huella y recibos en Git temporal. H-012 cubre deriva de comandos, matcher y ejecución aislada. Pasaron 31 pruebas de harness y router con 246 aserciones.
- **Plan:** Retener · P0 · M · AL.
- **Dependencias propuestas:** Base H-001, transversal desde la primera entrega.
- **Bloqueos:** Ninguno.
- **Próximo paso:** Añadir caso normal y límite en cada entrega para detectar regresiones desde el inicio.

- **Paso 27:** [Regresiones Python](model-routing.md#regresiones-python-de-gm02) incluidas en Bun y Stop. Un fallo sintético invalidó el recibo previo en un repositorio temporal.

## H-016 · Benchmarks controlados de modelos y harness

- **Objetivo:** medir coste, latencia, calidad y reutilización con condiciones comparables.
- **Estado:** En curso.
- **Riesgo:** Medio.
- **Dependencias:** H-002, H-004, H-005, H-006, H-010, H-011, H-015.
- **Archivos:** `.agents/usage.ts`, documentación de resultados, pruebas de harness.
- **Requisitos:** separar carga, caché y esfuerzo; no extrapolar métricas agregadas a eficiencia por tarea.
- **Aceptación:** protocolo reproducible y resultados registrados con límites.
- **Revisión:** Arquitectónica.
- **Verificación:** ejecución controlada y revisión de resultados.
- **Evidencia:** GM01 mide cinco implementaciones de una tarea, sin comparación entre harnesses. [GM02](archive/gm-bench-02.md) completó seis intentos y no alcanzó los objetivos de eficiencia. [Segunda ronda](archive/gm-bench-02.md#segunda-ronda-detenida-en-svg) detenida tras cuatro intentos por falta de entrega de SVG en B. El [paso 10](archive/gm-bench-02.md#paso-10--parada-en-el-control-svg) se detuvo al detectar el mismo síntoma en A.
- **Plan:** Dividir · P0/P2 · L · AM + AH.
- **Dependencias propuestas:** Base H-001 para protocolo. H-009 a H-011, H-014 y cobertura H-015 para GM02. Conservar dependencias originales para comparación completa.
- **Bloqueos:** Depende de telemetría y perfiles estables.
- **Herramientas:** [Paso 28](archive/gm-bench-02.md#paso-28--herramientas-reproducibles-para-la-segunda-ronda) con plan, comparación de entornos, evaluación local y resumen por pares. Sin despacho ni recogida.
- **Paso 31.10:** [Cierre de infraestructura y medición GM02](gm02-split-protocol.md). Seis entregas pasaron los controles automáticos. B1 no alcanzó los objetivos medibles y faltó evidencia de llamadas. Conservar el control y Bun por defecto. Sin más inversión prevista en GM02 ni reactivación del enrutamiento.
