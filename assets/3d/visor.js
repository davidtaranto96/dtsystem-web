/* Visor 3D de /3d/ y /proyectos-3d/: tres pruebas, un modelo por vez, three.js servido desde el sitio.
   Personajes: un toque los hace saltar y la luz cambia. La Torre: corte por piso con los muros
   y plantas que trae el GLB, y un recorrido en primera persona. Saco: color y terminación.
   Los personajes y La Torre son GLB con Draco (achicados en Blender); el saco de
   Saurium se arma en código, igual que en sauriumchukum.com, con sus dos texturas. */
import * as THREE from "three";
import { OrbitControls } from "/assets/vendor/three-addons/controls/OrbitControls.js";
import { GLTFLoader } from "/assets/vendor/three-addons/loaders/GLTFLoader.js";
import { DRACOLoader } from "/assets/vendor/three-addons/loaders/DRACOLoader.js";
import { RoundedBoxGeometry } from "/assets/vendor/three-addons/geometries/RoundedBoxGeometry.js";

const BASE = "/assets/3d/modelos/";
const raiz = document.querySelector("[data-visor]");
const escenario = raiz.querySelector(".v3-escena");
const poster = raiz.querySelector(".v3-poster");
const estado = raiz.querySelector(".v3-estado");
const marcador = raiz.querySelector(".v3-marcador");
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
  if (!andando) controles.update();
  renderer.render(escena, camara);
  quietos = camara.position.distanceToSquared(antes) < 1e-10 ? quietos + 1 : 0;
  if (salto) animarSalto();
  if (andando && empuje) andarCuadro();
  if (controles.autoRotate || salto || (andando && empuje) || quietos < 3) pedir();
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

/* Personajes: un toque (no un arrastre) los hace saltar y girar */
let salto = null, saltos = 0, modo = "personajes";
const rayo = new THREE.Raycaster(), puntero = new THREE.Vector2();
let toque = null;
renderer.domElement.addEventListener("pointerdown", (e) => { toque = { x: e.clientX, y: e.clientY }; });
renderer.domElement.addEventListener("pointerup", (e) => {
  if (!toque || Math.hypot(e.clientX - toque.x, e.clientY - toque.y) > 8) return;
  toque = null;
  if (modo !== "personajes" || !actual || salto) return;
  const r = renderer.domElement.getBoundingClientRect();
  puntero.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  rayo.setFromCamera(puntero, camara);
  if (!rayo.intersectObject(actual, true).length) return;
  saltar();
});
function saltar() {
  saltos++;
  marcador.hidden = false;
  marcador.textContent = (lang === "en" ? "Jumps: " : "Saltos: ") + saltos;
  raiz.dataset.saltos = saltos;
  if (reduce) return;
  const alto = new THREE.Box3().setFromObject(actual).getSize(new THREE.Vector3()).y;
  salto = { t0: performance.now(), alto: alto * 0.22, obj: actual };
  pedir();
}
function animarSalto() {
  const t = Math.min(1, (performance.now() - salto.t0) / 650), o = salto.obj;
  o.position.y = Math.sin(t * Math.PI) * salto.alto;
  o.rotation.y = t * Math.PI * 2;
  const aplaste = t < 0.12 ? 1 - Math.sin(t / 0.12 * Math.PI) * 0.08 : 1;
  o.scale.set(2 - aplaste, aplaste, 2 - aplaste);
  if (t >= 1) { o.position.y = 0; o.rotation.y = 0; o.scale.set(1, 1, 1); salto = null; }
}
const LUCES = {
  dia: { cielo: [0xfff6ee, 0x8a8f99, 1.6], sol: [0xffffff, 2.2], expo: 1.15 },
  tarde: { cielo: [0xffc9a0, 0x6a4f63, 1.1], sol: [0xff9a5a, 2.6], expo: 1.05 },
  noche: { cielo: [0x7f93c9, 0x1b2133, 0.55], sol: [0xa9c4ff, 0.9], expo: 1.25 },
};
function luz(id) {
  const l = LUCES[id];
  cielo.color.set(l.cielo[0]); cielo.groundColor.set(l.cielo[1]); cielo.intensity = l.cielo[2];
  sol.color.set(l.sol[0]); sol.intensity = l.sol[1]; renderer.toneMappingExposure = l.expo; pedir();
}

