# Listener Stabilization · UST

Puerta obligatoria entre P4 y P5 de la [hoja de ruta](roadmap.md#iniciativa--practice-lab--unified-session-timeline). Se conserva ADR-015. La auditoría inicial está documentada. Quedan abiertos el protocolo de medición y la validación de viabilidad de LS.0. No hay cambios de producción en este checkpoint.

## LS.0 · Evidencia y límites

En el informe aportado `test3p3 (1).json` se evaluó solo la altura a 48 kHz y 2400 ms por negra. Las escalas de Do, Re y Mi registraron 11, 7 y 20 aciertos de 28 respectivamente. El acorde de Do mayor registró 1/1. El informe termina antes de Ember Steps aunque el vídeo continúa.

| Cuerda objetivo | Trastes 0–7 | Desde el 8 |
| --- | ---: | ---: |
| 1–4 | 16/17 | 14/34 |
| 5–6 | 4/11 | 4/22 |

Los 38/84 son coincidencias con objetivos. No hay referencia independiente de lo tocado ni evidencia de un corte en el traste 7. La cuerda y el traste pertenecen al ejercicio. Una misma altura puede proceder de varias posiciones.

| Ruta observada en `c62ac85` | Riesgo y prueba necesaria |
| --- | --- |
| `src/App.svelte` en `syncPosition` reanuda el informe con `captured && !mixedStudy && practiceTitle`. Los estudios tienen otro registro. | Reproducir escala → estudio → escala y reconciliar los eventos de los tres tramos en una exportación. |
| `src/workers/capture.ts` evalúa ventanas de 2048 muestras cada 1024. `dsp-core.ts` elige el primer pico MPM que alcanza el 85 % del máximo y comunica la claridad máxima. | Comparar pico elegido y máximo con fundamentales débiles. La2 y Si2 aparecieron una octava arriba. |
| `practice-input.ts`, `practice.ts` y `App.svelte` evalúan el ataque. `practice-report.ts` cuenta cuadros posteriores. | El primer Do3 fue rechazado a +40 cents y luego hubo 45 cuadros compatibles. Comparar afinación que se estabiliza con error seguido de otro ataque. |
| `study-feedback.ts` exige coincidencia simultánea inicial fuera del rasgueo. El rasgueo admite reevaluación. | En el vídeo se ve Mi2 hacia 7:03 y feedback de Mi4 hacia 7:07. Mi4 coincide con el cuarto armónico de Mi2. Comparar cada cuerda sola con ambas juntas antes de inferir dos ataques. |

Para cerrar LS.0, fijar por escrito el conjunto de referencia etiquetado, los tamaños mínimos por grupo, las ventanas de ataque y evaluación, los dispositivos y la viabilidad de medir cada objetivo. Repetir la línea base sobre la misma versión y configuración que se usará para comparar. Mantener pendientes las métricas sin datos suficientes.

## Ejecución y criterios de salida

Cada paso depende del anterior. Antes de corregir, reproducir el fallo en una prueba. Verificar el contrato en producción, documentar resultados y conservar un commit local recuperable por paso. Detenerse ante cambios de ADR, fallos sin resolución clara o necesidad de adelantar P5–P7.

| Paso | Resultado exigido |
| --- | --- |
| LS.1 · Diagnóstico voluntario | Con registro activado, cada evento esperado de cada segmento, estudio y vuelta tiene un resultado o motivo de exclusión. Exportar identidad ADR-015, objetivo, posición o voicing, candidatos, claridad, energía, armónicos, umbrales, ataque, evolución y tiempos de decisión y presentación. Distinguir silencio, señal débil, ambigüedad, rechazo y pérdida de captura. Sin telemetría automática. |
| LS.2 · Regresión acústica | Corpus versionado con señales sintéticas y grabaciones voluntarias separadas. Cubrir seis cuerdas, trastes 0–15, intensidades, repeticiones, sostenidos, errores, ruido, silencio y progresiones. Separar calibración y evaluación. Reproducir desde audio hasta feedback con resultados esperados independientes. |
| LS.3 · Notas | Probar octavas, ataques suaves, calibración por cuerda y estabilización sin desplazar el instante de ataque. Un error no bloquea la nota correcta siguiente. Una nota sostenida no puntúa dos veces. |
| LS.4 · Acordes | Inventariar cada voicing especial de las progresiones existentes y probarlo en contexto y aislado. Incluir mayores, menores, séptimas, suspendidos y quintas, abiertos y con cejilla. Contrastar rasgueos válidos con voces ausentes, cuerdas apagadas, notas ajenas y resonancia anterior. Registrar evidencia compatible, contradictoria o insuficiente. |
| LS.5 · Simultaneidad | Verificar Mi2 + Mi4, octavas y controles de un solo sonido rico en armónicos. Declarar qué se reconoce en ligados ascendentes y descendentes, slides, bends, apagados y sostenidos. Identificar límites sin acreditar voces inexistentes. |
| LS.6 · Feedback | Mostrar a quien toca solo A tiempo, Antes, Tarde o Incorrecto cuando hay evidencia suficiente. Reservar omisión e incertidumbre para el informe. La incertidumbre no penaliza. En modo solo altura omitir juicios temporales. Separar práctica asistida y recuerdo independiente. Probar el mensaje visible y su correspondencia con el registro. |
| LS.7 · Producción | Recorrer las nueve transiciones de UST, pausa, reanudación, parada, salto, cuenta previa, cambios de velocidad, bucles, mutaciones y práctica individual desde la app. Verificar reloj único, descarte de resultados obsoletos, Stage persistente, geometría y rendimiento con Mock Loop. Conservar el alcance de P6. |
| LS.8 · Cierre | Comparar antes y después con guitarra en condiciones controladas. Registrar por separado pruebas automatizadas y build, integración de producción, navegador, mediciones de audio en ejecución, guitarra física y aceptación del usuario. Una simulación no cierra una prueba física. |

## Objetivos de aceptación sujetos a viabilidad en LS.0

- Aciertos sobre ataques válidos etiquetados ≥97 % en notas y ≥95 % por cuerda y región de trastes. Acordes ≥95 % y voces simultáneas admitidas ≥90 %. Contar abstenciones y omisiones en el denominador aunque no penalicen al músico.
- Falsos positivos ≤1 % de los casos negativos etiquetados. Medir por separado silencio, errores y armónicos. Latencia p95 desde ataque de referencia hasta feedback visible ≤150 ms en notas y ≤250 ms en acordes. Informar también la latencia de decisión.
- Trazabilidad del 100 % de eventos con diagnóstico activo y 100 % de pruebas obligatorias aprobadas. Publicar recuentos por fuente, dispositivo, región y familia de acordes. Una media global no compensa una regresión de grupo.
- En adelante, todo cambio de reproducción, programación, reconocimiento, evaluación o feedback debe repetir la batería aplicable y comparar con la referencia. Una regresión bloquea el avance salvo excepción explícita del usuario. Cualquier cambio de objetivos requiere revisión.
