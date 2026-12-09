# VidCreator — guía de instalación

App para preparar videos de YouTube desde el celular: guión corregido con IA, grabación y edición de tu voz, voces IA, fotos y videos, miniatura, títulos, descripción y la alerta de originalidad.

Se instala como app (PWA) desde el navegador. Tus videos, fotos y audios quedan guardados **en el teléfono**. Solo la IA y las voces IA pasan por internet.

## Qué hay en la carpeta

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La app completa |
| `manifest.webmanifest`, `sw.js`, `icons/` | Lo que la hace instalable y le permite abrir sin conexión |
| `api/ai.js` | Conecta con Claude (corregir guión, títulos, originalidad, miniatura, descripción) |
| `api/tts.js`, `api/voices.js`, `api/clone.js` | Conectan con ElevenLabs (voces IA y copia de tu voz) |
| `api/status.js`, `lib/auth.js` | Revisan la conexión y protegen tus claves con un código |

## Qué hace

- **Inicio:** meta semanal, banco de ideas (con sugerencias de IA según el tema de tu canal), tablero por etapa (Idea → Guión → Grabado → Editado → Publicado), calendario de publicación y "Mi canal" con salud del canal, resultados y biblioteca de ganchos.
- **Guión:** plantillas guiadas (historia personal, tutorial, lista, error que cometí, comparación), corrección con IA y guardado de ganchos.
- **Voz:** teleprompter, editor de audio, subtítulos .SRT para CapCut, voces IA y borrador del video con fotos y subtítulos.
- **Fotos y tomas:** lista de tomas a grabar, fotos y videos con su origen, editor de fotos.
- **Miniatura, Títulos, Shorts** (2 o 3 Shorts por video, con miniatura 9:16), **Originalidad** y **Publicar** (etapa, fecha, checklist, descripción, capítulos automáticos, puntaje SEO y resultados a los 7 días).
- **Video por escenas** (Armar → Por escenas, o "Video por escenas" en el inicio): pegas un guion en JSON (sirve el formato de Dcrypto Studio), se lo pides a la IA o divides tu guión. Cada escena tiene su texto, su imagen o clip y su pausa, con conteo de palabras y duración. La instrucción para ChatGPT de cada imagen sale con el estilo elegido y la descripción de tus **personajes** guardados, para que se vean iguales en todas. "Subir varias" reparte muchas imágenes en orden. El video lleva portada, subtítulos grandes palabra por palabra, cierre y música por ambiente (Tensión, Misterio, Neutro o Alegre, generada en el teléfono y sin derechos de autor). Si hay narración, cada imagen cambia en las pausas reales de la voz. Tiene vista previa y se exporta vertical 9:16 u horizontal 16:9.
- **Exportar video:** desde "Ver borrador" crea el video horizontal o vertical en el teléfono, con fotos o clips, subtítulos y música que baja sola cuando hablas.
- **Varios canales:** cada uno con sus videos, tema, meta, ganchos y pilares.
- **Plan de 30 días:** defines tus pilares y la app agenda los videos en el calendario.
- **3 variantes de miniatura** para la función “Probar y comparar” de YouTube.
- **Bienvenida** en el primer uso y **tema claro u oscuro** en Ajustes.
- **Camino a la monetización:** barras de suscriptores y horas de visualización contra las metas de YouTube (500/3.000 y 1.000/4.000), con el tiempo estimado según tu ritmo.
- **Respaldo en tu Google Drive:** copia privada de tus textos en una carpeta que solo la app puede ver. Requiere activar “Google Drive API” en tu proyecto de Google Cloud.
- **Subtítulos editables:** ajuste a las pausas reales de tu voz, corrección de texto y tiempos, y transcripción opcional dentro del teléfono (descarga ~80 MB la primera vez).
- **Retención por video:** curva de audiencia con la zona donde más gente se va y la parte del guión que corresponde.
- **Revisor de ganchos**, **series para subir las horas**, **tarjeta “Hoy”** con recordatorios y archivo de calendario (.ics) con alarmas, y **revisión de políticas** de YouTube antes de subir.
- **Navegación nueva:** barra inferior en el teléfono y barra lateral en el computador (Videos, Calendario, Mi canal, Investigar, Ajustes).
- **Investigar:** busca un tema en YouTube y mira vistas, duración, canales chicos que despegaron y ángulos propios con IA.
- **Ingresos y Tu año:** registro de ingresos por fuente y mes con meta, y videos publicados por mes contra tu meta anual.
- **Audiencia:** trae los comentarios de tus últimos videos, detecta las preguntas y propone videos.
- **Mi estilo:** pega tus mejores textos y la IA imita tu tono. **Qué miniatura gana:** compara el CTR por variante.
- **Sincronización entre aparatos** usando tu Google Drive (textos, y opcionalmente fotos, audios y videos de hasta 40 MB).
- **Aviso de versión nueva:** cuando se publica un cambio aparece el botón Actualizar.

