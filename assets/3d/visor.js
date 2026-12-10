/* Visor 3D de /3d/ y /proyectos-3d/: un modelo por vez, three.js servido desde el sitio.
   Puede haber varios visores por página. Personajes: se giran. La Torre: de día y de noche, con las
   ventanas que se prenden, y se abre por pisos tocándola, como en edificiolatorre.com. Saco: el color original.
   Los personajes y La Torre son GLB con Draco (achicados en Blender); el saco de
   Saurium se arma en código, igual que en sauriumchukum.com, con sus dos texturas. */
import * as THREE from "three";
import { OrbitControls } from "/assets/vendor/three-addons/controls/OrbitControls.js";
import { GLTFLoader } from "/assets/vendor/three-addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "/assets/vendor/three-addons/loaders/DRACOLoader.js";
import { RoundedBoxGeometry } from "/assets/vendor/three-addons/geometries/RoundedBoxGeometry.js";

const BASE = "/assets/3d/modelos/";
let lang = "es"; try { lang = localStorage.getItem("dt-lang") || "es"; } catch (e) {}
window.__visores = [];
document.querySelectorAll("[data-visor]").forEach(iniciar);
if (lang === "en") document.querySelectorAll("[data-en]").forEach((el) => { el.textContent = el.dataset.en; });
if (lang === "en") document.querySelectorAll("[data-en-label]").forEach((el) => el.setAttribute("aria-label", el.dataset.enLabel));

/* Cada [data-visor] de la página es un visor aparte, con su escena y su modo de arranque (data-inicio) */
function iniciar(raiz) {
const escenario = raiz.querySelector(".v3-escena");
const poster = raiz.querySelector(".v3-poster");
const estado = raiz.querySelector(".v3-estado");
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, innerWidth < 720 ? 1.75 : 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;
renderer.domElement.className = "v3-canvas";
escenario.appendChild(renderer.domElement);

const escena = new THREE.Scene();
const cielo = new THREE.HemisphereLight(0xfff6ee, 0x8a8f99, 1.6); escena.add(cielo);
const sol = new THREE.DirectionalLight(0xffffff, 2.2); sol.position.set(3, 5, 4); escena.add(sol);
const relleno = new THREE.DirectionalLight(0xcfe0ee, 0.7); relleno.position.set(-4, 2, -3); escena.add(relleno);

const camara = new THREE.PerspectiveCamera(35, 1, 0.05, 2000);
const controles = new OrbitControls(camara, renderer.domElement);
controles.enableDamping = true;
controles.dampingFactor = 0.08;
controles.enablePan = false;
controles.autoRotate = !reduce;
controles.autoRotateSpeed = 1.2;
controles.addEventListener("start", () => { controles.autoRotate = false; raiz.classList.add("v3-usado"); pedir(); });
controles.addEventListener("change", pedir);

const draco = new DRACOLoader().setDecoderPath("/assets/vendor/draco/");
const gltf = new GLTFLoader().setDRACOLoader(draco);
const cache = new Map();
let actual = null, pedido = 0;

function encuadrar(obj, op = {}) {
  const caja = new THREE.Box3().setFromObject(obj);
  const centro = caja.getCenter(new THREE.Vector3());
  const r = caja.getSize(new THREE.Vector3()).length() / 2;
  camara.fov = op.fov || 35;
  const dist = r / Math.sin(THREE.MathUtils.degToRad(camara.fov) / 2) * (op.lejos || 1);
  const mira = op.mira ? new THREE.Vector3(centro.x, caja.min.y + (caja.max.y - caja.min.y) * op.mira, centro.z) : centro;
  controles.target.copy(mira);
  const dir = new THREE.Vector3(...(op.dir || [0.35, 0.18, 1])).normalize();
  camara.position.copy(mira).addScaledVector(dir, dist);
  camara.near = dist / 100; camara.far = dist * 20; camara.updateProjectionMatrix();
  controles.minDistance = dist * (op.cerca || 0.35);
  controles.maxDistance = dist * 1.8;
  controles.maxPolarAngle = op.polar || Math.PI;
  controles.update();
}

async function cargarGLB(archivo) {
  const g = await gltf.loadAsync(BASE + archivo);
  return g.scene;
}

/* El saco: el mismo armado que en sauriumchukum.com (caja redondeada hinchada y la cara impresa encima) */
async function armarSaco() {
  const tl = new THREE.TextureLoader();
  const [frente, lado] = await Promise.all([tl.loadAsync(BASE + "bag-front.webp"), tl.loadAsync(BASE + "bag-side.webp")]);
  [frente, lado].forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; });
  const bulto = (x, y) => {
    const fx = Math.cos(Math.min(1, Math.abs(x) / 0.74) * Math.PI / 2);
    const fy = Math.cos(Math.min(1, Math.abs(y) / 1.05) * Math.PI / 2);
    return Math.pow(Math.max(0, fx * fy), 0.75);
  };
  const saco = new THREE.Group();
  const cuerpo = new RoundedBoxGeometry(1.46, 2.06, 0.46, 8, 0.11);
  const p = cuerpo.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setZ(i, z + (z >= 0 ? 1 : -1) * 0.085 * bulto(p.getX(i), p.getY(i))); }
  cuerpo.computeVertexNormals();
  const matCuerpo = new THREE.MeshStandardMaterial({ map: lado, roughness: 0.9 });
  saco.add(new THREE.Mesh(cuerpo, matCuerpo));
  const cara = () => {
    const g = new THREE.PlaneGeometry(1.40, 1.98, 32, 40); const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) q.setZ(i, 0.237 + 0.088 * bulto(q.getX(i), q.getY(i)));
    g.computeVertexNormals(); return g;
  };
  const matCara = new THREE.MeshStandardMaterial({ map: frente, roughness: 0.88 });
  saco.add(new THREE.Mesh(cara(), matCara));
  const atras = new THREE.Mesh(cara(), matCara); atras.rotation.y = Math.PI; saco.add(atras);
  const matCostura = new THREE.MeshStandardMaterial({ map: lado, roughness: 0.96 });
  for (const y of [1.02, -1.02]) { const c = new THREE.Mesh(new RoundedBoxGeometry(1.44, 0.08, 0.12, 3, 0.035), matCostura); c.position.y = y; saco.add(c); }
  saco.userData.mats = [matCuerpo, matCara, matCostura];
  return saco;
}

