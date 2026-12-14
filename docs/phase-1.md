# Fase 1 · Tiempo

Salida del [plan](phase-0/roadmap.md) y [casos del contrato](phase-0/contracts.md). Marcar sólo con evidencia reproducible, sin DOM ni audio real. Este registro no cambia el contrato.

- [x] Reloj por marcas de tiempo, pausa, reanudación y búsqueda. A negra 100, 250 ms sin cuadros avanzan 5/12 de negra. [Reloj](../tests/playback-clock.test.ts)
- [x] Media velocidad sin salto y sin cambiar el BPM escrito. 3/4 y 6/8 duran tres segundos a negra 60. Reagrupar cambia pulsos y conserva ataques. [Tiempo](../tests/phase-1-timing.test.ts)
- [x] Cinco canciones sin regresiones en el primer incremento. [Pruebas](../tests/highway-songs.test.ts)
- [x] Unidad explícita. A negra con puntillo 60, 6/8 dura 2 s con pulsos a 0 y 1 s. Los charts actuales conservan la negra por defecto. [Tiempo](../tests/phase-1-timing.test.ts)
- [x] Cuenta previa en q = −2 y −1 y anacrusa de una negra en 3/4 a negra 60. Entrada en 3 en q = 0 y tiempos fuertes a 1 y 4 s desde la entrada. [Tiempo](../tests/phase-1-timing.test.ts) · [Reloj](../tests/playback-clock.test.ts)
- [x] Tresillo de corcheas con inicios 0, 1/3, 2/3 y negra siguiente a 1 s. [Tiempo](../tests/phase-1-timing.test.ts)
- [x] Bucle [2,6) desde 2 + 9 negras termina en 3, dos vueltas y tres ataques distintos en 2. Cada ocurrencia se identifica por evento, recorrido y vuelta. [Tiempo](../tests/phase-1-timing.test.ts)
- [x] Desfase de +5 ms independiente de la entrega a 1,080 o 1,140 s con referencia calibrada simulada. Sin evaluación si la referencia o el ataque son inciertos. [Tiempo](../tests/phase-1-timing.test.ts)
- [x] Salida completa verificada con `bun run verify --build`, incluidas las regresiones de las cinco canciones.

El [Mock Loop](phase-0/player-lab.md) sigue pendiente de medición y aprobación visual. Integración en App en Fase 6.
