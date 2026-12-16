# Sala de lectura · módulo de la Pokédex del Profe Mike

Una sala para **revisar, aprobar y escuchar guiones** (cuentos, historias, noticias o lo que escribas).
Cada personaje tiene su **avatar** y su **voz**, y los puedes cambiar por los tuyos.

- **Guiones:** calendario y carpetas. Abres un guion, lo corriges párrafo por párrafo y le dejas notas. Cuando te gusta, lo **apruebas**.
  Si cambias un guion aprobado, pierde la aprobación. Con notas sin revisar no se puede aprobar.
- **Escuchar:** ▶ Leer (o ▶ Desde aquí en cualquier párrafo). El avatar del personaje que habla se anima mientras lee.
  Tiene pausa, saltar partes y velocidad.
- **Marcas en el guion:** quién lee (`[ESCENA: narradora]`, `[ACTOR: presentador]`), tono (`[TONO: misterio]`) y silencios (`[PAUSA: 2]`).
  Se ponen desde los menús de cada párrafo, sin escribirlas a mano.
- **Texto libre:** pega cualquier texto y escúchalo, con marcas como `[pausa 3]`, `[susurro]` o `[lento]`.
- **Trae 2 ejemplos** escritos para la sala: un cuento para dormir y una historia de fogata.
- Todo se guarda en tu navegador (`localStorage`). No necesita servidor, cuenta ni internet. Con **💾 Copia** guardas o pasas tus guiones a otra computadora.

Se usa en línea: https://cortezrma.github.io/pokedex-sala-lectura/

## Instalar
1. En tu Pokédex, abre **Descargar módulos** → **Descargar** → **Instalar**.
2. O baja el ZIP, extráelo y haz doble clic en `instalar.bat`.
3. También funciona sola: abre `index.html` con doble clic.

## Cambiar avatares y voces

Hay dos formas. La primera es más fácil; la segunda deja los cambios fijos en la carpeta.

### Forma 1: desde la página (sin tocar archivos)
1. Arriba, haz clic en **🎙️ Voces y avatares**.
2. En cada personaje:
   - **🖼️ Cambiar imagen**: elige una imagen (png, jpg, webp, gif o svg). Mejor cuadrada; se ve dentro de un círculo.
   - **👄 Imagen hablando** (opcional): la misma imagen con la boca abierta. Mientras habla, se alternan las dos y parece que mueve la boca.
   - **Voz**: elige una de la lista. Son las voces que tiene tu computadora o tu navegador.
   - **Tono** y **Velocidad**: muévelos y prueba con **▶ Probar**.
   - **Volver a la original** deshace tus cambios de ese personaje.
3. Con **＋ Agregar personaje** creas uno nuevo. Para que lea en un guion, escribe arriba del párrafo `[ESCENA: su_nombre]` (desde ahí lee ese personaje) o `[ACTOR: su_nombre]` (solo ese párrafo). El código exacto aparece en su tarjeta.

Estos cambios viven solo en ese navegador. Para llevarlos a otra computadora, usa **💾 Copia** → **Guardar copia** y ábrela allá.
Las imágenes se achican a 400 píxeles para que quepan; los SVG y GIF pueden pesar hasta 400 KB.

### Forma 2: en la carpeta (para siempre y para todos)
1. Pon tus imágenes en la carpeta `avatares/`. Por ejemplo, `avatares/abuela.png` y `avatares/abuela_habla.png`.
2. Abre `config.js` con el Bloc de notas y cambia el personaje:
   ```js
   presentador: {
     nombre: "Abuela Rosa",
     avatar: "avatares/abuela.png",
     avatarHablando: "avatares/abuela_habla.png",   // opcional; bórralo si no tienes
     voz: ["Dalia", "Sabina", "es-MX", "es"],
     tono: 1.1,
     velocidad: 0.9,
   },
   ```
3. Guarda y vuelve a cargar la página (F5).

**Cómo se elige la voz (`voz`).** Es una lista de preferencias, en orden: se usa la primera que exista en la computadora.
- Un pedazo del nombre de la voz, como `"Dalia"`, `"Jorge"` o `"Google español"`. Para ver los nombres exactos, abre **🎙️ Voces y avatares** y mira la lista.
- Un idioma, como `"es-MX"` (México), `"es-US"` o `"es"` (cualquier español).
- Si no encuentra ninguna, usa la del idioma de `idioma`.

**Para agregar un personaje fijo**, copia el bloque de uno y cámbiale la clave (sin espacios ni acentos), por ejemplo `abuela: { … }`.
En el guion se llama con `[ESCENA: abuela]`. En `escenas` puedes poner apodos: `{ relato: "narradora" }` hace que `[ESCENA: relato]` lo lea la narradora.
`principal` es quién lee cuando el guion no dice nada.

> Si cambiaste un personaje en la página (Forma 1), esos cambios ganan sobre `config.js`. Usa **Volver a la original** para ver lo del archivo.

### Más voces
Las voces son las de tu sistema y tu navegador; no se descargan aquí.
- **Windows:** Configuración → Hora e idioma → Voz → **Agregar voces** → Español (México).
- **Microsoft Edge** trae voces naturales en línea (por ejemplo "Dalia" y "Jorge") que se oyen muy bien.
- **Chrome** trae "Google español" y "Google español de Estados Unidos".
- **Android:** Ajustes → Accesibilidad → Texto a voz → Motor de Google → Instalar datos de voz → Español.
- **iPhone:** Ajustes → Accesibilidad → Contenido leído → Voces → Español.

Cada navegador tiene voces distintas: si cambias de navegador, revisa las voces otra vez.

## Formato de los guiones
```
# Título del cuento
[ESCENA: presentador]
[TONO: calido]
Hola, esta noche les traigo una historia.

[ESCENA: relato]
[PAUSA: 1]
Había una vez…

[ACTOR: presentador]
Este párrafo lo dice el presentador, aunque la escena sea del relato.
// Esta línea es una nota: no se lee.
```
- Un párrafo es un renglón. `# Título` se lee con una pausa. `---` es una pausa de cambio de tema.
- `[TONO: …]` y `[PAUSA: …]` valen solo para el párrafo de abajo. Tonos: cálido, tierno, alegre, juguetón, curioso, asombro, emocionado, épico, cómplice, sereno, arrullo, triste, tímido, misterio, susurro, tensión, miedo, siniestro, grave y enojado.
- Otras marcas, como `[FONDO: …]` o `[SUSTO: …]`, no se leen: sirven como notas para quien hace el video. `[SUSTO]` se ve en rojo en la hoja.
- Las voces del navegador no actúan las emociones: el tono cambia la altura, la velocidad y el volumen.

## Apoya al creador

Es gratis y lo seguirá siendo. Si te sirve, puedes invitarme un café en [Ko-fi](https://ko-fi.com/profemike) ☕

## Aviso

Proyecto de fans, gratis y sin fines de lucro. No está afiliado con Nintendo, Game Freak, The Pokémon Company ni Niantic.
Este módulo no usa datos ni imágenes de Pokémon. Los guiones de ejemplo y los avatares son originales.
