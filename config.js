// Configuración de la Sala de lectura.
// Aquí se cambian los personajes: su nombre, su imagen (avatar) y su voz.
// Lee la sección "Cambiar avatares y voces" del README.md antes de moverle.
// Lo que cambies desde el botón 🎙️ "Voces y avatares" de la página se guarda en tu navegador
// y tiene prioridad sobre este archivo.

window.SALA_CONFIG = {
  idioma: "es-MX", // idioma de las voces si un personaje no encuentra la suya

  // Cada personaje: clave (sin espacios ni acentos) → datos.
  //   nombre          lo que se ve en pantalla
  //   avatar          imagen normal (png, jpg, gif, webp o svg), dentro de la carpeta avatares/
  //   avatarHablando  (opcional) imagen con la boca abierta; se alterna con la normal mientras habla
  //   voz             lista de preferencias, en orden: parte del nombre de una voz ("Dalia")
  //                   o un idioma ("es-MX"). Se usa la primera que exista en la computadora.
  //   tono            1 = normal; más alto = voz más aguda (de 0.5 a 1.5)
  //   velocidad       1 = normal (de 0.6 a 1.4)
  actores: {
    presentador: {
      nombre: "Presentador",
      avatar: "avatares/presentador.svg",
      avatarHablando: "avatares/presentador_habla.svg",
      voz: ["Jorge", "Raul", "Google español de Estados Unidos", "es-MX", "es-US", "es"],
      tono: 1,
      velocidad: 1,
    },
    narradora: {
      nombre: "Narradora",
      avatar: "avatares/narradora.svg",
      avatarHablando: "avatares/narradora_habla.svg",
      voz: ["Dalia", "Sabina", "Paulina", "Google español", "es-MX", "es"],
      tono: 1.05,
      velocidad: 0.95,
    },
  },

  // Quién lee cuando el guion no dice nada.
  principal: "presentador",

  // [ESCENA: relato] en un guion pasa la voz a este personaje.
  escenas: { relato: "narradora" },

  // Carpetas de documentos y su color en el calendario.
  tipos: {
    cuento: { nombre: "Cuentos para dormir", color: "#8b7cf6" },
    fogata: { nombre: "Historias de fogata", color: "#f0843a" },
    noticia: { nombre: "Noticias", color: "#3ccf8e" },
    otro: { nombre: "Otros textos", color: "#7cc4ff" },
  },
};