/* La Torre: el corte por piso usa los muros interiores y las plantas que ya trae el GLB */
const LOSA = (n) => (n === 0 ? 0.1 : 3.2 + 2.8 * (n - 1));
const UNIDADES = { A: { z0: 3.4, z1: 10.2, mira: -1 }, B: { z0: -10.2, z1: -3.6, mira: 1 } };
const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), 0);
let piso = -1, andando = null;
function cortar(n) {
  piso = n;
  if (n < 0) { renderer.clippingPlanes = []; encuadrar(actual, MODELOS.torre.op); pedir(); return; }
  corte.constant = LOSA(n) + 1.4;
  renderer.clippingPlanes = [corte];
  controles.autoRotate = false;
  const mira = new THREE.Vector3(0, LOSA(n), 0);
  controles.target.copy(mira);
  camara.position.copy(mira).add(new THREE.Vector3(16, 30, 22).multiplyScalar(camara.aspect < 1 ? 1.5 : 1));
  controles.update(); pedir();
}
function entrar(unidad) {
  if (piso < 1) marcarPiso(1), cortar(1);
  const u = UNIDADES[unidad];
  andando = { unidad, x: 0, z: (u.z0 + u.z1) / 2, giro: u.mira > 0 ? 0 : Math.PI, cabeceo: 0 };
  corte.constant = LOSA(piso) + 2.5; renderer.clippingPlanes = [corte];
  controles.enabled = false; controles.autoRotate = false;
  camara.fov = 70; camara.near = 0.05; camara.far = 400; camara.updateProjectionMatrix();
  botonesAndar(true); ubicar();
}
function salir() {
  andando = null; controles.enabled = true; botonesAndar(false);
  camara.fov = MODELOS.torre.op.fov; camara.updateProjectionMatrix(); cortar(piso);
}
function ubicar() {
  const a = andando, ojo = LOSA(piso) + 1.6;
  camara.position.set(a.x, ojo, a.z);
  camara.lookAt(a.x - Math.sin(a.giro) * Math.cos(a.cabeceo), ojo + Math.sin(a.cabeceo), a.z - Math.cos(a.giro) * Math.cos(a.cabeceo));
  raiz.dataset.andando = `${piso}${a.unidad}`;
  pedir();
}
/* Colisión: rayos horizontales a la altura de la rodilla y del pecho contra los muros del GLB.
   Cada eje se prueba por separado, así el cuerpo desliza a lo largo de la pared en vez de frenar en seco. */
const CUERPO = 0.3, rayoMuro = new THREE.Raycaster();
const _o = new THREE.Vector3(), _d = new THREE.Vector3();
function libre(x, z, dx, dz) {
  const largo = Math.hypot(dx, dz); if (!largo || !actual) return true;
  _d.set(dx / largo, 0, dz / largo);
  rayoMuro.far = largo + CUERPO;
  for (const h of [0.45, 1.2]) {
    _o.set(x, LOSA(piso) + h, z); rayoMuro.set(_o, _d);
    if (rayoMuro.intersectObject(actual, true).length) return false;
  }
  return true;
}
function paso(dx, dz) {
  const a = andando, u = UNIDADES[a.unidad];
  if (libre(a.x, a.z, dx, 0)) a.x = THREE.MathUtils.clamp(a.x + dx, -3.2, 3.2);
  if (libre(a.x, a.z, 0, dz)) a.z = THREE.MathUtils.clamp(a.z + dz, u.z0, u.z1);
  ubicar();
}
/* Mover según hacia dónde se mira: adelante (f) y de costado (c), en metros */
function caminar(f, c) {
  const s = Math.sin(andando.giro), k = Math.cos(andando.giro);
  paso(-s * f + k * c, -k * f - s * c);
}
let mirar = null;
renderer.domElement.addEventListener("pointerdown", (e) => { if (andando) { mirar = { x: e.clientX, y: e.clientY, id: e.pointerId }; renderer.domElement.setPointerCapture(e.pointerId); } });
renderer.domElement.addEventListener("pointermove", (e) => {
  if (!andando || !mirar || mirar.id !== e.pointerId) return;
  andando.giro += (e.clientX - mirar.x) * 0.006;
  andando.cabeceo = THREE.MathUtils.clamp(andando.cabeceo + (e.clientY - mirar.y) * 0.004, -0.9, 0.9);
  mirar = { x: e.clientX, y: e.clientY, id: e.pointerId }; ubicar(); yaUso();
});
addEventListener("pointerup", (e) => { if (mirar && mirar.id === e.pointerId) mirar = null; });

