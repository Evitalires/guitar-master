# Permisos y Reglas de Ejecución (`docs/permissions.md`)

Este documento define los **3 niveles de permisos** para las herramientas y acciones del agente durante el desarrollo de **Guitar Practice Lab**, así como los archivos bloqueados.

---

## Bloqueos Permanentes en Ejecución

- **`docs/test.md` — BLOQUEADO PARA EDICIÓN:** Durante la ejecución de tareas de desarrollo, queda estrictamente prohibido crear, modificar, sobrescribir o eliminar `docs/test.md`. Solo puede leerse como referencia. Cualquier cambio a ese archivo debe hacerlo el usuario manualmente o autorizarlo explícitamente fuera del flujo de ejecución normal.

---

## Nivel 1: Solo Lectura (Sin aprobación previa)

Acciones seguras que no modifican el estado del repositorio ni del entorno:

- Leer archivos del proyecto (`read_file`), incluyendo `AGENTS.md`, `docs/decisions.md`, `docs/permissions.md` y `docs/test.md`.
- Listar directorios y buscar símbolos o texto en el código (`rg`, `grep`, `Get-ChildItem`).
- Ejecutar verificaciones sin efectos secundarios:
  - `bun test`
  - `bunx tsc --noEmit`
  - `bunx svelte-check`
  - `bunx biome check .`
  - `git status`, `git diff`, `git log`

---

## Nivel 2: Ediciones Locales Reversibles (Permitidas dentro del plan aprobado)

Acciones que modifican archivos dentro del workspace local y son fácilmente revertibles con Git:

- Crear o editar código fuente dentro de `src/` y tests dentro de `tests/`.
- Editar archivos de configuración del proyecto (`package.json`, `tsconfig.json`, `svelte.config.js`, `biome.json`, `vite.config.ts`, `public/_headers`).
- Actualizar documentación permitida (ej. `docs/decisions.md`), **excepto `docs/test.md`**.
- Formatear código localmente (`bunx biome check --write .`) o generar un build local (`bun run build`).

---

## Nivel 3: Acciones Críticas (Requieren aprobación humana explícita)

Acciones con impacto externo, destructivo o difícil de revertir. **El agente debe detenerse y pedir confirmación antes de ejecutarlas:**

- **Git remoto e historial:** `git push`, `git reset --hard`, `git rebase`, `git clean -fd`, `force push` o borrado de ramas.
- **Eliminación masiva o de archivos sensibles:** Borrar directorios completos, archivos de configuración raíz o cualquier archivo en `docs/`.
- **Despliegue e infraestructura:** Publicar en Cloudflare Pages, modificar secretos/variables de entorno o alterar pipelines de `.github/workflows/` fuera de un plan aprobado.
- **Dependencias nuevas no acordadas:** Instalar paquetes que cambien el stack base (ej. añadir frameworks UI alternativos, toolchains nativas o librerías pesadas) sin aprobación previa.
- **Acceso fuera del workspace o bypass de seguridad:** Ejecutar comandos fuera del sandbox o modificar configuraciones del sistema operativo.