## Pruebas

Cada cambio en GitHub corre `tests/smoke.cjs`, que abre la app en un navegador simulado y recorre las funciones principales. Para correrla a mano: `npm i --no-save jsdom@24.1.3 && node tests/smoke.cjs`.

## Modo gratis

La app funciona sin ninguna clave. Grabar y editar tu voz, fotos, miniatura, alerta de originalidad básica y checklist son gratis. Sin `ANTHROPIC_API_KEY`, cada botón de IA abre "Usar con Claude": copias la instrucción, la pegas en la app de Claude, y pegas la respuesta de vuelta en VidCreator. Las claves de abajo son opcionales, para que todo sea automático.

## 1. Consigue tus claves (opcional)

1. **Claude (obligatoria para la IA de textos):** crea una cuenta en https://console.anthropic.com, carga saldo y crea una API key.
2. **ElevenLabs (solo si quieres voces IA):** crea una cuenta en https://elevenlabs.io y copia tu API key desde tu perfil. La copia de tu propia voz depende del plan que tengas.
3. **Código de acceso:** inventa una clave (por ejemplo `fidel-2026-videos`). La app la pide para que nadie más gaste tu saldo si encuentra la URL.

Ambos servicios cobran por uso. Revisa sus páginas de precios antes de empezar.

## 2. Súbela a Vercel

1. Crea un repositorio nuevo en GitHub (privado) y sube **todo el contenido** de esta carpeta.
2. En https://vercel.com → **Add New → Project** → elige ese repositorio. No cambies nada de la configuración de compilación.
3. Antes de darle a Deploy, abre **Environment Variables** y agrega:

| Nombre | Valor |
|---|---|
| `ANTHROPIC_API_KEY` | tu clave de Claude |
| `ELEVENLABS_API_KEY` | tu clave de ElevenLabs (opcional) |
| `APP_CODE` | tu código de acceso |
| `AI_MODEL` | opcional. Por defecto usa `claude-sonnet-5-5`. Para gastar menos: `claude-haiku-5-5` |
| `ELEVENLABS_MODEL` | opcional. Por defecto `eleven_multilingual_v2` |

4. **Deploy.** Si agregas o cambias variables después, haz **Redeploy** para que se apliquen.

## 3. Instálala en tu teléfono

1. Abre la URL de Vercel en el teléfono.
2. **Android (Chrome):** menú ⋮ → **Instalar app**. **iPhone (Safari):** botón Compartir → **Agregar a inicio**.
3. Abre la app → ícono de engranaje → **Ajustes** → escribe tu código de acceso → **Guardar y probar**. Debe decir "Lista" en IA y en Voces.
4. La primera vez que grabes, acepta el permiso de micrófono.

## Cosas a tener en cuenta

- **Respaldo:** como todo vive en el teléfono, descarga un respaldo de vez en cuando desde Ajustes. Si borras los datos del navegador o la app, se pierden los videos.
- **Video final:** la app prepara guión, narración, fotos, miniatura y textos. El montaje se hace en CapCut: desde el editor de audio usa **Compartir (CapCut)** para pasarle la narración.
- **Voz IA y monetización:** YouTube no monetiza personajes de IA opinando sobre finanzas o salud. Tu voz clonada también cuenta como voz IA. Para esos temas, graba con tu voz real.
- **Actualizaciones:** cuando cambies `index.html` en GitHub, Vercel publica solo. La app instalada toma la nueva versión al abrirla con internet.

## Más adelante: Play Store

Cuando la app esté probada, puedes empaquetarla para Google Play con https://www.pwabuilder.com usando tu URL de Vercel. Necesitas una cuenta de desarrollador de Google Play.