/* Joystick: abajo a la izquierda, el pulgar empuja la perilla y se camina mientras se sostiene */
const palanca = raiz.querySelector(".v3-palanca"), perilla = raiz.querySelector(".v3-perilla");
const ayudaAndar = raiz.querySelector(".v3-ayuda-andar");
let empuje = null, ultimo = 0;
function yaUso() { if (!ayudaAndar.hidden) { ayudaAndar.hidden = true; try { localStorage.setItem("dt-v3-andar", "1"); } catch (e) {} } }
function moverPerilla(e) {
  const r = palanca.getBoundingClientRect(), radio = r.width / 2;
  let x = e.clientX - (r.left + radio), y = e.clientY - (r.top + radio);
  const l = Math.hypot(x, y), tope = radio * 0.6;
  if (l > tope) { x *= tope / l; y *= tope / l; }
  empuje.x = x / tope; empuje.y = y / tope;
  perilla.style.transform = `translate(${x}px, ${y}px)`;
}
palanca.addEventListener("pointerdown", (e) => {
  e.preventDefault(); palanca.setPointerCapture(e.pointerId);
  empuje = { x: 0, y: 0, id: e.pointerId }; ultimo = performance.now(); moverPerilla(e); yaUso(); pedir();
});
palanca.addEventListener("pointermove", (e) => { if (empuje && empuje.id === e.pointerId) moverPerilla(e); });
const soltar = (e) => { if (empuje && empuje.id === e.pointerId) { empuje = null; perilla.style.transform = ""; } };
palanca.addEventListener("pointerup", soltar); palanca.addEventListener("pointercancel", soltar);
function andarCuadro() {
  const ahora = performance.now(), dt = Math.min(0.05, (ahora - ultimo) / 1000); ultimo = ahora;
  const v = 1.6 * dt;
  if (Math.abs(empuje.x) > 0.12 || Math.abs(empuje.y) > 0.12) caminar(-empuje.y * v, empuje.x * v * 0.7);
}

addEventListener("keydown", (e) => {
  if (!andando) return;
  const k = { ArrowUp: () => caminar(0.5, 0), w: () => caminar(0.5, 0), ArrowDown: () => caminar(-0.5, 0), s: () => caminar(-0.5, 0),
    ArrowLeft: () => { andando.giro += 0.2; ubicar(); }, ArrowRight: () => { andando.giro -= 0.2; ubicar(); },
    a: () => caminar(0, -0.4), d: () => caminar(0, 0.4), Escape: () => salir() }[e.key];
  if (k) { e.preventDefault(); k(); yaUso(); }
});
const andar = raiz.querySelectorAll("[data-andar]");
function botonesAndar(si) {
  andar.forEach((b) => { b.hidden = (b.dataset.andar === "entrar") === si; });
  palanca.hidden = !si; empuje = null; perilla.style.transform = "";
  let visto = false; try { visto = !!localStorage.getItem("dt-v3-andar"); } catch (e) {}
  ayudaAndar.hidden = !si || visto;
  raiz.classList.toggle("v3-andando", si); if (!si) delete raiz.dataset.andando;
}
andar.forEach((b) => b.addEventListener("click", () => {
  const a = b.dataset.andar;
  if (a === "entrar") entrar("A");
  else if (a === "salir") salir();
  else if (a === "unidad") entrar(andando.unidad === "A" ? "B" : "A");
}));

/* Saco: color y terminación sobre las mismas texturas */
const COLORES = { original: 0xffffff, arena: 0xe8d2b0, oliva: 0xa7b08a, carbon: 0x6b6b70 };
function vestir(color, acabado) {
  const s = cache.get("saco"); if (!s) return;
  s.userData.mats.forEach((m) => { if (color) m.color.set(COLORES[color]); if (acabado) m.roughness = acabado === "encerado" ? 0.42 : 0.9; m.needsUpdate = true; });
  pedir();
}

