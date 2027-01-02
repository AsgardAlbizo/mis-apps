# Mi estudio

[Abrir la app](https://asgardalbizo.github.io/mis-apps/estudio/) · [Esquema JSON v1](./esquema.json) · [12 tarjetas de ejemplo](./ejemplos.json) · [Menú de Mis apps](https://asgardalbizo.github.io/mis-apps/)

La primera visita carga tres mazos de inglés de muestra. Puedes editarlos o eliminarlos desde los tres puntos de cada mazo. Los cambios se guardan en el navegador. Para añadir material, abre **Archivos → Importar tarjetas**, elige un archivo JSON o CSV o pega su contenido, revisa la vista previa y confirma. Si eliges un archivo, la vista previa se abre automáticamente.

## Prompt para ChatGPT

Adjunta [esquema.json](./esquema.json) y [ejemplos.json](./ejemplos.json) en la conversación donde vayas a crear contenido. Copia este mensaje y sustituye lo que está entre corchetes. Para **ampliar** un mazo, adjunta también su exportación de contenido JSON. Así puedes reutilizar su ID y evitar anversos repetidos. Guarda en privado el respaldo con tu historial.

```text
Genera [20] tarjetas originales sobre [preposiciones dependientes de verbos y adjetivos en inglés, nivel C1] para Mi estudio. Devuelve solo JSON válido en UTF-8, sin Markdown ni texto adicional. Sigue el esquema adjunto mi-estudio/v1. Incluye schema, decks y cards. Usa como ID de mazo [c1-preposiciones-u92] y como nombre [Preposiciones · Unidad 92]. Usa IDs de tarjeta únicos y estables con el prefijo [c1-u92-lote01-]. Si te proporciono un mazo anterior, no repitas sus IDs ni anversos, salvo que te pida una actualización. Al actualizar, conserva el ID y devuelve la tarjeta completa.

Para preposiciones, usa type "cloze" con un solo hueco ___ en una oración natural en inglés. Incluye answers con todas las variantes válidas, distractors con cinco alternativas plausibles pero inequívocamente incorrectas y modes ["choice4","choice6","open"]. Si solo hay tres alternativas seguras, usa ["choice4","open"]. Si hay menos, usa ["open"]. Nunca inventes distractores de relleno. Para contrastes que requieran explicación usa "basic". Para equivalencias inequívocas en ambas direcciones usa "reversible". Si una respuesta escrita requiere juicio humano, usa manual true y una solución modelo.

Incluye explicación breve en español de México, un ejemplo nuevo en inglés, traducción, etiquetas y nivel. Omite fuentes que no puedas comprobar. Comprueba cada respuesta y distractor en contexto, los campos obligatorios, los IDs, las modalidades compatibles y el número de opciones antes de entregar el JSON. No añadas historial, ajustes ni datos de repaso.
```

Para el siguiente lote, cambia el prefijo a `c1-u92-lote02-` y conserva el ID del mazo. Para otra materia, cambia tema, idioma y tipos de ejercicio.

## Ejemplo importable con los cinco tipos

```json
{
  "schema": "mi-estudio/v1",
  "decks": [
    {"id": "idiomas", "name": "Idiomas", "color": 3},
    {"id": "en-c1", "name": "Inglés C1", "parent": "idiomas", "category": "Inglés", "color": 1}
  ],
  "cards": [
    {
      "id": "en-c1-001",
      "deck": "en-c1",
      "type": "basic",
      "front": "¿Qué diferencia hay entre borrow y lend?",
      "back": "Borrow es pedir o tomar prestado. Lend es prestar.",
      "examples": ["May I borrow your pen?", "Could you lend me your pen?"]
    },
    {
      "id": "en-c1-002",
      "deck": "en-c1",
      "type": "reversible",
      "front": "Reach an agreement",
      "back": "Llegar a un acuerdo",
      "modes": ["front", "reverse"]
    },
    {
      "id": "en-c1-003",
      "deck": "en-c1",
      "type": "choice",
      "front": "Which expression means to exclude a possibility?",
      "answers": ["rule out"],
      "distractors": ["bring up", "look into", "rely on"],
      "modes": ["choice4"],
      "explanation": "Rule out equivale a descartar."
    },
    {
      "id": "en-c1-004",
      "deck": "en-c1",
      "type": "open",
      "front": "Da una expresión de tres palabras para «entrar en vigor» con force o effect.",
      "answers": ["come into force", "enter into force", "come into effect", "enter into effect"],
      "manual": false
    },
    {
      "id": "en-c1-005",
      "deck": "en-c1",
      "type": "cloze",
      "front": "All parties must comply ___ the terms of the agreement.",
      "answers": ["with"],
      "distractors": ["to", "for", "in", "on", "of"],
      "modes": ["choice4", "choice6", "open"],
      "explanation": "Se usa comply with cuando se indica qué norma u obligación se cumple.",
      "examples": ["All employees must comply with the safety rules."],
      "translation": "Todas las partes deben cumplir con las condiciones del acuerdo.",
      "notes": "Aprende la construcción completa.",
      "source": "Ejemplo original de Mi estudio",
      "tags": ["preposiciones", "contratos"],
      "level": "C1"
    }
  ]
}
```

## Contrato de contenido v1

El [esquema formal](./esquema.json) usa JSON Schema 2020-12. La versión de la raíz es `"schema": "mi-estudio/v1"`. Se exige `cards`, incluso si es una lista vacía para crear mazos. Incluye `decks` cuando hagas referencia a un mazo nuevo. La aplicación valida además las referencias y los duplicados. Los campos desconocidos se rechazan para detectar errores de escritura. Una futura versión del formato podrá tener otra clave de versión y su propio lector.

- **Identificadores.** Emplea de 1 a 120 caracteres. Empieza con una letra ASCII o dígito. También puedes usar `-`, `_` y `.` después del primero. Se distingue entre mayúsculas y minúsculas. Cada ID debe ser único entre todas las tarjetas o entre todos los mazos, según corresponda.
- **Mazos.** `id` y `name` son obligatorios. `parent` apunta al ID del mazo superior o es `null` para un mazo raíz. `category` es texto libre. `color` admite enteros de 0 a 5. Evita ciclos y nombres iguales en el mismo nivel.
- **Tarjetas.** Todas requieren `id`, `deck` (ID del mazo), `type` y `front`. Las listas contienen cadenas de texto. La app elimina espacios exteriores en los campos importados. Usa texto plano y un elemento por ejemplo.

| Tipo | Campos adicionales necesarios | Formatos predeterminados al omitir `modes` |
| --- | --- | --- |
| `basic` | `back` con el reverso | `["front"]` |
| `reversible` | `back` con el reverso | `["front","reverse"]` |
| `choice` | `answers` y `distractors`. Activa al menos un formato de opciones | `["choice4"]` |
| `open` | `answers`. Conserva el formato escrito | `["open"]` |
| `cloze` | `answers` y un solo grupo de tres o más guiones bajos en `front` | `["open"]` |

Los tres últimos tipos permiten combinar `choice4`, `choice6` y `open`. Para cuatro opciones incluye **al menos 3 distractores** y para seis **al menos 5**. La aplicación baraja la primera solución y una selección de los distractores escritos por el autor. Nunca crea opciones a partir de otras tarjetas. Evita alternativas ambiguas. La validación detecta coincidencias textuales, pero el significado depende del contexto.

| Campo opcional | Contenido |
| --- | --- |
| `answers` | Una o más soluciones para cada ejercicio. Se acepta cualquiera en respuesta abierta. |
| `distractors` | Alternativas incorrectas distintas de las soluciones y entre sí, incluso al ignorar mayúsculas, espacios y puntuación. |
| `manual` | Booleano. Usa `true` para evaluar personalmente la respuesta escrita mediante una solución modelo. Por defecto vale `false`. Las flashcards siempre se autoevalúan. |
| `explanation`, `translation`, `notes`, `source` | Texto. Solo se revela después de responder. |
| `examples`, `tags` | Listas de ejemplos y etiquetas. En el editor escribe un ejemplo por línea y separa etiquetas con comas. |
| `level` | Texto libre, por ejemplo `"C1"` o `"Avanzado"`. Es descriptivo. |
| `modes` | Lista de formatos compatibles sin repeticiones. El orden se usa en modo mixto. |

### Importación, duplicados y actualizaciones

1. Los mazos se vinculan por ID. Si el ID es nuevo pero el nombre y el mazo superior coinciden con uno existente, se reutiliza ese mazo. Se conservan sus ajustes y nombre.
2. Los IDs de tarjeta existentes se omiten por defecto. **Actualizar tarjetas con el mismo ID** reemplaza el contenido completo y conserva los repasos, la fecha programada y el progreso. Incluye los campos opcionales que desees conservar. Un ID debe seguir representando el mismo concepto.
3. Con otro ID, un anverso equivalente en el mismo mazo se omite. Se ignoran mayúsculas y espacios repetidos para esta comparación. Los duplicados dentro del propio archivo y las referencias inválidas impiden la importación. Corrige el archivo y vuelve a intentarlo.
4. Revisa los destinos y conteos en la vista previa. Hasta que confirmes se conservan los datos anteriores. Importar contenido nunca borra tarjetas ausentes del archivo.

### CSV

UTF-8, separado por comas, una tarjeta por fila. Usa los nombres de campo JSON como encabezados. Las columnas opcionales vacías toman sus valores predeterminados. Las listas se escriben en JSON y las comillas interiores se duplican según las reglas CSV. `manual` admite `true` o `false`. El CSV conserva el ID del mazo y crea uno con ese nombre cuando falta. Usa JSON para incluir la jerarquía, nombres y categorías. Si revisas un CSV ajeno en una hoja de cálculo, importa las columnas como texto.

```csv
id,deck,type,front,answers,distractors,modes,manual
ejemplo-01,en-c1,cloze,She insisted ___ paying.,"[""on""]","[""at"",""of"",""to""]","[""choice4"",""open""]",false
```

## Estudio y repetición espaciada

En **Mazos → ⋯** puedes cambiar el modo, los límites y la sensibilidad a mayúsculas, puntuación y espacios de cada mazo. Por defecto se ignoran esas tres diferencias al calificar respuestas escritas. Se conservan los acentos. Para las tarjetas tradicionales basta elegir `basic` o `reversible`.

- **Fijo.** Usa el formato preferido. Si una tarjeta es incompatible usa el primer formato de su lista.
- **Mixto.** Alterna los formatos de cada tarjeta entre sus sucesivos repasos.
- **Adaptativo.** Avanza de 4 opciones a 6 y después a escritura, saltando formatos ausentes. Las reversibles alternan caras. El umbral inicial es de dos puntos por etapa y se puede cambiar entre 1 y 10. Bien y Fácil suman un punto, Difícil resta uno hasta un mínimo de cero. Un error u Otra vez reinician la progresión.

La jerarquía es **Mazo → Sección → Tema**. Puedes crear subtemas si necesitas más niveles. La estructura de importación sigue usando `parent`.

- En **⋯** del mazo principal se ajusta el límite diario compartido de **20 nuevas y 100 repasos** para todo su contenido. Cada mazo principal tiene su propio cupo.
- En **⋯** de cada tema puedes ajustar el límite de **10 nuevas y 50 repasos** para sus tarjetas. Si guardas tarjetas directamente en un mazo o una sección, sus límites locales solo se aplican a esas tarjetas. Una sección sin tarjetas directas no impone un tope adicional a sus temas.
- Al abrir una sección o un tema, el contador muestra cuántas tarjetas podrías estudiar allí con el cupo restante del mazo. Los contadores de temas hermanos no se suman. Si quedan 3 plazas, puedes usarlas en cualquier tema con cupo.
- Al abrir datos o respaldos anteriores, el antiguo valor de 60 repasos pasa a 50. Se respetan los demás valores configurados. Puedes volver a elegir 60.

### Orden y vistas de cada tarjeta

En **Preferencias** puedes cambiar dos ajustes generales. Ambos se conservan en los respaldos completos.

- **Orden de las tarjetas** permite empezar por los repasos (opción inicial), empezar por las nuevas o mezclar todas al azar al iniciar la sesión. Se aplican primero los cupos del mazo y del tema. En los dos órdenes fijos, los repasos siguen el orden de vencimiento.
- **Días de estudio por tarjeta** admite 20 por defecto, cualquier entero entre 1 y 9999 o 0 para desactivar el límite. Es independiente de los cupos diarios. Al cambiarlo se tiene en cuenta todo el historial anterior.

La primera presentación dice **Nueva**. La vista se registra al valorar la tarjeta. Los reintentos del mismo día conservan el mismo número y no consumen otra plaza. En la siguiente fecha local en que se estudie, la etiqueta indica **Vista 2 de 20**. El historial conserva todos los intentos por separado.

Al alcanzar el límite, la tarjeta queda en pausa después de los reintentos que correspondan ese mismo día. Las valoraciones que la dejarán en pausa muestran **Pausa**. Para exceptuar una tarjeta ve a **Biblioteca → Solo tarjetas en pausa**, ábrela, marca **Seguir repasando sin límite** y guarda. Se conserva su fecha de repaso, por lo que volverá a estar disponible cuando le corresponda. También puedes subir o quitar el límite general.

Cada sesión toma las tarjetas disponibles al iniciarla. Vuelve a **Mazos** para iniciar otra cuando haya vencido el intervalo.

La app guarda el repaso al tocar una de las cuatro valoraciones. El resultado automático se registra por separado. Un error vuelve en cinco minutos con cualquier valoración. La respuesta manual queda sin calificación automática. Los intervalos se calculan localmente con una regla de crecimiento por tarjeta.

| Valoración | Primera vez o tras un reintento en minutos | Si el intervalo anterior era de uno o más días |
| --- | --- | --- |
| Otra vez | 5 minutos | 5 minutos |
| Difícil | 20 minutos | × 1.3 |
| Bien | 1 día | × 2.4 |
| Fácil | 4 días | × 3.4 |

**1 día** significa mañana a las **00:00** en la hora local del dispositivo. Si estudias a las 23:50, la tarjeta estará disponible diez minutos después, sujeta a los cupos y las pausas habituales. También se aplica a las tarjetas ya programadas a un día, aunque el historial conserva la hora asignada originalmente. Los intervalos de varios días conservan la hora y los de minutos se cuentan desde la valoración.

Los intervalos en días se redondean al entero más cercano y crecen al menos un día, con un tope de 3650 días. El calendario y los límites diarios usan la hora local del dispositivo. **Progreso** agrupa el historial por mazo actual, modo de estudio y formato de respuesta. Las opciones miden reconocimiento. La escritura y las flashcards cuentan como recuperación activa. Los porcentajes solo incluyen respuestas corregidas automáticamente.

## Datos y respaldos

Los datos se guardan en IndexedDB, en `mis-apps-estudio-v1`. No hay cuentas ni sincronización. Si otra pestaña ha guardado cambios, se impide sobrescribirlos desde una versión anterior. Recarga para verlos. Usa siempre el mismo navegador y modo de acceso. Borrar datos del sitio o cambiar de dispositivo puede dejarte sin acceso a los repasos.

- **Archivos → Exportar contenido** permite compartir todas las tarjetas o un mazo con sus secciones y temas. El JSON y el CSV de tarjetas excluyen preferencias e historial.
- **Archivos → Descargar respaldo** guarda mazos, preferencias, tarjetas, programación, historial y tema en un archivo `mi-estudio/backup/v1`. Guárdalo en privado fuera del repositorio. Hazlo periódicamente y antes de eliminar material.
- **Restaurar respaldo** valida el archivo y solicita confirmación antes de reemplazar todo Mi estudio. Eliminar una tarjeta también borra sus repasos. Eliminar un mazo elimina sus secciones y temas. Las otras dos aplicaciones mantienen sus propios datos.

## Desarrollo

La aplicación es estática, sin compilación ni servicios de terceros. Desde la raíz del repositorio, inicia un servidor local con `python3 -m http.server 8000` y abre `http://localhost:8000/estudio/`. Con Node.js 24 puedes ejecutar `node --test estudio/tests/*.mjs` sin instalar dependencias.

`model.js` contiene la programación y los formatos. `transfer.js` valida los archivos. `storage.js` gestiona las transacciones. `ui.js`, `views.js` y `study.js` construyen las vistas. `app.js` coordina los eventos y el guardado.
