// Prueba de humo: abre la app en un navegador simulado y recorre las funciones principales.
// Uso: npm i --no-save jsdom@24.1.3 && node tests/smoke.cjs
const { JSDOM } = require("jsdom");
const fs = require("fs");
const path = require("path");

const html = fs.readFileSync(path.join(__dirname, "..", "index.html"), "utf8").replace(/<link[^>]*fonts[^>]*>/g, "");
const errors = [];
const results = [];
const dom = new JSDOM(html, {
  runScripts: "dangerously", pretendToBeVisual: true, url: "https://vidcreator.vercel.app/",
  beforeParse(w) {
    w.HTMLCanvasElement.prototype.getContext = () => new Proxy({}, {
      get: (t, k) => k === "measureText" ? (s => ({ width: String(s).length * 40 }))
        : k === "createLinearGradient" || k === "createRadialGradient" ? () => ({ addColorStop() {} })
        : k === "getImageData" ? () => ({ data: new Uint8ClampedArray(4) }) : () => {},
      set: () => true
    });
    // Respuestas simuladas de Google/YouTube para probar la conexión sin cuenta real.
    const yt = {
      "youtube/v3/channels": { items: [{ id: "UC1", snippet: { title: "Canal de Prueba", thumbnails: {} }, statistics: { subscriberCount: "1520", viewCount: "48000", videoCount: "2" }, contentDetails: { relatedPlaylists: { uploads: "UU1" } } }] },
      "youtube/v3/playlistItems": { items: [{ contentDetails: { videoId: "v1" } }, { contentDetails: { videoId: "v2" } }] },
      "youtube/v3/videos": { items: [
        { id: "v1", snippet: { title: "Cómo ordenar tus gastos en 20 minutos", publishedAt: "2026-09-01T12:00:00Z", channelId: "UC9", channelTitle: "Plata Simple", thumbnails: {} }, statistics: { viewCount: "3200", likeCount: "210", commentCount: "31" }, contentDetails: { duration: "PT10M" } },
        { id: "v2", snippet: { title: "Mi primer error con la tarjeta", publishedAt: "2026-09-15T12:00:00Z", thumbnails: {} }, statistics: { viewCount: "900", likeCount: "40", commentCount: "5" }, contentDetails: { duration: "PT8M30S" } }] },
      "filters=video": { columnHeaders: [{ name: "views" }, { name: "averageViewPercentage" }, { name: "averageViewDuration" }], rows: [[1250, 47.36, 96]] },
      "dimensions=video": { columnHeaders: [{ name: "video" }, { name: "views" }, { name: "estimatedMinutesWatched" }, { name: "averageViewDuration" }, { name: "averageViewPercentage" }, { name: "subscribersGained" }], rows: [["v1", 800, 900, 95, 52.1, 12], ["v2", 300, 200, 60, 38.4, 2]] }
    };
    // Drive simulado: guarda el último respaldo en memoria.
    let driveData = null; const driveBlobs = {};
    const readBlob = b => new Promise(res => { const fr = new w.FileReader(); fr.onload = () => res(String(fr.result)); fr.readAsText(b); });
    w.__driveBlobs = driveBlobs; w.__setDrive = d => { driveData = d; };
    const retRows = Array.from({ length: 100 }, (_, i) => [(i + 1) / 100, i < 20 ? 1 - i * 0.01 : i < 28 ? 0.8 - (i - 20) * 0.06 : 0.32 - (i - 28) * 0.002]);
    w.fetch = async (url, opts) => {
      url = String(url); opts = opts || {};
      const ok = j => ({ ok: true, status: 200, json: async () => j });
      if (url.includes("googleapis.com/upload/drive")) {
        const text = typeof opts.body === "string" ? opts.body : await readBlob(opts.body);
        const m = /\r\n\r\n(\{"app"[\s\S]*?\})\r\n--vcb/.exec(text);
        if (m) { driveData = JSON.parse(m[1]); return ok({ id: "f1" }); }
        const nm = /"name":"(blob-[^"]+)"/.exec(text); if (nm) { driveBlobs[nm[1]] = text.length; return ok({ id: "bl-" + nm[1] }); }
        driveData = { bad: true }; return ok({ id: "f1" });
      }
      if (url.includes("pageSize=1000")) return ok({ files: (driveData ? [{ id: "f1", name: "vidcreator-respaldo.json" }] : []).concat(Object.keys(driveBlobs).map(n => ({ id: "bl-" + n, name: n, size: String(driveBlobs[n]) }))) });
      if (url.includes("drive/v3/files?spaces")) return ok({ files: driveData ? [{ id: "f1", modifiedTime: "2026-10-29T00:00:00Z" }] : [] });
      if (url.includes("drive/v3/files/f1?alt=media")) return ok(driveData);
      if (url.includes("drive/v3/files/bl-")) return { ok: true, status: 200, blob: async () => new w.Blob(["abc"], { type: "audio/webm" }) };
      if (url.includes("v3/search")) return ok({ items: [{ id: { videoId: "v1" } }, { id: { videoId: "v2" } }] });
      if (url.includes("channels?part=statistics&id=")) return ok({ items: [{ id: "UC9", statistics: { subscriberCount: "800" } }] });
      if (url.includes("commentThreads")) return ok({ items: [{ snippet: { topLevelComment: { snippet: { textDisplay: "¿Cómo hiciste para ahorrar el primer mes?", likeCount: 7 } } } }, { snippet: { topLevelComment: { snippet: { textDisplay: "Muy buen video", likeCount: 2 } } } }] });
      if (url.includes("creatorContentType")) {
        const q = new URL(url).searchParams, days = (new Date(q.get("endDate")) - new Date(q.get("startDate"))) / 86400000, metric = q.get("metrics");
        const rows = metric === "views" ? [["SHORTS", 40000], ["VIDEO_ON_DEMAND", 5000]] : days > 300 ? [["SHORTS", 9000], ["VIDEO_ON_DEMAND", 120000]] : [["SHORTS", 1000], ["VIDEO_ON_DEMAND", 12000]];
        return ok({ columnHeaders: [{ name: "creatorContentType" }, { name: metric }], rows });
      }
      if (url.includes("subscribersGained,subscribersLost")) return ok({ columnHeaders: [{ name: "subscribersGained" }, { name: "subscribersLost" }], rows: [[90, 10]] });
      if (url.includes("elapsedVideoTimeRatio")) return ok({ columnHeaders: [{ name: "elapsedVideoTimeRatio" }, { name: "audienceWatchRatio" }], rows: retRows });
      if (url.includes("/api/image")) {
        w.__imgCalls = (w.__imgCalls || 0) + 1; w.__imgLast = JSON.parse(opts.body || "{}");
        if (w.__img429) return { ok: false, status: 429, json: async () => ({ error: "El servicio gratis pide esperar 45 segundos entre imágenes." }) };
        return { ok: true, status: 200, blob: async () => new w.Blob([new Uint8Array([137, 80, 78, 71])], { type: "image/png" }), json: async () => ({}) };
      }
      const key = Object.keys(yt).find(k => url.includes(k));
      if (url.includes("googleapis.com") && key) return ok(yt[key]);
      return { ok: false, status: 404, json: async () => ({}) };
    };
    w.__drive = () => driveData;
    w.google = { accounts: { oauth2: { initTokenClient: o => ({ requestAccessToken: () => setTimeout(() => o.callback({ access_token: "tok", expires_in: 3600 }), 5) }), revoke: () => {} } } };
    w.URL.createObjectURL = () => "blob:x";
    w.scrollTo = () => {};
    w.HTMLMediaElement.prototype.pause = function () {};
    w.HTMLMediaElement.prototype.play = async function () {};
    w.addEventListener("error", e => errors.push("window error: " + e.message));
    w.console.error = (...a) => errors.push("console: " + a.join(" "));
  }
});
const w = dom.window, doc = w.document;
const wait = ms => new Promise(r => setTimeout(r, ms));
const click = sel => { const el = doc.querySelector(sel); if (!el) { errors.push("falta " + sel); return; } el.dispatchEvent(new w.MouseEvent("click", { bubbles: true })); };
const type = (sel, v) => { const el = doc.querySelector(sel); if (!el) { errors.push("falta " + sel); return; } el.value = v; el.dispatchEvent(new w.Event("input", { bubbles: true })); };
const tab = n => w.eval('act("tab",{dataset:{t:"' + n + '"}})');
const shown = s => (doc.querySelector("#app").textContent + doc.querySelector("#sheet").textContent).includes(s);
const check = (label, cond) => results.push([label, !!cond]);

