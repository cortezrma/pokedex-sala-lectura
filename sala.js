// Sala de lectura: revisa guiones, apruébalos y escúchalos con las voces del navegador.
// Todo se guarda en localStorage; no necesita servidor ni internet.
"use strict";

// ---------- Utilidades ----------
const CFG = window.SALA_CONFIG || {};
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const norm = s => String(s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const limitar = (n, a, b) => Math.min(b, Math.max(a, n));
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const hoy = () => iso(new Date());
const masDias = (dia, n) => { const d = new Date(dia + "T12:00"); d.setDate(d.getDate() + n); return iso(d); };
const fecha = (dia, op = { weekday: "short", day: "numeric", month: "short" }) => new Date(dia + "T12:00").toLocaleDateString("es-MX", op);
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const CLAVE = "salaLectura.";
const leerLS = (k, def) => { try { const v = localStorage.getItem(CLAVE + k); return v ? JSON.parse(v) : def; } catch { return def; } };
function guardarLS(k, v) {
  try { localStorage.setItem(CLAVE + k, JSON.stringify(v)); return true; }
  catch { aviso("No se pudo guardar: el navegador se quedó sin espacio. Prueba con imágenes más ligeras.", true); return false; }
}
function aviso(texto, mal = false) {
  const a = $("aviso"); a.textContent = texto; a.className = "aviso ver" + (mal ? " mal" : "");
  clearTimeout(aviso.t); aviso.t = setTimeout(() => a.className = "aviso", 3800);
}
function bajar(nombre, contenido, tipo = "application/json") {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo + ";charset=utf-8" })); a.download = nombre;
  document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ---------- Personajes (avatar y voz) ----------
let AJ = leerLS("ajustes", {}); AJ.actores = AJ.actores || {};
const guardarAjustes = () => guardarLS("ajustes", AJ);
function actores() {
  const base = CFG.actores && Object.keys(CFG.actores).length ? CFG.actores : { presentador: { nombre: "Presentador" } }, todos = {};
  for (const k of new Set([...Object.keys(base), ...Object.keys(AJ.actores)])) {
    const b = base[k], a = AJ.actores[k] || {};
    if (!b && !a.nombre) continue;
    const c = b || {};
    todos[k] = { clave: k, propio: !b, nombre: a.nombre || c.nombre || k,
      avatar: a.avatar || c.avatar || "", avatarHablando: a.avatar ? a.avatarHablando || "" : a.avatarHablando || c.avatarHablando || "",
      voz: a.voz || "", preferencias: [].concat(c.voz || []), tono: a.tono ?? c.tono ?? 1, velocidad: a.velocidad ?? c.velocidad ?? 1 };
  }
  return todos;
}
function principal() { const A = actores(); return A[CFG.principal] ? CFG.principal : Object.keys(A)[0]; }
function buscarActor(valor) {
  const n = norm(valor), A = actores();
  if (!n) return "";
  if (A[n]) return n;
  const k = Object.keys(A).find(k => norm(k) === n || norm(A[k].nombre) === n);
  if (k) return k;
  const e = Object.entries(CFG.escenas || {}).find(([x]) => norm(x) === n);
  return e && A[e[1]] ? e[1] : "";
}
const AVATAR_VACIO = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" fill="#1d2230"/><circle cx="50" cy="40" r="18" fill="#6b7387"/><path d="M18 92c4-20 18-30 32-30s28 10 32 30z" fill="#6b7387"/></svg>');

// ---------- Voces del navegador ----------
const HAY_VOZ = "speechSynthesis" in window;
let VOCES = [];
const esIdioma = s => /^[a-z]{2,3}([-_][a-z]{2})?$/i.test(s);
function cargarVoces() {
  VOCES = HAY_VOZ ? speechSynthesis.getVoices() : [];
  if ($("d-ajustes").open) pintarAjustes();
}
function vozDe(a) {
  if (!VOCES.length) return null;
  if (a.voz) { const v = VOCES.find(v => v.voiceURI === a.voz || v.name === a.voz); if (v) return v; }
  for (const p of [...a.preferencias, CFG.idioma || "es-MX", "es"]) {
    const v = esIdioma(p) ? VOCES.find(v => norm(v.lang).replace("_", "-").startsWith(norm(p).replace("_", "-")))
                          : VOCES.find(v => norm(v.name).includes(norm(p)));
    if (v) return v;
  }
  return VOCES.find(v => v.default) || VOCES[0];
}

// ---------- Tonos y marcas ----------
// [tono, velocidad, volumen] que se multiplican con los del personaje
const TONOS = { calido: [1, .95, 1], tierno: [1.1, .9, .9], alegre: [1.15, 1.05, 1], jugueton: [1.2, 1.08, 1], curioso: [1.1, 1, 1],
  asombro: [1.15, .95, 1], emocionado: [1.15, 1.12, 1], epico: [.9, .95, 1], complice: [1, .92, .8], sereno: [.95, .88, .9],
  arrullo: [.95, .8, .75], triste: [.85, .85, .85], timido: [1.05, .9, .7], misterio: [.85, .88, .9], susurro: [.95, .85, .5],
  tension: [.9, 1.05, 1], miedo: [1.1, 1.1, 1], siniestro: [.75, .85, .9], grave: [.8, .9, 1], enojado: [.9, 1.1, 1] };
const ACENTOS = { calido: "cálido", jugueton: "juguetón", epico: "épico", complice: "cómplice", timido: "tímido", tension: "tensión" };
const nombreTono = t => ACENTOS[t] || t;
const GRUPOS_TONO = { "Para contar": ["calido", "tierno", "alegre", "jugueton", "curioso", "asombro", "emocionado", "epico", "complice"],
  "Tranquilos": ["sereno", "arrullo", "triste", "timido"], "Suspenso": ["misterio", "susurro", "tension", "miedo", "siniestro", "grave", "enojado"] };

const soloMarcas = r => /^(\[[^\[\]]*\]\s*)+$/.test(r);
// Un renglón "hablado" es lo que se lee en voz alta (los demás son marcas, notas o separadores)
const esHablado = linea => { const r = linea.trim(); return !!r && !r.startsWith("//") && !r.startsWith("![") && !/^-{3,}$/.test(r) && !soloMarcas(r); };