const MODELOS = {
  saco: { armar: armarSaco, op: { dir: [0.5, 0.15, 1], cerca: 0.45 } },
  torre: { armar: () => cargarGLB("la-torre.glb"), op: { fov: 42, dir: [0.45, 0.3, -1], mira: 0.42, polar: Math.PI * 0.495, cerca: 0.25, lejos: 1.05 } },
};

function personaje(id) {
  return { armar: async () => { const m = await cargarGLB(id + ".glb"); m.rotation.y = -Math.PI / 2; const g = new THREE.Group(); g.add(m); return g; }, op: { dir: [0, 0.12, 1], cerca: 0.3 } };
}

async function mostrar(id, posterUrl) {
  const n = ++pedido;
  raiz.setAttribute("aria-busy", "true");
  estado.hidden = false;
  if (posterUrl && !cache.has(id)) { raiz.classList.remove("v3-listo"); poster.src = posterUrl; }
  const def = MODELOS[id] || personaje(id);
  const t0 = performance.now();
  try {
    let obj = cache.get(id);
    if (!obj) { obj = await def.armar(); cache.set(id, obj); }
    if (n !== pedido) return;
    if (actual) escena.remove(actual);
    if (id === "torre") prepararTorre(obj);
    actual = obj; escena.add(obj);
    controles.autoRotate = !reduce;
    encuadrar(obj, def.op);
    raiz.classList.add("v3-listo");
    raiz.dataset.cargado = id;
    raiz.dataset.ms = Math.round(performance.now() - t0);
    pedir();
  } catch (e) {
    console.warn("No se pudo cargar el modelo", id, e);
    if (n === pedido) raiz.classList.add("v3-error");
  } finally {
    if (n === pedido) { estado.hidden = true; raiz.removeAttribute("aria-busy"); }
  }
}