(async () => {
  await wait(300);
  check("bienvenida en el primer uso", shown("Bienvenido a VidCreator"));
  click('[data-act="obNext"]'); await wait(20); click('[data-act="obNext"]'); await wait(20);
  type("#f-obniche", "finanzas personales y ahorro"); click('[data-act="obDone"]'); await wait(30);
  check("bienvenida se cierra", !shown("Bienvenido a VidCreator"));
  check("inicio: meta semanal", shown("Meta de la semana"));
  type("#f-idea", "Cómo pagué mi deuda en 8 meses"); click('[data-act="addIdea"]'); await wait(40);
  check("banco de ideas", shown("Cómo pagué mi deuda"));
  click('[data-act="homeView"][data-v="calendario"]'); await wait(30); check("calendario", shown("Sin fecha"));
  click('[data-act="homeView"][data-v="canal"]'); await wait(30); check("mi canal", shown("Salud del canal"));
  // plan de 30 días en modo gratis
  click('[data-act="homeView"][data-v="calendario"]'); await wait(30);
  click('[data-act="planOpen"]'); await wait(20);
  type("#f-pillars", "Ahorro diario\nErrores con plata\nInvertir desde cero");
  click('[data-act="planGen"]'); await wait(40);
  const planJson = JSON.stringify(Array.from({ length: 9 }, (_, i) => ({ titulo: "Video plan " + (i + 1), pilar: ["Ahorro diario", "Errores con plata", "Invertir desde cero"][i % 3], formato: "historia", angulo: "ángulo " + i })));
  type("#aiPaste", planJson); click('[data-act="aiApply"]'); await wait(40);
  check("plan: propuesta con fechas", shown("Agregar los 9 al calendario"));
  click('[data-act="planAdd"]'); await wait(40);
  check("plan: agendado en el calendario", shown("Video plan 1"));
  // varios canales
  click('[data-act="chanOpen"]'); await wait(20);
  type("#f-newchan", "Canal de prueba"); click('[data-act="chanAdd"]'); await wait(30);
  check("canal nuevo activo y vacío", shown("Canal de prueba") && !shown("Video plan 1"));
  click('[data-act="chanOpen"]'); await wait(20); click('[data-act="chanPick"][data-id="main"]'); await wait(30);
  click('[data-act="homeView"][data-v="tablero"]'); await wait(30);
  check("volver al canal principal", shown("Video plan 1"));

  // modo simple: un solo camino Guion → Escenas → Voz y video
  check("simple: el inicio tiene un solo botón para crear", shown("Nuevo video") && !shown("Video por escenas (pegar guion)"));
  click('[data-act="newChoose"]'); await wait(30);
  check("nuevo video: pregunta cómo lo vas a hacer", shown("¿Qué video vas a hacer?") && shown("Con mi voz y mis grabaciones") && shown("Por escenas con imágenes"));
  click('[data-act="new"][data-mode="simple"]'); await wait(40);
  check("nuevo video: elegir por escenas guarda el modo y cierra la pregunta", w.eval("cur().mode") === "simple" && !shown("¿Qué video vas a hacer?"));
  check("simple: 4 pasos (Guion, Escenas, Voz y video, Publicar)", shown("Guion") && shown("Escenas") && shown("Voz y video") && shown("Publicar") && !shown("Material") && !shown("Empaque"));
  check("simple: empieza en el guion", shown("1. Tu guion") && shown("Pegar guion JSON") && shown("Usar un guion que ya escribí"));
  click('[data-act="scPaste"]'); await wait(20);
  type("#scJson", JSON.stringify({ titulo: "300 contra un imperio", titulo_miniatura: "300 CONTRA UN IMPERIO", formato: "largo", estilo_visual: "cinematográfico", escenas: [
    { texto: "Año 480 antes de Cristo. Jerjes avanza hacia Grecia.", prompt: "Jerjes en su trono dorado mirando un ejército", pausa: 0.5 },
    { texto: "Leónidas espera en las Termópilas.", prompt: "Leónidas frente a sus guerreros", pausa: 0.4 },
    { texto: "¿Tú te habrías quedado?", prompt: "Silueta de un guerrero al atardecer", pausa: 0.3 }] }));
  click('[data-act="scApply"]'); await wait(40);
  check("simple: al pegar pasa a Escenas", w.eval("S.tab") === "sesc" && doc.querySelectorAll(".card.sc").length === 3);
  check("simple: cada escena con Crear con IA, Instrucción y Subir mía", doc.querySelectorAll('.sc-acts [data-act="scImg"]').length === 3 && doc.querySelectorAll('.sc-acts [data-act="scCopy"]').length === 3 && doc.querySelectorAll('.sc-acts [data-act="scUpload"]').length === 3);
  w.eval(`chan().chars = [{ id: "c2", name: "Leónidas", desc: "barba canosa, casco con cresta roja" }]`);
  const sid0 = w.eval("cur().scenes[1].id");
  click('[data-act="scImg"][data-id="' + sid0 + '"]'); await wait(120);
  check("simple: Crear con IA pone la imagen en la escena", !!w.eval("cur().scenes[1].mediaId") && w.__imgLast.width === 16 && w.__imgLast.prompt.includes("cresta roja") && w.__imgLast.prompt.includes("no text"));
  w.__img429 = true; const imgBefore = w.__imgCalls;
  click('[data-act="scImg"][data-id="' + w.eval("cur().scenes[0].id") + '"]'); await wait(80);
  check("simple: si el servicio pide pausa, avisa sin romperse", w.__imgCalls === imgBefore + 1 && !w.eval("cur().scenes[0].mediaId") && doc.querySelector("#toast").textContent.includes("pide esperar"));
  w.__img429 = false; w.eval("S.status = Object.assign({}, S.status || {}, { img: true }); render()"); await wait(20);
  check("simple: botón para crear las que faltan", shown("Crear con IA las 2 imágenes que faltan"));
  click('[data-act="scImgAll"]'); await wait(250);
  check("simple: crear todas con IA", w.eval("cur().scenes.every(s => s.mediaId)") && !shown("imágenes que faltan"));
  check("simple: la imagen se envía con el título del video", w.__imgLast.story === "300 contra un imperio");
  check("simple: estilo de la imagen en inglés", w.__imgLast.prompt.includes("cinematic"));
  check("simple: el guion por IA pide la imagen en inglés y sin nombres", w.eval("promptEscenas(cur())").includes("EN INGLÉS") && w.eval("promptEscenas(cur())").includes("no uses nombres propios"));
  click('.sc-th[data-act="scView"]'); await wait(30);
  check("simple: tocar la miniatura muestra la imagen en grande", shown("Escena 1 de 3") && !!doc.querySelector("#sheet img") && shown("Otra con IA"));
  click('[data-act="scViewGo"][data-dir="1"]'); await wait(20);
  check("simple: pasar a la siguiente escena en el visor", shown("Escena 2 de 3"));
  click('[data-act="closeSheet"]'); await wait(20);
  tab("svideo"); await wait(30);
  check("simple: Voz y video tiene voz, música y crear", shown("Mi voz") && shown("Voz IA") && shown("Narración y música del video") && shown("Crear video"));
  click('[data-act="menu"]'); await wait(20);
  check("simple: opción para ver todas las herramientas", shown("Ver todas las herramientas"));
  click('[data-act="fullMode"]'); await wait(30);
  check("modo completo: vuelven los 5 pasos", shown("Material") && shown("Empaque") && shown("Por escenas"));
  check("modo por video: cambiar el modo solo afecta a ese video", w.eval("cur().mode") === "full" && w.eval("settings().fullMode") !== true);
  w.eval('act("home",{dataset:{}})'); await wait(30);
  check("modo por video: videos viejos sin modo se deducen", w.eval('projMode({ script: "hola" })') === "full" && w.eval('projMode({ scenes: [{ id: "a" }], script: "x" })') === "simple" && w.eval("projMode({})") === null && w.eval('projMode({ mode: "simple", script: "x" })') === "simple");
  click('[data-act="newChoose"]'); await wait(20); click('[data-act="new"][data-mode="full"]'); await wait(40);
  const fid = w.eval("S.pid");
  check("nuevo video con mi voz: 5 pasos y plantilla del primer video", w.eval("cur().mode") === "full" && shown("Material") && shown("Empaque") && shown("Taller") && shown("Cargar guión mejorado: primer video") && !shown("¿Qué video vas a hacer?"));
  click('[data-act="menu"]'); await wait(20); click('[data-act="fullMode"]'); await wait(30);
  check("menú: volver al modo simple en ese video", w.eval("cur().mode") === "simple" && shown("Publicar") && !shown("Material"));
  tab("empaque"); await wait(30);
  check("simple: Publicar trae miniatura, título y descripción", shown("Miniatura") && shown("Título") && shown("Descripción"));
  w.eval('act("home",{dataset:{}})'); await wait(20); w.eval(`delete S.docs["${fid}"]; S.pid = null; render()`); await wait(20);
  // ---- recortes de partido ----
  {
    const found = w.eval(`(() => { const env = new Float32Array(1500).fill(0.02); const burst = (t, d, a) => { for (let i = Math.round(t * 10); i < Math.round((t + d) * 10); i++) env[i] = a; };
      burst(30, 5, 0.2); burst(50, 3, 0.07); burst(80, 5, 0.2);
      return CLM.find(env, 0.1, { th: 6, max: 12, pre: 10, post: 5 }).map(m => ({ a: Math.round(m.a), score: m.score, t0: Math.round(m.t0), t1: Math.round(m.t1), long: m.long })); })()`);
    check("recortes: encuentra los dos goles y no cuenta la repetición suave aparte", found.length === 2 && Math.abs(found[0].a - 30) <= 1 && Math.abs(found[1].a - 80) <= 1 && found[0].score >= 80);
    check("recortes: el recorte incluye la jugada previa y la celebración", found[0].t0 === 20 && found[0].t1 >= 40);
    check("recortes: ruido parejo no genera momentos", w.eval(`CLM.find(new Float32Array(1500).fill(0.03), 0.1, {}).length`) === 0);
    check("recortes: un tramo largo y estable (música) se marca como largo y baja de puntaje", w.eval(`(() => { const env = new Float32Array(1500).fill(0.02); for (let i = 600; i < 780; i++) env[i] = 0.12; const r = CLM.find(env, 0.1, {}); return r.length === 1 && r[0].long && r[0].score < 70; })()`));
    check("recortes: más sensibilidad encuentra más candidatos", w.eval(`(() => { const env = new Float32Array(1500).fill(0.02); for (const t of [20, 60, 100]) for (let i = t * 10; i < t * 10 + 30; i++) env[i] = 0.04; const a = CLM.find(env, 0.1, { th: 9 }).length, b = CLM.find(env, 0.1, { th: 4 }).length; return b > a; })()`));
    w.eval('act("home",{dataset:{}})'); await wait(20);
    click('[data-act="newChoose"]'); await wait(20);
    check("nuevo video: tercera opción para recortar un partido", shown("Recortar un partido (gameplay)"));
    click('[data-act="new"][data-mode="clips"]'); await wait(40);
    const cid = w.eval("S.pid");
    check("recortes: proyecto con 3 pasos propios", w.eval("cur().mode") === "clips" && shown("Partido") && shown("Recortes") && shown("Exportar") && !shown("Material") && !shown("Taller"));
    check("recortes: pantalla Partido pide subir la grabación", shown("Subir grabación del partido") && w.eval("isSimple(cur())") === false);
    check("recortes: sin aviso de originalidad ni guion", !shown("Originalidad"));
    click('[data-act="menu"]'); await wait(20);
    check("recortes: el menú no ofrece cambiar de modo", !shown("Ver todas las herramientas") && !shown("Volver al modo simple") && shown("Duplicar video"));
    w.eval('act("closeSheet",{dataset:{}})'); await wait(10);
    // un partido analizado (sin archivo real) para probar las pantallas
    w.eval(`(() => { const p = cur(), env = new Array(1500).fill(1300); for (let i = 300; i < 350; i++) env[i] = 13000; for (let i = 800; i < 850; i++) env[i] = 13000;
      p.cl = { srcs: [{ id: "s1", name: "partido-1", dur: 150, env }], clips: [] }; S.cl.src = "s1"; clRefind(p); S.tab = "crecortes"; render(); })()`); await wait(40);
    check("recortes: encuentra 2 momentos con la sensibilidad normal", w.eval("cur().cl.clips.length") === 2 && w.eval("cur().cl.clips.every(k => k.keep)"));
    check("recortes: lista de recortes y editor de tiempos", shown("Todos los recortes") && shown("Recorte 1") && shown("Empieza") && shown("Gol (empieza el grito)") && shown("Termina") && shown("Mi gol"));
    const t0a = w.eval("cur().cl.clips[0].t0");
    click('[data-act="clNudge"][data-k="t0"][data-d="-1"]'); await wait(20);
    check("recortes: ajustar el inicio con −1 s y queda marcado como editado", Math.abs(w.eval("cur().cl.clips[0].t0") - (t0a - 1)) < 0.05 && w.eval("cur().cl.clips[0].edited") === true);
    click('[data-act="clTag"][data-v="rival"]'); await wait(20);
    check("recortes: etiquetar como gol rival", w.eval("cur().cl.clips[0].tag") === "rival" && shown("Gol rival"));
    click('[data-act="clKeep"][data-id="' + w.eval("cur().cl.clips[1].id") + '"]'); await wait(20);
    check("recortes: quitar un recorte de la lista de usados", w.eval("cur().cl.clips[1].keep") === false && shown("1 de 2 para usar"));
    w.eval('clRefind(cur(), "s1"); render()'); await wait(20);
    check("recortes: volver a buscar conserva lo que editaste", w.eval("cur().cl.clips[0].edited") === true && w.eval("cur().cl.clips[0].tag") === "rival" && w.eval("cur().cl.clips.length") === 2);
    tab("cmini"); await wait(40);
    check("miniatura: cuadros sugeridos del gol que vas a usar (disparo, grito, celebración)", shown("1. Elige el cuadro") && shown("Disparo") && shown("Celebración") && w.document.querySelectorAll('[data-act="clThPick"]').length === 3);
    check("miniatura: con dos goles marcados sugiere 6 cuadros", w.eval(`(() => { const c = cur().cl, k = c.clips[1], was = k.keep; k.keep = true; const r = clThCands(cur()); k.keep = was; return r.length === 6 && r[3].label === "Gol 2 · Disparo"; })()`));
    check("miniatura: sin cuadro elegido no deja descargar", w.document.querySelector('[data-act="clThDl"][data-k="h"]').disabled === true);
    click('[data-act="clThPick"][data-t="' + w.eval("clThCands(cur())[2].t") + '"]'); await wait(20);
    check("miniatura: elegir la celebración", w.eval("clTh(cur()).src") === "s1" && Math.abs(w.eval("clTh(cur()).t") - w.eval("clThCands(cur())[2].t")) < 0.01 && w.document.querySelector('[data-act="clThDl"][data-k="h"]').disabled === false);
    const t1 = w.eval("clTh(cur()).t");
    click('[data-act="clThNudge"][data-d="0.5"]'); await wait(20);
    check("miniatura: mover el cuadro medio segundo", Math.abs(w.eval("clTh(cur()).t") - (t1 + 0.5)) < 0.01);
    click('[data-act="clThIdea"][data-v="¡QUÉ GOLAZO!"]'); await wait(20);
    check("miniatura: usar una idea de texto", w.eval("clTh(cur()).l1") === "¡QUÉ GOLAZO!" && w.document.querySelector('[data-clth="l1"]').value === "¡QUÉ GOLAZO!");
    w.eval(`(() => { const i = document.querySelector('[data-clth="l2"]'); i.value = "MINUTO 93"; i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    check("miniatura: texto de color se guarda", w.eval("clTh(cur()).l2") === "MINUTO 93");
    click('[data-act="clThOpt"][data-k="pos"][data-v="arriba"]'); await wait(20);
    click('[data-act="clThOpt"][data-k="zoom"][data-v="1.25"]'); await wait(20);
    click('[data-act="clThOpt"][data-k="vlay"][data-v="partido"]'); await wait(20);
    check("miniatura: posición, acercar y diseño vertical", w.eval("clTh(cur()).pos") === "arriba" && w.eval("clTh(cur()).zoom") === 1.25 && w.eval("clTh(cur()).vlay") === "partido");
    check("miniatura: muestra los dos formatos (16:9 y portada 9:16)", shown("Miniatura del video (16:9)") && shown("Portada del Short (9:16)") && shown("3 versiones para probar"));
    check("miniatura: dibujar los dos formatos con un cuadro no falla", w.eval(`(() => { try { const fr = document.createElement("canvas"); fr.width = 1280; fr.height = 586; const a = document.createElement("canvas"), b = document.createElement("canvas"); const th = clTh(cur()); clThDraw(a.getContext("2d"), 1280, 720, fr, th, Object.assign({}, clCfg(cur()), { franja: "EP. 2" }), null, false, true); clThDraw(b.getContext("2d"), 1080, 1920, fr, Object.assign({}, th, { vlay: "recorte" }), clCfg(cur()), null, true, false); clThDraw(b.getContext("2d"), 1080, 1920, null, th, clCfg(cur()), null, true, true); return true; } catch (e) { return String(e); } })()`) === true);
    check("miniatura: opción de barra de ascenso", shown("Barra de ascenso"));
    check("miniatura: la pestaña Miniatura aparece entre Recortes y Exportar", JSON.stringify(w.eval("CLIP_TABS.map(t => t[1])")) === JSON.stringify(["Partido", "Recortes", "Miniatura", "Exportar"]));
    tab("cexport"); await wait(30);
    check("exportar: avisa que usa la portada hecha en Miniatura", shown("Se usa la portada que hiciste en “Miniatura”."));
    check("exportar: formato, plantilla, ritmo y botón", shown("Short vertical 9:16") && shown("Cada recorte aparte") && shown("Plantilla") && shown("Jugada previa al gol a velocidad") && shown("Crear el video"));
    click('[data-act="clJoin"][data-v="1"]'); await wait(20);
    check("exportar: modo episodio pide intro, música y cierre", shown("Intro (5 s)") && shown("Música (suena solo en la intro y el cierre)") && shown("Texto de cierre") && shown("Crear el episodio"));
    check("episodio: intro automática y música original por defecto", w.eval("clIntroMode(clCfg(cur()))") === "auto" && w.eval("clMusMode(clCfg(cur()))") === "original" && shown("Nombre del canal") && shown("Ver la intro") && shown("Original de la app") && shown("Energía") && shown("Épica") && shown("Chill"));
    click('[data-act="clOpt"][data-k="introMode"][data-v="mia"]'); await wait(20);
    check("episodio: elegir mi archivo de intro muestra para subirlo", shown("Intro del episodio (≈5 s)") && !shown("Nombre del canal"));
    click('[data-act="clOpt"][data-k="introMode"][data-v="auto"]'); await wait(20);
    click('[data-act="clOpt"][data-k="mstyle"][data-v="epica"]'); await wait(20);
    click('[data-act="clMusNew"]'); await wait(20);
    check("episodio: estilo de música y otra versión quedan guardados", w.eval("clCfg(cur()).mstyle") === "epica" && w.eval("clCfg(cur()).mseed") === 2 && w.eval("settings().clTpl.mstyle") === "epica");
    w.eval(`(() => { const i = document.querySelector('[data-clf="canal"]'); i.value = "FKG Gameplay"; i.dispatchEvent(new Event("input", { bubbles: true })); })()`);
    check("episodio: nombre del canal se guarda en la plantilla", w.eval("settings().clTpl.canal") === "FKG Gameplay");
    check("episodio: dibujar la intro automática en varios momentos no falla", w.eval(`(() => { try { const cv = document.createElement("canvas"), c = cv.getContext("2d"); for (const t of [0, 0.5, 1.5, 3.2, 3.5, 4.8]) { clDrawAutoIntro(c, 1920, 1080, t, Object.assign({}, clCfg(cur()), { asc: true, div: "3", lema: "De 4.ª a 1.ª" }), null); clDrawAutoIntro(c, 1080, 1920, t, clCfg(cur()), null); } clDrawRewind(c, 1080, 1920, 0.5); return true; } catch (e) { return String(e); } })()`) === true);
    check("modo ascenso: tarjeta con división y episodio", shown("Modo Ascenso") && shown("División actual") && shown("Pasar al siguiente episodio") && shown("Mostrar la barra de ascenso en el video"));
    click('[data-act="clOpt"][data-k="div"][data-v="3"]'); await wait(20);
    click('[data-act="clTog"][data-k="asc"]'); await wait(20);
    check("modo ascenso: elegir 3.ª y activar la barra", w.eval("clCfg(cur()).div") === "3" && w.eval("clCfg(cur()).asc") === true && w.eval("settings().clTpl.div") === "3");
    w.eval(`clSetCfg(cur(), "franja", "DE 4.ª A 1.ª · EP. 2"); clSetCfg(cur(), "ep", 2); render()`); await wait(20);
    click('[data-act="clEpNext"]'); await wait(20);
    check("modo ascenso: siguiente episodio suma 1 y cambia la franja", w.eval("clCfg(cur()).ep") === 3 && w.eval("clCfg(cur()).franja") === "DE 4.ª A 1.ª · EP. 3");
    check("modo ascenso: franja sin EP lo agrega", w.eval(`clEpFranja("DE 4.ª A 1.ª", 5)`) === "DE 4.ª A 1.ª · EP. 5" && w.eval(`clEpFranja("", 4)`) === "EP. 4" && w.eval(`clEpFranja("ep 9 final", 10)`) === "EP. 10 final");
    check("modo ascenso: dibujar la barra en cada división no falla", w.eval(`(() => { try { const c = document.createElement("canvas").getContext("2d"); for (const d of ["4", "3", "2", "1"]) clDrawAsc(c, 540, 1500, 800, 1.5, d, "#B35CFF"); return true; } catch (e) { return String(e); } })()`) === true);
    check("gancho: opción de empezar con el gol", shown("Empezar con el gol (gancho de 2 s)"));
    click('[data-act="clTog"][data-k="gancho"]'); await wait(20);
    check("gancho: queda activado", w.eval("clCfg(cur()).gancho") === true);
    click('[data-act="clTog"][data-k="gancho"]'); await wait(20);
    // cabina de voz
    w.eval(`S.clOut = { pid: cur().id, items: [{ name: "partido-1-short.mp4", blob: new Blob(["x"], { type: "video/mp4" }), dur: 12, q: "1080×1920 · 30 cps" }] }; render()`); await wait(20);
    check("voz: cada video listo tiene botón Voz", w.document.querySelectorAll('[data-act="clVoz"]').length === 1);
    click('[data-act="clVoz"][data-i="0"]'); await wait(30);
    check("voz: abre la cabina con grabar, bajar el juego y Mis voces", shown("Cabina de voz · partido-1-short.mp4") && shown("Grabar mi voz") && shown("Bajar el juego cuando hablas") && shown("Mis voces") && shown("Aún no guardas ninguna."));
    check("voz: sin grabación no deja mezclar", w.document.querySelector('[data-act="clVozMix"]').disabled === true);
    click('[data-act="clVozDuck"][data-v="16"]'); await wait(20);
    check("voz: elegir cuánto baja el juego", w.eval("S.cl.voz.duck") === "16");
    check("voz: la mezcla baja el juego solo mientras hablas y lo sube después", w.eval(`(() => { const sr = 8000, L = sr * 3, g = [new Float32Array(L).fill(0.5), new Float32Array(L).fill(0.5)];
      const n = sr / 2, d = new Float32Array(n), win = 160, env = []; for (let i = 0; i < n; i++) d[i] = 0.1 * Math.sin(i / 3); for (let i = 0; i < n; i += win) env.push(0.07);
      const out = clVozMixPCM(g, sr, [{ d, env, win, th: 0.01, at: 0.5 }], 10);
      const before = out[0][Math.round(0.3 * sr)], during = out[0][Math.round(0.95 * sr) + 3] - d[Math.round(0.45 * sr) + 3], after = out[0][Math.round(2.8 * sr)];
      return Math.abs(before - 0.5) < 0.01 && Math.abs(during - 0.5 * Math.pow(10, -0.5)) < 0.03 && after > 0.45; })()`));
    check("voz: sin bajar el juego (Nada) deja el volumen igual", w.eval(`(() => { const sr = 8000, L = sr, g = [new Float32Array(L).fill(0.3), new Float32Array(L).fill(0.3)]; const out = clVozMixPCM(g, sr, [{ d: new Float32Array(10), env: [0.5], win: 160, th: 0.01, at: 0.2 }], 0); return Math.abs(out[0][Math.round(0.21 * sr) + 20] - 0.3) < 0.001; })()`));
    click('[data-act="clVozClose"]'); await wait(20);
    check("voz: cerrar la cabina", w.eval("S.cl.voz") === null && !shown("Cabina de voz"));
    w.eval("S.clOut = null; render()"); await wait(20);
    click('[data-act="clFmt"][data-v="wide"]'); await wait(20);
    check("exportar: horizontal no pide título arriba", !shown("Título arriba") && shown("Franja"));
    w.eval(`clSetCfg(cur(), "franja", "DE 4.ª A 1.ª · EP. 2")`);
    check("exportar: la plantilla queda guardada para los próximos videos", w.eval("settings().clTpl.franja") === "DE 4.ª A 1.ª · EP. 2");
    check("exportar: calidad y encuadre (1080p, fluidez, tamaño, recortar bordes)", shown("Calidad y encuadre") && shown("Full HD 1080p") && shown("Fluidez (cuadros por segundo)") && shown("Muy grande") && shown("Recortar bordes de la grabación"));
    check("exportar: Full HD por defecto", w.eval("clCfg(cur()).res") === "1080" && w.eval("clCfg(cur()).fps") === "auto");
    click('[data-act="clOpt"][data-k="zoom"][data-v="1.5"]'); await wait(20);
    check("exportar: cambiar el tamaño del partido queda en la plantilla", w.eval("clCfg(cur()).zoom") === 1.5 && w.eval("settings().clTpl.zoom") === 1.5);
    click('[data-act="clOpt"][data-k="res"][data-v="720"]'); await wait(20);
    check("exportar: elegir 720p", w.eval("clCfg(cur()).res") === "720");
    w.eval(`(() => { const i = document.querySelector('[data-clf="cropT"]'); i.value = "45"; i.dispatchEvent(new w.Event("change", { bubbles: true })); })()`.replace("w.Event", "Event"));
    check("exportar: recorte de bordes limitado a 30 %", w.eval("clCfg(cur()).cropT") === 30);
    check("exportar: el dibujo con zoom y recorte no falla", w.eval(`(() => { try { const cv = document.createElement("canvas"), src = document.createElement("canvas"); src.width = 320; src.height = 180; const bg = document.createElement("canvas"); bg.width = 72; bg.height = 128; clDrawFrame(cv.getContext("2d"), 1080, 1920, src, Object.assign({ vertical: true, bg, accent: "#B35CFF", titulo: "T", franja: "F", label: "L" }, clGeo(clCfg(cur())))); clDrawFrame(cv.getContext("2d"), 1920, 1080, src, Object.assign({ vertical: false, bg, accent: "#B35CFF", franja: "F" }, clGeo(clCfg(cur())))); return true; } catch (e) { return String(e); } })()`) === true);
    check("motor HD: acelera el audio sin cambiar el tono", w.eval(`(() => { const sr = 48000, n = sr * 4, x = new Float32Array(n); for (let i = 0; i < n; i++) x[i] = 0.5 * Math.sin(2 * Math.PI * 440 * i / sr); const [y] = clStretch([x, x], 1.5); let zc = 0; for (let i = sr; i < y.length - sr / 2; i++) if (y[i - 1] < 0 && y[i] >= 0) zc++; const f = zc / ((y.length - 1.5 * sr) / sr); return y.length === Math.floor(n / 1.5) && Math.abs(f - 440) < 3; })()`));
    w.eval(`(() => { const c = clCfg(cur()); Object.assign(c, { zoom: 1, res: "1080", cropT: 0 }); const t = settings().clTpl; Object.assign(t, { zoom: 1, res: "1080", cropT: 0 }); })()`);
    check("exportar: duración de salida usa la velocidad de la jugada previa", (() => { const d1 = w.eval("clOutDur({ t0: 20, t1: 40, a: 30 }, { speedPre: 1.5 })"); return Math.abs(d1 - (9 / 1.5 + 11)) < 0.01; })());
    // un proyecto de otro tipo no puede quedarse en una pestaña de recortes
    w.eval('S.tab = "crecortes"; act("home",{dataset:{}})'); await wait(20);
    w.eval(`delete S.docs["${cid}"]; S.pid = null; settings().clTpl = {}; render()`); await wait(20);
    click('[data-act="newChoose"]'); await wait(20); click('[data-act="new"][data-mode="full"]'); await wait(40);
    check("recortes: un video normal no muestra pestañas de recortes", shown("Material") && !shown("Partido"));
    const nid = w.eval("S.pid"); w.eval('act("home",{dataset:{}})'); await wait(20); w.eval(`delete S.docs["${nid}"]; S.pid = null; render()`); await wait(20);
  }

  [...doc.querySelectorAll('[data-act="open"]')].find(c => c.textContent.includes("Ejemplo")).dispatchEvent(new w.MouseEvent("click", { bubbles: true }));
  await wait(40);
  check("guión: alerta en rojo del ejemplo", shown("suena muy genérico"));
  w.confirm = () => true;
  click('[data-act="loadFirst"]'); await wait(30);
  check("plantilla primer video: guión cargado", (doc.querySelector("#f-script") || {}).value && doc.querySelector("#f-script").value.includes("¿Se puede ganar dinero en YouTube empezando desde cero?"));
  check("plantilla primer video: deshacer disponible", !!doc.querySelector('[data-act="undo"]'));
  click('[data-act="undo"]'); await wait(30);
  check("plantilla primer video: deshacer restaura", (doc.querySelector("#f-script") || {}).value.includes("hola en este video"));
  tab("media"); await wait(30);
  check("tomas: etiqueta de fuente (grabar pantalla)", shown("Grabar pantalla"));
  check("tomas: guía de dónde sacar imágenes", shown("¿De dónde saco imágenes y videos?"));
  check("tomas: enlaces de stock con la búsqueda", !!doc.querySelector('a[href*="pexels.com/search/videos/sunrise-city"]') && !!doc.querySelector('a[href*="pixabay.com/videos/search/sunrise-city"]'));
  const qi = doc.querySelector("[data-shot-q]"); qi.value = "coffee desk"; qi.dispatchEvent(new w.Event("change", { bubbles: true })); await wait(30);
  check("tomas: cambiar la búsqueda actualiza los enlaces", !!doc.querySelector('a[href*="videos/coffee-desk"]'));
  // imágenes de texto y paso a paso
  w.HTMLCanvasElement.prototype.toBlob = function (cb) { cb(new w.Blob(["png"], { type: "image/png" })); };
  check("paso a paso: 0 de 10 listas", shown("0 de 10 tomas listas"));
  click('[data-act="slideOpen"]'); await wait(40);
  check("imagen de texto: se abre con la frase de la toma", shown("Imagen de texto") && doc.querySelector("#f-slide").value.includes("Ganar dinero en YouTube"));
  const fs1 = doc.querySelector("#f-slide"); fs1.value = "¿Ganar dinero con YouTube?"; fs1.dispatchEvent(new w.Event("input", { bubbles: true })); await wait(10);
  check("imagen de texto: la frase se actualiza", w.eval("S.slide.text") === "¿Ganar dinero con YouTube?");
  click('[data-act="slideBg"][data-i="2"]'); await wait(20);
  check("imagen de texto: cambia el fondo", w.eval("S.slide.bg") === 2);
  click('[data-act="slideAdd"]'); await wait(80);
  check("imagen de texto: queda en el material del video", w.eval("cur().media.some(m => /^texto-/.test(m.name) && m.origin === 'propio')"));
  check("imagen de texto: la toma queda marcada", shown("En tu video") && shown("1 de 10 tomas listas"));
  click('[data-act="slideOpen"][data-id="' + w.eval("cur().shots[1].id") + '"]'); await wait(30);
  click('[data-act="slideThumb"]'); await wait(40);
  check("imagen de texto: envía la frase a la miniatura", w.eval("cur().thumb.l1").length > 0 && w.eval("S.tab") === "empaque" && w.eval("S.pack") === "mini");
  tab("media"); await wait(30);
  const upId = w.eval("cur().shots.find(x => x.fuente === 'pantalla').id");
  click('[data-act="shotUpload"][data-id="' + upId + '"]'); await wait(10);
  const fi = doc.querySelector("#fileMedia"); Object.defineProperty(fi, "files", { value: [new w.File(["x"], "pantalla.mp4", { type: "video/mp4" })], configurable: true });
  fi.dispatchEvent(new w.Event("change", { bubbles: true })); await wait(120);
  check("subir toma: queda enlazada y en orden", w.eval("(() => { const p = cur(); const sh = p.shots.find(x => x.id === '" + upId + "'); return (sh.mediaIds || []).length === 1 && p.media.some(m => m.id === sh.mediaIds[0]) && sh.done; })()"));
  check("subir toma: sube el avance", shown("2 de 10 tomas listas"));
  // taller
  tab("taller"); await wait(40);
  check("taller: muestra lo que ya tienes", shown("Lo que ya tienes") && shown("Línea de tiempo") && shown("Armar el video"));
  check("taller: resume el guión", shown("palabras, completo") || shown("por completar"));
  check("taller: lista las imágenes en orden", doc.querySelectorAll(".tl-row").length >= 2);
  const firstName = doc.querySelector(".tl-row .tl-t b").textContent;
  click('[data-act="mvMedia"][data-dir="1"]'); await wait(30);
  check("taller: mover una imagen hacia abajo", doc.querySelectorAll(".tl-row .tl-t b")[1].textContent === firstName);
  w.confirm = () => true;
  const nTl = doc.querySelectorAll(".tl-row").length;
  click('[data-act="tlRm"]'); await wait(40);
  check("taller: quitar una imagen del video", doc.querySelectorAll(".tl-row").length === nTl - 1);
  tab("guion"); await wait(30);
  // instrucciones para ChatGPT
  w.navigator.clipboard = { writeText: async v => { w.__cp = v; } };
  tab("media"); await wait(30);
  const bannerId = w.eval("cur().shots.find(x => /banner/i.test(x.toma)).id");
  click('[data-act="imgPrompt"][data-id="' + bannerId + '"]'); await wait(30);
  check("ChatGPT: instrucción del banner con medidas y texto exacto", /2560 x 1440/.test(w.__cp) && /EXACTAMENTE/.test(w.__cp) && /Catalizador de Crecimiento/.test(w.__cp));
  check("ChatGPT: una sola imagen, fotografía natural y sin look IA", /UNA sola imagen/.test(w.__cp) && /FOTOGRAFÍA realista/.test(w.__cp) && /monedas 3D/.test(w.__cp) && !/3 variantes/.test(w.__cp));
  tab("mini"); await wait(30);
  tab("media"); await wait(30);
  check("material: cada toma de texto trae sus botones (subir, ya la tengo)", !!doc.querySelector('[data-act="shotDone"]') && !!doc.querySelector('[data-act="shotUpload"]'));
  const pendId = w.eval("cur().shots.filter(x => x.fuente === 'texto' && !(x.mediaIds || []).length && !x.done)[0].id");
  click('[data-act="shotDone"][data-id="' + pendId + '"]'); await wait(30);
  check("miniatura: marcar una imagen como lista", w.eval("cur().shots.find(x => x.id === '" + pendId + "').done") === true);
  w.eval("cur().thumb.bgId = cur().media[0].id");
  const pend2 = w.eval("cur().shots.filter(x => x.fuente === 'texto' && !(x.mediaIds || []).length)[0].id");
  tab("media"); await wait(30);
  click('[data-act="shotUseThumb"][data-id="' + pend2 + '"]'); await wait(30);
  check("material: usar la miniatura en una toma", w.eval("cur().shots.find(x => x.id === '" + pend2 + "').mediaIds.length") === 1);
  tab("mini"); await wait(30);
  click('[data-act="imgPromptMini"][data-txt="0"]'); await wait(30);
  check("ChatGPT: miniatura sin texto", /1280 x 720/.test(w.__cp) && /No pongas ningún texto/.test(w.__cp));
  click('[data-act="imgPromptMini"][data-txt="1"]'); await wait(30);
  check("ChatGPT: miniatura con texto", /EXACTAMENTE/.test(w.__cp));
  click('[data-act="thumbAsIs"]'); await wait(30);
  check("miniatura: usar la imagen tal cual", w.eval("cur().thumb.asIs") === true && !!doc.querySelector('[data-act="thumbAsIs"].on'));
  click('[data-act="thumbAsIs"]'); await wait(30);
  tab("guion"); await wait(30);
  click('[data-act="tplOpen"]'); await wait(20); click('[data-act="tplPick"][data-v="tutorial"]'); await wait(20);
  type("#tq-gancho", "Vas a ordenar tus gastos en 20 minutos.");
  type("#tq-pasos", "Anota tus ingresos\nSepara gastos fijos\nDefine un monto de ahorro");
  type("#tq-cta", "Cuéntame cuánto ahorras al mes.");
  click('[data-act="tplBuild"]'); await wait(30);
  const script = doc.querySelector("#f-script").value;
  check("plantilla arma secciones y lista", script.includes("[GANCHO]") && script.includes("2. Separa gastos fijos"));

  const mainOf = { voz: "voz", media: "media", mini: "empaque", titulos: "empaque", shorts: "taller", orig: "guion", publicar: "empaque" };
  for (const t of Object.keys(mainOf)) { tab(t); await wait(25); check("pestaña " + t, doc.querySelector(".tab.on") && doc.querySelector(".tab.on").dataset.t === mainOf[t]); }
  check("estructura: 5 pasos en la barra", doc.querySelectorAll(".tabs .tab").length === 5 && [...doc.querySelectorAll(".tabs .tab")].map(x => x.dataset.t).join() === "guion,voz,media,empaque,taller");
  tab("voz"); await wait(25);
  check("estructura: botón Siguiente lleva al paso que sigue", [...doc.querySelectorAll(".stepnav .btn.primary")].some(b => b.textContent.includes("Siguiente: Material")));
  click(".stepnav .btn.primary"); await wait(30);
  check("estructura: Siguiente abre Material", doc.querySelector(".tab.on").dataset.t === "media");
  tab("empaque"); await wait(25); click('[data-act="sub"][data-k="pack"][data-v="titulos"]'); await wait(25);
  check("estructura: Empaque cambia de Miniatura a Título", shown("Título del video"));
  click('[data-act="sub"][data-k="pack"][data-v="publicar"]'); await wait(25);
  check("estructura: Empaque muestra la Descripción", !!doc.querySelector(".seg .on") && doc.querySelector(".seg .on").textContent.includes("Descripción"));
  tab("guion"); await wait(25); click('[data-act="sub"][data-k="gsub"][data-v="orig"]'); await wait(25);
  check("estructura: Originalidad dentro de Guión", doc.querySelector(".tab.on").dataset.t === "guion" && doc.querySelector(".seg .on").textContent.includes("Originalidad"));
  tab("guion"); await wait(25);
  check("estructura: al volver a Guión se abre Escribir", !!doc.querySelector("#f-script"));
  tab("publicar"); await wait(25);
  check("publicar: puntaje SEO", shown("Puntaje SEO"));
  tab("mini"); await wait(20); click('[data-act="variants"]'); await wait(30);
  check("miniatura: 3 variantes", doc.querySelector("#vcv0") && doc.querySelector("#vcv2"));
  tab("publicar"); await wait(20);
  check("publicar: capítulos", shown("Capítulos"));
  tab("titulos"); await wait(20);
  type("#f-title", "Cómo ordenar tus gastos en 20 minutos");
  tab("publicar"); await wait(20);
  type("#f-kw", "ordenar gastos");
  check("SEO se actualiza al escribir", doc.querySelector("#seoSlot") && doc.querySelector("#seoSlot").textContent.includes("Aparece completa"));

  tab("shorts"); await wait(20); click('[data-act="shortsAI"]'); await wait(40);
  check("modo gratis abre Usar con Claude", shown("Usar con Claude"));
  type("#aiPaste", '```json\n[{"titulo":"Ordena tus gastos","guion":"Te muestro cómo ordené mis gastos.","texto_miniatura":"20 MIN"}]\n```');
  click('[data-act="aiApply"]'); await wait(40);
  check("respuesta pegada se aplica", shown("Te muestro cómo ordené mis gastos"));

  // funciones puras
  const ch = w.eval(`(() => {
    const sr = 8000, sp = n => Float32Array.from({ length: n }, (_, i) => 0.3 * Math.sin(i / 3)), si = n => new Float32Array(n);
    const parts = []; for (let k = 0; k < 4; k++) { parts.push({ data: sp(sr * 14), sr }); parts.push({ data: si(sr * 0.8), sr }); }
    const x = AU.concat(parts, 0);
    const sc = "[GANCHO]\\nUno dos tres cuatro cinco seis.\\n[DESARROLLO]\\n1. Primer punto con varias palabras para hablar.\\n2. Segundo punto con varias palabras para hablar.\\n[CIERRE]\\nGracias por ver el video hasta el final.";
    return makeChapters(sc, x);
  })()`);
  check("capítulos empiezan en 00:00", ch.text && ch.text.startsWith("00:00 Introducción") && ch.list.length >= 3);
  const sil = w.eval(`(() => {
    const sr = 8000, sp = n => Float32Array.from({ length: n }, (_, i) => 0.3 * Math.sin(i / 3)), si = n => Float32Array.from({ length: n }, () => (Math.random() - 0.5) * 0.004);
    const x = AU.concat([{ data: sp(sr * 20), sr }, { data: si(sr * 1.5), sr }, { data: sp(sr * 20), sr }], 0);
    return [AU.dur(x), AU.dur(AU.removeSilence(x))];
  })()`);
  check("quitar silencios con pocas pausas", sil[1] < sil[0] - 1 && sil[1] > 40);
  const srt = w.eval(`toSRT([{ a: 0.5, b: 2.75, text: "Hola" }])`);
  check("formato SRT", srt.includes("00:00:00,500 --> 00:00:02,750"));

  // conexión con YouTube (simulada)
  click('[data-act="home"]'); await wait(20); click('[data-act="settings"]'); await wait(30);
  type("#f-gcid", "123-prueba.apps.googleusercontent.com"); await wait(900);
  click('[data-act="home"]'); await wait(20); click('[data-act="homeView"][data-v="canal"]'); await wait(30);
  check("YouTube: botón conectar", shown("Conectar mi canal"));
  click('[data-act="ytSync"]'); await wait(200);
  check("YouTube: estadísticas del canal", shown("Canal de Prueba") && shown("1.520") && shown("52% retención"));
  const linked = w.eval(`projects().find(q => q.ytId === "v1")`);
  check("YouTube: vincula por título exacto", linked && linked.stage === "publicado");
  click('[data-act="homeView"][data-v="tablero"]'); await wait(30); click('[data-act="stageFilter"][data-v="todos"]'); await wait(20);
  [...doc.querySelectorAll('[data-act="open"]')].find(c => c.textContent.includes("Ejemplo")).dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await wait(40);
  tab("publicar"); await wait(30);
  click('[data-act="ytResults"]'); await wait(150);
  const res = w.eval("cur().results");
  check("YouTube: trae vistas y retención a 7 días", res && res.views7 === "1250" && res.retention === "47.4");


  // ---- mejoras 1.7 ----
  click('[data-act="home"]'); await wait(20); click('[data-act="homeView"][data-v="canal"]'); await wait(30);
  check("monetización: camino y metas", shown("Camino a la monetización") && shown("Nivel 1") && shown("Nivel 2"));
  check("monetización: horas sin Shorts (2.000 h)", shown("2.000 / 3.000"));
  check("monetización: suscriptores 1.520 de 1.000", shown("1.520 / 1.000"));
  check("monetización: ritmo semanal", shown("a este ritmo") || shown("Meta cumplida"));
  check("Drive: respaldo automático al actualizar", w.__drive() && w.__drive().app === "vidcreator" && Object.keys(w.__drive().docs).length > 2);
  const before = w.eval("Object.keys(S.docs).filter(k => S.docs[k].kind === 'project').length");
  w.eval("(() => { const k = Object.keys(S.docs).find(k => S.docs[k].kind === 'project' && S.docs[k].example); delete S.docs[k]; })()");
  const restored = await w.eval("driveRestore()");
  check("Drive: restaurar trae el video borrado", restored === 1 && w.eval("Object.keys(S.docs).filter(k => S.docs[k].kind === 'project').length") === before);
  click('[data-act="settings"]'); await wait(40);
  check("Ajustes: sincronizar con Drive", shown("Sincronizar con Google Drive") && shown("Sincronizar ahora") && shown("Mi estilo"));
  click('[data-act="driveBackup"]'); await wait(120);
  check("Drive: guardar manual deja fecha", w.eval("!!settings().driveAt"));
  click('[data-act="home"]'); await wait(20);

  // series (modo gratis)
  click('[data-act="homeView"][data-v="canal"]'); await wait(30); click('[data-act="canalTab"][data-v="audiencia"]'); await wait(30);
  check("series: tarjeta", shown("Series para subir tus horas"));
  click('[data-act="seriesAI"]'); await wait(40);
  type("#aiPaste", JSON.stringify([{ serie: "Mis errores con la tarjeta", por_que: "Tu video de errores retuvo más", videos: [{ titulo: "El error de pagar el mínimo", angulo: "mi caso real" }, { titulo: "Cómo salí del mínimo", angulo: "pasos que seguí" }, { titulo: "Lo que haría distinto", angulo: "reflexión" }] }]));
  click('[data-act="aiApply"]'); await wait(40);
  check("series: propuesta visible", shown("Mis errores con la tarjeta") && shown("El error de pagar el mínimo"));
  click('[data-act="seriesAdd"]'); await wait(40);
  check("series: se agregan como ideas", w.eval("projects().filter(q => /Serie «Mis errores/.test(q.topic)).length") === 3);

  // recordatorios
  const ics = w.eval("makeICS(projects())");
  check("calendario: archivo .ics con alarmas", ics.startsWith("BEGIN:VCALENDAR") && ics.includes("Publicar: Video plan") && ics.includes("BEGIN:VALARM") && ics.includes("\r\n"));
  click('[data-act="homeView"][data-v="tablero"]'); await wait(30);
  check("Hoy: tarjeta con recordatorios", shown("Agregar mis fechas al calendario"));

  // gancho
  const hk = w.eval(`hookCheck({ script: "[GANCHO]\\nHola a todos y bienvenidos, en este video te voy a mostrar la clave del éxito.\\n[DESARROLLO]\\nTexto." })`);
  const hk2 = w.eval(`hookCheck({ script: "[GANCHO]\\nPerdí 800 mil pesos en una semana por un error que cometí con mi tarjeta.\\n[DESARROLLO]\\nTexto." })`);
  check("gancho: detecta saludo y relleno", hk && hk.items.find(i => i.l === "Cómo empieza").st === "bad" && hk.items.find(i => i.l === "Frases de relleno").st === "bad");
  check("gancho: premia dato y experiencia propia", hk2 && hk2.score > hk.score && hk2.items.find(i => i.l === "Dato concreto").st === "ok");

  // políticas
  const pol = w.eval(`policyCheck({ script: "Invierte y gana dinero fácil, garantizado.", title: "NO VAS A CREER ESTO!!", description: "Usa mi código de descuento", voice: "ia", media: [{ origin: "ia" }], music: { id: "m" } })`);
  const stOf = l => pol.find(i => i.l === l).st;
  check("políticas: promesas, voz IA, clickbait, promoción, IA sin declarar", stOf("Promesas de dinero") === "bad" && stOf("Voz IA en finanzas") === "bad" && stOf("Título engañoso") === "warn" && stOf("Promoción pagada") === "warn" && stOf("Contenido sintético") === "warn");

  // ajuste de subtítulos a las pausas
  const cuesOk = w.eval(`(() => {
    const sr = 8000, sp = n => Float32Array.from({ length: n }, (_, i) => 0.3 * Math.sin(i / 3)), si = n => new Float32Array(n);
    const parts = [sp(sr * 5), si(sr * 0.8), sp(sr * 9), si(sr * 0.8), sp(sr * 4), si(sr * 0.8), sp(sr * 7)].map(d => ({ data: d, sr }));
    const x = AU.concat(parts, 0);
    const chunks = ["a".repeat(50) + ".", "b".repeat(90) + ".", "c".repeat(40) + ".", "d".repeat(70) + "."];
    const c = timeChunks(chunks, x), pauses = [5.4, 15.2, 20.0];
    let mono = true; for (let i = 1; i < c.length; i++) if (c[i].a < c[i - 1].a + 0.25) mono = false;
    return { n: c.length, mono, d: [c[1].a - pauses[0], c[2].a - pauses[1], c[3].a - pauses[2]] };
  })()`);
  check("subtítulos: cortes en las pausas reales", cuesOk.n === 4 && cuesOk.mono && cuesOk.d.every(v => Math.abs(v) < 0.6));

  // editor de subtítulos
  w.eval(`(() => { const p = cur(); p.takes = [{ id: "t1", name: "Prueba", kind: "grabacion", dur: 10 }]; S.pv = { takeId: "t1", imgs: [], dur: 10, idx: -1, audio: new Audio(), cues: [{ a: 0, b: 4, text: "Hola mundo" }, { a: 4, b: 8, text: "Segunda frase" }] }; S.sheet = { type: "preview" }; renderSheet(); })()`);
  await wait(20); click('[data-act="cqOpen"]'); await wait(20);
  check("subtítulos: editor abre", shown("Revisar subtítulos") && shown("Hola mundo"));
  type('[data-cq="0"]', "Hola a todos"); click('[data-act="cqNudge"][data-i="1"][data-d="0.3"]'); await wait(10);
  click('[data-act="cqSave"]'); await wait(30);
  const tk = w.eval("cur().takes[0]");
  check("subtítulos: se guardan editados", tk.cues && tk.cues[0].text === "Hola a todos" && Math.abs(tk.cues[1].a - 4.3) < 0.01 && tk.cuesDur === 10);
  const reused = w.eval(`cuesFor(cur(), cur().takes[0], { data: new Float32Array(80000), sr: 8000 })[0].text`);
  check("subtítulos: se reutilizan si el audio no cambió", reused === "Hola a todos");
  w.eval("S.sheet = null; S.pv = null; renderSheet()");

  // retención y revisión del gancho en el video vinculado
  click('[data-act="stageFilter"][data-v="todos"]'); await wait(20);
  [...doc.querySelectorAll('[data-act="open"]')].find(c => c.textContent.includes("Ejemplo")).dispatchEvent(new w.MouseEvent("click", { bubbles: true })); await wait(40);
  tab("publicar"); await wait(30);
  check("publicar: revisión de políticas", shown("Revisión de políticas"));
  click('[data-act="ytRetention"]'); await wait(150);
  check("retención: curva y mayor caída", shown("Siguen a los 30 s") && shown("Mayor caída") && shown("Llegan al final"));
  const ins = w.eval("retentionInsights(cur())");
  check("retención: caída entre 20% y 30% y 30 s", ins && ins.dropFrom >= 0.15 && ins.dropFrom <= 0.3 && Math.abs(ins.first30 - 0.9) < 0.1);
  tab("guion"); await wait(30);
  check("guión: revisar mi gancho", shown("Revisar mi gancho") && shown("Pedir 3 direcciones"));
  click('[data-act="hookAI"]'); await wait(40);
  type("#aiPaste", JSON.stringify({ puntaje: 60, problemas: ["Empieza con saludo"], direcciones: [{ enfoque: "empezar por el error", como: "Abre con el error que cometiste" }, { enfoque: "una pregunta", como: "Pregunta qué harías" }, { enfoque: "el resultado", como: "Abre con el monto" }] }));
  click('[data-act="aiApply"]'); await wait(40);
  check("gancho: direcciones de la IA", shown("empezar por el error") && shown("Abre con el monto"));


  // ---- mejoras 1.8 ----
  click('[data-act="home"]'); await wait(30);
  check("navegación inferior con 5 secciones", doc.querySelectorAll("#nav button").length === 5 && !doc.querySelector("#nav").hidden);
  click('#nav [data-act="homeView"][data-v="canal"]'); await wait(30); click('[data-act="canalTab"][data-v="resumen"]'); await wait(30);
  check("canal: tarjeta Tu año", shown("Tu año"));
  // investigar
  click('#nav [data-act="homeView"][data-v="investigar"]'); await wait(30);
  type("#f-research", "cómo ordenar mis gastos"); click('[data-act="rsSearch"]'); await wait(150);
  check("investigar: resultados con vistas", shown("Videos sobre") && shown("Cómo ordenar tus gastos en 20 minutos") && shown("Vistas típicas"));
  check("investigar: detecta canal chico que despegó", shown("Canal chico, buen resultado"));
  click('[data-act="rsNote"][data-i="0"]'); await wait(30);
  check("investigar: anota el tema como idea", w.eval("projects().some(q => /Referencia: «/.test(q.topic))"));
  click('[data-act="rsAngles"]'); await wait(40);
  type("#aiPaste", JSON.stringify([{ titulo: "Mi sistema de 3 sobres", angulo: "mi método real", formato: "historia" }])); click('[data-act="aiApply"]'); await wait(40);
  check("investigar: ángulos propios", shown("Mi sistema de 3 sobres"));
  // ingresos
  click('#nav [data-act="homeView"][data-v="canal"]'); await wait(30); click('[data-act="canalTab"][data-v="ingresos"]'); await wait(30);
  type("#f-iamt", "35.000"); click('[data-act="incSrc"][data-v="afiliados"]'); type("#f-iamt", "35.000"); click('[data-act="incAdd"]'); await wait(30);
  check("ingresos: registra y suma", shown("$35.000") && w.eval("chan().income.length") === 1 && w.eval("chan().income[0].src") === "afiliados");
  type("#f-igoal", "100000"); await wait(900);
  check("ingresos: meta mensual", w.eval("num(chan().incomeGoal)") === 100000);
  click('[data-act="incDel"]'); await wait(30);
  check("ingresos: se puede quitar", w.eval("chan().income.length") === 0);
  // comentarios
  click('[data-act="canalTab"][data-v="audiencia"]'); await wait(30); click('[data-act="cmLoad"]'); await wait(150);
  check("comentarios: detecta preguntas", shown("comentarios leídos") && shown("Cómo hiciste para ahorrar el primer mes") && !shown("Muy buen video"));
  click('[data-act="cmAI"]'); await wait(40);
  type("#aiPaste", JSON.stringify({ temas: ["Ahorro inicial"], dudas: ["¿Cómo empezar?"], ideas: [{ titulo: "Mi primer mes ahorrando", angulo: "con números reales", formato: "historia" }] })); click('[data-act="aiApply"]'); await wait(40);
  click('[data-act="cmAdd"]'); await wait(30);
  check("comentarios: ideas de la audiencia al banco", w.eval("projects().some(q => /pedido por tu audiencia/.test(q.topic))"));
  // estilo
  w.eval('chan().style = "Hola, yo perdí plata por no revisar mis gastos."');
  check("estilo: se agrega a las instrucciones de la IA", w.eval('promptFix({ script: "x", topic: "t", voice: "propia" }).includes("Muestras de cómo escribe") && promptTitles({ script: "x", topic: "t" }).includes("perdí plata")'));
  w.eval("delete chan().style");
  check("estilo: sin muestras no agrega nada", !w.eval('promptFix({ script: "x", topic: "t", voice: "propia" }).includes("Muestras de cómo escribe")'));
  // prueba de miniaturas
  const tt = w.eval(`thumbTestCard([{ results: { thumbVar: "v1", ctr: "4,0" } }, { results: { thumbVar: "v2", ctr: "7,5" } }, { results: { thumbVar: "v2", ctr: "6,5" } }])`);
  check("miniaturas: gana la variante con más CTR", tt.includes("Qué miniatura gana") && tt.indexOf("Variante 2") < tt.indexOf("Variante 1") && tt.includes("7.0% CTR"));
  // fusión y sincronización
  const mg = w.eval(`(() => {
    S.docs.A = newProject({ name: "A local" }); S.docs.A.updatedAt = 100; S.docs.B = newProject({ name: "B local" }); S.docs.B.updatedAt = 100;
    const r = mergeDocs({ docs: { A: Object.assign(newProject({ name: "A remoto" }), { updatedAt: 200 }), C: Object.assign(newProject({ name: "C remoto" }), { updatedAt: 50 }),
      settings: { deleted: { B: 150 }, channels: [{ id: "otro", name: "Canal extra", hooks: [] }] } } });
    return [r.added, r.updated, r.removed, S.docs.A.name, !!S.docs.B, S.docs.C && S.docs.C.name, channels().some(c => c.id === "otro")];
  })()`);
  check("fusión: nuevo, actualizado más reciente y borrado", mg[0] === 1 && mg[1] === 1 && mg[2] === 1 && mg[3] === "A remoto" && mg[4] === false && mg[5] === "C remoto" && mg[6] === true);
  const keepLocal = w.eval(`(() => { S.docs.A.updatedAt = 900; const r = mergeDocs({ docs: { A: Object.assign(newProject({ name: "A viejo" }), { updatedAt: 300 }) } }); return [r.updated, S.docs.A.name]; })()`);
  check("fusión: la versión local más nueva se conserva", keepLocal[0] === 0 && keepLocal[1] === "A remoto");
  const del = w.eval(`(() => { settings().deleted = { Z: 5000 }; S.docs.Z = Object.assign(newProject({ name: "Z" }), { updatedAt: 100 }); const r = mergeDocs({ docs: {} }); return [r.removed, !!S.docs.Z]; })()`);
  check("fusión: respeta lo que borraste en este aparato", del[0] === 1 && del[1] === false);
  w.eval(`(() => { S.docs.SY = newProject({ name: "Con audio", takes: [{ id: "tk-sync", name: "Toma", kind: "grabacion" }] }); })()`);
  await w.eval(`DB.put("blobs", "tk-sync", new Blob(["abc"], { type: "audio/webm" }))`);
  const up = await w.eval("driveSync(null, true)");
  check("sincronizar: sube el archivo que falta en Drive", up.up >= 1 && Object.keys(w.__driveBlobs).includes("blob-tk-sync"));
  await w.eval(`DB.del("blobs", "tk-sync")`);
  const down = await w.eval("driveSync(null, true)");
  const back = await w.eval(`DB.get("blobs", "tk-sync")`);
  check("sincronizar: baja el archivo que falta aquí", down.down === 1 && back && back.size === 3);
  check("sincronizar: mensaje claro", w.eval(`syncText({ added: 2, updated: 1, removed: 0, up: 1, down: 0, skipped: 0 })`) === "Sincronizado: 2 video(s) nuevos, 1 actualizados, 1 archivo(s) subidos");

  // video por escenas
  w.eval('act("home",{dataset:{}})'); w.eval('S.homeView = "tablero"; S.sheet = null; render()'); await wait(30);
  w.eval('settings().fullMode = true'); w.eval('act("newScenes",{dataset:{}})'); await wait(40);
  check("escenas: abre para pegar el guion JSON", shown("Pegar guion JSON") && !!doc.querySelector("#scJson"));
  const dc = { slug: "la-silla-maldita", titulo: "La silla maldita de la casa de mi abuela", titulo_miniatura: "LA SILLA MALDITA", formato: "short", idioma: "es", estilo_visual: "terror", portada: true, subtitulos: true,
    escenas: [{ texto: "Nadie en mi familia se sienta en esa silla.", prompt: "Una silla antigua de madera en un pasillo oscuro", calidad: "alta", pausa: 0.4 },
      { texto: "Mi abuela dice que la silla elige a quién llamar.", prompt: "Abuela mirando la silla desde la puerta", calidad: "alta", pausa: 0.3 },
      { texto: "Anoche la encontré mirando hacia mi cama.", prompt: "Dormitorio de noche, la silla frente a la cama", calidad: "alta", pausa: 0.5 }] };
  type("#scJson", "Aquí está tu guion:\n```json\n" + JSON.stringify(dc) + "\n```"); click('[data-act="scApply"]'); await wait(40);
  check("escenas: crea una tarjeta por escena", doc.querySelectorAll(".card.sc").length === 3);
  const sp = w.eval("cur()");
  check("escenas: toma título, miniatura y formato del JSON", sp.name === dc.titulo && sp.title === dc.titulo && sp.thumb.l1 === "LA SILLA MALDITA" && sp.sc.fmt === "short" && sp.sc.style === "terror" && sp.sc.subs === "palabra" && sp.sc.slug === "la-silla-maldita");
  check("escenas: el guion queda listo para grabar en Voz", sp.script.startsWith("Nadie en mi familia") && sp.script.includes("mirando hacia mi cama"));
  check("escenas: resumen con duración", shown("Escenas") && shown("Palabras") && shown("Buena duración para un Short") === false && shown("Muy corto"));
  const ta = doc.querySelector('[data-sc="text"]'); ta.value = "Nadie en mi familia se atreve a sentarse en esa silla vieja."; ta.dispatchEvent(new w.Event("input", { bubbles: true }));
  check("escenas: editar el texto actualiza el guion", w.eval("cur().script").startsWith("Nadie en mi familia se atreve"));
  w.eval(`chan().chars = [{ id: "c1", name: "Abuela", desc: "mujer de 80 años, pelo blanco en moño, chal gris" }]`);
  const pr = w.eval("scPrompt(cur(), cur().scenes[1])");
  check("escenas: instrucción con estilo, formato y personaje", pr.includes("9:16") && pr.includes("suspenso") && pr.includes("chal gris") && pr.includes("Muy detallada"));
  check("escenas: personaje solo donde aparece", !w.eval("scPrompt(cur(), cur().scenes[2])").includes("chal gris"));
  const tl = w.eval("(() => { const t = scTimeline(cur(), null); return { n: t.items.length, total: t.total, cover: t.cover, g: t.items[0].groups.map(g => g.words.length), t1: t.items[0].t1, t0b: t.items[1].t0 }; })()");
  check("escenas: tiempos sin voz (portada + escenas + pausas)", tl.n === 3 && tl.cover === 1.8 && Math.abs(tl.t1 - tl.t0b) < 1e-9 && tl.total > 1.8 + 3 * 1.6 && tl.g.every(n => n >= 1 && n <= 3));
  const al = w.eval(`(() => {
    const sr = 8000, segs = [[0.3, 2.3], [3.1, 5.1], [5.9, 7.4]], n = Math.round(8 * sr), data = new Float32Array(n);
    segs.forEach(([a, b]) => { for (let i = Math.round(a * sr); i < Math.round(b * sr); i++) data[i] = 0.5 * Math.sin(i * 0.3); });
    const t = scTimeline(cur(), { data, sr }); return t.items.map(it => [it.srcA, it.srcB]);
  })()`);
  check("escenas: con voz, cada escena cambia en las pausas reales", al.length === 3 && Math.abs(al[1][0] - 2.7) < 0.5 && Math.abs(al[2][0] - 5.5) < 0.5 && al[0][0] < 0.35);
  const fs2 = w.eval(`scenesFromScript("[GANCHO]\\nPrimera idea corta. Segunda idea.\\n\\n[DESARROLLO]\\n" + "palabra ".repeat(40) + ". Final.").length`);
  check("escenas: dividir un guión escrito", fs2 >= 3);
  check("escenas: JSON sin escenas avisa", w.eval(`(() => { try { parseScenesJSON('{"titulo":"x"}'); return false; } catch (e) { return e.code === "no_scenes"; } })()`));
  check("escenas: acepta lista simple de textos", w.eval(`parseScenesJSON('["Uno.", "Dos."]').scenes.length`) === 2);
  const id0 = w.eval("cur().scenes[0].id");
  click('[data-act="scMv"][data-id="' + id0 + '"][data-dir="1"]'); await wait(30);
  check("escenas: mover una escena", w.eval("cur().scenes[1].id") === id0 && w.eval("cur().script").includes("llamar.\n\nNadie"));
  w.eval('scCfg(cur()).end = true; scCfg(cur()).music = "tension"'); w.eval("render()"); await wait(20);
  check("escenas: música por ambiente y cierre", shown("Tensión") && shown("Cierre al final"));
  const draws = w.eval(`(() => { const p = cur(), plan = scTimeline(p, null), cv = document.createElement("canvas"), vis = {}; plan.items.forEach(it => { vis[it.i] = { type: "img", el: scFallback(p, it.s, 360, 640) }; });
    [0.2, 2.5, 4, plan.total - 0.5, plan.total - 1.5].forEach(t => scDraw(cv.getContext("2d"), 360, 640, t, plan, vis, p.sc, "#FFD23F", scCoverText(p))); return true; })()`);
  check("escenas: dibuja portada, escenas, subtítulos y cierre", draws === true);
  click('[data-act="scPvOpen"]'); await wait(60);
  check("escenas: vista previa con su pantalla", shown("Vista previa") && !!doc.querySelector("#scCv"));
  click('[data-act="closeSheet"]'); await wait(20);
  click('[data-act="scAdd"]'); await wait(30);
  check("escenas: agregar escena", doc.querySelectorAll(".card.sc").length === 4);
  const lastId = w.eval("cur().scenes[3].id"); click('[data-act="scDel"][data-id="' + lastId + '"]'); await wait(30);
  check("escenas: quitar escena vacía sin preguntar", doc.querySelectorAll(".card.sc").length === 3);

  // probar voces en español
  check("voces: frase de prueba sale del guión", w.eval("vTrySample({ script: 'Nadie en mi familia se sienta en esa silla. Mi abuela dice que la silla elige a quién llamar. Anoche la encontré.' })").startsWith("Nadie en mi familia") && w.eval("vTrySample({ script: '' })").includes("prueba de voz"));
  w.eval('S.voices = [{ id: "abc123XYZ", name: "Roger - Laid-Back, Casual, Resonant", labels: { gender: "male" }, category: "premade", preview: "" }]; S.voiceMode = "ia"; S.tab = "voz"; S.sheet = null; render()'); await wait(30);
  check("voces: cada voz tiene botón Probar", !!doc.querySelector('[data-act="vtry"][data-id="abc123XYZ"]') && shown("Probar"));

  // respaldo como texto
  w.navigator.clipboard = { writeText: async v => { w.__bk = v; } };
  click('[data-act="settings"]'); await wait(30);
  click('[data-act="copyBackup"]'); await wait(30);
  check("ajustes: botón para buscar actualización", !!doc.querySelector('[data-act="updNow"]') && shown("VidCreator 2.7.0"));
  check("respaldo por texto: copia el JSON", !!w.__bk && JSON.parse(w.__bk).app === "vidcreator");
  const bk = doc.querySelector("#f-bk"); bk.value = "esto no es un respaldo"; click('[data-act="pasteBackup"]'); await wait(30);
  check("respaldo por texto: avisa si el texto no sirve", doc.querySelector("#toast").textContent.includes("no es un respaldo"));
  doc.querySelector("#f-bk").value = w.__bk; click('[data-act="pasteBackup"]'); await wait(30);
  check("respaldo por texto: restaura sin errores", /restaurados|No había videos nuevos/.test(doc.querySelector("#toast").textContent));

  const failed = results.filter(r => !r[1]);
  results.forEach(([l, ok]) => console.log((ok ? "OK   " : "FAIL ") + l));
  if (errors.length) console.log("ERRORES:", errors);
  process.exit(failed.length || errors.length ? 1 : 0);
})().catch(e => { console.log("CRASH", e); process.exit(1); });
