# Selección de modelos en Guitar Master

El padre aplica [task-router](../.agents/skills/task-router/SKILL.md) antes de investigar. Recomendada una sesión con Sol Low. El [selector local](../.agents/router.ts) ordena candidatos y explica exclusiones. El padre interpreta la tarea y consulta el catálogo de T3. Sólo el anfitrión puede delegar. Un resultado `delegate` indica intención. Para confirmar ejecución comprueba el modelo ejecutado y el estado del agente.

## Probar sin enviar trabajo

Desde la raíz en PowerShell, con catálogos de ejemplo:

```powershell
bun run route --catalog
bun run route visual --parent astra --available 'hydrogen,sol' --openai
bun run route mechanical --parent sol --available 'deepseek,luna' --small
bun run route architecture --parent sol --available 'astra,astra62'
bun run harness:doctor
bun test tests/task-router.test.ts
```

La primera selección elige Sol, la segunda conserva el padre por tamaño y la tercera solicita Astra. El código de salida 2 significa bloqueo o cortafuegos. No sustituir al candidato designado por el usuario. Usar `--local` para ejecución propia, `--pin ID` para modelo exacto y `--openai` para limitar proveedores. Si el anfitrión no permite una sustitución, informar del fallo y detener ese envío.

## Preferencias locales

El archivo opcional `.agents/routing.local` está ignorado por Git. Reserva disabledProviders para exclusiones permanentes. Configuración sin exclusiones:

```json
{"strategy":"balanced","disabledProviders":[],"preferLocalForSimpleTasks":true}
```

Con `[]` se habilitan todos los proveedores elegibles. Sin archivo rige balanced sin exclusiones. Se admiten codex, opencode y antigravity. Economy favorece DeepSeek para implementación y Sol para visual. Quality prioriza Astra para implementación. Las tres estrategias reservan arquitectura, sincronización, DSP, contratos y gobernanza a Astra. Una corrección pequeña de texto puede usar --small. No aplicarlo a una investigación completa o cambios de alto riesgo.

## Operación y evidencia

- Usar el catálogo actual, con IDs exactos elegibles y el padre real. Incluir `--session ID` para leer bajas del hilo. Añadir `--record` sólo si se permiten escrituras. Ante cuota o caída confirmada añadir `--failed ID_MODELO` con el mismo hilo. El registro `.routes.local` guarda decisiones, categorías, motivos y hash del hilo sin texto de usuario. En solo lectura retirar bajas del catálogo en memoria. No tratar denegaciones de permisos como caídas.
- Si el proveedor o usuario comunica el restablecimiento, añadir `--reset-at YYYY-MM-DDTHH:mm:ssZ` en UTC junto a `--failed`. Se aplica a ese modelo en todos los hilos del proyecto desde el registro hasta la hora indicada. Una fecha nueva reemplaza la anterior. Sin hora confirmada se excluye durante una hora sólo en ese hilo. La siguiente selección al vencer el plazo vuelve a considerar el modelo si sigue permitido. No hay sondeos ni garantía de saldo. Si falla de nuevo, registrar el nuevo límite. Se aplica por igual a Gemini, DeepSeek y los demás modelos.
- El primer anuncio indica modelo, ejecución local o delegación prevista y motivo. Un envío fallido requiere confirmación de cierre e inspección de cambios parciales. Un ejecutor nunca vuelve a delegar. Para dos correcciones fallidas del mismo error aplica `--failures 2` y el cortafuegos sin cambiar el contador al cambiar de agente.
- Riesgo bajo y medio requieren verificaciones objetivas. Para alto riesgo el padre pide revisión independiente de solo lectura. Marcar `--critical` para cambios de permisos, riesgo de pérdida de datos u operaciones irreversibles. Respetar las [aprobaciones](permissions.md) antes de actuar y comunicar revisiones pendientes.
- Los hooks pre, post y stop requieren ejecutar Bun desde la raíz del checkout activo. El diagnóstico local valida sus comandos relativos y matchers, skills, referencias principales, enlaces, cadenas sin ciclos, bloqueo simulado de docs/test.md y caducidad del recibo. Presupuesto de estado de 1400 caracteres como aproximación práctica, hasta cinco entradas activas. No comprueba la cuota ni el registro de hooks en cada cliente.

## Contexto y verificación

Antes del cierre, `bun run harness:preflight` comprueba los límites y enlaces locales de current y progress sin escribir recibos. Si hay más de cinco entradas, archiva las más antiguas y ajusta sus enlaces. La verificación final sigue siendo obligatoria.

- `bun .agents/context.ts adr ADR-014`, `lesson L-035`, `ui rhythm`, `progress` o `history` (sustituir argumentos tras el script). Sin filtro lista secciones. Ver [estado](current.md) y [salida de Tiempo](phase-1.md).
- Usar pruebas específicas durante el desarrollo. Escribir los registros antes del cierre y ejecutar una sola vez `bun run verify --build` tras la última edición. Omitir --build sólo cuando no sea obligatorio. La ejecución normal siempre es nueva. Consultar .verification-error.local si falla.
- Stop y `bun run verify --build --confirm` reutilizan el recibo de cinco minutos si coinciden versión de Bun, contenido rastreado y nuevo no ignorado, y cobertura requerida. Sólo current.md y progress.md de docs se validan por separado. --confirm sirve para auditar una ejecución previa. No reemplaza la verificación final. Cambios de entorno o dependencias instaladas requieren ejecución nueva.
- Desarrollo con `bun install` y `bun --bun run dev`. [Decisiones](decisions.md).

## Medición real

`bun run harness:usage` muestra el tamaño de salida y la duración de la última verificación, además de consumo registrado. Los bytes son mediciones de salida de comandos. No se convierten en tokens ni en dinero.

Cuando haya datos reales, registrar cada intento con `bun run harness:usage modelo categoría pass|fail entrada caché salida clave rol [USD]`. Usar un identificador opaco por tarea, jamás un secreto. Entrada incluye caché. El rol parent corresponde a coordinación, local a ejecución directa, worker a delegación y review a revisión. Sólo pass de parent o local cuenta como aceptación, una vez por clave. Sumar todos los intentos y revisiones. La clave se guarda como hash en .usage.local. El formato anterior de seis campos conserva totales pero deja sin determinar las métricas agrupadas. Sin coste observado por intento, USD por tarea queda en null. Sin telemetría no rellenar.

Para comparar modelos usa la misma revisión y contexto en tareas independientes con criterios idénticos. Prueba helpers de teoría, fixtures, componente Svelte, styleguide, layout, proyección, reloj, extracción AUG, regresión y revisión de permisos. Descarta resultados que violen permisos. Puntúa funcionalidad 35%, arquitectura 20%, primer intento 15%, regresiones 10%, tokens 10%, tiempo 5% e informe 5%. Calcula coste por tarea aceptada sumando padre, reintentos y revisión con las tarifas de cada proveedor. Revisa las preferencias con 30–50 tareas comparables. No confundas tokens de un archivo con consumo facturado.