/* Dibujar solo cuando hace falta: con auto-rotate o mientras el amortiguado se asienta */
let raf = 0, visible = true, quietos = 0;
function pedir() { if (!raf && visible && !document.hidden) raf = requestAnimationFrame(cuadro); }
function cuadro() {
  raf = 0;
  const antes = camara.position.clone();
  const anima = animar();
  controles.update();
  renderer.render(escena, camara);
  quietos = camara.position.distanceToSquared(antes) < 1e-10 ? quietos + 1 : 0;
  if (controles.autoRotate || anima || quietos < 3) pedir();
}

function medir() {
  const w = escenario.clientWidth, h = escenario.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camara.aspect = w / h; camara.updateProjectionMatrix(); pedir();
}
new ResizeObserver(medir).observe(escenario);
new IntersectionObserver((es) => { visible = es[0].isIntersecting; if (visible) pedir(); }).observe(escenario);
document.addEventListener("visibilitychange", pedir);

let modo = raiz.dataset.inicio || "personajes";
const reloj = new THREE.Clock();

/* Día y noche. De noche baja la luz, el fondo se oscurece y las ventanas y las plantas se prenden
   (cada unidad con su brillo, como las ventanas de edificiolatorre.com). */
const LUCES = {
  dia: { cielo: [0xfff6ee, 0x8a8f99, 1.6], sol: [0xffffff, 2.2], relleno: 0.7, expo: 1.15 },
  noche: { cielo: [0x7d8fc4, 0x1b2236, 0.6], sol: [0x9fb2d6, 0.5], relleno: 0.2, expo: 1.25 },
};
let noche = false;
function luz(id) {
  const l = LUCES[id];
  noche = id === "noche";
  cielo.color.set(l.cielo[0]); cielo.groundColor.set(l.cielo[1]); cielo.intensity = l.cielo[2];
  sol.color.set(l.sol[0]); sol.intensity = l.sol[1]; relleno.intensity = l.relleno;
  renderer.toneMappingExposure = l.expo;
  raiz.classList.toggle("v3-noche", noche);
  prender(); pedir();
}

/* La Torre se ordena una vez por piso: cada pieza va al nivel donde apoya. Lo que sube de PB a la
   azotea (medianeras, pilares, parasoles, el vecino) es la cáscara: se esconde con el edificio abierto. */