// Divide un texto en partes cortas (una o dos frases), cada una con su personaje, tono y silencio de antes.
function partir(texto) {
  const partes = [], ignoradas = new Set();
  let escena = principal(), actorP = "", tonoP = "", tonoLibre = "", ritmo = 1, antes = 0, bloque = -1;
  const marca = m => {  // marcas sueltas: [pausa 2], [susurro], [lento]… (false si no la conoce)
    const t = norm(m), p = t.match(/^pausa(?:\s+(corta|larga|[\d.]+))?$/);
    if (p) { antes += p[1] === "corta" ? .5 : p[1] === "larga" ? 2.5 : p[1] ? limitar(parseFloat(p[1]) || 1, 0, 10) : 1; return true; }
    if (TONOS[t]) { tonoLibre = t; tonoP = ""; return true; }
    if (t === "normal") { tonoLibre = tonoP = ""; ritmo = 1; return true; }
    if (t === "lento") { ritmo = .85; return true; }
    if (t === "rapido") { ritmo = 1.15; return true; }
    if (["risa", "suspiro", "respira"].includes(t)) { antes += .4; return true; }
    return false;
  };
  for (const linea of String(texto || "").replace(/\r/g, "").split("\n")) {
    const r = linea.trim();
    if (!r || r.startsWith("//") || r.startsWith("![")) continue;
    if (/^-{3,}$/.test(r)) { antes += 1.2; continue; }
    if (soloMarcas(r)) {
      for (const [todo, m] of r.matchAll(/\[([^\[\]]*)\]/g)) {
        const dos = m.indexOf(":");
        if (dos < 0) { if (!marca(m)) ignoradas.add(todo); continue; }
        const que = norm(m.slice(0, dos)), valor = m.slice(dos + 1).trim();
        if (que === "escena") { const a = buscarActor(valor); if (a) escena = a; }
        else if (que === "actor") { const a = buscarActor(valor); if (a) actorP = a; else ignoradas.add(todo); }
        else if (que === "tono") { if (TONOS[norm(valor)]) tonoP = norm(valor); else ignoradas.add(todo); }
        else if (que === "pausa") antes += limitar(parseFloat(valor) || 0, 0, 10);
      }
      continue;
    }
    bloque++;
    const titulo = /^#{1,6}\s/.test(r), actor = actorP || escena;
    if (titulo) antes = Math.max(antes, .8);
    actorP = "";
    let tono = tonoP || tonoLibre;
    for (const trozo of r.replace(/^#{1,6}\s+/, "").split(/(\[[^\[\]]*\])/)) {
      if (/^\[[^\[\]]*\]$/.test(trozo)) {
        const m = trozo.slice(1, -1);
        if (m.includes(":")) continue;
        if (!marca(m)) ignoradas.add(trozo); else if (TONOS[norm(m)] || norm(m) === "normal") tono = tonoLibre;
        continue;
      }
      const limpio = trozo.replace(/\*\*|__|[*_`]/g, "").replace(/\s+/g, " ").trim();
      if (!/[\p{L}\p{N}]/u.test(limpio)) continue;
      for (const frase of limpio.split(/(?<=[.!?…])\s+(?=\S)/)) {
        partes.push({ texto: frase, actor, tono, ritmo, antes: Math.round(antes * 10) / 10, bloque, titulo });
        antes = 0;
      }
    }
    tonoP = "";
    if (titulo) antes = Math.max(antes, .8);
  }
  return { partes, ignoradas: [...ignoradas] };
}

// ---------- Lector: lee las partes una por una ----------
const L = { partes: [], i: 0, activo: false, pausado: false, origen: "", token: 0, timer: 0, boca: 0, actor: "", u: null, mensaje: "" };
let VELOCIDAD = +leerLS("velocidad", 1) || 1;
function leer(partes, desde, origen) {
  if (!HAY_VOZ) return aviso("Este navegador no tiene voces. Prueba con Chrome o Edge.", true);
  if (!partes.length) return aviso("No hay nada que leer.");
  parar();
  Object.assign(L, { partes, i: limitar(desde, 0, partes.length - 1), activo: true, pausado: false, origen, mensaje: "" });
  siguiente();
}
function parar() { L.token++; clearTimeout(L.timer); if (HAY_VOZ) speechSynthesis.cancel(); hablando(false); }
function siguiente() {
  const tk = ++L.token;
  if (L.i >= L.partes.length) { Object.assign(L, { activo: false, pausado: false, mensaje: "Lectura terminada" }); return pintarLector(); }
  const p = L.partes[L.i], A = actores(), a = A[p.actor] || A[principal()];
  L.actor = a.clave; pintarLector();
  L.timer = setTimeout(() => {
    if (tk !== L.token) return;
    const u = new SpeechSynthesisUtterance(p.texto), [tt, tv, tvol] = TONOS[p.tono] || [1, 1, 1], v = vozDe(a);
    if (v) { u.voice = v; u.lang = v.lang; } else u.lang = CFG.idioma || "es-MX";
    u.pitch = limitar(a.tono * tt, 0, 2); u.rate = limitar(a.velocidad * tv * p.ritmo * VELOCIDAD, .3, 3); u.volume = tvol;
    u.onstart = () => { if (tk === L.token) hablando(true); };
    u.onend = () => { if (tk !== L.token) return; hablando(false); L.i++; siguiente(); };
    u.onerror = e => {
      if (tk !== L.token || e.error === "interrupted" || e.error === "canceled") return;
      hablando(false); Object.assign(L, { activo: false, mensaje: "La voz falló (" + e.error + "). Prueba otra en 🎙️ Voces y avatares." }); pintarLector();
    };
    L.u = u;  // que el navegador no la tire antes de terminar
    speechSynthesis.speak(u);
  }, p.antes * 1000);
}
function pausar() {
  if (!L.activo) return;
  if (L.pausado) { L.pausado = false; siguiente(); } else { L.pausado = true; parar(); pintarLector(); }
}
function detener() { parar(); Object.assign(L, { activo: false, pausado: false, mensaje: "" }); pintarLector(); }
function saltar(i) { if (!L.activo) return; parar(); L.i = limitar(i, 0, L.partes.length - 1); L.pausado = false; siguiente(); }

function hablando(si) {
  $("escenario").classList.toggle("habla", si);
  clearInterval(L.boca);
  const a = actores()[L.actor] || actores()[principal()], img = $("av-img");
  img.src = a.avatar || AVATAR_VACIO;
  if (si && a.avatarHablando) { let abierta = false; L.boca = setInterval(() => { abierta = !abierta; img.src = abierta ? a.avatarHablando : a.avatar; }, 170); }
}
function pintarLector() {
  const A = actores(), clave = L.activo && A[L.actor] ? L.actor : principal(), a = A[clave], p = L.activo ? L.partes[L.i] : null;
  if (!$("escenario").classList.contains("habla")) $("av-img").src = a.avatar || AVATAR_VACIO;
  $("av-img").alt = a.nombre;
  $("av-nombre").textContent = a.nombre;
  $("av-tono").textContent = p && p.tono ? nombreTono(p.tono) : "";
  $("c-leer").textContent = L.activo ? "↻ Desde el inicio" : "▶ Leer";
  $("c-pausar").textContent = L.pausado ? "▶ Continuar" : "⏸ Pausar";
  ["c-pausar", "c-detener"].forEach(id => $(id).disabled = !L.activo);
  $("c-atras").disabled = !L.activo || L.i === 0; $("c-adelante").disabled = !L.activo || L.i >= L.partes.length - 1;
  $("c-estado").textContent = L.activo ? `${L.pausado ? "En pausa" : "Leyendo"} · parte ${L.i + 1} de ${L.partes.length}` : L.mensaje;
  // Resalta lo que se está leyendo
  const bloque = L.activo && G.doc && L.origen === "doc:" + G.doc.id ? p.bloque : -1;
  $("g-hoja").querySelectorAll(".g-parrafo").forEach(c => c.classList.toggle("ahora", +c.dataset.n === bloque));
  const g = $("g-hoja").querySelector(".ahora");
  if (g && G.lee !== bloque && !document.activeElement?.closest?.(".g-parrafo")) g.scrollIntoView({ block: "center", behavior: "smooth" });
  G.lee = bloque;
  const libre = L.activo && L.origen === "libre";
  $("l-partes").querySelectorAll(".l-parte").forEach((b, i) => { b.classList.toggle("ahora", libre && i === L.i); b.classList.toggle("leida", libre && i < L.i); });
  const l = $("l-partes").querySelector(".ahora");
  if (l) $("l-partes").scrollTo({ top: l.offsetTop - $("l-partes").offsetTop - $("l-partes").clientHeight / 3, behavior: "smooth" });
}

// ---------- Documentos ----------
const ESTADOS = { sin_aprobar: "Sin aprobar", aprobado: "Aprobado", descartado: "No se usa" };
const TIPOS = CFG.tipos && Object.keys(CFG.tipos).length ? { ...CFG.tipos } : { otro: { nombre: "Textos", color: "#7cc4ff" } };
if (!TIPOS.otro) TIPOS.otro = { nombre: "Otros textos", color: "#7cc4ff" };
Object.entries(AJ.colores || {}).forEach(([t, c]) => { if (TIPOS[t]) TIPOS[t] = { ...TIPOS[t], color: c }; });
const tipoDe = d => TIPOS[d.tipo] ? d.tipo : "otro";

function ejemplos() {
  return (window.SALA_EJEMPLOS || []).map((e, i) => ({ id: nuevoId() + i, titulo: e.titulo, tipo: e.tipo, dia: masDias(hoy(), e.dia ?? i),
    estado: "sin_aprobar", texto: e.texto.trim(), notas: [], ejemplo: true }));
}
let DOCS = leerLS("docs", null);
if (!Array.isArray(DOCS)) { DOCS = ejemplos(); guardarLS("docs", DOCS); }
const guardarDocs = () => guardarLS("docs", DOCS);
const docPorId = id => DOCS.find(d => d.id === id);
const pendientes = d => (d.notas || []).filter(n => n.estado !== "hecha").length;

const G = { doc: null, renglones: [], sucio: false, crudo: false, filtro: "todos", mes: "", cerradas: new Set(), lee: -1 };

function pintarLista() {
  const enUso = d => d.estado !== "descartado", pasa = d => G.filtro === "todos" ? enUso(d) : d.estado === G.filtro;
  const cuantos = k => DOCS.filter(k === "todos" ? enUso : d => d.estado === k).length;
  $("g-estados").innerHTML = [["todos", "Todos"], ...Object.entries(ESTADOS)].map(([k, n]) =>
    `<button data-e="${k}" class="${k === G.filtro ? "activa" : ""}" aria-pressed="${k === G.filtro}">${n} ${cuantos(k)}</button>`).join("");
  $("g-estados").querySelectorAll("button").forEach(b => b.onclick = () => { G.filtro = b.dataset.e; pintarLista(); });
  const caja = $("g-explorador"), alto = caja.scrollTop;
  caja.innerHTML = Object.entries(TIPOS).map(([t, c]) => {
    const docs = DOCS.filter(d => tipoDe(d) === t && pasa(d)).sort((a, b) => a.dia.localeCompare(b.dia));
    return `<details data-t="${t}" ${G.cerradas.has(t) ? "" : "open"}><summary>${esc(c.nombre)}<span>${docs.length}</span></summary>` + (docs.map(d =>
      `<button class="ex-doc${d.id === G.doc?.id ? " abierto" : ""}" data-id="${esc(d.id)}">${esc(d.titulo)}${pendientes(d) ? ` <b title="Notas sin revisar">💡${pendientes(d)}</b>` : ""}<small>${esc(fecha(d.dia))}</small><em class="${d.estado}">${ESTADOS[d.estado]}</em></button>`).join("")
      || `<p class="meta" style="margin:2px 0 8px 27px">Nada con este filtro.</p>`) + `</details>`;
  }).join("");
  caja.scrollTop = alto;
  caja.querySelectorAll("details").forEach(x => x.ontoggle = () => x.open ? G.cerradas.delete(x.dataset.t) : G.cerradas.add(x.dataset.t));
  caja.querySelectorAll(".ex-doc").forEach(b => b.onclick = () => elegir(b.dataset.id));
  pintarCalendario();
}
const bolita = (tipo, estado = "") => `<i class="bolita ${estado}" style="--b:${TIPOS[tipo]?.color}"></i>`;
function pintarCalendario() {
  G.mes = G.mes || hoy().slice(0, 7);
  const [a, m] = G.mes.split("-").map(Number), primero = (new Date(a, m - 1, 1).getDay() + 6) % 7, dias = new Date(a, m, 0).getDate();
  const mes = new Date(a, m - 1, 1).toLocaleDateString("es-MX", { month: "long", year: "numeric" });
  $("cal-mes").textContent = mes[0].toUpperCase() + mes.slice(1);
  let h = ["lun", "mar", "mié", "jue", "vie", "sáb", "dom"].map(x => `<span>${x}</span>`).join("") + "<i></i>".repeat(primero);
  for (let n = 1; n <= dias; n++) {
    const dia = `${G.mes}-${pad(n)}`, docs = DOCS.filter(d => d.dia === dia && d.estado !== "descartado");
    h += `<div class="cal-dia${docs.length ? "" : " vacio"}${dia === hoy() ? " hoy" : ""}">${n}<div class="cal-bolitas">` + docs.map(d => {
      const t = `${TIPOS[tipoDe(d)].nombre}: ${d.titulo} · ${ESTADOS[d.estado]}`;
      return `<button data-id="${esc(d.id)}" title="${esc(t)}" aria-label="${esc(t)}" class="${d.id === G.doc?.id ? "elegida" : ""}">${bolita(tipoDe(d), d.estado)}</button>`;
    }).join("") + `</div></div>`;
  }
  $("cal").innerHTML = h;
  $("cal").querySelectorAll("button").forEach(b => b.onclick = () => elegir(b.dataset.id));
  $("cal-colores").innerHTML = Object.entries(TIPOS).map(([t, c]) =>
    `<label title="Cambiar color">${bolita(t)}${esc(c.nombre)}<input type="color" value="${c.color}" data-t="${t}" hidden></label>`).join("");
  $("cal-colores").querySelectorAll("input").forEach(i => i.onchange = () => {
    TIPOS[i.dataset.t].color = i.value; AJ.colores = { ...AJ.colores, [i.dataset.t]: i.value }; guardarAjustes(); pintarLista();
  });
}
const mover = n => { const [a, m] = G.mes.split("-").map(Number), d = new Date(a, m - 1 + n, 1); G.mes = iso(d).slice(0, 7); pintarCalendario(); };

// En el celular la hoja queda abajo: al elegir un documento, baja hasta él
function elegir(id) { abrir(id); if (innerWidth <= 1000) $("escenario").scrollIntoView({ behavior: "smooth" }); }
function abrir(id) {
  if (G.doc?.id === id) return;
  guardar();
  const d = docPorId(id); if (!d) return;
  G.doc = d; G.renglones = d.texto.split("\n"); G.sucio = false; G.crudo = false; G.mes = d.dia.slice(0, 7); G.cerradas.delete(tipoDe(d));
  guardarLS("abierto", id);
  pintarCabeza(); pintarNotas(); pintarHoja(); pintarBarra(); pintarLista();
}
function guardar() {
  if (!G.doc || !G.sucio) return;
  const texto = G.renglones.join("\n");
  if (texto !== G.doc.texto) {
    G.doc.texto = texto;
    if (G.doc.estado === "aprobado") { G.doc.estado = "sin_aprobar"; aviso("El texto cambió: perdió la aprobación."); }
  }
  G.doc.ejemplo = false; G.sucio = false;
  guardarDocs(); pintarCabeza(); pintarBarra(); pintarLista();
  $("g-hoja").querySelectorAll(".tocado").forEach(c => c.classList.remove("tocado"));
}
function tocado() { G.sucio = G.renglones.join("\n") !== G.doc.texto; pintarBarra(); }

function pintarCabeza() {
  const d = G.doc, c = $("g-cabeza");
  if (!d) { c.innerHTML = `<div class="vacio"><span class="grande">📖</span>Elige un documento o crea uno con ＋ Nuevo.</div>`; return; }
  const pend = pendientes(d);
  const nota = d.estado === "aprobado" ? "Aprobado. Si cambias el texto, pierde la aprobación."
    : d.estado === "descartado" ? "Este guion no se va a usar." : pend ? `Revisa ${pend === 1 ? "la nota pendiente" : `las ${pend} notas pendientes`} antes de aprobar.` : "Léelo o escúchalo y, si te gusta, apruébalo.";
  c.innerHTML = `<div class="g-titulo"><input id="g-titulo" value="${esc(d.titulo)}" maxlength="90" aria-label="Título"><span class="pastilla ${d.estado}">${ESTADOS[d.estado]}</span>
      <button class="btn chico" id="g-ver-crudo">${G.crudo ? "Solo lo que se lee" : "Ver guion completo"}</button></div>
    <div class="g-accion">
      <label class="meta">Día <input type="date" id="g-dia" value="${esc(d.dia)}"></label>
      <label class="meta">Carpeta <select id="g-tipo">${Object.entries(TIPOS).map(([t, x]) => `<option value="${t}" ${t === tipoDe(d) ? "selected" : ""}>${esc(x.nombre)}</option>`).join("")}</select></label>
      <p class="meta">${esc(nota)}</p>`
    + (d.estado === "sin_aprobar" ? `<button class="btn principal" data-a="aprobar" ${pend ? "disabled" : ""}>✓ Aprobar</button>` : "")
    + (d.estado === "aprobado" ? `<button class="btn" data-a="retirar">✕ Quitar aprobación</button>` : "")
    + (d.estado === "descartado" ? `<button class="btn principal" data-a="reusar">Volver a usarlo</button>` : `<button class="btn chico" data-a="descartar">No usar este guion</button>`)
    + `<button class="btn chico" data-a="bajar" title="Descargar como .txt">⬇ .txt</button><button class="btn chico peligro" data-a="borrar">🗑 Borrar</button></div>`;
  $("g-titulo").onchange = e => { d.titulo = e.target.value.trim() || "Sin título"; guardarDocs(); pintarLista(); };
  $("g-dia").onchange = e => { if (e.target.value) { d.dia = e.target.value; G.mes = d.dia.slice(0, 7); guardarDocs(); pintarLista(); } };
  $("g-tipo").onchange = e => { d.tipo = e.target.value; guardarDocs(); pintarLista(); };
  $("g-ver-crudo").onclick = () => { G.crudo = !G.crudo; pintarCabeza(); pintarHoja(); };
  const acciones = {
    aprobar: () => { guardar(); d.estado = "aprobado"; aviso("¡Aprobado! ✓"); },
    retirar: () => { d.estado = "sin_aprobar"; },
    descartar: () => { d.estado = "descartado"; },
    reusar: () => { d.estado = "sin_aprobar"; },
    bajar: () => { bajar(`${d.dia} ${d.titulo}.txt`.replace(/[\\/:*?"<>|]/g, ""), G.renglones.join("\r\n"), "text/plain"); return true; },
    borrar: () => {
      if (!confirm(`¿Borrar «${d.titulo}»? No se puede deshacer (salvo que tengas una copia).`)) return true;
      DOCS = DOCS.filter(x => x !== d); G.doc = null; G.sucio = false; guardarDocs(); pintarCabeza(); pintarNotas(); pintarHoja(); pintarBarra(); pintarLista(); return true;
    },
  };
  c.querySelectorAll("[data-a]").forEach(b => b.onclick = () => { if (acciones[b.dataset.a]()) return; guardarDocs(); pintarCabeza(); pintarLista(); });
}

function pintarNotas() {
  const d = G.doc, caja = $("g-notas");
  if (!d || !(d.notas || []).length) { caja.innerHTML = ""; return; }
  const pend = pendientes(d);
  caja.innerHTML = `<details class="g-notas" ${pend ? "open" : ""}><summary>💡 Notas (${pend} sin revisar)</summary><ul>` + d.notas.map((n, i) =>
    `<li class="${n.estado === "hecha" ? "hecha" : ""}"><q>${esc(n.parrafo)}</q>${esc(n.nota)}
      <span class="fila" style="margin-top:4px">${n.estado === "hecha" ? `<button class="btn chico" data-n="${i}" data-x="abrir">Volver a abrir</button>` : `<button class="btn chico" data-n="${i}" data-x="hecha">✓ Ya quedó</button>`}<button class="btn chico peligro" data-n="${i}" data-x="borrar">Borrar</button></span></li>`).join("") + `</ul></details>`;
  caja.querySelectorAll("[data-x]").forEach(b => b.onclick = () => {
    const i = +b.dataset.n;
    if (b.dataset.x === "borrar") d.notas.splice(i, 1); else d.notas[i].estado = b.dataset.x === "hecha" ? "hecha" : "pendiente";
    guardarDocs(); pintarNotas(); pintarCabeza(); pintarLista();
  });
}

// Marcas de un párrafo: los renglones de solo marcas justo arriba de él
function marcaArriba(i, que) {
  const es = new RegExp(`^\\s*\\[\\s*${que}\\s*:`, "i");
  for (let k = i - 1; k >= 0 && G.renglones[k].trim() && !esHablado(G.renglones[k]); k--) if (es.test(G.renglones[k])) return k;
  return -1;
}
const datoArriba = (i, que) => { const k = marcaArriba(i, que); return k < 0 ? "" : G.renglones[k].replace(/^[^:]*:\s*/, "").replace(/\s*\]\s*$/, ""); };
function ponerMarca(i, que, valor) {
  const k = marcaArriba(i, que);
  if (k >= 0 && valor) G.renglones[k] = `[${que}: ${valor}]`;
  else if (k >= 0) G.renglones.splice(k, 1);
  else if (valor) G.renglones.splice(i, 0, `[${que}: ${valor}]`);
  tocado(); pintarHoja();
}
const ajustarAlto = t => { t.style.height = "auto"; t.style.height = t.scrollHeight + 2 + "px"; };
function pintarHoja() {
  const hoja = $("g-hoja"), pos = document.scrollingElement.scrollTop;
  if (!G.doc) { hoja.innerHTML = ""; return; }
  hoja.style.minHeight = hoja.offsetHeight + "px";
  const A = actores();
  let h = "", n = 0, escena = principal();
  if (G.crudo) h = `<textarea id="g-crudo" spellcheck="false" aria-label="Guion completo con marcas">${esc(G.renglones.join("\n"))}</textarea>`;
  else G.renglones.forEach((r, i) => {
    const es = r.match(/^\s*\[\s*ESCENA\s*:\s*([^\]]+)\]/i), susto = r.match(/^\s*\[\s*SUSTO\s*:\s*([^|\]]+)/i);
    if (es) { escena = buscarActor(es[1]) || escena; h += `<div class="g-escena">🎭 ${esc(A[escena]?.nombre || es[1])}</div>`; }
    if (susto) h += `<div class="g-escena susto">⚡ Aquí va el susto: ${esc(susto[1])}</div>`;
    if (!esHablado(r)) return;
    const tono = norm(datoArriba(i, "TONO")), pausa = datoArriba(i, "PAUSA"), actor = buscarActor(datoArriba(i, "ACTOR"));
    h += `<div class="g-parrafo${/^#{1,6}\s/.test(r.trim()) ? " titulo" : ""}" data-i="${i}" data-n="${n++}"><textarea rows="1" aria-label="Párrafo ${n}">${esc(r)}</textarea><div class="g-herr">
      <button data-h="leer">▶ Desde aquí</button><button data-h="nota">💡 Nota</button>
      <select data-h="actor" aria-label="Quién lo lee"><option value="">🎭 ${esc(A[escena]?.nombre || "")}</option>${Object.values(A).filter(a => a.clave !== escena).map(a => `<option value="${a.clave}" ${a.clave === actor ? "selected" : ""}>Lo lee: ${esc(a.nombre)}</option>`).join("")}</select>
      <select data-h="tono" aria-label="Tono"><option value="">Tono normal</option>${Object.keys(TONOS).map(k => `<option value="${k}" ${k === tono ? "selected" : ""}>${nombreTono(k)}</option>`).join("")}</select>
      <label>Pausa antes <input type="number" data-h="pausa" min="0" max="10" step="0.5" value="${esc(pausa)}" placeholder="0"> s</label></div></div>`;
  });
  hoja.innerHTML = h;
  if (G.crudo) $("g-crudo").oninput = e => { G.renglones = e.target.value.split("\n"); tocado(); };
  hoja.querySelectorAll(".g-parrafo").forEach(c => {
    const i = +c.dataset.i, t = c.querySelector("textarea");
    t.onkeydown = e => { if (e.key === "Enter") e.preventDefault(); };  // un párrafo es un renglón
    t.oninput = () => {
      if (/[\n\r]/.test(t.value)) { const p = t.selectionStart; t.value = t.value.replace(/\s*[\n\r]+\s*/g, " "); t.selectionStart = t.selectionEnd = p; }
      G.renglones[i] = t.value; c.classList.add("tocado"); ajustarAlto(t); tocado();
    };
    c.querySelector('[data-h="leer"]').onclick = () => leerDoc(+c.dataset.n);
    c.querySelector('[data-h="nota"]').onclick = () => cajaNota(c, t);
    c.querySelector('[data-h="actor"]').onchange = e => ponerMarca(i, "ACTOR", e.target.value);
    c.querySelector('[data-h="tono"]').onchange = e => ponerMarca(i, "TONO", e.target.value);
    c.querySelector('[data-h="pausa"]').onchange = e => ponerMarca(i, "PAUSA", +e.target.value > 0 ? String(limitar(+e.target.value, 0, 10)) : "");
  });
  hoja.querySelectorAll("textarea").forEach(t => t.id !== "g-crudo" && ajustarAlto(t));
  hoja.style.minHeight = ""; G.lee = -1; pintarLector();
  document.scrollingElement.scrollTop = pos;
}
function cajaNota(c, t) {
  const ya = c.querySelector(".g-nota"); if (ya) return ya.remove();
  const caja = document.createElement("div"); caja.className = "g-nota";
  caja.innerHTML = `<textarea rows="2" placeholder="¿Qué cambiarías? Por ejemplo: suena muy formal" aria-label="Tu nota"></textarea>
    <div class="fila" style="margin-top:6px"><button class="btn chico principal">Guardar nota</button><button class="btn chico">Cancelar</button></div>`;
  c.append(caja);
  const [nota] = caja.querySelectorAll("textarea"), [si, no] = caja.querySelectorAll("button"), d = G.doc;
  nota.focus();
  no.onclick = () => caja.remove();
  si.onclick = () => {
    if (!nota.value.trim()) return nota.focus();
    (d.notas = d.notas || []).push({ parrafo: t.value, nota: nota.value.trim(), estado: "pendiente" });
    guardarDocs(); caja.remove(); pintarNotas(); pintarCabeza(); pintarLista(); aviso("Nota guardada");
  };
}
function pintarBarra() {
  const b = $("g-barra");
  b.innerHTML = G.doc && G.sucio ? `<span class="meta">Tienes cambios sin guardar.</span><button class="btn" data-b="deshacer" style="margin-left:auto">Descartar cambios</button><button class="btn principal" data-b="guardar">Guardar</button>` : "";
  const al = { guardar, deshacer: () => { G.renglones = G.doc.texto.split("\n"); G.sucio = false; pintarHoja(); pintarBarra(); } };
  b.querySelectorAll("button").forEach(x => x.onclick = al[x.dataset.b]);
}
function leerDoc(desde = 0) {
  if (!G.doc) return aviso("Elige un documento.");
  const { partes } = partir(G.renglones.join("\n"));
  leer(partes, Math.max(0, partes.findIndex(p => p.bloque >= desde)), "doc:" + G.doc.id);
}

// Nuevo documento
$("g-nuevo").onclick = () => {
  $("f-nuevo").reset(); $("n-dia").value = hoy();
  $("n-tipo").innerHTML = Object.entries(TIPOS).map(([t, x]) => `<option value="${t}">${esc(x.nombre)}</option>`).join("");
  $("d-nuevo").showModal(); $("n-titulo").focus();
};
$("n-archivo").onchange = async e => {
  const f = e.target.files[0]; if (!f) return;
  $("n-texto").value = (await f.text()).replace(/\r/g, "");
  if (!$("n-titulo").value) $("n-titulo").value = (($("n-texto").value.match(/^#\s+(.+)/m) || [])[1] || f.name.replace(/\.\w+$/, "")).slice(0, 90);
};
$("d-nuevo").onclose = () => {
  if ($("d-nuevo").returnValue !== "si") return;
  const d = { id: nuevoId(), titulo: $("n-titulo").value.trim() || "Sin título", tipo: $("n-tipo").value, dia: $("n-dia").value || hoy(),
    estado: "sin_aprobar", texto: $("n-texto").value.replace(/\r/g, "").trim() || "Escribe aquí el primer párrafo.", notas: [] };
  DOCS.push(d); guardarDocs(); abrir(d.id);
};

// ---------- Texto libre ----------
const TL = { partes: [] };
$("l-tono").innerHTML += Object.entries(GRUPOS_TONO).map(([g, l]) => `<optgroup label="${g}">${l.map(t => `<option value="${t}">${nombreTono(t)}</option>`).join("")}</optgroup>`).join("");
$("l-texto").value = leerLS("libre", "") || "";
function ponerEnTexto(antes, despues = "") {
  const t = $("l-texto"), elegido = t.value.slice(t.selectionStart, t.selectionEnd), a = t.selectionStart;
  t.focus();
  if (!document.execCommand("insertText", false, antes + elegido + (elegido || antes === "**" ? despues : " ")))  // así funciona Ctrl+Z
    t.setRangeText(antes + elegido + (elegido || antes === "**" ? despues : " "), t.selectionStart, t.selectionEnd, "end");
  if (!elegido && antes === "**") t.selectionStart = t.selectionEnd = a + 2;
  cambioLibre();
}
document.querySelectorAll("[data-lmarca]").forEach(b => b.onclick = () => { const t = $("l-texto"); t.selectionStart = t.selectionEnd; ponerEnTexto(b.dataset.lmarca); });
document.querySelectorAll("[data-lenvolver]").forEach(b => b.onclick = () => ponerEnTexto(...b.dataset.lenvolver.split("|")));
$("l-tono").onchange = e => { const t = e.target.value; e.target.value = ""; if (t) ponerEnTexto(`[${nombreTono(t)}]`, "[normal]"); };
$("l-actor").onchange = e => { const a = e.target.value; e.target.value = ""; if (a) ponerEnTexto(`\n[ESCENA: ${a}]\n`); };
$("l-limpiar").onclick = () => { const t = $("l-texto"); t.focus(); t.select(); if (!document.execCommand("delete")) t.value = ""; cambioLibre(); };
function revisarLibre() {
  const { partes, ignoradas } = partir($("l-texto").value), A = actores();
  TL.partes = partes;
  if (L.activo && L.origen === "libre") return;
  $("l-partes").innerHTML = partes.length ? partes.map((p, i) => (p.antes >= 1 ? `<div class="l-silencio">⏱ ${p.antes} s</div>` : "")
    + `<button class="l-parte${p.titulo ? " titulo" : ""}" data-i="${i}">${[p.actor !== principal() ? A[p.actor]?.nombre : "", nombreTono(p.tono), p.ritmo < 1 ? "lento" : p.ritmo > 1 ? "rápido" : ""].filter(Boolean).map(t => `<small>${esc(t)}</small>`).join("")}${esc(p.texto)}</button>`).join("")
    : `<div class="vacio"><span class="grande">📖</span>Aquí verás el texto dividido en partes.</div>`;
  $("l-partes").querySelectorAll("button").forEach(b => b.onclick = () => L.activo && L.origen === "libre" ? saltar(+b.dataset.i) : leer(TL.partes, +b.dataset.i, "libre"));
  const palabras = partes.reduce((n, p) => n + p.texto.split(/\s+/).length, 0), seg = Math.round(palabras / 2.4 / VELOCIDAD + partes.reduce((n, p) => n + p.antes, 0));
  $("l-resumen").textContent = partes.length ? `· unos ${seg >= 60 ? `${Math.floor(seg / 60)} min ${seg % 60} s` : `${seg} s`}` : "";
  $("l-ignoradas").textContent = ignoradas.length ? "No se leen: " + ignoradas.join("  ") : "";
}
function cambioLibre() { guardarLS("libre", $("l-texto").value); clearTimeout(TL.t); TL.t = setTimeout(revisarLibre, 300); }
$("l-texto").addEventListener("input", cambioLibre);
function pintarActoresLibre() {
  $("l-actor").innerHTML = `<option value="">🧑 Personaje…</option>` + Object.values(actores()).map(a => `<option value="${esc(a.clave)}">${esc(a.nombre)}</option>`).join("");
}

// ---------- Voces y avatares ----------
function achicar(archivo, lado = 400) {  // las imágenes se guardan en el navegador: se achican para que quepan
  return new Promise((ok, mal) => {
    const lector = new FileReader();
    lector.onerror = () => mal(new Error("No se pudo leer la imagen."));
    lector.onload = () => {
      if (/svg|gif/.test(archivo.type)) return archivo.size < 400000 ? ok(lector.result) : mal(new Error("Esa imagen pesa mucho (máximo 400 KB para SVG o GIF)."));
      const img = new Image();
      img.onerror = () => mal(new Error("Esa imagen no se puede abrir."));
      img.onload = () => {
        const k = Math.min(1, lado / Math.max(img.width, img.height)), c = document.createElement("canvas");
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL("image/png"));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });
}
function cambiarActor(clave, cambios) {
  AJ.actores[clave] = { ...AJ.actores[clave], ...cambios };
  Object.keys(AJ.actores[clave]).forEach(k => AJ.actores[clave][k] === undefined && delete AJ.actores[clave][k]);
  if (!Object.keys(AJ.actores[clave]).length) delete AJ.actores[clave];
  guardarAjustes(); pintarLector(); pintarActoresLibre(); revisarLibre(); if (G.doc && !G.crudo) pintarHoja();
}
function pintarAjustes() {
  const A = actores(), es = VOCES.filter(v => norm(v.lang).startsWith("es")), otras = VOCES.filter(v => !norm(v.lang).startsWith("es"));
  $("a-voces").textContent = !HAY_VOZ ? "Este navegador no tiene voces. Prueba con Chrome o Edge."
    : VOCES.length ? `Tu navegador tiene ${VOCES.length} voces (${es.length} en español).` : "Cargando las voces…";
  const opcion = v => `<option value="${esc(v.voiceURI)}">${esc(v.name)} (${esc(v.lang)})</option>`;
  $("a-actores").innerHTML = Object.values(A).map(a => {
    const auto = vozDe({ ...a, voz: "" });
    return `<div class="actor" data-k="${esc(a.clave)}">
      <div><div class="av-marco"><img src="${esc(a.avatar || AVATAR_VACIO)}" alt=""></div></div>
      <div>
        <div class="dos"><label class="campo"><span>Nombre</span><input type="text" data-c="nombre" value="${esc(a.nombre)}" maxlength="30"></label>
          <label class="campo"><span>Voz</span><select data-c="voz"><option value="">Automática${auto ? ": " + esc(auto.name) : ""}</option>
            ${es.length ? `<optgroup label="Español">${es.map(opcion).join("")}</optgroup>` : ""}${otras.length ? `<optgroup label="Otros idiomas">${otras.map(opcion).join("")}</optgroup>` : ""}</select></label>
          <label class="campo"><span>Tono: <b>${(+a.tono).toFixed(2)}</b></span><input type="range" data-c="tono" min="0.5" max="1.5" step="0.05" value="${a.tono}"></label>
          <label class="campo"><span>Velocidad: <b>${(+a.velocidad).toFixed(2)}</b></span><input type="range" data-c="velocidad" min="0.6" max="1.4" step="0.05" value="${a.velocidad}"></label></div>
        <div class="fila">
          <button class="btn chico" type="button" data-x="probar">▶ Probar</button>
          <label class="btn">🖼️ Cambiar imagen<input type="file" accept="image/*" data-x="avatar" hidden></label>
          <label class="btn">👄 Imagen hablando<input type="file" accept="image/*" data-x="avatarHablando" hidden></label>
          ${AJ.actores[a.clave] && !a.propio ? `<button class="btn chico" type="button" data-x="original">Volver a la original</button>` : ""}
          ${a.propio ? `<button class="btn chico peligro" type="button" data-x="quitar">Quitar personaje</button>` : ""}
          <code>[ESCENA: ${esc(a.clave)}]</code>
        </div>
      </div></div>`;
  }).join("");
  $("a-actores").querySelectorAll(".actor").forEach(caja => {
    const k = caja.dataset.k, a = A[k];
    caja.querySelector('[data-c="voz"]').value = a.voz;
    caja.querySelector('[data-c="nombre"]').onchange = e => { cambiarActor(k, { nombre: e.target.value.trim() || undefined }); pintarAjustes(); };
    caja.querySelector('[data-c="voz"]').onchange = e => cambiarActor(k, { voz: e.target.value || undefined });
    ["tono", "velocidad"].forEach(c => {
      const r = caja.querySelector(`[data-c="${c}"]`);
      r.oninput = () => r.previousElementSibling.querySelector("b").textContent = (+r.value).toFixed(2);
      r.onchange = () => cambiarActor(k, { [c]: +r.value });
    });
    caja.querySelector('[data-x="probar"]').onclick = () => {
      const { partes } = partir(`[ESCENA: ${k}]\nHola, soy ${actores()[k].nombre}. Así sueno cuando leo un cuento.`);
      leer(partes, 0, "prueba");
    };
    caja.querySelectorAll('input[type="file"]').forEach(f => f.onchange = async () => {
      if (!f.files[0]) return;
      try { cambiarActor(k, { [f.dataset.x]: await achicar(f.files[0]) }); pintarAjustes(); aviso("Imagen cambiada"); } catch (e) { aviso(e.message, true); }
    });
    caja.querySelector('[data-x="original"]')?.addEventListener("click", () => { delete AJ.actores[k]; cambiarActor(k, {}); pintarAjustes(); });
    caja.querySelector('[data-x="quitar"]')?.addEventListener("click", () => {
      if (!confirm(`¿Quitar a ${a.nombre}?`)) return;
      delete AJ.actores[k]; cambiarActor(k, {}); pintarAjustes();
    });
  });
}
$("a-agregar").onclick = () => {
  const nombre = $("a-nuevo").value.trim(), clave = norm(nombre).replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
  if (!clave) return $("a-nuevo").focus();
  if (actores()[clave]) return aviso("Ya hay un personaje con ese nombre.", true);
  AJ.actores[clave] = { nombre, tono: 1, velocidad: 1 }; $("a-nuevo").value = "";
  cambiarActor(clave, {}); pintarAjustes();
};
$("abrir-ajustes").onclick = () => { cargarVoces(); pintarAjustes(); $("d-ajustes").showModal(); };

// ---------- Copia de seguridad ----------
$("abrir-copia").onclick = () => $("d-copia").showModal();
$("k-exportar").onclick = () => { guardar(); bajar(`sala-de-lectura-copia-${hoy()}.json`, JSON.stringify({ sala: 1, docs: DOCS, ajustes: AJ, libre: $("l-texto").value }, null, 1)); };
$("k-importar").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  try {
    const c = JSON.parse(await f.text());
    if (!c || !Array.isArray(c.docs)) throw new Error();
    const buenos = c.docs.filter(d => d && d.id && typeof d.texto === "string" && /^\d{4}-\d{2}-\d{2}$/.test(d.dia))
      .map(d => ({ id: String(d.id), titulo: String(d.titulo || "Sin título").slice(0, 90), tipo: String(d.tipo || "otro"), dia: d.dia,
        estado: ESTADOS[d.estado] ? d.estado : "sin_aprobar", texto: d.texto, notas: Array.isArray(d.notas) ? d.notas : [] }));
    if (!confirm(`La copia trae ${buenos.length} documentos. Los que ya tienes se quedan; los que tengan el mismo documento se reemplazan. ¿Seguir?`)) return;
    const ids = new Set(buenos.map(d => d.id));
    DOCS = DOCS.filter(d => !ids.has(d.id)).concat(buenos);
    if (c.ajustes && typeof c.ajustes === "object") { AJ = { ...c.ajustes, actores: c.ajustes.actores || {} }; guardarAjustes(); }
    guardarDocs(); G.doc = null; abrir((DOCS[0] || {}).id); pintarLista(); pintarActoresLibre(); pintarLector();
    aviso("Copia cargada ✓"); $("d-copia").close();
  } catch { aviso("Ese archivo no es una copia de la Sala de lectura.", true); }
};
$("k-ejemplos").onclick = () => {
  const nuevos = ejemplos(); DOCS.push(...nuevos); guardarDocs(); G.doc = null; abrir(nuevos[0]?.id); pintarLista(); aviso("Ejemplos agregados"); $("d-copia").close();
};

// ---------- Controles y arranque ----------
let VISTA = "guiones";
document.querySelectorAll("[data-vista]").forEach(b => b.onclick = () => {
  VISTA = b.dataset.vista;
  document.querySelectorAll("[data-vista]").forEach(x => x.classList.toggle("activa", x === b));
  $("vista-guiones").hidden = VISTA !== "guiones"; $("vista-libre").hidden = VISTA !== "libre";
  $("app").classList.toggle("libre", VISTA === "libre");
  if (VISTA === "libre") revisarLibre(); else { guardar(); $("g-hoja").querySelectorAll(".g-parrafo textarea").forEach(ajustarAlto); }
});
$("c-leer").onclick = () => VISTA === "libre" ? leer(TL.partes, 0, "libre") : leerDoc(0);
$("c-pausar").onclick = pausar;
$("c-detener").onclick = detener;
$("c-atras").onclick = () => saltar(L.i - 1);
$("c-adelante").onclick = () => saltar(L.i + 1);
$("c-velocidad").value = VELOCIDAD;
const pintarVel = () => $("c-vel-n").textContent = VELOCIDAD === 1 ? "normal" : Math.round(VELOCIDAD * 100) + " %";
$("c-velocidad").oninput = () => { VELOCIDAD = +$("c-velocidad").value; guardarLS("velocidad", VELOCIDAD); pintarVel(); };
$("cal-antes").onclick = () => mover(-1); $("cal-sigue").onclick = () => mover(1);
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.ctrlKey) { e.preventDefault(); $("c-leer").click(); }
  if (e.key === "s" && e.ctrlKey && VISTA === "guiones") { e.preventDefault(); guardar(); }
});
window.addEventListener("beforeunload", e => { if (G.sucio) { e.preventDefault(); e.returnValue = ""; } });

if (HAY_VOZ) { cargarVoces(); speechSynthesis.onvoiceschanged = cargarVoces; }
pintarVel(); pintarActoresLibre(); pintarCabeza(); pintarLista();
const ultimo = docPorId(leerLS("abierto", "")) || DOCS.find(d => d.dia >= hoy() && d.estado === "sin_aprobar") || DOCS[0];
if (ultimo) abrir(ultimo.id);
revisarLibre(); pintarLector();
if (!HAY_VOZ) L.mensaje = "Este navegador no tiene voces: puedes revisar y aprobar, pero no escuchar.", pintarLector();
