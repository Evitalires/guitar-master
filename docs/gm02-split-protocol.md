# GM02 · Propuesta de comparación con verificación dividida

Paso 31.9 de H-016. Diseño para revisión, sin autorización de ejecución en vivo. GM02, el enrutamiento y la recogida automática siguen suspendidos. Se conservan el [protocolo original](archive/harness-v3-audit.md), las [rondas históricas](archive/gm-bench-02.md) y sus herramientas.

## Pregunta y unidad de comparación

¿Reduce el paquete B el coste de completar la misma tarea con Astra Light sin perder calidad frente a A, cuando ambos pueden verificar su trabajo bajo MXC? Cada par usa el mismo encargo en dos entornos nuevos. Se mide el paquete completo, incluida la carga de sus pruebas propias. Para atribuir un efecto a H-009 haría falta otra comparación que variara solo ese componente.

## Construcción de las dos bases

| Brazo propuesto | Único padre histórico | Pruebas propias antes de adaptar |
| --- | --- | --- |
| A1 | `8a8ed66c198f65bd4348fab90d6e5c34a399a459` | harness.test.ts |
| B1 | `843e98be88f2fcec0ffd91ec148bd37b3a59d026` | harness.test.ts y codex-gm01.test.ts |

1. Preparar primero dos copias temporales. Aplicar el mismo cambio de compatibilidad a los módulos compartidos y operaciones equivalentes a los exclusivos. Limitarlo a resolución TypeScript, stdin, rutas, subprocesos, registro de pruebas y ejecución dividida. Usar la misma implementación del adaptador y del reparto. Mantener Bun predeterminado. Documentar en ambos brazos cómo ejecutar contexto con Node y la puerta explícita `node .agents/verify.ts --split`. No activar hooks.
2. Conservar las 14 diferencias de archivos observadas por `git diff --name-only 8a8ed66 843e98b`. Revisar también los cambios internos de cada archivo. B1 conserva el presupuesto y las continuaciones de contexto, preflight, validaciones de estado y hooks, telemetría, documentación y regresiones propias. En verify.ts preservar las diferencias de tipo de build, invalidación al fallar la inspección y comparación del estado al cierre. No trasladar dichas mejoras a A1 ni sustituir ambos verificadores por el de la rama actual.
3. Exigir igualdad de aplicación, lockfile, fixtures, progreso, archivo y lecciones iniciales. Registrar fuera de los brazos el diff de cada derivado contra su padre y el diff A1–B1. Rechazar diferencias nuevas sin explicación o pérdida de comportamiento propio. Si una protección necesaria para el ensayo exige cambiar el contraste, detenerse y revisar el diseño.
4. Congelar los dos identificadores completos solo tras aprobar los ensayos locales. Crear un manifiesto y herramientas versionadas aparte. No editar BASES, el encargo histórico, las entregas congeladas ni los criterios del evaluador anterior.

## Evidencia mínima antes de congelar

El conjunto común original contiene 37 archivos idénticos en ambos padres. Para reproducir su huella, seleccionar los archivos bajo tests terminados en `.test.ts` con igual ruta y objeto Git en A y B. Ordenar por ruta, concatenar por archivo la ruta relativa al repositorio con barras simples, un espacio, el identificador completo del blob y LF en UTF-8. El SHA-256 es `ac9f14bc3d8b60a089bee534c93c8790e844be9e6ef84dc7a4a937461ed0ab9b`.

| Control | Criterio de aceptación en ambas copias |
| --- | --- |
| Inventario | Conservar las 37 rutas comunes. Tras adaptar task-router.test.ts, registrar una nueva huella común idéntica en A1 y B1 y justificar cada cambio respecto del origen. Separar cualquier regresión nueva de compatibilidad. |
| Ejecución | Ejecutar 36 archivos comunes con Bun y task-router.test.ts con Node. Incluir las pruebas propias de cada brazo con Node y las del encargo con Bun. En cada pasada completa, comprobar cada archivo y caso una sola vez, incluidos los parámetros repetidos. Comparar con la referencia Bun del padre correspondiente fuera de MXC. |
| Entorno | Mismo Windows, perfil MXC, permisos, LF, Node 24.11.0 y Bun 1.4.5. Instalar con `bun install --offline --frozen-lockfile --ignore-scripts`. Comparar huellas de dependencias y verificar lectura, escritura temporal y ejecución bajo los permisos efectivos. |
| Puerta | Exigir comprobación estática, ambos grupos y recibo fresco. Ensayar confirmación, cambio de modo, archivo sin grupo y fallo inducido en cada grupo. Ningún fallo de ejecución puede dejar un recibo reutilizable. Repetir en copias limpias sin inyecciones. |
| Evaluador | Simular entregas sintéticas válidas, incompletas y fuera de alcance. Comprobar revisión exacta y alcance antes y después. Separar pruebas externas, comunes, propias y puerta final fresca. Verificar que la parada impide registrar intentos posteriores. |

La simulación del paso 31.7 solo cubre la rama actual. No valida los brazos derivados ni los permisos de una sesión futura. El evaluador histórico invoca Bun para los 37 archivos comunes y exige los padres originales. No usarlo sin adaptar en la nueva ronda.

## Propuesta de ronda posterior

- Preparar tres encargos inéditos de intervalos, SVG y regresión de contrato con incidente. Congelar datos, rúbrica, casos ocultos y texto común antes de medir. Para SVG exigir capturas a 553×320 y 1280×720 y revisión visual. Propuesta reproducible de orden con `random.Random(218).choice(["AB", "BA"])` y alternancia posterior: BA, AB, BA.
- Registrar versión exacta del cliente, identidad y esfuerzo efectivos, permisos, tiempo y método de observación antes de iniciar. Usar Astra Light en ambos brazos, seis sesiones aisladas en serie, máximo 900 segundos por intento. Separar preparación y tiempo del operador. Declarar desconocida la caché inicial cuando corresponda. La preparación no cuenta como entrega ni sustituye la verificación fresca final.
- Obtener autorización explícita nueva para las sesiones, la revisión delegada si corresponde y el alcance de cualquier lectura de métricas. Sin observación autorizada y comparable, no iniciar la medición. Mantener la evaluación de calidad ciega al brazo, sin compartir respuestas. No mezclar resultados con otras rondas.
- Conservar el resultado de cada intento. Detener la serie ante fallo, ayuda, incertidumbre, sustitución, recibo obsoleto, incumplimiento, regresión o desigualdad externa. Solo una diferencia externa documentada permite proponer repetir el par completo con nueva autorización. Mantener los fallos de solución en el informe.
- Para cada par independiente y cada métrica calcular `100 × (A1 − B1) / A1`. Informar cobertura, rango y mediana solo con tres pares válidos. Un dato ausente o denominador cero deja el resultado afectado indeterminado. Objetivos exploratorios de reducción de entrada total ≥30 %, entrada neta ≥20 %, llamadas ≥20 % y duración ≥15 %. Entrada neta equivale a entrada menos caché. Separar caché, salida, razonamiento y ayuda. Exigir cumplimiento completo y ninguna pérdida de corrección, arquitectura o calidad visual.

Si falta evidencia o falla algún criterio, conservar el control. Tres pares solo orientan un piloto. Ningún resultado cambia preferencias ni reactiva el enrutamiento. El siguiente paso autorizado por separado sería ensayar la adaptación en dos copias temporales, sin crear todavía las revisiones definitivas.