const ALTO_PB = 3.2, ALTO_PISO = 2.8, NIVELES = 8; // PB, pisos 1 a 6 y la azotea
const NOMBRE_PISO = (i) => (i === 0 ? ["Planta baja", "Ground floor"] : i === 7 ? ["Azotea", "Roof"] : [`Piso ${i}`, `Floor ${i}`]);
const SEPARA = 2.6, DESPEJE = 6;
let torre = null, abierto = false, elegido = null, apertura = 0, objetivo = 0, animCam = null;
function nivelDe(y) { return y < ALTO_PB - 0.15 ? 0 : Math.min(7, 1 + Math.floor((y - ALTO_PB + 0.15) / ALTO_PISO)); }
function prepararTorre(obj) {
  if (torre) return;
  obj.updateMatrixWorld(true);
  const caja = new THREE.Box3(), grupos = [], cascara = [], ventanas = [], plantas = [];
  for (let i = 0; i < NIVELES; i++) { const g = new THREE.Group(); g.userData.nivel = i; grupos.push(g); }
  const piezas = []; obj.traverse((o) => { if (o.isMesh) piezas.push(o); });
  for (const m of piezas) {
    caja.setFromObject(m);
    const alto = caja.max.y - caja.min.y;
    if (alto > 3.5) { cascara.push(m); continue; }
    const n = nivelDe(caja.min.y + Math.min(0.3, alto / 2));
    const mat = m.material.clone(); mat.userData.op0 = mat.opacity; mat.userData.dw0 = mat.depthWrite; mat.transparent = true; m.material = mat;
    if (/vidrio/i.test(mat.name)) { mat.emissive = new THREE.Color(0xffc477); mat.userData.brillo = 0.55 + ((n * 7 + ventanas.length * 3) % 5) / 8; ventanas.push(mat); }
    if (/^planta/i.test(mat.name) && mat.map) { mat.emissive = new THREE.Color(0xffd29a); mat.emissiveMap = mat.map; plantas.push(mat); }
    grupos[n].attach(m);
  }
  grupos.forEach((g) => { g.userData.y0 = g.position.y; obj.add(g); });
  torre = { obj, grupos, cascara, ventanas, plantas };
  prender();
}
function prender() {
  if (!torre) return;
  for (const v of torre.ventanas) { v.emissiveIntensity = noche ? 2.2 * v.userData.brillo : 0; v.needsUpdate = true; }
  for (const p of torre.plantas) { p.emissiveIntensity = noche ? 0.55 : 0; p.needsUpdate = true; }
}
function acomodar() {
  torre.grupos.forEach((g, i) => {
    g.position.y = apertura * SEPARA * i + (elegido !== null && i > elegido ? apertura * DESPEJE : 0);
    const propio = elegido === null || elegido === i;
    const op = 1 - apertura * (propio ? 0 : 0.93);
    const realce = elegido !== null && elegido === i ? apertura * 0.45 : 0;
    g.traverse((o) => { if (o.isMesh) { const m = o.material; m.opacity = m.userData.op0 * op; m.depthWrite = m.userData.dw0 && op > 0.5;
      if (!/vidrio|^planta/i.test(m.name) && m.emissive) { m.emissive.setHex(0x3b82f6); m.emissiveIntensity = realce; } } });
  });
  torre.cascara.forEach((m) => { m.visible = apertura < 0.05; });
}
function irA(pos, mira) {
  animCam = { t: 0, p0: camara.position.clone(), p1: pos, o0: controles.target.clone(), o1: mira };
  controles.autoRotate = false; pedir();
}
function camaraDePiso(i) {
  const y = i * SEPARA + (i === 0 ? 0 : ALTO_PB + (i - 1) * ALTO_PISO);
  const lejos = camara.aspect < 1 ? 1.55 : 1.35;
  const dir = camara.position.clone().sub(controles.target).setY(0).normalize();
  return { pos: new THREE.Vector3(0, y + 1, 0).addScaledVector(dir, 32 * lejos).add(new THREE.Vector3(0, 25 * lejos, 0)), mira: new THREE.Vector3(0, y + 1, 0) };
}
const marcador = raiz.querySelector(".v3-marcador");
const entero = raiz.querySelector("[data-entero]");
function elegirPiso(i) {
  abierto = true; objetivo = 1; elegido = i;
  const c = camaraDePiso(i); irA(c.pos, c.mira);
  marcador.textContent = NOMBRE_PISO(i)[lang === "en" ? 1 : 0]; marcador.hidden = false;
  if (entero) entero.hidden = false;
  raiz.dataset.piso = i; raiz.classList.add("v3-usado");
}
function cerrarPisos(mover = true) {
  if (!abierto) return;
  abierto = false; objetivo = 0; elegido = null;
  marcador.hidden = true; if (entero) entero.hidden = true;
  delete raiz.dataset.piso;
  if (mover && actual === torre?.obj) {
    const guardada = camara.position.clone(), mira = controles.target.clone();
    encuadrar(actual, MODELOS.torre.op);
    const p1 = camara.position.clone(), o1 = controles.target.clone();
    camara.position.copy(guardada); controles.target.copy(mira); controles.update();
    irA(p1, o1);
  }
  pedir();
}
/* Lo que se mueve solo: la apertura de los pisos y la cámara que viaja al piso elegido */
function animar() {
  const dt = Math.min(0.05, reloj.getDelta());
  let sigue = false;
  if (torre && apertura !== objetivo) {
    apertura = reduce ? objetivo : THREE.MathUtils.clamp(apertura + (objetivo - apertura) * Math.min(1, dt * 4) + Math.sign(objetivo - apertura) * dt * 0.05, 0, 1);
    if (Math.abs(apertura - objetivo) < 0.004) apertura = objetivo;
    acomodar(); sigue = true;
  } else if (torre && elegido !== null) acomodar();
  if (animCam) {
    animCam.t = Math.min(1, animCam.t + dt * (reduce ? 6 : 1.1));
    const e = 1 - Math.pow(1 - animCam.t, 3);
    camara.position.lerpVectors(animCam.p0, animCam.p1, e);
    controles.target.lerpVectors(animCam.o0, animCam.o1, e);
    if (animCam.t >= 1) animCam = null; else sigue = true;
  }
  return sigue;
}