/* Selectores */
const chips = raiz.querySelectorAll("[data-ver]");
const paneles = raiz.querySelectorAll("[data-panel]");
const porModo = raiz.querySelectorAll("[data-modo]");
const elenco = raiz.querySelector('[data-panel="personajes"] .v3-elenco');
let personajeActual = elenco.querySelector("[aria-pressed=true]")?.dataset.personaje || "director";
function marcar(lista, el) { lista.forEach((c) => c.setAttribute("aria-pressed", c === el ? "true" : "false")); }
const pisoBtns = raiz.querySelectorAll("[data-piso]");
function marcarPiso(n) { marcar(pisoBtns, raiz.querySelector(`[data-piso="${n}"]`)); }
chips.forEach((c) => c.addEventListener("click", () => {
  marcar(chips, c);
  const ver = c.dataset.ver;
  if (andando) salir();
  renderer.clippingPlanes = []; piso = -1; marcarPiso(-1);
  modo = ver; raiz.dataset.modo = ver;
  luz("dia"); marcar(raiz.querySelectorAll("[data-luz]"), raiz.querySelector('[data-luz="dia"]'));
  paneles.forEach((p) => { p.hidden = p.dataset.panel !== ver; });
  porModo.forEach((p) => { p.hidden = p.dataset.modo !== ver; });
  marcador.hidden = ver !== "personajes" || !saltos;
  const cara = elenco.querySelector(`[data-personaje="${personajeActual}"]`);
  mostrar(ver === "personajes" ? personajeActual : ver, ver === "personajes" ? cara.dataset.poster : c.dataset.poster);
}));
const caras = elenco.querySelectorAll("[data-personaje]");
caras.forEach((c) => c.addEventListener("click", () => { marcar(caras, c); personajeActual = c.dataset.personaje; mostrar(personajeActual, c.dataset.poster); }));
const luces = raiz.querySelectorAll("[data-luz]");
luces.forEach((b) => b.addEventListener("click", () => { marcar(luces, b); luz(b.dataset.luz); }));
pisoBtns.forEach((b) => b.addEventListener("click", () => {
  if (raiz.dataset.cargado !== "torre") return;
  marcar(pisoBtns, b); const n = +b.dataset.piso;
  if (andando) { if (n < 1) { salir(); cortar(n); } else { piso = n; entrar(andando.unidad); } } else cortar(n);
}));
const colores = raiz.querySelectorAll("[data-color]"), acabados = raiz.querySelectorAll("[data-acabado]");
colores.forEach((b) => b.addEventListener("click", () => { marcar(colores, b); vestir(b.dataset.color); raiz.dataset.color = b.dataset.color; }));
acabados.forEach((b) => b.addEventListener("click", () => { marcar(acabados, b); vestir(null, b.dataset.acabado); raiz.dataset.acabado = b.dataset.acabado; }));

/* Inglés: el mismo dt-lang que usa la portada */
let lang = "es"; try { lang = localStorage.getItem("dt-lang") || "es"; } catch (e) {}
if (lang === "en") document.querySelectorAll("[data-en]").forEach((el) => { el.textContent = el.dataset.en; });
if (lang === "en") document.querySelectorAll("[data-en-label]").forEach((el) => el.setAttribute("aria-label", el.dataset.enLabel));

window.__visor3d = { camara, controles, renderer, prueba: () => ({ andando, piso, empuje, libre: [libre(andando.x, andando.z, 0, -0.1), libre(andando.x, andando.z, 0, 0.1), libre(andando.x, andando.z, 0.1, 0), libre(andando.x, andando.z, -0.1, 0)], golpes: (() => { _o.set(andando.x, LOSA(piso) + 0.45, andando.z); rayoMuro.set(_o, new THREE.Vector3(0, 0, andando.unidad === "A" ? -1 : 1)); rayoMuro.far = 50; return rayoMuro.intersectObject(actual, true).slice(0, 4).map((h) => [h.object.name, +h.distance.toFixed(2)]); })() }) };
medir();
mostrar(personajeActual);
