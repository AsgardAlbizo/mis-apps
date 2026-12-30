# Mis metas

Tablero para organizar compras, pagos, ahorro, viajes y proyectos en pesos mexicanos. El planificador semanal de la carpeta `semana/` es independiente.

## Abrir en GitHub Pages

En la [portada de Mis apps](../), abre **Mis metas** o entra directamente a `metas/`. La aplicación ya está compilada. Todos sus recursos usan rutas relativas.

- Prueba las tarjetas de ejemplo. Al crear tu primera meta se retiran todas las de muestra.
- En **Nueva meta** indica el importe y cuánto has apartado. La fecha objetivo es opcional.
- Usa **Aportar** para registrar un movimiento. Al abrir una tarjeta puedes editarla, revisar el historial o corregir una aportación eliminándola y registrándola otra vez.
- El resumen solo suma las metas activas. Al reunir el importe completo, la tarjeta pasa a **Completadas**.
- **Por fecha** agrupa por mes y deja al final las metas sin fecha. El filtro de prioridad se aplica a las tarjetas.

## Datos y respaldo

La versión de Pages guarda las metas en el almacenamiento local del navegador, bajo la clave `mis-metas:board:v1`. El planificador usa una clave distinta. La página es pública. Las metas reales no se incluyen en el repositorio ni se envían a un servicio de sincronización. Quien use el mismo perfil del navegador puede verlas.

Usa **Respaldos → Descargar respaldo** antes de borrar datos, cambiar de equipo o mover la publicación. En el destino, usa **Respaldos → Importar respaldo** y confirma el reemplazo. Los archivos JSON contienen el historial sin cifrar. Consérvalos en privado, fuera de Git. El programa admite también el formato de tablero de Sites con `version` y `goals`. La versión privada de Sites es independiente.

## Desarrollo

Con Node.js 24 y npm, ejecuta desde esta carpeta:

```sh
npm ci
npm test
npm run check
npm run build
```

Los archivos editables se encuentran en `src/`, `index.html` y `styles.css`. Al cambiar TypeScript, vuelve a generar e incluye `app.js` en el commit para que Pages use el resultado. Las licencias de las dependencias distribuidas están en `THIRD-PARTY-NOTICES.txt`.

## Servidor opcional de uso personal

Con las dependencias instaladas, ejecuta `npm start` para abrir una instancia en `http://127.0.0.1:3210/`. En Codespaces, abre el puerto 3210 **en modo privado**. Esta instancia sirve un único tablero para quienes tengan acceso al puerto y carece de inicio de sesión propio. No expongas el puerto públicamente.

En este modo, la base SQLite se crea en `~/.mis-metas/board.sqlite`, fuera del repositorio. El tablero está disponible mientras el servidor está activo. Usa respaldos antes de reconstruir o eliminar el entorno. Pages no ejecuta este servidor. Para mover datos entre estos modos, exporta e importa el respaldo.