/* Tocar el edificio abre ese piso. Se distingue el toque del arrastre: girar no abre nada. */
const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2();
function pisoTocado(e) {
  if (!torre || actual !== torre.obj) return null;
  const r = renderer.domElement.getBoundingClientRect();
  puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  rayo.setFromCamera(puntero, camara);
  const visibles = torre.grupos.filter((g) => abierto || g.visible).concat(abierto ? [] : torre.cascara);
  for (const h of rayo.intersectObjects(visibles, true)) {
    if (abierto && h.object.material.opacity < 0.5) continue;
    let o = h.object; while (o && o.userData.nivel === undefined && o !== actual) o = o.parent;
    if (o && o.userData.nivel !== undefined) return o.userData.nivel;
    // la cáscara: el piso sale de la altura del toque
    return nivelDe(h.point.y);
  }
  return null;
}
let abajo = null;
renderer.domElement.addEventListener("pointerdown", (e) => { abajo = { x: e.clientX, y: e.clientY, id: e.pointerId }; });
renderer.domElement.addEventListener("pointerup", (e) => {
  if (!abajo || abajo.id !== e.pointerId) return;
  const movio = Math.hypot(e.clientX - abajo.x, e.clientY - abajo.y) > 7; abajo = null;
  if (movio || modo !== "torre") return;
  const i = pisoTocado(e);
  if (i !== null && i !== elegido) elegirPiso(i);
  else if (i === null && abierto) cerrarPisos();
});
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  renderer.domElement.addEventListener("pointermove", (e) => {
    if (abajo || modo !== "torre") return;
    renderer.domElement.style.cursor = pisoTocado(e) !== null ? "pointer" : "";
  });
}
addEventListener("keydown", (e) => { if (e.key === "Escape" && abierto) cerrarPisos(); });
if (entero) entero.addEventListener("click", () => cerrarPisos());

/* Selectores */
const chips = raiz.querySelectorAll("[data-ver]");
const paneles = raiz.querySelectorAll("[data-panel]");
const porModo = raiz.querySelectorAll("[data-modo]");
const elenco = raiz.querySelector('[data-panel="personajes"] .v3-elenco');
let personajeActual = elenco?.querySelector("[aria-pressed=true]")?.dataset.personaje || "director";
function marcar(lista, el) { lista.forEach((c) => c.setAttribute("aria-pressed", c === el ? "true" : "false")); }
const luces = raiz.querySelectorAll("[data-luz]");
chips.forEach((c) => c.addEventListener("click", () => {
  if (c.getAttribute("aria-pressed") === "true") return;
  marcar(chips, c);
  const ver = c.dataset.ver;
  cerrarPisos(false); apertura = 0; if (torre) acomodar(); animCam = null;
  modo = ver; raiz.dataset.modo = ver;
  luz("dia"); marcar(luces, raiz.querySelector('[data-luz="dia"]'));
  controles.enablePan = ver === "torre";
  paneles.forEach((p) => { p.hidden = p.dataset.panel !== ver; });
  porModo.forEach((p) => { p.hidden = p.dataset.modo !== ver; });
  const cara = elenco?.querySelector(`[data-personaje="${personajeActual}"]`);
  mostrar(ver === "personajes" ? personajeActual : ver, ver === "personajes" ? cara?.dataset.poster : c.dataset.poster);
}));
const caras = elenco ? elenco.querySelectorAll("[data-personaje]") : [];
caras.forEach((c) => c.addEventListener("click", () => { marcar(caras, c); personajeActual = c.dataset.personaje; mostrar(personajeActual, c.dataset.poster); }));
luces.forEach((b) => b.addEventListener("click", () => { marcar(luces, b); luz(b.dataset.luz); }));
controles.enablePan = modo === "torre";
controles.screenSpacePanning = true;
const api = { raiz, escena, cielo, sol, luz, camara, controles, renderer, elegirPiso, cerrarPisos,
  prueba: () => ({ modo, noche, abierto, elegido, apertura, niveles: torre ? torre.grupos.map((g) => g.children.length) : null,
    ventanas: torre ? torre.ventanas.length : 0, brillo: torre ? +(torre.ventanas.reduce((a, v) => a + v.emissiveIntensity, 0)).toFixed(2) : 0 }) };
window.__visores.push(api); window.__visor3d ||= api;
medir();
mostrar(modo === "personajes" ? personajeActual : modo);
}
